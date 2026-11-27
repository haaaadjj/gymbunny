import { DisclosureTitle } from "../../components/UI";
import { Check, Minus, X } from "lucide-react";
import { NumberField } from "../../components/Fields";
import type { Block } from "../../lib/model";
import {
  displayKg,
  formatValues,
  planned,
  setStatus,
  toKg,
  type SetStatus,
  type WorkoutSet,
} from "./sets";
export function Stepper({
  label,
  value,
  step = 1,
  min = 0,
  max = 1000000,
  onStep,
}: {
  label: string;
  value: number;
  step?: number;
  min?: number;
  max?: number;
  onStep: (delta: number) => void;
}) {
  return (
    <div className="row wrap">
      <button
        className="icon"
        disabled={value <= min}
        aria-label={"Decrease " + label}
        onClick={() => onStep(-step)}
      >
        −
      </button>
      <span>
        {value} {label}
      </span>
      <button
        className="icon"
        disabled={value >= max}
        aria-label={"Increase " + label}
        onClick={() => onStep(step)}
      >
        +
      </button>
    </div>
  );
}
export function PerformSet({
  block,
  set,
  index,
  unit,
  mark,
  adjust,
  remove,
}: {
  block: Block;
  set: WorkoutSet;
  index: number;
  unit: "kg" | "lb";
  mark: (status: SetStatus) => void;
  remove: () => void;
  adjust: (fn: (s: WorkoutSet) => WorkoutSet) => void;
}) {
  const status = setStatus(block.type, set),
    target = planned(block.type, set),
    key = block.type === "timed" ? "seconds" : "reps",
    amount = target[key]!;
  const weight = set.actual.kg ?? target.kg;
  return (
    <div className="set-row stack">
      <div className="spread">
        <strong>Set {index + 1}</strong>
        <span>{status}</span>
      </div>
      <small>
        {set.target[key] ? "Target" : "Suggested target"} ·{" "}
        {formatValues(block.type, target, unit)}
      </small>
      <div className="set-actions">
        {(
          [
            ["Completed", Check, "Complete"],
            ["Partial", Minus, "Partial"],
            ["Skipped", X, "Skip"],
          ] as const
        ).map(([state, Icon, label]) => (
          <button
            key={state}
            className={"button " + (status === state ? "" : "tonal")}
            aria-pressed={status === state}
            aria-label={label + " Set " + (index + 1)}
            disabled={state === "Partial" && amount <= 1}
            onClick={() => mark(status === state ? "Pending" : state)}
          >
            <Icon size={19} />
            <span>{label}</span>
          </button>
        ))}
      </div>
      {status === "Partial" && (
        <Stepper
          label={key}
          value={set.actual[key]!}
          min={1}
          max={amount - 1}
          onStep={(delta) =>
            adjust((s) => ({
              ...s,
              actual: {
                ...s.actual,
                [key]: Math.max(
                  1,
                  Math.min(amount - 1, (s.actual[key] ?? 1) + delta),
                ),
              },
            }))
          }
        />
      )}
      {set.done && (
        <small>Actual · {formatValues(block.type, set.actual, unit)}</small>
      )}
      <details>
        <DisclosureTitle>Adjust Actual Values</DisclosureTitle>
        <div className="row set-fields">
          {weight !== null && (
            <NumberField
              label={"Weight (" + unit + ")"}
              value={displayKg(weight, unit)}
              onValue={(v) => {
                if (v !== null)
                  adjust((s) => ({
                    ...s,
                    actual: { ...s.actual, kg: toKg(v, unit) },
                  }));
              }}
            />
          )}
          {set.done && (
            <NumberField
              integer
              label={key === "reps" ? "Repetitions" : "Duration (s)"}
              value={set.actual[key]}
              onValue={(v) => {
                if (v && v > 0)
                  adjust((s) => ({ ...s, actual: { ...s.actual, [key]: v } }));
              }}
            />
          )}
        </div>
        <button className="link danger" onClick={remove}>
          Remove Set
        </button>
      </details>
    </div>
  );
}
