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
