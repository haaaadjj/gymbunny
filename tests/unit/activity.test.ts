import { expect, it } from "vitest";
import {
  measurements,
  weeks,
  progression,
} from "../../src/features/progress/activity";
import { newSet, markSet } from "../../src/features/workouts/sets";
import type { Session, Block } from "../../src/lib/model";
function record(
  day: string,
  type: Block["type"] = "weighted",
  kg = 20,
): Session {
  const t = newSet();
  t.target = { kg, reps: 10, seconds: 30 };
  return {
    day,
    state: "finished",
    blocks: [
      {
        exerciseId: "test",
        type,
        sets: [
          markSet(type, t, "Partial"),
          markSet(type, t, "Skipped"),
          t,
          { ...newSet(), done: true },
        ],
      },
    ],
  } as Session;
}
it("counts distinct local days, zero weeks, year rollover and incomplete ranges", () => {
  const sessions = [
    "2025-12-21",
    "2025-12-22",
    "2025-12-22",
    "2025-12-28",
    "2026-01-07",
    "2026-01-08",
  ].map((d) => record(d));
  const result = weeks(sessions, "2026-01-07", 17);
  expect(result.map((w) => [w.day, w.days, w.current])).toEqual([
    ["2025-12-22", 2, false],
    ["2025-12-29", 0, false],
    ["2026-01-05", 1, true],
  ]);
  expect(weeks(sessions, "2026-01-07", 11)[0].from).toBe("2025-12-28");
  expect(weeks([], "2026-01-07", 0)[0].days).toBe(0);
});
it.each([
  "weighted",
  "weighted_bodyweight",
  "bodyweight",
  "timed",
  "assisted",
] as const)(
  "uses actual partial results, ignoring skipped, missing and pending sets for %s",
  (type) => {
    const rows = [
      record("2026-02-12", type),
      record("2026-02-12", type, 10),
      record("2026-02-02", type),
    ];
    const block = rows[0].blocks[0];
    const values = (metric: string) => progression(rows, block, metric, "kg");
    const points = values(measurements(type)[0]);
    expect(points).toHaveLength(2);
    expect(points[1].time - points[0].time).toBe(10 * 86400000);
    expect(points[1].value).toBe(
      type === "assisted"
        ? 10
        : type === "timed"
          ? 29
          : type === "bodyweight"
            ? 9
            : 20,
    );
    if (type === "weighted" || type === "weighted_bodyweight") {
      expect(values("Volume")[1].value).toBe(270);
      expect(
        progression(rows, block, "Heaviest Set", "lb")[1].value,
      ).toBeCloseTo(44.0925);
    } else expect(measurements(type)).not.toContain("Volume");
  },
);
