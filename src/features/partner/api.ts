import type { AccountDB } from "../../data/local/db";
import { accountClient } from "../../data/sync/remote";

export async function partnerRpc<T>(
  db: AccountDB,
  name: string,
  args = {},
): Promise<T> {
  const client = await accountClient(db.owner, false);
  const { data, error } = await client.rpc(name, args);
  if (error) throw Error(error.message);
  return data as T;
}
// Only the opaque relationship ID and this account's delivery intents persist.
// No partner history, names or notifications enter IndexedDB or the PWA cache.
export async function rememberPair(db: AccountDB, pair: string | null) {
  if (pair) await db.meta.put({ key: "partner-id", value: pair });
  else await db.meta.delete("partner-id");
}
export async function queueNotification(db: AccountDB, workout: string) {
  await db.transaction("rw", db.meta, async () => {
    const pair = await db.meta.get("partner-id");
    if (!pair) throw Error("Open Gym Partner online to connect first.");
    await db.meta.put({
      key: "notify:" + pair.value + ":" + workout,
      value: workout,
    });
  });
}
export async function deliverNotifications(db: AccountDB) {
  for (const intent of await db.meta
    .where("key")
    .startsWith("notify:")
    .toArray()) {
    const key = "session:" + intent.value;
    if (
      (await db.outbox.where("key").equals(key).count()) ||
      (await db.conflicts.get(key))
    )
      continue;
    await partnerRpc(db, "partner_notify", {
      expected_pair: intent.key.split(":")[1],
      workout_id: intent.value,
    });
    await db.meta.delete(intent.key);
  }
}
