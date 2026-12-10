import { ChevronRight } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
export function Heading({
  title,
  overline,
  action,
}: {
  title: string;
  overline?: string;
  action?: ReactNode;
}) {
  return (
    <div className="heading">
      <div>
        {overline && <div className="heading-context">{overline}</div>}
        <h1>{title}</h1>
      </div>
      {action}
    </div>
  );
}
export function Empty({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">{icon}</span>
      <div>
        <h3>{title}</h3>
        {children && <p>{children}</p>}
      </div>
      {action}
    </div>
  );
}
export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="section">
      <div className="section-title">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function DisclosureTitle({ children }: { children: ReactNode }) {
  return (
    <summary className="disclosure-title">
      <span>{children}</span>
      <ChevronRight size={17} aria-hidden />
    </summary>
  );
}

export function EditorSheet({
  modal,
  title,
  close,
  children,
}: {
  modal: boolean;
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.showModal();
    return () => el.close();
  }, [modal]);
  const content = (
    <Section
      title={title}
      action={
        <button className="link" aria-label="Close" onClick={close}>
          Close
        </button>
      }
    >
      {children}
    </Section>
  );
  return modal ? (
    <dialog
      className="routine-sheet editor-sheet"
      aria-label={title}
      ref={ref}
      onCancel={close}
    >
      {content}
    </dialog>
  ) : (
    content
  );
}
export function OptionalDetails({
  collapse,
  title,
  children,
}: {
  collapse: boolean;
  title: string;
  children: ReactNode;
}) {
  return collapse ? (
    <details>
      <DisclosureTitle>{title}</DisclosureTitle>
      <div className="stack">{children}</div>
    </details>
  ) : (
    <>{children}</>
  );
}
