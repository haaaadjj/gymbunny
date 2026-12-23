import { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { SlidersHorizontal } from "lucide-react";
import type { Session } from "../../lib/model";
import { prettyDate, moveDay } from "../../lib/dates";
import { countLabel } from "../../lib/count";
import { Section, DisclosureTitle } from "../../components/UI";
import { Sheet } from "../routines/Sheet";
import { weeks, progression, measurements, logged } from "./activity";

const date = (day: string) =>
  prettyDate(day, { month: "short", day: "numeric" });
const full = (day: string) => prettyDate(day, { dateStyle: "medium" });
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
const tooltip = {
  backgroundColor: "var(--surface)",
  borderColor: "var(--border)",
  color: "var(--text)",
  borderRadius: 12,
};
export function ModernCharts({
  sessions,
  today,
  unit,
}: {
  sessions: Session[];
  today: string;
  unit: "kg" | "lb";
}) {
  const [range, setRange] = useState(30),
    [which, choose] = useState(""),
    [measure, setMeasure] = useState(""),
    [settings, show] = useState(false);
  const history = sessions.filter((s) => s.day && s.day <= today);
  const activity = weeks(history, today, range);
  const blocks = history
    .flatMap((s) => s.blocks)
    .filter((b) => logged(b).length);
  const options = [...new Set(blocks.map((b) => b.exerciseId))].map((id) =>
    blocks.find((b) => b.exerciseId === id)!,
  );
  const block = options.find((b) => b.exerciseId === which) ?? options[0];
  const metrics = block ? measurements(block.type) : [];
  const metric = metrics.includes(measure) ? measure : metrics[0];
  const suffix =
    metric === "Seconds"
      ? "s"
      : metric === "Reps"
        ? "reps"
        : metric === "Volume"
          ? unit + "·reps"
          : unit;
  const points = block
    ? progression(
        history.filter((s) => !range || s.day! >= moveDay(today, 1 - range)),
        block,
        metric,
        unit,
      )
    : [];
  const label =
    metric === "Heaviest Set" && block?.type === "weighted_bodyweight"
      ? "Added weight"
      : metric;
  const period = (w: (typeof activity)[number]) =>
    full(w.from) + " – " + date(w.to) + (w.current ? " · Current" : "");
  return (
    <>
      <Section
        title="Workout days"
        action={
          <select
            aria-label="Date range for both charts"
            value={range}
            onChange={(e) => setRange(Number(e.target.value))}
          >
            {[7, 30, 90, 0].map((n) => (
              <option key={n} value={n}>
                {n ? countLabel(n, "day") : "All time"}
              </option>
            ))}
          </select>
        }
      >
        <div className="panel stack progress-plot">
          <small>
            Weeks starting Monday · Current week so far ·{" "}
            {countLabel(activity.at(-1)!.days, "day")}
          </small>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={activity} margin={{ right: 14 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="day"
                tickFormatter={date}
                stroke="var(--muted)"
                fontSize={11}
                minTickGap={16}
              />
              <YAxis
                allowDecimals={false}
                domain={[0, 7]}
                ticks={[0, 2, 4, 6, 7]}
                interval={0}
                width={24}
                stroke="var(--muted)"
                fontSize={11}
              />
              <Tooltip
                contentStyle={tooltip}
                itemStyle={{ color: "var(--text)" }}
                labelFormatter={(_, p) =>
                  p.length ? period(p[0].payload) : ""
                }
              />
              <Bar
                dataKey="days"
                name="Workout days"
                fill="var(--accent-ink)"
                maxBarSize={32}
                radius={[5, 5, 0, 0]}
                isAnimationActive={false}
              >
                {activity.map((w) => (
                  <Cell
                    key={w.day}
                    fill={w.current ? "var(--accent-ink)" : "var(--muted)"}
                    fillOpacity={w.current ? 1 : 0.55}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <details>
            <DisclosureTitle>Weekly values</DisclosureTitle>
            {activity.map((w) => (
              <p key={w.day}>
                {period(w)} · {countLabel(w.days, "day")}
              </p>
            ))}
          </details>
        </div>
      </Section>
      <Section
        title="Exercise Progression"
        action={
          block && (
            <button
              className="icon"
              aria-label="Chart Settings"
              onClick={() => show(true)}
            >
              <SlidersHorizontal size={18} />
            </button>
          )
        }
      >
        <div className="panel stack progress-plot">
          {!block ? (
            <p>Log a set and finish a workout to track an exercise.</p>
          ) : (
            <>
              <h3>{block.name}</h3>
              <strong>
                {label} · {suffix}
              </strong>
              <small>
                {metric === "Volume"
                  ? "Daily sum of load × reps"
                  : metric === "Assistance"
                    ? "Lowest assistance each day"
                    : "Highest recorded set each day"}
                . Includes partial results. Skipped and unfinished sets
                excluded.
              </small>
              {points.length < 2 ? (
                <p>
                  {points.length
                    ? full(points[0].day) +
                      " · " +
                      points[0].value +
                      " " +
                      suffix +
                      ". Log another day to see a trend."
                    : "No recorded sets in this range. Try a longer range."}
                </p>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={190}>
                    <LineChart data={points} margin={{ right: 22 }}>
                      <CartesianGrid vertical={false} stroke="var(--border)" />
                      <XAxis
                        type="number"
                        dataKey="time"
                        domain={["dataMin", "dataMax"]}
                        ticks={points.map((p) => p.time)}
                        tickFormatter={(v) => date(iso(v))}
                        minTickGap={16}
                        fontSize={11}
                        stroke="var(--muted)"
                      />
                      <YAxis
                        width={54}
                        allowDecimals={
                          metric !== "Reps" && metric !== "Seconds"
                        }
                        fontSize={11}
                        stroke="var(--muted)"
                      />
                      <Tooltip
                        contentStyle={tooltip}
                        itemStyle={{ color: "var(--text)" }}
                        labelFormatter={(v) => full(iso(Number(v)))}
                      />
                      <Line
                        dataKey="value"
                        name={label}
                        unit={" " + suffix}
                        stroke="var(--accent-ink)"
                        strokeWidth={2}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                  <details>
                    <DisclosureTitle>Chart Values</DisclosureTitle>
                    {points.map((p) => (
                      <p key={p.day}>
                        {full(p.day)} · {p.value} {suffix}
                      </p>
                    ))}
                  </details>
                </>
              )}
              {settings && (
                <Sheet title="Chart Settings" close={() => show(false)}>
                  <label className="field">
                    Exercise
                    <select
                      value={block.exerciseId}
                      onChange={(e) => {
                        choose(e.target.value);
                        setMeasure("");
                      }}
                    >
                      {options.map((b) => (
                        <option key={b.exerciseId} value={b.exerciseId}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    Measurement
                    <select
                      value={metric}
                      onChange={(e) => setMeasure(e.target.value)}
                    >
                      {metrics.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                </Sheet>
              )}
            </>
          )}
        </div>
      </Section>
    </>
  );
}
