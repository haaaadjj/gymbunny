import type { CSSProperties } from "react";
import type { Session } from "../../lib/model";
import { foreground } from "../../lib/theme";
import { sessionColor } from "../routines/colors";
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

export function dayFill(sessions: Session[]): CSSProperties | undefined {
  if (!sessions.length) return;
  const colors = [...new Set(sessions.map(sessionColor))].sort();
  if (colors.length === 1)
    return { background: colors[0], color: foreground(colors[0]) };
  const stops = colors.map(
    (color, i) =>
      color +
      " " +
      (i * 100) / colors.length +
      "% " +
      ((i + 1) * 100) / colors.length +
      "%",
  );
  return {
    backgroundImage: "linear-gradient(90deg, " + stops.join(", ") + ")",
    color: "var(--text)",
  };
}
