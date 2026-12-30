/* time the words: one tap a line, nothing else. the clock, the beat and the words belong to App.tsx: this only shows them and passes taps on */
export type TimedLine = { i: number; text: string; t: number | null };
export function TimeWords(p: {
  lines: TimedLine[]; next: number; on: boolean; beat: number; beats: number;
  why: "" | "no words" | "no beat" | "loading" | "loop" | "short"; say: string;
  tap(): void; top(): void; stop(): void; back(): void; goPad(): void; addBeat(): void; whole(): void;
}) {
  const small = "min-h-11 bg-[var(--soft)] px-3 py-2 text-sm disabled:opacity-35", done = p.lines.filter((l) => l.t != null).length, now = p.lines[p.next], then = p.lines[p.next + 1];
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
      <div className="min-h-[6rem]">
        <p data-now="" className="text-2xl leading-tight">{now ? now.text : "every line has a time."}</p>
        {then && <p className="pt-1 text-base text-[var(--dim)]">{then.text}</p>}
      </div>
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
      <div className="flex flex-wrap items-center gap-2">
        {p.on ? (
          <>
            <button type="button" className={small} disabled={p.next === 0} onClick={p.back}>back one.</button>
            <button type="button" className={small} onClick={p.stop}>stop.</button>
          </>
        ) : (
          <>
            {done > 0 && <button type="button" className={small} onClick={p.top}>do it again from the top.</button>}
            {done > 0 && <button type="button" className={small} onClick={p.goPad}>go to the pad.</button>}
          </>
        )}
      </div>
      <p className="text-sm text-[var(--dim)]">{done === p.lines.length ? "play the song on the pad and each line lights up as it comes. you can still change the words: the line keeps its time." : "tap on the first word of each line as you hear it."}</p>
    </div>
  );
}
