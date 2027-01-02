// paper synth. controls pilot. every shared thing is imported, none is re-implemented here:
// shell + dock + help line (shell.mjs), beat strip (beat-strip.mjs), key/bend/arrows/help/crush/mode (controls.mjs), presets step (presets.mjs).
// what differs: the drawing (ink drops), the pilot voice, and these controls. the live paper 0.33.0 engine is NOT in this repo and is untouched.
import { mountExportSheet } from '../shared/inkseam/export-sheet.mjs'; import { mountTakes } from '../shared/inkseam/takes.mjs'; import { Recorder } from '../shared/inkseam/recording.mjs'; import { renderNotes } from './engine/voice.mjs';
import { rackInput } from '../shared/inkseam/rack.mjs'; import { mountShell, el } from '../shared/inkseam/shell.mjs'; import { mountBeatStrip } from '../shared/inkseam/beat-strip.mjs'; import { midiToHz } from '../shared/inkseam/scale.mjs';
import * as C from '../shared/inkseam/controls.mjs'; import { presetDropdown } from '../shared/inkseam/dropdown.mjs'; import { registerPwa } from '../shared/inkseam/platform.mjs'; import { splodge, hash } from './engine/graphic.mjs'; import { PRESETS } from './engine/presets.mjs';
export const PAPER_VERSION = '0.34.0-pilot'; // BUG-001: shown in #version, never blank. the live bundle's own #version is empty in the served html.
const DEFAULT_KEY = { root: 'c', mode: 'major' }; // pilot default. the live default is unknown until the live source is read (stated in the report).
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('paper.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('paper.' + k, JSON.stringify(v)); } catch {} } };

const q = new URLSearchParams(location.search); const shell = mountShell(document.getElementById('root'), { instrument: 'paper', inverse: false, home: '/' });
const ctx = new (window.AudioContext || window.webkitAudioContext)(); const beat = mountBeatStrip(shell.sections.beat, { shell, audioContext: ctx });
const helpMode = { on: false }; const H = (n, id) => { n.dataset.helpId = id; shell.help.attach(n, C.HELP[id]); n.setAttribute('aria-describedby', 'ik-help-desc'); return n; };
const row = (...k) => el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0' }, ...k); const box = 'min-height:48px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;padding:0 12px;';

// ---- state. one object so mode/key/crush/bend/preset round-trip untouched when the mode flips.
const st = { key: C.sanitiseKey(LS.get('key'), DEFAULT_KEY), keySource: LS.get('key') ? 'manual' : 'default', crush: 0, range: C.clampRange(LS.get('range', 2)), wheel: 0, preset: 0, modified: false, held: new Map() };
const api = { level: 0 }; const mode = new C.ModeState('synth'); let node = null, nodePromise = null; const post = (m) => node?.port.postMessage(m);
const ensure = () => (nodePromise ||= Promise.resolve().then(() => ctx.audioWorklet.addModule(new URL('./engine/worklet.js', import.meta.url))).then(() => { node = new AudioWorkletNode(ctx, 'paper-pilot', { numberOfInputs: 0, outputChannelCount: [2] }); let lv = 0; node.port.onmessage = ({ data }) => { api.level = data.level; };
  const g = ctx.createGain(); g.gain.value = 0.9; node.connect(g); g.connect(rackInput(ctx)); post({ t: 'set', p: { ...PRESETS[st.preset].params, crush: st.crush } }); post({ t: 'bend', semis: C.wheelToSemis(st.wheel, st.range) }); return node; }).catch(() => { errLine.textContent = 'the sound engine could not start. this browser may not support audio worklets.'; }));

// ---- top: synth | vocoder switch, same place and size in both modes, first thing in the page
const mSynth = H(el('button', { type: 'button', 'data-testid': 'mode-synth', 'aria-pressed': 'true', text: 'synth.', style: box + 'flex:1;min-height:48px' }), 'mode-synth'), mVoc = H(el('button', { type: 'button', 'data-testid': 'mode-vocoder', 'aria-pressed': 'false', text: 'vocoder.', style: box + 'flex:1;min-height:48px' }), 'mode-vocoder');
const modeNote = el('p', { 'data-testid': 'mode-note', 'aria-live': 'polite', style: 'margin:0;padding:0 20px;min-height:1.4em', text: 'mode. synth.' }); const micNote = el('span', { 'data-testid': 'mic-state', text: 'microphone. off.' });
const topbar = el('div', { role: 'group', 'aria-label': 'mode', 'data-testid': 'topbar', style: 'display:flex;gap:0;padding:8px 20px 0;position:sticky;top:0;z-index:6;background:var(--paper)' }, mSynth, mVoc); shell.root.prepend(modeNote); shell.root.prepend(topbar);
const style = el('style', { text: '.paper-mode-on [aria-pressed=true][data-testid^=mode]{background:var(--brick);border-color:var(--brick);color:#e8e2d8}.ik-shell button,.ik-shell input,.ik-shell select{border-radius:0}' }); document.head.append(style);
function setMode(m) { if (!mode.set(m)) return; releaseAll(); bendTo(0); mSynth.setAttribute('aria-pressed', String(m === 'synth')); mVoc.setAttribute('aria-pressed', String(m === 'vocoder')); mSynth.setAttribute('aria-label', m === 'synth' ? C.modeWords('synth') : 'synth.'); mVoc.setAttribute('aria-label', m === 'vocoder' ? C.modeWords('vocoder') : 'vocoder.');
  modeNote.textContent = m === 'vocoder' ? 'mode. vocoder. pilot only: the live vocoder and its microphone are not in this route. your sound and settings are kept.' : 'mode. synth.'; micNote.textContent = 'microphone. off.'; shell.root.classList.add('paper-mode-on'); document.body.dataset.mode = m; }
mSynth.addEventListener('click', () => setMode('synth')); mVoc.addEventListener('click', () => setMode('vocoder')); shell.root.classList.add('paper-mode-on'); document.body.dataset.mode = 'synth';

// ---- 02 play: ink drops, key., chord pads, bend wheel, crush.
const canvas = el('canvas', { width: 1200, height: 300, role: 'img', 'aria-label': 'ink drops that follow the sound', 'data-testid': 'paper-graphic', style: 'width:100%;height:auto;aspect-ratio:1200/300;display:block;border:1px solid currentColor' });
const errLine = el('p', { class: 'ik-err', role: 'alert', style: 'min-height:0;margin:0' }); const announce = el('p', { 'data-testid': 'announce', 'aria-live': 'polite', style: 'margin:0;min-height:1.4em' });
const rootSel = H(el('select', { 'aria-label': 'key root', 'data-testid': 'key-root', style: box }, ...C.KEY_ROOTS.map((r) => el('option', { value: r, text: r.replace('#', ' sharp') }))), 'key-root'), modeSel = H(el('select', { 'aria-label': 'key mode', 'data-testid': 'key-mode', style: box }, ...C.KEY_MODES.map((m) => el('option', { value: m, text: m }))), 'key-mode');
const keyLabel = el('span', { 'data-testid': 'key-words' }); const keyWrap = H(el('span', { style: 'display:inline-flex;gap:8px;align-items:center' }, el('strong', { text: 'key.' }), rootSel, modeSel, keyLabel), 'key');
const pads = Array.from({ length: 6 }, (_, i) => H(el('button', { type: 'button', class: 'paper-pad', 'data-testid': `chord-${i}`, 'data-pad': i, style: box + 'min-height:84px;flex:1 1 30%;touch-action:none;user-select:none;-webkit-user-select:none' }), 'chord'));
const padGrid = el('div', { role: 'group', 'aria-label': 'chords', style: 'display:flex;flex-wrap:wrap;gap:6px;flex:1' }, ...pads);
function labelPads() { const cp = C.chordPads(st.key); pads.forEach((p, i) => { p.textContent = cp[i].name + '.'; p.dataset.chord = cp[i].name; p.dataset.midis = cp[i].midis.join(','); p.setAttribute('aria-label', `chord ${cp[i].name}`); }); rootSel.value = st.key.root; modeSel.value = st.key.mode; keyLabel.textContent = C.keyWords(st.key); }
// wheel: vertical slider, drag up bends up, spring back, brick marks the offset, rule marks centre
const wheel = H(el('div', { role: 'slider', tabindex: 0, 'aria-label': 'pitch bend', 'aria-orientation': 'vertical', 'aria-valuemin': -12, 'aria-valuemax': 12, 'aria-valuenow': 0, 'aria-valuetext': '0 semitones', 'data-testid': 'wheel', style: 'position:relative;width:64px;min-height:220px;border:1px solid currentColor;touch-action:none;user-select:none;-webkit-user-select:none' }), 'bend');
const wheelRule = el('i', { style: 'position:absolute;left:0;right:0;top:50%;border-top:1px solid currentColor' }), wheelMark = el('i', { 'data-testid': 'wheel-mark', style: 'position:absolute;left:0;right:0;height:12px;top:calc(50% - 6px);background:var(--brick)' }); wheel.append(wheelRule, wheelMark);
const rangeSel = H(el('select', { 'aria-label': 'bend range', 'data-testid': 'bend-range', style: box }, ...C.BEND_RANGES.map((r) => el('option', { value: r, text: `±${r}` }))), 'bend-range'); rangeSel.value = st.range;
const midiOut = { port: null }; let springRaf = 0;
function bendTo(pos, { fromMidi = false } = {}) { st.wheel = Math.max(-1, Math.min(1, pos)); const s = C.wheelToSemis(st.wheel, st.range); post({ t: 'bend', semis: s }); wheelMark.style.top = `calc(${50 - st.wheel * 44}% - 6px)`; wheel.setAttribute('aria-valuenow', s.toFixed(2)); wheel.setAttribute('aria-valuetext', `${s.toFixed(1)} semitones`); wheel.dataset.semis = s.toFixed(3);
  if (!fromMidi && midiOut.port) midiOut.port.send([0xe0, C.semisToMidi14(s, st.range) & 127, C.semisToMidi14(s, st.range) >> 7]); }
function springNow() { cancelAnimationFrame(springRaf); let t0 = performance.now(); const tick = (t) => { const p = C.springBack(st.wheel, (t - t0) / 1000); t0 = t; bendTo(p); if (p !== 0) springRaf = requestAnimationFrame(tick); }; springRaf = requestAnimationFrame(tick); }
let drag = null; wheel.addEventListener('pointerdown', (e) => { if (helpMode.on) return; cancelAnimationFrame(springRaf); wheel.setPointerCapture(e.pointerId); drag = e.pointerId; move(e); }); const move = (e) => { const r = wheel.getBoundingClientRect(); bendTo(-((e.clientY - r.top) / r.height - 0.5) * 2 / 0.88); };
wheel.addEventListener('pointermove', (e) => { if (drag === e.pointerId) move(e); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) wheel.addEventListener(ev, () => { if (drag !== null) { drag = null; springNow(); } });
wheel.addEventListener('dblclick', () => { cancelAnimationFrame(springRaf); bendTo(0); }); wheel.addEventListener('keydown', (e) => { const d = { ArrowUp: 0.1, ArrowDown: -0.1 }[e.key]; if (d !== undefined) { e.preventDefault(); e.stopPropagation(); cancelAnimationFrame(springRaf); bendTo(st.wheel + d); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.stopPropagation(); else if (e.key === 'Escape') bendTo(0); });
rangeSel.addEventListener('change', () => { const s = C.wheelToSemis(st.wheel, st.range); const old = st.range; st.range = C.clampRange(+rangeSel.value); LS.set('range', st.range); st.wheel = C.rescaleWheel(st.wheel, old, st.range); bendTo(st.wheel); announce.textContent = `bend range. ${st.range} semitones.`; });
const crushIn = H(el('input', { type: 'range', min: 0, max: 1, step: 0.01, value: 0, 'aria-label': 'crush', 'data-testid': 'crush', style: 'width:min(320px,100%);min-height:48px' }), 'crush'); const crushOut = el('span', { 'data-testid': 'crush-words', text: C.crushWords(0) });
crushIn.addEventListener('input', () => { st.crush = C.sanitiseCrush(crushIn.value); post({ t: 'set', p: { crush: st.crush } }); crushOut.textContent = C.crushWords(st.crush); crushIn.setAttribute('aria-valuetext', crushOut.textContent); st.modified = true; draw(); }); crushIn.addEventListener('dblclick', () => { crushIn.value = 0; crushIn.dispatchEvent(new Event('input')); });
const helpBtn = el('button', { type: 'button', 'aria-pressed': 'false', 'data-testid': 'help-toggle', text: 'help.', style: box }); shell.help.attach(helpBtn, C.HELP.help); helpBtn.dataset.helpId = 'help';
helpBtn.addEventListener('click', () => { helpMode.on = !helpMode.on; helpBtn.setAttribute('aria-pressed', String(helpMode.on)); shell.root.dataset.helpMode = helpMode.on ? 'on' : 'off'; shell.help.show(helpMode.on ? 'help is on. tap any control to hear what it does. tap help. again to play.' : ''); });
document.addEventListener('click', (e) => { if (!helpMode.on) return; const t = e.target.closest?.('[data-help-id]'); if (!t || t === helpBtn) return; e.preventDefault(); e.stopImmediatePropagation(); shell.help.show(C.HELP[t.dataset.helpId]); }, true);
shell.sections.play.append(canvas, errLine, announce, row(keyWrap, helpBtn), row(padGrid, el('div', { style: 'display:flex;flex-direction:column;gap:6px;align-items:center' }, el('small', { text: 'bend.' }), wheel, rangeSel)), row(el('strong', { text: 'crush.' }), crushIn, crushOut), row(micNote));
H(shell.sections.play, 'chord'); shell.sections.play.removeAttribute('data-help-id');

const releaseAll = () => { for (const [i] of st.held) { tk.up(i); pads[i].setAttribute('aria-pressed', 'false'); } st.held.clear(); post({ t: 'alloff' }); };
function padDown(i) { if (st.held.has(i)) return; ensure().then(() => { if (st.held.has(i)) return; const m = pads[i].dataset.midis.split(',').map(Number); st.held.set(i, m); pads[i].setAttribute('aria-pressed', 'true'); m.forEach((n) => post({ t: 'on', note: n })); tk.down(i, m); spawn(m); }); }
function padUp(i) { const m = st.held.get(i); if (!m) return; st.held.delete(i); tk.up(i); pads[i].setAttribute('aria-pressed', 'false'); m.forEach((n) => post({ t: 'off', note: n })); }
pads.forEach((p, i) => { p.addEventListener('pointerdown', (e) => { if (helpMode.on) return; e.preventDefault(); p.setPointerCapture?.(e.pointerId); padDown(i); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) p.addEventListener(ev, () => padUp(i)); p.addEventListener('contextmenu', (e) => e.preventDefault()); p.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); padDown(i); } }); p.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') padUp(i); }); });
// key change: chosen behaviour = held chords release cleanly, the next tap plays the new key. not a preset edit. remembered on the device.
function setKey(k, source = 'manual') { releaseAll(); st.key = C.sanitiseKey(k, st.key); st.keySource = source; if (source === 'manual') LS.set('key', st.key); labelPads(); announce.textContent = C.keyWords(st.key); }
rootSel.addEventListener('change', () => setKey({ root: rootSel.value, mode: st.key.mode })); modeSel.addEventListener('change', () => setKey({ root: st.key.root, mode: modeSel.value }));
beat.model.subscribe(() => { const k = beat.model.s.key; if (!k) return; const r = C.keyFromBeat(st.key, k, st.keySource); if (r.source === 'beat' && (r.key.root !== st.key.root || r.key.mode !== st.key.mode)) { st.key = r.key; st.keySource = 'beat'; labelPads(); announce.textContent = C.keyWords(st.key) + ' from the beat.'; } });

// ---- 03 record / 05 export: the shared take recorder and the shared export sheet, with the pilot voice rendered offline.
const bpm = () => beat.model.s.bpm || 120, rec = new Recorder(), params = () => ({ ...PRESETS[st.preset].params, crush: st.crush }); const beatNow = () => { const s = beat.position(); return s != null ? (s - beat.model.s.trim.start) * bpm() / 60 : ctx.currentTime * bpm() / 60; };
async function hear(i) { const t = rec.takes[i]; if (!t) return; await ctx.resume(); const f = renderNotes(t.notes, params(), { bpm: bpm(), bars: t.bars, sr: ctx.sampleRate }), b = ctx.createBuffer(1, f.length, ctx.sampleRate); b.copyToChannel(f, 0); const s = ctx.createBufferSource(); s.buffer = b; s.connect(rackInput(ctx)); s.start(); }
const tk = mountTakes({ shell, rec, beatNow, ensure, hear });
shell.sections.export.append(el('p', { 'data-testid': 'export-msg', text: 'the bend wheel is not recorded yet, so it is not in a take. crush and the preset are.' }), el('p', { 'data-testid': 'version', id: 'version', text: `version ${PAPER_VERSION}` }));
const sheet = mountExportSheet(shell.sections.export, { shell, beat, rec, instrument: 'paper', dsp: new URL('./engine/voice.mjs', import.meta.url).href, params, sound: () => PRESETS[st.preset].name, key: () => ({ root: st.key.root, scale: st.key.mode }) });

// ---- 04 presets: arrows (shared arrowAction), prev/next buttons, position in words, wrap stated
const pName = el('p', { 'data-testid': 'preset-name', 'aria-live': 'polite', style: 'margin:0' }); const bPrev = H(el('button', { type: 'button', 'data-testid': 'preset-prev', text: '←', style: box + 'min-width:56px' }), 'preset-prev'), bNext = H(el('button', { type: 'button', 'data-testid': 'preset-next', text: '→', style: box + 'min-width:56px' }), 'preset-next'); H(pName, 'preset-name');
function loadPreset(i, wrappedRound = false) { st.preset = i; st.modified = false; releaseAll(); bendTo(0); const p = PRESETS[i]; post({ t: 'set', p: { ...p.params, crush: st.crush } }); pName.textContent = `${p.name}. ${C.positionWords(i, PRESETS.length, wrappedRound)}`; canvas.dataset.preset = p.name; draw(); }
const go = (a) => { const was = st.preset; const next = C.applyArrow(a, PRESETS.length, was); loadPreset(next, a.type === 'step' && C.wrapped(PRESETS.length, was, a.dir, a.n)); };
bPrev.addEventListener('click', () => go({ type: 'step', dir: -1, n: 1 })); bNext.addEventListener('click', () => go({ type: 'step', dir: 1, n: 1 }));
document.addEventListener('keydown', (e) => { const a = C.arrowAction(e); if (!a) return; e.preventDefault(); e.stopImmediatePropagation(); go(a); }, true);
const ddPre = presetDropdown(document, { label: 'presets', testid: 'pick-preset', names: () => PRESETS.map((p) => p.name), current: () => st.preset, choose: (i) => loadPreset(i), help: (n, t) => shell.help.attach(n, t) }); new MutationObserver(() => ddPre.refresh()).observe(pName, { childList: true, characterData: true, subtree: true });
shell.sections.presets.append(row(bPrev, bNext), row(pName), row(ddPre), el('p', { style: 'margin:0', text: 'left and right arrows step, shift jumps ten, home and end go to the ends. pilot list: 12 materials, not the live 129.' }));

// ---- ink drops. seeded, brick only for the sounding heart, ghosts fade. no Math.random in render.
const drops = []; let tick = 0; const CAP = 14;
function spawn(midis) { midis.forEach((n, k) => { drops.push({ seed: `${PRESETS[st.preset].name}:${n}:${tick++}`, x: 60 + ((n - 40) / 50) * 1080, y: 70 + k * 70, born: performance.now(), n }); while (drops.length > CAP) drops.shift(); }); }
function draw() { const g = canvas.getContext('2d'), W = canvas.width, Hh = canvas.height, cs = getComputedStyle(shell.root), ink = cs.getPropertyValue('--ink').trim() || '#231a15', paperC = cs.getPropertyValue('--paper').trim() || '#e8e2d8', brick = cs.getPropertyValue('--brick').trim() || '#8a5240'; const now = performance.now();
  g.clearRect(0, 0, W, Hh); g.fillStyle = paperC; g.fillRect(0, 0, W, Hh); g.lineCap = 'round'; const active = new Set([...st.held.values()].flat()); let live = 0;
  for (const d of drops) { const age = (now - d.born) / 1000, sounding = active.has(d.n), s = splodge({ seed: d.seed, x: d.x, y: d.y, size: 0.6 + Math.min(age, 2) * 0.35, crush: st.crush }); const a = sounding ? 0.85 : Math.max(0.06, 0.4 - age * 0.05); if (sounding) live++;
    g.globalAlpha = a * 0.35; g.fillStyle = ink; g.beginPath(); s.rim.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.globalAlpha = a; g.strokeStyle = ink; g.lineWidth = 1.6; g.stroke();
    g.lineWidth = 0.9; for (const t of s.tends) { g.beginPath(); g.moveTo(t.x0, t.y0); g.quadraticCurveTo((t.x0 + t.x1) / 2 + t.bend * 30, (t.y0 + t.y1) / 2 - t.bend * 30, t.x1, t.y1); g.stroke(); }
    g.fillStyle = ink; for (const p of s.sats) { g.beginPath(); g.arc(p.x, p.y, p.r * 1.5, 0, 6.3); g.fill(); } g.globalAlpha = 1; g.fillStyle = sounding ? brick : ink; g.beginPath(); g.arc(s.heart.x, s.heart.y, s.heart.r * (sounding ? 0.7 : 0.5), 0, 6.3); g.fill(); }
  canvas.dataset.drops = String(drops.length); canvas.dataset.sounding = String(live); canvas.dataset.crush = st.crush.toFixed(2); }
(function loop() { if (drops.length || api.level > 0.005) draw(); requestAnimationFrame(loop); })();

// ---- safety resets
document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseAll(); bendTo(0); } }); ctx.addEventListener?.('statechange', () => { if (ctx.state === 'running') bendTo(0); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.target.closest?.('[role=slider]')) { releaseAll(); bendTo(0); } });
if (navigator.requestMIDIAccess) navigator.requestMIDIAccess().then((m) => { const wire = () => { midiOut.port = [...m.outputs.values()][0] || null; for (const i of m.inputs.values()) i.onmidimessage = (ev) => { const [s, a, b] = ev.data; if ((s & 0xf0) === 0xe0) { const sem = C.midi14ToSemis(a | (b << 7), st.range); bendTo(sem / st.range, { fromMidi: true }); } }; }; wire(); m.onstatechange = () => { wire(); if (![...m.inputs.values()].length) bendTo(0); }; }).catch(() => {});

labelPads(); loadPreset(0); mSynth.setAttribute('aria-label', C.modeWords('synth')); bendTo(0);
if (location.hostname !== 'localhost' || q.has('pwa')) registerPwa('sw.js');
Object.assign(api, { rec, sheet, st, mode, beat, shell, PRESETS, helpMode, ensure, releaseAll, setKey, get node() { return node; }, drops }); window.__paper = api;

// playback: build the engine at load; resume is done by the shared unlock in the shell.
setTimeout(() => { ensure().catch(() => {}); }, 0);
