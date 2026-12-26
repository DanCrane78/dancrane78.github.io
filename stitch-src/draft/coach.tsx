/* the finish coach: a day to finish by, and the one next thing. it asks about the shape of the song, never the words in it,
   and every step can be skipped. kept on this device, per draft. */
import { useState } from "react";

export type Shape = { lines: number; sections: { name: string | null; marker: number | null; start: number; end: number; lines: number }[]; hasTrack: boolean; voiced: number };
export type Go = { sheet: "write" | "track" | "voice"; line?: number };
type Step = { id: string; ask: string; go: string; to: Go };
type Plan = { by: string; skip: string[] };
const KEY = "draft-target";

const all = (): Record<string, Plan> => {
  try {
    const o = JSON.parse(window.localStorage.getItem(KEY) || "{}") as Record<string, Plan>;
    return o && typeof o === "object" && !Array.isArray(o) ? o : {};
  } catch {
    return {};
  }
};
const planOf = (id: number | null): Plan | null => {
  const p = id == null ? null : all()[id];
  return p && typeof p.by === "string" ? { by: p.by, skip: Array.isArray(p.skip) ? p.skip : [] } : null;
};
const put = (id: number, p: Plan | null) => {
  const o = all();
  delete o[id];
  if (p) o[id] = p;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(o).slice(-60))));
  } catch {
    /* it still works for this visit */
  }
};
const dayOf = (n: number, from = new Date()) => { const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const daysTo = (by: string) => { const [y, m, d] = by.split("-").map(Number) as [number, number, number], n = new Date(); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); };
const when = (by: string) => { const n = daysTo(by); return n < 0 ? "the day has gone." : n === 0 ? "today." : n === 1 ? "by tomorrow." : `${n} days left.`; };

/* what the song has not got yet, in the order that finishes it soonest */
export function steps(s: Shape): Step[] {
  const out: Step[] = [], add = (id: string, ask: string, go: string, to: Go) => out.push({ id, ask, go, to }), marked = s.sections.filter((x) => x.marker != null), has = (n: string) => marked.some((x) => x.name?.startsWith(n));
  if (!s.lines) add("words", "write one line. it doesn't have to be the first one.", "go to the pad.", { sheet: "write", line: 0 });
  if (s.lines >= 4 && !marked.length) add("shape", "which part comes round again? put a chorus marker above it.", "go to the pad.", { sheet: "write" });
  const empty = marked.find((x) => !x.lines && !x.name?.startsWith("instrumental"));
  if (empty) add("empty-" + empty.name, `the ${empty.name} has no words yet. write it, or take it out.`, "go to it.", { sheet: "write", line: empty.start + 1 });
  if (has("verse") && !has("chorus")) add("chorus", "there's a verse and no chorus. does something come round again?", "go to the pad.", { sheet: "write" });
  if (has("chorus") && !has("verse")) add("verse", "there's a chorus and no verse. what leads into it?", "go to the pad.", { sheet: "write" });
  if (s.lines && !s.hasTrack) add("beat", "it's on the click. add your own beat, if you have one.", "add your beat.", { sheet: "track" });
  if (s.lines && !s.voiced) add("voice", "say it through once, rough. you'll hear what runs long.", "go to voice.", { sheet: "voice" });
  return out;
}
export function useCoach(id: number | null, shape: Shape, done: boolean) {
  const [, again] = useState(0), p = planOf(id), left = steps(shape), next = left.find((x) => !p?.skip.includes(x.id)) ?? null;
  return {
    can: id != null, by: p?.by ?? null, next: done ? null : next, done,
    late: !!p && daysTo(p.by) < 0,
    // one quiet line for the pad, only once you have picked a day
    line: p && !done ? `${when(p.by)} ${next ? next.ask : "read it through once. then call it finished."}` : "",
    set(n: number | null) { if (id != null) put(id, n == null ? null : { by: dayOf(n), skip: p?.skip ?? [] }); again((x) => x + 1); },
    skip() { if (id != null && next) put(id, { by: p?.by ?? dayOf(0), skip: [...(p?.skip ?? []), next.id] }); again((x) => x + 1); },
    look() { again((x) => x + 1); },
    left: p ? when(p.by) : "",
    is: (n: number) => p?.by === dayOf(n),
  };
}
export type Coach = ReturnType<typeof useCoach>;

export function CoachBox({ c, go, button, main }: { c: Coach; go: (to: Go) => void; button: (on: boolean) => string; main: string }) {
  if (c.done || !c.can) return null;
  return (
    <div className="app-coach flex flex-col gap-2 border border-[var(--text)] p-3">
      <h3 className="text-base">finish coach. {c.by ? `finish it. ${c.left}` : "finish it when?"}</h3>
      <div role="group" aria-label="finish it by" className="flex flex-wrap gap-2">
        {([[0, "today."], [6, "this week."], [13, "in two weeks."]] as const).map(([n, w]) => <button key={n} type="button" aria-pressed={c.is(n)} className={`${button(c.is(n))} min-h-11`} onClick={() => c.set(n)}>{w}</button>)}
        {c.by && <button type="button" className="min-h-11 px-2 text-sm text-[var(--dim)] underline underline-offset-4" onClick={() => c.set(null)}>no day.</button>}
      </div>
      {c.late && <p className="text-sm">that's fine. finish a smaller piece of it today, or pick another day.</p>}
      {c.by && (
        <>
          <p aria-live="polite" className="text-base">{c.next ? c.next.ask : "that's everything it needs. read it through once, then tap it's finished."}</p>
          {c.next && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={main} onClick={() => c.next && go(c.next.to)}>{c.next.go}</button>
              <button type="button" className={`${button(false)} min-h-11`} onClick={c.skip}>it's fine without.</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
