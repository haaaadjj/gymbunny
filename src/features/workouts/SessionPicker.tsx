import { useState, useMemo } from "react";
import { Check } from "lucide-react";
import { useStore } from "../../app/Store";
import { activeRows } from "../../data/local/db";
import type { Block, Exercise } from "../../lib/model";
import { filterLibrary, readable, unique } from "../exercises/filterLibrary";
import { alternatives } from "./substitute";

export function SessionPicker({
  block,
  save,
  limit = 200,
}: {
  block?: Block;
  limit?: number;
  save: (items: Exercise[]) => Promise<void>;
}) {
  const { rows, exercises } = useStore();
  const [query, search] = useState(""),
    [muscle, setMuscle] = useState(""),
    [gear, setGear] = useState(""),
    [picked, pick] = useState<string[]>([]),
    [busy, setBusy] = useState(false);
  const [shown, more] = useState(24);
  const { rank, ordered, lookup } = useMemo(() => {
    const suggested = alternatives(
      exercises.find((e) => e.id === block?.exerciseId),
      exercises,
    );
    const favorites = new Set(activeRows(rows, "favorite").map((r) => r.id));
    const recent = new Set(
      activeRows(rows, "session")
        .filter((r) => r.data.state === "finished")
        .sort((a, b) => b.data.end!.localeCompare(a.data.end!))
        .slice(0, 5)
        .flatMap((r) =>
          r.data.blocks
            .filter((b) => b.sets.some((t) => t.done))
            .map((b) => b.exerciseId),
        ),
    );
    const rank = (e: Exercise) =>
      suggested.includes(e)
        ? suggested.indexOf(e)
        : favorites.has(e.id)
          ? 4
          : recent.has(e.id)
            ? 5
            : 6;
    const ordered = exercises
      .filter((e) => e.id !== block?.exerciseId)
      .sort((a, b) => rank(a) - rank(b));
    return { rank, ordered, lookup: new Map(ordered.map((e) => [e.id, e])) };
  }, [exercises, rows, block?.exerciseId]);
  const matches = useMemo(
    () => filterLibrary(ordered, query, muscle, gear),
    [ordered, query, muscle, gear],
  );
  const selected = picked.flatMap((id) => lookup.get(id) ?? []);
  return (
    <>
      {block && (
        <small>
          Only pending sets will move from {block.name}. Replacement targets
          reset.
        </small>
      )}
      <label className="search">
        <input
          type="search"
          aria-label="Search exercises"
          placeholder="Search exercises or aliases"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            more(24);
          }}
        />
      </label>
      <details>
        <summary>
          Filters{muscle && " · " + readable(muscle)}
          {gear && " · " + readable(gear)}
        </summary>
        <div className="cols">
          <label className="field">
            Muscle group
            <select value={muscle} onChange={(e) => setMuscle(e.target.value)}>
              <option value="">All muscles</option>
              {unique(
                exercises.flatMap((e) => [...e.primary, ...e.secondary]),
              ).map((m) => (
                <option key={m} value={m}>
                  {readable(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Equipment
            <select value={gear} onChange={(e) => setGear(e.target.value)}>
              <option value="">All equipment</option>
              {unique(exercises.map((e) => e.equipment)).map((m) => (
                <option key={m} value={m}>
                  {readable(m)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </details>
      <div
        className="session-results"
        key={JSON.stringify([query, muscle, gear])}
      >
        {!matches.length && (
          <p>No matches. Try another name or clear filters.</p>
        )}
        {matches.slice(0, shown).map((e) => (
          <button
            key={e.id}
            disabled={
              busy ||
              (!block && picked.length >= limit && !picked.includes(e.id))
            }
            aria-pressed={picked.includes(e.id)}
            onClick={() =>
              pick((ids) =>
                ids.includes(e.id)
                  ? ids.filter((id) => id !== e.id)
                  : block
                    ? [e.id]
                    : [...ids, e.id],
              )
            }
          >
            <span>
              {e.name}
              <small>
                {rank(e) < 4
                  ? "Suggested · "
                  : rank(e) === 4
                    ? "Favorite · "
                    : rank(e) === 5
                      ? "Recent · "
                      : ""}
                {e.primary.map(readable).join(", ")} · {readable(e.equipment)}
              </small>
            </span>
            {picked.includes(e.id) && <Check size={18} />}
          </button>
        ))}
        {matches.length > shown && (
          <button className="link" onClick={() => more(shown + 24)}>
            Show more exercises
          </button>
        )}
      </div>
      {selected.length > 0 && (
        <small role="status">
          Selected · {selected.map((e) => e.name).join(", ")}
        </small>
      )}
      <button
        className="button"
        disabled={!selected.length || busy}
        onClick={() => {
          setBusy(true);
          void save(selected).finally(() => setBusy(false));
        }}
      >
        {block
          ? "Replace Remaining Sets"
          : selected.length > 1
            ? "Add " + selected.length + " Exercises"
            : "Add Exercise"}
      </button>
    </>
  );
}
