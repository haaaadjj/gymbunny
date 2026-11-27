import { SubstitutePicker } from "./SubstitutePicker";
import { substitute } from "./substitute";
import { useLiveQuery } from "dexie-react-hooks";
import { reviewKey } from "./reviewTargets";
import { formatValues, markSet, setStatus } from "./sets";
import { NotifyPartner } from "../partner/Partner";
import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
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
  if (!value)
    return (
      <button className="button tonal" onClick={() => change(timer(initial))}>
        Start Rest Timer
      </button>
    );
  const left = remaining(value, now);
  return (
    <div className="panel stack">
      <h2>
        Rest · {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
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
          {value.end === null ? "Resume" : "Pause"}
        </button>
        <button className="link" onClick={() => change(timer(value.duration))}>
          Reset
        </button>
        <button className="link" onClick={() => change(null)}>
          Skip
        </button>
      </div>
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
    </div>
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
  return (
    <div className="narrow">
      {!active && editing && (
        <button className="link" onClick={() => setEditingId(undefined)}>
          Done Editing
        </button>
      )}
      <Heading
        title={v.name}
        overline={active ? "Active Workout" : "Workout History"}
      />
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
            {Math.floor((Date.parse(v.end!) - Date.parse(v.start)) / 1000) % 60}{" "}
            s
          </p>
        )}
      </div>
      {active && (
        <div className="section">
          <Rest
            value={v.timer}
            initial={s.prefs.rest}
            change={(timer) => mutate((v) => ({ ...v, timer }))}
          />
        </div>
      )}
      <Section
        title="Exercises"
        action={
          active && (
            <Link className="button secondary" to={"/exercises?to=" + row.key}>
              Add Exercise
            </Link>
          )
        }
      >
        <div className="stack">
          {!v.blocks.length && <p>Add an exercise to record your first set.</p>}
          {v.blocks.map((b, i) => {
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
      <div className="section row wrap">
        {!active && review?.value !== "closed" && (
          <Link className="button tonal" to={"/workout/" + row.id + "/review"}>
            Review Workout
          </Link>
        )}
        {!active && <NotifyPartner id={row.id} />}
        {active && (
          <button
            className="button"
            onClick={() =>
              void s.act(async () => {
                await finishSession(db, row.id);
                nav("/workout/" + row.id + "/review", { replace: true });
              })
            }
          >
            Finish Workout
          </button>
        )}
        <button
          className="link danger"
          onClick={() =>
            void s.act(async () => {
              if (
                confirm(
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
      </div>
    </div>
  );
}
