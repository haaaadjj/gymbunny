import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { it, expect, vi, beforeEach } from "vitest";
import {
  Routines,
  NewRoutine,
  RoutinePage,
} from "../../src/features/routines/Routines";
import { Targets } from "../../src/features/routines/PlanExercises";
import { summary } from "../../src/features/routines/planEditor";
import { newSet } from "../../src/features/workouts/sets";
import { uuid, type Block } from "../../src/lib/model";
import { defaults } from "../../src/lib/theme";

vi.mock("../../src/app/Store", () => ({ useStore: () => store }));
vi.mock("dexie-react-hooks", () => ({ useLiveQuery: () => null }));
const id = uuid();
const block: Block = {
  name: "Step",
  id: uuid(),
  exerciseId: uuid(),
  type: "weighted",
  rest: 60,
  notes: "",
  sets: [{ ...newSet(), target: { reps: 8, kg: 25, seconds: null } }],
};
const data = {
  name: "Cardio",
  icon: "flame",
  color: "#C74750",
  blocks: [block],
  notes: "",
  muscles: [],
  equipment: [],
};
const row = { kind: "routine", id, data };
const store = {
  auth: { ready: true },
  prefs: { ...defaults, interfaceStyle: "modern" },
  rows: [row],
  exercises: [],
  db: {},
};
beforeEach(() => {
  store.prefs.interfaceStyle = "modern";
  store.rows = [row];
});
function page(path: string) {
  return renderToStaticMarkup(
    h(
      MemoryRouter,
      { initialEntries: [path] },
      h(
        Routes,
        null,
        h(Route, { path: "/routines", element: h(Routines) }),
        h(Route, { path: "/routine/new", element: h(NewRoutine) }),
        h(Route, { path: "/routine/:id", element: h(RoutinePage) }),
      ),
    ),
  );
}
it("renders the same glyph and both theme colors across the card, overview and compact editor", () => {
  const grid = page("/routines"),
    overview = page("/routine/" + id),
    editor = page("/routine/" + id + "?edit=1");
  for (const html of [grid, overview, editor]) {
    expect(html).toContain("Flame, Red");
    expect(html).toContain("--glyph-light");
    expect(html).toContain("--glyph-dark");
    expect(html).not.toContain("Duplicate");
    expect(html).not.toContain("Delete Routine");
  }
  expect(grid).toContain('class="plan-grid"');
  expect(grid).toContain("1 exercise · 1 set");
  expect(overview).toContain("Start Workout");
  expect(overview).toContain("Routine Options");
  expect(editor).toContain("Edit Routine");
  expect(editor).toContain('aria-label="Edit Step"');
  expect(editor).not.toMatch(/Start Workout|type="number"/);
});
it("has one creation entry, supports long names and keeps the Legacy inline editor", () => {
  store.rows = [];
  expect(page("/routines").match(/Create Routine/g)).toHaveLength(1);
  expect(page("/routine/new")).toContain("Routine Appearance");
  store.rows = [{ ...row, data: { ...data, name: "x".repeat(180) } }];
  expect(page("/routines")).toContain("x".repeat(180));
  store.prefs.interfaceStyle = "legacy";
  const legacy = page("/routine/" + id);
  expect(legacy).toContain("Routine Details");
  expect(legacy).toContain("Repetitions");
  expect(legacy).not.toContain("Routine Appearance");
});
it.each([
  ["weighted", "Weight (kg)", "25 kg × 8 reps"],
  ["weighted_bodyweight", "Added weight (kg)", "Added 25 kg × 8 reps"],
  ["assisted", "Assistance (kg)", "Assist 25 kg × 8 reps"],
  ["timed", "Duration (s)", "30 s"],
  ["bodyweight", "Repetitions", "8 reps"],
] as const)(
  "renders the relevant %s fields and set targets",
  (type, field, text) => {
    const b = {
      ...block,
      type,
      sets: [{ ...newSet(), target: { seconds: 30, kg: 25, reps: 8 } }],
    };
    const html = renderToStaticMarkup(
      h(Targets, { block: b, change: () => {}, remove: () => {} }),
    );
    expect(html).toContain(field);
    expect(html.match(/type="number"/g)).toHaveLength(
      type === "timed" || type === "bodyweight" ? 2 : 3,
    );
    expect(summary(b, "kg")).toBe("1 set · " + text);
  },
);
