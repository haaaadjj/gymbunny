import {
  Ellipsis,
  Timer as TimerIcon,
  ChevronLeft,
  Pause,
  Play,
  SkipForward,
} from "lucide-react";
import { EditorSheet, OptionalDetails } from "../../components/UI";
import { SubstitutePicker } from "./SubstitutePicker";
import { substitute } from "./substitute";
import { useLiveQuery } from "dexie-react-hooks";
import { reviewKey } from "./reviewTargets";
import { formatValues, setStatus, markSet } from "./sets";
import { NotifyPartner } from "../partner/Partner";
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
import { remaining } from "./timer";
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
  const left = remaining(value, now);
  return (
    <div className="panel stack rest-clock">
      <h2>
        {modern ? <small>Rest Timer</small> : "Rest · "}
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
      <OptionalDetails collapse={modern} title="Timer Settings">
        {modern && (
          <button
            className="link"
            onClick={() => change(timer(value.duration))}
          >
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
      </OptionalDetails>
    </div>
  );
}
function Elapsed({ start }: { start: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const seconds = Math.max(0, Math.floor((now - Date.parse(start)) / 1000));
  return (
    <time aria-label="Elapsed workout time">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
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
  const [menu, showMenu] = useState(false);
  const [params, setParams] = useSearchParams();
  const [editingId, setEditingId] = useState<string>();
  const editing = editingId === id && s.prefs.interfaceStyle === "modern";
  const sessions = activeRows(s.rows, "session"),
    row = sessions.find((r) => r.id === id);
  const review = useLiveQuery(
    () => (id ? s.db?.meta.get(reviewKey(id)) : undefined),
    [id, s.db],
  );
  if (!row || !s.db)
    return <p>{s.loading ? "Loading workout…" : "Workout unavailable."}</p>;
  const v = row.data,
    db = s.db,
    active = v.state === "active",
    routine = activeRows(s.rows, "routine").find(
      (r) => r.id === v.routineId,
    )?.data;
  function mutate(fn: (v: Session) => Session) {
    void s.act(() =>
      edit(db, "session", row!.id, (old) => {
        if (!old || old.state !== v.state)
          throw Error("Workout state changed. Reopen this workout.");
        const next = fn(old);
        if (
          next.state === "finished" &&
          !next.blocks.some((b) => b.sets.some((t) => t.done))
        )
          throw Error("A completed workout must retain one completed set.");
        return next;
      }),
    );
  }
  if (!active && s.prefs.interfaceStyle === "modern" && !editing)
    return (
      <div className="narrow stack">
        <Heading
          title={v.name}
          action={
            <button className="link" onClick={() => setEditingId(id)}>
              Edit Workout
            </button>
          }
        />
        <p>
          {v.day} ·{" "}
          {Math.floor((Date.parse(v.end!) - Date.parse(v.start)) / 60000)} min{" "}
          {Math.floor((Date.parse(v.end!) - Date.parse(v.start)) / 1000) % 60} s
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
                    {setStatus(b.type, t)}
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
  const focus = active && s.prefs.interfaceStyle === "modern";
  const index = Math.max(
    0,
    v.blocks.findIndex((b) => b.id === params.get("exercise")),
  );
  const select = (n: number) =>
    setParams({ exercise: v.blocks[n].id }, { replace: true });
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
          if (focus) showMenu(false);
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
            <button className="link" onClick={finish}>
              Finish Workout
            </button>
            <button
              className="icon"
              aria-label="Workout Menu"
              onClick={() => showMenu(true)}
            >
              <Ellipsis />
            </button>
            {menu && (
              <EditorSheet
                modal
                title="Workout Menu"
                close={() => showMenu(false)}
              >
                <div className="stack">
                  <Link className="link" to={"/exercises?to=" + row.key}>
                    Add Exercise
                  </Link>{" "}
                  <OptionalDetails collapse title="Workout Details">
                    {fields}
                    <Link className="link" to="/settings">
                      Settings
                    </Link>
                  </OptionalDetails>
                  {discard}
                </div>
              </EditorSheet>
            )}
          </div>
          <div className="spread">
            <small>
              {v.blocks.length
                ? "Exercise " + (index + 1) + " of " + v.blocks.length
                : "Active Workout"}
            </small>
            <Elapsed start={v.start} />
          </div>
          {!!v.blocks.length && (
            <progress
              aria-label="Exercise position"
              max={v.blocks.length}
              value={index + 1}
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
          {!v.blocks.length && <p>Add an exercise to record your first set.</p>}
          {v.blocks.map((b, i) => {
            if (focus && i !== index) return null;
            const previous = sessions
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
                  x.exerciseId === b.exerciseId && x.sets.some((s) => s.done),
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
                              if (next.done && s.prefs.autoRest)
                                rest = timer(x.rest ?? s.prefs.rest);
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
        <>
          {rest}
          {!!v.blocks.length && (
            <div className="focus-next">
              <button
                className="button secondary"
                aria-label="Previous Exercise"
                disabled={index === 0}
                onClick={() => select(index - 1)}
              >
                Previous
              </button>
              {v.blocks[index + 1] ? (
                <button className="button" onClick={() => select(index + 1)}>
                  Next Exercise
                </button>
              ) : (
                <button className="button" onClick={finish}>
                  Review Workout
                </button>
              )}
            </div>
          )}
        </>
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
