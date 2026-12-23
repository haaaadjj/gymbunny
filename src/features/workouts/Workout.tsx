import { appendExercises } from "./sessionChanges";
import { SessionPicker } from "./SessionPicker";
import { TrainingPreferences } from "../settings/Settings";
import { ArrowUp, ArrowDown } from "lucide-react";
import { prettyDate } from "../../lib/dates";
import {
  ChevronRight,
  Ellipsis,
  List,
  Repeat2,
  Pencil,
  SlidersHorizontal,
  Plus,
  Trash2,
  Settings2,
  Timer as TimerIcon,
  ChevronLeft,
  Pause,
  Play,
  SkipForward,
} from "lucide-react";
import { EditorSheet } from "../../components/UI";
import { SubstitutePicker } from "./SubstitutePicker";
import { substitute } from "./substitute";
import { useLiveQuery } from "dexie-react-hooks";
import { reviewKey } from "./reviewTargets";
import { formatValues, setStatus, markSet } from "./sets";
import { elapsedLabel, NotifyPartner } from "../partner/Partner";
import { useState, useEffect } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useStore } from "../../app/Store";
import { activeRows, edit, remove } from "../../data/local/db";
import { Heading, Section } from "../../components/UI";
import { NumberField, TextField } from "../../components/Fields";
import { type Session, type Timer } from "../../lib/model";
import { BlockEditor, moveBlock } from "./BlockEditor";
import { finishSession } from "./actions";
import { reconcileTimer, remaining } from "./timer";
function timer(duration: number): Timer {
  return { end: Date.now() + duration * 1000, remaining: duration, duration };
}
function Rest({
  value,
  change,
  initial,
}: {
  value: Timer | null;
  change: (v: Timer | null) => void;
  initial: number;
}) {
  const modern = useStore().prefs.interfaceStyle === "modern";
  const [timerSettings, showTimerSettings] = useState(false);
  const [now, clock] = useState(Date.now);
  useEffect(() => {
    if (!value?.end) return;
    const tick = () => clock(Date.now());
    tick();
    const id = setInterval(tick, 350);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [value?.end]);
  if (!value && modern)
    return (
      <div className="panel rest-idle">
        <TimerIcon size={20} />
        <div>
          <small>Rest Timer</small>
          <strong>
            {Math.floor(initial / 60)}:{String(initial % 60).padStart(2, "0")}
          </strong>
        </div>
        <button
          className="icon"
          aria-label="Start Rest Timer"
          onClick={() => change(timer(initial))}
        >
          <Play size={18} />
        </button>
      </div>
    );
  if (!value)
    return (
      <button className="button tonal" onClick={() => change(timer(initial))}>
        Start Rest Timer
      </button>
    );
  const timerFields = (
    <>
      {modern && (
        <button className="link" onClick={() => change(timer(value.duration))}>
          Reset
        </button>
      )}
      <NumberField
        label="Rest duration (s)"
        integer
        max={3600}
        value={value.duration}
        onValue={(n) => {
          if (n !== null)
            change(
              value.end === null
                ? { duration: n, remaining: n, end: null }
                : timer(n),
            );
        }}
      />
    </>
  );
  const left = remaining(value, now);
  if (modern && left === 0)
    return (
      <div className="panel rest-idle" role="status">
        <TimerIcon size={18} />
        Rest Complete
        <button className="link" onClick={() => change(timer(value.duration))}>
          Restart
        </button>
        <button className="link" onClick={() => change(null)}>
          Dismiss
        </button>
      </div>
    );
  return (
    <div className="panel stack rest-clock">
      <h2>
        {modern ? (
          <small>{value.end === null ? "Rest Paused" : "Resting"}</small>
        ) : (
          "Rest · "
        )}
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </h2>
      <div className="row wrap">
        <button
          className="button tonal"
          onClick={() =>
            change(
              value.end === null
                ? { ...value, end: Date.now() + value.remaining * 1000 }
                : {
                    ...value,
                    end: null,
                    remaining: remaining(value, Date.now()),
                  },
            )
          }
        >
          {modern ? (
            value.end === null ? (
              <Play aria-label="Resume" size={18} />
            ) : (
              <Pause aria-label="Pause" size={18} />
            )
          ) : value.end === null ? (
            "Resume"
          ) : (
            "Pause"
          )}
        </button>
        {!modern && (
          <button
            className="link"
            onClick={() => change(timer(value.duration))}
          >
            Reset
          </button>
        )}
        <button className="link" onClick={() => change(null)}>
          {modern ? <SkipForward aria-label="Skip" size={18} /> : "Skip"}
        </button>
      </div>
      {modern && (
        <button
          className="timer-options"
          aria-label="Timer Settings"
          onClick={() => showTimerSettings(true)}
        >
          <Settings2 size={16} />
        </button>
      )}
      {modern
        ? timerSettings && (
            <EditorSheet
              modal
              title="Timer Settings"
              close={() => showTimerSettings(false)}
            >
              {timerFields}
            </EditorSheet>
          )
        : timerFields}
    </div>
  );
}
function Elapsed({ start }: { start: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const modern = useStore().prefs.interfaceStyle === "modern";
  const seconds = Math.max(0, Math.floor((now - Date.parse(start)) / 1000));
  return (
    <time aria-label="Elapsed workout time">
      {modern && seconds >= 3600
        ? Math.floor(seconds / 3600) +
          " hr " +
          Math.floor((seconds % 3600) / 60) +
          " min"
        : Math.floor(seconds / 60) +
          ":" +
          String(seconds % 60).padStart(2, "0")}
    </time>
  );
}
export function Drafts() {
  const s = useStore();
  return (
    <>
      <Heading title="Choose a Workout to Resume" />
      {activeRows(s.rows, "session")
        .filter((r) => r.data.state === "active")
        .map((r) => (
          <Link className="item" key={r.id} to={"/workout/" + r.id}>
            {r.data.name} · {new Date(r.data.start).toLocaleString()}
          </Link>
        ))}
    </>
  );
}
export function Workout() {
  const s = useStore(),
    { id } = useParams(),
    nav = useNavigate();
  const [notice, announce] = useState("");
  const [menu, showMenu] = useState("");
  const [params, setParams] = useSearchParams();
  const [editingId, setEditingId] = useState<string>();
  const editing = editingId === id && s.prefs.interfaceStyle === "modern";
  const sessions = activeRows(s.rows, "session"),
    row = sessions.find((r) => r.id === id);
  const review = useLiveQuery(
    () =>
      id && row?.data.state === "finished"
        ? s.db?.meta.get(reviewKey(id))
        : undefined,
    [id, s.db, row?.data.state],
  );
  if (!row || !s.db)
    return <p>{s.loading ? "Loading workout…" : "Workout unavailable."}</p>;
  const v = row.data,
    db = s.db,
    active = v.state === "active",
    routine = activeRows(s.rows, "routine").find(
      (r) => r.id === v.routineId,
    )?.data;
  const focus = active && s.prefs.interfaceStyle === "modern";
  function mutate(fn: (v: Session) => Session, saved?: () => void) {
    return s.act(async () => {
      await edit(db, "session", row!.id, (old) => {
        if (!old || old.state !== v.state)
          throw Error("Workout state changed. Reopen this workout.");
        const next = focus ? reconcileTimer(fn(old)) : fn(old);
        if (
          next.state === "finished" &&
          !next.blocks.some((b) => b.sets.some((t) => t.done))
        )
          throw Error("A completed workout must retain one completed set.");
        return next;
      });
      saved?.();
    });
  }
  if (!active && s.prefs.interfaceStyle === "modern" && !editing)
    return (
      <div className="narrow stack">
        <Link className="link" to="/progress">
          ‹ Workout History
        </Link>
        <Heading
          title={v.name}
          action={
            <button className="link" onClick={() => setEditingId(id)}>
              Edit Workout
            </button>
          }
        />
        <p>
          {prettyDate(v.day!, { dateStyle: "medium" })} ·{" "}
          {elapsedLabel((Date.parse(v.end!) - Date.parse(v.start)) / 1000)}
        </p>
        {v.notes && <p>{v.notes}</p>}
        {v.blocks.map((b) => (
          <Section key={b.id} title={b.name}>
            <div className="panel stack">
              {b.notes && <small>{b.notes}</small>}
              {b.sets.map((t, i) => (
                <div className="spread" key={t.id}>
                  <strong>Set {i + 1}</strong>
                  <span>
                    {!t.done && !t.skipped
                      ? "Not performed"
                      : setStatus(b.type, t)}
                    {t.done &&
                      " · " + formatValues(b.type, t.actual, s.prefs.unit)}
                  </span>
                </div>
              ))}
            </div>
          </Section>
        ))}
        {review?.value !== "closed" && (
          <Link className="link" to={"/workout/" + row.id + "/review"}>
            Review Workout
          </Link>
        )}
        <NotifyPartner id={row.id} />
      </div>
    );

  const index = Math.max(
    0,
    v.blocks.findIndex((b) => b.id === params.get("exercise")),
  );
  const select = (n: number) =>
    setParams({ exercise: v.blocks[n].id }, { replace: true });
  const current = v.blocks[index];
  const sets = v.blocks.flatMap((b) => b.sets);
  const updateCurrent = (
    patch: Partial<Pick<Session["blocks"][number], "rest" | "notes">>,
  ) =>
    mutate((session) => ({
      ...session,
      blocks: session.blocks.map((b) =>
        b.id === current.id ? { ...b, ...patch } : b,
      ),
    }));
  const logged = sets.filter((t) => t.done || t.skipped).length;
  const action = (label: string, Icon = ChevronRight) => (
    <button className="menu-action" onClick={() => showMenu(label)}>
      <Icon size={17} />
      {label}
      <ChevronRight size={16} />
    </button>
  );
  const finish = () =>
    void s.act(async () => {
      await finishSession(db, row.id);
      nav("/workout/" + row.id + "/review", { replace: true });
    });
  const rest = active && (
    <div className="section">
      <Rest
        value={v.timer}
        initial={focus ? (v.blocks[index]?.rest ?? s.prefs.rest) : s.prefs.rest}
        change={(timer) => mutate((v) => ({ ...v, timer }))}
      />
    </div>
  );
  const fields = (
    <div className="panel stack">
      <TextField
        required
        label="Workout name"
        value={v.name}
        onValue={(name) => mutate((v) => ({ ...v, name }))}
      />
      <TextField
        label="Workout notes"
        area
        value={v.notes}
        onValue={(notes) => mutate((v) => ({ ...v, notes }))}
      />
      {!active && (
        <p>
          {v.day} ·{" "}
          {Math.floor((Date.parse(v.end!) - Date.parse(v.start)) / 60000)} min{" "}
          {Math.floor((Date.parse(v.end!) - Date.parse(v.start)) / 1000) % 60} s
        </p>
      )}
    </div>
  );
  const discard = (
    <button
      className="link danger"
      onClick={() =>
        void s.act(async () => {
          if (focus) showMenu("");
          if (
            await s.confirmAction(
              active ? "Discard Workout" : "Delete Workout",
              active
                ? "Discard this workout?"
                : "Delete this completed workout?",
            )
          ) {
            await remove(db, "session", row.id);
            nav(active ? "/" : "/progress");
          }
        })
      }
    >
      {focus && <Trash2 size={17} />}{" "}
      {active ? "Discard Workout" : "Delete Workout"}
    </button>
  );
  return (
    <div className={"narrow " + (focus ? "focus-session" : "")}>
      {focus ? (
        <>
          <div className="focus-bar">
            <Link className="link" aria-label="Back to Home" to="/">
              <ChevronLeft />
            </Link>
            <strong>{v.name}</strong>
            <button
              className="link"
              aria-label="Finish Workout"
              onClick={finish}
            >
              Finish
            </button>
            <button
              className="icon"
              aria-label="Workout Menu"
              onClick={() => {
                announce("");
                showMenu("Workout Menu");
              }}
            >
              <Ellipsis />
            </button>
            {menu && (
              <EditorSheet
                modal
                key={menu}
                title={menu}
                close={() => showMenu("")}
              >
                {menu === "Workout Menu" && (
                  <div className="workout-actions">
                    {action("Manage Exercises", List)}
                    {current?.sets.some((t) => !t.done && !t.skipped) &&
                      action("Substitute Exercise", Repeat2)}
                    {current &&
                      action("Current Exercise Options", SlidersHorizontal)}
                    {action("Workout Details", Pencil)}
                    {action("Workout Settings", Settings2)}
                    <div className="menu-destructive">{discard}</div>
                  </div>
                )}
                <div className="stack">
                  {menu === "Workout Settings" && (
                    <>
                      <small>
                        Account preferences · Changes apply now and to future
                        workouts. Running timers keep their remaining time.
                      </small>
                      <TrainingPreferences />
                    </>
                  )}
                  {menu === "Current Exercise Options" && current && (
                    <>
                      <strong>{current.name} · This workout only</strong>
                      <NumberField
                        integer
                        max={3600}
                        label={"Rest (seconds, default " + s.prefs.rest + ")"}
                        value={current.rest}
                        onValue={(rest) => updateCurrent({ rest })}
                      />
                      <TextField
                        area
                        label="Exercise notes"
                        value={current.notes}
                        onValue={(notes) => updateCurrent({ notes })}
                      />
                    </>
                  )}
                  {menu === "Workout Details" && fields}
                  {menu === "Manage Exercises" && (
                    <>
                      {action("Add Exercise", Plus)}
                      {v.blocks.map((b, i) => (
                        <div
                          className="session-block"
                          key={b.id}
                          aria-current={i === index}
                        >
                          <button
                            onClick={() => {
                              select(i);
                              showMenu("");
                            }}
                          >
                            {b.name}
                            <small>
                              {b.sets.filter((t) => t.done || t.skipped).length}
                              /{b.sets.length} logged
                              {i === index ? " · Current" : ""}
                            </small>
                          </button>
                          {[-1, 1].map((d) => (
                            <button
                              key={d}
                              disabled={!v.blocks[i + d]}
                              aria-label={
                                "Move " + b.name + (d < 0 ? " up" : " down")
                              }
                              onClick={() => {
                                select(index);
                                void mutate((session) => ({
                                  ...session,
                                  blocks: moveBlock(session.blocks, b.id, d),
                                }));
                              }}
                            >
                              {d < 0 ? (
                                <ArrowUp size={17} />
                              ) : (
                                <ArrowDown size={17} />
                              )}
                            </button>
                          ))}
                          <button
                            aria-label={"Remove " + b.name}
                            className="danger"
                            onClick={() => {
                              showMenu("");
                              void s.act(async () => {
                                if (
                                  await s.confirmAction(
                                    "Remove Exercise",
                                    "Remove " +
                                      b.name +
                                      " and all its sets from this workout?",
                                  )
                                )
                                  await mutate((session) => ({
                                    ...session,
                                    blocks: session.blocks.filter(
                                      (x) => x.id !== b.id,
                                    ),
                                  }));
                              });
                            }}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      ))}
                    </>
                  )}
                  {(menu === "Add Exercise" ||
                    (menu === "Substitute Exercise" && current)) && (
                    <SessionPicker
                      limit={200 - v.blocks.length}
                      block={menu === "Add Exercise" ? undefined : current}
                      save={(items) => {
                        let destination = "";
                        return mutate(
                          (session) => {
                            if (menu === "Add Exercise")
                              return appendExercises(session, items);
                            const at = session.blocks.findIndex(
                              (b) => b.id === current.id,
                            );
                            if (
                              at < 0 ||
                              !session.blocks[at].sets.some(
                                (t) => !t.done && !t.skipped,
                              )
                            )
                              throw Error("No remaining sets to replace.");
                            const blocks = substitute(
                              session.blocks,
                              current.id,
                              items[0],
                              routine?.blocks.find((b) => b.id === current.id),
                            );
                            destination = blocks[at].id;
                            return { ...session, blocks };
                          },
                          () => {
                            if (destination)
                              setParams(
                                { exercise: destination },
                                { replace: true },
                              );
                            announce(
                              (destination
                                ? "Replaced remaining sets with "
                                : "Added ") +
                                items.map((e) => e.name).join(", "),
                            );
                            showMenu("");
                          },
                        );
                      }}
                    />
                  )}
                </div>
              </EditorSheet>
            )}
          </div>
          <div className="spread">
            <button
              className="link manage-current"
              aria-label="Manage Exercises"
              onClick={() => showMenu("Manage Exercises")}
            >
              <List size={18} />
              {v.blocks.length
                ? "Exercise " + (index + 1) + " of " + v.blocks.length
                : "Exercises"}
            </button>
            <small>
              {logged}/{sets.length} sets
            </small>
            <Elapsed start={v.start} />
          </div>{" "}
          {notice && <small role="status">{notice}</small>}
          {!!v.blocks.length && (
            <progress
              aria-label="Resolved workout sets"
              max={sets.length || 1}
              value={logged}
            />
          )}
        </>
      ) : (
        <>
          {!active && editing && (
            <button className="link" onClick={() => setEditingId(undefined)}>
              Done Editing
            </button>
          )}
          <Heading
            title={v.name}
            overline={active ? "Active Workout" : "Workout History"}
          />
          {fields}
          {rest}
        </>
      )}
      <Section
        title="Exercises"
        action={
          active &&
          !focus && (
            <Link className="button secondary" to={"/exercises?to=" + row.key}>
              Add Exercise
            </Link>
          )
        }
      >
        <div className="stack">
          {!v.blocks.length &&
            (focus ? (
              <button
                className="button"
                onClick={() => showMenu("Add Exercise")}
              >
                Add Exercise
              </button>
            ) : (
              <p>Add an exercise to record your first set.</p>
            ))}
          {v.blocks.map((b, i) => {
            if (focus && i !== index) return null;
            const previous = focus
              ? undefined
              : sessions
                  .filter(
                    (r) =>
                      r.data.state === "finished" &&
                      r.id !== row.id &&
                      r.data.end! <= v.start,
                  )
                  .sort((a, b) => b.data.end!.localeCompare(a.data.end!))
                  .flatMap((r) => r.data.blocks)
                  .find(
                    (x) =>
                      x.exerciseId === b.exerciseId &&
                      x.sets.some((s) => s.done),
                  );
            return (
              <BlockEditor
                key={b.id}
                block={b}
                index={i}
                total={v.blocks.length}
                mode={active ? "active" : "finished"}
                previous={previous}
                substitute={
                  active && (
                    <SubstitutePicker
                      block={b}
                      onPick={(ex) =>
                        mutate((v) => ({
                          ...v,
                          blocks: substitute(
                            v.blocks,
                            b.id,
                            ex,
                            routine?.blocks.find((x) => x.id === b.id),
                          ),
                        }))
                      }
                    />
                  )
                }
                change={(fn) =>
                  mutate((v) => ({
                    ...v,
                    blocks: v.blocks.map((x) => (x.id === b.id ? fn(x) : x)),
                  }))
                }
                move={(d) =>
                  mutate((v) => ({
                    ...v,
                    blocks: moveBlock(v.blocks, b.id, d),
                  }))
                }
                remove={() =>
                  mutate((v) => ({
                    ...v,
                    blocks: v.blocks.filter((x) => x.id !== b.id),
                  }))
                }
                mark={(id, status) =>
                  mutate((v) => {
                    let rest = v.timer;
                    const blocks = v.blocks.map((x) =>
                      x.id !== b.id
                        ? x
                        : {
                            ...x,
                            sets: x.sets.map((t) => {
                              if (t.id !== id) return t;
                              const next = markSet(x.type, t, status);
                              if (
                                focus &&
                                !t.done &&
                                !t.skipped &&
                                status === "Completed"
                              ) {
                                const key =
                                  x.type === "timed" ? "seconds" : "reps";
                                next.actual[key] =
                                  t.actual[key] ?? next.actual[key];
                              }
                              if (
                                next.done &&
                                s.prefs.autoRest &&
                                (!focus || (!t.done && !t.skipped))
                              )
                                rest = {
                                  ...timer(x.rest ?? s.prefs.rest),
                                  ...(focus && { triggerSetId: t.id }),
                                };
                              return next;
                            }),
                          },
                    );
                    return { ...v, blocks, timer: rest };
                  })
                }
              />
            );
          })}
        </div>
      </Section>
      {focus && (
        <footer className="workout-dock">
          {rest}
          {!!v.blocks.length && (
            <div className="focus-next">
              {index > 0 && (
                <button
                  className="button secondary"
                  aria-label="Previous Exercise"
                  onClick={() => select(index - 1)}
                >
                  Previous
                </button>
              )}
              {v.blocks[index + 1] ? (
                <button className="button" onClick={() => select(index + 1)}>
                  Next Exercise
                </button>
              ) : (
                <button
                  className="button secondary"
                  onClick={() => showMenu("Add Exercise")}
                >
                  <Plus size={18} /> Add Exercise
                </button>
              )}
            </div>
          )}
        </footer>
      )}
      <div className="section row wrap">
        {!active && review?.value !== "closed" && (
          <Link className="button tonal" to={"/workout/" + row.id + "/review"}>
            Review Workout
          </Link>
        )}
        {!active && <NotifyPartner id={row.id} />}
        {active && !focus && (
          <button className="button" onClick={finish}>
            Finish Workout
          </button>
        )}
        {!focus && discard}
      </div>
    </div>
  );
}
