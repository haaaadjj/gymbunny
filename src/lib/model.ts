import { routineIcons } from "./routineIcons";
import { bodySchema } from "../features/profile/calories";
import { z } from "zod";
const id = z.uuid();
const title = z.string().trim().min(1).max(180);
const notes = z.string().max(8000);
export const daySchema = z.iso.date();
export const measurement = z.enum([
  "weighted",
  "bodyweight",
  "timed",
  "weighted_bodyweight",
  "assisted",
]);
export type Measurement = z.infer<typeof measurement>;
const names = z.array(z.string().trim().min(1).max(180)).max(50);
export const exerciseSchema = z.object({
  id,
  name: title,
  aliases: names,
  primary: names,
  secondary: names,
  equipment: title,
  movement: title,
  type: measurement,
  instructions: z.array(z.string().min(1).max(12000)).max(100),
  source: z.string(),
  license: z.string(),
  media: z
    .object({
      url: z.string(),
      kind: z.enum(["video", "image"]),
      credit: z.string(),
    })
    .nullish(),
});
export type Exercise = z.infer<typeof exerciseSchema>;
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const weeklyGoals = z
  .array(
    z.object({
      effectiveMonday: daySchema.refine(
        (day) => new Date(day + "T12:00:00Z").getUTCDay() === 1,
      ),
      days: z.number().int().min(1).max(7),
    }),
  )
  .refine((entries) =>
    entries.every(
      (entry, i) =>
        !i || entries[i - 1].effectiveMonday < entry.effectiveMonday,
    ),
  );
export const preferencesSchema = z.object({
  weeklyGoals: weeklyGoals.optional(),
  interfaceStyle: z.enum(["legacy", "modern"]).optional(),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  theme: z.enum(["system", "dark", "light"]),
  unit: z.enum(["kg", "lb"]),
  autoRest: z.boolean(),
  rest: z.number().int().min(0).max(3600),
});
const number = z.number().finite().min(0).max(1000000);
const integer = number.int();
export const valuesSchema = z.object({
  kg: number.nullable(),
  reps: integer.nullable(),
  seconds: integer.nullable(),
});
export type Values = z.infer<typeof valuesSchema>;
const set = z.object({
  id,
  target: valuesSchema,
  actual: valuesSchema,
  done: z.boolean(),
  skipped: z.boolean().optional(),
});
const block = z.object({
  id,
  exerciseId: id,
  substitution: z
    .object({
      blockId: id,
      exerciseId: id,
      targets: z.record(id, valuesSchema),
    })
    .optional(),
  name: title,
  type: measurement,
  rest: z.number().int().min(0).max(3600).nullable(),
  notes,
  sets: z.array(set).max(200),
});
export type Block = z.infer<typeof block>;
export const routineSchema = z.object({
  color: color.optional(),
  icon: z.enum(routineIcons).optional().catch(undefined),
  name: title,
  notes,
  blocks: z.array(block).max(200),
  muscles: names,
  equipment: names,
});
export type Routine = z.infer<typeof routineSchema>;
const timer = z.object({
  triggerSetId: id.optional(),
  end: z.number().int().nonnegative().nullable(),
  remaining: integer,
  duration: integer,
});
export type Timer = z.infer<typeof timer>;
export const sessionSchema = z
  .object({
    name: title,
    notes,
    blocks: z.array(block).max(200),
    state: z.enum(["active", "finished"]),
    start: z.iso.datetime(),
    end: z.iso.datetime().nullable(),
    day: daySchema.nullable(),
    routineId: id.nullable(),
    routineColor: color.optional(),
    routineIcon: z.enum(routineIcons).optional().catch(undefined),
    scheduleId: id.nullable(),
    occurrence: daySchema.nullable(),
    timer: timer.nullable(),
  })
  .refine(
    (v) =>
      v.state === "active"
        ? v.end === null && v.day === null
        : !!v.end && !!v.day && v.end >= v.start,
    { message: "Invalid session completion time" },
  );
export type Session = z.infer<typeof sessionSchema>;
export const scheduleSchema = z
  .object({
    routineId: id,
    start: daySchema,
    end: daySchema.nullable(),
    weekdays: z.array(z.number().int().min(0).max(6)).max(7),
    exceptions: z.record(daySchema, daySchema.nullable()),
  })
  .refine((v) => !v.end || v.end >= v.start, {
    message: "End date must be on or after the start date",
  });
export type Schedule = z.infer<typeof scheduleSchema>;
export const schemas = {
  profile: preferencesSchema,
  body: bodySchema,
  weight: z.object({
    kg: z.number().min(1).max(650),
    day: daySchema,
    recorded: z.iso.datetime(),
  }),
  custom: exerciseSchema,
  favorite: z.object({ exerciseId: id }),
  routine: routineSchema,
  schedule: scheduleSchema,
  session: sessionSchema,
};
export type Kind = keyof typeof schemas;
export type Payload<K extends Kind> = z.infer<(typeof schemas)[K]>;
export function validate<K extends Kind>(kind: K, data: unknown) {
  return schemas[kind].parse(data) as Payload<K>;
}
export type RecordRow<K extends Kind = Kind> = {
  key: string;
  kind: K;
  id: string;
  data: Payload<K>;
  deleted: boolean;
  revision: number;
};
export const keyOf = (kind: Kind, id: string) => kind + ":" + id;
export const uuid = () => crypto.randomUUID();
export const blankValues = (): Values => ({
  kg: null,
  reps: null,
  seconds: null,
});
