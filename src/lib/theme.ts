export const accents = {
  Lavender: "#9471C9",
  Red: "#C74750",
  Pink: "#CC6792",
  Blue: "#4D80CB",
  Green: "#45976C",
  Orange: "#D48145",
  Teal: "#339A9A",
  Graphite: "#717171",
};
export const defaults = {
  theme: "system" as "light" | "dark" | "system",
  accent: accents.Graphite,
  unit: "kg" as "kg" | "lb",
  rest: 90,
  autoRest: true,
};
export type WeeklyGoal = { effectiveMonday: string; days: number };
export type Preferences = typeof defaults & {
  weeklyGoals?: WeeklyGoal[];
  interfaceStyle?: "legacy" | "modern";
};
export const validColor = (input: string) => /^#[0-9a-f]{6}$/i.test(input);
function luminance(hex: string) {
  const rgb = hex
    .slice(1)
    .match(/../g)!
    .map((c) => parseInt(c, 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
export function foreground(color: string) {
  return luminance(color) > 0.179 ? "#000000" : "#ffffff";
}
/** Adjust only foreground accents until text meets AA on all neutral surfaces. */
export function readableAccent(
  color: string,
  surfaces: string[],
  dark: boolean,
) {
  const rgb = color
    .slice(1)
    .match(/../g)!
    .map((c) => parseInt(c, 16));
  const backgrounds = surfaces.map(luminance);
  for (let step = 0; step <= 100; step++) {
    const hex =
      "#" +
      rgb
        .map((c) =>
          Math.round(c + (((dark ? 255 : 0) - c) * step) / 100)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    const ink = luminance(hex);
    if (
      backgrounds.every(
        (bg) => (Math.max(bg, ink) + 0.05) / (Math.min(bg, ink) + 0.05) >= 4.5,
      )
    )
      return hex;
  }
  return dark ? "#ffffff" : "#000000";
}
let stopFollowing: (() => void) | undefined;
export function applyTheme(p: Preferences) {
  stopFollowing?.();
  const el = document.documentElement,
    system = window.matchMedia("(prefers-color-scheme: dark)");
  const render = () => {
    const dark = p.theme === "dark" || (p.theme === "system" && system.matches);
    el.dataset.interfaceStyle = p.interfaceStyle ?? "legacy";
    el.dataset.mode = p.theme;
    el.dataset.appearance = dark ? "dark" : "light";
    el.style.setProperty("--accent", p.accent);
    el.style.setProperty("--accent-fg", foreground(p.accent));
    const style = getComputedStyle(el),
      surfaces = ["--bg", "--surface", "--sub"].map((k) =>
        style.getPropertyValue(k).trim(),
      );
    if (surfaces.every((s) => /^#[0-9a-f]{3,6}$/i.test(s))) {
      const expanded = surfaces.map((c) =>
        c.length === 4 ? "#" + [...c.slice(1)].map((x) => x + x).join("") : c,
      );
      el.style.setProperty(
        "--accent-ink",
        readableAccent(p.accent, expanded, dark),
      );
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", expanded[0]);
    }
  };
  render();
  if (p.theme === "system") system.addEventListener("change", render);
  stopFollowing = () => system.removeEventListener("change", render);
}
