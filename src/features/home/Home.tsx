import { PartnerLink } from "../partner/Partner";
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
import { asDate, localDate, moveDay, prettyDate } from "../../lib/dates";
import { occurrences } from "../calendar/days";
import { startWorkout } from "../workouts/actions";
import { RoutineList } from "../routines/Routines";
import { streaks } from "../progress/stats";
export function Home() {
  const s = useStore(),
    nav = useNavigate(),
    today = localDate(),
    routines = activeRows(s.rows, "routine"),
    sessions = activeRows(s.rows, "session"),
    active = sessions.filter((r) => r.data.state === "active"),
    finished = sessions.filter((r) => r.data.state === "finished"),
    days = finished.map((r) => r.data.day!),
    st = streaks(days, today);
  const o = occurrences(activeRows(s.rows, "schedule"), today, today).find(
      (o) =>
        routines.some((r) => r.id === o.routineId) &&
        !finished.some(
          (r) =>
            r.data.scheduleId === o.scheduleId &&
            r.data.occurrence === o.original,
        ),
    ),
    routine = routines.find((r) => r.id === o?.routineId);
  const start = (quick = false) =>
    void s.act(async () => {
      const db = s.requireAccount("/");
      if (db)
        nav(
          await startWorkout(
            db,
            quick ? undefined : routine?.id,
            quick ? undefined : o,
          ),
        );
    });
  const monday = moveDay(today, -((asDate(today).getDay() + 6) % 7));
  return (
    <div className="home">
      <Heading title="Training Overview" overline={prettyDate(today)} />
      <section className="today-workout">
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
            routine && <p>{routine.data.blocks.length} planned exercises</p>
          )}
          {s.sync.status && s.sync.status !== "Synced" && (
            <Link className="link" to="/settings">
              {s.sync.status}
            </Link>
          )}
        </div>
        <button className="button" onClick={() => start()}>
          <Play size={16} />
          {active.length ? "Resume Workout" : "Start Workout"}
        </button>
      </section>
      <div className="home-grid">
        <Section title="Weekly Activity">
          <div className="panel">
            <div className="spread">
              <div className="row">
                <Flame size={21} />
                <h3>{st.current}-Day Streak</h3>
              </div>
              <small>This Week</small>
            </div>
            <div className="week" aria-label="Training days this week">
              {Array.from({ length: 7 }, (_, i) => moveDay(monday, i)).map(
                (d) => (
                  <div
                    className={
                      "week-cell " +
                      (d === today ? "today " : "") +
                      (days.includes(d) ? "done" : "")
                    }
                    aria-current={d === today ? "date" : undefined}
                    aria-label={
                      prettyDate(d) + (days.includes(d) ? ", trained" : "")
                    }
                    key={d}
                  >
                    <span>{prettyDate(d, { weekday: "short" })}</span>
                    <b>{d.slice(-2)}</b>
                  </div>
                ),
              )}
            </div>
          </div>
        </Section>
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
      </div>
      <Section
        title="Saved Routines"
        action={
          <Link className="link" to="/routine/new">
            <Plus size={17} />
            New Routine
          </Link>
        }
      >
        {routines.length ? (
          <RoutineList rows={routines} />
        ) : (
          <p className="routine-empty">No saved routines yet.</p>
        )}
      </Section>
    </div>
  );
}
