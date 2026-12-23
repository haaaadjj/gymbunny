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
import {
  displayKg,
  planned,
  meaningful,
  setStatus,
  toKg,
  type WorkoutSet,
} from "./sets";

export type Targets = Record<string, Values>;
export const reviewKey = (id: string) => "workout-review:" + id;
export function nextTarget(b: Block, s: WorkoutSet, quick: boolean) {
  const base = planned(b.type, s);
  if (!s.done || s.skipped || !meaningful(b.type, s.actual)) return base;
  if (!quick && setStatus(b.type, s) === "Partial") return base;
  return { ...s.actual };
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
  additions: string[] = [],
  reviewed?: Routine,
) {
  await db.transaction("rw", db.rows, db.outbox, db.meta, async () => {
    const row = await db.rows.get(keyOf("session", id)),
      s = row?.data as Session | undefined;
    if (row?.deleted || s?.state !== "finished")
      throw Error("Finished workout unavailable.");
    const key = reviewKey(id);
    const saved = (await db.meta.get(key))?.value;
    if (saved === "closed") return;
    const draft: Targets = JSON.parse(saved ?? "{}");
    if (save && !s.routineId) {
      if (await db.rows.get(keyOf("routine", id)))
        throw Error("A routine for this session already exists.");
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
    } else if (save && s.routineId) {
      const original = await db.rows.get(keyOf("routine", s.routineId));
      if (!original || original.deleted)
        throw Error("The original routine is unavailable.");
      const routine = structuredClone(original.data) as Routine;
      if (
        reviewed &&
        JSON.stringify(reviewed.blocks) !== JSON.stringify(routine.blocks)
      )
        throw Error(
          "The routine changed during review. Check the new targets before saving.",
        );
      let changed = false;
      const include = new Set(additions);
      const asPlan = (b: Block, t: WorkoutSet) => ({
        id: t.id,
        target: draft[t.id] ?? nextTarget(b, t, false),
        actual: blankValues(),
        done: false,
      });
      for (const b of s.blocks) {
        if (b.substitution) continue;
        const source = routine.blocks.find((x) => x.id === b.id);
        if (!source && include.has(b.id)) {
          routine.blocks.push({
            ...b,
            notes: "",
            sets: b.sets.map((t) => asPlan(b, t)),
          });
          changed = true;
          continue;
        }
        if (
          source &&
          (source.exerciseId !== b.exerciseId || source.type !== b.type)
        )
          throw Error(
            "The exercise changed in your routine. Review the current routine first.",
          );
        for (const t of b.sets) {
          const dest = source?.sets.find((x) => x.id === t.id);
          if (!dest) {
            if (source && include.has(t.id)) {
              source.sets.push(asPlan(b, t));
              changed = true;
            } else if (!reviewed && draft[t.id])
              throw Error(
                "A set was removed. Include it explicitly or keep the current routine.",
              );
            continue;
          }
          const initial = planned(b.type, t);
          const target = draft[t.id] ?? nextTarget(b, t, false);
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
      for (const b of [...s.blocks].reverse()) {
        if (!b.substitution || !replacements.includes(b.id)) continue;
        applySubstitution(routine, b, draft);
        changed = true;
      }
      if (changed) await edit(db, "routine", s.routineId, () => routine);
    }
    await db.meta.put({ key, value: "closed" });
  });
}
