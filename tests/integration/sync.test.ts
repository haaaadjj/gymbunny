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
