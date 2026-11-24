import { type AccountDB, type Operation } from "../local/db";
import {
  keyOf,
  validate,
  type RecordRow,
  type Kind,
  uuid,
} from "../../lib/model";
export type WireRecord = {
  kind: Kind;
  id: string;
  payload: unknown;
  revision: number;
  deleted: boolean;
  owner_id: string;
};
export interface Transport {
  push: (
    op: Operation,
  ) => Promise<{ revision: number } | { conflict: WireRecord }>;
  page: (offset: number) => Promise<WireRecord[]>;
}
export const pageSize = 100;
function fromWire(db: AccountDB, wire: WireRecord): RecordRow {
  if (wire.owner_id !== db.owner)
    throw Error("Account changed. Sign in again.");
  return {
    key: keyOf(wire.kind, wire.id),
    kind: wire.kind,
    id: wire.id,
    data: validate(wire.kind, wire.payload),
    revision: wire.revision,
    deleted: wire.deleted,
  };
}
/** Immutable operation IDs make a lost response safe to resend. Acknowledgment never replaces newer local edits. */
export async function synchronize(db: AccountDB, remote: Transport) {
  const ops = await db.outbox.orderBy("seq").toArray();
  for (const op of ops) {
    if (await db.conflicts.get(op.key)) continue;
    let result;
    try {
      result = await remote.push(op);
    } catch (e) {
      await db.outbox
        .where("seq")
        .equals(op.seq!)
        .modify((v) => {
          v.attempts++;
        });
      throw e;
    }
    await db.transaction("rw", db.rows, db.conflicts, db.outbox, async () => {
      if (!(await db.outbox.get(op.seq!))) return;
      if ("conflict" in result) {
        const row = fromWire(db, result.conflict);
        await db.conflicts.put({ key: op.key, remote: row });
        return;
      }
      await db.rows
        .where("key")
        .equals(op.key)
        .modify((row) => {
          row.revision = Math.max(row.revision, result.revision);
        });
      await db.outbox.delete(op.seq!);
    });
  }
  for (let offset = 0; ; offset += pageSize) {
    const page = await remote.page(offset);
    await db.transaction("rw", db.rows, db.outbox, async () => {
      for (const wire of page) {
        const row = fromWire(db, wire);
        if (await db.outbox.where("key").equals(row.key).count()) continue;
        const local = await db.rows.get(row.key);
        if (!local || local.revision < row.revision) await db.rows.put(row);
      }
    });
    if (page.length < pageSize) break;
  }
  await db.meta.put({ key: "hydrated", value: new Date().toISOString() });
}
export async function resolveConflict(
  db: AccountDB,
  key: string,
  choice: "local" | "remote" | "copy",
) {
  await db.transaction("rw", db.rows, db.conflicts, db.outbox, async () => {
    const conflict = await db.conflicts.get(key),
      local = await db.rows.get(key);
    if (!conflict || !local) return;
    await db.outbox.where("key").equals(key).delete();
    await db.rows.put(conflict.remote);
    if (choice !== "remote") {
      const copy = choice === "copy";
      if (copy && !["routine", "session"].includes(local.kind))
        throw Error("This item cannot be copied.");
      const id = copy ? uuid() : local.id;
      const data = structuredClone(local.data);
      if (copy && "blocks" in data) {
        data.name = data.name.slice(0, 162) + " (local copy)";
        for (const block of data.blocks) {
          block.id = uuid();
          for (const s of block.sets) s.id = uuid();
        }
      }
      const row = {
        ...local,
        id,
        data,
        key: keyOf(local.kind, id),
        revision: copy ? 0 : conflict.remote.revision,
      };
      await db.rows.put(row);
      await db.outbox.add({
        owner: db.owner,
        operation: uuid(),
        key: row.key,
        kind: row.kind,
        id,
        base: row.revision,
        data,
        deleted: row.deleted,
        attempts: 0,
      });
    }
    await db.conflicts.delete(key);
  });
}
