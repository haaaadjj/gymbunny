export const routineIcons = [
  "layers",
  "dumbbell",
  "biceps",
  "footprints",
  "bike",
  "activity",
  "heart",
  "flame",
  "zap",
  "timer",
  "target",
  "trophy",
  "star",
  "rabbit",
  "mountain",
  "weight",
  "stretch",
  "waves",
  "medal",
  "sun",
] as const;
export type RoutineIcon = (typeof routineIcons)[number];
export function routineIcon(value: unknown): RoutineIcon {
  return routineIcons.find((key) => key === value) ?? "layers";
}
