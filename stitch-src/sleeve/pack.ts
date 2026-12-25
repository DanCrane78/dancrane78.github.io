/* sleeve.'s side of the song pack: the title, artist and credits in, the finished cover out. nothing connected.
   the last pack opened is kept whole on this device (stitch-spine, "sleeve:current"), so what other tools put in it goes back out. */
import type { Asset, Pack } from "../shell/spine";

const COVER = "cover";
const KEY = "current";
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
export type Said = { artist: string; title: string; credits: string };
export const base = async () => (await StitchSpine.store.base("sleeve", KEY).catch(() => null)) ?? null;
export const setBase = (pack: Pack | null) => StitchSpine.store.setBase("sleeve", KEY, pack);
/* a cover says "stay home." where a song is called "stay home": the full stop is the look, not the name */
export const same = (a: string, b: string) => a.trim().replace(/\.$/, "").toLowerCase() === b.trim().replace(/\.$/, "").toLowerCase();

export const creditLine = (c: Record<string, unknown>) =>
  ([["writer", "written by"], ["producer", "produced by"], ["featured", "featuring"]] as [string, string][])
    .filter(([k]) => str(c[k])).map(([k, w]) => `${w} ${str(c[k]).replace(/\.$/, "")}.`).join(" ") || str(c.text);
export const saysIn = (pack: Pack): Said => ({ artist: str(pack.song.artist), title: str(pack.song.title), credits: creditLine(pack.song.credits) });

export async function read(file: File): Promise<{ pack: Pack } | { say: string }> {
  if (file.size > StitchSpine.contract.LIMITS.maxPackChars) return { say: "that file is too big to be a song pack. nothing changed." };
  const got = await StitchSpine.read(await file.text().catch(() => ""));
  return got.ok && got.pack ? { pack: got.pack } : { say: `${got.errors[0] ?? "that is not a stitch song pack."} nothing changed.` };
}

/* the room left for the cover beside whatever else the pack carries */
const coverId = (from: Pack | null) => from?.assets.find((a) => a.kind === "cover")?.id ?? COVER;
export const room = (from: Pack | null) =>
  StitchSpine.contract.LIMITS.maxEmbeddedBytesTotal - (from ? StitchSpine.embedded({ assets: from.assets.filter((a) => a.id !== coverId(from)) }) : 0);

export async function make(from: Pack | null, cover: { blob: Blob; name: string; size: number }, own: Partial<Said>, look: Record<string, unknown>): Promise<Pack> {
  // one pack, one cover: a new one takes the old one's place, whoever put it there
  const id = coverId(from);
  const song: Record<string, unknown> = { cover: { assetId: id, width: cover.size, height: cover.size } };
  if (own.artist) song.artist = own.artist;
  if (own.title) song.title = own.title.replace(/\s*\n\s*/g, " ").replace(/\.$/, "");
  if (own.credits) song.credits = { text: own.credits };
  const asset: Asset = await StitchSpine.asset(id, "cover", cover.name, cover.blob.type, await cover.blob.arrayBuffer(), { width: cover.size, height: cover.size }, room(from));
  return StitchSpine.write(from, { song, assets: [asset], ext: look, status: { sleeve: "cover made" } }, "sleeve");
}
