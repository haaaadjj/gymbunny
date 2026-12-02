import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { AccountDB, edit } from "../../src/data/local/db";
import {
  synchronize,
  resolveConflict,
  type WireRecord,
} from "../../src/data/sync/engine";
import { defaults } from "../../src/lib/theme";
it("resends an interrupted operation with the same id and protects dirty data on conflict", async () => {
  const db = new AccountDB(crypto.randomUUID());
  await edit(db, "profile", db.owner, () => defaults);
  const first = (await db.outbox.toArray())[0];
  await expect(
    synchronize(db, {
      push: async () => {
        throw Error("lost response");
      },
      page: async () => [],
    }),
  ).rejects.toThrow();
  expect((await db.outbox.toArray())[0].operation).toBe(first.operation);
  const remote: WireRecord = {
    owner_id: db.owner,
    kind: "profile",
    id: db.owner,
    payload: { ...defaults, unit: "lb" },
    deleted: false,
    revision: 3,
  };
  await synchronize(db, {
    push: async () => ({ conflict: remote }),
    page: async () => [remote],
  });
  expect((await db.rows.toArray())[0].data).toEqual(defaults);
  expect(await db.conflicts.count()).toBe(1);
  await resolveConflict(db, first.key, "local");
  expect((await db.outbox.toArray())[0].base).toBe(3);
  await synchronize(db, {
    push: async () => ({ revision: 4 }),
    page: async () => [],
  });
  expect(await db.outbox.count()).toBe(0);
  expect((await db.rows.toArray())[0].revision).toBe(4);
  await db.delete();
});

it.each(["local", "remote"] as const)(
  "keeps both offline goal histories on %s conflict resolution",
  async (choice) => {
    const db = new AccountDB(crypto.randomUUID());
    try {
      const entry = (effectiveMonday: string, days: number) => ({
        effectiveMonday,
        days,
      });
      const localGoals = [entry("2024-01-01", 2), entry("2024-01-08", 5)];
      const remoteGoals = [entry("2024-01-08", 3), entry("2024-01-15", 4)];
      await edit(db, "profile", db.owner, () => ({
        ...defaults,
        weeklyGoals: localGoals,
      }));
      const remote: WireRecord = {
        owner_id: db.owner,
        kind: "profile",
        id: db.owner,
        payload: { ...defaults, unit: "lb", weeklyGoals: remoteGoals },
        revision: 2,
        deleted: false,
      };
      await synchronize(db, {
        push: async () => ({ conflict: remote }),
        page: async () => [remote],
      });
      await resolveConflict(db, "profile:" + db.owner, choice);
      const [queued] = await db.outbox.toArray();
      expect(queued.base).toBe(2);
      expect(queued.data).toMatchObject({
        unit: choice === "local" ? "kg" : "lb",
        weeklyGoals: [localGoals[0], ...remoteGoals],
      });
      // A previously installed client can have stored the server revision with
      // feature fields stripped. The first clean pull after upgrade repairs it.
      await synchronize(db, {
        push: async () => ({ revision: 3 }),
        page: async () => [],
      });
      await db.rows.update(queued.key, { data: defaults });
      await synchronize(db, {
        push: async () => {
          throw Error("unexpected write");
        },
        page: async () => [{ ...remote, revision: 3, payload: queued.data }],
      });
      expect((await db.rows.get(queued.key))?.data).toEqual(queued.data);
    } finally {
      await db.delete();
    }
  },
);
