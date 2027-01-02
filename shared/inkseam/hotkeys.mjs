// shared hotkeys + help (PAR-10). one table, so the dropdown, the handler and the hover text cannot disagree.
export const HOTKEYS = [
  { id: 'play', keys: 'space', help: 'play or stop the beat' },
  { id: 'record', keys: 'r', help: 'record the next bar' },
  { id: 'undo', keys: 'mod+z', help: 'undo the last take' },
  { id: 'redo', keys: 'mod+shift+z', help: 'redo' },
  { id: 'loop', keys: 'l', help: 'loop the beat' },
  { id: 'preset-next', keys: 'arrowright', help: 'next preset' },
  { id: 'preset-prev', keys: 'arrowleft', help: 'previous preset' },
  { id: 'export', keys: 'mod+e', help: 'open the export sheet' },
  { id: 'shift', keys: 'x', help: 'switch shift. on or off' },
  { id: 'diffuse', keys: 'c', help: 'switch diffuse. on or off' },
  { id: 'space', keys: 'v', help: 'switch space. on or off' },
  { id: 'chaos', keys: 'b', help: 'switch chaos. on or off' },
  { id: 'tiles', keys: 't', help: 'switch tiles. on or off' },
  { id: 'magnet', keys: 'm', help: 'switch magnet. on or off' },
  { id: 'throat', keys: 'y', help: 'switch throat. on or off' },
  { id: 'place', keys: 'p', help: 'switch place. on or off' },
  { id: 'bloom', keys: 'o', help: 'switch bloom. on or off' },
  { id: 'pocket', keys: 'u', help: 'switch pocket. on or off' },
  { id: 'peel', keys: 'i', help: 'switch peel. on or off' },
  { id: 'unmix', keys: 'n', help: 'switch unmix. on or off' },
  { id: 'help', keys: '?', help: 'show these keys' },
];
export const isMac = (nav = globalThis.navigator) => /mac|iphone|ipad/i.test(nav?.platform || nav?.userAgent || '');
const CAPS = { mod: ['ctrl', '⌘'], shift: ['shift', '⇧'], arrowright: ['→', '→'], arrowleft: ['←', '←'], space: ['space', 'space'] };
export const label = (keys, mac) => keys.split('+').map((k) => (CAPS[k] ? CAPS[k][mac ? 1 : 0] : k)).join(mac ? '' : '+');
export function match(e, keys) { const p = keys.split('+'), key = p[p.length - 1], mod = p.includes('mod'), sh = p.includes('shift');
  const k = e.key === ' ' ? 'space' : e.key.toLowerCase(); const shOk = /^[a-z0-9]$|^space$|^arrow/.test(key) ? e.shiftKey === sh : true; // symbols like ? need shift to type, so shift is not part of their match
  return k === key && (e.metaKey || e.ctrlKey) === mod && shOk; }
export const dropdown = (mac = isMac()) => HOTKEYS.map((h) => ({ id: h.id, label: label(h.keys, mac), help: h.help }));
// hover, keyboard focus and press-and-hold (touch) all show the same text via this attribute set.
export const helpAttrs = (text) => ({ title: text, 'aria-description': text, 'data-help': text });
export function attachHelp(el, text, { holdMs = 500, show = () => {}, hide = () => {} } = {}) {
  Object.entries(helpAttrs(text)).forEach(([k, v]) => el.setAttribute(k, v)); let t;
  el.addEventListener('mouseenter', () => show(text, el)); el.addEventListener('focus', () => show(text, el)); el.addEventListener('mouseleave', hide); el.addEventListener('blur', hide);
  el.addEventListener('touchstart', () => { t = setTimeout(() => show(text, el), holdMs); }, { passive: true }); el.addEventListener('touchend', () => { clearTimeout(t); hide(); });
}
