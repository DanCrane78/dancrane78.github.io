// one shared way to play a rack drawing by hand: drag across it and the two main macros move (across = x macro, up = y macro), arrow keys nudge.
// it drives the panel's own range inputs and fires their own input event, so presets, the session, the readout and the drawing all follow exactly as if the slider had moved.
// the drawing is the instrument: the sliders stay underneath for precision and for screen readers.
export const PLAY_MAP = {
  shift: ['shift-hz', 'shift-mix'], diffuse: ['diffuse-macro', 'diffuse-mix'], space: ['space-size', 'space-decay'], chaos: ['chaos-rate', 'chaos-depth'],
  tiles: ['tiles-punch', 'tiles-weight'], magnet: ['magnet-memory', 'magnet-warmth'], throat: ['throat-vowel', 'throat-body'],
};
const setRange = (el, f) => { const lo = +el.min, hi = +el.max, st = +el.step || 0.01; let v = lo + Math.min(1, Math.max(0, f)) * (hi - lo); v = Math.round(v / st) * st; v = Math.min(hi, Math.max(lo, +v.toFixed(6))); if (+el.value === v) return; el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); };
const frac = (el) => (+el.max === +el.min ? 0 : (+el.value - +el.min) / (+el.max - +el.min));
export function makePlayable(canvas, xEl, yEl, { name = 'drawing', tap } = {}) {
  if (!canvas || !xEl || !yEl || canvas.dataset.playable) return false;
  canvas.dataset.playable = 'true'; canvas.tabIndex = 0; canvas.style.touchAction = 'none'; canvas.style.cursor = 'crosshair'; canvas.removeAttribute('role'); canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', `${canvas.getAttribute('aria-label') || name}. drag to play. across and up move the two main controls, or use the arrow keys`);
  let down = false;
  const move = (e) => { const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return; setRange(xEl, (e.clientX - r.left) / r.width); setRange(yEl, 1 - (e.clientY - r.top) / r.height); };
  canvas.addEventListener('pointerdown', (e) => { down = true; canvas.dataset.held = 'true'; try { canvas.setPointerCapture(e.pointerId); } catch {} move(e); if (tap) tap(); });
  canvas.addEventListener('pointermove', (e) => { if (down) move(e); });
  const up = () => { down = false; delete canvas.dataset.held; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('keydown', (e) => { const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return; e.preventDefault(); if (d[0]) setRange(xEl, frac(xEl) + d[0] * 0.05); if (d[1]) setRange(yEl, frac(yEl) + d[1] * 0.05); });
  return true;
}
// mount every rack drawing in one pass (place already has its own drag for the source dot).
export function mountDrawingPlay(root) {
  const got = []; for (const [n, [x, y]] of Object.entries(PLAY_MAP)) { const c = root.querySelector(`[data-testid="${n}-drawing"]`); if (makePlayable(c, root.querySelector(`[data-testid="${x}"]`), root.querySelector(`[data-testid="${y}"]`), { name: n })) got.push(n); }
  return got;
}
