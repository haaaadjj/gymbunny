import {
  blankValues,
  uuid,
  type Block,
  type Exercise,
  type Values,
} from "../../lib/model";
export function newSet() {
  return {
    id: uuid(),
    target: blankValues(),
    actual: blankValues(),
    done: false,
  };
}
export function newBlock(ex: Exercise): Block {
  return {
    id: uuid(),
    exerciseId: ex.id,
    name: ex.name,
    type: ex.type,
    rest: null,
    notes: "",
    sets: [newSet()],
  };
}
export const toKg = (value: number, unit: "kg" | "lb") =>
  unit === "kg" ? value : value * 0.45359237;
export const displayKg = (kg: number, unit: "kg" | "lb") =>
  Number((unit === "kg" ? kg : kg / 0.45359237).toFixed(7));
export function meaningful(type: Exercise["type"], v: Values) {
  return type === "timed"
    ? (v.seconds ?? 0) > 0
    : (v.reps ?? 0) > 0 && (type === "bodyweight" || v.kg !== null);
}
export function formatValues(
  type: Exercise["type"],
  v: Values,
  unit: "kg" | "lb",
) {
  if (type === "timed") return (v.seconds ?? "—") + " s";
  const reps = (v.reps ?? "—") + " reps";
  if (type === "bodyweight") return reps;
  return (
    (type === "assisted"
      ? "Assist "
      : type === "weighted_bodyweight"
        ? "Added "
        : "") +
    (v.kg === null ? "—" : displayKg(v.kg, unit)) +
    " " +
    unit +
    " × " +
    reps
  );
}

export type WorkoutSet = Block["sets"][number];
export type SetStatus = "Pending" | "Completed" | "Partial" | "Skipped";
export function planned(type: Block["type"], set: WorkoutSet): Values {
  return {
    reps: type === "timed" ? null : set.target.reps || 8,
    seconds: type === "timed" ? set.target.seconds || 30 : null,
    kg: type === "bodyweight" || type === "timed" ? null : (set.target.kg ?? 0),
  };
}
export function setStatus(type: Block["type"], set: WorkoutSet): SetStatus {
  if (!set.done) return set.skipped ? "Skipped" : "Pending";
  const k = type === "timed" ? "seconds" : "reps";
  // Older logs without a target have no planned amount to compare against.
  if (set.target[k] === null && set.skipped === undefined) return "Completed";
  return (set.actual[k] ?? 0) < planned(type, set)[k]!
    ? "Partial"
    : "Completed";
}
export function markSet(
  type: Block["type"],
  set: WorkoutSet,
  status: SetStatus,
): WorkoutSet {
  const target = planned(type, set),
    k = type === "timed" ? "seconds" : "reps";
  if (status === "Pending" || status === "Skipped")
    return {
      ...set,
      done: false,
      skipped: status === "Skipped",
      actual: blankValues(),
    };
  if (status === "Partial" && target[k]! <= 1) return set;
  return {
    ...set,
    done: true,
    skipped: false,
    actual: {
      ...target,
      kg: set.actual.kg ?? target.kg,
      [k]: target[k]! - (status === "Partial" ? 1 : 0),
    },
  };
}
