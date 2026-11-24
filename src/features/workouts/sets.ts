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
