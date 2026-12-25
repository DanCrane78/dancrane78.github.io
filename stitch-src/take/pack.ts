/* take.'s side of the song pack: one in, one out. nothing here writes over a song: App.tsx asks first.
   the last pack opened is kept whole on this device (stitch-spine, "take"), so what other tools put in it goes back out.
   dep.'s and ident.'s stores are only ever read, and only when dep. sent you here with a song. */
import type { Asset, Pack } from "../shell/spine";

export const TAKE = "take";
export const ORIGINAL = "original";
const KEY = "current";
export type Media = { name: string; blob?: Blob; packed?: boolean } | null;
export type Files = { take: { name: string; blob: Blob; durationSec: number } | null; song: Media; original: Media };

export const isPackText = (raw: string) => /^\s*\{/.test(raw) && /"(format|kind)"\s*:\s*"[a-z-]*(song-pack|next-thing)/.test(raw);
export const base = async () => (await StitchSpine.store.base("take", KEY).catch(() => null)) ?? null;
/* the take has its own place on this device, so the kept pack only names it */
export const setBase = (pack: Pack | null) => StitchSpine.store.setBase("take", KEY, pack && StitchSpine.slim(pack, (a) => a.id === TAKE));

/* a file is read and hashed once, however often the pack is made */
const made = new WeakMap<Blob, Asset>();
async function asset(id: string, kind: string, m: { name: string; blob: Blob }, extra: Record<string, unknown>, room: number): Promise<Asset> {
  const was = made.get(m.blob);
  if (was && was.id === id && was.name === m.name && (was.embedded ? (was.bytes ?? 0) <= room : m.blob.size > room)) return { ...was, ...extra };
  const big = m.blob.size > room;
  const a = big
    ? ({ id, kind, name: m.name, mime: "", embedded: false, dataUrl: "", missing: true, bytes: m.blob.size, missingReason: "over the 20 mb a song pack can carry. send the file with it.", ...extra } as Asset)
    : await StitchSpine.asset(id, kind, m.name, m.blob.type, await m.blob.arrayBuffer(), extra, room);
  made.set(m.blob, a);
  return a;
}

export async function makePack(flat: Record<string, unknown>, files: Files, status: string): Promise<Pack> {
  const from = await base();
  const { pack } = StitchSpine.fromTake(flat, from);
  // a song begun here keeps one name for itself, however often its pack is saved
  if (!from) await setBase({ ...pack, assets: [], extensions: {}, song: { ...pack.song, words: "", lines: [], sections: [], versions: [] } } as Pack).catch(() => {});
  const inst = StitchSpine.mainAsset(pack)?.id ?? StitchSpine.INSTR;
  const own: Asset[] = [];
  const mine = new Set([TAKE, ...(files.song?.blob && !files.song.packed ? [inst] : []), ...(files.original?.blob && !files.original.packed ? [ORIGINAL] : [])]);
  let room = StitchSpine.contract.LIMITS.maxEmbeddedBytesTotal - StitchSpine.embedded({ assets: pack.assets.filter((a) => !mine.has(a.id)) });
  const add = async (a: Promise<Asset>) => {
    const x = await a;
    if (x.embedded) room -= Number(x.bytes ?? 0);
    own.push(x);
  };
  // songs before the picture: a pack never drops the audio to fit a video in
  if (files.song?.blob && mine.has(inst)) await add(asset(inst, "instrumental", files.song as { name: string; blob: Blob }, {}, room));
  if (files.original?.blob && mine.has(ORIGINAL)) await add(asset(ORIGINAL, "vocal", files.original as { name: string; blob: Blob }, {}, room));
  if (files.take) await add(asset(TAKE, "take-video", files.take, { durationSec: files.take.durationSec || null }, room));
  return StitchSpine.write(pack, { assets: own, status: { take: status } }, "take");
}

export function fileOf(a: Asset | null | undefined): File | null {
  const b = StitchSpine.assetBytes(a);
  return a && b ? new File([b as BlobPart], a.name || a.kind, { type: a.mime }) : null;
}

/* ---------- optional, on this device only: dep. sends you here with a song, and ident. picks up a take. both are looked at first ---------- */
function open(name: string, need: (d: IDBDatabase) => void): Promise<IDBDatabase | null> {
  return new Promise((done) => {
    try {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => need(r.result);
      r.onsuccess = () => done(r.result);
      r.onerror = () => done(null);
    } catch {
      done(null);
    }
  });
}
async function get<T>(db: IDBDatabase | null, store: string, key: IDBValidKey): Promise<T | null> {
  if (!db) return null;
  return new Promise((done) => {
    try {
      const r = db.transaction(store).objectStore(store).get(key);
      r.onsuccess = () => done((r.result as T) ?? null);
      r.onerror = () => done(null);
    } catch {
      done(null);
    }
  });
}
// exactly dep.'s and ident.'s own store setup, for a device that never ran them
const depDb = () =>
  open("dc-stage", (d) => {
    d.createObjectStore("songs", { keyPath: "id" });
    d.createObjectStore("audio");
    d.createObjectStore("sets", { keyPath: "id" });
  });
const identDb = () => open("dep-clips", (d) => void d.createObjectStore("media"));

export async function songAsked(): Promise<{ raw: string; original: File | null } | { say: string } | null> {
  const m = location.hash.match(/^#song=(.+)$/);
  if (!m) return null;
  history.replaceState(null, "", location.pathname);
  const id = decodeURIComponent(m[1] ?? "");
  const d = await depDb();
  const sg = await get<any>(d, "songs", id);
  if (!sg) {
    d?.close();
    return { say: "that song isn't in dep. on this device. nothing opened." };
  }
  const files: Record<string, ArrayBuffer | null> = {};
  for (const k of [sg.id, ...(sg.layers ?? []).map((l: any) => l.id), ...(sg.versions ?? []).map((v: any) => v.id)]) files[k] = await get<ArrayBuffer>(d, "audio", k);
  d?.close();
  const i = await identDb();
  const mix = await get<{ blob?: Blob; name?: string }>(i, "media", "mix:" + id);
  i?.close();
  const { pack } = await StitchSpine.fromDep(sg, files);
  return { raw: StitchSpine.contract.serialise(pack), original: mix?.blob ? new File([mix.blob], mix.name || "original song", { type: mix.blob.type }) : null };
}
