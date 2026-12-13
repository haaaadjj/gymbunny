import { changeDraft } from "../routines/planEditor";
import { RoutineChoice } from "../routines/Appearance";
import { useState } from "react";
import {
  useNavigate,
  useParams,
  useSearchParams,
  Link,
} from "react-router-dom";
import { Heart, Plus } from "lucide-react";
import { useStore } from "../../app/Store";
import { Heading, Section } from "../../components/UI";
import { activeRows, edit, remove } from "../../data/local/db";
import { newBlock } from "../workouts/sets";
import { readable } from "./filterLibrary";
export function Detail() {
  const s = useStore(),
    { id } = useParams(),
    [params] = useSearchParams(),
    nav = useNavigate();
  const ex = s.exercises.find((x) => x.id === id);
  const [dest, setDest] = useState(params.get("to") ?? "");
  if (!ex)
    return (
      <p>
        {s.loadError ||
          (!s.catalog.length ? "Loading exercise…" : "Exercise unavailable.")}
      </p>
    );
  const fav = activeRows(s.rows, "favorite").some((r) => r.id === id),
    custom = ex.source === "Personal";
  const routine = activeRows(s.rows, "routine"),
    draft = activeRows(s.rows, "session").filter(
      (r) => r.data.state === "active",
    );
  const targets = [...routine, ...draft];
  return (
    <div className="narrow">
      <Link
        to={"/exercises" + (params.size ? "?" + params : "")}
        className="link"
      >
        Exercise Library
      </Link>
      <Heading
        title={ex.name}
        overline={readable(ex.equipment)}
        action={
          <button
            aria-label={fav ? "Remove Favorite" : "Add Favorite"}
            className="icon"
            onClick={() =>
              void s.act(async () => {
                const db = s.requireAccount();
                if (!db) return;
                if (fav) await remove(db, "favorite", ex.id);
                else
                  await edit(db, "favorite", ex.id, () => ({
                    exerciseId: ex.id,
                  }));
              })
            }
          >
            <Heart fill={fav ? "currentColor" : "none"} />
          </button>
        }
      />
      <div className="row wrap">
        {[...ex.primary, ...ex.secondary].map((m, i) => (
          <span className="pill" key={m + i}>
            {readable(m)}
          </span>
        ))}
      </div>
      <Section title="How to Perform">
        <div className="panel stack">
          <ol className="steps">
            {ex.instructions.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
          {!custom && (
            <a
              className="link"
              href={"/catalog/credits.html#" + ex.id}
              target="_blank"
              rel="noreferrer"
            >
              Source and License Credits
            </a>
          )}
        </div>
      </Section>
      <Section title="Add to Training">
        <div className="panel stack">
          {targets.length > 0 ? (
            <>
              <label className="field">
                Routine or active workout
                <RoutineChoice row={routine.find((r) => r.key === dest)}>
                  <select
                    className="control"
                    value={dest}
                    onChange={(e) => setDest(e.target.value)}
                  >
                    <option value="">Choose a destination</option>
                    {targets.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.data.name} ·{" "}
                        {r.kind === "routine" ? "Routine" : "Active Workout"}
                      </option>
                    ))}
                  </select>
                </RoutineChoice>
              </label>
              <button
                disabled={!targets.some((r) => r.key === dest)}
                className="button"
                onClick={() =>
                  void s.act(async () => {
                    const db = s.requireAccount(),
                      row = targets.find((r) => r.key === dest);
                    if (!db || !row) return;
                    if (
                      row.kind === "routine" &&
                      params.get("draft") === row.id &&
                      s.prefs.interfaceStyle === "modern"
                    )
                      await changeDraft(db, row, (plan) => ({
                        ...plan,
                        blocks: [...plan.blocks, newBlock(ex)],
                      }));
                    else if (row.kind === "routine")
                      await edit(db, "routine", row.id, (old) => ({
                        ...old!,
                        blocks: [...old!.blocks, newBlock(ex)],
                      }));
                    else
                      await edit(db, "session", row.id, (old) => {
                        if (old?.state !== "active")
                          throw Error("Workout has ended.");
                        return {
                          ...old,
                          blocks: [...old.blocks, newBlock(ex)],
                        };
                      });
                    nav(
                      (row.kind === "routine" ? "/routine/" : "/workout/") +
                        row.id +
                        (row.kind === "routine" &&
                        s.prefs.interfaceStyle === "modern"
                          ? "?edit=1"
                          : ""),
                    );
                  })
                }
              >
                <Plus size={18} />
                Add Exercise
              </button>
            </>
          ) : (
            <Link className="button secondary" to="/routine/new">
              Create a Routine
            </Link>
          )}
        </div>
      </Section>
      {custom && (
        <Link className="link" to={"/exercises/" + id + "/edit"}>
          Edit Custom Exercise
        </Link>
      )}
    </div>
  );
}
