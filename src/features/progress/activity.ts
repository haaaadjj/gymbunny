import type { Session, Block } from "../../lib/model";
import { moveDay } from "../../lib/dates";
import { meaningful } from "../workouts/sets";
import { completedDay, mondayOf } from "./weekly";
import { series } from "./stats";

export function weeks(sessions: Session[], today: string, range: number) {
  const dates = new Set<string>();
  const start = range ? moveDay(today, 1 - range) : "";
  for (const s of sessions) {
    const day = completedDay(s, today);
    if (day && day >= start) dates.add(day);
  }
  const current = mondayOf(today);
  const first = start || [...dates].sort()[0] || today;
  const result = [];
  for (let day = mondayOf(first); day <= current; day = moveDay(day, 7)) {
    let days = 0;
    for (let i = 0; i < 7; i++) if (dates.has(moveDay(day, i))) days++;
    result.push({
      day,
      days,
      current: day === current,
      from: day < start ? start : day,
      to: day === current ? today : moveDay(day, 6),
    });
  }
  return result;
}
export function measurements(type: Block["type"]) {
  switch (type) {
    case "timed":
      return ["Seconds"];
    case "bodyweight":
      return ["Reps"];
    case "assisted":
      return ["Assistance", "Reps"];
    default:
      return ["Heaviest Set", "Reps", "Volume"];
  }
}
export function logged(b: Block) {
  return b.sets.filter(
    (t) => t.done && !t.skipped && meaningful(b.type, t.actual),
  );
}
export function progression(
  sessions: Session[],
  block: Block,
  metric: string,
  unit: "kg" | "lb",
) {
  const records = sessions.map((s) => ({
    ...s,
    blocks: s.blocks
      .filter((b) => b.exerciseId === block.exerciseId && b.type === block.type)
      .map((b) => ({ ...b, sets: logged(b) })),
  }));
  return series(records, block.exerciseId, metric, unit).map((p) => ({
    ...p,
    time: Date.parse(p.day + "T00:00:00Z"),
    value: Number(p.value.toFixed(4)),
  }));
}
