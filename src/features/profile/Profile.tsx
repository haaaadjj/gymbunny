import { useEffect, useState } from "react";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { useStore } from "../../app/Store";
import { Heading } from "../../components/UI";
import { activeRows, edit, remove } from "../../data/local/db";
import { localDate } from "../../lib/dates";
import { uuid } from "../../lib/model";
import { displayKg, toKg } from "../workouts/sets";
import { Settings } from "../settings/Settings";
import { Picture } from "./Picture";
import { Account } from "./Account";
import { calories, initialBody, type Body } from "./calories";

function OptionalNumber({
  label,
  value,
  min,
  max,
  onSave,
  integer = false,
}: {
  label: string;
  value: number | null;
  min: number;
  max: number;
  integer?: boolean;
  onSave: (v: number | null) => void;
}) {
  return (
    <label className="field">
      {label}
      <input
        key={value}
        type="number"
        inputMode={integer ? "numeric" : "decimal"}
        min={min}
        max={max}
        step={integer ? 1 : "any"}
        defaultValue={value ?? ""}
        onBlur={(e) => {
          const el = e.currentTarget;
          if (!el.validity.valid) {
            el.reportValidity();
            return;
          }
          const n = el.value === "" ? null : Number(el.value);
          if (n !== value) onSave(n);
        }}
      />
    </label>
  );
}
export default function Profile() {
  const s = useStore(),
    db = s.db,
    unit = s.prefs.unit,
    [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const change = () => setOnline(navigator.onLine);
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    return () => {
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
    };
  }, []);
  const weights = activeRows(s.rows, "weight").sort(
    (a, b) =>
      a.data.day.localeCompare(b.data.day) ||
      a.data.recorded.localeCompare(b.data.recorded) ||
      a.id.localeCompare(b.id),
  );
  const last = weights.at(-1),
    body = activeRows(s.rows, "body")[0]?.data ?? initialBody;
  const [day, setDay] = useState(localDate(new Date())),
    [val, setVal] = useState(""),
    [editing, setEditing] = useState<string | null>(null);
  useEffect(() => {
    setVal("");
    setEditing(null);
  }, [unit]);
  function change(p: Partial<Body>) {
    if (db)
      void s.act(() =>
        edit(db, "body", db.owner, (old) => ({ ...initialBody, ...old, ...p })),
      );
  }
  const result = calories(body, last?.data.kg),
    labels = [
      "Calorie Deficit — Lose Weight",
      "Maintenance — Maintain Weight",
      "Calorie Surplus — Gain Weight",
    ];
  const show = (kg: number) => Number(displayKg(kg, unit).toFixed(2));
  return (
    <div className="narrow stack">
      <Heading title="Profile" overline={s.auth.username || undefined} />
      {db && (
        <>
          <Picture owner={db.owner} online={online} />
          <Account owner={db.owner} online={online} />
          <section className="panel stack">
            <h2>Body Measurements</h2>
            <OptionalNumber
              label="Height (cm)"
              min={50}
              max={260}
              value={body.cm}
              onSave={(cm) => change({ cm })}
            />
            <p>
              Current weight ·{" "}
              {last ? show(last.data.kg) + " " + unit : "No measurement yet"}
            </p>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const kg = Number(toKg(Number(val), unit).toFixed(7)),
                  id = editing ?? uuid();
                void s.act(async () => {
                  await edit(db, "weight", id, (old) => ({
                    day,
                    kg: old && show(old.kg) === Number(val) ? old.kg : kg,
                    recorded: old?.recorded ?? new Date().toISOString(),
                  }));
                  setEditing(null);
                  setVal("");
                  setDay(localDate(new Date()));
                });
              }}
            >
              <label>
                Measurement date
                <input
                  type="date"
                  required
                  max={localDate(new Date())}
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                />
              </label>
              <label>
                Body weight ({unit})
                <input
                  type="number"
                  required
                  step="any"
                  min={displayKg(1, unit)}
                  max={displayKg(650, unit)}
                  value={val}
                  onChange={(e) => setVal(e.target.value)}
                />
              </label>
              <button className="button">
                {editing ? "Save Measurement" : "Record Weight"}
              </button>
              {editing && (
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    setEditing(null);
                    setVal("");
                    setDay(localDate(new Date()));
                  }}
                >
                  Cancel Edit
                </button>
              )}
            </form>
            {weights.length > 0 && (
              <>
                <h3>Weight History</h3>
                <ResponsiveContainer width="100%" height={170}>
                  <LineChart
                    data={weights.map((r) => ({
                      day: r.data.day,
                      weight: show(r.data.kg),
                    }))}
                  >
                    <XAxis
                      dataKey="day"
                      stroke="var(--muted)"
                      tickFormatter={(d) => String(d).slice(5)}
                    />
                    <YAxis
                      domain={["auto", "auto"]}
                      unit={unit}
                      stroke="var(--muted)"
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--surface)",
                        color: "var(--text)",
                        borderColor: "var(--border)",
                      }}
                    />
                    <Line
                      dataKey="weight"
                      stroke="var(--accent-ink)"
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
                <details>
                  <summary>Manage Measurements</summary>
                  {[...weights].reverse().map((r) => (
                    <div key={r.id} className="row wrap">
                      <span>
                        {r.data.day} · {show(r.data.kg)} {unit}
                      </span>
                      <button
                        className="link"
                        onClick={() => {
                          setDay(r.data.day);
                          setVal(String(show(r.data.kg)));
                          setEditing(r.id);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        className="link danger"
                        onClick={() => {
                          if (confirm("Delete this weight measurement?"))
                            void s.act(async () => {
                              await remove(db, "weight", r.id);
                              if (editing === r.id) {
                                setEditing(null);
                                setVal("");
                              }
                            });
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </details>
              </>
            )}
          </section>
          <section className="panel stack">
            <h2>Daily Calorie Requirements</h2>
            <label>
              Calculation mode
              <select
                value={body.mode}
                onChange={(e) =>
                  change({ mode: e.target.value as Body["mode"] })
                }
              >
                <option value="skip">Skip estimation</option>
                <option value="estimate">Estimate automatically</option>
                <option value="manual">Set manual targets</option>
              </select>
            </label>
            {body.mode === "estimate" && (
              <>
                <p>
                  Adult estimates use your latest weight and height. They do not
                  account for pregnancy or breastfeeding.
                </p>
                <OptionalNumber
                  label="Age (years)"
                  min={18}
                  max={110}
                  integer
                  value={body.age}
                  onSave={(age) => change({ age })}
                />
                <label>
                  Sex parameter for the equation
                  <select
                    value={body.sex ?? ""}
                    onChange={(e) =>
                      change({ sex: (e.target.value || null) as Body["sex"] })
                    }
                  >
                    <option value="">Choose a parameter</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                  </select>
                </label>
                <label>
                  Activity level
                  <select
                    value={body.activity ?? ""}
                    onChange={(e) =>
                      change({
                        activity: (e.target.value || null) as Body["activity"],
                      })
                    }
                  >
                    <option value="">Choose an activity level</option>
                    {Object.entries({
                      sedentary: "Sedentary",
                      light: "Lightly active",
                      moderate: "Moderately active",
                      very: "Very active",
                    }).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {body.mode === "estimate" &&
              (!result ? (
                <p>
                  Enter weight, height, age, sex parameter and activity level
                  for an estimate.
                </p>
              ) : (
                <>
                  <small>
                    Estimated kcal per day · Mifflin–St Jeor, with a 10%
                    decrease or increase from maintenance.
                  </small>
                  {labels.map((label, i) => (
                    <div key={label}>
                      <strong>{label}</strong>
                      <p>
                        {result[i] === null
                          ? "Outside the calculator range"
                          : result[i] + " kcal/day"}
                      </p>
                    </div>
                  ))}
                </>
              ))}
            {body.mode === "manual" && (
              <>
                <small>
                  Personal targets in kcal per day. Enter 1,500–4,500, or leave
                  a target empty.
                </small>
                {labels.map((label, i) => (
                  <OptionalNumber
                    key={label}
                    label={label}
                    value={body.targets[i]}
                    min={1500}
                    max={4500}
                    integer
                    onSave={(n) =>
                      void s.act(() =>
                        edit(db, "body", db.owner, (old) => {
                          const b = old ?? initialBody;
                          return {
                            ...b,
                            targets: b.targets.map((v, j) => (j === i ? n : v)),
                          };
                        }),
                      )
                    }
                  />
                ))}
              </>
            )}
          </section>
        </>
      )}
      <Settings embedded />
    </div>
  );
}
