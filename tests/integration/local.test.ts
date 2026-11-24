import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { AccountDB, edit } from "../../src/data/local/db";
import { defaults } from "../../src/lib/theme";
it("atomically stores validated values and immutable operations in account partitions", async () => {
  const db = new AccountDB(crypto.randomUUID());
  const other = new AccountDB(crypto.randomUUID());
  await edit(db, "profile", db.owner, () => defaults);
  await expect(
    edit(db, "profile", db.owner, () => ({ ...defaults, rest: -1 })),
  ).rejects.toThrow();
  expect(await db.outbox.count()).toBe(1);
  expect(await other.rows.count()).toBe(0);
  await edit(db, "profile", db.owner, (p) => ({ ...p!, unit: "lb" }));
  expect((await db.outbox.toArray()).map((o) => o.base)).toEqual([0, 1]);
  db.close();
  await db.open();
  expect(await db.rows.count()).toBe(1);
  await db.delete();
  await other.delete();
});
