import { expect, it } from "vitest";
import {
  initialBody,
  calories,
  type Body,
} from "../../src/features/profile/calories";
it("estimates adult requirements from the current measurements and activity", () => {
  const b: Body = {
    ...initialBody,
    mode: "estimate",
    age: 30,
    sex: "female",
    cm: 170,
    activity: "moderate",
  };
  expect(calories(b, 70)).toEqual([2025, 2250, 2475]);
  expect(calories({ ...b, sex: "male" }, 70)).toEqual([2256, 2507, 2758]);
  expect(calories({ ...b, activity: "light" }, 70)).not.toEqual(
    calories(b, 70),
  );
  expect(calories(b, 75)).not.toEqual(calories(b, 70));
  expect(calories({ ...b, cm: null }, 70)).toBeNull();
  expect(calories(initialBody, 70)).toBeNull();
  expect(
    calories({ ...b, mode: "manual", targets: [1550, 1800, 2050] }, undefined),
  ).toEqual([1550, 1800, 2050]);
  expect(
    calories({ ...b, age: 90, cm: 140, activity: "sedentary" }, 43),
  ).toEqual([null, null, null]);
});
