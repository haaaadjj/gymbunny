import type { Timer } from "../../lib/model";
export function remaining(t: Timer, now: number) {
  return t.end === null
    ? t.remaining
    : Math.max(0, Math.ceil((t.end - now) / 1000));
}

// Manual timers and timers from older versions have no automatic owner.
export function reconcileTimer(session: import("../../lib/model").Session) {
  const trigger = session.timer?.triggerSetId;
  if (
    trigger &&
    !session.blocks.some((b) =>
      b.sets.some((t) => t.id === trigger && t.done && !t.skipped),
    )
  )
    return { ...session, timer: null };
  return session;
}
