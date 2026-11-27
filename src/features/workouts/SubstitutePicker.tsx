import { DisclosureTitle } from "../../components/UI";
import { useState } from "react";
import type { Block, Exercise } from "../../lib/model";
import { alternatives } from "./substitute";
import { useStore } from "../../app/Store";
export function SubstitutePicker({
  block,
  onPick,
}: {
  block: Block;
  onPick: (ex: Exercise) => void;
}) {
  const { exercises } = useStore(),
    [choice, select] = useState(""),
    [open, setOpen] = useState(false);
  const suggested = open
    ? alternatives(
        exercises.find((e) => e.id === block.exerciseId),
        exercises,
      )
    : [];
  if (!block.sets.some((t) => !t.done && !t.skipped)) return null;
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <DisclosureTitle>Substitute Exercise</DisclosureTitle>
      {open && (
        <div className="stack">
          <p>
            Replace the remaining sets. Completed and skipped sets stay with{" "}
            {block.name}.
          </p>
          <label className="field">
            Replacement exercise
            <select value={choice} onChange={(e) => select(e.target.value)}>
              <option value="">Choose an exercise</option>
              {suggested.length > 0 && (
                <optgroup label="Suggested alternatives">
                  {suggested.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Other exercises">
                {exercises
                  .filter(
                    (e) => e.id !== block.exerciseId && !suggested.includes(e),
                  )
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
              </optgroup>
            </select>
          </label>
          <button
            className="button tonal"
            disabled={!choice}
            onClick={() => {
              const ex = exercises.find((e) => e.id === choice);
              if (ex) onPick(ex);
            }}
          >
            Replace Remaining Sets
          </button>
        </div>
      )}
    </details>
  );
}
