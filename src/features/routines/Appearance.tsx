import {
  Layers3,
  Dumbbell,
  BicepsFlexed,
  Footprints,
  Bike,
  Activity,
  Heart,
  Flame,
  Zap,
  Timer,
  Target,
  Trophy,
  Star,
  Rabbit,
  Mountain,
  Weight,
  PersonStanding,
  Waves,
  Medal,
  Sun,
  ChevronDown,
  type LucideIcon,
} from "lucide-react";
import { useStore } from "../../app/Store";
import type { RecordRow } from "../../lib/model";
import {
  routineIcons,
  routineIcon,
  type RoutineIcon,
} from "../../lib/routineIcons";
import { readableAccent } from "../../lib/theme";
import { routineColor, routineColorName } from "./colors";
import { RoutineColorPicker } from "./RoutineColorPicker";

const icons: Record<RoutineIcon, [LucideIcon, string]> = {
  layers: [Layers3, "General workout"],
  dumbbell: [Dumbbell, "Dumbbell"],
  biceps: [BicepsFlexed, "Biceps"],
  footprints: [Footprints, "Walking"],
  bike: [Bike, "Cycling"],
  activity: [Activity, "Cardio"],
  heart: [Heart, "Heart"],
  flame: [Flame, "Flame"],
  zap: [Zap, "Lightning"],
  timer: [Timer, "Stopwatch"],
  target: [Target, "Target"],
  trophy: [Trophy, "Trophy"],
  star: [Star, "Star"],
  rabbit: [Rabbit, "Bunny"],
  mountain: [Mountain, "Climbing"],
  weight: [Weight, "Weight"],
  stretch: [PersonStanding, "Mobility"],
  waves: [Waves, "Swimming"],
  medal: [Medal, "Medal"],
  sun: [Sun, "Sun"],
};

function Glyph({ icon, color }: { icon?: RoutineIcon; color: string }) {
  const [Icon, label] = icons[routineIcon(icon)];
  return (
    <span
      className="tile-icon routine-icon"
      role="img"
      aria-label={label + ", " + routineColorName(color)}
      style={
        {
          "--glyph-light": readableAccent(color, ["#ededed"], false),
          "--glyph-dark": readableAccent(color, ["#242424"], true),
        } as React.CSSProperties
      }
    >
      <Icon size={20} aria-hidden />
    </span>
  );
}

export function RoutineBadge({ row }: { row?: RecordRow<"routine"> }) {
  const { prefs } = useStore();
  if (!row || prefs.interfaceStyle !== "modern") return null;
  return (
    <Glyph icon={row.data.icon} color={routineColor(row.id, row.data.color)} />
  );
}

export function Appearance({
  icon,
  color,
  onIcon,
  onColor,
  expanded = false,
}: {
  icon?: RoutineIcon;
  color: string;
  onIcon: (icon: RoutineIcon) => void;
  onColor: (color: string) => void;
  expanded?: boolean;
}) {
  const { prefs } = useStore();
  if (prefs.interfaceStyle !== "modern")
    return <RoutineColorPicker value={color} change={onColor} />;
  return (
    <details className="appearance" open={expanded}>
      <summary>
        <Glyph icon={icon} color={color} />
        Routine Appearance
        <ChevronDown size={17} />
      </summary>
      <div className="stack">
        <fieldset>
          <legend>Routine Icon</legend>
          <div className="icon-grid">
            {routineIcons.map((key) => {
              const [Icon, label] = icons[key];
              return (
                <button
                  type="button"
                  key={key}
                  title={label}
                  aria-label={label}
                  aria-pressed={routineIcon(icon) === key}
                  onClick={() => onIcon(key)}
                >
                  <Icon size={21} />
                </button>
              );
            })}
          </div>
        </fieldset>
        <RoutineColorPicker value={color} change={onColor} />
      </div>
    </details>
  );
}

export function RoutineChoice({
  row,
  children,
}: {
  row?: RecordRow<"routine">;
  children: React.ReactNode;
}) {
  const { prefs } = useStore();
  if (prefs.interfaceStyle !== "modern") return children;
  return (
    <span className="routine-choice">
      <span aria-hidden hidden={!row}>
        <RoutineBadge row={row} />
      </span>
      {children}
    </span>
  );
}
