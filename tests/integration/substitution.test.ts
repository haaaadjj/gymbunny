import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { AccountDB, edit } from "../../src/data/local/db";
import {
  uuid,
  keyOf,
  blankValues,
  type Session,
  type Exercise,
  type Routine,
} from "../../src/lib/model";
import {
  startWorkout,
  finishSession,
} from "../../src/features/workouts/actions";
import { newBlock, markSet } from "../../src/features/workouts/sets";
import { closeReview } from "../../src/features/workouts/reviewTargets";
import {
  alternatives,
  substitute,
} from "../../src/features/workouts/substitute";
import { progression } from "../../src/features/workouts/progression";
const press: Exercise = {
  id: uuid(),
  name: "Press",
  type: "weighted",
  primary: ["Chest"],
  secondary: ["Triceps"],
  equipment: "Bar",
  movement: "Push",
  aliases: [],
  instructions: [],
  source: "Personal",
  license: "Private",
};
const hold: Exercise = { ...press, id: uuid(), type: "timed", name: "Hold" };
it.each([false, true])(
  "preserves offline sets and saves a substitution only with consent (%s)",
  async (save) => {
    const db = new AccountDB(uuid()),
      routineId = uuid(),
      b = newBlock(press);
    try {
      const set = b.sets[0];
      set.target = { kg: 20, reps: 10, seconds: null };
      b.sets.push({ ...structuredClone(set), id: uuid() });
      await edit(db, "routine", routineId, () => ({
        name: "Push",
        notes: "",
        blocks: [b],
        muscles: [],
        equipment: [],
      }));
      const id = (await startWorkout(db, routineId)).split("/").pop()!;
      await edit(db, "session", id, (v) => {
        const block = v!.blocks[0];
        block.sets[0] = markSet(block.type, block.sets[0], "Partial");
        return { ...v!, blocks: substitute(v!.blocks, b.id, hold) };
      });
      db.close();
      await db.open();
      const session = (await db.rows.get(keyOf("session", id)))!
        .data as Session;
      expect(session.blocks[0].sets[0].actual).toMatchObject({
        reps: 9,
        kg: 20,
      });
      const replacement = session.blocks[1];
      expect(replacement.sets[0].target).toEqual(blankValues());
      await edit(db, "session", id, (v) => {
        const block = v!.blocks[1];
        block.sets[0] = markSet("timed", block.sets[0], "Completed");
        return v!;
      });
      await finishSession(db, id);
      const before = await db.rows.get(keyOf("session", id));
      await closeReview(db, id, true, save ? [replacement.id] : []);
      await closeReview(db, id, true, [replacement.id]);
      const routine = (await db.rows.get(keyOf("routine", routineId)))!
        .data as Routine;
      expect(routine.blocks.map((b) => b.name)).toEqual(
        save ? ["Press", "Hold"] : ["Press"],
      );
      expect(routine.blocks[0].sets.length).toBe(save ? 1 : 2);
      if (save)
        expect(routine.blocks[1].sets[0].target).toEqual({
          kg: null,
          reps: null,
          seconds: 30,
        });
      expect(await db.rows.get(keyOf("session", id))).toEqual(before);
    } finally {
      await db.delete();
    }
  },
);
it("ranks alternatives and suggests changes only from repeated performance", () => {
  const unrelated = {
    ...hold,
    id: uuid(),
    primary: ["Calves"],
    secondary: [],
    movement: "Walk",
  };
  expect(alternatives(press, [press, unrelated, hold])).toEqual([hold]);
  const b = newBlock(press),
    t = b.sets[0];
  t.target = { kg: 30, reps: 12, seconds: null };
  b.sets[0] = markSet(b.type, t, "Completed");
  const past = () => [{ blocks: [structuredClone(b)] } as Session];
  expect(progression(b, 0, [], "kg").field).toBeUndefined();
  expect(progression(b, 0, past(), "kg")).toMatchObject({
    field: "kg",
    delta: 2.5,
  });
  expect(progression(b, 0, past(), "lb")).toMatchObject({
    field: "kg",
    delta: 5,
  });
  b.sets[0].target.reps = 8;
  expect(progression(b, 0, past(), "kg")).toMatchObject({
    field: "reps",
    delta: 1,
  });
  const full = past();
  b.sets[0] = markSet(b.type, b.sets[0], "Partial");
  expect(progression(b, 0, full, "kg").field).toBeUndefined();
  const partial = past();
  b.sets[0] = markSet(b.type, b.sets[0], "Skipped");
  expect(progression(b, 0, partial, "kg")).toMatchObject({
    field: "reps",
    delta: -1,
  });
});
