/* draft. in dep.: the local stand-in for the prototype's three server
   actions (server/src/actions.ts: listDrafts, saveDraft, deleteDraft).
   Same request and response shapes, so App.tsx calls it exactly as it
   called the server. Everything stays on this device: IndexedDB
   "dep-draft-pad", or localStorage if IndexedDB will not open. Nothing
   is uploaded, there is no account.

   Each draft also carries `extra`: the loop, first beat, snap, the name
   of the instrumental it was written to and, where it came from dep.,
   the song's id. The instrumental file itself is never stored here: a
   dep. song's own track is read from dep.'s store, and a file added by
   hand may need adding again. */

export type DraftExtra = {
  loopWhole?: boolean;
  loopStart?: number;
  loopEnd?: number;
  beatOffset?: number;
  snapMode?: "off" | "beat" | "bar";
  trackName?: string;
  trackDur?: number;
  /** where the loaded track came from: a dep. song, the earlier page, or a file added by hand */
  trackFrom?: "song" | "old" | "file";
  /** dep. song id: the draft opens with that song's own backing track. */
  song?: string | null;
  /** a draft carried over from the earlier draft. page, and its track. */
  oldId?: string | null;
};

export type Draft = {
  id: number;
  title: string;
  body: string;
  tempo: number;
  loopBars: number;
  beatsPerBar: number;
  updatedAt: string;
  extra: DraftExtra;
};

type SaveArgs = {
  id: number | null;
  title: string;
  body: string;
  tempo: number;
  loopBars: number;
  beatsPerBar: number;
  extra?: DraftExtra;
};

const DB_NAME = "dep-draft-pad";
const LS_KEY = "dep-draft-pad";
const MIGRATED = "dep-draft-pad-carried";

let dbp: Promise<IDBDatabase | null> | null = null;
function openDb(): Promise<IDBDatabase | null> {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    try {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains("drafts"))
          d.createObjectStore("drafts", { keyPath: "id", autoIncrement: true });
        if (!d.objectStoreNames.contains("sent"))
          d.createObjectStore("sent", { keyPath: "k", autoIncrement: true });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(null);
      r.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbp;
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export async function store<T>(
  name: "drafts" | "sent",
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const d = await openDb();
  if (!d) throw new Error("no indexeddb");
  return req(fn(d.transaction(name, mode).objectStore(name)));
}

/* localStorage fallback, same records */
function lsAll(): Draft[] {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "[]") as Draft[];
  } catch {
    return [];
  }
}
function lsPut(all: Draft[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(all));
}

async function allDrafts(): Promise<Draft[]> {
  const d = await openDb();
  if (!d) return lsAll();
  return store("drafts", "readonly", (s) => s.getAll() as IDBRequest<Draft[]>);
}

async function putDraft(draft: Omit<Draft, "id"> & { id?: number }): Promise<Draft> {
  const d = await openDb();
  if (!d) {
    const all = lsAll();
    const id = draft.id ?? Math.max(0, ...all.map((x) => x.id)) + 1;
    const row = { ...draft, id } as Draft;
    lsPut([...all.filter((x) => x.id !== id), row]);
    return row;
  }
  const rec = { ...draft };
  if (rec.id == null) delete rec.id;
  const id = await store("drafts", "readwrite", (s) => s.put(rec) as IDBRequest<number>);
  return { ...draft, id } as Draft;
}

function clampInt(v: unknown, lo: number, hi: number, dflt: number): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
}

/* ---------- carrying over drafts from the earlier draft. page ----------
   That page kept drafts in IndexedDB "dep-draft" as lines with versions.
   Each one is copied once into a pad draft: the words of each line as
   chosen, with who-says-it, its tempo, first beat and loop. The old
   store is read and never written or deleted, so every version stays
   where it was. */
type OldLine = { vs?: string[]; cur?: number; w?: string };
type OldDraft = {
  id: string;
  name?: string;
  updated?: number;
  bpm?: number;
  off?: number;
  beats?: number;
  sections?: { t: number; n: string }[];
  lines?: OldLine[];
  loop?: { on?: boolean; a?: number; b?: number };
  src?: { kind: string; id?: string; name?: string } | null;
};
const WL: Record<string, string> = { a: "1", b: "2", ab: "1+2" };

export function openOldDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const r = indexedDB.open("dep-draft", 1);
      // same store setup dep. itself uses here, so opening it here
      // on a device that never had it changes nothing that matters
      r.onupgradeneeded = () => {
        const x = r.result;
        if (!x.objectStoreNames.contains("drafts")) x.createObjectStore("drafts", { keyPath: "id" });
        if (!x.objectStoreNames.contains("tracks")) x.createObjectStore("tracks");
        if (!x.objectStoreNames.contains("sent"))
          x.createObjectStore("sent", { keyPath: "k", autoIncrement: true });
        if (!x.objectStoreNames.contains("handoff")) x.createObjectStore("handoff", { keyPath: "id" });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(null);
      r.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function oldBody(d: OldDraft): string {
  const out: string[] = [];
  for (const l of d.lines ?? []) {
    const vs = Array.isArray(l.vs) ? l.vs : [""];
    const x = String(vs[Math.min(Math.max(0, l.cur ?? 0), vs.length - 1)] ?? "").trim();
    if (!x) {
      if (out.length && out[out.length - 1] !== "") out.push("");
      continue;
    }
    out.push((l.w && WL[l.w] ? WL[l.w] + ": " : "") + x);
  }
  while (out.length && out[out.length - 1] === "") out.pop();
  return out.join("\n");
}

async function carryOver(): Promise<void> {
  try {
    if (localStorage.getItem(MIGRATED)) return;
  } catch {
    return;
  }
  const old = await openOldDb();
  if (!old) return;
  try {
    if (!old.objectStoreNames.contains("drafts")) return;
    const rows = await req(old.transaction("drafts").objectStore("drafts").getAll() as IDBRequest<OldDraft[]>);
    const have = new Set((await allDrafts()).map((d) => d.extra?.oldId).filter(Boolean));
    for (const o of rows) {
      if (!o || !o.id || have.has(o.id)) continue;
      const body = oldBody(o);
      if (!body.trim() && !(o.src && o.src.kind === "dep")) continue;
      const bpm = clampInt(o.bpm, 40, 240, 90);
      const beats = clampInt(o.beats, 2, 6, 4);
      const bar = (beats * 60) / bpm;
      const off = Number(o.off) >= 0 ? Number(o.off) : 0;
      const lp = o.loop ?? {};
      const a = Math.max(1, lp.a ?? 1);
      const b = Math.max(a, lp.b ?? a);
      await putDraft({
        title: String(o.name ?? "").slice(0, 120),
        body: body.slice(0, 50000),
        tempo: bpm,
        loopBars: clampInt(b - a + 1, 1, 16, 4),
        beatsPerBar: beats,
        updatedAt: new Date(o.updated || Date.now()).toISOString(),
        extra: {
          loopWhole: !lp.on,
          loopStart: off + (a - 1) * bar,
          loopEnd: off + b * bar,
          beatOffset: off,
          snapMode: "bar",
          song: o.src && o.src.kind === "dep" ? (o.src.id ?? null) : null,
          trackName: o.src && o.src.kind === "file" ? (o.src.name ?? "") : "",
          oldId: o.id,
        },
      });
    }
    localStorage.setItem(MIGRATED, String(Date.now()));
  } catch {
    /* try again next time; the old store is untouched either way */
  } finally {
    old.close();
  }
}

/* ---------- the three actions ---------- */

export const api = {
  async listDrafts(_args: Record<string, never>): Promise<{ drafts: Draft[] }> {
    await carryOver();
    const rows = (await allDrafts()).map((d) => ({ ...d, extra: d.extra ?? {} }));
    rows.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
    return { drafts: rows.slice(0, 50) };
  },

  async saveDraft(args: SaveArgs): Promise<{ draft: Draft }> {
    if (args.title.length > 120) throw new Error("title too long");
    if (args.body.length > 50000) throw new Error("couldn't save. too long.");
    const values = {
      title: args.title,
      body: args.body,
      tempo: clampInt(args.tempo, 40, 240, 92),
      loopBars: clampInt(args.loopBars, 1, 16, 4),
      beatsPerBar: clampInt(args.beatsPerBar, 2, 6, 4),
      updatedAt: new Date().toISOString(),
      extra: args.extra ?? {},
    };
    let id: number | undefined;
    if (args.id != null) {
      const all = await allDrafts();
      if (all.some((d) => d.id === args.id)) id = args.id;
    }
    const draft = await putDraft({ ...values, id });
    return { draft };
  },

  async deleteDraft(args: { id: number }): Promise<{ ok: boolean }> {
    const d = await openDb();
    if (!d) lsPut(lsAll().filter((x) => x.id !== args.id));
    else await store("drafts", "readwrite", (s) => s.delete(args.id));
    return { ok: true };
  },
};

/* settings the prototype kept only for a visit (night, syllables, click,
   more. open, flip, volume): remembered on this device */
const SETTINGS = "dep-draft-pad-settings";
export function setting<T>(key: string, dflt: T): T {
  try {
    const all = JSON.parse(localStorage.getItem(SETTINGS) || "{}") as Record<string, unknown>;
    return key in all ? (all[key] as T) : dflt;
  } catch {
    return dflt;
  }
}
export function remember(key: string, value: unknown) {
  try {
    const all = JSON.parse(localStorage.getItem(SETTINGS) || "{}") as Record<string, unknown>;
    all[key] = value;
    localStorage.setItem(SETTINGS, JSON.stringify(all));
  } catch {
    /* still works for this visit */
  }
}
