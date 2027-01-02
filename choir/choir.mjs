// choir. the instrument glue. every shared thing is imported, none is re-implemented here:
// shell + dock + record button + hotkeys + help (shell.mjs, hotkeys.mjs), beat strip (beat-strip.mjs), no wrong notes (scale.mjs), takes + undo (recording.mjs),
// preset file/search/ab/step (presets.mjs), export (export.mjs), session (session.mjs), pwa/credits (platform.mjs), panel slots (panels.mjs).
// choir's own: the formant voice (engine/), the arches drawing (engine/graphic.mjs), its sound controls, and (next slice) sample lazy-loading.
import { pullable } from '../shared/inkseam/pull.mjs'; import { mountExportSheet } from '../shared/inkseam/export-sheet.mjs'; import { mountShell, el } from '../shared/inkseam/shell.mjs'; import { mountBeatStrip } from '../shared/inkseam/beat-strip.mjs';
import { NOTE_NAMES, padToMidi } from '../shared/inkseam/scale.mjs'; import { Recorder } from '../shared/inkseam/recording.mjs';
import { presetDropdown } from '../shared/inkseam/dropdown.mjs';
import { search, step, AB, surprise, serialisePreset } from '../shared/inkseam/presets.mjs'; import { fitToBars, wavBytes, midiBytes, exportName, manifest } from '../shared/inkseam/export.mjs';
import { newSession, newTrack, newClip, serialise } from '../shared/inkseam/session.mjs'; import { registerPwa, STATES, creditsHtml, CREDITS } from '../shared/inkseam/platform.mjs';
import { defaultPanelState, PANELS } from '../shared/inkseam/panels.mjs';
import { renderNotes, DEFAULTS, PARTS, VOWELS, partFor, clampNote, cleanParams } from './engine/dsp.mjs'; import { PRESETS } from './engine/presets.mjs'; import { drawingSpec } from './engine/graphic.mjs'; import { createEngine } from './engine/audio.mjs';
import { CREDIT_STRING, CREDIT_NOTES } from './engine/credit.mjs'; import { SampleStore, vowelIndex, chunkName } from './engine/samples.mjs'; import { detectPitch } from './engine/own.mjs';

const q = new URLSearchParams(location.search);
const shell = mountShell(document.getElementById('root'), { instrument: 'choir' }); // paper ground: the shared default
const ctx = new (window.AudioContext || window.webkitAudioContext)(); const beat = mountBeatStrip(shell.sections.beat, { shell, audioContext: ctx });
const H = (n, t) => shell.help.attach(n, t); const lab = (t, n) => el('label', { style: 'display:flex;gap:8px;align-items:center' }, el('span', { text: t }), n);
const row = (...k) => el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0' }, ...k); const sel = (label, opts, test) => el('select', { 'aria-label': label, 'data-testid': test, style: 'min-height:48px;border:1px solid currentColor;background:transparent;color:inherit' }, ...opts.map((o) => el('option', { value: o, text: o, style: 'color:#231a15;background:#e8e2d8' })));

// ---- state
let engine = null, enginePromise = null, params = cleanParams(PRESETS[0].params), presetIdx = 0, octave = 3, freeMode = false;
const ab = new AB(PRESETS[0]); const rec = new Recorder(); const panels = defaultPanelState(); // panels: shared slot order + defaults. the dsp lands in its own slice (blocked-by-later-chunk)
const bpm = () => beat.model.s.bpm || 120; const key = () => beat.model.s.key || { root: 'a', scale: 'minor' };
const ensureEngine = () => (enginePromise ||= createEngine(ctx).then((e) => { engine = e; e.params(params); return e; }).catch((err) => { errLine.textContent = STATES.error('the sound engine', 'this browser may not support audio worklets.').text; throw err; }));

// ---- 02 play
const canvas = el('canvas', { width: 1200, height: 360, role: 'img', 'aria-label': 'cathedral arches drawn in ink from the sound', 'data-testid': 'choir-graphic', style: 'width:100%;height:auto;aspect-ratio:1200/360;display:block;border:1px solid currentColor' });
const errLine = el('p', { class: 'ik-err', role: 'alert', style: 'min-height:0;margin:0' }), clampLine = el('p', { 'data-testid': 'clamp-msg', 'aria-live': 'polite', style: 'margin:0;min-height:0' });
const rootSel = sel('scale root', NOTE_NAMES, 'root'), scaleSel = sel('scale', ['minor', 'major', 'minor pentatonic', 'major pentatonic', 'dorian'], 'scale');
const freeBtn = H(el('button', { type: 'button', 'aria-pressed': 'true', 'data-testid': 'free', text: 'in key.' }), 'on: every pad is in the key. press again to play any semitone');
const octDn = H(el('button', { type: 'button', 'data-testid': 'oct-down', text: 'oct -' }), 'an octave lower'), octUp = H(el('button', { type: 'button', 'data-testid': 'oct-up', text: 'oct +' }), 'an octave higher'); const octLabel = el('span', { 'data-testid': 'oct', 'aria-live': 'polite' });
const PAD_KEYS = 'asdfghjk'.split(''); const pads = PAD_KEYS.map((k, i) => el('button', { type: 'button', class: 'choir-pad', 'data-testid': `pad-${i}`, 'data-pad': i, style: 'min-height:72px;flex:1 1 20%;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:2px' }));
const padGrid = el('div', { role: 'group', 'aria-label': 'pads', style: 'display:flex;flex-wrap:wrap;gap:6px' }, ...pads);
shell.sections.play.append(canvas, errLine, clampLine, row(lab('root', rootSel), lab('scale', scaleSel), freeBtn), row(octDn, octLabel, octUp), padGrid);
const midiFor = (pad) => padToMidi(pad, { rootPc: NOTE_NAMES.indexOf(rootSel.value), scale: freeMode ? 'chromatic' : scaleSel.value, octave });
const labelPads = () => { pads.forEach((p, i) => { const m = midiFor(i); p.replaceChildren(el('strong', { text: NOTE_NAMES[m % 12] }), document.createTextNode(' '), el('small', { text: `${PAD_KEYS[i]}` })); p.setAttribute('aria-label', `${NOTE_NAMES[m % 12]} ${PAD_KEYS[i]}, pad ${i + 1}, octave ${Math.floor(m / 12) - 1}`); p.dataset.midi = m; }); octLabel.textContent = `octave ${octave}`; };
const syncKey = () => { const k = key(); rootSel.value = k.root; if (scaleSel.querySelector(`[value="${k.scale}"]`)) scaleSel.value = k.scale; labelPads(); };
beat.model.subscribe(syncKey); syncKey();
rootSel.addEventListener('change', labelPads); scaleSel.addEventListener('change', labelPads); octDn.addEventListener('click', () => { octave = Math.max(1, octave - 1); labelPads(); }); octUp.addEventListener('click', () => { octave = Math.min(5, octave + 1); labelPads(); });
freeBtn.addEventListener('click', () => { freeMode = !freeMode; freeBtn.setAttribute('aria-pressed', String(!freeMode)); freeBtn.textContent = freeMode ? 'free.' : 'in key.'; labelPads(); });

const beatNow = () => { const s = beat.position(); return s != null ? (s - beat.model.s.trim.start) * bpm() / 60 : ctx.currentTime * bpm() / 60; };

// ---- live playing + recording (polyphonic: every held pad is a note)
const held = new Map(), open = new Map(); const heldMidis = () => [...held.values()];
function padDown(i) { ensureEngine().then((e) => { if (held.has(i)) return; const m = midiFor(i); held.set(i, m); pads[i].setAttribute('aria-pressed', 'true'); e.on(m);
  const part = params.part === 'auto' ? partFor(m) : params.part, c = clampNote(m, part); clampLine.textContent = c.clamped ? `${NOTE_NAMES[m % 12]} is outside the ${part} range, sung an octave ${c.note > m ? 'up' : 'down'}.` : ''; draw();
  if (rec.state) open.set(i, { start: beatNow(), note: m }); }); }
function padUp(i) { if (!held.has(i)) return; const m = held.get(i); held.delete(i); pads[i].setAttribute('aria-pressed', 'false'); const o = open.get(i);
  if (o) { open.delete(i); if (rec.state) rec.note(o.start, { note: o.note, beats: Math.max(0.05, beatNow() - o.start), velocity: 100 }); } engine?.off(m); draw(); }
pads.forEach((p, i) => { p.addEventListener('pointerdown', (e) => { e.preventDefault(); try { p.setPointerCapture?.(e.pointerId); } catch { /* synthetic or already-released pointer: play anyway */ } padDown(i); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) p.addEventListener(ev, () => padUp(i)); p.addEventListener('contextmenu', (e) => e.preventDefault());
  p.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) padDown(i); }); p.addEventListener('keyup', (e) => { if (e.key === 'Enter') padUp(i); }); });
document.addEventListener('keydown', (e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input,textarea,select')) return; const i = PAD_KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) padDown(i); });
document.addEventListener('keyup', (e) => { const i = PAD_KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) padUp(i); });

// ---- 03 record
const takesEl = el('ol', { 'data-testid': 'takes', 'aria-label': 'takes', style: 'margin:0;padding-left:24px' }), recMsg = el('p', { 'data-testid': 'rec-msg', 'aria-live': 'polite', style: 'margin:0 0 8px' });
shell.sections.record.append(recMsg, takesEl); let timer = 0;
const finish = () => { clearInterval(timer); timer = 0; const s = rec.state; if (s) { for (const [, o] of open) rec.note(o.start, { note: o.note, beats: Math.max(0.05, s.end - o.start), velocity: 100 }); open.clear(); const take = rec.stop({ grid: 0.25 }); recMsg.textContent = `take ${rec.takes.length}: ${take.bars} bar${take.bars > 1 ? 's' : ''}, ${take.notes.length} notes.`; } shell.setRecordState('idle'); renderTakes(); };
function renderTakes() { takesEl.replaceChildren(...rec.takes.map((t, i) => { const b = el('button', { type: 'button', text: 'hear.', 'data-testid': `hear-${i}` }); b.addEventListener('click', () => hear(i)); return el('li', { style: 'margin:4px 0;display:flex;gap:12px;align-items:center' }, el('span', { text: `${t.bars} bar${t.bars > 1 ? 's' : ''}, ${t.notes.length} notes` }), b); })); if (!rec.takes.length) takesEl.replaceChildren(el('li', { class: 'ik-empty', text: STATES.empty('takes').text + '. press record. and play.', style: 'list-style:none;margin-left:-24px' })); }
shell.on('record', ({ armed, bars }) => { if (!armed) { if (rec.state) finish(); else { clearInterval(timer); shell.setRecordState('idle'); } return; } ensureEngine(); const s = rec.arm(beatNow(), bars); recMsg.textContent = `armed. recording ${bars} bar${bars > 1 ? 's' : ''} from the next bar line.`;
  timer = setInterval(() => { const b = beatNow(); if (b >= s.end) finish(); else if (b >= s.start) { if (shell.record.dataset.state !== 'recording') { shell.setRecordState('recording'); recMsg.textContent = 'recording.'; } } }, 15); });
shell.on('undo', () => { rec.undo(); renderTakes(); }); shell.on('redo', () => { rec.redo(); renderTakes(); }); renderTakes();

// ---- 04 presets + engine sound controls (the allowed difference)
const query = el('input', { type: 'search', 'aria-label': 'search presets', 'data-testid': 'preset-search', placeholder: `search ${PRESETS.length} presets`, style: 'min-height:48px;border:1px solid currentColor;background:transparent;padding:0 10px;min-width:200px' });
const list = el('select', { size: 5, 'aria-label': 'presets', 'data-testid': 'preset-list', style: 'width:100%;max-width:360px;border:1px solid currentColor;background:transparent;color:inherit;font-size:16px' });
const pName = el('p', { 'data-testid': 'preset-name', 'aria-live': 'polite', style: 'margin:0' });
const bPrev = H(el('button', { type: 'button', 'data-testid': 'preset-prev', text: '←' }), 'previous preset'), bNext = H(el('button', { type: 'button', 'data-testid': 'preset-next', text: '→' }), 'next preset'), bSur = H(el('button', { type: 'button', 'data-testid': 'preset-surprise', text: 'surprise.' }), 'pick a random preset'), bAb = H(el('button', { type: 'button', 'data-testid': 'preset-ab', text: 'a/b.' }), 'swap between two presets to compare'), bSave = H(el('button', { type: 'button', 'data-testid': 'preset-save', text: 'save.' }), 'download this sound as a preset file');
const SL = [['vowel', 'vowel', 0, 4, false, 'ah, eh, ee, oh, oo: the vowel the section sings'], ['size', 'singers', 1, 8, false, 'how many singers in each note'], ['spread', 'spread', 0, 50, false, 'how far apart the singers are tuned, in cents'], ['vib', 'vibrato', 0, 1, false, 'how much the voices waver'], ['breath', 'breath', 0, 0.5, false, 'air in the voice'], ['bright', 'bright', 0, 1, false, 'dark and round, or open and bright'], ['attack', 'attack', 5, 1500, true, 'how slowly the voices swell in, in ms'], ['release', 'release', 30, 3000, true, 'how long the voices ring out, in ms']];
const toPos = (v, lo, hi, log) => (log ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo)), fromPos = (x, lo, hi, log) => (log ? lo * (hi / lo) ** x : lo + x * (hi - lo));
const sliders = SL.map(([k, name, lo, hi, log, help]) => { const i = el('input', { type: 'range', min: 0, max: 1, step: 0.001, 'aria-label': name, 'data-testid': `p-${k}`, style: 'width:140px;min-height:44px' }); H(i, help); i.addEventListener('input', () => { params[k] = k === 'size' ? Math.round(fromPos(+i.value, lo, hi, log)) : +fromPos(+i.value, lo, hi, log).toFixed(3); apply(); }); return [k, name, lo, hi, log, i]; });
const partSel = sel('part', ['auto', ...PARTS], 'p-part'); partSel.addEventListener('change', () => { params.part = partSel.value; apply(); }); H(partSel, 'auto picks bass, tenor, alto or soprano from the pitch');
shell.sections.presets.append(row(query, bPrev, bNext, bSur, bAb, bSave), row(pName), list, row(lab('part', partSel)), el('div', { style: 'display:flex;flex-wrap:wrap;gap:4px 16px' }, ...sliders.map(([, name, , , , i]) => lab(name, i))));
let lastChunk = ''; function apply() { params = cleanParams(params); engine?.params(params); draw(); if (typeof source !== 'undefined' && source === 'factory') { const c = chunkName(params.part === 'auto' ? 'alto' : params.part, vowelIndex(params.vowel)); if (c !== lastChunk) { lastChunk = c; pushVoice(); } } }
// ---- voice source: formant pad always first; factory chunk (by part + vowel, lazy) or own vocal can sing over it or instead of it. nothing loads until you choose.
const store = new SampleStore({ decode: (b) => ctx.decodeAudioData(b) }); let source = 'pad', over = false, ownBuf = null; const srcMsg = el('p', { 'data-testid': 'voice-msg', 'aria-live': 'polite', style: 'margin:0;min-height:1.2em' });
const srcSel = sel('voice source', ['formant pad', 'factory choir', 'own vocal'], 'voice-source'), overBtn = H(el('button', { type: 'button', 'aria-pressed': 'false', 'data-testid': 'voice-over', text: 'over the pad.' }), 'on: the sampled choir sings over the formant pad. off: instead of it');
async function pushVoice() { const e = await ensureEngine(); if (source === 'pad') { e.sample(null); srcMsg.textContent = 'formant pad.'; return; }
  if (source === 'own') { if (!ownBuf) { e.sample(null); srcMsg.textContent = 'own vocal: choose a recording. the formant pad sings meanwhile.'; return; } e.sample(ownBuf.data, ownBuf.sr, ownBuf.root, over); srcMsg.textContent = `own vocal, rooted on ${NOTE_NAMES[((ownBuf.root % 12) + 12) % 12]}. notes outside one octave of it are held at the limit and the part range folds them in.`; return; }
  const part = params.part === 'auto' ? 'alto' : params.part; srcMsg.textContent = `loading ${chunkName(part, vowelIndex(params.vowel))}. the formant pad sings meanwhile.`; const b = await store.get(part, params.vowel);
  if (!b) { e.sample(null); srcMsg.textContent = 'factory choir not available here yet. the formant pad is singing.'; return; } const m = store.manifest.chunks[chunkName(part, vowelIndex(params.vowel))]; e.sample(b.getChannelData(0).slice(), b.sampleRate, m.rootMidi ?? 60, over); srcMsg.textContent = `factory choir: ${chunkName(part, vowelIndex(params.vowel))}.`; }
srcSel.addEventListener('change', () => { lastChunk = ''; source = ['pad', 'factory', 'own'][srcSel.selectedIndex]; pushVoice(); }); overBtn.addEventListener('click', () => { over = !over; overBtn.setAttribute('aria-pressed', String(over)); pushVoice(); });
const ownIn = el('input', { type: 'file', accept: 'audio/*', 'aria-label': 'own vocal sample', 'data-testid': 'own-file' }); H(ownIn, 'a recording of your voice becomes the choir. held notes are pitched from it');
ownIn.addEventListener('change', async () => { const f = ownIn.files[0]; if (!f) return; try { const a = await ctx.decodeAudioData(await f.arrayBuffer()), d = a.getChannelData(0).slice(0, a.sampleRate * 8), pc = detectPitch(d, a.sampleRate);
  ownBuf = { data: d, sr: a.sampleRate, root: pc ? Math.round(pc.midi) : 60 }; if (!pc) srcMsg.textContent = 'no clear pitch heard, so it is rooted on c4.'; source = 'own'; srcSel.selectedIndex = 2; await pushVoice(); } catch { srcMsg.textContent = STATES.error('that recording', 'it could not be read as audio.').text; } });
function loadPreset(i, push = true) { presetIdx = ((i % PRESETS.length) + PRESETS.length) % PRESETS.length; const p = PRESETS[presetIdx]; params = cleanParams(p.params); if (push) ab.set(p); syncSliders(); pName.textContent = `${presetIdx + 1}/${PRESETS.length} ${p.name}`; list.value = String(presetIdx); apply(); }
// pull the arches: left and right sets the vowel, up and down sets how many singers. same sliders underneath, so it is one path.
function pullParam(k) { const s = sliders.find((z) => z[0] === k), [, , lo, hi, log] = s; return { get: () => toPos(params[k], lo, hi, log), set: (v) => { params[k] = k === 'size' ? Math.round(fromPos(v, lo, hi, log)) : +fromPos(v, lo, hi, log).toFixed(3); syncSliders(); apply(); } }; }
function syncSliders() { for (const [k, , lo, hi, log, i] of sliders) i.value = toPos(params[k], lo, hi, log); partSel.value = params.part; }
pullable(canvas, { x: pullParam('vowel'), y: pullParam('size'), label: 'pull it: left and right sets the vowel, up and down sets how many singers' }); H(canvas, 'pull the arches. left and right sets the vowel, up and down sets how many singers');
function fillList() { const hits = search(PRESETS, query.value); list.replaceChildren(...hits.map((p) => el('option', { value: PRESETS.indexOf(p), text: p.name }))); list.value = String(presetIdx); }
query.addEventListener('input', fillList); list.addEventListener('change', () => loadPreset(+list.value));
bNext.addEventListener('click', () => loadPreset(step(PRESETS.length, presetIdx, 1))); bPrev.addEventListener('click', () => loadPreset(step(PRESETS.length, presetIdx, -1)));
bSur.addEventListener('click', () => loadPreset(PRESETS.indexOf(surprise(PRESETS)))); bAb.addEventListener('click', () => { const p = ab.toggle(); loadPreset(PRESETS.indexOf(p), false); });
bSave.addEventListener('click', () => download(new Blob([serialisePreset({ ...PRESETS[presetIdx], params })], { type: 'application/json' }), `${PRESETS[presetIdx].name.replace(/ /g, '-')}.inkseam-preset.json`));
shell.on('hotkey', (id) => { if (id === 'preset-next') loadPreset(presetIdx + 1); else if (id === 'preset-prev') loadPreset(presetIdx - 1); });
shell.sections.presets.append(row(lab('voice', srcSel), overBtn, ownIn), srcMsg);
const ddPre = presetDropdown(document, { label: 'presets', testid: 'pick-preset', names: () => PRESETS.map((p) => p.name), current: () => presetIdx, choose: (i) => loadPreset(i), help: (n, t) => shell.help.attach(n, t) }); list.insertAdjacentElement('beforebegin', ddPre); new MutationObserver(() => ddPre.refresh()).observe(pName, { childList: true, characterData: true, subtree: true });
fillList(); loadPreset(0);

// ---- 05 export (one shared export path: renderNotes -> fitToBars -> wavBytes, midiBytes, session json, manifest + loss report)
function buildExport(i = rec.takes.length - 1) { const t = rec.takes[i]; if (!t) return null; const b = bpm(), k = key(), bars = t.bars, len = bars * 4;
  const notes = t.notes.map((n) => ({ ...n, beats: Math.min(n.beats, len - n.startBeat) })).filter((n) => n.beats > 0);
  const wav = wavBytes(fitToBars(renderNotes(notes, params, { bpm: b, bars }), { bpm: b, bars }), 44100), midi = midiBytes(notes, { bpm: b, bars });
  const s = newSession({ name: `choir ${b}bpm`, tempo: b, key: { root: k.root, scale: k.scale, confidence: beat.model.s.keyConfidence || 0 }, beat: beat.model.toSession(), tracks: [newTrack({ instrument: 'choir', bars, clips: [newClip({ startBar: 0, bars, notes })], preset: { name: PRESETS[presetIdx].name, params } })] });
  const nm = (ext) => exportName({ instrument: 'choir', bpm: b, root: k.root, scale: k.scale, bars, ext }); const files = [nm('wav'), nm('mid'), nm('json')];
  return { wav, midi, session: serialise(s), manifest: manifest(s, files, ['midi carries notes only: vowel, singers, spread, vibrato, breath and release stay in the wav and session']), names: { wav: files[0], midi: files[1], session: files[2] }, bars, bpm: b, notes }; }
function download(blob, name) { const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const exMsg = el('p', { 'data-testid': 'export-msg', 'aria-live': 'polite', style: 'margin:0 0 8px' });
const mk = (text, help, test, kind) => { const b = H(el('button', { type: 'button', text, 'data-testid': test }), help); b.addEventListener('click', () => { const x = buildExport(); if (!x) { exMsg.textContent = STATES.empty('take').text + '. record one first.'; return; }
  const mime = { wav: 'audio/wav', midi: 'audio/midi', session: 'application/json' }[kind]; download(new Blob([kind === 'session' ? x.session : x[kind]], { type: mime }), x.names[kind]); exMsg.textContent = `${x.names[kind]} saved. ${x.manifest.loss.map((l) => l.what).join('; ')}`; }); return b; };
const wavBtn = mk('wav.', 'the last take as a wav, exactly the take length so it loops on the bar line', 'export-wav', 'wav'), midiBtn = mk('midi.', 'the last take as a midi file, exactly the take length', 'export-midi', 'midi'), sesBtn = mk('session.', 'the last take with tempo, key and sound, as an inkseam session', 'export-session', 'session');
shell.sections.export.append(el('p', { text: 'last take, quick.', style: 'margin:28px 0 0' }), exMsg, row(wavBtn, midiBtn, sesBtn), el('details', {}, el('summary', { text: 'credits.', style: 'min-height:48px;display:flex;align-items:center;cursor:pointer' }), (() => { const d = el('div', { 'data-testid': 'credits' });
  d.innerHTML = creditsHtml([...CREDITS, { item: 'choir. formant voice, presets, arches drawing', source: 'original maths written for inkseam, see docs/source-use/choir.md', licence: 'own' }]);
  d.append(el('p', { 'data-testid': 'credit-string', text: CREDIT_STRING }), el('p', { text: CREDIT_NOTES.join(' ') }), el('p', {}, el('a', { href: 'about/', text: 'about and credits.' }))); return d; })()));
const sheet = mountExportSheet(shell.sections.export, { shell, beat, rec, instrument: 'choir', dsp: new URL('./engine/dsp.mjs', import.meta.url).href, params: () => params, set: (q) => { if (!q) return; const i = PRESETS.findIndex((x) => x.name === q.sound); if (i >= 0) loadPreset(i); params = { ...params, ...q.params }; syncSliders(); apply(); }, sound: () => PRESETS[presetIdx].name, key: () => ({ root: rootSel.value, scale: scaleSel.value }) }); // the one shared export sheet
async function hear(i) { const x = buildExport(i); if (!x) return; await ctx.resume(); const d = fitToBars(renderNotes(x.notes, params, { bpm: x.bpm, bars: x.bars }), { bpm: x.bpm, bars: x.bars }); const b = ctx.createBuffer(1, d.length, 44100); b.copyToChannel(d, 0); const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(); }

// ---- cathedral arches. paper ground, ink hairlines, brick for sounding notes only. geometry from graphic.mjs: the picture is a function of the sound.
function draw() { const g = canvas.getContext('2d'), W = canvas.width, Hh = canvas.height, cs = getComputedStyle(shell.root), brick = cs.getPropertyValue('--brick').trim() || '#8a5240', ink = cs.getPropertyValue('--ink').trim() || '#231a15', ground = cs.getPropertyValue('--paper').trim() || '#e8e2d8';
  const hm = heldMidis(), part = params.part === 'auto' ? (hm.length ? partFor(hm[0]) : 'alto') : params.part, spec = drawingSpec(params, hm, W, Hh, part); const col = (k) => (k === 'brick' ? brick : ink);
  g.clearRect(0, 0, W, Hh); g.fillStyle = ground; g.fillRect(0, 0, W, Hh); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const s of spec.strokes) { g.strokeStyle = col(s.ink); g.lineWidth = s.w; g.beginPath(); s.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  for (const d of spec.drops) { g.fillStyle = col(d.ink); g.beginPath(); g.arc(d.x, d.y, d.r, 0, 6.2832); g.fill(); }
  canvas.dataset.kinds = [...spec.kinds].sort().join(','); canvas.dataset.ribs = String(spec.strokes.filter((s) => s.kind === 'nave ribs').length); canvas.dataset.held = hm.join(','); }
(function loop() { if (engine && (engine.level > 0.005 || held.size)) draw(); requestAnimationFrame(loop); })();
if (location.hostname !== 'localhost' || q.has('pwa')) registerPwa('sw.js');
window.__choir = { sheet, store, shell, beat, rec, panels, PANELS, get params() { return params; }, get presetIdx() { return presetIdx; }, buildExport, midiFor, ensureEngine, PRESETS, get engine() { return engine; }, beatNow, VOWELS };

// playback: build the engine at load (worklet load works on a suspended context) so the first tap only has to resume it. resume itself is done by the shared unlock in the shell.
setTimeout(() => { ensureEngine().catch(() => {}); }, 0);
