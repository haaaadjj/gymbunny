import type { Session } from "../../lib/model";
import { accents, validColor } from "../../lib/theme";

export const routinePalette = {
  Blue: accents.Blue,
  Red: accents.Red,
  Green: accents.Green,
  Purple: accents.Lavender,
  Orange: accents.Orange,
  Teal: accents.Teal,
  Pink: accents.Pink,
};
const defaults = Object.values(routinePalette);

export function routineColor(id: string, color?: string): string {
  if (color && validColor(color)) return color.toUpperCase();
  // Keep this ordering and hash stable for records predating explicit colors.
  let hash = 0;
  for (const char of id)
    hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return defaults[hash % defaults.length];
}

export function sessionColor(session: Session): string {
  return session.routineId
    ? routineColor(session.routineId, session.routineColor)
    : accents.Graphite;
}

export function routineColorName(color: string): string {
  return (
    Object.entries(routinePalette).find(
      ([, value]) => value === color.toUpperCase(),
    )?.[0] ?? color.toUpperCase()
  );
}
