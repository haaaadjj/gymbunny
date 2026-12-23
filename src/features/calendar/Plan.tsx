import { ActivityDate } from "../../components/ActivityDate";
import { EditorSheet } from "../../components/UI";
import { DisclosureTitle } from "../../components/UI";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useStore } from "../../app/Store";
import { Heading, Section } from "../../components/UI";
import { activeRows, edit, remove } from "../../data/local/db";
import { localDate, moveDay, prettyDate } from "../../lib/dates";
import {
  daySchema,
  uuid,
  type Schedule,
  type RecordRow,
} from "../../lib/model";
import { monthGrid, occurrences, shiftMonth, type Occurrence } from "./days";
import { RoutineChoice, RoutineBadge } from "../routines/Appearance";
import { RoutineList } from "../routines/Routines";
import { startWorkout } from "../workouts/actions";
import { activityByDay } from "../progress/dayActivity";
const week = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function ScheduleForm({
  initial,
  onSave,
  routines,
}: {
  initial: Schedule;
  onSave: (s: Schedule) => Promise<void>;
  routines: RecordRow<"routine">[];
}) {
  const [v, set] = useState(initial);
  const s = useStore();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void s.act(() => onSave(v));
      }}
    >
      <label className="field">
        Routine
        <RoutineChoice row={routines.find((r) => r.id === v.routineId)}>
          <select
            className="control"
            aria-label="Routine"
            required
            value={v.routineId}
            onChange={(e) => set({ ...v, routineId: e.target.value })}
          >
            <option value="">Select routine</option>
            {routines.map((r) => (
              <option key={r.id} value={r.id}>
                {r.data.name}
              </option>
            ))}
          </select>
        </RoutineChoice>
      </label>
      <label className="field">
        Start date
        <input
          type="date"
          required
          value={v.start}
          onChange={(e) => set({ ...v, start: e.target.value })}
        />
      </label>
      <fieldset>
        <legend>Repeat weekly on</legend>
        <div className="row wrap">
          {week.map((w, i) => (
            <button
              type="button"
              key={w}
              className={"button " + (v.weekdays.includes(i) ? "" : "tonal")}
              aria-pressed={v.weekdays.includes(i)}
              onClick={() =>
                set({
                  ...v,
                  weekdays: v.weekdays.includes(i)
                    ? v.weekdays.filter((n) => n !== i)
                    : [...v.weekdays, i],
                })
              }
            >
              {w}
            </button>
          ))}
        </div>
      </fieldset>
      {!!v.weekdays.length && (
        <label className="field">
          Optional end date
          <input
            type="date"
            min={v.start}
            value={v.end ?? ""}
            onChange={(e) => set({ ...v, end: e.target.value || null })}
          />
        </label>
      )}
      <button className="button">Save Schedule</button>
    </form>
  );
}
export function Plan() {
  const s = useStore(),
    nav = useNavigate(),
    [query, setQuery] = useSearchParams(),
    [form, open] = useState<string | null>(null),
    [moves, reschedule] = useState<Record<string, string>>({});
  const today = localDate(),
    modern = s.prefs.interfaceStyle === "modern";
  const requested = query.get("day");
  const day =
    requested && daySchema.safeParse(requested).success ? requested : today;
  const select = (value: string) => setQuery({ day: value }, { replace: true });
  const days = monthGrid(day),
    all = activeRows(s.rows, "schedule"),
    routines = activeRows(s.rows, "routine"),
    sessions = activeRows(s.rows, "session").filter(
      (r) => r.data.state === "finished",
    );
  const byDay = activityByDay(
    sessions.map((r) => r.data),
    today,
  );
  const visible = occurrences(all, days[0], days[41]),
    upcoming = occurrences(
      all,
      moveDay(localDate(), 1),
      moveDay(localDate(), 30),
    ).slice(0, 5);
  const target = all.find((r) => r.id === form);
  const name = (o: Occurrence) =>
    routines.find((r) => r.id === o.routineId)?.data.name ?? "Archived routine";
  function entry(o: Occurrence) {
    const occurrenceKey = o.scheduleId + o.original,
      to = moves[occurrenceKey] ?? "";
    const history = sessions.find(
      (r) =>
        r.data.scheduleId === o.scheduleId && r.data.occurrence === o.original,
    );
    return (
      <article className="panel stack" key={o.scheduleId + o.original}>
        <div className="spread">
          <h3
            className={s.prefs.interfaceStyle === "modern" ? "row" : undefined}
          >
            <RoutineBadge row={routines.find((r) => r.id === o.routineId)} />
            {name(o)}
          </h3>
          {history ? (
            <Link className="link" to={"/workout/" + history.id}>
              View Completed Workout
            </Link>
          ) : (
            <button
              className="button"
              disabled={!routines.some((r) => r.id === o.routineId)}
              onClick={() =>
                void s.act(async () => {
                  if (s.db) nav(await startWorkout(s.db, o.routineId, o));
                })
              }
            >
              Start Workout
            </button>
          )}
        </div>
        {!history && (
          <details>
            <DisclosureTitle>Schedule Options</DisclosureTitle>
            <div className="stack">
              <label className="field">
                Move occurrence to
                <input
                  type="date"
                  value={to}
                  onChange={(e) =>
                    reschedule({ ...moves, [occurrenceKey]: e.target.value })
                  }
                />
              </label>
              {[
                ["Move Occurrence", to],
                ["Cancel Occurrence", null],
              ].map(([label, value]) => (
                <button
                  className="button secondary"
                  key={label}
                  disabled={label === "Move Occurrence" && !to}
                  onClick={() =>
                    void s.act(async () => {
                      if (s.db)
                        await edit(s.db, "schedule", o.scheduleId, (r) => ({
                          ...r!,
                          exceptions: { ...r!.exceptions, [o.original]: value },
                        }));
                      if (value) select(value);
                    })
                  }
                >
                  {label}
                </button>
              ))}
              <button className="link" onClick={() => open(o.scheduleId)}>
                Edit Schedule
              </button>
              <button
                className="link danger"
                onClick={() =>
                  void s.act(async () => {
                    if (
                      s.db &&
                      (await s.confirmAction(
                        "Cancel Entire Schedule",
                        "Cancel this entire schedule?",
                      ))
                    )
                      await remove(s.db, "schedule", o.scheduleId);
                  })
                }
              >
                Cancel Entire Schedule
              </button>
            </div>
          </details>
        )}
      </article>
    );
  }
  return (
    <>
      <Heading
        title={modern ? "Plan" : "Workout Plan"}
        overline={modern ? undefined : "Plan"}
        action={
          <button
            className="button"
            aria-label="Schedule Workout"
            onClick={() => {
              if (s.requireAccount("/plan")) open("new");
            }}
          >
            <Plus size={17} />
            {modern ? "Schedule" : "Schedule Workout"}
          </button>
        }
      />
      <div className="panel">
        <div className="spread">
          <h2>{prettyDate(day, { month: "long", year: "numeric" })}</h2>
          <div className="row">
            <button
              className="icon"
              aria-label="Previous Month"
              onClick={() => select(shiftMonth(day, -1))}
            >
              <ChevronLeft />
            </button>
            <button className="link" onClick={() => select(localDate())}>
              Today
            </button>
            <button
              className="icon"
              aria-label="Next Month"
              onClick={() => select(shiftMonth(day, 1))}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className="calendar">
          {[...week.slice(1), week[0]].map((w) => (
            <small key={w}>{w}</small>
          ))}
          {days.map((d) => {
            const logged = byDay.get(d) ?? [];

            const scheduled = visible.some((o) => o.day === d);
            return (
              <button
                className={
                  "date " +
                  (d === day ? "selected " : "") +
                  (d === today ? "today " : "") +
                  (d.slice(0, 7) !== day.slice(0, 7) ? "outside" : "")
                }
                aria-label={
                  d +
                  (logged.length
                    ? ", completed: " + logged.map((w) => w.name).join(", ")
                    : "") +
                  (scheduled ? ", scheduled" : "")
                }
                aria-pressed={d === day}
                aria-current={d === today ? "date" : undefined}

                key={d}
                onClick={() => select(d)}
              >
                <ActivityDate day={d} workouts={logged} />
                {scheduled && (
                  <span className="scheduled-dot" aria-hidden>
                    •
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {form && (
        <EditorSheet
          modal={s.prefs.interfaceStyle === "modern"}
          title={target ? "Edit Schedule" : "Schedule Workout"}
          close={() => open(null)}
        >
          <div className="panel">
            {routines.length ? (
              <ScheduleForm
                key={form}
                routines={routines}
                initial={
                  target?.data ?? {
                    routineId: routines[0].id,
                    start: day,
                    end: null,
                    weekdays: [],
                    exceptions: {},
                  }
                }
                onSave={async (v) => {
                  await edit(s.db!, "schedule", target?.id ?? uuid(), () => v);
                  select(v.start);
                  open(null);
                }}
              />
            ) : (
              <Link
                className="link"
                to={
                  s.prefs.interfaceStyle === "modern"
                    ? "/routines"
                    : "/routine/new"
                }
              >
                {s.prefs.interfaceStyle === "modern"
                  ? "Go to Routines"
                  : "Create Your First Routine to Schedule It"}
              </Link>
            )}
          </div>
        </EditorSheet>
      )}
      <Section
        title={
          modern
            ? prettyDate(day, {
                weekday: "long",
                day: "numeric",
                month: "short",
              })
            : prettyDate(day)
        }
      >
        <div className="stack">
          {visible.filter((o) => o.day === day).map(entry)}
          {sessions
            .filter(
              (r) =>
                r.data.day === day &&
                !visible.some(
                  (o) =>
                    o.day === day &&
                    o.scheduleId === r.data.scheduleId &&
                    o.original === r.data.occurrence,
                ),
            )
            .map((r) => {
              const routineName = routines.find(
                (routine) => routine.id === r.data.routineId,
              )?.data.name;
              return (
                <Link className="item" key={r.id} to={"/workout/" + r.id}>
                  <div>
                    Completed · {r.data.name}
                    {routineName && routineName !== r.data.name && (
                      <small>{routineName}</small>
                    )}
                  </div>
                </Link>
              );
            })}
          {!visible.some((o) => o.day === day) &&
            !sessions.some((r) => r.data.day === day) && (
              <p>No workouts scheduled.</p>
            )}
        </div>
      </Section>
      {s.prefs.interfaceStyle !== "modern" && (
        <Section
          title="Saved Routines"
          action={
            <Link className="link" to="/routine/new">
              Create Routine
            </Link>
          }
        >
          <RoutineList rows={routines} />
        </Section>
      )}
      {!!upcoming.length && (
        <Section title="Coming Up">
          <div className="list">
            {upcoming.map((o) => (
              <button
                className="item"
                key={o.scheduleId + o.original}
                onClick={() => select(o.day)}
              >
                <RoutineBadge
                  row={routines.find((r) => r.id === o.routineId)}
                />
                {modern ? (
                  <div>
                    <strong>{name(o)}</strong>
                    <small>
                      {prettyDate(o.day, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}
                    </small>
                  </div>
                ) : (
                  prettyDate(o.day) + " · " + name(o)
                )}
              </button>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}
