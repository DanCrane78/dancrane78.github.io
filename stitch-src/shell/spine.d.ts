/* /stitch/pack.js and /stitch/spine.js, loaded by the page before the tool */
export type Pack = {
  packId: string; exportedBy: string; updatedAt: string; assets: Asset[]; extensions: Record<string, any>; status: Record<string, any>;
  song: { id: string; title: string; artist: string; words: string; tempoBpm: number | null; lines: any[]; sections: any[]; versions: any[]; credits: Record<string, any>; release: Record<string, any>; cover: Record<string, any>; look: Record<string, any>; gig: Record<string, any>; caption: string; altText: string; workedHook: string; [k: string]: any };
  [k: string]: any;
};
export type Asset = { id: string; kind: string; name: string; mime: string; embedded: boolean; dataUrl: string; missing: boolean; missingReason?: string; [k: string]: any };
export type ReadResult = { ok: boolean; errors: string[]; warnings: string[]; pack: Pack | null; from?: string };
type Made = { pack: Pack; notes: string[] };
type Sent = { how: "shared" | "cancelled" | "download" | "failed"; say: string };
type Spine = {
  INSTR: string;
  read(text: string): Promise<ReadResult>;
  fromDraft(flat: unknown, extra?: { id?: string; base?: Pack | null; lineTimings?: (number | null)[] }): Promise<Made>;
  toDraft(pack: Pack): Record<string, unknown>;
  fromDep(song: any, files: Record<string, ArrayBuffer | null>, opts?: Record<string, unknown>): Promise<Made>;
  fromTake(flat: unknown, base?: Pack | null): Made;
  toTake(pack: Pack): Record<string, unknown>;
  fromNext(flat: unknown, base?: Pack | null): Made;
  write(base: Pack | null, own: Record<string, unknown>, tool: string): Pack;
  slim(pack: Pack, own?: (a: Asset) => boolean): Pack;
  asset(id: string, kind: string, name: string, type: string, buf: ArrayBuffer | Uint8Array | null, extra?: Record<string, unknown>, room?: number): Promise<Asset>;
  assetBytes(a: Asset | undefined | null): Uint8Array | null;
  embedded(p: { assets: Asset[] }): number;
  mainAsset(p: Pack): Asset | null;
  plain(diff: any): string[];
  contents(p: Pack): string[];
  look(current: Pack | null, incoming: Pack, o: Record<string, unknown>): Promise<{ id: string; ticks: Record<string, boolean> } | null>;
  ask(o: Record<string, unknown>): Promise<{ id: string; ticks: Record<string, boolean> } | null>;
  DEMO: string;
  demo(): Promise<File>;
  toFile(pack: Pack, name?: string): File;
  fileName(title: string): string;
  send(file: File): Promise<Sent>;
  download(file: File, pre?: string): Sent;
  fresh<T>(v: T): Promise<T>;
  uid(prefix: string): string;
  store: {
    base(tool: string, key: string | number): Promise<Pack | undefined | null>;
    setBase(tool: string, key: string | number, pack: Pack | null): Promise<unknown>;
    prevs(tool?: string): Promise<{ k: string; tool: string; name: string; at: number; data: any }[]>;
    keep(tool: string, name: string, data: unknown): Promise<string>;
    get(k: string): Promise<{ k: string; tool: string; name: string; at: number; data: any } | undefined>;
    drop(k: string): Promise<unknown>;
  };
  contract: { serialise(p: Pack): string; diff(a: Pack | null, b: Pack): any; validate(p: unknown): any; LIMITS: { maxEmbeddedBytesTotal: number; maxPackChars: number } };
};
declare global {
  const StitchSpine: Spine;
}
