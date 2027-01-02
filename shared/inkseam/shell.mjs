// suite shell (PAR-02, PAR-13). one implementation for every instrument: header, wordmark, instrument switcher, suite home,
// numbered ruled sections, help line, and the dock with the sticky record bar. instruments only fill the section bodies.
// allowed differences: tear passes { inverse: true } for the ink ground. nothing else changes.
import { HOTKEYS, dropdown, match, attachHelp, isMac } from './hotkeys.mjs';
import { mountSoundState, SOUND_STYLE } from './audio-unlock.mjs'; import { ariaLabel } from './platform.mjs'; import { mountRack, RACK_STYLE } from './rack.mjs'; import { PLAYBAR_STYLE, mountPlayBar } from './playbar.mjs';
export const SHELL_CONTRACT = { sections: ['beat.', 'play.', 'record.', 'presets.', 'export.'], breakpoints: { phone: 600, tablet: 1024 }, dock: { stickyOnPhone: true, stickyEverywhere: true, labels: ['record.'] }, bars: [1, 2, 4] };
// working labels. every built instrument is listed and linked; nothing is struck through. (timber's user-facing name is split wood; the id and route stay timber.)
export const INSTRUMENTS = [
  { id: 'patchwork', label: 'patchwork.', href: '/patchwork/', live: true },
  { id: 'paper', label: 'paper.', href: '/paper/', live: true },
  { id: 'tear', label: 'tear.', href: '/tear/', live: true },
  { id: 'choir', label: 'choir.', href: '/choir/', live: true },
  { id: 'timber', label: 'split wood.', href: '/timber/', live: true },
  { id: 'forest', label: 'forest.', href: '/forest/', live: true },
  { id: 'thread', label: 'thread.', href: '/thread/', live: true },
  { id: 'steps', label: 'steps.', href: '/steps/', live: true },
  { id: 'turbulence', label: 'turbulence.', href: '/turbulence/', live: true },
  { id: 'stone', label: 'stone.', href: '/stone/', live: true },
  { id: 'hollow', label: 'hollow.', href: '/hollow/', live: true },
  { id: 'scissors', label: 'scissors.', href: '/scissors/', live: true },
];
export const layoutFor = (width) => (width < SHELL_CONTRACT.breakpoints.phone ? 'phone' : width < SHELL_CONTRACT.breakpoints.tablet ? 'tablet' : 'laptop');

export const STYLE = `@font-face{font-family:Jost;src:url(${new URL('./fonts/jost.woff2', import.meta.url).href}) format('woff2');font-weight:100 900;font-display:swap}
.ik-shell{--paper:#e8e2d8;--ink:#231a15;--brick:#8a5240;background:var(--paper);color:var(--ink);font:400 16px/1.45 Jost,"Helvetica Neue",Arial,sans-serif;min-height:100vh;display:flex;flex-direction:column;letter-spacing:.01em}
.ik-shell[data-theme=ink]{--paper:#231a15;--ink:#e8e2d8;--brick:#c98a72}
.ik-shell *{box-sizing:border-box;border-radius:0;accent-color:var(--ink)}
.ik-shell a,.ik-shell button,.ik-shell select,.ik-shell input{font:inherit;color:inherit}
.ik-head{display:flex;flex-wrap:wrap;align-items:center;gap:0 24px;padding:0 20px;border-bottom:1px solid var(--ink)}
.ik-mark{font-weight:500;text-decoration:none;min-height:48px;display:inline-flex;align-items:center}
.ik-switch{display:flex;flex-wrap:wrap;gap:0 4px;margin-left:auto}
.ik-switch a,.ik-switch span{min-height:48px;min-width:48px;padding:0 10px;display:inline-flex;align-items:center;text-decoration:none}
.ik-switch a[aria-current=page]{border-bottom:2px solid var(--brick)}
.ik-switch span[aria-disabled=true]{text-decoration:line-through;text-decoration-thickness:1px}
.ik-main{flex:1;width:100%;max-width:1200px;margin:0 auto;padding:0 20px 24px}
.ik-sec{border-bottom:1px solid var(--ink);padding:14px 0 20px;display:block}
.ik-sec>h2{font-size:16px;font-weight:500;margin:0 0 12px;display:flex;gap:12px;align-items:baseline}
.ik-num{font-weight:400;min-width:2ch}
.ik-dock{position:sticky;bottom:0;z-index:5;background:var(--paper);border-top:1px solid var(--ink);display:flex;flex-wrap:wrap;align-items:center;gap:0 8px;padding:6px 20px calc(6px + env(safe-area-inset-bottom))}
.ik-help{flex:1 0 100%;min-height:22px;font-size:14px;order:-1}
.ik-shell select,.ik-shell input{min-height:48px;min-width:48px}
.ik-btn,.ik-shell button{min-height:48px;min-width:48px;padding:0 16px;background:transparent;border:1px solid var(--ink);cursor:pointer}
.ik-shell button[aria-pressed=true],.ik-shell button[aria-checked=true]{background:var(--ink);color:var(--paper)}
.ik-rec{min-width:120px;min-height:56px;font-weight:500}
.ik-rec[data-state=armed]{border:2px solid var(--brick);color:var(--brick);background:transparent}
.ik-rec[data-state=armed]::before{content:"\\25CF  "}
.ik-rec[data-state=recording]{background:var(--brick);border-color:var(--brick);color:var(--paper)}
.ik-bars{display:inline-flex}
.ik-bars button{margin-left:-1px}
.ik-shell :focus-visible{outline:2px solid var(--brick);outline-offset:2px}
.ik-keys-list{position:fixed;inset:auto 20px 88px auto;background:var(--paper);border:1px solid var(--ink);padding:12px 16px;z-index:9;max-width:calc(100vw - 40px)}
.ik-keys-list dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:4px 16px}.ik-keys-list dt{font-weight:500}.ik-keys-list dd{margin:0}
.ik-empty,.ik-err{margin:8px 0}.ik-err{border-left:2px solid var(--brick);padding-left:10px}
@media (min-width:1024px){.ik-sec{display:grid;grid-template-columns:132px 1fr;gap:0 24px}.ik-sec>h2{margin:0}
/* a laptop is wide and not tall: the beat sits in three lines so the drawing and the pads are on the first screen. */
.ik-beat{display:flex;flex-wrap:wrap;align-items:center;gap:2px 32px}.ik-beat>div,.ik-beat>p{margin:0!important}.ik-beat>canvas{flex:1 1 420px;width:0!important;min-width:0;height:56px!important}.ik-beat>[data-testid=beat-status]{flex:0 1 auto}
.ik-dock{flex-wrap:nowrap}.ik-dock .ik-help{order:9;flex:1 1 0;min-width:0;text-align:right;padding-left:24px}}
@media (prefers-reduced-motion:no-preference){.ik-shell button{transition:background-color 80ms linear,color 80ms linear}}
/* D1: pullable controls. a range is a hairline thread with a square pull tab, not a plain slider. same hand for every instrument. */
.ik-shell input[type=range]{-webkit-appearance:none;appearance:none;background:transparent;height:48px;padding:0;margin:0;cursor:grab;touch-action:pan-y}
.ik-shell input[type=range]:active{cursor:grabbing}
.ik-shell input[type=range]::-webkit-slider-runnable-track{height:1px;background:var(--ink)}
.ik-shell input[type=range]::-moz-range-track{height:1px;background:var(--ink)}
.ik-shell input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:28px;margin-top:-14px;background:var(--paper);border:1px solid var(--ink);border-radius:0;box-shadow:none}
.ik-shell input[type=range]::-moz-range-thumb{width:12px;height:26px;background:var(--paper);border:1px solid var(--ink);border-radius:0}
.ik-shell input[type=range]:active::-webkit-slider-thumb{background:var(--ink)}
.ik-shell input[type=range]:active::-moz-range-thumb{background:var(--ink)}
.ik-shell input[type=range]:focus-visible::-webkit-slider-thumb{border-color:var(--brick);outline:2px solid var(--brick);outline-offset:2px}
.ik-shell input[type=range]:focus-visible{outline:none}
.ik-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
/* D1 fix: three colours only. hairlines, no boxes, no paper blocks. brick = small marks for active / armed / recording. native controls restyled. */
.ik-shell{color-scheme:light}.ik-shell[data-theme=ink]{color-scheme:dark}
.ik-btn,.ik-shell button{display:inline-flex;align-items:center;justify-content:center;gap:0;border:0;border-bottom:1px solid var(--ink);background:transparent;color:var(--ink);padding:0 12px;text-transform:none}
.ik-shell button:hover{border-bottom-color:var(--brick)}
.ik-shell button[aria-pressed=true],.ik-shell button[aria-checked=true]{background:transparent;color:var(--ink)}
.ik-shell button[aria-pressed=true]::before,.ik-shell button[aria-checked=true]::before{content:"";width:6px;height:6px;background:var(--brick);margin-right:8px;flex:none}
.ik-shell button[data-pad],.ik-shell button[data-testid^=pad-],.ik-shell button.tear-pad{border:1px solid var(--ink);border-bottom-width:1px}
.ik-shell button[data-pad][aria-pressed=true],.ik-shell button[data-testid^=pad-][aria-pressed=true],.ik-shell button.tear-pad[aria-pressed=true]{border-bottom:3px solid var(--brick)}
.ik-shell button[data-pad][aria-pressed=true]::before,.ik-shell button[data-testid^=pad-][aria-pressed=true]::before,.ik-shell button.tear-pad[aria-pressed=true]::before{display:none}
.ik-bars button{margin-left:0}
.ik-rec{border-bottom:1px solid var(--ink)}
.ik-rec[data-state=armed]{border:0;border-bottom:2px solid var(--brick);color:var(--ink);background:transparent}
.ik-rec[data-state=armed]::before{content:"\\25CF";color:var(--brick);margin-right:8px;width:auto;height:auto;background:none}
.ik-rec[data-state=recording]{background:transparent;border:0;border-bottom:3px solid var(--brick);color:var(--ink)}
.ik-rec[data-state=recording]::before{content:"\\25CF";color:var(--brick);margin-right:8px;width:auto;height:auto;background:none}
.ik-shell select,.ik-shell input:not([type=range]):not([type=file]):not([type=checkbox]):not([type=radio]){-webkit-appearance:none;appearance:none;background:transparent;color:var(--ink);border:0;border-bottom:1px solid var(--ink);padding:0 6px}
.ik-shell select[size]{min-height:0;padding:4px 0}
.ik-shell input::placeholder{color:var(--ink);opacity:.6}
.ik-shell option{background:var(--paper)!important;color:var(--ink)!important}
.ik-shell select[size] option{padding:3px 6px}
.ik-shell select[size] option:checked{background:var(--paper) linear-gradient(var(--paper),var(--paper))!important;color:var(--brick)!important;font-weight:500}
.ik-shell select[size] option:checked::before{content:"\\25AA  "}
.ik-shell input[type=file]{border:0;background:transparent;color:var(--ink);font-size:14px;min-height:48px;padding:0}
.ik-shell input[type=file]::file-selector-button{font:inherit;color:var(--ink);background:transparent;border:0;border-bottom:1px solid var(--ink);border-radius:0;padding:0 12px;min-height:48px;margin-right:10px;cursor:pointer;text-transform:lowercase}
.ik-shell summary{color:var(--ink)}
.ik-rack{border-top:1px solid var(--ink)}.ik-rack>div{padding:2px 20px 6px!important;border-top:0!important;border-bottom:1px solid var(--ink)}
.ik-rack canvas{max-height:44px!important;border-top:0!important;margin-top:4px}
.ik-rack p{font-size:14px}
/* the preset list stands under its button, not beside it. on a phone the instruments are one line that slides, so the page starts where the playing does. */
.ik-shell [data-testid=preset-list]{display:block;margin-top:8px}
@media (max-width:599px){.ik-head{padding-right:0;gap:0 12px}.ik-head>button:last-of-type{margin-right:16px}.ik-switch{order:3;flex:1 0 100%;margin:0;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.ik-switch::-webkit-scrollbar{display:none}.ik-switch a,.ik-switch span{flex:none;scroll-snap-align:center}.ik-head>.ik-mark{margin-right:auto}.ik-dock{padding-left:12px;padding-right:12px;gap:0 2px}.ik-shell .ik-dock button{padding:0 6px;min-width:44px}.ik-shell .ik-dock .ik-rec{min-width:76px}}
.ik-surface{touch-action:none;cursor:grab}.ik-surface:active{cursor:grabbing}
`;
export function ensureStyle(doc = document) { if (!doc.getElementById('ik-style')) { const s = doc.createElement('style'); s.id = 'ik-style'; s.textContent = STYLE + RACK_STYLE + SOUND_STYLE + PLAYBAR_STYLE; doc.head.appendChild(s); } }
export function el(tag, attrs = {}, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v === false || v == null) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids); return e; }

// mountShell(root, { instrument, inverse, home, instruments, mac, onHelp }) -> shell api. never call twice on one root.
export function mountShell(root, opts = {}) {
  const { instrument = 'paper', inverse = false, home = globalThis.navigator?.standalone || globalThis.matchMedia?.('(display-mode: standalone)').matches ? '/patchwork/' : '/', instruments = INSTRUMENTS, mac = isMac() } = opts; const doc = root.ownerDocument;
  ensureStyle(doc); const listeners = {}; const on = (n, f) => ((listeners[n] ||= []).push(f), () => { listeners[n] = listeners[n].filter((x) => x !== f); }); const emit = (n, d) => (listeners[n] || []).forEach((f) => f(d));
  const shell = el('div', { class: 'ik-shell', 'data-instrument': instrument, 'data-theme': inverse ? 'ink' : 'paper' });
  const help = el('div', { class: 'ik-help', id: 'ik-help-desc', role: 'status', 'aria-live': 'polite', 'data-testid': 'help-line' });
  const showHelp = (t) => { help.textContent = t; }; const hideHelp = () => { help.textContent = ''; };
  const helped = (node, text) => { attachHelp(node, text, { show: showHelp, hide: hideHelp }); return node; };
  const nav = el('nav', { class: 'ik-switch', 'aria-label': 'instruments' });
  for (const i of instruments) nav.append(i.id === instrument ? el('a', { href: i.href, 'aria-current': 'page', text: i.label }) : i.live ? el('a', { href: i.href, text: i.label }) : el('span', { 'aria-disabled': 'true', title: 'not built yet', text: i.label }));
  const keysBtn = helped(el('button', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'ik-keys', text: 'keys.', 'data-testid': 'keys-button' }), 'show the keyboard shortcuts');
  const soundBtn = mountSoundState(doc, helped); const head = el('header', { class: 'ik-head' }, el('a', { class: 'ik-mark', href: home, text: 'inkseam.' }), nav, soundBtn, keysBtn);
  const main = el('main', { class: 'ik-main', id: 'ik-main' }); const sections = {};
  SHELL_CONTRACT.sections.forEach((name, i) => { const id = name.replace('.', ''); const body = el('div', { class: 'ik-body', id: `ik-${id}-body` });
    const sec = el('section', { class: 'ik-sec', id: `ik-${id}`, 'aria-labelledby': `ik-${id}-h`, 'data-section': id }, el('h2', { id: `ik-${id}-h` }, el('span', { class: 'ik-num', text: String(i + 1).padStart(2, '0') }), el('span', { text: name })), body);
    main.append(sec); sections[id] = body; });
  const rec = helped(el('button', { type: 'button', class: 'ik-rec', 'data-state': 'idle', 'data-testid': 'record', ...ariaLabel('record', 'record the next bar') , text: 'record.' }), HOTKEYS.find((h) => h.id === 'record').help);
  const barBtns = SHELL_CONTRACT.bars.map((b) => helped(el('button', { type: 'button', role: 'radio', 'aria-checked': b === 1 ? 'true' : 'false', 'data-bars': b, text: `${b} bar${b > 1 ? 's' : ''}` }), `record ${b} bar${b > 1 ? 's' : ''}`));
  const bars = el('div', { class: 'ik-bars', role: 'radiogroup', 'aria-label': 'take length' }, ...barBtns); let take = 1;
  const undo = helped(el('button', { type: 'button', 'data-testid': 'undo', text: 'undo.' }), HOTKEYS.find((h) => h.id === 'undo').help);
  const redo = helped(el('button', { type: 'button', 'data-testid': 'redo', text: 'redo.' }), HOTKEYS.find((h) => h.id === 'redo').help);
  const dock = el('div', { class: 'ik-dock', role: 'toolbar', 'aria-label': 'record dock', 'data-testid': 'dock' }, help, rec, bars, undo, redo);
  root.append(shell); const rack = mountRack({ doc, help: helped }); shell.append(head, main, rack.el, dock); // effects rack: one mount for every instrument. shift. hotkey is handled below.

  const setBars = (b) => { take = b; barBtns.forEach((x) => x.setAttribute('aria-checked', String(+x.dataset.bars === b))); emit('bars', b); };
  barBtns.forEach((x) => x.addEventListener('click', () => setBars(+x.dataset.bars)));
  const setRecordState = (s) => { rec.dataset.state = s; rec.setAttribute('aria-pressed', String(s !== 'idle')); rec.textContent = s === 'idle' ? 'record.' : s === 'armed' ? 'armed.' : 'recording.'; };
  setRecordState('idle');
  const doRecord = () => { const next = rec.dataset.state === 'idle' ? 'armed' : 'idle'; setRecordState(next); emit('record', { armed: next === 'armed', bars: take }); };
  rec.addEventListener('click', doRecord); undo.addEventListener('click', () => emit('undo')); redo.addEventListener('click', () => emit('redo'));
  let list = null; const toggleKeys = (open = !list) => { if (!open && list) { list.remove(); list = null; } else if (open && !list) {
    list = el('div', { class: 'ik-keys-list', id: 'ik-keys', role: 'dialog', 'aria-label': 'keyboard shortcuts', 'data-testid': 'keys-list' }, el('dl', {}, ...dropdown(mac).flatMap((d) => [el('dt', { text: d.label }), el('dd', { text: d.help })]))); shell.append(list); }
    keysBtn.setAttribute('aria-expanded', String(!!list)); };
  keysBtn.addEventListener('click', () => toggleKeys());
  const onKey = (e) => { if (e.target?.closest?.('input,textarea,select,[contenteditable]')) return; for (const h of HOTKEYS) if (match(e, h.keys)) { e.preventDefault();
    if (h.id === 'help') toggleKeys(); else if (h.id === 'record') doRecord(); else if (h.id === 'undo') emit('undo'); else if (h.id === 'redo') emit('redo'); else if (h.id === 'shift') rack.toggle(); else if (h.id === 'diffuse') rack.toggleDiffuse(); else if (h.id === 'space') rack.toggleSpace(); else if (h.id === 'chaos') rack.toggleChaos(); else if (['bloom', 'pocket', 'peel', 'unmix'].includes(h.id)) rack.toggleBus(h.id); else if (h.id === 'tiles') rack.toggleTiles(); else if (h.id === 'magnet') rack.toggleMagnet(); else if (h.id === 'throat') rack.toggleThroat(); else if (h.id === 'place') rack.togglePlace(); emit('hotkey', h.id); return; } };
  doc.addEventListener('keydown', onKey);
  const view = doc.defaultView; const playbar = mountPlayBar({ shell, playBody: sections.play, dock, view}); const mq = () => { shell.dataset.layout = layoutFor(view.innerWidth); }; mq(); view.addEventListener('resize', mq); { const here = nav.querySelector('[aria-current]'); if (here) nav.scrollLeft = here.offsetLeft - nav.offsetLeft - 20; }
  return { root: shell, sections, dock, record: rec, help: { show: showHelp, hide: hideHelp, attach: helped }, rack, on, emit, setRecordState, setBars, get bars() { return take; },
    get layout() { return shell.dataset.layout; }, destroy() { playbar.destroy(); doc.removeEventListener('keydown', onKey); view.removeEventListener('resize', mq); shell.remove(); } };
}
