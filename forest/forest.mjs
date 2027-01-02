// forest. working name, unchecked. the instrument glue. every shared thing is imported, none is re-implemented here:
// shell + dock + record button + hotkeys + help (shell.mjs), beat strip (beat-strip.mjs), no wrong notes (scale.mjs), takes + undo (recording.mjs),
// preset file/search/ab/step (presets.mjs), arrow preset scroll + position words (controls.mjs), export (export.mjs), session (session.mjs), pwa/credits (platform.mjs).
// what differs: the canopy drawing, the six-tree voice, and forest's own sound controls (tree, rain, wind, sun, mist, energy). PILOT voice, not the live tree./forest source.
import { mountExportSheet } from '../shared/inkseam/export-sheet.mjs'; import { mountShell, el } from '../shared/inkseam/shell.mjs'; import { mountBeatStrip } from '../shared/inkseam/beat-strip.mjs';
import { SCALES, NOTE_NAMES, padToMidi } from '../shared/inkseam/scale.mjs'; import { Recorder } from '../shared/inkseam/recording.mjs'; import * as C from '../shared/inkseam/controls.mjs';
import { makePlayable } from '../shared/inkseam/drawing-play.mjs'; import { presetDropdown } from '../shared/inkseam/dropdown.mjs';
import { search, step, AB, surprise, serialisePreset } from '../shared/inkseam/presets.mjs'; import { fitToBars, wavBytes, midiBytes, exportName, manifest } from '../shared/inkseam/export.mjs';
import { newSession, newTrack, newClip, serialise } from '../shared/inkseam/session.mjs'; import { registerPwa, STATES, creditsHtml, CREDITS } from '../shared/inkseam/platform.mjs';
import { renderNotes, DEFAULTS, TREES, treeName } from './engine/dsp.mjs'; import { PRESETS } from './engine/presets.mjs'; import { canopyDrawing, leafSpot } from './engine/graphic.mjs'; import { createEngine } from './engine/audio.mjs'; import { HELP } from './engine/meta.mjs';

export const FOREST_LABEL = 'working, unchecked'; const q = new URLSearchParams(location.search);
const shell = mountShell(document.getElementById('root'), { instrument: 'forest', inverse: false });
const ctx = new (window.AudioContext || window.webkitAudioContext)(); const beat = mountBeatStrip(shell.sections.beat, { shell, audioContext: ctx });
const H = (n, t) => shell.help.attach(n, t); const lab = (t, n) => el('label', { style: 'display:flex;gap:8px;align-items:center' }, el('span', { text: t }), n);
const row = (...k) => el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0' }, ...k); const sel = (label, opts, test) => el('select', { 'aria-label': label, 'data-testid': test, style: 'min-height:48px;border:1px solid currentColor;background:transparent;color:inherit;border-radius:0' }, ...opts.map((o) => el('option', { value: o, text: o, style: 'color:#231a15;background:#e8e2d8' })));

let engine = null, enginePromise = null, params = { ...DEFAULTS, ...PRESETS[0].params }, presetIdx = 0, octave = 3, freeMode = false, seed = 7, wrappedNote = '';
const ab = new AB(PRESETS[0]); const rec = new Recorder();
const bpm = () => beat.model.s.bpm || 120; const key = () => beat.model.s.key || { root: 'a', scale: 'minor' };
const ensureEngine = () => (enginePromise ||= createEngine(ctx).then((e) => { engine = e; e.params(params); return e; }).catch((err) => { errLine.textContent = STATES.error('the sound engine', 'this browser may not support audio worklets.').text; throw err; }));

// ---- 02 play: the ring drawing, exciter, material, pads
const canvas = el('canvas', { width: 1200, height: 320, role: 'img', 'aria-label': 'six trees drawn in ink, with weather, that follow the sound', 'data-testid': 'forest-graphic', style: 'width:100%;height:auto;aspect-ratio:1200/320;display:block;border:1px solid currentColor' });
const errLine = el('p', { class: 'ik-err', role: 'alert', style: 'min-height:0;margin:0' }), working = el('p', { 'data-testid': 'working-label', style: 'margin:0;font-size:0.85em', text: `forest. ${FOREST_LABEL}.` });
const rootSel = sel('scale root', NOTE_NAMES, 'root'), scaleSel = sel('scale', ['minor', 'major', 'minor pentatonic', 'major pentatonic', 'dorian'], 'scale');
const freeBtn = H(el('button', { type: 'button', 'aria-pressed': 'true', 'data-testid': 'free', text: 'in key.' }), 'on: every pad is in the key. press again to play any semitone');
const octDn = H(el('button', { type: 'button', 'data-testid': 'oct-down', text: 'oct -' }), 'an octave lower'), octUp = H(el('button', { type: 'button', 'data-testid': 'oct-up', text: 'oct +' }), 'an octave higher'), octLabel = el('span', { 'data-testid': 'oct', 'aria-live': 'polite' });
const exBtns = TREES.map((x, ti) => { const b = H(el('button', { type: 'button', 'aria-pressed': 'false', 'data-testid': `tree-${x}`, text: `${x}.` }), HELP.tree); b.addEventListener('click', () => { params.tree = ti; apply(); syncUi(); }); return [x, b]; });
const treeName_ = el('strong', { 'data-testid': 'tree-name', 'aria-live': 'polite' });
const PAD_KEYS = 'asdfghjk'.split(''); const pads = PAD_KEYS.map((k, i) => H(el('button', { type: 'button', class: 'forest-pad', 'data-testid': `pad-${i}`, 'data-pad': i, style: 'min-height:72px;flex:1 1 20%;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:2px;border-radius:0' }), HELP.pad));
const padGrid = el('div', { role: 'group', 'aria-label': 'branches', style: 'display:flex;flex-wrap:wrap;gap:6px' }, ...pads);
shell.sections.play.append(canvas, working, errLine, row(lab('root', rootSel), lab('scale', scaleSel), freeBtn), row(...exBtns.map((x) => x[1]), treeName_), row(octDn, octLabel, octUp), padGrid);
const midiFor = (pad) => padToMidi(pad, { rootPc: NOTE_NAMES.indexOf(rootSel.value), scale: freeMode ? 'chromatic' : scaleSel.value, octave });
const labelPads = () => { pads.forEach((p, i) => { const m = midiFor(i); p.replaceChildren(el('strong', { text: NOTE_NAMES[m % 12] }), document.createTextNode(' '), el('small', { text: PAD_KEYS[i] })); p.setAttribute('aria-label', `${NOTE_NAMES[m % 12]} ${PAD_KEYS[i]}, branch ${i + 1}, octave ${Math.floor(m / 12) - 1}`); p.dataset.midi = m; }); octLabel.textContent = `octave ${octave}`; };
const syncKey = () => { const k = key(); rootSel.value = k.root; if (scaleSel.querySelector(`[value="${k.scale}"]`)) scaleSel.value = k.scale; labelPads(); }; beat.model.subscribe(syncKey); syncKey();
rootSel.addEventListener('change', labelPads); scaleSel.addEventListener('change', labelPads); octDn.addEventListener('click', () => { octave = Math.max(2, octave - 1); labelPads(); }); octUp.addEventListener('click', () => { octave = Math.min(4, octave + 1); labelPads(); });
freeBtn.addEventListener('click', () => { freeMode = !freeMode; freeBtn.setAttribute('aria-pressed', String(!freeMode)); freeBtn.textContent = freeMode ? 'free.' : 'in key.'; labelPads(); });
function syncUi() { exBtns.forEach(([x, b]) => b.setAttribute('aria-pressed', String(treeName(params.tree) === x))); treeName_.textContent = treeName(params.tree) + '.'; draw(true); }

// ---- playing + recording. a string sounds while its pad is held; a pluck rings on after release.
const beatNow = () => { const s = beat.position(); return s != null ? (s - beat.model.s.trim.start) * bpm() / 60 : ctx.currentTime * bpm() / 60; };
const held = new Set(), open = new Map(), vib = new Map(); // vib: pad -> { t0, held }
function padDown(i) { ensureEngine().then((e) => { if (held.has(i)) return; held.add(i); pads[i].setAttribute('aria-pressed', 'true'); e.on(midiFor(i), { velocity: 100 }); vib.set(i, { t0: performance.now(), held: true }); if (rec.state) open.set(i, { start: beatNow(), note: midiFor(i) }); draw(); }); }
function padUp(i) { if (!held.has(i)) return; held.delete(i); pads[i].setAttribute('aria-pressed', 'false'); engine?.off(midiFor(i)); const v = vib.get(i); if (v) { v.held = false; v.tOff = performance.now(); } const o = open.get(i);
  if (o) { open.delete(i); if (rec.state) rec.note(o.start, { note: o.note, beats: Math.max(0.05, beatNow() - o.start), velocity: 100 }); } }
pads.forEach((p, i) => { p.addEventListener('pointerdown', (e) => { e.preventDefault(); p.setPointerCapture?.(e.pointerId); padDown(i); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) p.addEventListener(ev, () => padUp(i)); p.addEventListener('contextmenu', (e) => e.preventDefault());
  p.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) padDown(i); }); p.addEventListener('keyup', (e) => { if (e.key === 'Enter') padUp(i); }); });
document.addEventListener('keydown', (e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input,textarea,select')) return; const i = PAD_KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) padDown(i); });
document.addEventListener('keyup', (e) => { const i = PAD_KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) padUp(i); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { [...held].forEach(padUp); engine?.alloff(); } });

// ---- 03 record
const takesEl = el('ol', { 'data-testid': 'takes', 'aria-label': 'takes', style: 'margin:0;padding-left:24px' }), recMsg = el('p', { 'data-testid': 'rec-msg', 'aria-live': 'polite', style: 'margin:0 0 8px' }); shell.sections.record.append(recMsg, takesEl); let timer = 0;
const finish = () => { clearInterval(timer); timer = 0; const s = rec.state; if (s) { for (const [, o] of open) rec.note(o.start, { note: o.note, beats: Math.max(0.05, s.end - o.start), velocity: 100 }); open.clear(); const take = rec.stop({ grid: 0.25 }); recMsg.textContent = `take ${rec.takes.length}: ${take.bars} bar${take.bars > 1 ? 's' : ''}, ${take.notes.length} notes.`; } shell.setRecordState('idle'); renderTakes(); };
function renderTakes() { takesEl.replaceChildren(...rec.takes.map((t, i) => { const b = el('button', { type: 'button', text: 'hear.', 'data-testid': `hear-${i}` }); b.addEventListener('click', () => hear(i)); return el('li', { style: 'margin:4px 0;display:flex;gap:12px;align-items:center' }, el('span', { text: `${t.bars} bar${t.bars > 1 ? 's' : ''}, ${t.notes.length} notes` }), b); })); if (!rec.takes.length) takesEl.replaceChildren(el('li', { class: 'ik-empty', text: STATES.empty('takes').text + '. press record. and play.', style: 'list-style:none;margin-left:-24px' })); }
shell.on('record', ({ armed, bars }) => { if (!armed) { if (rec.state) finish(); else { clearInterval(timer); shell.setRecordState('idle'); } return; } ensureEngine(); const s = rec.arm(beatNow(), bars); recMsg.textContent = `armed. recording ${bars} bar${bars > 1 ? 's' : ''} from the next bar line.`;
  timer = setInterval(() => { const b = beatNow(); if (b >= s.end) finish(); else if (b >= s.start && shell.record.dataset.state !== 'recording') { shell.setRecordState('recording'); recMsg.textContent = 'recording.'; } }, 15); });
shell.on('undo', () => { rec.undo(); renderTakes(); }); shell.on('redo', () => { rec.redo(); renderTakes(); }); renderTakes();

// ---- 04 presets: 12, search, arrows (shared arrowAction), a/b, surprise, save, own sliders
const query = el('input', { type: 'search', 'aria-label': 'search presets', 'data-testid': 'preset-search', placeholder: 'search 12 presets', style: 'min-height:48px;border:1px solid currentColor;background:transparent;padding:0 10px;min-width:200px;border-radius:0' });
const list = el('select', { size: 5, 'aria-label': 'presets', 'data-testid': 'preset-list', style: 'width:100%;max-width:360px;border:1px solid currentColor;background:transparent;color:inherit;font-size:16px;border-radius:0' }); const pName = el('p', { 'data-testid': 'preset-name', 'aria-live': 'polite', style: 'margin:0' });
const bPrev = H(el('button', { type: 'button', 'data-testid': 'preset-prev', text: '←' }), 'previous preset'), bNext = H(el('button', { type: 'button', 'data-testid': 'preset-next', text: '→' }), 'next preset'), bSur = H(el('button', { type: 'button', 'data-testid': 'preset-surprise', text: 'surprise.' }), 'pick a random preset'), bAb = H(el('button', { type: 'button', 'data-testid': 'preset-ab', text: 'a/b.' }), 'swap between two presets to compare'), bSave = H(el('button', { type: 'button', 'data-testid': 'preset-save', text: 'save.' }), 'download this sound as a preset file');
const SL = [['rain', 'rain', 0, 1], ['wind', 'wind', 0, 1], ['sun', 'sun', 0, 1], ['mist', 'mist', 0, 1], ['energy', 'energy', 0, 1]];
const sliders = SL.map(([k, name, lo, hi]) => { const i = el('input', { type: 'range', min: 0, max: 1, step: 0.001, 'aria-label': name, 'data-testid': `p-${k}`, style: 'width:140px;min-height:44px' }); H(i, HELP[k]); i.addEventListener('input', () => { params[k] = +(lo + +i.value * (hi - lo)).toFixed(3); apply(); draw(true); }); return [k, lo, hi, i, name]; });
shell.sections.presets.append(row(query, bPrev, bNext, bSur, bAb, bSave), row(pName), list, el('div', { style: 'display:flex;flex-wrap:wrap;gap:4px 16px' }, ...sliders.map(([, , , i, name]) => lab(name, i))));
function apply() { engine?.params(params); }
function loadPreset(i, push = true, wrap = false) { presetIdx = ((i % PRESETS.length) + PRESETS.length) % PRESETS.length; const p = PRESETS[presetIdx]; params = { ...DEFAULTS, ...p.params }; if (push) ab.set(p); for (const [k, lo, hi, inp] of sliders) inp.value = (params[k] - lo) / (hi - lo); pName.textContent = `${C.positionWords(presetIdx, PRESETS.length, wrap)} ${p.name}`; list.value = String(presetIdx); apply(); syncUi(); }
function fillList() { const hits = search(PRESETS, query.value); list.replaceChildren(...hits.map((p) => el('option', { value: PRESETS.indexOf(p), text: p.name }))); list.value = String(presetIdx); }
query.addEventListener('input', fillList); list.addEventListener('change', () => loadPreset(+list.value));
const go = (a) => { const was = presetIdx; loadPreset(C.applyArrow(a, PRESETS.length, was), true, a.type === 'step' && C.wrapped(PRESETS.length, was, a.dir, a.n)); };
bNext.addEventListener('click', () => go({ type: 'step', dir: 1, n: 1 })); bPrev.addEventListener('click', () => go({ type: 'step', dir: -1, n: 1 }));
document.addEventListener('keydown', (e) => { const a = C.arrowAction(e); if (!a) return; e.preventDefault(); e.stopImmediatePropagation(); go(a); }, true);
bSur.addEventListener('click', () => loadPreset(PRESETS.indexOf(surprise(PRESETS)))); bAb.addEventListener('click', () => loadPreset(PRESETS.indexOf(ab.toggle()), false));
bSave.addEventListener('click', () => download(new Blob([serialisePreset({ ...PRESETS[presetIdx], params })], { type: 'application/json' }), `${PRESETS[presetIdx].name.replace(/ /g, '-')}.inkseam-preset.json`));
shell.on('hotkey', (id) => { if (id === 'preset-next') go({ type: 'step', dir: 1, n: 1 }); else if (id === 'preset-prev') go({ type: 'step', dir: -1, n: 1 }); });

// ---- 05 export: the one shared path (renderNotes -> fitToBars -> wavBytes, midiBytes, session json, manifest + loss report)
function buildExport(i = rec.takes.length - 1) { const t = rec.takes[i]; if (!t) return null; const b = bpm(), k = key(), bars = t.bars, len = bars * 4; const notes = t.notes.map((n) => ({ ...n, beats: Math.min(n.beats, len - n.startBeat) })).filter((n) => n.beats > 0);
  const wav = wavBytes(fitToBars(renderNotes(notes, params, { bpm: b, bars }), { bpm: b, bars }), 44100), midi = midiBytes(notes, { bpm: b, bars });
  const s = newSession({ name: `forest ${b}bpm`, tempo: b, key: { root: k.root, scale: k.scale, confidence: beat.model.s.keyConfidence || 0 }, beat: beat.model.toSession(), tracks: [newTrack({ instrument: 'forest', bars, clips: [newClip({ startBar: 0, bars, notes })], preset: { name: PRESETS[presetIdx].name, params } })] });
  const nm = (ext) => exportName({ instrument: 'forest', bpm: b, root: k.root, scale: k.scale, bars, ext }); const files = [nm('wav'), nm('mid'), nm('json')];
  return { wav, midi, session: serialise(s), manifest: manifest(s, files, ['midi carries notes only: tree and weather settings stay in the wav and session']), names: { wav: files[0], midi: files[1], session: files[2] }, bars, bpm: b, notes }; }
function download(blob, name) { const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const exMsg = el('p', { 'data-testid': 'export-msg', 'aria-live': 'polite', style: 'margin:0 0 8px' });
const mk = (text, help, test, kind) => { const b = H(el('button', { type: 'button', text, 'data-testid': test }), help); b.addEventListener('click', () => { const x = buildExport(); if (!x) { exMsg.textContent = STATES.empty('take').text + '. record one first.'; return; } const mime = { wav: 'audio/wav', midi: 'audio/midi', session: 'application/json' }[kind]; download(new Blob([kind === 'session' ? x.session : x[kind]], { type: mime }), x.names[kind]); exMsg.textContent = `${x.names[kind]} saved. ${x.manifest.loss.map((l) => l.what).join('; ')}`; }); return b; };
const wavBtn = mk('wav.', 'the last take as a wav, exactly the take length so it loops on the bar line', 'export-wav', 'wav'), midiBtn = mk('midi.', 'the last take as a midi file, exactly the take length', 'export-midi', 'midi'), sesBtn = mk('session.', 'the last take with tempo, key and sound, as an inkseam session', 'export-session', 'session');
shell.sections.export.append(el('p', { text: 'last take, quick.', style: 'margin:28px 0 0' }), exMsg, row(wavBtn, midiBtn, sesBtn), el('details', {}, el('summary', { text: 'credits.', style: 'min-height:48px;display:flex;align-items:center;cursor:pointer' }), (() => { const d = el('div', { 'data-testid': 'credits' }); d.innerHTML = creditsHtml([...CREDITS, { item: 'forest. additive six-tree voice, weather, presets, canopy drawing (pilot)', source: 'original maths, see docs/source-use/forest.md. no samples', licence: 'own' }]); return d; })()));
const sheet = mountExportSheet(shell.sections.export, { shell, beat, rec, instrument: 'forest', dsp: new URL('./engine/dsp.mjs', import.meta.url).href, params: () => params, set: (q) => { if (!q) return; const i = PRESETS.findIndex((x) => x.name === q.sound); if (i >= 0) loadPreset(i); params = { ...params, ...q.params }; for (const [k, lo, hi, inp] of sliders) inp.value = (params[k] - lo) / (hi - lo); apply(); syncUi(); }, sound: () => PRESETS[presetIdx].name, key: () => ({ root: rootSel.value, scale: scaleSel.value }) }); // the one shared export sheet
async function hear(i) { const x = buildExport(i); if (!x) return; await ctx.resume(); const f = fitToBars(renderNotes(x.notes, params, { bpm: x.bpm, bars: x.bars }), { bpm: x.bpm, bars: x.bars }), b = ctx.createBuffer(1, f.length, 44100); b.copyToChannel(f, 0); const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(); }

// ---- the drawing. geometry is cached per seed+material+damp+size bucket; only the sounding strings and the heart move. ink on paper, brick only for what sounds.
const cache = new Map(); const geom = () => { const d = canopyDrawing({ seed, tree: params.tree, rain: params.rain, wind: params.wind, sun: params.sun, mist: params.mist, energy: params.energy, detail: innerWidth < 700 ? 0.7 : 1 }); const k = d.key; if (!cache.has(k)) { if (cache.size > 60) cache.clear(); cache.set(k, d); } return cache.get(k); };
const reduce = matchMedia('(prefers-reduced-motion: reduce)'); let dirty = true;
function stroke(g, s, col, alphaMul = 1) { const n = s.pts.length; if (n < 2) return; g.strokeStyle = col; for (let i = 1; i < n; i++) { const u = i / (n - 1), tp = s.kind === 'trunk' ? 1 - 0.5 * u : Math.max(0.3, Math.sin(Math.PI * u) ** 0.5); g.globalAlpha = s.a * alphaMul; g.lineWidth = s.w * tp; g.beginPath(); g.moveTo(s.pts[i - 1][0], s.pts[i - 1][1]); g.lineTo(s.pts[i][0], s.pts[i][1]); g.stroke(); } }
// a pad's leaf stays brick while it is held and a moment after. it drifts a little in the wind (time only, no random).
function draw(force = false) { const sounding = [...vib.entries()].filter(([, v]) => v.held || performance.now() - (v.tOff || 0) < 500); if (!force && !sounding.length && !dirty) return; dirty = false;
  const g = canvas.getContext('2d'), W = canvas.width, Hh = canvas.height, cs = getComputedStyle(shell.root), ink = cs.getPropertyValue('--ink').trim() || '#231a15', paper = cs.getPropertyValue('--paper').trim() || '#e8e2d8', brick = cs.getPropertyValue('--brick').trim() || '#8a5240', d = geom(), now = performance.now();
  g.clearRect(0, 0, W, Hh); g.fillStyle = paper; g.fillRect(0, 0, W, Hh); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const s of d.strokes) stroke(g, s, ink);
  g.fillStyle = brick; for (const [i, v] of sounding) { const [x, y] = leafSpot(d, i), sway = reduce.matches ? 0 : params.wind * 3 * Math.sin(now / 400 + i), k = v.held ? 1 : 0.5; g.globalAlpha = 0.9; g.beginPath(); g.ellipse(x + sway, y, 6 * k + 2, 3.5 * k + 1, -0.5 + i * 0.3, 0, 6.2832); g.fill(); }
  g.globalAlpha = 1; const c = canvas.dataset; c.trees = String(d.trees.length); c.tree = treeName(params.tree); c.sounding = String(sounding.length); c.key = String(d.key); c.seed = String(seed); c.rain = String(d.strokes.filter((x) => x.kind === 'rain').length); }
(function loop() { draw(); requestAnimationFrame(loop); })();
const ddPre = presetDropdown(document, { label: 'presets', testid: 'pick-preset', names: () => PRESETS.map((p) => p.name), current: () => presetIdx, choose: (i) => loadPreset(i), help: (n, t) => shell.help.attach(n, t) }); list.insertAdjacentElement('beforebegin', ddPre); new MutationObserver(() => ddPre.refresh()).observe(pName, { childList: true, characterData: true, subtree: true });
// the drawing is playable by hand, the same shared way the rack drawings are: drag across = wind, up = energy; a touch also sounds the pad under it and lets go.
{ let lastPad = 0; const pick = (e) => { const r = canvas.getBoundingClientRect(); lastPad = Math.min(pads.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / (r.width || 1)) * pads.length))); };
  canvas.addEventListener('pointerdown', pick, true);
  const sx = sliders.find((s) => s[0] === 'wind')?.[3], sy = sliders.find((s) => s[0] === 'energy')?.[3];
  makePlayable(canvas, sx, sy, { name: 'forest drawing', tap: () => { const i = lastPad; padDown(i); const off = () => { padUp(i); canvas.removeEventListener('pointerup', off); canvas.removeEventListener('pointercancel', off); }; canvas.addEventListener('pointerup', off); canvas.addEventListener('pointercancel', off); } }); }
fillList(); loadPreset(0); if (location.hostname !== 'localhost' || q.has('pwa')) registerPwa('sw.js');
window.__forest = { sheet, shell, beat, rec, get params() { return params; }, get presetIdx() { return presetIdx; }, buildExport, midiFor, ensureEngine, PRESETS, get engine() { return engine; }, beatNow, TREES, draw, geom };

// playback: build the engine at load (worklet load works on a suspended context) so the first tap only has to resume it. resume itself is done by the shared unlock in the shell.
setTimeout(() => { ensureEngine().catch(() => {}); }, 0);
