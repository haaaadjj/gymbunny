import { useState } from "react";
import {
  ArrowUp,
  ArrowDown,
  ChevronRight,
  Plus,
  Trash2,
  MinusCircle,
} from "lucide-react";
import { useStore } from "../../app/Store";
import { NumberField, TextField } from "../../components/Fields";
import type { Block, Routine } from "../../lib/model";
import { moveBlock } from "../workouts/BlockEditor";
import { newSet, displayKg, toKg } from "../workouts/sets";
import { summary, setTarget, moveSet } from "./planEditor";
import { Sheet } from "./Sheet";

export type Mutate = (change: (plan: Routine) => Routine) => void;
export function PlanExercises({
  blocks,
  mutate,
}: {
  blocks: Block[];
  mutate?: Mutate;
}) {
  const { prefs } = useStore();
  const [selected, select] = useState<string>();
  const current = blocks.find((b) => b.id === selected);
  if (!blocks.length)
    return (
      <p className="plan-group plan-hint">
        {mutate
          ? "Add an exercise to plan your first set."
          : "Choose Edit to add your first exercise."}
      </p>
    );
  return (
    <div className="plan-group">
      {blocks.map((b, index) => {
        const info = (
          <span>
            <strong>{b.name}</strong>
            <small>{summary(b, prefs.unit)}</small>
          </span>
        );
        return (
          <div className="plan-row" key={b.id}>
            {mutate ? (
              <button
                className="plan-open"
                aria-label={"Edit " + b.name}
                onClick={() => select(b.id)}
              >
                {info}
                <ChevronRight size={17} />
              </button>
            ) : (
              info
            )}
            {mutate && blocks.length > 1 && (
              <div className="plan-order">
                {[-1, 1].map(
                  (d) =>
                    index + d >= 0 &&
                    index + d < blocks.length && (
                      <button
                        key={d}
                        aria-label={
                          "Move " + b.name + (d < 0 ? " Up" : " Down")
                        }
                        onClick={() =>
                          mutate((plan) => ({
                            ...plan,
                            blocks: moveBlock(plan.blocks, b.id, d),
                          }))
                        }
                      >
                        {d < 0 ? (
                          <ArrowUp size={17} />
                        ) : (
                          <ArrowDown size={17} />
                        )}
                      </button>
                    ),
                )}
              </div>
            )}
          </div>
        );
      })}
      {mutate && current && (
        <Sheet title={current.name} close={() => select(undefined)}>
          <Targets
            block={current}
            change={(fn) =>
              mutate((plan) => ({
                ...plan,
                blocks: plan.blocks.map((b) =>
                  b.id === current.id ? fn(b) : b,
                ),
              }))
            }
            remove={() => {
              mutate((plan) => ({
                ...plan,
                blocks: plan.blocks.filter((b) => b.id !== current.id),
              }));
              select(undefined);
            }}
          />
        </Sheet>
      )}
    </div>
  );
}
export function Targets({
  block,
  change,
  remove,
}: {
  block: Block;
  change: (fn: (b: Block) => Block) => void;
  remove: () => void;
}) {
  const {
    prefs: { unit, rest },
  } = useStore();
  const timed = block.type === "timed";
  const weight =
    timed || block.type === "bodyweight"
      ? null
      : block.type === "assisted"
        ? "Assistance"
        : block.type === "weighted_bodyweight"
          ? "Added weight"
          : "Weight";
  return (
    <>
      <div className="plan-targets" data-weight={!!weight}>
        <div className="plan-columns">
          <span>Set</span>
          {weight && (
            <span>
              {weight} ({unit})
            </span>
          )}
          <span>{timed ? "Seconds" : "Reps"}</span>
          <span>Remove</span>
        </div>
        {block.sets.map(({ id, target }, i) => (
          <div
            className="plan-columns"
            key={id}
            role="group"
            aria-label={"Set " + (i + 1)}
          >
            {block.sets.length > 1 ? (
              <select
                className="plan-position"
                aria-label={"Position of set " + (i + 1)}
                value={i}
                onChange={(event) => {
                  const position = Number(event.target.value);
                  change((b) => moveSet(b, id, position));
                }}
              >
                {block.sets.map((set, index) => (
                  <option key={set.id} value={index}>
                    {index + 1}
                  </option>
                ))}
              </select>
            ) : (
              <strong>{i + 1}</strong>
            )}
            {weight && (
              <NumberField
                label={weight + " (" + unit + ")"}
                value={target.kg === null ? null : displayKg(target.kg, unit)}
                onValue={(v) =>
                  change((b) =>
                    setTarget(b, id, { kg: v === null ? null : toKg(v, unit) }),
                  )
                }
              />
            )}
            <NumberField
              integer
              label={timed ? "Duration (s)" : "Repetitions"}
              value={timed ? target.seconds : target.reps}
              onValue={(v) =>
                change((b) =>
                  setTarget(b, id, timed ? { seconds: v } : { reps: v }),
                )
              }
            />
            <button
              className="danger"
              aria-label={"Remove Set " + (i + 1)}
              onClick={() =>
                change((b) => ({
                  ...b,
                  sets: b.sets.filter((s) => s.id !== id),
                }))
              }
            >
              <MinusCircle size={18} />
            </button>
          </div>
        ))}
      </div>
      {block.sets.length < 200 && (
        <button
          className="button tonal"
          onClick={() => change((b) => ({ ...b, sets: [...b.sets, newSet()] }))}
        >
          <Plus size={16} />
          Add Set
        </button>
      )}
      <NumberField
        integer
        max={3600}
        label={"Rest (seconds, default " + rest + ")"}
        value={block.rest}
        onValue={(rest) => change((b) => ({ ...b, rest }))}
      />
      <TextField
        area
        label="Exercise notes"
        value={block.notes}
        onValue={(notes) => change((b) => ({ ...b, notes }))}
      />
      <button className="link danger plan-remove" onClick={remove}>
        <Trash2 size={16} />
        Remove Exercise
      </button>
    </>
  );
}
