import type { RecordRow } from "../../lib/model";
import { asDate, moveDay, localDate } from "../../lib/dates";
export interface Occurrence {
  scheduleId: string;
  routineId: string;
  original: string;
  day: string;
}
export function occurrences(
  rows: RecordRow<"schedule">[],
  from: string,
  to: string,
) {
  const result: Occurrence[] = [];
  for (const { id, data: s } of rows) {
    const valid = (day: string) =>
      day >= s.start &&
      (!s.end || day <= s.end) &&
      (s.weekdays.length
        ? s.weekdays.includes(asDate(day).getDay())
        : day === s.start);
    for (let d = from; d <= to; d = moveDay(d, 1))
      if (valid(d) && !Object.hasOwn(s.exceptions, d))
        result.push({
          scheduleId: id,
          routineId: s.routineId,
          original: d,
          day: d,
        });
    for (const [original, day] of Object.entries(s.exceptions))
      if (day && day >= from && day <= to && valid(original))
        result.push({ scheduleId: id, routineId: s.routineId, original, day });
  }
  return result.sort(
    (a, b) =>
      a.day.localeCompare(b.day) ||
      a.scheduleId.localeCompare(b.scheduleId) ||
      a.original.localeCompare(b.original),
  );
}
export function monthGrid(day: string) {
  const d = asDate(day);
  d.setDate(1);
  const first = localDate(d),
    start = moveDay(first, -((d.getDay() + 6) % 7));
  return Array.from({ length: 42 }, (_, i) => moveDay(start, i));
}
export function shiftMonth(day: string, n: number) {
  const d = asDate(day);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return localDate(d);
}
