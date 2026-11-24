export const accents = {
  Lavender: "#9471C9",
  Red: "#C74750",
  Pink: "#CC6792",
  Blue: "#4D80CB",
  Green: "#45976C",
  Orange: "#D48145",
  Teal: "#339A9A",
  Graphite: "#71717A",
};
export const defaults = {
  theme: "system" as "light" | "dark" | "system",
  accent: accents.Lavender,
  unit: "kg" as "kg" | "lb",
  rest: 90,
  autoRest: true,
};
export type Preferences = typeof defaults;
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
export function applyTheme(p: Preferences) {
  const el = document.documentElement;
  el.dataset.mode = p.theme;
  el.style.setProperty("--accent", p.accent);
  el.style.setProperty("--accent-fg", foreground(p.accent));
}
