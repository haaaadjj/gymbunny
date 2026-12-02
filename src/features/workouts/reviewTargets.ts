import { routineColor } from "../routines/colors";
import { applySubstitution } from "./substitute";
import { edit, type AccountDB } from "../../data/local/db";
import {
  blankValues,
  keyOf,
  type Block,
  type Routine,
  type Session,
  type Values,
} from "../../lib/model";
import { displayKg, planned, toKg, type WorkoutSet } from "./sets";

export type Targets = Record<string, Values>;
export const reviewKey = (id: string) => "workout-review:" + id;
export function nextTarget(b: Block, s: WorkoutSet, quick: boolean) {
  return quick && s.done ? { ...s.actual } : planned(b.type, s);
}
export async function adjustTarget(
  db: AccountDB,
  id: string,
  setId: string,
  base: Values,
  field: keyof Values,
  delta: number,
  unit: "kg" | "lb",
  suggestion = false,
) {
  await db.transaction("rw", db.meta, db.rows, async () => {
    const session = (await db.rows.get(keyOf("session", id)))?.data as
      Session | undefined;
    if (session?.state !== "finished") return;
    const key = reviewKey(id);
    const saved = (await db.meta.get(key))?.value;
    if (saved === "closed") return;
    const draft: Targets = JSON.parse(saved ?? "{}");
    if (suggestion && draft[setId]) return;
    const target = { ...(draft[setId] ?? base) },
      previous = target[field] ?? 0;
    const value =
      field === "kg"
        ? toKg(Math.max(0, displayKg(previous, unit) + delta), unit)
        : Math.max(1, previous + delta);
    target[field] = Math.min(1000000, Number(value.toFixed(8)));
    draft[setId] = target;
    await db.meta.put({ key, value: JSON.stringify(draft) });
  });
}
export async function closeReview(
  db: AccountDB,
  id: string,
  save: boolean,
  replacements: string[] = [],
) {
  await db.transaction("rw", db.rows, db.outbox, db.meta, async () => {
    const row = await db.rows.get(keyOf("session", id)),
      s = row?.data as Session | undefined;
    if (row?.deleted || s?.state !== "finished") return;
    const key = reviewKey(id);
    const saved = (await db.meta.get(key))?.value;
    if (saved === "closed") return;
    const draft: Targets = JSON.parse(saved ?? "{}");
    if (save && !s.routineId) {
      if (!(await db.rows.get(keyOf("routine", id))))
        await edit(db, "routine", id, () => {
          return {
            name: s.name,
            color: routineColor(id),
            notes: "",
            muscles: [],
            equipment: [],
            blocks: s.blocks.map((b) => ({
              ...b,
              substitution: undefined,
              notes: "",
              sets: b.sets.map((t) => ({
                id: t.id,
                target: draft[t.id] ?? nextTarget(b, t, true),
                actual: blankValues(),
                done: false,
              })),
            })),
          };
        });
    } else if (
      save &&
      s.routineId &&
      (Object.keys(draft).length || replacements.length)
    ) {
      const original = await db.rows.get(keyOf("routine", s.routineId));
      if (!original || original.deleted)
        throw Error("The original routine is unavailable.");
      const routine = structuredClone(original.data) as Routine;
      let changed = false;
      for (const b of [...s.blocks].reverse()) {
        if (b.substitution) {
          if (replacements.includes(b.id)) {
            applySubstitution(routine, b, draft);
            changed = true;
          }
          continue;
        }
        for (const t of b.sets) {
          const target = draft[t.id];
          if (!target) continue;
          const dest = routine.blocks
            .find((x) => x.id === b.id)
            ?.sets.find((x) => x.id === t.id);
          if (!dest)
            throw Error(
              "This set is no longer in the routine. Keep the current routine to finish.",
            );
          const initial = nextTarget(b, t, false);
          for (const field of ["kg", "reps", "seconds"] as const) {
            if (target[field] === initial[field]) continue;
            if (
              dest.target[field] !== t.target[field] &&
              dest.target[field] !== target[field]
            )
              throw Error(
                "These targets changed in the routine. Keep the current routine to preserve those edits.",
              );
            if (dest.target[field] !== target[field]) changed = true;
            dest.target[field] = target[field];
          }
        }
      }
      if (changed) await edit(db, "routine", s.routineId, () => routine);
    }
    await db.meta.put({ key, value: "closed" });
  });
}
