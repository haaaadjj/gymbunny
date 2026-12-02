import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useStore } from "../../app/Store";
import { edit, type AccountDB } from "../../data/local/db";
import { countLabel } from "../../lib/count";
import { localDate, moveDay, prettyDate } from "../../lib/dates";
import { defaults } from "../../lib/theme";
import { goalForWeek, mondayOf, setWeeklyGoal } from "../progress/weekly";

export function WeeklyGoalField({ db }: { db: AccountDB }) {
  const { prefs, act, loading } = useStore();
  const history = prefs.weeklyGoals ?? [];
  const monday = mondayOf(localDate());
  const nextMonday = moveDay(monday, 7);
  const current = goalForWeek(history, monday);
  const pending = history.find((entry) => entry.effectiveMonday === nextMonday);
  const select = useRef<HTMLSelectElement>(null);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === "#weekly-goal" && !loading) {
      select.current?.focus({ preventScroll: true });
      select.current?.scrollIntoView({ block: "center" });
    }
  }, [hash, loading]);

  return (
    <div className="stack">
      <label className="field">
        Weekly Workout Goal
        <select
          ref={select}
          id="weekly-goal"
          aria-label="Weekly Workout Goal"
          disabled={loading}
          aria-describedby="weekly-goal-timing"
          value={pending?.days ?? (history.length ? current : "")}
          onChange={(event) => {
            const days = Number(event.target.value);
            const today = localDate();
            void act(() =>
              edit(db, "profile", db.owner, (old) => ({
                ...defaults,
                ...old,
                weeklyGoals: setWeeklyGoal(old?.weeklyGoals ?? [], today, days),
              })),
            );
          }}
        >
          {!history.length && (
            <option value="" disabled>
              Choose a goal
            </option>
          )}
          {Array.from({ length: 7 }, (_, i) => i + 1).map((days) => (
            <option key={days} value={days}>
              {countLabel(days, "day")} per week
            </option>
          ))}
        </select>
      </label>
      <small id="weekly-goal-timing" aria-live="polite">
        This week’s goal is {countLabel(current, "day")}.{" "}
        {pending && pending.days !== current
          ? "Your goal changes to " +
            countLabel(pending.days, "day") +
            " on " +
            prettyDate(nextMonday) +
            "."
          : history.length
            ? "Changes start " + prettyDate(nextMonday) + "."
            : "Your first selection applies this week."}
      </small>
    </div>
  );
}
