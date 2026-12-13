import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { AccountDB, edit, activeRows } from "../../src/data/local/db";
import { uuid, type Block, type Routine } from "../../src/lib/model";
import { newSet } from "../../src/features/workouts/sets";
import {
  changeDraft,
  readDraft,
  finishDraft,
  summary,
  totals,
  setTarget,
  moveSet,
} from "../../src/features/routines/planEditor";
import { moveBlock } from "../../src/features/workouts/BlockEditor";

function block(type: Block["type"]): Block {
  return {
    name: "Press",
    type,
    id: uuid(),
    exerciseId: uuid(),
    rest: null,
    notes: "",
    sets: [newSet()],
  };
}
const plan: Routine = {
  name: "Cardio",
  icon: "flame",
  color: "#FF1234",
  blocks: [block("weighted")],
  notes: "",
  muscles: [],
  equipment: [],
};
it("keeps editor changes across offline library visits and commits a single snapshot with the selected appearance", async () => {
  const owner = uuid(),
    id = uuid();
  let db = new AccountDB(owner);
  await edit(db, "routine", id, () => plan);
  const [row] = activeRows(await db.rows.toArray(), "routine");
  const added = block("timed");
  await changeDraft(db, row, (v) => ({ ...v, blocks: [...v.blocks, added] }));
  expect((await readDraft(db, id))?.plan.icon).toBe("flame");
  await changeDraft(db, row, (v) => ({
    ...v,
    blocks: moveBlock(v.blocks, added.id, -1),
    icon: "rabbit",
    color: "#ABCDEF",
  }));
  db.close();
  db = new AccountDB(owner);
  expect((await readDraft(db, id))?.plan.blocks[0]).toEqual(added);
  expect(await db.outbox.count()).toBe(1);
  await changeDraft(db, row, (v) => ({ ...v, blocks: v.blocks.slice(0, 1) }));
  await finishDraft(db, id, true);
  expect(await readDraft(db, id)).toBeNull();
  expect((await db.rows.get(row.key))?.data).toMatchObject({
    icon: "rabbit",
    color: "#ABCDEF",
    blocks: [added],
  });
  expect(await db.outbox.count()).toBe(2);
  await db.delete();
});
it("discards drafts without syncing and refuses to overwrite newer changes", async () => {
  const db = new AccountDB(uuid()),
    id = uuid();
  await edit(db, "routine", id, () => plan);
  const [row] = activeRows(await db.rows.toArray(), "routine");
  await changeDraft(db, row, (v) => ({ ...v, name: "Unsaved" }));
  await finishDraft(db, id, false);
  expect(await db.outbox.count()).toBe(1);
  expect((await db.rows.get(row.key))?.data).toEqual(plan);
  await changeDraft(db, row, (v) => ({ ...v, notes: "draft" }));
  await edit(db, "routine", id, () => ({ ...plan, name: "Other device" }));
  await expect(finishDraft(db, id, true)).rejects.toThrow(/changed elsewhere/);
  expect((await readDraft(db, id))?.plan.notes).toBe("draft");
  expect((await db.rows.get(row.key))?.data).toMatchObject({
    name: "Other device",
  });
  await db.delete();
});
it("summarizes consecutive equal targets without merging different loads or losing set identity", () => {
  let b = block("weighted");
  b.sets.push(newSet(), newSet());
  for (const s of b.sets) b = setTarget(b, s.id, { kg: 40, reps: 8 });
  const last = b.sets[2].id;
  b = setTarget(b, last, { kg: 35, reps: 12 });
  expect(summary(b, "kg")).toBe(
    "3 sets · 2 × (40 kg × 8 reps) · 35 kg × 12 reps",
  );
  b = moveSet(b, last, 0);
  expect(b.sets[0].id).toBe(last);
  expect(summary(b, "kg")).toBe(
    "3 sets · 35 kg × 12 reps · 2 × (40 kg × 8 reps)",
  );
  expect(totals({ ...plan, blocks: [b, block("timed")] })).toBe(
    "2 exercises · 4 sets",
  );
});
