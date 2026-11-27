import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { Heading } from "../../components/UI";
import { useStore } from "../../app/Store";
import { edit, remove, activeRows } from "../../data/local/db";
import { measurement, uuid, type Exercise } from "../../lib/model";
import { readable } from "./filterLibrary";
export function Custom() {
  const s = useStore(),
    { id } = useParams(),
    nav = useNavigate();
  const ex = activeRows(s.rows, "custom").find((r) => r.id === id)?.data;
  if (s.loading) return <p>Loading exercise…</p>;
  if (id && !ex) return <p>Exercise unavailable.</p>;
  return (
    <CustomForm
      key={id}
      ex={ex}
      save={async (data) => {
        const db = s.requireAccount();
        if (!db) return;
        await edit(db, "custom", data.id, () => data);
        nav("/exercises/" + data.id);
      }}
      archive={async () => {
        if (
          ex &&
          s.db &&
          (await s.confirmAction(
            "Archive Exercise",
            "Archive this exercise? Previous workouts will keep their saved details.",
          ))
        ) {
          await remove(s.db, "custom", ex.id);
          nav("/exercises");
        }
      }}
    />
  );
}
function CustomForm({
  ex,
  save,
  archive,
}: {
  ex?: Exercise;
  save: (data: Exercise) => Promise<void>;
  archive: () => Promise<void>;
}) {
  const { act } = useStore();
  const [name, set] = useState(ex?.name ?? ""),
    [type, measure] = useState<Exercise["type"]>(ex?.type ?? "weighted"),
    [primary, muscle] = useState(ex?.primary.join(", ") ?? ""),
    [secondary, second] = useState(ex?.secondary.join(", ") ?? ""),
    [gear, equipment] = useState(ex?.equipment ?? "Other"),
    [steps, instructions] = useState(ex?.instructions.join("\n") ?? ""),
    [alias, aliases] = useState(ex?.aliases.join(", ") ?? ""),
    [move, movement] = useState(ex?.movement ?? "Other");
  const split = (v: string) =>
    v
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  return (
    <div className="narrow">
      <Heading title={ex ? "Edit Exercise" : "Custom Exercise"} />
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          void act(() =>
            save({
              id: ex?.id ?? uuid(),
              name,
              aliases: split(alias),
              primary: split(primary),
              secondary: split(secondary),
              equipment: gear,
              movement: move,
              type,
              instructions: steps
                .split("\n")
                .map((i) => i.trim())
                .filter(Boolean),
              source: "Personal",
              license: "Private",
            }),
          );
        }}
      >
        {[
          ["Name", name, set],
          ["Aliases", alias, aliases],
          ["Primary muscles", primary, muscle],
          ["Secondary muscles", secondary, second],
          ["Equipment", gear, equipment],
          ["Movement", move, movement],
        ].map(([label, val, change]) => (
          <label className="field" key={String(label)}>
            {String(label)}
            <input
              required={["Name", "Equipment", "Movement"].includes(
                String(label),
              )}
              maxLength={180}
              value={String(val)}
              onChange={(e) => (change as (v: string) => void)(e.target.value)}
            />
          </label>
        ))}
        <label className="field">
          Measurement
          <select
            value={type}
            onChange={(e) => measure(e.target.value as Exercise["type"])}
          >
            {measurement.options.map((v) => (
              <option key={v} value={v}>
                {readable(v)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Instructions, one step per line
          <textarea
            value={steps}
            onChange={(e) => instructions(e.target.value)}
          />
        </label>
        <button className="button">Save Exercise</button>
        <Link className="link" to="/exercises">
          Cancel
        </Link>
      </form>
      {ex && (
        <button className="link danger" onClick={() => void act(archive)}>
          Archive Exercise
        </button>
      )}
    </div>
  );
}
