import { Sheet } from "../features/routines/Sheet";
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
  return (
    <Sheet
      title={request.label}
      close={() => done(false)}
      label="Cancel dialog"
    >
      <p>{request.message}</p>
      <button autoFocus className="button tonal" onClick={() => done(false)}>
        Cancel
      </button>
      <button className="button" onClick={() => done(true)}>
        {request.label}
      </button>
    </Sheet>
  );
}
