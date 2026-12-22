/* take. in dep.: the bridge to what is already on this device.
   - dep.'s songs (IndexedDB "dc-stage"): read the song record, its
     words with their line timings, its tempo and its backing track
     (the instrumental). The only writes to a song record are the take
     reference and the credits with the release link (the shared song
     fields every room reads), added after a take is sent on; nothing
     else on the song is touched: never its words, timings, track or
     sections.
   - ident.'s finished song for a dep. song (IndexedDB "dep-clips",
     key "mix:<song id>"), read only: that is the original song.
   - the takes sent on to ident. (IndexedDB "dep-take", new here):
     one per song, the clean video, both song files and the handoff.
   Nothing leaves the device. */

export type DepLine = { t?: number | null; x?: string; w?: string; wt?: number[] | null };
export type DepSong = {
  id: string;
  name?: string;
  bpm?: number;
  dur?: number;
  lines?: DepLine[];
  take?: TakeRef;
  credits?: Partial<SongCredits>;
  releaseLink?: string;
  [k: string]: unknown;
};
export type SongCredits = { writer: string; producer: string; featured: string; release: string };
export type TakeRef = {
  ref: string;
  at: number;
  video: string;
  lengthSec: number;
  anchorSec: number;
  nudgeSec: number;
  sound: "live" | "original";
};
export type SentTake = {
  id: string;
  song: string | null;
  at: number;
  title: string;
  handoff: unknown;
  video: Blob;
  videoName: string;
  instrumental: Blob | null;
  instrumentalName: string | null;
  original: Blob | null;
  originalName: string | null;
  originalFrom: "ident" | "file" | null;
};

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

let depP: Promise<IDBDatabase | null> | null = null;
// exactly dep.'s own store setup, only for a device that never ran dep.
const dep = () =>
  (depP ??= open("dc-stage", (d) => {
    if (!d.objectStoreNames.contains("songs")) d.createObjectStore("songs", { keyPath: "id" });
    if (!d.objectStoreNames.contains("audio")) d.createObjectStore("audio");
    if (!d.objectStoreNames.contains("sets")) d.createObjectStore("sets", { keyPath: "id" });
  }));
let identP: Promise<IDBDatabase | null> | null = null;
// exactly ident.'s own store setup, only for a device that never ran ident.
const ident = () =>
  (identP ??= open("dep-clips", (d) => {
    if (!d.objectStoreNames.contains("media")) d.createObjectStore("media");
  }));
let takeP: Promise<IDBDatabase | null> | null = null;
const takes = () =>
  (takeP ??= open("dep-take", (d) => {
    if (!d.objectStoreNames.contains("takes")) d.createObjectStore("takes", { keyPath: "id" });
  }));

function read<T>(db: IDBDatabase | null, st: string, key?: IDBValidKey): Promise<T | null> {
  return new Promise((resolve) => {
    if (!db || !db.objectStoreNames.contains(st)) return resolve(null);
    try {
      const s = db.transaction(st).objectStore(st);
      const q = key === undefined ? s.getAll() : s.get(key);
      q.onsuccess = () => resolve((q.result as T) ?? null);
      q.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function depSongs(): Promise<DepSong[]> {
  const all = (await read<DepSong[]>(await dep(), "songs")) ?? [];
  return all
    .filter((s) => s && s.id)
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
}
export const depSong = async (id: string) => read<DepSong>(await dep(), "songs", id);

/** the song's backing track, exactly the file dep. plays, as a file */
export async function depInstrumental(sg: DepSong): Promise<File | null> {
  const ab = await read<ArrayBuffer | Blob>(await dep(), "audio", sg.id);
  if (!ab) return null;
  return new File([ab], `${sg.name || "song"} (dep.)`, { type: (ab as Blob).type || "audio/*" });
}

/** ident.'s finished song for this dep. song, if one was added there */
export async function identOriginal(id: string): Promise<File | null> {
  const rec = await read<{ blob: Blob; name?: string }>(await ident(), "media", "mix:" + id);
  if (!rec || !rec.blob) return null;
  return new File([rec.blob], rec.name || "original song", { type: rec.blob.type || "audio/*" });
}

/** dep. words as take. reads them: song times, canonical, nothing re-timed */
export function wordsOf(sg: DepSong): {
  title: string;
  bpm: number | null;
  text: string;
  times: (number | null)[];
  credits: Partial<SongCredits>;
  releaseLink: string;
} {
  const lines: string[] = [];
  const times: (number | null)[] = [];
  for (const l of sg.lines || []) {
    const x = String(l.x ?? "").replace(/\s+/g, " ").trim();
    if (!x) continue;
    lines.push(x);
    times.push(typeof l.t === "number" && Number.isFinite(l.t) && l.t >= 0 ? l.t : null);
  }
  const bpm = typeof sg.bpm === "number" && sg.bpm >= 40 && sg.bpm <= 220 ? Math.round(sg.bpm) : null;
  const c = sg.credits && typeof sg.credits === "object" ? sg.credits : {};
  const f = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  return {
    title: String(sg.name || "").trim(),
    bpm,
    text: lines.join("\n"),
    times,
    credits: { writer: f(c.writer), producer: f(c.producer), featured: f(c.featured), release: f(c.release) },
    releaseLink: f(sg.releaseLink) ?? "",
  };
}

/** keep the take for ident., one per song: a later take of the same song replaces it */
export async function sendTake(rec: SentTake): Promise<boolean> {
  const d = await takes();
  if (!d) return false;
  return new Promise((resolve) => {
    try {
      const t = d.transaction("takes", "readwrite");
      t.objectStore("takes").put(rec);
      t.oncomplete = () => resolve(true);
      t.onerror = () => resolve(false);
      t.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

/** the song record gains the take reference, and the credits and release
    link typed in take. (an empty field never wipes one already on the
    song). its words and timings are left as they are */
export async function markSong(
  id: string,
  ref: TakeRef | null,
  credits: SongCredits,
  releaseLink: string,
): Promise<boolean> {
  const d = await dep();
  if (!d) return false;
  const ok = await new Promise<boolean>((resolve) => {
    try {
      const t = d.transaction("songs", "readwrite");
      const s = t.objectStore("songs");
      const q = s.get(id);
      q.onsuccess = () => {
        const sg = q.result as DepSong | undefined;
        if (!sg) return;
        const was = sg.credits && typeof sg.credits === "object" ? sg.credits : {};
        const keep = (k: keyof SongCredits) => credits[k].trim() || (typeof was[k] === "string" ? was[k] : "") || "";
        const merged: SongCredits = { writer: keep("writer"), producer: keep("producer"), featured: keep("featured"), release: keep("release") };
        const link0 = typeof sg.releaseLink === "string" ? sg.releaseLink : "";
        const adds =
          (Object.keys(merged) as (keyof SongCredits)[]).some((k) => merged[k] && merged[k] !== (was[k] ?? "")) ||
          (releaseLink.trim() !== "" && releaseLink.trim() !== link0);
        // nothing new to add and no take: the song is left exactly as it is
        if (!ref && !adds) return;
        const next: DepSong = ref ? { ...sg, take: ref } : { ...sg };
        if (Object.values(merged).some(Boolean)) next.credits = merged;
        const link = releaseLink.trim() || (typeof sg.releaseLink === "string" ? sg.releaseLink : "");
        if (link) next.releaseLink = link;
        s.put(next);
      };
      t.oncomplete = () => resolve(true);
      t.onerror = () => resolve(false);
      t.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
  if (ok) {
    // a dep. tab that is open keeps its copy the same, so it never saves the song back without it
    try {
      localStorage.setItem("dep-take-sent", JSON.stringify({ id, at: Date.now() }));
    } catch {
      /* fine */
    }
    try {
      const bc = new BroadcastChannel("dc-stage");
      bc.postMessage({ t: "take-sent", id });
      bc.close();
    } catch {
      /* fine */
    }
  }
  return ok;
}

/** kept set.: before a take, the credits and release link typed here go on the song for ident. to read */
export const saveCredits = async (id: string, credits: SongCredits, releaseLink: string) =>
  Object.values(credits).some((v) => v.trim()) || releaseLink.trim() ? markSong(id, null, credits, releaseLink) : true;
