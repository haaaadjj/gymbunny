import { EditorSheet, DisclosureTitle } from "../../components/UI";
import { useState } from "react";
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
  compact,
  block,
  set,
  index,
  unit,
  mark,
  adjust,
  remove,
}: {
  compact: boolean;
  block: Block;
  set: WorkoutSet;
  index: number;
  unit: "kg" | "lb";
  mark: (status: SetStatus) => void;
  remove: () => void;
  adjust: (fn: (s: WorkoutSet) => WorkoutSet) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [changing, setChanging] = useState(false);
  const status = setStatus(block.type, set),
    target = planned(block.type, set),
    key = block.type === "timed" ? "seconds" : "reps",
    amount = target[key]!;
  const weight = set.actual.kg ?? target.kg;
  const actualText = formatValues(block.type, set.actual, unit);
  const targetText = formatValues(block.type, target, unit);
  const partialStepper = status === "Partial" && (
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
  );
  const editor = (
    <>
      {" "}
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
        {(set.done || compact) && (
          <NumberField
            integer
            label={key === "reps" ? "Repetitions" : "Duration (s)"}
            value={set.actual[key] ?? amount}
            onValue={(v) => {
              if (v && v > 0)
                adjust((s) => ({ ...s, actual: { ...s.actual, [key]: v } }));
            }}
          />
        )}
      </div>
    </>
  );
  return (
    <div
      className="set-row stack"
      data-next={
        (compact &&
          block.sets.find((t) => !t.done && !t.skipped)?.id === set.id) ||
        undefined
      }
    >
      {compact ? (
        <>
          <span className="set-index">{index + 1}</span>
          <button
            className="tracker-values"
            aria-label={"Edit Set " + (index + 1) + " Values"}
            onClick={() => setEditing(true)}
          >
            {weight !== null && (
              <span>
                {Number(displayKg(weight, unit).toFixed(2))}{" "}
                <small>{unit}</small>
              </span>
            )}
            <span>
              {set.actual[key] ?? amount}
              {key === "seconds" ? " s" : ""}
            </span>
          </button>
        </>
      ) : (
        <div className="spread">
          <strong>Set {index + 1}</strong>
          <span>{status}</span>
        </div>
      )}
      {!compact && (
        <small>
          {set.target[key] ? "Target" : "Suggested target"} ·{" "}
          {formatValues(block.type, target, unit)}
        </small>
      )}
      <div
        className="set-actions"
        data-resolved={
          (compact && status !== "Pending" && !changing) || undefined
        }
      >
        {(
          [
            ["Completed", Check, "Complete"],
            ["Partial", Minus, "Partial"],
            ["Skipped", X, "Skip"],
          ] as const
        )
          .filter(
            ([state]) =>
              !compact || changing || status === "Pending" || state === status,
          )
          .map(([state, Icon, label]) => (
            <button
              key={state}
              className={"button " + (status === state ? "" : "tonal")}
              title={
                compact && status === state && !changing
                  ? "Change set status"
                  : undefined
              }
              aria-pressed={status === state}
              aria-label={label + " Set " + (index + 1)}
              disabled={state === "Partial" && amount <= 1}
              onClick={() => {
                if (compact && status === state && !changing) {
                  setChanging(true);
                  return;
                }
                setChanging(false);
                if (compact && state === "Partial" && status !== state)
                  setEditing(true);
                mark(status === state ? "Pending" : state);
              }}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
      </div>
      {!compact && partialStepper}
      {set.done && !compact && <small>Actual · {actualText}</small>}
      {compact ? (
        editing && (
          <EditorSheet
            modal
            title={"Edit Set " + (index + 1)}
            close={() => setEditing(false)}
          >
            <div className="tracker-editor">
              <p>Target · {targetText}</p>
              {partialStepper}
              {editor}
              <button className="button" onClick={() => setEditing(false)}>
                Save Changes
              </button>
              <button className="link danger" onClick={remove}>
                Remove Set
              </button>
            </div>
          </EditorSheet>
        )
      ) : (
        <details>
          <DisclosureTitle>Adjust Actual Values</DisclosureTitle>
          {editor}
          <button className="link danger" onClick={remove}>
            Remove Set
          </button>
        </details>
      )}
    </div>
  );
}
