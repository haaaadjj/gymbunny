import type { Exercise, Routine } from "../../lib/model";
/** An overlap gate prevents unrelated favorites or novel movements from outranking relevant work. */
export function suggest(
  exercises: Exercise[],
  routine: Routine,
  favorites: Set<string>,
) {
  const included = new Set(routine.blocks.map((b) => b.exerciseId)),
    chosen = exercises.filter((e) => included.has(e.id)),
    primary = new Set(chosen.flatMap((e) => e.primary)),
    secondary = new Set(chosen.flatMap((e) => e.secondary)),
    movements = new Set(chosen.map((e) => e.movement));
  const targets = routine.muscles.length
    ? new Set(routine.muscles)
    : new Set([...primary, ...secondary]);
  if (!targets.size) return [];
  return exercises
    .filter(
      (e) =>
        !included.has(e.id) &&
        (!routine.equipment.length || routine.equipment.includes(e.equipment)),
    )
    .map((ex) => {
      const direct = ex.primary.filter((m) => targets.has(m)),
        indirect = ex.secondary.filter((m) => targets.has(m));
      const score =
        direct.length * 8 +
        indirect.length * 2 +
        direct.filter((m) => !primary.has(m)).length * 3 +
        Number(!movements.has(ex.movement)) * 2 +
        Number(favorites.has(ex.id));
      return {
        ex,
        score,
        relevant: !!(direct.length || indirect.length),
        reason: direct.length
          ? "Targets " + direct.join(" and ").toLowerCase() + "."
          : "Adds secondary " + indirect.join(" and ").toLowerCase() + " work.",
      };
    })
    .filter((v) => v.relevant)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.ex.name.localeCompare(b.ex.name, "en") ||
        a.ex.id.localeCompare(b.ex.id, "en"),
    )
    .slice(0, 4);
}
