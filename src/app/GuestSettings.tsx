import { useState } from "react";
import { Appearance } from "../features/settings/Appearance";
import {
  applyTheme,
  defaults,
  validColor,
  type Preferences,
} from "../lib/theme";
export function readGuest() {
  try {
    const value = JSON.parse(
      localStorage.getItem("gymbunny:appearance") || "null",
    );
    if (
      value &&
      validColor(value.accent) &&
      ["system", "light", "dark"].includes(value.theme)
    )
      return {
        ...defaults,
        accent: value.accent,
        theme: value.theme,
      } as Preferences;
  } catch {
    /* Unavailable storage uses the system theme. */
  }
  return defaults;
}
export function GuestSettings() {
  const [prefs, set] = useState(readGuest);
  return (
    <Appearance
      prefs={prefs}
      change={(value) => {
        const next = { ...prefs, ...value };
        set(next);
        applyTheme(next);
        localStorage.setItem(
          "gymbunny:appearance",
          JSON.stringify({ accent: next.accent, theme: next.theme }),
        );
      }}
    />
  );
}
