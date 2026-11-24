import { useState } from "react";
import { Check } from "lucide-react";
import {
  accents,
  foreground,
  validColor,
  type Preferences,
} from "../../lib/theme";
export function Appearance({
  prefs,
  change,
}: {
  prefs: Preferences;
  change: (value: Partial<Preferences>) => void;
}) {
  const [hex, setHex] = useState(prefs.accent);
  return (
    <section className="panel stack">
      <h2>Appearance</h2>
      <label className="field">
        Theme
        <select
          aria-label="Theme"
          value={prefs.theme}
          onChange={(e) =>
            change({ theme: e.target.value as Preferences["theme"] })
          }
        >
          <option value="system">Follow system</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
      <div>
        <h3>Accent color</h3>
        <div className="row wrap">
          {Object.entries(accents).map(([name, color]) => (
            <button
              key={name}
              className="icon"
              style={{ background: color, color: foreground(color) }}
              title={name}
              aria-label={name}
              aria-pressed={prefs.accent === color}
              onClick={() => {
                setHex(color);
                change({ accent: color });
              }}
            >
              {prefs.accent === color && <Check />}
            </button>
          ))}
        </div>
      </div>
      <form
        className="row wrap"
        onSubmit={(e) => {
          e.preventDefault();
          if (validColor(hex)) change({ accent: hex });
        }}
      >
        <input
          className="control"
          aria-label="Pick custom color"
          type="color"
          value={prefs.accent}
          onChange={(e) => {
            setHex(e.target.value);
            change({ accent: e.target.value });
          }}
        />
        <label className="field">
          Custom hex color
          <input
            value={hex}
            required
            pattern="#[0-9a-fA-F]{6}"
            onChange={(e) => setHex(e.target.value)}
          />
        </label>
        <button className="button secondary">Apply color</button>
      </form>
    </section>
  );
}
