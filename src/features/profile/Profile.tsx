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
import { Link, useSearchParams } from "react-router-dom";
import {
  ChevronRight,
  ChevronLeft,
  Settings as SettingsIcon,
} from "lucide-react";
import { useOnline } from "./useOnline";
import { useState } from "react";
import type { RecordRow } from "../../lib/model";
function WeightForm({
  row,
  done,
}: {
  row?: RecordRow<"weight">;
  done: () => void;
}) {
  const s = useStore(),
    db = s.db!,
    unit = s.prefs.unit,
    editing = row?.id;
  const show = (kg: number) => Number(displayKg(kg, unit).toFixed(2));
  const [day, setDay] = useState(row?.data.day ?? localDate(new Date())),
    [val, setVal] = useState(row ? String(show(row.data.kg)) : "");
  return (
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
          done();
        });
      }}
    >
      <label className="field">
        Measurement date
        <input
          type="date"
          required
          max={localDate(new Date())}
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
      </label>
      <label className="field">
        Body weight ({unit})
        <input
          type="number"
          inputMode="decimal"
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
            done();
          }}
        >
          Cancel Edit
        </button>
      )}
    </form>
  );
}
export default function Profile() {
  const s = useStore(),
    db = s.db,
    unit = s.prefs.unit;
  const online = useOnline();
  const [params, setParams] = useSearchParams();
  const view = params.get("view") ?? "";
  const weights = activeRows(s.rows, "weight").sort(
    (a, b) =>
      a.data.day.localeCompare(b.data.day) ||
      a.data.recorded.localeCompare(b.data.recorded) ||
      a.id.localeCompare(b.id),
  );
  const last = weights.at(-1),
    body = activeRows(s.rows, "body")[0]?.data ?? initialBody;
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
  const delta = (kg: number) => (kg > 0 ? "+" : "") + show(kg) + " " + unit;
  const back = (
    <Link className="link profile-back" to="/profile">
      <ChevronLeft size={17} />
      Profile
    </Link>
  );
  const settings = (
    <Link className="profile-entry panel" to="/settings">
      <SettingsIcon size={19} />
      Settings
      <ChevronRight size={18} />
    </Link>
  );
  const overview = (
    <>
      <Heading
        title="Profile"
        action={
          db && (
            <Link className="link" to="?view=edit">
              Edit Profile
            </Link>
          )
        }
      />
      {db ? (
        <>
          <div className="profile-identity">
            <Picture owner={db.owner} online={online} preview />
            <h2>{s.auth.username || "Your Account"}</h2>
          </div>
          <div className="profile-metrics">
            {[
              ["Current Weight", last ? show(last.data.kg) + " " + unit : "—"],
              ["Height", body.cm ? body.cm + " cm" : "—"],
            ].map(([label, value]) => (
              <div className="panel" key={label}>
                <small>{label}</small>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <section className="stack">
            <div className="spread">
              <h2>Weight Progress</h2>
              <Link className="link" to="?view=history">
                History
              </Link>
            </div>
            <div className="panel stack">
              {weights.length > 1 ? (
                <>
                  <p>
                    {delta(last!.data.kg - weights.at(-2)!.data.kg)} since
                    previous · {delta(last!.data.kg - weights[0].data.kg)}{" "}
                    overall
                  </p>
                  <ResponsiveContainer width="100%" height={170}>
                    <LineChart
                      data={weights.map((r) => ({
                        day: Date.parse(r.data.day + "T00:00:00Z"),
                        weight: show(r.data.kg),
                      }))}
                    >
                      <XAxis
                        dataKey="day"
                        type="number"
                        domain={["dataMin", "dataMax"]}
                        ticks={[
                          ...new Set(
                            weights.map((r) =>
                              Date.parse(r.data.day + "T00:00:00Z"),
                            ),
                          ),
                        ]}
                        stroke="var(--muted)"
                        tickFormatter={(d) =>
                          new Date(d).toISOString().slice(5, 10)
                        }
                      />
                      <YAxis
                        domain={["auto", "auto"]}
                        unit={unit}
                        stroke="var(--muted)"
                      />
                      <Tooltip
                        labelFormatter={(d) =>
                          new Date(Number(d)).toISOString().slice(0, 10)
                        }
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
                </>
              ) : (
                <p>
                  {last
                    ? "Latest: " +
                      show(last.data.kg) +
                      " " +
                      unit +
                      " on " +
                      last.data.day +
                      ". Add another measurement to see your trend."
                    : "Record your first measurement to start tracking your weight."}
                </p>
              )}
              <Link className="button tonal" to="?view=record">
                Record Weight
              </Link>
            </div>
          </section>
          <section className="stack">
            <h2>Daily Calorie Requirements</h2>
            <div className="panel">
              {["Deficit", "Maintenance", "Surplus"].map((label, i) => (
                <div className="profile-value" key={label}>
                  <span>{label}</span>
                  <strong>
                    {result?.[i] != null
                      ? result[i] + " kcal/day"
                      : body.mode === "estimate" && result
                        ? "Outside range"
                        : "—"}
                  </strong>
                </div>
              ))}
              <div className="spread">
                <small>
                  {body.mode === "manual"
                    ? "Manual targets"
                    : "Daily estimates"}
                </small>
                <Link className="link" to="?view=calculator">
                  {result?.some((n) => n !== null)
                    ? "Calculator Settings"
                    : "Set Up Calculator"}
                </Link>
              </div>
            </div>
          </section>
        </>
      ) : (
        <Link className="button" to="/auth">
          Sign In
        </Link>
      )}
      {settings}
    </>
  );
  let content = overview;
  if (db && view === "edit")
    content = (
      <>
        {back}
        <Heading title="Edit Profile" />
        <Picture owner={db.owner} online={online} />
        <div className="panel stack">
          <OptionalNumber
            label="Height (cm)"
            min={50}
            max={260}
            value={body.cm}
            onSave={(cm) => change({ cm })}
          />
        </div>
        <Account owner={db.owner} online={online} />
      </>
    );
  if (db && view === "photo")
    content = (
      <>
        {back}
        <Heading title="Edit Profile Picture" />
        <Picture owner={db.owner} online={online} />
      </>
    );
  if (db && view === "record") {
    const id = params.get("id"),
      row = weights.find((r) => r.id === id);
    content = (
      <>
        {back}
        <Heading title={id ? "Edit Measurement" : "Record Weight"} />
        {id && !row ? (
          <p>
            {s.loading ? "Loading measurement…" : "Measurement unavailable."}
          </p>
        ) : (
          <div className="panel">
            <WeightForm
              key={row?.id ?? "new"}
              row={row}
              done={() => setParams({})}
            />
          </div>
        )}
      </>
    );
  }
  if (db && view === "history")
    content = (
      <>
        {back}
        <Heading
          title="Weight History"
          action={
            <Link className="link" to="?view=record">
              Record Weight
            </Link>
          }
        />
        {weights.length === 0 && <p>No measurements yet.</p>}
        <div className="stack weight-history">
          {[...weights].reverse().map((r) => (
            <div key={r.id} className="row wrap profile-history-row">
              <span>
                {r.data.day} · {show(r.data.kg)} {unit}
              </span>
              <button
                className="link"
                onClick={() => {
                  setParams({ view: "record", id: r.id });
                }}
              >
                Edit
              </button>
              <button
                className="link danger"
                onClick={async () => {
                  if (
                    await s.confirmAction(
                      "Delete Measurement",
                      "Delete this weight measurement?",
                    )
                  )
                    void s.act(async () => {
                      await remove(db, "weight", r.id);
                    });
                }}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </>
    );
  if (db && view === "calculator")
    content = (
      <>
        {back}
        <Heading title="Calculator Settings" />
        <div className="panel stack">
          {" "}
          <label className="field">
            Calculation mode
            <select
              value={body.mode}
              onChange={(e) => change({ mode: e.target.value as Body["mode"] })}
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
              <label className="field">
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
              <label className="field">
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
                Enter weight, height, age, sex parameter and activity level for
                an estimate.
              </p>
            ) : (
              <>
                <small>
                  Estimated kcal per day · Mifflin–St Jeor, with a 10% decrease
                  or increase from maintenance.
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
                Personal targets in kcal per day. Enter 1,500–4,500, or leave a
                target empty.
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
        </div>
      </>
    );
  return <div className="narrow stack profile-screen">{content}</div>;
}
