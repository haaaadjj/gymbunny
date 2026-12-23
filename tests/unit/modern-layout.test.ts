import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = (file: string) =>
  readFileSync("src/styles/" + file + ".css", "utf8").replace(/\s+/g, "");
const modern = css("modern"),
  shared = css("interface");
const pixels = (source: string, pattern: RegExp) => {
  const match = pattern.exec(source);
  if (!match) throw Error("Missing layout rule " + pattern);
  return Number(match[1]);
};
// Static minimum space checks. Text wrapping and the live cascade require a browser.
it.each([320, 375, 390, 430])(
  "budgets space for set actions and calendar rings at %ipx",
  (width) => {
    const gutter = pixels(modern, /--gutter:(\d+)px/);
    const touch = pixels(modern, /--touch:(\d+)px/);
    const compact =
      width <= pixels(modern, /@media\(max-width:(\d+)px\)\{\.home/);
    const rule = (compact ? modern : shared).match(
      /--tracker-columns:(\d+)pxrepeat\(2,minmax\(0,1fr\)\)(\d+)px/,
    );
    if (!rule) throw Error("Missing weighted set grid");
    const [, index, actions] = rule.map(Number);
    const padding = pixels(
      modern,
      /\.focus-session\.tracker-head\{padding:(\d+)px/,
    );
    const content = width - 2 * gutter;
    expect(touch).toBeGreaterThanOrEqual(44);
    expect(actions).toBeGreaterThanOrEqual(3 * touch);
    expect(
      (content - index - actions - 2 * padding) / 2,
    ).toBeGreaterThanOrEqual(60);
    const ring = pixels(
      css("training"),
      /\.calendar\.date\.activity-date\{[^}]*inline-size:(\d+)px/,
    );
    const gap = pixels(shared, /\.calendar\{gap:(\d+)px/);
    expect((content - 2 * gutter - 6 * gap) / 7).toBeGreaterThanOrEqual(ring);
  },
);
