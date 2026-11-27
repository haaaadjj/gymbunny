import { DisclosureTitle } from "../../components/UI";
import { useState } from "react";
import { progression } from "./progression";
import { keyOf, type Session } from "../../lib/model";
import { useLiveQuery } from "dexie-react-hooks";
import { Link, Navigate, useParams } from "react-router-dom";
import { useStore } from "../../app/Store";
import { activeRows } from "../../data/local/db";
import { Heading, Section } from "../../components/UI";
import { NotifyPartner } from "../partner/Partner";
import { Stepper } from "./PerformSet";
import { displayKg, formatValues, setStatus } from "./sets";
import {
  adjustTarget,
  closeReview,
  nextTarget,
  reviewKey,
  type Targets,
} from "./reviewTargets";

export function Review() {
  const { id = "" } = useParams(),
    s = useStore(),
    db = s.db;
  const [replacements, setReplacements] = useState<string[]>([]),
    [dismissed, setDismissed] = useState<string[]>([]);
  const row = useLiveQuery(
    async () => (await db?.rows.get(keyOf("session", id))) ?? null,
    [db, id],
  );
  const session = !row?.deleted
    ? (row?.data as Session | undefined)
    : undefined;
  const routine = activeRows(s.rows, "routine").find(
    (r) => r.id === session?.routineId,
  )?.data;
  const stored = useLiveQuery(() => db?.meta.get(reviewKey(id)), [db, id]);
  const draft: Targets =
    stored?.value === "closed" ? {} : JSON.parse(stored?.value ?? "{}");
  if (!db || !session)
    return (
      <p>{row === undefined ? "Loading workout…" : "Workout unavailable."}</p>
    );
  if (stored?.value === "closed") return <Navigate replace to="/progress" />;
  if (session.state !== "finished")
    return <Navigate replace to={"/workout/" + id} />;
  const history = activeRows(s.rows, "session")
    .filter((r) => r.id !== id)
    .map((r) => r.data)
    .filter(
      (v) =>
        v.state === "finished" &&
        v.end &&
        v.end <= session.start &&
        Date.parse(session.start) - Date.parse(v.end) <= 42 * 86400000,
    )
    .sort((a, b) => b.end!.localeCompare(a.end!));
  function finish(save: boolean) {
    void s.act(() => closeReview(db!, id, save, replacements));
  }
  return (
    <div className="narrow workout-review">
      <Heading title="Workout Review" overline={session.name} />
      {s.prefs.interfaceStyle === "modern" && (
        <p className="review-total">
          {session.name} ·{" "}
          {session.blocks.reduce(
            (n, b) => n + b.sets.filter((t) => t.done).length,
            0,
          )}{" "}
          sets logged
        </p>
      )}
      {session.blocks.map((b) => (
        <Section key={b.id} title={b.name}>
          <div className="panel stack">
            {routine &&
              b.substitution &&
              routine.blocks.some((x) => x.id === b.substitution!.blockId) && (
                <label className="row">
                  <input
                    type="checkbox"
                    checked={replacements.includes(b.id)}
                    onChange={(e) =>
                      setReplacements(
                        e.target.checked
                          ? [...replacements, b.id]
                          : replacements.filter((id) => id !== b.id),
                      )
                    }
                  />
                  Use This Replacement in My Routine
                </label>
              )}
            {b.sets.map((t, i) => {
              const status = setStatus(b.type, t),
                base = nextTarget(b, t, !session.routineId || !!b.substitution),
                target = draft[t.id] ?? base,
                field = b.type === "timed" ? "seconds" : "reps";
              const adjustable =
                !session.routineId ||
                replacements.includes(b.id) ||
                routine?.blocks
                  .find((x) => x.id === b.id)
                  ?.sets.some((x) => x.id === t.id);
              const suggestion = progression(b, i, history, s.prefs.unit);
              return (
                <div key={t.id}>
                  <strong>
                    Set {i + 1} · {status}
                  </strong>
                  {t.done && (
                    <p>{formatValues(b.type, t.actual, s.prefs.unit)}</p>
                  )}
                  {adjustable && (
                    <details>
                      <DisclosureTitle>
                        Next Session ·{" "}
                        {formatValues(b.type, target, s.prefs.unit)}
                      </DisclosureTitle>
                      {!draft[t.id] && !dismissed.includes(t.id) && (
                        <div className="stack">
                          <small>{suggestion.reason}</small>
                          {suggestion.field && (
                            <div className="row">
                              <button
                                className="link"
                                onClick={() =>
                                  void s.act(() =>
                                    adjustTarget(
                                      db,
                                      id,
                                      t.id,
                                      base,
                                      suggestion.field!,
                                      suggestion.delta!,
                                      s.prefs.unit,
                                      true,
                                    ),
                                  )
                                }
                              >
                                Use Suggestion
                              </button>
                              <button
                                className="link"
                                onClick={() =>
                                  setDismissed([...dismissed, t.id])
                                }
                              >
                                Dismiss
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                      <Stepper
                        label={field}
                        min={1}
                        value={target[field] ?? 1}
                        onStep={(n) =>
                          void s.act(() =>
                            adjustTarget(
                              db,
                              id,
                              t.id,
                              base,
                              field,
                              n,
                              s.prefs.unit,
                            ),
                          )
                        }
                      />
                      {target.kg !== null && (
                        <Stepper
                          label={s.prefs.unit}
                          value={displayKg(target.kg, s.prefs.unit)}
                          step={s.prefs.unit === "kg" ? 2.5 : 5}
                          onStep={(n) =>
                            void s.act(() =>
                              adjustTarget(
                                db,
                                id,
                                t.id,
                                base,
                                "kg",
                                n,
                                s.prefs.unit,
                              ),
                            )
                          }
                        />
                      )}
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        </Section>
      ))}
      <div className="section stack">
        <NotifyPartner id={id} />
        {(!session.routineId || routine) && (
          <button className="button" onClick={() => finish(true)}>
            {session.routineId ? "Save & Update Routine" : "Save as Routine"}
          </button>
        )}
        <button className="button tonal" onClick={() => finish(false)}>
          {session.routineId ? "Keep Current Routine" : "Finish Review"}
        </button>
        <Link className="link" to={"/workout/" + id}>
          View Workout History
        </Link>
      </div>
    </div>
  );
}
