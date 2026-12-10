import { DisclosureTitle } from "../../components/UI";
import { PerformSet } from "./PerformSet";
import { setStatus, type SetStatus } from "./sets";
import { ArrowUp, ArrowDown, Check, Plus, Trash2, X } from "lucide-react";
import type { Block, Values } from "../../lib/model";
import { NumberField, TextField } from "../../components/Fields";
import {
  planned,
  displayKg,
  toKg,
  newSet,
  meaningful,
  formatValues,
} from "./sets";
import { useStore } from "../../app/Store";
export type ModifyBlock = (fn: (current: Block) => Block) => void;
export function BlockEditor({
  block: b,
  index,
  total,
  mode,
  change,
  move,
  remove,
  mark,
  previous,
  substitute,
}: {
  block: Block;
  index: number;
  total: number;
  mode: "plan" | "active" | "finished";
  change: ModifyBlock;
  move: (d: number) => void;
  remove: () => void;
  mark?: (id: string, status: SetStatus) => void;
  previous?: Block;
  substitute?: import("react").ReactNode;
}) {
  const { prefs, exercises } = useStore(),
    actual = mode !== "plan",
    field = actual ? "actual" : "target";
  const focused = mode === "active" && prefs.interfaceStyle === "modern";
  const next = b.sets.find((t) => !t.done && !t.skipped) ?? b.sets.at(-1);
  const target = next && planned(b.type, next);
  const previousGroups: { value: string; count: number }[] = [];
  if (focused)
    for (const set of previous?.sets ?? []) {
      if (!set.done) continue;
      const value = formatValues(b.type, set.actual, prefs.unit);
      const last = previousGroups.at(-1);
      if (last?.value === value) last.count++;
      else previousGroups.push({ value, count: 1 });
    }
  const exercise = focused
    ? exercises.find((e) => e.id === b.exerciseId)
    : null;
  function update(id: string, k: keyof Values, v: number | null) {
    change((old) => ({
      ...old,
      sets: old.sets.map((s) => {
        if (s.id !== id) return s;
        const values = { ...s[field], [k]: v };
        return {
          ...s,
          [field]: values,
          done: s.done && meaningful(old.type, actual ? values : s.actual),
        };
      }),
    }));
  }
  const controls = (
    <div className="row tight-controls">
      <button
        aria-label={"Move " + b.name + " Up"}
        className="icon"
        disabled={!index}
        onClick={() => move(-1)}
      >
        <ArrowUp />
      </button>
      <button
        aria-label={"Move " + b.name + " Down"}
        className="icon"
        disabled={index === total - 1}
        onClick={() => move(1)}
      >
        <ArrowDown />
      </button>
    </div>
  );
  const options = (
    <>
      {" "}
      {substitute}
      <details>
        <DisclosureTitle>Exercise Options</DisclosureTitle>
        {focused && controls}
        <div className="stack">
          <NumberField
            integer
            max={3600}
            label={"Rest (seconds, default " + prefs.rest + ")"}
            value={b.rest}
            onValue={(rest) => change((v) => ({ ...v, rest }))}
          />
          <TextField
            area
            label="Exercise notes"
            value={b.notes}
            onValue={(notes) => change((v) => ({ ...v, notes }))}
          />
          <button className="link danger" onClick={remove}>
            <Trash2 size={16} />
            Remove Exercise
          </button>
        </div>
      </details>{" "}
    </>
  );
  return (
    <article
      className="panel block stack"
      data-load={b.type !== "timed" && b.type !== "bodyweight"}
    >
      <div className="spread">
        <div>
          <div className="eyebrow">Exercise {index + 1}</div>
          <h2>{b.name}</h2>
          {exercise && (
            <small>
              {[...exercise.primary, exercise.equipment].join(" · ")}
            </small>
          )}
        </div>
        {!focused && controls}
      </div>
      {focused && target && (
        <div className="focus-target">
          <small className="metric-note">
            {next?.done || next?.skipped ? "Last target" : "Next target"} · Set{" "}
            {b.sets.indexOf(next!) + 1}
          </small>
          {target.kg !== null && (
            <div>
              <small>
                {b.type === "assisted"
                  ? "Assistance"
                  : b.type === "weighted_bodyweight"
                    ? "Added Weight"
                    : "Weight"}
              </small>
              <strong>
                {Number(displayKg(target.kg, prefs.unit).toFixed(2))}{" "}
                <small>{prefs.unit}</small>
              </strong>
            </div>
          )}
          <div>
            <small>{b.type === "timed" ? "Duration" : "Reps"}</small>
            <strong>
              {target.reps ?? target.seconds}
              {b.type === "timed" && <small> sec</small>}
            </strong>
          </div>
          {previous?.sets.some((s) => s.done) && (
            <small className="metric-note">
              Previous ·{" "}
              {previousGroups
                .map((g) =>
                  g.count === 1 ? g.value : g.count + " sets × " + g.value,
                )
                .join(" / ")}
            </small>
          )}
        </div>
      )}
      {!focused && previous && (
        <small>
          Last completed ·{" "}
          {previous.sets
            .filter((s) => s.done)
            .map((s) => formatValues(b.type, s.actual, prefs.unit))
            .join(" / ")}
        </small>
      )}
      {focused && (
        <div className="sets-caption">
          <strong>Sets</strong>
          <small>
            {b.sets.filter((s) => s.done || s.skipped).length}/{b.sets.length}{" "}
            logged
          </small>
        </div>
      )}
      {focused && (
        <div className="tracker-head">
          <span>Set</span>
          {target?.kg != null && (
            <span>
              {b.type === "assisted"
                ? "Assist"
                : b.type === "weighted_bodyweight"
                  ? "Added"
                  : "Weight"}
            </span>
          )}
          <span>{b.type === "timed" ? "Time" : "Reps"}</span>
          <span>Status</span>
        </div>
      )}
      {b.sets.map((s, i) =>
        mode === "active" ? (
          <PerformSet
            key={s.id}
            compact={focused}
            block={b}
            set={s}
            index={i}
            unit={prefs.unit}
            remove={() =>
              change((old) => ({
                ...old,
                sets: old.sets.filter((t) => t.id !== s.id),
              }))
            }
            mark={(status) => mark?.(s.id, status)}
            adjust={(fn) =>
              change((old) => ({
                ...old,
                sets: old.sets.map((t) => (t.id === s.id ? fn(t) : t)),
              }))
            }
          />
        ) : (
          <div className={"set-row " + (s.done ? "complete" : "")} key={s.id}>
            <div className="spread">
              <strong>
                Set {i + 1}
                {actual && " · " + setStatus(b.type, s)}
              </strong>
              <button
                className="icon"
                aria-label={"Remove Set " + (i + 1)}
                onClick={() =>
                  change((v) => ({
                    ...v,
                    sets: v.sets.filter((x) => x.id !== s.id),
                  }))
                }
              >
                <X />
              </button>
            </div>
            {actual && Object.values(s.target).some((v) => v !== null) && (
              <small>
                Target · {formatValues(b.type, s.target, prefs.unit)}
              </small>
            )}
            <div className="row set-fields">
              {b.type !== "timed" && b.type !== "bodyweight" && (
                <NumberField
                  label={
                    (b.type === "assisted"
                      ? "Assistance"
                      : b.type === "weighted_bodyweight"
                        ? "Added weight"
                        : "Weight") +
                    " (" +
                    prefs.unit +
                    ")"
                  }
                  value={
                    s[field].kg === null
                      ? null
                      : displayKg(s[field].kg, prefs.unit)
                  }
                  onValue={(v) =>
                    update(s.id, "kg", v === null ? null : toKg(v, prefs.unit))
                  }
                />
              )}
              <NumberField
                integer
                label={b.type === "timed" ? "Duration (s)" : "Repetitions"}
                value={b.type === "timed" ? s[field].seconds : s[field].reps}
                onValue={(v) =>
                  update(s.id, b.type === "timed" ? "seconds" : "reps", v)
                }
              />
              {actual && (
                <button
                  className={"icon " + (s.done ? "checked" : "")}
                  aria-label={
                    (s.done ? "Undo Completion of Set " : "Complete Set ") +
                    (i + 1)
                  }
                  aria-pressed={s.done}
                  disabled={!s.done && !meaningful(b.type, s.actual)}
                  onClick={() =>
                    change((old) => ({
                      ...old,
                      sets: old.sets.map((t) =>
                        t.id === s.id
                          ? { ...t, done: !t.done, skipped: false }
                          : t,
                      ),
                    }))
                  }
                >
                  <Check />
                </button>
              )}
            </div>
          </div>
        ),
      )}
      <button
        className="button tonal"
        onClick={() => change((v) => ({ ...v, sets: [...v.sets, newSet()] }))}
      >
        <Plus size={17} />
        Add Set
      </button>
      {!focused && options}
    </article>
  );
}
export function moveBlock(blocks: Block[], id: string, delta: number) {
  const list = [...blocks],
    i = list.findIndex((b) => b.id === id),
    j = i + delta;
  if (i >= 0 && j >= 0 && j < list.length)
    [list[i], list[j]] = [list[j], list[i]];
  return list;
}
