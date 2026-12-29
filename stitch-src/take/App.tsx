import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SafeAreaTopScrim } from "../shell/sdk";
import type { Pack } from "../shell/spine";
import { base, fileOf, isPackText, makePack, ORIGINAL, setBase, songAsked, TAKE, type Files } from "./pack";

// take. — film yourself over your instrumental, words on screen,
// clean video out for ident. Everything stays on this phone:
// no upload, no account, no timeline, no effects.
//
// Words that already exist in dep. are the canonical words: their
// line timings are song times, they drive the autocue while
// filming, and ident. overlays the same lines in time. Ident.
// then uses either the live take (mic vocal + instrumental) or
// the original song with the recorded vocal — never the
// instrumental on its own. One anchor syncs everything
// automatically: 0:00 of the video is the chosen start point in
// the song, so a line timed at song time T lands at video time
// T - startAt, and the chosen sound starts at startAt. A small
// sync nudge can shift the sound against the picture in ident.;
// it never rewrites the dep. timings.
//
// Subtraction shape: readiness checklist in the stage, step
// chips, a sticky mini stage on scroll, one brick primary in
// the thumb bar chosen by readiness, toast feedback, tempo
// and length in film, live-vs-original in preview only, one
// words route primary (dep.), one send to ident., extras
// after the take.
//
// The little extras stay tucked away after the take:
// credits and the release link carried once into the ident.
// pack, the caption and the handoff, a credits sheet that
// prints clean on A4, editable caption and alt text, burned
// captions from the timed words, a "this one worked." mark,
// and a whole-song pack file to save and restore. Generic
// social media throughout — story, reel, feed or short —
// never one platform only. No scheduler, no accounts.
//
// In stitch song. each tool stands alone and the song travels
// between them as a song pack (import/export, optional live
// link later). This prototype cannot reach dep. (a different
// site), so here the words arrive as a dep. song file or a
// paste — the autocue, the sound choice and the automatic
// sync after that are the real behaviour.

type Mode = "setup" | "countin" | "recording" | "preview";
type Facing = "user" | "environment";
type WordsSource = "none" | "dep" | "dep-edited" | "own";
type SoundChoice = "live" | "original";

interface Take {
  url: string;
  blob: Blob;
  ext: string;
  durationSec: number;
  source: "recorded" | "uploaded";
  name: string;
  width?: number;
  height?: number;
}

const STORE_KEY = "take-v1";
const LENGTHS = [15, 30, 45, 60, 0]; // 0 = until you stop
// An until-i-stop take is held in memory while it records
// (about 61MB a minute at the capped bitrate), so it stops
// itself at three minutes rather than growing until the
// phone or the share sheet gives up.
const MAX_RECORD_SEC = 180;
const WARN_RECORD_SEC = 120;
const MAX_RECORD_BYTES = 190_000_000;

interface TakeMeta {
  name: string;
  ext: string;
  durationSec: number;
  source: "recorded" | "uploaded";
  width?: number;
  height?: number;
  size: number;
  saved: boolean;
  at: string;
}

// The unsaved take itself lives in IndexedDB, not just its
// name: a reload, a tab discard or the app going away must
// not lose a take that was never sent. localStorage keeps
// the metadata beside it, so if the blob cannot be kept the
// app can still say plainly what was lost.
function takeDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("take-db", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("media");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("indexeddb blocked"));
  });
}

async function idbTake(op: "get" | "put" | "delete", value?: unknown, key = "current-take"): Promise<unknown> {
  const db = await takeDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("media", op === "get" ? "readonly" : "readwrite");
      const store = tx.objectStore("media");
      const req =
        op === "get"
          ? store.get(key)
          : op === "put"
            ? store.put(value, key)
            : store.delete(key);
      req.onsuccess = () => resolve(op === "get" ? StitchSpine.fresh(req.result) : req.result);
      req.onerror = () => reject(req.error ?? new Error("indexeddb failed"));
    });
  } finally {
    db.close();
  }
}

// A file only counts as ready once this browser has actually
// opened it: right extension, corrupt bytes, must not tick
// the checklist or reach ident.
async function probeMedia(
  file: File,
  kind: "audio" | "video",
): Promise<{ durationSec: number; width: number; height: number } | null> {
  if (file.size === 0) return null;
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((resolve) => {
      const el = document.createElement(kind) as HTMLMediaElement & {
        videoWidth?: number;
        videoHeight?: number;
      };
      let done = false;
      const finish = (v: { durationSec: number; width: number; height: number } | null) => {
        if (done) return;
        done = true;
        el.removeAttribute("src");
        resolve(v);
      };
      const timer = window.setTimeout(() => finish(null), 8000);
      el.onloadedmetadata = () => {
        window.clearTimeout(timer);
        const width = el.videoWidth ?? 0;
        const height = el.videoHeight ?? 0;
        const durationSec = Number.isFinite(el.duration) ? el.duration : 0;
        if (kind === "video" && (width === 0 || height === 0)) finish(null);
        else if (kind === "audio" && durationSec <= 0) finish(null);
        else finish({ durationSec, width, height });
      };
      el.onerror = () => {
        window.clearTimeout(timer);
        finish(null);
      };
      el.preload = "metadata";
      el.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function fmt(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function lrcTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `[${String(m).padStart(2, "0")}:${s.toFixed(2).padStart(5, "0")}]`;
}

function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "take";
}

function srtTime(sec: number): string {
  const t = Math.max(0, sec);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${s.toFixed(3).padStart(6, "0").replace(".", ",")}`;
}

function parseWords(raw: string): { text: string; times: (number | null)[] } {
  const lines: string[] = [];
  const times: (number | null)[] = [];
  for (const rawLine of raw.split(/\r?\n/)) {
    const stamps = [...rawLine.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const text = rawLine.replace(/\[[^\]]*\]/g, "").trim();
    if (!text) continue;
    const first = stamps[0];
    lines.push(text);
    times.push(first ? Number(first[1]) * 60 + Number(first[2]) : null);
  }
  return { text: lines.join("\n"), times };
}

// A dep. song file: the words exactly as they already exist in
// dep., with their line timings as song times. Accepts a timed
// .lrc, plain text, or a JSON song export in the shapes dep. /
// stitch song. might hand over ({ title, bpm, lines: [{ text,
// time }] }, lyrics as a string, sections of lines, and so on).
// In stitch song. this is the song-pack import step.
interface Credits {
  writer: string;
  producer: string;
  featured: string;
  release: string;
}

interface DepWords {
  title: string;
  bpm: number | null;
  text: string;
  times: (number | null)[];
  credits: Partial<Credits>;
  releaseLink: string;
}

function timeValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === "string") {
    const clock = value.trim().match(/^(\d+):(\d+(?:\.\d+)?)$/);
    if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
    const plain = Number(value);
    if (Number.isFinite(plain) && plain >= 0 && value.trim() !== "") return plain;
  }
  return null;
}

function linesFromValue(value: unknown): { text: string; times: (number | null)[] } | null {
  if (typeof value === "string" && value.trim()) return parseWords(value);
  if (!Array.isArray(value)) return null;
  const lines: string[] = [];
  const times: (number | null)[] = [];
  for (const item of value) {
    if (typeof item === "string") {
      const parsed = parseWords(item);
      lines.push(...parsed.text.split("\n").filter(Boolean));
      times.push(...parsed.times);
    } else if (item && typeof item === "object") {
      const row = item as Record<string, unknown>;
      const nested = linesFromValue(row.lines ?? row.lyrics ?? row.words);
      if (nested && nested.text) {
        lines.push(...nested.text.split("\n").filter(Boolean));
        times.push(...nested.times);
        continue;
      }
      const text = [row.text, row.line, row.lyric, row.words, row.content].find(
        (v): v is string => typeof v === "string" && v.trim() !== "",
      );
      if (!text) continue;
      const ms = timeValue(row.timeMs ?? row.startMs ?? row.atMs);
      const sec =
        ms !== null
          ? ms / 1000
          : timeValue(row.time ?? row.start ?? row.at ?? row.timestamp ?? row.seconds ?? row.t);
      lines.push(text.trim());
      times.push(sec);
    }
  }
  return lines.length > 0 ? { text: lines.join("\n"), times } : null;
}

function parseDepWords(raw: string): DepWords | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const root =
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? ((parsed as Record<string, unknown>).song as Record<string, unknown> | undefined) ??
            ((parsed as Record<string, unknown>).track as Record<string, unknown> | undefined) ??
            (parsed as Record<string, unknown>)
          : null;
      const holder: Record<string, unknown> = root ?? { lines: parsed };
      const found =
        linesFromValue(holder.lines) ??
        linesFromValue(holder.lyrics) ??
        linesFromValue(holder.words) ??
        linesFromValue(holder.cues) ??
        linesFromValue(holder.sections) ??
        linesFromValue(parsed);
      if (!found) return null;
      const title = [holder.title, holder.name, holder.songTitle].find(
        (v): v is string => typeof v === "string" && v.trim() !== "",
      );
      const bpm = timeValue(holder.bpm ?? holder.tempo);
      const creditHolder =
        holder.credits && typeof holder.credits === "object"
          ? (holder.credits as Record<string, unknown>)
          : holder;
      const creditField = (...keys: string[]) =>
        keys
          .map((k) => creditHolder[k])
          .find((v): v is string => typeof v === "string" && v.trim() !== "")
          ?.trim();
      const link = [holder.releaseLink, holder.link, holder.url].find(
        (v): v is string => typeof v === "string" && v.trim() !== "",
      );
      return {
        title: title?.trim() ?? "",
        bpm: bpm !== null && bpm >= 40 && bpm <= 220 ? Math.round(bpm) : null,
        text: found.text,
        times: found.times,
        credits: {
          writer: creditField("writer", "writtenBy", "songwriter"),
          producer: creditField("producer", "producedBy"),
          featured: creditField("featured", "featuring", "featuredArtist"),
          release: creditField("release", "releaseInfo", "label"),
        },
        releaseLink: link?.trim() ?? "",
      };
    } catch {
      // not JSON after all; fall through to plain words
    }
  }
  const parsed = parseWords(raw);
  return parsed.text
    ? { title: "", bpm: null, text: parsed.text, times: parsed.times, credits: {}, releaseLink: "" }
    : null;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

type ShareResult = "shared" | "cancelled" | "unavailable";

// Cancelling the share sheet is a decision, not a failure:
// callers must not fall through to a download the user just
// said no to. Only "unavailable" earns the download fallback.
async function shareFile(file: File, title: string): Promise<ShareResult> {
  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
    share?: (data: { files: File[]; title: string }) => Promise<void>;
  };
  let canShare = false;
  try {
    canShare = !!nav.share && !!nav.canShare?.({ files: [file] });
  } catch {
    canShare = false;
  }
  if (canShare && nav.share) {
    try {
      await nav.share({ files: [file], title });
      return "shared";
    } catch (err) {
      return err instanceof Error && err.name === "AbortError" ? "cancelled" : "unavailable";
    }
  }
  return "unavailable";
}

const AUDIO_EXT = /\.(mp3|m4a|wav|aac|ogg|oga|flac|aif|aiff|caf)$/i;
const VIDEO_EXT = /\.(mp4|mov|m4v|webm|mkv|avi)$/i;
const TEXT_FILE_MAX = 2_000_000;
// a song pack can carry the audio and the take, so it can be far bigger than words
const PACK_FILE_MAX = 60_000_000;
// kept from the earlier take. in dep., which noted the song it was on. never read here, never dropped
const KEPT_FIELDS: Record<string, unknown> = (() => {
  try {
    const was = JSON.parse(localStorage.getItem("take-v1") || "{}") as Record<string, unknown>;
    return typeof was.depSong === "string" && was.depSong ? { depSong: was.depSong } : {};
  } catch {
    return {};
  }
})();

function isAudioFile(file: File): boolean {
  return file.type.startsWith("audio/") || AUDIO_EXT.test(file.name);
}

function isVideoFile(file: File): boolean {
  return file.type.startsWith("video/") || VIDEO_EXT.test(file.name);
}

export function App() {
  const [mode, setMode] = useState<Mode>("setup");
  const [title, setTitle] = useState("");
  const [lyricsText, setLyricsText] = useState("");
  // Line timings as song times (seconds into the song), from dep.
  // or a timed file. Video time is song time minus the start
  // point; that one subtraction is the automatic sync.
  const [importedTimes, setImportedTimes] = useState<(number | null)[]>([]);
  const [wordsSource, setWordsSource] = useState<WordsSource>("none");
  const [depTitle, setDepTitle] = useState("");
  const [startLine, setStartLine] = useState(0);
  const [bpm, setBpm] = useState(90);
  const [startAt, setStartAt] = useState(0);
  const [lengthSec, setLengthSec] = useState(30);
  const [facing, setFacing] = useState<Facing>("user");
  const [wordSize, setWordSize] = useState<"m" | "l" | "xl">("l");

  const [song, setSong] = useState<{ name: string; url: string; blob?: Blob; packed?: boolean } | null>(null);
  const [songDuration, setSongDuration] = useState(0);
  const [songPlaying, setSongPlaying] = useState(false);
  // The original song: the full mix with the recorded vocal.
  // Ident. can use this instead of the live take.
  const [originalSong, setOriginalSong] = useState<{ name: string; url: string; blob?: Blob; packed?: boolean } | null>(null);
  const [originalDuration, setOriginalDuration] = useState(0);
  const [originalPlaying, setOriginalPlaying] = useState(false);
  const [soundChoice, setSoundChoice] = useState<SoundChoice>("live");
  // Shifts the chosen sound against the picture in ident. only.
  // It never rewrites the dep. line timings.
  const [syncNudge, setSyncNudge] = useState(0);

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraNote, setCameraNote] = useState("");
  const [micNote, setMicNote] = useState("");
  const [framingNote, setFramingNote] = useState("");
  const [hydrated, setHydrated] = useState(false);

  const [count, setCount] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [currentLine, setCurrentLine] = useState(0);
  const [stamps, setStamps] = useState<(number | null)[]>([]);
  const [take, setTake] = useState<Take | null>(null);
  const [previewTime, setPreviewTime] = useState(0);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [tapIn, setTapIn] = useState(false);
  const [tapIndex, setTapIndex] = useState(0);
  const [notice, setNotice] = useState("");
  const [miniStage, setMiniStage] = useState(false);
  // the little extras: carried once, used everywhere
  const [credits, setCredits] = useState<Credits>({ writer: "", producer: "", featured: "", release: "" });
  const [releaseLink, setReleaseLink] = useState("");
  const [captionText, setCaptionText] = useState("");
  const [altText, setAltText] = useState("");
  const [worked, setWorked] = useState(false);
  const [workedLine, setWorkedLine] = useState("");
  const [extrasOpen, setExtrasOpen] = useState(false);
  // Storage failures are said out loud, never swallowed:
  // these banners stay until saving works again.
  const [storeError, setStoreError] = useState("");
  const [takeStoreError, setTakeStoreError] = useState("");
  const [takeMeta, setTakeMeta] = useState<TakeMeta | null>(null);
  const [takeSaved, setTakeSaved] = useState(false);
  const [takeLostNote, setTakeLostNote] = useState("");
  const [takeInvalid, setTakeInvalid] = useState(false);
  const [songInvalid, setSongInvalid] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<{ label: string; detail: string } | null>(null);
  const [undoLabel, setUndoLabel] = useState("");
  const [kept, setKept] = useState(false);
  const [takeInPack, setTakeInPack] = useState(true);
  const [askedPack, setAskedPack] = useState<{ raw: string; original: File | null } | null>(null);

  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const originalAudioRef = useRef<HTMLAudioElement | null>(null);
  // Manual next/previous during a timed autocue: hold the chosen
  // line until the song reaches the line after it, then the
  // autocue takes over again. Dep. timings are never rewritten.
  const overrideRef = useRef<{ index: number; untilSongTime: number } | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const countTokenRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const takeUrlRef = useRef<string | null>(null);
  const cameraTokenRef = useRef(0);
  const startingRef = useRef(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const pendingRunRef = useRef<(() => void) | null>(null);
  const undoSnapshotRef = useRef<Record<string, unknown> | null>(null);
  const takeRef = useRef<Take | null>(null);
  const recordBytesRef = useRef(0);
  const recordWarnedRef = useRef(false);
  const recordCappedRef = useRef(false);

  const lines = useMemo(
    () =>
      lyricsText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean),
    [lyricsText],
  );
  const hasImportedTimes = importedTimes.some((t) => t !== null);
  const timedCount = importedTimes.filter((t) => t !== null).length;
  const fromDep = wordsSource === "dep" || wordsSource === "dep-edited";
  // Dep. words with timings run the autocue and the ident.
  // overlay by themselves; no tapping, no re-timing.
  const autocue = fromDep && hasImportedTimes;
  const firstTimedAt = importedTimes.find((t): t is number => typeof t === "number") ?? null;
  const editMismatch =
    songDuration > 0 && originalDuration > 0 && Math.abs(songDuration - originalDuration) > 1;
  // The bpm box can sit empty or out of range while typing;
  // everything that counts, prints or packs uses this instead.
  const effectiveBpm =
    Number.isFinite(bpm) && bpm > 0 ? Math.min(220, Math.max(40, Math.round(bpm))) : 90;
  const busy = mode === "countin" || mode === "recording";
  // a library restored in another tab never reloads this one mid-take
  useEffect(() => {
    (window as unknown as { stitchBusy?: () => boolean }).stitchBusy = () => busy;
  }, [busy]);

  useEffect(() => {
    takeRef.current = take;
  }, [take]);

  // Replacing work is never silent: anything that would throw
  // away an unsaved take, tapped timings or the current song
  // asks first, and keeps the old state one tap away after.
  const captureSnapshot = (): Record<string, unknown> => ({
    title, lyricsText, importedTimes, wordsSource, depTitle, startLine,
    bpm, startAt, lengthSec, soundChoice, syncNudge, credits, releaseLink,
    captionText, altText, worked, workedLine, stamps, take, takeSaved,
    song, originalSong, songDuration, originalDuration,
  });

  const persistTake = useCallback((next: Take | null, saved: boolean) => {
    if (!next) {
      setTakeMeta(null);
      setTakeSaved(false);
      void idbTake("delete").catch(() => {});
      return;
    }
    const meta: TakeMeta = {
      name: next.name, ext: next.ext, durationSec: next.durationSec,
      source: next.source, width: next.width, height: next.height,
      size: next.blob.size, saved, at: new Date().toISOString(),
    };
    setTakeMeta(meta);
    setTakeSaved(saved);
    void idbTake("put", { blob: next.blob, meta })
      .then(() => setTakeStoreError(""))
      .catch(() =>
        setTakeStoreError(
          "this browser would not keep the take on the phone. send or save it now — a reload will lose it.",
        ),
      );
  }, []);

  // which song pack this song came from. one made against the last one is never handed out
  const baseBeforeRef = useRef<Pack | null>(null);
  const baseRevRef = useRef(0);
  const keepBase = async (pack: Pack | null) => {
    baseRevRef.current++;
    try {
      await setBase(pack);
    } finally {
      baseRevRef.current++;
    }
  };

  const pushUndo = (label: string, snapshot?: Record<string, unknown>) => {
    undoSnapshotRef.current = snapshot ?? captureSnapshot();
    // read before anything that follows can change it: undo puts the pack back with the song
    void base().then((b) => (baseBeforeRef.current = b));
    setUndoLabel(label);
  };

  const applySnapshot = (snap: Record<string, unknown>) => {
    const str = (v: unknown) => (typeof v === "string" ? v : "");
    setTitle(str(snap.title));
    setLyricsText(str(snap.lyricsText));
    setImportedTimes(Array.isArray(snap.importedTimes) ? (snap.importedTimes as (number | null)[]) : []);
    setWordsSource((snap.wordsSource as WordsSource) ?? "none");
    setDepTitle(str(snap.depTitle));
    setStartLine(typeof snap.startLine === "number" ? snap.startLine : 0);
    setBpm(typeof snap.bpm === "number" ? snap.bpm : 90);
    setStartAt(typeof snap.startAt === "number" ? snap.startAt : 0);
    setLengthSec(typeof snap.lengthSec === "number" ? snap.lengthSec : 30);
    setSoundChoice(snap.soundChoice === "original" ? "original" : "live");
    setSyncNudge(typeof snap.syncNudge === "number" ? snap.syncNudge : 0);
    setCredits((snap.credits as Credits) ?? { writer: "", producer: "", featured: "", release: "" });
    setReleaseLink(str(snap.releaseLink));
    setCaptionText(str(snap.captionText));
    setAltText(str(snap.altText));
    setWorked(snap.worked === true);
    setWorkedLine(str(snap.workedLine));
    setStamps(Array.isArray(snap.stamps) ? (snap.stamps as (number | null)[]) : []);
    setSong((snap.song as { name: string; url: string; blob?: Blob; packed?: boolean } | null) ?? null);
    setOriginalSong((snap.originalSong as { name: string; url: string; blob?: Blob; packed?: boolean } | null) ?? null);
    setSongDuration(typeof snap.songDuration === "number" ? snap.songDuration : 0);
    setOriginalDuration(typeof snap.originalDuration === "number" ? snap.originalDuration : 0);
    const restoredTake = (snap.take as Take | null) ?? null;
    if (takeUrlRef.current && takeUrlRef.current !== restoredTake?.url)
      URL.revokeObjectURL(takeUrlRef.current);
    takeUrlRef.current = restoredTake?.url ?? null;
    setTake(restoredTake);
    setTakeInvalid(false);
    persistTake(restoredTake, snap.takeSaved === true);
    setTapIn(false);
    setMode(restoredTake ? "preview" : "setup");
  };

  const undo = () => {
    const snap = undoSnapshotRef.current;
    if (!snap) return;
    undoSnapshotRef.current = null;
    setUndoLabel("");
    applySnapshot(snap);
    void keepBase(baseBeforeRef.current).catch(() => {});
    setNotice("undone. the previous song and take are back.");
  };

  const askConfirm = (label: string, detail: string, run: () => void) => {
    pendingRunRef.current = run;
    setPendingConfirm({ label, detail });
  };

  // The line the song is on at a song time, and the next one due.
  const lineAtSongTime = useCallback(
    (songTime: number): number => {
      const timed = importedTimes
        .map((t, i) => ({ t, i }))
        .filter((row): row is { t: number; i: number } => typeof row.t === "number");
      const first = timed[0];
      if (!first) return 0;
      if (songTime < first.t) return first.i;
      let idx = first.i;
      for (const row of timed) if (row.t <= songTime) idx = row.i;
      return idx;
    },
    [importedTimes, lines.length],
  );

  // ---- restore / persist the small stuff (never the media) ----
  // Saved state is untrusted input: a half-written or older
  // save must never put the app in a state the UI cannot
  // produce, so every field is checked and clamped on the way
  // in. Persisting waits for the restore, so the first render
  // cannot overwrite the save with empty defaults.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Record<string, unknown>;
        const str = (v: unknown) => (typeof v === "string" ? v : "");
        const num = (v: unknown) =>
          typeof v === "number" && Number.isFinite(v) ? v : null;
        if (str(saved.title)) setTitle(str(saved.title));
        if (str(saved.lyricsText)) setLyricsText(str(saved.lyricsText));
        if (Array.isArray(saved.importedTimes))
          setImportedTimes(
            saved.importedTimes
              .slice(0, 1000)
              .map((t) => (typeof t === "number" && Number.isFinite(t) && t >= 0 ? t : null)),
          );
        if (
          saved.wordsSource === "none" ||
          saved.wordsSource === "dep" ||
          saved.wordsSource === "dep-edited" ||
          saved.wordsSource === "own"
        )
          setWordsSource(saved.wordsSource);
        if (str(saved.depTitle)) setDepTitle(str(saved.depTitle));
        if (saved.soundChoice === "live" || saved.soundChoice === "original")
          setSoundChoice(saved.soundChoice);
        const nudge = num(saved.syncNudge);
        if (nudge !== null) setSyncNudge(Math.min(5, Math.max(-5, nudge)));
        const savedBpm = num(saved.bpm);
        if (savedBpm !== null && savedBpm > 0)
          setBpm(Math.min(220, Math.max(40, Math.round(savedBpm))));
        const savedStart = num(saved.startAt);
        if (savedStart !== null) setStartAt(Math.min(86400, Math.max(0, savedStart)));
        if (typeof saved.lengthSec === "number" && LENGTHS.includes(saved.lengthSec))
          setLengthSec(saved.lengthSec);
        if (saved.facing === "user" || saved.facing === "environment")
          setFacing(saved.facing);
        const savedLine = num(saved.startLine);
        if (savedLine !== null) setStartLine(Math.max(0, Math.floor(savedLine)));
        if (saved.wordSize === "m" || saved.wordSize === "l" || saved.wordSize === "xl")
          setWordSize(saved.wordSize);
        if (saved.credits && typeof saved.credits === "object") {
          const c = saved.credits as Record<string, unknown>;
          setCredits({
            writer: str(c.writer),
            producer: str(c.producer),
            featured: str(c.featured),
            release: str(c.release),
          });
        }
        if (str(saved.releaseLink)) setReleaseLink(str(saved.releaseLink));
        if (str(saved.captionText)) setCaptionText(str(saved.captionText));
        if (str(saved.altText)) setAltText(str(saved.altText));
        if (saved.worked === true) setWorked(true);
        if (str(saved.workedLine)) setWorkedLine(str(saved.workedLine));
        // Tapped timings survive a reload with the words.
        if (Array.isArray(saved.stamps))
          setStamps(
            saved.stamps
              .slice(0, 1000)
              .map((t) => (typeof t === "number" && Number.isFinite(t) && t >= 0 ? t : null)),
          );
        if (saved.takeMeta && typeof saved.takeMeta === "object") {
          const m = saved.takeMeta as Record<string, unknown>;
          if (str(m.name))
            setTakeMeta({
              name: str(m.name),
              ext: str(m.ext) || "mp4",
              durationSec: num(m.durationSec) ?? 0,
              source: m.source === "uploaded" ? "uploaded" : "recorded",
              width: num(m.width) ?? undefined,
              height: num(m.height) ?? undefined,
              size: num(m.size) ?? 0,
              saved: m.saved === true,
              at: str(m.at),
            });
        }
      }
    } catch {
      setStoreError(
        "the saved song on this phone would not open, so take. started fresh. save a song pack to keep this one safe.",
      );
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORE_KEY,
        JSON.stringify({
          ...KEPT_FIELDS,
          title,
          lyricsText,
          importedTimes,
          wordsSource,
          depTitle,
          soundChoice,
          syncNudge,
          bpm: effectiveBpm,
          startAt,
          lengthSec,
          facing,
          startLine,
          wordSize,
          credits,
          releaseLink,
          captionText,
          altText,
          worked,
          workedLine,
          stamps,
          takeMeta,
        }),
      );
      setStoreError("");
    } catch {
      setStoreError(
        "saving on this phone failed — words and timings may not survive a reload. save a song pack now, then free up space or leave the in-app browser.",
      );
    }
  }, [
    hydrated,
    title,
    lyricsText,
    importedTimes,
    wordsSource,
    depTitle,
    soundChoice,
    syncNudge,
    effectiveBpm,
    startAt,
    lengthSec,
    facing,
    startLine,
    wordSize,
    credits,
    releaseLink,
    captionText,
    altText,
    worked,
    workedLine,
    stamps,
    takeMeta,
  ]);

  // Bring the unsaved take back after a reload. If only its
  // metadata survived, say so plainly instead of pretending
  // there never was one.
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    void (async () => {
      try {
        const found = (await idbTake("get")) as
          | { blob?: Blob; meta?: TakeMeta }
          | undefined;
        if (cancelled || takeRef.current) return;
        if (found?.blob && found.meta && found.blob.size > 0) {
          const url = URL.createObjectURL(found.blob);
          takeUrlRef.current = url;
          setTake({
            url,
            blob: found.blob,
            ext: found.meta.ext,
            durationSec: found.meta.durationSec,
            source: found.meta.source,
            name: found.meta.name,
            width: found.meta.width,
            height: found.meta.height,
          });
          setTakeMeta(found.meta);
          setTakeSaved(found.meta.saved);
          if (!found.meta.saved)
            setNotice("your unsaved take is back. send it to ident. or save it before filming another.");
        } else {
          try {
            const raw = localStorage.getItem(STORE_KEY);
            const meta = raw
              ? (JSON.parse(raw) as Record<string, unknown>).takeMeta
              : null;
            if (meta && typeof meta === "object") {
              const name = (meta as Record<string, unknown>).name;
              if (typeof name === "string" && name)
                setTakeLostNote(
                  `the last take (${name}) could not be kept on this phone and is gone. film it again, or add the video file if you saved it.`,
                );
            }
          } catch {
            // the storage banner already says saving is broken
          }
        }
      } catch {
        if (!cancelled)
          setTakeStoreError(
            "this browser would not keep the take on the phone. send or save it now — a reload will lose it.",
          );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated]);

  // The start line can outlive the words it pointed at
  // (restore, edits, a shorter pull). Keep it on a real line.
  useEffect(() => {
    if (startLine > Math.max(lines.length - 1, 0))
      setStartLine(Math.max(lines.length - 1, 0));
  }, [lines.length, startLine]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") recorder.stop();
      void wakeLockRef.current?.release().catch(() => {});
      void audioCtxRef.current?.close().catch(() => {});
      if (takeUrlRef.current) URL.revokeObjectURL(takeUrlRef.current);
    };
  }, []);

  // Feedback is a toast above the thumb bar, wherever you are
  // on the page, and it clears itself.
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(""), 6000);
    return () => window.clearTimeout(id);
  }, [notice]);

  // The stage sticks and shrinks to a mini stage once you
  // scroll into the controls, so camera and words stay in
  // sight without eating the page.
  useEffect(() => {
    const onScroll = (event?: Event) => {
      const target = event?.target;
      const targetTop =
        target instanceof Element ? target.scrollTop : 0;
      const y = Math.max(
        window.scrollY,
        document.documentElement.scrollTop,
        document.body?.scrollTop ?? 0,
        targetTop,
      );
      setMiniStage(y > 260);
    };
    onScroll();
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // ---- camera ----
  const attachStream = useCallback(() => {
    const video = cameraVideoRef.current;
    if (video && streamRef.current) {
      video.srcObject = streamRef.current;
      void video.play().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (mode !== "preview") attachStream();
  }, [mode, cameraOn, attachStream]);

  const startCamera = useCallback(
    async (want: Facing): Promise<boolean> => {
      const token = ++cameraTokenRef.current;
      setCameraNote("");
      setMicNote("");
      setFramingNote("");
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraNote(
          "this browser will not open the camera here. film it in the camera app instead, then add the video below — the words and ident pack still work.",
        );
        return false;
      }
      const videoConstraints: MediaTrackConstraints = {
        facingMode: want,
        width: { ideal: 1080 },
        height: { ideal: 1920 },
        aspectRatio: { ideal: 9 / 16 },
      };
      const attempts: MediaStreamConstraints[] = [
        {
          video: videoConstraints,
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        },
        { video: { facingMode: want }, audio: true },
        { video: { facingMode: want }, audio: false },
      ];
      for (let i = 0; i < attempts.length; i++) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia(attempts[i]);
          if (cameraTokenRef.current !== token) {
            // a newer tap won; do not leak this stream or
            // leave a second camera light burning
            stream.getTracks().forEach((t) => t.stop());
            return false;
          }
          streamRef.current?.getTracks().forEach((t) => t.stop());
          streamRef.current = stream;
          setCameraOn(true);
          setFacing(want);
          if (stream.getAudioTracks().length === 0) {
            setMicNote("camera is on but the mic is not — this take will be silent. check mic permission, or add a video below.");
          }
          const settings = stream.getVideoTracks()[0]?.getSettings();
          if (settings?.width && settings?.height) {
            const ratio = settings.width / settings.height;
            if (Math.abs(ratio - 9 / 16) / (9 / 16) > 0.12)
              setFramingNote(
                "this camera is not giving 9:16, so ident. will crop the sides. keep yourself centred.",
              );
          }
          attachStream();
          return true;
        } catch {
          // try the next, plainer set of constraints
        }
      }
      setCameraOn(false);
      setCameraNote(
        "camera or mic permission was refused. allow it in the browser settings and tap turn camera on again — or film in the camera app and add the video below. nothing is uploaded either way.",
      );
      return false;
    },
    [attachStream],
  );

  const flipCamera = useCallback(async () => {
    if (mode !== "setup") return;
    await startCamera(facing === "user" ? "environment" : "user");
  }, [facing, mode, startCamera]);

  // ---- song ----
  const onSongFile = async (file: File | undefined) => {
    if (!file) return;
    if (busy) {
      setNotice("not while filming. stop the take first.");
      return;
    }
    if (!isAudioFile(file)) {
      setNotice("that is not an audio file. the instrumental is mp3, m4a or wav.");
      return;
    }
    const probe = await probeMedia(file, "audio");
    if (!probe) {
      setNotice("that instrumental would not open here, so it does not count as ready. try another file — mp3, m4a or wav.");
      return;
    }
    setSongInvalid(false);
    setSongDuration(probe.durationSec);
    setSong((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return { name: file.name, url: URL.createObjectURL(file), blob: file };
    });
    setStartAt(0);
    setNotice("");
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim());
    }
  };

  const toggleSongPreview = async () => {
    const audio = audioRef.current;
    if (!audio || !song) return;
    if (songPlaying) {
      audio.pause();
      setSongPlaying(false);
      return;
    }
    originalAudioRef.current?.pause();
    setOriginalPlaying(false);
    audio.currentTime = startAt;
    try {
      await audio.play();
      setSongPlaying(true);
    } catch {
      setNotice("the instrumental would not play. try another file — mp3, m4a or wav.");
    }
  };

  const onOriginalFile = async (file: File | undefined) => {
    if (!file) return;
    if (!isAudioFile(file)) {
      setNotice("that is not an audio file. the original song is mp3, m4a or wav.");
      return;
    }
    const probe = await probeMedia(file, "audio");
    if (!probe) {
      setNotice("that original song would not open here, so it does not count as ready. try another file — mp3, m4a or wav.");
      return;
    }
    setOriginalDuration(probe.durationSec);
    setOriginalSong((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return { name: file.name, url: URL.createObjectURL(file), blob: file };
    });
    setNotice(
      "original song in. same start point, synced automatically.",
    );
  };

  const toggleOriginalPreview = async () => {
    const audio = originalAudioRef.current;
    if (!audio || !originalSong) return;
    if (originalPlaying) {
      audio.pause();
      setOriginalPlaying(false);
      return;
    }
    audioRef.current?.pause();
    setSongPlaying(false);
    audio.currentTime = startAt;
    try {
      await audio.play();
      setOriginalPlaying(true);
    } catch {
      setNotice("the original song would not play. try another file — mp3, m4a or wav.");
    }
  };

  // ---- words ----
  // Words from dep. arrive whole: title, tempo and line timings
  // included. Nothing is re-typed or re-timed. If the first line
  // starts well into the song and no start point is chosen yet,
  // the take starts just before that line, so the autocue and
  // ident. line up without any setting up.
  const applyDepWords = (dep: DepWords, skipConfirm = false, ownFile = false, newSong = false) => {
    const replacing =
      stamps.some((t) => t !== null) ||
      (lyricsText.trim() !== "" && lyricsText.trim() !== dep.text.trim());
    if (!skipConfirm && replacing) {
      askConfirm(
        "replace the words?",
        "the words here, and any tapped timings, will be replaced. you can undo straight after.",
        () => applyDepWords(dep, true, ownFile),
      );
      return;
    }
    if (replacing) pushUndo("words replaced.");
    // words from a loose file are not the song the last pack was about
    if (ownFile && replacing) void keepBase(null).catch(() => {});
    setLyricsText(dep.text);
    setImportedTimes(dep.times);
    setWordsSource("dep");
    setStamps([]);
    setDepTitle(dep.title);
    setStartLine(0);
    if (dep.title) setTitle(dep.title);
    if (dep.bpm) setBpm(dep.bpm);
    // Credits carried on the song come with the words; empty
    // fields never wipe what is already typed here.
    setCredits((prev) => ({
      writer: dep.credits.writer || prev.writer,
      producer: dep.credits.producer || prev.producer,
      featured: dep.credits.featured || prev.featured,
      release: dep.credits.release || prev.release,
    }));
    if (dep.releaseLink) setReleaseLink(dep.releaseLink);
    const timed = dep.times.filter((t) => t !== null).length;
    const first = dep.times.find((t): t is number => typeof t === "number");
    let startNote = "";
    if (typeof first === "number" && (startAt === 0 || newSong) && first > 2) {
      setStartAt(Math.max(0, first - 2));
      startNote = ` starts at ${fmt(Math.max(0, first - 2))}, just before the first line.`;
    }
    setNotice(
      timed > 0
        ? `words from dep.${dep.title ? ` — ${dep.title}` : ""}. ${timed} of ${dep.times.length} lines timed.${startNote}`
        : "words from dep., no timings. tap next line as you perform.",
    );
  };

  const onDepFile = async (file: File | undefined) => {
    if (!file) return;
    if (busy) {
      setNotice("not while filming. stop the take first.");
      return;
    }
    if (file.size > (/json/i.test(file.type + file.name) ? PACK_FILE_MAX : TEXT_FILE_MAX)) {
      setNotice("that file is too big to be a song pack or words. nothing has changed.");
      return;
    }
    let raw: string;
    try {
      raw = await file.text();
    } catch {
      setNotice("that file would not open here. try the song pack again.");
      return;
    }
    if (await openPack(raw)) return;
    const dep = parseDepWords(raw);
    if (!dep) {
      setNotice("no words found in that file. a song pack, a timed .lrc or a .txt of the words all work.");
      return;
    }
    applyDepWords(dep, false, true);
  };

  const pasteDepWords = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setNotice("clipboard is empty. copy the song's words in dep. first, then paste them here.");
        return;
      }
      if (await openPack(text)) return;
      const dep = parseDepWords(text);
      if (!dep) {
        setNotice("no words found on the clipboard. copy the words in dep. and try again.");
        return;
      }
      applyDepWords(dep, false, true);
    } catch {
      setNotice("paste was blocked here. open a song pack instead, or long-press in the words box and paste there.");
    }
  };

  const applyOwnWords = (parsed: { text: string; times: (number | null)[] }, done: string) => {
    const replacing =
      stamps.some((t) => t !== null) ||
      (lyricsText.trim() !== "" && lyricsText.trim() !== parsed.text.trim());
    const run = () => {
      if (replacing) pushUndo("words replaced.");
      if (replacing) void keepBase(null).catch(() => {});
      setLyricsText(parsed.text);
      setImportedTimes(parsed.times);
      setWordsSource("own");
      setStamps([]);
      setDepTitle("");
      setStartLine(0);
      setNotice(done);
    };
    if (replacing)
      askConfirm(
        "replace the words?",
        "the words here, and any tapped timings, will be replaced. you can undo straight after.",
        run,
      );
    else run();
  };

  const onWordsFile = async (file: File | undefined) => {
    if (!file) return;
    if (busy) {
      setNotice("not while filming. stop the take first.");
      return;
    }
    if (file.size > TEXT_FILE_MAX) {
      setNotice("that file is too big to be words. a .txt or .lrc of the words is small.");
      return;
    }
    let raw: string;
    try {
      raw = await file.text();
    } catch {
      setNotice("that file would not open here. try the .txt or .lrc again.");
      return;
    }
    const parsed = parseWords(raw);
    if (!parsed.text) {
      setNotice("no words found in that file. your words here are unchanged.");
      return;
    }
    applyOwnWords(
      parsed,
      parsed.times.some((t) => t !== null)
        ? "words in, with their timings. they will move on their own while you film."
        : "words in. tap next line as you perform and take. times them for ident.",
    );
  };

  const editLyrics = (value: string) => {
    const nextLines = value
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const align = <T,>(old: (T | null)[]): (T | null)[] => {
      if (nextLines.length === lines.length)
        return nextLines.map((_, i) => old[i] ?? null);
      if (lines.length > 400 || nextLines.length > 400)
        return nextLines.map((_, i) => old[i] ?? null);
      // longest common subsequence of old and new lines
      const dp: number[][] = Array.from({ length: lines.length + 1 }, () =>
        new Array<number>(nextLines.length + 1).fill(0),
      );
      const cell = (i: number, j: number) => dp[i]?.[j] ?? 0;
      for (let i = lines.length - 1; i >= 0; i--)
        for (let j = nextLines.length - 1; j >= 0; j--) {
          const row = dp[i];
          if (!row) continue;
          row[j] =
            lines[i] === nextLines[j]
              ? cell(i + 1, j + 1) + 1
              : Math.max(cell(i + 1, j), cell(i, j + 1));
        }
      const out: (T | null)[] = nextLines.map(() => null);
      let i = 0;
      let j = 0;
      while (i < lines.length && j < nextLines.length) {
        if (lines[i] === nextLines[j]) {
          out[j] = old[i] ?? null;
          i++;
          j++;
        } else if (cell(i + 1, j) >= cell(i, j + 1)) i++;
        else j++;
      }
      return out;
    };
    setLyricsText(value);
    setImportedTimes((prev) => align(prev));
    setStamps((prev) => align(prev));
    if (wordsSource === "dep") setWordsSource("dep-edited");
    else if (wordsSource === "none" && nextLines.length > 0) setWordsSource("own");
  };

  const pasteWords = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setNotice("clipboard is empty. copy the words in notes first, then paste here — or just type them in the box.");
        return;
      }
      const parsed = parseWords(text);
      if (!parsed.text) {
        setNotice("no words found on the clipboard. your words here are unchanged.");
        return;
      }
      applyOwnWords(parsed, "words pasted in.");
    } catch {
      setNotice("paste was blocked here. long-press in the words box and paste there instead.");
    }
  };

  // ---- count-in + record ----
  const primeAudio = () => {
    try {
      audioCtxRef.current ??= new AudioContext();
      void audioCtxRef.current.resume();
    } catch {
      // visual count still works
    }
  };

  const beep = (freq: number) => {
    try {
      audioCtxRef.current ??= new AudioContext();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.13);
    } catch {
      // visual count still works
    }
  };

  const beginRecording = useCallback(async (token?: number) => {
    const stream = streamRef.current;
    if (!stream || stream.getVideoTracks().some((t) => t.readyState !== "live")) {
      setCameraOn(false);
      setCameraNote(
        "the camera dropped out before the take started. turn it on again, or add a video you already filmed.",
      );
      setMode("setup");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setCameraNote(
        "this browser cannot record video in the page. film it in the camera app over the song, then add the video below.",
      );
      setMode("setup");
      return;
    }
    const candidates = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    const mime = candidates.find((c) => {
      try {
        return MediaRecorder.isTypeSupported(c);
      } catch {
        return false;
      }
    });
    let recorder: MediaRecorder | undefined;
    // A bitrate cap keeps an until-i-stop take shareable;
    // uncapped 1080x1920 can outgrow the share sheet.
    const recorderOptions: MediaRecorderOptions[] = [
      {
        ...(mime ? { mimeType: mime } : {}),
        videoBitsPerSecond: 8_000_000,
        audioBitsPerSecond: 128_000,
      },
      mime ? { mimeType: mime } : {},
    ];
    for (const options of recorderOptions) {
      try {
        recorder = new MediaRecorder(stream, options);
        break;
      } catch {
        // plainer options next
      }
    }
    if (!recorder) {
      setCameraNote("recording would not start here. film in the camera app and add the video below instead.");
      setMode("setup");
      return;
    }
    const snapshotBeforeTake = take ? captureSnapshot() : null;
    chunksRef.current = [];
    recordBytesRef.current = 0;
    recordWarnedRef.current = false;
    recordCappedRef.current = false;
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data);
        recordBytesRef.current += e.data.size;
        if (recordBytesRef.current >= MAX_RECORD_BYTES && recorder.state !== "inactive") {
          recordCappedRef.current = true;
          audioRef.current?.pause();
          setSongPlaying(false);
          recorder.stop();
        }
      }
    };
    recorder.onerror = () => {
      audioRef.current?.pause();
      setSongPlaying(false);
      setCameraNote(
        "recording stopped on its own here. film in the camera app and add the video below instead.",
      );
      setMode("setup");
    };
    recorder.onstop = () => {
      const type = recorder.mimeType || mime || "video/mp4";
      const blob = new Blob(chunksRef.current, { type });
      if (blob.size === 0) {
        setCameraNote(
          "that take came back empty, so there is nothing to send. film it again, or add a video you already filmed.",
        );
        setMode("setup");
        return;
      }
      const ext = type.includes("webm") ? "webm" : "mp4";
      if (takeUrlRef.current) URL.revokeObjectURL(takeUrlRef.current);
      const url = URL.createObjectURL(blob);
      takeUrlRef.current = url;
      const audioEl = audioRef.current;
      const nextTake: Take = {
        url,
        blob,
        ext,
        durationSec:
          song && audioEl && audioEl.currentTime > startAt
            ? audioEl.currentTime - startAt
            : Math.max(0, (performance.now() - startedAtRef.current) / 1000),
        source: "recorded",
        name: `${slugify(title)}-take.${ext}`,
      };
      if (snapshotBeforeTake) pushUndo("previous take replaced.", snapshotBeforeTake);
      setTake(nextTake);
      setTakeInvalid(false);
      setTakeLostNote("");
      persistTake(nextTake, false);
      setPreviewTime(0);
      setTapIn(false);
      setMode("preview");
      if (recordCappedRef.current)
        setNotice("take stopped at the size cap so the file stays shareable. what you filmed is kept.");
    };
    recorderRef.current = recorder;

    // Dep. timings are canonical: no tapped stamps are kept for
    // them, ident. gets the dep. times converted by the anchor.
    // Untimed words keep the old way — tap next line to stamp.
    const initialStamps: (number | null)[] = lines.map(() => null);
    if (!hasImportedTimes && lines.length > 0)
      initialStamps[Math.min(startLine, lines.length - 1)] = 0;
    setStamps(initialStamps);
    overrideRef.current = null;
    setCurrentLine(hasImportedTimes ? lineAtSongTime(startAt) : startLine);
    setElapsed(0);

    originalAudioRef.current?.pause();
    setOriginalPlaying(false);
    const audio = audioRef.current;
    if (audio && song) {
      // The take does not start until the instrumental is
      // actually playing: the anchor is the audio clock, not
      // the wall clock, so autocue and ident. cannot drift
      // by however long play() took to get going.
      try {
        audio.currentTime = Math.min(startAt, songDuration || startAt);
        if (audio.seeking)
          await Promise.race([
            new Promise<void>((resolve) =>
              audio.addEventListener("seeked", () => resolve(), { once: true }),
            ),
            new Promise<void>((resolve) => window.setTimeout(resolve, 700)),
          ]);
        await audio.play();
        setSongPlaying(true);
        setSongInvalid(false);
      } catch {
        setSongPlaying(false);
        setSongInvalid(true);
        setMode("setup");
        setNotice(
          "the instrumental did not start, so the take did not start either — filming to silence would break the sync. hear the song once, then film again.",
        );
        return;
      }
      if (token !== undefined && countTokenRef.current !== token) {
        audio.pause();
        setSongPlaying(false);
        return;
      }
    }
    startedAtRef.current =
      performance.now() -
      (audio && song ? Math.max(0, audio.currentTime - startAt) * 1000 : 0);
    recorder.start(250);
    setMode("recording");
    navigator.vibrate?.(60);
  }, [captureSnapshot, hasImportedTimes, lineAtSongTime, lines, persistTake, pushUndo, song, songDuration, startAt, startLine, take, title]);

  const startTake = async () => {
    if (startingRef.current || busy) return;
    if (take && !takeSaved && mode !== "preview") {
      askConfirm(
        "film a new take?",
        "the last take has not been sent or saved yet. filming replaces it — you can undo straight after the new take.",
        () => void startTakeConfirmed(),
      );
      return;
    }
    await startTakeConfirmed();
  };

  const startTakeConfirmed = async () => {
    if (startingRef.current || busy || mode === "preview") return;
    startingRef.current = true;
    try {
      await runCountIn();
    } finally {
      startingRef.current = false;
    }
  };

  const runCountIn = async () => {
    setNotice("");
    primeAudio();
    if (!cameraOn || !streamRef.current) {
      const ok = await startCamera(facing);
      if (!ok) return;
    }
    audioRef.current?.pause();
    setSongPlaying(false);
    originalAudioRef.current?.pause();
    setOriginalPlaying(false);
    const token = ++countTokenRef.current;
    setMode("countin");
    const beatMs = 60000 / effectiveBpm;
    for (let beat = 4; beat >= 1; beat--) {
      if (countTokenRef.current !== token) return;
      setCount(beat);
      beep(beat === 1 ? 1320 : 880);
      navigator.vibrate?.(25);
      await new Promise((r) => window.setTimeout(r, beatMs));
    }
    if (countTokenRef.current !== token) return;
    setCount(0);
    await beginRecording(token);
  };

  const cancelCountIn = () => {
    startingRef.current = false;
    countTokenRef.current++;
    setCount(0);
    setMode("setup");
  };

  const stopTake = useCallback(() => {
    audioRef.current?.pause();
    setSongPlaying(false);
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    else setMode("setup");
  }, []);

  // elapsed clock, imported-timing advance, auto-stop
  useEffect(() => {
    if (mode !== "recording") return;
    const id = window.setInterval(() => {
      const audio = audioRef.current;
      const now =
        song && audio && !audio.paused
          ? Math.max(0, audio.currentTime - startAt)
          : (performance.now() - startedAtRef.current) / 1000;
      setElapsed(now);
      if (lengthSec === 0 && now >= WARN_RECORD_SEC && !recordWarnedRef.current) {
        recordWarnedRef.current = true;
        setNotice("two minutes in. the take stops itself at three so the file stays shareable.");
      }
      if (now >= MAX_RECORD_SEC) {
        recordCappedRef.current = true;
        stopTake();
        return;
      }
      if (hasImportedTimes) {
        // The autocue follows the song, not the clock alone:
        // song position is the anchor plus time into the take.
        const songTime = startAt + now;
        const override = overrideRef.current;
        if (override && songTime < override.untilSongTime) {
          setCurrentLine((prev) => (prev === override.index ? prev : override.index));
        } else {
          overrideRef.current = null;
          const idx = lineAtSongTime(songTime);
          setCurrentLine((prev) => (prev === idx ? prev : idx));
        }
      }
      if (lengthSec > 0 && now >= lengthSec) stopTake();
    }, 100);
    return () => window.clearInterval(id);
  }, [mode, hasImportedTimes, lengthSec, lineAtSongTime, song, startAt, stopTake]);

  // Filming is hands-off: keep the screen awake through the
  // count and the take, and if the app goes away mid-take,
  // stop and keep what was filmed rather than record a
  // picture the song has drifted away from.
  useEffect(() => {
    if (!busy) return;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    let released = false;
    void nav.wakeLock
      ?.request("screen")
      .then((lock) => {
        if (released) void lock.release().catch(() => {});
        else wakeLockRef.current = lock;
      })
      .catch(() => {});
    const onVisibility = () => {
      if (document.visibilityState !== "hidden") return;
      if (mode === "countin") {
        cancelCountIn();
        setNotice("count-in cancelled — the app went away.");
      } else if (mode === "recording") {
        stopTake();
        setNotice("take stopped when the app went away, so the sync stays true. what you filmed is kept.");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      released = true;
      document.removeEventListener("visibilitychange", onVisibility);
      void wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, mode, stopTake]);

  // A stamp never puts the lines out of order: stamping a
  // line clears any stamp that would contradict it, so the
  // .lrc and captions keep the words in their real order.
  const stampLine = (index: number, now: number) => {
    setStamps((prev) => {
      const copy = lines.map((_, i) => prev[i] ?? null);
      copy[index] = now;
      for (let i = 0; i < copy.length; i++) {
        const t = copy[i];
        if (typeof t !== "number" || i === index) continue;
        if ((i < index && t >= now) || (i > index && t <= now)) copy[i] = null;
      }
      return copy;
    });
  };

  const nextLine = () => {
    if (mode === "recording") {
      const next = Math.min(currentLine + 1, Math.max(lines.length - 1, 0));
      if (next !== currentLine) {
        if (hasImportedTimes) {
          // Jump the autocue by hand; it takes over again when
          // the song reaches the line after this one. The dep.
          // timings themselves are never rewritten here.
          const after = importedTimes[next + 1];
          overrideRef.current = {
            index: next,
            untilSongTime: typeof after === "number" ? after : Number.POSITIVE_INFINITY,
          };
        } else {
          const audio = audioRef.current;
          stampLine(
            next,
            song && audio && !audio.paused
              ? Math.max(0, audio.currentTime - startAt)
              : (performance.now() - startedAtRef.current) / 1000,
          );
        }
        setCurrentLine(next);
        navigator.vibrate?.(15);
      }
    } else if (mode === "preview" && tapIn) {
      const video = previewVideoRef.current;
      const now = video ? video.currentTime : previewTime;
      stampLine(Math.min(tapIndex, Math.max(lines.length - 1, 0)), now);
      if (tapIndex >= lines.length - 1) {
        setTapIn(false);
        setNotice("words timed. play it back, or send it to ident.");
      } else {
        setTapIndex(tapIndex + 1);
      }
      navigator.vibrate?.(15);
    }
  };

  const prevLine = () => {
    if (mode === "recording") {
      const prev = Math.max(currentLine - 1, 0);
      if (hasImportedTimes && prev !== currentLine) {
        const after = importedTimes[prev + 1];
        overrideRef.current = {
          index: prev,
          untilSongTime: typeof after === "number" ? after : Number.POSITIVE_INFINITY,
        };
      }
      setCurrentLine(prev);
    } else if (mode === "preview" && tapIn) setTapIndex((i) => Math.max(i - 1, 0));
  };

  // ---- uploaded video fallback ----
  const onVideoFile = async (file: File | undefined) => {
    if (!file) return;
    if (busy) {
      setNotice("not while filming. stop the take first.");
      return;
    }
    if (!isVideoFile(file)) {
      setNotice("that is not a video file. add the take you filmed — mp4 or mov.");
      return;
    }
    const probe = await probeMedia(file, "video");
    if (!probe) {
      setNotice("that video would not open here, so it does not count as a take. add a different video — mp4 or mov.");
      return;
    }
    const run = () => {
      if (take) pushUndo("previous take replaced.");
      if (takeUrlRef.current) URL.revokeObjectURL(takeUrlRef.current);
      const url = URL.createObjectURL(file);
      takeUrlRef.current = url;
      const ext = file.name.split(".").pop()?.toLowerCase() || "mp4";
      const nextTake: Take = {
        url, blob: file, ext, durationSec: probe.durationSec,
        source: "uploaded", name: file.name,
        width: probe.width, height: probe.height,
      };
      setTake(nextTake);
      setTakeInvalid(false);
      setTakeLostNote("");
      persistTake(nextTake, false);
      setStamps(lines.map(() => null));
      setPreviewTime(0);
      setTapIndex(startLine);
      setTapIn(false);
      setMode("preview");
      setNotice(
        autocue
          ? "video in. the dep. words are already timed — pick live take or original song, check the sync, then send it to ident."
          : "video in. play it and tap lines in to time the words, then send the pack to ident.",
      );
    };
    if (take && !takeSaved)
      askConfirm(
        "replace the take?",
        "the current take has not been sent or saved yet, and its tapped timings go with it. you can undo straight after.",
        run,
      );
    else run();
  };

  // ---- ident pack ----
  // One line, both clocks: song time from dep. (or tapped time
  // plus the anchor), video time for the ident. overlay.
  const lineTimes = useCallback(
    (i: number): { songTime: number | null; videoTime: number | null } => {
      const dep = importedTimes[i];
      if (typeof dep === "number") return { songTime: dep, videoTime: dep - startAt };
      const tapped = stamps[i];
      if (typeof tapped === "number") return { songTime: tapped + startAt, videoTime: tapped };
      return { songTime: null, videoTime: null };
    },
    [importedTimes, stamps, startAt],
  );

  const buildLrc = useCallback((): { lrc: string; estimated: boolean; timed: number } => {
    const duration = take?.durationSec || lengthSec || 30;
    // .lrc times are video times, ready for the ident. overlay.
    // A line already under way when the clip starts is clamped
    // to 0:00 so ident. shows it from the first frame; lines
    // finished before the clip are left out.
    const all = lines
      .map((text, i) => ({ text, t: lineTimes(i).videoTime }))
      .filter((l): l is { text: string; t: number } => typeof l.t === "number")
      .sort((a, b) => a.t - b.t);
    const before = all.filter((l) => l.t < 0);
    const underWay = before[before.length - 1];
    const timedLines = [
      ...(underWay ? [{ text: underWay.text, t: 0 }] : []),
      ...all.filter((l) => l.t >= 0),
    ];
    const safeTitle = (title.trim() || "take").replace(/[[\]\r\n]/g, " ").trim() || "take";
    const head = `[ti:${safeTitle}]\n[by:take.]\n`;
    const safeLine = (text: string) => text.replace(/[[\]]/g, "");
    if (timedLines.length > 0) {
      return {
        lrc: head + timedLines.map((l) => `${lrcTime(l.t)}${safeLine(l.text)}`).join("\n") + "\n",
        estimated: false,
        timed: timedLines.length,
      };
    }
    if (lines.length === 0) return { lrc: head, estimated: false, timed: 0 };
    const step = duration / lines.length;
    return {
      lrc: head + lines.map((text, i) => `${lrcTime(i * step)}${safeLine(text)}`).join("\n") + "\n",
      estimated: true,
      timed: 0,
    };
  }, [lengthSec, lineTimes, lines, take, title]);


  // Only a real web link travels into the pack, handoff and
  // end card. Anything else stays in the box, flagged there,
  // instead of becoming a broken or unsafe link in ident.
  const releaseLinkOut = /^https?:\/\/\S+$/i.test(releaseLink.trim())
    ? releaseLink.trim()
    : "";
  const workedHook = worked && lines.includes(workedLine) ? workedLine : "";

  // ---- the little extras, built from the same fields ----
  const creditRows = useCallback((): [string, string][] => {
    const rows: [string, string][] = [];
    if (credits.writer.trim()) rows.push(["written by", credits.writer.trim()]);
    if (credits.producer.trim()) rows.push(["produced by", credits.producer.trim()]);
    if (credits.featured.trim()) rows.push(["featuring", credits.featured.trim()]);
    if (credits.release.trim()) rows.push(["release", credits.release.trim()]);
    return rows;
  }, [credits]);

  const buildCreditsText = useCallback((): string => {
    const name = title.trim() || "untitled";
    const rows = creditRows();
    return [
      name,
      ...(rows.length ? ["", ...rows.map(([k, v]) => `${k}: ${v}`)] : []),
      ...(releaseLinkOut ? ["", releaseLinkOut] : []),
      "",
      `words: ${fromDep ? `from dep.${depTitle ? ` (${depTitle})` : ""}` : "added in take."}`,
      `tempo: ${effectiveBpm} bpm`,
    ].join("\n") + "\n";
  }, [creditRows, depTitle, effectiveBpm, fromDep, releaseLinkOut, title]);

  const buildCaption = useCallback((): string => {
    const name = title.trim() || "untitled";
    const hook = workedHook || lines[startLine] || lines[0] || "";
    const rows = creditRows();
    return [
      ...(hook ? [`${hook}`, ""] : []),
      credits.release.trim() ? `${name} — ${credits.release.trim()}` : `${name}.`,
      ...(rows.length ? [rows.map(([k, v]) => `${k} ${v}`).join(". ") + "."] : []),
      ...(releaseLinkOut ? ["", releaseLinkOut] : []),
    ].join("\n");
  }, [creditRows, credits.release, lines, releaseLinkOut, startLine, title, workedHook]);

  const buildAltText = useCallback((): string => {
    const name = title.trim() || "the song";
    const hook = lines[startLine] || lines[0] || "";
    return `vertical video of the artist performing ${name} to camera${hook ? `, singing "${hook}"` : ""}.${lines.length ? " timed words appear on screen as captions." : ""}`;
  }, [lines, startLine, title]);

  // Burned captions for ident.: the timed words as .srt, video
  // times, so they land with the overlay on any social post.
  const buildSrt = useCallback((): string => {
    const all = lines
      .map((text, i) => ({ text, t: lineTimes(i).videoTime }))
      .filter((l): l is { text: string; t: number } => typeof l.t === "number")
      .sort((a, b) => a.t - b.t);
    const before = all.filter((l) => l.t < 0);
    const underWay = before[before.length - 1];
    const timed = [
      ...(underWay ? [{ text: underWay.text, t: 0 }] : []),
      ...all.filter((l) => l.t >= 0),
    ];
    const duration = take?.durationSec || lengthSec || 30;
    const step = lines.length ? duration / lines.length : 3;
    const rows = timed.length
      ? timed
      : lines.map((text, i) => ({ text, t: i * step }));
    return rows
      .map((l, i) => {
        const start = Math.max(0, l.t);
        const next = rows[i + 1];
        const end = next ? Math.max(start + 0.5, next.t) : start + Math.min(3, step || 3);
        return `${i + 1}\n${srtTime(start)} --> ${srtTime(end)}\n${l.text}\n`;
      })
      .join("\n");
  }, [lengthSec, lineTimes, lines, take]);

  const caption = captionText.trim() ? captionText : buildCaption();
  const alt = altText.trim() ? altText : buildAltText();

  const nudgeLabel = `${syncNudge > 0 ? "+" : ""}${syncNudge.toFixed(1)}s`;

  // The machine-readable handoff ident. (in stitch song.) reads
  // directly: sound choice, anchor, nudge and every line on
  // both clocks. No re-typing, no re-timing, sync automatic.
  const buildHandoff = useCallback((): string => {
    const { estimated } = buildLrc();
    return (
      JSON.stringify(
        {
          kind: "take-ident-handoff",
          version: 1,
          title: title.trim() || "untitled",
          wordsSource,
          soundChoice,
          tempoBpm: effectiveBpm,
          anchor: {
            videoTimeSec: 0,
            songTimeSec: Number(startAt.toFixed(3)),
            note: "0:00 of the video is this point in the song; the chosen sound starts here",
          },
          syncNudgeSec: Number(syncNudge.toFixed(3)),
          files: {
            takeVideo: take ? take.name : null,
            takeLengthSec:
              take && take.durationSec > 0 ? Number(take.durationSec.toFixed(3)) : null,
            instrumental: song ? song.name : null,
            originalSong: originalSong ? originalSong.name : null,
          },
          timingsEstimated: estimated,
          credits: {
            writer: credits.writer.trim() || null,
            producer: credits.producer.trim() || null,
            featured: credits.featured.trim() || null,
            release: credits.release.trim() || null,
          },
          releaseLink: releaseLinkOut || null,
          endCard: {
            text: title.trim() || "untitled",
            link: releaseLinkOut || null,
            note: "show on the end card in ident., inside the safe zones",
          },
          caption,
          altText: alt,
          captions: {
            burnIn: true,
            format: "srt",
            note: "burn the timed words in as captions, inside the safe zones for story, reel, feed or short",
          },
          worked: { thisOneWorked: worked, hookLine: workedHook || null },
          lines: lines.map((text, i) => {
            const { songTime, videoTime } = lineTimes(i);
            return {
              text,
              songTimeSec: songTime === null ? null : Number(songTime.toFixed(3)),
              videoTimeSec: videoTime === null ? null : Number(videoTime.toFixed(3)),
            };
          }),
        },
        null,
        2,
      ) + "\n"
    );
  }, [alt, buildLrc, caption, credits, effectiveBpm, lineTimes, lines, originalSong, releaseLinkOut, song, soundChoice, startAt, syncNudge, take, title, wordsSource, worked, workedHook]);

  const buildPack = useCallback((): string => {
    const { lrc, estimated, timed } = buildLrc();
    const name = title.trim() || "untitled";
    const live = soundChoice === "live";
    return [
      `ident pack — ${name}`,
      `made with take. ${new Date().toLocaleDateString("en-GB")}`,
      "",
      `take video: ${take ? take.name : "(save the video from take. first)"}`,
      `take length: ${take && take.durationSec > 0 ? fmt(take.durationSec) : "unknown"}`,
      `words: ${fromDep ? `from dep.${depTitle ? ` (${depTitle})` : ""}${wordsSource === "dep-edited" ? ", edited here — dep. itself is unchanged" : ""}` : "added in take."}`,
      `sound in ident.: ${live ? "the live take (mic vocal + instrumental)" : "the original song, with the recorded vocal — not the instrumental"}`,
      `instrumental: ${song ? song.name : "(add it in ident.)"}`,
      `original song: ${originalSong ? originalSong.name : "(add it in ident.)"}`,
      `sync anchor: ${fmt(startAt)} into the song = 0:00 of the video`,
      `sync nudge: ${nudgeLabel} (sound shifted against the picture; dep. timings untouched)`,
      `tempo: ${effectiveBpm} bpm`,
      "",
      "credits:",
      ...(creditRows().length
        ? creditRows().map(([k, v]) => `${k}: ${v}`)
        : ["(none added — the little extras in take. has the fields)"]),
      `release link: ${releaseLinkOut || "(none added)"}`,
      worked ? `this one worked: yes${workedHook ? ` — hook: ${workedHook}` : ""}. start the next batch from this hook.` : "this one worked: not marked.",
      "",
      "in ident.:",
      "1. open the song pack, or add the take video and the rest by hand.",
      live
        ? `2. keep the take audio, and lay the instrumental under it starting at ${fmt(startAt)}${syncNudge !== 0 ? `, shifted by the ${nudgeLabel} nudge` : ""}. it lines up with the video automatically.`
        : `2. mute the take audio, and lay the original song under the video starting at ${fmt(startAt)}${syncNudge !== 0 ? `, shifted by the ${nudgeLabel} nudge` : ""}. it lines up with the video automatically.`,
      "3. import the .lrc for timed words — its times are video times, already synced. or paste the words below.",
      "4. pick a layout and export 9:16. keep the words and the end card inside the safe zones — story, reel, feed or short.",
      `5. burn the timed words in as captions, and end on the end card${releaseLinkOut ? ` with the release link (${releaseLinkOut})` : ""}.`,
      "6. post it yourself with the caption and alt text below. no scheduler, no account.",
      "",
      "notes:",
      "- the words are not burned into the video. ident. lays them on clean, in time.",
      take?.source === "recorded"
        ? "- the take audio is mic only (headphones kept the song out of it), so either sound choice stays clean."
        : "- check the video audio before mixing anything under it in ident.",
      ...(editMismatch
        ? [
            `- the instrumental (${fmt(songDuration)}) and the original song (${fmt(originalDuration)}) are different lengths — they may be different edits. check the sync in ident. and nudge if it drifts.`,
          ]
        : []),
      estimated
        ? "- line timings in the .lrc are spread evenly — no lines were timed. nudge them in ident."
        : autocue
          ? `- ${timed} lines carry their dep. timings, converted to video times by the anchor. nothing was re-timed.`
          : `- ${timed} of ${lines.length} lines carry timings.`,
      "",
      "caption (edit it in take. under the little extras):",
      caption,
      "",
      "alt text:",
      alt,
      "",
      "credits sheet (prints clean on a4 from take.):",
      buildCreditsText().trimEnd(),
      "",
      "words:",
      lines.join("\n") || "(no words added)",
      "",
      "timed words (.lrc, video times):",
      lrc.trimEnd(),
      "",
      "ident handoff (.json):",
      buildHandoff().trimEnd(),
      "",
    ].join("\n");
  }, [
    alt,
    autocue,
    buildCreditsText,
    buildHandoff,
    buildLrc,
    caption,
    creditRows,
    depTitle,
    effectiveBpm,
    editMismatch,
    fromDep,
    lines,
    nudgeLabel,
    originalDuration,
    originalSong,
    releaseLinkOut,
    song,
    songDuration,
    soundChoice,
    startAt,
    syncNudge,
    take,
    title,
    wordsSource,
    worked,
    workedHook,
  ]);

  const saveTake = async () => {
    if (!take) return;
    const file = new File([take.blob], take.name, { type: take.blob.type || "video/mp4" });
    const shared = await shareFile(file, `${title.trim() || "take"} — take.`);
    if (shared === "shared") {
      persistTake(take, true);
      setNotice("shared. save it to files or photos, then open ident.");
      return;
    }
    if (shared === "cancelled") {
      setNotice("share cancelled. nothing sent.");
      return;
    }
    persistTake(take, true);
    downloadBlob(take.blob, take.name);
    setNotice("video downloading. on iphone it lands in files → downloads.");
  };

  const savePack = async (kind: "txt" | "lrc" | "json") => {
    const base = slugify(title);
    const content = kind === "txt" ? buildPack() : kind === "lrc" ? buildLrc().lrc : buildHandoff();
    const filename =
      kind === "txt" ? `${base}-ident-pack.txt` : kind === "lrc" ? `${base}.lrc` : `${base}-ident-handoff.json`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const file = new File([blob], filename, { type: "text/plain" });
    const shared = await shareFile(file, filename);
    if (shared === "shared") return;
    if (shared === "cancelled") {
      setNotice("share cancelled. nothing sent.");
      return;
    }
    downloadBlob(blob, filename);
    setNotice(`${filename} downloading. on iphone it lands in files → downloads.`);
  };

  const copyPack = async () => {
    try {
      await navigator.clipboard.writeText(buildPack());
      setNotice("ident pack copied. paste it wherever ident. or notes wants it.");
    } catch {
      setNotice("copy was blocked here. use save ident pack instead.");
    }
  };

  // One send: the video, the ident pack, the timed .lrc and
  // the handoff together. Saving the pieces separately stays
  // underneath for when a share sheet will not take them all.
  const sendToIdent = async () => {
    if (!take) return;
    const base = slugify(title);
    let songPack: { file: File; pack: Pack };
    try {
      songPack = await makeSongPack();
    } catch {
      setNotice("the song pack could not be made here. save the pieces separately below.");
      return;
    }
    const files = [
      new File([take.blob], take.name, { type: take.blob.type || "video/mp4" }),
      songPack.file,
      new File([buildPack()], `${base}-ident-pack.txt`, { type: "text/plain" }),
      new File([buildLrc().lrc], `${base}.lrc`, { type: "text/plain" }),
      new File([buildHandoff()], `${base}-ident-handoff.json`, { type: "application/json" }),
    ];
    const nav = navigator as Navigator & {
      canShare?: (data: { files: File[] }) => boolean;
      share?: (data: { files: File[]; title: string }) => Promise<void>;
    };
    const downloadAll = () => {
      for (const file of files) downloadBlob(file, file.name);
      persistTake(take, true);
      setNotice(
        "all five starting to download: video, song pack, ident pack, .lrc and handoff. if the browser only lets one land, the pieces are under send it to ident.",
      );
    };
    let canShare = false;
    try {
      canShare = !!nav.share && !!nav.canShare?.({ files });
    } catch {
      canShare = false;
    }
    if (canShare && nav.share) {
      try {
        await nav.share({ files, title: `${title.trim() || "take"} — for ident.` });
        persistTake(take, true);
        setNotice("the share sheet closed. if you saved it all to files, open ident. and open the song pack.");
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          setNotice("share cancelled. nothing sent — the pieces are under send it to ident.");
          return;
        }
        setNotice("share failed here, so all five pieces are starting to download instead: video, song pack, ident pack, .lrc and handoff.");
        for (const file of files) downloadBlob(file, file.name);
        persistTake(take, true);
        return;
      }
    }
    downloadAll();
  };


  // ---- the little extras: print, copy, whole-song pack ----
  const copyText = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(done);
    } catch {
      setNotice("copy was blocked here. long-press the text and copy it yourself.");
    }
  };

  // The sheet prints alone on a clean A4 page (print styles in
  // theme.css).
  const printCredits = () => {
    setExtrasOpen(true);
    window.setTimeout(() => window.print(), 60);
  };

  const shareCredits = async () => {
    const file = new File([buildCreditsText()], `${slugify(title)}-credits.txt`, { type: "text/plain" });
    const shared = await shareFile(file, `${title.trim() || "song"} — credits.`);
    if (shared === "shared") {
      setNotice("credits shared. save them to files, or print from there.");
      return;
    }
    if (shared === "cancelled") {
      setNotice("share cancelled. nothing sent.");
      return;
    }
    downloadBlob(new Blob([buildCreditsText()], { type: "text/plain;charset=utf-8" }), file.name);
    setNotice("credits downloading. on iphone it lands in files → downloads.");
  };

  const saveCaptions = async () => {
    if (lines.length === 0) {
      setNotice("no words yet, so no captions to save. add the words first.");
      return;
    }
    const filename = `${slugify(title)}-captions.srt`;
    const blob = new Blob([buildSrt()], { type: "text/plain;charset=utf-8" });
    const shared = await shareFile(new File([blob], filename, { type: "text/plain" }), filename);
    if (shared === "shared") return;
    if (shared === "cancelled") {
      setNotice("share cancelled. nothing sent.");
      return;
    }
    downloadBlob(blob, filename);
    setNotice(`${filename} downloading. ident. burns these in as captions.`);
  };

  // The whole song in one file, the shared song pack every tool
  // here opens: words, timings, credits, link, caption, alt text
  // and settings, with the audio and the take inside while they
  // fit. What doesn't fit is named, and said out loud.
  const buildSongPack = useCallback((): Record<string, unknown> => ({
        kind: "kept-set-song-pack",
        version: 1,
        title: title.trim(),
        bpm: effectiveBpm,
        startAt,
        lengthSec,
        soundChoice,
        syncNudge,
        wordsSource,
        depTitle,
        words: lines.map((text, i) => ({ text, time: importedTimes[i] ?? null, stamp: stamps[i] ?? null })),
        credits,
        releaseLink: releaseLink.trim(),
        caption: captionText,
        altText,
        startLine,
        wordSize,
        worked: { thisOneWorked: worked, hookLine: workedLine },
        files: {
          instrumental: song ? song.name : null,
          originalSong: originalSong ? originalSong.name : null,
          takeVideo: take ? take.name : null,
        },
        // what ident. reads: the anchor, the nudge, the sound and every line on both clocks
        ...(take ? { handoff: JSON.parse(buildHandoff()) as unknown } : {}),
      }),
  [altText, buildHandoff, captionText, credits, depTitle, effectiveBpm, importedTimes, lengthSec, lines, originalSong, releaseLink, song, soundChoice, stamps, startAt, startLine, syncNudge, take, title, wordSize, wordsSource, worked, workedLine]);

  const packFiles = useCallback(
    (withTake = true): Files => ({
      take: take && withTake ? { name: take.name, blob: take.blob, durationSec: take.durationSec } : null,
      song,
      original: originalSong,
    }),
    [originalSong, song, take],
  );
  const packStatus = take ? `a take filmed, ${fmt(take.durationSec)}` : lines.length ? "words in, no take yet" : "";
  // Made ahead of the tap: the iPhone share sheet only opens
  // straight off the tap itself.
  const packReadyRef = useRef<{ of: unknown; rev: number; file: File; pack: Pack } | null>(null);
  const makeSongPack = useCallback(async (): Promise<{ file: File; pack: Pack }> => {
    const rev = baseRevRef.current;
    const ready = packReadyRef.current;
    if (ready && ready.of === buildSongPack && ready.rev === rev) return ready;
    const pack = await makePack(buildSongPack(), packFiles(), packStatus);
    const made = { of: buildSongPack, rev, pack, file: StitchSpine.toFile(pack) };
    packReadyRef.current = made;
    setTakeInPack(!!pack.assets.find((a) => a.id === TAKE)?.embedded);
    return made;
  }, [buildSongPack, packFiles, packStatus]);
  useEffect(() => {
    if (!hydrated || !take || busy) return;
    const id = window.setTimeout(() => void makeSongPack().catch(() => {}), 700);
    return () => window.clearTimeout(id);
  }, [busy, hydrated, makeSongPack, take]);

  const leftOut = (pack: Pack) => {
    const out = pack.assets.filter((a) => !a.embedded).map((a) => a.name || a.kind);
    return out.length ? ` not inside it: ${out.join(", ")}. send ${out.length > 1 ? "them" : "it"} too.` : "";
  };

  const saveSongPack = async () => {
    let made: { file: File; pack: Pack };
    try {
      made = await makeSongPack();
    } catch {
      setNotice("the song pack could not be made here. nothing has changed.");
      return;
    }
    const sent = await StitchSpine.send(made.file);
    setNotice(`${sent.say}${sent.how === "cancelled" || sent.how === "failed" ? "" : leftOut(made.pack)}`);
  };

  // ---- a song pack in: from draft., dep., ident. or take. ----
  // Shown first, with what would change. Nothing here moves
  // until it is chosen, and what was here is kept, so it can
  // be put back. Answers false when the text is no pack at all.
  const useAudio = async (file: File | null, which: "song" | "original") => {
    if (!file) return false;
    const probe = await probeMedia(file, "audio");
    if (!probe) return false;
    const next = { name: file.name, url: URL.createObjectURL(file), blob: file, packed: true };
    if (which === "song") {
      setSongInvalid(false);
      setSongDuration(probe.durationSec);
      setSong(next);
    } else {
      setOriginalDuration(probe.durationSec);
      setOriginalSong(next);
    }
    return true;
  };

  const hasWork =
    !!take || !!song || lyricsText.trim() !== "" || stamps.some((t) => t !== null) ||
    credits.writer.trim() !== "" || captionText.trim() !== "";

  const openPack = async (raw: string, original: File | null = null, demo = false): Promise<boolean> => {
    if (!isPackText(raw)) return false;
    const got = await StitchSpine.read(raw);
    if (!got.ok || !got.pack) {
      setNotice(`that song pack would not open. ${got.errors.slice(0, 2).join(" ")} nothing has changed.`);
      return true;
    }
    const pack = got.pack;
    const flat = StitchSpine.toTake(pack);
    const filmed = !!pack.extensions.take;
    const was = await base();
    let current: Pack | null = null;
    try {
      if (hasWork) current = await makePack(buildSongPack(), packFiles(), packStatus);
    } catch {
      setNotice("what is here now could not be copied first, so nothing was changed.");
      return true;
    }
    const same = !!was && was.song.id === pack.song.id;
    // the demo on a blank page is one tap. over your own work it asks, like any pack
    const picked = demo && !hasWork ? { id: "use", ticks: {} } : await StitchSpine.look(current, pack, {
      title: `${pack.song.title || "untitled"}.`,
      lead: same ? ["you have this one here already."] : [],
      warn: [
        ...got.warnings,
        ...(take ? ["the take here goes when this song comes in. you can put it back straight after."] : []),
      ],
      have: [...(same && song ? [StitchSpine.mainAsset(pack)?.id ?? ""] : []), ...(original ? [ORIGINAL] : [])],
      choices: [{ id: "use", label: hasWork ? "use this one instead." : "use this song.", go: true }],
      close: "not now.",
    });
    if (!picked) {
      setNotice("left as it was.");
      return true;
    }
    if (current) {
      try {
        await StitchSpine.store.keep("take", title.trim() || "untitled", {
          pack: current, base: was, takeSaved,
          take: take ? { blob: take.blob, name: take.name, ext: take.ext, durationSec: take.durationSec, source: take.source, width: take.width, height: take.height } : null,
        });
        setKept(true);
      } catch {
        setNotice("this device could not keep what is here now, so nothing was changed. free up some space first.");
        return true;
      }
    }
    await bringIn(pack, flat, { filmed, same, original });
    return true;
  };

  // the demo song: the same one in every tool, opened like any song pack
  const isDemo = title === StitchSpine.DEMO && !!song && song.name.startsWith(StitchSpine.DEMO);
  const tryDemo = async () => {
    try {
      await openPack(await (await StitchSpine.demo()).text(), null, true);
    } catch {
      setNotice("the demo song could not be fetched. try again with a signal.");
    }
  };
  const clearDemo = () => {
    pushUndo("demo song taken away.");
    audioRef.current?.pause();
    setSong(null);
    setSongDuration(0);
    setTitle("");
    setLyricsText("");
    setStamps([]);
    setStartAt(0);
    setWordsSource("none");
    setCredits({ writer: "", producer: "", featured: "", release: "" });
    void setBase(null);
    setNotice("the demo song is gone. add your own.");
  };

  const bringIn = async (
    pack: Pack,
    flat: Record<string, unknown>,
    o: { filmed: boolean; same: boolean; original: File | null; take?: Take | null; back?: boolean },
  ) => {
    const words = parseDepWords(JSON.stringify(flat));
    const tempo = typeof flat.bpm === "number" ? flat.bpm : 0;
    const dep: DepWords = words ?? {
      title: pack.song.title, bpm: tempo >= 40 && tempo <= 220 ? Math.round(tempo) : null, text: "", times: [],
      credits: (flat.credits as Partial<Credits>) ?? {}, releaseLink: String(flat.releaseLink ?? ""),
    };
    pushUndo("song replaced.");
    if (o.filmed) await doRestoreSongPack(dep, flat, true);
    else {
      dropTake();
      applyDepWords(dep, true, false, true);
      setCaptionText(typeof flat.caption === "string" ? flat.caption : "");
      setAltText(typeof flat.altText === "string" ? flat.altText : "");
      setSyncNudge(0);
      setWorked(false);
      setWorkedLine("");
      if (!o.same) {
        const c = dep.credits;
        setCredits({ writer: c.writer ?? "", producer: c.producer ?? "", featured: c.featured ?? "", release: c.release ?? "" });
        setReleaseLink(dep.releaseLink);
      }
      if (dep.text) setWordsSource("dep");
    }
    const inst = StitchSpine.mainAsset(pack);
    const missing: string[] = [];
    if (!(await useAudio(fileOf(inst), "song")) && !(o.same && song)) {
      setSong(null);
      setSongDuration(0);
      missing.push("the instrumental");
    }
    const full = pack.assets.find((a) => a.id === ORIGINAL);
    if (!(await useAudio(o.original ?? fileOf(full), "original")) && !(o.same && originalSong)) {
      setOriginalSong(null);
      setOriginalDuration(0);
      if (full) missing.push("the original song");
    } else if (o.original) setOriginalSong((x) => (x ? { ...x, packed: false } : x));
    const filmedAsset = pack.assets.find((a) => a.id === TAKE);
    const video = fileOf(filmedAsset);
    const probe = video && !o.take ? await probeMedia(video, "video") : null;
    const back: Take | null =
      o.take ??
      (video && probe
        ? {
            url: URL.createObjectURL(video), blob: video, ext: video.name.split(".").pop()?.toLowerCase() || "mp4",
            durationSec: probe.durationSec || Number(filmedAsset?.durationSec) || 0, source: "recorded", name: video.name,
            width: probe.width, height: probe.height,
          }
        : null);
    if (back) {
      takeUrlRef.current = back.url;
      setTake(back);
      setTakeInvalid(false);
      setTakeLostNote("");
      persistTake(back, true);
      setMode("preview");
    } else if (filmedAsset) missing.push("the take video");
    let kept = true;
    await keepBase(pack).catch(() => (kept = false));
    setNotice(
      `${o.back ? "the one before is back." : `"${pack.song.title || "untitled"}" is in.`}${missing.length ? ` not in the pack: ${missing.join(", ")}. add ${missing.length > 1 ? "them" : "it"} from your files.` : ""}${kept ? "" : " this device could not keep the pack, so save one before you close this."}`,
    );
  };

  // A pack opened over work keeps the work: this swaps it back.
  const putBack = async () => {
    const last = (await StitchSpine.store.prevs("take")).sort((a, b) => b.at - a.at)[0];
    if (!last) {
      setKept(false);
      return;
    }
    const d = last.data as { pack: Pack; base: Pack | null; take: Omit<Take, "url"> | null; takeSaved: boolean };
    const run = async () => {
      const t = d.take ? { ...d.take, url: URL.createObjectURL(d.take.blob) } : null;
      await bringIn(d.pack, StitchSpine.toTake(d.pack), { filmed: true, same: false, original: null, take: t, back: true });
      if (t) persistTake(t, d.takeSaved);
      await keepBase(d.base ?? d.pack).catch(() => {});
      await StitchSpine.store.drop(last.k);
      setKept((await StitchSpine.store.prevs("take")).length > 0);
    };
    if (hasWork)
      askConfirm(`put back "${last.name}"?`, "it replaces the song, words, timings and take here. you can undo straight after.", () => void run());
    else await run();
  };

  // On opening: the last pack's audio is still on this phone,
  // so it is ready without adding it again. And a song dep.
  // sent you here with is shown first, like any pack.
  useEffect(() => {
    if (!hydrated) return;
    void (async () => {
      setKept((await StitchSpine.store.prevs("take").catch(() => [])).length > 0);
      const asked = await songAsked().catch(() => null);
      const was = await base();
      if (was) {
        await useAudio(fileOf(StitchSpine.mainAsset(was)), "song");
        await useAudio(fileOf(was.assets.find((a) => a.id === ORIGINAL)), "original");
      }
      if (!asked) return;
      if ("say" in asked) setNotice(asked.say);
      else setAskedPack(asked);
    })();
  }, [hydrated]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!askedPack) return;
    setAskedPack(null);
    void openPack(askedPack.raw, askedPack.original);
  }, [askedPack]); // eslint-disable-line react-hooks/exhaustive-deps

  // ident. on this same phone can pick the take up without a
  // file. It shows the pack first there and asks. Never needed:
  // the song pack does the same from any phone.
  const openInIdent = async () => {
    if (!take) return;
    try {
      const { pack } = await makeSongPack();
      await idbTake("put", { pack: StitchSpine.contract.serialise(StitchSpine.slim(pack, (a) => a.id === TAKE)), video: take.blob, name: take.name, at: Date.now() }, "for-ident");
      persistTake(take, true);
      location.href = "/ident/#from=take";
    } catch {
      setNotice("this phone could not hand it over. send it to ident. as files instead.");
    }
  };

  const restoreSongPack = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > PACK_FILE_MAX) {
      setNotice("that file is too big to be a song pack. pick a song pack saved from take.");
      return;
    }
    let raw: string;
    try {
      raw = await file.text();
    } catch {
      setNotice("that file would not open here. pick a song pack saved from take.");
      return;
    }
    if (await openPack(raw)) return;
    const dep = parseDepWords(raw);
    if (!dep) {
      setNotice("no song found in that pack. pick a song pack saved from take.");
      return;
    }
    let extra: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
        extra = parsed as Record<string, unknown>;
    } catch {
      // dep. words alone still restore below
    }
    if (hasWork) {
      askConfirm(
        "restore this song pack?",
        "it replaces the song, words, timings and take here. you can undo straight after.",
        () => void doRestoreSongPack(dep, extra),
      );
      return;
    }
    await doRestoreSongPack(dep, extra);
  };

  // the picture itself stays reachable until undo is done with it
  const dropTake = () => {
    takeUrlRef.current = null;
    setTake(null);
    persistTake(null, false);
    setMode("setup");
  };

  const doRestoreSongPack = async (dep: DepWords, extra: Record<string, unknown>, quiet = false) => {
    if (!quiet) pushUndo("song restored.");
    applyDepWords(dep, true, false, true);
    // A restore replaces the song, it does not merge with the
    // last one: fields the pack carries empty stay empty, and
    // the previous take never sends under the restored song.
    const str = (v: unknown) => (typeof v === "string" ? v : null);
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    if (str(extra.title) !== null) setTitle(str(extra.title) ?? "");
    if (
      extra.wordsSource === "dep" ||
      extra.wordsSource === "dep-edited" ||
      extra.wordsSource === "own"
    )
      setWordsSource(extra.wordsSource);
    if (str(extra.depTitle) !== null) setDepTitle(str(extra.depTitle) ?? "");
    const packBpm = num(extra.bpm);
    if (packBpm !== null && packBpm > 0)
      setBpm(Math.min(220, Math.max(40, Math.round(packBpm))));
    if (typeof extra.lengthSec === "number" && LENGTHS.includes(extra.lengthSec))
      setLengthSec(extra.lengthSec);
    if (extra.credits && typeof extra.credits === "object") {
      const c = extra.credits as Record<string, unknown>;
      setCredits({
        writer: str(c.writer) ?? "",
        producer: str(c.producer) ?? "",
        featured: str(c.featured) ?? "",
        release: str(c.release) ?? "",
      });
    }
    if (str(extra.releaseLink) !== null) setReleaseLink(str(extra.releaseLink) ?? "");
    if (str(extra.caption) !== null) setCaptionText(str(extra.caption) ?? "");
    if (str(extra.altText) !== null) setAltText(str(extra.altText) ?? "");
    const packStart = num(extra.startAt);
    if (packStart !== null) setStartAt(Math.min(86400, Math.max(0, packStart)));
    const packLine = num(extra.startLine);
    if (packLine !== null)
      setStartLine(
        Math.min(Math.max(0, Math.floor(packLine)), Math.max(dep.times.length - 1, 0)),
      );
    if (extra.wordSize === "m" || extra.wordSize === "l" || extra.wordSize === "xl")
      setWordSize(extra.wordSize);
    const packNudge = num(extra.syncNudge);
    if (packNudge !== null) setSyncNudge(Math.min(5, Math.max(-5, packNudge)));
    if (extra.soundChoice === "live" || extra.soundChoice === "original")
      setSoundChoice(extra.soundChoice);
    const w = extra.worked as { thisOneWorked?: unknown; hookLine?: unknown } | undefined;
    if (w) {
      setWorked(w.thisOneWorked === true);
      setWorkedLine(typeof w.hookLine === "string" ? w.hookLine : "");
    }
    previewVideoRef.current?.pause();
    audioRef.current?.pause();
    originalAudioRef.current?.pause();
    setSongPlaying(false);
    setOriginalPlaying(false);
    setPreviewPlaying(false);
    setTapIn(false);
    const packWords = Array.isArray(extra.words) ? extra.words : [];
    setStamps(
      packWords.slice(0, 1000).map((w) => {
        const stamp =
          w && typeof w === "object" ? (w as Record<string, unknown>).stamp : null;
        return typeof stamp === "number" && Number.isFinite(stamp) && stamp >= 0
          ? stamp
          : null;
      }),
    );
    dropTake();
    if (!quiet) setNotice("song restored, tapped timings included. add the instrumental again — audio never travels in the pack.");
  };

  // ---- preview with the chosen sound, synced automatically ----
  // Live take: the video's own mic audio plus the instrumental
  // from the anchor. Original song: video muted, the full mix
  // from the anchor. The nudge shifts the sound only.
  const previewAudio = useCallback((): HTMLAudioElement | null => {
    if (soundChoice === "original") return originalSong ? originalAudioRef.current : null;
    return song ? audioRef.current : null;
  }, [originalSong, song, soundChoice]);

  const syncPreviewAudio = useCallback(
    (play: boolean) => {
      const video = previewVideoRef.current;
      const audio = previewAudio();
      const other = soundChoice === "original" ? audioRef.current : originalAudioRef.current;
      other?.pause();
      if (!video) return;
      video.muted = soundChoice === "original" && !!originalSong;
      if (!audio) return;
      audio.volume = soundChoice === "live" ? 0.75 : 1;
      audio.currentTime = Math.max(0, startAt + video.currentTime + syncNudge);
      if (play) void audio.play().catch(() => {});
      else audio.pause();
    },
    [originalSong, previewAudio, soundChoice, startAt, syncNudge],
  );

  const togglePreview = () => {
    const video = previewVideoRef.current;
    if (!video) return;
    if (video.paused) {
      void video
        .play()
        .then(() => syncPreviewAudio(true))
        .catch(() => {});
    } else {
      video.pause();
      audioRef.current?.pause();
      originalAudioRef.current?.pause();
    }
  };

  // Keep the chosen sound locked to the picture while it plays.
  useEffect(() => {
    if (mode !== "preview" || !previewPlaying) return;
    const id = window.setInterval(() => {
      const video = previewVideoRef.current;
      const audio = previewAudio();
      if (!video || !audio || audio.paused) return;
      const target = Math.max(0, startAt + video.currentTime + syncNudge);
      if (Math.abs(audio.currentTime - target) > 0.3) audio.currentTime = target;
    }, 250);
    return () => window.clearInterval(id);
  }, [mode, previewAudio, previewPlaying, startAt, syncNudge]);

  // Switching sound or nudging mid-play re-syncs straight away.
  useEffect(() => {
    if (mode === "preview" && previewPlaying) syncPreviewAudio(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soundChoice, syncNudge]);

  // ---- what the overlay shows ----
  const previewLine = useMemo(() => {
    if (tapIn) return tapIndex;
    let idx: number | null = null;
    let upcoming: number | null = null;
    for (let i = 0; i < lines.length; i++) {
      const t = lineTimes(i).videoTime;
      if (typeof t !== "number") continue;
      if (t <= previewTime) idx = i;
      else if (upcoming === null) upcoming = i;
    }
    return idx ?? upcoming ?? startLine;
  }, [lineTimes, lines.length, previewTime, startLine, tapIn, tapIndex]);

  const overlayIndex = mode === "preview" ? previewLine : mode === "setup" ? startLine : currentLine;
  const overlayLine = lines[overlayIndex];
  const overlayNext = lines[overlayIndex + 1];
  const songTimeNow =
    mode === "recording" ? startAt + elapsed : mode === "preview" ? startAt + previewTime : startAt;
  const firstLineIn =
    firstTimedAt !== null && songTimeNow < firstTimedAt && overlayIndex === importedTimes.indexOf(firstTimedAt)
      ? Math.ceil(firstTimedAt - songTimeNow)
      : null;

  const changeStartAt = (value: number) => {
    const next = Math.max(0, value);
    setStartAt(next);
    if (hasImportedTimes) setStartLine(lineAtSongTime(next));
  };
  const wordClass = wordSize === "xl" ? "text-5xl" : wordSize === "l" ? "text-4xl" : "text-3xl";
  const wordClassLg =
    wordSize === "xl" ? "lg:text-5xl" : wordSize === "l" ? "lg:text-4xl" : "lg:text-3xl";

  const chip = (active: boolean) =>
    `min-h-11 px-4 text-base lowercase border ${
      active
        ? "bg-[var(--strong)] text-[var(--on-strong)] border-[var(--strong)]"
        : "bg-transparent text-[var(--text)] border-[var(--border)]"
    }`;
  const bigButton =
    "min-h-14 px-5 text-lg lowercase border border-[var(--strong)] bg-[var(--surface)] text-[var(--text)] active:bg-[var(--strong)] active:text-[var(--on-strong)]";
  const brickButton =
    "min-h-14 px-5 text-lg lowercase border border-[var(--brick)] bg-[var(--brick)] text-[var(--paper)] active:opacity-80";
  // Section primaries are ink. Brick is kept for the one
  // primary action in the thumb bar, chosen by readiness.
  const inkButton =
    "min-h-14 px-5 text-lg lowercase border border-[var(--strong)] bg-[var(--strong)] text-[var(--on-strong)] active:opacity-80";
  const quietButton = "min-h-11 px-2 text-base lowercase underline underline-offset-4";

  const readySong = !!song && !songInvalid;
  const readyWords = lines.length > 0;
  const readyCamera = cameraOn;
  const allReady = readySong && readyWords && readyCamera;

  const scrollToId = (id: string) => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  const stepChip = (done: boolean, current: boolean) =>
    `min-h-11 flex-1 px-2 text-base lowercase border ${
      done
        ? "bg-[var(--strong)] text-[var(--on-strong)] border-[var(--strong)]"
        : current
          ? "border-[var(--strong)] text-[var(--text)]"
          : "border-[var(--border)] text-[var(--dim)]"
    }`;

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      {song && (
        <audio
          ref={audioRef}
          src={song.url}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              setSongInvalid(false);
              setSongDuration(d);
              setStartAt((prev) => Math.min(prev, d));
            } else {
              setSongDuration(0);
            }
          }}
          onError={() => {
            setSongInvalid(true);
            setNotice("that instrumental would not open here, so it does not count as ready. try another file — mp3, m4a or wav.");
          }}
          onEnded={() => {
            setSongPlaying(false);
            if (mode === "recording") stopTake();
            else if (mode === "preview") previewVideoRef.current?.pause();
          }}
        />
      )}
      {!song && <audio ref={audioRef} preload="metadata" className="hidden" />}
      {originalSong ? (
        <audio
          ref={originalAudioRef}
          src={originalSong.url}
          preload="metadata"
          className="hidden"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            setOriginalDuration(Number.isFinite(d) && d > 0 ? d : 0);
          }}
          onError={() =>
            setNotice("that original song would not open here. try another file — mp3, m4a or wav.")
          }
          onEnded={() => {
            setOriginalPlaying(false);
            if (mode === "preview") previewVideoRef.current?.pause();
          }}
        />
      ) : (
        <audio ref={originalAudioRef} preload="metadata" className="hidden" />
      )}

      <main className="mx-auto w-full max-w-6xl px-4 pb-44 pt-4 sm:px-6 lg:grid lg:grid-cols-[minmax(0,460px)_1fr] lg:gap-10 lg:pb-24">
        {/* contents on phones so the sticky mini stage can stick
            within the whole page, not just this column */}
        <div className="contents lg:sticky lg:top-4 lg:block lg:self-start">
          <div className="flex items-baseline justify-between gap-3 pb-3">
            <p className="text-2xl lowercase">take.</p>
            <p className="text-sm lowercase text-[var(--dim)]">film it. ident. finishes it.</p>
          </div>
          {(storeError || takeStoreError || takeLostNote) && (
            <div role="alert" className="mb-3 border border-[var(--brick)] px-4 py-3">
              {[storeError, takeStoreError, takeLostNote].filter(Boolean).map((msg) => (
                <p key={msg} className="text-base lowercase leading-snug">{msg}</p>
              ))}
            </div>
          )}

          {/* what the stage gives up as it shrinks is left as space under it,
              so the page under your thumb never jumps */}
          <div className={`sticky top-0 z-30 bg-[var(--bg)] pb-2 pt-1 lg:static lg:!mb-0 lg:pb-0 lg:pt-0 ${miniStage ? "mb-[calc(min(52dvh,min(100%,430px)*16/9)-10rem)]" : ""}`}>
          {/* step chips */}
          {mode === "preview" ? (
            <div className="mx-auto flex w-full max-w-[430px] gap-2 pb-2" role="navigation" aria-label="Take steps">
              <button type="button" className={stepChip(false, true)} onClick={() => scrollToId("take-sound")}>
                1. sound.
              </button>
              <button type="button" className={stepChip(autocue, false)} onClick={() => scrollToId("take-timing")}>
                2. words.{autocue ? " ✓" : ""}
              </button>
              <button type="button" className={stepChip(false, false)} onClick={() => scrollToId("take-send")}>
                3. send.
              </button>
            </div>
          ) : (
            <div className="mx-auto flex w-full max-w-[430px] gap-2 pb-2" role="navigation" aria-label="Film steps">
              <button type="button" className={stepChip(readySong, !readySong)} onClick={() => scrollToId("take-song")}>
                1. song.{readySong ? " ✓" : ""}
              </button>
              <button
                type="button"
                className={stepChip(readyWords, readySong && !readyWords)}
                onClick={() => scrollToId("take-words-sec")}
              >
                2. words.{readyWords ? " ✓" : ""}
              </button>
              <button
                type="button"
                className={stepChip(readyCamera, readySong && readyWords && !readyCamera)}
                onClick={() => scrollToId("take-film")}
              >
                3. film.{readyCamera ? " ✓" : ""}
              </button>
            </div>
          )}

          {/* the stage: full at the top, mini once you scroll */}
          <div
            className={`relative mx-auto w-full max-w-[430px] overflow-hidden bg-[var(--ink)] transition-[height] duration-200 ${
              miniStage
                ? "h-40 lg:aspect-[9/16] lg:h-auto lg:max-h-[72dvh]"
                : "aspect-[9/16] max-h-[52dvh] lg:max-h-[72dvh]"
            }`}
          >
            {mode === "preview" && take ? (
              <video
                ref={previewVideoRef}
                src={take.url}
                playsInline
                className="h-full w-full object-cover"
                onTimeUpdate={(e) => setPreviewTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  if (v.videoWidth > 0) setTakeInvalid(false);
                  setTake((prev) =>
                    prev
                      ? {
                          ...prev,
                          durationSec:
                            Number.isFinite(v.duration) && v.duration > 0
                              ? v.duration
                              : prev.durationSec,
                          width: v.videoWidth || prev.width,
                          height: v.videoHeight || prev.height,
                        }
                      : prev,
                  );
                }}
                onError={() => {
                  setTakeInvalid(true);
                  setNotice(
                    "that video would not play here, so it cannot be sent. retake it, or add a different video — mp4 or mov.",
                  );
                }}
                onPlay={() => setPreviewPlaying(true)}
                onPause={() => {
                  setPreviewPlaying(false);
                  audioRef.current?.pause();
                  originalAudioRef.current?.pause();
                }}
                onEnded={() => {
                  setPreviewPlaying(false);
                  audioRef.current?.pause();
                  originalAudioRef.current?.pause();
                }}
              />
            ) : cameraOn ? (
              <video
                ref={cameraVideoRef}
                muted
                playsInline
                autoPlay
                className="h-full w-full object-cover"
                style={facing === "user" ? { transform: "scaleX(-1)" } : undefined}
              />
            ) : (
              <div
                className={`flex h-full flex-col items-center justify-center gap-3 px-8 text-center ${
                  miniStage ? "pt-12 lg:pt-28" : "pt-28"
                }`}
              >
                {!miniStage && (
                  <p className="text-3xl lowercase leading-tight text-[var(--paper)]">
                    prop the phone up.
                    <br />
                    headphones in.
                  </p>
                )}
                <label className="cursor-pointer text-base lowercase text-[var(--paper)] underline underline-offset-4">
                  or add a video you already filmed.
                  <input
                    type="file"
                    accept="video/*"
                    className="sr-only"
                    aria-label="Add a video you already filmed"
                    onChange={(e) => { void onVideoFile(e.target.files?.[0]); e.currentTarget.value = ""; }}
                  />
                </label>
                {!hasWork && (
                  <button type="button" className="min-h-11 text-base lowercase text-[var(--paper)] underline underline-offset-4" onClick={() => void tryDemo()}>
                    or try the demo song.
                  </button>
                )}
              </div>
            )}

            {/* readiness, in the stage: song, words, camera.
                each row taps through to its step. */}
            {mode === "setup" ? (
              <div className="absolute inset-x-0 top-0 bg-[color-mix(in_srgb,var(--ink)_82%,transparent)] text-[var(--paper)]">
                {miniStage ? (
                  <div className="flex lg:hidden">
                    {(
                      [
                        ["song.", readySong, () => scrollToId("take-song")],
                        ["words.", readyWords, () => scrollToId("take-words-sec")],
                        [
                          "camera.",
                          readyCamera,
                          () => (cameraOn ? scrollToId("take-film") : void startCamera(facing)),
                        ],
                      ] as [string, boolean, () => void][]
                    ).map(([label, done, go]) => (
                      <button
                        key={label}
                        type="button"
                        aria-label={`${label} ${done ? "ready" : "not ready"}`}
                        className="min-h-11 flex-1 px-2 text-base lowercase"
                        onClick={go}
                      >
                        {done ? "✓ " : "○ "}
                        {label}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className={miniStage ? "hidden lg:block" : ""}>
                  {(
                    [
                      [
                        "song.",
                        readySong,
                        song ? `${song.name} · from ${fmt(startAt)}` : "add instrumental.",
                        () => scrollToId("take-song"),
                      ],
                      [
                        "words.",
                        readyWords,
                        readyWords
                          ? `${lines.length} lines${autocue ? " · autocue from dep." : ""}`
                          : "add words.",
                        () => scrollToId("take-words-sec"),
                      ],
                      [
                        "camera.",
                        readyCamera,
                        cameraOn
                          ? `${facing === "user" ? "front" : "back"} camera on.`
                          : "turn camera on.",
                        () => (cameraOn ? scrollToId("take-film") : void startCamera(facing)),
                      ],
                    ] as [string, boolean, string, () => void][]
                  ).map(([label, done, detail, go]) => (
                    <button
                      key={label}
                      type="button"
                      aria-label={`${label} ${done ? "ready" : "not ready"}: ${detail}`}
                      className="flex min-h-11 w-full items-baseline gap-2 px-4 py-1.5 text-left lowercase"
                      onClick={go}
                    >
                      <span aria-hidden="true" className="w-5 shrink-0">
                        {done ? "✓" : "○"}
                      </span>
                      <span className="w-20 shrink-0 text-lg">{label}</span>
                      <span className="min-w-0 flex-1 truncate text-base opacity-80">{detail}</span>
                      <span aria-hidden="true" className="opacity-60">
                        ›
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-4 py-3 text-[var(--paper)]">
                {mode === "recording" ? (
                  <span className="flex items-center gap-2 text-lg lowercase">
                    <span className="take-rec-dot inline-block h-3.5 w-3.5 bg-[var(--brick)]" />
                    {fmt(elapsed)}
                    {lengthSec > 0 ? ` / ${fmt(lengthSec)}` : ` / ${fmt(MAX_RECORD_SEC)} max`}
                  </span>
                ) : mode === "preview" && take ? (
                  <span className="text-lg lowercase">
                    {fmt(previewTime)} / {fmt(take.durationSec)}
                  </span>
                ) : (
                  <span className="text-lg lowercase">counting in.</span>
                )}
                {lines.length > 0 && (
                  <span className="text-base lowercase opacity-80">
                    {autocue ? "autocue · dep. · " : ""}
                    line {Math.min(overlayIndex + 1, lines.length)} of {lines.length}
                  </span>
                )}
              </div>
            )}

            {mode === "countin" && (
              <div className="absolute inset-0 flex items-center justify-center bg-[color-mix(in_srgb,var(--ink)_55%,transparent)]">
                <span className="text-[9rem] leading-none text-[var(--paper)]">{count}</span>
              </div>
            )}

            {/* words overlay */}
            {(cameraOn || mode === "preview") && (
              <div
                className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[var(--ink)] via-[color-mix(in_srgb,var(--ink)_72%,transparent)] to-transparent px-5 ${
                  miniStage ? "pb-3 pt-8 lg:pb-6 lg:pt-16" : "pb-6 pt-16"
                }`}
              >
                {overlayLine ? (
                  <>
                    <p
                      className={`lowercase leading-[1.08] text-[var(--paper)] ${
                        miniStage ? `truncate text-2xl ${wordClassLg}` : wordClass
                      }`}
                    >
                      {overlayLine}
                    </p>
                    {firstLineIn !== null ? (
                      <p className="mt-2 text-xl lowercase leading-snug text-[color-mix(in_srgb,var(--paper)_62%,transparent)]">
                        first line in {firstLineIn}s.
                      </p>
                    ) : (
                      overlayNext && (
                        <p
                          className={`mt-2 text-xl lowercase leading-snug text-[color-mix(in_srgb,var(--paper)_62%,transparent)] ${
                            miniStage ? "hidden lg:block" : ""
                          }`}
                        >
                          {overlayNext}
                        </p>
                      )
                    )}
                  </>
                ) : (
                  !miniStage && (
                    <p className="text-2xl lowercase leading-tight text-[var(--paper)]">
                      {title.trim() ? title.trim().toLowerCase() : "add your words below."}
                    </p>
                  )
                )}
              </div>
            )}
          </div>

          <div className="mx-auto flex w-full max-w-[430px] items-center justify-between gap-2 pt-2">
            <button
              type="button"
              className={`${chip(false)} px-3 disabled:opacity-40`}
              onClick={() => void flipCamera()}
              disabled={mode !== "setup"}
            >
              {facing === "user" ? "back camera." : "front camera."}
            </button>
            <div className="flex items-center gap-2" role="group" aria-label="Word size">
              <span className="text-sm lowercase text-[var(--dim)]">words</span>
              {(["m", "l", "xl"] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-label={`Word size ${size}`}
                  aria-pressed={wordSize === size}
                  className={`${chip(wordSize === size)} px-3`}
                  onClick={() => setWordSize(size)}
                >
                  {size}.
                </button>
              ))}
            </div>
          </div>
          {(cameraNote || micNote || framingNote) && (
            <p role="status" className="mx-auto w-full max-w-[430px] pt-2 text-base lowercase leading-snug">
              {cameraNote || micNote || framingNote}
            </p>
          )}
          </div>
        </div>

        {/* controls column */}
        <div className="pt-4 lg:pt-14">
          {mode === "preview" && take ? (
            <section aria-label="Your take">
              <h2 className="text-3xl lowercase">that&apos;s the take.</h2>
              <p className="pt-2 text-base lowercase leading-snug text-[var(--dim)]">
                {take.source === "recorded"
                  ? "clean video, mic only. ident. lays the sound and words on top, in time."
                  : autocue
                    ? "words already timed. pick the sound, check the sync, send it."
                    : "tap the lines in, then send it."}
              </p>
              {take.width && take.height && Math.abs(take.width / take.height - 9 / 16) / (9 / 16) > 0.12 ? (
                <p className="pt-2 text-base lowercase leading-snug">
                  this video is not 9:16, so ident. will crop the sides. keep the action centred.
                </p>
              ) : null}
              <p className="pt-2 text-base lowercase leading-snug text-[var(--dim)]">
                {take.name} · {(take.blob.size / 1_000_000).toFixed(1)}mb
                {takeSaved ? " · sent or saved." : " · kept on this phone until you send it."}
              </p>
              {takeInvalid && (
                <p role="alert" className="pt-2 text-base lowercase leading-snug">
                  this video will not play here, so send is off. retake it, or add a different video.
                </p>
              )}
              {take.durationSec > 0 && (
                <div className="pt-4">
                  <label className="block text-base lowercase" htmlFor="take-scrub">
                    scrub the take. {fmt(previewTime)} / {fmt(take.durationSec)}
                  </label>
                  <input
                    id="take-scrub"
                    type="range"
                    min={0}
                    max={take.durationSec}
                    step={0.1}
                    value={Math.min(previewTime, take.durationSec)}
                    aria-valuetext={`${fmt(previewTime)} of ${fmt(take.durationSec)}`}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      const video = previewVideoRef.current;
                      if (video) video.currentTime = v;
                      setPreviewTime(v);
                      syncPreviewAudio(previewPlaying);
                    }}
                    className="w-full accent-[var(--brick)]"
                  />
                </div>
              )}

              <h3 id="take-sound" className="scroll-mt-80 pt-8 text-2xl lowercase lg:scroll-mt-4">
                1. the sound in ident.
              </h3>
              <div className="flex flex-wrap gap-2 pt-3" role="group" aria-label="Sound in ident">
                <button
                  type="button"
                  aria-pressed={soundChoice === "live"}
                  className={chip(soundChoice === "live")}
                  onClick={() => setSoundChoice("live")}
                >
                  live take.
                </button>
                <button
                  type="button"
                  aria-pressed={soundChoice === "original"}
                  className={chip(soundChoice === "original")}
                  onClick={() => setSoundChoice("original")}
                >
                  original song.
                </button>
              </div>
              <p className="pt-2 text-base lowercase leading-snug text-[var(--dim)]">
                {soundChoice === "live"
                  ? `your live vocal, with the instrumental${song ? ` (${song.name})` : ""} laid under it in ident. from ${fmt(startAt)}.`
                  : `the original song with the recorded vocal${originalSong ? ` (${originalSong.name})` : ""}, from ${fmt(startAt)} — not the instrumental. the take audio is muted in ident.`}
              </p>
              {soundChoice === "original" && (
                <div className="flex flex-wrap items-center gap-2 pt-3">
                  <label className={`${bigButton} inline-flex cursor-pointer items-center`}>
                    {originalSong ? "change original song." : "add original song."}
                    <input
                      type="file"
                      accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg"
                      className="sr-only"
                      aria-label="Add original song with the recorded vocal"
                      onChange={(e) => { void onOriginalFile(e.target.files?.[0]); e.currentTarget.value = ""; }}
                    />
                  </label>
                  {originalSong && (
                    <button type="button" className={bigButton} onClick={() => void toggleOriginalPreview()}>
                      {originalPlaying ? "stop original." : `hear original from ${fmt(startAt)}.`}
                    </button>
                  )}
                </div>
              )}
              {originalSong && soundChoice === "original" && (
                <p className="pt-2 text-base lowercase">
                  {originalSong.name} · {fmt(originalDuration)}
                </p>
              )}
              {editMismatch && (
                <p className="pt-2 text-base lowercase leading-snug">
                  careful: the instrumental is {fmt(songDuration)} and the original song is{" "}
                  {fmt(originalDuration)}. different lengths can mean different edits — play it through
                  and nudge the sync if it drifts.
                </p>
              )}
              <p className="pt-3 text-base lowercase leading-snug">
                synced automatically: 0:00 of the video is {fmt(startAt)} in the song
                {autocue ? ", and the dep. words land on their lines" : ""}. nudge: {nudgeLabel}.
              </p>
              <div className="flex flex-wrap gap-2 pt-2" role="group" aria-label="Sync nudge">
                {[-0.5, -0.1, 0.1, 0.5].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    className={chip(false)}
                    aria-label={`Nudge the sound ${delta > 0 ? "later" : "earlier"} by ${Math.abs(delta)} seconds`}
                    onClick={() =>
                      setSyncNudge((v) => Math.round(Math.min(5, Math.max(-5, v + delta)) * 10) / 10)
                    }
                  >
                    {delta > 0 ? `+${delta}s` : `${delta}s`}
                  </button>
                ))}
                {syncNudge !== 0 && (
                  <button type="button" className={chip(false)} onClick={() => setSyncNudge(0)}>
                    no nudge.
                  </button>
                )}
              </div>
              <p className="pt-2 text-base lowercase leading-snug text-[var(--dim)]">
                nudge shifts sound against picture in ident. only.
              </p>

              <div className="flex flex-wrap gap-2 pt-5">
                <button type="button" className={inkButton} onClick={togglePreview}>
                  {previewPlaying ? "pause." : "play take."}
                </button>
                <button
                  type="button"
                  className={bigButton}
                  onClick={() => {
                    previewVideoRef.current?.pause();
                    audioRef.current?.pause();
                    originalAudioRef.current?.pause();
                    setMode("setup");
                    setTapIn(false);
                  }}
                >
                  retake.
                </button>
              </div>

              <h3 id="take-timing" className="scroll-mt-80 pt-8 text-2xl lowercase lg:scroll-mt-4">
                {hasImportedTimes ? "2. the words, already timed." : "2. time the words."}
              </h3>
              <p className="pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                {lines.length === 0
                  ? "no words yet. the pack still works without them."
                  : hasImportedTimes
                    ? autocue
                      ? "dep. timings, converted to video times. play it and watch them land."
                      : "timings from your file, converted to video times. play it and watch them land."
                    : tapIn
                      ? "play the take. tap next line as each line starts."
                      : "tapped lines are timed. play it back, or tap them in again."}
              </p>
              {lines.length > 0 && hasImportedTimes && !fromDep && (
                <div className="flex flex-wrap gap-2 pt-3">
                  <button
                    type="button"
                    className={chip(false)}
                    onClick={() => {
                      pushUndo("timings dropped.");
                      setImportedTimes([]);
                      setStamps([]);
                      setNotice("file timings dropped. tap the lines in against the take instead.");
                    }}
                  >
                    drop timings, tap them in.
                  </button>
                </div>
              )}
              {lines.length > 0 && !hasImportedTimes && (
                <div className="flex flex-wrap gap-2 pt-3">
                  <button
                    type="button"
                    className={chip(tapIn)}
                    onClick={() => {
                      setTapIn((v) => !v);
                      setTapIndex(startLine);
                      const video = previewVideoRef.current;
                      if (video && !tapIn) {
                        video.currentTime = 0;
                        void video.play().then(() => syncPreviewAudio(true)).catch(() => {});
                      }
                    }}
                  >
                    {tapIn ? "done tapping." : "tap lines in."}
                  </button>
                  <button
                    type="button"
                    className={chip(false)}
                    onClick={() => {
                      pushUndo("timings cleared.");
                      setStamps(lines.map(() => null));
                      setTapIndex(startLine);
                      setNotice("timings cleared. tap them in again, or the pack spreads them evenly.");
                    }}
                  >
                    clear timings.
                  </button>
                </div>
              )}

              {lines.length > 0 && (
                <ol className="pt-4">
                  {lines.map((line, i) => {
                    const { songTime, videoTime } = lineTimes(i);
                    return (
                      <li
                        key={`${i}-${line}`}
                        className={`flex items-baseline gap-3 px-2 py-1.5 text-lg lowercase leading-snug ${
                          i === previewLine ? "bg-[var(--strong)] text-[var(--on-strong)]" : ""
                        }`}
                      >
                        <span className="w-24 shrink-0 text-sm opacity-70">
                          {typeof videoTime === "number"
                            ? `${fmt(Math.max(0, videoTime))} in clip`
                            : "—"}
                          {typeof songTime === "number" ? ` · ${fmt(songTime)} song` : ""}
                        </span>
                        <span>{line}</span>
                      </li>
                    );
                  })}
                </ol>
              )}

              <h3 id="take-send" className="scroll-mt-80 pt-8 text-2xl lowercase lg:scroll-mt-4">
                3. send it to ident.
              </h3>
              <p className="pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                one send: video, song pack, ident pack, timed .lrc and handoff together.
              </p>
              <button type="button" disabled={takeInvalid} className={`${inkButton} mt-3 w-full disabled:opacity-40 sm:w-auto`} onClick={() => void sendToIdent()}>
                send to ident.
              </button>
              <details className="pt-3">
                <summary className="cursor-pointer text-base lowercase underline underline-offset-4">
                  save the pieces separately.
                </summary>
                <div className="flex flex-wrap gap-2 pt-3">
                  <button type="button" className={bigButton} onClick={() => void saveTake()}>
                    share / save video.
                  </button>
                  <button type="button" className={bigButton} onClick={() => void savePack("txt")}>
                    save ident pack.
                  </button>
                  <button type="button" className={bigButton} onClick={() => void savePack("lrc")}>
                    save .lrc.
                  </button>
                  <button type="button" className={bigButton} onClick={() => void savePack("json")}>
                    save ident handoff.
                  </button>
                  <button type="button" className={bigButton} onClick={() => void copyPack()}>
                    copy pack.
                  </button>
                  <button type="button" className={bigButton} onClick={() => void saveSongPack()}>
                    save song pack.
                  </button>
                  <button type="button" disabled={takeInvalid} className={`${bigButton} disabled:opacity-40`} onClick={() => void openInIdent()}>
                    open it in ident. on this phone.
                  </button>
                </div>
              </details>
              <ol className="list-decimal space-y-1 pl-6 pt-4 text-base lowercase leading-snug">
                <li>send it, save to files.</li>
                <li>
                  in ident., open the song pack.{" "}
                  {takeInPack ? "the take is inside it." : "the take is too big to go inside, so choose the video when it asks."}
                </li>
                <li>
                  the words, {soundChoice === "live" ? "your live vocal with the instrumental under it" : "the original song"}, the
                  start point {fmt(startAt)}{syncNudge !== 0 ? ` and the ${nudgeLabel} nudge` : ""} land by themselves. pick a layout. export 9:16.
                </li>
              </ol>
            </section>
          ) : (
            <>
              <section id="take-song" aria-label="Song" className="scroll-mt-80 lg:scroll-mt-4">
                <h2 className="text-3xl lowercase">1. the song.</h2>
                <label className="block pt-4 text-base lowercase" htmlFor="take-title">
                  song title.
                </label>
                <input
                  id="take-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="stay home"
                  className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-xl lowercase outline-none focus:border-[var(--strong)]"
                />
                <div className="flex flex-wrap items-center gap-2 pt-4">
                  <label className={`${song ? bigButton : inkButton} inline-flex cursor-pointer items-center`}>
                    {song ? "change instrumental." : "add instrumental."}
                    <input
                      type="file"
                      accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg"
                      className="sr-only"
                      aria-label="Add instrumental"
                      onChange={(e) => { void onSongFile(e.target.files?.[0]); e.currentTarget.value = ""; }}
                    />
                  </label>
                  {song && (
                    <button type="button" className={bigButton} onClick={() => void toggleSongPreview()}>
                      {songPlaying ? "stop song." : `hear from ${fmt(startAt)}.`}
                    </button>
                  )}
                </div>
                {isDemo && (
                  <p className="pt-3 text-base lowercase">
                    this is the demo song, not yours.{" "}
                    <button type="button" className="min-h-11 underline underline-offset-4" onClick={clearDemo}>
                      take it away.
                    </button>
                  </p>
                )}
                {song ? (
                  <>
                    <p className="pt-3 text-base lowercase">
                      {song.name} · {fmt(songDuration)}
                    </p>
                    <label className="block pt-4 text-base lowercase" htmlFor="take-start">
                      start the take at {fmt(startAt)} into the song.
                    </label>
                    <input
                      id="take-start"
                      type="range"
                      min={0}
                      max={Math.max(songDuration, 0)}
                      step={0.1}
                      value={Math.min(startAt, songDuration || startAt)}
                      aria-valuetext={`${fmt(startAt)} into the song`}
                      onChange={(e) => changeStartAt(Number(e.target.value))}
                      className="w-full accent-[var(--brick)]"
                    />
                    <div className="flex gap-2 pt-1">
                      {[-5, -1, 1, 5].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          className={chip(false)}
                          aria-label={`Move start point ${delta > 0 ? "forward" : "back"} ${Math.abs(delta)} seconds`}
                          onClick={() =>
                            changeStartAt(
                              Math.min(Math.max(startAt + delta, 0), songDuration || startAt + delta),
                            )
                          }
                        >
                          {delta > 0 ? `+${delta}s` : `${delta}s`}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="pt-3 text-base lowercase leading-snug text-[var(--dim)]">
                    plays in your headphones while you film. the mic hears only you.
                  </p>
                )}
              </section>

              <section id="take-words-sec" aria-label="Words" className="scroll-mt-80 pt-10 lg:scroll-mt-4">
                <h2 className="text-3xl lowercase">2. the words.</h2>

                <div className="mt-4 border border-[var(--strong)] p-4">
                  <p className="text-xl lowercase">words from dep.</p>
                  {fromDep ? (
                    <p className="pt-1 text-base lowercase leading-snug">
                      {depTitle ? `${depTitle} — ` : ""}
                      {lines.length} lines, {timedCount} timed
                      {wordsSource === "dep-edited" ? ", edited here. dep. itself is unchanged" : ""}.{" "}
                      {autocue
                        ? "autocue while you film, in ident. in time."
                        : "no timings — tap next line while you film."}
                    </p>
                  ) : (
                    <p className="pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                      pull them in with their timings. autocue while you film, in ident. in time.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-3">
                    <label className={`${inkButton} inline-flex cursor-pointer items-center`}>
                      {fromDep ? "open the song pack again." : "open a song pack."}
                      <input
                        type="file"
                        accept=".json,.lrc,.txt,application/json,text/plain"
                        className="sr-only"
                        aria-label="Open a song pack from draft. or dep., or a timed .lrc file"
                        onChange={(e) => { void onDepFile(e.target.files?.[0]); e.currentTarget.value = ""; }}
                      />
                    </label>
                    <button type="button" className={quietButton} onClick={() => void pasteDepWords()}>
                      paste dep. words.
                    </button>
                    {kept && (
                      <button type="button" className={quietButton} onClick={() => void putBack()}>
                        put back the last one.
                      </button>
                    )}
                    {fromDep && (
                      <button
                        type="button"
                        className={quietButton}
                        onClick={() => {
                          setWordsSource("own");
                          setDepTitle("");
                          setImportedTimes([]);
                          setNotice(
                            "dep. timings dropped. the words stay as your own — tap next line while you film to time them.",
                          );
                        }}
                      >
                        keep words, drop dep. timings.
                      </button>
                    )}
                  </div>
                </div>

                <details className="pt-4">
                  <summary className="cursor-pointer text-base lowercase underline underline-offset-4">
                    {fromDep ? "edit the words." : "or your own words."}
                  </summary>
                  <p className="pt-3 text-base lowercase leading-snug text-[var(--dim)]">
                    {fromDep
                      ? "editing here does not change dep. timings stay with their lines."
                      : "one line per line. tap next line as each starts, or import a timed .lrc."}
                  </p>
                <label className="sr-only" htmlFor="take-words">
                  Lyrics, one line per line
                </label>
                <textarea
                  id="take-words"
                  value={lyricsText}
                  onChange={(e) => editLyrics(e.target.value)}
                  rows={7}
                  placeholder={"paste the verse here.\none line per line."}
                  className="mt-3 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-xl lowercase leading-snug outline-none focus:border-[var(--strong)]"
                />
                <div className="flex flex-wrap gap-2 pt-3">
                  <button type="button" className={bigButton} onClick={() => void pasteWords()}>
                    paste words.
                  </button>
                  <label className={`${bigButton} inline-flex cursor-pointer items-center`}>
                    import .txt / .lrc.
                    <input
                      type="file"
                      accept=".txt,.lrc,text/plain"
                      className="sr-only"
                      aria-label="Import words from a text or lrc file"
                      onChange={(e) => { void onWordsFile(e.target.files?.[0]); e.currentTarget.value = ""; }}
                    />
                  </label>
                  {hasImportedTimes && !fromDep && (
                    <span className="inline-flex items-center text-base lowercase text-[var(--dim)]">
                      timed words loaded.
                    </span>
                  )}
                </div>
                </details>
                {lines.length > 0 && (
                  <>
                    <p className="pt-5 text-base lowercase text-[var(--dim)]">
                      tap a line to start the take from there.
                      {hasImportedTimes ? " times are song times." : ""}
                    </p>
                    <ol className="pt-2">
                      {lines.map((line, i) => (
                        <li key={`${i}-${line}`}>
                          <button
                            type="button"
                            aria-label={`Start from line ${i + 1}: ${line}`}
                            onClick={() => {
                              setStartLine(i);
                              const t = importedTimes[i];
                              if (typeof t === "number") setStartAt(Math.max(0, t - 2));
                            }}
                            className={`flex w-full items-baseline gap-3 px-2 py-2 text-left text-xl lowercase leading-snug ${
                              i === startLine
                                ? "bg-[var(--strong)] text-[var(--on-strong)]"
                                : i < startLine
                                  ? "text-[var(--dim)]"
                                  : ""
                            }`}
                          >
                            <span className="w-8 shrink-0 text-sm opacity-70">{i + 1}</span>
                            <span>{line}</span>
                            {typeof importedTimes[i] === "number" && (
                              <span className="ml-auto shrink-0 text-sm opacity-70">
                                {fmt(importedTimes[i] as number)}
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ol>
                    {typeof importedTimes[startLine] === "number" && (
                      <button
                        type="button"
                        className={`${bigButton} mt-3`}
                        onClick={() => {
                          const t = importedTimes[startLine] as number;
                          setStartAt(Math.max(0, t - 2));
                          setNotice(
                            `song start set to ${fmt(Math.max(0, t - 2))}, two seconds before that line. the autocue and ident. sync from there.`,
                          );
                        }}
                      >
                        start song 2s before this line.
                      </button>
                    )}
                  </>
                )}
              </section>

              <section id="take-film" aria-label="Film" className="scroll-mt-80 pt-10 lg:scroll-mt-4">
                <h2 className="text-3xl lowercase">3. film it.</h2>
                <p className="pt-2 text-base lowercase leading-snug text-[var(--dim)]">
                  headphones in. four-count at {effectiveBpm} bpm, then song and camera start together.
                  {hasImportedTimes ? " words run as autocue; next line. jumps it by hand." : ""}
                </p>
                <div className="flex flex-wrap items-end gap-4 pt-5">
                  <div>
                    <label className="block text-base lowercase" htmlFor="take-bpm">
                      tempo for the count-in.
                    </label>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        id="take-bpm"
                        type="number"
                        inputMode="numeric"
                        min={40}
                        max={220}
                        value={bpm === 0 ? "" : bpm}
                        onChange={(e) => setBpm(Number(e.target.value))}
                        onBlur={() => setBpm(effectiveBpm)}
                        className="w-24 border border-[var(--border)] bg-transparent px-3 py-2 text-xl outline-none focus:border-[var(--strong)]"
                      />
                      <span className="text-base lowercase text-[var(--dim)]">bpm.</span>
                    </div>
                  </div>
                  <div>
                    <p className="text-base lowercase">take length.</p>
                    <div className="flex flex-wrap gap-2 pt-1" role="group" aria-label="Take length">
                      {LENGTHS.map((len) => (
                        <button
                          key={len}
                          type="button"
                          className={chip(lengthSec === len)}
                          onClick={() => setLengthSec(len)}
                        >
                          {len === 0 ? "until i stop." : `${len}s.`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                {lengthSec === 0 && (
                  <p className="pt-2 text-base lowercase leading-snug text-[var(--dim)]">
                    until i stop. stops itself at 3:00 — about 180mb by then — so the file stays shareable.
                  </p>
                )}
                {!allReady && (
                  <button type="button" className={`${quietButton} mt-3`} onClick={() => void startTake()}>
                    film anyway.
                  </button>
                )}
                <p className="pt-2 text-base lowercase leading-snug text-[var(--dim)]">
                  camera playing up?{" "}
                  <label className="cursor-pointer text-[var(--text)] underline underline-offset-4">
                    add a video you already filmed.
                    <input
                      type="file"
                      accept="video/*"
                      className="sr-only"
                      aria-label="Add a video you already filmed"
                      onChange={(e) => { void onVideoFile(e.target.files?.[0]); e.currentTarget.value = ""; }}
                    />
                  </label>
                </p>
              </section>
            </>
          )}


          {mode === "preview" && take && (
          <section aria-label="The little extras" className="pt-10">
            <details
              open={extrasOpen}
              onToggle={(e) => setExtrasOpen(e.currentTarget.open)}
              className="border border-[var(--border)]"
            >
              <summary className="cursor-pointer px-4 py-4 text-2xl lowercase">
                the little extras.
                <span className="block pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                  credits, release link, caption, print.
                </span>
              </summary>
              <div className="px-4 pb-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      ["writer", "written by."],
                      ["producer", "produced by."],
                      ["featured", "featuring."],
                      ["release", "release."],
                    ] as [keyof Credits, string][]
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-base lowercase" htmlFor={`take-credit-${key}`}>
                        {label}
                      </label>
                      <input
                        id={`take-credit-${key}`}
                        value={credits[key]}
                        onChange={(e) => setCredits((prev) => ({ ...prev, [key]: e.target.value }))}
                        placeholder={key === "release" ? "single. out 2 february." : ""}
                        className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-2.5 text-lg outline-none focus:border-[var(--strong)]"
                      />
                    </div>
                  ))}
                </div>
                <label className="block pt-4 text-base lowercase" htmlFor="take-release-link">
                  release link.
                </label>
                <input
                  id="take-release-link"
                  type="url"
                  inputMode="url"
                  value={releaseLink}
                  onChange={(e) => setReleaseLink(e.target.value)}
                  placeholder="https://…"
                  className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-2.5 text-lg outline-none focus:border-[var(--strong)]"
                />
                <p className="pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                  {releaseLink.trim() && !releaseLinkOut
                    ? "that link will not travel — it needs to start https://"
                    : "for the end card and the caption."}
                </p>

                <div className="credits-sheet mt-6 border border-[var(--strong)] p-5">
                  <p className="text-3xl lowercase leading-tight">{title.trim() || "untitled."}</p>
                  {creditRows().length > 0 ? (
                    <dl className="pt-4">
                      {creditRows().map(([k, v]) => (
                        <div key={k} className="flex flex-wrap gap-x-3 py-1 text-lg lowercase">
                          <dt className="text-[var(--dim)]">{k}:</dt>
                          <dd>{v}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="pt-3 text-base lowercase text-[var(--dim)]">
                      add the credits above and they print here.
                    </p>
                  )}
                  {releaseLinkOut && (
                    <p className="break-all pt-4 text-base lowercase">{releaseLinkOut}</p>
                  )}
                  <p className="pt-4 text-sm lowercase text-[var(--dim)]">
                    words {fromDep ? "from dep." : "added in take."} · {effectiveBpm} bpm.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 pt-3">
                  <button type="button" className={bigButton} onClick={printCredits}>
                    print credits.
                  </button>
                  <button type="button" className={bigButton} onClick={() => void shareCredits()}>
                    share credits.
                  </button>
                  <button
                    type="button"
                    className={bigButton}
                    onClick={() => void copyText(buildCreditsText(), "credits copied. paste them anywhere.")}
                  >
                    copy credits.
                  </button>
                </div>
                <p className="pt-2 text-base lowercase leading-snug text-[var(--dim)]">
                  prints alone on a4. share to files to print from there.
                </p>

                <label className="block pt-6 text-base lowercase" htmlFor="take-caption">
                  caption.
                </label>
                <textarea
                  id="take-caption"
                  value={captionText}
                  onChange={(e) => setCaptionText(e.target.value)}
                  rows={5}
                  placeholder={buildCaption()}
                  className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-lg lowercase leading-snug outline-none focus:border-[var(--strong)]"
                />
                <div className="flex flex-wrap gap-2 pt-2">
                  <button type="button" className={bigButton} onClick={() => setCaptionText(buildCaption())}>
                    make caption.
                  </button>
                  <button
                    type="button"
                    className={bigButton}
                    onClick={() => void copyText(caption, "caption copied. paste it into the post.")}
                  >
                    copy caption.
                  </button>
                </div>

                <label className="block pt-6 text-base lowercase" htmlFor="take-alt">
                  alt text.
                </label>
                <textarea
                  id="take-alt"
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  rows={3}
                  placeholder={buildAltText()}
                  className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-lg lowercase leading-snug outline-none focus:border-[var(--strong)]"
                />
                <div className="flex flex-wrap gap-2 pt-2">
                  <button type="button" className={bigButton} onClick={() => setAltText(buildAltText())}>
                    make alt text.
                  </button>
                  <button
                    type="button"
                    className={bigButton}
                    onClick={() => void copyText(alt, "alt text copied. paste it where the post asks for it.")}
                  >
                    copy alt text.
                  </button>
                  <button type="button" className={bigButton} onClick={() => void saveCaptions()}>
                    save captions (.srt).
                  </button>
                </div>
                <p className="pt-2 text-base lowercase leading-snug text-[var(--dim)]">
                  ident. burns the timed words in as captions.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-6">
                  <button
                    type="button"
                    aria-pressed={worked}
                    className={chip(worked)}
                    onClick={() => {
                      const next = !worked;
                      setWorked(next);
                      if (next) setWorkedLine(lines[startLine] || lines[0] || "");
                      setNotice(
                        next
                          ? "marked. the next batch starts from this hook."
                          : "unmarked.",
                      );
                    }}
                  >
                    {worked ? "this one worked. ✓" : "this one worked."}
                  </button>
                  {worked && workedHook && (
                    <p className="text-base lowercase leading-snug">hook: {workedHook}</p>
                  )}
                </div>

                <p className="pt-6 text-xl lowercase">the whole song, in one file.</p>
                <p className="pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                  words, timings, credits, settings, and the audio and take while they fit in 20 mb. it says so when one does not.
                </p>
                <div className="flex flex-wrap gap-2 pt-3">
                  <button type="button" className={bigButton} onClick={() => void saveSongPack()}>
                    save song pack.
                  </button>
                  <label className={`${bigButton} inline-flex cursor-pointer items-center`}>
                    restore song pack.
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="sr-only"
                      aria-label="Restore a song pack"
                      onChange={(e) => { void restoreSongPack(e.target.files?.[0]); e.currentTarget.value = ""; }}
                    />
                  </label>
                </div>
              </div>
            </details>
          </section>
          )}

        </div>
      </main>

      {/* confirm / undo: replacing work asks first, and the
          old state stays one tap away after */}
      {(pendingConfirm || undoLabel) && (
        <div className="fixed inset-x-0 bottom-0 z-50 pb-safe">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div
              role="alertdialog"
              aria-label={pendingConfirm ? pendingConfirm.label : undoLabel}
              className="mb-24 border border-[var(--strong)] bg-[var(--bg)] px-4 py-3"
            >
              {pendingConfirm ? (
                <>
                  <p className="text-xl lowercase">{pendingConfirm.label}</p>
                  <p className="pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                    {pendingConfirm.detail}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-3">
                    <button
                      type="button"
                      className={inkButton}
                      onClick={() => {
                        const run = pendingRunRef.current;
                        pendingRunRef.current = null;
                        setPendingConfirm(null);
                        run?.();
                      }}
                    >
                      yes, replace it.
                    </button>
                    <button
                      type="button"
                      className={bigButton}
                      onClick={() => {
                        pendingRunRef.current = null;
                        setPendingConfirm(null);
                        setNotice("kept as it was. nothing replaced.");
                      }}
                    >
                      keep what i have.
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="flex-1 text-base lowercase">{undoLabel}</p>
                  <button type="button" className={inkButton} onClick={undo}>
                    undo.
                  </button>
                  <button
                    type="button"
                    className={bigButton}
                    onClick={() => {
                      undoSnapshotRef.current = null;
                      setUndoLabel("");
                    }}
                  >
                    keep it.
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* toast: feedback, above the thumb bar, wherever you are */}
      {notice && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 pb-safe">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-auto mb-24 flex items-start gap-3 border border-[var(--strong)] bg-[var(--strong)] px-4 py-3 text-[var(--on-strong)]"
            >
              <p className="flex-1 text-base lowercase leading-snug">{notice}</p>
              <button
                type="button"
                aria-label="Dismiss"
                className="min-h-11 shrink-0 px-2 text-lg lowercase"
                onClick={() => setNotice("")}
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}

      {/* thumb bar */}
      <div className="fixed inset-x-0 bottom-0 border-t border-[var(--border)] bg-[var(--bg)] pb-safe">
        <div className="mx-auto flex w-full max-w-6xl items-stretch gap-2 px-4 py-3 sm:px-6">
          {mode === "setup" && (
            <>
              {!readySong ? (
                <label
                  className={`${brickButton} flex flex-1 cursor-pointer items-center justify-center text-center text-2xl`}
                >
                  add instrumental.
                  <input
                    type="file"
                    accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg"
                    className="sr-only"
                    aria-label="Add instrumental"
                    onChange={(e) => { void onSongFile(e.target.files?.[0]); e.currentTarget.value = ""; }}
                  />
                </label>
              ) : !readyWords ? (
                <button
                  type="button"
                  className={`${brickButton} flex-1 text-2xl`}
                  onClick={() => scrollToId("take-words-sec")}
                >
                  add words.
                </button>
              ) : !readyCamera ? (
                <button
                  type="button"
                  className={`${brickButton} flex-1 text-2xl`}
                  onClick={() => void startCamera(facing)}
                >
                  turn camera on.
                </button>
              ) : (
                <button
                  type="button"
                  className={`${brickButton} flex-1 text-2xl`}
                  onClick={() => void startTake()}
                >
                  record take.
                </button>
              )}
              {take && (
                <button type="button" className={bigButton} onClick={() => setMode("preview")}>
                  last take.
                </button>
              )}
            </>
          )}
          {mode === "countin" && (
            <>
              <p className="flex flex-1 items-center text-2xl lowercase">counting in… {count}</p>
              <button type="button" className={bigButton} onClick={cancelCountIn}>
                cancel.
              </button>
            </>
          )}
          {mode === "recording" && (
            <>
              <button type="button" className={bigButton} onClick={prevLine} aria-label="Previous line">
                ← line.
              </button>
              <button type="button" className={`${bigButton} flex-1 text-2xl`} onClick={nextLine}>
                next line.
              </button>
              <button type="button" data-live className={`${brickButton} text-2xl`} onClick={stopTake}>
                stop.
              </button>
            </>
          )}
          {mode === "preview" && (
            <>
              {tapIn && lines.length > 0 ? (
                <>
                  <button type="button" className={bigButton} onClick={prevLine} aria-label="Previous line">
                    ← line.
                  </button>
                  <button type="button" className={`${brickButton} flex-1 text-2xl`} onClick={nextLine}>
                    next line.
                  </button>
                </>
              ) : (
                <button type="button" disabled={takeInvalid} className={`${brickButton} flex-1 text-2xl disabled:opacity-40`} onClick={() => void sendToIdent()}>
                  send to ident.
                </button>
              )}
              <button
                type="button"
                className={bigButton}
                onClick={() => {
                  setMode("setup");
                  setTapIn(false);
                }}
              >
                retake.
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
