import { routineColor, routineColorName } from "./colors";
import { Appearance, RoutineBadge } from "./Appearance";
import type { RoutineIcon } from "../../lib/routineIcons";
import { countLabel } from "../../lib/count";
import { DisclosureTitle } from "../../components/UI";
import { useState } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useSearchParams,
  useParams,
} from "react-router-dom";
import {
  BookOpen,
  Plus,
  Copy,
  Play,
  Layers3,
  ChevronRight,
} from "lucide-react";
import { useStore } from "../../app/Store";
import { Heading, Section, Empty } from "../../components/UI";
import { TextField } from "../../components/Fields";
import { edit, remove, activeRows } from "../../data/local/db";
import { uuid, type Routine, type RecordRow } from "../../lib/model";
import { duplicateRoutine, startWorkout } from "../workouts/actions";
import { BlockEditor, moveBlock } from "../workouts/BlockEditor";
import { suggest } from "../recommendations/rank";
import { formatValues, newBlock } from "../workouts/sets";
import { unique } from "../exercises/filterLibrary";
export function Routines() {
  const s = useStore();
  if (!s.auth.ready || s.loading) return <p>Loading routines…</p>;
  if (s.prefs.interfaceStyle !== "modern")
    return <Navigate to="/plan" replace />;
  const rows = activeRows(s.rows, "routine");
  return (
    <>
      <Heading
        title="Routines"
        action={
          rows.length > 0 && (
            <Link className="link" to="/routine/new">
              <Plus size={17} />
              Create Routine
            </Link>
          )
        }
      />
      <RoutineList rows={rows} />
      <Link className="item panel library-entry" to="/exercises">
        <BookOpen size={20} />
        <strong>Exercise Library</strong>
        <ChevronRight size={18} />
      </Link>
    </>
  );
}
export function RoutineList({ rows }: { rows: RecordRow<"routine">[] }) {
  const modern = useStore().prefs.interfaceStyle === "modern";
  return rows.length ? (
    <div className="list">
      {rows.map((r) => {
        const color = routineColor(r.id, r.data.color);
        return (
          <Link className="item" key={r.id} to={"/routine/" + r.id}>
            {modern ? (
              <RoutineBadge row={r} />
            ) : (
              <span className="tile-icon routine-icon" aria-hidden>
                <Layers3 size={20} />
              </span>
            )}
            <div>
              <strong>
                {r.data.name}
                {!modern && (
                  <span
                    className="routine-dot"
                    role="img"
                    aria-label={"Routine color: " + routineColorName(color)}
                    style={{ backgroundColor: color }}
                  />
                )}
              </strong>
              <small>
                {countLabel(r.data.blocks.length, "exercise")} ·{" "}
                {countLabel(
                  r.data.blocks.reduce((n, b) => n + b.sets.length, 0),
                  "set",
                )}
              </small>
            </div>
            <ChevronRight size={18} />
          </Link>
        );
      })}
    </div>
  ) : (
    <Empty
      icon={<Layers3 />}
      title="No Saved Routines Yet"
      action={
        <Link className="button secondary" to="/routine/new">
          <Plus size={16} />
          Create Routine
        </Link>
      }
    >
      Save a workout you want to repeat.
    </Empty>
  );
}
export function NewRoutine() {
  const s = useStore(),
    nav = useNavigate();
  const [name, set] = useState("");
  const [routineId] = useState(uuid);
  const [icon, setIcon] = useState<RoutineIcon>("layers");
  const [color, setColor] = useState(() => routineColor(routineId));
  return (
    <div className="narrow">
      <Heading title="Create Routine" />
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          void s.act(async () => {
            const db = s.requireAccount();
            if (!db) return;
            const id = await edit(db, "routine", routineId, () => ({
              name,
              color,
              ...(s.prefs.interfaceStyle === "modern" ? { icon } : {}),
              notes: "",
              blocks: [],
              muscles: [],
              equipment: [],
            }));
            nav(
              "/routine/" +
                id +
                (s.prefs.interfaceStyle === "modern" ? "?edit=1" : ""),
              { replace: true },
            );
          });
        }}
      >
        <label className="field">
          Routine name
          <input
            required
            autoComplete="off"
            maxLength={180}
            value={name}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <Appearance
          expanded
          icon={icon}
          onIcon={setIcon}
          color={color}
          onColor={setColor}
        />
        <button className="button">Create Routine</button>
      </form>
    </div>
  );
}
export function RoutinePage() {
  const s = useStore(),
    { id } = useParams(),
    nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const modern = s.prefs.interfaceStyle === "modern",
    reading = modern && !params.has("edit");
  const r = activeRows(s.rows, "routine").find((r) => r.id === id);
  if (!r || !s.db)
    return <p>{s.loading ? "Loading routine…" : "Routine unavailable."}</p>;
  const db = s.db;
  function mutate(fn: (v: Routine) => Routine) {
    void s.act(() => edit(db, "routine", r!.id, (v) => fn(v!)));
  }
  const suggestions = suggest(
    s.exercises,
    r.data,
    new Set(activeRows(s.rows, "favorite").map((v) => v.id)),
  );
  return (
    <div className="narrow">
      <Link className="link" to={modern ? "/routines" : "/plan"}>
        {modern ? "Routines" : "Workout Plan"}
      </Link>
      <div className={modern ? "routine-heading" : undefined}>
        <RoutineBadge row={r} />
        <Heading
          title={r.data.name}
          overline="Saved Routine"
          action={
            modern && (
              <button
                className="link"
                onClick={() =>
                  setParams(reading ? { edit: "1" } : {}, { replace: true })
                }
              >
                {reading ? "Edit Routine" : "Done Editing"}
              </button>
            )
          }
        />
      </div>
      <div className="row wrap">
        <button
          className="button"
          onClick={() =>
            void s.act(async () => nav(await startWorkout(db, r.id)))
          }
        >
          <Play size={17} />
          Start Workout
        </button>
        <button
          className="button secondary"
          onClick={() =>
            void s.act(async () =>
              nav("/routine/" + (await duplicateRoutine(db, r.data, r.id))),
            )
          }
        >
          <Copy size={16} />
          Duplicate
        </button>
        <button
          className="link danger"
          onClick={() =>
            void s.act(async () => {
              const schedules = async () =>
                activeRows(
                  await db.rows.where("kind").equals("schedule").toArray(),
                  "schedule",
                ).filter((x) => x.data.routineId === r.id);
              const linked = await schedules();
              const recurring = linked.filter(
                (x) => x.data.weekdays.length,
              ).length;
              const warning = linked.length
                ? " This also removes " +
                  countLabel(linked.length, "linked schedule") +
                  " (" +
                  recurring +
                  " recurring), including future workouts."
                : "";
              if (
                !(await s.confirmAction(
                  "Delete Routine",
                  "Delete " +
                    r.data.name +
                    "?" +
                    warning +
                    " Active and completed workouts are kept.",
                ))
              )
                return;
              await db.transaction("rw", db.rows, db.outbox, async () => {
                const current = await schedules();
                if (
                  current.length !== linked.length ||
                  current.some(
                    (x) =>
                      !linked.some(
                        (before) =>
                          before.id === x.id &&
                          JSON.stringify(before.data) ===
                            JSON.stringify(x.data),
                      ),
                  )
                )
                  throw Error(
                    "The linked schedules changed. Review the deletion again.",
                  );
                for (const x of linked) await remove(db, "schedule", x.id);
                await remove(db, "routine", r.id);
              });
              nav(modern ? "/routines" : "/plan", { replace: true });
            })
          }
        >
          Delete Routine
        </button>
      </div>
      {reading ? (
        <Section title="Exercises">
          <div className="list">
            {r.data.blocks.map((b) => (
              <div key={b.id} className="item">
                <div>
                  <strong>{b.name}</strong>
                  <small>
                    {countLabel(b.sets.length, "set")} ·{" "}
                    {b.sets
                      .map((t) => formatValues(b.type, t.target, s.prefs.unit))
                      .join(" / ")}
                  </small>
                </div>
              </div>
            ))}
          </div>
          {!r.data.blocks.length && <p>Add exercises in Edit Routine.</p>}
          {r.data.notes && <p>{r.data.notes}</p>}
        </Section>
      ) : (
        <>
          <details className="panel section">
            <DisclosureTitle>Routine Details</DisclosureTitle>
            <div className="stack">
              <TextField
                required
                label="Routine name"
                value={r.data.name}
                onValue={(name) => mutate((v) => ({ ...v, name }))}
              />
              <Appearance
                icon={r.data.icon}
                onIcon={(icon) => mutate((v) => ({ ...v, icon }))}
                color={routineColor(r.id, r.data.color)}
                onColor={(color) => mutate((v) => ({ ...v, color }))}
              />
              <TextField
                area
                label="Routine notes"
                value={r.data.notes}
                onValue={(notes) => mutate((v) => ({ ...v, notes }))}
              />
            </div>
          </details>
          <Section
            title="Exercises"
            action={
              <Link className="button secondary" to={"/exercises?to=" + r.key}>
                <Plus size={16} />
                Add Exercise
              </Link>
            }
          >
            <div className="stack">
              {!r.data.blocks.length && (
                <p>Choose an exercise to plan your first set.</p>
              )}
              {r.data.blocks.map((b, i) => (
                <BlockEditor
                  key={b.id}
                  block={b}
                  index={i}
                  total={r.data.blocks.length}
                  mode="plan"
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
                />
              ))}
            </div>
          </Section>
          <Section title="Suggested Exercises">
            <div className="panel stack">
              <details open={!r.data.blocks.length || undefined}>
                <DisclosureTitle>Target Muscles and Equipment</DisclosureTitle>
                {(["muscles", "equipment"] as const).map((kind) => (
                  <fieldset key={kind}>
                    <legend>
                      {kind === "muscles"
                        ? "Target muscles"
                        : "Available equipment"}
                    </legend>
                    <div className="row wrap">
                      {unique(
                        kind === "muscles"
                          ? s.exercises.flatMap((x) => x.primary)
                          : s.exercises.map((x) => x.equipment),
                      ).map((x) => (
                        <button
                          className={
                            "button " +
                            (r.data[kind].includes(x) ? "" : "tonal")
                          }
                          key={x}
                          aria-pressed={r.data[kind].includes(x)}
                          onClick={() =>
                            mutate((v) => ({
                              ...v,
                              [kind]: v[kind].includes(x)
                                ? v[kind].filter((y) => y !== x)
                                : [...v[kind], x],
                            }))
                          }
                        >
                          {x}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </details>
              {suggestions.length ? (
                suggestions.map(({ ex, reason }) => (
                  <div key={ex.id} className="spread">
                    <div>
                      <strong>{ex.name}</strong>
                      <p>{reason}</p>
                    </div>
                    <button
                      className="icon"
                      aria-label={"Add " + ex.name}
                      onClick={() =>
                        mutate((v) =>
                          v.blocks.some((b) => b.exerciseId === ex.id)
                            ? v
                            : { ...v, blocks: [...v.blocks, newBlock(ex)] },
                        )
                      }
                    >
                      <Plus />
                    </button>
                  </div>
                ))
              ) : (
                <p>
                  Choose a target muscle or add an exercise to see matching
                  suggestions.
                </p>
              )}
            </div>
          </Section>
        </>
      )}
    </div>
  );
}
