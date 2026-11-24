import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { cloud } from "../../data/remote/client";
import { AccountDB } from "../../data/local/db";
const remembered = "gymbunny:unlocked";
type Identity = {
  db: AccountDB | null;
  username: string;
  ready: boolean;
  signOut: () => Promise<void>;
};
const Auth = createContext<Identity>(null!);
export const useIdentity = () => useContext(Auth);
export function IdentityProvider({ children }: { children: ReactNode }) {
  const [owner, setOwner] = useState<string | null>(() =>
      cloud ? localStorage.getItem(remembered) : null,
    ),
    [username, setName] = useState(""),
    [ready, setReady] = useState(!!owner || !cloud);
  const db = useMemo(() => (owner ? new AccountDB(owner) : null), [owner]);
  useEffect(() => () => db?.close(), [db]);
  useEffect(() => {
    if (!cloud) return;
    const { data } = cloud.auth.onAuthStateChange((_event, session) => {
      if (session) {
        localStorage.setItem(remembered, session.user.id);
        setOwner(session.user.id);
        setName(session.user.email?.split("@")[0] ?? "");
      }
      setReady(true);
    });
    const storage = (e: StorageEvent) => {
      if (e.key === remembered) {
        setOwner(e.newValue);
        setName("");
      }
    };
    window.addEventListener("storage", storage);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener("storage", storage);
    };
  }, []);
  async function signOut() {
    try {
      await cloud?.auth.signOut({ scope: "local" });
    } finally {
      localStorage.removeItem(remembered);
      setOwner(null);
      setName("");
    }
  }
  return (
    <Auth.Provider value={{ db, username, ready, signOut }}>
      {children}
    </Auth.Provider>
  );
}
