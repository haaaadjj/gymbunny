import { ArrowUp, ArrowDown, Check, Plus, Trash2, X } from "lucide-react";
import type { Block, Values } from "../../lib/model";
import { NumberField, TextField } from "../../components/Fields";
import { displayKg, toKg, newSet, meaningful, formatValues } from "./sets";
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
  toggle,
  previous,
}: {
  block: Block;
  index: number;
  total: number;
  mode: "plan" | "active" | "finished";
  change: ModifyBlock;
  move: (d: number) => void;
  remove: () => void;
  toggle?: (id: string) => void;
  previous?: Block;
}) {
  const { prefs } = useStore(),
    actual = mode !== "plan",
    field = actual ? "actual" : "target";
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
  return (
    <article className="panel block stack">
      <div className="spread">
        <div>
          <div className="eyebrow">Exercise {index + 1}</div>
          <h2>{b.name}</h2>
        </div>
        <div className="row tight-controls">
          <button
            aria-label={"Move " + b.name + " up"}
            className="icon"
            disabled={!index}
            onClick={() => move(-1)}
          >
            <ArrowUp />
          </button>
          <button
            aria-label={"Move " + b.name + " down"}
            className="icon"
            disabled={index === total - 1}
            onClick={() => move(1)}
          >
            <ArrowDown />
          </button>
        </div>
      </div>
      {previous && (
        <small>
          Last completed ·{" "}
          {previous.sets
            .filter((s) => s.done)
            .map((s) => formatValues(b.type, s.actual, prefs.unit))
            .join(" / ")}
        </small>
      )}
      {b.sets.map((s, i) => (
        <div className={"set-row " + (s.done ? "complete" : "")} key={s.id}>
          <div className="spread">
            <strong>Set {i + 1}</strong>
            <button
              className="icon"
              aria-label={"Remove set " + (i + 1)}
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
            <small>Target · {formatValues(b.type, s.target, prefs.unit)}</small>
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
                  (s.done ? "Undo completion of set " : "Complete set ") +
                  (i + 1)
                }
                aria-pressed={s.done}
                disabled={!s.done && !meaningful(b.type, s.actual)}
                onClick={() => toggle?.(s.id)}
              >
                <Check />
              </button>
            )}
          </div>
        </div>
      ))}
      <button
        className="button tonal"
        onClick={() => change((v) => ({ ...v, sets: [...v.sets, newSet()] }))}
      >
        <Plus size={17} />
        Add set
      </button>
      <details>
        <summary>Exercise options</summary>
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
            Remove exercise
          </button>
        </div>
      </details>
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
