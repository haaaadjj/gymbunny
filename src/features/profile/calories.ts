import { z } from "zod";
export const bodySchema = z.object({
  cm: z.number().min(50).max(260).nullable(),
  age: z.number().int().min(18).max(110).nullable(),
  sex: z.enum(["female", "male"]).nullable(),
  activity: z.enum(["sedentary", "light", "moderate", "very"]).nullable(),
  mode: z.enum(["skip", "estimate", "manual"]),
  targets: z.array(z.number().int().min(1500).max(4500).nullable()).length(3),
});
export type Body = z.infer<typeof bodySchema>;
export const initialBody: Body = {
  cm: null,
  age: null,
  sex: null,
  activity: null,
  mode: "skip",
  targets: [null, null, null],
};
export const factors = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
};
export function calories(b: Body, kg: number | undefined) {
  if (b.mode === "manual") return b.targets;
  if (b.mode !== "estimate" || !kg || !b.cm || !b.age || !b.sex || !b.activity)
    return null;
  const resting =
    10 * kg + 6.25 * b.cm - 5 * b.age + (b.sex === "male" ? 5 : -161);
  const maintenance = resting * factors[b.activity];
  return [0.9, 1, 1.1].map((f) => {
    const n = Math.round(maintenance * f);
    return n >= 1500 && n <= 4500 ? n : null;
  });
}
