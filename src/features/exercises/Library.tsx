import { DisclosureTitle } from "../../components/UI";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BookOpen,
  ChevronRight,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useStore } from "../../app/Store";
import { Heading, Empty } from "../../components/UI";
import { activeRows } from "../../data/local/db";
import { filterLibrary, unique, readable } from "./filterLibrary";
export function Library() {
  const s = useStore(),
    [params] = useSearchParams();
  const [q, query] = useState(""),
    [muscle, setMuscle] = useState(""),
    [gear, setGear] = useState(""),
    [mode, setMode] = useState("All"),
    [limit, setLimit] = useState(35);
  const fav = new Set(activeRows(s.rows, "favorite").map((r) => r.id)),
    custom = new Set(activeRows(s.rows, "custom").map((r) => r.id));
  const items = filterLibrary(s.exercises, q, muscle, gear).filter(
    (e) => mode === "All" || (mode === "Favorites" ? fav : custom).has(e.id),
  );
  const suffix = params.size ? "?" + params.toString() : "";
  return (
    <>
      {s.prefs.interfaceStyle === "modern" && !params.size && (
        <Link className="link" to="/routines">
          Routines
        </Link>
      )}
      <Heading
        title="Exercise Library"
        overline="Exercises"
        action={
          <Link className="button secondary" to="/exercises/new">
            <Plus size={18} />
            Custom Exercise
          </Link>
        }
      />
      <div className="panel stack">
        <label className="search">
          <Search size={20} />
          <input
            aria-label="Search exercises"
            placeholder="Search exercises or aliases"
            value={q}
            onChange={(e) => {
              query(e.target.value);
              setLimit(35);
            }}
          />
        </label>
        <div className="row wrap library-segments">
          {["All", "Favorites", "Custom"].map((v) => (
            <button
              key={v}
              className={"button " + (mode === v ? "" : "tonal")}
              aria-pressed={mode === v}
              onClick={() => setMode(v)}
            >
              {v}
            </button>
          ))}
        </div>
        <details>
          <DisclosureTitle>
            <SlidersHorizontal size={16} className="inline" /> Muscle and
            Equipment Filters
          </DisclosureTitle>
          <div className="cols">
            <label className="field">
              Muscle group
              <select
                value={muscle}
                onChange={(e) => setMuscle(e.target.value)}
              >
                <option value="">All muscles</option>
                {unique(
                  s.exercises.flatMap((x) => [...x.primary, ...x.secondary]),
                ).map((v) => (
                  <option key={v} value={v}>
                    {readable(v)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Equipment
              <select value={gear} onChange={(e) => setGear(e.target.value)}>
                <option value="">All equipment</option>
                {unique(s.exercises.map((x) => x.equipment)).map((v) => (
                  <option key={v} value={v}>
                    {readable(v)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </details>
      </div>
      <div className="section stack">
        {s.loadError ? (
          <div className="notice">
            {s.loadError}{" "}
            <button className="link" onClick={s.reloadCatalog}>
              Retry
            </button>
          </div>
        ) : !s.catalog.length ? (
          <p>Loading exercise library…</p>
        ) : (
          <p>
            {items.length} {items.length === 1 ? "exercise" : "exercises"}
          </p>
        )}
        <div className="list">
          {items.slice(0, limit).map((ex) => (
            <Link
              className="item"
              to={"/exercises/" + ex.id + suffix}
              key={ex.id}
            >
              <span className="tile-icon">
                <BookOpen size={20} />
              </span>
              <div>
                <strong>{ex.name}</strong>
                <small>
                  {ex.primary.map(readable).join(", ")} ·{" "}
                  {readable(ex.equipment)}
                </small>
              </div>
              <ChevronRight size={17} />
            </Link>
          ))}
        </div>
        {s.catalog.length > 0 && !items.length && (
          <Empty icon={<Search />} title="No Matching Exercises">
            Try another filter or create a custom exercise.
          </Empty>
        )}
        {items.length > limit && (
          <button
            className="button secondary"
            onClick={() => setLimit((n) => n + 35)}
          >
            Show More Exercises
          </button>
        )}
      </div>
    </>
  );
}
