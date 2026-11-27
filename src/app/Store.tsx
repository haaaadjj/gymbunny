import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useLocation, useNavigate } from "react-router-dom";
import { useIdentity } from "../features/auth/identity";
import { useSync } from "../data/sync/useSync";
import { activeRows } from "../data/local/db";
import { readGuest } from "./GuestSettings";
import { defaults, applyTheme } from "../lib/theme";
import { exerciseSchema, type Exercise } from "../lib/model";
function useStoreValue() {
  const auth = useIdentity(),
    db = auth.db;
  const navigate = useNavigate();
  const location = useLocation();
  const rows = useLiveQuery(() => (db ? db.rows.toArray() : []), [db]);
  const sync = useSync(db);
  const [error, setError] = useState("");
  const [catalog, setCatalog] = useState<Exercise[]>([]);
  const [loadError, setLoadError] = useState("");
  const [reload, refresh] = useState(0);
  useEffect(() => {
    let live = true;
    fetch("/catalog/exercises.json")
      .then(async (r) => {
        if (!r.ok) throw Error("Catalog unavailable");
        const parsed = exerciseSchema.array().parse(await r.json());
        if (live) {
          setCatalog(parsed);
          setLoadError("");
        }
      })
      .catch(() => {
        if (live)
          setLoadError(
            "The exercise library could not load. Reconnect and retry.",
          );
      });
    return () => {
      live = false;
    };
  }, [reload]);
  const [guest, setGuest] = useState(readGuest);
  useEffect(() => {
    const reread = () => setGuest(readGuest());
    window.addEventListener("gymbunny:appearance", reread);
    window.addEventListener("storage", reread);
    return () => {
      window.removeEventListener("gymbunny:appearance", reread);
      window.removeEventListener("storage", reread);
    };
  }, []);
  const prefs = db
    ? (activeRows(rows ?? [], "profile")[0]?.data ?? defaults)
    : guest;
  useEffect(
    () => applyTheme(prefs),
    [prefs.theme, prefs.accent, prefs.interfaceStyle],
  );
  function requireAccount(returnTo = location.pathname + location.search) {
    if (db) return db;
    sessionStorage.setItem("gymbunny:return", returnTo);
    navigate("/auth");
    return null;
  }
  async function act(task: () => unknown | Promise<unknown>) {
    try {
      setError("");
      await task();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.name === "QuotaExceededError"
            ? "Device storage is full. Free space and retry."
            : e.message
          : "The change could not be saved.",
      );
    }
  }
  const exercises = [
    ...catalog,
    ...activeRows(rows ?? [], "custom").map((r) => r.data),
  ];
  return {
    auth,
    db,
    rows: rows ?? [],
    loading: !!db && !rows,
    prefs,
    sync,
    exercises,
    catalog,
    loadError,
    reloadCatalog: () => refresh((i) => i + 1),
    requireAccount,
    act,
    error,
    clearError: () => setError(""),
  };
}
const Store = createContext<ReturnType<typeof useStoreValue>>(null!);
export const useStore = () => useContext(Store);
export function StoreProvider({ children }: { children: ReactNode }) {
  return <Store.Provider value={useStoreValue()}>{children}</Store.Provider>;
}
