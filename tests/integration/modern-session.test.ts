import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { SessionPicker } from "../../src/features/workouts/SessionPicker";
import { filterLibrary } from "../../src/features/exercises/filterLibrary";
import Progress from "../../src/features/progress/Progress";
import { newBlock, markSet } from "../../src/features/workouts/sets";
import { exerciseSchema } from "../../src/lib/model";
import { Sheet } from "../../src/features/routines/Sheet";
vi.mock("../../src/app/Store", () => ({ useStore: () => store }));
vi.mock("../../src/features/partner/Partner", () => ({
  NotifyPartner: () => null,
}));
const exercises = exerciseSchema
  .array()
  .parse(JSON.parse(readFileSync("public/catalog/exercises.json", "utf8")));
const block = newBlock(exercises[0]);
block.sets = [markSet(block.type, block.sets[0], "Completed")];
const store = {
  exercises,
  rows: Array.from({ length: 6 }, (_, i) => ({
    id: String(i),
    kind: "session",
    data: {
      state: "finished",
      day: "2025-05-01",
      end: "2025-05-01T00:00:0" + i + "Z",
      name: "Session " + i,
      routineId: "r",
      routineColor: "#C74750",
      blocks: [block],
    },
  })),
  prefs: { unit: "kg", interfaceStyle: "modern" },
};
it("renders a searchable replacement list, suggestions and an accessible dismiss control", () => {
  const html = render(
    h(Sheet, {
      title: "Substitute Exercise",
      label: "Close",
      close: () => {},
      children: h(SessionPicker, { block, save: async () => {} }),
    }),
  );
  expect(html).toContain('aria-label="Close"');
  expect(html).toContain('aria-label="Search exercises"');
  expect(html).toContain("Suggested");
  expect(html.match(/aria-pressed=/g)).toHaveLength(24);
  expect(html).toContain("Show more exercises");
  expect(html.match(/Replace Remaining Sets/g)).toHaveLength(1);
  expect(html).not.toContain("<optgroup");
  const ex = exercises.find((e) => e.aliases.length && e.primary.length)!;
  expect(
    filterLibrary(exercises, ex.aliases[0], ex.primary[0], ex.equipment),
  ).toContain(ex);
});
it("limits Modern history to five recent links with saved colors while retaining Legacy controls", () => {
  const page = () => render(h(MemoryRouter, null, h(Progress)));
  const html = page();
  expect(html.match(/href="\/workout\//g)).toHaveLength(5);
  expect(html).not.toContain("Session 0");
  expect(html).toContain("#C74750");
  expect(html).toContain("View All");
  expect(html).toContain("Workout days");
  store.prefs.interfaceStyle = "legacy";
  try {
    const legacy = page();
    expect(legacy).toContain("Workout count");
    expect(legacy.match(/href="\/workout\//g)).toHaveLength(6);
  } finally {
    store.prefs.interfaceStyle = "modern";
  }
});
it("keeps all workout menu actions local and integer ticks on day counts", () => {
  const file = readFileSync("src/features/workouts/Workout.tsx", "utf8");
  const menu = file.slice(
    file.indexOf("{menu &&"),
    file.indexOf("</EditorSheet>", file.indexOf("{menu &&")),
  );
  for (const label of [
    "Manage Exercises",
    "Substitute Exercise",
    "Current Exercise Options",
    "Workout Details",
    "Workout Settings",
  ])
    expect(menu).toContain(label);
  expect(menu).not.toMatch(/<Link|nav\(/);
  expect(menu).toContain('close={() => showMenu("")}');
  expect(
    readFileSync("src/features/progress/ModernCharts.tsx", "utf8"),
  ).toContain("allowDecimals={false}");
  expect(readFileSync("src/styles/interface.css", "utf8")).toContain(
    ".sheet-dismiss:focus-visible",
  );
});
