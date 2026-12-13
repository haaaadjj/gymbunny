import "fake-indexeddb/auto";
import { routineIcon } from "../../src/lib/routineIcons";
import { expect, it } from "vitest";
import { AccountDB, activeRows, edit, remove } from "../../src/data/local/db";
import { uuid, routineSchema, exerciseSchema } from "../../src/lib/model";
import { accents } from "../../src/lib/theme";
import {
  routineColor,
  sessionColor,
  routineColorName,
} from "../../src/features/routines/colors";
import {
  duplicateRoutine,
  startWorkout,
  finishSession,
} from "../../src/features/workouts/actions";
import { newBlock } from "../../src/features/workouts/sets";
import { readFileSync } from "node:fs";

const exercise = exerciseSchema.parse(
  JSON.parse(readFileSync("public/catalog/exercises.json", "utf8"))[0],
);
const plan = {
  name: "Training",
  notes: "",
  muscles: [],
  equipment: [],
  blocks: [newBlock(exercise)],
};

it("falls back safely for old or unknown icons and duplicates a chosen icon", async () => {
  for (const icon of [undefined, null, "constructor", "missing", {}]) {
    expect(routineIcon(routineSchema.parse({ ...plan, icon }).icon)).toBe(
      "layers",
    );
  }
  const db = new AccountDB(uuid());
  const id = await duplicateRoutine(db, { ...plan, icon: "rabbit" });
  expect((await db.rows.get("routine:" + id))?.data).toMatchObject({
    icon: "rabbit",
  });
  await db.delete();
});

it("uses a stable ID fallback and accepts only complete hex colors", () => {
  const id = uuid();
  expect(routineSchema.parse(plan).color).toBeUndefined();
  expect(routineSchema.safeParse({ ...plan, color: "red" }).success).toBe(
    false,
  );
  expect(routineColor(id, "transparent")).toBe(routineColor(id));
  expect(routineColor(id, "#abcdef")).toBe("#ABCDEF");
  expect(routineColorName(accents.Blue)).toBe("Blue");
});

it("preserves start-time routine colors across offline reload, recoloring, completion and deletion", async () => {
  const owner = uuid(),
    routine = uuid();
  let db = new AccountDB(owner);
  await edit(db, "routine", routine, () => ({ ...plan, color: "#123456" }));
  const id = (await startWorkout(db, routine)).split("/").pop()!;
  await edit(db, "routine", routine, (old) => ({ ...old!, color: "#654321" }));
  db.close();
  db = new AccountDB(owner);
  const session = async () =>
    activeRows(await db.rows.toArray(), "session").find((r) => r.id === id)!
      .data;
  expect(sessionColor(await session())).toBe("#123456");
  await edit(db, "session", id, (old) => {
    const s = old!;
    s.blocks[0].sets[0].done = true;
    s.blocks[0].sets[0].actual.reps = 8;
    return s;
  });
  await finishSession(db, id);
  await remove(db, "routine", routine);
  const completed = await session();
  expect(completed.state).toBe("finished");
  expect(sessionColor(completed)).toBe("#123456");
  expect(sessionColor({ ...completed, routineColor: undefined })).toBe(
    routineColor(routine),
  );
  const quick = (await startWorkout(db)).split("/").pop()!;
  expect(
    sessionColor(
      activeRows(await db.rows.toArray(), "session").find(
        (r) => r.id === quick,
      )!.data,
    ),
  ).toBe(accents.Graphite);
  await db.delete();
});

it("duplicates the visible color of a routine created before colors existed", async () => {
  const db = new AccountDB(uuid()),
    id = uuid();
  const copy = await duplicateRoutine(db, plan, id);
  expect(
    activeRows(await db.rows.toArray(), "routine").find((r) => r.id === copy)!
      .data.color,
  ).toBe(routineColor(id));
  await db.delete();
});
