import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { expect, it, vi } from "vitest";
import {
  SharedTraining,
  Member,
  type Panel,
} from "../../src/features/partner/SharedTraining";
import { elapsedLabel } from "../../src/features/partner/Partner";
vi.mock("../../src/app/Store", () => ({
  useStore: () => ({
    prefs: { unit: "kg", interfaceStyle: "modern" },
    rows: [],
  }),
}));
vi.mock("../../src/features/partner/api", () => ({}));
vi.mock("../../src/data/sync/remote", () => ({}));
vi.mock("../../src/data/remote/client", () => ({}));
const data = {
  me: "Alex",
  partner: "Jamie",
  meId: "me",
  peerId: "you",
  myPhoto: null,
  peerPhoto: null,
  myKg: null,
  partnerKg: null,
  zone: "UTC",
  myDays: 3,
  peerDays: 2,
  goal: 3,
  myProposal: false,
  proposed: null,
  inbox: [],
};
function view(panel: Panel, peerDays = 2) {
  return render(
    h(SharedTraining, {
      data: { ...data, peerDays },
      panel,
      action: () => {},
      open: () => {},
      busy: false,
      disconnect: "Disconnect Partner",
    }),
  );
}
it("shows shared attendance while keeping management inside the selected sheet", () => {
  const html = view(null);
  expect(html.match(/<progress/g)).toHaveLength(2);
  expect(html).toContain("Jamie needs 1 more day");
  expect(html).not.toMatch(
    /Disconnect Partner|Shared timezone|Propose Goal|Saved routine/,
  );
  expect(view(null, 4)).toContain("Goal achieved together");
  expect(view("goal")).toContain("Propose Goal");
  expect(view("settings")).toContain("Shared timezone");
  expect(view("settings")).toContain("Disconnect Partner");
  expect(view("share")).toContain("Save a routine");
});
it("does not expose hidden weight or request a missing photo", () => {
  const html = render(
    h(Member, {
      name: "Jamie",
      id: "peer",
      photo: null,
      kg: null,
      completed: true,
    }),
  );
  expect(html).toContain("Completed");
  expect(html).not.toMatch(/kg|<img/);
});
it("preserves multi-day elapsed time", () => {
  expect(elapsedLabel(73 * 3600 + 120)).toBe("73 hr 2 min");
  expect(elapsedLabel(30)).toBe("30 s");
});
