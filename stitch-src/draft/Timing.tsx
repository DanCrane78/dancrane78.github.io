import { useEffect, useRef } from "react";
/* time the words: tap along, or tap any line to give it this moment. the clock, the beat and the words belong to App.tsx: this only shows them and passes taps on */
export type TimedLine = { i: number; text: string; t: number | null };
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
export function TimeWords(p: {
  lines: TimedLine[]; next: number; on: boolean; going: boolean; beat: number; beats: number;
  why: "" | "no words" | "no beat" | "loading" | "loop" | "short"; say: string;
  tap(): void; top(): void; stop(): void; mark(): void; pick(k: number): void; undo: (() => void) | null; clear(): void; shown: boolean; show(): void; goPad(): void; addBeat(): void; whole(): void;
}) {
  const small = "min-h-11 bg-[var(--soft)] px-3 py-2 text-sm disabled:opacity-35", done = p.lines.filter((l) => l.t != null).length, now = p.lines[p.next];
  // the line that's next stays in the middle of the list, and the page itself never moves
  const list = useRef<HTMLOListElement | null>(null);
  useEffect(() => {
    const box = list.current, el = box?.children[Math.min(p.next, p.lines.length - 1)] as HTMLElement | undefined;
    if (box && el) box.scrollTop = el.offsetTop - box.offsetTop - (box.clientHeight - el.offsetHeight) / 2;
  }, [p.next, p.lines.length, p.why]);
  if (p.why)
    return (
      <div className="flex flex-col items-start gap-3">
        <h2 className="text-base">time the words.</h2>
        <p className="text-base">
          {{ "no words": "write a line first, then come back and tap along.", "no beat": "add your beat first, so there is something to tap along to.", loading: "the beat is still loading. a moment.", loop: "you're writing to a loop. times need the whole beat, from its start to its end.", short: "this beat is shorter than the song, so it goes round. gig it with dep. makes one long track of it, and you can tap the words there." }[p.why]}
        </p>
        {p.why === "no words" && <button type="button" className={small} onClick={p.goPad}>go to the pad.</button>}
        {p.why === "no beat" && <button type="button" className={small} onClick={p.addBeat}>add your beat.</button>}
        {p.why === "loop" && <button type="button" className={small} onClick={p.whole}>use the whole beat.</button>}
      </div>
    );
  return (
    <div className="app-time flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-base">time the words.</h2>
        <p aria-live="polite" className="text-sm text-[var(--dim)]">{p.say || `${done} of ${p.lines.length} ${p.lines.length === 1 ? "line" : "lines"} timed.`}</p>
      </div>
      <div aria-hidden="true" className="flex h-4 items-center gap-1">
        {Array.from({ length: p.beats }, (_, k) => <i key={k} className={`flex-1 ${p.on && k === p.beat ? "h-4 bg-[var(--brick)]" : "h-2 bg-[var(--border)]"}`} />)}
      </div>
      <ol ref={list} aria-label="your lines. tap one to time it" className="app-time-list">
        {p.lines.map((l, k) => (
          <li key={l.i}>
            <button type="button" aria-current={k === p.next || undefined} onPointerDown={p.mark} onClick={() => p.pick(k)}>
              <span data-now={k === p.next ? "" : undefined}>{l.text}</span>
              {" "}<span aria-label={l.t == null ? "no time yet" : undefined} role={l.t == null ? "img" : undefined} className="app-time-at">{l.t == null ? "–" : clock(l.t)}</span>
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        data-tap=""
        className="min-h-28 w-full touch-none select-none bg-[var(--text)] text-3xl text-[var(--bg)]"
        onPointerDown={(e) => { if (e.button === 0) p.tap(); }}
        onKeyDown={(e) => { if (e.key !== " " && e.key !== "Enter") return; e.preventDefault(); if (!e.repeat) p.tap(); }}
        onKeyUp={(e) => { if (e.key === " ") e.preventDefault(); }}
        /* a screen reader or a spoken command presses without a finger or a key */
        onClick={(e) => { if (e.detail === 0) p.tap(); }}
      >
        {p.on ? "tap." : now ? "start." : "play it back."}
      </button>
      <div className="app-cells">
        <button type="button" disabled={!p.undo} onClick={() => p.undo?.()}>undo.</button>
        {p.on ? <button type="button" onClick={p.stop}>stop.</button> : <button type="button" onClick={p.goPad}>go to the pad.</button>}
      </div>
      <p className="text-sm text-[var(--dim)]">{p.on ? "tap. on the first word of each line. or tap any line above to give it this moment." : p.going ? "tap any line above to give it this moment." : "tap any line above to start just before it. the times go to dep. with the song."}</p>
      {!p.on && done > 0 && (
        <div className="app-cells app-time-more">
          <button type="button" aria-pressed={p.shown} onClick={p.show}>times {p.shown ? "on." : "off."}</button>
          <button type="button" onClick={p.top}>do it again from the top.</button>
          <button type="button" onClick={p.clear}>clear all times.</button>
        </div>
      )}
      {!p.on && done > 0 && !p.shown && <p className="text-sm text-[var(--dim)]">off: the pad doesn't show them or light up. they're still kept, and still go to dep.</p>}
    </div>
  );
}
