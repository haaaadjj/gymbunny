import {
  blankValues,
  uuid,
  type Block,
  type Exercise,
  type Routine,
} from "../../lib/model";
import { newBlock, planned } from "./sets";

export function alternatives(
  current: Exercise | undefined,
  exercises: Exercise[],
) {
  if (!current) return [];
  const score = (e: Exercise) =>
    e.primary.filter((m) => current.primary.includes(m)).length * 6 +
    e.secondary.filter(
      (m) => current.primary.includes(m) || current.secondary.includes(m),
    ).length *
      2 +
    e.primary.filter((m) => current.secondary.includes(m)).length * 3 +
    Number(e.movement === current.movement) * 4;
  return exercises
    .filter((e) => e.id !== current.id)
    .map((ex) => ({ ex, match: score(ex) }))
    .filter((v) => v.match > 0)
    .sort(
      (a, b) =>
        b.match +
          Number(b.ex.equipment === current.equipment) -
          (a.match + Number(a.ex.equipment === current.equipment)) ||
        a.ex.name.localeCompare(b.ex.name),
    )
    .slice(0, 4)
    .map((v) => v.ex);
}
export function substitute(
  blocks: Block[],
  id: string,
  ex: Exercise,
  source?: Block,
): Block[] {
  return blocks.flatMap((b) => {
    if (b.id !== id || b.exerciseId === ex.id) return [b];
    const pending = b.sets.filter((t) => !t.done && !t.skipped),
      kept = b.sets.filter((t) => t.done || t.skipped);
    if (!pending.length) return [b];
    const next = newBlock(ex);
    next.rest = b.rest;
    next.substitution = b.substitution ?? {
      blockId: b.id,
      exerciseId: b.exerciseId,
      targets: Object.fromEntries(
        pending
          .filter((t) => !source || source.sets.some((s) => s.id === t.id))
          .map((t) => [t.id, t.target]),
      ),
    };
    next.sets = pending.map((t) => ({
      id: t.id,
      done: false,
      target: blankValues(),
      actual: blankValues(),
    }));
    return kept.length ? [{ ...b, sets: kept }, next] : [next];
  });
}
// Apply only sets explicitly selected in review. A changed source target needs a fresh decision.
export function applySubstitution(
  routine: Routine,
  b: Block,
  targets: Record<string, Block["sets"][number]["target"]>,
) {
  const ref = b.substitution!;
  const original = routine.blocks.find(
    (x) => x.id === ref.blockId && x.exerciseId === ref.exerciseId,
  );
  if (!original)
    throw Error(
      "The source exercise changed. Keep the current routine to preserve its edits.",
    );
  const moved = new Set(b.sets.map((t) => t.id));
  for (const id of moved) {
    const prior = ref.targets[id],
      current = original.sets.find((t) => t.id === id)?.target;
    if (
      prior &&
      (!current ||
        prior.kg !== current.kg ||
        prior.reps !== current.reps ||
        prior.seconds !== current.seconds)
    )
      throw Error(
        "The source sets changed. Keep the current routine to preserve their edits.",
      );
  }
  const next: Block = {
    id: uuid(),
    exerciseId: b.exerciseId,
    name: b.name,
    type: b.type,
    rest: b.rest,
    notes: "",
    sets: b.sets.map((t) => ({
      id: uuid(),
      target: targets[t.id] ?? (t.done ? t.actual : planned(b.type, t)),
      actual: blankValues(),
      done: false,
    })),
  };
  original.sets = original.sets.filter((t) => !moved.has(t.id));
  const index = routine.blocks.indexOf(original);
  routine.blocks.splice(
    index,
    1,
    ...(original.sets.length ? [original, next] : [next]),
  );
}
