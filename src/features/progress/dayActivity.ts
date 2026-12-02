import type { Session } from "../../lib/model";
import { completedDay } from "./weekly";

export function activityByDay(sessions: Session[], today: string) {
  const grouped = new Map<string, Session[]>();
  for (const session of sessions) {
    const day = completedDay(session, today);
    if (!day) continue;
    const list = grouped.get(day);
    if (list) list.push(session);
    else grouped.set(day, [session]);
  }
  return grouped;
}
