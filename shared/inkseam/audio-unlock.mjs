// shared audio unlock (playback rule: the first tap on anything makes sound, no record, arm, beat import or setup first).
// imported by shell.mjs, so every instrument gets it with no per-instrument code. it wraps AudioContext so every context an instrument
// (or the beat strip) creates is tracked, then resumes all of them synchronously inside real user gestures. ios safari only unlocks
// audio on touchend / click / keydown style gestures, so all of those are listened for, in the capture phase, before any handler can stop them.
// it also asks ios for the "playback" audio session so the ringer switch does not mute web audio, and plays one silent buffer (the classic unlock).
const GESTURES = ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click', 'keydown'];
const listeners = new Set(); const state = { ctxs: [], status: 'idle', error: '', gestures: 0 };
export const audioState = () => ({ status: state.status, error: state.error, gestures: state.gestures, contexts: state.ctxs.map((c) => c.state) });
export const onAudioState = (f) => { listeners.add(f); return () => listeners.delete(f); };
const set = (status, error = '') => { if (state.status === status && state.error === error) return; state.status = status; state.error = error; listeners.forEach((f) => f(audioState())); };
const refresh = () => { if (!state.ctxs.length) return; if (state.ctxs.some((c) => c.state === 'running')) set('on'); else if (state.status === 'on') set('idle'); };
function silent(ctx) { try { const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch { /* unlock is best effort */ } }
export function unlockNow() { // call synchronously from a gesture handler
  state.gestures++;
  try { if (globalThis.navigator?.audioSession) globalThis.navigator.audioSession.type = 'playback'; } catch { /* not ios 17+ */ }
  for (const c of state.ctxs) { if (c.state === 'running') continue; silent(c); let p; try { p = c.resume(); } catch (e) { set('error', String(e?.message || e)); continue; } p?.then?.(refresh, (e) => set('error', String(e?.message || e))); }
  refresh(); if (state.status !== 'on' && state.ctxs.length) set('waiting');
}
export function trackContext(c) { if (state.ctxs.includes(c)) return c; state.ctxs.push(c); c.addEventListener?.('statechange', refresh); if (c.state === 'running') refresh(); return c; }
export function installAudioUnlock(win = globalThis.window) {
  if (!win || win.__ikAudioUnlock) return win?.__ikAudioUnlock; const Orig = win.AudioContext || win.webkitAudioContext;
  if (!Orig) { set('error', 'this browser has no web audio.'); win.__ikAudioUnlock = { audioState, unlockNow, trackContext }; return win.__ikAudioUnlock; }
  const Wrapped = class extends Orig { constructor(...a) { super(...a); trackContext(this); } };
  try { win.AudioContext = Wrapped; if (win.webkitAudioContext) win.webkitAudioContext = Wrapped; } catch { /* read-only: contexts are tracked via trackContext by the shell instead */ }
  for (const g of GESTURES) win.document.addEventListener(g, () => unlockNow(), { capture: true, passive: true });
  win.document.addEventListener('visibilitychange', () => { if (!win.document.hidden) for (const c of state.ctxs) if (c.state === 'suspended' || c.state === 'interrupted') c.resume?.().then?.(refresh, () => {}); });
  win.addEventListener('unhandledrejection', (e) => { const m = String(e.reason?.message || e.reason || ''); if (/worklet|addModule|audio|context|module|load/i.test(m)) set('error', m); });
  win.__ikAudioUnlock = { audioState, unlockNow, trackContext }; return win.__ikAudioUnlock;
}
installAudioUnlock();
// the visible state: a small button in the header. tap it and the sound turns on, even with no pad pressed.
export function mountSoundState(doc, help) {
  const b = doc.createElement('button'); b.type = 'button'; b.className = 'ik-sound'; b.setAttribute('data-testid', 'sound-state'); b.setAttribute('role', 'status');
  const render = (s) => { b.dataset.state = s.status; b.textContent = s.status === 'on' ? 'sound on.' : s.status === 'error' ? 'no sound.' : 'tap for sound.'; b.title = s.error || '';
    b.setAttribute('aria-label', s.status === 'on' ? 'sound is on' : s.status === 'error' ? `sound failed. ${s.error}` : 'sound is off. tap any pad or this button to turn it on'); };
  render(audioState()); onAudioState(render); b.addEventListener('click', () => unlockNow()); help?.(b, 'sound is on when the dot is brick. the first tap on any pad turns it on. no record needed'); return b;
}
export const SOUND_STYLE = `.ik-sound{font:inherit;background:none;color:inherit;border:0;border-bottom:1px solid currentColor;min-height:44px;padding:0 8px;display:inline-flex;align-items:center;gap:8px}.ik-shell .ik-sound{gap:8px;white-space:nowrap}.ik-sound::before{content:"";flex:none;width:6px;height:6px;border:1px solid currentColor;border-radius:0}.ik-sound[data-state=on]::before{background:var(--brick);border-color:var(--brick)}.ik-sound[data-state=error]{border-bottom-color:var(--brick)}`;
