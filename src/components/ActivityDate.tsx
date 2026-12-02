import type { CSSProperties } from "react";
import type { Session } from "../lib/model";
import { sessionColor } from "../features/routines/colors";

export function ActivityDate({
  day,
  workouts,
}: {
  day: string;
  workouts: Session[];
}) {
  const colors = [...new Set(workouts.map(sessionColor))].sort();
  const ring =
    colors.length < 2
      ? colors[0]
      : "conic-gradient(" +
        colors
          .map(
            (c, i) =>
              c +
              " " +
              (i * 100) / colors.length +
              "% " +
              ((i + 1) * 100) / colors.length +
              "%",
          )
          .join(",") +
        ")";
  return (
    <span
      className="activity-date"
      style={{ "--activity-ring": ring } as CSSProperties}
    >
      {Number(day.slice(-2))}
    </span>
  );
}
