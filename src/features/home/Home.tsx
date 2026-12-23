import { Sheet } from "../routines/Sheet";
import { Glyph } from "../routines/Appearance";
import { sessionColor } from "../routines/colors";
import { ActivityDate } from "../../components/ActivityDate";
import { useState, useRef, useMemo } from "react";
import { RoutineChoice, RoutineBadge } from "../routines/Appearance";
import { countLabel } from "../../lib/count";
import { PartnerLink, PartnerSummary } from "../partner/Partner";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Play,
  Plus,
  BookOpen,
  Flame,
  ChevronRight,
  Dumbbell,
} from "lucide-react";
import { useStore } from "../../app/Store";
import { Heading, Section } from "../../components/UI";
import { activeRows } from "../../data/local/db";
import { localDate, moveDay, prettyDate } from "../../lib/dates";
import { occurrences } from "../calendar/days";
import { startWorkout } from "../workouts/actions";
import { RoutineList } from "../routines/Routines";
import { mondayOf, weeklySummary } from "../progress/weekly";
import { activityByDay } from "../progress/dayActivity";
export function Home() {
  const s = useStore(),
    nav = useNavigate(),
    modern = s.prefs.interfaceStyle === "modern",
    today = localDate(),
    derived = useMemo(() => {
      const routines = activeRows(s.rows, "routine"),
        sessions = activeRows(s.rows, "session"),
        active = sessions.filter((r) => r.data.state === "active"),
        finished = sessions.filter((r) => r.data.state === "finished"),
        logged = finished.map((r) => r.data),
        byDay = activityByDay(logged, today),
        st = weeklySummary(logged, today, s.prefs.weeklyGoals ?? []);
      const pending = occurrences(
          activeRows(s.rows, "schedule"),
          today,
          today,
        ).filter(
          (o) =>
            routines.some((r) => r.id === o.routineId) &&
            !finished.some(
              (r) =>
                r.data.scheduleId === o.scheduleId &&
                r.data.occurrence === o.original,
            ),
        ),
        o = pending[0],
        routine = routines.find((r) => r.id === o?.routineId);
      const recent = new Map<string, string>();
      for (const { data } of sessions)
        if (data.routineId && data.start > (recent.get(data.routineId) ?? ""))
          recent.set(data.routineId, data.start);
      const shortcuts = modern
        ? [...routines]
            .sort(
              (a, b) =>
                (recent.get(b.id) ?? "").localeCompare(
                  recent.get(a.id) ?? "",
                ) || a.data.name.localeCompare(b.data.name),
            )
            .slice(0, 2)
        : routines;
      return { routines, active, byDay, st, pending, o, routine, shortcuts };
    }, [s.rows, s.prefs.weeklyGoals, today, modern]);
  const { routines, active, byDay, st, pending, o, routine, shortcuts } =
    derived;
  const [choosing, setChoosing] = useState(false);
  const current = active[0]?.data;
  const trained = byDay.get(today)?.length;
  const sheet = useRef<HTMLDialogElement>(null),
    [choice, choose] = useState("");
  const start = (quick = false) =>
    void s.act(async () => {
      const db = s.requireAccount("/");
      if (!db || s.loading) return;
      if (!quick && !active.length && !routine) {
        choose("");
        if (modern) setChoosing(true);
        else sheet.current?.showModal();
        return;
      }
      nav(
        await startWorkout(
          db,
          quick ? undefined : routine?.id,
          quick || active.length ? undefined : o,
        ),
      );
    });
  const monday = mondayOf(today);
  return (
    <div className="home">
      <Heading
        title={modern ? "Today" : "Training Overview"}
        overline={
          modern
            ? prettyDate(today, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })
            : prettyDate(today)
        }
      />
      <section className="today-workout">
        {modern ? (
          <div className="workout-hero">
            {current ? (
              <Glyph icon={current.routineIcon} color={sessionColor(current)} />
            ) : routine ? (
              <RoutineBadge row={routine} />
            ) : (
              <Dumbbell size={24} />
            )}
            <div>
              <h2>
                {active.length > 1
                  ? "Choose a workout"
                  : (current?.name ??
                    routine?.data.name ??
                    (trained
                      ? "Training complete"
                      : routines.length
                        ? "Rest day"
                        : "Ready to train?"))}
              </h2>
              <small>
                {active.length > 1
                  ? countLabel(active.length, "active workout")
                  : current
                    ? countLabel(
                        current.blocks
                          .flatMap((b) => b.sets)
                          .filter((t) => t.done).length,
                        "completed set",
                      )
                    : routine
                      ? countLabel(routine.data.blocks.length, "exercise")
                      : trained
                        ? countLabel(trained, "workout") + " today"
                        : routines.length
                          ? "Nothing scheduled"
                          : "Start with a routine or a quick workout"}
              </small>
            </div>
          </div>
        ) : (
          <div className="today-details">
            <div className="eyebrow">
              <CalendarDays size={16} /> Today’s Workout
            </div>
            <h2>
              {active.length > 1
                ? "Choose a Draft"
                : (active[0]?.data.name ??
                  routine?.data.name ??
                  "No workout scheduled")}
            </h2>
            {active.length > 0 ? (
              <p>In progress · saved on this device</p>
            ) : (
              routine && (
                <p>
                  {countLabel(routine.data.blocks.length, "planned exercise")}
                </p>
              )
            )}

            {s.sync.status && s.sync.status !== "Synced" && (
              <Link className="link" to="/settings">
                {s.sync.status}
              </Link>
            )}
          </div>
        )}
        <button className="button" onClick={() => start()}>
          <Play size={16} />
          {active.length ? "Resume Workout" : "Start Workout"}
        </button>
      </section>
      {modern && pending.length > 1 && !current && (
        <Link className="link" to="/plan">
          {countLabel(pending.length - 1, "more workout")} today
        </Link>
      )}
      {modern && /offline|failed|conflict|sign in/i.test(s.sync.status) && (
        <Link className="link" to="/settings#sync">
          {s.sync.status}
        </Link>
      )}
      {modern ? (
        choosing && (
          <Sheet title="Choose a Workout" close={() => setChoosing(false)}>
            {routines.length ? (
              shortcuts
                .concat(routines.filter((r) => !shortcuts.includes(r)))
                .map((r) => (
                  <button
                    className="pref-row"
                    key={r.id}
                    onClick={() =>
                      void s.act(async () => {
                        if (s.db) nav(await startWorkout(s.db, r.id));
                      })
                    }
                  >
                    <RoutineBadge row={r} />
                    {r.data.name}
                    <Play size={16} />
                  </button>
                ))
            ) : (
              <Link className="button" to="/routine/new">
                Create Routine
              </Link>
            )}
            <button className="button tonal" onClick={() => start(true)}>
              Quick Workout
            </button>
          </Sheet>
        )
      ) : (
        <dialog
          ref={sheet}
          className="routine-sheet"
          aria-labelledby="choose-workout"
        >
          <div className="stack">
            <h2 id="choose-workout">Choose a Workout</h2>
            {routines.length ? (
              <>
                <label className="field">
                  Saved Routine
                  <RoutineChoice row={routines.find((r) => r.id === choice)}>
                    <select
                      className="control"
                      value={choice}
                      onChange={(e) => choose(e.target.value)}
                    >
                      <option value="">Choose a routine</option>
                      {routines.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.data.name} ·{" "}
                          {countLabel(r.data.blocks.length, "exercise")} ·{" "}
                          {countLabel(
                            r.data.blocks.reduce(
                              (n, b) => n + b.sets.length,
                              0,
                            ),
                            "set",
                          )}
                        </option>
                      ))}
                    </select>
                  </RoutineChoice>
                </label>
                <button
                  className="button"
                  disabled={!choice}
                  onClick={() =>
                    void s.act(async () => {
                      if (s.db) nav(await startWorkout(s.db, choice));
                    })
                  }
                >
                  Start Selected Routine
                </button>
              </>
            ) : (
              <Link className="button" to="/routine/new">
                Create Routine
              </Link>
            )}
            <button className="button tonal" onClick={() => start(true)}>
              Quick Workout
            </button>
            <button className="link" onClick={() => sheet.current?.close()}>
              Cancel
            </button>
          </div>
        </dialog>
      )}
      <div className="home-grid">
        <Section title="Weekly Activity">
          <div className="panel">
            <div className="spread">
              <div className="row">
                {!modern && <Flame size={21} />}
                <h3>
                  {modern
                    ? st.days + "/" + countLabel(st.goal, "day")
                    : st.current + "-Week Streak"}
                </h3>
              </div>
              {s.db && (
                <Link
                  className="link"
                  to="/settings#weekly-goal"
                  aria-label="Edit Weekly Workout Goal"
                >
                  Edit Goal
                </Link>
              )}
            </div>
            <div className="week" aria-label="Training days this week">
              {Array.from({ length: 7 }, (_, i) => moveDay(monday, i)).map(
                (d) => {
                  const logged = byDay.get(d) ?? [];

                  const cell = "week-cell " + (d === today ? "today" : "");
                  const label =
                    prettyDate(d) +
                    (logged.length
                      ? ", completed: " + logged.map((w) => w.name).join(", ")
                      : ", no completed workouts");
                  const content = (
                    <>
                      <span>
                        {prettyDate(d, {
                          weekday: modern ? "narrow" : "short",
                        })}
                      </span>
                      <ActivityDate day={d} workouts={logged} />
                    </>
                  );
                  return logged.length ? (
                    <Link
                      key={d}
                      to={"/plan?day=" + d}
                      className={cell}
                      aria-current={d === today ? "date" : undefined}
                      aria-label={label}
                      title={label}
                    >
                      {content}
                    </Link>
                  ) : (
                    <div
                      key={d}
                      className={cell}
                      aria-current={d === today ? "date" : undefined}
                      aria-label={label}
                    >
                      {content}
                    </div>
                  );
                },
              )}
            </div>
            {modern ? (
              <small className="week-streak">
                <Flame size={16} />
                {countLabel(st.current, "week")} in a row
              </small>
            ) : (
              <div className="weekly-progress">
                <strong>
                  {modern
                    ? st.current + "-Week Streak"
                    : st.days + "/" + countLabel(st.goal, "day")}
                </strong>
                <small>
                  {st.remaining
                    ? countLabel(st.remaining, "more day") + " to go"
                    : "Goal achieved"}
                </small>
                <progress
                  aria-label="Weekly workout goal progress"
                  value={Math.min(st.days, st.goal)}
                  max={st.goal}
                />
              </div>
            )}
          </div>
        </Section>
        {modern ? (
          <PartnerSummary />
        ) : (
          <Section title="Quick Actions">
            <div className="list">
              {!active.length && routine && (
                <button className="item" onClick={() => start(true)}>
                  <span className="tile-icon">
                    <Dumbbell />
                  </span>
                  <div>
                    <strong>Start Empty Workout</strong>
                  </div>
                  <ChevronRight size={16} />
                </button>
              )}
              <PartnerLink />
              <Link className="item" to="/plan">
                <CalendarDays size={19} />
                <div>Workout Calendar</div>
                <ChevronRight size={16} />
              </Link>
              <Link className="item" to="/exercises">
                <BookOpen size={19} />
                <div>
                  <strong>Browse Exercises</strong>
                </div>
                <ChevronRight size={16} />
              </Link>
            </div>
          </Section>
        )}
      </div>
      <Section
        title={modern ? "Recent Routines" : "Saved Routines"}
        action={
          modern && routines.length ? (
            <Link className="link" to="/routines">
              View All
            </Link>
          ) : (
            <Link className="link" to="/routine/new">
              <Plus size={17} />
              New Routine
            </Link>
          )
        }
      >
        {routines.length ? (
          <RoutineList rows={shortcuts} />
        ) : (
          <p className="routine-empty">No saved routines yet.</p>
        )}
      </Section>
    </div>
  );
}
