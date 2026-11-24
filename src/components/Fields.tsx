import { useEffect, useRef, useState } from "react";
/** Keep partial numeric input editable while valid changes persist immediately. */
export function NumberField({
  label,
  value,
  onValue,
  integer = false,
  max = 1000000,
}: {
  label: string;
  value: number | null;
  onValue: (n: number | null) => void;
  integer?: boolean;
  max?: number;
}) {
  const [draft, setDraft] = useState(value === null ? "" : String(value)),
    focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setDraft(value === null ? "" : String(value));
  }, [value]);
  const valid =
    draft === "" ||
    (Number.isFinite(Number(draft)) &&
      Number(draft) >= 0 &&
      Number(draft) <= max &&
      (!integer || Number.isInteger(Number(draft))));
  return (
    <label className="field">
      {label}
      <input
        type="number"
        min="0"
        max={max}
        step={integer ? "1" : "any"}
        inputMode={integer ? "numeric" : "decimal"}
        aria-invalid={!valid}
        value={draft}
        onFocus={() => (focused.current = true)}
        onBlur={() => {
          focused.current = false;
          if (!valid) setDraft(value === null ? "" : String(value));
        }}
        onChange={(e) => {
          const v = e.target.value;
          setDraft(v);
          if (!e.target.validity.badInput && e.target.validity.valid)
            onValue(v === "" ? null : Number(v));
        }}
      />
    </label>
  );
}
export function TextField({
  label,
  value,
  onValue,
  area = false,
  required = false,
}: {
  label: string;
  value: string;
  onValue: (v: string) => void;
  area?: boolean;
  required?: boolean;
}) {
  const [draft, set] = useState(value),
    focused = useRef(false);
  useEffect(() => {
    if (!focused.current) set(value);
  }, [value]);
  const props = {
    value: draft,
    required,
    maxLength: area ? 8000 : 180,
    onFocus: () => {
      focused.current = true;
    },
    onBlur: () => {
      focused.current = false;
      if (required && !draft.trim()) set(value);
    },
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      set(e.target.value);
      if (!required || e.target.value.trim()) onValue(e.target.value);
    },
  };
  return (
    <label className="field">
      {label}
      {area ? <textarea {...props} /> : <input {...props} />}
    </label>
  );
}
