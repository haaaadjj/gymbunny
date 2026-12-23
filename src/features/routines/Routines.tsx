import { SessionPicker } from "../workouts/SessionPicker";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, Ellipsis } from "lucide-react";
import { Sheet } from "./Sheet";
import { PlanExercises, type Mutate } from "./PlanExercises";
import {
  totals,
  readDraft,
  changeDraft,
  finishDraft,
  draftKey,
  type PlanRow,
} from "./planEditor";
import type { AccountDB } from "../../data/local/db";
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
import { newBlock } from "../workouts/sets";
import { unique } from "../exercises/filterLibrary";
export function Routines() {
  const s = useStore();
  if (!s.auth.ready || s.loading) return <p>Loading routines…</p>;
  if (s.prefs.interfaceStyle !== "modern")
    return <Navigate to="/plan" replace />;
  const rows = activeRows(s.rows, "routine");

  return (
    <div className="plans">
      <div className="plan-tools">
        <div>
          <h1>Routines</h1>
          <small>{countLabel(rows.length, "saved routine")}</small>
        </div>
        {rows.length > 0 && <CreateLink />}
      </div>
      {rows.length ? (
        <div className="plan-grid">
          {rows.map((row) => (
            <Link key={row.id} className="plan-card" to={"/routine/" + row.id}>
              <RoutineBadge row={row} />
              <strong>{row.data.name}</strong>
              <small>{totals(row.data)}</small>
            </Link>
          ))}
        </div>
      ) : (
        <Empty
          title="Build your first routine"
          icon={<Layers3 />}
          action={<CreateLink />}
        >
          Choose exercises and set targets to reuse each time you train.
        </Empty>
      )}
      <Link className="library-entry plan-group" to="/exercises">
        <BookOpen size={20} />
        <strong>Exercise Library</strong>
        <ChevronRight size={17} />
      </Link>
    </div>
  );
}
function CreateLink() {
  return (
    <Link className="button" to="/routine/new">
      <Plus size={16} />
      Create Routine
    </Link>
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

  const modern = s.prefs.interfaceStyle === "modern";
  const [notes, setNotes] = useState("");
  return (
    <div className={modern ? "plans" : "narrow"}>
      {modern ? (
        <div className="plan-tools">
          <h1>New Routine</h1>
          <Link className="link" to="/routines">
            Cancel
          </Link>
        </div>
      ) : (
        <Heading title="Create Routine" />
      )}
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
              notes,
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
          icon={icon}
          onIcon={setIcon}
          color={color}
          onColor={setColor}
        />
        {modern && (
          <TextField
            area
            label="Routine notes"
            value={notes}
            onValue={setNotes}
          />
        )}
        <button className="button" disabled={modern && !name.trim()}>
          Create Routine
        </button>
      </form>
    </div>
  );
}
export function RoutinePage() {
  const s = useStore(),
    { id } = useParams(),
    nav = useNavigate();
  const [menu, showMenu] = useState(false);
  const [params, setParams] = useSearchParams();
  const modern = s.prefs.interfaceStyle === "modern";
  const r = activeRows(s.rows, "routine").find((r) => r.id === id);
  if (!r || !s.db)
    return <p>{s.loading ? "Loading routine…" : "Routine unavailable."}</p>;
  const db = s.db;
  function mutate(fn: (v: Routine) => Routine) {
    void s.act(() => edit(db, "routine", r!.id, (v) => fn(v!)));
  }

  if (modern && params.has("edit"))
    return (
      <RoutineEditor
        key={r.id}
        db={db}
        row={r}
        exit={() => setParams({}, { replace: true })}
      />
    );
  const start = (
    <button
      className="button"
      onClick={() => void s.act(async () => nav(await startWorkout(db, r.id)))}
    >
      <Play size={17} />
      Start Workout
    </button>
  );
  const management = (
    <>
      <button
        className="button secondary"
        onClick={() => {
          showMenu(false);
          void s.act(async () =>
            nav("/routine/" + (await duplicateRoutine(db, r.data, r.id))),
          );
        }}
      >
        <Copy size={16} />
        Duplicate
      </button>
      <button
        className="link danger"
        onClick={() => {
          showMenu(false);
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
            await db.transaction(
              "rw",
              db.rows,
              db.outbox,
              db.meta,
              async () => {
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
                await db.meta.delete(draftKey(r.id));
              },
            );
            nav(modern ? "/routines" : "/plan", { replace: true });
          });
        }}
      >
        Delete Routine
      </button>
    </>
  );
  if (modern)
    return (
      <div className="plans">
        <div className="plan-tools">
          <Link className="link" to="/routines">
            <ChevronLeft size={18} />
            Routines
          </Link>
          <button
            className="link"
            aria-label="Edit Routine"
            onClick={() => setParams({ edit: "1" }, { replace: true })}
          >
            Edit
          </button>
          <button
            className="icon"
            aria-label="Routine Options"
            onClick={() => showMenu(true)}
          >
            <Ellipsis size={20} />
          </button>
        </div>
        <div className="routine-heading">
          <RoutineBadge row={r} />
          <div>
            <h1>{r.data.name}</h1>
            <small>{totals(r.data)}</small>
          </div>
        </div>
        <DraftNotice db={db} id={r.id} />
        {r.data.notes && <p className="plan-notes">{r.data.notes}</p>}
        <div className="plan-start">{start}</div>
        <Section title="Exercises">
          <PlanExercises blocks={r.data.blocks} />
        </Section>
        {menu && (
          <Sheet
            title="Routine Options"
            label="Cancel"
            close={() => showMenu(false)}
          >
            {management}
          </Sheet>
        )}
      </div>
    );
  return (
    <div className="narrow">
      <Link className="link" to="/plan">
        Workout Plan
      </Link>
      <div>
        <Heading title={r.data.name} overline="Saved Routine" />
      </div>
      <div className="row wrap">
        {start}
        {management}
      </div>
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

      <Suggestions r={r} mutate={mutate} />
    </div>
  );
}
function DraftNotice({ db, id }: { db: AccountDB; id: string }) {
  const draft = useLiveQuery(() => db.meta.get(draftKey(id)), [db, id]);
  return draft ? (
    <p className="plan-notes">
      Unsaved changes on this device. Tap Edit to resume.
    </p>
  ) : null;
}
function RoutineEditor({
  db,
  row,
  exit,
}: {
  db: AccountDB;
  row: PlanRow;
  exit: () => void;
}) {
  const s = useStore();
  const [picking, showPicker] = useState(false);
  const draft = useLiveQuery(() => readDraft(db, row.id), [db, row.id]);
  if (draft === undefined) return <p>Loading routine…</p>;
  const plan = draft?.plan ?? row.data;
  const mutate: Mutate = (fn) => void s.act(() => changeDraft(db, row, fn));
  function finish(save: boolean) {
    void s.act(async () => {
      if (
        !save &&
        (await readDraft(db, row.id)) &&
        !(await s.confirmAction(
          "Discard Changes",
          "Discard your edits to this routine?",
        ))
      )
        return;
      await finishDraft(db, row.id, save);
      exit();
    });
  }
  return (
    <div className="plans">
      <div className="plan-tools">
        <h1>Edit Routine</h1>
        <button className="link" onClick={() => finish(false)}>
          Cancel
        </button>
        <button className="link" onClick={() => finish(true)}>
          Save
        </button>
      </div>
      <div className="panel stack">
        <TextField
          required
          label="Routine name"
          value={plan.name}
          onValue={(name) => mutate((v) => ({ ...v, name }))}
        />
        <Appearance
          icon={plan.icon}
          color={routineColor(row.id, plan.color)}
          onIcon={(icon) => mutate((v) => ({ ...v, icon }))}
          onColor={(color) => mutate((v) => ({ ...v, color }))}
        />
        <TextField
          area
          label="Routine notes"
          value={plan.notes}
          onValue={(notes) => mutate((v) => ({ ...v, notes }))}
        />
      </div>
      <Section
        title="Exercises"
        action={
          plan.blocks.length < 200 && (
            <button className="link" onClick={() => showPicker(true)}>
              <Plus size={16} /> Add Exercise
            </button>
          )
        }
      >
        {picking && (
          <Sheet title="Add Exercise" close={() => showPicker(false)}>
            <SessionPicker
              limit={200 - plan.blocks.length}
              save={(items) =>
                s.act(async () => {
                  await changeDraft(db, row, (old) => ({
                    ...old,
                    blocks: [...old.blocks, ...items.map(newBlock)],
                  }));
                  showPicker(false);
                })
              }
            />
            <Link
              className="link"
              to={"/exercises?to=" + row.key + "&draft=" + row.id}
            >
              Open Exercise Library
            </Link>
          </Sheet>
        )}
        <PlanExercises blocks={plan.blocks} mutate={mutate} />
      </Section>
      {plan.blocks.length < 200 && (
        <Suggestions r={{ ...row, data: plan }} mutate={mutate} />
      )}
    </div>
  );
}
function Suggestions({ r, mutate }: { r: PlanRow; mutate: Mutate }) {
  const s = useStore();
  const suggestions = suggest(
    s.exercises,
    r.data,
    new Set(activeRows(s.rows, "favorite").map((v) => v.id)),
  );

  const modern = s.prefs.interfaceStyle === "modern";
  const content = (
    <div className="panel stack">
      <details open={(!modern && !r.data.blocks.length) || undefined}>
        <DisclosureTitle>Target Muscles and Equipment</DisclosureTitle>
        {(["muscles", "equipment"] as const).map((kind) => (
          <fieldset key={kind}>
            <legend>
              {kind === "muscles" ? "Target muscles" : "Available equipment"}
            </legend>
            <div className="row wrap">
              {unique(
                kind === "muscles"
                  ? s.exercises.flatMap((x) => x.primary)
                  : s.exercises.map((x) => x.equipment),
              ).map((x) => (
                <button
                  className={
                    "button " + (r.data[kind].includes(x) ? "" : "tonal")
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
          Choose a target muscle or add an exercise to see matching suggestions.
        </p>
      )}
    </div>
  );
  return <Section title="Suggested Exercises">{content}</Section>;
}
