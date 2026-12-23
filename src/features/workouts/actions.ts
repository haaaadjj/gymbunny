import { type AccountDB, edit } from "../../data/local/db";
import {
  keyOf,
  uuid,
  blankValues,
  type Block,
  type Routine,
  type Session,
} from "../../lib/model";
import { routineColor } from "../routines/colors";
import { localDate } from "../../lib/dates";
import { meaningful } from "./sets";
import type { Occurrence } from "../calendar/days";
export function copyBlocks(blocks: Block[]) {
  return blocks.map((b) => ({
    ...structuredClone(b),
    id: uuid(),
    sets: b.sets.map((s) => ({
      ...structuredClone(s),
      id: uuid(),
      actual: blankValues(),
      done: false,
    })),
  }));
}
export function duplicateRoutine(
  db: AccountDB,
  data: Routine,
  sourceId?: string,
) {
  const id = uuid();
  return edit(db, "routine", id, () => ({
    ...structuredClone(data),
    color: routineColor(sourceId ?? id, data.color),
    name: data.name.slice(0, 173) + " (copy)",
    blocks: copyBlocks(data.blocks),
  }));
}
/** Read drafts and create the snapshot under one write lock, including a double tap or two local tabs. */
export async function startWorkout(
  db: AccountDB,
  routineId?: string,
  occ?: Pick<Occurrence, "original" | "scheduleId">,
) {
  return db.transaction("rw", db.rows, db.outbox, async () => {
    const sessions = (
      await db.rows.where("kind").equals("session").toArray()
    ).filter(
      (r) => !r.deleted,
    ) as import("../../lib/model").RecordRow<"session">[];
    const same =
      occ &&
      sessions.find(
        (r) =>
          r.data.scheduleId === occ.scheduleId &&
          r.data.occurrence === occ.original,
      );
    if (same) return "/workout/" + same.id;
    const active = sessions.filter((r) => r.data.state === "active");
    if (active.length)
      return active.length === 1 ? "/workout/" + active[0].id : "/workouts";
    const row = routineId
      ? await db.rows.get(keyOf("routine", routineId))
      : null;
    if (routineId && (!row || row.deleted))
      throw Error("This routine is archived.");
    const r = row?.data as Routine | undefined;
    const id = await edit(db, "session", uuid(), () => ({
      name: r?.name ?? "Quick workout",
      notes: r?.notes ?? "",
      // Nested IDs are scoped to their record. Retain them to match future targets.
      blocks: structuredClone(r?.blocks ?? []).map((b) => ({
        ...b,
        sets: b.sets.map((t) => ({
          ...t,
          actual: { ...t.target },
          done: false,
          skipped: false,
        })),
      })),
      state: "active",
      start: new Date().toISOString(),
      end: null,
      day: null,
      routineId: routineId ?? null,
      ...(routineId && { routineColor: routineColor(routineId, r?.color) }),
      ...(r?.icon && { routineIcon: r.icon }),
      scheduleId: occ?.scheduleId ?? null,
      occurrence: occ?.original ?? null,
      timer: null,
    }));
    return "/workout/" + id;
  });
}
export function finishSession(db: AccountDB, id: string) {
  return db.transaction("rw", db.rows, db.outbox, async () => {
    const old = (await db.rows.get(keyOf("session", id)))?.data as
      Session | undefined;
    if (!old || old.state === "finished") return;
    if (
      !old.blocks.some((b) =>
        b.sets.some((s) => s.done && meaningful(b.type, s.actual)),
      )
    )
      throw Error("Complete at least one set before finishing.");
    const now = new Date();
    await edit(db, "session", id, (v) => ({
      ...v!,
      state: "finished",
      end: now.toISOString(),
      day: localDate(now),
      timer: null,
    }));
  });
}
