/* The parts of rhyme. help that wait to be asked: words that rhyme,
   and the grid. Nothing here runs, or fetches, until a tap. */
import { useEffect, useRef, useState } from "react";
import { lookUp, lookUpAll, type Found, type Rhymes } from "./dictionary";
import { cleanWord, countWord, type LineRhyme } from "./rhyme";

const chip = (on: boolean) =>
  `min-h-11 border px-3 py-1.5 text-sm ${on ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--border)] text-[var(--text)]"}`;

export function RhymeSwitches({ list }: { list: [string, string, boolean, () => void][] }) {
  return (
    <div role="group" aria-label="what shows" className="flex flex-wrap gap-1.5">
      {list.map(([name, about, on, flip]) => (
        <button key={name} type="button" aria-pressed={on} title={about} className={chip(on)} onClick={flip}>
          {name} {on ? "on." : "off."}
        </button>
      ))}
    </div>
  );
}

export function Suggest({ word, put }: { word: string; put: (word: string) => void }) {
  const [found, setFound] = useState<Rhymes | null>(null);
  const [busy, setBusy] = useState(false);
  const [size, setSize] = useState(0);
  const turn = useRef(0);
  const ask = async () => {
    const mine = ++turn.current;
    setBusy(true);
    const f = await lookUp(word);
    if (mine !== turn.current) return;
    setFound(f);
    setBusy(false);
  };
  const fits = (x: Found) => size === 0 || (size === 3 ? x.syllables >= 3 : x.syllables === size);
  const row = (title: string, all: Found[], none: string) => {
    const list = all.filter(fits).slice(0, 40);
    return (
      <div>
        <h3 className="mb-1 text-sm text-[var(--brick-text)]">{title}</h3>
        {list.length === 0 ? (
          <p className="text-sm text-[var(--dim)]">{none}</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {list.map((x) => (
              <button
                key={x.word}
                type="button"
                aria-label={`${x.word}. ${x.syllables} ${x.syllables === 1 ? "syllable" : "syllables"}. put it where the cursor is.`}
                className="min-h-11 bg-[var(--soft)] px-2.5 py-1.5 text-base text-[var(--text)]"
                onClick={() => put(x.word)}
              >
                {x.word} <span className="text-xs text-[var(--dim)]">{x.syllables}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy || !cleanWord(word)} className="min-h-11 bg-[var(--text)] px-4 text-base text-[var(--bg)] disabled:opacity-40" onClick={() => void ask()}>
          {busy ? "looking." : "suggest."}
        </button>
        <p className="min-w-0 flex-1 text-sm text-[var(--dim)]">
          {found ? "your words aren't sent anywhere." : "looks it up in the rhyming dictionary. needs the internet the first time. your words aren't sent anywhere."}
        </p>
      </div>
      {found && (
        <>
          <p role="status" className="text-sm">
            {`for '${found.word}'. `}
            {found.from === "offline"
              ? "couldn't reach the dictionary, so these are from the short list kept in draft. writing needs no signal."
              : found.from === "spelling"
                ? "it isn't in the dictionary, so these are a guess from how it's spelt."
                : "tap one and it goes in where the cursor is."}
          </p>
          <div role="group" aria-label="how many syllables" className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm text-[var(--dim)]">syllables.</span>
            {([[0, "any."], [1, "1."], [2, "2."], [3, "3+."]] as const).map(([n, label]) => (
              <button key={n} type="button" aria-pressed={size === n} className={chip(size === n)} onClick={() => setSize(n)}>
                {label}
              </button>
            ))}
          </div>
          {row("perfect.", found.perfect, size ? "none that long." : "none. a near one can still land.")}
          {row("near.", found.near, size ? "none that long." : "none.")}
        </>
      )}
    </div>
  );
}

/* one tap from the pad: the word you highlighted, or the one you're on, and what rhymes with it.
   presses here leave the line you're on alone, so the highlight and the keyboard stay */
type Several = { whole: Found[]; each: { word: string; list: Found[] }[] };
export function QuickRhyme({ word, parts, whole, swap, put, more, close }: { word: string; parts?: string[]; whole: boolean; swap: boolean; put: (word: string, part?: number) => void; more: () => void; close: () => void }) {
  const [found, setFound] = useState<{ word: string; one?: Rhymes; all?: Several } | null>(null);
  const many = Boolean(parts) || whole;
  useEffect(() => {
    let on = true;
    setFound((f) => (f?.word === word ? f : null));
    void (many ? lookUpAll(word).then((all) => ({ word, all })) : lookUp(word).then((one) => ({ word, one }))).then((f) => on && setFound(f));
    return () => {
      on = false;
    };
  }, [word, many]);
  const one = found?.one, all = found?.all;
  const link = "min-h-11 shrink-0 px-2 text-sm underline underline-offset-4";
  const row = (title: string, list: Found[], part?: number) =>
    list.length > 0 && (
      <div key={title + (part ?? "")} role="group" aria-label={title} className="flex flex-wrap items-center gap-1.5">
        <span className="text-sm text-[var(--brick-text)]">{title}</span>
        {list.slice(0, 40).map((x) => (
          <button key={x.word} type="button" aria-label={`${x.word}. ${swap ? `swap it for ${part == null ? word : parts?.[part]}` : "put it where the cursor is"}`} className="min-h-11 min-w-11 bg-[var(--soft)] px-2.5 text-base" onClick={() => put(x.word, part)}>
            {x.word}
          </button>
        ))}
      </div>
    );
  return (
    <section aria-label="words that rhyme" className="app-quick max-h-[45%] min-h-0 shrink-0 overflow-y-auto border-t border-[var(--text)] bg-[var(--bg)]" onMouseDown={(e) => e.preventDefault()}>
      <div className="mx-auto flex w-full app-inner max-w-3xl flex-col gap-2 px-3 pb-2 sm:px-4">
        <div className="sticky top-0 flex items-center gap-1 bg-[var(--bg)]">
          <p role="status" className="min-w-0 flex-1 truncate text-base">{found ? "rhymes with" : "looking up"} '{word}'.</p>
          <button type="button" aria-label="more. syllables, scheme and the grid" className={link} onClick={more}>more.</button>
          <button type="button" aria-label="close the rhymes" className={link} onClick={close}>close.</button>
        </div>
        {one && (
          <>
            {row("perfect.", one.perfect)}
            {row("near.", one.near)}
            {!one.perfect.length && !one.near.length && <p className="text-sm">nothing found. more. has a box to try another word.</p>}
            <p className="text-sm text-[var(--dim)]">
              {swap ? `tap one to swap it for '${word}'. highlight a few words to rhyme them together. ` : "tap one and it goes in where the cursor is. tap another of your words to rhyme that. "}
              {one.from === "offline" ? "couldn't reach the dictionary, so these are from the short list kept in draft." : one.from === "spelling" ? "it isn't in the dictionary, so these are a guess from how it's spelt." : ""}
            </p>
          </>
        )}
        {all && (
          <>
            {row("the whole sound.", all.whole)}
            {!all.whole.length && <p className="text-sm">no one word has that whole sound. build it from these.</p>}
            {parts && all.each.map((x, i) => row(`${x.word}.`, x.list, i))}
            <p className="text-sm text-[var(--dim)]">{all.whole.length ? "the whole sound: one word for all of them, matched by its vowels, closest first. " : ""}{parts ? "under each word: swaps that word only." : ""}</p>
          </>
        )}
      </div>
    </section>
  );
}

/* the section laid out a syllable to a box, so long lines and short ones show */
export function RhymeGrid({ rows, at, go }: { rows: { index: number; text: string; rhyme?: LineRhyme }[]; at: number; go: (index: number) => void }) {
  const cut = rows.map((r) => ({ ...r, words: r.text.split(/\s+/).filter((w) => cleanWord(w)).map((w) => [w, countWord(w)] as const) }));
  const most = Math.max(1, ...cut.map((r) => r.words.reduce((n, w) => n + w[1], 0)));
  if (!rows.length) return <p className="text-sm text-[var(--dim)]">write a line and the grid fills in.</p>;
  return (
    <div role="region" aria-label="the grid. a box for each syllable" tabIndex={0} className="app-grid overflow-x-auto">
      {cut.map((r) => {
        const n = r.words.reduce((a, w) => a + w[1], 0);
        return (
          <button
            key={r.index}
            type="button"
            aria-current={r.index === at ? "true" : undefined}
            aria-label={`line ${r.index + 1}. ${r.text.trim()}. ${n} ${n === 1 ? "syllable" : "syllables"}${r.rhyme ? `. ${r.rhyme.familySize > 1 ? "rhyme" : "no rhyme yet,"} ${r.rhyme.letter}` : ""}`}
            className="app-grid-row"
            onClick={() => go(r.index)}
          >
            <span className="app-grid-no">{n}</span>
            <span className="app-grid-line" style={{ gridTemplateColumns: `repeat(${most}, minmax(2.6rem, 1fr))` }}>
              {r.words.map(([w, c], i) => (
                <span key={i} className={`app-grid-word ${i === r.words.length - 1 && r.rhyme && r.rhyme.familySize > 1 ? "app-grid-end" : ""}`} style={{ gridColumn: `span ${c}` }}>
                  {w}
                </span>
              ))}
            </span>
            <span className="app-grid-no">{r.rhyme?.letter ?? ""}</span>
          </button>
        );
      })}
    </div>
  );
}
