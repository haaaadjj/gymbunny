import { deliverNotifications } from "../../features/partner/api";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { type AccountDB } from "../local/db";
import { synchronize } from "./engine";
import { connected } from "./remote";
export function useSync(db: AccountDB | null) {
  const [status, setStatus] = useState("");
  const [tick, setTick] = useState(0);
  const retry = useCallback(() => setTick((i) => i + 1), []);
  const count = useLiveQuery(() => (db ? db.outbox.count() : 0), [db], 0);
  const conflicts = useLiveQuery(
    () => (db ? db.conflicts.toArray() : []),
    [db],
    [],
  );
  const refreshed = useRef(0);
  const syncing = useRef<Promise<void> | null>(null);
  const flush = useCallback(async () => {
    if (!db) return;
    if (syncing.current) {
      await syncing.current;
      return;
    }
    const push = async () => {
      setStatus("Synchronizing…");
      const needsRefresh = Date.now() - refreshed.current > 60000;
      const remote = await connected(db.owner, needsRefresh);
      if (needsRefresh) refreshed.current = Date.now();
      await synchronize(db, remote);
      await deliverNotifications(db);
      setStatus("Synced");
    };
    const work = async () => {
      try {
        if (navigator.locks)
          await navigator.locks.request("gymbunny-sync:" + db.owner, push);
        else await push();
      } catch (e) {
        const msg = e instanceof Error ? e.message : "";
        setStatus(
          /sign in|refresh token|session|JWT expired/i.test(msg)
            ? "Sign in to synchronize."
            : !navigator.onLine
              ? "Offline · saved on this device"
              : "Sync failed · " + (msg || "please retry"),
        );
      }
    };
    syncing.current = work();
    try {
      await syncing.current;
    } finally {
      syncing.current = null;
    }
  }, [db]);
  useEffect(() => {
    if (!db) return;
    const id = setTimeout(() => void flush(), 300);
    return () => clearTimeout(id);
  }, [db, flush, count, tick, conflicts.length]);
  useEffect(() => {
    if (!db) return;
    const online = () => {
      refreshed.current = 0;
      retry();
    };
    const resume = () => {
      if (!document.hidden) online();
    };
    const offline = () => setStatus("Offline · saved on this device");
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", resume);
    const interval = setInterval(() => {
      if (!document.hidden) retry();
    }, 30000);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [db, retry]);
  return {
    status: !db
      ? ""
      : conflicts.length
        ? "Conflict requires attention"
        : count && status === "Synced"
          ? "Changes pending"
          : status,
    count,
    conflicts,
    retry,
    flush,
  };
}
