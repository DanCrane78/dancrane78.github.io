import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SafeAreaTopScrim } from "./safeArea";
// take. in dep.: the shared song is dep.'s own song record on this device
import { depInstrumental, depSong, depSongs, identOriginal, markSong, saveCredits, sendTake, wordsOf, type DepSong } from "./keep";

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
// The little extras stay tucked away below the filming flow:
// credits and the release link carried once into the ident.
// pack, the caption and the handoff, a credits sheet that
// prints clean on A4, editable caption and alt text, burned
// captions from the timed words, a "this one worked." mark,
// and a whole-song pack file to save and restore. Generic
// social media throughout — story, reel, feed or short —
// never one platform only. No scheduler, no accounts.
//
// In kept set. the dep. words, timings, tempo and song files come
// straight from the shared song record. This prototype cannot
// reach dep. (a different site), so here the same words arrive
// as a dep. song file or a paste — the autocue, the sound choice
// and the automatic sync after that are the real behaviour.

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
}

const STORE_KEY = "take-v1";
// take. in dep.: the words as they were before a pull from dep., to put back
const BEFORE_KEY = "take-v1-before";
interface PrevWords {
  title: string;
  lyricsText: string;
  importedTimes: (number | null)[];
  wordsSource: WordsSource;
  depTitle: string;
  depSong: string;
  bpm: number;
  startAt: number;
}
const LENGTHS = [15, 30, 45, 60, 0]; // 0 = until you stop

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
// kept set. might hand over ({ title, bpm, lines: [{ text,
// time }] }, lyrics as a string, sections of lines, and so on).
// In kept set. this file step disappears: the shared song record
// is read directly.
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

// take. in dep.: a pull from the song record, waiting for a yes
interface Pull {
  dep: DepWords;
  songId: string;
  sameSong: boolean;
  inst: File | null;
  orig: File | null;
  changes: string[];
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
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function shareFile(file: File, title: string): Promise<boolean> {
  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
    share?: (data: { files: File[]; title: string }) => Promise<void>;
  };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title });
      return true;
    } catch {
      return false; // user cancelled or share failed; caller falls back
    }
  }
  return false;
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

  const [song, setSong] = useState<{ name: string; url: string } | null>(null);
  const [songDuration, setSongDuration] = useState(0);
  const [songPlaying, setSongPlaying] = useState(false);
  // The original song: the full mix with the recorded vocal.
  // Ident. can use this instead of the live take.
  const [originalSong, setOriginalSong] = useState<{ name: string; url: string } | null>(null);
  const [originalDuration, setOriginalDuration] = useState(0);
  const [originalPlaying, setOriginalPlaying] = useState(false);
  const [soundChoice, setSoundChoice] = useState<SoundChoice>("live");
  // Shifts the chosen sound against the picture in ident. only.
  // It never rewrites the dep. line timings.
  const [syncNudge, setSyncNudge] = useState(0);

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraNote, setCameraNote] = useState("");
  const [micNote, setMicNote] = useState("");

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
  // take. in dep.: the dep. songs on this device, the one the words
  // came from, a pull waiting for a yes, and the words before it.
  const [restored, setRestored] = useState(false);
  const [depList, setDepList] = useState<DepSong[]>([]);
  const [depPick, setDepPick] = useState("");
  const [depSongId, setDepSongId] = useState("");
  const [pendingPull, setPendingPull] = useState<Pull | null>(null);
  const [beforePull, setBeforePull] = useState<PrevWords | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(BEFORE_KEY) || "null") as PrevWords | null;
    } catch {
      return null;
    }
  });
  const [sending, setSending] = useState(false);
  const songFileRef = useRef<File | null>(null);
  const originalFileRef = useRef<{ file: File; from: "ident" | "file" } | null>(null);
  // the little extras: carried once, used everywhere
  const [credits, setCredits] = useState<Credits>({ writer: "", producer: "", featured: "", release: "" });
  const [releaseLink, setReleaseLink] = useState("");
  const [captionText, setCaptionText] = useState("");
  const [altText, setAltText] = useState("");
  const [worked, setWorked] = useState(false);
  const [workedLine, setWorkedLine] = useState("");
  const [extrasOpen, setExtrasOpen] = useState(false);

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

  // The line the song is on at a song time, and the next one due.
  const lineAtSongTime = useCallback(
    (songTime: number): number => {
      let idx = 0;
      for (let i = 0; i < lines.length; i++) {
        const t = importedTimes[i];
        if (typeof t === "number" && t <= songTime) idx = i;
      }
      return idx;
    },
    [importedTimes, lines.length],
  );

  // ---- restore / persist the small stuff (never the media) ----
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<{
        title: string;
        lyricsText: string;
        importedTimes: (number | null)[];
        wordsSource: WordsSource;
        depTitle: string;
        soundChoice: SoundChoice;
        syncNudge: number;
        bpm: number;
        startAt: number;
        lengthSec: number;
        facing: Facing;
        credits: Credits;
        releaseLink: string;
        captionText: string;
        altText: string;
        worked: boolean;
        workedLine: string;
        depSong: string;
      }>;
      if (saved.title) setTitle(saved.title);
      if (saved.lyricsText) setLyricsText(saved.lyricsText);
      if (Array.isArray(saved.importedTimes)) setImportedTimes(saved.importedTimes);
      if (saved.wordsSource) setWordsSource(saved.wordsSource);
      if (saved.depTitle) setDepTitle(saved.depTitle);
      if (saved.soundChoice) setSoundChoice(saved.soundChoice);
      if (typeof saved.syncNudge === "number") setSyncNudge(saved.syncNudge);
      if (saved.bpm) setBpm(saved.bpm);
      if (typeof saved.startAt === "number") setStartAt(saved.startAt);
      if (typeof saved.lengthSec === "number") setLengthSec(saved.lengthSec);
      if (saved.facing) setFacing(saved.facing);
      if (saved.credits) setCredits({ writer: saved.credits.writer ?? "", producer: saved.credits.producer ?? "", featured: saved.credits.featured ?? "", release: saved.credits.release ?? "" });
      if (saved.releaseLink) setReleaseLink(saved.releaseLink);
      if (saved.captionText) setCaptionText(saved.captionText);
      if (saved.altText) setAltText(saved.altText);
      if (saved.worked) setWorked(true);
      if (saved.workedLine) setWorkedLine(saved.workedLine);
      if (typeof saved.depSong === "string") setDepSongId(saved.depSong);
    } catch {
      // fresh start is fine
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORE_KEY,
        JSON.stringify({
          title,
          lyricsText,
          importedTimes,
          wordsSource,
          depTitle,
          soundChoice,
          syncNudge,
          bpm,
          startAt,
          lengthSec,
          facing,
          credits,
          releaseLink,
          captionText,
          altText,
          worked,
          workedLine,
          depSong: depSongId,
        }),
      );
    } catch {
      // storage full or blocked; the take still works
    }
  }, [
    title,
    lyricsText,
    importedTimes,
    wordsSource,
    depTitle,
    soundChoice,
    syncNudge,
    bpm,
    startAt,
    lengthSec,
    facing,
    credits,
    releaseLink,
    captionText,
    altText,
    worked,
    workedLine,
    depSongId,
  ]);
  // take. in dep.: after the saved words are back, open on the dep. song
  useEffect(() => setRestored(true), []);
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (takeUrlRef.current) URL.revokeObjectURL(takeUrlRef.current);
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
      setCameraNote("");
      setMicNote("");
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
          streamRef.current?.getTracks().forEach((t) => t.stop());
          streamRef.current = stream;
          setCameraOn(true);
          setFacing(want);
          if (stream.getAudioTracks().length === 0) {
            setMicNote("camera is on but the mic is not — this take will be silent. check mic permission, or add a video below.");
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
    if (mode === "recording" || mode === "countin") return;
    await startCamera(facing === "user" ? "environment" : "user");
  }, [facing, mode, startCamera]);

  // ---- song ----
  const onSongFile = (file: File | undefined, keepStart = false) => {
    if (!file) return;
    songFileRef.current = file;
    setSong((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return { name: file.name, url: URL.createObjectURL(file) };
    });
    if (!keepStart) setStartAt(0);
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

  const onOriginalFile = (file: File | undefined, from: "ident" | "file" = "file") => {
    if (!file) return;
    originalFileRef.current = { file, from };
    setOriginalSong((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return { name: file.name, url: URL.createObjectURL(file) };
    });
    if (from === "file") setNotice(
      "original song in. in ident. you can use this instead of the live take — same start point, same words, synced automatically.",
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
  const applyDepWords = (dep: DepWords, fromStart = startAt) => {
    setLyricsText(dep.text);
    setImportedTimes(dep.times);
    setWordsSource("dep");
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
    if (typeof first === "number" && fromStart === 0 && first > 2) {
      setStartAt(Math.max(0, first - 2));
      startNote = ` the take will start at ${fmt(Math.max(0, first - 2))} in the song, just before the first line — move it with the slider if you want more run-up.`;
    }
    setNotice(
      timed > 0
        ? `words pulled from dep.${dep.title ? ` — ${dep.title}` : ""}. ${timed} of ${dep.times.length} lines timed. they run the autocue while you film and land in ident. in time, synced automatically.${startNote}`
        : "words pulled from dep., but with no line timings. tap next line as you perform and take. times them for ident. — time them in dep. and they will move on their own.",
    );
  };

  // take. in dep.: the words come straight from dep.'s song record,
  // with their line timings, its tempo and its track: no file, no
  // paste. Anything already here is only replaced after a look at
  // what changes and a yes, and the words before are kept to put back.
  const wordsNow = (): PrevWords => ({
    title,
    lyricsText,
    importedTimes,
    wordsSource,
    depTitle,
    depSong: depSongId,
    bpm,
    startAt,
  });
  const keepBefore = (prev: PrevWords | null) => {
    setBeforePull(prev);
    try {
      if (prev) localStorage.setItem(BEFORE_KEY, JSON.stringify(prev));
      else localStorage.removeItem(BEFORE_KEY);
    } catch {
      // the words still change; they just cannot be put back after a reload
    }
  };
  const sameWordsAs = (dep: DepWords) =>
    dep.text === lyricsText &&
    JSON.stringify(dep.times) === JSON.stringify(lines.map((_, i) => importedTimes[i] ?? null));

  const loadSongFiles = async (id: string, keepStart: boolean) => {
    const sg = await depSong(id);
    if (!sg) return;
    const inst = await depInstrumental(sg);
    if (inst) onSongFile(inst, keepStart);
    const orig = await identOriginal(id);
    if (orig) onOriginalFile(orig, "ident");
  };

  const pullFromDep = async (id: string) => {
    const sg = await depSong(id);
    if (!sg) {
      setNotice("that song is not in dep. on this phone any more.");
      return;
    }
    const dep = wordsOf(sg);
    const sameSong = id === depSongId;
    const inst = !song || !sameSong ? await depInstrumental(sg) : null;
    const orig = !originalSong || !sameSong ? await identOriginal(id) : null;
    if (!dep.text && !inst && !Object.values(dep.credits).some(Boolean) && !dep.releaseLink) {
      setNotice("that dep. song has no words or track yet. add them in dep., or use your own words below.");
      return;
    }
    const changes: string[] = [];
    const timedHere = importedTimes.filter((t) => t !== null).length;
    if (dep.text && lyricsText.trim() && !sameWordsAs(dep)) {
      const n = dep.text.split("\n").length;
      const m = dep.times.filter((t) => t !== null).length;
      changes.push(
        `the words here (${lines.length} lines, ${timedHere} timed) make way for the words in dep. (${n} lines, ${m} timed).`,
      );
    }
    if (dep.title && title.trim() && title.trim() !== dep.title)
      changes.push(`the title goes from ${title.trim()} to ${dep.title}.`);
    if (dep.bpm && bpm !== dep.bpm && (lyricsText.trim() || title.trim()))
      changes.push(`the tempo goes from ${bpm} to ${dep.bpm} bpm.`);
    const creditNames: [keyof Credits, string][] = [
      ["writer", "written by"],
      ["producer", "produced by"],
      ["featured", "featuring"],
      ["release", "release"],
    ];
    for (const [k, label] of creditNames) {
      const v = dep.credits[k];
      if (v && credits[k].trim() && credits[k].trim() !== v)
        changes.push(`${label} goes from ${credits[k].trim()} to ${v}.`);
    }
    if (dep.releaseLink && releaseLink.trim() && releaseLink.trim() !== dep.releaseLink)
      changes.push(`the release link goes from ${releaseLink.trim()} to ${dep.releaseLink}.`);
    if (inst && song) changes.push(`the instrumental here (${song.name}) is swapped for dep.'s track.`);
    if (orig && originalSong) changes.push(`the original song here (${originalSong.name}) is swapped for the one in ident.`);
    const pull: Pull = { dep, songId: id, sameSong, inst, orig, changes };
    setDepPick(id);
    if (changes.length > 0) {
      setPendingPull(pull);
      return;
    }
    applyPull(pull);
  };

  const applyPull = (p: Pull) => {
    setPendingPull(null);
    if (p.dep.text && lyricsText.trim() && !sameWordsAs(p.dep)) keepBefore(wordsNow());
    if (p.inst) onSongFile(p.inst, p.sameSong);
    if (p.orig) onOriginalFile(p.orig, "ident");
    setDepSongId(p.songId);
    setDepPick(p.songId);
    if (p.dep.text) applyDepWords(p.dep, p.sameSong ? startAt : 0);
    else {
      setCredits((prev) => ({
        writer: p.dep.credits.writer || prev.writer,
        producer: p.dep.credits.producer || prev.producer,
        featured: p.dep.credits.featured || prev.featured,
        release: p.dep.credits.release || prev.release,
      }));
      if (p.dep.releaseLink) setReleaseLink(p.dep.releaseLink);
      setNotice("dep.'s track is in. that song has no words yet — write them in dep. or use your own below.");
    }
  };

  const restoreBefore = () => {
    const prev = beforePull;
    if (!prev) return;
    keepBefore(lyricsText.trim() ? wordsNow() : null);
    setTitle(prev.title);
    setLyricsText(prev.lyricsText);
    setImportedTimes(prev.importedTimes);
    setWordsSource(prev.wordsSource);
    setDepTitle(prev.depTitle);
    setBpm(prev.bpm);
    setStartAt(prev.startAt);
    setStartLine(0);
    setDepSongId(prev.depSong);
    setDepPick(prev.depSong);
    if (prev.depSong && prev.depSong !== depSongId) void loadSongFiles(prev.depSong, true);
    setNotice("the previous words are back. the ones they replaced are kept the same way.");
  };

  // Opened from dep. on a song (take.html#song=<id>): pull it in, asking
  // first if anything here would change. Opened plain: the dep. song the
  // words came from brings its track back by itself.
  useEffect(() => {
    if (!restored) return;
    void depSongs().then(setDepList);
    const m = location.hash.match(/(?:^#|&)song=([^&]+)/);
    if (m) {
      history.replaceState(null, "", location.pathname + location.search);
      void pullFromDep(decodeURIComponent(m[1]));
    } else if (depSongId) {
      setDepPick(depSongId);
      void loadSongFiles(depSongId, true);
    }
    // opened on a song again from this page: the same way in, from the top
    const onHash = () => {
      if (/(?:^#|&)song=/.test(location.hash)) location.reload();
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored]);

  const onWordsFile = async (file: File | undefined) => {
    if (!file) return;
    const raw = await file.text();
    const parsed = parseWords(raw);
    setLyricsText(parsed.text);
    setImportedTimes(parsed.times);
    setWordsSource("own");
    setDepTitle("");
    setStartLine(0);
    setNotice(
      parsed.times.some((t) => t !== null)
        ? "words in, with their timings. they will move on their own while you film."
        : "words in. tap next line as you perform and take. times them for ident.",
    );
  };

  const pasteWords = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setNotice("clipboard is empty. copy the words in notes first, then paste here — or just type them in the box.");
        return;
      }
      const parsed = parseWords(text);
      setLyricsText(parsed.text);
      setImportedTimes(parsed.times);
      setWordsSource("own");
      setDepTitle("");
      setStartLine(0);
      setNotice("words pasted in.");
    } catch {
      setNotice("paste was blocked here. long-press in the words box and paste there instead.");
    }
  };

  // ---- count-in + record ----
  const beep = (freq: number) => {
    try {
      audioCtxRef.current ??= new AudioContext();
      const ctx = audioCtxRef.current;
      void ctx.resume();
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

  const beginRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) return;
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
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    } catch {
      setCameraNote("recording would not start here. film in the camera app and add the video below instead.");
      setMode("setup");
      return;
    }
    chunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const type = recorder.mimeType || mime || "video/mp4";
      const blob = new Blob(chunksRef.current, { type });
      const ext = type.includes("webm") ? "webm" : "mp4";
      if (takeUrlRef.current) URL.revokeObjectURL(takeUrlRef.current);
      const url = URL.createObjectURL(blob);
      takeUrlRef.current = url;
      setTake({
        url,
        blob,
        ext,
        durationSec: Math.max(0, (performance.now() - startedAtRef.current) / 1000),
        source: "recorded",
        name: `${slugify(title)}-take.${ext}`,
      });
      setPreviewTime(0);
      setTapIn(false);
      setMode("preview");
    };
    recorderRef.current = recorder;

    // Dep. timings are canonical: no tapped stamps are kept for
    // them, ident. gets the dep. times converted by the anchor.
    // Untimed words keep the old way — tap next line to stamp.
    const initialStamps: (number | null)[] = lines.map(() => null);
    if (!autocue && lines.length > 0) initialStamps[startLine] = 0;
    setStamps(initialStamps);
    overrideRef.current = null;
    setCurrentLine(hasImportedTimes ? lineAtSongTime(startAt) : startLine);
    setElapsed(0);

    originalAudioRef.current?.pause();
    setOriginalPlaying(false);
    const audio = audioRef.current;
    if (audio && song) {
      audio.currentTime = startAt;
      void audio.play().catch(() => {});
    }
    startedAtRef.current = performance.now();
    recorder.start(250);
    setMode("recording");
    navigator.vibrate?.(60);
  }, [autocue, hasImportedTimes, lineAtSongTime, lines, song, startAt, startLine, title]);

  const startTake = async () => {
    setNotice("");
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
    const beatMs = 60000 / Math.min(220, Math.max(40, bpm || 90));
    for (let beat = 4; beat >= 1; beat--) {
      if (countTokenRef.current !== token) return;
      setCount(beat);
      beep(beat === 1 ? 1320 : 880);
      navigator.vibrate?.(25);
      await new Promise((r) => window.setTimeout(r, beatMs));
    }
    if (countTokenRef.current !== token) return;
    setCount(0);
    beginRecording();
  };

  const cancelCountIn = () => {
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
      const now = (performance.now() - startedAtRef.current) / 1000;
      setElapsed(now);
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
  }, [mode, hasImportedTimes, lengthSec, lineAtSongTime, startAt, stopTake]);

  const nextLine = () => {
    if (mode === "recording") {
      const next = Math.min(currentLine + 1, Math.max(lines.length - 1, 0));
      if (next !== currentLine) {
        if (autocue) {
          // Jump the autocue by hand; it takes over again when
          // the song reaches the line after this one. The dep.
          // timings themselves are never rewritten here.
          const after = importedTimes[next + 1];
          overrideRef.current = {
            index: next,
            untilSongTime: typeof after === "number" ? after : Number.POSITIVE_INFINITY,
          };
        } else {
          const now = (performance.now() - startedAtRef.current) / 1000;
          setStamps((prev) => {
            const copy = [...prev];
            copy[next] = now;
            return copy;
          });
        }
        setCurrentLine(next);
        navigator.vibrate?.(15);
      }
    } else if (mode === "preview" && tapIn) {
      const video = previewVideoRef.current;
      const now = video ? video.currentTime : previewTime;
      setStamps((prev) => {
        const copy = lines.map((_, i) => prev[i] ?? null);
        copy[tapIndex] = now;
        return copy;
      });
      setTapIndex((i) => Math.min(i + 1, Math.max(lines.length - 1, 0)));
      navigator.vibrate?.(15);
    }
  };

  const prevLine = () => {
    if (mode === "recording") {
      const prev = Math.max(currentLine - 1, 0);
      if (autocue && prev !== currentLine) {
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
  const onVideoFile = (file: File | undefined) => {
    if (!file) return;
    if (takeUrlRef.current) URL.revokeObjectURL(takeUrlRef.current);
    const url = URL.createObjectURL(file);
    takeUrlRef.current = url;
    const ext = file.name.split(".").pop()?.toLowerCase() || "mp4";
    setTake({ url, blob: file, ext, durationSec: 0, source: "uploaded", name: file.name });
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
    const head = `[ti:${title.trim() || "take"}]\n[by:take.]\n`;
    if (timedLines.length > 0) {
      return {
        lrc: head + timedLines.map((l) => `${lrcTime(l.t)}${l.text}`).join("\n") + "\n",
        estimated: false,
        timed: timedLines.length,
      };
    }
    if (lines.length === 0) return { lrc: head, estimated: false, timed: 0 };
    const step = duration / lines.length;
    return {
      lrc: head + lines.map((text, i) => `${lrcTime(i * step)}${text}`).join("\n") + "\n",
      estimated: true,
      timed: 0,
    };
  }, [lengthSec, lineTimes, lines, take, title]);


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
      ...(releaseLink.trim() ? ["", releaseLink.trim()] : []),
      "",
      `words: ${fromDep ? `from dep.${depTitle ? ` (${depTitle})` : ""}` : "added in take."}`,
      `tempo: ${bpm} bpm`,
    ].join("\n") + "\n";
  }, [bpm, creditRows, depTitle, fromDep, releaseLink, title]);

  const buildCaption = useCallback((): string => {
    const name = title.trim() || "untitled";
    const hook = (worked && workedLine) || lines[startLine] || lines[0] || "";
    const rows = creditRows();
    return [
      ...(hook ? [`${hook}`, ""] : []),
      credits.release.trim() ? `${name} — ${credits.release.trim()}` : `${name}. out now.`,
      ...(rows.length ? [rows.map(([k, v]) => `${k} ${v}`).join(". ") + "."] : []),
      ...(releaseLink.trim() ? ["", releaseLink.trim()] : []),
    ].join("\n");
  }, [creditRows, credits.release, lines, releaseLink, startLine, title, worked, workedLine]);

  const buildAltText = useCallback((): string => {
    const name = title.trim() || "the song";
    const hook = lines[startLine] || lines[0] || "";
    return `vertical video of the artist performing ${name} to camera${hook ? `, singing "${hook}"` : ""}. timed words appear on screen as captions.`;
  }, [lines, startLine, title]);

  // Burned captions for ident.: the timed words as .srt, video
  // times, so they land with the overlay on any social post.
  const buildSrt = useCallback((): string => {
    const timed = lines
      .map((text, i) => ({ text, t: lineTimes(i).videoTime }))
      .filter((l): l is { text: string; t: number } => typeof l.t === "number")
      .sort((a, b) => a.t - b.t);
    const rows = timed.length
      ? timed
      : lines.map((text, i) => ({ text, t: i * 3 }));
    return rows
      .map((l, i) => {
        const start = Math.max(0, l.t);
        const next = rows[i + 1];
        const end = next ? Math.max(start + 0.5, next.t) : start + 3;
        return `${i + 1}\n${srtTime(start)} --> ${srtTime(end)}\n${l.text}\n`;
      })
      .join("\n");
  }, [lineTimes, lines]);

  const caption = captionText.trim() ? captionText : buildCaption();
  const alt = altText.trim() ? altText : buildAltText();

  const nudgeLabel = `${syncNudge > 0 ? "+" : ""}${syncNudge.toFixed(1)}s`;

  // The machine-readable handoff ident. (in kept set.) reads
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
          tempoBpm: bpm,
          anchor: {
            videoTimeSec: 0,
            songTimeSec: Number(startAt.toFixed(3)),
            note: "0:00 of the video is this point in the song; the chosen sound starts here",
          },
          syncNudgeSec: Number(syncNudge.toFixed(3)),
          files: {
            takeVideo: take ? take.name : null,
            takeLengthSec: take ? Number(take.durationSec.toFixed(3)) : null,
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
          releaseLink: releaseLink.trim() || null,
          endCard: {
            text: title.trim() || "untitled",
            link: releaseLink.trim() || null,
            note: "show on the end card in ident., inside the safe zones",
          },
          caption,
          altText: alt,
          captions: {
            burnIn: true,
            format: "srt",
            note: "burn the timed words in as captions, inside the safe zones for story, reel, feed or short",
          },
          worked: { thisOneWorked: worked, hookLine: worked ? workedLine || null : null },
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
  }, [alt, bpm, buildLrc, caption, credits, lineTimes, lines, originalSong, releaseLink, song, soundChoice, startAt, syncNudge, take, title, wordsSource, worked, workedLine]);

  const buildPack = useCallback((): string => {
    const { lrc, estimated, timed } = buildLrc();
    const name = title.trim() || "untitled";
    const live = soundChoice === "live";
    return [
      `ident pack — ${name}`,
      `made with take. ${new Date().toLocaleDateString("en-GB")}`,
      "",
      `take video: ${take ? take.name : "(save the video from take. first)"}`,
      `take length: ${take ? fmt(take.durationSec) : "—"}`,
      `words: ${fromDep ? `from dep.${depTitle ? ` (${depTitle})` : ""}${wordsSource === "dep-edited" ? ", edited here — dep. itself is unchanged" : ""}` : "added in take."}`,
      `sound in ident.: ${live ? "the live take (mic vocal + instrumental)" : "the original song, with the recorded vocal — not the instrumental"}`,
      `instrumental: ${song ? song.name : "(add it in ident.)"}`,
      `original song: ${originalSong ? originalSong.name : "(add it in ident.)"}`,
      `sync anchor: ${fmt(startAt)} into the song = 0:00 of the video`,
      `sync nudge: ${nudgeLabel} (sound shifted against the picture; dep. timings untouched)`,
      `tempo: ${bpm} bpm`,
      "",
      "credits:",
      ...(creditRows().length
        ? creditRows().map(([k, v]) => `${k}: ${v}`)
        : ["(none added — the little extras in take. has the fields)"]),
      `release link: ${releaseLink.trim() || "(none added)"}`,
      worked ? `this one worked: yes${workedLine ? ` — hook: ${workedLine}` : ""}. start the next batch from this hook.` : "this one worked: not marked.",
      "",
      "in ident.:",
      "1. add the take video.",
      live
        ? `2. keep the take audio, and lay the instrumental under it starting at ${fmt(startAt)}${syncNudge !== 0 ? `, shifted by the ${nudgeLabel} nudge` : ""}. it lines up with the video automatically.`
        : `2. mute the take audio, and lay the original song under the video starting at ${fmt(startAt)}${syncNudge !== 0 ? `, shifted by the ${nudgeLabel} nudge` : ""}. it lines up with the video automatically.`,
      "3. import the .lrc for timed words — its times are video times, already synced. or paste the words below.",
      "4. pick a layout and export 9:16. keep the words and the end card inside the safe zones — story, reel, feed or short.",
      `5. burn the timed words in as captions, and end on the end card${releaseLink.trim() ? ` with the release link (${releaseLink.trim()})` : ""}.`,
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
    bpm,
    buildCreditsText,
    buildHandoff,
    buildLrc,
    caption,
    creditRows,
    depTitle,
    editMismatch,
    fromDep,
    lines,
    nudgeLabel,
    originalDuration,
    originalSong,
    releaseLink,
    song,
    songDuration,
    soundChoice,
    startAt,
    syncNudge,
    take,
    title,
    wordsSource,
    worked,
    workedLine,
  ]);

  const saveTake = async () => {
    if (!take) return;
    const file = new File([take.blob], take.name, { type: take.blob.type || "video/mp4" });
    if (await shareFile(file, `${title.trim() || "take"} — take.`)) {
      setNotice("shared. save it to files or photos, then open ident.");
      return;
    }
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
    if (await shareFile(file, filename)) return;
    downloadBlob(blob, filename);
    setNotice(`${filename} downloading. on iphone it lands in files → downloads.`);
  };

  // take. in dep.: send on. The finished take goes to ident. with the
  // handoff exactly as built above, and the dep. song record gains the
  // take reference, anchor, nudge and choice. Nothing leaves the phone.
  const sendToIdent = async () => {
    if (!take || sending) return;
    setSending(true);
    try {
      const id = "take:" + (depSongId || "own");
      const handoff = JSON.parse(buildHandoff()) as unknown;
      const ok = await sendTake({
        id,
        song: depSongId || null,
        at: Date.now(),
        title: title.trim() || "untitled",
        handoff,
        video: take.blob,
        videoName: take.name,
        instrumental: song ? songFileRef.current : null,
        instrumentalName: song ? song.name : null,
        original: originalSong ? (originalFileRef.current?.file ?? null) : null,
        originalName: originalSong ? originalSong.name : null,
        originalFrom: originalSong ? (originalFileRef.current?.from ?? null) : null,
      });
      if (!ok) {
        setNotice("this phone would not keep the take for ident. — it may be full. save the video and the ident pack instead.");
        return;
      }
      if (depSongId) {
        await markSong(depSongId, {
          ref: id,
          at: Date.now(),
          video: take.name,
          lengthSec: Number(take.durationSec.toFixed(3)),
          anchorSec: Number(startAt.toFixed(3)),
          nudgeSec: Number(syncNudge.toFixed(3)),
          sound: soundChoice,
        }, credits, releaseLink);
      }
      location.href = "/ident/#take=" + encodeURIComponent(id);
    } finally {
      setSending(false);
    }
  };

  // kept set.: open in ident., before or after the take. With a take it
  // goes across whole (above); before one, ident. opens on the dep. song,
  // words timed, with the credits and release link typed here on it.
  const openInIdent = async () => {
    if (take) return sendToIdent();
    if (depSongId) {
      await saveCredits(depSongId, credits, releaseLink);
      location.href = "/ident/#song=" + encodeURIComponent(depSongId);
      return;
    }
    location.href = "/ident/";
  };

  const copyPack = async () => {
    try {
      await navigator.clipboard.writeText(buildPack());
      setNotice("ident pack copied. paste it wherever ident. or notes wants it.");
    } catch {
      setNotice("copy was blocked here. use save ident pack instead.");
    }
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
  // theme.css). Inside this app print is blocked, so here the
  // route out is share/copy to Files and print from there; on
  // Dan's site Claude adds the direct print button (merge pack).
  // take. in dep.: print works on Dan's site, so the sheet prints straight away
  const printCredits = () => {
    setExtrasOpen(true);
    window.setTimeout(() => window.print(), 80);
  };

  const shareCredits = async () => {
    const file = new File([buildCreditsText()], `${slugify(title)}-credits.txt`, { type: "text/plain" });
    if (await shareFile(file, `${title.trim() || "song"} — credits.`)) {
      setNotice("credits shared. save them to files, or print from there.");
      return;
    }
    downloadBlob(new Blob([buildCreditsText()], { type: "text/plain;charset=utf-8" }), file.name);
    setNotice("credits downloading. on iphone it lands in files → downloads.");
  };

  const saveCaptions = async () => {
    const filename = `${slugify(title)}-captions.srt`;
    const blob = new Blob([buildSrt()], { type: "text/plain;charset=utf-8" });
    if (await shareFile(new File([blob], filename, { type: "text/plain" }), filename)) return;
    downloadBlob(blob, filename);
    setNotice(`${filename} downloading. ident. burns these in as captions.`);
  };

  // The whole song in one small file: words, timings, credits,
  // link, caption, alt text and settings. Audio and video stay
  // on the phone and are named, not carried — add them again
  // after a restore. That keeps the pack small and honest.
  const buildSongPack = useCallback((): string =>
    JSON.stringify(
      {
        kind: "kept-set-song-pack",
        version: 1,
        title: title.trim(),
        bpm,
        startAt,
        lengthSec,
        soundChoice,
        syncNudge,
        wordsSource,
        depTitle,
        words: lines.map((text, i) => ({ text, time: importedTimes[i] ?? null })),
        credits,
        releaseLink: releaseLink.trim(),
        caption,
        altText: alt,
        worked: { thisOneWorked: worked, hookLine: workedLine },
        files: {
          instrumental: song ? song.name : null,
          originalSong: originalSong ? originalSong.name : null,
          takeVideo: take ? take.name : null,
          note: "audio and video are not in this pack; add the files again after restoring",
        },
      },
      null,
      2,
    ) + "\n",
  [alt, bpm, caption, credits, depTitle, importedTimes, lengthSec, lines, originalSong, releaseLink, song, soundChoice, startAt, syncNudge, take, title, wordsSource, worked, workedLine]);

  const saveSongPack = async () => {
    const filename = `${slugify(title)}-song-pack.json`;
    const blob = new Blob([buildSongPack()], { type: "application/json" });
    if (await shareFile(new File([blob], filename, { type: "application/json" }), filename)) {
      setNotice("song pack shared. save it to files — it restores the whole song on another phone.");
      return;
    }
    downloadBlob(blob, filename);
    setNotice("song pack downloading. on iphone it lands in files → downloads.");
  };

  const restoreSongPack = async (file: File | undefined) => {
    if (!file) return;
    const dep = parseDepWords(await file.text());
    if (!dep) {
      setNotice("no song found in that pack. pick a song pack saved from take.");
      return;
    }
    let extra: Record<string, unknown> = {};
    try {
      extra = JSON.parse(await file.text()) as Record<string, unknown>;
    } catch {
      // dep. words alone still restore below
    }
    // take. in dep.: the words before the restore are kept, to put back
    if (lyricsText.trim() && !sameWordsAs(dep)) keepBefore(wordsNow());
    applyDepWords(dep);
    if (typeof extra.caption === "string") setCaptionText(extra.caption);
    if (typeof extra.altText === "string") setAltText(extra.altText);
    if (typeof extra.startAt === "number") setStartAt(extra.startAt);
    if (typeof extra.syncNudge === "number") setSyncNudge(extra.syncNudge);
    if (extra.soundChoice === "live" || extra.soundChoice === "original") setSoundChoice(extra.soundChoice);
    const w = extra.worked as { thisOneWorked?: unknown; hookLine?: unknown } | undefined;
    if (w) {
      setWorked(w.thisOneWorked === true);
      setWorkedLine(typeof w.hookLine === "string" ? w.hookLine : "");
    }
    setNotice("song restored from the pack — words, timings, credits and caption. add the instrumental and original song files again; they never travel in the pack.");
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

  const chip = (active: boolean) =>
    `min-h-11 px-4 text-base lowercase border ${
      active
        ? "bg-[var(--ink)] text-[var(--paper)] border-[var(--ink)]"
        : "bg-transparent text-[var(--text)] border-[var(--border)]"
    }`;
  const bigButton =
    "min-h-14 px-5 text-lg lowercase border border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] active:bg-[var(--ink)] active:text-[var(--paper)]";
  const brickButton =
    "min-h-14 px-5 text-lg lowercase border border-[var(--brick)] bg-[var(--brick)] text-[var(--paper)] active:opacity-80";

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      {song && (
        <audio
          ref={audioRef}
          src={song.url}
          preload="metadata"
          onLoadedMetadata={(e) => setSongDuration(e.currentTarget.duration || 0)}
          onEnded={() => setSongPlaying(false)}
        />
      )}
      {!song && <audio ref={audioRef} preload="metadata" className="hidden" />}
      {originalSong ? (
        <audio
          ref={originalAudioRef}
          src={originalSong.url}
          preload="metadata"
          className="hidden"
          onLoadedMetadata={(e) => setOriginalDuration(e.currentTarget.duration || 0)}
          onEnded={() => setOriginalPlaying(false)}
        />
      ) : (
        <audio ref={originalAudioRef} preload="metadata" className="hidden" />
      )}

      <main className="mx-auto w-full max-w-6xl px-4 pb-40 pt-4 sm:px-6 lg:grid lg:grid-cols-[minmax(0,460px)_1fr] lg:gap-10 lg:pb-16">
        <div className="lg:sticky lg:top-4 lg:self-start">
          <div className="flex items-baseline justify-between gap-3 pb-3">
            <p className="text-2xl lowercase">take.</p>
            <p className="text-sm lowercase text-[var(--dim)]">film it. ident. finishes it.</p>
          </div>

          {/* the stage */}
          <div className="relative mx-auto aspect-[9/16] max-h-[68dvh] w-full max-w-[430px] overflow-hidden bg-[var(--ink)] lg:max-h-[78dvh]">
            {mode === "preview" && take ? (
              <video
                ref={previewVideoRef}
                src={take.url}
                playsInline
                className="h-full w-full object-cover"
                onTimeUpdate={(e) => setPreviewTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) =>
                  setTake((prev) =>
                    prev ? { ...prev, durationSec: e.currentTarget.duration || prev.durationSec } : prev,
                  )
                }
                onPlay={() => setPreviewPlaying(true)}
                onPause={() => {
                  setPreviewPlaying(false);
                  audioRef.current?.pause();
                  originalAudioRef.current?.pause();
                }}
                onEnded={() => setPreviewPlaying(false)}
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
              <div className="flex h-full flex-col items-center justify-center gap-5 px-8 text-center">
                <p className="text-3xl lowercase leading-tight text-[var(--paper)]">
                  prop the phone up.
                  <br />
                  headphones in.
                </p>
                <button type="button" className={brickButton} onClick={() => void startCamera(facing)}>
                  turn camera on.
                </button>
                <label className="cursor-pointer text-base lowercase text-[var(--paper)] underline underline-offset-4">
                  or add a video you already filmed.
                  <input
                    type="file"
                    accept="video/*"
                    className="sr-only"
                    aria-label="Add a video you already filmed"
                    onChange={(e) => onVideoFile(e.target.files?.[0])}
                  />
                </label>
              </div>
            )}

            {/* top strip: state */}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-4 py-3 text-[var(--paper)]">
              {mode === "recording" ? (
                <span className="flex items-center gap-2 text-lg lowercase">
                  <span className="take-rec-dot inline-block h-3.5 w-3.5 bg-[var(--brick)]" />
                  {fmt(elapsed)}
                  {lengthSec > 0 ? ` / ${fmt(lengthSec)}` : ""}
                </span>
              ) : mode === "preview" && take ? (
                <span className="text-lg lowercase">
                  {fmt(previewTime)} / {fmt(take.durationSec)}
                </span>
              ) : (
                <span className="text-lg lowercase">{song ? song.name : "no song yet."}</span>
              )}
              {lines.length > 0 && (
                <span className="text-base lowercase opacity-80">
                  {autocue ? "autocue · dep. · " : ""}
                  line {Math.min(overlayIndex + 1, lines.length)} of {lines.length}
                </span>
              )}
            </div>

            {mode === "countin" && (
              <div className="absolute inset-0 flex items-center justify-center bg-[color-mix(in_srgb,var(--ink)_55%,transparent)]">
                <span className="text-[9rem] leading-none text-[var(--paper)]">{count}</span>
              </div>
            )}

            {/* words overlay */}
            {(cameraOn || mode === "preview") && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[var(--ink)] via-[color-mix(in_srgb,var(--ink)_72%,transparent)] to-transparent px-5 pb-6 pt-16">
                {overlayLine ? (
                  <>
                    <p className={`${wordClass} lowercase leading-[1.08] text-[var(--paper)]`}>{overlayLine}</p>
                    {firstLineIn !== null ? (
                      <p className="mt-2 text-xl lowercase leading-snug text-[color-mix(in_srgb,var(--paper)_62%,transparent)]">
                        first line in {firstLineIn}s.
                      </p>
                    ) : (
                      overlayNext && (
                        <p className="mt-2 text-xl lowercase leading-snug text-[color-mix(in_srgb,var(--paper)_62%,transparent)]">
                          {overlayNext}
                        </p>
                      )
                    )}
                  </>
                ) : (
                  <p className="text-2xl lowercase leading-tight text-[var(--paper)]">
                    {title.trim() ? title.trim().toLowerCase() : "add your words below."}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mx-auto flex w-full max-w-[430px] items-center justify-between gap-2 pt-3">
            <button type="button" className={chip(false)} onClick={() => void flipCamera()} disabled={mode === "recording" || mode === "countin"}>
              {facing === "user" ? "back camera." : "front camera."}
            </button>
            <div className="flex gap-2" role="group" aria-label="Word size">
              {(["m", "l", "xl"] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-label={`Word size ${size}`}
                  className={chip(wordSize === size)}
                  onClick={() => setWordSize(size)}
                >
                  {size === "m" ? "words." : size === "l" ? "words.." : "words..."}
                </button>
              ))}
            </div>
          </div>
          {(cameraNote || micNote) && (
            <p role="status" className="mx-auto w-full max-w-[430px] pt-3 text-base lowercase leading-snug">
              {cameraNote || micNote}
            </p>
          )}
        </div>

        {/* controls column */}
        <div className="pt-8 lg:pt-14">
          {mode === "preview" && take ? (
            <section aria-label="Your take">
              <h2 className="text-3xl lowercase">that&apos;s the take.</h2>
              <p className="pt-2 text-base lowercase leading-snug text-[var(--dim)]">
                {take.source === "recorded"
                  ? "clean video, mic only. the words were just for you — ident. lays the chosen sound and the words on top, in time."
                  : autocue
                    ? "the dep. words are already timed. pick the sound, play it through to check the sync, then send the pack to ident."
                    : "play it through and tap the lines in, then send the pack to ident."}
              </p>

              <h3 className="pt-8 text-2xl lowercase">the sound in ident.</h3>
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
              {soundChoice === "original" && !originalSong && (
                <p className="pt-2 text-base lowercase leading-snug">
                  add the original song on the retake screen to hear this choice here. the pack already
                  tells ident. to use it.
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
                the nudge shifts the sound against the picture in ident. only. it never rewrites the
                dep. timings.
              </p>

              <div className="flex flex-wrap gap-2 pt-5">
                <button type="button" className={brickButton} onClick={togglePreview}>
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

              <h3 className="pt-8 text-2xl lowercase">
                {autocue ? "the words, already timed." : "time the words."}
              </h3>
              <p className="pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                {lines.length === 0
                  ? "no words yet — retake screen has the words box, and the pack still works without them."
                  : autocue
                    ? "these timings came from dep. and ident. gets the same ones, converted to video times. no tapping, no re-timing. play the take and watch them land."
                    : tapIn
                      ? "play the take. tap next line the moment each line starts."
                      : "lines you tapped while filming are already timed. play it back to check, or tap them in again."}
              </p>
              {lines.length > 0 && !autocue && (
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
                          i === previewLine ? "bg-[var(--ink)] text-[var(--paper)]" : ""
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

              <h3 className="pt-8 text-2xl lowercase">send it to ident.</h3>
              <div className="flex flex-wrap gap-2 pt-3">
                {/* take. in dep.: straight into ident. on this phone, synced */}
                <button
                  type="button"
                  className={`${brickButton} disabled:opacity-40`}
                  disabled={sending}
                  onClick={() => void sendToIdent()}
                >
                  {sending ? "sending…" : "open in ident."}
                </button>
                <button type="button" className={brickButton} onClick={() => void saveTake()}>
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
              </div>
              <p className="pt-3 text-base lowercase leading-snug text-[var(--dim)]">
                open in ident. takes the video, both songs and the timed words across, on this phone. nothing is
                uploaded. the steps below are the other way, by file.
              </p>
              <ol className="list-decimal space-y-1 pl-6 pt-4 text-base lowercase leading-snug">
                <li>save the video and the ident pack.</li>
                <li>open ident. and add the take video.</li>
                {soundChoice === "live" ? (
                  <li>
                    keep the take audio. lay {song ? song.name : "the instrumental"} under it from{" "}
                    {fmt(startAt)}
                    {syncNudge !== 0 ? `, nudged ${nudgeLabel}` : ""} — it lines up automatically.
                  </li>
                ) : (
                  <li>
                    mute the take audio. lay {originalSong ? originalSong.name : "the original song"}{" "}
                    under the video from {fmt(startAt)}
                    {syncNudge !== 0 ? `, nudged ${nudgeLabel}` : ""} — it lines up automatically.
                  </li>
                )}
                <li>
                  import the .lrc for the words in time. pick a layout. export 9:16.
                </li>
              </ol>
            </section>
          ) : (
            <>
              <section aria-label="Song">
                <h2 className="text-3xl lowercase">1. the song.</h2>
                <label className="block pt-4 text-base lowercase" htmlFor="take-title">
                  song title.
                </label>
                <input
                  id="take-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="stay home"
                  className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-xl lowercase outline-none focus:border-[var(--ink)]"
                />
                <div className="flex flex-wrap items-center gap-2 pt-4">
                  <label className={`${bigButton} inline-flex cursor-pointer items-center`}>
                    {song ? "change instrumental." : "add instrumental."}
                    <input
                      type="file"
                      accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg"
                      className="sr-only"
                      aria-label="Add instrumental"
                      onChange={(e) => onSongFile(e.target.files?.[0])}
                    />
                  </label>
                  {song && (
                    <button type="button" className={bigButton} onClick={() => void toggleSongPreview()}>
                      {songPlaying ? "stop song." : `hear from ${fmt(startAt)}.`}
                    </button>
                  )}
                </div>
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
                    the instrumental stays on this phone. it plays in your headphones while you film — the mic
                    hears only you, and ident. lays the song under the take after.
                  </p>
                )}
                <div className="pt-6">
                  <p className="text-xl lowercase">the original song.</p>
                  <p className="pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                    the full mix with the recorded vocal, same edit as the instrumental. you film over
                    the instrumental either way — this is for ident., if you would rather post the
                    original vocal than the live take.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-3">
                    <label className={`${bigButton} inline-flex cursor-pointer items-center`}>
                      {originalSong ? "change original song." : "add original song."}
                      <input
                        type="file"
                        accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg"
                        className="sr-only"
                        aria-label="Add original song with the recorded vocal"
                        onChange={(e) => onOriginalFile(e.target.files?.[0])}
                      />
                    </label>
                    {originalSong && (
                      <button type="button" className={bigButton} onClick={() => void toggleOriginalPreview()}>
                        {originalPlaying ? "stop original." : `hear original from ${fmt(startAt)}.`}
                      </button>
                    )}
                  </div>
                  {originalSong && (
                    <p className="pt-3 text-base lowercase">
                      {originalSong.name} · {fmt(originalDuration)}
                    </p>
                  )}
                  {editMismatch && (
                    <p className="pt-2 text-base lowercase leading-snug">
                      careful: the instrumental is {fmt(songDuration)} and the original song is{" "}
                      {fmt(originalDuration)}. different lengths can mean different edits — the sync
                      may drift, and there is a nudge after the take.
                    </p>
                  )}
                  <p className="pt-5 text-base lowercase">in ident., use:</p>
                  <div className="flex flex-wrap gap-2 pt-2" role="group" aria-label="Sound in ident">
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
                      ? "ident. keeps your live vocal and lays the instrumental under it, synced from the start point."
                      : "ident. mutes the take and lays the original song under the video, synced from the start point. not the instrumental."}{" "}
                    you can change your mind after the take.
                  </p>
                </div>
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
                        value={bpm}
                        onChange={(e) => setBpm(Number(e.target.value))}
                        className="w-24 border border-[var(--border)] bg-transparent px-3 py-2 text-xl outline-none focus:border-[var(--ink)]"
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
              </section>

              <section aria-label="Words" className="pt-10">
                <h2 className="text-3xl lowercase">2. the words.</h2>

                <div className="mt-4 border border-[var(--ink)] p-4">
                  <p className="text-xl lowercase">words from dep.</p>
                  {fromDep ? (
                    <p className="pt-1 text-base lowercase leading-snug">
                      {depTitle ? `${depTitle} — ` : ""}
                      {lines.length} lines, {timedCount} timed
                      {wordsSource === "dep-edited" ? ", edited here. dep. itself is unchanged" : ""}.{" "}
                      {autocue
                        ? "they run the autocue while you film and land in ident. in time. nothing to re-type, nothing to re-time."
                        : "no line timings came with them, so tap next line while you film — or time them in dep. and pull them again."}
                    </p>
                  ) : (
                    <p className="pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                      if the words already exist in dep., pull them straight in with their timings.
                      they become the autocue while you film, and ident. overlays the same lines in
                      time, synced automatically. they come from the song itself, with no file
                      step — pick it below.
                    </p>
                  )}
                  {/* take. in dep.: the pull reads the song record itself */}
                  <label className="sr-only" htmlFor="take-dep-song">
                    dep. song
                  </label>
                  <select
                    id="take-dep-song"
                    value={depPick}
                    onChange={(e) => setDepPick(e.target.value)}
                    className="mt-3 w-full border border-[var(--border)] bg-transparent px-3 py-2 text-xl lowercase outline-none focus:border-[var(--ink)]"
                  >
                    <option value="">{depList.length > 0 ? "pick a dep. song." : "no songs in dep. on this phone yet."}</option>
                    {depList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name || "untitled"}
                      </option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-2 pt-3">
                    <button
                      type="button"
                      className={`${brickButton} disabled:opacity-40`}
                      disabled={!depPick}
                      onClick={() => void pullFromDep(depPick)}
                    >
                      {fromDep && depPick === depSongId ? "pull from dep. again." : "pull from dep."}
                    </button>
                    {fromDep && (
                      <button
                        type="button"
                        className={bigButton}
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
                  {pendingPull && (
                    <div role="alert" className="mt-4 border border-[var(--brick)] p-3">
                      <p className="text-base lowercase leading-snug">pulling this in changes what is here:</p>
                      <ul className="list-disc pl-6 pt-1 text-base lowercase leading-snug">
                        {pendingPull.changes.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                      <p className="pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                        the words here are kept, and can be put back after.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-3">
                        <button type="button" className={brickButton} onClick={() => applyPull(pendingPull)}>
                          pull them in.
                        </button>
                        <button type="button" className={bigButton} onClick={() => setPendingPull(null)}>
                          keep what is here.
                        </button>
                      </div>
                    </div>
                  )}
                  {beforePull && !pendingPull && (
                    <button type="button" className={`${bigButton} mt-3`} onClick={restoreBefore}>
                      put the previous words back.
                    </button>
                  )}
                </div>

                <p className="pt-5 text-base lowercase leading-snug text-[var(--dim)]">
                  {fromDep
                    ? "the dep. words, below. editing them here does not change dep. — and the timings stay lined up with their lines."
                    : "or your own words: one line per line. they sit big on the screen while you film. tap next line as each line starts and take. times them for ident. — or import a timed .lrc and they move on their own."}
                </p>
                <label className="sr-only" htmlFor="take-words">
                  Lyrics, one line per line
                </label>
                <textarea
                  id="take-words"
                  value={lyricsText}
                  onChange={(e) => {
                    setLyricsText(e.target.value);
                    // Keep timings lined up with their lines when
                    // words are edited; only lines added or
                    // removed lose or gain a timing slot.
                    const count = e.target.value.split(/\r?\n/).filter((l) => l.trim()).length;
                    setImportedTimes((prev) =>
                      Array.from({ length: count }, (_, i) => prev[i] ?? null),
                    );
                    if (wordsSource === "dep") setWordsSource("dep-edited");
                    else if (wordsSource === "none") setWordsSource("own");
                  }}
                  rows={7}
                  placeholder={"paste the verse here.\none line per line."}
                  className="mt-3 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-xl lowercase leading-snug outline-none focus:border-[var(--ink)]"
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
                      onChange={(e) => void onWordsFile(e.target.files?.[0])}
                    />
                  </label>
                  {hasImportedTimes && !fromDep && (
                    <span className="inline-flex items-center text-base lowercase text-[var(--dim)]">
                      timed words loaded.
                    </span>
                  )}
                </div>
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
                            onClick={() => setStartLine(i)}
                            className={`flex w-full items-baseline gap-3 px-2 py-2 text-left text-xl lowercase leading-snug ${
                              i === startLine
                                ? "bg-[var(--ink)] text-[var(--paper)]"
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

              <section aria-label="Film" className="pt-10">
                <h2 className="text-3xl lowercase">3. film it.</h2>
                <p className="pt-2 text-base lowercase leading-snug text-[var(--dim)]">
                  headphones in, so the song does not leak into the mic. four-count in at {bpm || 90} bpm,
                  then the song and the camera start together.
                  {autocue
                    ? " the dep. words run as an autocue by themselves — next line. and ← line. jump it by hand if you need to, and it picks the timings back up."
                    : ""}
                  {song ? "" : " no instrumental yet — you can still film, it just will not play anything."}
                </p>
                {take && (
                  <button type="button" className={`${bigButton} mt-4`} onClick={() => setMode("preview")}>
                    back to last take.
                  </button>
                )}
                {/* kept set.: the way to ident., before the take too */}
                <div className="pt-4">
                  <button type="button" className={`${bigButton} disabled:opacity-40`} disabled={sending} onClick={() => void openInIdent()}>
                    open in ident.
                  </button>
                  <p className="pt-2 text-base lowercase leading-snug text-[var(--dim)]">
                    {take
                      ? "the last take, both songs and the timed words go across, on this phone."
                      : depSongId
                        ? "no take yet. ident. opens on the song, words timed, so you can see where the take lands."
                        : "no take yet, and no dep. song picked above. ident. opens on its own."}
                  </p>
                </div>
                <p className="pt-4 text-base lowercase leading-snug text-[var(--dim)]">
                  camera playing up?{" "}
                  <label className="cursor-pointer text-[var(--text)] underline underline-offset-4">
                    add a video you already filmed
                    <input
                      type="file"
                      accept="video/*"
                      className="sr-only"
                      aria-label="Add a video you already filmed"
                      onChange={(e) => onVideoFile(e.target.files?.[0])}
                    />
                  </label>{" "}
                  {autocue
                    ? "and the dep. words and sound choice sync over that instead."
                    : "and time the words over that instead."}
                </p>
              </section>
            </>
          )}


          <section aria-label="The little extras" className="pt-10">
            <details
              open={extrasOpen}
              onToggle={(e) => setExtrasOpen(e.currentTarget.open)}
              className="border border-[var(--border)]"
            >
              <summary className="cursor-pointer px-4 py-4 text-2xl lowercase">
                the little extras.
                <span className="block pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                  credits, release link, caption, print. typed once, carried into ident. and the
                  post. skip it and filming works exactly as before.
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
                        className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-2.5 text-lg outline-none focus:border-[var(--ink)]"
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
                  className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-2.5 text-lg outline-none focus:border-[var(--ink)]"
                />
                <p className="pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                  for the end card and the caption, on any social post — story, reel, feed or
                  short. you post it yourself; nothing here schedules or signs in anywhere.
                </p>

                <div className="credits-sheet mt-6 border border-[var(--ink)] p-5">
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
                  {releaseLink.trim() && (
                    <p className="break-all pt-4 text-base lowercase">{releaseLink.trim()}</p>
                  )}
                  <p className="pt-4 text-sm lowercase text-[var(--dim)]">
                    words {fromDep ? "from dep." : "added in take."} · {bpm} bpm.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 pt-3">
                  <button type="button" className={brickButton} onClick={printCredits}>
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
                  the sheet prints alone on a clean a4 page. inside this app print is blocked, so
                  share the credits to files and print from there.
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
                  className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-lg lowercase leading-snug outline-none focus:border-[var(--ink)]"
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
                  className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-lg lowercase leading-snug outline-none focus:border-[var(--ink)]"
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
                  ident. burns the timed words in as captions, inside the safe zones, so the post
                  reads with the sound off.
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
                  {worked && workedLine && (
                    <p className="text-base lowercase leading-snug">hook: {workedLine}</p>
                  )}
                </div>

                <p className="pt-6 text-xl lowercase">the whole song, in one file.</p>
                <p className="pt-1 text-base lowercase leading-snug text-[var(--dim)]">
                  words, timings, credits, link, caption and settings. the audio and video stay on
                  the phone and need adding again after a restore — that keeps the pack small.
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
                      aria-label="Restore a song pack saved from take"
                      onChange={(e) => void restoreSongPack(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
            </details>
          </section>

          {notice && (
            <p role="status" className="pt-6 text-base lowercase leading-snug">
              {notice}
            </p>
          )}
          <p className="pt-8 text-sm lowercase leading-snug text-[var(--dim)]">
            everything stays on this phone. the title, words, timings, credits and settings are remembered here;
            the instrumental, the original song and the video are never uploaded, and need adding again
            when you reopen take.
          </p>
          {/* take. in dep.: the way back */}
          <p className="pt-4">
            <a
              href="/stage/"
              className="inline-flex min-h-11 items-center border border-[var(--border)] px-4 text-base lowercase"
            >
              back to dep.
            </a>
          </p>
        </div>
      </main>

      {/* thumb bar */}
      <div className="fixed inset-x-0 bottom-0 border-t border-[var(--border)] bg-[var(--bg)] pb-safe">
        <div className="mx-auto flex w-full max-w-6xl items-stretch gap-2 px-4 py-3 sm:px-6">
          {mode === "setup" && (
            <>
              <button
                type="button"
                className={`${brickButton} flex-1 text-2xl`}
                onClick={() => void startTake()}
              >
                record take.
              </button>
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
              <button type="button" className={`${brickButton} text-2xl`} onClick={stopTake}>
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
                <button type="button" className={`${brickButton} flex-1 text-2xl`} onClick={() => void saveTake()}>
                  share / save video.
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
