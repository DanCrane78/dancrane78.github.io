/* the voice side of draft.: freestyle. on the pad, voice. and finish. the pad itself lives in App.tsx and carries on without any of this */
import { useEffect, useRef, useState } from "react";
import { clickSamples } from "./playback";
import type { Pack } from "../shell/spine";
import {
  EARS_OFF, canHear, durOf, evenOut, forPart, hearsAndTapes, hearsHere, listen, loadVoice, loudness, micProblem, mixDown, mp3File, newComp, newTakeId,
  newVoiceKey, openTape, steady, pickFor, plainVoice, planSong, saveComp, saveTake, RATE, slices, toInt, voiceTarget, wavBytes, wavFile, whyNotKept, wire,
  sungIn, type Comp, type Doubt, type Mix, type Part, type Plan, type Slice, type Take, type Tape,
} from "./takes";

export type VoiceEnv = {
  draft: number | null; // which draft this is, once it is saved
  loaded: boolean;
  voice: string;
  setVoice(k: string): void;
  title: string;
  tempo: number;
  beatsPerBar: number;
  loopBars: number;
  sections: { name: string; bars: number; marked: boolean; lines: number }[];
  at: number; // the section the cursor is in
  trackName: string;
  hasTrack: boolean;
  whole: boolean;
  loopStart: number;
  loopEnd: number;
  duration: number;
  beatOffset: number;
  /* what comes round, and the stretch of the beat that is, for the part the cursor is in */
  round: "beat" | "part" | "once";
  turn: { start: number; end: number; at: number };
  turnName: string;
  buffer(): AudioBuffer | null;
  ctx(): AudioContext | null;
  stopBeat(): void;
  addWords(lines: string[]): void;
};
type Pend = { lines: string[]; doubt?: Doubt[]; take: string; voice: string; at: number };
const COUNT = 2, PEND = "draft-freestyle", EARS = "draft-ears", DONE = "draft-finished", STREAK = "draft-streak";
const lsGet = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const lsSet = (k: string, v: string | null) => {
  try {
    if (v == null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* private window: it lasts until the page closes */
  }
};
const readPend = (): Pend | null => {
  try {
    const p = JSON.parse(lsGet(PEND) || "null") as Pend | null;
    return p && Array.isArray(p.lines) && p.lines.every((l) => typeof l === "string") ? { ...p, doubt: Array.isArray(p.doubt) ? p.doubt.filter((d) => d && typeof p.lines[d.l] === "string" && d.w >= 0 && d.n > 0 && Array.isArray(d.alts)) : [], take: String(p.take ?? ""), voice: String(p.voice ?? "") } : null;
  } catch {
    return null;
  }
};
export const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;
const stem = (t: string) => t.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "draft";
const mb = (n: number) => (n < 1e5 ? "under 0.1 mb" : (n / 1e6).toFixed(1) + " mb");

export function useVoice(env: VoiceEnv) {
  const E = useRef(env);
  E.current = env;
  const [takes, setTakesS] = useState<Take[]>([]);
  const [comp, setCompS] = useState<Comp>(newComp(""));
  const [mode, setModeS] = useState<"" | "starting" | "rec" | "free" | "ending" | "play" | "mix">("");
  const [now, setNow] = useState({ t: 0, id: "", peak: 0 });
  const [said, setSaid] = useState<{ lines: string[]; now: string }>({ lines: [], now: "" });
  const [deaf, setDeaf] = useState(""); // why there are no words this time
  const [note, setNote] = useState("");
  const [bad, setBad] = useState("");
  const [undo, setUndo] = useState<{ say: string; go: () => void } | null>(null);
  const [pend, setPendS] = useState<Pend | null>(readPend);
  const [ask, setAsk] = useState(false);
  const [file, setFile] = useState<{ f: File; key: string } | null>(null);
  const [made, setMade] = useState("");
  const [voiceOnly, setVoiceOnly] = useState(false);
  const [last, setLast] = useState(""); // the take just recorded, to hear it back where it was made
  const unkept = useRef(new Set<string>()); // takes the device had no room for
  const takesR = useRef(takes), compR = useRef(comp), modeR = useRef(mode), loaded = useRef(""), stopR = useRef<(() => Promise<void> | void) | null>(null), loadTok = useRef(0);
  const setTakes = (f: (t: Take[]) => Take[]) => {
    takesR.current = f(takesR.current);
    setTakesS(takesR.current);
  };
  const setMode = (m: typeof mode) => {
    modeR.current = m;
    setModeS(m);
  };
  const setPend = (p: Pend | null) => {
    lsSet(PEND, p && JSON.stringify(p));
    setPendS(p);
  };
  const setComp = (c: Comp) => {
    compR.current = c;
    setCompS(c);
    if (c.k) saveComp(c).catch((e) => setBad(whyNotKept(e)));
  };

  /* the voices follow the draft */
  useEffect(() => {
    if (!env.loaded || loaded.current === env.voice) return;
    void stopR.current?.();
    const k = (loaded.current = env.voice), tok = ++loadTok.current;
    setTakes(() => []);
    compR.current = newComp(k);
    setCompS(compR.current);
    setNote("");
    setBad("");
    setUndo(null);
    setFile(null);
    if (k)
      loadVoice(k).then(
        (v) => {
          if (tok !== loadTok.current) return;
          setTakes((mine) => [...v.takes, ...mine.filter((t) => !v.takes.some((x) => x.id === t.id))]);
          compR.current = v.comp;
          setCompS(v.comp);
        },
        () => tok === loadTok.current && setBad("the voices on this draft couldn't be read just now. nothing is lost. reload the page."),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [env.loaded, env.voice]);
  const key = () => {
    if (E.current.voice) return E.current.voice;
    const k = (loaded.current = newVoiceKey());
    loadTok.current++;
    compR.current = { ...compR.current, k };
    setCompS(compR.current);
    E.current.setVoice(k);
    return k;
  };

  const plan = (longest = 0, e = E.current): Plan => {
    const free = takesR.current.filter((t) => !t.gone && (t.scope === "song" || t.part === "#1")).reduce((m, t) => Math.max(m, t.from + durOf(t)), longest);
    return planSong({ ...e, barSec: (e.beatsPerBar * 60) / e.tempo, longest: free });
  };
  const here = (p: Plan): Part => p.parts.find((x) => x.i === E.current.at) ?? [...p.parts].reverse().find((x) => x.i <= E.current.at) ?? (p.parts[0] as Part);

  /* ---------- sound ---------- */
  const beatLoud = useRef<{ b: AudioBuffer; db: number } | null>(null), cooked = useRef(new Map<string, AudioBuffer>());
  const beatDb = (): number | null => {
    const b = E.current.buffer();
    if (!b || !E.current.hasTrack) return null;
    if (beatLoud.current?.b !== b) beatLoud.current = { b, db: loudness(b.getChannelData(0), b.sampleRate) };
    return (beatLoud.current as { db: number }).db;
  };
  const cook = (ctx: BaseAudioContext, t: Take): AudioBuffer => {
    const target = voiceTarget(beatDb()), k = `${t.id}|${compR.current.level}|${target.toFixed(1)}`, hit = cooked.current.get(k);
    if (hit) return hit;
    const x = compR.current.level ? evenOut(t.pcm, t.sr, target) : plainVoice(t.pcm), b = ctx.createBuffer(1, Math.max(1, x.length), t.sr);
    b.copyToChannel(x as Float32Array<ArrayBuffer>, 0);
    if (cooked.current.size > 12) cooked.current.delete(cooked.current.keys().next().value as string);
    cooked.current.set(k, b);
    return b;
  };
  const mix = (ctx: BaseAudioContext, p: Plan, s: Slice[]): Mix => {
    const e = E.current, bars = clickSamples(e.tempo, e.beatsPerBar, 1, 44100), click = ctx.createBuffer(1, bars.length, 44100);
    click.copyToChannel(bars as Float32Array<ArrayBuffer>, 0);
    return { plan: p, beat: e.hasTrack ? e.buffer() : null, click, voices: s.map((x) => ({ buf: cook(ctx, x.take), at: x.at, skip: x.skip, dur: x.dur })), voiceDb: compR.current.voiceDb, beatDb: compR.current.beatDb, lateMs: compR.current.lateMs };
  };
  const clean = () => {
    setBad("");
    setNote("");
    setUndo(null);
  };
  const open = async (): Promise<AudioContext> => {
    E.current.stopBeat();
    const ctx = E.current.ctx();
    if (!ctx) throw new Error("no sound");
    await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 1500))]);
    if (ctx.state !== "running") throw new Error("no sound");
    return ctx;
  };
  /* the place on the page follows the audio clock */
  const follow = (ctx: AudioContext, from: number, when: number, id: string, end: number, over: () => void, dead?: () => void) => {
    let seen = -1, since = performance.now(), kicked = false;
    const go = window.setInterval(() => {
      // the sound was paused under a recording. both sides of it wait on the same clock, so it goes on from the same place
      if (dead && ctx.currentTime === seen) {
        const gone = performance.now() - since;
        if (gone > 5000) return dead();
        if (gone > 1500 && !kicked) {
          kicked = true;
          void ctx.suspend().then(() => ctx.resume()).catch(() => {});
        } else if (gone > 250) void ctx.resume().catch(() => {});
      } else {
        seen = ctx.currentTime;
        since = performance.now();
        kicked = false;
      }
      const t = from + Math.max(0, ctx.currentTime - when);
      setNow((n) => ({ ...n, t, id }));
      if (t >= end) over();
    }, 100);
    return () => clearInterval(go);
  };
  async function hear(p: Plan, s: Slice[], id: string, from: number, to: number) {
    const again = modeR.current === "play" && now.id === id;
    await stopR.current?.();
    if (again) return;
    clean();
    try {
      const ctx = await open(), when = ctx.currentTime + 0.12, quiet = wire(ctx, ctx.destination, mix(ctx, p, s), from, when, to);
      setNow({ t: from, id, peak: 0 });
      setMode("play");
      const still = follow(ctx, from, when, id, to, () => void stopR.current?.());
      stopR.current = () => {
        stopR.current = null;
        still();
        quiet();
        setMode("");
      };
    } catch {
      setBad("no sound came out. tap it again.");
    }
  }
  const hearSong = () => {
    const p = plan();
    return hear(p, slices(p, takesR.current, compR.current), "song", 0, p.length);
  };
  /* the kept takes as one buffer that goes round with the beat. lap: how long the beat's own loop is.
     over a whole track it is the whole song. over a loop or the click it is the part you're on, in whole laps */
  const laneR = useRef<{ key: string; buffer: AudioBuffer; span: number; zero: number; level: number } | null>(null);
  const lane = async (lap: number, click: boolean, only?: { i: number; zero: number }) => {
    const p = plan(), c = compR.current, whole = !only && p.beat.kind === "track" && !p.beat.wrap, part = (only && p.parts.find((x) => x.i === only.i)) || here(p), a = whole ? 0 : part.start, b = whole ? p.length : part.end;
    const s = slices(p, takesR.current, c).filter((x) => x.at < b && x.at + x.dur > a);
    if (!s.length || !(lap > 0)) return null;
    const span = whole ? lap : Math.max(1, Math.ceil((b - a) / lap - 0.01)) * lap;
    const key = JSON.stringify([s.map((x) => [x.take.id, x.at, x.skip, x.dur]), a, b, span, only?.zero, c.level, c.voiceDb, c.beatDb, c.lateMs, beatDb()]);
    if (laneR.current?.key === key) return laneR.current;
    const ctx = new OfflineAudioContext(1, Math.ceil(span * RATE) + 1, RATE), m = mix(ctx, p, s);
    wire(ctx, ctx.destination, { ...m, beat: null, click: null }, a, 0, b);
    return (laneR.current = { key, buffer: await ctx.startRendering(), span, zero: only ? only.zero : click ? 0 : a, level: Math.pow(10, -c.beatDb / 20) });
  };
  const hearTake = (t: Take) => {
    const p = plan(), at = (t.scope === "song" ? 0 : (p.parts.find((x) => x.key === t.part) ?? (p.parts[0] as Part)).start) + t.from, s = Math.max(0, at), d = durOf(t) - (s - at);
    return hear({ ...p, length: Math.max(p.length, s + d) }, [{ take: t, at: s, skip: s - at, dur: d }], t.id, s, s + d);
  };

  /* ---------- the mic ---------- */
  const awake = useRef<{ release(): Promise<void> } | null>(null);
  const stayAwake = (on: boolean) => {
    if (on) void (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen").then((l) => (awake.current = l), () => {});
    else {
      void awake.current?.release().catch(() => {});
      awake.current = null;
    }
  };
  async function keepTake(tape: Tape, o: { from: number; when: number; zero: number; first: number; scope: Take["scope"]; part: string; kind: Take["kind"]; name: string }): Promise<Take | null> {
    const r = await tape.stop();
    // the song second its first sample was heard at. what came before the start is let go
    const s0 = o.from + (r.t0 - o.when), skip = Math.max(0, Math.round((o.first - s0) * r.sr)), pcm = r.pcm.slice(skip);
    if (pcm.length < r.sr * 0.3) {
      setBad("that was too short to keep. nothing was recorded.");
      return null;
    }
    const t: Take = { id: newTakeId(key()), name: o.name, made: new Date().toISOString(), kind: o.kind, scope: o.scope, part: o.part, from: s0 + skip / r.sr - o.zero - tape.lag, sr: r.sr, pcm };
    setTakes((x) => [...x, t]);
    if (r.peak < 0.004) setBad("that take is silent. check the mic, or that nothing is covering it.");
    try {
      await saveTake(t);
    } catch (e) {
      unkept.current.add(t.id);
      setBad(whyNotKept(e));
    }
    return t;
  }
  const nameFor = (p: Part | null) => {
    const base = p ? p.name : "whole song", n = takesR.current.filter((t) => t.name.startsWith(base + ". ")).length + 1;
    return `${base}. take ${n}`;
  };
  const CUT = "this device stopped the sound, so the recording stopped too. what you had is kept if there was enough. if it happens again, try without bluetooth headphones.";
  async function record(where: string | "song", again = false) {
    if (modeR.current && modeR.current !== "play") return;
    await stopR.current?.();
    clean();
    setMode("starting");
    let tape: Tape | null = null;
    try {
      const p = plan(), part = where === "song" ? null : (p.parts.find((x) => x.key === where) ?? here(p)), zero = part?.start ?? 0, ctx = await open();
      const m = mix(ctx, p, []);
      // the mic can be taken away while the laptop changes over. one more go, by itself, if you haven't sung yet
      let lost = false, sings = Infinity;
      const gone = () => {
        lost = true;
        const early = !again && ctx.currentTime < sings, end = stopR.current;
        if (!end) return;
        if (!early) return void Promise.resolve(end()).then(() => setBad(CUT));
        halt?.();
      };
      let halt: (() => void) | null = null;
      tape = await openTape(ctx, (peak) => setNow((n) => ({ ...n, peak })), gone);
      const ok = await steady(ctx);
      if (lost && !again) {
        await tape.stop().catch(() => {});
        setMode("");
        return void record(where, true);
      }
      if (!ok || lost) throw new Error(lost ? "lost" : "no sound");
      // one bar to count you in. an unmarked draft has no end of its own, so it runs until you stop
      const loose = !p.marked && !(p.beat.kind === "track" && !p.beat.wrap), from = zero - p.barSec, when = ctx.currentTime + 0.12;
      const to = loose ? 1200 : (part?.end ?? p.length) + (p.barSec / E.current.beatsPerBar), quiet = wire(ctx, ctx.destination, m, from, when, loose ? Infinity : Math.min(to, p.beat.kind === "track" && !p.beat.wrap ? p.length : to));
      const got = tape;
      setNow({ t: from, id: where, peak: 0 });
      setMode("rec");
      stayAwake(true);
      const still = follow(ctx, from, when, where, to, () => void stopR.current?.(), () => void Promise.resolve(stopR.current?.()).then(() => setBad(CUT)));
      sings = when + p.barSec;
      halt = () => {
        stopR.current = null;
        still();
        quiet();
        stayAwake(false);
        setMode("starting");
        void got.stop().catch(() => {}).then(() => {
          setMode("");
          return record(where, true);
        });
      };
      stopR.current = async () => {
        stopR.current = null;
        still();
        setMode("ending");
        quiet();
        stayAwake(false);
        const t = await keepTake(got, { from, when, zero, first: zero - 0.5, scope: part ? "part" : "song", part: part?.key ?? "", kind: "note", name: nameFor(part) });
        if (t) {
          setComp({ ...compR.current, k: key(), picks: part ? { ...compR.current.picks, [part.key]: t.id } : Object.fromEntries(Object.entries(compR.current.picks).filter(([, v]) => v === "")) });
          setLast(t.id);
          setNote(unkept.current.has(t.id) ? "" : `${t.name}. kept. it's the one you'll hear.`);
        }
        setMode("");
      };
    } catch (e) {
      await tape?.stop().catch(() => {});
      setMode("");
      setBad((e as Error).message === "no sound" ? "no sound came out, so nothing was recorded. tap it again." : (e as Error).message === "lost" ? "the mic was taken away as it started. check which mic this device is using, then try again." : micProblem(e));
    }
  }

  /* ---------- freestyle. ---------- */
  async function freestyle(want?: "words" | "voice") {
    if (modeR.current && modeR.current !== "play") return;
    if (pend) return; // the last one is still waiting for an answer
    // a voice note is for this time only, or the words would never be offered again
    const was = lsGet(EARS), how = want ?? (was === "words" || (was === "voice" && !canHear()) ? was : null);
    if (!how) return setAsk(true);
    setAsk(false);
    if (want) lsSet(EARS, want);
    await stopR.current?.();
    clean();
    setSaid({ lines: [], now: "" });
    setDeaf("");
    setVoiceOnly(how === "voice" || !canHear());
    setMode("starting");
    let ears: ReturnType<typeof listen> | null = null, tape: Tape | null = null, heard: string[] = [], over = false, tapeAt: Promise<void> | null = null;
    const e = E.current, p0 = plan(), part = here(p0), b0 = p0.beat, from = part.start;
    /* a loop counts you in, two bars. straight through goes straight in */
    let beat = b0, at = from, len = Infinity, count = COUNT * p0.barSec;
    if (b0.kind === "track" && e.round === "part") {
      beat = { kind: "track", a: e.turn.start, b: e.turn.end, wrap: true };
      at = e.turn.at - e.turn.start;
    } else if (b0.kind === "track" && e.round === "once") {
      const all = e.buffer()?.duration ?? b0.b, s = b0.wrap ? b0.a + (from % Math.max(0.01, b0.b - b0.a)) : from;
      beat = { kind: "track", a: s, b: all, wrap: false };
      at = 0;
      len = all - s;
      count = 0;
    } else if (b0.kind === "track") beat = { ...b0, wrap: true };
    const p: Plan = { ...p0, beat };
    let ctx: AudioContext, when = 0;
    try {
      ctx = await open();
    } catch {
      setMode("");
      return setBad("no sound came out. tap freestyle. again.");
    }
    const roll = (): Promise<void> =>
      (tapeAt ??= openTape(ctx, (peak) => setNow((n) => ({ ...n, peak })), () => void stopR.current?.()).then(async (t) => {
        if (over) await t.stop();
        else tape = t;
      }));
    const noWords = (why: string) => {
      setDeaf(why);
      setVoiceOnly(true);
      ears = null;
      void roll().catch((e) => {
        // nothing is listening at all, so don't carry on as if it were
        if (heard.length) return;
        void stopR.current?.();
        setBad(micProblem(e));
      });
    };
    try {
      if (how === "words" && canHear()) {
        const local = await hearsHere();
        try {
          ears = listen(local, (lines, n) => {
            heard = [...lines, ...(n ? [n] : [])];
            setSaid({ lines, now: n });
          }, noWords);
        } catch {
          noWords(EARS_OFF["audio-capture"] as string);
        }
        if (hearsAndTapes()) void roll().catch(() => {});
      } else {
        if (how === "words") setDeaf("this browser can't turn speech into words.");
        await roll();
      }
    } catch (e) {
      setMode("");
      return setBad(micProblem(e));
    }
    if (!(await steady(ctx))) {
      over = true;
      void ears?.stop();
      void (tape as Tape | null)?.stop().catch(() => {});
      setMode("");
      return setBad("no sound came out. tap freestyle. again.");
    }
    when = ctx.currentTime + 0.12 + count;
    const m = mix(ctx, p, []), hush = wire(ctx, ctx.destination, m, at, when, at + len), counting = count ? wire(ctx, ctx.destination, { ...m, plan: { ...p, beat: { kind: "click" } } }, 0, when - count, count) : () => {};
    const quiet = () => (counting(), hush());
    setNow({ t: -count, id: "free", peak: 0 });
    setMode("free");
    stayAwake(true);
    const still = follow(ctx, -count, when - count, "free", Math.min(1200, len), () => void stopR.current?.(), () => void Promise.resolve(stopR.current?.()).then(() => setBad(CUT)));
    stopR.current = async () => {
      stopR.current = null;
      over = true;
      still();
      setMode("ending");
      quiet();
      stayAwake(false);
      const got = ears ? await ears.stop() : { lines: heard, doubt: [] }, lines = got.lines, t = tape && (await keepTake(tape, { from, when, zero: part.start, first: part.start - (count ? 0.35 : 0), scope: "part", part: part.key, kind: "freestyle", name: nameFor(part).replace("take", "freestyle") }));
      if (t && lines.length) void saveTake(Object.assign(t, { words: lines.join("\n") })).catch(() => {});
      setSaid({ lines: [], now: "" });
      setMode("");
      if (lines.length || t) setPend({ lines, doubt: got.doubt, take: t?.id ?? "", voice: t ? E.current.voice || loaded.current : "", at: Date.now() });
      else setBad((b) => b || "nothing was heard, so there's nothing to keep.");
    };
  }
  const gone = (id: string, on: boolean) => {
    const t = takesR.current.find((x) => x.id === id);
    if (!t) return;
    const n = { ...t, gone: on ? Date.now() : undefined };
    setTakes((x) => x.map((y) => (y.id === id ? n : y)));
    saveTake(n).catch(() => setBad("that change couldn't be saved on this device. try again."));
  };
  const dropTake = (id: string) => {
    if (now.id === id) void stopR.current?.();
    clean();
    gone(id, true);
    setUndo({ say: "take deleted. it can come back for a week.", go: () => (gone(id, false), setUndo(null)) });
  };
  const answer = (a: "keep" | "drop", lines = pend?.lines ?? []) => {
    const p = pend;
    if (!p) return;
    const put = lines.map((l) => l.trim()).filter(Boolean);
    setPend(null);
    setDeaf("");
    clean();
    if (a === "keep") {
      if (put.length) E.current.addWords(put);
      else if (unkept.current.has(p.take)) setBad("this phone had no room, so that voice is only here until the page closes.");
      else setNote("kept. it's in voice.");
      return;
    }
    if (p.take) gone(p.take, true);
    setUndo({
      say: "deleted. your pad is as it was.",
      go: () => {
        if (p.take) gone(p.take, false);
        setPend(p);
        setUndo(null);
      },
    });
  };

  /* one unsure word put right, or said to be right as it is. the others on that line keep their place */
  const fix = (d: Doubt, to: string | null) => {
    const p = pend;
    if (!p) return;
    const words = (p.lines[d.l] ?? "").split(/\s+/).filter(Boolean), put = to == null ? null : to.trim().split(/\s+/).filter(Boolean), by = put ? put.length - d.n : 0;
    if (put) words.splice(d.w, d.n, ...put);
    setPend({ ...p, lines: p.lines.map((l, i) => (i === d.l && put ? words.join(" ") : l)), doubt: (p.doubt ?? []).filter((x) => x.l !== d.l || x.w !== d.w).map((x) => (x.l === d.l && x.w > d.w ? { ...x, w: x.w + by } : x)) });
  };

  /* ---------- the guide vocal for dep.: your picked takes on their own, as long as the beat, so the two line up from the first second ---------- */
  async function guideOut(pack: Pack, toDep: boolean): Promise<string[]> {
    const p = plan(), s = slices(p, takesR.current, compR.current), id = "draft-" + (compR.current.k || "voice"), asset = "lay-" + id, dep = pack.extensions.dep as { layers?: { id?: string }[] } | undefined;
    pack.assets = pack.assets.filter((a) => a.id !== asset);
    if (dep && Array.isArray(dep.layers)) dep.layers = dep.layers.filter((l) => l?.id !== id);
    const beat = E.current.hasTrack ? E.current.buffer() : null, ctx = E.current.ctx(), loops = p.beat.kind === "track" && p.beat.wrap;
    if (!beat || !ctx || p.length > 900 || (!s.length && !(loops && p.marked && toDep))) return [];
    if (loops && !toDep) return ["your beat loops, so the guide vocal for dep. goes in when you tap gig it with dep."];
    const m = mix(ctx, p, s), room = () => StitchSpine.contract.LIMITS.maxEmbeddedBytesTotal - StitchSpine.embedded(pack), bytes = async (x: Awaited<ReturnType<typeof mixDown>>, name: string) => new Uint8Array(await (await mp3File(x, name, () => {})).arrayBuffer());
    if (loops) {
      // dep. plays a track from end to end, so the loop is laid out as long as the song
      const i = pack.assets.findIndex((a) => a.id === StitchSpine.INSTR), was = pack.assets[i], name = (E.current.trackName || "beat").replace(/\.[^.]+$/, "") + ", full length.mp3";
      const a = await StitchSpine.asset(StitchSpine.INSTR, "instrumental", name, "audio/mpeg", await bytes(await mixDown({ ...m, voices: [] }), name), { durationSec: p.length }, room() + (was?.embedded ? (was.bytes as number) : 0));
      if (!a.embedded) return ["the beat is too long to lay out for dep., so it went as the loop, without the guide vocal."];
      if (i < 0) pack.assets.push(a);
      else pack.assets[i] = a;
      Object.assign((pack.extensions.draft ??= {}), { loopWhole: true, loopStart: 0, loopEnd: 0, beatOffset: 0 });
      const v = pack.song.versions.find((x) => x.assetId === StitchSpine.INSTR);
      if (v) Object.assign(v, { durationSec: p.length, firstBeatSec: 0 });
    }
    if (!s.length) return [];
    const x = await mixDown({ ...m, beat: null });
    // the same kind of file as the beat beside it, so neither starts later than the other
    const file = loops ? await bytes(x, "guide.mp3") : wavBytes([Int16Array.from({ length: x.L.length >> 1 }, (_, i) => Math.round((((x.L[i * 2] as number) + (x.L[i * 2 + 1] as number)) / 2) * 32767))], x.sr / 2);
    const g = await StitchSpine.asset(asset, "vocal", "guide vocal." + (loops ? "mp3" : "wav"), loops ? "audio/mpeg" : "audio/wav", file, { durationSec: p.length }, room());
    if (!g.embedded) return ["the guide vocal didn't fit in the pack: it holds 20 mb of audio."];
    pack.assets.push(g);
    const d = (pack.extensions.dep ??= {}) as { layers?: unknown[] };
    d.layers = [...(Array.isArray(d.layers) ? d.layers : []), { id, name: "guide vocal", beat: false, on: false, guide: true }];
    return [];
  }
  const sung = () => {
    const p = plan(), s = slices(p, takesR.current, compR.current);
    return { plan: p, parts: p.parts.map((x) => sungIn(x, s)) };
  };

  /* a recording or voice memo from somewhere else */
  async function memo(f: File | undefined) {
    if (!f) return;
    clean();
    if (f.size > 60e6) return setBad("that recording is over 60 mb, too big to bring in here.");
    try {
      const ctx = E.current.ctx();
      if (!ctx || f.size < 16) throw new Error("empty");
      const b = await ctx.decodeAudioData(await f.arrayBuffer());
      if (b.duration > 1200) return setBad("that recording is over 20 minutes. trim it first.");
      const x = new Float32Array(b.length);
      for (let c = 0; c < b.numberOfChannels; c++) b.getChannelData(c).forEach((v, i) => (x[i] = (x[i] as number) + v / b.numberOfChannels));
      const t: Take = { id: newTakeId(key()), name: f.name.replace(/\.[^.]+$/, "").slice(0, 60) || "voice memo", made: new Date().toISOString(), kind: "memo", scope: "song", part: "", from: 0, sr: b.sampleRate, pcm: toInt(x) };
      setTakes((y) => [...y, t]);
      await saveTake(t).then(
        () => setNote(`${t.name} is in voice. it starts where the song starts.`),
        (e) => (unkept.current.add(t.id), setBad(whyNotKept(e))),
      );
    } catch {
      setBad("couldn't open that recording. try an m4a, mp3 or wav. nothing changed.");
    }
  }
  /* takes that came in a pack or from a guest */
  async function takeIn(list: Take[], c: Comp | null) {
    if (!list.length && !c) return;
    const k = c?.k ?? key();
    if (c) {
      loaded.current = k;
      loadTok.current++;
      takesR.current = [];
      setComp(c);
    }
    setTakes((x) => [...x, ...list]);
    for (const t of list) await saveTake(t).catch((e) => setBad(whyNotKept(e)));
  }

  /* ---------- the file ---------- */
  const mixKey = JSON.stringify([env.sections, env.tempo, env.beatsPerBar, env.loopBars, env.trackName, env.whole, env.loopStart, env.loopEnd, env.beatOffset, env.title, comp, takes.filter((t) => !t.gone).map((t) => t.id)]);
  async function make(kind: "mp3" | "wav") {
    if (modeR.current && modeR.current !== "play") return;
    await stopR.current?.();
    clean();
    setFile(null);
    const p = plan(), s = slices(p, takesR.current, compR.current), e = E.current;
    if (!s.length && !(e.hasTrack && e.buffer())) return setBad("there's nothing to hear yet. add a beat or record a voice first.");
    if (p.length > 900) return setBad("that's over 15 minutes long. too much for one file here.");
    setMode("mix");
    setMade("putting it together.");
    try {
      const ctx = E.current.ctx();
      if (!ctx) throw new Error("no sound");
      await new Promise((r) => setTimeout(r, 30));
      const m = await mixDown(mix(ctx, p, s)), name = `${stem(e.title)}-draft.${kind}`;
      const f = kind === "wav" ? wavFile(m, name) : await mp3File(m, name, (x) => setMade(`making the mp3. ${Math.round(x * 100)}%.`));
      setFile({ f, key: mixKey });
    } catch {
      setBad(kind === "mp3" ? "the mp3 couldn't be made here. try the wav: it needs less from the phone." : "the file couldn't be made here. the phone may be short of memory. close other tabs and try again.");
    }
    setMade("");
    setMode("");
  }

  /* leaving the page, a call, a lock: what was recorded so far is kept */
  useEffect(() => {
    const off = () => {
      if (document.visibilityState === "hidden" && (modeR.current === "rec" || modeR.current === "free")) {
        void Promise.resolve(stopR.current?.()).then(() => setNote("recording stopped because the page was left. what you had is kept."));
      } else if (document.visibilityState === "hidden" && modeR.current === "play") void stopR.current?.();
    };
    document.addEventListener("visibilitychange", off);
    (window as unknown as { stitchBusy?: () => boolean }).stitchBusy = () => ["starting", "rec", "free", "ending", "mix"].includes(modeR.current);
    return () => {
      document.removeEventListener("visibilitychange", off);
      void stopR.current?.();
    };
  }, []);

  return {
    takes, comp, mode, now, said, deaf, voiceOnly, last, note, bad, undo, pend, ask, setAsk, file, fresh: file?.key === mixKey, made, plan, here,
    /* how a freestyle will begin, in words */
    start: () => (!E.current.hasTrack || E.current.round === "beat" ? "two bars count you in." : E.current.round === "part" ? `two bars count you in, then ${E.current.turnName} ${/bars$/.test(E.current.turnName) ? "go" : "goes"} round.` : "it goes straight in, and stops when the beat ends."),
    stop: () => void stopR.current?.(), lane, hearSong, hearTake, record, freestyle, answer, fix, guideOut, sung, dropTake, memo, takeIn, make, clean,
    bringBack: (id: string) => gone(id, false),
    pick: (part: string, id: string) => setComp({ ...compR.current, k: key(), picks: { ...compR.current.picks, [part]: id } }),
    move: (id: string, part: string) => {
      const t = takesR.current.find((x) => x.id === id);
      if (!t) return;
      const n: Take = { ...t, scope: "part", part, from: t.scope === "song" ? 0 : t.from };
      setTakes((x) => x.map((y) => (y.id === id ? n : y)));
      saveTake(n).catch((e) => setBad(whyNotKept(e)));
      setComp({ ...compR.current, k: key(), picks: { ...compR.current.picks, [part]: id } });
    },
    sound: (o: Partial<Comp>) => {
      void stopR.current?.();
      setComp({ ...compR.current, ...o, k: key() });
    },
    now2: () => ({ takes: takesR.current, comp: compR.current }),
  };
}
export type Voice = ReturnType<typeof useVoice>;

/* ---------- what you see ---------- */
const small = "min-h-11 bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] active:bg-[var(--text)] active:text-[var(--bg)] disabled:opacity-40";
const ink = "min-h-12 bg-[var(--text)] px-4 py-3 text-base text-[var(--bg)] disabled:opacity-40";
const brick = "min-h-12 bg-[var(--brick)] px-4 py-3 text-base text-[var(--on-accent)] disabled:opacity-40";
const chip = (on: boolean) => `min-h-11 px-3 py-2 text-sm ${on ? "bg-[var(--text)] text-[var(--bg)]" : "bg-[var(--soft)] text-[var(--text)]"}`;
const TRUTH = "not studio sound. just a draft you can hear.", HEAD = "headphones recommended. they stop the beat bleeding into the mic.";

function Says({ v }: { v: Voice }) {
  return (
    <>
      {v.bad && <p role="alert" className="text-sm text-[var(--brick-text)]">{v.bad}</p>}
      {(v.note || v.undo) && (
        <p aria-live="polite" className="flex flex-wrap items-center gap-2 text-sm text-[var(--brick-text)]">
          <span>{v.undo?.say ?? v.note}</span>
          {v.undo && <button type="button" className={small} onClick={v.undo.go}>undo.</button>}
        </p>
      )}
    </>
  );
}
function Level({ v }: { v: Voice }) {
  return (
    <span aria-hidden="true" className="app-level block h-1 shrink-0 bg-[var(--soft)]">
      <span className="block h-full bg-[var(--brick-text)]" style={{ width: `${Math.min(100, Math.round(Math.sqrt(v.now.peak) * 110))}%` }} />
    </span>
  );
}

/* a line cut where the unsure words start and end */
function pieces(line: string, ds: Doubt[]): { s: string; d?: Doubt }[] {
  const w = line.split(/\s+/).filter(Boolean), out: { s: string; d?: Doubt }[] = [];
  let at = 0;
  for (const d of [...ds].sort((a, b) => a.w - b.w)) {
    if (d.w < at || d.w >= w.length) continue;
    if (d.w > at) out.push({ s: w.slice(at, d.w).join(" ") + " " });
    out.push({ s: w.slice(d.w, d.w + d.n).join(" "), d }, { s: " " });
    at = d.w + d.n;
  }
  if (at < w.length) out.push({ s: w.slice(at).join(" ") });
  return out;
}
const Playing = ({ v, name }: { v: Voice; name: string }) => (
  <section aria-label="hearing it back" className="app-freestyle pb-safe shrink-0 border-t border-[var(--text)] bg-[var(--bg)]">
    <div className="mx-auto flex w-full app-inner max-w-3xl items-center gap-3 px-3 py-3 sm:px-4">
      <p className="min-w-0 flex-1 truncate text-base">{name}. <span className="tabular-nums text-[var(--dim)]">{mmss(v.now.t)}</span></p>
      <button type="button" className={small} onClick={v.stop}>stop.</button>
    </div>
  </section>
);
/* sits under the pad while a freestyle is on, and until you have said what happens to it */
export function FreestyleBar({ v, onPad }: { v: Voice; onPad: boolean }) {
  const [edit, setEdit] = useState<string | null>(null), [open, setOpen] = useState<Doubt | null>(null), [own, setOwn] = useState("");
  useEffect(() => (setEdit(null), setOpen(null)), [v.pend]);
  const on = v.mode === "free", busy = v.mode === "starting" || v.mode === "ending";
  // the other sheets say these things in their own place
  const back = onPad && v.mode === "play" && v.takes.find((x) => x.id === v.last && x.id === v.now.id);
  if (back && !v.ask && !v.pend) return <Playing v={v} name={back.name} />;
  if (!v.ask && !v.pend && !on && !(onPad && (busy || v.mode === "rec" || v.bad || v.note || v.undo))) return null;
  const last = v.note && v.takes.find((x) => x.id === v.last && !x.gone && v.note.startsWith(`${x.name}. kept.`));
  // while you type, only what is listening or has gone wrong stays under the words. the rest is there when you're done
  const wrap = (kids: React.ReactNode, label: string, away = false) => (
    <section aria-label={label} className={`${away ? "app-away " : ""}app-freestyle pb-safe max-h-[85%] shrink-0 overflow-y-auto bg-[var(--bg)]`}>
      <div className="mx-auto flex w-full app-inner max-w-3xl flex-col gap-3 px-5 py-4">{kids}</div>
    </section>
  );
  if (v.ask)
    return wrap(
      <>
        <p className="app-ask">say it over the {v.plan().beat.kind === "track" ? "beat" : "click"}. {canHear() ? "your words come up as you say them." : "this browser can't turn speech into words, so it keeps a voice note."}</p>
        <p className="text-sm text-[var(--dim)]">{v.start()} {HEAD}</p>
        <button type="button" className={`${brick} app-go w-full`} onClick={() => void v.freestyle(canHear() ? "words" : "voice")}>{canHear() ? "go, with words." : "voice note only."}</button>
        <div className="app-cells">
          {canHear() && <button type="button" onClick={() => void v.freestyle("voice")}>voice note only.</button>}
          <button type="button" onClick={() => v.setAsk(false)}>not now.</button>
        </div>
        {canHear() && <p className="text-xs text-[var(--dim)]">for the words, your browser listens. some send what they hear to their maker, apple or google. voice note only stays on this device.</p>}
      </>,
      "freestyle",
    );
  if (v.mode === "rec") {
    const p = v.plan(), part = p.parts.find((x) => x.key === v.now.id) ?? null, zero = part?.start ?? 0;
    return wrap(
      <div className="flex items-center gap-3">
        <p aria-live="polite" className="min-w-0 flex-1 text-base">{v.now.t < zero ? "one bar to count you in." : <>recording {part ? (p.marked ? part.name : "a voice note") : "the whole song"}. <span className="tabular-nums text-[var(--dim)]">{mmss(v.now.t - zero)}</span></>}</p>
        <Level v={v} />
        <button type="button" data-live className={`${brick} shrink-0`} onClick={v.stop}>stop.</button>
      </div>,
      "recording",
    );
  }
  if (on || (busy && onPad)) {
    const count = on && v.now.t < 0;
    return wrap(
      <>
        <p aria-live="polite" className="text-base text-[var(--dim)]">{v.mode === "starting" ? "getting the mic." : v.mode === "ending" ? "one moment." : count ? "counting you in. " : v.voiceOnly ? "recording a voice note. " : "listening. "}{on && <span className={`app-clock tabular-nums text-[var(--text)] ${count ? "app-count" : ""}`}>{count ? `${Math.ceil(-v.now.t / v.plan().barSec)}.` : mmss(v.now.t)}</span>}</p>
        {v.deaf && <p className="text-sm text-[var(--brick-text)]">{v.deaf} no words this time, just your voice.</p>}
        {on && <Level v={v} />}
        <button type="button" data-live disabled={busy} className={`${brick} app-go w-full`} onClick={v.stop}>stop.</button>
      </>,
      "freestyle",
    );
  }
  if (v.pend) {
    const p = v.pend, t = v.takes.find((x) => x.id === p.take);
    return wrap(
      <>
        <p className="text-xl">{p.lines.length ? "keep these words?" : "keep this voice note?"} <span className="text-sm text-[var(--dim)]">nothing is on your pad yet.</span></p>
        {v.deaf && !p.lines.length && <p className="text-sm text-[var(--brick-text)]">{v.deaf} your voice was recorded instead.</p>}
        {edit != null ? (
          <textarea aria-label="edit what was heard" autoFocus rows={Math.min(8, Math.max(3, edit.split("\n").length + 1))} value={edit} onChange={(e) => setEdit(e.target.value)} className="w-full resize-y border border-[var(--text)] bg-transparent px-3 py-2 text-lg leading-[1.4] outline-none" />
        ) : (
          p.lines.length > 0 && (
            <div className="heard max-h-[40dvh] shrink-0 overflow-y-auto py-1 text-[length:var(--pad-type)] leading-[1.5]">
              {p.lines.map((l, i) => <p key={i}>{pieces(l, (p.doubt ?? []).filter((d) => d.l === i)).map((x, k) => x.d ? <button key={k} type="button" aria-label={`not sure of ${x.s}. tap to fix`} aria-expanded={open === x.d} className={`px-0.5 text-left underline decoration-[var(--brick)] decoration-2 underline-offset-4 ${open === x.d ? "bg-[var(--text)] text-[var(--bg)]" : "text-[var(--brick-text)]"}`} onClick={() => (setOpen(open === x.d ? null : (x.d as Doubt)), setOwn(""))}>{x.s}</button> : <span key={k}>{x.s}</span>)}</p>)}
            </div>
          )
        )}
        {edit == null && (p.doubt ?? []).length > 0 && !open && <p className="text-sm text-[var(--dim)]">it wasn't sure of the underlined words. tap one to fix it.</p>}
        {edit == null && open && (
          <div role="group" aria-label="fix this word" className="flex flex-wrap items-center gap-2">
            {open.alts.map((a) => <button key={a} type="button" className={small} onClick={() => v.fix(open, a)}>{a}</button>)}
            <input aria-label="type what you said" placeholder="type it" value={own} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && own.trim()) v.fix(open, own); }} className="min-h-11 w-28 min-w-0 flex-1 border border-[var(--text)] bg-transparent px-2 text-base outline-none" />
            {own.trim() ? <button type="button" className={small} onClick={() => v.fix(open, own)}>use it.</button> : <button type="button" className={small} onClick={() => v.fix(open, null)}>it's right.</button>}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={ink} onClick={() => v.answer("keep", edit == null ? p.lines : edit.split("\n"))}>{edit == null ? "keep." : "put it on the pad."}</button>
          {p.lines.length > 0 && edit == null && <button type="button" className={small} onClick={() => setEdit(p.lines.join("\n"))}>edit.</button>}
          {t && <button type="button" className={small} onClick={() => void v.hearTake(t)}>{v.mode === "play" && v.now.id === t.id ? "stop." : "hear it."}</button>}
          <button type="button" className={small} onClick={() => v.answer("drop")}>delete.</button>
        </div>
        <Says v={v} />
      </>,
      "freestyle",
      true,
    );
  }
  return wrap(
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1"><Says v={v} /></div>
      {last && <button type="button" aria-label="hear it. the take you just did" className={small} onClick={() => void v.hearTake(last)}>hear it.</button>}
      <button type="button" className="min-h-11 px-2 text-sm text-[var(--dim)]" onClick={v.clean}>ok.</button>
    </div>,
    "freestyle",
    !v.bad,
  );
}

/* the part you had open last time, if you're still in the same place in the same song */
const PART = "draft-resume-part";
const leftAt = (env: VoiceEnv): string => {
  try {
    const [k, at, where] = JSON.parse(lsGet(PART) || "[]") as [string, number, string];
    return k === env.voice && at === env.at && typeof where === "string" ? where : "";
  } catch {
    return "";
  }
};
/* voice. the page is the pad, just as it is on write. this is what sits along the bottom of it:
   the part, record, and under them the takes and the sound. tap a line and its part is picked; pick a part and the pad goes to it */
export function VoiceSheet({ v, env, go, finish, blank, addBeat, write }: { v: Voice; env: VoiceEnv; go: (section: number) => void; finish: () => void; blank: boolean; addBeat: () => void; write: () => void }) {
  const p = v.plan(), first = v.here(p), [where, setWhere] = useState<string>(() => leftAt(env) || first.key), memoR = useRef<HTMLInputElement | null>(null), [askDel, setAskDel] = useState("");
  const part = where === "song" ? null : (p.parts.find((x) => x.key === where) ?? first), live = v.takes.filter((t) => !t.gone), gone = v.takes.filter((t) => t.gone);
  const list = part ? forPart(v.takes, part) : live.filter((t) => t.scope === "song"), chosen = part && pickFor(part, v.takes, v.comp), lost = live.filter((t) => t.scope === "part" && !p.parts.some((x) => x.key === t.part));
  useEffect(() => lsSet(PART, JSON.stringify([env.voice, env.at, where])), [env.voice, env.at, where]);
  const was = useRef(env.at), [tall, setTall] = useState(false);
  useEffect(() => {
    if (was.current === env.at) return;
    was.current = env.at;
    if (v.mode !== "rec" && where !== "song") setWhere(v.here(v.plan()).key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [env.at]);
  // more parts than fit slide sideways on a phone: the one you're on is always in sight
  const partsR = useRef<HTMLDivElement | null>(null), partOn = part?.key;
  useEffect(() => {
    const row = partsR.current, on = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && on) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  }, [partOn, v.mode]);
  const recOn = v.mode === "rec", bare = blank && !env.hasTrack && !live.length && !recOn, busy = ["starting", "ending", "mix", "free"].includes(v.mode), playing = v.mode === "play";
  const row = (t: Take, choose: boolean) => (
    <li key={t.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-[var(--border)] py-2">
      {choose && part ? (
        <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-base">
          <input type="radio" name="pick" checked={chosen?.id === t.id} onChange={() => v.pick(part.key, t.id)} className="h-5 w-5 shrink-0 accent-[var(--brick)]" />
          <span className="min-w-0 break-words">{t.name}. <span className="text-sm text-[var(--dim)]">{mmss(durOf(t))}</span></span>
        </label>
      ) : (
        <span className="min-w-0 flex-1 break-words text-base">{t.name}. <span className="text-sm text-[var(--dim)]">{mmss(durOf(t))}</span></span>
      )}
      <button type="button" disabled={recOn || busy} aria-label={`${playing && v.now.id === t.id ? "stop" : "play"} ${t.name}`} className={small} onClick={() => void v.hearTake(t)}>{playing && v.now.id === t.id ? "stop." : "play."}</button>
      <button type="button" aria-label={`delete ${t.name}`} disabled={recOn || busy} className={askDel === t.id ? "min-h-11 bg-[var(--brick)] px-3 py-2 text-sm text-[var(--on-accent)]" : "min-h-11 px-2 py-2 text-sm text-[var(--dim)]"} onClick={() => (askDel === t.id ? (setAskDel(""), v.dropTake(t.id)) : setAskDel(t.id))}>{askDel === t.id ? "delete it." : "delete."}</button>
      {part && t.scope === "part" && p.marked && t.from + durOf(t) > part.end - part.start + 0.6 && <p className="basis-full text-sm text-[var(--dim)]">it runs past the {part.name}. the song uses the first {mmss(part.end - part.start)}. give it more bars to hear more.</p>}
    </li>
  );
  const step = (label: string, less: string, more: string, val: string, dn: () => void, up: () => void) => (
    <div className="flex items-center gap-2">
      <span className="min-w-0 flex-1 text-base">{label} <span className="text-sm text-[var(--dim)]">{val}</span></span>
      <button type="button" aria-label={less} className={`${small} min-w-12`} onClick={dn}>{label === "timing." ? "earlier." : "−"}</button>
      <button type="button" aria-label={more} className={`${small} min-w-12`} onClick={up}>{label === "timing." ? "later." : "+"}</button>
    </div>
  );
  const c = v.comp, amt = (n: number) => (n === 0 ? "as it is." : `${Math.abs(n)} ${n > 0 ? "up" : "down"}.`);
  return (
    <section aria-label="voice" className={`app-voice ${recOn ? "" : "app-away"} shrink-0 overflow-y-auto bg-[var(--bg)] ${tall && !recOn ? "app-voice-tall" : ""}`}>
      <div className="mx-auto flex w-full app-inner max-w-3xl flex-col gap-2 px-3 py-2 sm:px-4">
        {!recOn && (
          <div role="group" aria-label="which part" className="flex flex-col gap-2">
            {p.marked && <div ref={partsR} className={`app-cells ${p.parts.length > 4 ? "app-cells-slide" : ""}`}>
              {p.parts.map((x) => <button key={x.key} type="button" aria-pressed={part?.key === x.key} onClick={() => (setWhere(x.key), go(x.i))}>{x.name}.{pickFor(x, v.takes, c) ? <span aria-label="has a voice"> ■</span> : ""}</button>)}
            </div>}
            <div className="app-cells">
              {p.marked ? <button type="button" aria-pressed={!part} onClick={() => setWhere("song")}>whole song.</button> : p.parts.map((x) => <button key={x.key} type="button" aria-pressed={part?.key === x.key} onClick={() => (setWhere(x.key), go(x.i))}>{x.name}.{pickFor(x, v.takes, c) ? <span aria-label="has a voice"> ■</span> : ""}</button>)}
              <button type="button" aria-expanded={tall} aria-label={tall ? "less. give the words more room" : "more. give the takes more room"} onClick={() => setTall(!tall)}>{tall ? "less." : "more."}</button>
            </div>
          </div>
        )}
        {bare && (
          <div className="flex flex-col gap-2">
            <p className="text-base">nothing to sing yet. write a line, or add a beat. or just hum an idea over the click.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={ink} onClick={write}>write a line.</button>
              <button type="button" className={ink} onClick={addBeat}>add your beat.</button>
            </div>
          </div>
        )}
        <div className="flex items-center gap-3">
          <button type="button" data-live={recOn || undefined} disabled={busy} className={`${bare ? small : brick} min-w-0 flex-1 ${bare ? "" : "app-go"}`} onClick={(e) => (recOn ? e.detail < 2 && v.stop() : void v.record(part ? part.key : "song"))}>{recOn ? "stop." : v.mode === "starting" ? "getting the mic." : v.mode === "ending" ? "keeping it." : `record ${part ? (p.marked ? part.name : "a voice note") : "the whole song"}.`}</button>
          {recOn && <Level v={v} />}
        </div>
        <p aria-live="polite" className="text-sm text-[var(--dim)]">
          {recOn ? (v.now.t < (part?.start ?? 0) ? "one bar to count you in." : `recording. ${mmss(v.now.t - (part?.start ?? 0))}`) : `${env.hasTrack ? "" : "no beat yet, so you'll hear the click. it isn't in the file. "}${p.marked ? "one bar counts you in, and it stops by itself at the end." : "one bar counts you in. stop when you're done."}`}
        </p>
        <Says v={v} />
        {!recOn && <>
        {list.length > 0 && (
          <div data-at="takes">
            <h3 className="text-base">{part ? `comp. pick the best ${p.marked ? part.name : "take"}.` : "whole song takes."}</h3>
            <p className="text-sm text-[var(--dim)]">{part ? (p.marked ? "the takes you pick, part by part, make the song." : "the one you pick is the one in the song.") : "tap a part above to use one of these there."}</p>
            <ul className="flex flex-col">
              {list.map((t) => row(t, !!part))}
              {part && <li className="py-1"><label className="flex min-h-11 items-center gap-3 text-base"><input type="radio" name="pick" checked={!chosen} onChange={() => v.pick(part.key, "")} className="h-5 w-5 shrink-0 accent-[var(--brick)]" />no voice here.</label></li>}
            </ul>
          </div>
        )}
        {lost.length > 0 && (
          <div>
            <h3 className="text-base">from parts that have gone.</h3>
            <ul className="flex flex-col">{lost.map((t) => <div key={t.id}>{row(t, false)}{part && <button type="button" className={`${small} my-1`} onClick={() => v.move(t.id, part.key)}>use it for {part.name}.</button>}</div>)}</ul>
          </div>
        )}
        {live.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-3">
            <button type="button" disabled={recOn || busy} className={ink} onClick={() => void v.hearSong()}>{playing && v.now.id === "song" ? `stop. ${mmss(v.now.t)} of ${mmss(p.length)}` : "hear the whole song."}</button>
            <details>
              <summary className="cursor-pointer py-2 text-base">volume and sound.</summary>
              <div className="flex flex-col gap-2 pb-2">
                <button type="button" aria-pressed={c.level} className={`${chip(c.level)} self-start`} onClick={() => v.sound({ level: !c.level })}>auto volume. {c.level ? "on." : "off."}</button>
                <p className="text-sm text-[var(--dim)]">light compression: evens your voice out and sits it over the beat. off leaves it as recorded.</p>
                {step("voice.", "voice down", "voice up", amt(c.voiceDb), () => v.sound({ voiceDb: Math.max(-18, c.voiceDb - 2) }), () => v.sound({ voiceDb: Math.min(18, c.voiceDb + 2) }))}
                {step("beat.", "beat down", "beat up", amt(c.beatDb), () => v.sound({ beatDb: Math.max(-18, c.beatDb - 2) }), () => v.sound({ beatDb: Math.min(18, c.beatDb + 2) }))}
                {step("timing.", "voice earlier", "voice later", c.lateMs ? `voice ${Math.abs(c.lateMs)} ms ${c.lateMs > 0 ? "earlier" : "later"}.` : "as it is.", () => v.sound({ lateMs: Math.min(500, c.lateMs + 20) }), () => v.sound({ lateMs: Math.max(-500, c.lateMs - 20) }))}
                <p className="text-sm text-[var(--dim)]">bluetooth headphones are often late. if your voice drags, tap earlier.</p>
              </div>
            </details>
            <button type="button" className={small} onClick={finish}>finish the song.</button>
            {env.hasTrack && <p className="text-sm text-[var(--dim)]">finish it and dep. can take this voice as your guide vocal, to learn the words by.</p>}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
          <input ref={memoR} type="file" accept="audio/*,.m4a,.mp3,.wav" aria-label="choose a voice memo or recording" className="hidden" onChange={(e) => (void v.memo(e.target.files?.[0]), (e.target.value = ""))} />
          <button type="button" disabled={recOn || busy} className={`${small} app-memo`} onClick={() => memoR.current?.click()}>bring in a voice memo.</button>
          {gone.length > 0 && <button type="button" className={small} onClick={() => gone.forEach((t) => v.bringBack(t.id))}>bring back {gone.length} deleted.</button>}
        </div>
        <p className="text-sm text-[var(--dim)]">{HEAD} {TRUTH} your voice stays on this device until you share or download it.</p>
        </>}
      </div>
    </section>
  );
}

/* ---------- finish. ---------- */
type Done = { at: number; title: string; id?: number };
const readDone = (): Done[] => {
  try {
    const d = JSON.parse(lsGet(DONE) || "[]") as Done[];
    return Array.isArray(d) ? d.filter((x) => x && Number.isFinite(x.at)) : [];
  } catch {
    return [];
  }
};
/* finished, by the draft itself where it was kept that way: two called untitled are two songs */
export const isFinished = (id: number | null) => id != null && readDone().some((d) => d.id === id);
const week = (t: number) => {
  const d = new Date(t);
  d.setHours(12, 0, 0, 0);
  return Math.round((d.getTime() - ((d.getDay() + 6) % 7) * 864e5) / 6048e5);
};
export function streak(done: Done[], now = Date.now()): number {
  const w = new Set(done.map((d) => week(d.at)));
  let k = week(now), n = 0;
  if (!w.has(k)) k--;
  while (w.has(k)) n++, k--;
  return n;
}
export function FinishSheet({ timed, goTime, goPad, v, env, words, pack, gig, goVoice, tryDemo, goTo }: { timed: number; goTime: () => void; goPad: () => void; tryDemo: () => void; goTo: (to: { sheet: "write" | "track"; line?: number }) => void; v: Voice; env: VoiceEnv; words: number; pack: { ready: boolean; busy: boolean; say: string; share(): void; download(): void }; gig: () => Promise<string>; goVoice: () => void }) {
  const p = v.plan(), voiced = p.parts.filter((x) => pickFor(x, v.takes, v.comp)).length, [done, setDone] = useState(readDone), [count, setCount] = useState(lsGet(STREAK) === "on"), [say, setSay] = useState(""), [gigSay, setGigSay] = useState("");
  const title = env.title.trim() || "untitled", mineNow = done.some((d) => (d.id != null && env.draft != null ? d.id === env.draft : d.title === title) && week(d.at) === week(Date.now())), thisWeek = done.filter((d) => week(d.at) === week(Date.now())).length;
  const busy = !["", "play"].includes(v.mode), on = v.mode === "play" && v.now.id === "song", sound = voiced > 0 || env.hasTrack, some = words > 0 || sound;
  const finished = () => {
    if (mineNow) return;
    const n = [...readDone(), { at: Date.now(), title, ...(env.draft != null ? { id: env.draft } : {}) }].slice(-400);
    lsSet(DONE, JSON.stringify(n));
    setDone(n);
  };
  const can = (() => {
    try {
      return !!v.file && typeof navigator.share === "function" && !!navigator.canShare?.({ files: [v.file.f] });
    } catch {
      return false;
    }
  })();
  const send = (share: boolean) => {
    const f = v.file?.f;
    if (!f) return;
    if (!share) return setSay(StitchSpine.download(f).say);
    // straight off the tap: the share sheet won't open otherwise
    navigator.share({ files: [f] }).then(() => setSay("the share sheet closed. if you saved it to files, check it's there."), (e: Error) => setSay(e.name === "AbortError" ? "share cancelled. nothing was sent." : "share didn't work here. use download."));
  };
  return (
    <section aria-label="finish" className="app-finish app-sheet app-sheet-open">
      <div className="mx-auto flex w-full app-inner max-w-3xl flex-col gap-5 px-4 py-4">
        <div className="flex flex-col gap-2">
          <h2 className="app-finish-name">finish {title}.</h2>
          <p className="text-sm text-[var(--dim)]">{words} {words === 1 ? "line" : "lines"}. {p.marked ? `${p.parts.length} ${p.parts.length === 1 ? "part" : "parts"}, ${voiced} with a voice. ` : voiced ? "one voice. " : ""}{env.trackName ? env.trackName + "." : "no beat."} {voiced ? "" : "a voice is optional."}</p>
          {v.pend && <p className="text-sm text-[var(--brick-text)]">your freestyle is waiting on the pad. <button type="button" className="min-h-11 underline underline-offset-4" onClick={goPad}>keep or delete it.</button></p>}
          {<button type="button" data-live={on || undefined} disabled={busy || !sound} className={`${brick} app-hear-all`} onClick={() => void v.hearSong()}>{on ? `stop. ${mmss(v.now.t)} of ${mmss(p.length)}` : "hear the whole song."}</button>}
          {(words > 0 || (some && !voiced)) && <div className="flex flex-wrap gap-2">
            {some && !voiced && <button type="button" className={small} onClick={goVoice}>add your voice.</button>}
            {words > 0 && <button type="button" className={small} onClick={goTime}>time the words. {timed ? `${timed} of ${words}` : ""}</button>}
          </div>}
        </div>
        {!some ? (
          <div className="flex flex-col gap-3">
            <p className="text-base">nothing here yet. write one line, then come back.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={ink} onClick={() => goTo({ sheet: "write", line: 0 })}>go to the pad.</button>
              <button type="button" className={small} onClick={tryDemo}>try the demo song.</button>
            </div>
          </div>
        ) : null}
        {!sound && (
          <div data-at="file" className="flex flex-col gap-2 border-t border-[var(--border)] pt-3">
            <h3 className="app-finish-h">mp3 or wav. a file you can play to people.</h3>
            <p className="text-sm">there's nothing to hear yet. add your beat or your voice, and these work.</p>
            <div className="app-pair">
              <button type="button" disabled className={ink}>make an mp3.</button>
              <button type="button" disabled className={small}>make a wav.</button>
            </div>
            <button type="button" className={`${small} self-start`} onClick={() => goTo({ sheet: "track" })}>add your beat.</button>
          </div>
        )}
        {sound && <div data-at="file" className="flex flex-col gap-2 border-t border-[var(--border)] pt-3">
          <h3 className="app-finish-h">mp3 or wav. a file you can play to people.</h3>
          <p className="text-sm text-[var(--dim)]">{TRUTH}</p>
          <div className="app-pair">
            <button type="button" disabled={busy} className={ink} onClick={() => (setSay(""), void v.make("mp3"))}>make an mp3.</button>
            <button type="button" disabled={busy} className={small} onClick={() => (setSay(""), void v.make("wav"))}>make a wav.</button>
          </div>
          {v.made && <p aria-live="polite" className="text-sm">{v.made}</p>}
          {v.file && (
            <div className="flex flex-col gap-2 bg-[var(--soft)] p-3">
              <p aria-live="polite" className="break-words text-base">{v.file.f.name}. <span className="text-sm text-[var(--dim)]">{mb(v.file.f.size)}.</span></p>
              {!v.fresh && <p className="text-sm text-[var(--brick-text)]">you've changed the song since. make it again to hear that.</p>}
              <div className="flex flex-wrap gap-2">
                {can && <button type="button" className={ink} onClick={() => send(true)}>share it.</button>}
                <button type="button" className={can ? small : ink} onClick={() => send(false)}>download it.</button>
              </div>
            </div>
          )}
          {say && <p aria-live="polite" className="text-sm text-[var(--brick-text)]">{say}</p>}
          <Says v={v} />
        </div>}
        {some && <div data-at="pack" className="flex flex-col gap-2 border-t border-[var(--border)] pt-3">
          <h3 className="app-finish-h">the song pack.</h3>
          <p className="text-sm text-[var(--dim)]">one file with the words, sections, timings, beat, takes and what you picked. it opens in dep., take. and ident., and it's your backup.</p>
          <div className="app-pair">
            <button type="button" disabled={!some} className={ink} onClick={pack.share}>{pack.busy ? "building it." : "share pack."}</button>
            <button type="button" disabled={!some || pack.busy} className={small} onClick={pack.download}>download pack.</button>
          </div>
          {pack.say && <p aria-live="polite" className="text-sm text-[var(--brick-text)]">{pack.say}</p>}
          <button type="button" data-at="gig" aria-describedby="gig-how" disabled={pack.busy} className="app-gig" onClick={() => (setGigSay(""), void gig().then(setGigSay))}>
            <span>gig it with dep.</span>
            <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M2 10h15M11 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
          </button>
          <p id="gig-how" className="text-sm text-[var(--dim)]">you check it in dep. before it's added. your draft stays here.{voiced && env.hasTrack ? " your rough vocal goes too, as a guide vocal to learn by. on stage it starts off." : env.hasTrack ? " record a rough vocal in voice. and it goes too, as a guide vocal to learn by." : ""}</p>
          {gigSay && <p role="alert" className="text-sm text-[var(--brick-text)]">{gigSay}</p>}
        </div>}
        <div data-at="week" className="flex flex-col gap-2 border-t border-[var(--border)] pt-3">
          {!mineNow ? (
            <>
              <h3 className="app-finish-h">one finished thing a week.</h3>
              <p className="text-sm text-[var(--dim)]">any piece counts: a verse, a song, a rough. {thisWeek ? `${thisWeek} finished this week.` : "nothing yet this week."}</p>
              {some && <button type="button" className={ink} onClick={finished}>it's finished.</button>}
            </>
          ) : (
            <>
              <p aria-live="polite" className="text-lg">{title}. finished. well done.</p>
            </>
          )}
          {(mineNow || count) && <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" checked={count} onChange={(e) => (setCount(e.target.checked), lsSet(STREAK, e.target.checked ? "on" : null))} className="h-5 w-5 shrink-0 accent-[var(--brick)]" />
            <span>count my weeks in a row.{count ? ` ${streak(done)} so far.` : ""} <span className="text-[var(--dim)]">only you see it.</span></span>
          </label>}
        </div>
        <p className="border-t border-[var(--border)] pt-3 text-sm text-[var(--dim)]">your words and voice stay on this device until you share or download them. no account. to keep a copy of everything, use <a className="underline underline-offset-4" href="/stitch/library/">whole library.</a></p>
      </div>
    </section>
  );
}
