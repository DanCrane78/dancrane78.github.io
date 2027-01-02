// phone play bar, one implementation for every instrument. on phone widths the group that holds the pads (chords, keys, notes, strings, drums: whatever the instrument plays with)
// is fixed to the bottom of the screen, above the record dock, so it stays playable while presets and effects scroll. the dock stays fully usable under it,
// the safe area is respected, and the page gets bottom padding so the last controls are never covered. desktop and tablet layouts are untouched.
export const PLAYBAR_PHONE = 600;
export const PLAYBAR_STYLE = `@media (max-width:${PLAYBAR_PHONE}px){
.ik-shell[data-playbar=on] [data-playbar-group]{position:fixed;left:0;right:0;bottom:var(--ik-dock-h,72px);z-index:4;background:var(--paper);border-top:1px solid var(--ink);padding:6px max(12px,env(safe-area-inset-left)) 6px max(12px,env(safe-area-inset-right));margin:0;gap:4px;max-height:34vh;overflow:hidden}
.ik-shell[data-playbar=on] [data-playbar-group] button{min-height:48px!important;flex:1 1 22%!important;min-width:48px}
.ik-shell[data-playbar=on] .ik-help{height:2.9em;min-height:2.9em;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2}
.ik-shell[data-playbar=on] .ik-rack{margin-bottom:calc(var(--ik-bar-h,0px) + 8px)}
}`;
// finds the pad group inside the play section (the parent of the [data-pad] buttons, or of chord/pad test ids) and keeps two css variables: dock height and bar height.
export function mountPlayBar({ shell, playBody, dock, view }) { const doc = shell.ownerDocument; let group = null, ro = null;
  const find = () => { const b = playBody.querySelector('button[data-pad],button[data-testid^="pad-"],button[data-testid^="chord-"],button[data-testid^="key-"]'); const g = b && b.closest('[role=group]'); return g && playBody.contains(g) ? g : b ? b.parentElement : null; };
  const measure = () => { const phone = view.innerWidth <= PLAYBAR_PHONE; shell.dataset.playbar = phone && group ? 'on' : 'off';
    shell.style.setProperty('--ik-dock-h', `${Math.ceil(dock.getBoundingClientRect().height)}px`);
    shell.style.setProperty('--ik-bar-h', phone && group ? `${Math.ceil(group.getBoundingClientRect().height)}px` : '0px'); };
  const attach = () => { const g = find(); if (g && g !== group) { group?.removeAttribute('data-playbar-group'); group = g; g.setAttribute('data-playbar-group', ''); ro?.disconnect(); if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(measure); ro.observe(g); ro.observe(dock); } } measure(); };
  const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(attach) : null; mo?.observe(playBody, { childList: true, subtree: true });
  view.addEventListener('resize', measure); attach();
  return { measure, get group() { return group; }, destroy() { mo?.disconnect(); ro?.disconnect(); view.removeEventListener('resize', measure); } }; }
