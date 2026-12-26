/* press.'s side of the song pack: one in, one out, nothing connected.
   coming in, every line is shown with what it would replace, and you tick what goes on the sheet. going out, the same.
   the last pack opened is kept whole on this device beside its sheet (stitch-spine, "press:<sheet>"), so what other tools put in it goes back out. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Asset, Pack } from "../shell/spine";
import { api } from "./api";
import { blankData, clampSheetData, copyText, displayDate, exportOutcomeMessage, href, shareOrDownloadBlob, type SheetData } from "./press";
import { isrcProblem, normaliseIsrc, upcProblem } from "./release";

type Row = { id: string; label: string; from: string; to: string; put: (d: SheetData) => SheetData };
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const short = (v: string) => (v.length > 90 ? `${v.slice(0, 90)}…` : v);
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const WHO: [string, string][] = [["writer", "written by"], ["producer", "produced by"], ["featured", "featuring"]];
const SOCIALS = ["instagram", "youtube", "spotify", "bandcamp", "website"] as const;
const DETAILS = ["genre", "language", "explicit", "copyright", "publishing"] as const;

/* a pack holds who did what by name, a sheet holds one plain line */
export const creditLine = (c: Record<string, unknown>) => {
  const said = WHO.filter(([k]) => str(c[k])).map(([k, w]) => `${w} ${str(c[k]).replace(/\.$/, "")}.`).join(" ");
  return said || str(c.text);
};

export function rowsIn(pack: Pack, d: SheetData): Row[] {
  const s = pack.song;
  const mine = (pack.extensions.press ?? {}) as Record<string, any>;
  const rows: Row[] = [];
  const add = (id: string, label: string, from: string, to: string, put: Row["put"]) => {
    if (to && to !== from.trim()) rows.push({ id, label, from: from.trim(), to, put });
  };
  add("artist", "artist", d.artist, str(s.artist), (x) => ({ ...x, artist: str(s.artist) }));
  add("oneLine", "one line", d.oneLine, str(mine.oneLine), (x) => ({ ...x, oneLine: str(mine.oneLine) }));
  add("release", "release title", d.release.title, str(s.title), (x) => ({ ...x, release: { ...x.release, title: str(s.title) } }));
  add("kind", "kind of release", d.release.kind, str(mine.kind), (x) => ({ ...x, release: { ...x.release, kind: str(mine.kind) } }));
  add("date", "release date", d.release.date, str(s.release.date), (x) => ({ ...x, release: { ...x.release, date: str(s.release.date) } }));
  add("link", "release link", d.release.link, str(s.release.link), (x) => ({ ...x, release: { ...x.release, link: str(s.release.link) } }));
  add("credits", "credits", d.credits, creditLine(s.credits), (x) => ({ ...x, credits: creditLine(s.credits) }));
  for (const k of ["isrc", "upc", "label", "distributor"] as const)
    add(k, k, d.prep[k], str(s.release[k]), (x) => ({ ...x, prep: { ...x.prep, [k]: str(s.release[k]) } }));
  for (const k of DETAILS) add(k, k, d.prep[k], str(mine[k]), (x) => ({ ...x, prep: { ...x.prep, [k]: str(mine[k]) } }));
  for (const k of SOCIALS) add(k, k, d.socials[k], str(mine.socials?.[k]), (x) => ({ ...x, socials: { ...x.socials, [k]: str(mine.socials?.[k]) } }));
  // the song joins the start-here songs only where there is a free line. it never takes another song's place
  const have = d.songs.find((x) => same(x.title, str(s.title)));
  const free = d.songs.findIndex((x) => !x.title.trim() && !x.link.trim() && !x.note.trim());
  if (str(s.title) && !have && (free >= 0 || d.songs.length < 3)) {
    const song = { title: str(s.title), link: str(s.release.link), note: "" };
    add("song", "start-here songs", "", str(s.title), (x) => {
      const i = x.songs.findIndex((y) => !y.title.trim() && !y.link.trim() && !y.note.trim());
      return { ...x, songs: i < 0 ? [...x.songs, song].slice(0, 3) : x.songs.map((y, j) => (j === i ? song : y)) };
    });
  }
  return rows;
}

type Out = { id: string; label: string; from: string; to: string; put: (own: Record<string, any>, mine: Record<string, any>) => void };
export function rowsOut(d: SheetData, base: Pack | null): { rows: Out[]; held: string[] } {
  const s = base?.song;
  const was = (base?.extensions.press ?? {}) as Record<string, any>;
  const rows: Out[] = [];
  const held: string[] = [];
  const add = (id: string, label: string, from: unknown, to: string, put: Out["put"]) => {
    if (to && to !== str(from)) rows.push({ id, label, from: str(from), to, put });
  };
  const rel = (k: string, v: string): Out["put"] => (own) => void (own.release = { ...own.release, [k]: v });
  const r = d.release;
  add("artist", "artist", s?.artist, d.artist.trim(), (own) => void (own.artist = d.artist.trim()));
  add("title", "title", s?.title, r.title.trim(), (own) => void (own.title = r.title.trim()));
  if (r.date.trim()) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(r.date) && displayDate(r.date) !== r.date) add("date", "release date", s?.release.date, r.date, rel("date", r.date));
    else held.push("the release date isn’t a full date");
  }
  add("link", "release link", s?.release.link, href(r.link), rel("link", href(r.link)));
  if (d.prep.isrc.trim()) {
    if (isrcProblem(d.prep.isrc)) held.push("the isrc doesn’t look right yet");
    else if (normaliseIsrc(d.prep.isrc) !== normaliseIsrc(str(s?.release.isrc))) add("isrc", "isrc", s?.release.isrc, normaliseIsrc(d.prep.isrc), rel("isrc", normaliseIsrc(d.prep.isrc)));
  }
  if (d.prep.upc.trim()) {
    const upc = d.prep.upc.replace(/[\s-]/g, "");
    if (upcProblem(upc)) held.push("the upc doesn’t look right yet");
    else add("upc", "upc", s?.release.upc, upc, rel("upc", upc));
  }
  add("label", "label", s?.release.label, d.prep.label.trim(), rel("label", d.prep.label.trim()));
  add("distributor", "distributor", s?.release.distributor, d.prep.distributor.trim(), rel("distributor", d.prep.distributor.trim()));
  if (!s || creditLine(s.credits) !== d.credits.trim()) add("credits", "credits, as one line", s?.credits.text, d.credits.trim(), (own) => void (own.credits = { text: d.credits.trim() }));
  add("oneLine", "one line", was.oneLine, d.oneLine.trim(), (_o, mine) => void (mine.oneLine = d.oneLine.trim()));
  add("kind", "kind of release", was.kind, r.kind.trim(), (_o, mine) => void (mine.kind = r.kind.trim()));
  for (const k of DETAILS) add(k, k, was[k], d.prep[k].trim(), (_o, mine) => void (mine[k] = d.prep[k].trim()));
  for (const k of SOCIALS) add(k, k, was.socials?.[k], d.socials[k].trim(), (_o, mine) => void (mine.socials = { ...mine.socials, [k]: d.socials[k].trim() }));
  return { rows, held };
}
const tick = (r: { id: string; label: string; from: string; to: string }, on: boolean) => ({
  id: r.id,
  on,
  label: r.from ? `${r.label}: ${short(r.from)} → ${short(r.to)}` : `${r.label}: ${short(r.to)}`,
});

/* reads and asks. null when nothing was chosen; it never writes */
async function pickIn(file: File, sheet: SheetData | null, demo = false): Promise<{ say: string } | { pack: Pack; data: SheetData; fresh: boolean; count: number } | null> {
  if (file.size > StitchSpine.contract.LIMITS.maxPackChars) return { say: "that file is too big to be a song pack. nothing changed." };
  const got = await StitchSpine.read(await file.text().catch(() => ""));
  if (!got.ok || !got.pack) return { say: `${got.errors[0] ?? "that isn’t a stitch song pack."} nothing changed.` };
  const pack = got.pack;
  const rows = rowsIn(pack, sheet ?? blankData());
  const cover = coverOf(pack);
  // press. has no use for the song's sound, so a pack without it is still a whole one here
  const over = rows.filter((r) => r.from).length;
  // the demo always gets a sheet of its own, so there is nothing to ask
  const ans = demo ? { id: "new", ticks: Object.fromEntries(rows.map((r) => [r.id, true])) as Record<string, boolean> } : await StitchSpine.ask({
    title: `${pack.song.title || "untitled"}.`,
    lead: [
      `${StitchSpine.contents(pack).join(" · ")}.`,
      !rows.length ? "your sheet already says all of this." : sheet ? "tick what goes on this sheet." : "tick what goes on a new sheet.",
      ...(over ? [`${over === 1 ? "one line" : `${over} lines`} would replace what you typed, so ${over === 1 ? "it starts" : "they start"} unticked.`] : []),
    ],
    ticks: rows.map((r) => tick(r, !r.from)),
    warn: [
      ...(cover ? ["the cover is inside. you’ll find it under song pack."] : []),
      ...(pack.song.caption || pack.song.altText ? ["the caption and alt text are inside. copy them under song pack."] : []),
    ],
    choices: sheet
      ? [{ id: "here", label: rows.length ? "put the ticked on this sheet." : "keep the pack with this sheet.", go: true }, { id: "new", label: "start a new sheet with it." }]
      : [{ id: "new", label: "start a sheet with it.", go: true }],
  });
  if (!ans) return null;
  const fresh = ans.id === "new";
  // a new sheet has nothing to replace, so it takes every line except those unticked that had nothing to replace here either
  const from = fresh && sheet ? rowsIn(pack, blankData()) : rows;
  const off = new Set(rows.filter((r) => !r.from && !ans.ticks[r.id]).map((r) => r.id));
  const use = from.filter((r) => (fresh ? !off.has(r.id) : ans.ticks[r.id]));
  return { pack, fresh, count: use.length, data: clampSheetData(use.reduce((d, r) => r.put(d), fresh || !sheet ? blankData() : sheet)) };
}
const coverOf = (pack: Pack | null): Asset | null => pack?.assets.find((a) => a.kind === "cover" && a.embedded) ?? null;
async function newSheet(got: { pack: Pack; data: SheetData }): Promise<number> {
  const { sheet } = await api.saveSheet({ id: null, name: got.pack.song.title.trim().slice(0, 118) || "untitled sheet.", data: got.data });
  await StitchSpine.store.setBase("press", sheet.id, got.pack);
  return sheet.id;
}

function Picker({ children, busy, onFile, className }: { children: ReactNode; busy: boolean; onFile: (f: File) => void; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" disabled={busy} onClick={() => ref.current?.click()} className={className ?? "border border-[var(--text)] px-4 py-2 disabled:opacity-50"}>
        {children}
      </button>
      <input
        ref={ref}
        type="file"
        accept=".json,application/json"
        aria-label="choose a song pack"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
    </>
  );
}

/* on the first screen, before there is a sheet */
export function StartFromPack({ onSheet }: { onSheet: (id: number) => void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const bring = async (f: File, demo = false) => {
    setBusy(true);
    try {
      const got = await pickIn(f, null, demo);
      if (!got) setNote("left as it was.");
      else if ("say" in got) setNote(got.say);
      else onSheet(await newSheet(got));
    } catch {
      setNote("that couldn’t be saved on this device. nothing changed.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-3">
      <Picker
        busy={busy}
        className="border border-[var(--text)] px-8 py-4 text-lg disabled:opacity-50"
        onFile={bring}
      >
        open a song pack.
      </Picker>
      <p className="mt-3">
        <button type="button" disabled={busy} className="min-h-11 text-lg underline underline-offset-4 disabled:opacity-50" onClick={() => void StitchSpine.demo().then((f) => bring(f, true), () => setNote("the demo song couldn’t be fetched. try again with a signal."))}>
          try the demo song.
        </button>
      </p>
      {note && <p role="status" className="mt-2 text-base">{note}</p>}
    </div>
  );
}

export function SongPack({ sheetId, name, data, blocked, onData, onSheet, onUsePhoto }: {
  sheetId: number;
  name: string;
  data: SheetData;
  /** the sheet is waiting on a choice (recovered, or changed elsewhere), so nothing may be put on it. */
  blocked: boolean;
  onData: (d: SheetData) => void;
  onSheet: (id: number) => void;
  onUsePhoto: (blob: Blob) => Promise<void>;
}) {
  const [pack, setPack] = useState<Pack | null>(null);
  const [before, setBefore] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [ready, setReady] = useState<File | null>(null);
  const latest = useRef(data);
  latest.current = data;
  const mine = async () => (await StitchSpine.store.prevs("press")).find((p) => p.data?.sheetId === sheetId) ?? null;
  useEffect(() => {
    let on = true;
    void StitchSpine.store.base("press", sheetId).then((p) => on && setPack(p ?? null));
    void mine().then((p) => on && setBefore(p?.k ?? null));
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetId]);
  const run = async (work: () => Promise<string>) => {
    if (busy) return;
    setBusy(true);
    try {
      setNote(await work());
    } catch {
      setNote("that couldn’t be saved on this device. nothing changed.");
    } finally {
      setBusy(false);
    }
  };

  const open = (f: File) =>
    run(async () => {
      if (blocked) return "choose which version of this sheet to keep first, at the top.";
      const got = await pickIn(f, latest.current);
      if (!got) return "left as it was.";
      if ("say" in got) return got.say;
      if (got.fresh) {
        onSheet(await newSheet(got));
        return "";
      }
      // what was here is put away first. if it can't be, nothing changes
      const k = await StitchSpine.store.keep("press", name, { sheetId, data: latest.current, pack });
      await StitchSpine.store.setBase("press", sheetId, got.pack);
      setBefore(k);
      setPack(got.pack);
      setReady(null);
      onData(got.data);
      return got.count ? `${got.count === 1 ? "one line is" : `${got.count} lines are`} on your sheet.` : "the pack is kept with this sheet. no line changed.";
    });

  const back = () =>
    run(async () => {
      if (blocked) return "choose which version of this sheet to keep first, at the top.";
      const p = await mine();
      if (!p) return "there’s nothing to put back.";
      const ans = await StitchSpine.ask({
        title: "put back what was there?",
        lead: [`this sheet as it was on ${new Date(p.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}, before the song pack. anything typed since goes.`],
        choices: [{ id: "go", label: "put it back.", go: true }],
      });
      if (!ans) return "left as it was.";
      await StitchSpine.store.setBase("press", sheetId, p.data.pack ?? null);
      await StitchSpine.store.drop(p.k);
      setPack(p.data.pack ?? null);
      setReady(null);
      onData(clampSheetData(p.data.data));
      setBefore((await mine())?.k ?? null);
      return "the sheet is as it was before.";
    });

  const make = () =>
    run(async () => {
      const { rows, held } = rowsOut(latest.current, pack);
      if (!rows.length && !pack) return held.length ? `nothing to send yet: ${held.join(", ")}.` : "nothing to send yet. add a name or a release first.";
      const ans = await StitchSpine.ask({
        title: "make a song pack.",
        lead: [
          pack ? `${pack.song.title || "untitled"}, with everything the other tools put in it.` : "a new song pack, from this sheet.",
          rows.length ? "tick what goes in it." : "your sheet has nothing new for it.",
          "email, booking, phone and quotes stay here.",
        ],
        ticks: rows.map((r) => tick(r, true)),
        warn: held.map((h) => `${h}, so it stays here.`),
        choices: [{ id: "go", label: "make it.", go: true }],
        close: "not now.",
      });
      if (!ans) return "left as it was.";
      const own: Record<string, any> = {};
      const ext: Record<string, any> = {};
      for (const r of rows) if (ans.ticks[r.id]) r.put(own, ext);
      if (ext.socials) ext.socials = { ...pack?.extensions.press?.socials, ...ext.socials };
      const made = StitchSpine.write(pack, { song: own, assets: [], ext, status: { press: "sheet made" } }, "press");
      const ok = StitchSpine.contract.validate(made);
      if (!ok.ok) return `the pack couldn’t be made: ${ok.errors[0]}. nothing changed.`;
      await StitchSpine.store.setBase("press", sheetId, made);
      setPack(made);
      setReady(StitchSpine.toFile(made));
      return "the song pack is made. send it now.";
    });

  const cover = coverOf(pack);
  const words: [string, string][] = pack ? ([["caption", str(pack.song.caption)], ["alt text", str(pack.song.altText)]] as [string, string][]).filter(([, v]) => v) : [];
  const line = "border border-[var(--text)] px-4 py-2 disabled:opacity-50";
  const coverBlob = () => {
    const bytes = StitchSpine.assetBytes(cover);
    return cover && bytes ? new Blob([bytes as BlobPart], { type: cover.mime || "image/png" }) : null;
  };
  return (
    <section aria-label="song pack" className="no-print mt-6 border-t border-[var(--border)] pt-3">
      <p className="text-sm text-[var(--dim)]">song pack. one file, between the tools.</p>
      {pack && <p className="mt-1 text-base">with this sheet: {pack.song.title || "untitled"}. {StitchSpine.contents(pack).join(" · ")}.</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Picker busy={busy} onFile={(f) => void open(f)}>open a song pack.</Picker>
        <button type="button" disabled={busy} className={line} onClick={() => void make()}>make a song pack.</button>
        {ready && (
          <button type="button" className="bg-[var(--accent)] px-4 py-2 text-[var(--on-accent)]" onClick={() => void StitchSpine.send(ready).then((r) => setNote(r.say))}>
            send the song pack.
          </button>
        )}
        {before && <button type="button" disabled={busy} className="px-3 py-2 text-[var(--dim)] underline" onClick={() => void back()}>put back what was there.</button>}
      </div>
      {note && <p role="status" className="mt-2 text-base">{note}</p>}
      {cover && (
        <div className="mt-4 flex items-start gap-3">
          <img src={cover.dataUrl} alt={str(pack?.song.cover.alt) || `cover for ${pack?.song.title || "this song"}`} className="h-28 w-28 flex-none object-cover" />
          <div>
            <p className="text-base">the cover from the pack.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                className={line}
                onClick={() => {
                  const b = coverBlob();
                  if (!b) return setNote("that cover couldn’t be read.");
                  void shareOrDownloadBlob(b, cover.name || "cover.png", "cover.").then((o) => setNote(exportOutcomeMessage(o, "cover")));
                }}
              >
                save the cover.
              </button>
              <button
                type="button"
                disabled={busy || blocked}
                className={line}
                onClick={() =>
                  void run(async () => {
                    const b = coverBlob();
                    if (!b) return "that cover couldn’t be read.";
                    const ans = await StitchSpine.ask({ title: "use the cover as the sheet’s photo?", lead: ["if the sheet has a photo, the cover takes its place."], choices: [{ id: "go", label: "use the cover.", go: true }] });
                    if (!ans) return "left as it was.";
                    await onUsePhoto(b);
                    return "the cover is the photo on this sheet.";
                  })
                }
              >
                use it as the photo.
              </button>
            </div>
          </div>
        </div>
      )}
      {words.map(([label, v]) => (
        <div key={label} className="mt-4">
          <p className="text-sm text-[var(--accent)]">{label} from the pack.</p>
          <p className="mt-1 whitespace-pre-line leading-relaxed">{v}</p>
          <button type="button" className={`mt-2 ${line}`} onClick={async () => setNote((await copyText(v)) ? `${label} copied.` : "copy didn’t work here.")}>
            copy the {label}.
          </button>
        </div>
      ))}
    </section>
  );
}
