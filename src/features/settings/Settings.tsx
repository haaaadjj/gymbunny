import { Link, useNavigate } from "react-router-dom";
import { useStore } from "../../app/Store";
import { Heading } from "../../components/UI";
import { GuestSettings } from "../../app/GuestSettings";
import { Appearance } from "./Appearance";
import { edit } from "../../data/local/db";
import { defaults, type Preferences } from "../../lib/theme";
import { resolveConflict } from "../../data/sync/engine";
import { NumberField } from "../../components/Fields";
export function Settings() {
  const s = useStore(),
    nav = useNavigate(),
    db = s.db;
  const change = (p: Partial<Preferences>) =>
    void s.act(() =>
      edit(db!, "profile", db!.owner, (old) => ({ ...defaults, ...old, ...p })),
    );
  return (
    <div className="narrow">
      <Heading title="Settings" />
      <div className="stack">
        <section className="panel stack">
          <h2>Account</h2>
          {db ? (
            <>
              <p>{s.auth.username || "Account unlocked on this device"}</p>
              <button
                className="button secondary"
                onClick={() =>
                  void s.act(async () => {
                    if (navigator.onLine) await s.sync.flush();
                    if (
                      (await db.outbox.count()) &&
                      !confirm(
                        "Changes are pending on this device. Sign out and keep them for your next sign-in?",
                      )
                    )
                      return;
                    await s.auth.signOut();
                    nav("/");
                  })
                }
              >
                Sign out
              </button>
            </>
          ) : (
            <Link className="button" to="/auth">
              Sign in
            </Link>
          )}
        </section>
        {db ? (
          <>
            <Appearance prefs={s.prefs} change={change} />
            <section className="panel stack">
              <h2>Training preferences</h2>
              <label className="field">
                Weight unit
                <select
                  aria-label="Weight unit"
                  value={s.prefs.unit}
                  onChange={(e) =>
                    change({ unit: e.target.value as "kg" | "lb" })
                  }
                >
                  <option value="kg">Kilograms</option>
                  <option value="lb">Pounds</option>
                </select>
              </label>
              <NumberField
                integer
                max={3600}
                label="Default rest (seconds)"
                value={s.prefs.rest}
                onValue={(n) => {
                  if (n !== null) change({ rest: n });
                }}
              />
              <label className="row">
                <input
                  type="checkbox"
                  checked={s.prefs.autoRest}
                  onChange={(e) => change({ autoRest: e.target.checked })}
                />
                Automatic rest timers
              </label>
            </section>
            <section className="panel stack">
              <h2>Synchronization</h2>
              <p role="status">
                {s.sync.status || "Checking connection"} · {s.sync.count}{" "}
                pending
              </p>
              <button className="button secondary" onClick={s.sync.retry}>
                Retry synchronization
              </button>
              {s.sync.status.includes("Sign in") && (
                <Link className="link" to="/auth">
                  Sign in again
                </Link>
              )}
              {s.sync.conflicts.map((c) => (
                <div className="stack" key={c.key}>
                  <h3>Resolve {c.remote.kind} conflict</h3>
                  <small>
                    {"name" in c.remote.data ? c.remote.data.name : c.key}
                  </small>
                  <div className="row wrap">
                    {(["remote", "local", "copy"] as const)
                      .filter(
                        (v) =>
                          v !== "copy" ||
                          ["routine", "session"].includes(c.remote.kind),
                      )
                      .map((v) => (
                        <button
                          className="button tonal"
                          key={v}
                          onClick={() =>
                            void s.act(() => resolveConflict(db, c.key, v))
                          }
                        >
                          {v === "remote"
                            ? "Use cloud version"
                            : v === "local"
                              ? "Keep device version"
                              : "Save separate copy"}
                        </button>
                      ))}
                  </div>
                </div>
              ))}
            </section>
          </>
        ) : (
          <GuestSettings />
        )}
      </div>
    </div>
  );
}
