import { Check } from "lucide-react";
import { foreground, validColor } from "../../lib/theme";
import { routinePalette } from "./colors";

export function RoutineColorPicker({
  value,
  change,
}: {
  value: string;
  change: (color: string) => void;
}) {
  return (
    <fieldset className="stack">
      <legend>Routine Color</legend>
      <div className="row wrap">
        {Object.entries(routinePalette).map(([name, color]) => (
          <button
            type="button"
            key={name}
            className="icon"
            aria-label={name}
            title={name}
            aria-pressed={value.toUpperCase() === color}
            style={{ background: color, color: foreground(color) }}
            onClick={() => change(color)}
          >
            {value.toUpperCase() === color && <Check aria-hidden />}
          </button>
        ))}
      </div>
      <label className="field">
        Custom color
        <input
          className="control"
          type="color"
          value={value}
          onChange={(e) => {
            if (validColor(e.target.value))
              change(e.target.value.toUpperCase());
          }}
        />
      </label>
    </fieldset>
  );
}
