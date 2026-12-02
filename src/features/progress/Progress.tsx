import { countLabel } from "../../lib/count";
import { DisclosureTitle } from "../../components/UI";
import { NotifyPartner } from "../partner/Partner";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Activity } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useStore } from "../../app/Store";
import { activeRows } from "../../data/local/db";
import { OptionalDetails, Heading, Empty, Section } from "../../components/UI";
import { localDate, moveDay } from "../../lib/dates";
import { series } from "./stats";
import { weeklySummary } from "./weekly";
import { sessionColor, routineColorName } from "../routines/colors";
export default function Progress() {
  const finished = useLocation().state?.finished;
  const s = useStore(),
    [which, choose] = useState(""),
    [measure, metric] = useState(""),
    [range, filter] = useState(30);
  const rows = activeRows(s.rows, "session")
    .filter((r) => r.data.state === "finished")
    .sort((a, b) => b.data.end!.localeCompare(a.data.end!));
  const st = weeklySummary(
    rows.map((r) => r.data),
    localDate(),
    s.prefs.weeklyGoals ?? [],
  );
  const blocks = [
    ...new Map(
      rows.flatMap((r) =>
        r.data.blocks
          .filter((b) => b.sets.some((t) => t.done))
          .map((b) => [b.exerciseId, b] as const),
      ),
    ).values(),
  ];
  const ex = blocks.find((b) => b.exerciseId === which);
  const metrics = !ex
    ? ["Workouts"]
    : ex.type === "timed"
      ? ["Seconds"]
      : ex.type === "bodyweight"
        ? ["Reps"]
        : ex.type === "assisted"
          ? ["Assistance", "Reps"]
          : ["Heaviest Set", "Reps", "Volume"];
  const m = metrics.includes(measure) ? measure : metrics[0],
    unit =
      m === "Volume"
        ? s.prefs.unit + "·reps"
        : ["Heaviest Set", "Assistance"].includes(m)
          ? s.prefs.unit
          : m.toLowerCase();
  const data = series(
    rows
      .filter((r) => !range || r.data.day! >= moveDay(localDate(), 1 - range))
      .map((r) => r.data),
    which,
    m,
    s.prefs.unit,
  );
  return (
    <>
      <Heading title="Training Progress" overline="Progress" />
      {rows.some((r) => r.id === finished) && <NotifyPartner id={finished} />}
      <div className="metrics">
        {[
          [rows.length, "Workouts"],
          [st.current, "Current Weekly Streak · Weeks"],
          [st.longest, "Longest Weekly Streak · Weeks"],
        ].map(([v, k]) => (
          <div className="card" key={k}>
            <h2>{v}</h2>
            <small>{k}</small>
          </div>
        ))}
      </div>
      {rows.length > 0 && (
        <Section title="Progression">
          <div className="panel stack">
            <OptionalDetails
              collapse={s.prefs.interfaceStyle === "modern"}
              title="Chart Settings"
            >
              <div className="cols">
                <label className="field">
                  Exercise
                  <select
                    value={which}
                    onChange={(e) => choose(e.target.value)}
                  >
                    <option value="">Workout count</option>
                    {blocks.map((b) => (
                      <option key={b.exerciseId} value={b.exerciseId}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Date range
                  <select
                    value={range}
                    onChange={(e) => filter(Number(e.target.value))}
                  >
                    {[7, 30, 90, 0].map((n) => (
                      <option key={n} value={n}>
                        {n ? countLabel(n, "day") : "All time"}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="field">
                Measurement
                <select value={m} onChange={(e) => metric(e.target.value)}>
                  {metrics.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </OptionalDetails>
            <h3>
              {m} · {unit}
            </h3>
            {data.length ? (
              <>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={data} margin={{ right: 18 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis
                      stroke="var(--muted)"
                      dataKey="day"
                      tickFormatter={(d) => String(d).slice(5)}
                    />
                    <YAxis stroke="var(--muted)" width={45} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--surface)",
                        borderColor: "var(--border)",
                        color: "var(--text)",
                      }}
                      itemStyle={{ color: "var(--accent-ink)" }}
                      cursor={{ stroke: "var(--accent-ink)" }}
                    />
                    <Line
                      type="linear"
                      dataKey="value"
                      name={unit}
                      stroke="var(--accent-ink)"
                      strokeWidth={3}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
                <details>
                  <DisclosureTitle>Chart Values</DisclosureTitle>
                  {data.map((p) => (
                    <p key={p.day}>
                      {p.day} · {p.value} {unit}
                    </p>
                  ))}
                </details>
              </>
            ) : (
              <p>No completed sets in this range.</p>
            )}
          </div>
        </Section>
      )}
      <Section title="Workout History">
        {rows.length ? (
          <div className="list">
            {rows.map((r) => (
              <Link className="item" key={r.id} to={"/workout/" + r.id}>
                <span
                  className="history-color"
                  role="img"
                  aria-label={
                    r.data.routineId
                      ? "Routine color: " +
                        routineColorName(sessionColor(r.data))
                      : "Quick workout"
                  }
                  style={{ backgroundColor: sessionColor(r.data) }}
                />
                <div>
                  <strong>{r.data.name}</strong>
                  <small>
                    {r.data.day} ·{" "}
                    {countLabel(
                      r.data.blocks.reduce(
                        (n, b) => n + b.sets.filter((t) => t.done).length,
                        0,
                      ),
                      "completed set",
                    )}
                  </small>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <Empty icon={<Activity />} title="Your History Starts Here">
            Completed workouts will appear here.
          </Empty>
        )}
      </Section>
    </>
  );
}
