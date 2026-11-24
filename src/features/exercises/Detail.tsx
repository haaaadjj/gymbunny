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
        Exercise library
      </Link>
      <Heading
        title={ex.name}
        overline={readable(ex.equipment)}
        action={
          <button
            aria-label={fav ? "Remove favorite" : "Add favorite"}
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
      <Section title="How to perform">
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
              Source and license credits
            </a>
          )}
        </div>
      </Section>
      <Section title="Add to training">
        <div className="panel stack">
          {targets.length > 0 ? (
            <>
              <label className="field">
                Routine or active workout
                <select value={dest} onChange={(e) => setDest(e.target.value)}>
                  <option value="">Choose a destination</option>
                  {targets.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.data.name} ·{" "}
                      {r.kind === "routine" ? "Routine" : "Active workout"}
                    </option>
                  ))}
                </select>
              </label>
              <button
                disabled={!targets.some((r) => r.key === dest)}
                className="button"
                onClick={() =>
                  void s.act(async () => {
                    const db = s.requireAccount(),
                      row = targets.find((r) => r.key === dest);
                    if (!db || !row) return;
                    if (row.kind === "routine")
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
                        row.id,
                    );
                  })
                }
              >
                <Plus size={18} />
                Add exercise
              </button>
            </>
          ) : (
            <Link className="button secondary" to="/routine/new">
              Create a routine
            </Link>
          )}
        </div>
      </Section>
      {custom && (
        <Link className="link" to={"/exercises/" + id + "/edit"}>
          Edit custom exercise
        </Link>
      )}
    </div>
  );
}
