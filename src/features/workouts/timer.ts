import type { Timer } from "../../lib/model";
export function remaining(t: Timer, now: number) {
  return t.end === null
    ? t.remaining
    : Math.max(0, Math.ceil((t.end - now) / 1000));
}
