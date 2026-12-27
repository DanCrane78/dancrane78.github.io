/* menu. everything draft. can do, in six groups. shut, each group says what's in it, so nothing has to be hunted for.
   it lies over the pad only: the top bar, with play., and the row at the bottom, with freestyle., stay where they are. */
import { useEffect, useRef, type ReactNode } from "react";

export type GroupKey = "song" | "help" | "beat" | "voice" | "finish" | "settings";

export function Group({ id, name, what, open, flip, children }: { id: GroupKey; name: string; what: string; open: boolean; flip: (id: GroupKey) => void; children: ReactNode }) {
  return (
    <div className="border-b border-[var(--border)]" data-group={id}>
      <h2>
        <button type="button" aria-expanded={open} aria-controls={`menu-${id}`} className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => flip(id)}>
          <span className="min-w-0 flex-1">
            <span className="app-menu-name block text-xl">{name}</span>
            {!open && <span className="block text-sm text-[var(--dim)]">{what}</span>}
          </span>
          <svg viewBox="0 0 16 16" aria-hidden="true" className={`app-chev shrink-0 ${open ? "app-chev-open" : ""}`}><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.75" /></svg>
        </button>
      </h2>
      {open && <div id={`menu-${id}`} className="flex flex-col gap-3 pb-4">{children}</div>}
    </div>
  );
}
export const Grid = ({ children }: { children: ReactNode }) => <div className="app-menu-grid">{children}</div>;
export function Item({ name, about, label, go, off }: { name: string; about?: string; label?: string; go: () => void; off?: boolean }) {
  return (
    <button type="button" aria-label={label} disabled={off} className="app-row flex min-h-12 min-w-0 items-baseline justify-between gap-4 py-2 text-left disabled:text-[var(--dim)]" onClick={go}>
      <span className="app-menu-name text-base">{name}</span>
      {about && <span className="min-w-0 break-words text-right text-sm text-[var(--dim)]">{about}</span>}
    </button>
  );
}
export const Note = ({ children }: { children: ReactNode }) => <p className="text-sm text-[var(--dim)]">{children}</p>;

/* the small print: its name shows, the rest is a tap away */
export const Fold = ({ name, children }: { name: string; children: ReactNode }) => (
  <details className="app-fold">
    <summary className="flex min-h-11 cursor-pointer items-center justify-between text-base">{name}<svg viewBox="0 0 16 16" aria-hidden="true" className="app-chev shrink-0"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.75" /></svg></summary>
    <p className="pb-2 text-sm text-[var(--dim)]">{children}</p>
  </details>
);

/* the other tools, which version this is, and how to put it on the home screen. bar.js makes the list, for every tool */
export function Tools() {
  const at = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const list = (window as unknown as { stitchApp?: { tools?: HTMLElement } }).stitchApp?.tools;
    if (list && at.current) at.current.append(list);
    return () => list?.remove();
  }, []);
  return <div ref={at} className="app-tools" />;
}
