import "fake-indexeddb/auto";
import {
  closeReview,
  adjustTarget,
} from "../../src/features/workouts/reviewTargets";
import { markSet } from "../../src/features/workouts/sets";
import { volume } from "../../src/features/progress/stats";
import { expect, it } from "vitest";
import { AccountDB, edit, remove, activeRows } from "../../src/data/local/db";
import {
  startWorkout,
  finishSession,
  duplicateRoutine,
} from "../../src/features/workouts/actions";
import { newBlock } from "../../src/features/workouts/sets";
import { exerciseSchema, uuid } from "../../src/lib/model";
import { remaining } from "../../src/features/workouts/timer";
import { readFileSync } from "node:fs";
const ex = exerciseSchema.parse(
  JSON.parse(readFileSync("public/catalog/exercises.json", "utf8"))[0],
);
it("serializes same-device starts and finishes, preserving independent snapshots", async () => {
  const db = new AccountDB(uuid()),
    r = uuid(),
    block = newBlock(ex);
  const routine = {
    name: "A",
    notes: "",
    blocks: [block],
    muscles: [],
    equipment: [],
  };
  await edit(db, "routine", r, () => routine);
  const duplicate = await duplicateRoutine(db, routine);
  expect(duplicate).not.toBe(r);
  const [a, b] = await Promise.all([startWorkout(db, r), startWorkout(db, r)]);
  expect(a).toBe(b);
  const id = a.split("/").pop()!;
  await expect(finishSession(db, id)).rejects.toThrow("Complete");
  await edit(db, "session", id, (old) => {
    const s = old!;
    s.blocks[0].sets[0].actual.reps = 4;
    s.blocks[0].sets[0].done = true;
    return s;
  });
  await Promise.all([finishSession(db, id), finishSession(db, id)]);
  await remove(db, "routine", r);
  const history = activeRows(await db.rows.toArray(), "session");
  expect(history.length).toBe(1);
  expect(history[0].data.state).toBe("finished");
  expect(history[0].data.blocks[0].name).toBe(ex.name);
  expect(
    await db.outbox
      .where("key")
      .equals("session:" + id)
      .count(),
  ).toBe(3);
  await db.delete();
});
it("recovers rest countdown from elapsed wall time and preserves paused seconds", () => {
  const t = { end: 100000, remaining: 60, duration: 60 };
  expect(remaining(t, 90000)).toBe(10);
  expect(remaining(t, 105000)).toBe(0);
  expect(remaining({ ...t, end: null, remaining: 13 }, 999999)).toBe(13);
});
it("re-favorites a tombstone through a new revision-checked operation", async () => {
  const db = new AccountDB(uuid());
  const payload = { exerciseId: ex.id };
  await edit(db, "favorite", ex.id, () => payload);
  await remove(db, "favorite", ex.id);
  await edit(db, "favorite", ex.id, () => payload);
  expect((await db.outbox.toArray()).map((x) => [x.base, x.deleted])).toEqual([
    [0, false],
    [1, true],
    [2, false],
  ]);
  await db.delete();
});

it("keeps per-set targets and history independent and applies each review once", async () => {
  const db = new AccountDB(uuid()),
    r = uuid(),
    block = newBlock({ ...ex, type: "weighted" });
  const t = block.sets[0];
  t.target = { kg: 20, reps: 10, seconds: null };
  block.rest = 75;
  block.sets.push({
    ...structuredClone(t),
    id: uuid(),
    target: { ...t.target, reps: 6 },
  });
  await edit(db, "routine", r, () => ({
    name: "A",
    notes: "",
    blocks: [block],
    muscles: [],
    equipment: [],
  }));
  const id = (await startWorkout(db, r)).split("/").pop()!;
  await edit(db, "session", id, (old) => {
    const b = old!.blocks[0];
    expect(b.rest).toBe(75);
    expect(b.sets[0].actual).toEqual(t.target);
    b.sets[0] = markSet(b.type, b.sets[0], "Partial");
    b.sets[1] = markSet(b.type, b.sets[1], "Skipped");
    expect(volume(b)).toBe(180);
    return old!;
  });
  await finishSession(db, id);
  const history = await db.rows.get("session:" + id);
  await adjustTarget(db, id, t.id, t.target, "kg", 5, "lb");
  await Promise.all([closeReview(db, id, true), closeReview(db, id, true)]);
  expect(await db.rows.get("session:" + id)).toEqual(history);
  const updated = activeRows(await db.rows.toArray(), "routine")[0];
  expect(updated.data.blocks[0].sets.map((s) => s.target.reps)).toEqual([
    10, 6,
  ]);
  expect(updated.data.blocks[0].sets[0].target.kg).toBeCloseTo(22.26796);
  expect(
    await db.outbox
      .where("key")
      .equals("routine:" + r)
      .count(),
  ).toBe(2);
  await db.delete();
});
it("saves a quick timed workout as one routine with independent targets", async () => {
  const db = new AccountDB(uuid()),
    id = (await startWorkout(db)).split("/").pop()!;
  const b = newBlock({ ...ex, type: "timed" });
  b.sets[0] = markSet(b.type, b.sets[0], "Partial");
  expect(b.sets[0].actual.seconds).toBe(29);
  expect(markSet(b.type, b.sets[0], "Pending").done).toBe(false);
  await edit(db, "session", id, (s) => ({ ...s!, blocks: [b] }));
  await finishSession(db, id);
  await Promise.all([closeReview(db, id, true), closeReview(db, id, true)]);
  const routines = activeRows(await db.rows.toArray(), "routine");
  expect(routines).toHaveLength(1);
  expect(routines[0].data.blocks[0].sets[0]).toMatchObject({
    done: false,
    target: { seconds: 29 },
    actual: { seconds: null },
  });
  await db.delete();
});

import { appendExercises } from "../../src/features/workouts/sessionChanges";
it("restores an offline multi-add with the original timer, logged sets and routine intact", async () => {
  const db = new AccountDB(uuid()),
    r = uuid(),
    block = newBlock(ex);
  try {
    await edit(db, "routine", r, () => ({
      name: "Original",
      notes: "",
      blocks: [block],
      muscles: [],
      equipment: [],
    }));
    const id = (await startWorkout(db, r)).split("/").pop()!;
    const timer = { end: Date.now() + 60000, duration: 60, remaining: 60 };
    await edit(db, "session", id, (old) => {
      const b = old!.blocks[0];
      b.sets[0] = markSet(b.type, b.sets[0], "Completed");
      return { ...old!, timer };
    });
    const before = activeRows(await db.rows.toArray(), "session")[0].data;
    await edit(db, "session", id, (old) => appendExercises(old!, [ex, ex]));
    db.close();
    await db.open();
    const rows = await db.rows.toArray();
    const sessions = activeRows(rows, "session");
    expect(sessions).toHaveLength(1);
    const after = sessions[0].data;
    expect({ ...after, blocks: after.blocks.slice(0, 1) }).toEqual(before);
    expect(after.blocks.flatMap((b) => b.sets)).toHaveLength(3);
    expect(new Set(after.blocks.map((b) => b.id)).size).toBe(3);
    expect(activeRows(rows, "routine")[0].data.blocks).toEqual([block]);
  } finally {
    await db.delete();
  }
});
