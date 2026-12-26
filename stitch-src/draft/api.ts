/* draft.'s three saving actions, on this device instead of a server.
   Same shapes the prototype's server used, so App.tsx calls them as it always did.
   Drafts stay in the store the earlier draft. in dep. used (IndexedDB "dep-draft-pad"),
   so everything already written is here. New fields are added beside the old ones. */
import type { Pack } from "../shell/spine";

export type Draft = {
  id: number;
  title: string;
  body: string;
  tempo: number;
  loopBars: number;
  beatsPerBar: number;
  trackName: string;
  trackDuration: number;
  loopWhole: boolean;
  loopStart: number;
  loopEnd: number;
  beatOffset: number;
  lineTimings: (number | null)[];
  /* the key its voices are kept under, in draft-voice. a draft with none has none */
  voice?: string;
  updatedAt: string;
};
type SaveArgs = Omit<Draft, "id" | "updatedAt"> & { id: number | null };
type Extra = {
  loopWhole?: boolean; loopStart?: number; loopEnd?: number; beatOffset?: number; snapMode?: string;
  trackName?: string; trackDur?: number; trackFrom?: string; song?: string | null; oldId?: string | null;
};
type Row = Partial<Draft> & { id: number; uid?: string; extra?: Extra };

const LS_KEY = "dep-draft-pad";
const MIGRATED = "dep-draft-pad-carried";

const req = <T,>(r: IDBRequest<T>) =>
  new Promise<T>((res, rej) => {
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
function open(name: string, setup: (d: IDBDatabase) => void): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => setup(r.result);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(null);
      r.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
const need = (d: IDBDatabase, name: string, o?: IDBObjectStoreParameters) => {
  if (!d.objectStoreNames.contains(name)) d.createObjectStore(name, o);
};
let pad: Promise<IDBDatabase | null> | null = null;
const padDb = () =>
  (pad ??= open("dep-draft-pad", (d) => {
    need(d, "drafts", { keyPath: "id", autoIncrement: true });
    need(d, "sent", { keyPath: "k", autoIncrement: true });
  }));
// exactly dep.'s and the older page's own store setup, for a device that never ran them. only ever read here
const depDb = () =>
  open("dc-stage", (d) => {
    need(d, "songs", { keyPath: "id" });
    need(d, "audio");
    need(d, "sets", { keyPath: "id" });
  });
const oldDb = () =>
  open("dep-draft", (d) => {
    need(d, "drafts", { keyPath: "id" });
    need(d, "tracks");
    need(d, "sent", { keyPath: "k", autoIncrement: true });
    need(d, "handoff", { keyPath: "id" });
  });
async function readFrom<T>(db: Promise<IDBDatabase | null>, store: string, key?: IDBValidKey): Promise<T | null> {
  const d = await db;
  if (!d) return null;
  try {
    const s = d.transaction(store).objectStore(store);
    return ((await req(key === undefined ? s.getAll() : s.get(key))) as T) ?? null;
  } catch {
    return null;
  } finally {
    d.close();
  }
}

/* localStorage, only where IndexedDB won't open. same records */
const lsAll = (): Row[] => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "[]") as Row[];
  } catch {
    return [];
  }
};
async function rows(): Promise<Row[]> {
  const d = await padDb();
  return d ? req(d.transaction("drafts").objectStore("drafts").getAll() as IDBRequest<Row[]>) : lsAll();
}
async function put(row: Omit<Row, "id"> & { id?: number }): Promise<Row> {
  const d = await padDb();
  if (!d) {
    const all = lsAll();
    const id = row.id ?? Math.max(0, ...all.map((x) => x.id)) + 1;
    const rec = { ...row, id } as Row;
    localStorage.setItem(LS_KEY, JSON.stringify([...all.filter((x) => x.id !== id), rec]));
    return rec;
  }
  const rec = { ...row };
  if (rec.id == null) delete rec.id;
  // waits for the whole write, so "saved." is only said once it is
  return new Promise((res, rej) => {
    const t = d.transaction("drafts", "readwrite");
    const r = t.objectStore("drafts").put(rec) as IDBRequest<number>;
    t.oncomplete = () => res({ ...rec, id: r.result } as Row);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}

const n = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
function toDraft(r: Row, songNames?: Map<string, { name: string; dur: number }>): Draft {
  const x = r.extra ?? {};
  const song = x.song ? songNames?.get(x.song) : undefined;
  return {
    id: r.id,
    title: r.title ?? "",
    body: r.body ?? "",
    tempo: n(r.tempo, 92),
    loopBars: n(r.loopBars, 4),
    beatsPerBar: n(r.beatsPerBar, 4),
    trackName: r.trackName ?? (x.trackName || song?.name || ""),
    trackDuration: n(r.trackDuration, n(x.trackDur, song?.dur ?? 0)),
    loopWhole: r.loopWhole ?? x.loopWhole ?? true,
    loopStart: n(r.loopStart, n(x.loopStart, 0)),
    loopEnd: n(r.loopEnd, n(x.loopEnd, 0)),
    beatOffset: n(r.beatOffset, n(x.beatOffset, 0)),
    lineTimings: Array.isArray(r.lineTimings) ? r.lineTimings : [],
    ...(r.voice ? { voice: r.voice } : {}),
    updatedAt: r.updatedAt ?? new Date(0).toISOString(),
  };
}

/* ---------- drafts from the page before last: copied once, that store is never written ---------- */
type OldDraft = {
  id: string; name?: string; updated?: number; bpm?: number; off?: number; beats?: number;
  lines?: { vs?: string[]; cur?: number; w?: string }[];
  loop?: { on?: boolean; a?: number; b?: number };
  src?: { kind: string; id?: string; name?: string } | null;
};
const WL: Record<string, string> = { a: "1", b: "2", ab: "1+2" };
const int = (v: unknown, lo: number, hi: number, d: number) => {
  const k = Math.round(Number(v));
  return Number.isFinite(k) ? Math.min(hi, Math.max(lo, k)) : d;
};
function oldBody(d: OldDraft): string {
  const out: string[] = [];
  for (const l of d.lines ?? []) {
    const vs = Array.isArray(l.vs) ? l.vs : [""];
    const x = String(vs[Math.min(Math.max(0, l.cur ?? 0), vs.length - 1)] ?? "").trim();
    if (x) out.push((l.w && WL[l.w] ? WL[l.w] + ": " : "") + x);
    else if (out.length && out[out.length - 1] !== "") out.push("");
  }
  while (out.length && out[out.length - 1] === "") out.pop();
  return out.join("\n");
}
async function carryOver() {
  try {
    if (localStorage.getItem(MIGRATED)) return;
    const old = (await readFrom<OldDraft[]>(oldDb(), "drafts")) ?? [];
    const have = new Set((await rows()).map((r) => r.extra?.oldId).filter(Boolean));
    for (const o of old) {
      if (!o || !o.id || have.has(o.id)) continue;
      const body = oldBody(o);
      if (!body.trim() && o.src?.kind !== "dep") continue;
      const tempo = int(o.bpm, 40, 240, 90), beats = int(o.beats, 2, 6, 4), bar = (beats * 60) / tempo;
      const off = Number(o.off) >= 0 ? Number(o.off) : 0;
      const a = Math.max(1, o.loop?.a ?? 1), b = Math.max(a, o.loop?.b ?? a);
      await put({
        uid: StitchSpine.uid("draft"), title: String(o.name ?? "").slice(0, 120), body: body.slice(0, 50000), tempo,
        loopBars: int(b - a + 1, 1, 16, 4), beatsPerBar: beats, updatedAt: new Date(o.updated || Date.now()).toISOString(),
        extra: {
          loopWhole: !o.loop?.on, loopStart: off + (a - 1) * bar, loopEnd: off + b * bar, beatOffset: off, snapMode: "bar",
          song: o.src?.kind === "dep" ? (o.src.id ?? null) : null, trackName: o.src?.kind === "file" ? (o.src.name ?? "") : "", oldId: o.id,
        },
      });
    }
    localStorage.setItem(MIGRATED, String(Date.now()));
  } catch {
    /* tries again next time. the old store is untouched either way */
  }
}
/* night, syllables: remembered by the earlier page under its own key */
try {
  const was = JSON.parse(localStorage.getItem("dep-draft-pad-settings") || "null") as Record<string, unknown> | null;
  if (was && localStorage.getItem("draft-night") == null && typeof was.night === "boolean") localStorage.setItem("draft-night", was.night ? "on" : "off");
} catch {
  /* paper, then */
}

/* ---------- the pack a draft came from: kept beside it, so what draft. doesn't use still goes back out ---------- */
let waiting: { session: number; pack: Pack; song: string | null } | null = null;
export const basePack = async (id: number | null, session: number) =>
  id == null ? (waiting?.session === session ? waiting.pack : null) : ((await StitchSpine.store.base("draft", id)) ?? null);
/* one draft is one song, however often its pack goes out: the other tools know it by this */
export const songId = async (id: number | null): Promise<string | undefined> => {
  const uid = id == null ? undefined : (await rows()).find((r) => r.id === id)?.uid;
  return uid ? "song-" + uid : undefined;
};
/* a pack opened on this draft. the instrumental is draft.'s own to keep, so its copy in the pack is let go. so are the voices, once draft. has them */
export async function keepPack(id: number | null, session: number, pack: Pack, song: string | null = null) {
  const slim = StitchSpine.slim(pack, (a) => a.id === StitchSpine.INSTR || /^voice-/.test(a.id));
  if (id != null) {
    await StitchSpine.store.setBase("draft", id, slim);
    return;
  }
  waiting = { session, pack: slim, song };
}

export const api = {
  async listDrafts(_a: Record<string, never>): Promise<{ drafts: Draft[]; total: number }> {
    await carryOver();
    const all = await rows();
    const names = new Map<string, { name: string; dur: number }>();
    if (all.some((r) => r.trackName === undefined && r.extra?.song))
      for (const s of (await readFrom<{ id: string; name: string; dur: number }[]>(depDb(), "songs")) ?? []) names.set(s.id, s);
    const drafts = all.map((r) => toDraft(r, names));
    drafts.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
    return { drafts, total: drafts.length };
  },
  async saveDraft(args: SaveArgs, session = -1): Promise<{ draft: Draft }> {
    if (args.title.length > 120 || args.body.length > 50000) throw new Error("couldn't save. too long.");
    const was = args.id == null ? undefined : (await rows()).find((r) => r.id === args.id);
    // an id only ever comes from a saved draft. if it is gone it was deleted, and saving must not bring it back
    if (args.id != null && !was) throw new Error("that draft is gone. it was deleted.");
    const mine = args.id == null && waiting?.session === session ? waiting : null;
    const { id: _id, ...v } = args;
    const row: Omit<Row, "id"> & { id?: number } = {
      ...was, ...v, tempo: int(v.tempo, 40, 240, 92), loopBars: int(v.loopBars, 1, 16, 4), beatsPerBar: int(v.beatsPerBar, 2, 6, 4),
      voice: v.voice ?? "",
      uid: was?.uid ?? StitchSpine.uid("draft"), updatedAt: new Date().toISOString(),
      extra: { ...was?.extra, ...(mine?.song ? { song: mine.song } : {}) },
    };
    if (was) row.id = was.id;
    const saved = await put(row);
    if (mine) {
      waiting = null;
      await StitchSpine.store.setBase("draft", saved.id, mine.pack).catch(() => {});
    }
    return { draft: toDraft(saved) };
  },
  async deleteDraft(a: { id: number }): Promise<{ ok: boolean }> {
    const d = await padDb();
    if (!d) localStorage.setItem(LS_KEY, JSON.stringify(lsAll().filter((x) => x.id !== a.id)));
    else await req(d.transaction("drafts", "readwrite").objectStore("drafts").delete(a.id));
    return { ok: true };
  },
};

/* an instrumental the earlier page never copied: it read dep.'s, or the older page's, where it lay */
export async function borrowedTrack(id: number | null, name: string): Promise<{ blob: Blob; name: string; type: string } | null> {
  if (id == null) return null;
  const x = (await rows()).find((r) => r.id === id)?.extra;
  const ab = x?.song ? await readFrom<ArrayBuffer>(depDb(), "audio", x.song) : x?.oldId ? await readFrom<ArrayBuffer>(oldDb(), "tracks", x.oldId) : null;
  return ab ? { blob: new Blob([ab]), name, type: "" } : null;
}

/* "open in draft." on a dep. song: /draft/#song=<id>. a draft already begun on that song opens as it is.
   otherwise the song comes in as a song pack, to look at first. dep.'s copy is only read */
export async function songAsked(): Promise<{ draftId: number } | { pack: File; song: string } | { say: string } | null> {
  const m = location.hash.match(/^#song=(.+)$/);
  if (!m) return null;
  history.replaceState(null, "", location.pathname);
  const song = decodeURIComponent(m[1] ?? "");
  const mine = (await rows()).filter((r) => r.extra?.song === song).sort((a, b) => ((a.updatedAt ?? "") < (b.updatedAt ?? "") ? 1 : -1))[0];
  if (mine) return { draftId: mine.id };
  const sg = await readFrom<any>(depDb(), "songs", song);
  if (!sg) return { say: "that song isn't in dep. on this device. nothing opened." };
  const files: Record<string, ArrayBuffer | null> = {};
  for (const id of [sg.id, ...(sg.layers ?? []).map((l: any) => l.id), ...(sg.versions ?? []).map((v: any) => v.id)]) files[id] = await readFrom<ArrayBuffer>(depDb(), "audio", id);
  const { pack } = await StitchSpine.fromDep(sg, files);
  return { pack: StitchSpine.toFile(pack), song };
}
