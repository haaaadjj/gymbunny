import { describe, expect, it } from "vitest";
import { moveDay } from "../../src/lib/dates";
import type { Session } from "../../src/lib/model";
import {
  completedDay,
  goalForWeek,
  mondayOf,
  setWeeklyGoal,
  weeklySummary,
} from "../../src/features/progress/weekly";

function workout(day: string): Session {
  return {
    state: "finished",
    day,
    start: day + "T08:00:00Z",
    end: day + "T09:00:00Z",
    blocks: [
      {
        type: "bodyweight",
        sets: [{ done: true, actual: { reps: 1, kg: null, seconds: null } }],
      },
    ],
  } as Session;
}

describe("weekly goal timeline", () => {
  it.each([1, 2, 3, 4, 5, 6, 7])(
    "applies a first selection of %i to this week",
    (days) => {
      const history = setWeeklyGoal([], "2027-01-01", days);
      expect(history).toEqual([{ effectiveMonday: "2026-12-28", days }]);
      expect(goalForWeek(history, "2026-12-21")).toBe(3);
    },
  );
  it.each([0, 8, 1.25, NaN, Infinity])("rejects %s", (days) => {
    expect(() => setWeeklyGoal([], "2026-12-02", days)).toThrow();
  });
  it("replaces only the pending change and freezes it once Monday arrives", () => {
    const initial = setWeeklyGoal([], "2026-11-29", 3);
    const pending = setWeeklyGoal(initial, "2026-11-29", 7);
    const revised = setWeeklyGoal(pending, "2026-11-29", 1);
    expect(setWeeklyGoal(revised, "2026-11-29", 3)).toEqual([
      ...initial,
      { effectiveMonday: "2026-11-30", days: 3 },
    ]);
    const next = setWeeklyGoal(revised, "2026-11-30", 2);
    expect(next).toEqual([
      ...initial,
      { effectiveMonday: "2026-11-30", days: 1 },
      { effectiveMonday: "2026-12-07", days: 2 },
    ]);
    expect(pending[1].days).toBe(7);
    expect(() => setWeeklyGoal(next, "2026-11-21", 4)).toThrow();
  });
});

describe("weekly attendance", () => {
  it("counts distinct valid local completion dates across the new year", () => {
    const day = "2027-01-01";
    const active = { ...workout(day), state: "active" } as Session;
    const skipped = workout(day);
    skipped.blocks[0].sets[0].done = false;
    expect(completedDay(active, day)).toBeNull();
    expect(completedDay(skipped, day)).toBeNull();
    const invalid = workout(day);
    invalid.blocks[0].sets[0].actual.reps = 0;
    expect(completedDay(invalid, day)).toBeNull();
    expect(completedDay(workout("2027-01-02"), day)).toBeNull();
    const sessions = ["2026-12-28", "2026-12-31", day, day].map(workout);
    expect(weeklySummary(sessions, day, [])).toEqual({
      current: 1,
      longest: 1,
      goal: 3,
      days: 3,
      remaining: 0,
    });
  });
  it("preserves incomplete current weeks, breaks on a missed closed week, and never carries surplus", () => {
    const sessions: Session[] = [];
    for (const [i, count] of [3, 4, 3, 2, 3].entries()) {
      const monday = moveDay("2026-11-02", i * 7);
      for (let j = 0; j < count; j++)
        sessions.push(workout(moveDay(monday, j)));
    }
    const current = (day: string) => weeklySummary(sessions, day, []).current;
    expect(current("2026-11-04")).toBe(1);
    expect(current("2026-11-10")).toBe(1);
    expect(current("2026-11-12")).toBe(2);
    expect(current("2026-11-18")).toBe(3);
    expect(current("2026-11-29")).toBe(3);
    expect(current("2026-11-30")).toBe(0);
    expect(weeklySummary(sessions, "2026-12-02", [])).toMatchObject({
      current: 1,
      longest: 3,
    });
    expect(current("2026-12-21")).toBe(0);
  });
  it("recomputes qualifying weeks using their own goal after edits, deletions and restorations", () => {
    const history = [
      { effectiveMonday: "2026-03-02", days: 1 },
      { effectiveMonday: "2026-03-09", days: 2 },
    ];
    const records = ["2026-03-08", "2026-03-09", "2026-03-10"].map(workout);
    const calc = (s: Session[]) => weeklySummary(s, "2026-03-15", history);
    expect(mondayOf("2026-03-08")).toBe("2026-03-02");
    expect(mondayOf("2026-11-01")).toBe("2026-10-26");
    expect(calc(records).current).toBe(2);
    expect(calc(records.slice(1)).current).toBe(1);
    expect(
      calc([records[0], records[1], { ...records[2], day: records[1].day }])
        .current,
    ).toBe(1);
    expect(calc(records).current).toBe(2);
  });
});
