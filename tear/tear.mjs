// tear. the instrument glue. every shared thing is imported, none is re-implemented here:
// shell + dock + record button + hotkeys + help (shared/inkseam/shell.mjs, hotkeys.mjs), beat strip (beat-strip.mjs),
// no wrong notes (scale.mjs), takes + undo (recording.mjs), preset file/search/ab/step (presets.mjs), export (export.mjs), session (session.mjs), pwa/credits (platform.mjs).
import { pullable } from '../shared/inkseam/pull.mjs'; import { mountExportSheet } from '../shared/inkseam/export-sheet.mjs'; import { mountShell, el } from '../shared/inkseam/shell.mjs'; import { mountBeatStrip } from '../shared/inkseam/beat-strip.mjs';
import { SCALES, NOTE_NAMES, padToMidi, midiToHz } from '../shared/inkseam/scale.mjs'; import { Recorder } from '../shared/inkseam/recording.mjs';
import { presetDropdown } from '../shared/inkseam/dropdown.mjs';
import { search, step, AB, surprise, serialisePreset } from '../shared/inkseam/presets.mjs'; import { fitToBars, wavBytes, midiBytes, exportName, manifest } from '../shared/inkseam/export.mjs';
import { newSession, newTrack, newClip, serialise } from '../shared/inkseam/session.mjs'; import { registerPwa, STATES, creditsHtml, CREDITS } from '../shared/inkseam/platform.mjs';
import { renderNotes, DEFAULTS, FILTERS } from './engine/dsp.mjs'; import { PRESETS } from './engine/presets.mjs'; import { edgeProfile } from './engine/graphic.mjs'; import { createEngine } from './engine/audio.mjs';

const q = new URLSearchParams(location.search);
const shell = mountShell(document.getElementById('root'), { instrument: 'tear', inverse: true }); // tear's one allowed difference: the ink ground
const ctx = new (window.AudioContext || window.webkitAudioContext)(); const beat = mountBeatStrip(shell.sections.beat, { shell, audioContext: ctx });
const H = (n, t) => shell.help.attach(n, t); const lab = (t, n) => el('label', { style: 'display:flex;gap:8px;align-items:center' }, el('span', { text: t }), n);
const row = (...k) => el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0' }, ...k); const sel = (label, opts, test) => el('select', { 'aria-label': label, 'data-testid': test, style: 'min-height:48px' }, ...opts.map((o) => el('option', { value: o, text: o })));

// ---- state
let engine = null, enginePromise = null, params = { ...DEFAULTS, ...PRESETS[0].params }, presetIdx = 0, octave = 2, accentOn = false, slideOn = false, freeMode = false;
const ab = new AB(PRESETS[0]); const rec = new Recorder(); const favs = new Set();
const bpm = () => beat.model.s.bpm || 120; const key = () => beat.model.s.key || { root: 'a', scale: 'minor' };
const ensureEngine = () => (enginePromise ||= createEngine(ctx).then((e) => { engine = e; e.params(params); return e; }).catch((err) => { errLine.textContent = STATES.error('the sound engine', 'this browser may not support audio worklets.').text; throw err; }));

// ---- 02 play: torn-sheet graphic, scale controls, pads
const canvas = el('canvas', { width: 1200, height: 260, role: 'img', 'aria-label': 'torn paper drawing that follows the sound', 'data-testid': 'tear-graphic', style: 'width:100%;height:auto;aspect-ratio:1200/260;display:block;border:1px solid currentColor' });
const errLine = el('p', { class: 'ik-err', role: 'alert', style: 'min-height:0;margin:0' });
const rootSel = sel('scale root', NOTE_NAMES, 'root'), scaleSel = sel('scale', ['minor', 'major', 'minor pentatonic', 'major pentatonic', 'dorian'], 'scale');
const freeBtn = H(el('button', { type: 'button', 'aria-pressed': 'false', 'data-testid': 'free', text: 'in key.' }), 'on: every pad is in the key. press again to play any semitone'); freeBtn.setAttribute('aria-pressed', 'true');
const accBtn = H(el('button', { type: 'button', 'aria-pressed': 'false', 'data-testid': 'accent', text: 'accent.' }), 'louder and brighter, with a harder filter snap'); const sldBtn = H(el('button', { type: 'button', 'aria-pressed': 'false', 'data-testid': 'slide', text: 'slide.' }), 'press a pad while holding another to glide between them with no retrigger');
const octDn = H(el('button', { type: 'button', 'data-testid': 'oct-down', text: 'oct -' }), 'an octave lower'), octUp = H(el('button', { type: 'button', 'data-testid': 'oct-up', text: 'oct +' }), 'an octave higher'); const octLabel = el('span', { 'data-testid': 'oct', 'aria-live': 'polite' });
const PAD_KEYS = 'asdfghjk'.split(''); const pads = PAD_KEYS.map((k, i) => el('button', { type: 'button', class: 'tear-pad', 'data-testid': `pad-${i}`, 'data-pad': i, style: 'min-height:72px;flex:1 1 20%;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:2px' }));
const padGrid = el('div', { role: 'group', 'aria-label': 'pads', style: 'display:flex;flex-wrap:wrap;gap:6px' }, ...pads);
shell.sections.play.append(canvas, errLine, row(lab('root', rootSel), lab('scale', scaleSel), freeBtn), row(accBtn, sldBtn, octDn, octLabel, octUp), padGrid);
const midiFor = (pad) => padToMidi(pad, { rootPc: NOTE_NAMES.indexOf(rootSel.value), scale: freeMode ? 'chromatic' : scaleSel.value, octave });
const labelPads = () => { pads.forEach((p, i) => { const m = midiFor(i); p.replaceChildren(el('strong', { text: NOTE_NAMES[m % 12] }), document.createTextNode(' '), el('small', { text: `${PAD_KEYS[i]}` })); p.setAttribute('aria-label', `${NOTE_NAMES[m % 12]} ${PAD_KEYS[i]}, pad ${i + 1}, octave ${Math.floor(m / 12) - 1}`); p.dataset.midi = m; }); octLabel.textContent = `octave ${octave}`; };
const syncKey = () => { const k = key(); rootSel.value = k.root; if (scaleSel.querySelector(`[value="${k.scale}"]`)) scaleSel.value = k.scale; labelPads(); };
beat.model.subscribe(syncKey); syncKey();
rootSel.addEventListener('change', labelPads); scaleSel.addEventListener('change', labelPads); octDn.addEventListener('click', () => { octave = Math.max(1, octave - 1); labelPads(); }); octUp.addEventListener('click', () => { octave = Math.min(3, octave + 1); labelPads(); });
freeBtn.addEventListener('click', () => { freeMode = !freeMode; freeBtn.setAttribute('aria-pressed', String(!freeMode)); freeBtn.textContent = freeMode ? 'free.' : 'in key.'; labelPads(); });
accBtn.addEventListener('click', () => { accentOn = !accentOn; accBtn.setAttribute('aria-pressed', String(accentOn)); }); sldBtn.addEventListener('click', () => { slideOn = !slideOn; sldBtn.setAttribute('aria-pressed', String(slideOn)); });

// ---- transport clock (beats). follows the beat strip when it plays, otherwise a free clock at the strip's tempo.
const beatNow = () => { const s = beat.position(); return s != null ? (s - beat.model.s.trim.start) * bpm() / 60 : ctx.currentTime * bpm() / 60; };

// ---- live playing + recording
const held = [], open = new Map(); let sounding = null;
function padDown(i) { ensureEngine().then((e) => { if (held.includes(i)) return; const legato = slideOn && held.length > 0; held.push(i); sounding = i; pads[i].setAttribute('aria-pressed', 'true'); e.on(midiFor(i), { accent: accentOn, slide: legato }); draw();
  if (rec.state) open.set(i, { start: beatNow(), note: midiFor(i), accent: accentOn, slide: legato }); }); }
function padUp(i) { const k = held.indexOf(i); if (k < 0) return; held.splice(k, 1); pads[i].setAttribute('aria-pressed', 'false'); const o = open.get(i);
  if (o) { open.delete(i); if (rec.state) rec.note(o.start, { note: o.note, beats: Math.max(0.05, beatNow() - o.start), velocity: o.accent ? 127 : 100, accent: o.accent, slide: o.slide }); }
  if (!engine) return; if (!held.length) { engine.off(); sounding = null; } else if (sounding === i) { sounding = held[held.length - 1]; engine.on(midiFor(sounding), { slide: true, accent: false }); } }
pads.forEach((p, i) => { p.addEventListener('pointerdown', (e) => { e.preventDefault(); p.setPointerCapture?.(e.pointerId); padDown(i); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) p.addEventListener(ev, () => padUp(i)); p.addEventListener('contextmenu', (e) => e.preventDefault());
  p.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) padDown(i); }); p.addEventListener('keyup', (e) => { if (e.key === 'Enter') padUp(i); }); });
document.addEventListener('keydown', (e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input,textarea,select')) return; const i = PAD_KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) padDown(i); });
document.addEventListener('keyup', (e) => { const i = PAD_KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) padUp(i); });

// ---- 03 record
const takesEl = el('ol', { 'data-testid': 'takes', 'aria-label': 'takes', style: 'margin:0;padding-left:24px' }), recMsg = el('p', { 'data-testid': 'rec-msg', 'aria-live': 'polite', style: 'margin:0 0 8px' });
shell.sections.record.append(recMsg, takesEl); let timer = 0;
const finish = () => { clearInterval(timer); timer = 0; const s = rec.state; if (s) { for (const [i, o] of open) rec.note(o.start, { note: o.note, beats: Math.max(0.05, s.end - o.start), velocity: o.accent ? 127 : 100, accent: o.accent, slide: o.slide }); open.clear(); const take = rec.stop({ grid: 0.25 }); recMsg.textContent = `take ${rec.takes.length}: ${take.bars} bar${take.bars > 1 ? 's' : ''}, ${take.notes.length} notes.`; } shell.setRecordState('idle'); renderTakes(); };
function renderTakes() { takesEl.replaceChildren(...rec.takes.map((t, i) => { const b = el('button', { type: 'button', text: 'hear.', 'data-testid': `hear-${i}` }); b.addEventListener('click', () => hear(i)); return el('li', { style: 'margin:4px 0;display:flex;gap:12px;align-items:center' }, el('span', { text: `${t.bars} bar${t.bars > 1 ? 's' : ''}, ${t.notes.length} notes` }), b); })); if (!rec.takes.length) takesEl.replaceChildren(el('li', { class: 'ik-empty', text: STATES.empty('takes').text + '. press record. and play.', style: 'list-style:none;margin-left:-24px' })); }
shell.on('record', ({ armed, bars }) => { if (!armed) { if (rec.state) finish(); else { clearInterval(timer); shell.setRecordState('idle'); } return; } ensureEngine(); const s = rec.arm(beatNow(), bars); recMsg.textContent = `armed. recording ${bars} bar${bars > 1 ? 's' : ''} from the next bar line.`;
  timer = setInterval(() => { const b = beatNow(); if (b >= s.end) finish(); else if (b >= s.start) { if (shell.record.dataset.state !== 'recording') { shell.setRecordState('recording'); recMsg.textContent = 'recording.'; } } }, 15); });
shell.on('undo', () => { rec.undo(); renderTakes(); }); shell.on('redo', () => { rec.redo(); renderTakes(); }); renderTakes();

// ---- 04 presets
const query = el('input', { type: 'search', 'aria-label': 'search presets', 'data-testid': 'preset-search', placeholder: 'search 128 presets', style: 'min-height:48px;min-width:200px' });
const list = el('select', { size: 5, 'aria-label': 'presets', 'data-testid': 'preset-list', style: 'width:100%;max-width:360px;font-size:16px' });
const pName = el('p', { 'data-testid': 'preset-name', 'aria-live': 'polite', style: 'margin:0' });
const bPrev = H(el('button', { type: 'button', 'data-testid': 'preset-prev', text: '←' }), 'previous preset'), bNext = H(el('button', { type: 'button', 'data-testid': 'preset-next', text: '→' }), 'next preset'), bSur = H(el('button', { type: 'button', 'data-testid': 'preset-surprise', text: 'surprise.' }), 'pick a random preset'), bAb = H(el('button', { type: 'button', 'data-testid': 'preset-ab', text: 'a/b.' }), 'swap between two presets to compare'), bSave = H(el('button', { type: 'button', 'data-testid': 'preset-save', text: 'save.' }), 'download this sound as a preset file');
const SL = [['cutoff', 'cutoff', 60, 4000, true], ['res', 'squelch', 0, 1], ['env', 'snap', 0, 1], ['decay', 'decay', 40, 900, true], ['drive', 'drive', 0, 1], ['sub', 'sub', 0, 1], ['slide', 'slide time', 0, 400], ['accent', 'accent', 0, 1]];
const toPos = (v, lo, hi, log) => (log ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo)), fromPos = (x, lo, hi, log) => (log ? lo * (hi / lo) ** x : lo + x * (hi - lo));
const sliders = SL.map(([k, name, lo, hi, log]) => { const i = el('input', { type: 'range', min: 0, max: 1, step: 0.001, 'aria-label': name, 'data-testid': `p-${k}`, style: 'width:140px;min-height:44px' }); H(i, `${name}`); i.addEventListener('input', () => { params[k] = +fromPos(+i.value, lo, hi, log).toFixed(3); apply(); }); return [k, lo, hi, log, i]; });
const fSel = sel('filter', FILTERS, 'p-filter'); fSel.addEventListener('change', () => { params.filter = fSel.value; apply(); }); H(fSel, 'ladder, vowel formant or comb');
shell.sections.presets.append(row(query, bPrev, bNext, bSur, bAb, bSave), row(pName), list, row(lab('filter', fSel)), el('div', { style: 'display:flex;flex-wrap:wrap;gap:4px 16px' }, ...sliders.map(([k, , , , i]) => lab(k === 'res' ? 'squelch' : k === 'env' ? 'snap' : k, i))));
function apply() { engine?.params(params); draw(); }
function loadPreset(i, push = true) { presetIdx = ((i % PRESETS.length) + PRESETS.length) % PRESETS.length; const p = PRESETS[presetIdx]; params = { ...DEFAULTS, ...p.params }; if (push) ab.set(p); syncSliders(); pName.textContent = `${presetIdx + 1}/128 ${p.name}`; list.value = String(presetIdx); apply(); }
function syncSliders() { for (const [k, lo, hi, log, i] of sliders) i.value = toPos(params[k], lo, hi, log); fSel.value = params.filter; }
// pull the torn sheet: up and down moves the tear (cutoff), left and right tightens it (squelch). same sliders underneath, so it is one path.
const slOf = (k) => sliders.find((s) => s[0] === k); const pullParam = (k) => { const [, lo, hi, log] = slOf(k); return { get: () => toPos(params[k], lo, hi, log), set: (v) => { params[k] = +fromPos(v, lo, hi, log).toFixed(3); syncSliders(); apply(); } }; };
pullable(canvas, { x: pullParam('res'), y: pullParam('cutoff'), label: 'pull it: up and down moves the tear (cutoff), left and right sets the squelch', onPull: () => {} }); H(canvas, 'pull the torn sheet. up and down moves the tear, left and right sets the squelch');
function fillList() { const hits = search(PRESETS, query.value); list.replaceChildren(...hits.map((p) => el('option', { value: PRESETS.indexOf(p), text: p.name }))); list.value = String(presetIdx); }
query.addEventListener('input', fillList); list.addEventListener('change', () => loadPreset(+list.value));
bNext.addEventListener('click', () => loadPreset(step(PRESETS.length, presetIdx, 1))); bPrev.addEventListener('click', () => loadPreset(step(PRESETS.length, presetIdx, -1)));
bSur.addEventListener('click', () => loadPreset(PRESETS.indexOf(surprise(PRESETS)))); bAb.addEventListener('click', () => { const p = ab.toggle(); loadPreset(PRESETS.indexOf(p), false); });
bSave.addEventListener('click', () => download(new Blob([serialisePreset({ ...PRESETS[presetIdx], params })], { type: 'application/json' }), `${PRESETS[presetIdx].name.replace(/ /g, '-')}.inkseam-preset.json`));
shell.on('hotkey', (id) => { if (id === 'preset-next') loadPreset(presetIdx + 1); else if (id === 'preset-prev') loadPreset(presetIdx - 1); });
const ddPre = presetDropdown(document, { label: 'presets', testid: 'pick-preset', names: () => PRESETS.map((p) => p.name), current: () => presetIdx, choose: (i) => loadPreset(i), help: (n, t) => shell.help.attach(n, t) }); list.insertAdjacentElement('beforebegin', ddPre); new MutationObserver(() => ddPre.refresh()).observe(pName, { childList: true, characterData: true, subtree: true });
fillList(); loadPreset(0);

// ---- 05 export (one shared export path: renderNotes -> fitToBars -> wavBytes, midiBytes, session json, manifest + loss report)
function buildExport(i = rec.takes.length - 1) { const t = rec.takes[i]; if (!t) return null; const b = bpm(), k = key(), bars = t.bars, len = bars * 4;
  const notes = t.notes.map((n) => ({ ...n, beats: Math.min(n.beats, len - n.startBeat) })).filter((n) => n.beats > 0);
  const wav = wavBytes(fitToBars(renderNotes(notes, params, { bpm: b, bars }), { bpm: b, bars }), 44100), midi = midiBytes(notes, { bpm: b, bars });
  const s = newSession({ name: `tear ${b}bpm`, tempo: b, key: { root: k.root, scale: k.scale, confidence: beat.model.s.keyConfidence || 0 }, beat: beat.model.toSession(), tracks: [newTrack({ instrument: 'tear', bars, clips: [newClip({ startBar: 0, bars, notes })], preset: { name: PRESETS[presetIdx].name, params } })] });
  const nm = (ext) => exportName({ instrument: 'tear', bpm: b, root: k.root, scale: k.scale, bars, ext }); const files = [nm('wav'), nm('mid'), nm('json')];
  return { wav, midi, session: serialise(s), manifest: manifest(s, files, ['midi carries notes only: filter, sub and accent settings stay in the wav and session']), names: { wav: files[0], midi: files[1], session: files[2] }, bars, bpm: b, notes }; }
function download(blob, name) { const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const exMsg = el('p', { 'data-testid': 'export-msg', 'aria-live': 'polite', style: 'margin:0 0 8px' });
const mk = (text, help, test, kind) => { const b = H(el('button', { type: 'button', text, 'data-testid': test }), help); b.addEventListener('click', () => { const x = buildExport(); if (!x) { exMsg.textContent = STATES.empty('take').text + '. record one first.'; return; }
  const mime = { wav: 'audio/wav', midi: 'audio/midi', session: 'application/json' }[kind]; download(new Blob([kind === 'session' ? x.session : x[kind]], { type: mime }), x.names[kind]); exMsg.textContent = `${x.names[kind]} saved. ${x.manifest.loss.map((l) => l.what).join('; ')}`; }); return b; };
const wavBtn = mk('wav.', 'the last take as a wav, exactly the take length so it loops on the bar line', 'export-wav', 'wav'), midiBtn = mk('midi.', 'the last take as a midi file, exactly the take length', 'export-midi', 'midi'), sesBtn = mk('session.', 'the last take with tempo, key and sound, as an inkseam session', 'export-session', 'session');
shell.sections.export.append(el('p', { text: 'last take, quick.', style: 'margin:28px 0 0' }), exMsg, row(wavBtn, midiBtn, sesBtn), el('details', {}, el('summary', { text: 'credits.', style: 'min-height:48px;display:flex;align-items:center;cursor:pointer' }), (() => { const d = el('div', { 'data-testid': 'credits' }); d.innerHTML = creditsHtml([...CREDITS, { item: 'tear. dsp, presets, drawing', source: 'original maths written for inkseam, see docs/source-use/tear.md', licence: 'own' }]); return d; })()));
const sheet = mountExportSheet(shell.sections.export, { shell, beat, rec, instrument: 'tear', dsp: new URL('./engine/dsp.mjs', import.meta.url).href, params: () => params, set: (q) => { if (!q) return; const i = PRESETS.findIndex((x) => x.name === q.sound); if (i >= 0) loadPreset(i); params = { ...params, ...q.params }; syncSliders(); apply(); }, sound: () => PRESETS[presetIdx].name, key: () => ({ root: rootSel.value, scale: scaleSel.value }) }); // the one shared export sheet
async function hear(i) { const x = buildExport(i); if (!x) return; await ctx.resume(); const b = ctx.createBuffer(1, x.notes.length ? fitToBars(renderNotes(x.notes, params, { bpm: x.bpm, bars: x.bars }), { bpm: x.bpm, bars: x.bars }).length : 1, 44100); b.copyToChannel(fitToBars(renderNotes(x.notes, params, { bpm: x.bpm, bars: x.bars }), { bpm: x.bpm, bars: x.bars }), 0); const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(); }

// ---- torn-sheet drawing (D1). ink ground, paper hairlines, brick only while a note sounds. geometry from graphic.mjs, so the picture is a function of the sound.
// every mark maps to one thing: the torn edge = cutoff (height) + squelch (raggedness); the second edge = sub (how far the under-sheet shows);
// fibres bridging the two edges = drive (how many); a fibre stretches with the live level and snaps (drops away) past the snap point = env;
// ink bleed = short hairline wisps below the edge, more of them with squelch and level. brick = the one fibre about to snap, and only while sounding.
function draw() { const g = canvas.getContext('2d'), W = canvas.width, Hh = canvas.height, cs = getComputedStyle(shell.root), brick = cs.getPropertyValue('--brick').trim() || '#c98a72', paper = cs.getPropertyValue('--ink').trim() || '#e8e2d8', ground = cs.getPropertyValue('--paper').trim() || '#231a15';
  const lv = Math.min(1, (engine?.level || 0) * 2), e = edgeProfile(params, 64), n = e.length - 1, subH = 0.05 + 0.18 * params.sub, t = performance.now();
  g.clearRect(0, 0, W, Hh); g.fillStyle = ground; g.fillRect(0, 0, W, Hh); g.lineCap = 'round'; g.lineJoin = 'round';
  const yAt = (i, off) => Math.min(Hh - 2, (e[Math.max(0, Math.min(n, i))] + off + lv * 0.035 * Math.sin(i * 1.7 + t / 90)) * Hh), xAt = (i) => (i / n) * W;
  const edge = (off, w) => { g.lineWidth = w; g.beginPath(); for (let i = 0; i <= n; i++) { const x = xAt(i), y = yAt(i, off); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); };
  g.strokeStyle = paper; edge(0, 1.4); edge(subH, 0.9); // the tear, and the under-sheet edge
  const r = (k) => { let h = Math.imul(k + 1, 2654435761) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return (h >>> 0) / 4294967296; };
  const fibres = Math.round(4 + params.drive * 44), snapAt = 0.25 + 0.6 * (1 - Math.min(1, params.env ?? 0.5)); let worst = -1, worstS = 0;
  g.lineWidth = 0.7; for (let f = 0; f < fibres; f++) { const i = Math.round(r(f) * n), x0 = xAt(i) + (r(f + 99) - 0.5) * 6, y0 = yAt(i, 0), y1 = yAt(i, subH), stretch = lv * (0.6 + 0.8 * r(f + 7)); // 0..1.4
    if (stretch > snapAt + 0.55 * r(f + 3)) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (r(f + 5) - 0.5) * 8, y0 + (y1 - y0) * 0.22); g.stroke(); continue; } // snapped: two short stubs only
    const sag = (r(f + 11) - 0.5) * 16 * (1 - Math.min(1, stretch)), mx = x0 + sag, my = (y0 + y1) / 2 + (y1 - y0) * 0.1 * Math.sin(t / 160 + f);
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x0 + (r(f + 13) - 0.5) * 5, y1); g.stroke(); if (stretch > worstS) { worstS = stretch; worst = f; } }
  const wisps = Math.round(params.res * 40 * (0.3 + lv)); g.lineWidth = 0.6; for (let w = 0; w < wisps; w++) { const i = Math.round(r(w + 401) * n), x = xAt(i) + (r(w + 17) - 0.5) * 10, y = yAt(i, subH), len = 4 + 26 * r(w + 23) * (0.3 + lv); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r(w + 29) - 0.5) * 8, Math.min(Hh - 1, y + len)); g.stroke(); } // ink bleed
  if (lv > 0.02 && worst >= 0) { const i = Math.round(r(worst) * n), x = xAt(i) + (r(worst + 99) - 0.5) * 6, y0 = yAt(i, 0), y1 = yAt(i, subH); g.strokeStyle = brick; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (r(worst + 5) - 0.5) * 6, y0 + (y1 - y0) * Math.min(1, worstS)); g.stroke(); } // brick: the fibre about to snap, while sounding
  canvas.dataset.edge = e.slice(0, 8).map((v) => v.toFixed(2)).join(','); canvas.dataset.level = lv.toFixed(2); canvas.dataset.fibres = String(fibres); }
(function loop() { if (engine && engine.level > 0.005) draw(); requestAnimationFrame(loop); })();
if (location.hostname !== 'localhost' || q.has('pwa')) registerPwa('sw.js');
window.__tear = { sheet, shell, beat, rec, get params() { return params; }, get presetIdx() { return presetIdx; }, buildExport, midiFor, ensureEngine, PRESETS, get engine() { return engine; }, beatNow };

// playback: build the engine at load (worklet load works on a suspended context) so the first tap only has to resume it. resume itself is done by the shared unlock in the shell.
setTimeout(() => { ensureEngine().catch(() => {}); }, 0);
