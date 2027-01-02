// pull.mjs: one shared "pull the drawing" control for every instrument. drag on the canvas (mouse, touch or arrow keys) and two macros move.
// the instrument only says which two params x and y drive; the gesture, help, keyboard and aria live here once.
// pullable(canvas, { x:{set,get}, y:{set,get}, label }) -> { dispose }. set(n) and get() use 0..1; y is 0 at the bottom, 1 at the top.
export function pullable(canvas, { x, y, label, onPull = () => {} }) {
  canvas.tabIndex = 0; canvas.style.touchAction = 'none'; canvas.style.cursor = 'grab'; canvas.setAttribute('data-pullable', 'true');
  canvas.setAttribute('aria-label', `${canvas.getAttribute('aria-label') || 'drawing'}. ${label}`);
  const clamp = (v) => Math.min(1, Math.max(0, v)); let down = false;
  const at = (e) => { const r = canvas.getBoundingClientRect(); x.set(clamp((e.clientX - r.left) / r.width)); y.set(clamp(1 - (e.clientY - r.top) / r.height)); onPull(); };
  canvas.addEventListener('pointerdown', (e) => { down = true; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } canvas.style.cursor = 'grabbing'; at(e); });
  canvas.addEventListener('pointermove', (e) => { if (down) at(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, () => { down = false; canvas.style.cursor = 'grab'; });
  canvas.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return; e.preventDefault(); const s = e.shiftKey ? 0.1 : 0.02; x.set(clamp(x.get() + d[0] * s)); y.set(clamp(y.get() + d[1] * s)); onPull(); });
}
