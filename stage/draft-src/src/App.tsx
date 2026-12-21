import {
useEffect,
useLayoutEffect,
useRef,
useState,
type CSSProperties,
type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
// draft. in dep.: drafts save on this device (localApi.ts) in place of
// the prototype's server actions; dep.ts reads dep.'s songs and tracks.
import {
  api,
  openOldDb,
  remember,
  setting,
  type Draft,
  type DraftExtra,
} from "./localApi";
import { bodyFromSong, depAudio, depNight, depSong, oldTrack } from "./dep";
import { DepWords } from "./DepWords";
import { estimateTempo, type TempoEstimate } from "./tempo";

const LOOP_CHOICES = [1, 2, 4, 8];

/* ---------- words ---------- */

function countWord(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  let stem = w;
  // silent final e, but keep -le after a consonant ("table", "little")
  if (stem.endsWith("e") && !/[^aeiouy]le$/.test(stem)) stem = stem.slice(0, -1);
  const groups = stem.match(/[aeiouy]+/g);
  return Math.max(1, groups ? groups.length : 1);
}

function syllables(line: string): number {
  return line
    .split(/\s+/)
    .filter(Boolean)
    .reduce((sum, word) => sum + countWord(word), 0);
}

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

function sectionDuration(section: Section, loopBars: number): number {
  return section.bars ?? (section.kind === "instrumental" ? 4 : loopBars);
}

function sectionLabel(section: Section, sectionCount: number): string {
  if (section.name) return section.name;
  return sectionCount <= 1 ? "the pad" : "opening";
}

function lrcFromLines(
  lines: string[],
  tempo: number,
  beatsPerBar: number,
  title: string,
  loopBars: number,
  beatOffset = 0,
): string {
  const barSeconds = (beatsPerBar * 60) / tempo;
  // draft. in dep.: times count from the first beat, and a section
  // with no bar count ([verse] rather than [verse 8 bars]) has no
  // known length, so its lines stay untimed and the clock waits.
  void loopBars;
  const at = (bars: number) => lrcTime(beatOffset + bars * barSeconds);
  const out: string[] = [];
  if (title.trim()) out.push(`[ti:${title.trim()}]`);
  let cursorBars = 0;
  for (const section of parseSections(lines)) {
    const duration =
      section.bars ?? (section.kind === "instrumental" ? 4 : null);
    const lyricLines = lines
      .slice(section.start, section.end)
      .filter((line, offset) => section.start + offset !== section.markerLine && line.trim() !== "");
    if (section.kind === "instrumental" && section.markerLine != null) {
      const markerText = (lines[section.markerLine] ?? "").trim() || "[instrumental 4 bars]";
      out.push(`${at(cursorBars)}${markerText}`);
    } else if (section.markerLine != null && duration != null) {
      out.push(`${at(cursorBars)}${(lines[section.markerLine] ?? "").trim()}`);
    }
    if (duration == null) {
      lyricLines.forEach((line) => out.push(line.trim()));
      continue;
    }
    lyricLines.forEach((line, i) => {
      const atBars = cursorBars + (duration * i) / lyricLines.length;
      out.push(`${at(atBars)}${line.trim()}`);
    });
    cursorBars += duration;
  }
  return out.join("\n");
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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

/* ---------- background playback helpers ----------
   iOS suspends Web Audio when you leave the app or lock the phone, but
   a plain media element keeps playing, with lock-screen controls. So
   the instrumental (and the click loop) play through an <audio>
   element. A selected loop region is sliced out of the decoded file
   into its own little WAV and looped natively by the element, which
   is both seamless and background-proof. Web Audio is kept only for
   decoding, the waveform, tempo detection and the synced click. */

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
  const beatSeconds = 60 / tempo;
  const frames = Math.round(bars * beatsPerBar * beatSeconds * sampleRate);
  const data = new Float32Array(frames);
  for (let beat = 0; beat < bars * beatsPerBar; beat++) {
    const at = Math.round(beat * beatSeconds * sampleRate);
    const barStart = beat % beatsPerBar === 0;
    const loopStart = beat === 0;
    const freq = loopStart ? 1568 : barStart ? 1175 : 784;
    const gain = barStart ? 0.5 : 0.3;
    const length = Math.round(0.07 * sampleRate);
    for (let i = 0; i < length && at + i < frames; i++) {
      const t = i / sampleRate;
      data[at + i] = gain * Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 55);
    }
  }
  return encodeWav([data], sampleRate);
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
  const [tempo, setTempo] = useState(92);
  const [loopBars, setLoopBars] = useState(4);
  const [beatsPerBar, setBeatsPerBar] = useState(4);
  const [saveStatus, setSaveStatus] = useState("opening.");
  const [moreOpen, setMoreOpen] = useState<boolean>(() => setting("moreOpen", false));
  const [focusLine, setFocusLine] = useState(0);
  const [showSyllables, setShowSyllables] = useState<boolean>(() => setting("syllables", true));
  const [clickOn, setClickOn] = useState<boolean>(() => setting("click", true));
  // draft. in dep.: night follows dep.'s own night until set here
  const [night, setNight] = useState<boolean>(() => setting("night", depNight() ?? false));
  const [exportMsg, setExportMsg] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  /* import words, e.g. from iPhone Notes */
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importName, setImportName] = useState("");
  const [importMsg, setImportMsg] = useState("");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  /* instrumental track, local to this device only */
  const [trackName, setTrackName] = useState("");
  const [trackUrl, setTrackUrl] = useState<string | null>(null);
  const [trackDuration, setTrackDuration] = useState(0);
  const [trackTime, setTrackTime] = useState(0);
  const [trackError, setTrackError] = useState("");
  /* draft. in dep.: what the open draft saved about its track and loop
     (used while the file is not loaded, so nothing saved is dropped),
     the loop to put back when the file comes back, and a plain note
     when the file needs adding again. */
  const [savedExtra, setSavedExtra] = useState<DraftExtra>({});
  const [trackFrom, setTrackFrom] = useState<DraftExtra["trackFrom"]>(undefined);
  const [missingTrack, setMissingTrack] = useState("");
  const pendingRestoreRef = useRef<DraftExtra | null>(null);
  const adoptRef = useRef(false);
  const [loopWhole, setLoopWhole] = useState(true);
  const [loopStart, setLoopStart] = useState(0);
  const [loopEnd, setLoopEnd] = useState(0);
  const [trackVolume, setTrackVolume] = useState<number>(() => setting("volume", 0.9));
  const [beatOffset, setBeatOffset] = useState(0);
  const [trackClickOn, setTrackClickOn] = useState<boolean>(() => setting("trackClick", false));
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
  const [trackPanelOpen, setTrackPanelOpen] = useState(true);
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
  const [vibrateSupported] = useState(
    () =>
      typeof navigator !== "undefined" &&
      typeof navigator.vibrate === "function",
  );
  const hapticsOnRef = useRef(hapticsOn);
  hapticsOnRef.current = hapticsOn;
  const lastTickRef = useRef(0);
  const switchLabelRef = useRef<HTMLLabelElement | null>(null);
  const loopPosRef = useRef({ start: 0, end: 0 });
  /* landscape flip. The split layout keys off the measured viewport,
     not an orientation media query alone: in-app browsers can report
     a height that misses a max-height cut-off, and some never rotate
     the page at all. flip. forces sideways either way; if the
     viewport is still portrait the page itself turns (app-rotated),
     so turning the phone still lands on a landscape page. */
  const [sideways, setSideways] = useState<boolean>(() => setting("flip", false));
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 390,
    h: typeof window !== "undefined" ? window.innerHeight : 844,
  }));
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
  const autoLandscape =
    viewport.w > viewport.h && viewport.h <= 720 && viewport.w >= 600;
  const effectiveLandscape = sideways || autoLandscape;
  const rotatedStage = sideways && viewport.w <= viewport.h;
  const rotatedStageRef = useRef(false);
  rotatedStageRef.current = rotatedStage;
  // Sideways, the waveform and the pad share the screen, so write.
  // no longer needs to hide the track to reach the words.
  const effectiveTrackOpen = trackPanelOpen || effectiveLandscape;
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
  const preparedKeyRef = useRef("");
  const preparedKindRef = useRef<"whole" | "slice" | "seek" | "click" | "">("");
  const offsetRef = useRef(0);
  const loopBlobUrlRef = useRef<string | null>(null);
  const prepareTokenRef = useRef(0);
  const swappingRef = useRef(false);
  const desiredPosRef = useRef(0);
  const [backgroundMsg, setBackgroundMsg] = useState("");
  const playingRef = useRef(false);
  const loopRef = useRef({ whole: true, start: 0, end: 0 });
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
  const playingSection =
    trackUrl && playing && syncedSection
      ? syncedSection
      : sectionForLine(sections, playingSectionStart);
  const activeSection = playing ? playingSection : focusSection;
  const activeBars = sectionDuration(activeSection, loopBars);
  const activeLabel = sectionLabel(activeSection, sections.length);
  const focusMarker = parseMarker(lines[focusLine] ?? "");
  playingRef.current = playing;
  beatOffsetRef.current = beatOffset;
  loopRef.current = { whole: loopWhole, start: loopStart, end: loopEnd };
  loopPosRef.current = { start: loopStart, end: loopEnd };

  const idRef = useRef<number | null>(null);
  const sessionRef = useRef(0);
  const lastSavedRef = useRef<string | null>(null);
  const snapshotRef = useRef("");
  const rowRefs = useRef(new Map<number, HTMLTextAreaElement>());
  const padRef = useRef<HTMLElement | null>(null);
  const [pendingFocus, setPendingFocus] = useState<{ index: number; caret: number } | null>(null);

  const body = bodyFromLines(lines);
  const extra: DraftExtra = trackUrl
    ? {
        loopWhole,
        loopStart,
        loopEnd,
        beatOffset,
        snapMode,
        trackName,
        trackDur: trackDuration,
        trackFrom,
        song: savedExtra.song ?? null,
        oldId: savedExtra.oldId ?? null,
      }
    : savedExtra;
  const snapshot = JSON.stringify({ title, body, tempo, loopBars, beatsPerBar, extra });
  snapshotRef.current = snapshot;

  /* ----- saving ----- */

  const saveMutation = useMutation({
    mutationFn: (vars: { session: number; snapshot: string; id: number | null }) => {
      const parsed = JSON.parse(vars.snapshot) as {
        title: string;
        body: string;
        tempo: number;
        loopBars: number;
        beatsPerBar: number;
        extra: DraftExtra;
      };
      return api.saveDraft({ id: vars.id, ...parsed });
    },
    onSuccess: (data, vars) => {
      void queryClient.invalidateQueries({ queryKey: ["drafts"] });
      if (vars.session !== sessionRef.current) return;
      idRef.current = data.draft.id;
      setActiveId(data.draft.id);
      lastSavedRef.current = vars.snapshot;
      if (snapshotRef.current === vars.snapshot) setSaveStatus("saved.");
    },
    onError: (_error, vars) => {
      if (vars.session === sessionRef.current) setSaveStatus("not saved. keep writing, it will retry.");
    },
  });
  const saveMutateRef = useRef(saveMutation.mutate);
  saveMutateRef.current = saveMutation.mutate;

  function flushSave() {
    if (lastSavedRef.current != null && snapshotRef.current !== lastSavedRef.current) {
      saveMutateRef.current({
        session: sessionRef.current,
        snapshot: snapshotRef.current,
        id: idRef.current,
      });
    }
  }

  // draft. in dep.: a draft just opened is "saved" as it first renders,
  // so opening one never rewrites it
  useLayoutEffect(() => {
    if (!adoptRef.current) return;
    adoptRef.current = false;
    lastSavedRef.current = snapshot;
  });

  useEffect(() => {
    if (!loaded || lastSavedRef.current == null) return;
    if (snapshot === lastSavedRef.current) return;
    setSaveStatus("saving.");
    const session = sessionRef.current;
    const timer = setTimeout(() => {
      saveMutateRef.current({ session, snapshot, id: idRef.current });
    }, 700);
    return () => clearTimeout(timer);
  }, [snapshot, loaded]);

  /* ----- loading / switching drafts ----- */

  function loadDraft(draft: Draft | null) {
    sessionRef.current += 1;
    const next = draft
      ? {
          title: draft.title,
          body: draft.body,
          tempo: draft.tempo,
          loopBars: draft.loopBars,
          beatsPerBar: draft.beatsPerBar,
        }
      : { title: "", body: "", tempo, loopBars, beatsPerBar };
    idRef.current = draft ? draft.id : null;
    setActiveId(draft ? draft.id : null);
    setTitle(next.title);
    setLines(linesFromBody(next.body));
    setTempo(next.tempo);
    if (draft) tempoUserSetRef.current = true;
    setLoopBars(next.loopBars);
    setBeatsPerBar(next.beatsPerBar);
    setFocusLine(0);
    lastSavedRef.current = JSON.stringify(next);
    adoptRef.current = true;
    setSaveStatus(draft ? "saved." : "new draft.");
    setConfirmDeleteId(null);
    setConfirmClear(false);
    restoreTrackFor(draft);
  }

  /* draft. in dep.: reopening a draft brings back its instrumental where
     the device still has it (a dep. song's own track, or one the earlier
     draft. page kept), with its loop and first beat. A file added by hand
     is session-local: the draft says so plainly, keeps its loop, and puts
     it back when the file is added again. */
  function restoreTrackFor(draft: Draft | null) {
    setMissingTrack("");
    if (!draft) {
      // a new draft keeps whatever is playing, as in the prototype
      pendingRestoreRef.current = null;
      setSavedExtra({});
      return;
    }
    const ex = draft.extra ?? {};
    setSavedExtra(ex);
    pendingRestoreRef.current = ex.loopEnd != null || ex.beatOffset != null ? ex : null;
    const from = ex.trackFrom ?? (ex.song ? "song" : ex.oldId ? "old" : ex.trackName ? "file" : undefined);
    const session = sessionRef.current;
    if (from === "song" && ex.song) {
      const id = ex.song;
      removeTrack(false);
      void (async () => {
        const [sg, ab] = await Promise.all([depSong(id), depAudio(id)]);
        if (session !== sessionRef.current) return;
        if (ab) void pickTrack(new File([ab], sg?.name || ex.trackName || "dep. song"), "song");
        else
          setMissingTrack(
            `${ex.trackName || "its dep. song"}: the backing track isn't on this device any more. add it again to hear it. the loop, first beat and markers are kept.`,
          );
      })();
      return;
    }
    if (from === "old" && ex.oldId) {
      const id = ex.oldId;
      removeTrack(false);
      void (async () => {
        const ab = await oldTrack(id, openOldDb);
        if (session !== sessionRef.current) return;
        if (ab) void pickTrack(new File([ab], ex.trackName || "your track"), "old");
        else if (ex.trackName)
          setMissingTrack(
            `this draft was written to ${ex.trackName}. add it again to hear it. the loop, first beat and markers are kept.`,
          );
      })();
      return;
    }
    if (ex.trackName) {
      if (trackUrlRef.current && trackName === ex.trackName) {
        applyRestore(ex, trackDuration, trackName);
        pendingRestoreRef.current = null;
        setTrackFrom(ex.trackFrom);
        return;
      }
      if (trackUrlRef.current) removeTrack(false);
      setMissingTrack(
        `this draft was written to ${ex.trackName}. add it again to hear it. the loop, first beat and markers are kept.`,
      );
    } else {
      pendingRestoreRef.current = null;
    }
  }

  function applyRestore(ex: DraftExtra, duration: number, fileName: string) {
    const start = ex.loopStart ?? 0;
    const end = ex.loopEnd ?? duration;
    if (ex.snapMode) setSnapMode(ex.snapMode);
    setBeatOffset(ex.beatOffset ?? 0);
    setLoopWhole(ex.loopWhole ?? true);
    setLoopStart(start);
    setLoopEnd(ex.loopWhole === false ? end : duration || end);
    loopPosRef.current = { start, end };
    const notes: string[] = [];
    if (ex.trackName && fileName !== ex.trackName)
      notes.push(`this isn't ${ex.trackName}, the file this draft was written to.`);
    if (ex.loopWhole === false && duration > 0 && end > duration + 0.05)
      notes.push(`its saved loop ends at ${fmtTime(end)}, past the end of this file.`);
    if (notes.length) setMarkMsg(`${notes.join(" ")} the loop is kept as saved. check it by ear.`);
  }

  useEffect(() => {
    if (loaded || !draftsQuery.data) return;
    const drafts = draftsQuery.data.drafts;
    const first = drafts[0];
    // draft. in dep.: dep. opens draft. on a song (#song=<id>) or new (#new)
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const songId = hash.get("song");
    if (hash.has("song") || hash.has("new")) {
      try {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      } catch {
        /* the hash just stays */
      }
    }
    if (hash.has("new")) {
      loadDraft(null);
      setLoaded(true);
      return;
    }
    if (songId) {
      setLoaded(true);
      const mine = drafts.find((d) => d.extra?.song === songId);
      if (mine) {
        loadDraft(mine);
        return;
      }
      void (async () => {
        const sg = await depSong(songId);
        if (!sg) {
          loadDraft(first ?? null);
          setBackgroundMsg("that song isn't in dep. on this device.");
          return;
        }
        const ts = String(sg.ts || "").match(/^(\d)\//);
        try {
          const made = await api.saveDraft({
            id: null,
            title: String(sg.name || "").slice(0, 120),
            body: bodyFromSong(sg),
            tempo: Math.min(240, Math.max(40, Math.round(Number(sg.bpm) || 92))),
            loopBars: 4,
            beatsPerBar: ts ? Math.min(6, Math.max(2, Number(ts[1]))) : 4,
            extra: {
              song: sg.id,
              trackFrom: "song",
              trackName: sg.name,
              beatOffset: Number(sg.off) > 0 ? Number(sg.off) : 0,
              loopWhole: true,
              snapMode: "bar",
            },
          });
          void queryClient.invalidateQueries({ queryKey: ["drafts"] });
          loadDraft(made.draft);
          setBackgroundMsg(`${sg.name}, from dep. its words are in the pad, its track is loaded.`);
        } catch {
          loadDraft(first ?? null);
          setBackgroundMsg("couldn't start a draft for that song here.");
        }
      })();
      return;
    }
    loadDraft(first ?? null);
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftsQuery.data, loaded]);

  // draft. in dep.: a link to a song (or #new) while draft. is already
  // open saves what's here, then opens that one fresh
  useEffect(() => {
    const onHash = () => {
      const h = new URLSearchParams(window.location.hash.slice(1));
      if (!h.has("song") && !h.has("new")) return;
      flushSave();
      window.setTimeout(() => window.location.reload(), 150);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteDraft({ id }),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: ["drafts"] });
      if (id === idRef.current) {
        const rest = (draftsQuery.data?.drafts ?? []).filter((d) => d.id !== id);
        loadDraft(rest[0] ?? null);
      }
      setConfirmDeleteId(null);
    },
    onError: () => setExportMsg("couldn't delete that one."),
  });

  /* ----- the pad ----- */

  const displayCount = Math.max(12, lines.length + 2);

  function setLine(index: number, value: string) {
    setLines((prev) => {
      const next = [...prev];
      while (next.length <= index) next.push("");
      next[index] = value;
      return next;
    });
  }

  function setMarkerBars(lineIndex: number, bars: number) {
    const marker = parseMarker(lines[lineIndex] ?? "");
    if (marker) setLine(lineIndex, markerWithBars(marker, bars));
  }

  function insertMarker(
    kind: "verse" | "chorus" | "bridge" | "instrumental",
    bars?: number,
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
    if (kind !== "instrumental" && markerIndex + 1 >= next.length) next.push("");
    setLines(next);
    const focusIndex = kind === "instrumental" ? markerIndex : markerIndex + 1;
    setFocusLine(focusIndex);
    setPendingFocus({
      index: focusIndex,
      caret: kind === "instrumental" ? markerText.length : 0,
    });
  }

  function onLineKeyDown(index: number, event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    const el = event.currentTarget;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (event.key === "Enter") {
      event.preventDefault();
      const value = lines[index] ?? "";
      const before = value.slice(0, start);
      const after = value.slice(end);
      setLines((prev) => {
        const next = [...prev];
        while (next.length <= index) next.push("");
        next[index] = before;
        next.splice(index + 1, 0, after);
        return next;
      });
      setPendingFocus({ index: index + 1, caret: 0 });
    } else if (event.key === "Backspace" && start === 0 && end === 0 && index > 0) {
      event.preventDefault();
      const prevValue = lines[index - 1] ?? "";
      const value = lines[index] ?? "";
      setLines((prev) => {
        const next = [...prev];
        while (next.length <= index) next.push("");
        next[index - 1] = prevValue + value;
        next.splice(index, 1);
        return next;
      });
      setPendingFocus({ index: index - 1, caret: prevValue.length });
    } else if (event.key === "ArrowUp" && index > 0) {
      event.preventDefault();
      setPendingFocus({ index: index - 1, caret: Math.min(start, (lines[index - 1] ?? "").length) });
    } else if (event.key === "ArrowDown" && index < displayCount - 1) {
      event.preventDefault();
      setPendingFocus({ index: index + 1, caret: Math.min(start, (lines[index + 1] ?? "").length) });
    }
  }

  function onLinePaste(index: number, event: React.ClipboardEvent<HTMLTextAreaElement>) {
    const text = event.clipboardData.getData("text");
    if (!text.includes("\n")) return;
    event.preventDefault();
    const el = event.currentTarget;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const value = lines[index] ?? "";
    const pasted = text.replace(/\r\n?/g, "\n").split("\n");
    const first = pasted[0] ?? "";
    const last = pasted[pasted.length - 1] ?? "";
    const merged = [
      value.slice(0, start) + first,
      ...pasted.slice(1, -1),
      last + value.slice(end),
    ];
    setLines((prev) => {
      const next = [...prev];
      while (next.length <= index) next.push("");
      next.splice(index, 1, ...merged);
      return next;
    });
    setPendingFocus({
      index: index + merged.length - 1,
      caret: last.length,
    });
  }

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
    } else if (top < viewTop) {
      pad.scrollTop = top;
    } else if (top + el.offsetHeight > viewBottom) {
      pad.scrollTop = top + el.offsetHeight - pad.clientHeight;
    }
  }

  function focusLineEl(index: number, caret: number) {
    const el = rowRefs.current.get(index);
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
    const at = Math.min(caret, el.value.length);
    el.setSelectionRange(at, at);
  }

  useEffect(() => {
    if (!pendingFocus) return;
    focusLineEl(pendingFocus.index, pendingFocus.caret);
    scrollLineIntoPad(pendingFocus.index, "nearest");
    setPendingFocus(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFocus, lines]);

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
    night,
    effectiveLandscape,
    rotatedStage,
  ]);
  useEffect(() => {
    window.addEventListener("resize", resizeRows);
    return () => window.removeEventListener("resize", resizeRows);
  }, []);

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

  // Only the synced click over a track still uses Web Audio, and only
  // while the app is in front of you.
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

  function currentTrackPos(): number {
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
      if (loop.whole || loop.end <= loop.start) {
        return { key: `whole:${trackUrlStateRef.current}`, kind: "whole" };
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
    const posBefore = currentTrackPos();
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
    el.loop = true;
    el.volume = kind === "click" ? (clickRef.current ? 1 : 0) : volumeRef.current;
    el.src = src;
    el.load();
    if (kind === "click") {
      const loopSeconds =
        (sectionBarsRef.current * beatsRef.current * 60) / tempoRef.current;
      el.currentTime = Math.min(
        Math.max(0, clickFraction * loopSeconds),
        Math.max(0, loopSeconds - 0.01),
      );
    } else {
      const loop = loopRef.current;
      let pos = desiredPosRef.current || posBefore;
      if (!loop.whole && loop.end > loop.start && (pos >= loop.end || pos < loop.start)) {
        pos = loop.start;
      }
      el.currentTime = Math.max(0, pos - offset);
      desiredPosRef.current = pos;
    }
    if (oldBlob && oldBlob !== src) URL.revokeObjectURL(oldBlob);
    window.setTimeout(() => {
      swappingRef.current = false;
    }, 60);
    return true;
  }

  async function playElement(): Promise<boolean> {
    const el = trackElRef.current;
    if (!el) return false;
    askForPlaybackSession();
    try {
      await el.play();
      setPlaying(true);
      setBackgroundMsg("");
      return true;
    } catch {
      return false;
    }
  }

  function stopLoop() {
    intendedRef.current = false;
    const pos = currentTrackPos();
    trackElRef.current?.pause();
    if (trackUrlStateRef.current) {
      desiredPosRef.current = pos;
      setTrackTime(pos);
    } else if (trackElRef.current) {
      // The click stops back at bar one.
      trackElRef.current.currentTime = 0;
      setTrackTime(0);
    }
    setPlaying(false);
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused";
  }

  function startLoop() {
    intendedRef.current = true;
    recoverTriedRef.current = 0;
    setPlayingSectionStart(focusSection.start);
    if (trackUrlStateRef.current) {
      const loop = loopRef.current;
      let pos = desiredPosRef.current;
      if (!loop.whole && loop.end > loop.start && (pos >= loop.end || pos < loop.start)) {
        pos = loop.start;
        desiredPosRef.current = pos;
      }
      setTrackTime(pos);
    }
    void (async () => {
      await preparePlayback();
      if (!intendedRef.current) return;
      const ok = await playElement();
      if (!ok) {
        intendedRef.current = false;
        setPlaying(false);
        setTrackError(
          trackUrlStateRef.current
            ? "couldn't play that file. try mp3, wav or m4a."
            : "couldn't start the click. tap play again.",
        );
      }
    })();
  }

  const startLoopRef = useRef(startLoop);
  startLoopRef.current = startLoop;
  const stopLoopRef = useRef(stopLoop);
  stopLoopRef.current = stopLoop;

  useEffect(() => stopLoop, []);

  /* draft. in dep.: the same "no sound came out" guard as on stage. If
     play is on but the sound isn't moving for two seconds, it starts the
     sound again once; if that doesn't move either, it stops, ready where
     it was, with a note that stays until play is pressed again. Ten clean
     seconds give the one retry back. */
  const recoverTriedRef = useRef(0);
  const cleanSinceRef = useRef(0);
  useEffect(() => {
    if (!playing) return;
    const el = trackElRef.current;
    if (!el) return;
    let lastT = el.currentTime;
    let movedAt = performance.now();
    let busy = false;
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (busy) return;
      if (
        document.visibilityState === "hidden" ||
        swappingRef.current ||
        el.seeking ||
        el.paused ||
        !intendedRef.current
      ) {
        lastT = el.currentTime;
        movedAt = now;
        return;
      }
      if (el.currentTime !== lastT) {
        lastT = el.currentTime;
        movedAt = now;
        if (!cleanSinceRef.current) cleanSinceRef.current = now;
        else if (now - cleanSinceRef.current > 10000) recoverTriedRef.current = 0;
        return;
      }
      cleanSinceRef.current = 0;
      if (now - movedAt < 2000) return;
      busy = true;
      void (async () => {
        const pos = currentTrackPos();
        let ok = false;
        if (recoverTriedRef.current < 1) {
          recoverTriedRef.current += 1;
          setBackgroundMsg("the sound isn't moving. starting it again…");
          try {
            void audioRef.current?.resume().catch(() => undefined);
            desiredPosRef.current = pos;
            preparedKeyRef.current = "";
            swappingRef.current = true;
            await preparePlayback();
            await el.play();
            const t0 = el.currentTime;
            await new Promise((resolve) => window.setTimeout(resolve, 1000));
            ok = !el.paused && el.currentTime !== t0;
          } catch {
            ok = false;
          }
        }
        busy = false;
        lastT = el.currentTime;
        movedAt = performance.now();
        if (!intendedRef.current) return;
        if (ok) {
          setBackgroundMsg("the sound's going again.");
          return;
        }
        stopLoop();
        setBackgroundMsg(
          `no sound came out, so it's stopped, ready at ${fmtTime(pos)}. tap play to try again. on an iphone, check the silent switch and the volume.`,
        );
      })();
    }, 250);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  // draft. in dep.: the prototype's switches, remembered on this device
  useEffect(() => {
    remember("night", night);
    remember("syllables", showSyllables);
    remember("click", clickOn);
    remember("moreOpen", moreOpen);
    remember("flip", sideways);
    remember("volume", trackVolume);
    remember("trackClick", trackClickOn);
  }, [night, showSyllables, clickOn, moreOpen, sideways, trackVolume, trackClickOn]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT")) return;
      event.preventDefault();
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
    const next = Math.max(0, detection.firstBeat + delta);
    setDetection({ ...detection, firstBeat: next });
    if (detectionApplied) setBeatOffset(next);
  }

  function revertDetection() {
    if (!tempoBeforeDetection) return;
    tempoUserSetRef.current = true;
    setTempo(tempoBeforeDetection.tempo);
    setBeatOffset(tempoBeforeDetection.beatOffset);
    setDetectionApplied(false);
    setDetectionDismissed(true);
  }

  // The big way back: collapse the track and more, land in the pad.
  // Playback is untouched, the track keeps playing and looping.
  function goWrite() {
    setMoreOpen(false);
    setImportOpen(false);
    setTrackPanelOpen(false);
    const index = focusLine;
    const caret = (lines[index] ?? "").length;
    setPendingFocus({ index, caret });
    window.setTimeout(() => {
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
    const el = trackElRef.current;
    if (el && preparedKeyRef.current && preparedKindRef.current !== "click") {
      el.currentTime = Math.max(0, next - offsetRef.current);
    }
  }

  async function pickTrack(
    file: File | undefined,
    from: "file" | "song" | "old" = "file",
  ) {
    if (!file) return;
    // draft. in dep.: the loop this draft saved, if the file is coming back
    const restore = pendingRestoreRef.current;
    pendingRestoreRef.current = null;
    setTrackFrom(from);
    setMissingTrack("");
    stopLoop();
    preparedKeyRef.current = "";
    preparedKindRef.current = "";
    offsetRef.current = 0;
    desiredPosRef.current = 0;
    if (loopBlobUrlRef.current) URL.revokeObjectURL(loopBlobUrlRef.current);
    loopBlobUrlRef.current = null;
    if (trackUrlRef.current) URL.revokeObjectURL(trackUrlRef.current);
    const url = URL.createObjectURL(file);
    trackUrlRef.current = url;
    bufferRef.current = null;
    setPeaks([]);
    setTrackUrl(url);
    setTrackName(file.name);
    setTrackDuration(0);
    setTrackTime(0);
    setLoopWhole(true);
    setLoopStart(0);
    setLoopEnd(0);
    setBeatOffset(0);
    setTrackError("");
    // draft. in dep.: a track that comes back by itself (a dep. song's,
    // or on reopening) leaves the pad in front; one tap on track. opens it
    setTrackPanelOpen(from === "file");
    if (from === "file") setMoreOpen(false);
    setDetection(null);
    setDetectionStatus("listening");
    setDetectionApplied(false);
    setDetectionDismissed(false);
    setMarkMsg("");
    setWaveZoom(1);
    setWaveViewStart(0);
    setTempoBeforeDetection(null);
    // Decode locally for the waveform and seamless region looping.
    // If the format won't decode, the plain audio element still plays it.
    try {
      const ctx = ensureAudioCtx();
      if (!ctx) {
        setDetectionStatus("failed");
        return;
      }
      const bytes = await file.arrayBuffer();
      const buffer = await ctx.decodeAudioData(bytes.slice(0));
      if (trackUrlRef.current !== url) return;
      bufferRef.current = buffer;
      setTrackDuration(buffer.duration);
      setLoopEnd(buffer.duration);
      if (restore) applyRestore(restore, buffer.duration, file.name);
      const channel = buffer.getChannelData(0);
      const buckets = 720;
      const per = Math.max(1, Math.floor(channel.length / buckets));
      const nextPeaks: number[] = [];
      for (let i = 0; i < buckets; i++) {
        let peak = 0;
        const from = i * per;
        const step = Math.max(1, Math.floor(per / 64));
        for (let j = from; j < Math.min(channel.length, from + per); j += step) {
          peak = Math.max(peak, Math.abs(channel[j] ?? 0));
        }
        nextPeaks.push(peak);
      }
      const max = Math.max(...nextPeaks, 0.01);
      setPeaks(nextPeaks.map((p) => p / max));
      // Listen for the tempo. Yield first so "listening" can paint.
      await new Promise((resolve) => setTimeout(resolve, 30));
      if (trackUrlRef.current !== url) return;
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
      if (trackUrlRef.current === url) {
        setDetectionStatus("failed");
        if (restore) applyRestore(restore, 0, file.name);
      }
    }
  }

  function removeTrack(byUser = true) {
    if (byUser) {
      // draft. in dep.: removed on purpose, so the draft forgets that file
      pendingRestoreRef.current = null;
      setMissingTrack("");
      setSavedExtra((e) => ({ song: e.song ?? null, oldId: e.oldId ?? null }));
    }
    setTrackFrom(undefined);
    stopLoop();
    preparedKeyRef.current = "";
    preparedKindRef.current = "";
    offsetRef.current = 0;
    desiredPosRef.current = 0;
    if (loopBlobUrlRef.current) URL.revokeObjectURL(loopBlobUrlRef.current);
    loopBlobUrlRef.current = null;
    if (trackElRef.current) {
      trackElRef.current.removeAttribute("src");
      trackElRef.current.load();
    }
    bufferRef.current = null;
    setPeaks([]);
    if (trackUrlRef.current) URL.revokeObjectURL(trackUrlRef.current);
    trackUrlRef.current = null;
    setTrackUrl(null);
    setTrackName("");
    setTrackDuration(0);
    setTrackTime(0);
    setTrackError("");
    setTrackPanelOpen(true);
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

  useEffect(() => {
    const el = trackElRef.current;
    if (el && preparedKindRef.current !== "click") el.volume = trackVolume;
  }, [trackVolume]);

  useEffect(() => {
    const el = trackElRef.current;
    if (el && preparedKindRef.current === "click") el.volume = clickOn ? 1 : 0;
  }, [clickOn]);

  // When the loop selection (or the click's tempo, beats or bars)
  // changes, point the element at the new source. Debounced so
  // dragging a handle does not re-slice on every move; playback
  // carries on from the same place in the track, and if it was
  // playing it keeps playing, here or off-app.
  useEffect(() => {
    if (!trackUrl && !playingRef.current && preparedKindRef.current !== "click") {
      return;
    }
    const timer = setTimeout(() => {
      void (async () => {
        const wasIntended = intendedRef.current;
        await preparePlayback();
        if (wasIntended && intendedRef.current) await playElement();
      })();
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackUrl, loopWhole, loopStart, loopEnd, tempo, beatsPerBar, activeBars]);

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
      if (now - lastState > 200) {
        lastState = now;
        setTrackTime(pos);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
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
    set("play", () => startLoopRef.current());
    set("pause", () => stopLoopRef.current());
    set("stop", () => stopLoopRef.current());
    set("seekbackward", (details) => {
      seekTrack(currentTrackPos() - (details.seekOffset ?? 10));
    });
    set("seekforward", (details) => {
      seekTrack(currentTrackPos() + (details.seekOffset ?? 10));
    });
    set("seekto", (details) => {
      if (details.seekTime != null && preparedKindRef.current !== "slice") {
        seekTrack(offsetRef.current + details.seekTime);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, trackName, title, tempo]);

  // Moving off the app: save the words, leave the beat playing. Coming
  // back: if iOS stopped it anyway, pick it up once; if the phone
  // still says no, say so plainly instead of pretending.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        flushSave();
        return;
      }
      void audioRef.current?.resume().catch(() => undefined);
      const el = trackElRef.current;
      if (intendedRef.current && el && el.paused && preparedKeyRef.current) {
        void playElement().then((ok) => {
          if (!ok) {
            intendedRef.current = false;
            setPlaying(false);
            setBackgroundMsg(
              "ios stopped the beat while you were away. tap play and it picks up where it left off.",
            );
          }
        });
      }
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
      if (trackUrlRef.current) URL.revokeObjectURL(trackUrlRef.current);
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
      `marked [${kind} ${markBars} bars] in the pad at your cursor. loop unchanged. tap write. to see it.`,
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

  const plainText = title.trim() ? `${title.trim()}\n\n${body}` : body;
  const lrcText = lrcFromLines(lines, tempo, beatsPerBar, title, loopBars, beatOffset);

  async function doCopy(text: string, label: string) {
    if (!text.trim()) {
      setExportMsg("nothing to copy yet.");
      return;
    }
    setExportMsg((await copyText(text)) ? `${label} copied.` : "copy didn't work here. use download.");
  }

  function doDownload(name: string, text: string) {
    if (!text.trim()) {
      setExportMsg("nothing to download yet.");
      return;
    }
    download(name, text);
    setExportMsg("downloaded.");
  }

  /* ----- import words, e.g. from iPhone Notes ----- */

  function importedLines(text: string): string[] {
    const normalized = text.replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ");
    const out = normalized.split("\n");
    while (out.length > 0 && (out[out.length - 1] ?? "").trim() === "") out.pop();
    while (out.length > 0 && (out[0] ?? "").trim() === "") out.shift();
    return out;
  }

  async function pickImportFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setImportMsg("that file is too big for a lyric pad. a .txt or .md note is plenty.");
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
        `read ${file.name}. check it below, then choose where it goes. nothing is in the pad yet.`,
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
    const incoming = importedLines(importText);
    if (incoming.length === 0) {
      setImportMsg("nothing to import yet. paste the note, or open its file, first.");
      return;
    }
    if (bodyFromLines(incoming).length > 49000) {
      setImportMsg("that is longer than a draft can hold. import it in two parts.");
      return;
    }
    const hasWords = body.trim() !== "";
    if (mode === "replace" && hasWords && !confirmReplace) {
      setConfirmReplace(true);
      setImportMsg("replace throws away the words in this pad. tap replace again if that is what you want.");
      return;
    }
    let focusIndex = 0;
    if (mode === "new") {
      flushSave();
      loadDraft(null);
      if (importName.trim()) setTitle(importName.trim().slice(0, 120));
      setLines(incoming);
      focusIndex = 0;
    } else if (mode === "append" && hasWords) {
      const base = [...lines];
      while (base.length > 0 && (base[base.length - 1] ?? "").trim() === "") base.pop();
      focusIndex = base.length + 1;
      setLines([...base, "", ...incoming]);
    } else {
      setLines(incoming);
      focusIndex = 0;
    }
    setConfirmReplace(false);
    setImportOpen(false);
    setMoreOpen(false);
    setImportMsg("");
    setBackgroundMsg(
      mode === "new"
        ? "imported as a new draft. it saves itself."
        : mode === "append"
          ? "imported at the end of the pad. it saves itself."
          : "imported. it saves itself.",
    );
    setFocusLine(focusIndex);
    setPendingFocus({ index: focusIndex, caret: 0 });
  }

  /* ----- render ----- */

  const rootStyle = {
    "--bg": night ? "#231a15" : "#e8e2d8",
    "--text": night ? "#e8e2d8" : "#231a15",
    "--dim": night
      ? "color-mix(in srgb, #e8e2d8 55%, #231a15)"
      : "color-mix(in srgb, #231a15 55%, #e8e2d8)",
    "--border": night
      ? "color-mix(in srgb, #e8e2d8 24%, #231a15)"
      : "color-mix(in srgb, #231a15 20%, #e8e2d8)",
    // Brick as text: plain brick on ink is too dark to read at
    // night, so brick words (section markers included) lift
    // toward paper. Brick fills and borders stay brick.
    "--brick-text": night
      ? "color-mix(in srgb, #8a5240 45%, #e8e2d8)"
      : "#8a5240",
  } as CSSProperties;

  const drafts = draftsQuery.data?.drafts ?? [];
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
        <div className="flex gap-2">
          <button
            type="button"
            className="border border-[var(--text)] px-4 py-2"
            onClick={() => void draftsQuery.refetch()}
          >
            try again.
          </button>
          <button
            type="button"
            className="bg-[var(--brick)] px-4 py-2 text-[#e8e2d8]"
            onClick={() => {
              loadDraft(null);
              setLoaded(true);
            }}
          >
            write anyway.
          </button>
        </div>
      </div>
    );
  }

  const smallButton =
    "border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] active:bg-[var(--brick)] active:text-[#e8e2d8]";
  const toggleButton = (on: boolean) =>
    `border px-3 py-2 text-sm ${
      on
        ? "border-[var(--brick)] bg-[var(--brick)] text-[#e8e2d8]"
        : "border-[var(--border)] text-[var(--text)]"
    }`;
  // Section selector controls: at least 48px tall, thumb-sized.
  const bigStepButton =
    "flex min-h-12 min-w-12 flex-1 items-center justify-center border border-[var(--border)] text-2xl leading-none text-[var(--text)] active:bg-[var(--brick)] active:text-[#e8e2d8] disabled:opacity-35";

  const splitOpen =
    effectiveLandscape ||
    moreOpen ||
    importOpen ||
    Boolean(trackUrl && trackPanelOpen);
  const tallPanels =
    (effectiveLandscape || (trackUrl && trackPanelOpen) ? 1 : 0) +
    (moreOpen ? 1 : 0) +
    (importOpen ? 1 : 0);

  return (
    <div
      style={rootStyle}
      className={`app-root flex h-dvh flex-col bg-[var(--bg)] text-[var(--text)] ${
        night ? "app-night" : ""
      } ${effectiveLandscape ? "app-landscape" : ""} ${rotatedStage ? "app-rotated" : ""} ${
        splitOpen ? `app-split app-tall-${Math.max(1, tallPanels)}` : ""
      } ${importOpen ? "app-has-import" : ""} ${moreOpen ? "app-has-more" : ""}`}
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
      <header className="app-header pt-safe shrink-0 border-b border-[var(--border)]">
        <div className="mx-auto flex w-full app-inner max-w-3xl items-center gap-3 px-4 py-2">
          <input
            aria-label="draft title"
            value={title}
            maxLength={120}
            placeholder="untitled."
            onChange={(e) => setTitle(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-[var(--dim)]"
          />
          <p aria-live="polite" className="shrink-0 text-sm text-[var(--dim)]">
            {saveStatus}
          </p>
          <button
            type="button"
            aria-expanded={importOpen}
            aria-label="import words from notes or a file"
            className={`shrink-0 border px-3 py-2 text-sm ${
              importOpen
                ? "border-[var(--brick)] bg-[var(--brick)] text-[#e8e2d8]"
                : "border-[var(--border)] text-[var(--text)]"
            }`}
            onClick={() => {
              setImportOpen((v) => !v);
              setConfirmReplace(false);
            }}
          >
            import.
          </button>
          <button
            type="button"
            aria-pressed={night}
            aria-label="night mode"
            className={`shrink-0 border px-3 py-2 text-sm ${
              night
                ? "border-[var(--brick)] bg-[var(--brick)] text-[#e8e2d8]"
                : "border-[var(--border)] text-[var(--text)]"
            }`}
            onClick={() => setNight((v) => !v)}
          >
            night.
          </button>
          <button
            type="button"
            aria-pressed={sideways}
            aria-label="flip sideways. waveform beside the pad. if the app will not turn with the phone, this turns the page instead."
            title="flip sideways. waveform beside the pad."
            className={`shrink-0 border px-3 py-2 text-sm ${
              sideways
                ? "border-[var(--brick)] bg-[var(--brick)] text-[#e8e2d8]"
                : "border-[var(--border)] text-[var(--text)]"
            }`}
            onClick={() => setSideways((v) => !v)}
          >
            flip.
          </button>
        </div>
      </header>

      {/* instrumental */}
      <div
        className={`app-track shrink-0 border-b border-[var(--border)] ${
          trackUrl && effectiveTrackOpen ? "max-h-[54dvh] overflow-y-auto" : ""
        }`}
      >
        <div className="mx-auto w-full app-inner max-w-3xl px-3 py-2 sm:px-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac"
            aria-label="choose an instrumental audio file"
            className="hidden"
            onChange={(e) => {
              void pickTrack(e.target.files?.[0], "file");
              e.target.value = "";
            }}
          />
          {/* The one media element everything plays through, so the
              beat keeps going when you leave the app or lock the
              phone, with lock-screen play and pause. */}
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
                setLoopEnd((prev) => (prev > 0 && prev <= d ? prev : d));
              }
            }}
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              // Fallback region loop for files that would not decode
              // into a slice: seek back at the end of the region.
              if (
                preparedKindRef.current === "seek" &&
                !loopWhole &&
                loopEnd > loopStart &&
                el.currentTime >= loopEnd
              ) {
                el.currentTime = loopStart;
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
            onPlay={() => setPlaying(true)}
            onPause={() => {
              if (!swappingRef.current) setPlaying(false);
            }}
            onEnded={(e) => {
              if (intendedRef.current) {
                e.currentTarget.currentTime = 0;
                void playElement();
              } else {
                setPlaying(false);
              }
            }}
            onError={() => {
              if (!preparedKeyRef.current || swappingRef.current) return;
              setPlaying(false);
              if (intendedRef.current) {
                intendedRef.current = false;
                setTrackError("couldn't play that file. try mp3, wav or m4a.");
              }
            }}
          />
          {!trackUrl ? (
            <div className="flex flex-wrap items-center gap-2">
              {missingTrack && (
                <p aria-live="polite" className="w-full border border-[var(--brick)] px-3 py-2 text-base">
                  {missingTrack}
                </p>
              )}
              <button
                type="button"
                aria-label="add instrumental"
                className="shrink-0 bg-[var(--brick)] px-4 py-2 text-base text-[#e8e2d8]"
                onClick={() => fileInputRef.current?.click()}
              >
                + add instrumental.
              </button>
              <button
                type="button"
                aria-label="import words from iphone notes"
                className="shrink-0 border border-[var(--border)] px-3 py-2 text-base text-[var(--text)]"
                onClick={() => setImportOpen(true)}
              >
                import words.
              </button>
              <p className="min-w-0 text-sm text-[var(--dim)]">
                pick an mp3, wav or m4a from this device and write to it. it stays here, no
                upload. draft listens for its tempo, you confirm it. the beat keeps playing
                when you leave the app or lock the phone, where ios allows. no track, play is
                the click.
              </p>
            </div>
          ) : !effectiveTrackOpen ? (
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-base" title={trackName}>
                <span className="text-[var(--brick-text)]">instrumental.</span> {trackName}{" "}
                <span className="text-sm text-[var(--dim)]">{tempo} bpm.</span>
              </p>
              <span className="shrink-0 text-sm tabular-nums text-[var(--dim)]">
                {fmtTime(trackTime)} / {fmtTime(trackDuration)}
              </span>
              {detection && !detectionApplied && !detectionDismissed && (
                <button
                  type="button"
                  aria-label={`use heard tempo ${detection.bpm} bpm`}
                  className="shrink-0 bg-[var(--brick)] px-3 py-2 text-sm text-[#e8e2d8]"
                  onClick={acceptDetection}
                >
                  heard {detection.bpm} bpm. use it.
                </button>
              )}
              <button
                type="button"
                aria-label="open instrumental track controls"
                className={`${smallButton} shrink-0`}
                onClick={() => setTrackPanelOpen(true)}
              >
                track.
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-base" title={trackName}>
                  <span className="text-[var(--brick-text)]">instrumental.</span> {trackName}
                </p>
                <span className="shrink-0 text-sm tabular-nums text-[var(--dim)]">
                  {fmtTime(trackTime)} / {fmtTime(trackDuration)}
                </span>
                <button
                  type="button"
                  aria-label="replace instrumental"
                  className={`${smallButton} shrink-0`}
                  onClick={() => fileInputRef.current?.click()}
                >
                  replace.
                </button>
                <button
                  type="button"
                  aria-label="remove instrumental"
                  className={`${smallButton} shrink-0`}
                  onClick={() => removeTrack(true)}
                >
                  remove.
                </button>
              </div>
              {detectionStatus === "listening" && (
                <p aria-live="polite" className="border border-[var(--border)] px-3 py-2 text-base">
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
                  className="detection-box flex flex-col gap-2 border border-[var(--brick)] px-3 py-2"
                >
                  <p className="text-lg">
                    heard about {detection.bpm} bpm. {detectionConfidenceWord}{" "}
                    <span className="text-sm text-[var(--dim)]">
                      {Math.round(detection.confidence * 100)}% sure. tempo now {tempo} bpm.
                    </span>
                  </p>
                  <p className="text-sm text-[var(--dim)]">
                    {detectionApplied
                      ? "using it, with the first beat below. half or double if it heard the wrong level."
                      : `your tempo is still ${tempo} bpm. nothing changes until you say so.`}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {!detectionApplied && (
                      <button
                        type="button"
                        aria-label={`use heard tempo ${detection.bpm} bpm`}
                        className="bg-[var(--brick)] px-4 py-3 text-base text-[#e8e2d8]"
                        onClick={acceptDetection}
                      >
                        use {detection.bpm} bpm.
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="half the heard tempo"
                      className={smallButton}
                      disabled={Math.round(detection.bpm / 2) < 40}
                      onClick={() => scaleDetection(0.5)}
                    >
                      half. {Math.round(detection.bpm / 2)}
                    </button>
                    <button
                      type="button"
                      aria-label="double the heard tempo"
                      className={smallButton}
                      disabled={detection.bpm * 2 > 240}
                      onClick={() => scaleDetection(2)}
                    >
                      double. {detection.bpm * 2}
                    </button>
                    <button type="button" className={smallButton} onClick={tapTempo}>
                      tap instead.
                    </button>
                    {detectionApplied && tempoBeforeDetection ? (
                      <button type="button" className={smallButton} onClick={revertDetection}>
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
                  </div>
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
                    <span className="text-[var(--dim)]">
                      that is the beat grid. shift a beat if bar one lands elsewhere.
                    </span>
                  </div>
                </div>
              )}
              <div
                ref={timelineRef}
                role="slider"
                aria-label="instrumental timeline. tap a bar to start the loop there, hold and push left or right to slide the track under the loop markers, drag the in and out handles to trim it, pinch to zoom the waveform."
                aria-valuemin={0}
                aria-valuemax={Math.round(trackDuration)}
                aria-valuenow={Math.round(trackTime)}
                aria-valuetext={`${fmtTime(trackTime)} of ${fmtTime(trackDuration)}`}
                tabIndex={0}
                className="waveform-box relative h-24 w-full cursor-grab touch-none select-none overflow-hidden border border-[var(--border)] active:cursor-grabbing"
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
                    // A tap, not a push: start the loop at this
                    // bar, length unchanged. Taps on the blank
                    // past either end of the file do nothing.
                    const t = timelineTime(e.clientX, e.clientY);
                    if (t >= 0 && t <= trackDuration) tapBarSetStart(t);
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
                  {/* waveform: svg bars scale crisply at any zoom */}
                  <svg
                    className="absolute inset-0 h-full w-full"
                    viewBox={`0 0 ${Math.max(1, peaks.length || 120)} 100`}
                    preserveAspectRatio="none"
                  >
                    {(peaks.length > 0 ? peaks : Array.from({ length: 120 }, () => 0.12)).map(
                      (peak, i) => {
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
                      },
                    )}
                  </svg>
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
                      <span className="whitespace-nowrap bg-[var(--brick)] px-2 py-1 text-xs leading-none text-[#e8e2d8]">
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
                      aria-label="drag loop start handle"
                      className="absolute inset-y-0 z-10 flex w-14 min-w-14 -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center"
                      style={{ left: `${pctInView(loopStart)}%` }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        beginWavePointer(e, "start");
                      }}
                    >
                      <span className="flex h-14 w-9 flex-col items-center justify-center gap-0.5 bg-[var(--brick)] text-sm leading-none text-[#e8e2d8]">
                        <span aria-hidden="true">◂</span>
                        <span className="text-[10px]">in</span>
                      </span>
                    </div>
                    <div
                      role="button"
                      aria-label="drag loop end handle"
                      className="absolute inset-y-0 z-20 flex w-14 min-w-14 -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center"
                      style={{ left: `${pctInView(loopEnd)}%` }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        beginWavePointer(e, "end");
                      }}
                    >
                      <span className="flex h-14 w-9 flex-col items-center justify-center gap-0.5 bg-[var(--brick)] text-sm leading-none text-[#e8e2d8]">
                        <span aria-hidden="true">▸</span>
                        <span className="text-[10px]">out</span>
                      </span>
                    </div>
                  </>
                )}
              </div>
              {/* section selector: big steppers and length presets,
                  right under the waveform where the thumb already is */}
              <div className="flex flex-col gap-2 border border-[var(--brick)] px-3 py-2">
                {loopWhole ? (
                  <p className="text-base">
                    pick a section.{" "}
                    <span className="text-sm text-[var(--dim)]">
                      tap a bar on the waveform to start there, or pick a
                      length from bar one. then hold the waveform and push
                      to slide the track under the markers.
                    </span>
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1.5 border border-[var(--border)] px-2 py-2">
                      <p className="flex items-baseline justify-between text-sm">
                        start.
                        <span aria-live="polite" className="text-base tabular-nums">
                          bar {Math.max(1, selectionStartBar)}
                        </span>
                      </p>
                      <div className="flex gap-2">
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
                    </div>
                    <div className="flex flex-col gap-1.5 border border-[var(--border)] px-2 py-2">
                      <p className="flex items-baseline justify-between text-sm">
                        length.
                        <span aria-live="polite" className="text-base tabular-nums">
                          {selectionWholeBars
                            ? `${Math.round(loopBarsCount)} ${Math.round(loopBarsCount) === 1 ? "bar" : "bars"}`
                            : `${loopBarsCount.toFixed(1)} bars`}
                        </span>
                      </p>
                      <div className="flex gap-2">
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
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-4 gap-2">
                  {[2, 4, 8, 16].map((bars) => {
                    const active =
                      !loopWhole &&
                      selectionWholeBars &&
                      Math.round(loopBarsCount) === bars;
                    const fits =
                      bars * syncBarSeconds <=
                      loopEndCap() - loopFloor() + 0.01;
                    return (
                      <button
                        key={bars}
                        type="button"
                        aria-pressed={active}
                        aria-label={
                          loopWhole
                            ? `loop ${bars} bars from bar one`
                            : `set loop length to ${bars} bars`
                        }
                        disabled={!fits}
                        className={`min-h-12 border px-2 text-base tabular-nums disabled:opacity-35 ${
                          active
                            ? "border-[var(--brick)] bg-[var(--brick)] text-[#e8e2d8]"
                            : "border-[var(--border)] text-[var(--text)] active:bg-[var(--brick)] active:text-[#e8e2d8]"
                        }`}
                        onClick={() => setLoopLengthBars(bars)}
                      >
                        {bars} bars.
                      </button>
                    );
                  })}
                </div>
                {!loopWhole && (
                  <p aria-live="polite" className="text-sm text-[var(--dim)]">
                    {selectionWholeBars && loopStart >= beatOffset - 0.01
                      ? `bars ${Math.max(1, selectionStartBar)}–${selectionEndBar}. `
                      : ""}
                    hold the waveform and push left or right to slide the
                    track under the markers. tap a bar to start there,
                    drag the in/out handles to trim.
                  </p>
                )}
              </div>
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
                  aria-label="zoom waveform to selection"
                  className={smallButton}
                  disabled={loopWhole || loopEnd <= loopStart}
                  onClick={zoomToSelection}
                >
                  zoom to selection.
                </button>
                <button
                  type="button"
                  aria-label="reset waveform zoom, fit whole track"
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
                      className="min-w-0 flex-1 accent-[#8a5240]"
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
              <p className="text-sm text-[var(--dim)]">
                tap a bar to start the loop there, same length. hold the waveform and push
                left or right and the track slides under the markers, which stay put; only
                the big in/out handles move the markers. pinch with two fingers to zoom, pan
                slider to look along it, fit whole track to bring the whole file back. the
                numbered lines are bars, counted from the first beat at {tempo} bpm. snap
                bar is on by default, so the loop lands on whole bars and buzzes as it crosses
                them.
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
                <span className="text-base">snap.</span>
                <button
                  type="button"
                  aria-pressed={snapMode === "off"}
                  aria-label="snap off"
                  className={toggleButton(snapMode === "off")}
                  onClick={() => applySnapMode("off")}
                >
                  off.
                </button>
                <button
                  type="button"
                  aria-pressed={snapMode === "beat"}
                  aria-label="snap to beat"
                  className={toggleButton(snapMode === "beat")}
                  onClick={() => applySnapMode("beat")}
                >
                  beat.
                </button>
                <button
                  type="button"
                  aria-pressed={snapMode === "bar"}
                  aria-label="snap to bar"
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
                  aria-label="buzz when a loop handle lands on a new bar"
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
                  aria-label="loop the whole instrumental"
                  className={toggleButton(loopWhole)}
                  onClick={() => setLoopWhole(true)}
                >
                  loop whole track.
                </button>
                <button
                  type="button"
                  aria-pressed={!loopWhole}
                  aria-label="loop part of the instrumental"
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
                          · bars {selectionStartBar}–{selectionEndBar}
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
                    aria-label="clear selection"
                    className={smallButton}
                    onClick={() => setLoopWhole(true)}
                  >
                    clear.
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
                    className="w-20 accent-[#8a5240]"
                    onChange={(e) => setTrackVolume(Number(e.target.value))}
                  />
                </label>
              </div>
              <div className="flex flex-col gap-2 border border-[var(--brick)] px-3 py-2">
                <p className="text-base">
                  mark this {loopWhole ? "track" : "loop"} as.{" "}
                  <span className="text-sm text-[var(--dim)]">
                    {Math.abs(markBarsExact - markBars) < 0.01
                      ? `${markBars} ${markBars === 1 ? "bar" : "bars"}`
                      : `about ${markBarsExact.toFixed(1)} bars, marked as ${markBars}`}
                    {!loopWhole &&
                    selectionWholeBars &&
                    loopStart >= beatOffset - 0.01
                      ? `, bars ${selectionStartBar}–${selectionEndBar}`
                      : ""}
                    . goes in the pad at your cursor. the loop stays as it is.
                  </span>
                </p>
                <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-4">
                  {(
                    ["verse", "chorus", "bridge", "instrumental"] as const
                  ).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      aria-label={`mark this ${loopWhole ? "track" : "loop"} as ${kind}, ${markBars} bars`}
                      className="border border-[var(--border)] px-2 py-2.5 text-base text-[var(--text)] active:bg-[var(--brick)] active:text-[#e8e2d8]"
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
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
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
                  aria-label="synced click"
                  className={toggleButton(trackClickOn)}
                  onClick={() => setTrackClickOn((v) => !v)}
                >
                  click {trackClickOn ? "on." : "off."}
                </button>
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
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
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
                  onClick={() => setBeatOffset((o) => o + 0.02)}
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
                <span className="text-[var(--dim)]">
                  tap tempo on the beat while it plays to set bpm and first beat together, or
                  use the heard tempo above. sections advance by bars from the first beat.
                </span>
              </div>
              )}
              <p className="text-sm text-[var(--dim)]">
                press play below and write over it. the file never leaves this device. the
                beat keeps playing when you leave the app or lock the phone, where ios
                allows, and the lock screen gets play and pause. if ios stops it anyway,
                come back and tap play. [instrumental] markers below are just structure in
                the words.
              </p>
            </div>
          )}
          {trackError && (
            <p aria-live="polite" className="pt-1 text-sm text-[var(--brick-text)]">
              {trackError}
            </p>
          )}
        </div>
      </div>

      {/* import words, e.g. from iPhone Notes */}
      {importOpen && (
        <section
          aria-label="import words"
          className="app-import max-h-[64dvh] shrink-0 overflow-y-auto border-b border-[var(--brick)]"
        >
          <div className="mx-auto flex w-full app-inner max-w-3xl flex-col gap-2 px-3 py-3 sm:px-4">
            <div className="flex items-center gap-2">
              <h2 className="flex-1 text-lg">import words.</h2>
              <button
                type="button"
                aria-label="close import"
                className={smallButton}
                onClick={() => setImportOpen(false)}
              >
                close.
              </button>
            </div>
            <p className="text-sm text-[var(--dim)]">
              from iphone notes: open the note, tap share, then save to files. then open
              that file here. or select all in the note, copy, and paste below. draft
              cannot read notes directly, ios does not allow it, so the file or the paste
              is the way in.
            </p>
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
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-label="open a txt or md file from notes"
                className="bg-[var(--brick)] px-2 py-2.5 text-base text-[#e8e2d8]"
                onClick={() => importFileRef.current?.click()}
              >
                open .txt / .md file.
              </button>
              <button
                type="button"
                aria-label="paste words from the clipboard"
                className="border border-[var(--border)] px-2 py-2.5 text-base text-[var(--text)]"
                onClick={() => void pasteFromClipboard()}
              >
                paste from clipboard.
              </button>
            </div>
            <label className="text-sm text-[var(--dim)]" htmlFor="import-words-box">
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
              className="w-full resize-y border border-[var(--border)] bg-transparent px-3 py-2 text-lg leading-[1.4] outline-none placeholder:text-[var(--dim)]"
            />
            {importText.trim() && (
              <p aria-live="polite" className="app-footer-status min-w-0 text-sm text-[var(--dim)]">
                {importedLines(importText).length}{" "}
                {importedLines(importText).length === 1 ? "line" : "lines"} ready
                {importName ? `, from ${importName}` : ""}. markers like [verse] come
                across as sections.
              </p>
            )}
            <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-3">
              <button
                type="button"
                aria-label="import as a new draft"
                className="border border-[var(--border)] px-3 py-3 text-base text-[var(--text)] active:bg-[var(--brick)] active:text-[#e8e2d8]"
                onClick={() => doImport("new")}
              >
                new draft.
              </button>
              <button
                type="button"
                aria-label="append imported words to this pad"
                className="border border-[var(--border)] px-3 py-3 text-base text-[var(--text)] active:bg-[var(--brick)] active:text-[#e8e2d8]"
                onClick={() => doImport("append")}
              >
                add to this pad.
              </button>
              <button
                type="button"
                aria-label="replace this pad with imported words"
                className={`px-3 py-3 text-base ${
                  confirmReplace
                    ? "bg-[var(--brick)] text-[#e8e2d8]"
                    : "border border-[var(--border)] text-[var(--text)]"
                }`}
                onClick={() => doImport("replace")}
              >
                {confirmReplace ? "replace for good." : "replace this pad."}
              </button>
            </div>
            <p className="text-sm text-[var(--dim)]">
              nothing is overwritten until you choose. replace asks twice.
            </p>
            {importMsg && (
              <p aria-live="polite" className="text-sm text-[var(--brick-text)]">
                {importMsg}
              </p>
            )}
          </div>
        </section>
      )}

      {/* the pad */}
      <main ref={padRef} className="app-pad relative min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full app-inner max-w-3xl px-2 py-2 sm:px-4">
          {Array.from({ length: displayCount }, (_, i) => {
            const value = lines[i] ?? "";
            const marker = parseMarker(value);
            const count = showSyllables && !marker ? syllables(value) : 0;
            const inPlayingSection =
              playing && i >= playingSection.start && i < playingSection.end;
            return (
              <div
                key={i}
                className={`grid items-start ${showSyllables ? "grid-cols-[1fr_2rem]" : "grid-cols-[1fr]"} ${
                  marker && i > 0 ? "mt-5" : ""
                }`}
                style={
                  inPlayingSection
                    ? { background: "color-mix(in srgb, var(--brick) 13%, transparent)" }
                    : i === focusLine
                      ? { background: "color-mix(in srgb, var(--text) 4%, transparent)" }
                      : undefined
                }
              >
                <textarea
                  ref={(el) => {
                    if (el) rowRefs.current.set(i, el);
                    else rowRefs.current.delete(i);
                  }}
                  aria-label={marker ? `${marker.name} marker, line ${i + 1}` : `line ${i + 1}`}
                  value={value}
                  rows={1}
                  placeholder={i === 0 ? "write here. however it comes." : undefined}
                  onChange={(e) => setLine(i, e.target.value.replace(/\n/g, " "))}
                  onKeyDown={(e) => onLineKeyDown(i, e)}
                  onPaste={(e) => onLinePaste(i, e)}
                  onFocus={() => setFocusLine(i)}
                  className={`pad-line min-h-[2.75rem] w-full resize-none overflow-hidden bg-transparent px-3 py-1 text-[22px] leading-[1.45] outline-none placeholder:text-[var(--dim)] ${
                    marker
                      ? "pad-marker font-medium tracking-wide text-[var(--brick-text)]"
                      : "text-[var(--text)]"
                  }`}
                />
                {showSyllables && (
                  <span
                    aria-hidden="true"
                    title={count ? `${count} syllables` : undefined}
                    className="pt-2 text-left text-xs tabular-nums text-[var(--dim)]"
                  >
                    {count > 0 ? count : ""}
                  </span>
                )}
              </div>
            );
          })}
          <p className="px-3 py-3 text-sm text-[var(--dim)]">
            write however it comes. blank lines are fine. a marker starts a section, and play
            loops the section you're in. the small number is syllables, roughly.
          </p>
        </div>
      </main>

      {/* insert a section */}
      <div className="app-insert shrink-0 border-t border-[var(--border)]">
        <div className="mx-auto flex w-full app-inner max-w-3xl flex-col gap-2 px-3 py-2 sm:px-4">
          {focusMarker && (
            <div className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate text-[var(--brick-text)]">
                {focusMarker.name}. bars.
              </span>
              <button
                type="button"
                aria-label={`one bar fewer for ${focusMarker.name}`}
                className={`${smallButton} w-10`}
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
                className={`${smallButton} w-10`}
                onClick={() => {
                  setMarkerBars(focusLine, sectionDuration(focusSection, loopBars) + 1);
                  tick(15, true);
                }}
              >
                +
              </button>
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="insert verse marker"
              className="flex-1 whitespace-nowrap border border-[var(--border)] px-1 py-2 text-[13px] text-[var(--text)] active:bg-[var(--brick)] active:text-[#e8e2d8]"
              onClick={() => insertMarker("verse")}
            >
              + verse.
            </button>
            <button
              type="button"
              aria-label="insert chorus marker"
              className="flex-1 whitespace-nowrap border border-[var(--border)] px-1 py-2 text-[13px] text-[var(--text)] active:bg-[var(--brick)] active:text-[#e8e2d8]"
              onClick={() => insertMarker("chorus")}
            >
              + chorus.
            </button>
            <button
              type="button"
              aria-label="insert bridge marker"
              className="flex-1 whitespace-nowrap border border-[var(--border)] px-1 py-2 text-[13px] text-[var(--text)] active:bg-[var(--brick)] active:text-[#e8e2d8]"
              onClick={() => insertMarker("bridge")}
            >
              + bridge.
            </button>
            <button
              type="button"
              aria-label="insert instrumental marker"
              className="flex-[1.6] whitespace-nowrap border border-[var(--border)] px-1 py-2 text-[13px] text-[var(--text)] active:bg-[var(--brick)] active:text-[#e8e2d8]"
              onClick={() => insertMarker("instrumental")}
            >
              + instrumental.
            </button>
          </div>
        </div>
      </div>

      {/* more */}
      {moreOpen && (
        <section
          aria-label="more"
          className="app-more max-h-[46dvh] shrink-0 overflow-y-auto border-t border-[var(--border)]"
        >
          <div className="mx-auto flex w-full app-inner max-w-3xl flex-col gap-5 px-4 py-4">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-base">drafts.</h2>
                {/* draft. in dep.: the way back to dep. */}
                <a
                  href="/stage/"
                  onClick={() => flushSave()}
                  className="ml-auto mr-2 flex min-h-11 items-center border border-[var(--border)] px-3 text-sm text-[var(--text)]"
                >
                  back to dep.
                </a>
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => {
                    stopLoop();
                    flushSave();
                    loadDraft(null);
                    setPendingFocus({ index: 0, caret: 0 });
                  }}
                >
                  new draft.
                </button>
              </div>
              {drafts.length === 0 ? (
                <p className="text-sm text-[var(--dim)]">nothing saved yet. start writing and it saves itself.</p>
              ) : (
                <ul className="flex flex-col">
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
                        className="flex items-center gap-2 border-b border-[var(--border)] py-1"
                      >
                        <button
                          type="button"
                          aria-label={`open draft ${label}`}
                          className="min-w-0 flex-1 truncate py-2 text-left text-base"
                          onClick={() => {
                            if (draft.id !== activeId) {
                              stopLoop();
                              flushSave();
                              loadDraft(draft);
                            }
                            setMoreOpen(false);
                          }}
                        >
                          <span className={draft.id === activeId ? "text-[var(--brick-text)]" : undefined}>
                            {label}
                          </span>{" "}
                          <span className="text-sm text-[var(--dim)]">{when}.</span>
                        </button>
                        {confirmDeleteId === draft.id ? (
                          <>
                            <button
                              type="button"
                              aria-label={`confirm delete ${label}`}
                              className="shrink-0 bg-[var(--brick)] px-3 py-2 text-sm text-[#e8e2d8]"
                              onClick={() => {
                                if (draft.id === activeId) stopLoop();
                                deleteMutation.mutate(draft.id);
                              }}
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
                            className="shrink-0 px-2 py-2 text-sm text-[var(--dim)]"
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

            <div>
              <h2 className="mb-2 text-base">beat.</h2>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={toggleButton(beatsPerBar === 4)} onClick={() => setBeatsPerBar(4)}>
                  4 beats a bar.
                </button>
                <button type="button" className={toggleButton(beatsPerBar === 3)} onClick={() => setBeatsPerBar(3)}>
                  3 beats a bar.
                </button>
                <button type="button" className={smallButton} onClick={tapTempo}>
                  tap tempo.
                </button>
                <button
                  type="button"
                  aria-pressed={clickOn}
                  className={toggleButton(clickOn)}
                  onClick={() => setClickOn((v) => !v)}
                >
                  click {clickOn ? "on." : "off."}
                </button>
              </div>
              <p className="mt-2 text-sm text-[var(--dim)]">
                with no instrumental loaded, play loops the section you're in as a click. the
                loud click is bar one. with a track loaded, play plays the track instead. a
                marker can carry its bars, like [instrumental 4 bars] or [verse 8 bars].
              </p>
            </div>

            <div>
              <h2 className="mb-2 text-base">pad.</h2>
              <div className="flex flex-wrap gap-2">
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
                  aria-pressed={night}
                  className={toggleButton(night)}
                  onClick={() => setNight((v) => !v)}
                >
                  night {night ? "on." : "off."}
                </button>
                <button
                  type="button"
                  aria-pressed={hapticsOn}
                  aria-label="buzz when a loop handle lands on a new bar"
                  className={toggleButton(hapticsOn)}
                  onClick={() => setHapticsOn((v) => !v)}
                >
                  buzz on bars {hapticsOn ? "on." : "off."}
                </button>
                <button
                  type="button"
                  aria-label="test the buzz"
                  disabled={!hapticsOn}
                  className={`${smallButton} disabled:opacity-40`}
                  onClick={() => tick([25, 50, 25], true)}
                >
                  test buzz.
                </button>
                <button
                  type="button"
                  aria-pressed={sideways}
                  aria-label="flip sideways. waveform beside the pad."
                  className={toggleButton(sideways)}
                  onClick={() => setSideways((v) => !v)}
                >
                  flip {sideways ? "on." : "off."}
                </button>
                {confirmClear ? (
                  <>
                    <button
                      type="button"
                      className="bg-[var(--brick)] px-3 py-2 text-sm text-[#e8e2d8]"
                      onClick={() => {
                        stopLoop();
                        setLines([""]);
                        setFocusLine(0);
                        setConfirmClear(false);
                        setPendingFocus({ index: 0, caret: 0 });
                      }}
                    >
                      clear every line.
                    </button>
                    <button type="button" className={smallButton} onClick={() => setConfirmClear(false)}>
                      keep writing.
                    </button>
                  </>
                ) : (
                  <button type="button" className={smallButton} onClick={() => setConfirmClear(true)}>
                    clear the pad.
                  </button>
                )}
              </div>
              <p className="mt-2 text-sm text-[var(--dim)]">
                buzz on bars gives a short tick when a loop handle lands on a new
                bar, when the loop changes length, and when you mark a section.{" "}
                {vibrateSupported
                  ? "this phone or browser can vibrate, so the tick is a real buzz."
                  : "iphone safari gives web pages no vibrate switch, so the tick uses the one haptic ios allows a page. in some in-app browsers it may stay silent. test buzz. tells you."}{" "}
                flip puts the waveform beside the pad, sideways. turning the phone
                should do it on its own. if the app will not turn with the phone,
                flip turns the page instead. turn the phone to match, and flip
                again to come back.
              </p>
            </div>

            <div>
              <h2 className="mb-2 text-base">take it with you.</h2>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={smallButton} onClick={() => void doCopy(plainText, "words")}>
                  copy words.
                </button>
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => doDownload(`${fileStem(title)}.txt`, plainText)}
                >
                  download .txt
                </button>
                <button type="button" className={smallButton} onClick={() => void doCopy(lrcText, "timed words")}>
                  copy .lrc
                </button>
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => doDownload(`${fileStem(title)}.lrc`, lrcText)}
                >
                  download .lrc
                </button>
              </div>
              <p className="mt-2 text-sm text-[var(--dim)]">
                .lrc times each section at {tempo} bpm from the first beat. lines spread
                across their section, and instrumental markers keep their bars. a section
                that doesn't say its bars, like [verse] rather than [verse 8 bars], stays
                untimed. ready for dep. or ident.
              </p>
              {exportMsg && (
                <p aria-live="polite" className="mt-2 text-sm text-[var(--brick-text)]">
                  {exportMsg}
                </p>
              )}
              <DepWords
                body={body}
                songId={savedExtra.song ?? null}
                smallButton={smallButton}
                onSong={(id) => setSavedExtra((e) => ({ ...e, song: id }))}
              />
            </div>
          </div>
        </section>
      )}

      {/* big play and the big way back to the words, side by side
          whenever a dropdown, the waveform or more is open */}
      {(effectiveLandscape ||
        moreOpen ||
        importOpen ||
        (trackUrl && trackPanelOpen)) && (
        <div className="app-write-row shrink-0 border-t border-[var(--border)] bg-[var(--bg)]">
          <div className="mx-auto grid w-full app-inner max-w-3xl grid-cols-2 gap-2 px-3 py-2 sm:px-4">
            <button
              type="button"
              aria-label={
                playing
                  ? trackUrl
                    ? "big pause button. pause the instrumental."
                    : "big stop button. stop the loop."
                  : trackUrl
                    ? "big play button. play the instrumental."
                    : "big play button. play the loop."
              }
              aria-pressed={playing}
              onClick={() => (playing ? stopLoop() : startLoop())}
              className="app-big-btn flex items-center justify-center gap-3 bg-[var(--text)] px-4 py-4 text-[var(--bg)]"
            >
              <span aria-hidden="true" className="text-2xl leading-none">
                {playing ? "❚❚" : "▶"}
              </span>
              <span className="app-big-label text-3xl leading-none">
                {playing ? (trackUrl ? "pause." : "stop.") : "play."}
              </span>
              <span className="app-big-sub text-sm">
                {playing
                  ? "tap to stop it here."
                  : trackUrl
                    ? "the instrumental, looping."
                    : "the click loop."}
              </span>
            </button>
            <button
              type="button"
              aria-label="write. back to the writing pad."
              onClick={goWrite}
              className="app-big-btn flex items-center justify-center gap-3 bg-[var(--brick)] px-4 py-4 text-[#e8e2d8]"
            >
              <span className="app-big-label text-3xl leading-none">write.</span>
              <span className="app-big-sub text-sm">
                {trackUrl && playing
                  ? "back to the words. the track keeps playing."
                  : "back to the words."}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* sticky play / loop bar */}
      <footer className="app-footer pb-safe shrink-0 border-t border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto w-full app-inner max-w-3xl px-3 pt-2 sm:px-4">
          <div className="flex items-center justify-between pb-1">
            <p aria-live="polite" className="app-footer-status min-w-0 text-sm text-[var(--dim)]">
              {trackUrl
                ? playing
                  ? `instrumental playing. ${fmtTime(trackTime)} of ${fmtTime(trackDuration)}${loopWhole ? ", looping whole track" : `, looping ${selectionWholeBars ? `${Math.round(loopBarsCount)} bars` : `${loopBarsCount.toFixed(1)} bars`}, ${fmtTime(loopStart)}–${fmtTime(loopEnd)}`}. ${activeLabel}, bar ${Math.min(activeBars, syncedBarInSection + 1)} of ${activeBars}, ${tempo} bpm.`
                  : detection && !detectionApplied && !detectionDismissed
                    ? `instrumental ready. heard about ${detection.bpm} bpm. use it above, or press write.`
                    : `instrumental ready. play writes over ${trackName}.`
                : playing
                  ? `${activeLabel}. bar ${(Math.floor(trackTime / barSeconds) % activeBars) + 1} of ${activeBars}.`
                  : `play loops ${activeLabel}. ${activeBars} ${activeBars === 1 ? "bar" : "bars"}.`}
            </p>
            {backgroundMsg && (
              <p aria-live="polite" className="max-w-[45%] text-right text-sm text-[var(--brick-text)]">
                {backgroundMsg}
              </p>
            )}
            <div aria-hidden="true" className="flex items-center gap-1.5">
              {Array.from({ length: beatsPerBar }, (_, i) => (
                <span
                  key={i}
                  className="block h-2.5 w-2.5"
                  style={{
                    background:
                      playing &&
                      i ===
                        (trackUrl
                          ? ((Math.floor((trackTime - beatOffset) / (60 / tempo)) %
                              beatsPerBar) +
                              beatsPerBar) %
                            beatsPerBar
                          : ((Math.floor(trackTime / (60 / tempo)) % beatsPerBar) + beatsPerBar) % beatsPerBar)
                        ? "var(--brick)"
                        : "color-mix(in srgb, var(--text) 25%, transparent)",
                  }}
                />
              ))}
            </div>
          </div>
          <div className="flex items-stretch gap-2 pb-2">
            <button
              type="button"
              aria-label={
                trackUrl
                  ? playing
                    ? "pause the instrumental"
                    : "play the instrumental"
                  : playing
                    ? "stop the loop"
                    : "play the loop"
              }
              onClick={() => (playing ? stopLoop() : startLoop())}
              className="min-w-[4.75rem] bg-[var(--brick)] px-4 text-lg text-[#e8e2d8]"
            >
              {playing ? (trackUrl ? "pause." : "stop.") : "play."}
            </button>
            <div className="flex items-stretch border border-[var(--border)]">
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
                <span className="text-[11px] text-[var(--dim)]">bpm.</span>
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
              aria-label={`loop length ${activeBars} bars. tap to change.`}
              className="flex min-w-[4rem] flex-col items-center justify-center border border-[var(--border)] px-2 leading-none"
              onClick={() => {
                const next = LOOP_CHOICES.find((choice) => choice > activeBars) ?? LOOP_CHOICES[0] ?? 4;
                if (activeSection.markerLine != null) {
                  setMarkerBars(activeSection.markerLine, next);
                } else {
                  setLoopBars(next);
                }
              }}
            >
              <span className="text-[11px] text-[var(--dim)]">loop.</span>
              <span className="text-base">
                {activeBars} {activeBars === 1 ? "bar." : "bars."}
              </span>
            </button>
            <button
              type="button"
              aria-expanded={moreOpen}
              className={`ml-auto min-w-[3.5rem] border px-2 text-base ${
                moreOpen
                  ? "border-[var(--brick)] bg-[var(--brick)] text-[#e8e2d8]"
                  : "border-[var(--border)]"
              }`}
              onClick={() => setMoreOpen((v) => !v)}
            >
              {moreOpen ? "less." : "more."}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
