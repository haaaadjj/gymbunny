import { useEffect, useState, useRef } from "react";
import { useStore } from "../app/Store";
import { activeRows } from "../data/local/db";

/** Workbox builds the worker. Each open window controls its own reload. */
export function UpdatePrompt() {
  const { db, loading, rows, sync, act } = useStore();
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [activated, setActivated] = useState(false);
  const requested = useRef(false);
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    let live = true;
    let registration: ServiceWorkerRegistration | undefined;
    let installing: ServiceWorker | null = null;
    let lastCheck = 0;
    const workers = navigator.serviceWorker;
    let controlled = !!workers.controller;
    const changed = () => {
      if (controlled) {
        setActivated(true);
        setWaiting(null);
      }
      controlled = !!workers.controller;
    };
    const installed = () => {
      if (live && workers.controller && registration?.waiting)
        setWaiting(registration.waiting);
    };
    const found = () => {
      installing?.removeEventListener("statechange", installed);
      installing = registration?.installing ?? null;
      installing?.addEventListener("statechange", installed);
      installed();
    };
    const check = () => {
      if (
        !registration ||
        document.hidden ||
        !navigator.onLine ||
        Date.now() - lastCheck < 30000
      )
        return;
      lastCheck = Date.now();
      void registration.update().catch(() => {
        /* Offline updates retry on the next foreground check. */
      });
    };
    workers.addEventListener("controllerchange", changed);
    void workers
      .register("/sw.js", { updateViaCache: "none" })
      .then((r) => {
        if (!live) return;
        registration = r;
        r.addEventListener("updatefound", found);
        found();
        check();
      })
      .catch(() => {});
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    const timer = setInterval(check, 60 * 60 * 1000);
    return () => {
      live = false;
      clearInterval(timer);
      workers.removeEventListener("controllerchange", changed);
      registration?.removeEventListener("updatefound", found);
      installing?.removeEventListener("statechange", installed);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
    };
  }, []);
  const safe =
    !loading &&
    !sync.count &&
    !activeRows(rows, "session").some((r) => r.data.state === "active");
  async function stillSafe() {
    return (
      !db ||
      db.transaction(
        "r",
        db.rows,
        db.outbox,
        async () =>
          !(await db.outbox.count()) &&
          !activeRows(
            await db.rows.where("kind").equals("session").toArray(),
            "session",
          ).some((r) => r.data.state === "active"),
      )
    );
  }
  useEffect(() => {
    if (!activated || !requested.current) return;
    requested.current = false;
    if (safe)
      void act(async () => {
        if (await stillSafe()) location.reload();
      });
  }, [activated, safe]);
  if (!safe || (!waiting && !activated)) return null;
  return (
    <button
      className="notice"
      onClick={() =>
        void act(async () => {
          if (!(await stillSafe())) return;
          if (activated) location.reload();
          else {
            requested.current = true;
            waiting?.postMessage({ type: "SKIP_WAITING" });
          }
        })
      }
    >
      Update available · reload
    </button>
  );
}
