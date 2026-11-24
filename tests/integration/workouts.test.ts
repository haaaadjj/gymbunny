import "fake-indexeddb/auto";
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
