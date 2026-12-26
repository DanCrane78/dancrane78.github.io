/* next thing. — the front door of the framework.
   Tools first, any order, nothing locked: dep. play live is the big
   first tile because it gets used most, then draft. write, take.
   film, sleeve. cover, ident. post, press. present/release. every
   tile opens its tool, and no song data travels with any tile. Song status moves only
   by explicit export/import (backup. panel). Under the tools,
   next thing. is only a suggestion — the earliest-due unfinished
   job — and the suggested order is one way through the chain for
   anyone who wants it. Neither ever blocks a tool. Tick a job and
   the suggestion steps forward; snooze it and the one after shows.
   Everything saves on this phone. No account, nothing leaves
   unless the user exports a backup or song pack by hand. A save
   that cannot be read is quarantined aside, never overwritten by
   a reseed. First run starts empty: stay home. appears only as a
   removable demo, never as the user's song. */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Pack } from "../shell/spine";
import { SafeAreaTopScrim } from "../shell/sdk";

/* ---------- the chain ---------- */

type ToolId = "draft" | "dep" | "take" | "sleeve" | "ident" | "press";

interface Tool {
  id: ToolId;
  name: string;
  verb: string;
  /* every tool has its own address on this site */
  url: string;
}

const TOOLS: Tool[] = [
  { id: "draft", name: "draft.", verb: "write.", url: "/draft/" },
  { id: "dep", name: "dep.", verb: "play.", url: "/stage/" },
  { id: "take", name: "take.", verb: "film.", url: "/take/" },
  { id: "sleeve", name: "sleeve.", verb: "cover.", url: "/sleeve/" },
  { id: "ident", name: "ident.", verb: "post.", url: "/ident/" },
  { id: "press", name: "press.", verb: "present/release.", url: "/press/" },
];

const toolById = (id: ToolId): Tool => TOOLS.find((t) => t.id === id) ?? TOOLS[0]!;

/* display order is use order, not chain order: dep. first and
   biggest, because it gets opened most. the chain order lives in
   JOBS and is only ever a suggestion. */
const DISPLAY_TOOLS: Tool[] = ["dep", "draft", "take", "sleeve", "ident", "press"].map(
  (id) => toolById(id as ToolId),
);

interface JobTemplate {
  id: string;
  tool: ToolId;
  job: string;
  detail: string;
  /* days before release day this job is due */
  dueBefore: number;
}

const JOBS: JobTemplate[] = [
  {
    id: "words",
    tool: "draft",
    job: "words to remember.",
    detail: "write to the track in draft. big pad, loop the bar, no line-per-bar. done when you can sing it through without stopping.",
    dueBefore: 42,
  },
  {
    id: "cover",
    tool: "sleeve",
    job: "make the cover.",
    detail: "your image or a free flux background, words pulled by hand, 3000×3000 out. the distributor will ask for it, so it comes early.",
    dueBefore: 35,
  },
  {
    id: "distributor",
    tool: "press",
    job: "send it to the distributor.",
    detail: "press. lines the fields up in the order the distributor asks: title, artist, credits, isrc, cover. you paste, they queue it. four weeks gives the pitches time.",
    dueBefore: 28,
  },
  {
    id: "press-sheet",
    tool: "press",
    job: "send the press sheet.",
    detail: "one page: photo, one line, the song, the date. radio, blogs, bbc introducing. short beats clever.",
    dueBefore: 21,
  },
  {
    id: "hook",
    tool: "take",
    job: "film the hook.",
    detail: "one take over the track, words on screen, 9:16. the best fifteen seconds, not the whole song. film three, keep one.",
    dueBefore: 14,
  },
  {
    id: "first-post",
    tool: "ident",
    job: "post the first one.",
    detail: "ident. turns the take into a week of posts. first one goes out a week before release, so release day is not the first anyone hears of it.",
    dueBefore: 7,
  },
  {
    id: "live",
    tool: "dep",
    job: "learn it for live.",
    detail: "backing track and timed words in dep. play it through standing up, phone on the floor, no stopping. that is the rehearsal.",
    dueBefore: 3,
  },
  {
    id: "release-post",
    tool: "ident",
    job: "post on release day.",
    detail: "the song is out. post the hook again with the link, pin it, then go and do something else. the chain starts again with the next song.",
    dueBefore: 0,
  },
];

/* ---------- state ---------- */

interface JobState {
  done?: boolean;
  snoozedUntil?: string;
  worked?: boolean;
  note?: string;
}

interface Song {
  id: string;
  artist: string;
  title: string;
  release: string; /* yyyy-mm-dd */
  demo?: boolean;
  jobs: Record<string, JobState>;
  carried: string[];
  /* what a song pack said, and when it was brought in. a copy: it never updates by itself */
  pack?: PackNote;
}

interface PackNote {
  packId: string;
  songId: string;
  at: string;
  from: string;
  status: Record<string, string>;
  deadlines: { label: string; dueAt: string; tool: string }[];
}

interface Worked {
  id: string;
  text: string;
  from: string;
  demo?: boolean;
}

interface Store {
  songs: Song[];
  activeId: string;
  worked: Worked[];
}

const KEY = "next-thing-v1";
const QUARANTINE_PREFIX = `${KEY}-quarantine-`;
const BEFORE_IMPORT_PREFIX = `${KEY}-before-import-`;
const MAX_IMPORT_CHARS = 2_000_000;
const uid = () => Math.random().toString(36).slice(2, 10);

/* First run starts empty. Nothing is seeded as the user's song:
   stay home. exists only as a removable demo (stayHomeDemo). */
function emptyStore(): Store {
  return { songs: [], activeId: "", worked: [] };
}

function stayHomeDemo(): Song {
  return {
    id: uid(),
    artist: "dan crane.",
    title: "stay home.",
    release: "2027-02-02",
    demo: true,
    jobs: {},
    carried: [],
  };
}

function demoSong(): Song {
  return {
    id: uid(),
    artist: "example artist.",
    title: StitchSpine.DEMO,
    release: iso(addDays(today(), 28)),
    demo: true,
    jobs: {
      words: { done: true },
      cover: { done: true, worked: true, note: "big words, one photo, nothing else." },
    },
    carried: [],
  };
}

/* ---------- validation ----------
   A stored or imported record is checked field by field. Anything
   the wrong shape is treated as unreadable, never silently
   dropped, coerced or reseeded over: on load it is quarantined
   aside and saving stays blocked until the user chooses. */

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
function validDateString(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00`);
  return !Number.isNaN(d.getTime()) && iso(d) === v;
}
function optString(v: unknown, max: number): string | null {
  if (v === undefined) return "";
  return typeof v === "string" && v.length <= max ? v : null;
}
function validateJobState(v: unknown): JobState | null {
  if (!isRecord(v)) return null;
  const out: JobState = {};
  if (v.done !== undefined) {
    if (typeof v.done !== "boolean") return null;
    out.done = v.done;
  }
  if (v.worked !== undefined) {
    if (typeof v.worked !== "boolean") return null;
    out.worked = v.worked;
  }
  if (v.snoozedUntil !== undefined) {
    if (!validDateString(v.snoozedUntil)) return null;
    out.snoozedUntil = v.snoozedUntil;
  }
  if (v.note !== undefined) {
    if (typeof v.note !== "string" || v.note.length > 5000) return null;
    out.note = v.note;
  }
  return out;
}
function validatePackNote(v: unknown): PackNote | null {
  if (!isRecord(v) || typeof v.packId !== "string" || typeof v.at !== "string") return null;
  const text = (x: unknown) => (typeof x === "string" ? x.slice(0, 300) : "");
  return {
    packId: v.packId,
    songId: text(v.songId),
    at: v.at,
    from: text(v.from),
    status: isRecord(v.status)
      ? Object.fromEntries(Object.entries(v.status).filter(([, x]) => typeof x === "string").slice(0, 40)) as Record<string, string>
      : {},
    deadlines: Array.isArray(v.deadlines)
      ? v.deadlines.filter(isRecord).slice(0, 100).map((d) => ({ label: text(d.label), dueAt: text(d.dueAt), tool: text(d.tool) }))
      : [],
  };
}
function validateSong(v: unknown): Song | null {
  if (!isRecord(v)) return null;
  if (typeof v.id !== "string" || !v.id || v.id.length > 100) return null;
  if (typeof v.title !== "string" || v.title.length > 500) return null;
  const artist = optString(v.artist, 500);
  if (artist === null) return null;
  if (!validDateString(v.release)) return null;
  if (v.demo !== undefined && typeof v.demo !== "boolean") return null;
  const jobs: Record<string, JobState> = {};
  if (v.jobs !== undefined) {
    if (!isRecord(v.jobs)) return null;
    for (const [jobId, state] of Object.entries(v.jobs)) {
      const checked = validateJobState(state);
      if (!checked) return null;
      jobs[jobId] = checked;
    }
  }
  const carried: string[] = [];
  if (v.carried !== undefined) {
    if (!Array.isArray(v.carried) || v.carried.length > 500) return null;
    for (const c of v.carried) {
      if (typeof c !== "string" || c.length > 1000) return null;
      carried.push(c);
    }
  }
  return {
    id: v.id,
    artist,
    title: v.title,
    release: v.release,
    demo: !!v.demo,
    jobs,
    carried,
    ...(validatePackNote(v.pack) ? { pack: validatePackNote(v.pack)! } : {}),
  };
}
function validateWorked(v: unknown): Worked | null {
  if (!isRecord(v)) return null;
  if (typeof v.id !== "string" || !v.id || v.id.length > 100) return null;
  if (typeof v.text !== "string" || v.text.length > 1000) return null;
  const from = optString(v.from, 500);
  if (from === null) return null;
  if (v.demo !== undefined && typeof v.demo !== "boolean") return null;
  return { id: v.id, text: v.text, from, demo: !!v.demo };
}
function validateStore(v: unknown): Store | null {
  if (!isRecord(v)) return null;
  if (!Array.isArray(v.songs) || v.songs.length > 500) return null;
  const songs: Song[] = [];
  const seen = new Set<string>();
  for (const entry of v.songs) {
    const song = validateSong(entry);
    if (!song || seen.has(song.id)) return null;
    seen.add(song.id);
    songs.push(song);
  }
  const worked: Worked[] = [];
  if (v.worked !== undefined) {
    if (!Array.isArray(v.worked) || v.worked.length > 5000) return null;
    const seenWorked = new Set<string>();
    for (const entry of v.worked) {
      const note = validateWorked(entry);
      if (!note || seenWorked.has(note.id)) return null;
      seenWorked.add(note.id);
      worked.push(note);
    }
  }
  /* a stale active pointer is the one safe repair: no song, tick
     or note is lost by pointing at the first song instead */
  const activeId =
    typeof v.activeId === "string" && songs.some((s) => s.id === v.activeId)
      ? v.activeId
      : (songs[0]?.id ?? "");
  return { songs, activeId, worked };
}

interface Recovery {
  quarantineKey: string | null;
  raw: string;
  reason: string;
}

interface LoadResult {
  store: Store;
  recovery: Recovery | null;
}

function quarantine(raw: string): string | null {
  const key = `${QUARANTINE_PREFIX}${Date.now()}-${uid()}`;
  try {
    localStorage.setItem(key, raw);
    return key;
  } catch {
    return null;
  }
}

function loadStore(): LoadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return {
      store: emptyStore(),
      recovery: { quarantineKey: null, raw: "", reason: "saved songs could not be read on this phone." },
    };
  }
  if (!raw) return { store: emptyStore(), recovery: null };
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  const store = parsed === null ? null : validateStore(parsed);
  if (store) return { store, recovery: null };
  /* unreadable: keep the exact bytes aside, leave the original
     key untouched, and block saving until the user decides.
     never reseed over it. */
  return {
    store: emptyStore(),
    recovery: {
      quarantineKey: quarantine(raw),
      raw,
      reason: "your saved songs could not be read. nothing has been overwritten.",
    },
  };
}

/* ---------- dates ---------- */

function today(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
function parseDate(value: string): Date {
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? today() : d;
}
function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}
function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function diffDays(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / 86400000);
}
function fmtDate(d: Date, year = false): string {
  return d
    .toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      ...(year ? { year: "numeric" as const } : {}),
    })
    .toLowerCase()
    .replace(",", "");
}
function dueWords(due: Date): string {
  const n = diffDays(due, today());
  if (n === 0) return "due today.";
  if (n === 1) return "due tomorrow.";
  if (n > 1) return `due in ${n} days.`;
  if (n === -1) return "a day late.";
  return `${-n} days late.`;
}
function releaseWords(release: Date): string {
  const n = diffDays(release, today());
  if (n === 0) return "release day.";
  if (n === 1) return "out tomorrow.";
  if (n > 1) return `${n} days to release.`;
  if (n === -1) return "out yesterday.";
  return `out ${-n} days ago.`;
}

/* ---------- gaps, ranked plainly ---------- */

const GAPS: { title: string; state: string; detail: string }[] = [
  {
    title: "next thing.",
    state: "here now.",
    detail: "every tool open any time, dep. first because it gets used most, and a suggested next job with its deadline underneath. the order is there if you want it. it never locks anything. every tile opens its tool. no song data travels with a tile — status moves only when you export and import it by hand.",
  },
  {
    title: "start from nothing.",
    state: "here now.",
    detail: "a demo song to poke at, and a blank start that carries the whole chain with it. no empty app staring back.",
  },
  {
    title: "reuse what worked.",
    state: "here now.",
    detail: "mark what worked, carry it into the next song. the hook that landed should not have to be reinvented.",
  },
  {
    title: "backup.",
    state: "here now.",
    detail: "export everything to a file by hand, import it back with a preview first — merge or replace, never a silent overwrite. a song pack carries one song and its job status the same way. no account, no cloud sync: the file goes where you put it. if a save ever cannot be read, it is kept aside untouched for recovery, never wiped.",
  },
  {
    title: "money and admin.",
    state: "later. not built.",
    detail: "splits agreed in writing, prs and ppl registration, invoices, gig fees and travel. the independent part nobody puts on a poster.",
  },
  {
    title: "an audience you own.",
    state: "later. not built.",
    detail: "mailing list capture and a link page, so a release does not depend on an algorithm remembering you exist.",
  },
  {
    title: "gigs.",
    state: "later. not built.",
    detail: "venue pitches, follow-up dates, rider and setlist in one place. dep. covers playing the gig, not getting it.",
  },
  {
    title: "plain numbers.",
    state: "later. not built.",
    detail: "what worked, money in and out, next release date. three numbers, no analytics dashboard.",
  },
];

/* ---------- app ---------- */

type Panel = null | "song" | "start" | "reuse" | "gaps" | "backup";

interface ImportPreview {
  kind: "backup" | "song-pack" | "stitch-pack";
  /* a song pack from any tool: the pack itself, the song here it belongs to, and what would change */
  pack?: Pack;
  matchId?: string;
  changes?: string[];
  store?: Store;
  song?: Song;
  worked?: Worked[];
  exportedAt?: string;
  sourceName: string;
}

export function App() {
  const [boot] = useState<LoadResult>(loadStore);
  const [store, setStore] = useState<Store>(boot.store);
  const [recovery, setRecovery] = useState<Recovery | null>(boot.recovery);
  /* while a recovery is undecided, nothing writes over the
     unreadable save */
  const [saveBlocked, setSaveBlocked] = useState(!!boot.recovery);
  const [saveFailed, setSaveFailed] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [jobPanel, setJobPanel] = useState<string | null>(null);
  const [snoozeOpen, setSnoozeOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [undo, setUndo] = useState<{ songId: string; jobId: string; prev: JobState } | null>(null);
  const [workedOffer, setWorkedOffer] = useState<{ jobId: string; job: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newWorked, setNewWorked] = useState("");

  /* backup / import */
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [importError, setImportError] = useState("");
  const [pasteImport, setPasteImport] = useState("");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [keptCopiesTick, setKeptCopiesTick] = useState(0);
  const [confirmDeleteCopy, setConfirmDeleteCopy] = useState<string | null>(null);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  /* the song pack is made before the tap, so the share sheet opens straight off it */
  const packTextRef = useRef("");

  useEffect(() => {
    if (saveBlocked) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }, [store, saveBlocked]);

  /* the same page open twice: the other one's save is taken in here, never written over */
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue || saveBlocked) return;
      try {
        const other = validateStore(JSON.parse(e.newValue));
        if (other) setStore((s) => (JSON.stringify(s) === JSON.stringify(other) ? s : other));
      } catch {
        /* left as it is */
      }
    };
    addEventListener("storage", on);
    return () => removeEventListener("storage", on);
  }, [saveBlocked]);

  const song = store.songs.find((s) => s.id === store.activeId) ?? store.songs[0] ?? null;
  const release = parseDate(song?.release ?? iso(addDays(today(), 42)));

  const jobDue = useCallback(
    (job: JobTemplate) => addDays(release, -job.dueBefore),
    [release.getTime()], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const { next, allSnoozed, doneCount } = useMemo(() => {
    const jobs = song?.jobs ?? {};
    const unfinished = JOBS.filter((j) => !jobs[j.id]?.done);
    const awake = unfinished.filter((j) => {
      const until = jobs[j.id]?.snoozedUntil;
      return !until || diffDays(parseDate(until), today()) <= 0;
    });
    const byDue = (a: JobTemplate, b: JobTemplate) =>
      jobDue(a).getTime() - jobDue(b).getTime() || JOBS.indexOf(a) - JOBS.indexOf(b);
    const picked = [...awake].sort(byDue)[0] ?? [...unfinished].sort(byDue)[0] ?? null;
    return {
      next: picked,
      allSnoozed: !!picked && awake.length === 0,
      doneCount: JOBS.length - unfinished.length,
    };
  }, [song, jobDue]);

  /* what the other tools have saved in this browser. looked at, never touched. the demo doesn't count */
  const [saved, setSaved] = useState<{ dep: number; draft: number } | null>(null);
  useEffect(() => {
    const lib = (window as unknown as { StitchLibrary?: { index(): Promise<{ tool: string; kind: string; bare?: boolean; demo?: boolean }[]> } }).StitchLibrary;
    const look = () => void lib?.index().then((us) => {
      const n = (tool: string, kind: string) => us.filter((u) => u.tool === tool && u.kind === kind && !u.bare && !u.demo).length;
      setSaved({ dep: n("dep.", "song"), draft: n("draft.", "draft") });
    }, () => setSaved(null));
    look();
    const back = () => { if (document.visibilityState === "visible") look(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  const many = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const savedWords = saved ? [saved.draft && `${many(saved.draft, "draft")} in draft.`, saved.dep && `${many(saved.dep, "song")} in dep.`].filter(Boolean).join(" ") : "";

  const workedHere = store.worked.filter((w) => !!w.demo === !!song?.demo);

  /* ----- mutations ----- */

  function patchSong(id: string, patch: Partial<Song>) {
    setStore((s) => ({ ...s, songs: s.songs.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  }
  function patchJob(jobId: string, patch: Partial<JobState>) {
    if (!song) return;
    const songId = song.id;
    setStore((s) => ({
      ...s,
      songs: s.songs.map((x) =>
        x.id === songId
          ? { ...x, jobs: { ...x.jobs, [jobId]: { ...x.jobs[jobId], ...patch } } }
          : x,
      ),
    }));
  }
  function say(text: string) {
    setNotice(text);
  }
  function tick(job: JobTemplate) {
    if (!song) return;
    setUndo({ songId: song.id, jobId: job.id, prev: { ...song.jobs[job.id] } });
    patchJob(job.id, { done: true, snoozedUntil: undefined });
    setSnoozeOpen(false);
    setJobPanel(null);
    setWorkedOffer({ jobId: job.id, job: job.job });
    say(`done. ${job.job}`);
  }
  function untick(job: JobTemplate) {
    patchJob(job.id, { done: false });
    say(`back on the list. ${job.job}`);
  }
  function snooze(job: JobTemplate, days: number) {
    if (!song) return;
    const until = addDays(today(), days);
    setUndo({ songId: song.id, jobId: job.id, prev: { ...song.jobs[job.id] } });
    patchJob(job.id, { snoozedUntil: iso(until) });
    setSnoozeOpen(false);
    setJobPanel(null);
    setWorkedOffer(null);
    say(`snoozed. ${job.job} back ${days === 1 ? "tomorrow" : fmtDate(until)}.`);
  }
  function doUndo() {
    if (!undo) return;
    setStore((s) => ({
      ...s,
      songs: s.songs.map((x) =>
        x.id === undo.songId
          ? { ...x, jobs: { ...x.jobs, [undo.jobId]: undo.prev } }
          : x,
      ),
    }));
    setUndo(null);
    setWorkedOffer(null);
    say("put back.");
  }
  function markWorked(jobId: string, jobText: string) {
    if (!song) return;
    const fromTitle = song.title;
    const isDemo = !!song.demo;
    patchJob(jobId, { worked: true });
    setStore((s) => {
      if (s.worked.some((w) => w.text === jobText && !!w.demo === isDemo)) return s;
      return {
        ...s,
        worked: [
          ...s.worked,
          { id: uid(), text: jobText, from: fromTitle, demo: isDemo },
        ],
      };
    });
    setWorkedOffer(null);
    say("kept. it carries into the next song.");
  }
  function addSong(nextSong: Song, openEdit: boolean) {
    setStore((s) => ({ ...s, songs: [...s.songs, nextSong], activeId: nextSong.id }));
    setPanel(openEdit ? "song" : null);
    setJobPanel(null);
    setUndo(null);
    setWorkedOffer(null);
  }
  function blankSong(carried: string[] = []): Song {
    return {
      id: uid(),
      artist: !song || song.demo ? "" : song.artist,
      title: "",
      release: iso(addDays(today(), 42)),
      jobs: {},
      carried,
    };
  }
  function seeDemo() {
    const existing = store.songs.find((s) => s.demo && s.title !== "stay home.");
    if (existing) {
      setStore((s) => ({ ...s, activeId: existing.id }));
      setPanel(null);
    } else {
      addSong(demoSong(), false);
    }
    say("demo. poke at it. nothing here is yours.");
  }
  function removeDemo() {
    if (!song?.demo) return;
    const demoId = song.id;
    setStore((s) => {
      const songs = s.songs.filter((x) => x.id !== demoId);
      return {
        songs,
        activeId: songs.find((x) => !x.demo)?.id ?? songs[0]?.id ?? "",
        worked: s.worked.filter((w) => !w.demo),
      };
    });
    setPanel(null);
    setJobPanel(null);
    say("demo removed.");
  }
  function resetDemo() {
    if (!song?.demo) return;
    const fresh = song.title === "stay home." ? stayHomeDemo() : demoSong();
    const demoId = song.id;
    setStore((s) => ({
      ...s,
      songs: s.songs.map((x) => (x.id === demoId ? { ...fresh, id: x.id } : x)),
      worked: s.worked.filter((w) => !w.demo),
    }));
    say("demo reset.");
  }
  function backToMine() {
    const mine = store.songs.find((s) => !s.demo);
    if (mine) {
      setStore((s) => ({ ...s, activeId: mine.id }));
      say(`back to ${mine.title || "your song"}`);
    } else {
      addSong(blankSong(), true);
    }
    setPanel(null);
  }

  /* ----- honest file routes -----
     A resolved share only means the share sheet finished; this
     page cannot see where the file landed, and says so. A
     download click only starts a download. Copy is the one route
     whose success can actually be known here. */

  async function shareTextFile(
    label: string,
    filename: string,
    text: string,
    mime: string,
    fallback: () => void,
  ) {
    const nav = navigator as Navigator & {
      canShare?: (data: { files: File[] }) => boolean;
      share?: (data: { files: File[]; title: string }) => Promise<void>;
    };
    if (typeof nav.share !== "function") {
      fallback();
      say(`share is not available here. copy the ${label}, or download it.`);
      return;
    }
    const base = filename.replace(/\.[^.]+$/, "");
    const candidates = [
      new File([text], filename, { type: mime }),
      new File([text], filename, { type: "text/plain" }),
      new File([text], `${base}.txt`, { type: "text/plain" }),
    ];
    const file =
      typeof nav.canShare === "function"
        ? candidates.find((c) => nav.canShare?.({ files: [c] }))
        : candidates[0];
    if (!file) {
      fallback();
      say(`share will not take the file here. copy the ${label}, or download it.`);
      return;
    }
    try {
      await nav.share({ files: [file], title: `next thing. ${label}.` });
      say(
        `${label} share finished. check files or the app you picked — this page cannot see where it landed.`,
      );
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        say("share cancelled. nothing sent.");
      } else {
        fallback();
        say(`share did not work here. copy the ${label}, or download it.`);
      }
    }
  }
  function downloadTextFile(label: string, filename: string, text: string, mime: string) {
    const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    say(
      `${label} download started. check downloads or files — if it is not there, use share or copy instead.`,
    );
  }
  async function copyText(label: string, text: string, fallback: () => void) {
    try {
      await navigator.clipboard.writeText(text);
      say(`${label} copied.`);
    } catch {
      fallback();
      say(`copy did not work here. use share or download for the ${label}.`);
    }
  }

  /* ----- backup, song pack, recovery -----
     The only way song data or status moves: the user exports a
     file here and imports it there. Nothing is sent to a tool
     by opening its tile. */

  function backupText(): string {
    return JSON.stringify(
      {
        kind: "next-thing-backup",
        version: 1,
        exportedAt: new Date().toISOString(),
        store,
      },
      null,
      2,
    );
  }
  /* the shared song pack: what every tool here opens. anything the pack already carried goes back out with it */
  async function makeSongPack(): Promise<string> {
    if (!song) return "";
    const base = (await StitchSpine.store.base("next-thing", song.id).catch(() => null)) ?? null;
    const { pack: _note, ...own } = song;
    const kept = (base?.song.deadlines ?? []).filter((d: { id?: string }) => !String(d.id ?? "").startsWith("next-"));
    const pack = StitchSpine.write(
      base,
      {
        song: {
          title: song.title,
          artist: song.artist,
          release: { date: song.release },
          deadlines: [
            ...kept,
            ...JOBS.map((j) => ({ id: `next-${j.id}`, label: j.job, dueAt: iso(jobDue(j)), tool: j.tool })),
          ],
        },
        status: { "next-thing": `${doneCount} of ${JOBS.length} jobs done` },
        ext: { song: own, worked: workedHere },
      },
      "next-thing",
    );
    return StitchSpine.contract.serialise(pack);
  }
  const songPackText = () => packTextRef.current || null;
  useEffect(() => {
    packTextRef.current = "";
    if (panel !== "backup" || !song) return;
    let live = true;
    void makeSongPack()
      .then((t) => {
        if (live) packTextRef.current = t;
      })
      .catch(() => say("the song pack could not be made here. nothing has changed."));
    return () => {
      live = false;
    };
  }, [panel, store]); // eslint-disable-line react-hooks/exhaustive-deps
  function parseImport(text: string, sourceName: string): ImportPreview | null {
    if (text.length > MAX_IMPORT_CHARS) {
      setImportError("that file is too big to be a next thing. backup. nothing was imported.");
      return null;
    }
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      setImportError("that is not readable backup text. nothing was imported.");
      return null;
    }
    if (isRecord(data) && data.kind === "next-thing-backup") {
      const incoming = validateStore(data.store);
      if (!incoming) {
        setImportError("that backup does not check out. nothing was imported.");
        return null;
      }
      return {
        kind: "backup",
        store: incoming,
        exportedAt: typeof data.exportedAt === "string" ? data.exportedAt : undefined,
        sourceName,
      };
    }
    if (isRecord(data) && data.kind === "next-thing-song-pack") {
      const incomingSong = validateSong(data.song);
      if (!incomingSong) {
        setImportError("that song pack does not check out. nothing was imported.");
        return null;
      }
      const worked: Worked[] = [];
      if (data.worked !== undefined) {
        if (!Array.isArray(data.worked)) {
          setImportError("that song pack does not check out. nothing was imported.");
          return null;
        }
        for (const entry of data.worked) {
          const note = validateWorked(entry);
          if (!note) {
            setImportError("that song pack does not check out. nothing was imported.");
            return null;
          }
          worked.push(note);
        }
      }
      return {
        kind: "song-pack",
        song: incomingSong,
        worked,
        exportedAt: typeof data.exportedAt === "string" ? data.exportedAt : undefined,
        sourceName,
      };
    }
    /* a bare saved record — for example a recovery copy that
       turns out to be readable after all */
    const bare = validateStore(data);
    if (bare && bare.songs.length > 0) {
      return { kind: "backup", store: bare, sourceName };
    }
    setImportError("that is not a next thing. backup or song pack. nothing was imported.");
    return null;
  }
  /* a song pack from draft., dep., take., sleeve., ident. or press. read only: nothing is saved from here */
  async function parseStitchPack(text: string, sourceName: string): Promise<ImportPreview | null> {
    const got = await StitchSpine.read(text);
    if (!got.ok || !got.pack) {
      setImportError(`${got.errors.join(" ")} nothing was imported.`);
      return null;
    }
    const p = got.pack;
    const mine = isRecord(p.extensions["next-thing"]) ? validateSong((p.extensions["next-thing"] as { song?: unknown }).song) : null;
    const day = validDateString(p.song.release?.date) ? (p.song.release.date as string) : null;
    const match = store.songs.find((s) => !s.demo && s.pack && (s.pack.packId === p.packId || (!!s.pack.songId && s.pack.songId === p.song.id)));
    const note: PackNote = {
      packId: p.packId,
      songId: p.song.id,
      at: new Date().toISOString(),
      from: p.exportedBy,
      status: p.status as Record<string, string>,
      deadlines: (p.song.deadlines ?? []).filter((d: { id?: string }) => !String(d.id ?? "").startsWith("next-")).map((d: { label?: string; dueAt?: string; tool?: string }) => ({ label: d.label ?? "", dueAt: d.dueAt ?? "", tool: d.tool ?? "" })),
    };
    const next: Song = {
      id: match?.id ?? uid(),
      title: p.song.title || match?.title || "",
      artist: p.song.artist || match?.artist || "",
      release: day ?? match?.release ?? iso(addDays(today(), 42)),
      jobs: match?.jobs ?? mine?.jobs ?? {},
      carried: match?.carried ?? mine?.carried ?? [],
      pack: validatePackNote(note)!,
    };
    const changes: string[] = [];
    if (match) {
      if (match.title !== next.title) changes.push(`title: ${match.title || "nothing"} → ${next.title}`);
      if (match.artist !== next.artist) changes.push(`artist: ${match.artist || "nothing"} → ${next.artist}`);
      if (match.release !== next.release) changes.push(`release day: ${match.release} → ${next.release}. every deadline moves with it.`);
      if (JSON.stringify(match.pack?.status) !== JSON.stringify(next.pack?.status)) changes.push("where each tool is up to");
      if (JSON.stringify(match.pack?.deadlines) !== JSON.stringify(next.pack?.deadlines)) changes.push("deadlines in the pack");
    }
    if (!day) changes.push(match ? "no release day in the pack: yours stays." : "no release day in the pack: it starts six weeks out. change it under song.");
    return { kind: "stitch-pack", pack: p, song: next, matchId: match?.id, changes, sourceName, exportedAt: p.updatedAt };
  }
  function applyStitchPack(asNew: boolean) {
    const preview = importPreview;
    if (preview?.kind !== "stitch-pack" || !preview.song || !preview.pack) return;
    const matched = !asNew && preview.matchId ? store.songs.find((s) => s.id === preview.matchId) : undefined;
    if (matched) {
      const key = `${BEFORE_IMPORT_PREFIX}${Date.now()}-${uid()}`;
      try {
        localStorage.setItem(key, JSON.stringify(store));
      } catch {
        setImportError("could not keep a safety copy of what is here now, so nothing was changed. export a backup first.");
        return;
      }
      setKeptCopiesTick((n) => n + 1);
    }
    const arriving: Song = matched ? { ...preview.song, id: matched.id, jobs: matched.jobs, carried: matched.carried } : { ...preview.song, id: uid() };
    void StitchSpine.store.setBase("next-thing", arriving.id, preview.pack).catch(() => {});
    setStore((s) => ({
      ...s,
      songs: matched ? s.songs.map((x) => (x.id === arriving.id ? arriving : x)) : [...s.songs, arriving],
      activeId: arriving.id,
    }));
    finishImport(
      matched
        ? `${arriving.title || "the song"} brought up to date. what was here is under backup. kept copies.`
        : `${arriving.title || "untitled song."} added as a new song. nothing was overwritten.`,
    );
  }
  async function offerImport(text: string, sourceName: string) {
    setImportError("");
    setConfirmReplace(false);
    let shape: unknown = null;
    try {
      shape = JSON.parse(text);
    } catch {
      /* parseImport says so */
    }
    const shared =
      isRecord(shape) &&
      (shape.format !== undefined || shape.kind === "stitch-song-pack" || shape.kind === "kept-set-song-pack");
    const preview = shared ? await parseStitchPack(text, sourceName) : parseImport(text, sourceName);
    setImportPreview(preview);
    if (preview) say("read it. check the preview, then choose. nothing imported yet.");
  }
  async function importFromFile(file: File) {
    if (file.size > StitchSpine.contract.LIMITS.maxPackChars) {
      setImportError("that file is too big to be a next thing. backup. nothing was imported.");
      setImportPreview(null);
      return;
    }
    try {
      await offerImport(await file.text(), file.name);
    } catch {
      setImportError("that file could not be read here. nothing was imported.");
      setImportPreview(null);
    }
  }
  function mergeStores(current: Store, incoming: Store): Store {
    const songs = [...current.songs];
    for (const incomingSong of incoming.songs) {
      const clash = songs.find((s) => s.id === incomingSong.id);
      if (!clash) songs.push(incomingSong);
      else if (JSON.stringify(clash) !== JSON.stringify(incomingSong)) {
        songs.push({ ...incomingSong, id: uid() });
      }
    }
    const worked = [...current.worked];
    for (const note of incoming.worked) {
      const clash = worked.find((w) => w.id === note.id);
      if (!clash) worked.push(note);
      else if (JSON.stringify(clash) !== JSON.stringify(note)) {
        worked.push({ ...note, id: uid() });
      }
    }
    const activeId = songs.some((s) => s.id === current.activeId)
      ? current.activeId
      : (songs[0]?.id ?? "");
    return { songs, activeId, worked };
  }
  function finishImport(message: string) {
    setImportPreview(null);
    setConfirmReplace(false);
    setPasteImport("");
    setRecovery(null);
    setSaveBlocked(false);
    setPanel(null);
    say(message);
  }
  function applyMergeImport() {
    if (!importPreview) return;
    if (importPreview.kind === "backup" && importPreview.store) {
      const incoming = importPreview.store;
      setStore((s) => mergeStores(s, incoming));
      finishImport("backup merged in. your songs were kept; duplicates were not doubled.");
    } else if (importPreview.kind === "song-pack" && importPreview.song) {
      const incomingSong = { ...importPreview.song, id: uid() };
      const incomingWorked = importPreview.worked ?? [];
      setStore((s) =>
        mergeStores(
          { ...s, songs: [...s.songs, incomingSong], activeId: incomingSong.id },
          { songs: [], activeId: "", worked: incomingWorked },
        ),
      );
      finishImport(
        `song pack added as a new song. ${incomingSong.title || "untitled song."} nothing was overwritten.`,
      );
    }
  }
  function applyReplaceImport() {
    if (importPreview?.kind !== "backup" || !importPreview.store) return;
    /* keep what is here now aside first, so replace is undoable
       by hand from the kept copies list */
    if (store.songs.length > 0 || store.worked.length > 0) {
      const key = `${BEFORE_IMPORT_PREFIX}${Date.now()}-${uid()}`;
      try {
        localStorage.setItem(key, JSON.stringify(store));
      } catch {
        setImportError(
          "could not keep a safety copy of what is here now, so replace stopped. export a backup first, or merge instead.",
        );
        return;
      }
      setKeptCopiesTick((n) => n + 1);
    }
    setStore(importPreview.store);
    finishImport(
      "backup restored, replacing what was here. what was here is kept aside under backup. kept copies.",
    );
  }
  function keptCopies(): { key: string; label: string; bytes: number }[] {
    void keptCopiesTick;
    const out: { key: string; label: string; bytes: number }[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        const isQuarantine = key.startsWith(QUARANTINE_PREFIX);
        const isBefore = key.startsWith(BEFORE_IMPORT_PREFIX);
        if (!isQuarantine && !isBefore) continue;
        const stamp = Number(key.replace(QUARANTINE_PREFIX, "").replace(BEFORE_IMPORT_PREFIX, "").split("-")[0]);
        const when = Number.isFinite(stamp) && stamp > 0 ? fmtDate(new Date(stamp), true) : "undated";
        out.push({
          key,
          label: isQuarantine
            ? `unreadable save kept aside. ${when}.`
            : `songs from before an import. ${when}.`,
          bytes: (localStorage.getItem(key) ?? "").length,
        });
      }
    } catch {
      return out;
    }
    return out.sort((a, b) => b.key.localeCompare(a.key));
  }
  function downloadKeptCopy(key: string) {
    let raw = "";
    try {
      raw = localStorage.getItem(key) ?? "";
    } catch {
      raw = "";
    }
    if (!raw) {
      say("that kept copy could not be read here.");
      return;
    }
    downloadTextFile("kept copy", "next-thing-kept-copy.json", raw, "application/json");
  }
  function deleteKeptCopy(key: string) {
    try {
      localStorage.removeItem(key);
    } catch {
      say("that kept copy could not be deleted here.");
      return;
    }
    setConfirmDeleteCopy(null);
    setKeptCopiesTick((n) => n + 1);
    say("kept copy deleted.");
  }
  function downloadRecovery() {
    if (!recovery) return;
    if (!recovery.raw) {
      say("there is no readable copy to download. import a backup, or start blank.");
      return;
    }
    downloadTextFile("recovery copy", "next-thing-recovery-copy.json", recovery.raw, "application/json");
  }
  function startBlankAfterRecovery() {
    if (!recovery) return;
    /* the unreadable bytes must be safely aside before saving
       is allowed to write over the original key */
    if (recovery.raw && !recovery.quarantineKey) {
      const key = quarantine(recovery.raw);
      if (!key) {
        say("the unreadable copy still cannot be kept aside here. download it first, then start blank.");
        return;
      }
      setKeptCopiesTick((n) => n + 1);
    }
    setRecovery(null);
    setSaveBlocked(false);
    say("starting blank. the unreadable copy stays kept aside under backup. kept copies.");
  }

  /* ----- pieces ----- */

  const quietBtn =
    "border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left text-base text-[var(--text)] active:bg-[var(--bg)]";
  const linkBtn = "px-1 py-2 text-base text-[var(--text)] underline underline-offset-4";

  const nextTool = next ? toolById(next.tool) : null;
  const depTool = toolById("dep");
  const depUpcoming = JOBS.filter((j) => j.tool === "dep").find(
    (j) => !song?.jobs[j.id]?.done,
  );
  const otherTools = DISPLAY_TOOLS.filter((t) => t.id !== "dep");

  /* a tile opens its tool. no tile waits on the suggested order, and none
     hands the song over — status moves only by explicit export/import. */
  const toolTile = (tool: Tool, wide = false) => {
    const jobs = JOBS.filter((j) => j.tool === tool.id);
    const upcoming = jobs.find((j) => !song?.jobs[j.id]?.done);
    const inner = (
      <>
        <span className="block text-lg font-medium">
          {tool.name} <span className="font-normal text-[var(--dim)]">{tool.verb}</span>
        </span>
        <span className="mt-1 block text-sm text-[var(--dim)]">
          {!song
            ? tool.id === "draft" && saved?.draft ? `${many(saved.draft, "draft")} saved.` : "no song yet."
            : upcoming
              ? `${upcoming.job} ${dueWords(jobDue(upcoming))}`
              : "done."}
        </span>
        {song?.pack?.status[tool.id] && (
          <span className="mt-1 block text-sm text-[var(--dim)]">
            {song.pack.status[tool.id]}. as of {fmtDate(new Date(song.pack.at))}.
          </span>
        )}
      </>
    );
    const cls = `${quietBtn} block w-full${wide ? " col-span-2" : ""}`;
    return (
      <a key={tool.id} href={tool.url} className={cls} aria-label={`open ${tool.name} ${tool.verb}`}>
        {inner}
      </a>
    );
  };

  const recoveryBanner = recovery ? (
    <div className="mt-3 border border-[var(--accent)] px-4 py-3" role="alert">
      <p className="text-base font-medium">{recovery.reason}</p>
      <p className="mt-1 text-base text-[var(--dim)]">
        {recovery.quarantineKey
          ? "the unreadable copy is kept aside on this phone, untouched. saving is paused until you choose, so nothing writes over it."
          : "saving is paused until you choose, so nothing writes over it. download the copy before starting blank if you can."}
      </p>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
        <button type="button" className={linkBtn} onClick={() => setPanel("backup")}>
          import a backup.
        </button>
        {recovery.raw && (
          <button type="button" className={linkBtn} onClick={downloadRecovery}>
            download the unreadable copy.
          </button>
        )}
        <button type="button" className={linkBtn} onClick={startBlankAfterRecovery}>
          keep it aside and start blank.
        </button>
      </div>
    </div>
  ) : null;

  const noticeBox = notice ? (
    <div role="status" className="mt-5 border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <p className="text-base">{notice}</p>
      {(undo || workedOffer) && (
        <div className="mt-1 flex flex-wrap gap-x-5">
          {workedOffer && (
            <button
              type="button"
              className={linkBtn}
              onClick={() => markWorked(workedOffer.jobId, workedOffer.job)}
            >
              that worked. keep it.
            </button>
          )}
          {undo && (
            <button type="button" className={linkBtn} onClick={doUndo}>
              undo.
            </button>
          )}
        </div>
      )}
    </div>
  ) : null;

  const backupSheet =
    panel === "backup" ? (
      <Sheet title="backup." onClose={() => setPanel(null)}>
        <p className="text-lg leading-relaxed">
          your songs save on this phone. a backup is a file you export by hand
          and keep where you like — files, email to yourself, another phone.
          importing shows a preview first. nothing is overwritten silently,
          and nothing is sent anywhere from here.
        </p>

        <h3 className="mt-7 text-xl font-medium">export everything.</h3>
        <p className="mt-1 text-base text-[var(--dim)]">
          {store.songs.length} {store.songs.length === 1 ? "song" : "songs"},{" "}
          {store.worked.length} kept notes, every tick, snooze and note.
        </p>
        <div className="mt-3 grid grid-cols-3 gap-3">
          <button
            type="button"
            className={`${quietBtn} text-center`}
            onClick={() =>
              void shareTextFile("backup", "next-thing-backup.json", backupText(), "application/json", () => {})
            }
          >
            share.
          </button>
          <button
            type="button"
            className={`${quietBtn} text-center`}
            onClick={() => downloadTextFile("backup", "next-thing-backup.json", backupText(), "application/json")}
          >
            download.
          </button>
          <button
            type="button"
            className={`${quietBtn} text-center`}
            onClick={() => void copyText("backup", backupText(), () => {})}
          >
            copy.
          </button>
        </div>

        {song && (
          <>
            <h3 className="mt-7 text-xl font-medium">export this song pack.</h3>
            <p className="mt-1 text-base text-[var(--dim)]">
              one song — {song.title || "untitled song."} — with its release day,
              job status, notes and kept notes. this is the only way status
              travels: you export it here and import it where you want it.
              opening a tool tile sends nothing. every tool here opens this file.
            </p>
            <div className="mt-3 grid grid-cols-3 gap-3">
              <button
                type="button"
                className={`${quietBtn} text-center`}
                onClick={() => {
                  const text = songPackText();
                  if (text) void shareTextFile("song pack", `${StitchSpine.fileName(song.title)}.song.json`, text, "application/json", () => {});
                }}
              >
                share.
              </button>
              <button
                type="button"
                className={`${quietBtn} text-center`}
                onClick={() => {
                  const text = songPackText();
                  if (text) downloadTextFile("song pack", `${StitchSpine.fileName(song.title)}.song.json`, text, "application/json");
                }}
              >
                download.
              </button>
              <button
                type="button"
                className={`${quietBtn} text-center`}
                onClick={() => {
                  const text = songPackText();
                  if (text) void copyText("song pack", text, () => {});
                }}
              >
                copy.
              </button>
            </div>
          </>
        )}

        <h3 className="mt-7 text-xl font-medium">import.</h3>
        <p className="mt-1 text-base text-[var(--dim)]">
          a backup, or a song pack from any tool here, or pasted text. you see what is
          in it before anything changes.
        </p>
        <input
          ref={importFileRef}
          type="file"
          accept=".json,.txt,application/json,text/plain"
          aria-label="choose a backup or song pack file"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void importFromFile(file);
          }}
        />
        <button
          type="button"
          className={`${quietBtn} mt-3 w-full text-center text-lg`}
          onClick={() => importFileRef.current?.click()}
        >
          choose a file.
        </button>
        <label className="mt-5 block text-base" htmlFor="paste-import">
          or paste backup text.
        </label>
        <textarea
          id="paste-import"
          value={pasteImport}
          onChange={(e) => setPasteImport(e.target.value)}
          rows={4}
          className="mt-1 w-full border border-[var(--border)] bg-[var(--surface)] p-3 text-sm"
        />
        <button
          type="button"
          className={`${quietBtn} mt-2 text-center`}
          onClick={() => {
            if (!pasteImport.trim()) {
              setImportError("paste the backup text first. nothing was imported.");
              return;
            }
            void offerImport(pasteImport, "pasted text");
          }}
        >
          read pasted backup.
        </button>

        {importError && (
          <p role="alert" className="mt-4 border border-[var(--accent)] px-4 py-3 text-base">
            {importError}
          </p>
        )}

        {importPreview && (
          <div className="mt-4 border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
            <p className="text-lg font-medium">
              {importPreview.kind === "backup" ? "backup preview." : "song pack preview."}
            </p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              from {importPreview.sourceName}.
              {importPreview.exportedAt
                ? ` exported ${importPreview.exportedAt.slice(0, 10)}.`
                : ""}
            </p>
            {importPreview.kind === "backup" && importPreview.store ? (
              <>
                <ul className="mt-2 list-none">
                  {importPreview.store.songs.map((s) => (
                    <li key={s.id} className="text-base">
                      {s.title || "untitled song."}
                      {s.demo ? " demo." : ""}{" "}
                      <span className="text-[var(--dim)]">
                        out {fmtDate(parseDate(s.release), true)}.{" "}
                        {JOBS.filter((j) => s.jobs[j.id]?.done).length} of {JOBS.length} done.
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-base text-[var(--dim)]">
                  {importPreview.store.worked.length} kept notes.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <button type="button" className={`${quietBtn} text-center text-lg`} onClick={applyMergeImport}>
                    merge into mine.
                  </button>
                  <button
                    type="button"
                    className={`${quietBtn} text-center text-lg`}
                    onClick={() => setConfirmReplace(true)}
                  >
                    replace mine.
                  </button>
                </div>
                <p className="mt-2 text-sm text-[var(--dim)]">
                  merge keeps your songs and adds these. replace swaps
                  everything, keeping what is here now aside first.
                </p>
                {confirmReplace && (
                  <div className="mt-3 border border-[var(--accent)] px-4 py-3">
                    <p className="text-base">
                      replace your {store.songs.length}{" "}
                      {store.songs.length === 1 ? "song" : "songs"} with this
                      backup? what is here now is kept aside under kept copies,
                      so you can get it back by hand.
                    </p>
                    <div className="mt-1 flex gap-x-5">
                      <button type="button" className={linkBtn} onClick={applyReplaceImport}>
                        yes, replace.
                      </button>
                      <button type="button" className={linkBtn} onClick={() => setConfirmReplace(false)}>
                        keep mine.
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : importPreview.kind === "stitch-pack" && importPreview.song && importPreview.pack ? (
              <>
                <p className="mt-2 text-base">
                  {importPreview.song.title || "untitled song."}{" "}
                  <span className="text-[var(--dim)]">
                    {importPreview.song.artist} out {fmtDate(parseDate(importPreview.song.release), true)}.{" "}
                    {StitchSpine.contents(importPreview.pack).join(". ")}.
                  </span>
                </p>
                {Object.entries(importPreview.song.pack?.status ?? {}).map(([k, v]) => (
                  <p key={k} className="text-base text-[var(--dim)]">
                    {k}. {v}
                  </p>
                ))}
                {importPreview.matchId && <p className="mt-2 text-base">you have this song already. this would change:</p>}
                <ul className="mt-1 list-none">
                  {importPreview.changes!.map((c) => (
                    <li key={c} className="text-base">
                      {c}
                    </li>
                  ))}
                  {importPreview.matchId && !importPreview.changes!.length ? <li className="text-base">nothing in it is different.</li> : null}
                </ul>
                {importPreview.matchId && (
                  <button
                    type="button"
                    className={`${quietBtn} mt-3 w-full text-center text-lg`}
                    onClick={() => applyStitchPack(false)}
                  >
                    bring this song up to date.
                  </button>
                )}
                <button
                  type="button"
                  className={`${quietBtn} mt-3 w-full text-center text-lg`}
                  onClick={() => applyStitchPack(true)}
                >
                  add as a new song.
                </button>
                <p className="mt-2 text-sm text-[var(--dim)]">
                  a copy, as it is today. your ticks and notes stay. it does not follow the other tools after this.
                </p>
              </>
            ) : importPreview.song ? (
              <>
                <p className="mt-2 text-base">
                  {importPreview.song.title || "untitled song."}{" "}
                  <span className="text-[var(--dim)]">
                    {importPreview.song.artist} out{" "}
                    {fmtDate(parseDate(importPreview.song.release), true)}.{" "}
                    {JOBS.filter((j) => importPreview.song!.jobs[j.id]?.done).length} of{" "}
                    {JOBS.length} done. {(importPreview.worked ?? []).length} kept notes.
                  </span>
                </p>
                <button
                  type="button"
                  className={`${quietBtn} mt-3 w-full text-center text-lg`}
                  onClick={applyMergeImport}
                >
                  add as a new song.
                </button>
                <p className="mt-2 text-sm text-[var(--dim)]">
                  it arrives as its own song. nothing of yours is overwritten.
                </p>
              </>
            ) : null}
            <button
              type="button"
              className={linkBtn}
              onClick={() => {
                setImportPreview(null);
                setConfirmReplace(false);
              }}
            >
              cancel import.
            </button>
          </div>
        )}

        <h3 className="mt-7 text-xl font-medium">kept copies.</h3>
        <p className="mt-1 text-base text-[var(--dim)]">
          unreadable saves and pre-import songs, kept aside on this phone
          untouched. download one to inspect or import it by hand.
        </p>
        {keptCopies().length === 0 ? (
          <p className="mt-2 text-base text-[var(--dim)]">none kept. nothing has gone wrong here.</p>
        ) : (
          keptCopies().map((copy) => (
            <div key={copy.key} className="mt-3 border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <p className="text-base">{copy.label}</p>
              <p className="text-sm text-[var(--dim)]">{copy.bytes} characters kept.</p>
              <div className="mt-1 flex flex-wrap gap-x-5">
                <button type="button" className={linkBtn} onClick={() => downloadKeptCopy(copy.key)}>
                  download it.
                </button>
                {confirmDeleteCopy === copy.key ? (
                  <>
                    <button type="button" className={linkBtn} onClick={() => deleteKeptCopy(copy.key)}>
                      yes, delete it for good.
                    </button>
                    <button type="button" className={linkBtn} onClick={() => setConfirmDeleteCopy(null)}>
                      keep it.
                    </button>
                  </>
                ) : (
                  <button type="button" className={linkBtn} onClick={() => setConfirmDeleteCopy(copy.key)}>
                    delete it.
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </Sheet>
    ) : null;

  /* tools first, any order. dep. biggest: it gets used most.
     shown with a song and on the empty first run alike */
  const toolsSection = (
    <section className="mt-6" aria-label="your tools">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-medium">your tools.</h2>
          <p className="text-sm text-[var(--dim)]">any order. nothing locked.</p>
        </div>
        <p className="mt-1 text-sm text-[var(--dim)]">
          each one opens on its own. no tile carries your song anywhere.
        </p>

        <a
          href={depTool.url}
          aria-label="open dep. play live. most used."
          className="mt-3 block bg-[var(--accent)] px-4 py-4 text-[var(--on-accent)]"
        >
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-4xl font-medium leading-none">dep.</span>
            <span className="text-sm">most used.</span>
          </span>
          <span className="mt-2 block text-lg">play live.</span>
          <span className="mt-1 block text-sm">
            {!song
              ? saved?.dep
                ? `${many(saved.dep, "song")} of yours saved in it.`
                : saved
                  ? "no song of yours in it yet. its demo song is ready to play."
                  : "its demo song is ready to play."
              : depUpcoming
                ? `${depUpcoming.job} ${dueWords(jobDue(depUpcoming))}`
                : "learned. ready to play."}
            {song?.pack?.status.dep ? ` ${song.pack.status.dep}. as of ${fmtDate(new Date(song.pack.at))}.` : ""}
          </span>
        </a>

        <div className="mt-3 grid grid-cols-2 gap-3">
          {otherTools.map((tool) => toolTile(tool, tool.id === "press"))}
        </div>
      </section>
  );

  const panelJob = jobPanel ? JOBS.find((j) => j.id === jobPanel) ?? null : null;

  if (!song) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="mx-auto w-full max-w-xl px-[7%] pb-28 pt-5">
          <p className="text-sm text-[var(--dim)]">
            {recovery
              ? "not saving yet. your old copy is kept aside."
              : saveFailed
                ? "could not save on this phone."
                : "saves on this phone. no account."}
          </p>
          {recoveryBanner}
          <h1 className="mt-6 text-4xl font-medium leading-[1.05]">{savedWords ? "your work is here." : "start from nothing."}</h1>
          <p className="mt-3 text-lg text-[var(--dim)]">
            {savedWords
              ? `saved on this phone: ${savedWords} open the tool to carry on. no song is being tracked on this page yet.`
              : `${saved ? "no song yet, here or in the tools." : "no song on this page yet."} each one opens blank, with the same demo song one tap away. dep. is the exception: it comes with its demo already in, marked demo, so there's something to play.`}
          </p>
          <a href="/stitch/evaluators/" className="mt-6 block border border-[var(--text)] p-3 text-lg">
            <span className="underline underline-offset-4">the two week test.</span>
            <span className="mt-1 block text-sm text-[var(--dim)]">finish one piece in 14 days, then tell dan what broke.</span>
          </a>
          {toolsSection}
          <button
            type="button"
            className="mt-8 min-h-14 w-full bg-[var(--accent)] px-4 text-xl font-medium text-[var(--on-accent)]"
            onClick={() => addSong(blankSong(), true)}
          >
            start my song blank.
          </button>
          <div className="mt-3 grid gap-3">
            <button type="button" className={`${quietBtn} text-center`} onClick={seeDemo}>
              try the demo song.
            </button>
          </div>
          <p className="mt-2 text-sm text-[var(--dim)]">
            it's an example, marked as a demo, and you can remove it. it's
            never your song.
          </p>
          <button
            type="button"
            className={`${quietBtn} mt-3 w-full text-center text-lg`}
            onClick={() => setPanel("backup")}
          >
            import a backup.
          </button>
          {noticeBox}
          <p className="mt-10 border-t border-[var(--border)] pt-4 text-base text-[var(--dim)]">
            <a className={linkBtn} href="/stitch/">what stitch song. is.</a>
          </p>
        </main>
        {backupSheet}
        {panelJob && (
          <Sheet title={`${toolById(panelJob.tool).name} ${toolById(panelJob.tool).verb}`} onClose={() => setJobPanel(null)}>
            <h3 className="text-3xl font-medium leading-tight">{panelJob.job}</h3>
            <p className="mt-4 text-lg leading-relaxed">{panelJob.detail}</p>
            <a
              href={toolById(panelJob.tool).url}
              className="mt-6 flex min-h-14 w-full items-center justify-center bg-[var(--accent)] px-4 text-xl font-medium text-[var(--on-accent)]"
            >
              open {toolById(panelJob.tool).name}
            </a>
          </Sheet>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-xl px-[7%] pb-28 pt-5">
        {/* song line */}
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm text-[var(--dim)]">
            {recovery
              ? "not saving yet. your old copy is kept aside."
              : saveFailed
                ? "could not save on this phone. export a backup."
                : "saved on this phone."}
          </p>
          <button type="button" className={linkBtn} onClick={() => setPanel("song")}>
            song.
          </button>
        </div>

        {recoveryBanner}

        {song.demo && (
          <div className="mt-2 border border-[var(--accent)] px-4 py-3">
            <p className="text-base">
              demo. nothing here is yours.
              {song.title === "stay home." ? " stay home. is an example here." : ""}
            </p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
              <button
                type="button"
                className={linkBtn}
                onClick={() => addSong(blankSong(), true)}
              >
                make mine like this.
              </button>
              <button type="button" className={linkBtn} onClick={resetDemo}>
                start demo again.
              </button>
              <button type="button" className={linkBtn} onClick={backToMine}>
                back to mine.
              </button>
              <button type="button" className={linkBtn} onClick={removeDemo}>
                remove demo.
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          className="mt-4 block w-full text-left"
          aria-label={`edit song ${song.title || "untitled"}`}
          onClick={() => setPanel("song")}
        >
          <span className="block text-3xl font-medium leading-tight">
            {song.title || "untitled song."}
          </span>
          <span className="mt-1 block text-base text-[var(--dim)]">
            {song.artist ? `${song.artist} ` : ""}out {fmtDate(release, true)}.{" "}
            {releaseWords(release)}
          </span>
        </button>

        {toolsSection}

        {/* next thing: a suggestion, never a gate */}
        {next && nextTool ? (
          <section className="mt-10 border-t border-[var(--border)] pt-6" aria-label="next job suggestion">
            <p className="text-base text-[var(--dim)]">next thing. a suggestion.</p>
            <h1 className="mt-1 text-4xl font-medium leading-[1.05]">{next.job}</h1>
            <p className="mt-3 text-lg text-[var(--dim)]">
              {nextTool.name} {nextTool.verb} {dueWords(jobDue(next))}{" "}
              {fmtDate(jobDue(next))}.
              {allSnoozed && song.jobs[next.id]?.snoozedUntil
                ? ` snoozed until ${fmtDate(parseDate(song.jobs[next.id]!.snoozedUntil!))}. everything else is snoozed too.`
                : ""}
            </p>
            <p className="mt-1 text-base text-[var(--dim)]">
              follow it if you want. it never locks the tools above.
            </p>

            <a
              href={nextTool.url}
              className="mt-5 flex min-h-14 w-full items-center justify-center bg-[var(--text)] px-4 text-xl font-medium text-[var(--bg)]"
            >
              open {nextTool.name}
            </a>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <button type="button" className={`${quietBtn} text-center text-lg`} onClick={() => tick(next)}>
                done.
              </button>
              {allSnoozed ? (
                <button
                  type="button"
                  className={`${quietBtn} text-center text-lg`}
                  onClick={() => {
                    patchJob(next.id, { snoozedUntil: undefined });
                    say(`awake. ${next.job}`);
                  }}
                >
                  wake it.
                </button>
              ) : (
                <button
                  type="button"
                  className={`${quietBtn} text-center text-lg`}
                  aria-expanded={snoozeOpen}
                  onClick={() => setSnoozeOpen((v) => !v)}
                >
                  snooze.
                </button>
              )}
            </div>
            {snoozeOpen && !allSnoozed && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <button type="button" className={`${quietBtn} text-center`} onClick={() => snooze(next, 1)}>
                  until tomorrow.
                </button>
                <button type="button" className={`${quietBtn} text-center`} onClick={() => snooze(next, 7)}>
                  for a week.
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="mt-10 border-t border-[var(--border)] pt-6" aria-label="all done">
            <p className="text-base text-[var(--dim)]">next thing.</p>
            <h1 className="mt-1 text-4xl font-medium leading-[1.05]">nothing owed.</h1>
            <p className="mt-3 text-lg text-[var(--dim)]">
              every job on {song.title || "this song"} is ticked. the tools above
              still open whenever you want them. start the next song while this
              one is out in the world.
            </p>
            <button
              type="button"
              className="mt-5 min-h-14 w-full bg-[var(--text)] px-4 text-xl font-medium text-[var(--bg)]"
              onClick={() =>
                addSong(blankSong(workedHere.map((w) => w.text)), true)
              }
            >
              start the next song.
            </button>
          </section>
        )}

        {noticeBox}

        {/* suggested order: one way through, only if wanted */}
        <section className="mt-10" aria-label="suggested order">
          <h2 className="text-lg font-medium">suggested order.</h2>
          <p className="mt-1 text-base text-[var(--dim)]">
            one way through, counting back from release day. follow it, skip
            about, or ignore it and open a tool above.
          </p>
          <div className="mt-4" aria-label={`${doneCount} of ${JOBS.length} jobs done`}>
            <div className="h-[3px] w-full bg-[var(--border)]">
              <div
                className="h-full bg-[var(--text)]"
                style={{ width: `${(doneCount / JOBS.length) * 100}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-[var(--dim)]">
              {doneCount} of {JOBS.length} done.
            </p>
          </div>
          <ol className="mt-3 list-none">
            {JOBS.map((job, i) => {
              const state = song.jobs[job.id];
              const snoozed =
                state?.snoozedUntil && diffDays(parseDate(state.snoozedUntil), today()) > 0;
              const isNext = next?.id === job.id && !state?.done;
              return (
                <li
                  key={job.id}
                  className="mt-2 flex items-center justify-between gap-3 border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    aria-label={`open job ${job.job}`}
                    onClick={() => setJobPanel(job.id)}
                  >
                    <span className={`block text-lg ${state?.done ? "text-[var(--dim)] line-through" : ""}`}>
                      {i + 1}. {job.job}
                      {isNext ? " next." : ""}
                    </span>
                    <span className="block text-sm text-[var(--dim)]">
                      {toolById(job.tool).name} {toolById(job.tool).verb}{" "}
                      {state?.done
                        ? "done."
                        : snoozed
                          ? `snoozed until ${fmtDate(parseDate(state!.snoozedUntil!))}.`
                          : `${dueWords(jobDue(job))} ${fmtDate(jobDue(job))}.`}
                      {state?.worked ? " worked." : ""}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="shrink-0 border border-[var(--border)] px-3 py-2 text-base"
                    aria-label={state?.done ? `untick ${job.job}` : `tick ${job.job}`}
                    onClick={() => (state?.done ? untick(job) : tick(job))}
                  >
                    {state?.done ? "untick." : "tick."}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        {/* quiet routes */}
        <nav className="mt-8 flex flex-col items-start" aria-label="more">
          <button type="button" className={linkBtn} onClick={() => setPanel("start")}>
            start from nothing.
          </button>
          <button type="button" className={linkBtn} onClick={() => setPanel("reuse")}>
            reuse what worked.
            {workedHere.length > 0 ? ` (${workedHere.length} kept.)` : ""}
          </button>
          <button type="button" className={linkBtn} onClick={() => setPanel("backup")}>
            backup. export / import.
          </button>
          <button type="button" className={linkBtn} onClick={() => setPanel("gaps")}>
            what's missing.
          </button>
        </nav>

          <a href="/stitch/evaluators/" className="mt-6 block border border-[var(--text)] p-3 text-lg">
            <span className="underline underline-offset-4">the two week test.</span>
            <span className="mt-1 block text-sm text-[var(--dim)]">finish one piece in 14 days, then tell dan what broke.</span>
          </a>
          <p className="mt-10 border-t border-[var(--border)] pt-4 text-base text-[var(--dim)]">
            <a className={linkBtn} href="/stitch/">what stitch song. is.</a>
          </p>
      </main>

      {/* ---------- panels ---------- */}

      {panelJob && (
        <Sheet title={`${toolById(panelJob.tool).name} ${toolById(panelJob.tool).verb}`} onClose={() => setJobPanel(null)}>
          <h3 className="text-3xl font-medium leading-tight">{panelJob.job}</h3>
          <p className="mt-2 text-base text-[var(--dim)]">
            {dueWords(jobDue(panelJob))} {fmtDate(jobDue(panelJob), true)}. for{" "}
            {song.title || "this song"}
          </p>
          <p className="mt-4 text-lg leading-relaxed">{panelJob.detail}</p>
          {song.carried.length > 0 && (panelJob.tool === "take" || panelJob.tool === "ident") && (
            <div className="mt-4 border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <p className="text-base font-medium">carried from last time.</p>
              <ul className="mt-1 list-none">
                {song.carried.map((c, i) => (
                  <li key={i} className="text-base text-[var(--dim)]">{c}</li>
                ))}
              </ul>
            </div>
          )}
          <a
            href={toolById(panelJob.tool).url}
            className="mt-6 flex min-h-14 w-full items-center justify-center bg-[var(--accent)] px-4 text-xl font-medium text-[var(--on-accent)]"
          >
            open {toolById(panelJob.tool).name}
          </a>
          <p className="mt-2 text-sm text-[var(--dim)]">
            your song, ticks and notes do not travel with the link. to carry
            them by hand, export a song pack under backup.
          </p>
          <label className="mt-6 block text-base" htmlFor="job-note">
            note. what worked, what to remember.
          </label>
          <textarea
            id="job-note"
            value={song.jobs[panelJob.id]?.note ?? ""}
            onChange={(e) => patchJob(panelJob.id, { note: e.target.value })}
            rows={3}
            className="mt-1 w-full border border-[var(--border)] bg-[var(--surface)] p-3 text-base"
          />
          <div className="mt-4 grid grid-cols-2 gap-3">
            {song.jobs[panelJob.id]?.done ? (
              <button type="button" className={`${quietBtn} text-center text-lg`} onClick={() => untick(panelJob)}>
                not done after all.
              </button>
            ) : (
              <button type="button" className={`${quietBtn} text-center text-lg`} onClick={() => tick(panelJob)}>
                done.
              </button>
            )}
            <button
              type="button"
              className={`${quietBtn} text-center text-lg`}
              onClick={() => snooze(panelJob, 1)}
            >
              snooze to tomorrow.
            </button>
          </div>
          <button
            type="button"
            className={linkBtn}
            onClick={() => markWorked(panelJob.id, panelJob.job)}
          >
            {song.jobs[panelJob.id]?.worked ? "kept as worked." : "that worked. keep it."}
          </button>
        </Sheet>
      )}

      {panel === "song" && (
        <Sheet title="song." onClose={() => setPanel(null)}>
          <label className="block text-base" htmlFor="song-title">title.</label>
          <input
            id="song-title"
            value={song.title}
            onChange={(e) => patchSong(song.id, { title: e.target.value })}
            placeholder="name the song."
            className="mt-1 w-full border border-[var(--border)] bg-[var(--surface)] p-3 text-lg"
          />
          <label className="mt-5 block text-base" htmlFor="song-artist">artist.</label>
          <input
            id="song-artist"
            value={song.artist}
            onChange={(e) => patchSong(song.id, { artist: e.target.value })}
            placeholder="your name."
            className="mt-1 w-full border border-[var(--border)] bg-[var(--surface)] p-3 text-lg"
          />
          <label className="mt-5 block text-base" htmlFor="song-release">release day.</label>
          <input
            id="song-release"
            type="date"
            value={song.release}
            onChange={(e) => {
              if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) {
                patchSong(song.id, { release: e.target.value });
              }
            }}
            className="mt-1 w-full border border-[var(--border)] bg-[var(--surface)] p-3 text-lg"
          />
          <p className="mt-2 text-sm text-[var(--dim)]">
            {fmtDate(release, true)}. {releaseWords(release)} every deadline
            counts back from this day.
          </p>
          {song.carried.length > 0 && (
            <div className="mt-5 border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <p className="text-base font-medium">carried from what worked.</p>
              <ul className="mt-1">
                {song.carried.map((c, i) => (
                  <li key={i} className="text-base text-[var(--dim)]">{c}</li>
                ))}
              </ul>
            </div>
          )}

          {song.pack && (
            <div className="mt-5 border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <p className="text-base font-medium">
                from a song pack, brought in {fmtDate(new Date(song.pack.at), true)}.
              </p>
              <p className="text-sm text-[var(--dim)]">a copy from that day. bring in a newer pack under backup. to update it.</p>
              <ul className="mt-1">
                {Object.entries(song.pack.status).map(([k, v]) => (
                  <li key={k} className="text-base text-[var(--dim)]">{k}. {v}</li>
                ))}
                {song.pack.deadlines.map((d, i) => (
                  <li key={i} className="text-base text-[var(--dim)]">
                    {d.label} {validDateString(d.dueAt.slice(0, 10)) ? fmtDate(parseDate(d.dueAt.slice(0, 10)), true) : d.dueAt}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <h3 className="mt-8 text-xl font-medium">your songs.</h3>
          {store.songs.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`${quietBtn} mt-2 w-full`}
              aria-label={`switch to ${s.title || "untitled song"}`}
              onClick={() => {
                setStore((st) => ({ ...st, activeId: s.id }));
                setPanel(null);
                setConfirmDelete(false);
              }}
            >
              <span className="block text-lg">
                {s.title || "untitled song."}
                {s.id === song.id ? " — this one." : ""}
                {s.demo ? " demo." : ""}
              </span>
              <span className="block text-sm text-[var(--dim)]">
                out {fmtDate(parseDate(s.release), true)}.{" "}
                {JOBS.filter((j) => s.jobs[j.id]?.done).length} of {JOBS.length} done.
              </span>
            </button>
          ))}
          <button
            type="button"
            className="mt-4 min-h-14 w-full bg-[var(--accent)] px-4 text-xl font-medium text-[var(--on-accent)]"
            onClick={() => addSong(blankSong(), true)}
          >
            add a song.
          </button>
          {!confirmDelete ? (
            <button type="button" className={linkBtn} onClick={() => setConfirmDelete(true)}>
              delete this song.
            </button>
          ) : (
            <div className="mt-2 border border-[var(--accent)] px-4 py-3">
              <p className="text-base">
                delete {song.title || "this song"} and its ticks? there is no undo
                for this one. export a backup first if you might want it back.
              </p>
              <div className="mt-1 flex gap-x-5">
                <button
                  type="button"
                  className={linkBtn}
                  onClick={() => {
                    setStore((s) => {
                      const songs = s.songs.filter((x) => x.id !== song.id);
                      return {
                        songs,
                        activeId: songs[0]?.id ?? "",
                        worked: song.demo ? s.worked.filter((w) => !w.demo) : s.worked,
                      };
                    });
                    setConfirmDelete(false);
                    setPanel(null);
                    say("deleted.");
                  }}
                >
                  yes, delete it.
                </button>
                <button type="button" className={linkBtn} onClick={() => setConfirmDelete(false)}>
                  keep it.
                </button>
              </div>
            </div>
          )}
        </Sheet>
      )}

      {panel === "start" && (
        <Sheet title="start from nothing." onClose={() => setPanel(null)}>
          <p className="text-lg leading-relaxed">
            no song, no plan, no idea what order things go in. that is the normal
            starting point, not a failing.
          </p>
          <button
            type="button"
            className="mt-6 min-h-14 w-full bg-[var(--accent)] px-4 text-xl font-medium text-[var(--on-accent)]"
            onClick={seeDemo}
          >
            try the demo song.
          </button>
          <p className="mt-2 text-sm text-[var(--dim)]">
            an example artist, mid-chain. tick things, snooze things, break
            nothing of yours.
          </p>
          <button
            type="button"
            className={`${quietBtn} mt-5 w-full text-center text-lg`}
            onClick={() => addSong(blankSong(), true)}
          >
            start my song blank.
          </button>
          <p className="mt-2 text-sm text-[var(--dim)]">
            name it, pick a release day six weeks out, and a suggested order
            lays itself out backwards from there. follow it or open any tool
            direct — dep. sits first either way.
          </p>
          <p className="mt-6 text-base text-[var(--dim)]">
            starting out, busy, independent or lazy — the answer is the same.
            every tool one tap away, a suggested next job if you want one,
            defaults that work if you never change them.
          </p>
        </Sheet>
      )}

      {panel === "reuse" && (
        <Sheet title="reuse what worked." onClose={() => setPanel(null)}>
          <p className="text-lg leading-relaxed">
            the hook that landed, the cover that read at thumbnail size, the post
            people answered. keep them here and the next song starts from them,
            not from zero.
          </p>
          {workedHere.length === 0 ? (
            <p className="mt-5 border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-base text-[var(--dim)]">
              nothing kept yet. tick a job and tap “that worked. keep it.” — or
              write one below.
            </p>
          ) : (
            workedHere.map((w) => (
              <div key={w.id} className="mt-3 border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <label className="sr-only" htmlFor={`worked-${w.id}`}>worked note</label>
                <input
                  id={`worked-${w.id}`}
                  value={w.text}
                  onChange={(e) =>
                    setStore((s) => ({
                      ...s,
                      worked: s.worked.map((x) =>
                        x.id === w.id ? { ...x, text: e.target.value } : x,
                      ),
                    }))
                  }
                  className="w-full bg-transparent text-lg outline-none"
                />
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-sm text-[var(--dim)]">from {w.from}</span>
                  <button
                    type="button"
                    className={linkBtn}
                    aria-label={`forget ${w.text}`}
                    onClick={() =>
                      setStore((s) => ({
                        ...s,
                        worked: s.worked.filter((x) => x.id !== w.id),
                      }))
                    }
                  >
                    forget it.
                  </button>
                </div>
              </div>
            ))
          )}
          <label className="mt-6 block text-base" htmlFor="new-worked">
            add one by hand.
          </label>
          <div className="mt-1 flex gap-3">
            <input
              id="new-worked"
              value={newWorked}
              onChange={(e) => setNewWorked(e.target.value)}
              placeholder="the kitchen take, not the studio one."
              className="min-w-0 flex-1 border border-[var(--border)] bg-[var(--surface)] p-3 text-base"
            />
            <button
              type="button"
              className={`${quietBtn} shrink-0 text-center`}
              onClick={() => {
                const text = newWorked.trim();
                if (!text) {
                  say("write the thing that worked first.");
                  return;
                }
                setStore((s) => ({
                  ...s,
                  worked: [
                    ...s.worked,
                    { id: uid(), text, from: song.title || "by hand.", demo: !!song.demo },
                  ],
                }));
                setNewWorked("");
                say("kept.");
              }}
            >
              keep it.
            </button>
          </div>
          <button
            type="button"
            className="mt-6 min-h-14 w-full bg-[var(--accent)] px-4 text-xl font-medium text-[var(--on-accent)]"
            disabled={workedHere.length === 0}
            onClick={() => addSong(blankSong(workedHere.map((w) => w.text)), true)}
          >
            start next song from what worked.
          </button>
          {workedHere.length === 0 && (
            <p className="mt-2 text-sm text-[var(--dim)]">
              keep something first, then this button carries it over.
            </p>
          )}
        </Sheet>
      )}

      {backupSheet}

      {panel === "gaps" && (
        <Sheet title="what's missing." onClose={() => setPanel(null)}>
          <p className="text-lg leading-relaxed">
            for a musician starting out, busy with life, truly independent or
            lazy. ranked plainly. the first four are here now, backup
            included as manual export/import. the rest are later, and not
            built — no pretending otherwise.
          </p>
          <ol className="mt-5 list-none">
            {GAPS.map((gap, i) => (
              <li key={gap.title} className="border-t border-[var(--border)] py-4">
                <p className="text-xl font-medium">
                  {i + 1}. {gap.title}{" "}
                  <span className="text-base font-normal text-[var(--dim)]">{gap.state}</span>
                </p>
                <p className="mt-1 text-base leading-relaxed text-[var(--dim)]">{gap.detail}</p>
              </li>
            ))}
          </ol>
        </Sheet>
      )}
    </div>
  );
}

function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-20 flex items-end bg-[#231a15]/40" role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[88dvh] w-full overflow-y-auto border-t-2 border-[var(--text)] bg-[var(--bg)] px-[7%] pb-safe pt-4 sm:mx-auto sm:max-w-xl">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-medium">{title}</h2>
          <button
            type="button"
            className="px-1 py-2 text-base underline underline-offset-4"
            onClick={onClose}
            autoFocus
          >
            back.
          </button>
        </div>
        <div className="pb-8 pt-2">{children}</div>
      </div>
    </div>
  );
}
