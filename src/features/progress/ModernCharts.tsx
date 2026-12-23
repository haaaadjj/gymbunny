import { useState, useMemo } from "react";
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
import { Table2, SlidersHorizontal } from "lucide-react";
import type { Session } from "../../lib/model";
import { prettyDate, moveDay } from "../../lib/dates";
import { mondayOf } from "./weekly";
import { countLabel } from "../../lib/count";
import { Section } from "../../components/UI";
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
  const [range, setRange] = useState(4),
    [which, choose] = useState(""),
    [measure, setMeasure] = useState(""),
    [settings, show] = useState(""),
    [query, search] = useState("");
  const first = range ? moveDay(mondayOf(today), -7 * (range - 1)) : "";
  const days = range
    ? Math.round((Date.parse(today) - Date.parse(first)) / 86400000) + 1
    : 0;
  const history = useMemo(
    () => sessions.filter((s) => s.day && s.day <= today),
    [sessions, today],
  );
  const activity = useMemo(
    () => weeks(history, today, days),
    [history, today, days],
  );
  const options = useMemo(() => {
    const seen = new Set<string>();
    return history
      .flatMap((s) => s.blocks)
      .filter((b) => {
        if (seen.has(b.exerciseId) || !logged(b).length) return false;
        seen.add(b.exerciseId);
        return true;
      });
  }, [history]);
  const matches = options.filter((b) =>
    b.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const ranges = (
    <fieldset className="range-options">
      <legend>Both charts</legend>
      {[4, 12, 26, 0].map((n) => (
        <button
          key={n}
          className="button tonal"
          aria-pressed={range === n}
          onClick={() => setRange(n)}
        >
          {n ? n + " weeks" : "All time"}
        </button>
      ))}
    </fieldset>
  );
  const inspect = (name: string) => (
    <button className="icon" aria-label={name} onClick={() => show(name)}>
      <Table2 size={18} />
    </button>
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
  const points = useMemo(
    () =>
      block
        ? progression(
            history.filter((s) => s.day! >= first),
            block,
            metric,
            unit,
          )
        : [],
    [history, first, block, metric, unit],
  );
  const label =
    metric === "Heaviest Set" && block?.type === "weighted_bodyweight"
      ? "Added weight"
      : metric;
  const period = (w: (typeof activity)[number]) =>
    full(w.from) + " – " + date(w.to) + (w.current ? " · Current" : "");
  return (
    <>
      <Section
        title="Weekly consistency"
        action={
          <button className="link" onClick={() => show("Date range")}>
            {range ? range + " weeks" : "All time"}{" "}
            <SlidersHorizontal size={16} />
          </button>
        }
      >
        <div className="panel stack progress-plot">
          <div className="spread">
            <div>
              <strong>Workout days</strong>
              <small>
                This week so far · {countLabel(activity.at(-1)!.days, "day")}
              </small>
            </div>
            {inspect("Weekly activity")}
          </div>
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
          {settings === "Date range" && (
            <Sheet title={settings} close={() => show("")}>
              {ranges}
            </Sheet>
          )}
          {settings === "Weekly activity" && (
            <Sheet title={settings} close={() => show("")}>
              <table>
                <thead>
                  <tr>
                    <th>Week</th>
                    <th>Days</th>
                  </tr>
                </thead>
                <tbody>
                  {activity.map((w) => (
                    <tr key={w.day}>
                      <td>{period(w)}</td>
                      <td>{w.days}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Sheet>
          )}
        </div>
      </Section>
      <Section
        title="Exercise progression"
        action={
          block && (
            <button
              className="icon"
              aria-label="Chart Settings"
              onClick={() => show("Chart Settings")}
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
              <button
                className="pref-row"
                onClick={() => {
                  search("");
                  show("Choose exercise");
                }}
              >
                {block.name}
                <small>Change</small>
              </button>
              <div className="spread">
                <div>
                  <strong>
                    {points.length ? points.at(-1)!.value + " " + suffix : "—"}
                  </strong>
                  <small>
                    {label}
                    {points.length ? " · " + full(points.at(-1)!.day) : ""}
                  </small>
                </div>
                {points.length > 0 && inspect("Exercise data")}
              </div>
              {points.length < 2 ? (
                <p>
                  {points.length
                    ? "Log another day to see a trend."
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
                        domain={["auto", "auto"]}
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
                </>
              )}
              {settings === "Exercise data" && (
                <Sheet title={settings} close={() => show("")}>
                  {" "}
                  <small>
                    {metric === "Volume"
                      ? "Daily sum of load × reps"
                      : metric === "Assistance"
                        ? "Lowest assistance each day"
                        : "Highest recorded set each day"}
                    . Includes partial results. Skipped and unfinished sets
                    excluded.
                  </small>
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>
                          {label} ({suffix})
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {points.map((p) => (
                        <tr key={p.day}>
                          <td>{full(p.day)}</td>
                          <td>{p.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Sheet>
              )}
              {settings === "Choose exercise" && (
                <Sheet title={settings} close={() => show("")}>
                  <label className="search">
                    <input
                      type="search"
                      placeholder="Search exercises"
                      aria-label="Search exercises"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  {matches.length === 0 && <p>No matching exercises.</p>}
                  {matches.map((b) => (
                    <button
                      key={b.exerciseId}
                      className="pref-row"
                      aria-pressed={b === block}
                      onClick={() => {
                        choose(b.exerciseId);
                        setMeasure("");
                        show("");
                      }}
                    >
                      {b.name}
                    </button>
                  ))}
                </Sheet>
              )}
              {settings === "Chart Settings" && (
                <Sheet title={settings} close={() => show("")}>
                  {ranges}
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
