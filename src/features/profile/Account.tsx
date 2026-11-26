import { ChevronRight } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { useState, useEffect } from "react";
import { useStore } from "../../app/Store";
import { cloud } from "../../data/remote/client";
import { accountClient } from "../../data/sync/remote";
import { identifier, usernamePattern } from "../auth/username";
export function Account({ owner, online }: { owner: string; online: boolean }) {
  const s = useStore(),
    [name, setName] = useState(""),
    [password, setPassword] = useState(""),
    [busy, lock] = useState(false),
    [message, report] = useState("");
  return (
    <details className="panel profile-disclosure">
      <summary>
        Change Username <ChevronRight size={18} />
      </summary>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!cloud || !online || busy) return;
          lock(true);
          report("");
          const auth = cloud.auth;
          void s
            .act(async () => {
              const current = await auth.getUser();
              if (current.data.user?.id !== owner || !current.data.user.email)
                throw Error("Sign in again.");
              const next = identifier(name).split("@")[0];
              const currentApi = await accountClient(owner, false);
              const challenge = await currentApi.rpc("begin_username_change");
              if (challenge.error) throw Error(challenge.error.message);
              const verifier = createClient(
                import.meta.env.VITE_SUPABASE_URL,
                import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
                {
                  auth: {
                    persistSession: false,
                    autoRefreshToken: false,
                    detectSessionInUrl: false,
                    storageKey: crypto.randomUUID(),
                  },
                },
              );
              try {
                const login = await verifier.auth.signInWithPassword({
                  email: current.data.user.email,
                  password,
                });
                if (login.error || login.data.user?.id !== owner)
                  throw Error("The current password was not accepted.");
                const { error } = await verifier.rpc("rename_username", {
                  new_name: next,
                  proof: challenge.data,
                });
                if (error) throw Error(error.message);
              } finally {
                await verifier.auth.signOut({ scope: "local" });
              }
              setName("");
              report("Your login username is now " + next + ".");
              const refreshed = await auth.refreshSession();
              if (refreshed.error)
                report("Username saved. Sign in again as " + next + ".");
            })
            .finally(() => {
              setPassword("");
              lock(false);
            });
        }}
      >
        <label className="field">
          New username
          <input
            autoComplete="off"
            required
            pattern={usernamePattern}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          Current password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="button" disabled={busy || !online}>
          Save Username
        </button>
        {message && <p>{message}</p>}
      </form>
    </details>
  );
}
export function Privacy({ owner, online }: { owner: string; online: boolean }) {
  const s = useStore(),
    [busy, lock] = useState(false),
    [visible, setVisible] = useState<boolean | null>(null),
    [retry, reload] = useState(0);
  useEffect(() => {
    let live = true;
    setVisible(null);
    if (online)
      void accountClient(owner, false)
        .then((api) => api.rpc("weight_visibility"))
        .then(({ data, error }) => {
          if (live && !error) setVisible(data === true);
        })
        .catch(() => {});
    return () => {
      live = false;
    };
  }, [owner, online, retry]);
  return (
    <section className="panel stack">
      <h2>Profile Privacy</h2>
      {visible !== null && online && (
        <label className="row">
          <input
            type="checkbox"
            role="switch"
            className="profile-switch"
            disabled={!online || visible === null || busy}
            checked={visible === true}
            onChange={(e) => {
              const setting = e.target.checked;
              lock(true);
              void s
                .act(async () => {
                  const { data, error } = await (
                    await accountClient(owner, false)
                  ).rpc("weight_visibility", { setting });
                  if (error) throw Error(error.message);
                  setVisible(data === true);
                })
                .finally(() => lock(false));
            }}
          />
          Share current weight with my connected gym partner
        </label>
      )}
      {online && visible === null && (
        <button className="link" onClick={() => reload((i) => i + 1)}>
          Refresh Privacy Setting
        </button>
      )}
      {!online && (
        <small>Reconnect to manage your picture, username and sharing.</small>
      )}
    </section>
  );
}
