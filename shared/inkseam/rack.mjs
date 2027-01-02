// shared rack: web audio routing + the panel the shell mounts. every instrument's output goes through rackInput(ctx) instead of ctx.destination,
// so shift. (and later diffuse, space, chaos) behave the same in every instrument. with the rack off there is no effect node in the path (true bypass).
import { EFFECT_SLOTS, SHIFT_PRESETS, SHIFT_RANGE, shiftParams, shiftRoute, shiftSlot, setShift, toggleShift, onRackChange, applySnapshot, parseShiftPreset, shiftDrawing } from './effects.mjs';
const ctxs = new Map(); const FADE = 0.03;
export function rackInput(ctx) { let r = ctxs.get(ctx); if (r) return r.input;
  const input = ctx.createGain(), by = ctx.createGain(); input.connect(by); by.connect(ctx.destination); r = { input, by, fx: null, fxG: null, mode: 'bypass', loading: null, frames: 0, ctx }; ctxs.set(ctx, r);
  onRackChange(() => sync(r)); sync(r); return input; }
const load = (r) => (r.loading ||= r.ctx.audioWorklet.addModule(new URL('./effects-worklet.js', import.meta.url)).then(() => {
  r.fx = new AudioWorkletNode(r.ctx, 'ik-shift', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' }); r.fx.port.onmessage = ({ data }) => { r.frames = data.frames; };
  r.fxG = r.ctx.createGain(); r.fxG.gain.value = 0; r.fx.connect(r.fxG); r.fxG.connect(r.ctx.destination); }).catch((e) => { r.error = String(e); r.loading = null; }));
async function sync(r) { const want = shiftRoute(); if (r.fx) r.fx.port.postMessage({ t: 'params', p: shiftParams() }); if (want === r.mode) return;
  const t = r.ctx.currentTime;
  if (want === 'process') { r.mode = 'process'; await load(r); if (!r.fx || r.mode !== 'process') return; r.fx.port.postMessage({ t: 'params', p: shiftParams() }); if (!r.linked) { r.input.connect(r.fx); r.linked = true; }
    r.by.gain.cancelScheduledValues(t); r.by.gain.setTargetAtTime(0, t, FADE / 3); r.fxG.gain.cancelScheduledValues(t); r.fxG.gain.setTargetAtTime(1, t, FADE / 3); }
  else { r.mode = 'bypass'; if (!r.fx) return; r.by.gain.cancelScheduledValues(t); r.by.gain.setTargetAtTime(1, t, FADE / 3); r.fxG.gain.cancelScheduledValues(t); r.fxG.gain.setTargetAtTime(0, t, FADE / 3);
    setTimeout(() => { if (r.mode === 'bypass' && r.linked) { try { r.input.disconnect(r.fx); } catch {} r.linked = false; } }, 400); } } // after the fade the effect node is out of the path
export const rackStatus = () => [...ctxs.values()].map((r) => ({ mode: r.mode, inPath: !!r.linked, frames: r.frames, error: r.error || null }));
if (typeof window !== 'undefined') window.__inkRack = { status: rackStatus, slot: shiftSlot };

// ---- the panel. shell.mjs mounts it once for every instrument: same labels, help, hotkey and defaults everywhere.
const h = (doc, tag, a = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(a)) k === 'text' ? (n.textContent = v) : n.setAttribute(k, v); n.append(...kids); return n; };
export const RACK_HELP = { toggle: 'switch shift. on or off. off means the sound never touches the effect', hz: 'how far every frequency moves, in hz. plus goes up, minus goes down', mix: 'how much shifted sound is blended with the original', guard: 'below this the sound is left alone, so kick and sub stay solid', preset: 'pick a starting point, then move anything', save: 'save these settings as a file', open: 'open a saved shift. file' };
export function mountRack({ doc, help }) { const S = EFFECT_SLOTS.shift; let idx = -1, name = 'untitled';
  const det = h(doc, 'details', { class: 'ik-rack', 'data-testid': 'rack', 'aria-label': 'effects' }); const sum = h(doc, 'summary', { text: 'effects.', 'data-testid': 'rack-summary' });
  const btn = help(h(doc, 'button', { type: 'button', 'aria-pressed': 'false', 'data-testid': 'shift-toggle', text: 'shift. off' }), RACK_HELP.toggle);
  const slider = (id, label, [lo, hi], step, tip) => { const i = h(doc, 'input', { type: 'range', min: lo, max: hi, step, 'aria-label': label, 'data-testid': `shift-${id}`, style: 'width:160px' }); help(i, tip); return i; };
  const hz = slider('hz', 'shift in hz', SHIFT_RANGE.hz, 1, RACK_HELP.hz), mix = slider('mix', 'shift mix', SHIFT_RANGE.mix, 0.01, RACK_HELP.mix), guard = slider('guard', 'low end guard in hz', SHIFT_RANGE.guard, 1, RACK_HELP.guard);
  const read = h(doc, 'output', { 'data-testid': 'shift-read', 'aria-live': 'off' }); const lab = (t, n) => h(doc, 'label', { style: 'display:flex;gap:8px;align-items:center' }, h(doc, 'span', { text: t }), n);
  const sel = help(h(doc, 'select', { 'aria-label': 'shift presets', 'data-testid': 'shift-preset' }, h(doc, 'option', { value: '-1', text: 'your own' }), ...SHIFT_PRESETS.map((p, i) => h(doc, 'option', { value: i, text: p.name }))), RACK_HELP.preset);
  const save = help(h(doc, 'button', { type: 'button', 'data-testid': 'shift-save', text: 'save.' }), RACK_HELP.save); const file = help(h(doc, 'input', { type: 'file', accept: 'application/json,.json', 'aria-label': 'open a shift preset', 'data-testid': 'shift-open' }), RACK_HELP.open);
  const canvas = h(doc, 'canvas', { width: 900, height: 120, role: 'img', 'aria-label': 'two combs of lines: the original partials in ink, and the same partials moved by the shift in hz', 'data-testid': 'shift-drawing', style: 'width:100%;height:auto;max-height:120px;display:block;border-top:1px solid currentColor' });
  const row = (...k) => h(doc, 'div', { style: 'display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin:8px 0' }, ...k);
  det.append(sum, h(doc, 'div', { style: 'padding:8px 20px 12px' }, h(doc, 'p', { text: S.label, style: 'margin:0;font-weight:500' }), row(btn, sel, save, file), row(lab('shift', hz), lab('mix', mix), lab('guard', guard), read), canvas));
  const css = (v, f) => getComputedStyle(det.closest('.ik-shell') || det).getPropertyValue(v).trim() || f;
  function draw() { const s = shiftSlot(), d = shiftDrawing({ hz: s.hz, mix: s.mix, guard: s.guard, on: !s.bypass }), c = canvas.getContext('2d'), W = canvas.width, Hh = canvas.height, px = (f) => 20 + (f / d.span) * (W - 40);
    c.fillStyle = css('--paper', '#e8e2d8'); c.fillRect(0, 0, W, Hh); const ink = css('--ink', '#231a15'), brick = css('--brick', '#8a5240'); c.lineCap = 'butt';
    c.strokeStyle = ink; c.globalAlpha = 0.25; c.lineWidth = 1; c.beginPath(); c.moveTo(px(d.guard), 6); c.lineTo(px(d.guard), Hh - 6); c.stroke();
    for (const l of d.lines) { const a = Math.min(1, 0.25 + l.weight); c.globalAlpha = a; c.strokeStyle = ink; c.lineWidth = 1; c.beginPath(); c.moveTo(px(l.f), Hh * 0.5 - 8 - 36 * l.weight); c.lineTo(px(l.f), Hh * 0.5 - 8); c.stroke();
      if (d.on && l.moved) { c.globalAlpha = a * d.mix; c.strokeStyle = brick; c.beginPath(); c.moveTo(px(l.shifted), Hh * 0.5 + 8); c.lineTo(px(l.shifted), Hh * 0.5 + 8 + 36 * l.weight); c.stroke(); c.globalAlpha = 0.18 * d.mix; c.strokeStyle = ink; c.beginPath(); c.moveTo(px(l.f), Hh * 0.5 - 6); c.lineTo(px(l.shifted), Hh * 0.5 + 6); c.stroke(); } }
    c.globalAlpha = 1; canvas.dataset.on = String(d.on); canvas.dataset.hz = String(s.hz); canvas.dataset.moved = String(d.on ? d.lines.filter((l) => l.moved).length : 0); }
  function ui() { const s = shiftSlot(); btn.setAttribute('aria-pressed', String(!s.bypass)); btn.textContent = s.bypass ? 'shift. off' : 'shift. on'; if (+hz.value !== s.hz) hz.value = s.hz; if (+mix.value !== s.mix) mix.value = s.mix; if (+guard.value !== s.guard) guard.value = s.guard;
    read.textContent = `${s.hz > 0 ? '+' : ''}${Math.round(s.hz)} hz, mix ${Math.round(s.mix * 100)}, guard ${Math.round(s.guard)}`; det.dataset.on = String(!s.bypass); draw(); }
  const own = () => { idx = -1; sel.value = '-1'; };
  btn.addEventListener('click', () => toggleShift()); hz.addEventListener('input', () => { setShift({ hz: +hz.value }); own(); }); mix.addEventListener('input', () => { setShift({ mix: +mix.value }); own(); }); guard.addEventListener('input', () => { setShift({ guard: +guard.value }); own(); });
  sel.addEventListener('change', () => { idx = +sel.value; if (idx >= 0) { const p = SHIFT_PRESETS[idx]; name = p.name; setShift({ hz: p.hz, mix: p.mix, guard: p.guard }); } });
  save.addEventListener('click', () => { const s = shiftSlot(), blob = new Blob([JSON.stringify({ shiftPreset: 1, name: idx >= 0 ? SHIFT_PRESETS[idx].name : name, tags: [], hz: s.hz, mix: s.mix, guard: s.guard }, null, 1)], { type: 'application/json' }), a = h(doc, 'a', { href: URL.createObjectURL(blob), download: `shift_${s.hz}hz.json` }); doc.body.append(a); a.click(); a.remove(); });
  file.addEventListener('change', async () => { const f = file.files?.[0]; if (!f) return; try { const p = parseShiftPreset(await f.text()); name = p.name; own(); setShift({ hz: p.hz, mix: p.mix, guard: p.guard }); det.removeAttribute('data-error'); } catch { det.setAttribute('data-error', 'true'); read.textContent = 'that file is not a shift. preset.'; } });
  onRackChange(ui); ui(); return { el: det, toggle: () => toggleShift(), draw, applySnapshot };
}
export const RACK_STYLE = `.ik-rack{border-top:1px solid var(--ink)}.ik-rack>summary{min-height:48px;display:flex;align-items:center;padding:0 20px;cursor:pointer;font-weight:500;list-style:none}.ik-rack>summary::-webkit-details-marker{display:none}.ik-rack>summary::after{content:"+";margin-left:auto}.ik-rack[open]>summary::after{content:"-"}.ik-rack[data-on=true]>summary{border-left:3px solid var(--brick)}.ik-rack[data-error=true] output{border-left:2px solid var(--brick);padding-left:8px}`;
