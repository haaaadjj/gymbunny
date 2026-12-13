import { useEffect, useRef, type ReactNode } from "react";
export function Sheet({
  title,
  close,
  children,
  label = "Done",
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  label?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    const viewport = window.visualViewport;
    const resize = () => {
      el.style.setProperty(
        "--visible-height",
        (viewport?.height ?? window.innerHeight) + "px",
      );
      el.style.bottom =
        Math.max(
          0,
          window.innerHeight -
            (viewport?.height ?? window.innerHeight) -
            (viewport?.offsetTop ?? 0),
        ) + "px";
    };
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    return () => {
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      el.close();
    };
  }, []);
  return (
    <dialog
      className="routine-sheet plan-sheet"
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="plan-tools">
        <h2>{title}</h2>
        <button className="link" type="button" onClick={close}>
          {label}
        </button>
      </div>
      <div className="plan-body">{children}</div>
    </dialog>
  );
}
