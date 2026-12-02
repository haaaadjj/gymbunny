import { asDate, moveDay } from "../../lib/dates";
import type { Session } from "../../lib/model";
import type { WeeklyGoal } from "../../lib/theme";
import { meaningful } from "../workouts/sets";

export function mondayOf(day: string) {
  return moveDay(day, -((asDate(day).getDay() + 6) % 7));
}

// Goal entries are unique and sorted by their effective Monday.
export function goalForWeek(history: readonly WeeklyGoal[], monday: string) {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].effectiveMonday <= monday) return history[i].days;
  }
  return 3;
}

export function setWeeklyGoal(
  history: readonly WeeklyGoal[],
  today: string,
  days: number,
): WeeklyGoal[] {
  if (!Number.isInteger(days) || days < 1 || days > 7)
    throw Error("Choose a weekly goal from 1 to 7 days.");
  const monday = mondayOf(today);
  const effectiveMonday = history.length ? moveDay(monday, 7) : monday;
  if (history.some((entry) => entry.effectiveMonday > effectiveMonday))
    throw Error("Check your device date before changing your weekly goal.");
  const previous = history.filter(
    (entry) => entry.effectiveMonday < effectiveMonday,
  );
  if (previous.length && goalForWeek(previous, monday) === days)
    return previous;
  return [...previous, { effectiveMonday, days }];
}

export function completedDay(session: Session, today: string) {
  if (session.state !== "finished" || !session.day || session.day > today)
    return null;
  return session.blocks.some((b) =>
    b.sets.some((s) => s.done && meaningful(b.type, s.actual)),
  )
    ? session.day
    : null;
}

export function weeklySummary(
  sessions: readonly Session[],
  today: string,
  history: readonly WeeklyGoal[],
) {
  const currentWeek = mondayOf(today);
  const dates = new Set<string>();
  for (const session of sessions) {
    const day = completedDay(session, today);
    if (day) dates.add(day);
  }
  const weeks = new Map<string, number>();
  for (const day of [...dates].sort()) {
    const week = mondayOf(day);
    weeks.set(week, (weeks.get(week) ?? 0) + 1);
  }
  let previous = "",
    run = 0,
    longest = 0;
  for (const [week, days] of weeks) {
    if (days < goalForWeek(history, week)) continue;
    run = previous === moveDay(week, -7) ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = week;
  }
  const days = weeks.get(currentWeek) ?? 0;
  const goal = goalForWeek(history, currentWeek);
  const current =
    previous === currentWeek || previous === moveDay(currentWeek, -7) ? run : 0;
  return { current, longest, days, goal, remaining: Math.max(goal - days, 0) };
}
