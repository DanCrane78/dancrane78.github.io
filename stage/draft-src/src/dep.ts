/* draft. in dep.: the bridge to dep.'s own store (IndexedDB "dc-stage").
   Reads songs and their backing tracks so a draft can open on a song
   with nothing to add, and puts a draft's words on a song only after a
   look at what changes and an explicit yes. Before it writes, the
   song's words as they were are kept here, and can be put back.
   It changes a song's words and nothing else: never its track, timing
   of the track, sections, tempo, sets or settings. A line that is the
   same as one the song already has keeps its tapped time and word
   times; a new or changed line goes on untimed, for tapping in dep. */

import { store } from "./localApi";

export type DepLine = { t: number | null; x: string; w: string; wt: number[] | null };
export type DepSong = {
  id: string;
  name: string;
  bpm?: number;
  off?: number;
  ts?: string;
  dur?: number;
  demo?: boolean;
  lines?: DepLine[];
  sections?: { t: number; n: string }[];
  [k: string]: unknown;
};

let depDb: Promise<IDBDatabase | null> | null = null;
function openDep(): Promise<IDBDatabase | null> {
  if (depDb) return depDb;
  depDb = new Promise((resolve) => {
    try {
      const r = indexedDB.open("dc-stage", 1);
      // exactly dep.'s own store setup, only for a device that never ran dep.
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains("songs")) d.createObjectStore("songs", { keyPath: "id" });
        if (!d.objectStoreNames.contains("audio")) d.createObjectStore("audio");
        if (!d.objectStoreNames.contains("sets")) d.createObjectStore("sets", { keyPath: "id" });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(null);
      r.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return depDb;
}

function get<T>(name: string, key: IDBValidKey | null, all = false): Promise<T | null> {
  return openDep().then(
    (d) =>
      new Promise((resolve) => {
        if (!d || !d.objectStoreNames.contains(name)) return resolve(null);
        try {
          const s = d.transaction(name).objectStore(name);
          const r = all ? s.getAll() : s.get(key as IDBValidKey);
          r.onsuccess = () => resolve((r.result as T) ?? null);
          r.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      }),
  );
}

export async function depSongs(): Promise<DepSong[]> {
  const all = (await get<DepSong[]>("songs", null, true)) ?? [];
  return all.filter((s) => s && s.id).sort((a, b) => String(a.name).localeCompare(String(b.name)));
}
export const depSong = (id: string) => get<DepSong>("songs", id);
/** the song's backing track, exactly the file dep. plays */
export const depAudio = (id: string) => get<ArrayBuffer>("audio", id);

/* ---------- words: dep.'s lines <-> the pad ---------- */

// who says it, as dep. reads it: 1: 2: 1+2:
const WHO = /^\s*(1\s*[+&]\s*2|12|ab|both|1|2|a|b)\s*[:>](?!\d)\s*/i;
const whoOf = (m: string) => {
  m = m.toLowerCase().replace(/\s/g, "");
  return m === "1" || m === "a" ? "a" : m === "2" || m === "b" ? "b" : "ab";
};
const WL: Record<string, string> = { a: "1", b: "2", ab: "1+2" };

/* A pad line in brackets on its own is a section marker when it names a
   section ([verse], [chorus 8 bars], [instrumental 4 bars]). A bracketed
   line that names no section, like [breath] or [hands up], is one of
   dep.'s stage notes, so it goes on the song as a line. */
const SECTION_WORDS =
  /^(verse|chorus|bridge|instrumental|intro|outro|pre|pre-chorus|prechorus|hook|refrain|break|breakdown|middle|middle-8|drop|interlude|solo|tag|coda|ending|end|post|post-chorus|part|section|opening)\b/i;
export function isSectionMarker(line: string): boolean {
  const m = line.trim().match(/^\[\s*(.+?)\s*\]$/);
  if (!m) return false;
  return SECTION_WORDS.test(m[1] ?? "") || /\d+\s*bars?$/i.test(m[1] ?? "");
}

/** a dep. song's words as a pad: who-says-it kept, a gap as a blank line,
    each of its sections as a marker before the first line said in it */
export function bodyFromSong(sg: DepSong): string {
  const lines = (sg.lines ?? []).filter(Boolean);
  const secs = (sg.sections ?? []).filter((s) => s && Number.isFinite(s.t)).slice().sort((a, b) => a.t - b.t);
  const out: string[] = [];
  let si = 0;
  for (const l of lines) {
    const x = String(l.x ?? "").trim();
    if (l.t != null) {
      let name = "";
      while (si < secs.length && (secs[si]?.t ?? 0) <= l.t + 1e-3) {
        name = String(secs[si]?.n ?? "").trim().toLowerCase();
        si++;
      }
      if (name && x) {
        if (out.length && out[out.length - 1] !== "") out.push("");
        out.push(`[${name}]`);
      }
    }
    if (!x) {
      if (out.length && out[out.length - 1] !== "") out.push("");
      continue;
    }
    out.push((l.w && WL[l.w] ? WL[l.w] + ": " : "") + x);
  }
  while (out.length && out[out.length - 1] === "") out.pop();
  return out.join("\n");
}

const nWords = (x: string) =>
  x.replace(/\[[^\]]*\]/g, " ").split(/\s+/).filter(Boolean).length;

export type WordsPlan = {
  lines: DepLine[];
  kept: number;
  fresh: number;
  gone: string[];
  added: string[];
  same: boolean;
};

/** the pad into dep.'s lines, matched against the song's lines now */
export function planWords(body: string, old: DepLine[]): WordsPlan {
  const pool = (old ?? []).filter((l) => l && l.x).map((l) => ({ l, used: false }));
  const out: DepLine[] = [];
  let kept = 0;
  let fresh = 0;
  const added: string[] = [];
  for (const raw of body.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) {
      if (out.length && out[out.length - 1]?.x !== "") out.push({ t: null, x: "", w: "", wt: null });
      continue;
    }
    if (isSectionMarker(line)) continue;
    const m = line.match(WHO);
    const w = m ? whoOf(m[1] ?? "") : "";
    const x = (m ? line.slice(m[0].length) : line).replace(/\s+/g, " ").trim();
    if (!x) continue;
    const hit = pool.find((p) => !p.used && p.l.x === x && (p.l.w || "") === w);
    if (hit) {
      hit.used = true;
      kept++;
      out.push({
        t: hit.l.t ?? null,
        x,
        w,
        wt: hit.l.wt && hit.l.wt.length === nWords(x) ? hit.l.wt.slice() : null,
      });
    } else {
      fresh++;
      added.push((w ? WL[w] + ": " : "") + x);
      out.push({ t: null, x, w, wt: null });
    }
  }
  while (out.length && out[out.length - 1]?.x === "") out.pop();
  // a gap keeps a time only between two timed lines; dep. reads an untimed gap fine
  const gone = pool.filter((p) => !p.used).map((p) => (p.l.w ? WL[p.l.w] + ": " : "") + p.l.x);
  const said = (ls: DepLine[]) => {
    const t = ls.filter(Boolean).map((l) => [String(l.x ?? ""), l.x ? l.w || "" : ""]);
    while (t.length && t[0]?.[0] === "") t.shift();
    while (t.length && t[t.length - 1]?.[0] === "") t.pop();
    return JSON.stringify(t.filter((v, i, a) => v[0] !== "" || a[i - 1]?.[0] !== ""));
  };
  const same = said(out) === said(old ?? []);
  return { lines: out, kept, fresh, gone, added, same };
}

/* ---------- putting words on a song, and taking them back ---------- */

export type Backup = { k?: number; id: string; name: string; at: number; lines: DepLine[]; put: DepLine[] };

function tell(id: string) {
  // dep. is listening on both: an open dep. tab updates the song, or
  // waits while that song is playing on stage
  try {
    const bc = new BroadcastChannel("dc-stage");
    bc.postMessage({ t: "draft-words", id });
    bc.close();
  } catch {
    /* the storage event below still tells it */
  }
  try {
    localStorage.setItem("dep-draft-sent", JSON.stringify({ id, at: Date.now() }));
  } catch {
    /* dep. reads the store when it next opens */
  }
}

async function writeLines(id: string, lines: DepLine[]): Promise<DepSong> {
  const d = await openDep();
  if (!d) throw new Error("dep.'s store won't open here.");
  return new Promise((resolve, reject) => {
    const t = d.transaction("songs", "readwrite");
    const s = t.objectStore("songs");
    let saved: DepSong | null = null;
    const r = s.get(id);
    r.onsuccess = () => {
      const fresh = r.result as DepSong | undefined;
      if (!fresh) return reject(new Error("that song isn't in dep. any more."));
      // only the words change
      saved = { ...fresh, lines, draftAt: Date.now() };
      s.put(saved);
    };
    t.oncomplete = () => (saved ? resolve(saved) : reject(new Error("couldn't save.")));
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

/** put the words on the song: keeps what it had first, so it can go back */
export async function putWords(id: string, body: string): Promise<{ song: DepSong; plan: WordsPlan }> {
  const sg = await depSong(id);
  if (!sg) throw new Error("that song isn't in dep. any more.");
  const before = (sg.lines ?? []).map((l) => ({ ...l }));
  const plan = planWords(body, before);
  await store("sent", "readwrite", (s) =>
    s.add({ id, name: sg.name, at: Date.now(), lines: before, put: plan.lines } satisfies Backup),
  );
  const song = await writeLines(id, plan.lines);
  tell(id);
  return { song, plan };
}

export async function lastBackup(id: string): Promise<Backup | null> {
  try {
    const all = await store("sent", "readonly", (s) => s.getAll() as IDBRequest<Backup[]>);
    return all.filter((b) => b.id === id).sort((a, b) => b.at - a.at)[0] ?? null;
  } catch {
    return null;
  }
}

/** put back the words the song had before the last put */
export async function putBack(b: Backup): Promise<DepSong> {
  const song = await writeLines(b.id, b.lines);
  try {
    if (b.k != null) await store("sent", "readwrite", (s) => s.delete(b.k as number));
  } catch {
    /* the words are back either way */
  }
  tell(b.id);
  return song;
}

/** has the song's words changed since draft. put them there? */
export async function changedSince(b: Backup): Promise<boolean> {
  const sg = await depSong(b.id);
  return JSON.stringify((sg?.lines ?? []).map((l) => [l.x, l.w, l.t])) !==
    JSON.stringify(b.put.map((l) => [l.x, l.w, l.t]));
}

/** the earlier draft. page kept a draft's own track here */
export async function oldTrack(oldId: string, open: () => Promise<IDBDatabase | null>): Promise<ArrayBuffer | null> {
  const d = await open();
  if (!d) return null;
  try {
    if (!d.objectStoreNames.contains("tracks")) return null;
    return await new Promise((resolve) => {
      const r = d.transaction("tracks").objectStore("tracks").get(oldId);
      r.onsuccess = () => resolve((r.result as ArrayBuffer) ?? null);
      r.onerror = () => resolve(null);
    });
  } finally {
    d.close();
  }
}

export function depNight(): boolean | null {
  try {
    const s = JSON.parse(localStorage.getItem("dc-stage") || "null") as { night?: boolean } | null;
    return s && typeof s.night === "boolean" ? s.night : null;
  } catch {
    return null;
  }
}
