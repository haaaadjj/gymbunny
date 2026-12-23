import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { AccountDB, edit, activeRows } from "../../src/data/local/db";
import { synchronize, type WireRecord } from "../../src/data/sync/engine";
import { uuid, type Routine, type Exercise } from "../../src/lib/model";
import {
  startWorkout,
  finishSession,
} from "../../src/features/workouts/actions";
import {
  newBlock,
  newSet,
  markSet,
  displayKg,
} from "../../src/features/workouts/sets";
import {
  adjustTarget,
  closeReview,
  reviewKey,
} from "../../src/features/workouts/reviewTargets";

async function scenario() {
  const db = new AccountDB(uuid()),
    rid = uuid(),
    ex = { id: uuid(), name: "Press", type: "weighted" } as Exercise;
  const blocks = [
    newBlock(ex),
    newBlock(ex),
    newBlock({ ...ex, id: uuid(), type: "timed" }),
    newBlock({ ...ex, id: uuid(), type: "bodyweight" }),
  ];
  blocks[0].sets.push(newSet(), newSet(), newSet());
  for (const b of blocks)
    for (const t of b.sets)
      t.target = {
        kg: b.type === "weighted" ? 10 : null,
        reps: b.type === "timed" ? null : 8,
        seconds: b.type === "timed" ? 30 : null,
      };
  const routine: Routine = {
    name: "Push",
    color: "#FF0033",
    icon: "flame",
    notes: "notes",
    blocks,
    muscles: [],
    equipment: [],
  };
  await edit(db, "routine", rid, () => routine);
  const id = (await startWorkout(db, rid)).split("/").pop()!;
  const extra = newBlock(ex),
    added = newSet();
  await edit(db, "session", id, (old) => {
    const [a, b, c, d] = old!.blocks;
    for (const x of old!.blocks)
      x.sets[0] = markSet(x.type, x.sets[0], "Completed");
    a.sets[0].actual.kg = 12;
    a.sets[1] = markSet(a.type, a.sets[1], "Partial");
    a.sets[2] = markSet(a.type, a.sets[2], "Skipped");
    a.sets[3].actual.kg = 50;
    b.sets[0].actual.kg = 15;
    c.sets[0].actual.seconds = 45;
    d.sets[0].actual.reps = 12;
    a.sets.push(markSet(a.type, added, "Completed"));
    old!.blocks.push(extra);
    return old!;
  });
  await finishSession(db, id);
  return { db, rid, id, routine, extra, added };
}
it("propagates completed actuals without a draft through offline restart, sync and a fresh workout", async () => {
  const { db, rid, id, routine } = await scenario();
  try {
    const history = await db.rows.get("session:" + id);
    await closeReview(db, id, true);
    db.close();
    await db.open();
    expect(await db.rows.get("session:" + id)).toEqual(history);
    const cloud = new Map<string, WireRecord>();
    await synchronize(db, {
      push: async (op) => {
        const revision = op.base + 1;
        cloud.set(op.key, {
          owner_id: db.owner,
          kind: op.kind,
          id: op.id,
          payload: op.data,
          deleted: op.deleted,
          revision,
        });
        return { revision };
      },
      page: async (offset) => [...cloud.values()].slice(offset),
    });
    expect(await db.outbox.count()).toBe(0);
    expect(cloud.get("routine:" + rid)?.payload).toMatchObject({
      color: routine.color,
      icon: routine.icon,
      notes: routine.notes,
    });
    const next = (await startWorkout(db, rid)).split("/").pop();
    const session = activeRows(await db.rows.toArray(), "session").find(
      (x) => x.id === next,
    )!.data;
    expect(session.blocks).toHaveLength(4);
    expect(
      session.blocks[0].sets.map((t) => [t.target.kg, t.actual.reps]),
    ).toEqual([
      [12, 8],
      [10, 8],
      [10, 8],
      [10, 8],
    ]);
    expect(session.blocks[1].sets[0].actual.kg).toBe(15);
    expect(session.blocks[2].sets[0].actual.seconds).toBe(45);
    expect(session.blocks[3].sets[0].actual.reps).toBe(12);
  } finally {
    await db.delete();
  }
});
it("respects explicit pound edits and opt-in additions", async () => {
  const { db, rid, id, routine, extra, added } = await scenario();
  try {
    const t = routine.blocks[0].sets[0];
    await adjustTarget(db, id, t.id, { ...t.target, kg: 12 }, "kg", 5, "lb");
    await closeReview(db, id, true, [], [extra.id, added.id]);
    const saved = (await db.rows.get("routine:" + rid))!.data as Routine;
    expect(displayKg(saved.blocks[0].sets[0].target.kg!, "lb")).toBeCloseTo(
      displayKg(12, "lb") + 5,
    );
    expect(saved.blocks).toHaveLength(5);
    expect(saved.blocks[0].sets).toHaveLength(5);
  } finally {
    await db.delete();
  }
});
it("keeps a conflicted review open and lets the user keep concurrent edits", async () => {
  const { db, id, rid } = await scenario();
  try {
    await edit(db, "routine", rid, (r) => {
      r!.blocks[0].sets[0].target.kg = 18;
      return r!;
    });
    const prior = await db.rows.get("routine:" + rid);
    await expect(closeReview(db, id, true)).rejects.toThrow(/changed/);
    expect((await db.meta.get(reviewKey(id)))?.value).not.toBe("closed");
    await closeReview(db, id, false);
    expect(await db.rows.get("routine:" + rid)).toEqual(prior);
  } finally {
    await db.delete();
  }
});

import { reconcileTimer } from "../../src/features/workouts/timer";
it("cancels only the automatic timer owned by an undone or removed set", async () => {
  const { db, id } = await scenario();
  try {
    const history = activeRows(await db.rows.toArray(), "session").find(
      (r) => r.id === id,
    )!.data;
    const t = history.blocks[0].sets[0];
    const timer = { end: Date.now() + 1000, remaining: 1, duration: 1 };
    const active = {
      ...history,
      state: "active" as const,
      day: null,
      end: null,
      timer: { ...timer, triggerSetId: t.id },
    };
    expect(reconcileTimer(active).timer).toEqual(active.timer);
    t.done = false;
    expect(reconcileTimer(active).timer).toBeNull();
    expect(reconcileTimer({ ...active, timer }).timer).toEqual(timer);
    expect(reconcileTimer({ ...active, blocks: [] }).timer).toBeNull();
  } finally {
    await db.delete();
  }
});
it("lets explicit review edits restore a planned value or change a skipped target", async () => {
  const { db, routine, rid, id } = await scenario();
  try {
    const [logged, , missed] = routine.blocks[0].sets;
    await adjustTarget(
      db,
      id,
      logged.id,
      { ...logged.target, kg: 12 },
      "kg",
      -2,
      "kg",
    );
    await adjustTarget(db, id, missed.id, missed.target, "reps", 2, "kg");
    db.close();
    await db.open();
    await closeReview(db, id, true);
    const saved = (await db.rows.get("routine:" + rid))!.data as Routine;
    expect(saved.blocks[0].sets[0].target.kg).toBe(10);
    expect(saved.blocks[0].sets[2].target.reps).toBe(10);
  } finally {
    await db.delete();
  }
});
