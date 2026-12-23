import { Glyph } from "../routines/Appearance";
import { validColor } from "../../lib/theme";
import { routineIcon } from "../../lib/routineIcons";
import { Sheet } from "../routines/Sheet";
import { Ellipsis, Dumbbell, SmilePlus, ChevronDown } from "lucide-react";
import type { Panel } from "./SharedTraining";
import "./partner.css";

import { countLabel } from "../../lib/count";
import { DisclosureTitle } from "../../components/UI";
import {
  Member,
  SharedTraining,
  PartnerAvatar,
  reactions,
  type SharedDetails,
  type Reaction,
} from "./SharedTraining";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Users, ChevronRight } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { useStore } from "../../app/Store";
import { Heading, Section } from "../../components/UI";
import { partnerRpc, queueNotification, rememberPair } from "./api";
import type { AccountDB } from "../../data/local/db";
import type { Values } from "../../lib/model";

type Workout = {
  id: string;
  name: string;
  end: string;
  duration: number;
  routineColor?: string;
  routineIcon?: string;
  reaction: Reaction | null;
  blocks: { name: string; sets: Values[] }[];
};
type Alert = Pick<Workout, "id" | "name" | "end"> & { seen: boolean };
type Dashboard = SharedDetails & {
  pair: string;
  me: string;
  partner: string;
  mineToday: boolean;
  partnerToday: boolean;
  current: number;
  longest: number;
  history: Workout[];
  alerts: Alert[];
};

// Partner responses live only while this view is visible and online.
// Invalidate older requests on navigation, backgrounding and reconnect.
function usePartnerView<T extends { pair: string }>(
  db: AccountDB | null,
  rpc: string,
  page: number,
  tick: number,
) {
  const [data, set] = useState<T | null | undefined>(undefined);
  const [error, fail] = useState("");
  useEffect(() => {
    let generation = 0;
    let expiry: ReturnType<typeof setTimeout>;
    async function refresh() {
      const version = ++generation;
      if (!db || document.hidden || !navigator.onLine) {
        set(undefined);
        fail("Connect to view Gym Partner.");
        return;
      }
      try {
        const result = await partnerRpc<T | null>(
          db,
          rpc,
          rpc === "partner_dashboard" ? { page_number: page } : {},
        );
        if (version !== generation) return;
        clearTimeout(expiry);
        expiry = setTimeout(() => {
          set(undefined);
          fail("Connection expired. Refresh to view your partner.");
        }, 25000);
        set(result);
        fail("");
        await rememberPair(db, result?.pair ?? null);
      } catch {
        if (version === generation) {
          set(undefined);
          fail("Gym Partner is unavailable. Reconnect to try again.");
        }
      }
    }
    function reset() {
      set(undefined);
      void refresh();
    }
    reset();
    const timer = setInterval(refresh, 15000);
    window.addEventListener("offline", reset);
    window.addEventListener("online", reset);
    window.addEventListener("pagehide", reset);
    window.addEventListener("pageshow", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      generation++;
      clearInterval(timer);
      clearTimeout(expiry);
      window.removeEventListener("offline", reset);
      window.removeEventListener("online", reset);
      window.removeEventListener("pagehide", reset);
      window.removeEventListener("pageshow", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [db, rpc, page, tick]);
  return { data, error };
}
function PairIcon({ data }: { data: Dashboard | null | undefined }) {
  return data ? (
    <span
      className="avatar-pair"
      role="img"
      aria-label={data.me + " and " + data.partner}
    >
      <PartnerAvatar
        compact
        id={data.meId}
        name={data.me}
        photo={data.myPhoto}
      />
      <PartnerAvatar
        compact
        id={data.peerId}
        name={data.partner}
        photo={data.peerPhoto}
      />
    </span>
  ) : (
    <Users size={20} />
  );
}
export function PartnerSummary() {
  const { db } = useStore(),
    { data, error } = usePartnerView<Dashboard>(db, "partner_dashboard", 0, 0);
  const unread = data
    ? [...data.alerts, ...data.inbox].filter((n) => !n.seen).length
    : 0;
  return (
    <Link className="partner-summary panel stack" to="/partner">
      <div className="spread">
        <div className="row">
          <PairIcon data={data} />
          <div>
            <strong>
              Gym Partner{unread > 0 && " · " + unread + " unread"}
            </strong>
            <small>
              {data
                ? data.current + "-Day Shared Streak"
                : !db
                  ? "Sign in to connect"
                  : error
                    ? "Connect to view partner activity"
                    : data === null
                      ? "Connect with a partner"
                      : "Checking connection…"}
            </small>
          </div>
        </div>
        <ChevronRight size={18} />
      </div>
      {data?.goal && (
        <div className="goal-summary">
          <div className="spread">
            <small>Weekly Goal</small>
            <small>
              {data.myDays}/{data.goal} · {data.peerDays}/{data.goal} days
            </small>
          </div>
          <div className="row">
            {[
              [data.me, data.myDays],
              [data.partner, data.peerDays],
            ].map(([name, days]) => (
              <label key={name} className="goal-member">
                <small>{name}</small>
                <progress
                  aria-label={name + " weekly attendance"}
                  value={Number(days)}
                  max={data.goal!}
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </Link>
  );
}
export function PartnerLink() {
  const { db } = useStore();
  const { data } = usePartnerView<Dashboard>(db, "partner_dashboard", 0, 0);
  const unread = data
    ? [...data.alerts, ...data.inbox].filter((n) => !n.seen).length
    : 0;
  return (
    <Link className="item" to="/partner">
      <PairIcon data={data} />
      <div>
        Gym Partner
        {unread ? <strong> · {unread} unread</strong> : null}
      </div>
      <ChevronRight size={16} />
    </Link>
  );
}
export function NotifyPartner({ id }: { id: string }) {
  const { db, act, sync } = useStore();
  const pair = useLiveQuery(() => db?.meta.get("partner-id"), [db]);
  const [queued, set] = useState("");
  if (!db || !pair) return null;
  return (
    <button
      className="button tonal"
      disabled={queued === id}
      onClick={() =>
        void act(async () => {
          await queueNotification(db, id);
          set(id);
          sync.retry();
        })
      }
    >
      {queued === id ? "Notification requested" : "Notify Partner"}
    </button>
  );
}
function shortStamp(value: string) {
  const date = new Date(value);
  const today = new Date();
  const day =
    date.toDateString() === today.toDateString()
      ? "Today"
      : date.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year:
            today.getFullYear() !== date.getFullYear() ? "numeric" : undefined,
        });
  return (
    day +
    " · " +
    date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
  );
}
export function elapsedLabel(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  if (!minutes) return Math.floor(seconds) + " s";
  return minutes < 60
    ? minutes + " min"
    : Math.floor(minutes / 60) + " hr " + (minutes % 60) + " min";
}
export function Partner() {
  const { db, act, sync, prefs, confirmAction } = useStore();
  const modern = prefs.interfaceStyle === "modern";

  const [panel, open] = useState<Panel>(null);
  const [all, expand] = useState(false);
  const [picker, pick] = useState<string | null>(null);
  const [page, setPage] = useState(0),
    [tick, reload] = useState(0),
    [code, setCode] = useState(""),
    [invite, setInvite] = useState(""),
    [busy, setBusy] = useState(false);
  const { data, error } = usePartnerView<Dashboard>(
    db,
    "partner_dashboard",
    page,
    tick,
  );
  const input = useRef<HTMLInputElement>(null);
  const [hint, setHint] = useState("");
  const refresh = () => reload((i) => i + 1);
  const [feedback, setFeedback] = useState("");
  async function sharedAction(
    action: string,
    item: string | null = null,
    setting: string | null = null,
  ) {
    if (!db || !data || busy) return;
    setBusy(true);
    await act(async () => {
      try {
        await partnerRpc(db, "partner_action", {
          expected_pair: data.pair,
          action,
          item,
          setting,
        });
        if (["send", "propose", "timezone"].includes(action)) open(null);
        if (action === "accept") sync.retry();
        setFeedback(action === "send" ? "Routine sent." : "");
      } finally {
        refresh();
      }
    });
    setBusy(false);
  }
  async function change(action: string) {
    if (!db || busy) return;
    const entered = code.trim().toLowerCase();
    if (action === "join") {
      const message = !entered
        ? "Enter the invite code your partner shared with you."
        : entered === invite
          ? "This is your invite. Share it with your partner so they can connect from their account."
          : !/^[a-f0-9]{32}$/.test(entered)
            ? "Paste the full 32-character invite code."
            : "";
      setHint(message);
      if (message) {
        input.current?.focus();
        return;
      }
    }
    setBusy(true);
    await act(async () => {
      const result = await partnerRpc<string | null>(db, "partner_connection", {
        action,
        code: entered,
        expected_pair: data?.pair ?? null,
      });
      setInvite(action === "invite" ? (result ?? "") : "");
      setCode("");
      setPage(0);
      open(null);
      expand(false);
      pick(null);
      if (action !== "invite") await rememberPair(db, result);
      refresh();
    });
    setBusy(false);
  }

  const unread = data
    ? [...data.alerts, ...data.inbox].filter((n) => !n.seen).length
    : 0;
  const notifications = data && (
    <div className="notification-list">
      {data.inbox.map((n) => (
        <div className="panel stack" key={n.id}>
          <p>
            {modern ? (
              <>
                {!n.seen && (
                  <span className="unread-dot" role="img" aria-label="Unread" />
                )}
                {n.kind === "routine" ? (
                  <>
                    <Dumbbell size={16} /> {data.partner} shared {n.name}
                  </>
                ) : (
                  <>
                    {reactions[n.state as Reaction] ?? <Bell size={16} />}{" "}
                    {data.partner} reacted to {n.name}
                  </>
                )}
              </>
            ) : (
              <>
                {!n.seen && <strong>Unread · </strong>}
                {n.kind === "routine"
                  ? "Shared routine"
                  : reactions[n.state as Reaction] + " reaction"}{" "}
                · {n.name}
              </>
            )}
          </p>
          <small>
            {modern ? shortStamp(n.sent) : new Date(n.sent).toLocaleString()}
          </small>
          {n.kind === "routine" &&
            (n.state === "pending" ? (
              <div className="row">
                <button
                  className="button tonal"
                  disabled={busy}
                  onClick={() => void sharedAction("accept", n.id)}
                >
                  Accept Routine
                </button>
                <button
                  className="link"
                  disabled={busy}
                  onClick={() => void sharedAction("decline", n.id)}
                >
                  Decline Routine
                </button>
              </div>
            ) : (
              <small>{n.state === "accepted" ? "Accepted" : "Declined"}</small>
            ))}
          {!n.seen && (
            <button
              className="link"
              disabled={busy}
              onClick={() => void sharedAction("read", n.id)}
            >
              Mark as Read
            </button>
          )}
        </div>
      ))}
      {data.alerts.some((a) => !a.seen) && (
        <button
          className="link"
          onClick={() =>
            void act(async () => {
              await partnerRpc(db!, "partner_read", {
                expected_pair: data.pair,
                workout_ids: data.alerts
                  .filter((a) => !a.seen)
                  .map((a) => a.id),
              });
              refresh();
            })
          }
        >
          {modern ? "Mark workouts as read" : "Mark All as Read"}
        </button>
      )}
      {data.alerts.map((a) =>
        modern ? (
          <div className="panel stack" key={a.id}>
            <p>
              {!a.seen && (
                <span className="unread-dot" role="img" aria-label="Unread" />
              )}
              <Dumbbell size={16} /> {data.partner} completed {a.name}
            </p>
            <small>{shortStamp(a.end)}</small>
          </div>
        ) : (
          <p key={a.id}>
            {!a.seen && <strong>Unread · </strong>}
            {a.name} · {new Date(a.end).toLocaleString()}
          </p>
        ),
      )}
      {!data.inbox.length && !data.alerts.length && (
        <p>
          No notifications yet.
          {modern &&
            " Shared routines, workouts and reactions will appear here."}
        </p>
      )}
    </div>
  );
  const disconnect = (
    <button
      className="link danger"
      disabled={busy}
      onClick={async () => {
        open(null);
        if (
          await confirmAction(
            "Disconnect Partner",
            "Disconnect and end workout sharing for both accounts?",
          )
        )
          void change("disconnect");
      }}
    >
      Disconnect Partner
    </button>
  );
  return (
    <div className={modern ? "narrow buddy" : "narrow"}>
      <Heading
        title="Gym Partner"
        action={
          modern &&
          data &&
          !error && (
            <div className="buddy-actions">
              <button
                className="icon"
                aria-label={"Notifications, " + unread + " unread"}
                onClick={() => open("notifications")}
              >
                <Bell size={19} />
                {unread > 0 && <i />}
              </button>
              <button
                className="icon"
                aria-label="Partner Settings"
                onClick={() => open("settings")}
              >
                <Ellipsis size={20} />
              </button>
            </div>
          )
        }
      />
      {error ? (
        <div className="panel">
          <p>{error}</p>
          <button className="link" onClick={refresh}>
            Retry
          </button>
        </div>
      ) : data === undefined ? (
        <p>Checking connection…</p>
      ) : !data ? (
        <div className="panel stack">
          <h2>Connect with a Partner</h2>
          <p>
            Both of you can view each other’s completed workout history. Workout
            notes stay private.
          </p>
          <button
            className="button tonal"
            disabled={busy}
            onClick={() => void change("invite")}
          >
            Create Invite Code
          </button>
          {invite && (
            <p>
              Share this code within 15 minutes{" "}
              <code style={{ overflowWrap: "anywhere" }}>{invite}</code>
            </p>
          )}
          <form
            className="stack"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void change("join");
            }}
          >
            <label className="field">
              Partner’s invite code
              <input
                ref={input}
                aria-invalid={!!hint}
                aria-describedby="partner-code-help"
                value={code}
                required
                autoCapitalize="none"
                onChange={(e) => {
                  setCode(e.target.value);
                  setHint("");
                }}
              />
            </label>
            <p id="partner-code-help" aria-live="polite">
              {hint ||
                "Paste a code from your partner, or create an invite above and share it with them."}
            </p>
            <button type="submit" className="button" disabled={busy}>
              Connect
            </button>
          </form>
        </div>
      ) : (
        <>
          <div className={modern ? "buddy-pair" : "panel stack"}>
            {modern ? <div className="buddy-today">Today</div> : <h2>Today</h2>}
            <Member
              name={data.me}
              id={data.meId}
              photo={data.myPhoto}
              kg={data.myKg}
              completed={data.mineToday}
            />
            <Member
              name={data.partner}
              id={data.peerId}
              photo={data.peerPhoto}
              kg={data.partnerKg}
              completed={data.partnerToday}
            />

            {modern ? (
              <div className="buddy-streak">
                <strong>Shared Streak</strong>
                <span>{countLabel(data.current, "day")}</span>
                <small>Best · {countLabel(data.longest, "day")}</small>
              </div>
            ) : (
              <>
                <h3>Shared Streak</h3>
                <p>
                  {countLabel(data.current, "day")} current ·{" "}
                  {countLabel(data.longest, "day")} longest
                </p>
              </>
            )}
          </div>
          <SharedTraining
            panel={panel}
            open={modern ? open : undefined}
            disconnect={disconnect}
            key={data.pair}
            data={data}
            action={sharedAction}
            busy={busy}
          />
          {feedback && <p role="status">{feedback}</p>}
          {modern ? (
            panel === "notifications" && (
              <Sheet title="Notification History" close={() => open(null)}>
                {notifications}
              </Sheet>
            )
          ) : (
            <Section title="Notifications">{notifications}</Section>
          )}
          <Section
            title={
              modern
                ? all
                  ? "Workout History"
                  : "Recent Activity"
                : data.partner + "’s Workout History"
            }
            action={
              modern &&
              (all || data.history.length > 5) && (
                <button
                  className="link"
                  onClick={() => {
                    setPage(0);
                    expand(!all);
                    pick(null);
                  }}
                >
                  {all ? "Show Recent" : "View All"}
                </button>
              )
            }
          >
            <div className={modern ? "buddy-feed" : "stack"}>
              {(modern && !all ? data.history.slice(0, 5) : data.history).map(
                (w) => {
                  const reactionRow = (
                    <div
                      className="row"
                      role="group"
                      onMouseDown={
                        modern ? (e) => e.preventDefault() : undefined
                      }
                      aria-label="Workout reactions"
                    >
                      {(Object.keys(reactions) as Reaction[]).map((r) => (
                        <button
                          key={r}
                          className={
                            "button " + (w.reaction === r ? "" : "tonal")
                          }
                          aria-label={r}
                          aria-pressed={w.reaction === r}
                          disabled={busy}
                          onClick={() => {
                            pick(null);
                            void sharedAction(
                              "react",
                              w.id,
                              w.reaction === r ? null : r,
                            );
                          }}
                        >
                          {reactions[r]}
                        </button>
                      ))}
                    </div>
                  );
                  const exercises = w.blocks.map((b, i) => (
                    <div key={i}>
                      <h3>{b.name}</h3>
                      <ol>
                        {b.sets.map((s, j) => (
                          <li key={j}>
                            {[
                              s.kg !== null && s.kg + " kg",
                              s.reps !== null && s.reps + " reps",
                              s.seconds !== null && s.seconds + " s",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </li>
                        ))}
                      </ol>
                    </div>
                  ));

                  if (modern)
                    return (
                      <article key={w.id} className="buddy-workout">
                        <details>
                          <summary>
                            {w.routineColor && validColor(w.routineColor) ? (
                              <Glyph
                                icon={
                                  w.routineIcon
                                    ? routineIcon(w.routineIcon)
                                    : "dumbbell"
                                }
                                color={w.routineColor}
                              />
                            ) : (
                              <span className="buddy-glyph">
                                <Dumbbell size={18} />
                              </span>
                            )}
                            <span>
                              <strong>{w.name}</strong>
                              <small>{shortStamp(w.end)}</small>
                              <small>{elapsedLabel(w.duration)}</small>
                            </span>
                            <ChevronDown size={16} />
                          </summary>
                          <div className="buddy-sets">
                            {exercises.length ? (
                              exercises
                            ) : (
                              <small>No completed sets.</small>
                            )}
                          </div>
                        </details>
                        <div
                          className="buddy-react"
                          onBlur={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget))
                              pick(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              pick(null);
                              e.currentTarget.querySelector("button")?.focus();
                            }
                          }}
                        >
                          <button
                            aria-expanded={picker === w.id}
                            aria-label={
                              "React to " +
                              w.name +
                              (w.reaction ? ", " + w.reaction : "")
                            }
                            onClick={(e) => {
                              e.currentTarget.focus();
                              pick(picker === w.id ? null : w.id);
                            }}
                          >
                            {w.reaction ? (
                              reactions[w.reaction]
                            ) : (
                              <SmilePlus size={20} />
                            )}
                          </button>
                          {picker === w.id && reactionRow}
                        </div>
                      </article>
                    );
                  return (
                    <details className="panel" key={w.id}>
                      <DisclosureTitle>
                        {w.name} · {new Date(w.end).toLocaleString()}
                      </DisclosureTitle>
                      <p>
                        {Math.floor(w.duration / 60)} min{" "}
                        {Math.floor(w.duration % 60)} s
                      </p>
                      {reactionRow}
                      {exercises}
                    </details>
                  );
                },
              )}
              {!data.history.length && (
                <p>No completed workouts on this page.</p>
              )}
              {(!modern || all) && (
                <div className="row">
                  {page > 0 && (
                    <button className="link" onClick={() => setPage(page - 1)}>
                      Previous
                    </button>
                  )}
                  {data.history.length === 20 && (
                    <button className="link" onClick={() => setPage(page + 1)}>
                      Next
                    </button>
                  )}
                </div>
              )}
            </div>
          </Section>
          {!modern && disconnect}
        </>
      )}
    </div>
  );
}
