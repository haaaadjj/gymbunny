import { expect, it } from "vitest";
import { identifier } from "../../src/features/auth/username";
import { readFileSync } from "node:fs";
import { occurrences, monthGrid } from "../../src/features/calendar/days";
import { streaks, volume, series } from "../../src/features/progress/stats";
import {
  newBlock,
  toKg,
  displayKg,
  meaningful,
} from "../../src/features/workouts/sets";
import { copyBlocks } from "../../src/features/workouts/actions";
import { suggest } from "../../src/features/recommendations/rank";
import {
  exerciseSchema,
  type RecordRow,
  type Session,
} from "../../src/lib/model";
const exercises = exerciseSchema
  .array()
  .parse(JSON.parse(readFileSync("public/catalog/exercises.json", "utf8")));
it("folds username case and rejects alternate identifiers", () => {
  expect(identifier("Test_123")).toBe(identifier("test_123"));
  expect(() => identifier("a@b.com")).toThrow();
});
it("keeps independent target snapshots and valid zero loads", () => {
  const b = newBlock(exercises[0]);
  b.sets[0].target.reps = 5;
  const [copy] = copyBlocks([b]);
  copy.sets[0].target.reps = 7;
  expect(b.sets[0].target.reps).toBe(5);
  expect(copy.id).not.toBe(b.id);
  expect(copy.sets[0].id).not.toBe(b.sets[0].id);
  expect(copy.sets[0].actual.reps).toBeNull();
  expect(toKg(1, "lb")).toBe(0.45359237);
  expect(displayKg(toKg(23.25, "lb"), "lb")).toBe(23.25);
  expect(meaningful("weighted", { kg: 0, reps: 1, seconds: null })).toBe(true);
});
it("expands bounded local recurrences with moved and cancelled dates", () => {
  const row = {
    id: "s",
    data: {
      routineId: "r",
      start: "2026-10-01",
      end: null,
      weekdays: [0],
      exceptions: { "2026-10-25": "2026-11-02", "2026-11-01": null },
    },
  } as unknown as RecordRow<"schedule">;
  expect(
    occurrences([row], "2026-11-01", "2026-11-08").map((o) => o.day),
  ).toEqual(["2026-11-02", "2026-11-08"]);
  expect(monthGrid("2026-11-01")).toHaveLength(42);
});
it("counts consecutive unique dates through yesterday", () => {
  expect(
    streaks(["2026-10-31", "2026-11-01", "2026-11-01"], "2026-11-02"),
  ).toEqual({ current: 2, longest: 2 });
  expect(streaks(["2026-11-01"], "2026-11-03").current).toBe(0);
});
it("ranks only relevant available exercises with stable explanations", () => {
  const r = {
    name: "A",
    notes: "",
    blocks: [],
    muscles: ["Chest"],
    equipment: ["Dumbbell"],
  };
  const out = suggest(exercises, r, new Set());
  expect(out).toHaveLength(4);
  expect(
    out.every((x) => x.ex.equipment === "Dumbbell" && x.reason.length > 0),
  ).toBe(true);
  expect(out).toEqual(suggest(exercises, r, new Set()));
  expect(
    suggest(exercises, { ...r, blocks: [newBlock(out[0].ex)] }, new Set()).map(
      (x) => x.ex.id,
    ),
  ).not.toContain(out[0].ex.id);
});
it("separates completed loaded volume from assistance progression", () => {
  const b = newBlock(exercises[0]);
  b.type = "weighted";
  b.sets[0].actual = { kg: 7.5, reps: 8, seconds: null };
  b.sets[0].done = true;
  expect(volume(b)).toBe(60);
  b.type = "assisted";
  expect(volume(b)).toBe(0);
  expect(
    series(
      [{ day: "2026-11-01", state: "finished", blocks: [b] } as Session],
      b.exerciseId,
      "Assistance",
      "kg",
    )[0].value,
  ).toBe(7.5);
});
