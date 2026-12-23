import { ChevronRight, ChevronLeft } from "lucide-react";
import { useLocation } from "react-router-dom";
import { goalForWeek, mondayOf } from "../progress/weekly";
import { localDate } from "../../lib/dates";
import { Sheet } from "../routines/Sheet";
import { WeeklyGoalField } from "./WeeklyGoalField";
import { Privacy } from "../profile/Account";
import { useOnline } from "../profile/useOnline";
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
  const online = useOnline();
  const change = (p: Partial<Preferences>) =>
    void s.act(() =>
      edit(db!, "profile", db!.owner, (old) => ({ ...defaults, ...old, ...p })),
    );
  const modern = s.prefs.interfaceStyle === "modern";
  const { hash } = useLocation();
  const needsRetry =
    online &&
    !!(s.sync.status.includes("failed") || s.sync.count) &&
    s.sync.status !== "Synchronizing…" &&
    !s.sync.conflicts.length;
  const signOut = db && (
    <button
      className={modern ? "link danger sign-out" : "button secondary"}
      onClick={() =>
        void s.act(async () => {
          if (navigator.onLine) await s.sync.flush();
          if (
            (await db.outbox.count()) &&
            !(await s.confirmAction(
              "Sign Out",
              "Changes are pending on this device. Sign out and keep them for your next sign-in?",
            ))
          )
            return;
          await s.auth.signOut();
          nav("/");
        })
      }
    >
      Sign Out
    </button>
  );
  const syncPanel = db && (
    <section className="panel stack">
      <h2>Synchronization</h2>
      <p role="status">
        {s.sync.status || "Checking connection"} · {s.sync.count} pending
      </p>
      {(!modern || needsRetry) && (
        <button className="button secondary" onClick={s.sync.retry}>
          Retry Synchronization
        </button>
      )}
      {s.sync.status.includes("Sign in") && (
        <Link className="link" to="/auth">
          Sign In Again
        </Link>
      )}
      {s.sync.conflicts.map((c) => (
        <div className="stack" key={c.key}>
          <h3>
            Resolve {c.remote.kind[0].toUpperCase() + c.remote.kind.slice(1)}{" "}
            Conflict
          </h3>
          <small>{"name" in c.remote.data ? c.remote.data.name : c.key}</small>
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
                    ? "Use Cloud Version"
                    : v === "local"
                      ? "Keep Device Version"
                      : "Save Separate Copy"}
                </button>
              ))}
          </div>
        </div>
      ))}
    </section>
  );
  if (modern && db) {
    const goal = goalForWeek(s.prefs.weeklyGoals ?? [], mondayOf(localDate()));
    const row = (name: string, to: string, value = "") => (
      <Link className="pref-row" to={to}>
        {name}
        <small>{value}</small>
        <ChevronRight size={16} />
      </Link>
    );
    const back = (
      <Link className="link" to="/settings" replace>
        <ChevronLeft size={18} /> Settings
      </Link>
    );
    if (hash === "#appearance" || hash === "#privacy" || hash === "#sync")
      return (
        <div className="narrow stack">
          {back}
          {hash === "#appearance" ? (
            <Appearance prefs={s.prefs} change={change} />
          ) : hash === "#privacy" ? (
            <Privacy owner={db.owner} online={online} />
          ) : (
            syncPanel
          )}
        </div>
      );
    const training = hash === "#training";
    return (
      <div className="narrow preferences">
        <Heading title="Settings" />
        <section>
          <h2>Account</h2>
          <div className="pref-group">
            {row("Profile", "/profile", s.auth.username)}
          </div>
        </section>
        <section>
          <h2>Training</h2>
          <div className="pref-group">
            {row("Weekly workout goal", "#weekly-goal", goal + " days")}
            {row("Weight unit", "#training", s.prefs.unit)}
            {row("Default rest", "#training", s.prefs.rest + " s")}
            <label className="pref-row">
              Automatic rest timers
              <input
                type="checkbox"
                role="switch"
                checked={s.prefs.autoRest}
                onChange={(e) => change({ autoRest: e.target.checked })}
              />
            </label>
          </div>
        </section>
        <section>
          <h2>Preferences</h2>
          <div className="pref-group">
            {row("Appearance", "#appearance", s.prefs.theme)}
            {row("Privacy", "#privacy")}
          </div>
        </section>
        <section>
          <h2>Data</h2>
          <div className="pref-group">
            {row(
              "Synchronization",
              "#sync",
              !online
                ? "Offline"
                : s.sync.conflicts.length
                  ? "Resolve conflict"
                  : s.sync.count
                    ? s.sync.count + " pending"
                    : s.sync.status === "Synced"
                      ? "Synced"
                      : "",
            )}
          </div>
        </section>
        {signOut}
        {(training || hash === "#weekly-goal") && (
          <Sheet
            title={training ? "Training" : "Weekly goal"}
            close={() => nav("/settings", { replace: true })}
          >
            {training ? (
              <TrainingPreferences hideAuto />
            ) : (
              <WeeklyGoalField db={db} />
            )}
          </Sheet>
        )}
      </div>
    );
  }
  return (
    <div className="narrow">
      <Heading title="Settings" />
      <div className="stack">
        <section className="panel stack">
          <h2>Account</h2>
          {db ? (
            <>
              <p>{s.auth.username || "Account unlocked on this device"}</p>
              {signOut}
            </>
          ) : (
            <Link className="button" to="/auth">
              Sign In
            </Link>
          )}
        </section>
        {db ? (
          <>
            <Privacy owner={db.owner} online={online} />
            <Appearance prefs={s.prefs} change={change} />
            <section className="panel stack">
              <h2>Training Preferences</h2>
              <WeeklyGoalField db={db} />
              <TrainingPreferences />
            </section>
            {syncPanel}
          </>
        ) : (
          <GuestSettings />
        )}
      </div>
    </div>
  );
}

export function TrainingPreferences({
  hideAuto = false,
}: { hideAuto?: boolean } = {}) {
  const s = useStore(),
    db = s.db;
  const change = (p: Partial<Preferences>) =>
    void s.act(() =>
      edit(db!, "profile", db!.owner, (old) => ({ ...defaults, ...old, ...p })),
    );
  return (
    <>
      {" "}
      <label className="field">
        Weight unit
        <select
          aria-label="Weight unit"
          value={s.prefs.unit}
          onChange={(e) => change({ unit: e.target.value as "kg" | "lb" })}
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
      {!hideAuto && (
        <label className="row">
          <input
            type="checkbox"
            checked={s.prefs.autoRest}
            onChange={(e) => change({ autoRest: e.target.checked })}
          />
          Automatic rest timers
        </label>
      )}
    </>
  );
}
