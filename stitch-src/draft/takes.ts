/* voices for draft.: takes kept on this device, how a song is laid out against its beat, which take is heard where,
   the mix, wav and mp3, turning speech into words, and takes in and out of a song pack.
   nothing here touches the pad. App.tsx and Voice.tsx ask it for things. */
import type { Pack } from "../shell/spine";

export type Take = {
  id: string; // "<voice>:<random>". every take of a draft starts with that draft's voice key
  name: string;
  made: string;
  kind: "note" | "freestyle" | "memo" | "guest";
  scope: "part" | "song";
  part: string; // the part it was sung for: "verse#1". empty for a whole song pass
  from: number; // where its first sample sits, in seconds from that part's start, or the song's
  sr: number;
  pcm: Int16Array;
  words?: string;
  gone?: number; // deleted, and when. kept a week so it can come back
};
export type Comp = { k: string; picks: Record<string, string>; level: boolean; voiceDb: number; beatDb: number; lateMs: number };
export type Part = { key: string; name: string; start: number; end: number; bars: number; i: number };
export type Plan = {
  parts: Part[];
  length: number;
  marked: boolean;
  /* song second 0 is a in the beat. it goes round from b to a when it wraps */
  beat: { kind: "track"; a: number; b: number; wrap: boolean } | { kind: "click" };
  barSec: number;
};
export const newComp = (k: string): Comp => ({ k, picks: {}, level: true, voiceDb: 0, beatDb: 0, lateMs: 0 });
export const durOf = (t: Take) => t.pcm.length / t.sr;
const rand = () => Math.random().toString(36).slice(2, 10);
export const newVoiceKey = () => "voice-" + Date.now().toString(36) + rand();
export const newTakeId = (voice: string) => voice + ":" + Date.now().toString(36) + rand();

/* ---------- kept on this device ---------- */
let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  return (dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open("draft-voice", 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("takes", { keyPath: "id" });
      r.result.createObjectStore("comps", { keyPath: "k" });
    };
    r.onsuccess = () => {
      r.result.onversionchange = () => {
        r.result.close();
        dbp = null;
      };
      res(r.result);
    };
    r.onerror = () => {
      dbp = null;
      rej(r.error);
    };
    r.onblocked = () => {
      dbp = null;
      rej(new Error("another tab is holding it."));
    };
  }));
}
async function change(store: "takes" | "comps", fn: (s: IDBObjectStore) => void): Promise<void> {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(store, "readwrite", { durability: "strict" });
    fn(t.objectStore(store));
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
const of = (voice: string) => IDBKeyRange.bound(voice + ":", voice + ":\uffff");
export const saveTake = (t: Take) => change("takes", (s) => void s.put(t));
export const saveComp = (c: Comp) => change("comps", (s) => void s.put(c));
const KEEP_GONE = 7 * 864e5;
export async function loadVoice(voice: string): Promise<{ takes: Take[]; comp: Comp }> {
  const d = await db();
  const t = d.transaction(["takes", "comps"]);
  const all = await new Promise<Take[]>((res, rej) => {
    const q = t.objectStore("takes").getAll(of(voice));
    q.onsuccess = () => res(q.result as Take[]);
    q.onerror = () => rej(q.error);
  });
  const comp = await new Promise<Comp | undefined>((res, rej) => {
    const q = d.transaction("comps").objectStore("comps").get(voice);
    q.onsuccess = () => res(q.result as Comp | undefined);
    q.onerror = () => rej(q.error);
  });
  const old = all.filter((x) => x.gone && Date.now() - x.gone > KEEP_GONE);
  if (old.length) void change("takes", (s) => old.forEach((x) => s.delete(x.id))).catch(() => {});
  return { takes: all.filter((x) => !old.includes(x)).sort((a, b) => (a.made < b.made ? -1 : 1)), comp: { ...newComp(voice), ...comp } };
}
/* only when the draft, and every recovery copy of it, has gone */
export const dropVoice = (voice: string) =>
  change("takes", (s) => void s.delete(of(voice))).then(() => change("comps", (s) => void s.delete(voice)));
export function whyNotKept(e: unknown): string {
  const n = (e as { name?: string } | null)?.name;
  return n === "QuotaExceededError"
    ? "this phone is out of room, so that voice isn't kept. delete old takes, or free some space, then try again."
    : "that voice couldn't be kept on this device. it is still here until you close the page: download it, or try again.";
}

/* ---------- the song against its beat ---------- */
export function planSong(o: {
  sections: { name: string; bars: number; marked: boolean; lines: number }[];
  barSec: number; loopBars: number; hasTrack: boolean; whole: boolean; loopStart: number; loopEnd: number; duration: number; beatOffset: number;
  /* the longest take on an unmarked draft: with no sections, the song is as long as what was said */
  longest?: number;
}): Plan {
  const whole = o.hasTrack && (o.whole || o.loopEnd <= o.loopStart) && o.duration > 0, region = o.hasTrack && !whole && o.loopEnd > o.loopStart;
  const used = o.sections.filter((s) => s.marked || s.lines > 0), marked = used.some((s) => s.marked), parts: Part[] = [];
  if (!marked) {
    const len = Math.max(o.loopBars * o.barSec, whole ? o.duration : 0, o.longest ?? 0);
    parts.push({ key: "#1", name: "the draft", start: 0, end: len, bars: o.loopBars, i: Math.max(0, o.sections.indexOf(used[0] as (typeof used)[0])) });
  } else {
    const seen: Record<string, number> = {}, total: Record<string, number> = {};
    let at = whole ? Math.max(0, o.beatOffset) : 0;
    for (const s of used) total[s.name.toLowerCase()] = (total[s.name.toLowerCase()] ?? 0) + 1;
    for (const s of used) {
      const n = s.name.toLowerCase(), k = (seen[n] = (seen[n] ?? 0) + 1), label = s.name || "opening";
      parts.push({ key: n + "#" + k, name: (total[n] ?? 0) > 1 ? label + " " + k : label, start: at, end: (at += s.bars * o.barSec), bars: s.bars, i: o.sections.indexOf(s) });
    }
  }
  let length = parts[parts.length - 1]?.end ?? 0;
  if (whole) {
    // a short file under a long song is a loop. otherwise the track says how long the song is
    if (length >= o.duration * 1.5) return { parts, length, marked, barSec: o.barSec, beat: { kind: "track", a: 0, b: o.duration, wrap: true } };
    length = o.duration;
    for (const p of parts) p.end = Math.min(p.end, length);
    return { parts: parts.filter((p) => p.end - p.start > 0.05), length, marked, barSec: o.barSec, beat: { kind: "track", a: 0, b: o.duration, wrap: false } };
  }
  return { parts, length, marked, barSec: o.barSec, beat: region ? { kind: "track", a: o.loopStart, b: o.loopEnd, wrap: true } : { kind: "click" } };
}

/* ---------- which take is heard where ---------- */
export const forPart = (takes: Take[], p: Part) => takes.filter((t) => !t.gone && (t.scope === "song" || t.part === p.key));
const covers = (t: Take, p: Part) => t.scope === "part" ? t.part === p.key : t.from < p.end - 0.2 && t.from + durOf(t) > p.start + 0.2;
/* what you picked. where nothing is picked, the newest take that reaches it. "" is no voice here */
export function pickFor(p: Part, takes: Take[], comp: Comp): Take | null {
  const id = comp.picks[p.key];
  if (id === "") return null;
  const live = takes.filter((t) => !t.gone);
  return (id && live.find((t) => t.id === id)) || [...live].reverse().find((t) => covers(t, p)) || null;
}
export type Slice = { take: Take; at: number; skip: number; dur: number };
const PRE = 0.35, TAIL = 0.5;
export function slices(plan: Plan, takes: Take[], comp: Comp): Slice[] {
  const out: Slice[] = [];
  let run: { take: Take; a: number; b: number } | null = null;
  const push = (take: Take, zero: number, a: number, b: number) => {
    // zero: where the take's first sample falls in the song
    const s = Math.max(a, zero, 0), e = Math.min(b, zero + durOf(take), plan.length);
    if (e - s > 0.02) out.push({ take, at: s, skip: s - zero, dur: e - s });
  };
  const close = () => {
    if (run) push(run.take, run.take.from, run.a, run.b);
    run = null;
  };
  plan.parts.forEach((p, i) => {
    const t = pickFor(p, takes, comp), last = i === plan.parts.length - 1;
    if (t?.scope === "song") {
      // one pass over several parts stays in one piece, with its own run in and run out
      const r = run as { take: Take; a: number; b: number } | null;
      if (r?.take === t) r.b = last ? plan.length : p.end;
      else {
        close();
        run = { take: t, a: i ? p.start : 0, b: last ? plan.length : p.end };
      }
      return;
    }
    close();
    if (t) push(t, p.start + (t.part === p.key || t.scope === "part" ? t.from : 0), p.start - PRE, last && !plan.marked ? plan.length : p.end + TAIL);
  });
  close();
  return out;
}

/* ---------- a voice that sits over the beat ---------- */
const db2 = (d: number) => Math.pow(10, d / 20), toDb = (v: number) => 20 * Math.log10(Math.max(v, 1e-6));
/* how loud it is while something is going on: quiet gaps don't count */
export function loudness(x: { length: number; [i: number]: number }, sr: number, scale = 1): number {
  const n = Math.max(1, Math.round(sr * 0.05)), w: number[] = [];
  for (let i = 0; i + n <= x.length; i += n) {
    let s = 0;
    for (let j = i; j < i + n; j += 2) s += (x[j] as number) * (x[j] as number);
    w.push(Math.sqrt((2 * s) / n) * scale);
  }
  if (!w.length) return -90;
  const top = Math.max(...w), on = w.filter((v) => v > top * 0.12);
  return toDb(Math.sqrt(on.reduce((a, v) => a + v * v, 0) / Math.max(1, on.length)));
}
/* rumble off, loud bits held down, then set just over the beat. basic on purpose */
export function evenOut(pcm: Int16Array, sr: number, targetDb: number): Float32Array {
  const n = pcm.length, x = new Float32Array(n), rc = 1 / (2 * Math.PI * 85), a = rc / (rc + 1 / sr);
  let py = 0, px = 0;
  for (let i = 0; i < n; i++) {
    const v = (pcm[i] as number) / 32768;
    py = a * (py + v - px);
    px = v;
    x[i] = py;
  }
  const loud = loudness(x, sr);
  if (loud < -70) return x; // nothing there: leave the hiss alone
  const th = loud - 4, up = 1 - Math.exp(-1 / (sr * 0.006)), dn = 1 - Math.exp(-1 / (sr * 0.14));
  let e = 0, hold = 1;
  for (let i = 0; i < n; i++) {
    const v = Math.abs(x[i] as number);
    e += (v - e) * (v > e ? up : dn);
    if (!(i & 15)) {
      const over = toDb(e) + 3 - th;
      hold = over > 0 ? db2(-over * 0.7) : 1;
    }
    x[i] = (x[i] as number) * hold;
  }
  const g = db2(Math.min(30, targetDb - loudness(x, sr)));
  for (let i = 0; i < n; i++) {
    const v = (x[i] as number) * g, m = Math.abs(v);
    x[i] = m > 0.8 ? Math.sign(v) * (0.8 + 0.2 * Math.tanh((m - 0.8) / 0.2)) : v;
  }
  return x;
}
export const plainVoice = (pcm: Int16Array) => Float32Array.from(pcm, (v) => v / 32768);
/* one level per beat, so a take sounds the same in the comp and on its own */
export const voiceTarget = (beatDb: number | null) => (beatDb == null ? -18 : Math.min(-13, Math.max(-24, beatDb + 1.5)));

/* ---------- playing it and mixing it: the same wiring for both ---------- */
export type Mix = { plan: Plan; beat: AudioBuffer | null; click: AudioBuffer | null; voices: { buf: AudioBuffer; at: number; skip: number; dur: number }[]; voiceDb: number; beatDb: number; lateMs: number };
export function wire(ctx: BaseAudioContext, dest: AudioNode, m: Mix, from: number, when: number, to = m.plan.length): () => void {
  const nodes: AudioBufferSourceNode[] = [], bg = ctx.createGain(), vg = ctx.createGain();
  bg.gain.value = db2(m.beatDb) * 0.8;
  vg.gain.value = db2(m.voiceDb) * 0.8;
  bg.connect(dest);
  vg.connect(dest);
  const b = m.plan.beat, len = to - from;
  if (b.kind === "track" && m.beat) {
    const s = ctx.createBufferSource(), end = Math.min(b.b, m.beat.duration), a = Math.min(b.a, end), span = end - a;
    s.buffer = m.beat;
    s.connect(bg);
    if (b.wrap && span > 0) {
      s.loop = true;
      s.loopStart = a;
      s.loopEnd = end;
      s.start(when, a + (((from % span) + span) % span));
    } else s.start(when + Math.max(0, -from), Math.min(end, Math.max(0, a + from)));
    if (Number.isFinite(len)) {
      bg.gain.setValueAtTime(bg.gain.value, when + Math.max(0, len - 0.05));
      bg.gain.linearRampToValueAtTime(0, when + len);
      s.stop(when + len);
    }
    nodes.push(s);
  }
  if (m.click && (b.kind === "click" || from < 0)) {
    // the click counts you in, and stands in for a beat that isn't there. it is never in the file
    const s = ctx.createBufferSource(), g = ctx.createGain(), bar = m.plan.barSec;
    s.buffer = m.click;
    s.loop = true;
    s.loopEnd = bar;
    s.connect(g).connect(dest);
    g.gain.value = 0.7;
    s.start(when, ((from % bar) + bar) % bar);
    if (b.kind !== "click") s.stop(when - from);
    else if (Number.isFinite(len)) s.stop(when + len);
    nodes.push(s);
  }
  const late = m.lateMs / 1000;
  for (const v of m.voices) {
    const at = v.at - late, s0 = Math.max(at, from), e0 = Math.min(at + v.dur, to);
    if (e0 - s0 <= 0.01) continue;
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = when + s0 - from, f = Math.min(0.015, (e0 - s0) / 3);
    s.buffer = v.buf;
    s.connect(g).connect(vg);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + f);
    g.gain.setValueAtTime(1, t + (e0 - s0) - f);
    g.gain.linearRampToValueAtTime(0, t + (e0 - s0));
    s.start(t, v.skip + (s0 - at), e0 - s0);
    nodes.push(s);
  }
  return () => {
    for (const s of nodes)
      try {
        s.stop();
      } catch {
        /* it had already ended */
      }
    bg.disconnect();
    vg.disconnect();
  };
}
export const RATE = 44100;
export async function mixDown(m: Mix): Promise<{ L: Float32Array; R: Float32Array; sr: number }> {
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(m.plan.length * RATE)), RATE);
  wire(ctx, ctx.destination, { ...m, click: null }, 0, 0);
  const b = await ctx.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1);
  let pk = 0;
  for (let i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i] as number), Math.abs(R[i] as number));
  if (pk > 0.89) {
    const g = 0.89 / pk;
    for (let i = 0; i < L.length; i++) {
      L[i] = (L[i] as number) * g;
      R[i] = (R[i] as number) * g;
    }
  }
  return { L, R, sr: RATE };
}

/* ---------- files ---------- */
const s16 = (v: number) => (v < -1 ? -32768 : v > 1 ? 32767 : Math.round(v * 32767));
export function wavBytes(ch: Int16Array[], sr: number): Uint8Array<ArrayBuffer> {
  const n = ch[0]?.length ?? 0, c = ch.length, out = new ArrayBuffer(44 + n * c * 2), v = new DataView(out);
  const w = (o: number, s: string) => [...s].forEach((x, i) => v.setUint8(o + i, x.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n * c * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, c, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * c * 2, true); v.setUint16(32, c * 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * c * 2, true);
  const d = new Int16Array(out, 44);
  for (let k = 0; k < c; k++) for (let i = 0; i < n; i++) d[i * c + k] = (ch[k] as Int16Array)[i] as number;
  return new Uint8Array(out);
}
/* only the plain kind written above: 16 bit, one voice */
export function readWav(u: Uint8Array): { sr: number; pcm: Int16Array } | null {
  if (u.length < 46) return null;
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength), tag = (o: number) => String.fromCharCode(...u.subarray(o, o + 4));
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
  let o = 12, sr = 0;
  while (o + 8 <= u.length) {
    const id = tag(o), len = v.getUint32(o + 4, true), at = o + 8;
    if (id === "fmt ") {
      if (len < 16 || at + 16 > u.length || v.getUint16(at, true) !== 1 || v.getUint16(at + 2, true) !== 1 || v.getUint16(at + 14, true) !== 16) return null;
      sr = v.getUint32(at + 4, true);
    } else if (id === "data") {
      if (sr < 8000 || sr > 192000) return null;
      const n = Math.floor(Math.min(len, u.length - at) / 2), pcm = new Int16Array(n);
      for (let i = 0; i < n; i++) pcm[i] = v.getInt16(at + i * 2, true);
      return { sr, pcm };
    }
    o = at + len + (len & 1);
  }
  return null;
}
export const toInt = (x: Float32Array) => Int16Array.from(x, s16);
export const wavFile = (m: { L: Float32Array; R: Float32Array; sr: number }, name: string) => new File([wavBytes([toInt(m.L), toInt(m.R)], m.sr)], name, { type: "audio/wav" });
/* made on this device, off to one side so the page stays alive */
export function mp3File(m: { L: Float32Array; R: Float32Array; sr: number }, name: string, onPart: (f: number) => void): Promise<File> {
  return new Promise((res, rej) => {
    const w = new Worker("/draft/mp3.js"), bad = () => {
      w.terminate();
      rej(new Error("the mp3 maker didn't start here."));
    };
    w.onerror = bad;
    w.onmessageerror = bad;
    w.onmessage = (e: MessageEvent<{ part?: number; done?: Uint8Array<ArrayBuffer>[]; bad?: string }>) => {
      if (e.data.part != null) return onPart(e.data.part);
      if (!e.data.done) return bad();
      w.terminate();
      res(new File(e.data.done, name, { type: "audio/mpeg" }));
    };
    const L = toInt(m.L), R = toInt(m.R);
    w.postMessage({ L, R, sr: m.sr }, [L.buffer, R.buffer]);
  });
}

/* ---------- the mic ---------- */
const TAPE = `class T extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(4096);this.n=0;this.t=0;this.port.onmessage=()=>{this.f();this.port.postMessage(null);this.end=1}}
f(){if(this.n)this.port.postMessage({t:this.t,x:this.b.slice(0,this.n)});this.n=0}
process(i){if(this.end)return false;const x=i[0]&&i[0][0];if(!x)return true;if(this.n&&Math.abs(currentTime-this.t-this.n/sampleRate)>.5/sampleRate)this.f();if(!this.n)this.t=currentTime;this.b.set(x,this.n);this.n+=x.length;if(this.n>=4096)this.f();return true}}
registerProcessor('draft-tape',T)`;
const ready = new WeakMap<BaseAudioContext, Promise<void>>();
export type Tape = { stop(): Promise<{ pcm: Int16Array; sr: number; t0: number; peak: number }>; lag: number };
export function micProblem(e: unknown): string {
  const n = (e as { name?: string } | null)?.name;
  return n === "NotAllowedError" || n === "SecurityError"
    ? "the mic is blocked for this page. allow it in your browser's settings for this site, then try again. your words are untouched."
    : n === "NotFoundError" || n === "OverconstrainedError"
      ? "there's no mic here that this page can use."
      : n === "NotReadableError"
        ? "something else is using the mic. close it, then try again."
        : "the mic didn't start. try again.";
}
/* opening a mic can make a laptop change over its sound: headphones go to their call setting, safari pauses the page.
   so nothing starts until the clock has been seen to run. false if it never does */
export async function steady(ctx: AudioContext, most = 5000): Promise<boolean> {
  const by = performance.now() + most;
  for (let good = 0; performance.now() < by; ) {
    const t = ctx.currentTime, w = performance.now();
    await new Promise((r) => setTimeout(r, 120));
    good = ctx.state === "running" && ctx.currentTime - t > ((performance.now() - w) / 1000) * 0.4 ? good + 1 : 0;
    if (good >= 3) return true;
    if (!good) void ctx.resume().catch(() => {});
  }
  return false;
}
/* the mic as it is: no echo cancelling, which would turn the beat down */
export async function openTape(ctx: AudioContext, onLoud: (peak: number) => void, onLost: () => void): Promise<Tape> {
  if (!navigator.mediaDevices?.getUserMedia || !ctx.audioWorklet) throw Object.assign(new Error("no mic"), { name: "NotFoundError" });
  try {
    const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (s) s.type = "play-and-record";
  } catch {
    /* older phones decide for themselves */
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const off = () => {
    stream.getTracks().forEach((t) => t.stop());
    try {
      const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (s) s.type = "playback";
    } catch {
      /* as above */
    }
  };
  try {
    if (!ready.has(ctx)) {
      const url = URL.createObjectURL(new Blob([TAPE], { type: "text/javascript" }));
      ready.set(ctx, ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url)));
    }
    await ready.get(ctx);
    await ctx.resume();
    const src = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, "draft-tape", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: "explicit" }), mute = ctx.createGain();
    mute.gain.value = 0;
    src.connect(node).connect(mute).connect(ctx.destination);
    const got: { t: number; x: Int16Array }[] = [];
    let peak = 0, ended: (() => void) | null = null;
    node.port.onmessage = (e: MessageEvent<{ t: number; x: Float32Array } | null>) => {
      if (!e.data) return ended?.();
      let p = 0;
      for (const v of e.data.x) p = Math.max(p, Math.abs(v));
      peak = Math.max(peak, p);
      onLoud(p);
      got.push({ t: e.data.t, x: toInt(e.data.x) });
    };
    stream.getAudioTracks()[0]?.addEventListener("ended", onLost);
    const set = stream.getAudioTracks()[0]?.getSettings() as { latency?: number } | undefined;
    return {
      lag: (ctx.baseLatency || 0) + ((ctx as { outputLatency?: number }).outputLatency || 0) + (set?.latency && set.latency < 0.3 ? set.latency : 0),
      async stop() {
        await new Promise<void>((res) => {
          ended = res;
          node.port.postMessage(1);
          setTimeout(res, 400);
        });
        src.disconnect();
        node.disconnect();
        mute.disconnect();
        off();
        const sr = ctx.sampleRate, t0 = got[0]?.t ?? 0, last = got[got.length - 1];
        // put down by the clock, so a skipped moment is a silence and never a slip
        const pcm = new Int16Array(last ? Math.round((last.t - t0) * sr) + last.x.length : 0);
        for (const g of got) pcm.set(g.x.subarray(0, Math.max(0, pcm.length - Math.round((g.t - t0) * sr))), Math.round((g.t - t0) * sr));
        return { pcm, sr, t0, peak };
      },
    };
  } catch (e) {
    off();
    throw e;
  }
}

/* ---------- what you said, as words. the browser listens. draft. never makes a word up ---------- */
type Heard = { isFinal: boolean; length: number; [i: number]: { transcript: string; confidence?: number } };
type Rec = {
  continuous: boolean; interimResults: boolean; maxAlternatives: number; lang: string; processLocally?: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<Heard> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
};
type RecMaker = (new () => Rec) & { available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string> };
export const maker = (): RecMaker | null => {
  const w = window as unknown as { SpeechRecognition?: RecMaker; webkitSpeechRecognition?: RecMaker };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
export const canHear = () => !!maker();
export const lang = () => navigator.language || "en-GB";
/* some browsers can do it without sending anything. asked first, so we can say which it is */
export async function hearsHere(): Promise<boolean> {
  try {
    return (await maker()?.available?.({ langs: [lang()], processLocally: true })) === "available";
  } catch {
    return false;
  }
}
const UA = typeof navigator === "undefined" ? "" : navigator.userAgent;
/* a phone hands the mic to one listener at a time, and safari does the same on a laptop */
export const hearsAndTapes = () => /Chrome\//.test(UA) && !/Android|Mobile/.test(UA) && !(navigator.maxTouchPoints > 1 && /Mac/.test(UA));
export const EARS_OFF: Record<string, string> = {
  "not-allowed": "turning speech into words was refused on this browser.",
  "service-not-allowed": "turning speech into words is switched off on this phone. on an iphone it needs siri or dictation on.",
  "audio-capture": "the browser couldn't use the mic to turn speech into words.",
  network: "this browser needs the internet to turn speech into words.",
  "language-not-supported": "this browser can't turn speech into words in your language.",
};
export function listen(here: boolean, onWords: (lines: string[], now: string) => void, onFail: (why: string) => void): { stop(): Promise<{ lines: string[]; doubt: Doubt[] }> } {
  const M = maker();
  if (!M) throw new Error("no speech");
  const done: Phrase[] = [], android = /Android/.test(UA);
  let live = true, mine: Phrase[] = [], now = "", ended: (() => void) | null = null, starts: number[] = [];
  const all = () => [...done, ...mine], unsettled = (): Phrase[] => (now ? [{ s: now, alts: [], low: true }] : []);
  const go = () => {
    const r = new M();
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 4;
    r.lang = lang();
    if (here) r.processLocally = true;
    r.onresult = (e) => {
      const fin: Phrase[] = [];
      now = "";
      for (let i = 0; i < e.results.length; i++) {
        const x = e.results[i] as Heard, top = x[0], s = top?.transcript.trim() ?? "";
        if (!top || !s) continue;
        const c = top.confidence ?? 0, p: Phrase = { s, alts: Array.from({ length: Math.max(0, (x.length || 1) - 1) }, (_, k) => x[k + 1]?.transcript.trim() ?? "").filter((t) => t && t.toLowerCase() !== s.toLowerCase()), low: c > 0 && c < 0.6 };
        if (!x.isFinal) now += (now ? " " : "") + s;
        // android repeats itself, a little longer each time
        else if (android && fin.length && s.toLowerCase().startsWith((fin[fin.length - 1] as Phrase).s.toLowerCase())) fin[fin.length - 1] = p;
        else fin.push(p);
      }
      mine = fin;
      onWords(layOut(all()).lines, now);
    };
    r.onerror = (e) => {
      if (live && EARS_OFF[e.error]) {
        live = false;
        onFail(EARS_OFF[e.error] as string);
      }
    };
    r.onend = () => {
      // it stops by itself after a pause. words not yet settled are still yours
      done.push(...mine, ...unsettled());
      mine = [];
      now = "";
      if (!live) return ended?.();
      starts = [...starts.filter((t) => Date.now() - t < 4000), Date.now()];
      if (starts.length > 6) {
        live = false;
        return onFail("the browser keeps stopping listening.");
      }
      setTimeout(() => {
        if (live) cur = go();
        else ended?.();
      }, 120);
    };
    r.start();
    return r;
  };
  let cur = go();
  return {
    async stop() {
      live = false;
      await new Promise<void>((res) => {
        ended = res;
        try {
          cur.stop();
        } catch {
          res();
        }
        setTimeout(res, 1500);
      });
      cur.onresult = cur.onend = cur.onerror = null;
      return layOut([...all(), ...unsettled()]);
    },
  };
}
/* words it wasn't sure of: line l, from word w, n words long, and what else it might have been */
export type Doubt = { l: number; w: number; n: number; alts: string[] };
type Phrase = { s: string; alts: string[]; low: boolean };
const plainWord = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");
/* where the browser's own second guesses differ from its first */
export function doubtsOf(p: Phrase): { w: number; n: number; alts: string[] }[] {
  const W = p.s.split(/\s+/).filter(Boolean), out: { w: number; n: number; alts: string[] }[] = [];
  for (const alt of p.alts) {
    const B = alt.split(/\s+/).filter(Boolean), a = W.map(plainWord), b = B.map(plainWord), L = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
    const at = (i: number, j: number) => (L[i] as number[])[j] as number;
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) (L[i] as number[])[j] = a[i] === b[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
    let i = 0, j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) {
        i++;
        j++;
        continue;
      }
      const i0 = i, j0 = j;
      while ((i < a.length || j < b.length) && !(i < a.length && j < b.length && a[i] === b[j])) {
        if (j >= b.length || (i < a.length && at(i + 1, j) >= at(i, j + 1))) i++;
        else j++;
      }
      if (i === i0 || j === j0) continue; // a word more or less is not a second guess at a word
      const say = B.slice(j0, j).join(" "), same = out.find((d) => d.w === i0 && d.n === i - i0);
      if (same) same.alts.includes(say) || same.alts.push(say);
      else if (!out.some((d) => d.w < i && i0 < d.w + d.n)) out.push({ w: i0, n: i - i0, alts: [say] });
    }
  }
  if (!out.length && p.low && W.length) out.push({ w: 0, n: W.length, alts: [] });
  return out.sort((x, y) => x.w - y.w);
}
/* a breath is a line. a long breath is more than one */
export function layOut(said: Phrase[]): { lines: string[]; doubt: Doubt[] } {
  const lines: string[] = [], doubt: Doubt[] = [];
  for (const p of said) {
    const w = p.s.split(/\s+/).filter(Boolean), n = Math.ceil(w.length / 10), k = Math.ceil(w.length / Math.max(1, n)), ds = doubtsOf(p);
    for (let i = 0; i < n; i++) {
      const a = i * k, b = Math.min(w.length, a + k);
      for (const d of ds) {
        const from = Math.max(d.w, a), to = Math.min(d.w + d.n, b);
        // cut in two by the end of a line: still marked, but its second guess no longer fits
        if (to > from) doubt.push({ l: lines.length, w: from - a, n: to - from, alts: to - from === d.n ? d.alts : [] });
      }
      lines.push(w.slice(a, b).join(" "));
    }
  }
  return { lines, doubt };
}

/* where in the song the voice is heard inside a part, first sound to last */
export function sungIn(p: Part, s: Slice[]): [number, number] | null {
  let a = Infinity, b = -Infinity;
  for (const x of s) {
    // the tail of one part's take, ringing on into the next, isn't that part being sung
    if (x.take.scope === "part" && x.take.part !== p.key) continue;
    const { pcm, sr } = x.take, from = Math.max(x.at, p.start), to = Math.min(x.at + x.dur, p.end), step = Math.max(1, Math.round(sr * 0.02));
    if (to - from < 0.2) continue;
    const i0 = Math.max(0, Math.round((from - x.at + x.skip) * sr)), i1 = Math.min(pcm.length, Math.round((to - x.at + x.skip) * sr)), w: number[] = [];
    for (let i = i0; i < i1; i += step) {
      let m = 0;
      for (let j = i; j < Math.min(i1, i + step); j++) m = Math.max(m, Math.abs(pcm[j] as number));
      w.push(m);
    }
    const top = w.reduce((m, v) => Math.max(m, v), 0), on = (v: number) => v > top * 0.15;
    if (top < 200) continue;
    a = Math.min(a, from + (w.findIndex(on) * step) / sr);
    b = Math.max(b, from + ((w.length - [...w].reverse().findIndex(on)) * step) / sr);
  }
  return b > a ? [a, b] : null;
}

/* ---------- in and out of a song pack ---------- */
const isVoice = (a: { id: string }) => /^voice-/.test(a.id);
const half = (p: Int16Array) => Int16Array.from({ length: p.length >> 1 }, (_, i) => ((p[i * 2] as number) + (p[i * 2 + 1] as number)) >> 1);
export async function voiceOut(pack: Pack, takes: Take[], comp: Comp, plan: Plan): Promise<string[]> {
  const live = takes.filter((t) => !t.gone), notes: string[] = [], d = (pack.extensions.draft ??= {});
  pack.assets = pack.assets.filter((a) => !isVoice(a));
  delete d.voice;
  if (!live.length) return notes;
  // the ones in the comp go in first, in case they don't all fit
  const used = new Set(slices(plan, takes, comp).map((s) => s.take.id)), order = [...live].sort((a, b) => +used.has(b.id) - +used.has(a.id));
  const room = StitchSpine.contract.LIMITS.maxEmbeddedBytesTotal - StitchSpine.embedded(pack), size = (small: boolean) => live.reduce((s, t) => s + 44 + (t.pcm.length * 2) / (small && t.sr > 30000 ? 2 : 1), 0);
  const small = size(false) > room;
  let left = room, out = 0;
  const list: Record<string, unknown>[] = [];
  for (const t of order) {
    const lo = small && t.sr > 30000, id = "voice-" + (t.id.split(":")[1] ?? rand());
    const a = await StitchSpine.asset(id, "voice-take", t.name + ".wav", "audio/wav", wavBytes([lo ? half(t.pcm) : t.pcm], lo ? Math.round(t.sr / 2) : t.sr), { durationSec: durOf(t) }, left);
    if (a.embedded) left -= a.bytes as number;
    else out++;
    pack.assets.push(a);
    list.push({ asset: id, name: t.name, made: t.made, kind: t.kind, scope: t.scope, part: t.part, from: t.from, words: t.words ?? "" });
  }
  const short = (id: string) => id && "voice-" + (id.split(":")[1] ?? "");
  d.voice = { version: 1, takes: list, picks: Object.fromEntries(Object.entries(comp.picks).map(([k, v]) => [k, short(v)])), level: comp.level, voiceDb: comp.voiceDb, beatDb: comp.beatDb, lateMs: comp.lateMs };
  if (small) notes.push("the voices are in the pack at a lower quality, so they fit.");
  if (out) notes.push(`${out} ${out === 1 ? "take didn't" : "takes didn't"} fit in the pack: it holds 20 mb of audio. ${out === 1 ? "it is" : "they are"} still on this device.`);
  return notes;
}
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
export function voiceIn(pack: Pack | null, voice: string): { takes: Take[]; comp: Comp; missing: number } {
  const v = pack?.extensions?.draft?.voice, comp = newComp(voice), takes: Take[] = [];
  let missing = 0;
  if (!v || typeof v !== "object" || !Array.isArray(v.takes)) return { takes, comp, missing };
  const now: Record<string, string> = {};
  for (const t of v.takes.slice(0, 200)) {
    if (!t || typeof t !== "object") continue;
    const bytes = StitchSpine.assetBytes(pack!.assets.find((a) => a.id === t.asset)), w = bytes && readWav(bytes);
    if (!w || !w.pcm.length) {
      missing++;
      continue;
    }
    const id = newTakeId(voice);
    now[t.asset] = id;
    takes.push({
      id, name: str(t.name, 80) || "take", made: str(t.made, 40) || new Date().toISOString(), kind: ["note", "freestyle", "memo", "guest"].includes(t.kind) ? t.kind : "note",
      scope: t.scope === "song" ? "song" : "part", part: str(t.part, 120), from: num(t.from, -60, 86400, 0), sr: w.sr, pcm: w.pcm, words: str(t.words, 20000) || undefined,
    });
  }
  for (const [k, id] of Object.entries((v.picks && typeof v.picks === "object" ? v.picks : {}) as Record<string, unknown>)) if (id === "") comp.picks[k.slice(0, 120)] = ""; else if (typeof id === "string" && now[id]) comp.picks[k.slice(0, 120)] = now[id];
  comp.level = v.level !== false;
  comp.voiceDb = num(v.voiceDb, -18, 18, 0);
  comp.beatDb = num(v.beatDb, -18, 18, 0);
  comp.lateMs = num(v.lateMs, -500, 500, 0);
  return { takes, comp, missing };
}
