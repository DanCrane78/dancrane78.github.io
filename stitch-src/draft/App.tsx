import { TimeWords } from "./Timing";
import {
Fragment,
useEffect,
useLayoutEffect,
useMemo,
useRef,
useState,
type CSSProperties,
type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { around } from "./keyboard";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LookSettings, coloursOf, dress, keepLook, readLook, rootStyleOf, type Look } from "./look";
import { Fold, Grid, Group, type GroupKey, Item, Note, Tools } from "./Menu";
import { SayBar, SaySettings, useSay } from "./say";
import { FinishSheet, FreestyleBar, VoiceSheet, useVoice, type VoiceEnv } from "./Voice";
import { dropVoice, loadVoice, newTakeId, newVoiceKey, planSong, saveComp, saveTake, voiceIn, voiceOut } from "./takes";
import { api, basePack, songId, borrowedTrack, keepPack, songAsked, type Draft } from "./api";
import type { Pack } from "../shell/spine";
import { fileToBase64 } from "../shell/sdk";
import { estimateTempo, type TempoEstimate } from "./tempo";
import {
  beatHeader,
  deleteSelection,
  isFullLineSelection,
  normalizeSelection,
  parseBeatHeader,
  replaceSelection,
  selectionLineCount,
  selectionText,
  shiftLineTimings,
  trimLineTimings,
  wholePadSelection,
  type PadPoint,
  type PadSelection,
} from "./padText";
import {
  clickLoopSeconds,
  clickSamples,
  loopPositionAt,
  partOfBeat,
  restartPosition,
  wrapIntoLoop,
} from "./playback";
import {
  analyseSections,
  cleanWord,
  endWord,
  internalRhymes,
  syllablesInLine,
} from "./rhyme";
import { QuickRhyme, RhymeGrid, RhymeSwitches, Suggest } from "./RhymeTools";


/* A song pack read back in, normalised for the preview. Null
   means the pack did not carry it, so the pad keeps its own. */
type PackPreview = {
  fileName: string;
  title: string;
  body: string;
  tempo: number | null;
  beatsPerBar: number | null;
  loopBars: number | null;
  sections: { name: string; bars: number | null }[];
  timingsCount: number;
  lineTimings: (number | null)[];
  beatName: string;
  audioName: string;
  audioDuration: number;
  audioEmbedded: { name: string; type: string; dataBase64: string } | null;
  loop: { whole: boolean; start: number; end: number; beatOffset: number } | null;
  exportedFrom: string;
  exportedAt: string;
  missing: string[];
  voices: number;
  guest: { part: string; name: string; song: string } | null;
};

const LOOP_CHOICES = [1, 2, 4, 8];

/* ---------- words ---------- */

function bodyFromLines(lines: string[]): string {
  const copy = [...lines];
  while (copy.length > 0 && (copy[copy.length - 1] ?? "").trim() === "") copy.pop();
  return copy.join("\n");
}

function linesFromBody(body: string): string[] {
  return body === "" ? [""] : body.split("\n");
}

function lrcTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds - mins * 60;
  return `[${String(mins).padStart(2, "0")}:${secs.toFixed(2).padStart(5, "0")}]`;
}

/* ---------- sections ---------- */

type Marker = { name: string; kind: string; bars: number | null };

type Section = {
  start: number;
  end: number;
  markerLine: number | null;
  name: string;
  kind: string | null;
  bars: number | null;
};

function parseMarker(line: string): Marker | null {
  const outer = line.trim().match(/^\[\s*(.+?)\s*\]$/);
  if (!outer) return null;
  const inner = (outer[1] ?? "").match(/^(.*?)(?:\s+(\d+)\s*bars?)?$/i);
  if (!inner) return null;
  const name = (inner[1] ?? "").trim().toLowerCase();
  if (!name) return null;
  const bars = inner[2] ? Math.min(128, Math.max(1, Number(inner[2]))) : null;
  return { name, kind: name.split(/\s+/)[0] ?? name, bars };
}

function markerWithBars(marker: Marker, bars: number): string {
  return `[${marker.name} ${Math.min(128, Math.max(1, bars))} bars]`;
}

function parseSections(lines: string[]): Section[] {
  const sections: Section[] = [];
  let start = 0;
  let marker = parseMarker(lines[0] ?? "");
  for (let i = 1; i < lines.length; i++) {
    const next = parseMarker(lines[i] ?? "");
    if (next) {
      sections.push({
        start,
        end: i,
        markerLine: marker ? start : null,
        name: marker?.name ?? "",
        kind: marker?.kind ?? null,
        bars: marker?.bars ?? null,
      });
      start = i;
      marker = next;
    }
  }
  sections.push({
    start,
    end: lines.length,
    markerLine: marker ? start : null,
    name: marker?.name ?? "",
    kind: marker?.kind ?? null,
    bars: marker?.bars ?? null,
  });
  return sections;
}

function sectionForLine(sections: Section[], lineIndex: number): Section {
  const found = sections.find((s) => lineIndex >= s.start && lineIndex < s.end);
  return found ?? sections[sections.length - 1] ?? { start: 0, end: 1, markerLine: null, name: "", kind: null, bars: null };
}

type Round = "beat" | "part" | "once";
type Heard = { whole: boolean; start: number; end: number; at: number; once: boolean };
function sectionDuration(section: Section, loopBars: number): number {
  return section.bars ?? (section.kind === "instrumental" ? 4 : loopBars);
}

function sectionLabel(section: Section, sectionCount: number): string {
  if (section.name) return section.name;
  return sectionCount <= 1 ? "the draft" : "opening";
}

function lrcFromLines(
  lines: string[],
  tempo: number,
  beatsPerBar: number,
  title: string,
  loopBars: number,
  beatName: string,
  lineTimings: (number | null)[],
): string {
  const barSeconds = (beatsPerBar * 60) / tempo;
  const out: string[] = [];
  if (title.trim()) out.push(`[ti:${title.trim().replace(/[[\]]/g, "")}]`);
  // The beat and tempo ride in the header tags, the .lrc way of
  // saying what the words were written over.
  out.push(`[al:${beatHeader(beatName, tempo).replace(/[[\]]/g, "")}]`);
  let cursorBars = 0;
  for (const section of parseSections(lines)) {
    const duration = sectionDuration(section, loopBars);
    const lyricIndexes: number[] = [];
    for (let i = section.start; i < section.end; i++) {
      if (i === section.markerLine) continue;
      if ((lines[i] ?? "").trim() === "") continue;
      lyricIndexes.push(i);
    }
    if (section.kind === "instrumental" && section.markerLine != null) {
      const markerText = (lines[section.markerLine] ?? "").trim() || "[instrumental 4 bars]";
      const at = lineTimings[section.markerLine];
      out.push(`${lrcTime(at ?? cursorBars * barSeconds)}${markerText}`);
    }
    lyricIndexes.forEach((lineIndex, i) => {
      const atBars = cursorBars + (duration * i) / Math.max(1, lyricIndexes.length);
      // A timing that came in with the words wins over the
      // section-counted estimate.
      const at = lineTimings[lineIndex] ?? atBars * barSeconds;
      out.push(`${lrcTime(at)}${(lines[lineIndex] ?? "").trim()}`);
    });
    // A marked section takes its bars even before words land in it,
    // matching the pad's own section timing. Only unmarked empty
    // space before the first marker takes no time.
    if (section.markerLine != null || lyricIndexes.length > 0) {
      cursorBars += duration;
    }
  }
  return out.join("\n");
}

/* safari may still be reading the old sound when the next one takes over, so it is let go a little later */
const letGo = (url: string) => void setTimeout(() => URL.revokeObjectURL(url), 5000);

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // safari asks before it downloads. a slow yes still needs the link
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

/* ---------- playback helpers ----------
   While the app is in front of you the beat plays through Web
   Audio: the decoded instrumental (or a generated click buffer)
   with loop points, wrapped by the audio clock sample-accurately.
   That is what makes the loop gapless. A media element looping
   natively pauses briefly at the boundary on iPhone, which is
   off-putting mid-line, so the element is no longer the writing
   engine. It is the background hand-over instead: iOS suspends
   Web Audio when you leave the app or lock the phone, but a
   plain media element keeps playing there with lock-screen
   controls, so on the way out the loop is sliced to a little WAV
   for the element, and on the way back Web Audio takes over at
   the same place. Files that would not decode still play through
   the element in front too, looping by seeking, as before. */

function encodeWav(channels: Float32Array[], sampleRate: number): Blob {
  const frames = channels[0]?.length ?? 0;
  const channelCount = Math.max(1, channels.length);
  const bytes = 44 + frames * channelCount * 2;
  const buffer = new ArrayBuffer(bytes);
  const view = new DataView(buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, "RIFF");
  view.setUint32(4, bytes - 8, true);
  writeText(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channelCount, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channelCount * 2, true);
  view.setUint16(32, channelCount * 2, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, frames * channelCount * 2, true);
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channelCount; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c]?.[i] ?? 0));
      view.setInt16(offset, Math.round(sample * 32767), true);
      offset += 2;
    }
  }
  return new Blob([buffer], { type: "audio/wav" });
}

function sliceToWav(buffer: AudioBuffer, start: number, end: number): Blob {
  const from = Math.max(0, Math.floor(start * buffer.sampleRate));
  const to = Math.min(buffer.length, Math.ceil(end * buffer.sampleRate));
  const channels: Float32Array[] = [];
  for (let c = 0; c < Math.min(2, buffer.numberOfChannels); c++) {
    channels.push(buffer.getChannelData(c).slice(from, Math.max(from + 1, to)));
  }
  return encodeWav(channels, buffer.sampleRate);
}

function clickLoopWav(tempo: number, beatsPerBar: number, bars: number): Blob {
  const sampleRate = 44100;
  return encodeWav([clickSamples(tempo, beatsPerBar, bars, sampleRate)], sampleRate);
}

// Safari 17+: asking for a "playback" audio session is what lets web
// audio carry on in the background and ignore the silent switch.
function askForPlaybackSession() {
  try {
    const session = (
      navigator as unknown as { audioSession?: { type: string } }
    ).audioSession;
    if (session) session.type = "playback";
  } catch {
    /* older browser: carry on without it */
  }
}

function fmtTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function fmtTimeCents(seconds: number): string {
  const cents = Math.floor((seconds % 1) * 100);
  return `${fmtTime(seconds)}.${String(cents).padStart(2, "0")}`;
}

function fileStem(title: string): string {
  const slug = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "draft";
}


/* ---------- keeping work safe ----------
   Three layers, because each one fails differently:
   - the server draft (words, tempo, loop, first beat, and the
     instrumental's name) autosaves as before;
   - a local backup of the pad in localStorage, written on every
     change, so a failed save or a killed tab loses nothing: on
     reopen it is offered back, never silently applied;
   - the instrumental file itself in IndexedDB on this device,
     keyed by draft, so reopening a draft brings its beat back
     with its loop. If the file cannot be kept (quota, private
     browsing), the name, loop and first beat still save, and
     the app says plainly that the file needs adding again.
   Destructive moves (delete, clear, replace) also drop a copy
   into a small recovery list in localStorage, so undo survives
   a reload, not just the tap. */

type TrackMeta = {
  trackName: string;
  trackDuration: number;
  loopWhole: boolean;
  loopStart: number;
  loopEnd: number;
  beatOffset: number;
};

type PadSnapshot = {
  title: string;
  body: string;
  tempo: number;
  loopBars: number;
  beatsPerBar: number;
  // Seconds per pad line, null where a line has no timing.
  // Carried in from a song pack, shown in the margin, saved
  // with the draft, and sent back out in pack and .lrc.
  lineTimings: (number | null)[];
  // Where this draft's voices are kept, once it has any.
  voice?: string;
} & TrackMeta;

const SHEETS = ["write", "track", "voice", "finish", "drafts"] as const;
// what menu. opens over the pad. drafts. is the one it comes back to
/* what sits by your words. a laptop shows the counts and letters, a phone keeps to the words until you switch them on.
   "on" was once written down for everybody, so only "picked" and "off" count as your own choice */
const ROOMY = typeof window !== "undefined" && window.innerWidth >= 1024;
function shownBy(key: string): boolean {
  try {
    const was = window.localStorage.getItem(key);
    return was === "off" ? false : was === "picked" ? true : ROOMY;
  } catch {
    return ROOMY;
  }
}
function keepShown(key: string, on: boolean) {
  const was = window.localStorage.getItem(key);
  if (on !== ROOMY || was === "off" || was === "picked") window.localStorage.setItem(key, on ? "picked" : "off");
}

type Page = "timing" | "drafts" | "part" | "sections" | "pack" | "guest" | "import" | "out";
const PAGES: Record<Page, string> = { timing: "time the words.", drafts: "drafts.", part: "move a part.", sections: "sections.", pack: "song pack.", guest: "guest verse.", import: "import words.", out: "words as a file." };
const RESUME_KEY = "draft-resume";
function readResume(): { id: number; sheet: (typeof SHEETS)[number]; line: number } | null {
  try {
    const r = JSON.parse(window.localStorage.getItem(RESUME_KEY) || "null");
    if (!r || typeof r.id !== "number") return null;
    return { id: r.id, sheet: SHEETS.includes(r.sheet) ? r.sheet : "write", line: Number.isInteger(r.line) ? r.line : 0 };
  } catch {
    return null;
  }
}

const EMPTY_TRACK_META: TrackMeta = {
  trackName: "",
  trackDuration: 0,
  loopWhole: true,
  loopStart: 0,
  loopEnd: 0,
  beatOffset: 0,
};

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/* Loop and first beat, clamped to the track they belong to.
   A pack (or an old save) can carry a loop past the end of the
   file, backwards, or negative; landing it raw would break
   playback quietly, so it is pulled inside and the caller can
   say so. */
function clampTrackMeta(meta: TrackMeta): { meta: TrackMeta; clamped: boolean } {
  const duration = Number.isFinite(meta.trackDuration)
    ? clampNumber(meta.trackDuration, 0, 86400)
    : 0;
  const cap = duration > 0 ? duration : 86400;
  let loopStart = Number.isFinite(meta.loopStart)
    ? clampNumber(meta.loopStart, 0, cap)
    : 0;
  let loopEnd = Number.isFinite(meta.loopEnd)
    ? clampNumber(meta.loopEnd, 0, cap)
    : 0;
  let beatOffset = Number.isFinite(meta.beatOffset)
    ? clampNumber(meta.beatOffset, 0, cap)
    : 0;
  if (!meta.loopWhole && loopEnd <= loopStart) {
    // A backwards or empty region is not a loop. Fall back to the
    // whole track rather than a region that can never play.
    loopStart = 0;
    loopEnd = duration;
    return {
      meta: { ...meta, trackDuration: duration, loopWhole: true, loopStart, loopEnd, beatOffset },
      clamped: true,
    };
  }
  const clamped =
    duration !== meta.trackDuration ||
    loopStart !== meta.loopStart ||
    loopEnd !== meta.loopEnd ||
    beatOffset !== meta.beatOffset;
  loopStart = round3(loopStart);
  loopEnd = round3(loopEnd);
  beatOffset = round3(beatOffset);
  return {
    meta: {
      trackName: meta.trackName.slice(0, 300),
      trackDuration: round3(duration),
      loopWhole: meta.loopWhole,
      loopStart,
      loopEnd,
      beatOffset,
    },
    clamped,
  };
}

const BACKUP_KEY = "draft-local-backup";
const RECOVERY_KEY = "draft-recovery";

type LocalBackup = { id: number | null; at: string; pad: PadSnapshot };

type RecoveryEntry = {
  id: string;
  label: string;
  at: string;
  pad: PadSnapshot;
  // Where this copy's instrumental file is kept on this device,
  // so restoring the copy can bring the beat back too.
  trackKey?: string;
  // True only for a deleted draft: dismissing that recovery
  // also deletes its kept instrumental file from this device.
  ownsTrack?: boolean;
};

function readLocalBackups(): LocalBackup[] {
  try {
    const raw = window.localStorage.getItem(BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalBackup[] | LocalBackup;
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list
      .filter(
        (backup) =>
          backup &&
          typeof backup === "object" &&
          backup.pad &&
          typeof backup.pad.body === "string",
      )
      .map((backup) => ({
        ...backup,
        pad: { ...backup.pad, lineTimings: backup.pad.lineTimings ?? [] },
      }));
  } catch {
    return [];
  }
}

function writeLocalBackup(backup: LocalBackup): boolean {
  try {
    const rest = readLocalBackups().filter((b) => b.id !== backup.id);
    window.localStorage.setItem(
      BACKUP_KEY,
      JSON.stringify([backup, ...rest].slice(0, 5)),
    );
    return true;
  } catch {
    return false;
  }
}

function removeLocalBackup(id: number | null, padJson?: string) {
  try {
    const rest = readLocalBackups().filter(
      (b) => !(b.id === id && (padJson == null || JSON.stringify(b.pad) === padJson)),
    );
    if (rest.length === 0) window.localStorage.removeItem(BACKUP_KEY);
    else window.localStorage.setItem(BACKUP_KEY, JSON.stringify(rest));
  } catch {
    /* nothing to clear */
  }
}

function readRecovery(): RecoveryEntry[] {
  try {
    const raw = window.localStorage.getItem(RECOVERY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecoveryEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry) =>
          entry &&
          typeof entry.id === "string" &&
          typeof entry.label === "string" &&
          entry.pad &&
          typeof entry.pad.body === "string",
      )
      .map((entry) => ({
        ...entry,
        pad: { ...entry.pad, lineTimings: entry.pad.lineTimings ?? [] },
      }));
  } catch {
    return [];
  }
}

function writeRecovery(entries: RecoveryEntry[]) {
  try {
    window.localStorage.setItem(RECOVERY_KEY, JSON.stringify(entries.slice(0, 5)));
  } catch {
    /* recovery is best-effort on top of confirm + undo in memory */
  }
}

/* The instrumental file, kept on this device. Two stores: the
   blob (big, written once when the file is picked) and its meta
   (small, rewritten as the loop moves), so dragging a handle
   never rewrites megabytes. */
function trackKeyFor(id: number | null): string {
  return id != null ? `draft-${id}` : "new-draft";
}

function openTrackDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open("draft-instrumental", 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs");
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbRequest<T>(request: IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

async function idbPut(store: string, key: string, value: unknown): Promise<boolean> {
  const db = await openTrackDb();
  if (!db) return false;
  try {
    const tx = db.transaction(store, "readwrite");
    const done = new Promise<boolean>((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });
    tx.objectStore(store).put(value, key);
    const ok = await done;
    db.close();
    return ok;
  } catch {
    db.close();
    return false;
  }
}

async function idbGet<T>(store: string, key: string): Promise<T | null> {
  const db = await openTrackDb();
  if (!db) return null;
  try {
    const value = await idbRequest<T>(
      db.transaction(store, "readonly").objectStore(store).get(key) as IDBRequest<T>,
    );
    db.close();
    return value == null ? null : await StitchSpine.fresh(value);
  } catch {
    db.close();
    return null;
  }
}

async function idbDelete(store: string, key: string): Promise<void> {
  const db = await openTrackDb();
  if (!db) return;
  try {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).delete(key);
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    /* best effort */
  }
  db.close();
}

type StoredTrack = { blob: Blob; name: string; type: string };

async function storeTrackBlob(key: string, file: File): Promise<boolean> {
  return idbPut("blobs", key, {
    blob: file,
    name: file.name,
    type: file.type,
  } satisfies StoredTrack);
}

async function moveTrackEntry(from: string, to: string): Promise<void> {
  if (from === to) return;
  const stored = await idbGet<StoredTrack>("blobs", from);
  const meta = await idbGet<TrackMeta>("meta", from);
  // the old copy only goes once the new one is really in
  if (stored && (await idbPut("blobs", to, stored))) await idbDelete("blobs", from);
  if (meta && (await idbPut("meta", to, meta))) await idbDelete("meta", from);
}

/* ---------- app ---------- */

export function App() {
  const queryClient = useQueryClient();
  const draftsQuery = useQuery({
    queryKey: ["drafts"],
    queryFn: () => api.listDrafts({}),
  });

  const [loaded, setLoaded] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [lines, setLines] = useState<string[]>([""]);
  const [lineTimings, setLineTimings] = useState<(number | null)[]>([]);
  const [voice, setVoice] = useState("");
  // The part a guest pack goes into, and whether replacing words was agreed.
  const [guestTo, setGuestTo] = useState("");
  const [guestSure, setGuestSure] = useState(false);
  // The lines on their way to another draft.
  const [partAt, setPartAt] = useState<{ start: number; end: number } | null>(null);
  const [partMsg, setPartMsg] = useState("");
  const [partBusy, setPartBusy] = useState(false);
  const [guestPart, setGuestPart] = useState("");
  const [guestFile, setGuestFile] = useState<File | null>(null);
  const [guestSay, setGuestSay] = useState("");
  // Tapping a section marker offers deleting it: the marker
  // alone, or the whole section with its lines. Either way it
  // asks first and keeps an undo.
  const [confirmDeleteSection, setConfirmDeleteSection] = useState<number | null>(null);
  // Tapping the loop section on the waveform offers deleting
  // it: the whole track loops instead, with undo.
  const [loopDeleteOffer, setLoopDeleteOffer] = useState(false);
  const [loopUndo, setLoopUndo] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const [tempo, setTempo] = useState(92);
  const [loopBars, setLoopBars] = useState(4);
  const [beatsPerBar, setBeatsPerBar] = useState(4);
  const [saveStatus, setSaveStatus] = useState("opening.");
  const [firstTime] = useState(() => {
    try {
      const been = localStorage.getItem("draft-seen");
      localStorage.setItem("draft-seen", "1");
      return !been;
    } catch {
      return true;
    }
  });
  const [sheet, setSheet] = useState<"write" | "track" | "voice" | "finish" | "drafts" | "menu">("write");
  const [page, setPage] = useState<Page>("drafts");
  const [group, setGroup] = useState<GroupKey | null>(null);
  const [confirmDrop, setConfirmDrop] = useState<string | null>(null);
  const [newer, setNewer] = useState(() => Boolean((window as unknown as { stitchApp?: { ready?: boolean } }).stitchApp?.ready));
  const titleBox = useRef<HTMLInputElement | null>(null);
  const [focusLine, setFocusLine] = useState(0);
  const [showSyllables, setShowSyllables] = useState<boolean>(() => shownBy("draft-syllables"));
  const [showRhymes, setShowRhymes] = useState<boolean>(() => shownBy("draft-rhymes"));
  /* rhyme. help for tricky writing: scheme letters in the
     margin, and a panel over the insert row with the line's
     analysis. Words that rhyme wait for a tap on suggest
     (RhymeTools.tsx, dictionary.ts). Each part has its own
     switch, remembered on this device. */
  const [rhymeOpen, setRhymeOpen] = useState(false);
  const [rhymeTarget, setRhymeTarget] = useState<string | null>(null);
  const [rhymeHelp, setRhymeHelp] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("draft-rhyme-help") !== "off";
    } catch {
      return true;
    }
  });
  const [showTimes, setShowTimes] = useState<boolean>(() => { try { return window.localStorage.getItem("draft-times") !== "off"; } catch { return true; } });
  const [showGrid, setShowGrid] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("draft-grid") === "on";
    } catch {
      return false;
    }
  });
  /* the line the cursor was last in. the line itself still knows where */
  const caretRef = useRef(-1);
  /* Multi-line selection. The pad is one textarea per line, so a
     selection across lines lives here as two points in the lines
     array (padText.ts), never as a native selection. Ways in:
     select. in the footer, then tap the first and last line
     (the phone way); shift+click, shift+arrow keys, dragging
     across lines with a mouse, or select-all twice (the laptop
     ways). Cut, copy, paste, delete and typing all act on it,
     and the cut/paste/delete side keeps an undo. */
  const [padSelection, setPadSelection] = useState<PadSelection | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectAnchorLine, setSelectAnchorLine] = useState<number | null>(null);
  const [padUndo, setPadUndo] = useState<{
    lines: string[];
    lineTimings: (number | null)[];
    caret: PadPoint;
    label: string;
  } | null>(null);
  const [padMsg, setPadMsg] = useState("");
  const padSelectionRef = useRef<PadSelection | null>(null);
  padSelectionRef.current = padSelection;
  const selectModeRef = useRef(false);
  selectModeRef.current = selectMode;
  const mouseDragRef = useRef<{ line: number; across: boolean } | null>(null);
  // Lines cut or copied in the pad are kept here too. Reading
  // the system clipboard back needs permission a phone may not
  // give, and paste. must work for the lines you just cut.
  // Long-press paste in the pad still brings in words copied
  // elsewhere.
  const padClipboardRef = useRef("");
  const [clickOn, setClickOn] = useState(true);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 390,
    h: typeof window !== "undefined" ? window.innerHeight : 844,
  }));
  /* a laptop, or a tablet on its side: the words in the middle, and one panel beside them for whatever you open */
  const desk = viewport.w >= 1024;
  // the look is remembered: reopening in the dark must not flash paper
  const [look, setLook] = useState<Look>(readLook);
  useLayoutEffect(() => (dress(look), keepLook(look)), [look]);
  // just the words: the slim bar goes too. escape brings everything back
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("just-words", look.just && sheet === "write");
    if (!look.just) return;
    const out = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) setLook((l) => ({ ...l, just: false }));
    };
    window.addEventListener("keydown", out);
    return () => window.removeEventListener("keydown", out);
  }, [look.just, sheet]);
  useEffect(() => {
    const on = document.activeElement;
    // the keyboard goes when the pad is covered. sideways the pad is still there beside the beat
    if (sheet !== "write" && sheet !== "voice" && !splitOpenRef.current && on instanceof HTMLTextAreaElement && on.closest(".app-pad")) on.blur();
    if (sheet !== "menu" && !desk) return;
    if (sheet === "write") return;
    const out = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) setSheet("write");
    };
    window.addEventListener("keydown", out);
    return () => window.removeEventListener("keydown", out);
  }, [sheet, desk]);
  useEffect(() => {
    const on = () => setNewer(true);
    window.addEventListener("stitch-new", on);
    return () => window.removeEventListener("stitch-new", on);
  }, []);
  const [exportMsg, setExportMsg] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  /* import words, e.g. from iPhone Notes: one import, in drafts. */
  const [importText, setImportText] = useState("");
  const [importName, setImportName] = useState("");
  const [importMsg, setImportMsg] = useState("");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const importFileRef = useRef<HTMLInputElement | null>(null);
  /* song pack: one file carrying the song to dep., take. or
     ident., or bringing one back. Nothing connects or syncs:
     the writer carries the file over and confirms the preview
     before anything lands in draft. */
  const [packIncludeAudio, setPackIncludeAudio] = useState(true);
  const [packBusy, setPackBusy] = useState(false);
  const [packMsg, setPackMsg] = useState("");
  const [packPreview, setPackPreview] = useState<PackPreview | null>(null);
  /* The pack is built before the tap, like the merge pack: the
     iPhone share sheet only opens off the tap itself, and
     base64-encoding an instrumental after the tap can lose that
     permission. packReady says the cached file matches the pad
     as it stands now. */
  const [packReady, setPackReady] = useState(false);
  const packDownRef = useRef(false);
  const packCacheRef = useRef<{ key: string; name: string; text: string } | null>(null);
  const packBuildTokenRef = useRef(0);
  /* the whole pack being looked at, for what draft. itself has no use for */
  const packInRef = useRef<{ pack: Pack; song: string | null } | null>(null);
  /* Local backup + recovery. backupOffer is an unsaved pad found
     on this device at open; recovery holds copies dropped by
     delete, clear and replace, so each one can be undone. */
  const [backupOffer, setBackupOffer] = useState<LocalBackup | null>(
    () => readLocalBackups()[0] ?? null,
  );
  const [recovery, setRecovery] = useState<RecoveryEntry[]>(() => readRecovery());
  const [lastRecoveryId, setLastRecoveryId] = useState<string | null>(null);
  const [trackKeepMsg, setTrackKeepMsg] = useState("");
  const [confirmRemoveTrack, setConfirmRemoveTrack] = useState(false);
  const [confirmReplaceTrack, setConfirmReplaceTrack] = useState(false);
  const undoTrackRef = useRef<{
    file: File;
    meta: TrackMeta;
    tempo: number;
  } | null>(null);
  const [undoTrackLabel, setUndoTrackLabel] = useState("");
  const restoreTokenRef = useRef(0);
  const [packConfirmReplace, setPackConfirmReplace] = useState(false);
  const packFileRef = useRef<HTMLInputElement | null>(null);
  const trackFileRef = useRef<File | null>(null);
  const [trackFileSize, setTrackFileSize] = useState(0);

  /* Instrumental: the file lives on this device (IndexedDB, keyed
     by draft); its name, loop and first beat save with the draft.
     trackName can be set with no trackUrl: that is a reference
     whose file is not on this device yet, and track. says so. */
  const [trackName, setTrackName] = useState("");
  const [trackUrl, setTrackUrl] = useState<string | null>(null);
  const [trackDuration, setTrackDuration] = useState(0);
  const [trackTime, setTrackTime] = useState(0);
  const [trackError, setTrackError] = useState("");
  const [loopWhole, setLoopWhole] = useState(true);
  /* what comes round while you write: the beat, only the part you're in, or nothing: once through, and stop. how you like it, not part of the song */
  const [round, setRound] = useState<Round>(() => {
    try {
      const r = localStorage.getItem("draft-round");
      return r === "part" || r === "once" ? r : "beat";
    } catch {
      return "beat";
    }
  });
  const [loopStart, setLoopStart] = useState(0);
  const [loopEnd, setLoopEnd] = useState(0);
  const [trackVolume, setTrackVolume] = useState(0.9);
  const [beatOffset, setBeatOffset] = useState(0);
  const [trackClickOn, setTrackClickOn] = useState(false);
  const [peaks, setPeaks] = useState<number[]>([]);
  // Snap to whole bars by default: dragging a loop lands on bar lines
  // straight away, so marking a verse or chorus is one drag.
  const [snapMode, setSnapMode] = useState<"off" | "beat" | "bar">("bar");
  const [markMsg, setMarkMsg] = useState("");
  /* waveform zoom: 1 = whole track fits, up to 32x. waveViewStart
     is the track time at the left edge of the waveform box. Holding
     the waveform and pushing slides the track under the fixed loop
     markers, which can take the view past either end of the file;
     zooming, the pan slider and fit pull it back inside. */
  const [waveZoom, setWaveZoom] = useState(1);
  const [waveViewStart, setWaveViewStart] = useState(0);
  const [trackDetailsOpen, setTrackDetailsOpen] = useState(false);
  /* buzz when a loop handle lands on a new bar. Android and some
     browsers expose navigator.vibrate; iPhone Safari does not, so
     there the tick falls back to toggling a hidden native switch,
     which iOS answers with a light haptic where it allows it. */
  const [hapticsOn, setHapticsOn] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("draft-haptics") !== "off";
    } catch {
      return true;
    }
  });
  const hapticsOnRef = useRef(hapticsOn);
  hapticsOnRef.current = hapticsOn;
  const lastTickRef = useRef(0);
  const switchLabelRef = useRef<HTMLLabelElement | null>(null);
  const loopPosRef = useRef({ start: 0, end: 0 });
  const laneAtRef = useRef<{ i: number; zero: number } | undefined>(undefined);
  /* landscape flip. The split layout keys off the measured viewport,
     not an orientation media query alone: in-app browsers can report
     a height that misses a max-height cut-off, and some never rotate
     the page at all. flip. forces sideways either way; if the
     viewport is still portrait the page itself turns (app-rotated),
     so turning the phone still lands on a landscape page. */
  const [sideways, setSideways] = useState(false);
  useEffect(() => {
    const measure = () =>
      setViewport((prev) => {
        const next = { w: window.innerWidth, h: window.innerHeight };
        return prev.w === next.w && prev.h === next.h ? prev : next;
      });
    const measureSoon = () => {
      measure();
      window.requestAnimationFrame(measure);
      window.setTimeout(measure, 120);
      window.setTimeout(measure, 400);
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measureSoon);
    window.visualViewport?.addEventListener("resize", measure);
    const mq = window.matchMedia("(orientation: landscape)");
    mq.addEventListener?.("change", measureSoon);
    window.screen?.orientation?.addEventListener?.("change", measureSoon);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measureSoon);
      window.visualViewport?.removeEventListener("resize", measure);
      mq.removeEventListener?.("change", measureSoon);
      window.screen?.orientation?.removeEventListener?.("change", measureSoon);
    };
  }, []);
  useEffect(() => {
    try {
      window.localStorage.setItem("draft-haptics", hapticsOn ? "on" : "off");
    } catch {
      /* the toggle still works for this visit */
    }
  }, [hapticsOn]);
  useEffect(() => {
    try {
      keepShown("draft-syllables", showSyllables);
      keepShown("draft-rhymes", showRhymes);
      window.localStorage.setItem("draft-times", showTimes ? "on" : "off");
      window.localStorage.setItem("draft-rhyme-help", rhymeHelp ? "on" : "off");
      window.localStorage.setItem("draft-grid", showGrid ? "on" : "off");
    } catch {
      /* the toggles still work for this visit */
    }
  }, [showSyllables, showRhymes, showTimes, rhymeHelp, showGrid]);
  const autoLandscape =
    viewport.w > viewport.h && viewport.h <= 720 && viewport.w >= 600;
  /* the wave fills the screen: from its button, or by turning the phone while the beat is open */
  const [bigAsked, setBigAsked] = useState(false);
  const [bigShut, setBigShut] = useState(false);
  const [fine, setFine] = useState(false);
  const onItsSide = viewport.w > viewport.h && !desk && viewport.h <= 500;
  const bigWave = Boolean(trackUrl) && sheet === "track" && (bigAsked || (onItsSide && !bigShut));
  useEffect(() => {
    if (sheet !== "track") { setBigAsked(false); setBigShut(false); }
  }, [sheet]);
  // turned back upright: the page goes back to how it was
  useEffect(() => { if (!onItsSide) { setBigAsked(false); setBigShut(false); } }, [onItsSide]);
  const effectiveLandscape = !desk && (sideways || autoLandscape || bigWave);
  const rotatedStage = !desk && (sideways || bigWave) && viewport.w <= viewport.h;
  const rotatedStageRef = useRef(false);
  rotatedStageRef.current = rotatedStage;
  // The track sheet overlays the pad in portrait, so opening it
  // never squeezes the words. Sideways with a track loaded, the
  // waveform sits beside the pad instead: that is what flip. is for.
  const trackSheetOpen = sheet === "track";
  const paned = desk && sheet !== "write" && sheet !== "voice" && !bigWave;
  const effectiveTrackOpen = trackSheetOpen || effectiveLandscape;
  const splitOpenRef = useRef(false);
  splitOpenRef.current = paned || (effectiveLandscape && Boolean(trackUrl) && sheet !== "voice" && !bigWave);
  // one panel at a time: opening anything puts the rhymes away
  useEffect(() => { if (desk && sheet !== "write") { setQuick(null); setRhymeOpen(false); } }, [desk, sheet]);
  const [detection, setDetection] = useState<TempoEstimate | null>(null);
  const [detectionStatus, setDetectionStatus] = useState<
    "idle" | "listening" | "done" | "failed"
  >("idle");
  const [detectionApplied, setDetectionApplied] = useState(false);
  const [detectionDismissed, setDetectionDismissed] = useState(false);
  const [tempoBeforeDetection, setTempoBeforeDetection] = useState<{
    tempo: number;
    beatOffset: number;
  } | null>(null);
  // A tempo the writer set themselves (by hand, by tapping, or saved in
  // the draft they opened) is never overwritten by detection without
  // them confirming. Only the untouched default can be replaced.
  const tempoUserSetRef = useRef(false);
  const beatOffsetRef = useRef(0);
  const bufferRef = useRef<AudioBuffer | null>(null);
  // Playback runs through a media element so iOS keeps it going when
  // you leave the app or lock the phone. preparedKeyRef says what the
  // element currently holds (whole track, a sliced loop, or the click
  // loop); offsetRef maps element time back to track time.
  const intendedRef = useRef(false);
  // Which engine is sounding right now: Web Audio in front
  // (gapless), the media element behind (background-proof), or
  // neither. wa* describe the sounding Web Audio source so the
  // playhead can be read off the audio clock.
  const engineRef = useRef<"webaudio" | "element" | null>(null);
  const waSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const waGainRef = useRef<GainNode | null>(null);
  const waStartCtxRef = useRef(0);
  const waStartPosRef = useRef(0);
  const waLoopRef = useRef({ start: 0, end: 0, kind: "track" as "track" | "click", once: false });
  const waKeyRef = useRef("");
  const laneRef = useRef<{ source: AudioBufferSourceNode; gain: GainNode; key: string; level: number } | null>(null);
  const laneTok = useRef(0);
  const [withVoice, setWithVoice] = useState(false);
  const withVoiceRef = useRef(false);
  // a beat with takes sits a little lower, so there is room for both and it never jumps when you change over
  const roomRef = useRef(1);
  const clickBufferCacheRef = useRef<{ key: string; buffer: AudioBuffer } | null>(null);
  const preparedKeyRef = useRef("");
  const preparedKindRef = useRef<"whole" | "slice" | "seek" | "click" | "">("");
  const offsetRef = useRef(0);
  const loopBlobUrlRef = useRef<string | null>(null);
  const prepareTokenRef = useRef(0);
  const swappingRef = useRef(false);
  const desiredPosRef = useRef(0);
  const [backgroundMsg, setBackgroundMsg] = useState("");
  const playingRef = useRef(false);
  const loopRef = useRef<Heard>({ whole: true, start: 0, end: 0, at: 0, once: false });
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    mode: "start" | "end" | "body";
    fromX: number;
    fromY: number;
    moved: boolean;
    // For "body": the view and loop as they were when the thumb
    // landed, so the track slides under markers that stay put on
    // screen, measured from the grab point with no drift.
    origViewStart: number;
    origStart: number;
    origEnd: number;
    origWhole: boolean;
  } | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
    centerTime: number;
  } | null>(null);
  const trackElRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const startWordsRef = useRef<HTMLInputElement | null>(null);
  const startBeatRef = useRef<HTMLInputElement | null>(null);
  const startMemoRef = useRef<HTMLInputElement | null>(null);
  const trackUrlRef = useRef<string | null>(null);

  const [playing, setPlaying] = useState(false);
  const [playingSectionStart, setPlayingSectionStart] = useState(0);

  const sections = parseSections(lines);
  const focusSection = sectionForLine(sections, focusLine);
  // With a track playing, sections advance by bars from the first beat.
  const syncBarSeconds = (beatsPerBar * 60) / tempo;
  const structureBars = sections.reduce(
    (sum, section) => sum + sectionDuration(section, loopBars),
    0,
  );
  const barsIntoTrack = Math.max(0, (trackTime - beatOffset) / syncBarSeconds);
  const barsIntoStructure =
    structureBars > 0 ? barsIntoTrack % structureBars : 0;
  let syncedSection = sections[0];
  let syncedBarInSection = 0;
  {
    let cursor = 0;
    for (const section of sections) {
      const duration = sectionDuration(section, loopBars);
      if (barsIntoStructure < cursor + duration) {
        syncedSection = section;
        syncedBarInSection = Math.floor(barsIntoStructure - cursor);
        break;
      }
      cursor += duration;
    }
  }
  // Whole track playing: sections advance with the track. A looped
  // part repeats inside one section, so the section you pressed
  // play from stays lit instead of cycling the whole structure.
  const playingSection =
    trackUrl && playing && loopWhole && round !== "part" && syncedSection
      ? syncedSection
      : sectionForLine(sections, playingSectionStart);
  const activeSection = playing ? playingSection : focusSection;
  const activeBars = sectionDuration(activeSection, loopBars);
  const activeLabel = sectionLabel(activeSection, sections.length);
  const focusMarker = parseMarker(lines[focusLine] ?? "");
  /* Rhyme analysis of the whole pad: a scheme letter per lyric
     line (capital rhymes, small is a near rhyme), syllable
     counts, and each section's scheme and pattern. Recomputed
     as the words change; the pad is small enough. */
  const rhymeAnalysis = useMemo(
    () =>
      analyseSections(lines, parseSections(lines), (line) =>
        parseMarker(line) !== null,
      ),
    [lines],
  );
  const focusSectionIndex = Math.max(
    0,
    sections.findIndex((s) => focusLine >= s.start && focusLine < s.end),
  );
  const focusSectionRhyme = rhymeAnalysis.sections[focusSectionIndex];
  const focusLineRhyme = rhymeAnalysis.byLine.get(focusLine);
  const focusEndWord = endWord(lines[focusLine] ?? "");
  const rhymeWord = rhymeTarget ?? focusEndWord;
  const focusInternalRhymes = useMemo(
    () => internalRhymes(lines[focusLine] ?? ""),
    [lines, focusLine],
  );

  const rhymeSwitches: [string, string, boolean, () => void][] = [
    ["syllables", "how many, in the margin", showSyllables, () => setShowSyllables((v) => !v)],
    ["rhyme letters", "the scheme, in the margin", showRhymes, () => setShowRhymes((v) => !v)],
    ["grid", "a box for each syllable, in rhyme.", showGrid, () => setShowGrid((v) => !v)],
  ];

  // Tap a word and it goes in where the cursor is, or at the end
  // of the line if the cursor hasn't been there. It is an edit
  // like any other, so the pad's own undo takes it back.
  function putRhymeWord(word: string) {
    const line = focusLine, now = linesRef.current, value = now[line] ?? "";
    if (parseMarker(value)) {
      setPadMsg("that line is a section marker. tap a line of words first.");
      return;
    }
    let at = caretRef.current === line ? Math.min(rowRefs.current.get(line)?.selectionEnd ?? value.length, value.length) : value.length;
    // never in the middle of a word
    while (at > 0 && at < value.length && /[\p{L}\p{N}'’]/u.test(value[at] ?? "") && /[\p{L}\p{N}'’]/u.test(value[at - 1] ?? "")) at++;
    const before = value.slice(0, at), after = value.slice(at);
    const put = `${before && !/[\s(“"[-]$/.test(before) ? " " : ""}${word}${after && !/^[\s,.!?;:)”"\]-]/.test(after) ? " " : ""}`;
    const next = [...now];
    while (next.length <= line) next.push("");
    next[line] = before + put + after;
    const offset = at + put.length;
    applyPadEdit(next, { line, offset }, "word", `'${word}' is in line ${line + 1}.`);
    tick(15, true);
  }
  /* rhyme. on the pad. a highlighted word is swapped by the one you tap.
     with nothing highlighted it's the word you're on, or the last one
     written when the line is empty, and the one you tap goes in */
  type Quick = { word: string; line: number; from: number; to: number; swap: boolean; now: string; parts?: { word: string; from: number; to: number; now: string }[] };
  const [quick, setQuick] = useState<Quick | null>(null);
  /* what's highlighted on a line, one word or several, or the word the cursor is on */
  function rhymeAt(line: number, a: number, z: number): Quick | null {
    const value = linesRef.current[line] ?? "", picked = a < z;
    const words = [...value.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu)].map((m) => ({ word: m[0], now: m[0], from: m.index, to: m.index + m[0].length }));
    const over = picked ? words.filter((x) => x.from < z && x.to > a) : [], hit = over.length ? over[over.length - 1] : picked ? undefined : (words.find((x) => x.from <= a && x.to >= a) ?? [...words].reverse().find((x) => x.to <= a) ?? words[0]);
    if (!hit) return null;
    if (over.length < 2) return { ...hit, line, swap: picked };
    const from = (over[0] as typeof hit).from, word = value.slice(from, hit.to);
    return { word, now: word, line, from, to: hit.to, swap: true, parts: over };
  }
  // on a laptop the words are already in view, so what you opened beside them stays until you close it
  const toWords = () => { if (!desk) setSheet("write"); };
  const typedAt = useRef(0);
  function quickRhyme() {
    if (desk && sheet !== "write") setSheet("write");
    if (quick) return setQuick(null);
    if (rhymeOpen) return setRhymeOpen(false);
    const line = focusLine, value = linesRef.current[line] ?? "", el = caretRef.current === line ? rowRefs.current.get(line) : undefined;
    if (parseMarker(value)) return setPadMsg("that line is a section marker. tap a line of words first.");
    let to = rhymeAt(line, el?.selectionStart ?? value.length, el?.selectionEnd ?? value.length), word = "";
    if (!to) for (let i = line - 1; i >= 0 && !word; i--) if (!parseMarker(linesRef.current[i] ?? "")) word = endWord(linesRef.current[i] ?? "");
    if (!to && word) to = { word, now: word, line, from: 0, to: 0, swap: false };
    // nothing written: the dictionary itself, with a box to type a word in
    if (!to) return rhymeOpen ? setRhymeOpen(false) : openRhyme();
    setMarking(false);
    setRhymeOpen(false);
    setPadMsg("");
    setQuick(to);
  }
  /* it's open and you go to another word, or highlight a few: it goes with you */
  const quickWait = useRef(0), quickHush = useRef(0), quickR = useRef<() => void>(() => {});
  quickR.current = () => {
    const line = caretRef.current, el = line == null ? undefined : rowRefs.current.get(line), more = rhymeOpen && Boolean(rhymeFrom);
    if (line == null || !el || document.activeElement !== el || (!quick && !more) || selectMode || parseMarker(linesRef.current[line] ?? "")) return;
    const a = el.selectionStart ?? 0, z = el.selectionEnd ?? 0, was = quick ?? rhymeFrom, to = rhymeAt(line, a, z);
    if (more) {
      if (to && (to.line !== was?.line || to.from !== was.from || to.to !== was.to)) (setRhymeFrom(to), setRhymeTarget(cleanWord((to.parts?.[to.parts.length - 1] ?? to).word)));
      return;
    }
    // an empty line: the same rhymes, and the one you tap goes in here
    if (!to) return was && (was.line !== line || was.swap) ? setQuick({ word: (was.parts?.[was.parts.length - 1] ?? was).word, now: "", line, from: 0, to: 0, swap: false }) : undefined;
    if (was && was.line === line && was.swap === to.swap && was.from === to.from && was.to === to.to) return;
    setPadMsg("");
    setQuick(to);
  };
  function followWord() {
    if ((!quick && !rhymeOpen) || performance.now() < quickHush.current) return;
    window.clearTimeout(quickWait.current);
    quickWait.current = window.setTimeout(() => quickR.current(), performance.now() - typedAt.current < 400 ? 700 : 160); // when the highlight, or the typing, has settled
  }
  function putQuick(word: string, part?: number) {
    quickHush.current = performance.now() + 500; // the cursor moves by itself now: that isn't you picking a word
    window.clearTimeout(quickWait.current);
    if (!quick?.swap) return putRhymeWord(word);
    const { line } = quick, at = (part != null && quick.parts?.[part]) || quick, now = linesRef.current, value = now[line] ?? "", was = value.slice(at.from, at.to);
    if (!was || was !== at.now || value.slice(quick.from, quick.to) !== quick.now) return setPadMsg(quick.parts ? "those words have changed since. highlight them again." : "that word has changed since. highlight it again.");
    const put = /^\p{Lu}/u.test(was) ? word.charAt(0).toUpperCase() + word.slice(1) : word, next = [...now], by = put.length - was.length, end = quick.to + by;
    next[line] = value.slice(0, at.from) + put + value.slice(at.to);
    applyPadEdit(next, { line, offset: end }, "word", `'${put}' is in, for '${was}'.`);
    setPendingFocus({ index: line, caret: quick.from, selectTo: end });
    // one of the words, or one word in place of them all
    const parts = part == null ? undefined : quick.parts?.map((x, i) => (i === part ? { ...x, to: x.to + by, now: put } : i > part ? { ...x, from: x.from + by, to: x.to + by } : x));
    setQuick({ ...quick, to: end, now: next[line].slice(quick.from, end), parts });
    tick(15, true);
  }
  useEffect(() => {
    if (!quick && !rhymeOpen) return;
    const out = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      setQuick(null);
      setRhymeOpen(false);
    };
    // however it was picked: a mouse, the phone's own handles, or the arrow keys
    const moved = () => followR.current();
    window.addEventListener("keydown", out);
    document.addEventListener("selectionchange", moved, true);
    return () => {
      window.removeEventListener("keydown", out);
      document.removeEventListener("selectionchange", moved, true);
    };
  }, [quick, rhymeOpen]);
  const followR = useRef(followWord);
  followR.current = followWord;
  // more. came from the short list, so back. goes there, if that word is still where it was
  const [rhymeFrom, setRhymeFrom] = useState<typeof quick>(null);
  function rhymeBack() {
    const f = rhymeFrom, same = f && f.line === focusLine && (!f.to || (linesRef.current[f.line] ?? "").slice(f.from, f.to) === f.now);
    setRhymeOpen(false);
    setRhymeFrom(null);
    if (same) setQuick(f);
  }
  playingRef.current = playing;
  beatOffsetRef.current = beatOffset;
  /* the stretch of the beat that is heard, for a part. bars are counted from the first beat, as the page counts them */
  // timing the words: the whole beat, once through, whatever goes round on the pad
  const timingRef = useRef(false), [timing, setTiming] = useState<number | null>(null), [timeSay, setTimeSay] = useState("");
  function loopFor(section: Section): Heard {
    if (timingRef.current) return { whole: true, start: 0, end: 0, at: 0, once: true };
    const region = !loopWhole && loopEnd > loopStart, all = trackDuration || bufferRef.current?.duration || 0, base: Heard = { whole: !region, start: region ? loopStart : 0, end: region ? loopEnd : 0, at: region ? loopStart : 0, once: false };
    if (!trackUrl || !all || round === "beat") return base;
    if (round === "once") return region ? { ...base, end: all, once: true } : { ...base, once: true };
    const i = sections.findIndex((s) => section.start >= s.start && section.start < s.end), used = sections.slice(0, Math.max(0, i)).filter((s) => s.markerLine != null || lines.slice(s.start, s.end).some((l) => l.trim()));
    return { whole: false, once: false, ...partOfBeat(region ? loopStart : beatOffset, region ? loopEnd : all, used.reduce((n, s) => n + sectionDuration(s, loopBars), 0) * syncBarSeconds, sectionDuration(section, loopBars) * syncBarSeconds, syncBarSeconds) };
  }
  const roundPart = playing ? sectionForLine(sections, playingSectionStart) : focusSection, heard = loopFor(roundPart);
  const roundName = roundPart.markerLine != null || sections.length > 1 ? sectionLabel(roundPart, sections.length).replace(/\.$/, "") : `${sectionDuration(roundPart, loopBars)} bars`;
  loopRef.current = heard;
  laneAtRef.current = round === "part" && trackUrl ? { i: sections.indexOf(roundPart), zero: heard.at - heard.start } : undefined;
  function turnRound(to: Round) {
    if (to === "part" && playing) setPlayingSectionStart(focusSection.start);
    setRound(to);
    try {
      localStorage.setItem("draft-round", to);
    } catch {
      /* it holds for this visit */
    }
  }
  loopPosRef.current = { start: loopStart, end: loopEnd };

  const idRef = useRef<number | null>(null);
  const sessionRef = useRef(0);
  const lastSavedRef = useRef<string | null>(null);
  const snapshotRef = useRef("");
  const rowRefs = useRef(new Map<number, HTMLTextAreaElement>());
  const linesRef = useRef(lines);
  linesRef.current = lines;
  const lineTimingsRef = useRef(lineTimings);
  lineTimingsRef.current = lineTimings;
  const focusLineRef = useRef(focusLine);
  focusLineRef.current = focusLine;
  const padRef = useRef<HTMLElement | null>(null);
  const [pendingFocus, setPendingFocus] = useState<{
    index: number;
    caret: number;
    selectTo?: number;
  } | null>(null);

  const body = bodyFromLines(lines);
  // The snapshot is everything that saves with the draft: words,
  // tempo, and the instrumental's name, loop and first beat.
  // Moving a loop handle is a change worth saving, like a word.
  const padSnapshot: PadSnapshot = {
    title,
    body,
    lineTimings: trimLineTimings(lineTimings, lines.length),
    tempo,
    loopBars,
    beatsPerBar,
    trackName: trackName.slice(0, 300),
    trackDuration: round3(trackDuration),
    loopWhole,
    loopStart: round3(loopStart),
    loopEnd: round3(loopEnd),
    beatOffset: round3(beatOffset),
    ...(voice ? { voice } : {}),
  };
  const snapshot = JSON.stringify(padSnapshot);
  snapshotRef.current = snapshot;
  const padSnapshotRef = useRef(padSnapshot);
  padSnapshotRef.current = padSnapshot;
  const titleRef = useRef(title);
  titleRef.current = title;
  const recoveryRef = useRef(recovery);
  recoveryRef.current = recovery;

  /* ----- voices: freestyle., voice. and finish. live in Voice.tsx ----- */

  const voiceEnv: VoiceEnv = {
    draft: activeId,
    loaded, voice, setVoice, title, tempo, beatsPerBar, loopBars,
    sections: sections.map((s) => ({
      name: s.name,
      bars: sectionDuration(s, loopBars),
      marked: s.markerLine != null,
      lines: lines.slice(s.markerLine != null ? s.start + 1 : s.start, s.end).filter((l) => l.trim()).length,
    })),
    at: focusSectionIndex,
    round: trackUrl ? round : "beat", turn: heard, turnName: roundName,
    trackName, hasTrack: Boolean(trackUrl), whole: loopWhole, loopStart, loopEnd, duration: trackDuration, beatOffset,
    buffer: () => bufferRef.current,
    ctx: ensureAudioCtx,
    stopBeat: () => {
      if (intendedRef.current || playingRef.current) stopLoop();
    },
    addWords,
  };
  const v = useVoice(voiceEnv);
  const vRef = useRef(v);
  vRef.current = v;
  const hasVoice = v.takes.some((t) => !t.gone);
  roomRef.current = hasVoice ? 0.8 : 1;
  // recording says where you should be. playing, it's the line you tapped a time for
  const [lit, setLit] = useState<number | null>(null), [beatNow, setBeatNow] = useState(0), touched = useRef(0);
  const cue = cueNow() ?? (lit != null && showTimes ? { on: lit } : null);
  // marking parts on the pad. over the line you're on, or under it when it's the last thing written
  const [tempoOpen, setTempoOpen] = useState(false), [marking, setMarking] = useState(false), [markSide, setMarkSide] = useState<{ line: number; above: boolean } | null>(null);
  useEffect(() => {
    const pad = padRef.current;
    if (!(marking || quick || sheet === "voice") || !pad) return;
    // what's under the pad grows as it fills, so keep the line in view as the pad shrinks
    const see = () => scrollLineIntoPad(focusLine, "nearest"), watch = new ResizeObserver(see);
    see();
    watch.observe(pad);
    return () => watch.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marking, quick, focusLine, sheet]);
  // the freestyle question goes as soon as you do anything else. it never holds a button shut
  const askOff = v.setAsk;
  useEffect(() => { if (sheet !== "write" || marking || quick || rhymeOpen || tempoOpen) askOff(false); }, [sheet, marking, quick, rhymeOpen, tempoOpen, askOff]);
  useEffect(() => { if (playing) askOff(false); }, [playing, askOff]);
  // going somewhere else shuts what was open under the words
  useEffect(() => {
    if (sheet !== "write") setTempoOpen(false);
    if (sheet === "write") return;
    setMarking(false);
    setQuick(null);
    setRhymeOpen(false);
  }, [sheet]);
  const markText = (lines[focusLine] ?? "").trim(), markAbove = markSide?.line === focusLine ? markSide.above : lines.slice(focusLine + 1).some((l) => l.trim());
  // the line you should be on stays in view while you record
  useEffect(() => {
    // never while you're in the words: typing or looking about, the page stays where you put it
    if (cue?.on != null && (v.mode === "rec" || Date.now() - touched.current > 5000)) scrollLineIntoPad(cue.on, "center");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cue?.on]);

  /* the line you should be on:
     by the times you tapped if every line there has one, else spread
     evenly over the part. a pad with no parts has no end, so no guess */
  function cueNow(): { on: number | null } | null {
    if (v.mode !== "rec") return null;
    const plan = v.plan(), only = plan.parts.find((x) => x.key === v.now.id), b = plan.beat, span = b.kind === "track" ? b.b - b.a : 0;
    let on: number | null = null;
    for (const part of only ? [only] : plan.parts) {
      const s = sections[part.i], sung: number[] = [];
      if (!s) continue;
      for (let i = s.start; i < (plan.marked ? s.end : lines.length); i++) {
        const text = lines[i] ?? "";
        if (text.trim() && !parseMarker(text)) sung.push(i);
      }
      if (!sung.length) continue;
      const t = v.now.t, tapped = sung.map((i) => lineTimings[i]);
      if (tapped.every((x) => x != null)) {
        const at = (x: number) => (b.kind !== "track" ? x : b.wrap && span > 0 ? part.start + ((((x - b.a - part.start) % span) + span) % span) : x - b.a);
        if (t >= part.start && t < part.end) sung.forEach((i, n) => { if (at(tapped[n] as number) <= t) on = i; });
        if (on == null && t < part.end) on = sung[0] as number;
      } else if (plan.marked && t < part.end && (t >= part.start || on == null) && (only || t >= part.start || part === plan.parts[0])) {
        const size = sung.map((i) => (lines[i] ?? "").trim().length + 4), all = size.reduce((x, y) => x + y, 0);
        let edge = part.start;
        on = sung[0] as number;
        sung.forEach((i, n) => {
          if (t >= edge) on = i;
          edge += ((part.end - part.start) * (size[n] ?? 0)) / all;
        });
      }
    }
    return { on };
  }

  // New words go after the last thing written, never over it.
  function addWords(words: string[], say = "kept. it's on your pad.") {
    const base = [...linesRef.current];
    while (base.length > 0 && (base[base.length - 1] ?? "").trim() === "") base.pop();
    const next = [...base, ...words];
    if (bodyFromLines(next).length > 50000) {
      setBackgroundMsg("that is more than one draft holds, so it wasn't added. the words are on your clipboard if the phone allows it.");
      void copyText(words.join("\n"));
      return;
    }
    applyPadEdit(next, { line: next.length - 1, offset: (next[next.length - 1] ?? "").length }, "new words", say);
    setSheet("write");
  }

  // The blank pad's way in: a note from anywhere, straight on.
  async function pasteOn() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) return setBackgroundMsg("the clipboard looks empty. copy your note first, then tap paste words. again.");
      addWords(parseImportedWords(text).lines, "pasted.");
    } catch {
      setBackgroundMsg("the phone didn't hand over the clipboard. hold your finger on the first line, then tap paste.");
    }
  }

  /* ----- saving ----- */

  /* Saves run one at a time, in order. Two overlapping saves of a
     brand-new draft would both arrive with no id and create two
     drafts; a queued save instead waits, then sends the latest
     words against the id the first save came back with. A failed
     save retries on its own until it lands, so "it will retry"
     is true even if the writer stops typing. */
  type SaveJob = { session: number; snapshot: string; id: number | null };
  const newBackupRef = useRef(-1); // the session that last backed up a draft with no id yet
  const saveInFlightRef = useRef(false);
  const saveQueuedRef = useRef<SaveJob[]>([]);
  const saveRetryRef = useRef<number | null>(null);
  // The row id each session's first save came back with, so a
  // queued save for a draft the writer has already left still
  // lands on that draft instead of creating a second copy.
  const sessionIdsRef = useRef(new Map<number, number>());

  const saveMutation = useMutation({
    mutationFn: (vars: SaveJob) => {
      const parsed = JSON.parse(vars.snapshot) as PadSnapshot;
      return api.saveDraft({ id: vars.id, ...parsed }, vars.session);
    },
    onSuccess: (data, vars) => {
      void queryClient.invalidateQueries({ queryKey: ["drafts"] });
      sessionIdsRef.current.set(vars.session, data.draft.id);
      // A brand-new draft just got its id: move its kept
      // instrumental from the new-draft slot to its own key.
      if (vars.id == null) {
        void moveTrackEntry(trackKeyFor(null), trackKeyFor(data.draft.id));
      }
      if (vars.session === sessionRef.current) {
        idRef.current = data.draft.id;
        setActiveId(data.draft.id);
        lastSavedRef.current = vars.snapshot;
        if (snapshotRef.current === vars.snapshot) {
          setSaveStatus("saved.");
          if (newBackupRef.current === vars.session) removeLocalBackup(null);
        } else if (newBackupRef.current === vars.session) {
          // You wrote on while a new draft was being saved for the
          // first time. Its backup has no id, so move the newest words
          // to one that has, or the old one is offered back for ever.
          if (writeLocalBackup({ id: data.draft.id, at: new Date().toISOString(), pad: padSnapshotRef.current })) removeLocalBackup(null);
        }
        if (newBackupRef.current === vars.session) newBackupRef.current = -1;
      }
      // These exact words are saved now, so the local backup of them
      // has done its job, whichever draft you're on by now.
      removeLocalBackup(data.draft.id, vars.snapshot);
      removeLocalBackup(null, vars.snapshot);
    },
    onError: (error, vars) => {
      const gone =
        error instanceof Error && error.message.includes("that draft is gone");
      if (vars.session === sessionRef.current) {
        setSaveStatus(
          gone
            ? "that draft was deleted. these words are kept on this device, in menu. drafts. recovery."
            : "not saved yet. your words are kept on this device. it will retry.",
        );
        if (gone) {
          // Never resurrect a deleted draft by saving, but never
          // lose the words either: they go to recovery.
          pushRecovery(
            `words from a deleted draft (${titleRef.current.trim() || "untitled."})`,
            padSnapshotRef.current,
          );
        }
      }
      if (!gone && saveRetryRef.current == null) {
        saveRetryRef.current = window.setTimeout(() => {
          saveRetryRef.current = null;
          // Retry the newest words for that session, not the stale
          // snapshot that failed.
          if (vars.session === sessionRef.current) {
            queueSave({
              session: vars.session,
              snapshot: snapshotRef.current,
              id: idRef.current,
            });
          } else {
            queueSave(vars);
          }
        }, 3000);
      }
    },
    onSettled: () => {
      saveInFlightRef.current = false;
      const next = saveQueuedRef.current.shift();
      if (next) queueSave(next);
    },
  });
  const saveMutateRef = useRef(saveMutation.mutate);
  saveMutateRef.current = saveMutation.mutate;

  function queueSave(job: SaveJob) {
    if (saveInFlightRef.current) {
      // Keep only the newest queued job per session; an older
      // queued snapshot for the same draft is already out of date.
      // Jobs for other drafts (switching mid-save) stay queued.
      const queue = saveQueuedRef.current;
      const existing = queue.findIndex((q) => q.session === job.session);
      if (existing >= 0) queue[existing] = job;
      else queue.push(job);
      return;
    }
    saveInFlightRef.current = true;
    // A queued job for the current session may predate the id its
    // first save returned; send it against the known id instead
    // of creating a second draft.
    const id =
      job.id ??
      sessionIdsRef.current.get(job.session) ??
      (job.session === sessionRef.current ? idRef.current : null);
    saveMutateRef.current({ ...job, id });
  }

  function flushSave() {
    if (lastSavedRef.current != null && snapshotRef.current !== lastSavedRef.current) {
      queueSave({
        session: sessionRef.current,
        snapshot: snapshotRef.current,
        id: idRef.current,
      });
    }
  }
  const flushSaveRef = useRef(flushSave);
  flushSaveRef.current = flushSave;

  // Leaving the app or coming back online: get the words saved,
  // and make sure the local backup holds the newest pad even if
  // the save never lands.
  useEffect(() => {
    const flush = () => {
      if (snapshotRef.current !== lastSavedRef.current) {
        if (idRef.current == null) newBackupRef.current = sessionRef.current;
        writeLocalBackup({
          id: idRef.current,
          at: new Date().toISOString(),
          pad: padSnapshotRef.current,
        });
      }
      flushSaveRef.current();
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("online", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("online", flush);
    };
  }, []);


  /* ----- local backup, recovery, restoring a pad ----- */

  // Every change lands in the local backup first. If the server
  // save then fails, or the tab is killed, the words are still
  // on this device and offered back at the next open.
  useEffect(() => {
    if (!loaded) return;
    if (snapshot === lastSavedRef.current) return;
    // Debounced so dragging a loop handle does not rewrite the
    // backup on every move; pagehide writes it straight away.
    const timer = setTimeout(() => {
      if (idRef.current == null) newBackupRef.current = sessionRef.current;
      writeLocalBackup({
        id: idRef.current,
        at: new Date().toISOString(),
        pad: padSnapshotRef.current,
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [snapshot, loaded]);

  function pushRecovery(
    label: string,
    pad: PadSnapshot,
    options?: { trackKey?: string; ownsTrack?: boolean },
  ): RecoveryEntry {
    const entry: RecoveryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      label,
      at: new Date().toISOString(),
      pad,
      trackKey: options?.trackKey ?? trackKeyFor(idRef.current),
      ownsTrack: options?.ownsTrack ?? false,
    };
    const next = [entry, ...recoveryRef.current].slice(0, 5), pushedOut = recoveryRef.current.slice(4);
    recoveryRef.current = next;
    for (const old of pushedOut) letVoiceGo(old);
    setRecovery(next);
    writeRecovery(next);
    setLastRecoveryId(entry.id);
    return entry;
  }

  // A deleted draft's voices go with its last recovery copy, and
  // only if no draft still uses them.
  function letVoiceGo(entry: RecoveryEntry) {
    const k = entry.pad.voice;
    if (!k || k === padSnapshotRef.current.voice || recoveryRef.current.some((e) => e.id !== entry.id && e.pad.voice === k)) return;
    void api
      .listDrafts({})
      .then((r) => (r.drafts.some((d) => d.voice === k) || padSnapshotRef.current.voice === k || recoveryRef.current.some((e) => e.pad.voice === k) ? undefined : dropVoice(k)))
      .catch(() => {});
  }

  function dropRecovery(id: string, restored = false) {
    const dropped = recoveryRef.current.find((entry) => entry.id === id);
    if (dropped?.ownsTrack && dropped.trackKey) {
      void idbDelete("blobs", dropped.trackKey);
      void idbDelete("meta", dropped.trackKey);
    }
    const next = recoveryRef.current.filter((entry) => entry.id !== id);
    recoveryRef.current = next;
    setRecovery(next);
    writeRecovery(next);
    if (lastRecoveryId === id) setLastRecoveryId(null);
    if (dropped && !restored) letVoiceGo(dropped);
  }

  // Put a whole pad (words, tempo, loop, first beat, track
  // reference) into the editor, bringing its kept instrumental
  // back from this device when it is here.
  function applyPad(pad: PadSnapshot, sourceTrackKey?: string) {
    const { meta } = clampTrackMeta(pad);
    setTitle(pad.title.slice(0, 120));
    setLines(linesFromBody(pad.body));
    setLineTimings(trimLineTimings(pad.lineTimings ?? [], linesFromBody(pad.body).length));
    clearPadSelectionState();
    setTempo(clampNumber(Math.round(pad.tempo) || 92, 40, 240));
    tempoUserSetRef.current = true;
    setVoice(pad.voice ?? "");
    setLoopBars(clampNumber(Math.round(pad.loopBars) || 4, 1, 16));
    setBeatsPerBar(clampNumber(Math.round(pad.beatsPerBar) || 4, 2, 6));
    setFocusLine(0);
    if (trackFileRef.current && meta.trackName && meta.trackName === trackName) {
      // Same instrumental already loaded: only its loop moves.
      setLoopWhole(meta.loopWhole);
      setLoopStart(meta.loopStart);
      setLoopEnd(meta.loopEnd);
      setBeatOffset(meta.beatOffset);
      if (meta.trackDuration > 0) setTrackDuration(meta.trackDuration);
      return;
    }
    clearLoadedTrack();
    setTrackName(meta.trackName);
    setTrackDuration(meta.trackDuration);
    setLoopWhole(meta.loopWhole);
    setLoopStart(meta.loopStart);
    setLoopEnd(meta.loopEnd);
    setBeatOffset(meta.beatOffset);
    void restoreKeptTrack(meta, sourceTrackKey);
  }

  async function restoreKeptTrack(meta: TrackMeta, sourceTrackKey?: string) {
    const token = ++restoreTokenRef.current;
    const session = sessionRef.current;
    const targetKey = trackKeyFor(idRef.current);
    const sourceKey = sourceTrackKey ?? targetKey;
    const stored =
      (await idbGet<StoredTrack>("blobs", sourceKey)) ??
      (sourceKey === targetKey && meta.trackName ? await borrowedTrack(idRef.current, meta.trackName) : null);
    if (token !== restoreTokenRef.current || session !== sessionRef.current) return;
    const usable =
      stored &&
      stored.blob &&
      (sourceTrackKey != null ||
        (meta.trackName !== "" && stored.name === meta.trackName));
    if (usable && stored) {
      const file = new File([stored.blob], stored.name || meta.trackName || "instrumental", {
        type: stored.type || stored.blob.type || "audio/mpeg",
      });
      if (sourceKey !== targetKey) {
        void storeTrackBlob(targetKey, file);
        void idbPut("meta", targetKey, meta);
      }
      setTrackKeepMsg("");
      await pickTrack(file, {
        stayOnWrite: true,
        loopWhole: meta.loopWhole,
        loopStart: meta.loopStart,
        loopEnd: meta.loopEnd,
        beatOffset: meta.beatOffset,
        restored: true,
      });
      return;
    }
    if (meta.trackName) {
      setTrackKeepMsg(
        `${meta.trackName} belongs to this draft, but the file is not on this device. add it in menu. beat. and its loop and first beat come back.`,
      );
    } else {
      setTrackKeepMsg("");
    }
  }

  // Copy a track file into a recovery entry's own slot, so the
  // copy survives the draft's slot being overwritten or deleted.
  function stashTrackForRecovery(entry: RecoveryEntry, file: File) {
    const recoveryKey = `recovery-${entry.id}`;
    void storeTrackBlob(recoveryKey, file);
    updateRecoveryTrackKey(entry.id, recoveryKey);
  }

  function restoreRecovery(entry: RecoveryEntry, mode: "here" | "new") {
    if (mode === "new") {
      flushSave();
      loadDraft(null);
    }
    applyPad(entry.pad, entry.trackKey);
    dropRecovery(entry.id, true);
    setSheet("write");
    setPendingFocus({ index: 0, caret: 0 });
    setBackgroundMsg(
      mode === "new"
        ? "recovered as a new draft. it saves itself."
        : "put back. it saves itself.",
    );
  }

  function restoreBackup(backup: LocalBackup) {
    const existing =
      backup.id != null
        ? (draftsQuery.data?.drafts ?? []).find((d) => d.id === backup.id)
        : undefined;
    if (existing) {
      loadDraft(existing);
    } else {
      loadDraft(null);
    }
    applyPad(backup.pad, trackKeyFor(backup.id));
    setBackupOffer(null);
    setSheet("write");
    setBackgroundMsg("kept words put back. they save themselves now.");
  }

  useEffect(() => {
    if (!loaded || lastSavedRef.current == null) return;
    if (snapshot === lastSavedRef.current) {
      // changed and changed back: it is already saved, so say so
      setSaveStatus((was) => (was === "saving." ? "saved." : was));
      return;
    }
    if (body.length > 50000) {
      setSaveStatus(
        "too long to save as a draft. kept on this device. copy it out from drafts.",
      );
      return;
    }
    setSaveStatus("saving.");
    const session = sessionRef.current;
    const timer = setTimeout(() => {
      queueSave({ session, snapshot, id: idRef.current });
    }, 700);
    return () => clearTimeout(timer);
    // queueSave is rebuilt every render; snapshot is the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot, loaded, body.length]);

  /* ----- loading / switching drafts ----- */

  function padFromDraft(draft: Draft): PadSnapshot {
    const { meta } = clampTrackMeta({
      trackName: draft.trackName,
      trackDuration: draft.trackDuration,
      loopWhole: draft.loopWhole,
      loopStart: draft.loopStart,
      loopEnd: draft.loopEnd,
      beatOffset: draft.beatOffset,
    });
    return {
      title: draft.title,
      body: draft.body,
      lineTimings: draft.lineTimings,
      tempo: draft.tempo,
      loopBars: draft.loopBars,
      beatsPerBar: draft.beatsPerBar,
      ...meta,
      ...(draft.voice ? { voice: draft.voice } : {}),
    };
  }

  function loadDraft(draft: Draft | null) {
    sessionRef.current += 1;
    restoreTokenRef.current += 1;
    const next: PadSnapshot = draft
      ? padFromDraft(draft)
      : {
          title: "",
          body: "",
          lineTimings: [],
          tempo,
          loopBars,
          beatsPerBar,
          ...EMPTY_TRACK_META,
        };
    idRef.current = draft ? draft.id : null;
    if (draft) sessionIdsRef.current.set(sessionRef.current, draft.id);
    setActiveId(draft ? draft.id : null);
    setTitle(next.title);
    setLines(linesFromBody(next.body));
    setLineTimings(trimLineTimings(next.lineTimings ?? [], linesFromBody(next.body).length));
    clearPadSelectionState();
    setTempo(next.tempo);
    // a new song has no tempo of its own yet, so its beat can set it
    tempoUserSetRef.current = Boolean(draft);
    setVoice(next.voice ?? "");
    setLoopBars(next.loopBars);
    setBeatsPerBar(next.beatsPerBar);
    setFocusLine(0);
    // The previous draft's instrumental never carries over. This
    // draft's own comes back from this device if it is kept here;
    // if not, its name, loop and first beat still land, and
    // track. asks for the file.
    clearLoadedTrack();
    setTrackName(next.trackName);
    setTrackDuration(next.trackDuration);
    setLoopWhole(next.loopWhole);
    setLoopStart(next.loopStart);
    setLoopEnd(next.loopEnd);
    setBeatOffset(next.beatOffset);
    setTrackKeepMsg("");
    setConfirmRemoveTrack(false);
    setConfirmReplaceTrack(false);
    undoTrackRef.current = null;
    setUndoTrackLabel("");
    lastSavedRef.current = JSON.stringify(next);
    setSaveStatus(draft ? "saved." : "new draft.");
    setPartMsg("");
    setConfirmDeleteId(null);
    setConfirmClear(false);
    if (draft) void restoreKeptTrack(next);
  }

  useEffect(() => {
    if (loaded || !draftsQuery.data) return;
    // back to the draft, the sheet and the line you were on
    const left = readResume();
    const same = left ? draftsQuery.data.drafts.find((d) => d.id === left.id) : undefined;
    const first = same ?? draftsQuery.data.drafts[0];
    loadDraft(first ?? null);
    if (left && same) {
      const line = Math.max(0, Math.min(left.line, linesFromBody(padFromDraft(same).body).length - 1));
      setSheet(left.sheet);
      setFocusLine(line);
      window.setTimeout(() => scrollLineIntoPad(line, "nearest"), 80);
    }
    // A local backup that the server does not have yet (a save
    // failed, or the tab died) is offered back, not applied
    // silently and not thrown away.
    const offer = readLocalBackups().find((backup) => {
      const match =
        backup.id != null
          ? draftsQuery.data.drafts.find((d) => d.id === backup.id)
          : undefined;
      if (match) return JSON.stringify(padFromDraft(match)) !== JSON.stringify(backup.pad);
      return backup.pad.body.trim() !== "" || backup.pad.title.trim() !== "";
    });
    if (offer) {
      setBackupOffer(offer);
    } else {
      setBackupOffer(null);
      for (const backup of readLocalBackups()) removeLocalBackup(backup.id);
    }
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftsQuery.data, loaded]);

  useEffect(() => {
    if (!loaded || activeId == null) return;
    try {
      window.localStorage.setItem(RESUME_KEY, JSON.stringify({ id: activeId, sheet: sheet === "menu" ? "write" : sheet, line: focusLine }));
    } catch {
      /* private window: it opens on the newest draft */
    }
  }, [loaded, activeId, sheet, focusLine]);

  // "open in draft." on a dep. song. it is read, shown, and waits.
  useEffect(() => {
    if (!loaded) return;
    const asked = () =>
      void songAsked().then((hit) => {
        if (!hit) return;
        if ("draftId" in hit) {
          const draft = (draftsQuery.data?.drafts ?? []).find((d) => d.id === hit.draftId);
          if (draft && draft.id !== idRef.current) {
            flushSave();
            loadDraft(draft);
          }
          setSheet("write");
          return;
        }
        openPage("pack");
        if ("say" in hit) setPackMsg(hit.say);
        else void pickPackFile(hit.pack, hit.song);
      });
    if (location.hash === "#new") {
      history.replaceState(null, "", location.pathname);
      flushSave();
      loadDraft(null);
    } else if (location.hash === "#demo") {
      history.replaceState(null, "", location.pathname);
      void tryDemo();
    } else asked();
    window.addEventListener("hashchange", asked);
    return () => window.removeEventListener("hashchange", asked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const pendingDeleteRecoveryRef = useRef(new Map<number, string>());
  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteDraft({ id }),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: ["drafts"] });
      removeLocalBackup(id);
      if (id === idRef.current) {
        const rest = (draftsQuery.data?.drafts ?? []).filter((d) => d.id !== id);
        loadDraft(rest[0] ?? null);
      }
      setConfirmDeleteId(null);
      setBackgroundMsg("deleted. undo is below, and a copy stays in menu. drafts. recovery.");
    },
    onError: (_error, id) => {
      const entryId = pendingDeleteRecoveryRef.current.get(id);
      if (entryId) dropRecovery(entryId);
      pendingDeleteRecoveryRef.current.delete(id);
      setExportMsg("couldn't delete that one. it is still here.");
    },
  });

  function leaveDemo() {
    const d = draftsQuery.data?.drafts.find((x) => x.id === activeId);
    if (d) deleteDraftWithRecovery(d);
    else {
      stopLoop();
      loadDraft(null);
    }
  }

  function deleteDraftWithRecovery(draft: Draft) {
    const label =
      draft.title.trim() ||
      draft.body.split("\n").find((l) => l.trim())?.trim() ||
      "untitled.";
    // The copy (and its kept instrumental) go to recovery before
    // the server row goes, so delete is undoable after a reload.
    const entry = pushRecovery(`deleted draft: ${label}`, padFromDraft(draft), {
      trackKey: trackKeyFor(draft.id),
      ownsTrack: true,
    });
    pendingDeleteRecoveryRef.current.set(draft.id, entry.id);
    if (draft.id === activeId) stopLoop();
    deleteMutation.mutate(draft.id);
  }

  /* ----- the pad ----- */

  const displayCount = Math.max(12, lines.length + 2);
  // tap anywhere under the words and you're on the next line, not stranded further down
  const writeEnd = (lines[lines.length - 1] ?? "").trim() ? lines.length : Math.max(0, lines.length - 1);
  let lastWritten = lines.length - 1;
  while (lastWritten >= 0 && !(lines[lastWritten] ?? "").trim()) lastWritten--;

  function setLine(index: number, value: string) {
    setPadUndo(null);
    setPadMsg("");
    setLines((prev) => {
      const next = [...prev];
      while (next.length <= index) next.push("");
      next[index] = value;
      return next;
    });
  }


  /* ----- selecting, cutting and pasting across lines ----- */

  function clearPadSelectionState() {
    setPadSelection(null);
    setSelectMode(false);
    setSelectAnchorLine(null);
    setPadUndo(null);
    setPadMsg("");
  }

  function clearPadSelection() {
    setPadSelection(null);
    setSelectAnchorLine(null);
  }

  // Every multi-line edit lands the same way: the pad as it was
  // is kept for undo, the new lines go in (autosave picks them
  // up like any typing), and the caret lands where the edit left
  // it. Sections are lines, so they travel with the words.
  function applyPadEdit(
    nextLines: string[],
    caret: PadPoint,
    label: string,
    message: string,
  ) {
    setPadUndo({
      lines: linesRef.current,
      lineTimings: lineTimingsRef.current,
      caret: { line: focusLineRef.current, offset: 0 },
      label,
    });
    // Timings shift with the lines they belong to.
    const nextTimings = shiftLineTimings(
      linesRef.current,
      nextLines,
      lineTimingsRef.current,
    );
    lineTimingsRef.current = nextTimings;
    setLineTimings(nextTimings);
    // Refs move now, not at the next render, so a second event
    // in the same tick (keydown then beforeinput, say) sees the
    // edit already landed and does not apply it twice.
    linesRef.current = nextLines;
    padSelectionRef.current = null;
    setLines(nextLines);
    clearPadSelection();
    setFocusLine(caret.line);
    setPendingFocus({ index: caret.line, caret: caret.offset });
    setPadMsg(message);
  }

  /* ----- time the words: one tap a line ----- */

  const toTime = lines.map((text, i) => ({ i, text: text.trim(), t: lineTimings[i] ?? null })).filter((l) => l.text && !parseMarker(l.text));
  // what you hear left the phone a moment ago
  function heardPos() {
    const ctx = audioRef.current;
    return currentTrackPos() - (engineRef.current === "webaudio" && ctx ? (ctx.baseLatency || 0) + (ctx.outputLatency || 0) : 0);
  }
  function putTimes(change: (t: (number | null)[]) => void) {
    const next = linesRef.current.map((_, i) => lineTimingsRef.current[i] ?? null);
    change(next);
    lineTimingsRef.current = next;
    setLineTimings(next);
  }
  /* every tap can be taken back, one at a time, for as long as the words stay the same */
  const timesWere = useRef<{ lines: string[]; times: (number | null)[]; k: number }[]>([]), pressedAt = useRef<number | null>(null);
  const canUnTime = timesWere.current.at(-1)?.lines === linesRef.current;
  function timesKept(k: number) {
    if (!canUnTime) timesWere.current = [];
    timesWere.current.push({ lines: linesRef.current, times: lineTimingsRef.current, k });
  }
  function padKeepsTimes() {
    setPadUndo({ lines: linesRef.current, lineTimings: lineTimingsRef.current, caret: { line: focusLineRef.current, offset: 0 }, label: "the times" });
  }
  const sounding = () => { const ctx = audioRef.current; return playing && !(engineRef.current === "webaudio" && ctx && ctx.currentTime < waStartCtxRef.current); };
  // where the beat was as your finger went down, not as it came up
  function timeMark() { pressedAt.current = sounding() ? heardPos() : null; }
  function timePut(k: number, pos: number) {
    const l = toTime[k];
    if (!l) return;
    timesKept(k);
    const at = round3(Math.max(0, pos));
    putTimes((t) => { t[l.i] = at; });
    setShowTimes(true);
    setTimeSay("");
    const left = toTime.filter((x, n) => n !== k && x.t == null).length;
    if (timing == null) return;
    if (k + 1 >= toTime.length) return timeStop(left ? `that's the last line. ${left} still ${left === 1 ? "has" : "have"} no time: tap ${left === 1 ? "it" : "one"} to go there.` : "all timed. it goes to dep. with the song.");
    setTiming(k + 1);
  }
  // any line, in any order. with the beat going it gets this moment. with it stopped, the beat starts just before it
  function timePick(k: number) {
    const pos = pressedAt.current;
    pressedAt.current = null;
    if (!playing) return timeFrom(k);
    if (!sounding()) return timing != null ? setTiming(k) : undefined;
    if (timing == null) padKeepsTimes();
    timePut(k, pos ?? heardPos());
  }
  function timeUndo() {
    const was = timesWere.current.at(-1);
    if (!was || !canUnTime) return;
    timesWere.current.pop();
    lineTimingsRef.current = was.times;
    setLineTimings(was.times);
    // still going: back a moment, to have that line again
    if (timing != null && was.k >= 0) timeFrom(was.k, was.times);
    setTimeSay("put back.");
  }
  function timesOff() {
    if (timing != null) timeStop();
    timesKept(-1);
    padKeepsTimes();
    putTimes((t) => t.fill(null));
    setTimeSay("all the times are off this song. undo. puts them back.");
  }
  function timeFrom(k: number, times = lineTimingsRef.current) {
    // the nearest line above with a time, or this line's own
    let before: number | null = null;
    for (let n = k - 1; n >= 0 && before == null; n--) before = times[toTime[n]?.i ?? -1] ?? null;
    const at = k === 0 ? 0 : Math.max(0, (times[toTime[k]?.i ?? -1] ?? before ?? 0) - 2);
    // one undo for the whole go, not one a tap
    if (!timingRef.current) padKeepsTimes();
    timingRef.current = true;
    setTiming(k);
    setTimeSay("");
    desiredPosRef.current = at;
    startLoop();
  }
  function timeStop(say = "") {
    if (!timingRef.current) return;
    stopLoop();
    timingRef.current = false;
    setTiming(null);
    setTimeSay(say);
  }
  function timeTap() {
    if (timing == null) {
      const k = toTime.findIndex((l) => l.t == null);
      if (k >= 0) return timeFrom(k);
      // all done: hear it, with the lines lighting up on the pad
      toWords();
      return restartSection(sections[0]);
    }
    // the beat isn't sounding yet, so there is nothing to tap to
    if (sounding()) timePut(timing, heardPos());
  }
  const timeOver = useRef(timeStop);
  timeOver.current = timeStop;
  // leaving the page ends it, and so does the beat stopping
  const timingHere = sheet === "drafts" && page === "timing", wasPlaying = useRef(false);
  useEffect(() => { if (!timingHere) (timeOver.current(), setTimeSay("")); }, [timingHere]);
  useEffect(() => {
    if (wasPlaying.current && !playing) timeOver.current();
    wasPlaying.current = playing;
  }, [playing]);

  function undoPadEdit() {
    if (!padUndo) return;
    const undo = padUndo;
    setPadUndo(null);
    setLines(undo.lines);
    setLineTimings(undo.lineTimings);
    clearPadSelection();
    setFocusLine(undo.caret.line);
    setPendingFocus({ index: undo.caret.line, caret: undo.caret.offset });
    setPadMsg("put back.");
  }

  function selectWholeLines(anchorLine: number, line: number) {
    const last = Math.max(0, linesRef.current.length - 1);
    const anchor = Math.min(Math.max(0, anchorLine), last);
    const focus = Math.min(Math.max(0, line), last);
    const start = Math.min(anchor, focus);
    const end = Math.max(anchor, focus);
    setPadSelection({
      anchor: { line: start, offset: 0 },
      focus: { line: end, offset: (linesRef.current[end] ?? "").length },
    });
    setFocusLine(focus);
  }

  // Select mode, the phone way in: tap the first line, tap the
  // last line. Tapping again moves the far end, so the range can
  // be stretched or shrunk before cutting.
  function tapSelectLine(index: number) {
    const last = Math.max(0, linesRef.current.length - 1);
    const line = Math.min(Math.max(0, index), last);
    if (selectAnchorLine == null) {
      setSelectAnchorLine(line);
      selectWholeLines(line, line);
      setPadMsg("tap the last line, or cut or copy this one.");
    } else {
      selectWholeLines(selectAnchorLine, line);
      const count = Math.abs(line - selectAnchorLine) + 1;
      setPadMsg(
        `${count} ${count === 1 ? "line" : "lines"} selected. cut, copy, or tap another line.`,
      );
    }
    tick(15, true);
  }

  function cutPadSelection() {
    const selection = padSelectionRef.current;
    if (!selection) return;
    setSelectMode(false);
    padClipboardRef.current = selectionText(linesRef.current, selection);
    const count = selectionLineCount(linesRef.current, selection);
    const { lines: next, caret } = deleteSelection(linesRef.current, selection);
    applyPadEdit(
      next,
      caret,
      `cut ${count} ${count === 1 ? "line" : "lines"}`,
      `cut ${count} ${count === 1 ? "line" : "lines"}. tap where they go, then paste. undo is here too.`,
    );
    tick(15, true);
  }

  async function copyPadSelection() {
    const selection = padSelectionRef.current;
    if (!selection) return;
    const count = selectionLineCount(linesRef.current, selection);
    const text = selectionText(linesRef.current, selection);
    const ok = await copyText(text);
    if (ok) {
      padClipboardRef.current = text;
      setSelectMode(false);
    }
    setPadMsg(
      ok
        ? `copied ${count} ${count === 1 ? "line" : "lines"}. tap where they go, then paste.`
        : "copy didn't work here. long-press the words and copy instead.",
    );
    if (ok) tick(15, true);
  }

  async function cutPadSelectionToClipboard() {
    const selection = padSelectionRef.current;
    if (!selection) return;
    // Only cut once the words are safely on the clipboard.
    const ok = await copyText(selectionText(linesRef.current, selection));
    if (!ok) {
      setPadMsg("cut didn't reach the clipboard, so nothing was cut. try copy first.");
      return;
    }
    cutPadSelection();
  }

  // Paste lands on the selection if there is one, otherwise at
  // the caret. A block of lines pasted at the start of a line
  // drops in above it whole; pasted mid-line it merges at the
  // edges like ordinary text. Either way the line breaks and
  // any section markers inside it stay exactly as copied.
  function pasteIntoPad(text: string, targetOverride?: PadSelection, baseLines?: string[]) {
    if (!text) {
      setPadMsg("nothing to paste. copy some lines first.");
      return;
    }
    const selection = padSelectionRef.current;
    let target: PadSelection;
    if (targetOverride) {
      target = targetOverride;
    } else if (selection) {
      target = selection;
    } else {
      const line = Math.min(focusLineRef.current, Math.max(0, linesRef.current.length - 1));
      const el = rowRefs.current.get(line);
      const offset = el && document.activeElement === el
        ? (el.selectionStart ?? (linesRef.current[line] ?? "").length)
        : 0;
      target = { anchor: { line, offset }, focus: { line, offset } };
    }
    const { lines: next, caret } = replaceSelection(baseLines ?? linesRef.current, target, text);
    const pastedCount = text.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n").length;
    applyPadEdit(
      next,
      caret,
      "paste",
      `pasted ${pastedCount} ${pastedCount === 1 ? "line" : "lines"}. undo is here if that was the wrong place.`,
    );
    tick(15, true);
  }

  async function pasteFromPadClipboard() {
    // The system clipboard first, so words copied elsewhere
    // since are the ones that land. Only when the phone will
    // not hand it over do the lines cut or copied here stand in.
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        pasteIntoPad(text);
        return;
      }
    } catch {
      /* fall through to the lines kept here */
    }
    if (padClipboardRef.current) {
      pasteIntoPad(padClipboardRef.current);
      return;
    }
    setPadMsg(
      "the phone would not hand over the clipboard. long-press in the pad and tap paste.",
    );
  }

  // The offset a mouse click lands at inside a line, where the
  // browser will say. Inside a textarea some browsers will not,
  // so the caller falls back to the near end of the line.
  function caretOffsetFromPoint(clientX: number, clientY: number): number | null {
    try {
      const doc = document as Document & {
        caretPositionFromPoint?: (x: number, y: number) => { offset: number } | null;
        caretRangeFromPoint?: (x: number, y: number) => Range | null;
      };
      const pos = doc.caretPositionFromPoint?.(clientX, clientY);
      if (pos && typeof pos.offset === "number") return pos.offset;
      const range = doc.caretRangeFromPoint?.(clientX, clientY);
      if (range && typeof range.startOffset === "number") return range.startOffset;
    } catch {
      /* fall back to the line end */
    }
    return null;
  }

  function setMarkerBars(lineIndex: number, bars: number) {
    const marker = parseMarker(lines[lineIndex] ?? "");
    if (marker) setLine(lineIndex, markerWithBars(marker, bars));
  }

  function insertMarker(
    kind: "verse" | "chorus" | "bridge" | "instrumental",
    bars?: number,
    above = false,
  ) {
    const markerText =
      bars != null
        ? `[${kind} ${Math.min(128, Math.max(1, Math.round(bars)))} bars]`
        : kind === "instrumental"
          ? "[instrumental 4 bars]"
          : `[${kind}]`;
    let next = [...lines];
    let markerIndex: number;
    const current = lines[focusLine];
    if (current !== undefined && current.trim() === "") {
      // A blank line becomes the marker.
      markerIndex = focusLine;
      next[markerIndex] = markerText;
    } else if (above && focusLine < lines.length) {
      // Words already written: the marker goes over the line you're on.
      markerIndex = focusLine;
      next.splice(markerIndex, 0, markerText);
    } else if (focusLine < lines.length) {
      // Otherwise the marker goes after the line you're on.
      markerIndex = focusLine + 1;
      next.splice(markerIndex, 0, markerText);
    } else {
      // Cursor is in the empty rows below the writing: append after the words.
      let lastContent = -1;
      lines.forEach((line, i) => {
        if (line.trim() !== "") lastContent = i;
      });
      markerIndex = lastContent + 1;
      next = lines.slice(0, markerIndex);
      next.push(markerText);
    }
    const over = above && (current ?? "").trim() !== "";
    if (kind !== "instrumental" && !over) {
      // The line after a new marker is where writing starts, so it
      // is blank: never land the caret at the start of an existing
      // lyric and merge the new words into it.
      const after = next[markerIndex + 1];
      if (after === undefined) next.push("");
      else if (after.trim() !== "") next.splice(markerIndex + 1, 0, "");
    }
    setLineTimings(shiftLineTimings(linesRef.current, next, lineTimingsRef.current));
    setLines(next);
    clearPadSelection();
    setPadUndo(null);
    const focusIndex = kind === "instrumental" && !over ? markerIndex : markerIndex + 1;
    setFocusLine(focusIndex);
    // Marking a loop from the track sheet must not steal focus
    // (and pop the keyboard) over the sheet. Sideways, the pad is
    // beside the waveform and focus is welcome. write. lands the
    // caret here either way.
    if (sheet === "write" || sheet === "voice" || sheet === "drafts" || splitOpenRef.current) {
      setPendingFocus({
        index: focusIndex,
        caret: over ? (next[focusIndex] ?? "").length : kind === "instrumental" ? markerText.length : 0,
      });
    }
  }

  function deleteSection(mode: "marker" | "section") {
    const section = focusSection;
    if (section.markerLine == null) return;
    const markerLine = section.markerLine;
    const name = section.name || "section";
    const next =
      mode === "marker"
        ? linesRef.current.filter((_, i) => i !== markerLine)
        : linesRef.current.filter((_, i) => i < section.start || i >= section.end);
    const safeNext = next.length > 0 ? next : [""];
    const caretLine = Math.min(
      mode === "marker" ? markerLine : section.start,
      safeNext.length - 1,
    );
    const removedLines =
      mode === "marker" ? 1 : section.end - section.start;
    setConfirmDeleteSection(null);
    setSelectMode(false);
    applyPadEdit(
      safeNext,
      { line: Math.max(0, caretLine), offset: 0 },
      mode === "marker" ? `delete ${name} marker` : `delete ${name} section`,
      mode === "marker"
        ? `${name} marker deleted. its lines stay, in the section above. undo is here.`
        : `${name} section deleted, ${removedLines} ${removedLines === 1 ? "line" : "lines"} with it. undo is here.`,
    );
    // Playback returns sensibly: the beat keeps playing, and
    // the section it belongs to now is the one the caret landed
    // in. A click whose bar count changed re-loops at the new
    // length from where it is; a picked loop region is untouched.
    const nextSections = parseSections(safeNext);
    setPlayingSectionStart(
      sectionForLine(nextSections, Math.max(0, caretLine)).start,
    );
    tick(15, true);
  }

  function onLineKeyDown(index: number, event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) return; // that plays or pauses the beat, below
    // Enter that confirms an IME composition is not a new line.
    if (event.nativeEvent.isComposing) return;
    const el = event.currentTarget;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selection = padSelectionRef.current;
    const mod = event.metaKey || event.ctrlKey;

    if (mod && !event.shiftKey && event.key.toLowerCase() === "a") {
      // First select-all takes the line, the native way. With the
      // line already taken (or a multi-line selection up), it
      // takes the whole pad, markers and all.
      const value = lines[index] ?? "";
      if (selection || (start === 0 && end === value.length)) {
        event.preventDefault();
        const whole = wholePadSelection(linesRef.current);
        setPadSelection(whole);
        setPadMsg(
          `${linesRef.current.length} ${linesRef.current.length === 1 ? "line" : "lines"} selected. the whole pad.`,
        );
        focusSelectionLine(whole);
      }
      return;
    }
    if (mod && !event.shiftKey && event.key.toLowerCase() === "z" && padUndo) {
      event.preventDefault();
      undoPadEdit();
      return;
    }
    if (event.key === "Escape" && (selection || selectModeRef.current)) {
      event.preventDefault();
      clearPadSelection();
      setSelectMode(false);
      setPadMsg("");
      return;
    }

    // Stretching a selection across lines from the keyboard.
    if (event.shiftKey && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      const last = Math.max(0, linesRef.current.length - 1);
      const anchor = selection?.anchor ?? { line: Math.min(index, last), offset: start };
      const focus = selection?.focus ?? anchor;
      const targetLine = Math.min(
        last,
        Math.max(0, focus.line + (event.key === "ArrowDown" ? 1 : -1)),
      );
      let next: PadSelection;
      if (selection && isFullLineSelection(linesRef.current, selection)) {
        const from = Math.min(anchor.line, targetLine);
        const to = Math.max(anchor.line, targetLine);
        next = {
          anchor: { line: from, offset: 0 },
          focus: { line: to, offset: (linesRef.current[to] ?? "").length },
        };
        // Keep the moving end where the keys are pushing it.
        if (targetLine < anchor.line) {
          next = {
            anchor: { line: to, offset: (linesRef.current[to] ?? "").length },
            focus: { line: from, offset: 0 },
          };
        }
      } else {
        next = {
          anchor,
          focus: {
            line: targetLine,
            offset: Math.min(focus.offset, (linesRef.current[targetLine] ?? "").length),
          },
        };
      }
      setPadSelection(next);
      focusSelectionLine(next);
      return;
    }
    if (event.shiftKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      const dir = event.key === "ArrowLeft" ? -1 : 1;
      if (!selection) {
        // Inside the line the native selection does it. At the
        // edge, the selection steps into the next line instead.
        const value = lines[index] ?? "";
        const atEdge = dir < 0 ? start === 0 && end === 0 : start === value.length && end === value.length;
        if (!atEdge) return;
        const targetLine = index + dir;
        if (targetLine < 0 || targetLine > linesRef.current.length - 1) return;
        event.preventDefault();
        const next: PadSelection = {
          anchor: { line: index, offset: start },
          focus: {
            line: targetLine,
            offset: dir < 0 ? (linesRef.current[targetLine] ?? "").length : 0,
          },
        };
        setPadSelection(next);
        focusSelectionLine(next);
        return;
      }
      event.preventDefault();
      const focus = { ...selection.focus };
      focus.offset += dir;
      if (focus.offset < 0 && focus.line > 0) {
        focus.line -= 1;
        focus.offset = (linesRef.current[focus.line] ?? "").length;
      } else if (
        focus.offset > (linesRef.current[focus.line] ?? "").length &&
        focus.line < linesRef.current.length - 1
      ) {
        focus.line += 1;
        focus.offset = 0;
      }
      focus.offset = Math.min(
        Math.max(0, focus.offset),
        (linesRef.current[focus.line] ?? "").length,
      );
      const next = { anchor: selection.anchor, focus };
      setPadSelection(next);
      focusSelectionLine(next);
      return;
    }

    // With lines selected, enter, backspace and delete act on
    // the selection, not on the one line holding the caret.
    if (selection && event.key === "Enter") {
      event.preventDefault();
      pasteIntoPad("\n");
      return;
    }
    if (selection && (event.key === "Backspace" || event.key === "Delete")) {
      event.preventDefault();
      const count = selectionLineCount(linesRef.current, selection);
      const { lines: next, caret } = deleteSelection(linesRef.current, selection);
      applyPadEdit(
        next,
        caret,
        `delete ${count} ${count === 1 ? "line" : "lines"}`,
        `deleted ${count} ${count === 1 ? "line" : "lines"}. undo is here.`,
      );
      return;
    }
    if (
      selection &&
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"].includes(event.key)
    ) {
      // A plain caret move collapses the selection, as usual.
      clearPadSelection();
    }

    if (event.key === "Enter") {
      event.preventDefault();
      setPadUndo(null);
      const value = lines[index] ?? "";
      const before = value.slice(0, start);
      const after = value.slice(end);
      const next = [...linesRef.current];
      while (next.length <= index) next.push("");
      next[index] = before;
      next.splice(index + 1, 0, after);
      setLineTimings(shiftLineTimings(linesRef.current, next, lineTimingsRef.current));
      setLines(next);
      setPendingFocus({ index: index + 1, caret: 0 });
    } else if (event.key === "Backspace" && start === 0 && end === 0 && index > 0) {
      event.preventDefault();
      setPadUndo(null);
      const prevValue = lines[index - 1] ?? "";
      const value = lines[index] ?? "";
      const next = [...linesRef.current];
      while (next.length <= index) next.push("");
      next[index - 1] = prevValue + value;
      next.splice(index, 1);
      setLineTimings(shiftLineTimings(linesRef.current, next, lineTimingsRef.current));
      setLines(next);
      setPendingFocus({ index: index - 1, caret: prevValue.length });
    } else if (event.key === "ArrowUp" && index > 0) {
      event.preventDefault();
      setPendingFocus({ index: index - 1, caret: Math.min(start, (lines[index - 1] ?? "").length) });
    } else if (event.key === "ArrowDown" && index < displayCount - 1) {
      event.preventDefault();
      setPendingFocus({ index: index + 1, caret: Math.min(start, (lines[index + 1] ?? "").length) });
    }
  }

  // Typing over a multi-line selection replaces it. beforeinput
  // is where phone keyboards and laptop keys agree, so the
  // replacement happens here rather than in keydown.
  function onLineBeforeInput(event: React.FormEvent<HTMLTextAreaElement>) {
    const selection = padSelectionRef.current;
    if (!selection) return;
    const native = event.nativeEvent as InputEvent;
    if (native.inputType === "insertText" && native.data) {
      event.preventDefault();
      pasteIntoPad(native.data);
    } else if (
      native.inputType === "insertParagraph" ||
      native.inputType === "insertLineBreak"
    ) {
      event.preventDefault();
      pasteIntoPad("\n");
    } else if (
      native.inputType === "deleteContentBackward" ||
      native.inputType === "deleteContentForward"
    ) {
      event.preventDefault();
      const count = selectionLineCount(linesRef.current, selection);
      const { lines: next, caret } = deleteSelection(linesRef.current, selection);
      applyPadEdit(
        next,
        caret,
        `delete ${count} ${count === 1 ? "line" : "lines"}`,
        `deleted ${count} ${count === 1 ? "line" : "lines"}. undo is here.`,
      );
    }
  }

  function onLinePaste(index: number, event: React.ClipboardEvent<HTMLTextAreaElement>) {
    const text = event.clipboardData.getData("text");
    const selection = padSelectionRef.current;
    // A single line pasted into a line with nothing selected is
    // ordinary typing. Anything with line breaks, or anything
    // pasted over selected lines, goes through the pad edit so
    // breaks and markers survive and undo can take it back.
    if (!selection && !text.includes("\n")) return;
    event.preventDefault();
    if (selection) {
      pasteIntoPad(text);
      return;
    }
    const el = event.currentTarget;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const base = [...linesRef.current];
    while (base.length <= index) base.push("");
    pasteIntoPad(
      text,
      { anchor: { line: index, offset: start }, focus: { line: index, offset: end } },
      base,
    );
  }

  function onLinePointerDown(
    index: number,
    event: React.PointerEvent<HTMLTextAreaElement>,
  ) {
    if (selectModeRef.current) {
      // Tapping lines picks them; it must not focus the line and
      // pop the keyboard over the selection. The click that
      // follows does the picking, so a scroll drag picks nothing.
      event.preventDefault();
      return;
    }
    if (event.pointerType !== "mouse" || event.button !== 0) {
      // A tap places the caret and collapses any selection, the
      // usual way. Paste then lands at that caret.
      if (padSelectionRef.current) clearPadSelection();
      return;
    }
    if (event.shiftKey) {
      event.preventDefault();
      const last = Math.max(0, linesRef.current.length - 1);
      const line = Math.min(index, last);
      const selection = padSelectionRef.current;
      const anchorEl = rowRefs.current.get(focusLineRef.current);
      const anchor =
        selection?.anchor ??
        ({
          line: Math.min(focusLineRef.current, last),
          offset: anchorEl?.selectionStart ?? 0,
        } satisfies PadPoint);
      const offset =
        caretOffsetFromPoint(event.clientX, event.clientY) ??
        (line >= anchor.line ? (linesRef.current[line] ?? "").length : 0);
      const next: PadSelection = { anchor, focus: { line, offset } };
      setPadSelection(next);
      focusSelectionLine(next);
      return;
    }
    if (padSelectionRef.current) clearPadSelection();
    const el = event.currentTarget;
    mouseDragRef.current = { line: index, across: false };
    // The caret the drag starts from, read once the click lands.
    window.setTimeout(() => {
      const drag = mouseDragRef.current as { line: number; across: boolean; offset?: number } | null;
      if (drag && drag.line === index && drag.offset == null) {
        drag.offset = el.selectionStart ?? 0;
      }
    }, 0);
  }

  function onLinePointerEnter(
    index: number,
    event: React.PointerEvent<HTMLTextAreaElement>,
  ) {
    const drag = mouseDragRef.current as
      | { line: number; across: boolean; offset?: number }
      | null;
    if (!drag || event.pointerType !== "mouse" || !(event.buttons & 1)) return;
    if (index === drag.line && !drag.across) return;
    const last = Math.max(0, linesRef.current.length - 1);
    const line = Math.min(index, last);
    const anchor: PadPoint = {
      line: Math.min(drag.line, last),
      offset: drag.offset ?? rowRefs.current.get(drag.line)?.selectionStart ?? 0,
    };
    const offset =
      caretOffsetFromPoint(event.clientX, event.clientY) ??
      (line >= anchor.line ? (linesRef.current[line] ?? "").length : 0);
    drag.across = true;
    const next: PadSelection = { anchor, focus: { line, offset } };
    setPadSelection(next);
    setFocusLine(line);
  }

  function onLineClick(index: number) {
    if (selectModeRef.current) tapSelectLine(index);
  }

  // Copy and cut keys act on the multi-line selection wherever
  // the focus sits, as long as it is not inside another field
  // (the title, the import box) with a selection of its own.
  useEffect(() => {
    const inOtherField = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el || el === document.body) return false;
      if (el.classList?.contains("pad-line")) return false;
      return (
        el.tagName === "TEXTAREA" ||
        el.tagName === "INPUT" ||
        el.isContentEditable
      );
    };
    const onCopy = (event: ClipboardEvent) => {
      const selection = padSelectionRef.current;
      if (!selection || inOtherField(event.target)) return;
      event.preventDefault();
      const text = selectionText(linesRef.current, selection);
      event.clipboardData?.setData("text/plain", text);
      padClipboardRef.current = text;
      const count = selectionLineCount(linesRef.current, selection);
      setSelectMode(false);
      setPadMsg(
        `copied ${count} ${count === 1 ? "line" : "lines"}. tap where they go, then paste.`,
      );
    };
    const onCut = (event: ClipboardEvent) => {
      const selection = padSelectionRef.current;
      if (!selection || inOtherField(event.target)) return;
      event.preventDefault();
      event.clipboardData?.setData(
        "text/plain",
        selectionText(linesRef.current, selection),
      );
      cutPadSelection();
    };
    const onPaste = (event: ClipboardEvent) => {
      const selection = padSelectionRef.current;
      if (!selection || inOtherField(event.target)) return;
      const el = event.target as HTMLElement | null;
      // Inside a pad line, the line's own paste handler has it.
      if (el?.classList?.contains("pad-line")) return;
      const text = event.clipboardData?.getData("text") ?? "";
      if (!text) return;
      event.preventDefault();
      pasteIntoPad(text);
    };
    const onPointerUp = () => {
      const drag = mouseDragRef.current;
      mouseDragRef.current = null;
      const selection = padSelectionRef.current;
      if (drag?.across && selection) focusSelectionLine(selection);
    };
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCut);
    document.addEventListener("paste", onPaste);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCut);
      document.removeEventListener("paste", onPaste);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
    // Handlers read refs and state setters only, so they stay
    // correct for the life of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll a line into view by moving the pad itself, never the
  // page. scrollIntoView on the flipped (rotated) stage makes iOS
  // try to scroll the outer page sideways and leaves the pad where
  // it was; offsetTop is in the pad's own coordinates either way up.
  function scrollLineIntoPad(index: number, block: "nearest" | "center") {
    const pad = padRef.current;
    const el = rowRefs.current.get(index);
    if (!pad || !el) return;
    let top = 0;
    let node: HTMLElement | null = el;
    while (node && node !== pad) {
      top += node.offsetTop;
      node = node.offsetParent as HTMLElement | null;
    }
    if (node !== pad) return;
    const viewTop = pad.scrollTop;
    const viewBottom = viewTop + pad.clientHeight;
    if (block === "center") {
      pad.scrollTop = Math.max(
        0,
        top - Math.max(0, (pad.clientHeight - el.offsetHeight) / 2),
      );
      return;
    }
    // never the line on its own: the two before it, and the one after, where there's room
    const [above, below] = around(pad, el);
    if (top - above < viewTop) pad.scrollTop = Math.max(0, top - above);
    else if (top + el.offsetHeight + below > viewBottom) pad.scrollTop = top + el.offsetHeight + below - pad.clientHeight;
  }

  function focusLineEl(index: number, caret: number, selectTo?: number) {
    const el = rowRefs.current.get(index);
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
    const at = Math.min(caret, el.value.length);
    const to = Math.min(selectTo ?? caret, el.value.length);
    el.setSelectionRange(Math.min(at, to), Math.max(at, to));
  }

  // Focus a line with the part of the multi-line selection that
  // falls inside it selected natively, so cmd/ctrl+c and +x have
  // a selection to act on. The row highlight shows the rest.
  function focusSelectionLine(selection: PadSelection) {
    const { start, end } = normalizeSelection(linesRef.current, selection);
    const line = Math.min(
      Math.max(0, selection.focus.line),
      Math.max(0, linesRef.current.length - 1),
    );
    const from = line === start.line ? start.offset : 0;
    const to =
      line === end.line ? end.offset : (linesRef.current[line] ?? "").length;
    setFocusLine(line);
    setPendingFocus({ index: line, caret: from, selectTo: to });
  }

  useEffect(() => {
    if (!pendingFocus) return;
    focusLineEl(pendingFocus.index, pendingFocus.caret, pendingFocus.selectTo);
    scrollLineIntoPad(pendingFocus.index, "nearest");
    setPendingFocus(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFocus, lines]);

  const padWatch = useRef<ResizeObserver | null>(null), padSeen = useRef<HTMLElement | null>(null);
  const resizeRows = () => {
    rowRefs.current.forEach((el) => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    });
  };
  // Flipping changes the pad's width without resizing the window,
  // so the line heights have to be remeasured then too, or wrapped
  // lines clip and the pad's scroll height is wrong.
  useLayoutEffect(resizeRows, [
    lines,
    displayCount,
    look.size,
    look.just,
    effectiveLandscape,
    rotatedStage,
    showSyllables,
    showRhymes,
    lineTimings,
  ]);
  // and when a panel opens beside the words, or the letters arrive late
  useEffect(() => {
    void document.fonts?.ready.then(resizeRows);
    window.addEventListener("resize", resizeRows);
    return () => (padWatch.current?.disconnect(), window.removeEventListener("resize", resizeRows));
  }, []);
  // the pad isn't there until your draft has opened, so this looks for it after each draw and starts once
  useEffect(() => {
    const pad = padRef.current;
    if (!pad || padSeen.current === pad || typeof ResizeObserver !== "function") return;
    let wide = pad.clientWidth, tall = pad.clientHeight;
    padWatch.current?.disconnect();
    padSeen.current = pad;
    padWatch.current = new ResizeObserver(() => {
      const less = pad.clientHeight < tall, across = pad.clientWidth !== wide;
      wide = pad.clientWidth;
      tall = pad.clientHeight;
      if (across) resizeRows();
      // less room, a keyboard coming up say: the line you're on stays where you can see it
      const on = document.activeElement;
      if ((less || across) && on instanceof HTMLTextAreaElement && pad.contains(on)) on.scrollIntoView({ block: "nearest" });
    });
    padWatch.current.observe(pad);
  });

  /* ----- playback: media element, so it keeps going off-app ----- */

  const audioRef = useRef<AudioContext | null>(null);
  const tempoRef = useRef(tempo);
  tempoRef.current = tempo;
  const beatsRef = useRef(beatsPerBar);
  beatsRef.current = beatsPerBar;
  const sectionBarsRef = useRef(activeBars);
  sectionBarsRef.current = activeBars;
  const clickRef = useRef(clickOn);
  clickRef.current = clickOn;
  const volumeRef = useRef(trackVolume);
  volumeRef.current = trackVolume;
  const trackUrlStateRef = useRef(trackUrl);
  trackUrlStateRef.current = trackUrl;

  // The synced click over a track, scheduled on the audio clock
  // a fraction ahead of the playhead. Only while the app is in
  // front of you, like the rest of Web Audio here.
  function click(time: number, accent: boolean, loopStart: boolean, force = false) {
    const ctx = audioRef.current;
    if (!ctx || (!force && !clickRef.current)) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = loopStart ? 1568 : accent ? 1175 : 784;
    gain.gain.setValueAtTime(accent ? 0.22 : 0.13, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
    osc.connect(gain).connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.07);
  }

  /* ----- the gapless engine, and the background hand-over -----
     In front of you: Web Audio. The decoded instrumental plays
     as a buffer with loop points, so the audio clock wraps it
     sample-accurately: no restart, no timer, no brief pause at
     the boundary. The click is a generated buffer looped the
     same way. Behind you (app left, phone locked) iOS suspends
     Web Audio, so playback hands over to the media element,
     which keeps going with lock-screen controls, and hands
     back at the same place when you return. A file that would
     not decode has no buffer, so it stays on the element in
     front too, looping by seeking as it always did. */

  function masterGain(ctx: AudioContext): GainNode {
    if (!waGainRef.current) {
      waGainRef.current = ctx.createGain();
      waGainRef.current.connect(ctx.destination);
    }
    return waGainRef.current;
  }

  function clickBuffer(ctx: AudioContext): AudioBuffer {
    const key = `click:${tempoRef.current}:${beatsRef.current}:${sectionBarsRef.current}:${ctx.sampleRate}`;
    if (clickBufferCacheRef.current?.key === key) {
      return clickBufferCacheRef.current.buffer;
    }
    const samples = clickSamples(
      tempoRef.current,
      beatsRef.current,
      sectionBarsRef.current,
      ctx.sampleRate,
    );
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
    clickBufferCacheRef.current = { key, buffer };
    return buffer;
  }

  function desiredWebAudio(ctx: AudioContext): {
    key: string;
    kind: "track" | "click";
    buffer: AudioBuffer;
    loopStart: number;
    loopEnd: number;
    once: boolean;
  } | null {
    if (trackUrlStateRef.current) {
      const buffer = bufferRef.current;
      if (!buffer) return null;
      const loop = loopRef.current;
      if (loop.whole || loop.end <= loop.start) {
        return {
          once: loop.once,
          key: `wa-whole:${trackUrlStateRef.current}${loop.once ? ":once" : ""}`,
          kind: "track",
          buffer,
          loopStart: 0,
          loopEnd: buffer.duration,
        };
      }
      return {
        once: loop.once,
        key: `wa-slice:${trackUrlStateRef.current}:${loop.start.toFixed(3)}:${loop.end.toFixed(3)}${loop.once ? ":once" : ""}`,
        kind: "track",
        buffer,
        loopStart: Math.min(loop.start, buffer.duration),
        loopEnd: Math.min(loop.end, buffer.duration),
      };
    }
    const buffer = clickBuffer(ctx);
    return {
      once: false,
      key: `wa-click:${tempoRef.current}:${beatsRef.current}:${sectionBarsRef.current}`,
      kind: "click",
      buffer,
      loopStart: 0,
      loopEnd: buffer.duration,
    };
  }

  function stopWebAudio() {
    const source = waSourceRef.current;
    waSourceRef.current = null;
    if (source) {
      try {
        source.stop();
      } catch {
        /* already stopped */
      }
      try {
        source.disconnect();
      } catch {
        /* already gone */
      }
    }
    laneOff();
    if (engineRef.current === "webaudio") engineRef.current = null;
  }

  /* your voice over the beat. the kept takes are one buffer that
     goes round on the same clock as the beat, so changing between
     the beat and the beat with you on it only turns that buffer up
     or down. the beat itself is never stopped or started. */
  function laneOff() {
    const l = laneRef.current;
    laneRef.current = null;
    laneTok.current++;
    if (!l) return;
    try {
      l.source.stop();
    } catch {
      /* already stopped */
    }
    l.source.disconnect();
    l.gain.disconnect();
  }
  const laneLevel = (level: number) => (withVoiceRef.current ? level * (waLoopRef.current.kind === "track" ? volumeRef.current : 1) : 0);
  function laneFade(ctx: AudioContext) {
    const l = laneRef.current;
    if (!l) return;
    const g = l.gain.gain, to = laneLevel(l.level);
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(to, ctx.currentTime + 0.03);
  }
  async function laneOn(): Promise<boolean> {
    const ctx = audioRef.current, source = waSourceRef.current;
    if (!ctx || !source || !withVoiceRef.current) return true;
    const { start, end, kind, once } = waLoopRef.current, tok = ++laneTok.current;
    const lane = await vRef.current.lane(end - start, kind === "click", kind === "track" ? laneAtRef.current : undefined).catch(() => null);
    if (tok !== laneTok.current || waSourceRef.current !== source) return true;
    if (!lane) {
      laneOff();
      return false;
    }
    if (laneRef.current?.key === lane.key) {
      laneFade(ctx);
      return true;
    }
    laneOff();
    const n = ctx.createBufferSource(), gain = ctx.createGain(), when = Math.max(ctx.currentTime + 0.05, waStartCtxRef.current), lap = end - start;
    n.buffer = lane.buffer;
    n.loop = !once;
    n.loopEnd = lane.span;
    gain.gain.value = 0;
    n.connect(gain).connect(ctx.destination);
    n.start(when, wrapIntoLoop(wrapIntoLoop(waStartPosRef.current - start - lane.zero, 0, lap) + when - waStartCtxRef.current, 0, lane.span));
    laneRef.current = { source: n, gain, key: lane.key, level: lane.level };
    laneFade(ctx);
    return true;
  }
  const waitRef = useRef(0); // pause. while waiting means don't start
  const openingRef = useRef<Promise<void> | null>(null); // the beat, while it's being opened
  function switchVoice(on: boolean) {
    withVoiceRef.current = on;
    setWithVoice(on);
    if (on && trackUrlRef.current && !bufferRef.current) {
      const url = trackUrlRef.current, opening = openingRef.current, turn = ++waitRef.current;
      if (opening) {
        // tapped before the beat was ready: it starts by itself when it is, if you still want it
        const say = "the beat is still loading. it plays in a moment.";
        ensureAudioCtx();
        setBackgroundMsg(say);
        void opening.then(() => {
          setBackgroundMsg((m) => (m === say ? "" : m));
          if (withVoiceRef.current && trackUrlRef.current === url && waitRef.current === turn) switchRef.current(true);
        });
        return;
      }
      setBackgroundMsg("this browser can only play that beat on its own. an mp3 or wav of it will play with your voice.");
      return;
    }
    if (!intendedRef.current) {
      startLoop();
      return;
    }
    // it began before the beat was ready, so on a player that can't carry the voice. go on from the same place on the one that can
    if (on && bufferRef.current && engineRef.current === "element") {
      desiredPosRef.current = currentTrackPos();
      return startLoop();
    }
    const ctx = audioRef.current;
    if (!ctx) return;
    if (!on) return laneFade(ctx);
    void laneOn().then((ok) => {
      if (!ok) setBackgroundMsg("no take is kept for this part yet. voice. at the bottom records one.");
    });
  }

  const switchRef = useRef(switchVoice);
  switchRef.current = switchVoice;

  // Start (or restart) the buffer at a position. The start is
  // scheduled a breath ahead on the audio clock so the first
  // transient is never clipped, and every loop boundary after
  // that is the clock wrapping the buffer, exactly one loop
  // length apart, for as long as it plays.
  function startWebAudio(
    ctx: AudioContext,
    wa: NonNullable<ReturnType<typeof desiredWebAudio>>,
    pos: number,
  ) {
    stopWebAudio();
    const source = ctx.createBufferSource();
    source.buffer = wa.buffer;
    source.loop = !wa.once;
    source.loopStart = wa.loopStart;
    source.loopEnd = wa.loopEnd;
    const gain = masterGain(ctx);
    gain.gain.value =
      wa.kind === "click" ? (clickRef.current ? 1 : 0) : volumeRef.current * roomRef.current;
    source.connect(gain);
    const startPos = wrapIntoLoop(pos, wa.loopStart, wa.loopEnd);
    // once through: at the end it stops, ready at the top again
    if (wa.once) source.onended = () => { if (waSourceRef.current === source) throughRef.current(); };
    const when = ctx.currentTime + 0.03;
    source.start(when, startPos);
    waSourceRef.current = source;
    waStartCtxRef.current = when;
    waStartPosRef.current = startPos;
    waLoopRef.current = { start: wa.loopStart, end: wa.loopEnd, kind: wa.kind, once: wa.once };
    waKeyRef.current = wa.key;
    engineRef.current = "webaudio";
    void laneOn();
  }

  function currentTrackPos(): number {
    const ctx = audioRef.current;
    if (engineRef.current === "webaudio" && waSourceRef.current && ctx) {
      if (waLoopRef.current.once) return Math.min(waLoopRef.current.end, waStartPosRef.current + Math.max(0, ctx.currentTime - waStartCtxRef.current));
      return loopPositionAt(
        waStartPosRef.current,
        ctx.currentTime - waStartCtxRef.current,
        waLoopRef.current.start,
        waLoopRef.current.end,
      );
    }
    const el = trackElRef.current;
    if (el && preparedKeyRef.current) {
      if (preparedKindRef.current === "click") return el.currentTime;
      return offsetRef.current + el.currentTime;
    }
    return desiredPosRef.current;
  }

  // What the element should hold right now, and a key for it. A loop
  // region becomes a sliced WAV the element loops natively; a region
  // too long to slice (or a file that would not decode) falls back to
  // seeking back at the end, which iOS may pause in the background.
  function desiredPlayback(): {
    key: string;
    kind: "whole" | "slice" | "seek" | "click";
  } {
    if (trackUrlStateRef.current) {
      const loop = loopRef.current;
      if (loop.whole || loop.once || loop.end <= loop.start) {
        return { key: `whole:${trackUrlStateRef.current}${loop.once ? ":once" : ""}`, kind: "whole" };
      }
      if (bufferRef.current && loop.end - loop.start <= 120) {
        return {
          key: `slice:${trackUrlStateRef.current}:${loop.start.toFixed(3)}:${loop.end.toFixed(3)}`,
          kind: "slice",
        };
      }
      return { key: `seek:${trackUrlStateRef.current}`, kind: "seek" };
    }
    return {
      key: `click:${tempoRef.current}:${beatsRef.current}:${sectionBarsRef.current}`,
      kind: "click",
    };
  }

  // Point the element at the right source, keeping the playhead where
  // it is in the track (or at the same point in the click loop).
  async function preparePlayback(): Promise<boolean> {
    const el = trackElRef.current;
    if (!el) return false;
    const { key, kind } = desiredPlayback();
    if (key === preparedKeyRef.current && el.src) return true;
    const token = ++prepareTokenRef.current;
    const wasClick = preparedKindRef.current === "click";
    const clickFraction =
      wasClick && el.duration > 0 ? el.currentTime / el.duration : 0;
    let src = "";
    let offset = 0;
    if (kind === "whole" || kind === "seek") {
      src = trackUrlStateRef.current ?? "";
    } else if (kind === "slice" && bufferRef.current) {
      const loop = loopRef.current;
      const blob = sliceToWav(bufferRef.current, loop.start, loop.end);
      src = URL.createObjectURL(blob);
      offset = loop.start;
    } else {
      const blob = clickLoopWav(
        tempoRef.current,
        beatsRef.current,
        sectionBarsRef.current,
      );
      src = URL.createObjectURL(blob);
    }
    if (token !== prepareTokenRef.current) {
      if (src.startsWith("blob:") && src !== trackUrlStateRef.current) {
        URL.revokeObjectURL(src);
      }
      return false;
    }
    swappingRef.current = true;
    const oldBlob = loopBlobUrlRef.current;
    loopBlobUrlRef.current =
      src.startsWith("blob:") && src !== trackUrlStateRef.current ? src : null;
    preparedKeyRef.current = key;
    preparedKindRef.current = kind;
    offsetRef.current = offset;
    el.loop = !(kind === "whole" && loopRef.current.once);
    el.volume = kind === "click" ? (clickRef.current ? 1 : 0) : volumeRef.current;
    el.src = src;
    el.load();
    if (kind === "click") {
      const loopSeconds = clickLoopSeconds(
        tempoRef.current,
        beatsRef.current,
        sectionBarsRef.current,
      );
      el.currentTime = Math.min(
        Math.max(0, clickFraction * loopSeconds),
        Math.max(0, loopSeconds - 0.01),
      );
    } else {
      const loop = loopRef.current;
      let pos = desiredPosRef.current;
      if (!loop.whole && loop.end > loop.start && (pos >= loop.end || pos < loop.start)) {
        pos = loop.start;
      }
      el.currentTime = Math.max(0, pos - offset);
      desiredPosRef.current = pos;
    }
    if (oldBlob && oldBlob !== src) letGo(oldBlob);
    window.setTimeout(() => {
      swappingRef.current = false;
    }, 60);
    return true;
  }

  function seekElementTo(pos: number) {
    const el = trackElRef.current;
    if (!el || !preparedKeyRef.current) return;
    if (preparedKindRef.current === "click") {
      const loopSeconds = clickLoopSeconds(
        tempoRef.current,
        beatsRef.current,
        sectionBarsRef.current,
      );
      el.currentTime = wrapIntoLoop(pos, 0, loopSeconds);
    } else {
      el.currentTime = Math.max(0, pos - offsetRef.current);
    }
  }

  async function playElement(): Promise<boolean> {
    const el = trackElRef.current;
    if (!el) return false;
    askForPlaybackSession();
    engineRef.current = "element";
    try {
      await el.play();
      setPlaying(true);
      setBackgroundMsg("");
      setTrackError("");
      return true;
    } catch {
      return false;
    }
  }

  // Play from a position on whichever engine fits: Web Audio in
  // front of you, the element behind you or when there is no
  // decoded buffer to loop.
  async function beginPlayback(pos: number): Promise<boolean> {
    askForPlaybackSession();
    if (document.visibilityState === "visible") {
      const ctx = ensureAudioCtx();
      const wa = ctx ? desiredWebAudio(ctx) : null;
      if (ctx && wa) {
        try {
          await ctx.resume();
        } catch {
          /* fall through to the element */
        }
        if (!intendedRef.current) return false;
        if (ctx.state === "running") {
          trackElRef.current?.pause();
          startWebAudio(ctx, wa, pos);
          setPlaying(true);
          setBackgroundMsg("");
          setTrackError("");
          return true;
        }
      }
    }
    await preparePlayback();
    if (!intendedRef.current) return false;
    seekElementTo(pos);
    return playElement();
  }

  function failPlayback() {
    intendedRef.current = false;
    setPlaying(false);
    setTrackError(
      trackUrlStateRef.current
        ? "couldn't play that file. try mp3, wav or m4a."
        : "couldn't start the click. tap play again.",
    );
  }

  function stopLoop() {
    waitRef.current++;
    intendedRef.current = false;
    const pos = currentTrackPos();
    stopWebAudio();
    trackElRef.current?.pause();
    engineRef.current = null;
    if (trackUrlStateRef.current) {
      desiredPosRef.current = pos;
      setTrackTime(pos);
    } else {
      // The click stops back at bar one.
      desiredPosRef.current = 0;
      if (trackElRef.current && preparedKindRef.current === "click") {
        trackElRef.current.currentTime = 0;
      }
      setTrackTime(0);
    }
    setPlaying(false);
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused";
  }

  function playedThrough() {
    const top = loopRef.current.at;
    stopLoop();
    desiredPosRef.current = top;
    setTrackTime(top);
  }
  const throughRef = useRef(playedThrough);
  throughRef.current = playedThrough;

  function startLoop() {
    vRef.current.stop();
    intendedRef.current = true;
    setPlayingSectionStart(focusSection.start);
    loopRef.current = loopFor(focusSection);
    let pos = desiredPosRef.current;
    if (trackUrlStateRef.current) {
      const loop = loopRef.current;
      if (round !== "beat" && !loop.whole && (pos < loop.start - 0.01 || pos >= loop.end - 0.05)) {
        // coming to this part from somewhere else: from its first bar
        pos = loop.at;
      } else if (!loop.whole && loop.end > loop.start) {
        pos = wrapIntoLoop(pos, loop.start, loop.end);
      } else if (trackDuration > 0 && pos >= trackDuration) {
        pos = 0;
      }
      desiredPosRef.current = pos;
      setTrackTime(pos);
    }
    void beginPlayback(pos).then((ok) => {
      if (!ok && intendedRef.current) failPlayback();
    });
  }

  // Start again.: the beat goes back to the start of the
  // section the cursor is in, or the top of the song when no
  // section is marked. A picked loop region is that section's
  // beat, so it goes back to the loop start; the whole track
  // goes to the section's first bar counted from the first
  // beat; the click goes to bar one. Playing stays playing,
  // paused starts playing: one tap and you hear the section
  // from its top, on phone and laptop alike.
  function restartSection(section = focusSection) {
    vRef.current.stop();
    loopRef.current = loopFor(section);
    const sectionIndex = sections.findIndex(
      (s) => section.start >= s.start && section.start < s.end,
    );
    const barsBeforeSection = sections
      .slice(0, Math.max(0, sectionIndex))
      .reduce((sum, s) => sum + sectionDuration(s, loopBars), 0);
    const pos = trackUrlStateRef.current && round === "part" ? loopRef.current.at : restartPosition({
      hasTrack: Boolean(trackUrlStateRef.current),
      loopWhole: loopRef.current.whole,
      loopStart: loopRef.current.start,
      loopEnd: loopRef.current.end,
      beatOffset: beatOffsetRef.current,
      barsBeforeSection,
      barSeconds: syncBarSeconds,
      trackDuration,
      hasSections: sections.some((s) => s.markerLine != null),
    });
    // The click's bar count follows the section straight away,
    // not a render later, so restarting into a longer or shorter
    // section does not re-prepare mid-beat.
    sectionBarsRef.current = sectionDuration(section, loopBars);
    setPlayingSectionStart(section.start);
    intendedRef.current = true;
    desiredPosRef.current = pos;
    setTrackTime(pos);
    tick(15, true);
    void beginPlayback(pos).then((ok) => {
      if (!ok && intendedRef.current) failPlayback();
    });
  }

  // Leaving the app: the element takes over at the same place,
  // so the beat keeps going off-app and on the lock screen.
  function handoverToElement() {
    if (engineRef.current !== "webaudio" || !intendedRef.current) return;
    const pos = currentTrackPos();
    desiredPosRef.current = pos;
    stopWebAudio();
    engineRef.current = "element";
    void (async () => {
      await preparePlayback();
      if (!intendedRef.current || engineRef.current !== "element") return;
      seekElementTo(pos);
      const ok = await playElement();
      if (!ok) {
        // Nothing is sounding now. Coming back to the app picks
        // it up again; the message there says so plainly.
        engineRef.current = null;
        setPlaying(false);
      }
    })();
  }

  // Back in front of you: Web Audio takes over again, gapless,
  // at the place the element had reached.
  function handoverToWebAudio() {
    if (engineRef.current !== "element" || !intendedRef.current) return;
    const pos = currentTrackPos();
    desiredPosRef.current = pos;
    trackElRef.current?.pause();
    engineRef.current = null;
    void beginPlayback(pos).then((ok) => {
      if (!ok && intendedRef.current) failPlayback();
    });
  }

  const startLoopRef = useRef(startLoop);
  startLoopRef.current = startLoop;
  const stopLoopRef = useRef(stopLoop);
  stopLoopRef.current = stopLoop;
  const restartSectionRef = useRef(restartSection);
  restartSectionRef.current = restartSection;

  useEffect(() => stopLoop, []);

  const listeningRef = useRef(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // from inside the words, where space is a space
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !listeningRef.current) {
        event.preventDefault();
        return playing ? stopLoop() : void startLoop();
      }
      if (event.code !== "Space") return;
      const target = event.target as HTMLElement | null;
      // Space belongs to whatever is focused: a button, a slider,
      // a handle. Only bare page space toggles play.
      if (
        target &&
        (target.tagName === "TEXTAREA" ||
          target.tagName === "INPUT" ||
          target.tagName === "BUTTON" ||
          target.tagName === "SELECT" ||
          target.tagName === "A" ||
          target.isContentEditable ||
          target.getAttribute("role") === "slider" ||
          target.getAttribute("role") === "button")
      )
        return;
      event.preventDefault();
      if (listeningRef.current) return; // it would end what you're recording
      if (playing) stopLoop();
      else startLoop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, focusLine, lines, trackUrl, loopWhole, loopStart, loopEnd, trackVolume]);

  const tapsRef = useRef<number[]>([]);
  function tapTempo() {
    // Tapping while the track plays also marks that moment as a downbeat.
    if (trackUrl && playing) {
      setBeatOffset(currentTrackPos());
    }
    const now = performance.now();
    const taps = tapsRef.current.filter((t) => now - t < 2200);
    taps.push(now);
    tapsRef.current = taps.slice(-6);
    if (taps.length >= 2) {
      const intervals: number[] = [];
      for (let i = 1; i < taps.length; i++) {
        const a = taps[i - 1];
        const b = taps[i];
        if (a != null && b != null) intervals.push(b - a);
      }
      const avg = intervals.reduce((s, v) => s + v, 0) / intervals.length;
      tempoUserSetRef.current = true;
      setTempo(Math.min(240, Math.max(40, Math.round(60000 / avg))));
    }
  }

  /* ----- tempo detection + back to writing ----- */

  function setTempoManual(next: number | ((t: number) => number)) {
    tempoUserSetRef.current = true;
    setTempo(next);
  }

  function acceptDetection() {
    if (!detection) return;
    setTempoBeforeDetection({
      tempo: tempoRef.current,
      beatOffset: beatOffsetRef.current,
    });
    tempoUserSetRef.current = true;
    setTempo(detection.bpm);
    setBeatOffset(detection.firstBeat);
    setDetectionApplied(true);
    setDetectionDismissed(false);
  }

  function scaleDetection(factor: number) {
    if (!detection) return;
    const next = Math.min(240, Math.max(40, Math.round(detection.bpm * factor)));
    if (next === detection.bpm) return;
    setDetection({ ...detection, bpm: next });
    if (detectionApplied) setTempo(next);
  }

  function nudgeDetectionFirstBeat(delta: number) {
    if (!detection) return;
    const cap = trackDuration > 0 ? trackDuration : Infinity;
    const next = Math.min(cap, Math.max(0, detection.firstBeat + delta));
    setDetection({ ...detection, firstBeat: next });
    if (detectionApplied) setBeatOffset(next);
  }

  function revertDetection() {
    if (!tempoBeforeDetection) return;
    tempoUserSetRef.current = true;
    setTempo(tempoBeforeDetection.tempo);
    setBeatOffset(tempoBeforeDetection.beatOffset);
    setDetectionApplied(false);
    // The panel stays, offering the heard tempo again; keep. is
    // the way to dismiss it for good.
    setDetectionDismissed(false);
  }

  // The big way back: close the sheet, land in the pad.
  // Playback is untouched, the track keeps playing and looping.
  function openPage(to: Page) {
    setPage(to);
    setSheet("drafts");
  }
  // open a sheet at the part of it that was asked for. only the
  // sheet moves: scrollIntoView would shift the page behind it too
  function openAt(to: "track" | "voice" | "finish", at?: string) {
    setSheet(to);
    if (to === "track" && (at === "click" || at === "first")) (setFine(true), setBigShut(true));
    if (at) window.setTimeout(() => {
      const box = document.querySelector<HTMLElement>(`.app-${to}`), el = box?.querySelector(`[data-at="${at}"]`);
      if (box) box.scrollTop = el ? box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - 8 : 0;
    }, 60);
  }
  const menuFrom = useRef<"write" | "voice" | "finish">("write");
  function openMenu() {
    if (sheet === "menu") return setSheet(menuFrom.current);
    menuFrom.current = sheet === "voice" || sheet === "finish" ? sheet : "write";
    if (v.mode === "free" || v.mode === "rec") v.stop();
    setGroup(null);
    setConfirmClear(false);
    setSheet("menu");
  }
  function newBlank() {
    stopLoop();
    flushSave();
    loadDraft(null);
    setSheet("write");
    setPendingFocus({ index: 0, caret: 0 });
  }
  function openDraft(draft: Draft) {
    if (draft.id !== activeId) {
      stopLoop();
      flushSave();
      loadDraft(draft);
    }
    setSheet("write");
  }
  /* ----- more than one draft on a beat, and parts between them ----- */

  const nameOf = (d: Draft) => d.title.trim() || d.body.split("\n").find((l) => l.trim() && !parseMarker(l))?.trim() || "untitled.";
  const sameBeat = (d: Draft) => trackName !== "" && d.trackName === trackName && Math.abs(d.trackDuration - trackDuration) < 0.05;
  // a new draft with this one's beat, tempo, loop and first beat, and no words but the ones it is given
  async function draftOnBeat(words: string): Promise<{ draft: Draft; beat: boolean }> {
    const base = (title.trim() || trackName.replace(/\.\w{2,4}$/, "") || "untitled").replace(/\. \d+$/, "").slice(0, 110);
    const all = (await api.listDrafts({})).drafts;
    let n = 2;
    while (all.some((d) => d.title.trim() === `${base}. ${n}`)) n++;
    const key = trackKeyFor(idRef.current), url = trackUrlStateRef.current;
    const blob = (await idbGet<StoredTrack>("blobs", key))?.blob ?? (url ? await fetch(url).then((x) => x.blob()).catch(() => null) : null);
    const meta: TrackMeta = { trackName, trackDuration, loopWhole, loopStart, loopEnd, beatOffset };
    const { draft } = await api.saveDraft({ id: null, title: `${base}. ${n}`, body: words, lineTimings: [], tempo, loopBars, beatsPerBar, ...meta });
    const to = trackKeyFor(draft.id), beat = !trackName || Boolean(blob && (await idbPut("blobs", to, { blob, name: trackName, type: blob.type } satisfies StoredTrack)) && (await idbPut("meta", to, meta)));
    void queryClient.invalidateQueries({ queryKey: ["drafts"] });
    return { draft, beat };
  }
  const NOROOM = "there wasn't room on this device for another copy of the beat, so the new draft only has its name. add it there with add beat.";
  async function anotherOnBeat() {
    if (partBusy) return;
    setPartBusy(true);
    try {
      const { draft, beat } = await draftOnBeat("");
      openDraft(draft);
      setPendingFocus({ index: 0, caret: 0 });
      setPadMsg(beat ? "same beat, blank pad. the other one is saved in drafts." : NOROOM);
    } catch {
      setPartMsg("that didn't save, so nothing changed. try again.");
    } finally {
      setPartBusy(false);
    }
  }
  function openPart(at: { start: number; end: number }) {
    setPartAt({ start: at.start, end: at.end });
    setPartMsg("");
    openPage("part");
  }
  /* a part goes on the end of another draft, and only once it is safely there does it leave this one.
     recordings are timed to the parts around them, so a song that has some gives a copy and keeps its own */
  async function sendPart(to: Draft | "new", move: boolean) {
    const at = partAt, was = linesRef.current, session = sessionRef.current;
    if (!at || partBusy) return;
    const part = was.slice(at.start, at.end);
    while (part.length && !(part[part.length - 1] ?? "").trim()) part.pop();
    if (!part.some((l) => l.trim())) return setPartMsg("there's nothing in that part yet.");
    setPartBusy(true);
    setPartMsg("");
    try {
      const i = sections.findIndex((x) => x.markerLine != null && x.start === at.start && x.end === at.end);
      const key = i < 0 ? "" : (v.plan().parts.find((p) => p.i === i)?.key ?? "");
      const sung = key ? v.takes.filter((t) => !t.gone && t.scope === "part" && t.part === key) : [];
      const made = to === "new" ? await draftOnBeat("") : null;
      const target = made?.draft ?? (await api.listDrafts({})).drafts.find((d) => d.id === (to as Draft).id);
      if (!target) throw new Error("that draft has gone. pick another.");
      const body = [target.body.replace(/\s+$/, ""), part.join("\n")].filter(Boolean).join("\n\n");
      if (body.length > 50000) throw new Error("that is more than one draft holds, so nothing moved.");
      let voiceKey = target.voice ?? "";
      if (sung.length) {
        const there = parseSections(linesFromBody(body)), last = there[there.length - 1], n = last?.name.toLowerCase() ?? "";
        const goes = `${n}#${there.filter((x) => x.markerLine != null && x.name.toLowerCase() === n).length}`;
        voiceKey ||= newVoiceKey();
        const comp = (await loadVoice(voiceKey)).comp, picks = { ...comp.picks };
        for (const t of sung) {
          const id = newTakeId(voiceKey);
          await saveTake({ ...t, id, part: goes });
          if (v.comp.picks[key] === t.id) picks[goes] = id;
        }
        await saveComp({ ...comp, picks });
      }
      const { id, updatedAt: _u, ...rest } = target;
      await api.saveDraft({ ...rest, id, body, ...(voiceKey ? { voice: voiceKey } : {}) });
      void queryClient.invalidateQueries({ queryKey: ["drafts"] });
      if (session !== sessionRef.current) return;
      const what = i < 0 ? `${part.length} ${part.length === 1 ? "line" : "lines"}` : `the ${sectionLabel(sections[i] as (typeof sections)[number], sections.length)}`;
      const said = `at the end of ${nameOf({ ...target, body })}${sung.length ? `, with ${sung.length} ${sung.length === 1 ? "take" : "takes"}` : ""}.${made && !made.beat ? ` ${NOROOM}` : ""}`;
      setSelectMode(false);
      if (move && linesRef.current === was) {
        const next = [...was.slice(0, at.start), ...was.slice(at.end)];
        applyPadEdit(next.length ? next : [""], { line: Math.max(0, Math.min(at.start, next.length - 1)), offset: 0 }, "the part that moved", `${what} moved. it's ${said} undo puts it back here too.`);
      } else {
        clearPadSelection();
        setPadMsg(`${what} copied. it's ${said}`);
      }
      setSheet("write");
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setPartMsg(/moved\.$|another\.$/.test(m) ? m : "that didn't save, so nothing was taken out of this draft. try again.");
    } finally {
      setPartBusy(false);
    }
  }
  function openRhyme() {
    setRhymeFrom(null);
    setRhymeOpen(true);
    setRhymeHelp(true);
    if (look.just) setLook({ ...look, just: false });
    setSheet("write");
    window.setTimeout(() => scrollLineIntoPad(focusLine, "nearest"), 80);
  }
  function freestyleNow() {
    if (v.ask) return v.setAsk(false);
    setMarking(false);
    setQuick(null);
    setRhymeOpen(false);
    setTempoOpen(false);
    setSheet("write");
    void v.freestyle();
  }

  // finish. while something is recording: it stops and is kept, as stop. would
  function goFinish() {
    if (v.mode === "free" || v.mode === "rec") v.stop();
    setSheet("finish");
  }
  function goVoice() {
    if (v.mode === "free") v.stop();
    setSheet("voice");
  }

  function goWrite() {
    v.setAsk(false);
    setSheet("write");
    const index = focusLine;
    const caret = (lines[index] ?? "").length;
    setPendingFocus({ index, caret });
    window.setTimeout(() => {
      // already in the words, maybe already typing: the cursor is yours
      if (document.activeElement?.closest(".app-pad")) return;
      focusLineEl(index, caret);
      scrollLineIntoPad(index, "center");
    }, 90);
  }

  /* ----- instrumental ----- */

  function ensureAudioCtx(): AudioContext | null {
    if (!audioRef.current) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      audioRef.current = new AC();
    }
    void audioRef.current.resume();
    return audioRef.current;
  }

  function seekTrack(pos: number) {
    let next = Math.max(0, trackDuration > 0 ? Math.min(trackDuration, pos) : pos);
    if (!loopWhole && loopEnd > loopStart) {
      next = Math.min(loopEnd - 0.01, Math.max(loopStart, next));
    }
    desiredPosRef.current = next;
    setTrackTime(next);
    if (engineRef.current === "webaudio" && intendedRef.current) {
      // Restart the buffer at the new place; the loop points
      // themselves do not move.
      const ctx = audioRef.current;
      const wa = ctx ? desiredWebAudio(ctx) : null;
      if (ctx && wa) startWebAudio(ctx, wa, next);
    } else if (preparedKindRef.current !== "click") {
      seekElementTo(next);
    }
  }

  async function pickTrack(
    file: File | undefined,
    restore?: {
      stayOnWrite?: boolean;
      loopWhole?: boolean;
      loopStart?: number;
      loopEnd?: number;
      beatOffset?: number;
      // Restored from this device, a pack, or undo: tempo, loop
      // and first beat are already settled, so no detection and
      // no undo/recovery capture of the track it replaces.
      restored?: boolean;
      fromUndo?: boolean;
    },
  ) {
    if (!file) return;
    if (!restore?.restored || restore?.fromUndo) {
      // A hand-picked file cancels any restore still in flight,
      // and the track it replaces stays undoable (and, unless
      // this is itself an undo, recoverable after a reload).
      restoreTokenRef.current += 1;
      const previous = trackFileRef.current;
      if (previous && previous !== file) {
        const pad = padSnapshotRef.current;
        undoTrackRef.current = {
          file: previous,
          meta: {
            trackName: pad.trackName,
            trackDuration: pad.trackDuration,
            loopWhole: pad.loopWhole,
            loopStart: pad.loopStart,
            loopEnd: pad.loopEnd,
            beatOffset: pad.beatOffset,
          },
          tempo,
        };
        setUndoTrackLabel(previous.name);
        if (!restore?.fromUndo && !restore?.restored) {
          const entry = pushRecovery(
            `draft before replacing ${previous.name}`,
            pad,
            { ownsTrack: true },
          );
          const recoveryKey = `recovery-${entry.id}`;
          void storeTrackBlob(recoveryKey, previous);
          updateRecoveryTrackKey(entry.id, recoveryKey);
        }
      }
    }
    setConfirmReplaceTrack(false);
    setConfirmRemoveTrack(false);
    setTrackKeepMsg("");
    trackFileRef.current = file;
    // Keep the file on this device under this draft, so reopening
    // the draft brings the beat back. Very large files are not
    // kept: the name, loop and first beat still save, and the
    // writer is told the file itself will need adding again.
    if (file.size > 120_000_000) {
      setTrackKeepMsg(
        "this file is too big to keep on this device. its name, loop and first beat save with the draft; add the file again next time.",
      );
    } else {
      void storeTrackBlob(trackKeyFor(idRef.current), file).then((ok) => {
        if (!ok) {
          setTrackKeepMsg(
            "couldn't keep the instrumental file on this device. its name, loop and first beat save with the draft; add the file again next time.",
          );
        }
      });
    }
    setTrackFileSize(file.size);
    stopLoop();
    preparedKeyRef.current = "";
    preparedKindRef.current = "";
    offsetRef.current = 0;
    desiredPosRef.current = 0;
    if (loopBlobUrlRef.current) letGo(loopBlobUrlRef.current);
    loopBlobUrlRef.current = null;
    if (trackUrlRef.current) letGo(trackUrlRef.current);
    const url = URL.createObjectURL(file);
    trackUrlRef.current = url;
    bufferRef.current = null;
    setPeaks([]);
    setTrackUrl(url);
    setTrackName(file.name);
    setTrackDuration(0);
    setTrackTime(0);
    setLoopWhole(restore?.loopWhole ?? true);
    setLoopStart(restore?.loopStart ?? 0);
    setLoopEnd(restore?.loopEnd ?? 0);
    setBeatOffset(restore?.beatOffset ?? 0);
    setTrackError("");
    if (!restore?.stayOnWrite) setSheet("track");
    setDetection(null);
    setDetectionStatus("listening");
    setDetectionApplied(false);
    setDetectionDismissed(false);
    setMarkMsg("");
    setWaveZoom(1);
    setWaveViewStart(0);
    setTempoBeforeDetection(null);
    // A very large file decoded whole can get the tab killed on a
    // phone. Past this size, play it plainly through the element:
    // no waveform, no tempo guess, loop by seeking. Tap tempo and
    // the seconds boxes still work.
    if (file.size > 120_000_000) {
      setDetectionStatus("failed");
      setTrackError(
        "big file. playing it without a waveform or tempo guess, so the phone does not choke. tap tempo below.",
      );
      return;
    }
    // Decode locally for the waveform and seamless region looping.
    // If the format won't decode, the plain audio element still plays it.
    let opened = () => {};
    const opening = (openingRef.current = new Promise<void>((done) => (opened = done)));
    try {
      const ctx = ensureAudioCtx();
      if (!ctx) {
        setDetectionStatus("failed");
        return;
      }
      const bytes = await file.arrayBuffer();
      // safari never answers when it is given an empty file
      if (bytes.byteLength < 16) throw new Error("empty file");
      const buffer = await ctx.decodeAudioData(bytes.slice(0));
      if (trackUrlRef.current !== url) return;
      bufferRef.current = buffer;
      opened();
      setTrackDuration(buffer.duration);
      // A restored loop or first beat can point past the end of
      // this file (a different take, a trimmed export). Pull it
      // inside the file instead of landing it raw.
      setLoopStart((prev) => clampNumber(prev, 0, buffer.duration));
      setBeatOffset((prev) => clampNumber(prev, 0, buffer.duration));
      setLoopEnd((prev) =>
        prev > 0 ? clampNumber(prev, 0, buffer.duration) : buffer.duration,
      );
      if (
        restore &&
        restore.loopWhole === false &&
        (restore.loopEnd ?? 0) <= (restore.loopStart ?? 0)
      ) {
        setLoopWhole(true);
      }
      // Peaks from every channel, so a track panned hard to one
      // side does not draw as silence.
      const channels: Float32Array[] = [];
      for (let c = 0; c < Math.min(2, buffer.numberOfChannels); c++) {
        channels.push(buffer.getChannelData(c));
      }
      const channel = channels[0] ?? new Float32Array(0);
      const buckets = 720;
      const per = Math.max(1, Math.floor(channel.length / buckets));
      const nextPeaks: number[] = [];
      for (let i = 0; i < buckets; i++) {
        let peak = 0;
        const from = i * per;
        const step = Math.max(1, Math.floor(per / 64));
        for (const data of channels) {
          for (let j = from; j < Math.min(data.length, from + per); j += step) {
            peak = Math.max(peak, Math.abs(data[j] ?? 0));
          }
        }
        nextPeaks.push(peak);
      }
      const max = Math.max(...nextPeaks, 0.01);
      setPeaks(nextPeaks.map((p) => p / max));
      // Listen for the tempo. Yield first so "listening" can paint.
      await new Promise((resolve) => setTimeout(resolve, 30));
      if (trackUrlRef.current !== url) return;
      if (restore?.restored) {
        // The pack, the kept file or undo brought tempo, loop and
        // first beat with it. Listening again would only argue.
        setDetectionStatus("idle");
        return;
      }
      const estimate = estimateTempo(buffer);
      if (!estimate) {
        setDetectionStatus("failed");
        return;
      }
      setDetection(estimate);
      setDetectionStatus("done");
      if (!tempoUserSetRef.current) {
        // Nobody has set a tempo yet, so use the heard one straight
        // away. The panel still offers half, double and the way back.
        setTempoBeforeDetection({
          tempo: tempoRef.current,
          beatOffset: beatOffsetRef.current,
        });
        setTempo(estimate.bpm);
        setBeatOffset(estimate.firstBeat);
        setDetectionApplied(true);
      }
    } catch {
      /* element fallback: plays, but no waveform and no tempo guess */
      if (trackUrlRef.current === url) setDetectionStatus("failed");
    } finally {
      opened();
      if (openingRef.current === opening) openingRef.current = null;
    }
  }

  // Stop and unload the media, without touching the draft's
  // reference to it (name, loop, first beat). Callers decide
  // whether the reference stays (switching drafts, restoring)
  // or goes (remove, confirmed in the UI first).
  function clearLoadedTrack() {
    stopLoop();
    preparedKeyRef.current = "";
    preparedKindRef.current = "";
    offsetRef.current = 0;
    desiredPosRef.current = 0;
    if (loopBlobUrlRef.current) letGo(loopBlobUrlRef.current);
    loopBlobUrlRef.current = null;
    if (trackElRef.current) {
      trackElRef.current.removeAttribute("src");
      trackElRef.current.load();
    }
    bufferRef.current = null;
    trackFileRef.current = null;
    setTrackFileSize(0);
    setPeaks([]);
    if (trackUrlRef.current) letGo(trackUrlRef.current);
    trackUrlRef.current = null;
    setTrackUrl(null);
    setTrackTime(0);
    setTrackError("");
    setDetection(null);
    setDetectionStatus("idle");
    setDetectionApplied(false);
    setDetectionDismissed(false);
    setMarkMsg("");
    setWaveZoom(1);
    setWaveViewStart(0);
    setTempoBeforeDetection(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function updateRecoveryTrackKey(entryId: string, trackKey: string) {
    const next = recoveryRef.current.map((entry) =>
      entry.id === entryId ? { ...entry, trackKey } : entry,
    );
    recoveryRef.current = next;
    setRecovery(next);
    writeRecovery(next);
  }

  async function removeTrack() {
    const previous = trackFileRef.current;
    const pad = padSnapshotRef.current;
    restoreTokenRef.current += 1;
    if (previous) {
      undoTrackRef.current = {
        file: previous,
        meta: {
          trackName: pad.trackName,
          trackDuration: pad.trackDuration,
          loopWhole: pad.loopWhole,
          loopStart: pad.loopStart,
          loopEnd: pad.loopEnd,
          beatOffset: pad.beatOffset,
        },
        tempo,
      };
      setUndoTrackLabel(previous.name);
      // A copy of the draft and the file go to recovery, so remove
      // is undoable after a reload too. The draft's own kept
      // copy is deleted: removed means removed.
      const entry = pushRecovery(
        `draft before removing ${previous.name}`,
        pad,
        { ownsTrack: true },
      );
      const recoveryKey = `recovery-${entry.id}`;
      await storeTrackBlob(recoveryKey, previous);
      updateRecoveryTrackKey(entry.id, recoveryKey);
    }
    await idbDelete("blobs", trackKeyFor(idRef.current));
    await idbDelete("meta", trackKeyFor(idRef.current));
    clearLoadedTrack();
    setTrackName("");
    setTrackDuration(0);
    setLoopWhole(true);
    setLoopStart(0);
    setLoopEnd(0);
    setBeatOffset(0);
    setTrackKeepMsg("");
    setConfirmRemoveTrack(false);
    setSheet("track");
    setBackgroundMsg(
      previous
        ? `instrumental removed. undo below, or recover it from menu. drafts. recovery.`
        : "instrumental removed.",
    );
  }

  function undoTrackChange() {
    const undo = undoTrackRef.current;
    if (!undo) return;
    undoTrackRef.current = null;
    setUndoTrackLabel("");
    setTempo(undo.tempo);
    tempoUserSetRef.current = true;
    void pickTrack(undo.file, {
      loopWhole: undo.meta.loopWhole,
      loopStart: undo.meta.loopStart,
      loopEnd: undo.meta.loopEnd,
      beatOffset: undo.meta.beatOffset,
      restored: true,
      fromUndo: true,
    });
    setBackgroundMsg(`${undo.file.name} is back, with its loop.`);
  }

  // Keep this draft's track meta on the device as the loop moves,
  // beside the blob. The server copy is the one that travels;
  // this is the fallback if a save never landed.
  useEffect(() => {
    if (!loaded || !trackName) return;
    const timer = setTimeout(() => {
      void idbPut("meta", trackKeyFor(idRef.current), {
        trackName,
        trackDuration: round3(trackDuration),
        loopWhole,
        loopStart: round3(loopStart),
        loopEnd: round3(loopEnd),
        beatOffset: round3(beatOffset),
      } satisfies TrackMeta);
    }, 400);
    return () => clearTimeout(timer);
  }, [loaded, trackName, trackDuration, loopWhole, loopStart, loopEnd, beatOffset]);

  useEffect(() => {
    const el = trackElRef.current;
    if (el && preparedKindRef.current !== "click") el.volume = trackVolume;
    if (waGainRef.current && waLoopRef.current.kind === "track") {
      waGainRef.current.gain.value = trackVolume * roomRef.current;
      if (audioRef.current) laneFade(audioRef.current);
    }
  }, [trackVolume, hasVoice]);

  // Another part, another take or a new level: the voice follows, the beat carries on.
  useEffect(() => {
    if (withVoice && playing && engineRef.current === "webaudio") void laneOn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusSectionIndex, v.takes, v.comp, sections.length]);

  useEffect(() => {
    const el = trackElRef.current;
    if (el && preparedKindRef.current === "click") el.volume = clickOn ? 1 : 0;
    if (waGainRef.current && waLoopRef.current.kind === "click") {
      waGainRef.current.gain.value = clickOn ? 1 : 0;
    }
  }, [clickOn]);

  // When the loop selection (or the click's tempo, beats or bars)
  // changes under a playing beat, move the sounding loop to match.
  // Debounced so dragging a handle does not restart on every move;
  // playback carries on from the same place in the track. A change
  // that does not move the loop (the section readout advancing
  // over a whole track, say) restarts nothing: the key says so.
  useEffect(() => {
    if (!intendedRef.current) return;
    const timer = setTimeout(() => {
      if (!intendedRef.current) return;
      if (engineRef.current === "webaudio") {
        const ctx = audioRef.current;
        const wa = ctx ? desiredWebAudio(ctx) : null;
        if (ctx && wa && wa.key !== waKeyRef.current) {
          startWebAudio(ctx, wa, currentTrackPos());
        }
        return;
      }
      if (engineRef.current === "element") {
        void (async () => {
          const pos = currentTrackPos();
          desiredPosRef.current = pos;
          await preparePlayback();
          if (!intendedRef.current || engineRef.current !== "element") return;
          seekElementTo(pos);
          await playElement();
        })();
      }
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackUrl, loopWhole, loopStart, loopEnd, tempo, beatsPerBar, activeBars, round, heard.start, heard.end]);

  // Playhead + time readout while the track plays.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let lastState = 0;
    const tick = (now: number) => {
      const pos = currentTrackPos();
      if (playheadRef.current && trackDuration > 0) {
        playheadRef.current.style.left = `${(pos / trackDuration) * 100}%`;
      }
      if (trackUrlStateRef.current) {
        const t = heardPos();
        let on: number | null = null, best = -1;
        lineTimingsRef.current.forEach((x, i) => { if (x != null && x <= t && x > best && (linesRef.current[i] ?? "").trim()) (on = i, best = x); });
        setLit(on);
        setBeatNow(((Math.floor((t - beatOffsetRef.current) / (60 / tempoRef.current)) % beatsRef.current) + beatsRef.current) % beatsRef.current);
      }
      if (now - lastState > 200) {
        lastState = now;
        setTrackTime(pos);
        desiredPosRef.current = pos;
        // Lock-screen position while Web Audio is sounding; the
        // element reports its own through timeupdate.
        if (
          engineRef.current === "webaudio" &&
          "mediaSession" in navigator
        ) {
          const loop = waLoopRef.current;
          const duration = loop.end - loop.start;
          if (duration > 0) {
            try {
              navigator.mediaSession.setPositionState({
                duration,
                playbackRate: 1,
                position: Math.min(Math.max(0, pos - loop.start), duration),
              });
            } catch {
              /* position state is optional */
            }
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); setLit(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, trackUrl, trackDuration]);

  // Lock-screen and headphone controls, where the phone offers them.
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    try {
      session.metadata = new MediaMetadata({
        title: trackName || title.trim() || "draft. beat",
        artist: "draft.",
        album: trackName ? "instrumental, looping" : `${tempo} bpm click, looping`,
      });
    } catch {
      /* metadata is a nicety, never a blocker */
    }
    session.playbackState = playing ? "playing" : "paused";
    const set = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null,
    ) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        /* unsupported action on this phone */
      }
    };
    // headphones can send these by themselves when a mic opens. a recording has its own stop.
    set("play", () => listeningRef.current || startLoopRef.current());
    set("pause", () => listeningRef.current || stopLoopRef.current());
    set("stop", () => listeningRef.current || stopLoopRef.current());
    // Previous-track on headphones or the lock screen is start
    // again.: back to the top of the section.
    set("previoustrack", () => restartSectionRef.current());
    set("seekbackward", (details) => {
      seekTrack(currentTrackPos() - (details.seekOffset ?? 10));
    });
    set("seekforward", (details) => {
      seekTrack(currentTrackPos() + (details.seekOffset ?? 10));
    });
    set("seekto", (details) => {
      if (details.seekTime == null) return;
      if (engineRef.current === "webaudio") {
        seekTrack(waLoopRef.current.start + details.seekTime);
      } else if (preparedKindRef.current !== "slice") {
        seekTrack(offsetRef.current + details.seekTime);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, trackName, title, tempo]);

  // Moving off the app: save the words, hand the beat to the
  // media element so it keeps going behind you and on the lock
  // screen. Coming back: Web Audio takes over again at the same
  // place, gapless. If iOS stopped everything anyway, pick it up
  // once; if the phone still says no, say so plainly instead of
  // pretending.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        flushSave();
        handoverToElement();
        return;
      }
      void audioRef.current?.resume().catch(() => undefined);
      if (!intendedRef.current) return;
      if (engineRef.current === "element") {
        const el = trackElRef.current;
        if (el && !el.paused) {
          handoverToWebAudio();
          return;
        }
      }
      if (engineRef.current === "webaudio" && waSourceRef.current) return;
      void beginPlayback(desiredPosRef.current).then((ok) => {
        if (!ok && intendedRef.current) {
          intendedRef.current = false;
          setPlaying(false);
          setBackgroundMsg(
            "ios stopped the beat while you were away. tap play and it picks up where it left off.",
          );
        }
      });
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Click locked to the track position at the synced tempo.
  useEffect(() => {
    if (!playing || !trackUrl || !trackClickOn) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const beatSec = 60 / tempo;
    let nextBeat = Math.floor((currentTrackPos() - beatOffset) / beatSec) + 1;
    const timer = setInterval(() => {
      const pos = currentTrackPos();
      let beatTime = beatOffset + nextBeat * beatSec;
      if (beatTime < pos - 0.2 || beatTime > pos + 1) {
        nextBeat = Math.floor((pos - beatOffset) / beatSec) + 1;
        beatTime = beatOffset + nextBeat * beatSec;
      }
      while (beatTime < pos + 0.15) {
        if (beatTime >= pos - 0.02) {
          const barBeat = ((nextBeat % beatsPerBar) + beatsPerBar) % beatsPerBar;
          click(ctx.currentTime + Math.max(0, beatTime - pos), barBeat === 0, barBeat === 0, true);
        }
        nextBeat += 1;
        beatTime = beatOffset + nextBeat * beatSec;
      }
    }, 25);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, trackUrl, trackClickOn, tempo, beatsPerBar, beatOffset]);

  /* ----- buzz on bars ----- */

  function tick(pattern: number | number[] = 15, force = false) {
    if (!hapticsOnRef.current) return;
    const now = performance.now();
    // A fast drag crosses bars quicker than a phone can buzz
    // distinctly; one tick per crossing, throttled, reads as a
    // ratchet instead of a continuous hum.
    if (!force && now - lastTickRef.current < 60) return;
    lastTickRef.current = now;
    try {
      if (typeof navigator.vibrate === "function") {
        if (navigator.vibrate(pattern)) return;
      }
    } catch {
      /* fall through to the switch tick */
    }
    // iPhone Safari has no Vibration API. Toggling a native switch
    // control is the one haptic iOS gives web pages; where the
    // in-app browser does not allow it, this stays silent.
    // That press can take the cursor with it, and the keyboard, so
    // never while there's somewhere to type.
    if ((document.activeElement as HTMLElement | null)?.matches("textarea, input:not([type=checkbox], [type=range], [type=file])")) return;
    try {
      switchLabelRef.current?.click();
    } catch {
      /* silent is fine */
    }
  }

  function barIndexAt(time: number): number {
    if (syncBarSeconds <= 0) return 0;
    const bars = (time - beatOffset) / syncBarSeconds;
    return snapMode === "bar" ? Math.round(bars) : Math.floor(bars);
  }

  // One tick when the selection's start bar, end bar or bar count
  // changes, whichever the drag just did.
  function tickForLoopMove(
    prevStart: number,
    prevEnd: number,
    nextStart: number,
    nextEnd: number,
  ) {
    if (syncBarSeconds <= 0) return;
    const prevBars = Math.round((prevEnd - prevStart) / syncBarSeconds);
    const nextBars = Math.round((nextEnd - nextStart) / syncBarSeconds);
    if (
      barIndexAt(prevStart) !== barIndexAt(nextStart) ||
      barIndexAt(prevEnd) !== barIndexAt(nextEnd) ||
      prevBars !== nextBars
    ) {
      tick(15);
    }
  }

  function setLoopSelection(start: number, end: number) {
    tickForLoopMove(loopPosRef.current.start, loopPosRef.current.end, start, end);
    loopPosRef.current = { start, end };
    setLoopStart(start);
    setLoopEnd(end);
  }

  function snapUnitFor(mode: "off" | "beat" | "bar"): number {
    return mode === "bar" ? syncBarSeconds : mode === "beat" ? 60 / tempo : 0;
  }

  function snapTime(value: number): number {
    const unit = snapUnitFor(snapMode);
    if (!unit) return value;
    return beatOffset + Math.round((value - beatOffset) / unit) * unit;
  }

  // Snap a whole selection onto the grid. A start in the pickup before
  // bar one lands on bar one, and an end past the last bar line lands
  // on that line, so the loop is always whole bars (or beats).
  function snappedSelection(
    start: number,
    end: number,
    unit: number,
  ): [number, number] {
    if (!unit || trackDuration <= 0) return [start, end];
    const snap = (v: number) =>
      beatOffset + Math.round((v - beatOffset) / unit) * unit;
    let a = snap(start);
    if (a < beatOffset) a = beatOffset;
    let b = snap(end);
    if (b > trackDuration) {
      b = beatOffset + Math.floor((trackDuration - beatOffset) / unit) * unit;
    }
    if (b - a < unit) {
      b = a + unit;
      if (b > trackDuration) {
        b = beatOffset + Math.floor((trackDuration - beatOffset) / unit) * unit;
        a = Math.max(beatOffset, b - unit);
      }
    }
    return [Math.max(0, a), Math.min(trackDuration, b)];
  }

  // Switching snap on re-snaps the current loop straight away, so the
  // toggle visibly does something instead of only affecting next drag.
  function applySnapMode(mode: "off" | "beat" | "bar") {
    setSnapMode(mode);
    if (loopWhole || trackDuration <= 0) return;
    const [a, b] = snappedSelection(loopStart, loopEnd, snapUnitFor(mode));
    setLoopSelection(a, b);
  }

  function snapLoopToBars() {
    if (loopWhole || trackDuration <= 0) return;
    const [a, b] = snappedSelection(loopStart, loopEnd, syncBarSeconds);
    setLoopSelection(a, b);
  }

  // Pointer position along an element's own x-axis, in pixels. On
  // the rotated stage the page's x-axis runs down the screen, so
  // screen y is what moves a handle along the waveform.
  function localX(clientX: number, clientY: number, rect: DOMRect): number {
    return rotatedStageRef.current ? clientY - rect.top : clientX - rect.left;
  }

  // Track time under a screen point in the waveform box, through
  // the current zoom and view offset.
  function timelineTime(clientX: number, clientY = 0): number {
    const el = timelineRef.current;
    if (!el || trackDuration <= 0) return 0;
    const rect = el.getBoundingClientRect();
    const span = rotatedStageRef.current ? rect.height : rect.width;
    const ratio =
      span > 0
        ? Math.min(1, Math.max(0, localX(clientX, clientY, rect) / span))
        : 0;
    return waveViewStart + ratio * (trackDuration / waveZoom);
  }

  // Where a screen point sits across the waveform box, 0 to 1.
  function timelineFrac(clientX: number, clientY = 0): number {
    const el = timelineRef.current;
    if (!el) return 0.5;
    const rect = el.getBoundingClientRect();
    const span = rotatedStageRef.current ? rect.height : rect.width;
    return span > 0
      ? Math.min(1, Math.max(0, localX(clientX, clientY, rect) / span))
      : 0.5;
  }

  // One entry point for every waveform touch, handles included, so
  // the gestures never fight: a handle touch registers here first
  // and wins over the waveform underneath it, and a second finger
  // anywhere turns the touch into a pinch zoom and cancels whatever
  // drag was under way.
  function beginWavePointer(
    e: React.PointerEvent,
    mode: "start" | "end" | "body",
  ) {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    timelineRef.current?.setPointerCapture(e.pointerId);
    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      if (a && b) {
        pinchRef.current = {
          startDist: Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)),
          startZoom: waveZoom,
          centerTime: timelineTime((a.x + b.x) / 2, (a.y + b.y) / 2),
        };
        dragRef.current = null;
      }
      return;
    }
    dragRef.current = {
      mode,
      fromX: e.clientX,
      fromY: e.clientY,
      moved: mode === "start" || mode === "end",
      origViewStart: waveViewStart,
      origStart: loopStart,
      origEnd: loopEnd,
      origWhole: loopWhole,
    };
  }

  /* ----- waveform zoom + pan -----
     The track layer is waveZoom times the visible width, offset by
     waveViewStart; the selection and handles are an overlay on the
     box itself. That split is what lets a body drag slide the
     track while the markers stay put on screen. Pinch, the +/-
     buttons and zoom-to-selection anchor on a track time so the
     spot under your fingers stays put, and zooming pulls the view
     back inside the file. */
  function zoomWaveform(next: number, anchorTime?: number, anchorFrac = 0.5) {
    const clamped = Math.min(32, Math.max(1, next));
    if (trackDuration > 0) {
      const span = trackDuration / clamped;
      const anchor =
        anchorTime ?? waveViewStart + anchorFrac * (trackDuration / waveZoom);
      const maxStart = Math.max(0, trackDuration - span);
      setWaveViewStart(
        Math.min(maxStart, Math.max(0, anchor - anchorFrac * span)),
      );
    }
    setWaveZoom(clamped);
  }

  function zoomToSelection() {
    if (loopWhole || loopEnd <= loopStart || trackDuration <= 0) return;
    zoomWaveform(
      (trackDuration / (loopEnd - loopStart)) * 0.94,
      (loopStart + loopEnd) / 2,
      0.5,
    );
  }

  function resetWaveZoom() {
    setWaveZoom(1);
    setWaveViewStart(0);
  }

  // Ctrl/cmd + wheel zooms on desktop, anchored at the pointer.
  const zoomWaveformRef = useRef(zoomWaveform);
  zoomWaveformRef.current = zoomWaveform;
  const waveZoomRef = useRef(waveZoom);
  waveZoomRef.current = waveZoom;
  const timelineFracRef = useRef(timelineFrac);
  timelineFracRef.current = timelineFrac;
  useEffect(() => {
    const box = timelineRef.current;
    if (!box) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomWaveformRef.current(
        waveZoomRef.current * Math.exp(-event.deltaY * 0.01),
        undefined,
        timelineFracRef.current(event.clientX, event.clientY),
      );
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, [trackUrl, effectiveTrackOpen]);

  useEffect(
    () => () => {
      if (trackUrlRef.current) letGo(trackUrlRef.current);
    },
    [],
  );

  const barSeconds = (beatsPerBar * 60) / tempo;
  const loopBarsCount =
    loopEnd > loopStart ? (loopEnd - loopStart) / barSeconds : 0;
  // With snap on, a loop is at least one whole bar (or beat) long.
  const minLoopLength =
    snapMode === "bar" ? syncBarSeconds : snapMode === "beat" ? 60 / tempo : 0.5;

  function clampLoopStart(value: number) {
    // In bar mode the earliest start is bar one, not the pickup.
    const floor =
      snapMode === "bar" && beatOffset > 0 && beatOffset < loopEnd
        ? beatOffset
        : 0;
    const max = Math.max(floor, (loopEnd || trackDuration) - minLoopLength);
    const next = Math.min(
      max,
      Math.max(floor, Number.isFinite(value) ? value : floor),
    );
    tickForLoopMove(loopPosRef.current.start, loopPosRef.current.end, next, loopEnd);
    loopPosRef.current = { start: next, end: loopEnd };
    setLoopStart(next);
  }

  function clampLoopEnd(value: number) {
    const min = loopStart + minLoopLength;
    // In bar mode the latest end is the last whole bar line, so the
    // loop never ends mid-bar at the end of the file.
    let cap = trackDuration;
    if (snapMode === "bar" && trackDuration > beatOffset) {
      const lastBarLine =
        beatOffset +
        Math.floor((trackDuration - beatOffset) / syncBarSeconds) *
          syncBarSeconds;
      if (lastBarLine >= min) cap = lastBarLine;
    }
    const capped = cap > 0 ? Math.min(cap, value) : value;
    const next = Math.max(min, Number.isFinite(capped) ? capped : min);
    tickForLoopMove(loopPosRef.current.start, loopPosRef.current.end, loopStart, next);
    loopPosRef.current = { start: loopStart, end: next };
    setLoopEnd(next);
  }

  /* ----- bar grid + marking the loop as a section ----- */

  const selectionWholeBars =
    loopBarsCount > 0 && Math.abs(loopBarsCount - Math.round(loopBarsCount)) < 0.01;
  const selectionStartBar =
    Math.round((loopStart - beatOffset) / barSeconds) + 1;
  const selectionEndBar = selectionStartBar + Math.round(loopBarsCount) - 1;
  // What "mark this as" would write: the selected loop, or the whole
  // track counted from bar one when the whole track is looping.
  const markBarsExact = loopWhole
    ? Math.max(0, trackDuration - beatOffset) / barSeconds
    : loopBarsCount;
  const markBars = Math.min(128, Math.max(1, Math.round(markBarsExact)));

  function changeLoopBars(delta: number) {
    const bars = Math.max(1, Math.round(loopBarsCount) + delta);
    if (snapMode === "bar") {
      const [a, b] = snappedSelection(
        loopStart,
        loopStart + bars * syncBarSeconds,
        syncBarSeconds,
      );
      setLoopSelection(a, b);
    } else {
      clampLoopEnd(loopStart + bars * syncBarSeconds);
    }
  }

  /* ----- thumb-first section selection -----
     Tap a bar and the loop starts there, length unchanged. Hold
     the waveform and push left or right and the track slides under
     the markers, which stay put on screen; only the big in/out
     handles move the markers themselves. The big steppers move
     the start bar and the length a bar at a time, and the presets
     set 2/4/8/16 bars in one tap. Every move lands on the snap grid
     (whole bars by default) and ticks the buzz as bars change. */

  // The last time a loop may end: the last whole bar line in bar
  // mode, otherwise the end of the file.
  function loopEndCap(): number {
    if (snapMode === "bar" && trackDuration > beatOffset) {
      const lastBarLine =
        beatOffset +
        Math.floor((trackDuration - beatOffset) / syncBarSeconds) *
          syncBarSeconds;
      if (lastBarLine > beatOffset) return lastBarLine;
    }
    return trackDuration;
  }

  function loopFloor(): number {
    return snapMode === "bar" ? beatOffset : 0;
  }

  // Place a loop of `length` seconds starting as near `wantedStart`
  // as the track allows, snapped, shifting back from the end rather
  // than shrinking when it would run off the file.
  function placeLoop(wantedStart: number, length: number) {
    if (trackDuration <= 0) return;
    const cap = loopEndCap();
    const floor = loopFloor();
    const fitLength = Math.min(length, Math.max(minLoopLength, cap - floor));
    const start = Math.min(
      Math.max(floor, snapTime(wantedStart)),
      Math.max(floor, cap - fitLength),
    );
    setLoopWhole(false);
    setLoopSelection(start, Math.min(cap, start + fitLength));
  }

  function currentLoopLength(): number {
    return !loopWhole && loopEnd > loopStart
      ? loopEnd - loopStart
      : loopBars * syncBarSeconds;
  }

  // Tap a bar: the loop starts at that bar's line, same length as
  // before. From whole-track looping this creates the loop at the
  // tapped bar. Floored, not rounded: tapping anywhere inside bar
  // five means bar five.
  function deleteLoopSection() {
    if (loopWhole || loopEnd <= loopStart) return;
    setLoopUndo({ start: loopStart, end: loopEnd });
    setLoopDeleteOffer(false);
    setLoopWhole(true);
    setMarkMsg(
      "loop section deleted. the whole track loops now, from where it is. undo is under the waveform.",
    );
    tick(15, true);
  }

  function undoLoopSection() {
    if (!loopUndo) return;
    setLoopStart(loopUndo.start);
    setLoopEnd(loopUndo.end);
    setLoopWhole(false);
    setLoopUndo(null);
    setMarkMsg("loop section back. it loops where it did.");
    tick(15, true);
  }

  function tapBarSetStart(rawTime: number) {
    const unit = snapUnitFor(snapMode);
    const start = unit
      ? beatOffset + Math.floor((rawTime - beatOffset) / unit) * unit
      : rawTime;
    placeLoop(start, currentLoopLength());
  }

  // Start stepper: shift the whole loop a bar, length unchanged.
  function shiftLoopBars(delta: number) {
    if (loopWhole) {
      placeLoop(beatOffset + delta * syncBarSeconds, currentLoopLength());
      return;
    }
    placeLoop(loopStart + delta * syncBarSeconds, loopEnd - loopStart);
  }

  // Length presets: 2/4/8/16 bars from the current start (bar one
  // when the whole track was looping).
  function setLoopLengthBars(bars: number) {
    const start = loopWhole ? beatOffset : loopStart;
    placeLoop(start, bars * syncBarSeconds);
  }

  // Hold the waveform and push: the track slides under the loop
  // markers, which stay exactly where they are on screen. Pushing
  // left brings later bars under the markers, pushing right brings
  // earlier ones, a whole bar at a time with the buzz when snap is
  // on. The view and the loop shift by the same amount, so the
  // markers never move; the loop stops at bar one and at the last
  // bar line, and the track stops with it. With the whole track
  // looping there are no markers yet, so the push just pans the
  // view along the file.
  function slideTrackUnderMarkers(
    drag: NonNullable<typeof dragRef.current>,
    clientX: number,
    clientY: number,
  ) {
    const el = timelineRef.current;
    if (!el || trackDuration <= 0) return;
    const rect = el.getBoundingClientRect();
    const spanPx = rotatedStageRef.current ? rect.height : rect.width;
    if (spanPx <= 0) return;
    const deltaPx = rotatedStageRef.current
      ? clientY - drag.fromY
      : clientX - drag.fromX;
    const deltaTime = (-deltaPx / spanPx) * (trackDuration / waveZoom);
    if (drag.origWhole || drag.origEnd <= drag.origStart) {
      const maxStart = Math.max(0, trackDuration - trackDuration / waveZoom);
      setWaveViewStart(
        Math.min(maxStart, Math.max(0, drag.origViewStart + deltaTime)),
      );
      return;
    }
    const length = drag.origEnd - drag.origStart;
    const floor = loopFloor();
    const cap = loopEndCap();
    const wanted = snapTime(drag.origStart + deltaTime);
    const start = Math.min(
      Math.max(floor, wanted),
      Math.max(floor, cap - length),
    );
    setWaveViewStart(drag.origViewStart + (start - drag.origStart));
    setLoopSelection(start, start + length);
  }

  function markLoopAs(kind: "verse" | "chorus" | "bridge" | "instrumental") {
    if (trackDuration <= 0) return;
    // Insert at the cursor in the pad. The loop, and playback, stay
    // exactly as they are.
    insertMarker(kind, markBars);
    tick([25, 50, 25], true);
    setMarkMsg(
      `marked [${kind} ${markBars} bars] in the pad at your cursor. loop unchanged.${desk ? "" : " tap write. to see it."}`,
    );
  }

  const barLineCount =
    trackDuration > beatOffset
      ? Math.floor((trackDuration - beatOffset) / syncBarSeconds) + 1
      : 0;
  // Visible window at the current zoom and offset, so the grid can
  // show every bar when zoomed in and only render what is on
  // screen. The offset can sit past either end of the file after
  // the track has been pushed under the markers.
  const viewSpan = trackDuration > 0 ? trackDuration / waveZoom : 0;
  const viewStart = trackDuration > 0 ? waveViewStart : 0;
  const viewEnd = viewStart + viewSpan;
  // Pan slider position, 0 to 1 across the file.
  const wavePan =
    trackDuration > viewSpan && viewSpan > 0
      ? Math.min(1, Math.max(0, viewStart / (trackDuration - viewSpan)))
      : 0;
  // Where a track time sits across the waveform box, in percent.
  // The selection and handles use this, so they stay put on screen
  // while the track layer slides underneath them.
  const pctInView = (time: number) =>
    viewSpan > 0 ? ((time - viewStart) / viewSpan) * 100 : 0;
  const visibleBars = viewSpan > 0 ? viewSpan / syncBarSeconds : barLineCount;
  const barLineStep =
    visibleBars > 320 ? Math.ceil(visibleBars / 320) : 1;
  const barLabelEvery =
    visibleBars <= 16
      ? 1
      : visibleBars <= 32
        ? 2
        : visibleBars <= 64
          ? 4
          : visibleBars <= 128
            ? 8
            : 16;
  const barLines = Array.from(
    { length: Math.ceil(barLineCount / barLineStep) },
    (_, i) => {
      const k = i * barLineStep;
      return { bar: k + 1, time: beatOffset + k * syncBarSeconds };
    },
  ).filter(
    (line) =>
      line.time >= 0 &&
      line.time <= trackDuration &&
      line.time >= viewStart - syncBarSeconds &&
      line.time <= viewEnd + syncBarSeconds,
  );
  const beatSec = 60 / tempo;
  const beatLineCount =
    snapMode === "beat" && trackDuration > beatOffset
      ? Math.floor((trackDuration - beatOffset) / beatSec) + 1
      : 0;
  // 720 rects, memoised: the app re-renders five times a second
  // while playing and on every keystroke, and the waveform itself
  // only changes when a new track decodes.
  const waveformSvg = useMemo(
    () => (
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={`0 0 ${Math.max(1, peaks.length || 120)} 100`}
        preserveAspectRatio="none"
      >
        {(peaks.length > 0
          ? peaks
          : Array.from({ length: 120 }, () => 0.12)
        ).map((peak, i) => {
          const h = Math.max(4, peak * 92);
          return (
            <rect
              key={i}
              x={i + 0.15}
              y={(100 - h) / 2}
              width={0.7}
              height={h}
              fill="color-mix(in srgb, var(--text) 45%, transparent)"
            />
          );
        })}
      </svg>
    ),
    [peaks],
  );
  const beatLines =
    beatLineCount > 0 && viewSpan / beatSec <= 600
      ? Array.from({ length: beatLineCount }, (_, k) => ({
          beat: k,
          time: beatOffset + k * beatSec,
        })).filter(
          (line) =>
            line.beat % beatsPerBar !== 0 &&
            line.time >= viewStart - beatSec &&
            line.time <= viewEnd + beatSec,
        )
      : [];

  /* ----- export ----- */

  // Copying or sharing words out, the first line is the beat
  // being written to and the tempo, so a note in Notes still
  // says what the words were written over.
  const beatLine = beatHeader(trackName, tempo);
  const plainText = [beatLine, "", ...(title.trim() ? [title.trim(), ""] : []), body].join("\n");
  const lrcText = lrcFromLines(lines, tempo, beatsPerBar, title, loopBars, trackName, lineTimings);

  async function doCopy(text: string, label: string) {
    if (!text.trim()) {
      setExportMsg("nothing to copy yet.");
      return;
    }
    setExportMsg((await copyText(text)) ? `${label} copied.` : "copy didn't work here. use download.");
  }

  // the whole of the words, from the pad itself: on the clipboard, or as one text file
  const [allSaid, setAllSaid] = useState<"" | "copied." | "exported.">("");
  useEffect(() => {
    if (!allSaid) return;
    const off = window.setTimeout(() => setAllSaid(""), 2500);
    return () => window.clearTimeout(off);
  }, [allSaid]);
  async function copyAll() {
    if (await copyText(body)) return setAllSaid("copied.");
    setPadMsg("copy didn't work here. export all. gives you the words as a file.");
  }
  async function exportAll() {
    const name = `${fileStem(title)}.txt`, text = title.trim() ? `${title.trim()}\n\n${body}` : body, file = new File([text], name, { type: "text/plain" });
    if (!desk && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      try {
        return await navigator.share({ files: [file], title: name });
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return; // you closed the share sheet
      }
    }
    download(name, text);
    setAllSaid("exported.");
  }
  const allButtons = (cls: string) => (
    <>
      <button type="button" disabled={listening} aria-label="copy all. every word on the pad" className={cls} onMouseDown={(e) => e.preventDefault()} onClick={() => void copyAll()}>{allSaid === "copied." ? "copied." : "copy all."}</button>
      <button type="button" disabled={listening} aria-label="export all. every word, as a text file" className={cls} onMouseDown={(e) => e.preventDefault()} onClick={() => void exportAll()}>{allSaid === "exported." ? "exported." : "export all."}</button>
      <span className="sr-only" aria-live="polite">{allSaid}</span>
    </>
  );

  function doDownload(name: string, text: string) {
    if (!text.trim()) {
      setExportMsg("nothing to download yet.");
      return;
    }
    download(name, text);
    setExportMsg(
      "download started. check downloads or files for it. if it is not there, use share instead.",
    );
  }

  // Share first on a phone: a download inside this app may never
  // land in Files, the share sheet's save to files does.
  async function doShare(name: string, text: string, label: string) {
    if (!text.trim()) {
      setExportMsg("nothing to share yet.");
      return;
    }
    if (typeof navigator.share !== "function") {
      setExportMsg(
        (await copyText(text))
          ? `share isn't available here. ${label} copied instead.`
          : "share isn't available here. use copy or download.",
      );
      return;
    }
    const file = new File([text], name, { type: "text/plain" });
    try {
      if (
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({ files: [file], title: name });
      } else {
        await navigator.share({ title: name, text });
      }
      setExportMsg(
        "share sheet finished. if you chose save to files, check files for it.",
      );
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setExportMsg("share cancelled. nothing sent.");
      } else {
        setExportMsg("share didn't work here. use copy or download.");
      }
    }
  }

  /* ----- import words, e.g. from iPhone Notes ----- */

  // Words coming back in: a first line that is the beat header
  // (name · tempo bpm.) is lifted out of the lyrics and its
  // tempo and beat name come with it, and .lrc timing stamps
  // become line timings in the margin instead of words.
  function parseImportedWords(text: string): {
    lines: string[];
    lineTimings: (number | null)[];
    header: { beat: string; tempo: number } | null;
  } {
    const normalized = text
      .replace(/^\uFEFF/, "")
      .replace(/\r\n?/g, "\n")
      .replace(/\u00a0/g, " ");
    const raw = normalized.split("\n");
    while (raw.length > 0 && (raw[raw.length - 1] ?? "").trim() === "") raw.pop();
    while (raw.length > 0 && (raw[0] ?? "").trim() === "") raw.shift();
    let header: { beat: string; tempo: number } | null = null;
    if (raw.length > 0) {
      header = parseBeatHeader(raw[0] ?? "");
      if (header) {
        raw.shift();
        while (raw.length > 0 && (raw[0] ?? "").trim() === "") raw.shift();
      }
    }
    const lines: string[] = [];
    const timings: (number | null)[] = [];
    for (const rawLine of raw) {
      const stamp = rawLine.match(/^\[(\d+):(\d{2}(?:\.\d+)?)\]\s?(.*)$/);
      if (stamp) {
        lines.push(stamp[3] ?? "");
        timings.push(Number(stamp[1]) * 60 + Number(stamp[2]));
        continue;
      }
      // .lrc header tags are metadata, not lyrics. The album tag
      // is where draft. puts the beat and tempo.
      const tag = rawLine.match(/^\[(ti|ar|al|by|length|offset|re|ve):(.*)\]$/i);
      if (tag) {
        if ((tag[1] ?? "").toLowerCase() === "al" && !header) {
          header = parseBeatHeader((tag[2] ?? "").trim());
        }
        continue;
      }
      lines.push(rawLine);
      timings.push(null);
    }
    while (lines.length > 0 && (lines[lines.length - 1] ?? "").trim() === "") {
      lines.pop();
      timings.pop();
    }
    return { lines, lineTimings: trimLineTimings(timings, lines.length), header };
  }

  async function pickImportFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setImportMsg("that file is too big for draft. a .txt or .md note is plenty.");
      return;
    }
    try {
      const text = await file.text();
      if (!text.trim()) {
        setImportMsg("that file looks empty. nothing imported.");
        return;
      }
      setImportText(text);
      setImportName(file.name.replace(/\.(txt|md|markdown)$/i, ""));
      setConfirmReplace(false);
      setImportMsg(
        `read ${file.name}. check it below, then choose where it goes. nothing is in draft yet.`,
      );
    } catch {
      setImportMsg("couldn't read that file. try copy and paste from the note instead.");
    }
  }

  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setImportMsg("the clipboard looks empty. copy the note first, then tap paste again.");
        return;
      }
      setImportText(text);
      setImportName("");
      setConfirmReplace(false);
      setImportMsg("pasted. check it below, then choose where it goes.");
    } catch {
      setImportMsg(
        "the phone would not hand over the clipboard. long-press in the box below and tap paste.",
      );
    }
  }

  function doImport(mode: "append" | "new" | "replace") {
    const parsed = parseImportedWords(importText);
    const incoming = parsed.lines;
    if (incoming.length === 0) {
      setImportMsg("nothing to import yet. paste the note, or open its file, first.");
      return;
    }
    const hasWords = body.trim() !== "";
    const resultingLength =
      mode === "append" && hasWords
        ? body.length + 2 + bodyFromLines(incoming).length
        : bodyFromLines(incoming).length;
    if (resultingLength > 50000) {
      setImportMsg(
        `that is ${resultingLength.toLocaleString("en-GB")} characters. a draft holds 50,000, so nothing was imported or cut. import it in two parts.`,
      );
      return;
    }
    if (mode === "replace" && hasWords && !confirmReplace) {
      setConfirmReplace(true);
      setImportMsg("replace throws away the words in this draft. tap replace again if that is what you want.");
      return;
    }
    if (mode === "replace" && hasWords) {
      pushRecovery(
        `draft before import replaced it (${title.trim() || "untitled."})`,
        padSnapshotRef.current,
      );
    }
    let focusIndex = 0;
    if (mode === "new") {
      flushSave();
      loadDraft(null);
      if (importName.trim()) setTitle(importName.trim().slice(0, 120));
      setLines(incoming);
      setLineTimings(parsed.lineTimings);
      if (parsed.header) {
        setTempo(parsed.header.tempo);
        tempoUserSetRef.current = true;
        if (parsed.header.beat && parsed.header.beat !== "click") {
          // The beat is named, not loaded: add the file in
          // track. and it completes the draft.
          setTrackName(parsed.header.beat.slice(0, 300));
          setTrackKeepMsg(
            `${parsed.header.beat} is named in this draft, but the file is not on this device. add it in menu. beat.`,
          );
        }
      }
      focusIndex = 0;
    } else if (mode === "append" && hasWords) {
      const base = [...lines];
      while (base.length > 0 && (base[base.length - 1] ?? "").trim() === "") base.pop();
      focusIndex = base.length + 1;
      setLines([...base, "", ...incoming]);
      setLineTimings([
        ...trimLineTimings(lineTimings, base.length),
        ...new Array(Math.max(0, base.length + 1 - trimLineTimings(lineTimings, base.length).length)).fill(null),
        ...parsed.lineTimings,
      ]);
    } else {
      setLines(incoming);
      setLineTimings(parsed.lineTimings);
      if (parsed.header && mode === "replace") {
        setTempo(parsed.header.tempo);
        tempoUserSetRef.current = true;
      }
      focusIndex = 0;
    }
    clearPadSelectionState();
    setConfirmReplace(false);
    setSheet("write");
    setImportMsg("");
    setBackgroundMsg(
      (mode === "new"
        ? "imported as a new draft. it saves itself."
        : mode === "append"
          ? "imported at the end of the draft. it saves itself."
          : "imported. the draft it replaced is in recovery, undo below. it saves itself.") +
        (mode === "new" && importName.trim().length > 120
          ? " the title was longer than 120 characters, so it was shortened to fit."
          : "") +
        (parsed.header
          ? ` first line was the beat: ${beatHeader(parsed.header.beat, parsed.header.tempo)}`
          : "") +
        (parsed.lineTimings.some((t) => t != null)
          ? ` ${parsed.lineTimings.filter((t) => t != null).length} line timings came with the words and sit in the margin.`
          : ""),
    );
    setFocusLine(focusIndex);
    setPendingFocus({ index: focusIndex, caret: 0 });
  }


  /* ----- song pack: the song as one file, for dep./take./ident. -----
     draft. stands alone. A pack is how a song travels: words,
     sections, tempo, timings and, if the writer includes it,
     the instrumental itself. Nothing connects, nothing syncs.
     Import always previews first and waits for a tap. */

  const PACK_AUDIO_CAP = 20_000_000;

  function packTimings() {
    const barSeconds = (beatsPerBar * 60) / tempo;
    const out: {
      line: number;
      section: string;
      bar: number;
      seconds: number;
      text: string;
    }[] = [];
    let cursorBars = 0;
    for (const section of sections) {
      const duration = sectionDuration(section, loopBars);
      const lyricIndexes: number[] = [];
      for (let i = section.start; i < section.end; i++) {
        if (i === section.markerLine) continue;
        if ((lines[i] ?? "").trim() === "") continue;
        lyricIndexes.push(i);
      }
      lyricIndexes.forEach((lineIndex, i) => {
        const atBars = cursorBars + (duration * i) / Math.max(1, lyricIndexes.length);
        // A timing carried in from dep. (or an .lrc import) is
        // the line's real timing; the section count is only the
        // estimate for lines that arrived without one.
        const preserved = lineTimings[lineIndex];
        const seconds =
          preserved != null ? preserved : atBars * barSeconds;
        out.push({
          line: lineIndex + 1,
          section: section.name,
          bar: Math.round((seconds / barSeconds) * 100) / 100,
          seconds: Math.round(seconds * 100) / 100,
          text: (lines[lineIndex] ?? "").trim(),
        });
      });
      if (section.markerLine != null || lyricIndexes.length > 0) {
        cursorBars += duration;
      }
    }
    return out;
  }

  const packNotesRef = useRef<string[]>([]);
  // For dep. only, so there is something to learn along to: where a
  // part has a voice and no timed lines, its lines are spread over
  // where the voice is heard. A guess, and dep. says so. The draft's
  // own timings are never touched.
  function timesForDep(): { times: (number | null)[]; starts: Map<number, number>; rough: number[] } {
    const { plan, parts } = v.sung(), was = trimLineTimings(lineTimings, lines.length), times: (number | null)[] = lines.map((_, i) => was[i] ?? null), starts = new Map<number, number>();
    const b = plan.beat, span = b.kind === "track" ? b.b - b.a : 0;
    const rough: number[] = [];
    plan.parts.forEach((part, k) => {
      const s = sections[part.i];
      if (!s) return;
      if (s.markerLine != null) starts.set(part.i, round3(part.start));
      const mine: number[] = [];
      for (let i = s.markerLine != null ? s.start + 1 : s.start; i < (plan.marked ? s.end : lines.length); i++) if ((lines[i] ?? "").trim() && !parseMarker(lines[i] ?? "")) mine.push(i);
      // a time tapped against a loop belongs to that part's go round of it
      if (b.kind === "track" && b.wrap && span > 0) for (const i of mine) if (times[i] != null) times[i] = round3(part.start + ((((times[i] as number) - b.a - part.start) % span) + span) % span);
      const heard = parts[k];
      if (!heard || mine.length === 0 || mine.some((i) => times[i] != null)) return;
      const size = mine.map((i) => (lines[i] ?? "").trim().length + 4), all = size.reduce((x, y) => x + y, 0);
      let at = heard[0];
      mine.forEach((i, n) => {
        times[i] = round3(at);
        rough.push(round3(at));
        at += ((heard[1] - heard[0]) * (size[n] ?? 0)) / all;
      });
    });
    return { times, starts, rough };
  }

  async function buildSongPack(withAudio = packIncludeAudio, toDep = false): Promise<string> {
    const trackFile = trackFileRef.current;
    let embedded: { name: string; type: string; dataBase64: string } | null = null;
    // Why the audio is named only, when it is. The receiving tool
    // (and the writer, reading the pack) should not have to guess.
    let embeddedOmittedReason: string | null = null;
    if (trackName && !withAudio) {
      embeddedOmittedReason = "the writer unticked putting the instrumental inside.";
    } else if (trackName && !trackFile) {
      embeddedOmittedReason =
        "the instrumental file is not on this device, so the pack names it only.";
    } else if (trackFile && trackFile.size > PACK_AUDIO_CAP) {
      embeddedOmittedReason =
        "the instrumental is over 20 mb, so the pack names it only. carry the audio file separately.";
    }
    if (withAudio && trackFile && trackFile.size <= PACK_AUDIO_CAP) {
      const encoded = await fileToBase64(trackFile);
      embedded = {
        name: trackFile.name,
        type: trackFile.type || encoded.mimeType || "audio/mpeg",
        dataBase64: encoded.dataBase64,
      };
    }
    const pack = {
      kind: "stitch-song-pack",
      version: 1,
      exportedFrom: "draft.",
      exportedAt: new Date().toISOString(),
      title: title.trim(),
      // The beat being written to, named with its tempo, the
      // same first line the words carry when copied out.
      beat: {
        name: trackName || "click",
        tempo,
        header: beatLine,
      },
      tempo,
      beatsPerBar,
      loopBars,
      body,
      lines: linesFromBody(body),
      sections: sections.map((section, index) => ({
        name: section.name,
        kind: section.kind,
        bars: sectionDuration(section, loopBars),
        startLine: section.start + 1,
        endLine: section.end,
        rhymeScheme: rhymeAnalysis.sections[index]?.scheme ?? "",
        syllables: rhymeAnalysis.sections[index]?.syllablePattern ?? [],
      })),
      timings: packTimings(),
      lrc: lrcText,
      audio: trackName
        ? {
            name: trackName,
            duration: Math.round(trackDuration * 100) / 100,
            loopWhole,
            loopStart: Math.round(loopStart * 100) / 100,
            loopEnd: Math.round(loopEnd * 100) / 100,
            beatOffset: Math.round(beatOffset * 1000) / 1000,
            embedded,
            embeddedOmittedReason,
          }
        : null,
    };
    // out as the shared song pack: anything another tool put in the
    // pack this draft came from goes back out with it.
    const dep = toDep ? timesForDep() : null;
    const base = await basePack(idRef.current, sessionRef.current);
    const made = await StitchSpine.fromDraft(pack, {
      base,
      ...(base ? {} : { id: await songId(idRef.current) }),
      lineTimings: dep ? dep.times : trimLineTimings(lineTimings, lines.length),
    });
    if (dep) {
      const named = sections.map((s, i) => ({ s, i })).filter(({ s }) => s.name || s.kind);
      if (named.length === made.pack.song.sections.length) named.forEach(({ i }, n) => {
        const sec = made.pack.song.sections[n];
        if (sec && dep.starts.has(i)) sec.start = dep.starts.get(i) ?? null;
      });
      if (dep.rough.length) (made.pack.extensions.draft ??= {}).rough = dep.rough;
    }
    // in the pack for dep. the guide goes in first, in case they don't all fit
    const guide = toDep && withAudio ? await vRef.current.guideOut(made.pack, true) : [];
    const own = vRef.current.now2();
    packNotesRef.current = [...guide, ...(await voiceOut(made.pack, own.takes, own.comp, vRef.current.plan()))];
    if (!toDep && withAudio) packNotesRef.current.push(...(await vRef.current.guideOut(made.pack, false)));
    return StitchSpine.contract.serialise(made.pack);
  }

  // Straight into dep. on this device, where it is looked at
  // before it is added. The draft stays as it is.
  async function gigIt(): Promise<string> {
    try {
      flushSave();
      const read = await StitchSpine.read(await buildSongPack(true, true));
      if (!read.pack) return "the song pack didn't build here. share the pack from above and open it in dep.";
      await StitchSpine.store.setBase("hand", "dep", read.pack);
      location.href = "/stage/#from=draft";
      return "";
    } catch {
      return "it couldn't go straight there. share the pack from above and open it in dep.";
    }
  }

  /* ----- guest verse: one part out, one part back ----- */

  const guestKey = guestPart && v.plan().parts.some((x) => x.key === guestPart) ? guestPart : (v.plan().parts[0]?.key ?? "");
  const guestLines = (key: string): { from: number; to: number } | null => {
    const s = sections[v.plan().parts.find((x) => x.key === key)?.i ?? -1];
    return s && s.markerLine != null ? { from: s.start + 1, to: s.end } : null;
  };
  const guestAt = guestTo === "end" ? null : guestLines(guestTo);
  const guestWas = guestAt ? lines.slice(guestAt.from, guestAt.to).filter((l) => l.trim()) : [];

  async function makeGuest() {
    const plan = v.plan(), part = plan.parts.find((x) => x.key === guestKey), at = guestLines(guestKey);
    if (!part || !at) return;
    setGuestSay("");
    const file = trackFileRef.current, fits = file && file.size <= PACK_AUDIO_CAP, words = [`[${sections[part.i]?.name || "verse"} ${part.bars} bars]`, ...lines.slice(at.from, at.to)];
    while (words.length > 1 && !(words[words.length - 1] ?? "").trim()) words.pop();
    // their loop is this part of the beat
    const cut = plan.beat.kind === "track" && !plan.beat.wrap;
    try {
      const { pack } = await StitchSpine.fromDraft({
        kind: "stitch-song-pack", version: 1, exportedFrom: "draft.", exportedAt: new Date().toISOString(),
        title: `${title.trim() || "untitled"}. ${part.name}`.slice(0, 120), tempo, beatsPerBar, loopBars, body: words.join("\n"),
        beat: { name: trackName || "click", tempo, header: beatLine },
        sections: [{ name: sections[part.i]?.name || "verse", bars: part.bars, startLine: 1, endLine: words.length }], timings: [],
        audio: trackName ? {
          name: trackName, duration: round3(trackDuration), loopWhole: cut ? false : loopWhole, loopStart: round3(cut ? part.start : loopStart), loopEnd: round3(cut ? part.end : loopEnd), beatOffset: round3(cut ? part.start : beatOffset),
          embedded: fits ? { name: file.name, type: file.type || "audio/mpeg", dataBase64: (await fileToBase64(file)).dataBase64 } : null,
          embeddedOmittedReason: fits ? null : "the beat is too big for the file, or isn't on this device. send it separately.",
        } : null,
      });
      (pack.extensions.draft ??= {}).guest = { version: 1, part: part.key, name: part.name, song: title.trim() };
      const f = StitchSpine.toFile(pack);
      setGuestFile(f);
      setGuestSay(`ready. ${(f.size / 1e6).toFixed(1)} mb. it has the words of ${part.name}, the tempo${trackName ? (fits ? " and the whole beat" : ", and names the beat only") : ""}. none of your other words, and no voices.`);
    } catch {
      setGuestSay("the guest file didn't build here. nothing changed.");
    }
  }

  function mergeGuest() {
    const preview = packPreview, pack = packInRef.current?.pack;
    if (!preview?.guest || !pack) return;
    if (guestWas.length > 0 && !guestSure) {
      setGuestSure(true);
      return;
    }
    const theirs = linesFromBody(preview.body), only = theirs.filter((l) => !parseMarker(l));
    while (only.length > 0 && !(only[only.length - 1] ?? "").trim()) only.pop();
    while (only.length > 0 && !(only[0] ?? "").trim()) only.shift();
    let next: string[], line: number, key = guestTo;
    if (guestAt) {
      if (guestWas.length > 0) pushRecovery(`draft before a guest part went in (${title.trim() || "untitled."})`, padSnapshotRef.current);
      next = [...lines.slice(0, guestAt.from), ...only, ...(guestAt.to < lines.length ? [""] : []), ...lines.slice(guestAt.to)];
      line = guestAt.from;
    } else {
      const base = [...lines];
      while (base.length > 0 && !(base[base.length - 1] ?? "").trim()) base.pop();
      const marker = theirs.find((l) => parseMarker(l)) ?? `[${preview.guest.name.replace(/ \d+$/, "") || "verse"} 8 bars]`;
      next = [...base, "", marker, ...only];
      line = base.length + 2;
    }
    if (bodyFromLines(next).length > 50000) {
      setPackMsg("with the guest part, this draft would be longer than it can hold. nothing changed.");
      return;
    }
    if (!guestAt) {
      const ss = parseSections(next), p = planSong({ sections: ss.map((s) => ({ name: s.name, bars: 1, marked: s.markerLine != null, lines: 1 })), barSec: 1, loopBars: 1, hasTrack: false, whole: false, loopStart: 0, loopEnd: 0, duration: 0, beatOffset: 0 });
      key = p.parts[p.parts.length - 1]?.key ?? "";
    }
    const k = voice || newVoiceKey(), sung = voiceIn(pack, k), mineThere = v.takes.some((t) => !t.gone && t.scope === "part" && t.part === key);
    const picked = Object.values(sung.comp.picks).find(Boolean) ?? sung.takes[sung.takes.length - 1]?.id;
    packInRef.current = null;
    setPackPreview(null);
    setPackMsg("");
    applyPadEdit(next, { line, offset: 0 }, "the guest part", `the guest part is in.${sung.takes.length ? ` ${sung.takes.length} ${sung.takes.length === 1 ? "take is" : "takes are"} in voice.` : ""}`);
    if (sung.takes.length) {
      if (!voice) setVoice(k);
      void v.takeIn(sung.takes.map((t) => ({ ...t, scope: "part" as const, part: key, kind: "guest" as const, name: `guest. ${t.name}`.slice(0, 80) })), voice ? null : { ...sung.comp, picks: {} }).then(() => {
        if (!mineThere && picked) vRef.current.pick(key, picked);
      });
    }
    setSheet("write");
  }


  /* The pack is built before the tap, while drafts. is open, and
     rebuilt whenever the pad changes. Base64-encoding the
     instrumental after a tap on share can lose the iPhone share
     sheet's permission, so share only ever hands over a pack
     that is already built; if it is still building, it says so
     and the next tap shares. */
  const packKey = `${snapshot}|${packIncludeAudio ? "audio" : "named"}|${trackFileSize}|${v.takes.map((t) => t.id + (t.gone ? "x" : "")).join()}|${JSON.stringify(v.comp)}`;
  const packKeyRef = useRef(packKey);
  packKeyRef.current = packKey;

  useEffect(() => {
    if (sheet !== "drafts" && sheet !== "finish") return;
    if (!body.trim() && !trackName && !v.takes.some((t) => !t.gone)) {
      packCacheRef.current = null;
      setPackReady(false);
      return;
    }
    if (packCacheRef.current?.key === packKey) {
      setPackReady(true);
      return;
    }
    setPackReady(false);
    const token = ++packBuildTokenRef.current;
    const timer = setTimeout(() => {
      setPackBusy(true);
      void buildSongPack()
        .then((text) => {
          if (token !== packBuildTokenRef.current) return;
          packCacheRef.current = {
            key: packKey,
            name: `${fileStem(title)}.song.json`,
            text,
          };
          setPackReady(packKeyRef.current === packKey);
          if (packNotesRef.current.length) setPackMsg(packNotesRef.current.join(" "));
        })
        .catch(() => {
          if (token !== packBuildTokenRef.current) return;
          setPackReady(false);
          setPackMsg(
            "the pack didn't build here. try again, or untick the instrumental.",
          );
        })
        .finally(() => {
          if (token === packBuildTokenRef.current) setPackBusy(false);
        });
    }, 300);
    return () => clearTimeout(timer);
    // buildSongPack reads the pad as it stands; packKey is the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, packKey]);

  function shareSongPack() {
    if (!body.trim() && !trackName && !v.takes.some((t) => !t.gone)) {
      setPackMsg("nothing to pack yet. write a line or add the instrumental first.");
      return;
    }
    const cached = packCacheRef.current;
    if (!cached || cached.key !== packKeyRef.current) {
      setPackMsg(
        "the pack is still building. give it a moment, then tap share again.",
      );
      return;
    }
    if (typeof navigator.share !== "function") {
      setPackMsg("share isn't available here. tap download pack instead.");
      return;
    }
    const file = new File([cached.text], cached.name, {
      type: "application/json",
    });
    if (
      typeof navigator.canShare === "function" &&
      !navigator.canShare({ files: [file] })
    ) {
      setPackMsg("share won't take the file here. tap download pack instead.");
      return;
    }
    // No await before this call: the share sheet opens off the tap.
    navigator
      .share({ files: [file], title: cached.name })
      .then(() => {
        setPackMsg(
          "share sheet finished. if you chose save to files, check files, then open it in dep., take. or ident.",
        );
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") {
          setPackMsg("share cancelled. nothing sent.");
        } else {
          setPackMsg("share didn't work here. tap download pack instead.");
        }
      });
  }

  async function downloadSongPack() {
    if (!body.trim() && !trackName && !v.takes.some((t) => !t.gone)) {
      setPackMsg("nothing to pack yet. write a line or add the instrumental first.");
      return;
    }
    // never greyed out while the pack is made behind the sheet: a tap then
    // would be lost without a word. a second tap waits for the first.
    if (packDownRef.current) return;
    packDownRef.current = true;
    setPackBusy(true);
    try {
      const cached = packCacheRef.current;
      const text =
        cached && cached.key === packKeyRef.current
          ? cached.text
          : await buildSongPack();
      download(`${fileStem(title)}.song.json`, text);
      setPackMsg(
        "pack download started. check downloads or files for it. if it is not there, use share instead.",
      );
    } catch {
      setPackMsg("the pack didn't build here. try again, or untick the instrumental.");
    } finally {
      packDownRef.current = false;
      setPackBusy(false);
    }
  }

  /* Reading a pack is strict about the contract and plain about
     every fix-up. Wrong kind or version, wrong field types, and
     words too long to hold are refused with the reason, never
     silently cut. Values that can be pulled into range (tempo,
     loop points past the end of the track) are clamped and the
     preview says so before anything lands in draft. */
  function readSongPack(
    text: string,
    fileName: string,
  ): { preview: PackPreview } | { error: string } {
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return { error: "that file is not readable as a song pack. nothing opened, nothing changed." };
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { error: "that doesn't look like a song pack. nothing opened, nothing changed." };
    }
    const pack = raw as Record<string, unknown>;
    if (pack.kind !== "stitch-song-pack") {
      return {
        error: `that file says it is ${typeof pack.kind === "string" ? `"${pack.kind}"` : "not a stitch song pack"}. draft. only opens stitch song packs. nothing changed.`,
      };
    }
    if (pack.version !== 1) {
      return {
        error: `that pack is version ${typeof pack.version === "number" ? pack.version : "unknown"}. this draft. opens version 1 packs. nothing changed.`,
      };
    }
    const notes: string[] = [];
    const knownFields = new Set([
      "kind", "version", "exportedFrom", "exportedAt", "title", "tempo",
      "bpm", "beatsPerBar", "loopBars", "body", "lyrics", "words", "lines",
      "sections", "timings", "lrc", "audio", "beat",
    ]);
    const unknownFields = Object.keys(pack).filter((key) => !knownFields.has(key));
    if (unknownFields.length > 0) {
      notes.push(
        `the pack carries fields draft. does not use: ${unknownFields.join(", ")}. they will not carry if you export it again from here.`,
      );
    }
    const asString = (value: unknown) => (typeof value === "string" ? value : "");
    const asNumber = (value: unknown) =>
      typeof value === "number" && Number.isFinite(value) ? value : null;

    if (pack.title != null && typeof pack.title !== "string") {
      return { error: "the pack's title is not text. nothing opened, nothing changed." };
    }
    const rawTitle = asString(pack.title);
    if (rawTitle.length > 120) {
      notes.push(
        `the title is ${rawTitle.length} characters. it will be shortened to 120 to fit a draft.`,
      );
    }
    for (const field of ["body", "lyrics", "words"] as const) {
      if (pack[field] != null && typeof pack[field] !== "string") {
        return { error: `the pack's ${field} is not text. nothing opened, nothing changed.` };
      }
    }
    let packLines: string[] = [];
    if (pack.lines != null) {
      if (!Array.isArray(pack.lines)) {
        return { error: "the pack's lines are not a list. nothing opened, nothing changed." };
      }
      const badLines = pack.lines.filter((l) => typeof l !== "string").length;
      if (badLines > 0) {
        return {
          error: `${badLines} of the pack's lines are not text. nothing opened, nothing changed.`,
        };
      }
      packLines = pack.lines as string[];
    }
    const packBody =
      asString(pack.body) ||
      asString(pack.lyrics) ||
      asString(pack.words) ||
      packLines.join("\n");
    if (packBody.length > 50000) {
      return {
        error: `the pack's words are ${packBody.length.toLocaleString("en-GB")} characters. a draft holds 50,000, so nothing was opened or cut. split the song, or trim it in the tool that made the pack.`,
      };
    }
    if (!packBody.trim() && !pack.audio) {
      return { error: "that pack has no words and no instrumental in it. nothing changed." };
    }

    const clampedField = (
      label: string,
      value: number | null,
      min: number,
      max: number,
    ): number | null => {
      if (value == null) return null;
      const rounded = Math.round(value);
      const clamped = clampNumber(rounded, min, max);
      if (clamped !== rounded) {
        notes.push(`the pack's ${label} is ${rounded}. it will land as ${clamped}, the nearest draft. can hold.`);
      }
      return clamped;
    };
    if (pack.tempo != null && asNumber(pack.tempo) == null) {
      return { error: "the pack's tempo is not a number. nothing opened, nothing changed." };
    }
    if (pack.bpm != null && asNumber(pack.bpm) == null) {
      return { error: "the pack's tempo is not a number. nothing opened, nothing changed." };
    }
    const tempoValue = asNumber(pack.tempo) ?? asNumber(pack.bpm);
    if (tempoValue == null) notes.push("no tempo in the pack. yours stays.");

    let packSections: { name: string; bars: number | null }[] = [];
    if (pack.sections != null && !Array.isArray(pack.sections)) {
      notes.push("the pack's sections are not a list, so they were ignored. markers in the words still land.");
    } else if (Array.isArray(pack.sections)) {
      let badSections = 0;
      packSections = pack.sections.flatMap((entry) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
          badSections += 1;
          return [];
        }
        const section = entry as Record<string, unknown>;
        const bars = asNumber(section.bars);
        return [
          {
            name: asString(section.name) || asString(section.kind),
            bars: bars == null ? null : clampNumber(Math.round(bars), 1, 128),
          },
        ];
      });
      if (badSections > 0) {
        notes.push(`${badSections} section ${badSections === 1 ? "entry" : "entries"} in the pack could not be read and ${badSections === 1 ? "was" : "were"} ignored.`);
      }
    } else {
      packSections = parseSections(linesFromBody(packBody)).map((section) => ({
        name: section.name,
        bars: section.bars,
      }));
    }

    // The beat the words were written to, named with its tempo.
    // dep. packs carry it as beat { name, tempo, header }; older
    // packs name it only inside audio.
    const beatRaw =
      pack.beat && typeof pack.beat === "object" && !Array.isArray(pack.beat)
        ? (pack.beat as Record<string, unknown>)
        : null;
    const beatName = beatRaw ? asString(beatRaw.name) : "";
    const beatTempo = beatRaw ? asNumber(beatRaw.tempo) : null;

    // Line timings land in the pad margin and save with the
    // draft, so a pack from dep. keeps its timings through
    // draft. and back out again. Entries are
    // { line (1-based), section, bar, seconds, text }; lineIndex
    // (0-based), time and at are tolerated spellings, and a
    // bar-only entry converts at the pack's tempo.
    const packLineCount = linesFromBody(packBody).length;
    const parsedLineTimings: (number | null)[] = new Array(packLineCount).fill(null);
    let timingsCount = 0;
    if (pack.timings != null && !Array.isArray(pack.timings)) {
      notes.push("the pack's timings are not a list, so they were ignored. sections and tempo still land.");
    } else if (Array.isArray(pack.timings)) {
      const packBarSeconds =
        (clampNumber(Math.round(asNumber(pack.beatsPerBar) ?? 4), 2, 6) * 60) /
        (tempoValue ?? beatTempo ?? 92);
      let badTimings = 0;
      pack.timings.forEach((entry, entryIndex) => {
        let lineIndex: number | null = null;
        let seconds: number | null = null;
        if (typeof entry === "number" && Number.isFinite(entry)) {
          lineIndex = entryIndex;
          seconds = entry;
        } else if (entry && typeof entry === "object" && !Array.isArray(entry)) {
          const timing = entry as Record<string, unknown>;
          const line = asNumber(timing.line);
          const zeroBased = asNumber(timing.lineIndex) ?? asNumber(timing.index);
          lineIndex =
            line != null ? Math.round(line) - 1 : zeroBased != null ? Math.round(zeroBased) : null;
          seconds =
            asNumber(timing.seconds) ?? asNumber(timing.time) ?? asNumber(timing.at);
          const bar = asNumber(timing.bar);
          if (seconds == null && bar != null) seconds = bar * packBarSeconds;
          if (lineIndex == null && asString(timing.text)) {
            const wanted = asString(timing.text).trim();
            const found = linesFromBody(packBody).findIndex(
              (l, i) => l.trim() === wanted && parsedLineTimings[i] == null,
            );
            if (found >= 0) lineIndex = found;
          }
        }
        if (
          lineIndex == null ||
          seconds == null ||
          lineIndex < 0 ||
          lineIndex >= packLineCount ||
          seconds < 0 ||
          seconds > 86400
        ) {
          badTimings += 1;
          return;
        }
        parsedLineTimings[lineIndex] = Math.round(seconds * 100) / 100;
      });
      timingsCount = parsedLineTimings.filter((t) => t != null).length;
      if (badTimings > 0) {
        notes.push(
          `${badTimings} timing ${badTimings === 1 ? "entry" : "entries"} in the pack could not be placed on a line and ${badTimings === 1 ? "was" : "were"} ignored. the rest land in the pad margin.`,
        );
      }
    } else {
      notes.push("no timings in the pack. sections and tempo still land.");
    }

    let audio: Record<string, unknown> | null = null;
    if (pack.audio != null) {
      if (typeof pack.audio !== "object" || Array.isArray(pack.audio)) {
        return { error: "the pack's instrumental entry is not readable. nothing opened, nothing changed." };
      }
      audio = pack.audio as Record<string, unknown>;
      if (audio.name != null && typeof audio.name !== "string") {
        return { error: "the pack's instrumental name is not text. nothing opened, nothing changed." };
      }
      for (const field of ["duration", "loopStart", "loopEnd", "beatOffset"] as const) {
        if (audio[field] != null && asNumber(audio[field]) == null) {
          return {
            error: `the pack's instrumental ${field} is not a number. nothing opened, nothing changed.`,
          };
        }
        if (asNumber(audio[field]) != null && (asNumber(audio[field]) ?? 0) < 0) {
          notes.push(`the pack's instrumental ${field} is negative. it will land as 0.`);
        }
      }
    }

    let embedded: PackPreview["audioEmbedded"] = null;
    const embeddedRaw =
      audio?.embedded && typeof audio.embedded === "object" && !Array.isArray(audio.embedded)
        ? (audio.embedded as Record<string, unknown>)
        : null;
    if (audio && audio.embedded != null && !embeddedRaw) {
      notes.push("the instrumental inside the pack could not be read. it is named only; add the file in menu. beat. after opening.");
    } else if (embeddedRaw) {
      const dataBase64 = embeddedRaw.dataBase64;
      const type = asString(embeddedRaw.type) || "audio/mpeg";
      const name =
        (asString(embeddedRaw.name) || asString(audio?.name) || "instrumental")
          .split(/[\\/]/)
          .pop() || "instrumental";
      if (typeof dataBase64 !== "string" || dataBase64 === "") {
        notes.push("the instrumental inside the pack is empty. it is named only; add the file in menu. beat. after opening.");
      } else if (!/^[A-Za-z0-9+/]+={0,2}$/.test(dataBase64.replace(/\s/g, ""))) {
        notes.push("the instrumental inside the pack is damaged. it is named only; add the file in menu. beat. after opening.");
      } else if (!type.startsWith("audio/")) {
        notes.push(`the file inside the pack says it is ${type}, not audio, so it will not be opened as an instrumental. add the real file in menu. beat.`);
      } else if (Math.floor((dataBase64.length * 3) / 4) > PACK_AUDIO_CAP) {
        notes.push("the instrumental inside the pack is over 20 mb, too big to open here. it is named only; add the file in menu. beat. after opening.");
      } else {
        embedded = { name, type, dataBase64 };
      }
    }
    if (!audio) notes.push("no instrumental in the pack.");
    else if (!embedded) {
      const reason = asString(audio.embeddedOmittedReason);
      notes.push(
        reason
          ? `the instrumental is named, not inside: ${asString(audio.name) || "unnamed"}. ${reason} add it in menu. beat. after opening.`
          : `the instrumental is named, not inside: ${asString(audio.name) || "unnamed"}. add it in menu. beat. after opening.`,
      );
    }

    const { meta: loopMeta, clamped: loopClamped } = clampTrackMeta({
      trackName: audio ? asString(audio.name) : "",
      trackDuration: audio ? (asNumber(audio.duration) ?? 0) : 0,
      loopWhole: audio ? audio.loopWhole !== false : true,
      loopStart: audio ? (asNumber(audio.loopStart) ?? 0) : 0,
      loopEnd: audio ? (asNumber(audio.loopEnd) ?? 0) : 0,
      beatOffset: audio ? (asNumber(audio.beatOffset) ?? 0) : 0,
    });
    if (audio && loopClamped) {
      notes.push(
        loopMeta.loopWhole && audio.loopWhole === false
          ? "the pack's loop did not make sense (it ends before it starts), so the whole instrumental will loop instead."
          : "the pack's loop or first beat pointed past the end of the instrumental, so it was pulled inside the track.",
      );
    }

    const exportedAtRaw = asString(pack.exportedAt);
    const exportedAt =
      exportedAtRaw && !Number.isNaN(Date.parse(exportedAtRaw)) ? exportedAtRaw : "";
    if (exportedAtRaw && !exportedAt) {
      notes.push("the pack's export date could not be read, so it is not shown.");
    }

    return {
      preview: {
        fileName,
        title: rawTitle.slice(0, 120),
        body: packBody,
        tempo: clampedField("tempo", tempoValue ?? beatTempo, 40, 240),
        beatsPerBar: clampedField("beats per bar", asNumber(pack.beatsPerBar), 2, 6),
        loopBars: clampedField("loop bars", asNumber(pack.loopBars), 1, 16),
        sections: packSections,
        timingsCount,
        lineTimings: trimLineTimings(parsedLineTimings, packLineCount),
        beatName: beatName || loopMeta.trackName,
        audioName: loopMeta.trackName || (beatName && beatName !== "click" ? beatName : ""),
        audioDuration: loopMeta.trackDuration,
        audioEmbedded: embedded,
        loop: audio
          ? {
              whole: loopMeta.loopWhole,
              start: loopMeta.loopStart,
              end: loopMeta.loopEnd,
              beatOffset: loopMeta.beatOffset,
            }
          : null,
        exportedFrom: asString(pack.exportedFrom),
        exportedAt,
        missing: notes,
        voices: 0,
        guest: null,
      },
    };
  }

  // the demo song: one tap, in a draft of its own, named as a demo.
  // never over your words, and never a second copy of it.
  async function tryDemo() {
    const had = draftsQuery.data?.drafts.find((d) => d.title === StitchSpine.DEMO);
    if (had) {
      if (had.id !== idRef.current) {
        flushSave();
        stopLoop();
        loadDraft(had);
      }
      setSheet("write");
      return;
    }
    let file: File;
    try {
      file = await StitchSpine.demo();
    } catch {
      setBackgroundMsg("the demo song couldn't be fetched. try again with a signal.");
      return;
    }
    const got = await pickPackFile(file);
    if (got) applySongPack("new", got);
  }

  async function pickPackFile(file: File | undefined, song: string | null = null): Promise<PackPreview | undefined> {
    if (!file) return;
    if (file.size > 45_000_000) {
      setPackMsg("that pack is too big to open here. a pack with the instrumental inside is the big kind.");
      return;
    }
    try {
      const shared = await StitchSpine.read(await file.text());
      if (!shared.ok || !shared.pack) {
        setPackPreview(null);
        packInRef.current = null;
        setPackMsg(`${shared.errors[0] ?? "that pack can't be read."} nothing changed.`);
        return;
      }
      packInRef.current = { pack: shared.pack, song };
      const result = readSongPack(JSON.stringify(StitchSpine.toDraft(shared.pack)), file.name);
      if (!("error" in result)) {
        result.preview.missing.push(...shared.warnings);
        const d = shared.pack.extensions?.draft, g = d?.guest, heard = voiceIn(shared.pack, "look");
        result.preview.voices = heard.takes.length;
        if (heard.missing) result.preview.missing.push(`${heard.missing} ${heard.missing === 1 ? "take is" : "takes are"} named in the pack but not inside it.`);
        if (g && typeof g === "object" && typeof g.name === "string") {
          result.preview.guest = { part: String(g.part ?? "").slice(0, 120), name: g.name.slice(0, 80), song: String(g.song ?? "").slice(0, 120) };
          const own = vRef.current.plan();
          setGuestTo(own.marked && own.parts.some((x) => x.key === result.preview.guest?.part) ? result.preview.guest.part : "end");
          setGuestSure(false);
        }
      }
      if ("error" in result) {
        setPackPreview(null);
        setPackMsg(result.error);
        return;
      }
      setPackPreview(result.preview);
      setPackConfirmReplace(false);
      setPackMsg("pack read. check the preview, then choose where it goes. nothing is in draft yet.");
      return result.preview;
    } catch {
      setPackMsg("couldn't read that file. nothing changed.");
    }
  }

  function applySongPack(mode: "new" | "replace", preview = packPreview) {
    if (!preview) return;
    if (mode === "replace" && body.trim() !== "" && !packConfirmReplace) {
      setPackConfirmReplace(true);
      setPackMsg("replace throws away the words in this draft. tap replace again if that is what you want.");
      return;
    }
    stopLoop();
    if (mode === "replace" && body.trim() !== "") {
      const entry = pushRecovery(
        `draft before a song pack replaced it (${title.trim() || "untitled."})`,
        padSnapshotRef.current,
        { ownsTrack: Boolean(trackFileRef.current) },
      );
      if (trackFileRef.current) stashTrackForRecovery(entry, trackFileRef.current);
    }
    if (mode === "new") {
      flushSave();
      loadDraft(null);
    }
    const carried = packInRef.current ? voiceIn(packInRef.current.pack, newVoiceKey()) : null;
    if (carried?.takes.length) {
      const k = carried.comp.k;
      setVoice(k);
      void vRef.current.takeIn(carried.takes, carried.comp);
    } else setVoice("");
    if (packInRef.current)
      void keepPack(idRef.current, sessionRef.current, packInRef.current.pack, packInRef.current.song).catch(() => {
        setPackMsg("this draft has the words. what other tools put in the pack couldn't be kept here.");
      });
    packInRef.current = null;
    setTitle(preview.title);
    setLines(linesFromBody(preview.body));
    setLineTimings(preview.lineTimings);
    clearPadSelectionState();
    if (preview.tempo != null) {
      setTempo(preview.tempo);
      tempoUserSetRef.current = true;
    }
    if (preview.beatsPerBar != null) setBeatsPerBar(preview.beatsPerBar);
    if (preview.loopBars != null) setLoopBars(preview.loopBars);
    setFocusLine(0);
    setPackPreview(null);
    setPackConfirmReplace(false);
    setSheet("write");
    setPendingFocus({ index: 0, caret: 0 });
    const undoNote =
      mode === "replace" ? " the draft it replaced is in recovery, undo below." : "";
    if (preview.audioEmbedded) {
      try {
        const binary = atob(preview.audioEmbedded.dataBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const file = new File([bytes], preview.audioEmbedded.name, {
          type: preview.audioEmbedded.type,
        });
        void pickTrack(file, {
          stayOnWrite: true,
          loopWhole: preview.loop?.whole ?? true,
          loopStart: preview.loop?.start ?? 0,
          loopEnd: preview.loop?.end ?? 0,
          beatOffset: preview.loop?.beatOffset ?? 0,
          restored: true,
        });
        setBackgroundMsg(
          `pack opened${mode === "new" ? " as a new draft" : ""}. words, tempo and the instrumental came with it. it saves itself.${undoNote}`,
        );
      } catch {
        setBackgroundMsg(
          `pack opened, but the instrumental inside it wouldn't unpack. add it in menu. beat.${undoNote}`,
        );
      }
    } else if (preview.audioName) {
      // Named only: the reference, loop and first beat land with
      // the words, so adding the file in track. completes it.
      // The old instrumental does not stay behind pretending to
      // belong to this song.
      clearLoadedTrack();
      setTrackName(preview.audioName);
      setTrackDuration(preview.audioDuration);
      setLoopWhole(preview.loop?.whole ?? true);
      setLoopStart(preview.loop?.start ?? 0);
      setLoopEnd(preview.loop?.end ?? 0);
      setBeatOffset(preview.loop?.beatOffset ?? 0);
      setTrackKeepMsg(
        `${preview.audioName} is named in this draft, but the file is not on this device. add it in menu. beat. and its loop and first beat come back.`,
      );
      setBackgroundMsg(
        `pack opened${mode === "new" ? " as a new draft" : ""}. the instrumental (${preview.audioName}) was named, not inside. add it in menu. beat.${undoNote}`,
      );
    } else {
      if (mode === "replace") {
        clearLoadedTrack();
        setTrackName("");
        setTrackDuration(0);
        setLoopWhole(true);
        setLoopStart(0);
        setLoopEnd(0);
        setBeatOffset(0);
        setTrackKeepMsg("");
        void idbDelete("blobs", trackKeyFor(idRef.current));
        void idbDelete("meta", trackKeyFor(idRef.current));
      }
      setBackgroundMsg(
        `pack opened${mode === "new" ? " as a new draft" : ""}. it saves itself.${undoNote}`,
      );
    }
    setPackMsg("");
  }


  /* ----- render ----- */

  const say = useSay(["starting", "rec", "free", "ending"].includes(v.mode));
  const rootStyle = rootStyleOf(look), night = coloursOf(look).dark;

  const drafts = draftsQuery.data?.drafts ?? [];
  const flipGroup = (k: GroupKey) => {
    setGroup((x) => (x === k ? null : k));
    // the one above has just shut, so bring this one back under your finger
    window.setTimeout(() => {
      const box = document.querySelector<HTMLElement>(".app-menu"), el = box?.querySelector(`[data-group="${k}"]`);
      if (!box || !el) return;
      // close. stays at the top of the menu on a phone, so a group starts under it, not behind it
      const off = el.getBoundingClientRect().top - box.getBoundingClientRect().top - (box.querySelector<HTMLElement>(".app-menu-top")?.offsetHeight ?? 0);
      box.scrollTop += Math.min(0, off) || (group && group !== k ? off : 0);
    }, 0);
  };
  const liveTakes = v.takes.filter((t) => !t.gone).length;
  const lastOther = drafts.find((d) => d.id !== activeId && d.title !== StitchSpine.DEMO && (d.body ?? "").trim() !== "");
  const savedDrafts = drafts.filter((d) => d.id !== activeId && d.title !== StitchSpine.DEMO && (d.body ?? "").trim() !== "").length;
  function goTo(to: { sheet: "write" | "track"; line?: number }) {
    setSheet(to.sheet);
    if (to.sheet !== "write") return;
    const last = lastWritten < 0 ? 0 : lastWritten, line = to.line ?? Math.min(focusLine, last);
    setFocusLine(line);
    setPendingFocus({ index: line, caret: (lines[line] ?? "").length });
  }
  const detectionConfidenceWord = !detection
    ? ""
    : detection.confidence >= 0.65
      ? "pretty sure."
      : detection.confidence >= 0.4
        ? "fairly sure."
        : "not sure. check it by ear.";

  if (!loaded && draftsQuery.isPending) {
    return (
      <div style={rootStyle} className="flex h-dvh items-center justify-center bg-[var(--bg)] text-[var(--text)]">
        <p className="text-lg">opening.</p>
      </div>
    );
  }

  if (!loaded && draftsQuery.isError) {
    return (
      <div style={rootStyle} className="flex h-dvh flex-col items-center justify-center gap-4 bg-[var(--bg)] px-6 text-center text-[var(--text)]">
        <p className="text-lg">couldn't open your drafts.</p>
        {backupOffer && (
          <p className="max-w-md text-base">
            words kept on this device are safe:{" "}
            {backupOffer.pad.title.trim() || "untitled."},{" "}
            {linesFromBody(backupOffer.pad.body).filter((l) => l.trim()).length}{" "}
            lines. write anyway opens them.
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            className="bg-[var(--soft)] px-4 py-2"
            onClick={() => void draftsQuery.refetch()}
          >
            try again.
          </button>
          <button
            type="button"
            className="bg-[var(--text)] px-4 py-2 text-[var(--bg)]"
            onClick={() => {
              if (backupOffer) restoreBackup(backupOffer);
              else loadDraft(null);
              setLoaded(true);
            }}
          >
            write anyway.
          </button>
        </div>
      </div>
    );
  }

  // a voice note waiting for its answer doesn't stop you writing: only listening or recording does
  const listening = v.mode === "free" || ((sheet === "write" || sheet === "voice") && (v.mode === "rec" || v.mode === "starting" || v.mode === "ending"));
  listeningRef.current = listening;
  const freeUp = listening || Boolean(v.pend);
  /* drop a file anywhere: a beat, a page of words, or a song pack. a beat never replaces one that's there */
  function dropFile(file: File | undefined) {
    if (!file || listening) return;
    if (/\.(json|songpack)$/i.test(file.name)) return openPage("pack"), void pickPackFile(file);
    if (/\.(txt|md|markdown)$/i.test(file.name) || file.type.startsWith("text/")) return bringWords(file);
    if (!file.type.startsWith("audio/") && !/\.(mp3|wav|m4a|ogg|flac|aac)$/i.test(file.name)) return setBackgroundMsg("draft. can't open that. drop a beat, a .txt file or a song pack.");
    if (trackName) return openAt("track", "top"), setBackgroundMsg("there's a beat here already, so nothing changed. replace. is at the end of the beat panel.");
    setSheet("write");
    void pickTrack(file, { stayOnWrite: true });
  }
  function bringWords(f: File) {
    void f.text().then((x) => (x.trim() ? addWords(parseImportedWords(x).lines, "brought in.") : setBackgroundMsg("that file is empty.")), () => setBackgroundMsg("couldn't read that file."));
  }
  const onPad = sheet === "write" || paned, padUp = onPad || sheet === "voice"; // voice. is the same page, with its own row of things along the bottom
  // sing the part you're in without leaving the words
  const recPart = loaded && body.trim() && !look.just ? v.here(v.plan()) : null, recName = recPart && (sections.some((s) => s.markerLine != null) ? recPart.name : "a voice note");
  const recBtn = recPart && onPad && (
    <button type="button" disabled={freeUp} aria-label={`record ${recName}. with the words in view`} className="app-tool app-rec flex min-w-0 items-center gap-2" onClick={() => { (document.activeElement as HTMLElement | null)?.blur(); setSelectMode(false); void v.record(recPart.key); }}>
      <svg viewBox="0 0 12 12" aria-hidden="true" className="h-3 w-3 shrink-0"><circle cx="6" cy="6" r="6" fill="var(--brick-text)" /></svg>
      record.
    </button>
  );
  // just the words: the pad, and one thin line to get everything back
  const quiet = look.just && sheet === "write" && !(effectiveLandscape && Boolean(trackUrl));
  const smallButton =
    "bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] active:bg-[var(--text)] active:text-[var(--bg)]";
  const toggleButton = (on: boolean) =>
    `px-3 py-2 text-sm ${on ? "bg-[var(--text)] text-[var(--bg)]" : "bg-[var(--soft)] text-[var(--text)]"}`;
  // Section selector controls: at least 48px tall, thumb-sized.
  const loopLengths = (
    <div role="group" aria-label="how much loops" className="app-lengths app-cells">
      <button type="button" aria-pressed={loopWhole} aria-label="all. loop the whole track" onClick={() => setLoopWhole(true)}>all.</button>
      {[2, 4, 8, 16].map((bars) => (
        <button
          key={bars}
          type="button"
          aria-pressed={!loopWhole && selectionWholeBars && Math.round(loopBarsCount) === bars}
          aria-label={loopWhole ? `${bars} bars. loop them from bar one` : `${bars} bars. set the loop to that length`}
          disabled={bars * syncBarSeconds > loopEndCap() - loopFloor() + 0.01}
          onClick={() => setLoopLengthBars(bars)}
        >
          {bars}
        </button>
      ))}
    </div>
  );
  const bigStepButton =
    "flex min-h-12 w-14 shrink-0 items-center justify-center bg-[var(--soft)] text-2xl leading-none text-[var(--text)] active:bg-[var(--text)] active:text-[var(--bg)] disabled:opacity-35";

  // copy all. and export all. on a phone. a short one, or one on its side, keeps its height for the words, so there they come after the last line
  const allInPad = effectiveLandscape || viewport.h < 640;
  const allRow = !desk && sheet === "write" && !quiet && !freeUp && !v.ask && !v.pend && !marking && !quick && !rhymeOpen && !selectMode && !padSelection && body.trim() !== "" && (
    <div role="group" aria-label="all the words" className="mx-auto flex w-full app-inner max-w-3xl justify-end gap-3 px-3 sm:px-4">{allButtons("app-tool")}</div>
  );
  // Sideways with a track, waveform and pad share the stage.
  // Everywhere else a sheet overlays the pad at its full size.
  const splitOpen = effectiveLandscape && Boolean(trackUrl) && sheet !== "voice" && !bigWave; // on voice. the recording sits beside the words instead
  const loopState = trackUrl && round !== "beat"
    ? round === "part" ? `loop ${roundName}.` : "plays once through."
    : trackUrl
    ? loopWhole
      ? "loop whole track."
      : `loop ${
          selectionWholeBars
            ? `${Math.round(loopBarsCount)} ${Math.round(loopBarsCount) === 1 ? "bar" : "bars"}`
            : `${loopBarsCount.toFixed(1)} bars`
        }, ${fmtTime(loopStart)}–${fmtTime(loopEnd)}.`
    : trackName
      ? `${trackName} named, not loaded.`
      : "click.";
  const selectionRange = padSelection
    ? normalizeSelection(lines, padSelection)
    : null;
  const hasMarkedSections = sections.some((section) => section.markerLine != null);
  const restartSub = !trackUrl
    ? hasMarkedSections
      ? `${sectionLabel(focusSection, sections.length)}.`
      : "bar one."
    : !loopWhole
      ? "loop start."
      : hasMarkedSections
        ? `${sectionLabel(focusSection, sections.length)}.`
        : "from the top.";
  const roundLabel = round === "beat" ? (trackUrl && !loopWhole && selectionWholeBars ? `loop ${Math.round(loopBarsCount)} ${Math.round(loopBarsCount) === 1 ? "bar" : "bars"}.` : "loop beat.") : round === "part" ? `loop ${roundName}.` : "no loop.";
  const restartLabel = `start again. back to the start of ${hasMarkedSections ? `the ${sectionLabel(focusSection, sections.length)} section` : "the song"}. ${playing ? "keeps playing." : "plays from there."}`;
  const addBeat = padUp && !quiet && !trackUrl;
  const timeBtn = Boolean(trackUrl) && toTime.length > 0;
  const sectionState = playing
    ? trackUrl && loopWhole && round !== "part"
      ? `${activeLabel}. bar ${Math.min(activeBars, syncedBarInSection + 1)} of ${activeBars}.`
      : trackUrl
        ? `${activeLabel}. bar ${
            (Math.floor(Math.max(0, trackTime - (round === "part" ? heard.at : loopStart)) / barSeconds) %
              activeBars) +
            1
          } of ${activeBars}.`
        : `${activeLabel}. bar ${(Math.floor(trackTime / barSeconds) % activeBars) + 1} of ${activeBars}.`
    : `${activeLabel}. ${activeBars} ${activeBars === 1 ? "bar" : "bars"}.`;

  /* back to the start of the part or loop you're in, and of the song */
  const loopPicked = Boolean(trackUrl) && !loopWhole && loopEnd > loopStart, firstPart = sections.find((s) => s.markerLine != null || lines.slice(s.start, s.end).some((l) => l.trim())) ?? sections[0]!;
  const backTo: [string, string, () => void][] = [
    ...(hasMarkedSections && (round === "part" || !loopPicked) ? [[`${sectionLabel(focusSection, sections.length).replace(/\.$/, "")}.`, `back to the start of ${sectionLabel(focusSection, sections.length)}`, () => restartSection()] as [string, string, () => void]] : loopPicked ? [["loop.", "back to the start of the loop.", () => restartSection()] as [string, string, () => void]] : []),
    ...(!loopPicked || round === "part" ? [["song.", round === "part" ? "back to the first part of the song, and loop that." : "back to the start of the song.", () => restartSection(firstPart)] as [string, string, () => void]] : []),
  ];
  const stateText = (
          <p aria-live="polite" className="min-w-0 flex-1 truncate py-1 text-[var(--dim)]">
            {playing && <span className="text-[var(--brick-text)]">{sectionState} </span>}
            {playing && trackUrl ? `${fmtTime(trackTime)} of ${fmtTime(trackDuration)}. ` : ""}
            {trackName ? `${trackName}${trackUrl ? "" : " named, not loaded"}. ` : ""}
            {tempo} bpm.
            {detection && !detectionApplied && !detectionDismissed && ` heard ${detection.bpm} bpm. menu. beat. to use it.`}
          </p>
  );
  const stateRight = (
    <>
          {hasVoice && padUp && (
            <div role="group" aria-label="what you hear" className="app-hear flex shrink-0">
              {[false, true].map((on) => (
                <button key={String(on)} type="button" disabled={freeUp} aria-pressed={withVoice === on} className={`min-h-11 px-1.5 ${withVoice === on ? "underline decoration-[var(--brick-text)] decoration-2 underline-offset-8" : "text-[var(--dim)]"} disabled:opacity-40`} onClick={() => switchVoice(on)}>
                  {on ? "with my voice." : trackName ? "beat only." : "click only."}
                </button>
              ))}
            </div>
          )}
          {playing && padUp && !desk && (
            <button type="button" aria-label={restartLabel} className="app-again grid min-h-11 w-9 shrink-0 place-items-center" onClick={() => restartSection()}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 2.5h2.5v11H2.5zM14 2.5v11L6 8z" /></svg>
            </button>
          )}
          {playing && !hasVoice && (
            <div aria-hidden="true" className="flex shrink-0 items-center gap-1.5">
              {Array.from({ length: beatsPerBar }, (_, i) => (
                <span
                  key={i}
                  className="block h-1.5 w-1.5"
                  style={{
                    background:
                      i === ((Math.floor((trackTime - (trackUrl ? beatOffset : 0)) / (60 / tempo)) % beatsPerBar) + beatsPerBar) % beatsPerBar
                        ? "var(--brick-text)"
                        : "color-mix(in srgb, var(--text) 25%, transparent)",
                  }}
                />
              ))}
            </div>
          )}
    </>
  );
  const nav = (
      <nav hidden={quiet} aria-label="draft" className="app-away app-nav app-write-row pb-safe shrink-0 bg-[var(--bg)]">
        <div className="app-dock mx-auto grid w-full app-inner">
          {(
            [
              ["write", "write.", "write. the pad.", goWrite],
              ["freestyle", "freestyle.", "freestyle. say it over the beat, and it becomes words.", freestyleNow],
              ["voice", "voice.", "voice. sing it over the beat, pick the best takes.", goVoice],
              ["finish", "finish.", "finish. hear it, make an mp3 or wav, song pack.", goFinish],
            ] as const
          ).map(([key, label, say, go]) => {
            const asking = v.ask || v.mode === "free", here = key === "freestyle" ? asking : (sheet === key || (key === "write" && paned && sheet !== "finish")) && !asking;
            return (
              <button
                key={key}
                type="button"
                aria-current={key !== "freestyle" && here ? "page" : undefined}
                aria-expanded={key === "freestyle" ? here : undefined}
                aria-label={say}
                disabled={key === "freestyle" && (listening || v.mode === "mix")}
                onClick={go}
                className={`app-big-btn min-w-0 disabled:opacity-40 ${here ? "app-here" : "text-[var(--dim)]"}`}
              >
                <span className="app-big-label">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
  );
  return (
    <div
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
      onDrop={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); dropFile(e.dataTransfer.files[0]); } }}
      style={rootStyle}
      className={`app-root flex h-dvh flex-col bg-[var(--bg)] text-[var(--text)] ${
        night ? "app-night" : ""
      } ${look.size ? "app-large" : ""} ${effectiveLandscape ? "app-landscape" : ""} ${rotatedStage ? "app-rotated" : ""} ${v.mode === "free" ? "app-live" : ""} ${bigWave ? "app-wave" : ""} ${desk ? "app-desk" : ""} ${paned ? "app-paned" : ""} ${
        splitOpen ? "app-split" : ""
      }`}
    >
      {/* The iPhone haptic fallback: a native switch iOS ticks when
          toggled. Never seen, never focused, only clicked by tick(). */}
      <label
        ref={switchLabelRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 h-px w-px overflow-hidden opacity-0"
      >
        <input
          type="checkbox"
          tabIndex={-1}
          aria-hidden="true"
          ref={(el) => {
            el?.setAttribute("switch", "");
          }}
        />
      </label>
      {/* title + saved state */}
      {quiet && (
        <div className="app-just pt-safe shrink-0">
          <div className="mx-auto flex w-full app-inner max-w-3xl items-center gap-2 px-3 sm:px-4">
            <button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={() => setLook({ ...look, just: false })}>show everything.</button>
            <p aria-live="polite" className="min-w-0 flex-1 truncate text-right text-sm text-[var(--dim)]">{saveStatus}</p>
            {!freeUp && <button type="button" aria-label={playing ? (trackUrl ? "pause. the beat." : "stop. the click.") : trackUrl ? "play. the beat." : "play. the click."} className="min-h-11 px-2 text-sm underline underline-offset-4" onClick={() => (playing ? stopLoop() : startLoop())}>{playing ? (trackUrl ? "pause." : "stop.") : "play."}</button>}
          </div>
        </div>
      )}
      {/* the top bar. it stays put over everything until the keyboard
          comes up. then what's marked app-away goes, and it's the
          words and the thin line at the bottom, like a notes app. */}
      <header hidden={quiet} className="app-away app-header pt-safe shrink-0">
        <div className="mx-auto flex w-full app-inner max-w-3xl items-center gap-2 px-3 py-1 sm:px-4">
          <p className="app-brand shrink-0">draft song.</p>
          <div className="app-title min-w-0 flex-1">
            <input
              ref={titleBox}
              aria-label="draft title"
              value={title}
              maxLength={120}
              placeholder="untitled."
              onChange={(e) => setTitle(e.target.value)}
              className="block w-full min-w-0 bg-transparent text-base outline-none placeholder:text-[var(--dim)]"
            />
            <p aria-live="polite" className="app-saved truncate text-[var(--dim)]">
              {activeId == null && !body.trim() && savedDrafts > 0 ? `${savedDrafts} ${savedDrafts === 1 ? "draft" : "drafts"} in menu.` : saveStatus}
            </p>
          </div>
          {desk && (trackUrl || hasVoice) && (
            <div role="group" aria-label="go back to the start" className="app-back-to flex shrink-0 items-center text-sm">
              {backTo.map(([name, say, go]) => (
                <button key={name} type="button" disabled={listening} aria-label={`${say} ${playing ? "keeps playing." : "plays from there."}`} className="app-tool flex min-h-11 items-center gap-1.5 px-1.5 disabled:opacity-40" onMouseDown={(e) => e.preventDefault()} onClick={go}>
                  <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3 w-3 shrink-0 fill-current"><path d="M2.5 2.500h2.500v11H2.500zM14 2.500v11L6 8z" /></svg>
                  <span className="max-w-24 truncate">{name}</span>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            aria-label={playing ? (trackUrl ? "pause. the instrumental." : hasVoice ? "stop. the loop." : "stop click. the loop.") : trackUrl ? "play. the instrumental." : hasVoice ? "play. the loop." : "play click. there's no beat yet."}
            aria-pressed={playing}
            disabled={listening}
            onClick={() => (playing ? stopLoop() : startLoop())}
            className="app-play min-h-11 shrink-0 px-2 font-medium text-[var(--brick-text)] disabled:opacity-40"
          >
            {playing ? (trackUrl ? "pause." : hasVoice ? "stop." : "stop click.") : trackUrl || hasVoice ? "play." : "play click."}
          </button>
          <button
            type="button"
            aria-expanded={sheet === "menu"}
            aria-label={newer ? "menu. a newer version is ready." : "menu."}
            onClick={openMenu}
            className={`app-menu-btn relative min-h-11 shrink-0 px-2 ${sheet === "menu" ? "underline underline-offset-8" : ""}`}
          >
            menu.
            {newer && <span aria-hidden="true" className="absolute right-1 top-1 h-1.5 w-1.5 bg-[var(--brick)]" />}
          </button>
        </div>
      </header>
      {desk && nav}

      {/* the first visit only: where it's kept, and how to have a copy */}
      {firstTime && !quiet && onPad && !v.ask && !listening && !v.pend && (
        <div className="app-away app-first shrink-0 text-[var(--dim)]">
          <div className="mx-auto flex min-h-8 w-full app-inner max-w-3xl items-center gap-2 px-3 text-sm sm:px-4">
            <p className="min-w-0 flex-1">{body.trim() && saveStatus === "saved." ? "saved" : "it saves"} on this device only.</p>
            {body.trim() && <button type="button" aria-label="back it up. a song pack, one file to keep" className="min-h-11 shrink-0 underline underline-offset-4" onClick={() => openPage("pack")}>back it up.</button>}
          </div>
        </div>
      )}

      {/* one faint line: what's playing, and where it is. nothing on it until there's a beat or a sound */}
      <div className="app-state shrink-0">
        <SayBar s={say} />
        <div className={`app-away mx-auto w-full app-inner max-w-3xl items-center gap-x-3 px-4 text-sm ${desk || quiet || !(playing || trackName || (hasVoice && padUp)) ? "hidden" : "flex"}`}>
          {stateText}
          {stateRight}
        </div>
        {backgroundMsg && (
          <div className="mx-auto flex w-full app-inner max-w-3xl flex-wrap items-center gap-x-3 gap-y-1 px-3 pb-1.5 sm:px-4">
            <p aria-live="polite" className="min-w-0 flex-1 text-sm text-[var(--brick-text)]">
              {backgroundMsg}
            </p>
            {(() => {
              const entry = recovery.find((r) => r.id === lastRecoveryId);
              return entry ? (
                <button
                  type="button"
                  aria-label={`undo. ${entry.label}`}
                  className="shrink-0 bg-[var(--soft)] px-3 py-1 text-sm"
                  onClick={() =>
                    restoreRecovery(
                      entry,
                      entry.label.startsWith("deleted draft") ? "new" : "here",
                    )
                  }
                >
                  undo.
                </button>
              ) : null;
            })()}
            {undoTrackLabel && (
              <button
                type="button"
                aria-label={`undo track change. bring back ${undoTrackLabel}`}
                className="shrink-0 bg-[var(--soft)] px-3 py-1 text-sm"
                onClick={undoTrackChange}
              >
                undo track.
              </button>
            )}
            <button
              type="button"
              aria-label="dismiss message"
              className="shrink-0 px-2 py-1 text-sm text-[var(--dim)]"
              onClick={() => setBackgroundMsg("")}
            >
              dismiss.
            </button>
          </div>
        )}
        {backupOffer && loaded && (
          <div className="app-away mx-auto flex w-full app-inner max-w-3xl flex-wrap items-center gap-x-3 gap-y-1 px-3 pb-1.5 sm:px-4">
            <p aria-live="polite" className="min-w-0 flex-1 text-sm">
              words kept on this device were not saved last time:{" "}
              {backupOffer.pad.title.trim() || "untitled."},{" "}
              {linesFromBody(backupOffer.pad.body).filter((l) => l.trim()).length}{" "}
              lines, {new Date(backupOffer.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.
            </p>
            <button
              type="button"
              aria-label="put back the words kept on this device"
              className="shrink-0 bg-[var(--text)] px-3 py-1.5 text-sm text-[var(--bg)]"
              onClick={() => restoreBackup(backupOffer)}
            >
              put them back.
            </button>
            <button
              type="button"
              aria-label="discard the words kept on this device"
              className="shrink-0 px-2 py-1 text-sm text-[var(--dim)]"
              onClick={() => {
                if (confirmDrop !== "backup") return setConfirmDrop("backup");
                setConfirmDrop(null);
                removeLocalBackup(backupOffer.id);
                setBackupOffer(null);
              }}
            >
              {confirmDrop === "backup" ? "discard for good." : "discard."}
            </button>
          </div>
        )}
      </div>

      <div className="app-stage relative min-h-0 flex-1">
      {paned && (
        <div className="app-pane-top">
          <p className="min-w-0 flex-1 truncate">{sheet === "track" ? "beat." : sheet === "menu" ? "menu." : sheet === "drafts" ? <button type="button" aria-label="back to menu." className="underline underline-offset-4" onClick={() => setSheet("menu")}>back to menu.</button> : ""}</p>
          <button type="button" aria-label="close. the panel" className="min-h-11 px-2 underline underline-offset-4" onClick={() => setSheet("write")}>close.</button>
        </div>
      )}
      {/* track sheet. Always mounted, so the one media element in
          here keeps playing with the sheet closed. */}
      <section
        aria-label="track"
        className={`app-track app-sheet ${trackSheetOpen || splitOpen ? "app-sheet-open" : ""}`}
      >
        <div className="mx-auto w-full app-inner max-w-3xl px-3 py-2 sm:px-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac"
            aria-label="choose an instrumental audio file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && !trackUrl && trackName) {
                // Adding the file this draft already names: its
                // loop and first beat come back with it. A
                // different file keeps the loop points, clamped
                // to its length, and tempo detection may offer.
                void pickTrack(file, {
                  loopWhole,
                  loopStart,
                  loopEnd,
                  beatOffset,
                  restored: file.name === trackName,
                });
              } else {
                void pickTrack(file);
              }
              e.target.value = "";
            }}
          />
          {/* The one media element: the background hand-over, so
              the beat keeps going when you leave the app or lock
              the phone, with lock-screen play and pause. In front
              of you Web Audio loops the buffer gaplessly. */}
          <audio
            ref={trackElRef}
            preload="auto"
            playsInline
            aria-hidden="true"
            className="hidden"
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (
                preparedKindRef.current === "whole" &&
                Number.isFinite(d) &&
                d > 0
              ) {
                setTrackDuration((prev) => (prev > 0 ? prev : d));
                setLoopStart((prev) => clampNumber(prev, 0, d));
                setBeatOffset((prev) => clampNumber(prev, 0, d));
                setLoopEnd((prev) => (prev > 0 ? clampNumber(prev, 0, d) : d));
              }
            }}
            onTimeUpdate={(e) => {
              // Only the sounding engine reports position. While
              // Web Audio plays in front, the element is paused
              // and its stale time must not overwrite the beat.
              if (engineRef.current !== "element") return;
              const el = e.currentTarget;
              // Fallback region loop for files that would not decode
              // into a slice: seek back at the end of the region.
              if (
                preparedKindRef.current === "seek" &&
                !loopRef.current.whole &&
                !loopRef.current.once &&
                loopRef.current.end > loopRef.current.start &&
                el.currentTime >= loopRef.current.end
              ) {
                el.currentTime = loopRef.current.start;
              }
              const pos = currentTrackPos();
              desiredPosRef.current = pos;
              setTrackTime(pos);
              if (
                "mediaSession" in navigator &&
                Number.isFinite(el.duration) &&
                el.duration > 0
              ) {
                try {
                  navigator.mediaSession.setPositionState({
                    duration: el.duration,
                    playbackRate: 1,
                    position: Math.min(el.currentTime, el.duration),
                  });
                } catch {
                  /* position state is optional */
                }
              }
            }}
            onPlay={() => {
              if (engineRef.current === "element") setPlaying(true);
            }}
            onPause={() => {
              if (engineRef.current === "element" && !swappingRef.current) {
                setPlaying(false);
              }
            }}
            onEnded={(e) => {
              if (engineRef.current !== "element") return;
              if (loopRef.current.once) return playedThrough();
              if (intendedRef.current) {
                e.currentTarget.currentTime = 0;
                void playElement();
              } else {
                setPlaying(false);
              }
            }}
            onError={() => {
              if (engineRef.current !== "element") return;
              if (!preparedKeyRef.current || swappingRef.current) return;
              setPlaying(false);
              if (intendedRef.current) {
                intendedRef.current = false;
                setTrackError("couldn't play that file. try mp3, wav or m4a.");
              }
            }}
          />
          {!trackUrl ? (
            <div className="flex flex-col items-start gap-2 py-4">
              {trackName ? (
                <>
                  <p className="text-base">
                    <span className="text-[var(--brick-text)]">instrumental.</span>{" "}
                    {trackName}
                    {trackDuration > 0 ? `, ${fmtTime(trackDuration)}` : ""}.{" "}
                    {loopWhole
                      ? "whole track loops."
                      : `loop ${fmtTime(loopStart)}–${fmtTime(loopEnd)}.`}{" "}
                    first beat {fmtTimeCents(beatOffset)}. {tempo} bpm.
                  </p>
                  <p aria-live="polite" className="text-sm text-[var(--dim)]">
                    {trackKeepMsg ||
                      "the file is not on this device. add it and its loop and first beat come back."}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm text-[var(--dim)]">
                    mp3, wav or m4a. kept on this device with this draft, so
                    reopening brings the beat back. no track, play. is the click.
                  </p>
                  <p className="text-sm text-[var(--dim)]">
                    then pick a loop on the waveform, mark it verse or chorus, and
                    write over it.
                  </p>
                </>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-label={trackName ? `add the instrumental file ${trackName} again` : "add instrumental"}
                  className="bg-[var(--text)] px-4 py-3 text-base text-[var(--bg)]"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {trackName ? "add it again." : "+ add instrumental."}
                </button>
                {trackName &&
                  (confirmRemoveTrack ? (
                    <>
                      <button
                        type="button"
                        aria-label="confirm forget this instrumental reference"
                        className="bg-[var(--brick)] px-4 py-3 text-base text-[var(--on-accent)]"
                        onClick={() => void removeTrack()}
                      >
                        forget it for good.
                      </button>
                      <button
                        type="button"
                        className={smallButton}
                        onClick={() => setConfirmRemoveTrack(false)}
                      >
                        keep it.
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      aria-label="forget this instrumental reference"
                      className={smallButton}
                      onClick={() => setConfirmRemoveTrack(true)}
                    >
                      forget this reference.
                    </button>
                  ))}
                {undoTrackLabel && (
                  <button
                    type="button"
                    aria-label={`undo track change. bring back ${undoTrackLabel}`}
                    className={smallButton}
                    onClick={undoTrackChange}
                  >
                    undo. bring back {undoTrackLabel}.
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="app-beat flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <p className="app-h min-w-0 flex-1 truncate" title={trackName}>
                  <span className="sr-only">instrumental.</span> {trackName}
                </p>
                <span className="shrink-0 text-sm tabular-nums text-[var(--dim)]">
                  {fmtTime(trackTime)} / {fmtTime(trackDuration)}
                </span>
              </div>
              {trackKeepMsg && (
                <p aria-live="polite" className="text-sm text-[var(--brick-text)]">
                  {trackKeepMsg}
                </p>
              )}
              {undoTrackLabel && (
                <div>
                  <button
                    type="button"
                    aria-label={`undo track change. bring back ${undoTrackLabel}`}
                    className={smallButton}
                    onClick={undoTrackChange}
                  >
                    undo. bring back {undoTrackLabel}.
                  </button>
                </div>
              )}

              {detectionStatus === "listening" && (
                <p aria-live="polite" className="bg-[var(--soft)] px-3 py-2 text-base">
                  listening for the tempo.
                </p>
              )}
              {detectionStatus === "failed" && (
                <div className="flex flex-wrap items-center gap-2 border border-[var(--border)] px-3 py-2">
                  <p aria-live="polite" className="min-w-0 flex-1 text-base">
                    couldn't hear a tempo in that file. tap it instead, or set it below.
                  </p>
                  <button type="button" className={smallButton} onClick={tapTempo}>
                    tap tempo.
                  </button>
                </div>
              )}
              {detection && !detectionDismissed && (
                <div
                  aria-live="polite"
                  className={`detection-box flex ${detectionApplied ? "flex-wrap items-center gap-x-4" : "flex-col gap-2"}`}
                >
                  <p className={detectionApplied ? "text-sm text-[var(--dim)]" : "text-lg"}>
                    heard about {detection.bpm} bpm.{" "}
                    {detectionApplied ? (
                      <span>wrong? try half or double.</span>
                    ) : (
                      <>
                        {detectionConfidenceWord}{" "}
                        <span className="text-sm text-[var(--dim)]">
                          {Math.round(detection.confidence * 100)}% sure. tempo now {tempo} bpm.
                        </span>
                      </>
                    )}
                  </p>
                  {!detectionApplied && (
                    <p className="text-sm text-[var(--dim)]">
                      your tempo is still {tempo} bpm. nothing changes until you say so.
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    {!detectionApplied && (
                      <button
                        type="button"
                        aria-label={`use heard tempo ${detection.bpm} bpm`}
                        className="bg-[var(--text)] px-4 py-3 text-base text-[var(--bg)]"
                        onClick={acceptDetection}
                      >
                        use {detection.bpm} bpm.
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="half the heard tempo"
                      className={detectionApplied ? "min-h-11 pr-3 text-sm underline underline-offset-4" : smallButton}
                      disabled={Math.round(detection.bpm / 2) < 40}
                      onClick={() => scaleDetection(0.5)}
                    >
                      half. {Math.round(detection.bpm / 2)}
                    </button>
                    <button
                      type="button"
                      aria-label="double the heard tempo"
                      className={detectionApplied ? "min-h-11 pr-3 text-sm underline underline-offset-4" : smallButton}
                      disabled={detection.bpm * 2 > 240}
                      onClick={() => scaleDetection(2)}
                    >
                      double. {detection.bpm * 2}
                    </button>
                    {!detectionApplied && (
                      <button type="button" className={detectionApplied ? "min-h-11 pr-3 text-sm underline underline-offset-4" : smallButton} onClick={tapTempo}>
                        tap instead.
                      </button>
                    )}
                    {detectionApplied && tempoBeforeDetection ? (
                      <button type="button" className={detectionApplied ? "min-h-11 pr-3 text-sm underline underline-offset-4" : smallButton} onClick={revertDetection}>
                        back to {tempoBeforeDetection.tempo} bpm.
                      </button>
                    ) : (
                      !detectionApplied && (
                        <button
                          type="button"
                          className={smallButton}
                          onClick={() => setDetectionDismissed(true)}
                        >
                          keep {tempo} bpm.
                        </button>
                      )
                    )}
                    {!detectionApplied && (
                    <label className="flex items-center gap-1 text-sm">
                      or set it
                      <input
                        key={tempo}
                        type="number"
                        aria-label="set tempo yourself in bpm"
                        min={40}
                        max={240}
                        defaultValue={tempo}
                        style={{ minHeight: 0 }}
                        className="w-16 border border-[var(--border)] bg-transparent px-1 py-1 tabular-nums"
                        onBlur={(e) => {
                          const value = Number(e.target.value);
                          if (Number.isFinite(value) && value > 0) {
                            setTempoManual(Math.min(240, Math.max(40, Math.round(value))));
                          } else {
                            e.target.value = String(tempo);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                        }}
                      />
                      bpm.
                    </label>
                    )}
                  </div>
                  {!detectionApplied && (
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span>
                      first beat about {fmtTimeCents(detection.firstBeat)}.
                    </span>
                    <button
                      type="button"
                      aria-label="nudge first beat earlier"
                      className={`${smallButton} w-10`}
                      onClick={() => nudgeDetectionFirstBeat(-0.02)}
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label="nudge first beat later"
                      className={`${smallButton} w-10`}
                      onClick={() => nudgeDetectionFirstBeat(0.02)}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      aria-label="shift first beat one beat earlier"
                      className={smallButton}
                      onClick={() => nudgeDetectionFirstBeat(-60 / detection.bpm)}
                    >
                      one beat earlier.
                    </button>
                    <button
                      type="button"
                      aria-label="shift first beat one beat later"
                      className={smallButton}
                      onClick={() => nudgeDetectionFirstBeat(60 / detection.bpm)}
                    >
                      one beat later.
                    </button>
                  </div>
                  )}
                </div>
              )}
              {bigWave && (
                <div className="app-wavebar">
                  <p className="min-w-0 flex-1 truncate">{trackName} <span aria-live="polite" className="text-[var(--dim)]">{loopWhole ? "the whole beat loops." : `${selectionWholeBars ? Math.round(loopBarsCount) : loopBarsCount.toFixed(1)} ${selectionWholeBars && Math.round(loopBarsCount) === 1 ? "bar" : "bars"}, from bar ${Math.max(1, selectionStartBar)}.`}</span></p>
                  <span className="shrink-0 tabular-nums text-[var(--dim)]">{fmtTime(trackTime)} of {fmtTime(trackDuration)}</span>
                  <button type="button" aria-label="done. back to the beat" onClick={() => (setBigAsked(false), setBigShut(true))}>done.</button>
                </div>
              )}
              <div
                ref={timelineRef}
                role="group"
                aria-label="instrumental timeline. tap a bar to start the loop there, tap the loop section itself to delete it, hold and push left or right to slide the track under the loop markers, drag the in and out handles to trim it, pinch to zoom the waveform."
                tabIndex={0}
                className="waveform-box relative h-24 w-full cursor-grab touch-none select-none overflow-hidden bg-[var(--soft)] active:cursor-grabbing"
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    seekTrack(trackTime - (e.shiftKey ? syncBarSeconds : 1));
                  } else if (e.key === "ArrowRight") {
                    e.preventDefault();
                    seekTrack(trackTime + (e.shiftKey ? syncBarSeconds : 1));
                  } else if (e.key === "+" || e.key === "=") {
                    e.preventDefault();
                    zoomWaveform(waveZoom * 1.6);
                  } else if (e.key === "-") {
                    e.preventDefault();
                    zoomWaveform(waveZoom / 1.6);
                  } else if (e.key === "0") {
                    e.preventDefault();
                    resetWaveZoom();
                  } else if (
                    (e.key === "Delete" || e.key === "Backspace") &&
                    !loopWhole
                  ) {
                    e.preventDefault();
                    setLoopDeleteOffer(true);
                  }
                }}
                onDoubleClick={(e) => {
                  zoomWaveform(
                    waveZoom > 1 ? 1 : 4,
                    undefined,
                    timelineFrac(e.clientX, e.clientY),
                  );
                }}
                onPointerDown={(e) => {
                  // The waveform body: a tap sets the loop start at
                  // that bar, a hold and push slides the track
                  // under the markers. The in/out handles sit on
                  // top and take their own touches before this
                  // ever sees them.
                  beginWavePointer(e, "body");
                }}
                onPointerMove={(e) => {
                  if (pointersRef.current.has(e.pointerId)) {
                    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                  }
                  const pinch = pinchRef.current;
                  if (pinch && pointersRef.current.size >= 2) {
                    const [a, b] = [...pointersRef.current.values()];
                    if (a && b) {
                      const dist = Math.max(10, Math.hypot(b.x - a.x, b.y - a.y));
                      zoomWaveform(
                        pinch.startZoom * (dist / pinch.startDist),
                        pinch.centerTime,
                        timelineFrac((a.x + b.x) / 2, (a.y + b.y) / 2),
                      );
                    }
                    return;
                  }
                  const drag = dragRef.current;
                  if (!drag || trackDuration <= 0) return;
                  if (drag.mode === "start") {
                    clampLoopStart(
                      Math.max(0, snapTime(timelineTime(e.clientX, e.clientY))),
                    );
                  } else if (drag.mode === "end") {
                    clampLoopEnd(
                      Math.min(
                        trackDuration,
                        snapTime(timelineTime(e.clientX, e.clientY)),
                      ),
                    );
                  } else {
                    if (
                      Math.hypot(e.clientX - drag.fromX, e.clientY - drag.fromY) > 8
                    )
                      drag.moved = true;
                    if (drag.moved) {
                      slideTrackUnderMarkers(drag, e.clientX, e.clientY);
                    }
                  }
                }}
                onPointerUp={(e) => {
                  pointersRef.current.delete(e.pointerId);
                  if (pointersRef.current.size < 2) pinchRef.current = null;
                  const drag = dragRef.current;
                  dragRef.current = null;
                  if (drag && drag.mode === "body" && !drag.moved) {
                    // A tap, not a push. Tapping the loop section
                    // itself offers deleting it. Tapping elsewhere
                    // starts the loop at that bar, length
                    // unchanged. Taps on the blank past either
                    // end of the file do nothing.
                    const t = timelineTime(e.clientX, e.clientY);
                    if (t >= 0 && t <= trackDuration) {
                      if (!loopWhole && t >= loopStart && t <= loopEnd) {
                        setLoopDeleteOffer(true);
                        tick(15, true);
                      } else {
                        setLoopDeleteOffer(false);
                        tapBarSetStart(t);
                      }
                    }
                  }
                }}
                onPointerCancel={(e) => {
                  pointersRef.current.delete(e.pointerId);
                  if (pointersRef.current.size < 2) pinchRef.current = null;
                  dragRef.current = null;
                }}
              >
                {/* track layer: waveform, bar grid and playhead.
                    This is the part that moves when you hold the
                    visual and push; the selection and handles
                    below are an overlay on the box and stay put. */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0"
                  style={{
                    width: `${waveZoom * 100}%`,
                    left: `${viewSpan > 0 ? -(viewStart / viewSpan) * 100 : 0}%`,
                  }}
                >
                  {waveformSvg}
                  {/* bar grid, from the first beat at the set tempo */}
                  {trackDuration > 0 && (
                    <div className="absolute inset-0">
                      {beatLines.map((line) => (
                        <span
                          key={`beat-${line.beat}`}
                          className="absolute bottom-0 h-1/3 w-px"
                          style={{
                            left: `${(line.time / trackDuration) * 100}%`,
                            background:
                              "color-mix(in srgb, var(--text) 22%, transparent)",
                          }}
                        />
                      ))}
                      {barLines.map((line) => (
                        <span
                          key={`bar-${line.bar}`}
                          className="absolute inset-y-0 w-px"
                          style={{
                            left: `${(line.time / trackDuration) * 100}%`,
                            background:
                              (line.bar - 1) % 4 === 0
                                ? "color-mix(in srgb, var(--brick) 65%, transparent)"
                                : "color-mix(in srgb, var(--text) 32%, transparent)",
                          }}
                        >
                          {(line.bar - 1) % barLabelEvery === 0 && (
                            <span
                              className="absolute left-0.5 top-0.5 text-[9px] leading-none tabular-nums"
                              style={{
                                color:
                                  (line.bar - 1) % 4 === 0
                                    ? "var(--brick-text)"
                                    : "var(--dim)",
                              }}
                            >
                              {line.bar}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                  {/* playhead, riding with the track */}
                  <div
                    ref={playheadRef}
                    className="absolute inset-y-0 w-0.5 bg-[var(--brick)]"
                    style={{
                      left: `${trackDuration > 0 ? (trackTime / trackDuration) * 100 : 0}%`,
                    }}
                  />
                </div>
                {/* selection: fixed to the box, not the track, so
                    pushing the waveform slides bars underneath it */}
                {!loopWhole && trackDuration > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 flex items-end justify-center border-x-2 border-[var(--brick)] pb-1"
                    style={{
                      left: `${pctInView(loopStart)}%`,
                      width: `${Math.max(0, pctInView(loopEnd) - pctInView(loopStart))}%`,
                      background: "color-mix(in srgb, var(--brick) 18%, transparent)",
                    }}
                  >
                    {pctInView(loopEnd) - pctInView(loopStart) > 9 && (
                      <span className="whitespace-nowrap bg-[var(--brick)] px-2 py-1 text-xs leading-none text-[var(--on-accent)]">
                        {selectionWholeBars
                          ? `${Math.round(loopBarsCount)} ${Math.round(loopBarsCount) === 1 ? "bar" : "bars"}`
                          : `${loopBarsCount.toFixed(1)} bars`}
                      </span>
                    )}
                  </div>
                )}
                {/* in / out handles: a 56px thumb target each, full
                    height, sitting over the selection so they win
                    the touch. These are the only drag that moves
                    the markers on screen. The out handle is on
                    top, so a narrow loop can always be pulled
                    wider first. */}
                {!loopWhole && trackDuration > 0 && (
                  <>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="loop start handle. drag, or arrow keys move it a bar."
                      className="absolute inset-y-0 z-10 flex w-14 min-w-14 -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center"
                      style={{ left: `${pctInView(loopStart)}%` }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                          e.preventDefault();
                          const unit = snapUnitFor(snapMode) || syncBarSeconds;
                          const delta =
                            (e.key === "ArrowRight" ? unit : -unit) *
                            (e.shiftKey ? 4 : 1);
                          clampLoopStart(snapTime(loopStart + delta));
                        }
                      }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        beginWavePointer(e, "start");
                      }}
                    >
                      <span className="flex h-14 w-9 flex-col items-center justify-center gap-0.5 bg-[var(--brick)] text-sm leading-none text-[var(--on-accent)]">
                        <span aria-hidden="true">◂</span>
                        <span className="text-[10px]">in</span>
                      </span>
                    </div>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="loop end handle. drag, or arrow keys move it a bar."
                      className="absolute inset-y-0 z-20 flex w-14 min-w-14 -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center"
                      style={{ left: `${pctInView(loopEnd)}%` }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                          e.preventDefault();
                          const unit = snapUnitFor(snapMode) || syncBarSeconds;
                          const delta =
                            (e.key === "ArrowRight" ? unit : -unit) *
                            (e.shiftKey ? 4 : 1);
                          clampLoopEnd(snapTime(loopEnd + delta));
                        }
                      }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        beginWavePointer(e, "end");
                      }}
                    >
                      <span className="flex h-14 w-9 flex-col items-center justify-center gap-0.5 bg-[var(--brick)] text-sm leading-none text-[var(--on-accent)]">
                        <span aria-hidden="true">▸</span>
                        <span className="text-[10px]">out</span>
                      </span>
                    </div>
                  </>
                )}
                {peaks.length === 0 && detectionStatus === "failed" && (
                  <span className="pointer-events-none absolute bottom-1 left-2 z-30 bg-[var(--bg)] px-1 text-xs text-[var(--dim)]">
                    no waveform for this file. the bar grid and handles still work.
                  </span>
                )}
              </div>

              {bigWave ? (
                <div className="app-wavebar">
                  <button type="button" className="font-medium text-[var(--brick-text)]" onClick={() => (playing ? stopLoop() : startLoop())}>{playing ? "pause." : "play."}</button>
                  {loopLengths}
                  <span className="flex shrink-0 items-center">
                    <button type="button" aria-label="zoom waveform out" disabled={waveZoom <= 1} onClick={() => zoomWaveform(waveZoom / 1.6)}>−</button>
                    <span className="text-[var(--dim)]">zoom.</span>
                    <button type="button" aria-label="zoom waveform in" disabled={waveZoom >= 32} onClick={() => zoomWaveform(waveZoom * 1.6)}>+</button>
                  </span>
                </div>
              ) : (
                <button type="button" aria-label="make it big. the wave fills the screen, sideways" className="app-bigger app-out flex w-full items-center gap-3" onClick={() => setBigAsked(true)}>
                  <svg viewBox="0 0 16 16" aria-hidden="true" className="h-4 w-4"><path d="M10 2h4v4M14 2L9.5 6.5M6 14H2v-4M2 14l4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
                  make it big.
                </button>
              )}

              {/* tapping the loop section on the waveform offers
                  deleting it here; undo sits in the same place */}
              {loopDeleteOffer && !loopWhole && (
                <div
                  aria-label="delete loop section"
                  className="app-wavekeep flex flex-wrap items-center gap-2 bg-[var(--soft)] px-3 py-2"
                >
                  <p aria-live="polite" className="min-w-0 flex-1 text-sm">
                    this loop section:{" "}
                    {selectionWholeBars
                      ? `${Math.round(loopBarsCount)} ${Math.round(loopBarsCount) === 1 ? "bar" : "bars"}`
                      : `about ${loopBarsCount.toFixed(1)} bars`}
                    , {fmtTime(loopStart)}–{fmtTime(loopEnd)}. delete it and
                    the whole track loops instead.
                  </p>
                  <button
                    type="button"
                    aria-label="delete this loop section. the whole track loops instead."
                    className="bg-[var(--brick)] px-3 py-2 text-sm text-[var(--on-accent)]"
                    onClick={deleteLoopSection}
                  >
                    delete loop section.
                  </button>
                  <button
                    type="button"
                    aria-label="keep this loop section"
                    className="px-2 py-1 text-sm text-[var(--dim)]"
                    onClick={() => setLoopDeleteOffer(false)}
                  >
                    keep it.
                  </button>
                </div>
              )}
              {loopUndo && loopWhole && (
                <div
                  aria-label="loop section deleted"
                  className="app-wavekeep flex flex-wrap items-center gap-2 bg-[var(--soft)] px-3 py-2"
                >
                  <p aria-live="polite" className="min-w-0 flex-1 text-sm">
                    loop section deleted. the whole track loops.
                  </p>
                  <button
                    type="button"
                    aria-label={`undo. put the loop section ${fmtTime(loopUndo.start)} to ${fmtTime(loopUndo.end)} back.`}
                    className={smallButton}
                    onClick={undoLoopSection}
                  >
                    undo.
                  </button>
                  <button
                    type="button"
                    aria-label="dismiss loop section deleted"
                    className="px-2 py-1 text-sm text-[var(--dim)]"
                    onClick={() => setLoopUndo(null)}
                  >
                    done.
                  </button>
                </div>
              )}
              {/* what loops: said once, then picked with one tap */}
              <div data-at="loop" className="flex flex-col gap-2">
                <p aria-live="polite" className="app-h2">
                  {loopWhole ? "the whole beat loops." : selectionWholeBars && loopStart >= beatOffset - 0.01 ? `bars ${Math.max(1, selectionStartBar)}–${Math.max(1, selectionEndBar)} loop.` : "this part loops."}{" "}
                  {loopWhole && <span className="block text-sm text-[var(--dim)]">tap a bar, or pick how many bars.</span>}
                </p>
                {!bigWave && loopLengths}
                {!loopWhole && (
                  <>
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 text-base">starts at bar <span aria-live="polite" className="tabular-nums">{Math.max(1, selectionStartBar)}.</span></p>
                    <button
                      type="button"
                      aria-label="move loop start one bar earlier"
                      className={bigStepButton}
                      disabled={loopStart <= loopFloor() + 0.01}
                      onClick={() => shiftLoopBars(-1)}
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label="move loop start one bar later"
                      className={bigStepButton}
                      disabled={loopEnd >= loopEndCap() - 0.01}
                      onClick={() => shiftLoopBars(1)}
                    >
                      +
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 text-base">length. <span aria-live="polite" className="tabular-nums">{selectionWholeBars ? `${Math.round(loopBarsCount)} ${Math.round(loopBarsCount) === 1 ? "bar" : "bars"}.` : `${loopBarsCount.toFixed(1)} bars.`}</span></p>
                    <button
                      type="button"
                      aria-label="loop one bar shorter"
                      className={bigStepButton}
                      disabled={loopBarsCount <= 1.01}
                      onClick={() => changeLoopBars(-1)}
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label="loop one bar longer"
                      className={bigStepButton}
                      disabled={loopEnd >= loopEndCap() - 0.01}
                      onClick={() => changeLoopBars(1)}
                    >
                      +
                    </button>
                  </div>
                  </>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <p className="app-h2">
                  mark this {loopWhole ? "track" : "loop"} as.{" "}
                  <span className="block text-sm text-[var(--dim)]">
                    {Math.abs(markBarsExact - markBars) < 0.01
                      ? `${markBars} ${markBars === 1 ? "bar" : "bars"}`
                      : `about ${markBarsExact.toFixed(1)} bars, marked as ${markBars}`}
                    {!loopWhole &&
                    selectionWholeBars &&
                    loopStart >= beatOffset - 0.01
                      ? `, bars ${Math.max(1, selectionStartBar)}–${Math.max(1, selectionEndBar)}`
                      : ""}
                    . goes in the pad at your cursor.
                  </span>
                </p>
                <div className="app-cells app-four">
                  {(
                    ["verse", "chorus", "bridge", "instrumental"] as const
                  ).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      aria-label={`${kind}. mark this ${loopWhole ? "track" : "loop"} as one, ${markBars} bars`}
                      onClick={() => markLoopAs(kind)}
                    >
                      {kind}.
                    </button>
                  ))}
                </div>
                {markMsg && (
                  <p aria-live="polite" className="text-sm text-[var(--brick-text)]">
                    {markMsg}
                  </p>
                )}
              </div>
              <button type="button" aria-expanded={fine} className="flex min-h-11 items-center gap-3 border-t border-[var(--text)] pt-3 text-left" onClick={() => setFine(!fine)}>
                <span className="app-h2 min-w-0 flex-1">fine-tune. {!fine && <span className="block text-sm text-[var(--dim)]">zoom, snap, volume, tempo, first beat.</span>}</span>
                <svg viewBox="0 0 16 16" aria-hidden="true" className={`app-chev shrink-0 ${fine ? "app-chev-open" : ""}`}><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.75" /></svg>
              </button>
              {fine && (<>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
                <span className="text-base">zoom.</span>
                <button
                  type="button"
                  aria-label="zoom waveform out"
                  className={`${smallButton} w-10 text-base`}
                  disabled={waveZoom <= 1}
                  onClick={() => zoomWaveform(waveZoom / 1.6)}
                >
                  −
                </button>
                <span aria-live="polite" className="min-w-12 text-center tabular-nums">
                  {waveZoom < 1.05 ? "whole track." : `${waveZoom.toFixed(1)}×`}
                </span>
                <button
                  type="button"
                  aria-label="zoom waveform in"
                  className={`${smallButton} w-10 text-base`}
                  disabled={waveZoom >= 32}
                  onClick={() => zoomWaveform(waveZoom * 1.6)}
                >
                  +
                </button>
                <button
                  type="button"
                  aria-label="zoom to selection"
                  className={smallButton}
                  disabled={loopWhole || loopEnd <= loopStart}
                  onClick={zoomToSelection}
                >
                  zoom to selection.
                </button>
                <button
                  type="button"
                  aria-label="fit whole track. waveform zoom back to normal"
                  className={smallButton}
                  disabled={waveZoom <= 1 && Math.abs(waveViewStart) < 0.01}
                  onClick={resetWaveZoom}
                >
                  fit whole track.
                </button>
                {waveZoom > 1 && (
                  <label className="flex min-w-36 flex-1 items-center gap-2">
                    pan.
                    <input
                      type="range"
                      aria-label="pan waveform"
                      min={0}
                      max={1000}
                      value={Math.round(wavePan * 1000)}
                      style={{ minHeight: 0 }}
                      className="min-w-0 flex-1 accent-[var(--brick)]"
                      onChange={(e) => {
                        const frac = Number(e.target.value) / 1000;
                        setWaveViewStart(
                          frac * Math.max(0, trackDuration - viewSpan),
                        );
                      }}
                    />
                  </label>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
                <span className="text-base">snap.</span>
                <button
                  type="button"
                  aria-pressed={snapMode === "off"}
                  aria-label="off. handles land anywhere"
                  className={toggleButton(snapMode === "off")}
                  onClick={() => applySnapMode("off")}
                >
                  off.
                </button>
                <button
                  type="button"
                  aria-pressed={snapMode === "beat"}
                  aria-label="beat. handles snap to beats"
                  className={toggleButton(snapMode === "beat")}
                  onClick={() => applySnapMode("beat")}
                >
                  beat.
                </button>
                <button
                  type="button"
                  aria-pressed={snapMode === "bar"}
                  aria-label="bar. handles snap to whole bars"
                  className={toggleButton(snapMode === "bar")}
                  onClick={() => applySnapMode("bar")}
                >
                  bar.
                </button>
                <span className="text-[var(--dim)]">
                  {snapMode === "bar"
                    ? "handles land on whole bars."
                    : snapMode === "beat"
                      ? "handles land on beats. small ticks are beats."
                      : "handles land anywhere."}
                </span>
                <button
                  type="button"
                  aria-pressed={hapticsOn}
                  aria-label="buzz on bars, when a loop handle lands on a new bar"
                  className={toggleButton(hapticsOn)}
                  onClick={() => setHapticsOn((v) => !v)}
                >
                  buzz on bars {hapticsOn ? "on." : "off."}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
                <button
                  type="button"
                  aria-pressed={loopWhole}
                  aria-label="loop whole track. the instrumental, end to end"
                  className={toggleButton(loopWhole)}
                  onClick={() => setLoopWhole(true)}
                >
                  loop whole track.
                </button>
                <button
                  type="button"
                  aria-pressed={!loopWhole}
                  aria-label="loop part. of the instrumental"
                  className={toggleButton(!loopWhole)}
                  onClick={() => {
                    setLoopWhole(false);
                    const end =
                      loopEnd > loopStart
                        ? loopEnd
                        : trackDuration || loopStart + 1;
                    const [a, b] = snappedSelection(
                      loopStart,
                      end,
                      snapUnitFor(snapMode),
                    );
                    setLoopSelection(a, b);
                  }}
                >
                  loop part.
                </button>
                {!loopWhole && (
                  <>
                    <label className="flex items-center gap-1">
                      from
                      <input
                        type="number"
                        aria-label="loop start in seconds"
                        min={0}
                        max={trackDuration || undefined}
                        step={0.1}
                        value={Number(loopStart.toFixed(1))}
                        style={{ minHeight: 0 }}
                        className="w-16 border border-[var(--border)] bg-transparent px-1 py-1 tabular-nums"
                        onChange={(e) => clampLoopStart(Number(e.target.value))}
                      />
                      s
                    </label>
                    <button
                      type="button"
                      aria-label="set loop start to now"
                      className={smallButton}
                      onClick={() => clampLoopStart(snapTime(trackTime))}
                    >
                      start here.
                    </button>
                    <label className="flex items-center gap-1">
                      to
                      <input
                        type="number"
                        aria-label="loop end in seconds"
                        min={0}
                        max={trackDuration || undefined}
                        step={0.1}
                        value={Number(loopEnd.toFixed(1))}
                        style={{ minHeight: 0 }}
                        className="w-16 border border-[var(--border)] bg-transparent px-1 py-1 tabular-nums"
                        onChange={(e) => clampLoopEnd(Number(e.target.value))}
                      />
                      s
                    </label>
                    <button
                      type="button"
                      aria-label="set loop end to now"
                      className={smallButton}
                      onClick={() => clampLoopEnd(snapTime(trackTime))}
                    >
                      end here.
                    </button>
                    <span aria-live="polite" className="text-base">
                      {selectionWholeBars
                        ? `${Math.round(loopBarsCount)} ${Math.round(loopBarsCount) === 1 ? "bar" : "bars"}`
                        : `about ${loopBarsCount.toFixed(1)} bars`}
                      {selectionWholeBars && loopStart >= beatOffset - 0.01 && (
                        <span className="text-[var(--dim)]">
                          {" "}
                          · bars {Math.max(1, selectionStartBar)}–{Math.max(1, selectionEndBar)}
                        </span>
                      )}{" "}
                      <span className="text-sm text-[var(--dim)]">
                        {fmtTime(loopStart)}–{fmtTime(loopEnd)} at {tempo} bpm.
                      </span>
                    </span>
                    {snapMode === "bar" && !selectionWholeBars && (
                      <button
                        type="button"
                        aria-label="snap this loop to whole bars"
                        className={smallButton}
                        onClick={snapLoopToBars}
                      >
                        snap to bars.
                      </button>
                    )}
                  </>
                )}
                {!loopWhole && (
                  <button
                    type="button"
                    aria-label="delete this loop section. the whole track loops instead."
                    className={smallButton}
                    onClick={deleteLoopSection}
                  >
                    delete loop.
                  </button>
                )}
                <label className="ml-auto flex items-center gap-1">
                  volume
                  <input
                    type="range"
                    aria-label="instrumental volume"
                    min={0}
                    max={1}
                    step={0.05}
                    value={trackVolume}
                    style={{ minHeight: 0 }}
                    className="w-20 accent-[var(--brick)]"
                    onChange={(e) => setTrackVolume(Number(e.target.value))}
                  />
                </label>
              </div>
              <div data-at="click" className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
                <span className="text-base tabular-nums">
                  {tempo} <span className="text-[var(--dim)]">bpm.</span>
                </span>
                <button
                  type="button"
                  aria-label="tempo down"
                  className={`${smallButton} w-10`}
                  onClick={() => setTempoManual((t) => Math.max(40, t - 1))}
                >
                  −
                </button>
                <button
                  type="button"
                  aria-label="tempo up"
                  className={`${smallButton} w-10`}
                  onClick={() => setTempoManual((t) => Math.min(240, t + 1))}
                >
                  +
                </button>
                <button type="button" className={smallButton} onClick={tapTempo}>
                  tap tempo.
                </button>
                <button
                  type="button"
                  aria-pressed={trackClickOn}
                  aria-label="click over track, in time with it"
                  className={toggleButton(trackClickOn)}
                  onClick={() => setTrackClickOn((v) => !v)}
                >
                  click over track {trackClickOn ? "on." : "off."}
                </button>
                {detection && detectionDismissed && !detectionApplied && (
                  <button
                    type="button"
                    className={smallButton}
                    aria-label={`use heard tempo ${detection.bpm} bpm`}
                    onClick={() => {
                      setDetectionDismissed(false);
                      acceptDetection();
                    }}
                  >
                    use heard {detection.bpm} bpm.
                  </button>
                )}
                <button
                  type="button"
                  aria-expanded={trackDetailsOpen}
                  className={toggleButton(trackDetailsOpen)}
                  onClick={() => setTrackDetailsOpen((v) => !v)}
                >
                  {trackDetailsOpen ? "less detail." : "first beat."}
                </button>
              </div>
              {trackDetailsOpen && (
              <div data-at="first" className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
                <span>
                  first beat at {fmtTime(beatOffset)}
                  <span className="text-[var(--dim)]">
                    .{(Math.floor((beatOffset % 1) * 100)).toString().padStart(2, "0")}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label="nudge first beat earlier"
                  className={`${smallButton} w-10`}
                  onClick={() => setBeatOffset((o) => Math.max(0, o - 0.02))}
                >
                  −
                </button>
                <button
                  type="button"
                  aria-label="nudge first beat later"
                  className={`${smallButton} w-10`}
                  onClick={() =>
                    setBeatOffset((o) =>
                      trackDuration > 0
                        ? Math.min(trackDuration, o + 0.02)
                        : o + 0.02,
                    )
                  }
                >
                  +
                </button>
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => setBeatOffset(currentTrackPos())}
                >
                  first beat here.
                </button>
              </div>
              )}
              </>)}
              <div className="flex items-center gap-4 border-t border-[var(--border)] pt-2">
                <p className="min-w-0 flex-1 text-base">this file.</p>
                <button
                  type="button"
                  aria-label={
                    confirmReplaceTrack
                      ? "confirm replace instrumental. choose the new file."
                      : "replace instrumental"
                  }
                  className={`${confirmReplaceTrack ? "bg-[var(--brick)] px-3 py-2 text-sm text-[var(--on-accent)]" : smallButton} shrink-0`}
                  onClick={() => {
                    if (confirmReplaceTrack) {
                      setConfirmReplaceTrack(false);
                      fileInputRef.current?.click();
                    } else {
                      setConfirmReplaceTrack(true);
                      setConfirmRemoveTrack(false);
                    }
                  }}
                >
                  {confirmReplaceTrack ? "replace for good." : "replace."}
                </button>
                <button
                  type="button"
                  aria-label={
                    confirmRemoveTrack
                      ? "confirm remove instrumental"
                      : "remove instrumental"
                  }
                  className={`${confirmRemoveTrack ? "bg-[var(--brick)] px-3 py-2 text-sm text-[var(--on-accent)]" : smallButton} shrink-0`}
                  onClick={() => {
                    if (confirmRemoveTrack) void removeTrack();
                    else {
                      setConfirmRemoveTrack(true);
                      setConfirmReplaceTrack(false);
                    }
                  }}
                >
                  {confirmRemoveTrack ? "remove for good." : "remove."}
                </button>
              </div>
              {(confirmReplaceTrack || confirmRemoveTrack) && (
                <p aria-live="polite" className="text-sm text-[var(--brick-text)]">
                  {confirmReplaceTrack
                    ? `replacing ${trackName} drops its loop. the draft and the file go to recovery, and undo brings it back. tap replace for good to choose the new file.`
                    : `removing ${trackName} forgets its loop and deletes its kept copy from this device. a recovery copy stays in menu. drafts. tap remove for good if that is what you want.`}
                </p>
              )}
            </div>
          )}
          {trackError && (
            <p aria-live="polite" className="pt-1 text-sm text-[var(--brick-text)]">
              {trackError}
            </p>
          )}
          <div hidden={Boolean(trackUrl) && !fine} className="mt-4">
            <h2 className="mb-2 text-base">beat.</h2>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={toggleButton(beatsPerBar === 4)} onClick={() => setBeatsPerBar(4)}>
                4 beats a bar.
              </button>
              <button type="button" className={toggleButton(beatsPerBar === 3)} onClick={() => setBeatsPerBar(3)}>
                3 beats a bar.
              </button>
              {!trackUrl && (
                <button type="button" className={smallButton} onClick={tapTempo}>
                  tap tempo.
                </button>
              )}
              <button
                type="button"
                aria-pressed={clickOn}
                aria-label="click alone, when there is no track"
                className={toggleButton(clickOn)}
                onClick={() => setClickOn((v) => !v)}
              >
                click alone {clickOn ? "on." : "off."}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* the pad. first thing on the first screen, full size under
          any sheet. */}
      <div className="app-padwrap flex h-full min-h-0 min-w-0 flex-col">
      {/* the pad */}
      <main ref={padRef} onPointerDownCapture={() => (touched.current = Date.now())} onKeyDownCapture={() => (touched.current = Date.now())} onWheelCapture={() => (touched.current = Date.now())} onTouchMoveCapture={() => (touched.current = Date.now())} className={`app-pad relative min-h-0 flex-1 overflow-y-auto ${body.trim() ? "" : "app-blank"}`}>
        <div className="mx-auto w-full app-inner max-w-3xl px-2 py-2 sm:px-4">
          {title === StitchSpine.DEMO && (
            <p className="flex flex-wrap items-center gap-x-3 px-3 text-sm text-[var(--dim)]">
              this is the demo song, not yours.
              <button type="button" className="min-h-11 underline underline-offset-4" onClick={leaveDemo}>take it away.</button>
            </p>
          )}
          {Array.from({ length: displayCount }, (_, i) => {
            const value = lines[i] ?? "", margins = showSyllables && !quiet, letters = showRhymes && !quiet;
            const marker = parseMarker(value);
            const count = margins && !marker ? syllablesInLine(value) : 0;
            const lineTiming = showTimes ? lineTimings[i] ?? null : null;
            const hasTimings = showTimes && !quiet && lineTimings.some((t) => t != null);
            const lineRhyme = letters && !marker ? rhymeAnalysis.byLine.get(i) : undefined;
            const inPlayingSection =
              playing && i >= playingSection.start && i < playingSection.end;
            const inSelection =
              selectionRange != null &&
              i >= selectionRange.start.line &&
              i <= selectionRange.end.line;
            const ghosts = i === lastWritten + 1 && (v.mode === "free" || v.mode === "ending") && (
              <p key="heard" aria-hidden="true" ref={(el) => el?.scrollIntoView({ block: "nearest" })} className="app-heard whitespace-pre-wrap px-3 pb-6 pt-4">
                {(() => {
                  const heard = [...v.said.lines, v.said.now].filter(Boolean), last = heard.pop();
                  return last ? <>{heard.length > 0 && <span className="text-[var(--dim)]">{heard.join("\n") + "\n"}</span>}{last}</> : v.voiceOnly ? "" : <span className="text-[var(--dim)]">say it. it lands here.</span>;
                })()}
              </p>
            );
            return (
              <Fragment key={i}>
              {ghosts}
              <div
                data-lit={(lit != null && cue?.on === i) || undefined}
                className={`${(i === focusLine || inPlayingSection) && !inSelection && cue?.on !== i ? "app-line-on " : ""}grid items-start ${hasTimings || margins || letters ? "app-lined" : "grid-cols-[1fr]"} ${
                  marker && i > 0 ? "mt-5" : ""
                }`}
                style={
                  inSelection || cue?.on === i
                    ? cue?.on === i && lit != null ? { background: "color-mix(in srgb, var(--brick) 48%, transparent)", boxShadow: "inset 6px 0 0 var(--brick)" } : { background: "color-mix(in srgb, var(--brick) 22%, transparent)" }
                    : inPlayingSection
                      ? { background: "color-mix(in srgb, var(--brick) 13%, transparent)" }
                      : undefined
                }
              >
                <textarea
                  ref={(el) => {
                    if (el) rowRefs.current.set(i, el);
                    else rowRefs.current.delete(i);
                  }}
                  aria-label={`${marker ? `${marker.name} marker, line ${i + 1}` : `line ${i + 1}`}${lineTiming != null ? `, timed at ${fmtTime(lineTiming)}` : ""}${inSelection ? ", selected" : ""}`}
                  value={value}
                  rows={1}
                  placeholder={i === 0 ? "write here. however it comes." : undefined}
                  onChange={(e) => (setMarking(false), desk ? (typedAt.current = performance.now()) : setQuick(null), setLine(i, e.target.value.replace(/\n/g, " ")))}
                  onKeyDown={(e) => onLineKeyDown(i, e)}
                  onBeforeInput={onLineBeforeInput}
                  onPaste={(e) => onLinePaste(i, e)}
                  onPointerDown={(e) => onLinePointerDown(i, e)}
                  onPointerEnter={(e) => onLinePointerEnter(i, e)}
                  onClick={() => (v.setAsk(false), onLineClick(i))}
                  tabIndex={i > writeEnd ? -1 : undefined}
                  onFocus={() => { if (i > writeEnd && !selectMode) return rowRefs.current.get(writeEnd)?.focus(); caretRef.current = i; setFocusLine(i); followWord(); }}
                  onSelect={followWord}
                  className={`pad-line w-full resize-none overflow-hidden bg-transparent px-3 outline-none placeholder:text-[var(--dim)] ${selectMode ? "cursor-pointer" : ""} ${
                    marker
                      ? "pad-marker font-medium tracking-wide text-[var(--brick-text)]"
                      : "text-[var(--text)]"
                  }`}
                />
                {(margins || letters || hasTimings) && (
                  <span
                    data-margin=""
                    data-far={i < focusSection.start || i >= focusSection.end ? "" : undefined}
                    aria-hidden="true"
                    title={
                      [
                        lineTiming != null ? `timed at ${fmtTime(lineTiming)}` : "",
                        count ? `${count} syllables` : "",
                        lineRhyme
                          ? lineRhyme.familySize > 1
                            ? lineRhyme.slant
                              ? `near rhyme, scheme ${lineRhyme.letter}`
                              : `rhymes, scheme ${lineRhyme.letter}`
                            : `scheme ${lineRhyme.letter}, no rhyme yet`
                          : "",
                      ]
                        .filter(Boolean)
                        .join(". ") || undefined
                    }
                    className="app-by tabular-nums"
                  >
                    {hasTimings && (
                      <span className="app-by-time">
                        {lineTiming != null ? fmtTime(lineTiming) : ""}
                      </span>
                    )}
                    {margins && (
                      <span className="app-by-count">{count > 0 ? count : ""}</span>
                    )}
                    {lineRhyme && (
                      <span
                        className={
                          lineRhyme.familySize > 1
                            ? "app-by-letter font-medium text-[var(--brick-text)]"
                            : "app-by-letter"
                        }
                      >
                        {lineRhyme.letter}
                      </span>
                    )}
                  </span>
                )}
              </div>
              {i === lastWritten && allRow && allInPad && <div className="app-all app-all-in">{allRow}</div>}
              </Fragment>
            );
          })}
        </div>
      </main>


      {/* cut, copy and paste across lines. Up only while selecting
          or just after a multi-line edit, so the pad keeps its
          height the rest of the time. */}
      {(selectMode || padSelection || padMsg) && (
        <section
          aria-label="selected lines"
          className="app-selectbar shrink-0 bg-[var(--bg)]"
        >
          <div className="mx-auto flex w-full app-inner max-w-3xl flex-wrap items-center gap-2 px-3 py-2 sm:px-4">
            <p aria-live="polite" className={`min-w-0 text-sm sm:flex-1 sm:basis-auto ${selectMode || padSelection ? "basis-full" : "flex-1"}`}>
              {padMsg ||
                (selectMode
                  ? "tap the first line, then the last line."
                  : "")}
            </p>
            {/* after an edit there is only undo. the rest is for when lines are picked */}
            {(selectMode || padSelection) && <>
            <button
              type="button"
              aria-label="cut the selected lines"
              disabled={!padSelection}
              className={`${smallButton} disabled:opacity-35`}
              onClick={() => void cutPadSelectionToClipboard()}
            >
              cut.
            </button>
            <button
              type="button"
              aria-label="copy the selected lines"
              disabled={!padSelection}
              className={`${smallButton} disabled:opacity-35`}
              onClick={() => void copyPadSelection()}
            >
              copy.
            </button>
            <button
              type="button"
              aria-label={
                padSelection
                  ? "paste over the selected lines"
                  : "paste at the cursor"
              }
              className={smallButton}
              onClick={() => void pasteFromPadClipboard()}
            >
              paste.
            </button>
            <button
              type="button"
              aria-label="send the selected lines to another draft"
              disabled={!padSelection}
              className={`${smallButton} disabled:opacity-35`}
              onClick={() => {
                if (!padSelection) return;
                const { start, end } = normalizeSelection(lines, padSelection);
                openPart({ start: start.line, end: end.line + 1 });
              }}
            >
              send.
            </button>
            </>}
            {padUndo && (
              <button
                type="button"
                aria-label={`undo. ${padUndo.label}.`}
                className={smallButton}
                onClick={undoPadEdit}
              >
                undo.
              </button>
            )}
            <button
              type="button"
              aria-label="done selecting lines"
              className="shrink-0 px-2 py-1 text-sm text-[var(--dim)]"
              onClick={() => {
                setSelectMode(false);
                clearPadSelection();
                setPadMsg("");
              }}
            >
              done.
            </button>
          </div>
        </section>
      )}

      {/* rhyme. help, over the insert row: this section's scheme
          and syllable pattern, this line picked apart, and words
          that rhyme with its ending for the tricky ones. */}
      {rhymeOpen && rhymeHelp && !quiet && (
        <section
          aria-label="rhyme and syllable help"
          className="app-rhyme max-h-[52dvh] min-h-0 shrink overflow-y-auto"
        >
          <div className="mx-auto flex w-full app-inner max-w-3xl flex-col gap-2 px-3 py-2 sm:px-4">
            <div className="sticky top-0 z-10 flex items-center gap-2 bg-[var(--bg)]">
              {rhymeFrom && <button type="button" aria-label="back. to the rhymes" className="min-h-11 shrink-0 pr-1 text-sm underline underline-offset-4" onClick={rhymeBack}>back.</button>}
              <h2 className="text-base">rhyme.</h2>
              <p aria-live="polite" className="min-w-0 flex-1 truncate text-sm text-[var(--dim)]">
                {focusSectionRhyme && focusSectionRhyme.scheme
                  ? `${sectionLabel(focusSection, sections.length)}. ${focusSectionRhyme.scheme}. syllables ${focusSectionRhyme.syllablePattern.join(" · ")}.`
                  : "write a line and its scheme lands here."}
              </p>
              <button
                type="button"
                aria-label="close rhyme help"
                className="min-h-11 shrink-0 px-2 text-sm underline underline-offset-4"
                onClick={() => setRhymeOpen(false)}
              >
                close.
              </button>
            </div>

            {sections.length > 1 && (
              <div className="flex flex-wrap gap-1.5" aria-label="every section's rhyme scheme">
                {sections.map((section, index) => {
                  const info = rhymeAnalysis.sections[index];
                  if (!info || !info.scheme) return null;
                  return (
                    <button
                      key={index}
                      type="button"
                      aria-label={`go to ${sectionLabel(section, sections.length)}. scheme ${info.scheme}. syllables ${info.syllablePattern.join(", ")}.`}
                      aria-current={index === focusSectionIndex ? "true" : undefined}
                      className={`min-h-9 px-3 py-1 text-sm ${
                        index === focusSectionIndex
                          ? "bg-[var(--text)] text-[var(--bg)]"
                          : "bg-[var(--soft)] text-[var(--text)]"
                      }`}
                      onClick={() => {
                        const target = info.lineIndexes[0] ?? section.start;
                        setFocusLine(target);
                        window.setTimeout(() => scrollLineIntoPad(target, "center"), 30);
                      }}
                    >
                      {sectionLabel(section, sections.length)}. {info.scheme}
                    </button>
                  );
                })}
              </div>
            )}

            <p aria-live="polite" className="text-sm">
              {focusMarker
                ? `line ${focusLine + 1} is the ${focusMarker.name} marker. tap a lyric line to pick it apart.`
                : focusLineRhyme
                  ? [
                      `line ${focusLine + 1}. ends '${focusLineRhyme.endWord}'. ${focusLineRhyme.syllables} ${focusLineRhyme.syllables === 1 ? "syllable" : "syllables"}.`,
                      focusLineRhyme.rhymesWith.length > 0
                        ? `${
                            focusLineRhyme.slant ||
                            focusLineRhyme.rhymesWith.some(
                              (m) => rhymeAnalysis.byLine.get(m)?.slant,
                            )
                              ? "rhymes or near-rhymes"
                              : "rhymes"
                          } with ${focusLineRhyme.rhymesWith.map((m) => `line ${m + 1}`).join(", ")}.`
                        : "no rhyme in this section yet.",
                      focusLineRhyme.sameEndWordAs.length > 0
                        ? `same end word as ${focusLineRhyme.sameEndWordAs.map((m) => `line ${m + 1}`).join(", ")}.`
                        : "",
                      focusInternalRhymes.length > 0
                        ? `inside the line: ${focusInternalRhymes.map((g) => g.join(" / ")).join(". ")}.`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" ")
                  : `line ${focusLine + 1} is blank. end it with a tricky word and rhyme. helps.`}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <label className="text-sm text-[var(--dim)]" htmlFor="rhyme-word-box">
                rhyme with
              </label>
              <input
                id="rhyme-word-box"
                aria-label="word to find rhymes for"
                value={rhymeWord}
                placeholder="a tricky word."
                autoCapitalize="none"
                autoCorrect="off"
                onChange={(e) => setRhymeTarget(e.target.value.toLowerCase())}
                className="min-w-0 flex-1 border border-[var(--border)] bg-transparent px-3 py-2 text-lg outline-none placeholder:text-[var(--dim)]"
              />
              {rhymeTarget !== null && focusEndWord && (
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => setRhymeTarget(null)}
                >
                  use end word.
                </button>
              )}
            </div>
            <Suggest word={rhymeWord} put={putRhymeWord} />
            {showGrid && focusSectionRhyme && (
              <RhymeGrid
                rows={focusSectionRhyme.lineIndexes.map((index) => ({ index, text: lines[index] ?? "", rhyme: rhymeAnalysis.byLine.get(index) }))}
                at={focusLine}
                go={(target) => {
                  setFocusLine(target);
                  window.setTimeout(() => scrollLineIntoPad(target, "center"), 30);
                }}
              />
            )}
            <RhymeSwitches list={rhymeSwitches} />
            <Fold name="what the letters mean.">
              capital letter rhymes. small letter is a near rhyme. syllables are
              counted from the spelling, so about. the dictionary has american
              sounds. your ear wins.{" "}
              <a href="/draft/rhymes-licence.txt" target="_blank" rel="noreferrer" className="underline underline-offset-4">
                whose dictionary it is.
              </a>
            </Fold>
          </div>
        </section>
      )}

      {sheet === "voice" && v.mode !== "free" && !v.pend && !quick && !marking && !(rhymeOpen && rhymeHelp) && (
        <VoiceSheet v={v} env={voiceEnv} blank={!body.trim()} addBeat={() => startBeatRef.current?.click()} write={goWrite} finish={() => setSheet("finish")} go={(i) => { const s = sections[i]; if (!s) return; const at = Math.min(s.markerLine != null ? s.start + 1 : s.start, Math.max(s.start, s.end - 1)); setFocusLine(at); window.setTimeout(() => scrollLineIntoPad(s.start, "nearest"), 30); }} />
      )}

      {quick && padUp && !quiet && !listening && !rhymeOpen && (
        <QuickRhyme word={quick.word} parts={quick.parts?.map((x) => x.word)} whole={quick.swap && !quick.parts && /\s/.test(quick.word)} swap={quick.swap} put={putQuick} close={() => setQuick(null)} more={() => (setRhymeTarget(cleanWord(quick.word.split(/\s+/).pop() ?? "")), setRhymeFrom(quick), setQuick(null), openRhyme(), setRhymeFrom(quick))} />
      )}

      <FreestyleBar v={v} onPad={onPad} />

      {/* the tempo, from the number on a blank pad */}
      {tempoOpen && onPad && !quiet && !listening && !marking && !quick && !rhymeOpen && (
        <section aria-label="tempo" className="app-away app-tempo shrink-0 bg-[var(--bg)]">
          <div className="mx-auto flex w-full app-inner max-w-3xl items-center gap-2 px-3 py-2 sm:px-4">
            <button type="button" aria-label="tempo down" className={`${smallButton} min-h-11 w-11`} onClick={() => setTempoManual((t) => Math.max(40, t - 1))}>−</button>
            <p aria-live="polite" className="shrink-0 text-base tabular-nums">{tempo} bpm.</p>
            <button type="button" aria-label="tempo up" className={`${smallButton} min-h-11 w-11`} onClick={() => setTempoManual((t) => Math.min(240, t + 1))}>+</button>
            <button type="button" className={`${smallButton} min-h-11 min-w-0 flex-1`} onClick={tapTempo}>tap tempo.</button>
            <button type="button" aria-label="done. with the tempo" className="min-h-11 shrink-0 px-2 text-sm underline underline-offset-4" onClick={() => setTempoOpen(false)}>done.</button>
          </div>
        </section>
      )}

      {/* mark the parts, where the words are */}
      {marking && padUp && !quiet && !listening && (
        <section aria-label="add a part" className="app-markbar shrink-0 bg-[var(--bg)]">
          <div className="mx-auto flex w-full app-inner max-w-3xl flex-col gap-2 px-3 py-2 sm:px-4">
            <div className="app-cells app-cells-two">
            {(["verse", "chorus", "bridge", "instrumental"] as const).map((k) => (
              <button key={k} type="button" aria-label={`${k}. mark it ${markText ? (markAbove ? "over" : "under") + " this line" : "here"}`} onMouseDown={(e) => e.preventDefault()} onClick={() => (insertMarker(k, undefined, markAbove), setMarking(false))}>{k}.</button>
            ))}
            </div>
            <div className="app-markside flex items-center gap-2">
              <p aria-live="polite" className="min-w-0 flex-1 truncate text-sm text-[var(--dim)]">{markText ? <>{markAbove ? "over" : "under"} "{markText}"</> : "goes in where you are."}</p>
              {markText && <button type="button" className="min-h-11 shrink-0 px-2 underline underline-offset-4" onMouseDown={(e) => e.preventDefault()} onClick={() => setMarkSide({ line: focusLine, above: !markAbove })}>{markAbove ? "put it under." : "put it over."}</button>}
              <button type="button" aria-label="done. adding parts" className="min-h-11 shrink-0 px-2 underline underline-offset-4" onClick={() => setMarking(false)}>done.</button>
            </div>
          </div>
        </section>
      )}

      {/* insert a section */}
      <div hidden={freeUp || quiet || !onPad || (!desk && v.ask) || marking || Boolean(quick) || !focusMarker || (rhymeOpen && rhymeHelp)} className="app-insert shrink-0 border-t border-[var(--border)]">
        <div className="mx-auto flex w-full app-inner max-w-3xl flex-col gap-2 px-3 py-2 sm:px-4">
          {focusMarker && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate text-[var(--brick-text)]">
                {focusMarker.name}. bars.
              </span>
              <button
                type="button"
                aria-label={`one bar fewer for ${focusMarker.name}`}
                disabled={sectionDuration(focusSection, loopBars) <= 1}
                className={`${smallButton} w-10 disabled:opacity-35`}
                onClick={() => {
                  setMarkerBars(focusLine, sectionDuration(focusSection, loopBars) - 1);
                  tick(15, true);
                }}
              >
                −
              </button>
              <span className="w-8 text-center tabular-nums">
                {sectionDuration(focusSection, loopBars)}
              </span>
              <button
                type="button"
                aria-label={`one bar more for ${focusMarker.name}`}
                disabled={sectionDuration(focusSection, loopBars) >= 128}
                className={`${smallButton} w-10 disabled:opacity-35`}
                onClick={() => {
                  setMarkerBars(focusLine, sectionDuration(focusSection, loopBars) + 1);
                  tick(15, true);
                }}
              >
                +
              </button>
              {confirmDeleteSection !== focusLine ? (
                <button
                  type="button"
                  aria-label={`delete section. the ${focusMarker.name} marker`}
                  className={smallButton}
                  onClick={() => setConfirmDeleteSection(focusLine)}
                >
                  delete section.
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    aria-label={`delete the ${focusMarker.name} marker only, keep its lines`}
                    className="bg-[var(--brick)] px-3 py-2 text-sm text-[var(--on-accent)]"
                    onClick={() => deleteSection("marker")}
                  >
                    marker only.
                  </button>
                  <button
                    type="button"
                    aria-label={`delete the whole ${focusMarker.name} section and its ${focusSection.end - focusSection.start} lines`}
                    className="bg-[var(--brick)] px-3 py-2 text-sm text-[var(--on-accent)]"
                    onClick={() => deleteSection("section")}
                  >
                    section + {focusSection.end - focusSection.start}{" "}
                    {focusSection.end - focusSection.start === 1 ? "line" : "lines"}.
                  </button>
                  <button
                    type="button"
                    aria-label="keep the section"
                    className="px-2 py-1 text-sm text-[var(--dim)]"
                    onClick={() => setConfirmDeleteSection(null)}
                  >
                    keep it.
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      </div>

      {sheet === "finish" && (
        <FinishSheet
          v={v}
          env={voiceEnv}
          goTo={goTo}
          words={linesFromBody(body).filter((l) => l.trim() && !parseMarker(l)).length}
          pack={{ ready: packReady, busy: packBusy || !packReady, say: packMsg, share: () => shareSongPack(), download: () => void downloadSongPack() }}
          gig={gigIt}
          timed={toTime.filter((l) => l.t != null).length}
          goTime={() => openPage("timing")}
          tryDemo={() => (setSheet("write"), void tryDemo())}
          goVoice={() => setSheet("voice")}
          goPad={goWrite}
        />
      )}

      {/* drafts sheet: saved drafts, the one import, take it with
          you, pad settings, and the merge pack demoted at the end. */}
      {sheet === "drafts" && (
        <section key={page} aria-label={PAGES[page].slice(0, -1)} className="app-drafts app-sheet app-sheet-open">
          <div className="mx-auto flex w-full app-inner max-w-3xl flex-col gap-5 px-4 pb-4">
            {!desk && <button type="button" className="app-back -mb-3 min-h-11 self-start text-sm underline underline-offset-4" onClick={() => setSheet("menu")}>back to menu.</button>}
            {page === "timing" && (
              <TimeWords
                lines={toTime}
                next={timing ?? Math.max(0, toTime.findIndex((l) => l.t == null) < 0 ? toTime.length : toTime.findIndex((l) => l.t == null))}
                on={timing != null}
                going={playing}
                beats={beatsPerBar}
                beat={beatNow}
                why={!toTime.length ? "no words" : !trackUrl ? "no beat" : !trackDuration ? "loading" : !loopWhole && loopEnd > loopStart ? "loop" : ((b) => b.kind === "track" && b.wrap)(v.plan().beat) ? "short" : ""}
                say={timeSay}
                tap={timeTap}
                top={() => timeFrom(0)}
                stop={() => timeStop()}
                mark={timeMark}
                pick={timePick}
                undo={canUnTime ? timeUndo : null}
                clear={timesOff}
                shown={showTimes}
                show={() => setShowTimes((x) => !x)}
                goPad={goWrite}
                addBeat={() => startBeatRef.current?.click()}
                whole={() => { stopLoop(); setLoopWhole(true); }}
              />
            )}
            {page === "sections" && (
              <div className="flex flex-col gap-3">
                <h2>sections.</h2>
                <p className="text-sm text-[var(--dim)]">goes in at line {focusLine + 1}, where you were writing.</p>
          <div className="app-cells app-cells-two">
            <button
              type="button"
              aria-label="+ verse. put in a marker"
              onClick={() => (insertMarker("verse"), toWords())}
            >
              + verse.
            </button>
            <button
              type="button"
              aria-label="+ chorus. put in a marker"
              onClick={() => (insertMarker("chorus"), toWords())}
            >
              + chorus.
            </button>
            <button
              type="button"
              aria-label="+ bridge. put in a marker"
              onClick={() => (insertMarker("bridge"), toWords())}
            >
              + bridge.
            </button>
            <button
              type="button"
              aria-label="+ instrumental. put in a marker"
              onClick={() => (insertMarker("instrumental"), toWords())}
            >
              + instrumental.
            </button>
          </div>
                {sections.some((x) => x.markerLine != null) && (
                  <ul className="app-list flex flex-col">
                    {sections.filter((x) => x.markerLine != null).map((x) => (
                      <li key={x.markerLine}>
                        <button type="button" aria-label={`${sectionLabel(x, sections.length)}. go to it, to change its bars or take it out`} className="flex min-h-[60px] w-full items-center gap-3 text-left" onClick={() => (setFocusLine(x.markerLine ?? 0), toWords(), window.setTimeout(() => scrollLineIntoPad(x.markerLine ?? 0, "center"), 60))}>
                          <span className="app-h min-w-0 flex-1">{sectionLabel(x, sections.length)}.</span>
                          <span className="shrink-0 text-sm text-[var(--dim)]">{sectionDuration(x, loopBars)} {sectionDuration(x, loopBars) === 1 ? "bar" : "bars"}.</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {sections.some((x) => x.markerLine != null) && <p className="text-sm text-[var(--dim)]">tap one to go to it, change its bars or delete it.</p>}
                <button type="button" aria-label="select lines. to cut, copy or paste over" className="app-out" onClick={() => { setSelectMode(true); clearPadSelection(); setPadMsg("tap the first line, then the last line."); toWords(); }}>select lines.</button>
                <p className="-mt-1 text-sm text-[var(--dim)]">cut, copy or move them.</p>
              </div>
            )}
            {page === "part" && partAt && (() => {
              const whole = sections.filter((x) => lines.slice(x.start, x.end).some((l) => l.trim()));
              const at = (x: { start: number; end: number }) => x.start === partAt.start && x.end === partAt.end;
              const called = (x: (typeof sections)[number]) => {
                const name = sectionLabel(x, sections.length), like = whole.filter((y) => sectionLabel(y, sections.length) === name);
                return like.length > 1 ? `${name} ${like.indexOf(x) + 1}.` : `${name}.`;
              };
              const kept = v.takes.some((t) => !t.gone), others = drafts.filter((d) => d.id !== activeId).sort((a, b) => Number(sameBeat(b)) - Number(sameBeat(a)));
              const first = lines.slice(partAt.start, partAt.end).find((l) => l.trim() && !parseMarker(l)) ?? "";
              const row = (key: string, name: string, about: string, to: Draft | "new") => (
                <li key={key} className="flex items-center gap-2 border-b border-[var(--border)] py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base">{name}</span>
                    {about && <span className="block text-sm text-[var(--dim)]">{about}</span>}
                  </span>
                  {!kept && <button type="button" disabled={partBusy} aria-label={`move it to ${name}`} className="min-h-11 shrink-0 bg-[var(--text)] px-3 text-[var(--bg)]" onClick={() => void sendPart(to, true)}>move.</button>}
                  <button type="button" disabled={partBusy} aria-label={`copy it to ${name}`} className="min-h-11 shrink-0 bg-[var(--soft)] px-3" onClick={() => void sendPart(to, false)}>copy.</button>
                </li>
              );
              return (
                <div className="app-part flex flex-col gap-3">
                  <h2>move a part.</h2>
                  <div role="group" aria-label="which part to move" className="flex flex-wrap gap-2">
                    {!whole.some(at) && <button type="button" aria-pressed className={`${toggleButton(true)} min-h-11`}>{partAt.end - partAt.start} {partAt.end - partAt.start === 1 ? "line" : "lines"} you picked.</button>}
                    {whole.map((x) => (
                      <button key={x.start} type="button" aria-pressed={at(x)} className={`${toggleButton(at(x))} min-h-11`} onClick={() => setPartAt({ start: x.start, end: x.end })}>{called(x)}</button>
                    ))}
                  </div>
                  <p className="truncate text-sm text-[var(--dim)]">{first || "no words in it yet."}</p>
                  <p className="text-base">where to? it goes on the end.</p>
                  {partMsg && <p role="alert" className="text-sm text-[var(--brick-text)]">{partMsg}</p>}
                  <ul className="flex flex-col">
                    {row("new", trackName ? "a new draft on this beat." : "a new draft.", "", "new")}
                    {others.map((d) => row(String(d.id), nameOf(d), sameBeat(d) ? "same beat." : d.trackName, d))}
                  </ul>
                  {kept && <Note>this song has recordings timed to its parts, so it gives a copy, and takes of that part go with it. to take the part out here, use delete section. after.</Note>}
                </div>
              );
            })()}
            {page === "drafts" && (
            <div>
              <h2>
                drafts.{" "}
                <span className="block text-sm text-[var(--dim)]">{draftsQuery.data ? `${draftsQuery.data.total} saved, all shown.` : ""}</span>
              </h2>
              <div className="my-3 flex flex-col gap-3">
                <button type="button" className="app-main bg-[var(--text)] text-[var(--bg)]" onClick={newBlank}>new draft.</button>
                {trackUrl && <button type="button" disabled={partBusy} className="app-out" onClick={() => void anotherOnBeat()}>another draft on this beat.</button>}
              </div>
              {partMsg && <p role="alert" className="mb-2 text-sm text-[var(--brick-text)]">{partMsg}</p>}
              {drafts.length === 0 ? (
                <p className="text-sm text-[var(--dim)]">nothing saved yet. start writing and it saves itself.</p>
              ) : (
                <ul className="app-list flex flex-col">
                  {drafts.map((draft) => {
                    const label =
                      draft.title.trim() ||
                      draft.body.split("\n").find((l) => l.trim())?.trim() ||
                      "untitled.";
                    const when = new Date(draft.updatedAt).toLocaleString("en-GB", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    });
                    return (
                      <li
                        key={draft.id}
                        className="flex items-center gap-2"
                      >
                        <button
                          type="button"
                          aria-label={`${label}. open this draft`}
                          className="min-w-0 flex-1 py-3 text-left"
                          onClick={() => openDraft(draft)}
                        >
                          <span className={`app-h block truncate ${draft.id === activeId ? "text-[var(--brick-text)]" : ""}`}>
                            {label}
                          </span>{" "}
                          <span className="block text-sm text-[var(--dim)]">{draft.id !== activeId && sameBeat(draft) ? "same beat. " : ""}{when}.</span>
                        </button>
                        {confirmDeleteId === draft.id ? (
                          <>
                            <button
                              type="button"
                              aria-label={`confirm delete ${label}`}
                              className="shrink-0 bg-[var(--text)] px-3 py-2 text-sm text-[var(--bg)]"
                              onClick={() => deleteDraftWithRecovery(draft)}
                            >
                              delete for good.
                            </button>
                            <button
                              type="button"
                              className={`${smallButton} shrink-0`}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              keep.
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            aria-label={`delete draft ${label}`}
                            className="min-h-11 shrink-0 pl-2 text-sm text-[var(--dim)]"
                            onClick={() => setConfirmDeleteId(draft.id)}
                          >
                            delete.
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            )}

            {page === "drafts" && recovery.length > 0 && (
              <div className="flex flex-col gap-2">
                <h2>recovery.</h2>
                <p className="text-sm text-[var(--dim)]">
                  copies kept on this device when a draft was deleted, the pad
                  was cleared, or words or the instrumental were replaced. the
                  newest five stay here until you put one back or discard it.
                </p>
                <ul className="flex flex-col">
                  {recovery.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] py-2"
                    >
                      <p className="min-w-0 flex-1 text-sm">
                        {entry.label}{" "}
                        <span className="text-[var(--dim)]">
                          {linesFromBody(entry.pad.body).filter((l) => l.trim()).length}{" "}
                          lines
                          {entry.pad.trackName ? `, ${entry.pad.trackName}` : ""},{" "}
                          {new Date(entry.at).toLocaleString("en-GB", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          .
                        </span>
                      </p>
                      <button
                        type="button"
                        aria-label={`restore ${entry.label} as a new draft`}
                        className={smallButton}
                        onClick={() => restoreRecovery(entry, "new")}
                      >
                        restore as new draft.
                      </button>
                      <button
                        type="button"
                        aria-label={confirmDrop === entry.id ? `discard for good. recovery copy ${entry.label}` : `discard recovery copy ${entry.label}`}
                        className="px-2 py-2 text-sm text-[var(--dim)]"
                        onClick={() => (confirmDrop === entry.id ? (setConfirmDrop(null), dropRecovery(entry.id)) : setConfirmDrop(entry.id))}
                      >
                        {confirmDrop === entry.id ? "discard for good." : "discard."}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {page === "pack" && (
            <div className="flex flex-col gap-3">
              <h2>song pack.</h2>
              <p className="text-sm text-[var(--dim)]">
                the whole song in one file, for dep., take. or ident., and your backup.
              </p>
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  aria-label="share song pack. one file with words, sections, tempo, timings and the instrumental if included. save it to files from the share sheet."
                  className="app-main bg-[var(--text)] text-[var(--bg)]"
                  onClick={() => shareSongPack()}
                >
                  {packBusy ? "building pack." : "share song pack."}
                </button>
                <button
                  type="button"
                  aria-label="download pack. the song pack as a file"
                  className="app-out disabled:opacity-40"
                  onClick={() => void downloadSongPack()}
                >
                  download pack.
                </button>
              </div>
              {trackName && !trackUrl && (
                <p className="text-sm text-[var(--brick-text)]">
                  the pack will name {trackName} only. add the file in menu. beat.
                  first if it should travel inside the pack.
                </p>
              )}
              {trackName && trackUrl && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={packIncludeAudio && trackFileSize <= PACK_AUDIO_CAP}
                    disabled={trackFileSize > PACK_AUDIO_CAP}
                    onChange={(e) => setPackIncludeAudio(e.target.checked)}
                    className="h-5 w-5 shrink-0 accent-[var(--brick)]"
                  />
                  <span>
                    put the instrumental inside the pack.
                    {trackFileSize > PACK_AUDIO_CAP
                      ? " this one is over 20 mb, so the pack names it instead. carry the audio file separately."
                      : " bigger file, but the song arrives whole."}
                  </span>
                </label>
              )}
              <h3 className="app-h2 border-t border-[var(--text)] pt-3">what goes in it.</h3>
              <p aria-live="polite" className="text-base">
                {title.trim() || "untitled."} {linesFromBody(body).filter((l) => l.trim()).length}{" "}
                lines.{" "}
                {sections.filter((s) => s.name).length > 0
                  ? `${sections.filter((s) => s.name).map((s) => s.name).join(", ")}. `
                  : ""}
                {beatLine} {packTimings().length} timed {packTimings().length === 1 ? "line" : "lines"}.
                {trackName
                  ? ` instrumental: ${trackName}${trackFileSize ? `, ${(trackFileSize / 1_000_000).toFixed(1)} mb` : trackUrl ? "" : ", named only, file not on this device"}.`
                  : " no instrumental added."}{" "}
                <span className="text-[var(--dim)]">
                  {body.trim() || trackName
                    ? packReady
                      ? "pack built and ready to share."
                      : "building the pack."
                    : ""}
                </span>
              </p>
              <input
                ref={packFileRef}
                type="file"
                accept=".json,.songpack,application/json"
                aria-label="choose a song pack file from dep, take or ident"
                className="hidden"
                onChange={(e) => {
                  void pickPackFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                aria-label="open a song pack file. you preview it before anything lands in draft."
                className="app-out"
                onClick={() => packFileRef.current?.click()}
              >
                open a song pack.
              </button>
              {packPreview && (
                <div className="flex flex-col gap-2 border border-[var(--border)] p-3">
                  <p className="text-base">
                    {packPreview.title || "untitled."}{" "}
                    <span className="text-sm text-[var(--dim)]">
                      from {packPreview.fileName}
                      {packPreview.exportedFrom ? `, made in ${packPreview.exportedFrom}` : ""}
                      {packPreview.exportedAt
                        ? `, ${new Date(packPreview.exportedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
                        : ""}
                      .
                    </span>
                  </p>
                  <p className="text-sm">
                    {linesFromBody(packPreview.body).filter((l) => l.trim()).length} lines.
                    {packPreview.sections.filter((s) => s.name).length > 0
                      ? ` ${packPreview.sections.filter((s) => s.name).map((s) => (s.bars ? `${s.name} ${s.bars} bars` : s.name)).join(", ")}.`
                      : ""}
                    {packPreview.beatName
                      ? ` beat: ${beatHeader(packPreview.beatName, packPreview.tempo ?? tempo)}`
                      : packPreview.tempo != null
                        ? ` ${packPreview.tempo} bpm.`
                        : ""}
                    {packPreview.timingsCount > 0
                      ? ` ${packPreview.timingsCount} timed ${packPreview.timingsCount === 1 ? "line" : "lines"}, shown in the pad margin and kept when you export again.`
                      : ""}
                    {packPreview.voices > 0 ? ` ${packPreview.voices} voice ${packPreview.voices === 1 ? "take" : "takes"}.` : ""}
                    {packPreview.audioName
                      ? ` instrumental: ${packPreview.audioName}${packPreview.audioDuration ? `, ${fmtTime(packPreview.audioDuration)}` : ""}${packPreview.audioEmbedded ? ", inside the pack" : ", named only"}.`
                      : ""}
                  </p>
                  <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap border border-[var(--border)] p-2 font-sans text-sm leading-relaxed">
                    {packPreview.body
                      .split("\n")
                      .slice(0, 12)
                      .map((line, i) => {
                        const at = packPreview.lineTimings[i];
                        return at != null ? `[${fmtTime(at)}] ${line}` : line;
                      })
                      .join("\n") || "(no words in this pack.)"}
                  </pre>
                  {packPreview.missing.map((note) => (
                    <p key={note} className="text-sm text-[var(--brick-text)]">
                      {note}
                    </p>
                  ))}
                  {packPreview.guest && body.trim() !== "" && (
                    <div className="flex flex-col gap-2 border border-[var(--text)] p-3">
                      <p className="text-base">
                        a guest part: {packPreview.guest.name}
                        {packPreview.guest.song ? ` for ${packPreview.guest.song}` : ""}.
                      </p>
                      <label className="flex flex-wrap items-center gap-2 text-sm">
                        where does it go?
                        <select aria-label="where the guest part goes" value={guestTo} onChange={(e) => { setGuestTo(e.target.value); setGuestSure(false); }} className="min-h-11 min-w-0 flex-1 border border-[var(--border)] bg-transparent px-2 text-base">
                          {v.plan().marked && v.plan().parts.map((x) => <option key={x.key} value={x.key}>in {x.name}.</option>)}
                          <option value="end">at the end, as a new part.</option>
                        </select>
                      </label>
                      {guestWas.length > 0 && (
                        <p className="whitespace-pre-wrap text-sm">
                          <span className="text-[var(--brick-text)]">{guestSure ? "tap again to swap these out. a copy goes to recovery." : "there now:"}</span>
                          {"\n" + guestWas.join("\n")}
                        </p>
                      )}
                      <button type="button" className="bg-[var(--text)] px-3 py-3 text-base text-[var(--bg)]" onClick={mergeGuest}>
                        {guestWas.length > 0 ? (guestSure ? "swap them." : "put the guest part here.") : "add it to this draft."}
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-3">
                    <button
                      type="button"
                      aria-label="open this pack as a new draft"
                      className="bg-[var(--text)] px-3 py-3 text-base text-[var(--bg)]"
                      onClick={() => applySongPack("new")}
                    >
                      open as new draft.
                    </button>
                    <button
                      type="button"
                      aria-label="replace this draft with this pack"
                      className={`px-3 py-3 text-base ${
                        packConfirmReplace
                          ? "bg-[var(--brick)] text-[var(--on-accent)]"
                          : "bg-[var(--soft)] text-[var(--text)]"
                      }`}
                      onClick={() => applySongPack("replace")}
                    >
                      {packConfirmReplace ? "replace for good." : "replace this draft."}
                    </button>
                    <button
                      type="button"
                      aria-label="cancel opening this pack"
                      className="bg-[var(--soft)] px-3 py-3 text-base text-[var(--text)]"
                      onClick={() => {
                        setPackPreview(null);
                        setPackConfirmReplace(false);
                        setPackMsg("pack closed. nothing changed.");
                      }}
                    >
                      keep writing.
                    </button>
                  </div>
                </div>
              )}
              {packMsg && (
                <p aria-live="polite" className="text-sm text-[var(--brick-text)]">
                  {packMsg}
                </p>
              )}
            </div>

            )}

            {page === "guest" && (
            <div className="flex flex-col gap-2">
              <h2>guest verse.</h2>
              <p className="text-sm text-[var(--dim)]">
                give another writer one part. they write it or say it in draft. and
                send it back. you look before anything goes in.
              </p>
              {v.plan().marked ? (
                <>
                  <label className="flex flex-wrap items-center gap-2 text-sm">
                    which part?
                    <select aria-label="which part the guest gets" value={guestKey} onChange={(e) => { setGuestPart(e.target.value); setGuestFile(null); setGuestSay(""); }} className="min-h-11 min-w-0 flex-1 border border-[var(--border)] bg-transparent px-2 text-base">
                      {v.plan().parts.map((x) => <option key={x.key} value={x.key}>{x.name}. {x.bars} bars.</option>)}
                    </select>
                  </label>
                  {!guestFile ? (
                    <button type="button" className="app-main bg-[var(--text)] text-[var(--bg)]" onClick={() => void makeGuest()}>make the guest file.</button>
                  ) : (
                    <button type="button" className="app-main bg-[var(--text)] text-[var(--bg)]" onClick={() => void StitchSpine.send(guestFile).then((x) => setGuestSay(x.say))}>send {guestFile.name}.</button>
                  )}
                </>
              ) : (
                <p className="text-sm">mark a part first: menu. song. sections.</p>
              )}
              {guestSay && <p aria-live="polite" className="text-sm text-[var(--brick-text)]">{guestSay}</p>}
              <button type="button" className="app-out" onClick={() => openPage("pack")}>open what they sent back.</button>
            </div>

            )}

            {page === "import" && (
            <div className="flex flex-col gap-2">
              <h2>import words.</h2>
              <p className="text-sm text-[var(--dim)]">
                goes on the end of what's there.
              </p>
              <Grid>
                <Item name="paste words." label="paste words. straight on the pad" go={() => void pasteOn()} />
                <Item name="notes file." label="notes file. straight on the pad" go={() => startWordsRef.current?.click()} />
              </Grid>
              <h3 className="pt-4 text-base">or look first.</h3>
              <input
                ref={importFileRef}
                type="file"
                accept=".txt,.md,.markdown,text/plain,text/markdown"
                aria-label="choose a text or markdown file exported from notes"
                className="hidden"
                onChange={(e) => {
                  void pickImportFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <div className="app-cells app-cells-two app-cells-small">
                <button
                  type="button"
                  aria-label="open a txt or md file from notes"
                  onClick={() => importFileRef.current?.click()}
                >
                  open .txt / .md file.
                </button>
                <button
                  type="button"
                  aria-label="paste from clipboard. words"
                  onClick={() => void pasteFromClipboard()}
                >
                  paste from clipboard.
                </button>
              </div>
              <label className="sr-only" htmlFor="import-words-box">
                or paste the note here.
              </label>
              <textarea
                id="import-words-box"
                aria-label="paste words to import"
                value={importText}
                rows={4}
                placeholder="paste your note here."
                onChange={(e) => {
                  setImportText(e.target.value);
                  setConfirmReplace(false);
                }}
                className="w-full resize-y bg-[var(--soft)] px-3 py-2 text-lg leading-[1.4] outline-none placeholder:text-[var(--dim)]"
              />
              {importText.trim() && (
                <p aria-live="polite" className="app-footer-status min-w-0 text-sm text-[var(--dim)]">
                  {parseImportedWords(importText).lines.length}{" "}
                  {parseImportedWords(importText).lines.length === 1 ? "line" : "lines"} ready
                  {importName ? `, from ${importName}` : ""}. markers like [verse] come
                  across as sections.
                </p>
              )}
              {importMsg && (
                <p aria-live="polite" className="text-sm text-[var(--brick-text)]">
                  {importMsg}
                </p>
              )}
              {importText.trim() && <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-3">
                <button
                  type="button"
                  aria-label="import as new draft"
                  className="bg-[var(--soft)] px-3 py-3 text-base text-[var(--text)] active:bg-[var(--text)] active:text-[var(--bg)]"
                  onClick={() => doImport("new")}
                >
                  import as new draft.
                </button>
                <button
                  type="button"
                  aria-label="add to this pad. the imported words, after yours"
                  className="bg-[var(--soft)] px-3 py-3 text-base text-[var(--text)] active:bg-[var(--text)] active:text-[var(--bg)]"
                  onClick={() => doImport("append")}
                >
                  add to this pad.
                </button>
                <button
                  type="button"
                  aria-label="replace this draft with imported words"
                  className={`px-3 py-3 text-base ${
                    confirmReplace
                      ? "bg-[var(--text)] text-[var(--bg)]"
                      : "bg-[var(--soft)] text-[var(--text)]"
                  }`}
                  onClick={() => doImport("replace")}
                >
                  {confirmReplace ? "replace for good." : "replace this draft."}
                </button>
              </div>}
            </div>

            )}
            {page === "out" && (
            <div>
              <h2>words as a file.</h2>
              <div className="app-cells app-out-cells">
                <button
                  type="button"
                  aria-label={`share words. as a text file, starting with ${beatLine} on iphone, save it to files from the share sheet.`}
                  onClick={() => void doShare(`${fileStem(title)}.txt`, plainText, "words")}
                >
                  share words.
                </button>
                <button
                  type="button"
                  aria-label={`copy words. starting with ${beatLine}`}
                  onClick={() => void doCopy(plainText, "words")}
                >
                  copy words.
                </button>
                <button
                  type="button"
                  onClick={() => doDownload(`${fileStem(title)}.txt`, plainText)}
                >
                  download .txt
                </button>
                <button
                  type="button"
                  aria-label="share the timed words as an .lrc file. on iphone, save it to files from the share sheet."
                  onClick={() => void doShare(`${fileStem(title)}.lrc`, lrcText, "timed words")}
                >
                  share .lrc
                </button>
                <button type="button" onClick={() => void doCopy(lrcText, "timed words")}>
                  copy .lrc
                </button>
                <button
                  type="button"
                  onClick={() => doDownload(`${fileStem(title)}.lrc`, lrcText)}
                >
                  download .lrc
                </button>
              </div>
              <p className="mt-2 text-sm text-[var(--dim)]">
                .txt is the words. .lrc has the line timings too
                {lineTimings.some((t) => t != null)
                  ? `, ${lineTimings.filter((t) => t != null).length} timed ${lineTimings.filter((t) => t != null).length === 1 ? "line" : "lines"}`
                  : ""}
                , for dep. or ident.
              </p>
              {exportMsg && (
                <p aria-live="polite" className="mt-1 text-sm text-[var(--brick-text)]">
                  {exportMsg}
                </p>
              )}
            </div>
            )}
          </div>
        </section>
      )}

      {sheet === "menu" && (
        <section aria-label="menu" className="app-menu app-sheet app-sheet-open">
          <div className="mx-auto w-full app-inner max-w-3xl px-4 pb-6">
            {!desk && <div className="app-menu-top sticky top-0 z-10 flex items-center justify-end bg-[var(--bg)]">
              <p className="sr-only">menu.</p>
              <button type="button" aria-label="close. the menu" className="min-w-11 px-2 underline underline-offset-4" onClick={openMenu}>close.</button>
            </div>}
            <Group id="song" name="song." what="new, drafts, import, song pack." open={group === "song"} flip={flipGroup}>
              <Grid>
                <Item name="new blank pad." about="this one stays in drafts." go={newBlank} />
                <Item name="demo song." label="demo song. try it" about="a finished one, to try." go={() => (setSheet("write"), void tryDemo())} />
                <Item name="drafts." about={drafts.length ? `${drafts.length} saved. and recovery.` : "nothing saved yet."} go={() => openPage("drafts")} />
                <Item name="resume." about={lastOther ? lastOther.title.trim() || lastOther.body.split("\n").find((l) => l.trim() && !parseMarker(l))?.trim() || "untitled." : "no other draft yet."} off={!lastOther} go={() => lastOther && openDraft(lastOther)} />
                <Item name="rename." about={title.trim() || "untitled."} go={() => (setSheet("write"), titleBox.current?.focus(), titleBox.current?.select())} />
                <Item name="sections." about="verse, chorus, bridge, bars." go={() => openPage("sections")} />
                <Item name="time the words." about="one tap a line, along to the beat." off={!body.trim()} go={() => openPage("timing")} />
                <Item name="move a part." about="to another draft, or copy it." off={!body.trim()} go={() => openPart(focusSection)} />
                <Item name="start again." label={restartLabel} about={`play it from ${hasMarkedSections ? "this section" : "the top"}.`} off={freeUp} go={() => (setSheet("write"), restartSection())} />
                <Item name="import words." about="from notes, a file, or pasted." go={() => openPage("import")} />
                <Item name="voice memo." label="voice memo. bring one in" about="bring one in as a take." go={() => startMemoRef.current?.click()} />
                <Item name="song pack." about="the whole song in one file." go={() => openPage("pack")} />
                <Item name="guest verse." about="give someone one part." go={() => openPage("guest")} />
                {confirmClear ? (
                  <>
                    <button
                      type="button"
                      className="min-h-12 bg-[var(--brick)] px-3 py-2 text-base text-[var(--on-accent)]"
                      onClick={() => {
                        stopLoop();
                        if (body.trim() !== "") {
                          pushRecovery(
                            `draft before it was cleared (${title.trim() || "untitled."})`,
                            padSnapshotRef.current,
                          );
                        }
                        setLines([""]);
                        setLineTimings([]);
                        clearPadSelectionState();
                        setFocusLine(0);
                        setConfirmClear(false);
                        setSheet("write");
                        setPendingFocus({ index: 0, caret: 0 });
                        setBackgroundMsg(
                          "draft cleared. undo below, or recover it from menu. drafts. recovery.",
                        );
                      }}
                    >
                      clear every line.
                    </button>
                    <button type="button" className="min-h-12 bg-[var(--soft)] px-3 py-2 text-base" onClick={() => setConfirmClear(false)}>
                      keep writing.
                    </button>
                  </>
                ) : (
                  <Item name="clear the draft." about="asks first. you can undo it." off={!body.trim()} go={() => setConfirmClear(true)} />
                )}
              </Grid>
            </Group>
            <Group id="help" name="write help." what="rhymes, syllables, text and colour." open={group === "help"} flip={flipGroup}>
              <Grid>
                <Item name="rhyme." label="rhyme. scheme and syllables for this line" about={rhymeHelp ? "scheme and syllables, this line." : "rhyme help is off, below."} off={!rhymeHelp} go={openRhyme} />
                <Item name="suggest a word." about={rhymeHelp ? "only when you ask." : "rhyme help is off, below."} off={!rhymeHelp} go={openRhyme} />
                <Item name="just the words." about="hide everything else." go={() => (setLook({ ...look, just: true }), setSheet("write"))} />
              </Grid>
              <div role="group" aria-label="what shows by your words" className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={showSyllables}
                  className={toggleButton(showSyllables)}
                  onClick={() => setShowSyllables((v) => !v)}
                >
                  syllables {showSyllables ? "on." : "off."}
                </button>
                <button
                  type="button"
                  aria-pressed={showRhymes}
                  aria-label="rhyme letters, in the margin"
                  className={toggleButton(showRhymes)}
                  onClick={() => setShowRhymes((v) => !v)}
                >
                  rhyme letters {showRhymes ? "on." : "off."}
                </button>
                <button type="button" aria-pressed={showTimes} className={toggleButton(showTimes)} onClick={() => setShowTimes((v) => !v)}>
                  times {showTimes ? "on." : "off."}
                </button>
                <button type="button" aria-pressed={showGrid} aria-label="grid, a box for each syllable, in rhyme." className={toggleButton(showGrid)} onClick={() => setShowGrid((v) => !v)}>
                  grid {showGrid ? "on." : "off."}
                </button>
                <button type="button" aria-pressed={rhymeHelp} aria-label="rhyme help, rhyme. and suggest a word." className={toggleButton(rhymeHelp)} onClick={() => setRhymeHelp((v) => !v)}>
                  rhyme help {rhymeHelp ? "on." : "off."}
                </button>
              </div>
              <LookSettings look={look} set={setLook} button={toggleButton} />
              <Note>these stay how you leave them, on this device.</Note>
            </Group>
            <Group id="beat" name="beat." what="your beat, tempo, loop, click." open={group === "beat"} flip={flipGroup}>
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 text-base tabular-nums">tempo. {tempo} bpm.</span>
                <button type="button" aria-label="tempo down" className={`${smallButton} min-h-11 w-12`} onClick={() => setTempoManual((t) => Math.max(40, t - 1))}>−</button>
                <button type="button" aria-label="tempo up" className={`${smallButton} min-h-11 w-12`} onClick={() => setTempoManual((t) => Math.min(240, t + 1))}>+</button>
                <button type="button" className={`${smallButton} min-h-11`} onClick={tapTempo}>tap tempo.</button>
              </div>
              <Grid>
                <Item name="own beat." about={trackName || "add your own audio file."} go={() => openAt("track", "top")} />
                <Item name="another draft." label="another draft. on this beat" about={trackUrl ? `on this beat. ${drafts.filter((d) => d.id !== activeId && sameBeat(d)).length + 1} so far.` : "once a beat is in."} off={!trackUrl || partBusy} go={() => void anotherOnBeat()} />
                <Item name="first beat." about={trackUrl ? `at ${fmtTimeCents(beatOffset)}.` : "once a beat is in."} go={() => (setTrackDetailsOpen(true), openAt("track", "first"))} />
                <Item name="loop." about={trackUrl ? loopState : "once a beat is in."} go={() => openAt("track", "loop")} />
                <Item name="click." about={trackUrl ? "over the beat, or on its own." : "on its own."} go={() => openAt("track", "click")} />
              </Grid>
              {trackUrl && (
                <div role="group" aria-label="what comes round" className="flex flex-wrap gap-2">
                  {([["beat", "loop beat."], ["part", "loop the part i'm in."], ["once", "no loop."]] as const).map(([k, w]) => <button key={k} type="button" aria-pressed={round === k} className={`${toggleButton(round === k)} min-h-11`} onClick={() => turnRound(k)}>{w}</button>)}
                </div>
              )}
              {trackUrl && <Note>freestyle. follows this. a loop counts you in with two bars. no loop. goes straight in and stops at the end.</Note>}
            </Group>
            <Group id="voice" name="voice." what="record, takes, export." open={group === "voice"} flip={flipGroup}>
              <Grid>
                <Item name="voice notes." about="sing or say it over the beat." go={() => openAt("voice")} />
                <Item name="takes." about={liveTakes ? `${liveTakes} kept.` : "none yet."} go={() => openAt("voice", "takes")} />
                <Item name="comp." about="pick the best take of each part." go={() => openAt("voice", "takes")} />
                <Item name="export mp3." about="small, to send." go={() => openAt("finish", "file")} />
                <Item name="export wav." about="full size." go={() => openAt("finish", "file")} />
              </Grid>
              <button type="button" aria-pressed={v.comp.level} className={`${toggleButton(v.comp.level)} min-h-11 self-start`} onClick={() => v.sound({ level: !v.comp.level })}>auto volume. {v.comp.level ? "on." : "off."}</button>
            </Group>
            <Group id="finish" name="finish." what="hear it, share it, gig it." open={group === "finish"} flip={flipGroup}>
              <Grid>
                <Item name="hear it." about="the whole song, voice and beat." go={() => openAt("finish", "top")} />
                <Item name="share." about="an mp3, a wav, or the song pack." go={() => openAt("finish", "pack")} />
                <Item name="words as a file." about=".txt, .lrc, or copy them." go={() => openPage("out")} />
                <Item name="gig it with dep." label="gig it with dep. play it live" about="the words and the beat, on stage." go={() => openAt("finish", "gig")} />
              </Grid>
            </Group>
            <Group id="settings" name="settings and help." what="backup, privacy, install, feedback." open={group === "settings"} flip={flipGroup}>
              <h3 className="text-base">accessibility.</h3>
              <SaySettings s={say} button={toggleButton} />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={hapticsOn}
                  aria-label="buzz on bars, when a loop handle lands on a new bar"
                  className={toggleButton(hapticsOn)}
                  onClick={() => setHapticsOn((v) => !v)}
                >
                  buzz on bars {hapticsOn ? "on." : "off."}
                </button>
                <button
                  type="button"
                  aria-label="test buzz"
                  disabled={!hapticsOn}
                  className={`${smallButton} disabled:opacity-40`}
                  onClick={() => tick([25, 50, 25], true)}
                >
                  test buzz.
                </button>
                {!desk && <button
                  type="button"
                  aria-pressed={sideways}
                  aria-label="flip, sideways. waveform beside the pad."
                  className={toggleButton(sideways)}
                  onClick={() => setSideways((v) => !v)}
                >
                  flip {sideways ? "on." : "off."}
                </button>}
              </div>
              <Note>{desk ? "space plays and stops the beat. in the middle of a line, hold ctrl or cmd and press enter. escape shuts the panel." : "flip. is sideways, waveform beside the pad."} large text and dark are in write help.</Note>
              <Fold name="offline.">once it has opened with a signal, draft. opens and writes without one. the word dictionary needs a signal the first time. freestyle. with words may need one, depending on the browser.</Fold>
              <h3 className="text-base">backup.</h3>
              <Note>it saves as you type, on this device only. a copy somewhere else is yours to keep: <a className="underline underline-offset-4" href="/stitch/library/">whole library.</a> saves every song in one file and brings it back.</Note>
              <button type="button" className={`${smallButton} min-h-11 self-start`} onClick={() => openPage("pack")}>back up this song. song pack.</button>
              <Fold name="limits.">clearing this browser's data clears your drafts. on an iphone, draft. on the home screen and draft. in safari keep separate songs. a beat over 20 mb is named in a song pack, not put inside. recording needs the mic, and stops if you leave the page.</Fold>
              <Fold name="privacy.">no account. your words, beat and voice stay on this device until you share or download them. the one exception is freestyle. with words: some browsers send what they hear to apple or google. voice note only doesn't.</Fold>
              <h3 className="text-base">feedback.</h3>
              <Note>write to <a className="underline underline-offset-4" href="mailto:dan@massivecranes.com?subject=draft%20song.">dan@massivecranes.com</a>. your song only goes if you attach it.</Note>
              <h3 className="text-base">install, and the other tools.</h3>
              <Tools />
            </Group>
          </div>
        </section>
      )}

      </div>

      {/* tempo and loop length, one quiet row above the dock */}
      <div hidden={sheet !== "track" || (desk && Boolean(trackUrl))} className={`${trackUrl && !fine ? "app-footer-rest" : ""} app-footer shrink-0 bg-[var(--bg)]`}>
        <div className="mx-auto flex w-full app-inner max-w-3xl items-stretch gap-2 px-3 py-1.5 sm:px-4">
          <div className="flex items-stretch">
            <button
              type="button"
              aria-label="tempo down"
              className="w-9 text-lg"
              onClick={() => setTempoManual((t) => Math.max(40, t - 1))}
            >
              −
            </button>
            <div className="flex w-12 flex-col items-center justify-center leading-none">
              <span className="text-lg tabular-nums">{tempo}</span>
              <span className="text-xs text-[var(--dim)]">bpm.</span>
            </div>
            <button
              type="button"
              aria-label="tempo up"
              className="w-9 text-lg"
              onClick={() => setTempoManual((t) => Math.min(240, t + 1))}
            >
              +
            </button>
          </div>
          <button
            type="button"
            aria-label={`section length ${activeBars} bars. tap to change.`}
            className="flex min-w-[4rem] flex-col items-center justify-center px-2 leading-none"
            onClick={() => {
              const next = LOOP_CHOICES.find((choice) => choice > activeBars) ?? LOOP_CHOICES[0] ?? 4;
              if (activeSection.markerLine != null) {
                setMarkerBars(activeSection.markerLine, next);
              } else {
                setLoopBars(next);
              }
            }}
          >
            <span className="text-xs text-[var(--dim)]">section.</span>
            <span className="text-base">
              {activeBars} {activeBars === 1 ? "bar." : "bars."}
            </span>
          </button>
          <p aria-live="polite" className="app-footer-status hidden min-w-0 flex-1 items-center truncate text-sm text-[var(--dim)] min-[560px]:flex">
            {playing
              ? trackUrl
                ? "playing."
                : "click playing."
              : trackUrl
                ? "ready."
                : "click."}
          </p>
          <span className="min-w-0 flex-1 min-[560px]:hidden" aria-hidden="true" />
        </div>
      </div>

      {/* while you write: only this, under the words */}
      {!quiet && (
        <div role="group" aria-label="while you write" className="app-typing shrink-0">
          {!/^(opening|saved|saving|new draft)\.$/.test(saveStatus) && <p className="px-3 pt-1 text-sm text-[var(--brick-text)]">{saveStatus}</p>}
          {v.pend && <p className="px-3 pt-1 text-sm text-[var(--dim)]">{v.pend.lines.length ? "your freestyle words are" : "your voice note is"} waiting. tap done. to keep or delete.</p>}
          <div className="mx-auto flex w-full app-inner max-w-3xl items-center justify-between px-1 sm:px-2">
            <span className="flex shrink-0">
              <button type="button" disabled={listening} className="app-tiny" aria-label={playing ? (trackUrl ? "pause. the instrumental." : "stop. the loop.") : trackUrl ? "play. the instrumental." : "play. the loop."} onClick={() => (playing ? stopLoop() : startLoop())}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d={!playing ? "M4 2.5v11l9-5.5z" : trackUrl ? "M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z" : "M3 3h10v10H3z"} /></svg>
              </button>
              <button type="button" disabled={listening} className="app-tiny" aria-label={restartLabel} onClick={() => restartSection()}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 2.5h2.5v11H2.5zM14 2.5v11L6 8z" /></svg>
              </button>
            </span>
            <button type="button" disabled={listening} aria-expanded={Boolean(quick) || rhymeOpen} aria-label="rhyme. words that go with the one you're on, or the one you highlight" onClick={quickRhyme}>rhyme.</button>
            <button type="button" disabled={listening} aria-expanded={marking} aria-label="add part. verse, chorus, bridge or instrumental" onClick={() => (setQuick(null), setMarking(!marking))}><span className="app-wide">add </span>part.</button>
            <span className="flex shrink-0">
              <button type="button" disabled={listening} className="app-tiny" aria-label="freestyle. say it over the beat" onClick={() => { (document.activeElement as HTMLElement | null)?.blur(); freestyleNow(); }}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 1.5h4v7H6zM3 6.5h1.5V10h7V6.5H13v5H8.75v2H11V15H5v-1.500h2.250v-2H3z" /></svg>
              </button>
              <button type="button" className="app-tiny" aria-label="menu. while you write" onClick={() => { (document.activeElement as HTMLElement | null)?.blur(); openMenu(); }}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h12v1.500H2zM2 7.250h12v1.500H2zM2 11.500h12V13H2z" /></svg>
              </button>
            </span>
            <button type="button" aria-label="done. bring everything back" className="text-[var(--brick-text)]" onClick={() => (document.activeElement as HTMLElement | null)?.blur()}>done.</button>
          </div>
        </div>
      )}

      {/* the whole of the words, in the same place as a part's bars. it steps back while you type */}
      {allRow && !allInPad && <div className="app-away app-all shrink-0">{allRow}</div>}
      {/* what you write with, as plain words. they step back while anything is listening */}
      {padUp && !quiet && (desk ? v.mode !== "free" : !freeUp && !v.ask && sheet !== "voice") && (
        <div className="app-away app-tools-row shrink-0">
          {desk && <div className="app-bar-left min-w-0 text-sm">{trackName || playing ? stateText : <p className="truncate text-[var(--dim)]">{listening || v.pend ? "" : "drop a beat anywhere on the page."}</p>}</div>}
          {!freeUp && !v.ask && <div role="group" aria-label="tools" data-five={timeBtn || undefined} className="mx-auto flex w-full app-inner max-w-3xl items-center justify-between gap-1 px-2 sm:px-3">
            {desk && trackUrl && <button type="button" aria-expanded={sheet === "track"} aria-label="beat. its wave, loop and tempo" className="app-tool app-beat-btn" onClick={() => (sheet === "track" ? setSheet("write") : openAt("track", "top"))}>beat.</button>}
            {addBeat && <button type="button" aria-label="add beat. your own audio file" className="app-tool app-add-beat" onClick={() => startBeatRef.current?.click()}>add beat.</button>}
            <button type="button" disabled={listening} aria-expanded={marking} aria-label="add part. verse, chorus, bridge or instrumental" className="app-tool app-add-part" onMouseDown={(e) => e.preventDefault()} onClick={() => (!desk && setQuick(null), setMarking(!marking))}>{!desk && timeBtn ? "part." : "add part."}</button>
            <button type="button" disabled={listening} aria-expanded={Boolean(quick) || rhymeOpen} aria-label="rhyme. words that go with the one you're on, or the one you highlight" className="app-tool app-rhyme-now" onMouseDown={(e) => e.preventDefault()} onClick={quickRhyme}>rhyme.</button>
            {timeBtn && <button type="button" disabled={listening} aria-label="time. tap each line along to the beat" className="app-tool app-time-btn" onClick={() => (setMarking(false), setQuick(null), setRhymeOpen(false), openPage("timing"))}>time.</button>}
            {trackUrl && (
              <button type="button" disabled={listening} aria-label={`${roundLabel} tap for ${round === "beat" ? "only this part" : round === "part" ? "no loop, once through" : "the whole beat"}`} className="app-tool app-round min-w-0 shrink truncate" onClick={() => turnRound(round === "beat" ? "part" : round === "part" ? "once" : "beat")}>{roundLabel}</button>
            )}
            {addBeat && onPad && !body.trim() && (
              <button type="button" aria-expanded={tempoOpen} aria-label={`${tempo} bpm. change the tempo`} className="app-tool app-bpm tabular-nums" onClick={() => (setMarking(false), setQuick(null), setRhymeOpen(false), setTempoOpen(!tempoOpen))}>{tempo} bpm.</button>
            )}
            {recBtn}
            {desk && body.trim() && allButtons("app-tool")}
          </div>}
          {desk && <div className="app-bar-right flex items-center justify-end gap-3 text-sm">{stateRight}</div>}
        </div>
      )}

      {/* the row at the bottom, always these four. the pad, and the
          three things you do to a song. */}
      {!desk && nav}
      {/* files menu. opens, straight into the draft */}
      <input ref={startWordsRef} type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" aria-label="choose a notes or text file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) bringWords(f); }} />
      <input ref={startBeatRef} type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac" aria-label="choose your beat" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { setSheet("write"); void pickTrack(f, { stayOnWrite: true }); } }} />
      <input ref={startMemoRef} type="file" accept="audio/*,.m4a,.mp3,.wav" aria-label="choose a voice memo" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { setSheet("voice"); void v.memo(f); } }} />
    </div>
  );
}
