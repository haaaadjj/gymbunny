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
    <>
      <Heading title="Training overview" overline={prettyDate(today)} />
      <section className="hero">
        <img className="hero-art" alt="" src="/art/training.webp" />
        <div className="hero-content">
          <div className="eyebrow">
            <CalendarDays size={16} /> Today’s workout
          </div>
          <h2>
            {active.length > 1
              ? "Choose a draft"
              : (active[0]?.data.name ??
                routine?.data.name ??
                "No workout scheduled")}
          </h2>
          <p>
            {active.length
              ? "Your workout is saved on this device."
              : routine
                ? routine.data.blocks.length + " planned exercises"
                : "Start a session or plan one for later."}
          </p>
          <button className="button" onClick={() => start()}>
            <Play size={16} />
            {active.length
              ? "Resume workout"
              : routine
                ? "Start workout"
                : "Quick start"}
          </button>
        </div>
      </section>
      <div className="home-grid">
        <Section title="Weekly activity">
          <div className="panel">
            <div className="spread">
              <div className="row">
                <Flame size={21} />
                <h3>{st.current}-day streak</h3>
              </div>
              <small>This week</small>
            </div>
            <div className="week">
              {Array.from({ length: 7 }, (_, i) => moveDay(monday, i)).map(
                (d) => (
                  <div
                    className={
                      "week-cell " +
                      (d === today ? "today " : "") +
                      (days.includes(d) ? "done" : "")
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
        <Section title="Quick actions">
          <div className="list">
            <button className="item" onClick={() => start(true)}>
              <span className="tile-icon">
                <Dumbbell />
              </span>
              <div>
                <strong>
                  {active.length ? "Resume session" : "Start empty workout"}
                </strong>
              </div>
              <ChevronRight size={16} />
            </button>
            <Link className="item" to="/exercises">
              <span className="tile-icon">
                <BookOpen />
              </span>
              <div>
                <strong>Browse exercises</strong>
                <small>{s.catalog.length || 302} exercises</small>
              </div>
              <ChevronRight size={16} />
            </Link>
          </div>
        </Section>
      </div>
      <Section
        title="Saved routines"
        action={
          <Link className="link" to="/routine/new">
            <Plus size={17} />
            New routine
          </Link>
        }
      >
        <RoutineList rows={routines} />
      </Section>
      {s.sync.status && s.sync.status !== "Synced" && (
        <Link className="link" to="/settings">
          {s.sync.status}
        </Link>
      )}
      <p className="brand-footer">Plan. Train. Progress.</p>
    </>
  );
}
