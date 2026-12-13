import { edit, type AccountDB } from "../../data/local/db";
import {
  type Block,
  type Routine,
  type Values,
  type RecordRow,
  routineSchema,
} from "../../lib/model";
import { countLabel } from "../../lib/count";
import { formatValues } from "../workouts/sets";

export type PlanRow = RecordRow<"routine">;
type Draft = { base: Routine; plan: Routine };
export const draftKey = (id: string) => "routine-editor:" + id;

// Keep in-progress edits local to the account across library visits and reloads.
// Only Save queues the finished routine for sync.
export async function readDraft(
  db: AccountDB,
  id: string,
): Promise<Draft | null> {
  const entry = await db.meta.get(draftKey(id));
  return entry ? JSON.parse(entry.value) : null;
}
export async function changeDraft(
  db: AccountDB,
  row: PlanRow,
  change: (plan: Routine) => Routine,
) {
  await db.transaction("rw", db.meta, db.rows, async () => {
    const current = await db.rows.get(row.key);
    if (!current || current.deleted) throw Error("Routine unavailable.");
    const draft = (await readDraft(db, row.id)) ?? {
      base: row.data,
      plan: row.data,
    };
    const plan = change(draft.plan);
    routineSchema.parse(plan);
    await db.meta.put({
      key: draftKey(row.id),
      value: JSON.stringify({ ...draft, plan }),
    });
  });
}
export async function finishDraft(db: AccountDB, id: string, save: boolean) {
  await db.transaction("rw", db.meta, db.rows, db.outbox, async () => {
    const draft = await readDraft(db, id);
    if (!draft) return;
    if (save)
      await edit(db, "routine", id, (old) => {
        if (
          !old ||
          JSON.stringify(routineSchema.parse(old)) !==
            JSON.stringify(routineSchema.parse(draft.base))
        )
          throw Error(
            "This routine changed elsewhere. Your draft is still on this device. Cancel to load the latest version.",
          );
        return draft.plan;
      });
    await db.meta.delete(draftKey(id));
  });
}
export function totals(plan: Routine) {
  return (
    countLabel(plan.blocks.length, "exercise") +
    " · " +
    countLabel(
      plan.blocks.reduce((n, b) => n + b.sets.length, 0),
      "set",
    )
  );
}
export function summary(block: Block, unit: "kg" | "lb") {
  const runs: { label: string; count: number }[] = [];
  for (const set of block.sets) {
    const label = formatValues(block.type, set.target, unit);
    const prev = runs.at(-1);
    if (prev?.label === label) prev.count++;
    else runs.push({ label, count: 1 });
  }
  return [
    countLabel(block.sets.length, "set"),
    ...runs.map(({ label, count }) =>
      runs.length > 1 && count > 1 ? count + " × (" + label + ")" : label,
    ),
  ].join(" · ");
}
export function setTarget(
  block: Block,
  id: string,
  values: Partial<Values>,
): Block {
  return {
    ...block,
    sets: block.sets.map((set) =>
      set.id === id ? { ...set, target: { ...set.target, ...values } } : set,
    ),
  };
}

export function moveSet(block: Block, id: string, position: number): Block {
  const from = block.sets.findIndex((s) => s.id === id);
  if (
    from === -1 ||
    position < 0 ||
    position >= block.sets.length ||
    from === position
  )
    return block;
  const sets = [...block.sets];
  const [set] = sets.splice(from, 1);
  sets.splice(position, 0, set);
  return { ...block, sets };
}
