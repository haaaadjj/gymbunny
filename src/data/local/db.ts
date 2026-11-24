import Dexie, { type Table } from "dexie";
import {
  keyOf,
  validate,
  uuid,
  type RecordRow,
  type Kind,
  type Payload,
} from "../../lib/model";
export interface Operation {
  seq?: number;
  operation: string;
  owner: string;
  key: string;
  kind: Kind;
  id: string;
  base: number;
  data: Payload<Kind>;
  deleted: boolean;
  attempts: number;
}
export interface Conflict {
  key: string;
  remote: RecordRow;
}
export class AccountDB extends Dexie {
  rows!: Table<RecordRow, string>;
  outbox!: Table<Operation, number>;
  conflicts!: Table<Conflict, string>;
  meta!: Table<{ key: string; value: string }, string>;
  constructor(readonly owner: string) {
    super("gymbunny.v1." + owner);
    this.version(1).stores({
      rows: "key,kind,id",
      outbox: "++seq,&operation,key",
      conflicts: "key",
      meta: "key",
    });
  }
}
/** A mutation always reads the newest local value inside the same transaction that queues its immutable snapshot. */
export async function edit<K extends Kind>(
  db: AccountDB,
  kind: K,
  id: string,
  change: (old: Payload<K> | undefined) => Payload<K>,
  deleted = false,
) {
  return db.transaction("rw", db.rows, db.outbox, async () => {
    const key = keyOf(kind, id);
    const row = await db.rows.get(key);
    if (row?.deleted && !deleted && kind !== "favorite")
      throw Error("This item was deleted.");
    const data = validate(kind, change(row?.data as Payload<K> | undefined));
    const pending = await db.outbox.where("key").equals(key).count();
    const revision = row?.revision ?? 0;
    await db.rows.put({ key, kind, id, data, deleted, revision });
    await db.outbox.add({
      operation: uuid(),
      owner: db.owner,
      key,
      kind,
      id,
      base: revision + pending,
      data,
      deleted,
      attempts: 0,
    });
    return id;
  });
}
export async function remove(db: AccountDB, kind: Kind, id: string) {
  return edit(
    db,
    kind,
    id,
    (old) => {
      if (!old) throw Error("Missing item");
      return old;
    },
    true,
  );
}
export function activeRows<K extends Kind>(rows: RecordRow[], kind: K) {
  return rows.filter(
    (row) => row.kind === kind && !row.deleted,
  ) as RecordRow<K>[];
}
