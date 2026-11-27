import { useEffect, useRef } from "react";
export interface ConfirmationRequest {
  message: string;
  label: string;
  resolve: (approved: boolean) => void;
}
export function Confirmation({
  request,
  done,
}: {
  request: ConfirmationRequest;
  done: (ok: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => {
      el.close();
    };
  }, [request]);
  return (
    <dialog
      ref={ref}
      className="routine-sheet"
      aria-labelledby="confirmation-title"
      onCancel={(e) => {
        e.preventDefault();
        done(false);
      }}
    >
      <div className="stack">
        <h2 id="confirmation-title">{request.label}</h2>
        <p>{request.message}</p>
        <button autoFocus className="button tonal" onClick={() => done(false)}>
          Cancel
        </button>
        <button className="button" onClick={() => done(true)}>
          {request.label}
        </button>
      </div>
    </dialog>
  );
}
