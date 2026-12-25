/* press.'s saving, on this device only. the same calls and answers the prototype had from its server.
   sheets live in IndexedDB "stitch-press", "sheets": {id, uid, name, data (json), photo (data url or null), photoAt, createdAt, updatedAt}. an id is never used twice.
   a write that fails throws, so the page says so and keeps the words on screen. */
import { blankSheet, salvage, sheetDataSchema, storedDataIsSound, type SheetData } from "./schema";

type Row = { id: number; uid: string; name: string; data: string; photo: string | null; createdAt: string; updatedAt: string; [k: string]: unknown };
type SheetOut = { id: number; name: string; data: SheetData; photoUrl: string | null; updatedAt: string; salvageWarning: boolean };

let opened: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  return (opened ??= new Promise<IDBDatabase>((done, fail) => {
    const r = indexedDB.open("stitch-press", 1);
    r.onupgradeneeded = () => void r.result.createObjectStore("sheets", { keyPath: "id", autoIncrement: true });
    r.onsuccess = () => {
      r.result.onversionchange = () => {
        r.result.close();
        opened = null;
      };
      done(r.result);
    };
    r.onerror = () => {
      opened = null;
      fail(r.error ?? new Error("this browser would not open its storage."));
    };
  }));
}
/* one transaction per change: what is read and what is written over it can't have another tab in between */
async function tx<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore, answer: (v: T) => void, stop: (e: Error) => void) => void): Promise<T> {
  const d = await db();
  return new Promise<T>((done, fail) => {
    const t = d.transaction("sheets", mode);
    let out: T;
    let why: Error | null = null;
    t.oncomplete = () => done(out);
    t.onabort = t.onerror = () => fail(why ?? t.error ?? new Error("that could not be saved here."));
    work(
      t.objectStore("sheets"),
      (v) => (out = v),
      (e) => {
        why = e;
        t.abort();
      },
    );
  });
}
const GONE = "that sheet no longer exists.";
const now = () => new Date().toISOString();

function toOut(row: Row): SheetOut {
  let data: SheetData;
  let salvageWarning = false;
  try {
    data = sheetDataSchema.parse(JSON.parse(row.data));
  } catch {
    salvageWarning = true;
    try {
      data = sheetDataSchema.parse(salvage(JSON.parse(row.data), blankSheet()));
    } catch {
      data = blankSheet();
    }
  }
  return { id: row.id, name: row.name, data, photoUrl: row.photo ?? null, updatedAt: row.updatedAt, salvageWarning };
}

let changed = () => {};
export const onChange = (f: () => void) => void (changed = f);
const after = <T,>(v: T): T => {
  changed();
  return v;
};
const change = (id: number, edit: (row: Row) => Row) =>
  tx<void>("readwrite", (s, _a, stop) => {
    const g = s.get(id);
    g.onsuccess = () => {
      if (!g.result) return stop(new Error(GONE));
      s.put(edit(g.result as Row));
    };
  });

export const api = {
  async listSheets(_: object): Promise<{ sheets: SheetOut[] }> {
    const rows = await tx<Row[]>("readonly", (s, answer) => {
      const g = s.getAll();
      g.onsuccess = () => answer(g.result as Row[]);
    });
    const at = (r: Row) => (typeof r.photoAt === "string" && r.photoAt > r.updatedAt ? r.photoAt : r.updatedAt);
    rows.sort((a, b) => (at(a) < at(b) ? 1 : at(a) > at(b) ? -1 : b.id - a.id));
    return { sheets: rows.map(toOut) };
  },

  async saveSheet(args: { id: number | null; name: string; data: SheetData; baseUpdatedAt?: string; confirmSalvageOverwrite?: boolean }): Promise<{ sheet: SheetOut; conflict: boolean; salvageBlocked: boolean }> {
    const name = args.name.trim().slice(0, 120) || "untitled sheet.";
    const data = JSON.stringify(sheetDataSchema.parse(args.data));
    const res = await tx<{ row: Row; conflict: boolean; salvageBlocked: boolean }>("readwrite", (s, answer, stop) => {
      if (args.id === null) {
        const row = { uid: StitchSpine.uid("sheet"), name, data, photo: null, createdAt: now(), updatedAt: now() } as unknown as Row;
        const p = s.add(row);
        p.onsuccess = () => answer({ row: { ...row, id: p.result as number }, conflict: false, salvageBlocked: false });
        return;
      }
      const g = s.get(args.id);
      g.onsuccess = () => {
        const was = g.result as Row | undefined;
        if (!was) return stop(new Error(GONE));
        if (!storedDataIsSound(was.data) && !args.confirmSalvageOverwrite) return answer({ row: was, conflict: false, salvageBlocked: true });
        if (args.baseUpdatedAt && args.baseUpdatedAt !== was.updatedAt) return answer({ row: was, conflict: true, salvageBlocked: false });
        const row = { ...was, name, data, updatedAt: now() };
        s.put(row);
        answer({ row, conflict: false, salvageBlocked: false });
      };
    });
    return after({ sheet: toOut(res.row), conflict: res.conflict, salvageBlocked: res.salvageBlocked });
  },

  async getSheetBackup(args: { id: number }): Promise<{ name: string; raw: string; updatedAt: string }> {
    const row = await tx<Row | undefined>("readonly", (s, answer) => {
      const g = s.get(args.id);
      g.onsuccess = () => answer(g.result as Row | undefined);
    });
    if (!row) throw new Error(GONE);
    return { name: row.name, raw: row.data, updatedAt: row.updatedAt };
  },

  async duplicateSheet(args: { id: number }): Promise<{ sheet: SheetOut }> {
    const row = await tx<Row>("readwrite", (s, answer, stop) => {
      const g = s.get(args.id);
      g.onsuccess = () => {
        const was = g.result as Row | undefined;
        if (!was) return stop(new Error(GONE));
        const { id: _id, ...rest } = was;
        const copy = { ...rest, uid: StitchSpine.uid("sheet"), name: `${was.name.replace(/ copy\.?$/, "")} copy.`.slice(0, 120), createdAt: now(), updatedAt: now() } as unknown as Row;
        const p = s.add(copy);
        p.onsuccess = () => answer({ ...copy, id: p.result as number });
      };
    });
    return after({ sheet: toOut(row) });
  },

  async deleteSheet(args: { id: number }): Promise<{ ok: boolean }> {
    await tx<void>("readwrite", (s) => void s.delete(args.id));
    await StitchSpine.store.setBase("press", args.id, null).catch(() => {});
    return after({ ok: true });
  },

  /* a photo keeps its own time (photoAt), so the words' next autosave isn't mistaken for a clash with another tab */
  async uploadPhoto(args: { id: number; dataBase64: string; mimeType: "image/jpeg" | "image/png" | "image/webp" }): Promise<{ photoUrl: string }> {
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(args.dataBase64)) throw new Error("that photo could not be read. try a jpg or png.");
    if (args.dataBase64.length > 8_000_000) throw new Error("that photo is too big. try a smaller jpg or png.");
    const photoUrl = `data:${args.mimeType};base64,${args.dataBase64}`;
    await change(args.id, (row) => ({ ...row, photo: photoUrl, photoAt: now() }));
    return after({ photoUrl });
  },

  async removePhoto(args: { id: number }): Promise<{ ok: boolean }> {
    await change(args.id, (row) => ({ ...row, photo: null, photoAt: now() }));
    return after({ ok: true });
  },
};
export type ApiResponse<A extends typeof api, K extends keyof A> = A[K] extends (...a: never[]) => Promise<infer R> ? R : never;
