import { describe, it, expect } from "vitest";
import { accents, foreground, validColor } from "../../src/lib/theme";
describe("accent accessibility", () => {
  it("requires a six-digit RGB input and supports red", () => {
    expect(validColor(accents.Red)).toBe(true);
    expect(validColor("red")).toBe(false);
  });
  it("chooses contrast for the extreme colors", () => {
    expect(foreground("#000000")).toBe("#ffffff");
    expect(foreground("#ffffff")).toBe("#000000");
  });
});
