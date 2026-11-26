import type { Block, Session, Values } from "../../lib/model";
import { planned, setStatus } from "./sets";
export type Suggestion = {
  reason: string;
  field?: keyof Values;
  delta?: number;
};

// Compare the same exercise and set position across separate recent sessions.
export function progression(
  b: Block,
  index: number,
  history: Session[],
  unit: "kg" | "lb",
): Suggestion {
  const current = b.sets[index],
    target = planned(b.type, current),
    field = b.type === "timed" ? "seconds" : "reps";
  const previous = history
    .flatMap((s) => {
      const block = s.blocks.find(
        (x) =>
          x.exerciseId === b.exerciseId && x.type === b.type && x.sets[index],
      );
      return block ? [block.sets[index]] : [];
    })
    .slice(0, 2);
  const maintain = { reason: "Maintain the current target." };
  if (!previous.length)
    return {
      ...maintain,
      reason: "Maintain while you build a performance history.",
    };
  const samples = [current, ...previous];
  const missed = samples
    .slice(0, 2)
    .every(
      (t) =>
        setStatus(b.type, t) === "Skipped" ||
        (t.done && (t.actual[field] ?? 0) < target[field]!),
    );
  if (missed && target[field]! > 1)
    return {
      field,
      delta: -1,
      reason: "This target was missed twice. Try a smaller target.",
    };
  const ready = samples.every(
    (t) =>
      setStatus(b.type, t) === "Completed" &&
      (t.actual[field] ?? 0) >= target[field]! &&
      (target.kg === null ||
        (b.type === "assisted"
          ? (t.actual.kg ?? Infinity) <= target.kg
          : (t.actual.kg ?? -1) >= target.kg)),
  );
  if (!ready) return maintain;
  if (field === "seconds")
    return {
      field,
      delta: 5,
      reason: "You reached this duration consistently. Try five more seconds.",
    };
  if (target.kg !== null && target.reps! >= 12 && b.type !== "assisted")
    return {
      field: "kg",
      delta: unit === "kg" ? 2.5 : 5,
      reason:
        "You consistently reached the higher rep target. Try one weight increment.",
    };
  return {
    field,
    delta: 1,
    reason: "You reached this target consistently. Try one more rep.",
  };
}
