// shared preset dropdown (one implementation for every instrument, effect and utility panel).
// a button opens a scrolling list of every preset. choosing calls choose(i): the caller passes the same loader the arrows and search use.
// ink family only: paper/ink/brick, square corners, hairlines. brick marks the current item. 48px rows. closes on choose, outside tap, escape.
let uid = 0;
export const DROPDOWN_STYLE = `.ik-dd{position:relative;display:inline-block;max-width:100%}.ik-dd>button{min-height:48px;min-width:160px;max-width:100%;padding:0 12px;border:1px solid currentColor;border-radius:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ik-dd>ul{position:absolute;z-index:20;left:0;top:100%;margin:0;padding:0;list-style:none;min-width:100%;max-width:min(92vw,360px);max-height:min(50vh,320px);overflow-y:auto;overscroll-behavior:contain;background:var(--paper,#e8e2d8);color:var(--ink,#231a15);border:1px solid var(--ink,#231a15);border-radius:0;box-sizing:border-box}.ik-dd>ul[hidden]{display:none}.ik-dd li{min-height:48px;display:flex;align-items:center;padding:0 12px;border-bottom:1px solid var(--ink,#231a15);border-left:4px solid transparent;cursor:pointer;box-sizing:border-box}.ik-dd li:last-child{border-bottom:0}.ik-dd li[aria-selected="true"]{border-left-color:var(--brick,#8a5240);font-weight:600}.ik-dd li.ik-dd-focus{outline:2px solid var(--brick,#8a5240);outline-offset:-2px}`;
export function presetDropdown(doc, { label = 'presets', testid = 'preset-dropdown', names, current, choose, help }) {
  const id = `ikdd${++uid}`; const root = doc.createElement('div'); root.className = 'ik-dd'; root.dataset.testid = `${testid}`;
  if (!doc.getElementById('ik-dd-style')) { const s = doc.createElement('style'); s.id = 'ik-dd-style'; s.textContent = DROPDOWN_STYLE; doc.head.append(s); }
  const btn = doc.createElement('button'); btn.type = 'button'; btn.dataset.testid = `${testid}-button`; btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', id);
  const ul = doc.createElement('ul'); ul.id = id; ul.setAttribute('role', 'listbox'); ul.setAttribute('aria-label', `${label} list`); ul.tabIndex = -1; ul.hidden = true; ul.dataset.testid = `${testid}-list`;
  root.append(btn, ul); let focus = 0, open = false;
  const label_ = () => { const c = current(), n = names(); btn.textContent = `${label}. ${c >= 0 && n[c] !== undefined ? n[c] : 'your own'} ▾`.toLowerCase(); btn.setAttribute('aria-label', `${label}: choose from ${n.length}`); };
  const paint = () => { const n = names(), c = current(); ul.replaceChildren(...n.map((nm, i) => { const li = doc.createElement('li'); li.setAttribute('role', 'option'); li.id = `${id}-${i}`; li.dataset.index = i; li.textContent = nm; li.setAttribute('aria-selected', String(i === c)); return li; })); };
  const mark = () => { [...ul.children].forEach((li, i) => li.classList.toggle('ik-dd-focus', i === focus)); const li = ul.children[focus]; if (li) { ul.setAttribute('aria-activedescendant', li.id); if (li.scrollIntoView) li.scrollIntoView({ block: 'nearest' }); } };
  const close = (ret = true) => { if (!open) return; open = false; ul.hidden = true; btn.setAttribute('aria-expanded', 'false'); doc.removeEventListener('pointerdown', outside, true); if (ret) btn.focus(); };
  const outside = (e) => { if (!root.contains(e.target)) close(false); };
  const show = () => { paint(); const c = current(); focus = c >= 0 ? c : 0; open = true; ul.hidden = false; btn.setAttribute('aria-expanded', 'true'); doc.addEventListener('pointerdown', outside, true); mark(); ul.focus(); };
  const pick = (i) => { close(); choose(i); label_(); };
  btn.addEventListener('click', () => (open ? close() : show()));
  btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); if (!open) show(); } });
  ul.addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) pick(+li.dataset.index); });
  ul.addEventListener('keydown', (e) => { const n = ul.children.length; e.stopPropagation();
    if (e.key === 'ArrowDown') { e.preventDefault(); focus = Math.min(n - 1, focus + 1); mark(); } else if (e.key === 'ArrowUp') { e.preventDefault(); focus = Math.max(0, focus - 1); mark(); }
    else if (e.key === 'Home') { e.preventDefault(); focus = 0; mark(); } else if (e.key === 'End') { e.preventDefault(); focus = n - 1; mark(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(focus); } else if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') close(false); });
  label_(); if (help) help(btn, 'open the whole list of sounds and pick one. same as the arrows and search.');
  root.refresh = label_; return root;
}
