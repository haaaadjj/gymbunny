import { moveDay } from "../../lib/dates";
import type { Session, Block } from "../../lib/model";
import { displayKg } from "../workouts/sets";
export function streaks(dates: string[], today: string) {
  const days = [...new Set(dates.filter((d) => d <= today))].sort();
  let previous = "",
    run = 0,
    longest = 0;
  for (const day of days) {
    run = previous && moveDay(previous, 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }
  return {
    longest,
    current: previous === today || previous === moveDay(today, -1) ? run : 0,
  };
}
export const volume = (b: Block) =>
  b.type === "weighted" || b.type === "weighted_bodyweight"
    ? b.sets.reduce(
        (n, s) => n + (s.done ? (s.actual.kg ?? 0) * (s.actual.reps ?? 0) : 0),
        0,
      )
    : 0;
export function series(
  sessions: Session[],
  exercise: string,
  metric: string,
  unit: "kg" | "lb",
) {
  const days = new Map<string, number>();
  for (const s of sessions) {
    if (!s.day || s.state !== "finished") continue;
    if (metric === "Workouts") {
      days.set(s.day, (days.get(s.day) ?? 0) + 1);
      continue;
    }
    for (const b of s.blocks.filter((b) => b.exerciseId === exercise)) {
      const sets = b.sets.filter((t) => t.done);
      if (!sets.length) continue;
      const old = days.get(s.day);
      const values = sets.map((t) =>
        metric === "Seconds"
          ? (t.actual.seconds ?? 0)
          : metric === "Reps"
            ? (t.actual.reps ?? 0)
            : displayKg(t.actual.kg ?? 0, unit),
      );
      let n =
        metric === "Volume"
          ? (old ?? 0) + displayKg(volume(b), unit)
          : metric === "Assistance"
            ? Math.min(old ?? Infinity, ...values)
            : Math.max(old ?? 0, ...values);
      n = Number(n.toFixed(4));
      days.set(s.day, n);
    }
  }
  return [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, value]) => ({ day, value }));
}
