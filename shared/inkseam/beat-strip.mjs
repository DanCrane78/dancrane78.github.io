// beat strip (PAR-03, PAR-04). one implementation for every instrument: import, waveform, play/loop, trim, count-in, swing,
// tempo detect + confidence + half/double + tap + manual, key detect + alternatives + correction, drum-only = "no key heard.".
// BeatStripModel is pure (node-testable); mountBeatStrip adds the dom + audio. analysis lives in beat-analysis.mjs.
import { analyse, TEMPO_RANGE } from './beat-analysis.mjs';
import { STATES } from './platform.mjs';
import { ensureStyle, el } from './shell.mjs'; import { setBusClock } from './pocket.mjs';
export const BEAT_STRIP_CONTRACT = { tempoRange: TEMPO_RANGE, halfDouble: true, drumsOnlyKey: null, corruptFile: 'error state, never crash', countInBars: [0, 1, 2], swingRange: [0, 100], minTrimSec: 0.25 };
export const NOTE_ROOTS = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b']; export const SCALE_CHOICES = ['major', 'minor'];
export const BPM_LIMITS = [20, 400]; const clampBpm = (v) => Math.max(BPM_LIMITS[0], Math.min(BPM_LIMITS[1], Math.round(v * 10) / 10));
export const confidenceWord = (c) => (c >= 0.7 ? 'sure' : c >= 0.4 ? 'likely' : 'unsure');
// swing: 0 = straight, 100 = triplet feel. position (0..1) of the off-beat eighth inside its beat; the same everywhere (clicks, count-in, quantise).
export const swingPosition = (amount) => 0.5 + (Math.max(0, Math.min(100, amount)) / 100) * (1 / 6);
export function countInClicks({ bpm, bars, beatsPerBar = 4 }) { const beat = 60 / bpm, out = []; for (let i = 0; i < bars * beatsPerBar; i++) out.push({ time: i * beat, accent: i % beatsPerBar === 0 }); return { clicks: out, length: bars * beatsPerBar * beat }; }

export class BeatStripModel {
  constructor() { this.subs = []; this.taps = []; this.reset(); }
  reset() { this.s = { status: 'empty', name: null, seconds: 0, bpm: null, bpmSource: null, confidence: 0, alternatives: [], key: null, keySource: null, keyConfidence: 0, keyAlternatives: [], trim: { start: 0, end: 0 }, loop: true, countIn: 0, swing: 0, error: null, peaks: null }; this.taps = []; this.emit(); }
  subscribe(f) { this.subs.push(f); return () => { this.subs = this.subs.filter((x) => x !== f); }; }
  emit() { this.subs.forEach((f) => f(this.s)); }
  fail(what = 'that beat') { this.reset(); this.s.status = 'error'; this.s.error = STATES.error(what, 'try a wav or mp3 of a beat.').text; this.emit(); }
  loaded({ name, channels, sampleRate }) { try { const a = analyse(channels, sampleRate); const t = a.tempo, k = a.key; Object.assign(this.s, { status: 'ready', name, seconds: a.seconds, error: null, peaks: a.peaks,
      bpm: t.bpm, bpmSource: t.bpm ? 'detected' : null, confidence: t.confidence, alternatives: t.alternatives, key: k.key, keySource: k.key ? 'detected' : null, keyConfidence: k.confidence, keyAlternatives: k.alternatives,
      trim: { start: 0, end: a.seconds } }); this.taps = []; this.emit(); } catch (e) { this.fail(); } }
  setBpm(v) { if (!(v > 0)) return; this.s.bpm = clampBpm(v); this.s.bpmSource = 'manual'; this.emit(); }
  halve() { if (this.s.bpm) { this.s.bpm = clampBpm(this.s.bpm / 2); this.s.bpmSource = 'corrected'; this.emit(); } }
  double() { if (this.s.bpm) { this.s.bpm = clampBpm(this.s.bpm * 2); this.s.bpmSource = 'corrected'; this.emit(); } }
  tap(nowMs) { if (this.taps.length && nowMs - this.taps[this.taps.length - 1] > 2000) this.taps = []; this.taps.push(nowMs); this.taps = this.taps.slice(-8);
    if (this.taps.length >= 3) { const d = (this.taps[this.taps.length - 1] - this.taps[0]) / (this.taps.length - 1); this.s.bpm = clampBpm(60000 / d); this.s.bpmSource = 'tap'; this.s.confidence = 1; this.emit(); } return this.s.bpm; }
  setKey(root, scale) { if (!NOTE_ROOTS.includes(root) || !SCALE_CHOICES.includes(scale)) return; this.s.key = { root, scale }; this.s.keySource = 'manual'; this.s.keyConfidence = 1; this.emit(); }
  chooseAlternative(i) { const a = this.s.keyAlternatives[i]; if (a) this.setKey(a.root, a.scale); }
  setTrim(start, end) { const s = this.s; const min = BEAT_STRIP_CONTRACT.minTrimSec; start = Math.max(0, Math.min(start, s.seconds - min)); end = Math.min(s.seconds, Math.max(end, start + min)); s.trim = { start, end }; this.emit(); }
  setLoop(v) { this.s.loop = !!v; this.emit(); } setCountIn(b) { if (BEAT_STRIP_CONTRACT.countInBars.includes(b)) { this.s.countIn = b; this.emit(); } }
  setSwing(v) { this.s.swing = Math.max(0, Math.min(100, Math.round(v))); this.emit(); }
  get tempoText() { const s = this.s; if (s.status === 'empty') return 'no beat yet.'; if (!s.bpm) return 'no tempo heard.'; const v = Number.isInteger(s.bpm) ? String(s.bpm) : s.bpm.toFixed(1);
    return s.bpmSource === 'detected' ? `${v} bpm, ${confidenceWord(s.confidence)}.` : `${v} bpm, ${s.bpmSource}.`; }
  get keyText() { const s = this.s; if (s.status === 'empty') return 'no beat yet.'; if (!s.key) return 'no key heard.'; const k = `${s.key.root} ${s.key.scale}`; return s.keySource === 'detected' ? `${k}, ${confidenceWord(s.keyConfidence)}.` : `${k}, ${s.keySource}.`; }
  get bars() { const s = this.s; return s.bpm ? Math.round(((s.trim.end - s.trim.start) * s.bpm) / 60 / 4 * 100) / 100 : 0; }
  // what the session model and exports read: same shape in every instrument.
  toSession() { const s = this.s; return s.status === 'ready' ? { name: s.name, bpm: s.bpm, key: s.key, trim: s.trim, countIn: s.countIn, swing: s.swing, loop: s.loop } : null; }
}

// mountBeatStrip(body, { model?, audioContext? }) -> { model, load(file), play(), stop(), playing, destroy() }. body = shell.sections.beat.
export function mountBeatStrip(body, opts = {}) {
  const doc = body.ownerDocument, win = doc.defaultView; ensureStyle(doc); const model = opts.model || new BeatStripModel(); let ctx = opts.audioContext || null, buffer = null, src = null, t0 = 0, playing = false, raf = 0, clickNodes = [];
  const H = (node, text) => { node.setAttribute('title', text); node.setAttribute('aria-description', text); node.dataset.help = text; return node; };
  const btn = (text, help, test) => H(el('button', { type: 'button', text, 'data-testid': test }), help);
  const file = el('input', { type: 'file', accept: 'audio/*,.wav,.mp3,.m4a,.ogg,.flac', class: 'ik-sr', 'aria-label': 'import a beat', 'data-testid': 'beat-file', tabindex: '-1' });
  const imp = btn('import.', 'import a beat from a file or the share sheet', 'beat-import'); const canvas = el('canvas', { width: 1200, height: 120, role: 'img', 'aria-label': 'beat waveform', 'data-testid': 'beat-wave', style: 'width:100%;height:96px;border:1px solid currentColor;display:block' });
  const play = btn('play.', 'play or stop the beat', 'beat-play'), loop = btn('loop.', 'loop the beat', 'beat-loop'); loop.setAttribute('aria-pressed', 'true');
  const tempo = el('p', { 'data-testid': 'beat-tempo', 'aria-live': 'polite', style: 'margin:0' }), key = el('p', { 'data-testid': 'beat-key', 'aria-live': 'polite', style: 'margin:0' }), status = el('div', { 'data-testid': 'beat-status', role: 'status' });
  const half = btn('half.', 'halve the tempo if it was counted double', 'beat-half'), dbl = btn('double.', 'double the tempo if it was counted half', 'beat-double'), tap = btn('tap.', 'tap the beat to set the tempo', 'beat-tap');
  const bpmIn = H(el('input', { type: 'number', min: BPM_LIMITS[0], max: BPM_LIMITS[1], step: '0.1', 'aria-label': 'tempo in bpm', 'data-testid': 'beat-bpm', style: 'min-height:48px;width:96px;border:1px solid currentColor;background:transparent;padding:0 8px' }), 'type the tempo');
  const rootSel = el('select', { 'aria-label': 'key root', 'data-testid': 'beat-root', style: 'min-height:48px;border:1px solid currentColor;background:transparent' }, ...NOTE_ROOTS.map((r) => el('option', { value: r, text: r })));
  const scaleSel = el('select', { 'aria-label': 'key scale', 'data-testid': 'beat-scale', style: 'min-height:48px;border:1px solid currentColor;background:transparent' }, ...SCALE_CHOICES.map((r) => el('option', { value: r, text: r })));
  const alts = el('span', { 'data-testid': 'beat-key-alts' });
  const trimS = H(el('input', { type: 'range', min: 0, max: 1, step: 0.01, value: 0, 'aria-label': 'trim start', 'data-testid': 'beat-trim-start', style: 'width:100%;min-height:44px' }), 'trim where the beat starts');
  const trimE = H(el('input', { type: 'range', min: 0, max: 1, step: 0.01, value: 1, 'aria-label': 'trim end', 'data-testid': 'beat-trim-end', style: 'width:100%;min-height:44px' }), 'trim where the beat ends');
  const countSel = H(el('select', { 'aria-label': 'count-in', 'data-testid': 'beat-count', style: 'min-height:48px;border:1px solid currentColor;background:transparent' }, ...BEAT_STRIP_CONTRACT.countInBars.map((b) => el('option', { value: b, text: b ? `${b} bar${b > 1 ? 's' : ''}` : 'no count-in' }))), 'bars of clicks before the beat');
  const swing = H(el('input', { type: 'range', min: 0, max: 100, step: 1, value: 0, 'aria-label': 'swing', 'data-testid': 'beat-swing', style: 'width:160px;min-height:44px' }), 'swing the off-beat eighths. 0 is straight');
  const row = (...k) => el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0' }, ...k); const lab = (t, n) => el('label', { style: 'display:flex;gap:8px;align-items:center' }, el('span', { text: t }), n);
  body.classList.add('ik-beat'); body.append(file, row(imp, play, loop), canvas, status, row(lab('start', trimS), lab('end', trimE)), row(tempo, half, dbl, tap, bpmIn), row(key, rootSel, scaleSel, alts), row(lab('count-in', countSel), lab('swing', swing)));
  const ensureCtx = () => (ctx ||= new (win.AudioContext || win.webkitAudioContext)());
  async function load(f) { model.reset(); stop(); try { const ab = await f.arrayBuffer(); buffer = await ensureCtx().decodeAudioData(ab); if (!buffer.length) throw new Error('empty');
      model.loaded({ name: f.name, channels: Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i)), sampleRate: buffer.sampleRate }); } catch (e) { buffer = null; model.fail('that file'); } }
  function stop() { if (src) { try { src.stop(); } catch {} src = null; } clickNodes.forEach((n) => { try { n.stop(); } catch {} }); clickNodes = []; playing = false; cancelAnimationFrame(raf); draw(); render(model.s); }
  async function start() { if (!buffer || !model.s.bpm) return; const c = ensureCtx(); await c.resume(); stop(); const { trim, loop: lp, countIn, bpm } = model.s; const { clicks, length } = countInClicks({ bpm, bars: countIn }); const now = c.currentTime + 0.05;
    for (const k of clicks) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = k.accent ? 1200 : 800; g.gain.setValueAtTime(0.0001, now + k.time); g.gain.exponentialRampToValueAtTime(0.3, now + k.time + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, now + k.time + 0.05); o.connect(g).connect(c.destination); o.start(now + k.time); o.stop(now + k.time + 0.06); clickNodes.push(o); }
    src = c.createBufferSource(); src.buffer = buffer; src.loop = lp; src.loopStart = trim.start; src.loopEnd = trim.end; src.connect(c.destination); src.start(now + length, trim.start, lp ? undefined : trim.end - trim.start); src.onended = () => { if (src) stop(); };
    t0 = now + length; playing = true; play.setAttribute('aria-pressed', 'true'); play.textContent = 'stop.'; tick(); }
  const position = () => { if (!playing) return null; const { trim } = model.s, span = trim.end - trim.start, e = ctx.currentTime - t0; return e < 0 ? trim.start : trim.start + (model.s.loop ? e % span : Math.min(e, span)); };
  function tick() { draw(); if (playing) raf = requestAnimationFrame(tick); }
  function draw() { const g = canvas.getContext('2d'), W = canvas.width, Hh = canvas.height, s = model.s, cs = getComputedStyle(canvas), ink = cs.color, brick = getComputedStyle(body.closest('.ik-shell') || body).getPropertyValue('--brick') || '#8a5240';
    g.clearRect(0, 0, W, Hh); if (!s.peaks) return; g.strokeStyle = ink; g.lineWidth = 1; g.beginPath(); const n = s.peaks.length; for (let i = 0; i < n; i++) { const x = (i / n) * W, h = s.peaks[i] * (Hh / 2 - 4); g.moveTo(x, Hh / 2 - h); g.lineTo(x, Hh / 2 + h); } g.stroke();
    g.fillStyle = ink; g.globalAlpha = 0.12; g.fillRect(0, 0, (s.trim.start / s.seconds) * W, Hh); g.fillRect((s.trim.end / s.seconds) * W, 0, W, Hh); g.globalAlpha = 1;
    const p = position(); if (p != null) { g.strokeStyle = brick.trim() || '#8a5240'; g.lineWidth = 3; g.beginPath(); g.moveTo((p / s.seconds) * W, 0); g.lineTo((p / s.seconds) * W, Hh); g.stroke(); } canvas.dataset.playhead = p == null ? '' : p.toFixed(3); }
  function render(s) { const ready = s.status === 'ready';
    status.replaceChildren(...(s.status === 'empty' ? [el('p', { class: 'ik-empty', text: STATES.empty('beat').text + '. import one to start.' })] : s.status === 'error' ? [el('p', { class: 'ik-err', role: 'alert', text: s.error })] : [el('p', { text: `${s.name}, ${s.seconds.toFixed(1)}s, about ${model.bars} bars.`, style: 'margin:0' })]));
    tempo.textContent = model.tempoText; key.textContent = model.keyText; for (const n of [play, loop, half, dbl, tap, bpmIn, rootSel, scaleSel, trimS, trimE, countSel, swing]) n.disabled = !ready && n !== tap; play.disabled = !ready || !s.bpm; half.disabled = dbl.disabled = !s.bpm;
    play.textContent = playing ? 'stop.' : 'play.'; play.setAttribute('aria-pressed', String(playing)); loop.setAttribute('aria-pressed', String(s.loop)); bpmIn.value = s.bpm ?? ''; if (s.key) { rootSel.value = s.key.root; scaleSel.value = s.key.scale; }
    for (const n of [trimS, trimE]) { n.max = s.seconds || 1; } trimS.value = s.trim.start; trimE.value = s.trim.end; countSel.value = s.countIn; swing.value = s.swing;
    alts.replaceChildren(...s.keyAlternatives.map((a, i) => H(el('button', { type: 'button', 'data-testid': `beat-key-alt-${i}`, text: `${a.root} ${a.scale}?` }), 'pick this key instead')));
    alts.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => model.chooseAlternative(i))); draw(); }
  const off = model.subscribe(render);
  imp.addEventListener('click', () => file.click()); file.addEventListener('change', () => { if (file.files[0]) load(file.files[0]); });
  body.addEventListener('dragover', (e) => e.preventDefault()); body.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f) load(f); });
  play.addEventListener('click', () => (playing ? stop() : start())); loop.addEventListener('click', () => model.setLoop(!model.s.loop));
  half.addEventListener('click', () => model.halve()); dbl.addEventListener('click', () => model.double()); tap.addEventListener('click', () => model.tap(performance.now()));
  bpmIn.addEventListener('change', () => model.setBpm(parseFloat(bpmIn.value))); rootSel.addEventListener('change', () => model.setKey(rootSel.value, scaleSel.value)); scaleSel.addEventListener('change', () => model.setKey(rootSel.value, scaleSel.value));
  trimS.addEventListener('input', () => model.setTrim(+trimS.value, model.s.trim.end)); trimE.addEventListener('input', () => model.setTrim(model.s.trim.start, +trimE.value));
  countSel.addEventListener('change', () => model.setCountIn(+countSel.value)); swing.addEventListener('input', () => model.setSwing(+swing.value));
  // shared hotkeys: the shell emits, the strip answers the same way in every instrument.
  const offKeys = opts.shell ? opts.shell.on('hotkey', (id) => { if (id === 'play') (playing ? stop() : start()); else if (id === 'loop') model.setLoop(!model.s.loop); }) : () => {};
  render(model.s);
  setBusClock(() => { const p = position(), b = model.s.bpm || 120; return { bpm: b, beat: p == null ? null : (p - model.s.trim.start) * b / 60 }; });
  return { model, load, play: start, stop, get playing() { return playing; }, get buffer() { return model.s.status === 'ready' ? buffer : null; }, position, destroy() { stop(); off(); offKeys(); body.replaceChildren(); } };
}
