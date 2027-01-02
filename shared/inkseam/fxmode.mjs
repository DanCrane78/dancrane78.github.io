// one shared on / bypass / off control for every effect and processor, and one bypass all. mounted once by the rack, so every instrument gets the same words, place and behaviour.
// on: processing. bypass: dry sound passes unchanged, settings kept, state kept. off: taken out of the chain, settings kept, no processing.
// (the rack already removes the effect node from the path for both bypass and off, so neither costs cpu or moves the level; the difference is what the player chose and what bypass all restores.)
import { shiftSlot, toggleShift, diffuseSlot, toggleDiffuse, spaceSlot, toggleSpace, onRackChange } from './effects.mjs';
import { tilesSlot, toggleTiles, onTilesChange } from './tiles.mjs'; import { magnetSlot, toggleMagnet, onMagnetChange } from './magnet.mjs';
import { throatSlot, toggleThroat, onThroatChange } from './throat.mjs'; import { placeSlot, togglePlace, onPlaceChange } from './place.mjs'; import { chaosSlot, toggleChaos, onChaosChange } from './chaos.mjs';
import { BUS, BUS_NAMES } from './bus.mjs';
export const FX_MODES = ['on', 'bypass', 'off'];
export const FX = { tiles: [tilesSlot, toggleTiles], magnet: [magnetSlot, toggleMagnet], throat: [throatSlot, toggleThroat], place: [placeSlot, togglePlace], shift: [shiftSlot, toggleShift], diffuse: [diffuseSlot, toggleDiffuse], space: [spaceSlot, toggleSpace], ...Object.fromEntries(BUS_NAMES.map((n) => [n, [BUS[n].slot, BUS[n].toggle]])), chaos: [chaosSlot, toggleChaos] };
export const FX_NAMES = Object.keys(FX);
const chosen = {}; // name -> 'bypass' | 'off' while the effect is not on. an effect that is on has no entry.
let saved = null; const subs = new Set();
export const fxMode = (name) => (!FX[name][0]().bypass ? 'on' : chosen[name] === 'bypass' ? 'bypass' : 'off');
export const fxModes = () => Object.fromEntries(FX_NAMES.map((n) => [n, fxMode(n)]));
const notify = () => subs.forEach((f) => f());
// set one effect's mode. presets never call this and never touch the slot's bypass flag, so a preset change cannot turn an effect back on.
export function setFxMode(name, mode, quiet) { const [slot, toggle] = FX[name]; if (!FX_MODES.includes(mode)) throw new Error(`unknown mode ${mode}`);
  if (mode === 'on') { delete chosen[name]; if (slot().bypass) toggle(); } else { if (!slot().bypass) toggle(); chosen[name] = mode; }
  if (!quiet) notify(); return fxMode(name); }
// bypass all: first call bypasses everything that is on and remembers every effect's mode; the second restores each exactly.
export const bypassAllActive = () => saved !== null;
export function bypassAll() { if (saved) { const s = saved; saved = null; for (const n of FX_NAMES) setFxMode(n, s[n], true); notify(); return false; }
  saved = fxModes(); for (const n of FX_NAMES) if (saved[n] === 'on') setFxMode(n, 'bypass', true); notify(); return true; }
export const onFxMode = (f) => { subs.add(f); return () => subs.delete(f); };
for (const on of [onRackChange, onTilesChange, onMagnetChange, onThroatChange, onPlaceChange, onChaosChange, ...BUS_NAMES.map((n) => BUS[n].onChange)]) on(() => { for (const n of FX_NAMES) if (!FX[n][0]().bypass) delete chosen[n]; Promise.resolve().then(notify); }); // after the panels' own listeners, so the toggle text is ours

export const FX_HELP = { on: 'on. the effect is working on the sound', bypass: 'bypass. the sound passes through untouched and the settings are kept, so you can hear with and without', off: 'off. taken out of the chain and not using any processing. the settings are kept', all: 'bypass all. one tap bypasses every effect on this page, a second tap puts each one back exactly as it was' };
export const FX_STYLE = `.ik-fxmode{display:inline-flex;align-items:stretch}.ik-fxmode button{min-width:48px;padding:0 10px}.ik-fxmode button[aria-checked=true]{border-bottom:2px solid var(--ink)}.ik-fxmode[data-mode=on] button[aria-checked=true]::before{content:"";width:6px;height:6px;background:var(--brick);margin-right:6px;flex:none}.ik-fxmode[data-mode=bypass] button[aria-checked=true]{border-bottom:2px solid var(--brick)}.ik-fxall{margin:0 0 0 auto}`;
const h = (doc, tag, a = {}) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(a)) k === 'text' ? (n.textContent = v) : n.setAttribute(k, v); return n; };
// mount one group after an effect's own toggle button. the three buttons are a radio group (aria-checked), keyboard arrows move between them.
export function mountFxMode(doc, name, toggleBtn, help = (x) => x) { const g = h(doc, 'span', { class: 'ik-fxmode', role: 'radiogroup', 'aria-label': `${name}. mode`, 'data-testid': `${name}-mode`, 'data-mode': 'off' });
  const bs = FX_MODES.map((m) => { const b = h(doc, 'button', { type: 'button', role: 'radio', 'aria-checked': 'false', tabindex: '-1', 'data-testid': `${name}-mode-${m}`, text: m }); help(b, FX_HELP[m]); b.addEventListener('click', () => setFxMode(name, m)); return b; });
  g.append(...bs);
  g.addEventListener('keydown', (e) => { const i = FX_MODES.indexOf(fxMode(name)); let j = i; if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % 3; else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i + 2) % 3; else return; e.preventDefault(); setFxMode(name, FX_MODES[j]); bs[j].focus(); });
  const refresh = () => { const m = fxMode(name); g.dataset.mode = m; FX_MODES.forEach((k, i) => { bs[i].setAttribute('aria-checked', String(k === m)); bs[i].tabIndex = k === m ? 0 : -1; });
    if (toggleBtn) toggleBtn.textContent = `${name}. ${m}`; }; // the older toggle keeps its test id and now says which of the three it is
  onFxMode(refresh); refresh(); toggleBtn.insertAdjacentElement('afterend', g); return g; }
export function mountBypassAll(doc, help = (x) => x) { const b = h(doc, 'button', { type: 'button', class: 'ik-fxall', 'aria-pressed': 'false', 'data-testid': 'bypass-all', text: 'bypass all.' }); help(b, FX_HELP.all);
  const refresh = () => b.setAttribute('aria-pressed', String(bypassAllActive())); b.addEventListener('click', () => bypassAll()); onFxMode(refresh); refresh(); return b; }
