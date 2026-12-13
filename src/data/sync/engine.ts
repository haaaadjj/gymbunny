import { localDate } from "../../lib/dates";
import { mondayOf } from "../../features/progress/weekly";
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
        // A pre-upgrade client can have acknowledged this exact revision
        // with its unknown fields stripped. Restore clean, equal-revision data.
        if (
          !local ||
          local.revision < row.revision ||
          (local.revision === row.revision &&
            (("weeklyGoals" in row.data &&
              (!("weeklyGoals" in local.data) ||
                JSON.stringify(row.data.weeklyGoals) !==
                  JSON.stringify(local.data.weeklyGoals))) ||
              ("routineColor" in row.data &&
                (!("routineColor" in local.data) ||
                  row.data.routineColor !== local.data.routineColor)) ||
              ("icon" in row.data &&
                (!("icon" in local.data) || row.data.icon !== local.data.icon)) ||
              ("color" in row.data &&
                (!("color" in local.data) ||
                  row.data.color !== local.data.color))))
        ) {
          await db.rows.put(row);
        }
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
    const remote = conflict.remote;
    const selected = choice === "remote" ? remote : local;
    const data = structuredClone(selected.data);
    let mergedGoals = false;
    if (local.kind === "profile" && remote.kind === "profile") {
      const localGoals = validate("profile", local.data).weeklyGoals ?? [];
      const remoteGoals = validate("profile", remote.data).weeklyGoals ?? [];
      const byMonday = new Map(
        remoteGoals.map((entry) => [entry.effectiveMonday, entry]),
      );
      const currentMonday = mondayOf(localDate());
      for (const entry of localGoals) {
        // The accepted server goal wins an overlapping current or closed
        // week. The explicit conflict choice governs overlapping future weeks.
        if (
          !byMonday.has(entry.effectiveMonday) ||
          (choice === "local" && entry.effectiveMonday > currentMonday)
        ) {
          byMonday.set(entry.effectiveMonday, entry);
        }
      }
      if (byMonday.size && "theme" in data) {
        data.weeklyGoals = Array.from(byMonday.values()).sort((a, b) =>
          a.effectiveMonday.localeCompare(b.effectiveMonday),
        );
        mergedGoals =
          JSON.stringify(remoteGoals) !== JSON.stringify(data.weeklyGoals);
      }
    }
    if (choice !== "remote" || mergedGoals) {
      const copy = choice === "copy";
      if (copy && !["routine", "session"].includes(local.kind))
        throw Error("This item cannot be copied.");
      const id = copy ? uuid() : local.id;

      if (copy && "blocks" in data) {
        data.name = data.name.slice(0, 162) + " (local copy)";
        for (const block of data.blocks) {
          block.id = uuid();
          for (const s of block.sets) s.id = uuid();
        }
      }
      const row = {
        ...selected,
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
