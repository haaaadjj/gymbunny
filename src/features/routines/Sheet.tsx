import { X } from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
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
  useLayoutEffect(() => {
    const el = ref.current!;
    const trigger = document.activeElement;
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
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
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
        <button
          className="sheet-dismiss"
          aria-label={label}
          type="button"
          onClick={close}
        >
          <X size={18} aria-hidden />
        </button>
      </div>
      <div className="plan-body">{children}</div>
    </dialog>
  );
}
