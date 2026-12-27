/* The rhyming dictionary behind "suggest.": one file on this same
   site (draft/rhymes.txt, made by stitch-src/rhymes.js), fetched the
   first time someone asks and never before. The word is looked up
   here, on the device: no other company, no key, and not even the
   word is sent. */
import { cleanWord, countWord, findRhymes } from "./rhyme";

export type Found = { word: string; syllables: number; rare: boolean };
export type Rhymes = { word: string; perfect: Found[]; near: Found[]; from: "dictionary" | "spelling" | "offline" };
type Entry = Found & { lead: string };
type Book = { rows: Map<string, Entry[]>; of: Map<string, string[]> };

let book: Promise<Book> | null = null;
function open(): Promise<Book> {
  return (book ??= (async () => {
    const stop = new AbortController();
    const slow = setTimeout(() => stop.abort(), 20000);
    try {
      const r = await fetch("/draft/rhymes.txt", { signal: stop.signal });
      const text = r.ok ? await r.text() : "";
      if (!text.includes("\t")) throw new Error("no dictionary");
      const rows = new Map<string, Entry[]>(), of = new Map<string, string[]>();
      for (const line of text.split("\n")) {
        const [key, words] = line.split("\t");
        if (!key || !words) continue;
        rows.set(key, words.split(" ").map((x) => {
          const [word = "", n, l = ""] = x.split(":");
          const at = of.get(word);
          if (at) at.push(key); else of.set(word, [key]);
          return { word, syllables: Number(n), lead: l.replace("+", ""), rare: l.endsWith("+") };
        }));
      }
      return { rows, of };
    } finally {
      clearTimeout(slow);
    }
  })().catch((e) => {
    book = null; // asked again next time
    throw e;
  }));
}

const plain = (w: string) => w.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z']/g, "");
const VOWEL = /^[AEIOU]/;
// consonants a singer can blur: the same family, or one with its voice on
const KIN: Record<string, string> = {
  P: "p", T: "p", K: "p", B: "b", D: "b", G: "b", M: "m", N: "m", NG: "m",
  F: "f", TH: "f", S: "f", SH: "f", CH: "f", V: "v", DH: "v", Z: "v", ZH: "v", JH: "v", L: "l", R: "l",
};
const loose = (key: string) => key.split(" ").map((p) => (VOWEL.test(p) ? p : KIN[p] ?? p)).join(" ");
const nearly = (a: string, b: string) => {
  if (a === b) return 0;
  if (loose(a) === loose(b)) return 3;
  // one consonant more or less at the end: rain, rains
  if (a.startsWith(`${b} `) || b.startsWith(`${a} `)) {
    const more = (a.length > b.length ? a.slice(b.length) : b.slice(a.length)).trim().split(" ");
    if (more.length === 1 && !VOWEL.test(more[0]!)) return 2;
  }
  // the same vowels in the same order: assonance
  const v = (k: string) => k.split(" ").filter((p) => VOWEL.test(p)).join(" ");
  return v(a) === v(b) && a.split(" ").length === b.split(" ").length ? 1 : 0;
};

/* only ever called from a tap on suggest. */
export async function lookUp(raw: string): Promise<Rhymes> {
  const word = plain(raw);
  const bank = (from: Rhymes["from"]): Rhymes => {
    const f = findRhymes(word, 0), add = (x: { word: string; syllables: number }) => ({ ...x, rare: false });
    return { word, perfect: f.perfect.map(add), near: f.near.map(add), from };
  };
  let b: Book;
  try {
    b = await open();
  } catch {
    return bank("offline");
  }
  const keys = b.of.get(word) ?? b.of.get(cleanWord(word));
  if (!keys) return bank("spelling");
  const want = b.rows.get(keys[0]!)?.find((e) => e.word === word)?.syllables ?? countWord(word);
  const sort = (a: Entry, z: Entry) => Number(a.rare) - Number(z.rare) || Math.abs(a.syllables - want) - Math.abs(z.syllables - want);
  const seen = new Set([word]), take = (from: Entry[], most: number) => {
    const out: Found[] = [];
    for (const e of from) {
      if (seen.has(e.word)) continue;
      seen.add(e.word);
      out.push({ word: e.word, syllables: e.syllables, rare: e.rare });
      if (out.length >= most) break;
    }
    return out;
  };
  const perfect = take(keys.flatMap((k) => {
    const row = b.rows.get(k) ?? [], me = row.find((e) => e.word === word);
    // night and knight are one sound, not a rhyme
    return row.filter((e) => !(me && e.syllables === 1 && me.syllables === 1 && e.lead === me.lead));
  }).sort(sort), 120);
  const close: { e: Entry; s: number }[] = [];
  for (const [k, row] of b.rows) {
    const s = Math.max(...keys.map((x) => (keys.includes(k) ? 0 : nearly(x, k))));
    if (s) for (const e of row) if (!e.rare) close.push({ e, s });
  }
  const near = take(close.sort((a, z) => z.s - a.s || sort(a.e, z.e)).map((x) => x.e), 90);
  return { word, perfect, near, from: "dictionary" };
}

/* several words at once. "late at night" is one sound, so: single words with the same vowels in the same order, then rhymes for each word by itself.
   only what is in the dictionary is offered. it never writes a phrase */
const WEAK: Record<string, string> = { AH: "~", IH: "~", ER: "~" };
type Beat = { v: string; after: string[] };
function beats(sound: string[]): Beat[] {
  const out: Beat[] = [];
  for (const p of sound) VOWEL.test(p) || p === "?" ? out.push({ v: p, after: [] }) : out[out.length - 1]?.after.push(p);
  return out;
}
function fit(a: Beat[], b: Beat[]): number {
  if (a.length !== b.length) return 0;
  let s = 1;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] as Beat, y = b[i] as Beat;
    // the first is the one that's leaned on, so it has to be the same. after it, the weak ones sound alike
    if (x.v !== y.v && x.v !== "?" && !(i > 0 && WEAK[x.v] && WEAK[y.v])) return 0;
    if (x.v === y.v) s += 1;
    const p = x.after.join(" "), q = y.after.join(" ");
    s += p === q ? 3 : loose(p) === loose(q) ? 2 : 0;
  }
  return s;
}
export async function lookUpAll(phrase: string): Promise<{ whole: Found[]; each: { word: string; list: Found[] }[] }> {
  const words = phrase.match(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu) ?? [];
  const each: { word: string; list: Found[] }[] = [];
  for (const w of words) {
    const f = await lookUp(w);
    each.push({ word: w, list: [...f.perfect.slice(0, 18), ...f.near].slice(0, 24) });
  }
  let b: Book;
  try {
    b = await open();
  } catch {
    return { whole: [], each };
  }
  const said = words.map((w) => {
    const p = plain(w), key = b.of.get(p)?.[0], e = key && b.rows.get(key)?.find((x) => x.word === p);
    if (!key || !e) return null;
    const own = key.split(" ");
    return { key: own, full: [...Array<string>(Math.max(0, e.syllables - beats(own).length)).fill("?"), ...(e.lead && !VOWEL.test(e.lead) ? [e.lead] : []), ...own] };
  });
  const mine = new Set(words.map(plain)), best = new Map<string, { e: Entry; s: number }>();
  // the most of it first: from the first word on, then from the second
  for (let i = 0; i < said.length; i++) {
    const rest = said.slice(i);
    if (rest.some((x) => !x)) continue;
    const want = beats([...(rest[0]?.key ?? []), ...rest.slice(1).flatMap((x) => x?.full ?? [])]);
    if (want.length < 2) continue;
    for (const [k, row] of b.rows) {
      const s = fit(want, beats(k.split(" ")));
      if (s) for (const e of row) if (!mine.has(e.word) && !best.has(e.word)) best.set(e.word, { e, s: s + want.length * 100 - (e.rare ? 4 : 0) });
    }
  }
  const whole = [...best.values()].sort((a, z) => z.s - a.s).slice(0, 14).map(({ e }) => ({ word: e.word, syllables: e.syllables, rare: e.rare }));
  return { whole, each };
}
