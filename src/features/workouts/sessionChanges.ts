import type { Exercise, Session } from "../../lib/model";
import { newBlock } from "./sets";

export function appendExercises(session: Session, items: Exercise[]): Session {
  if (session.state !== "active") throw Error("Workout has ended.");
  if (session.blocks.length + items.length > 200)
    throw Error("A workout can contain up to 200 exercises.");
  return { ...session, blocks: [...session.blocks, ...items.map(newBlock)] };
}
