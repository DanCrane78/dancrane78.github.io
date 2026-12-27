/* the phone's keyboard. an iPhone lays it over the page and doesn't tell the layout, so the pad's bottom rows would sit behind it.
   here the page is made exactly as tall as what's left, and while you're on the pad it keeps only
   the words and one thin line under them. everything comes back when the keyboard goes, and the line you're on stays put both ways. */
/* how much of what's round a line to keep in view with it: two lines before, one after, or what there's room for */
export const around = (pad: HTMLElement, el: HTMLElement) => {
  const room = Math.max(0, pad.clientHeight - el.offsetHeight), one = parseFloat(getComputedStyle(el).minHeight) || 44;
  const above = Math.min(one * 2, room);
  return [above, Math.min(one, room - above)] as const;
};
export function watchKeyboard() {
  const html = document.documentElement, vv = window.visualViewport;
  if (!vv) return;
  let full = 0, wide = 0, on = false, line: HTMLElement | null = null;
  const typing = () => {
    const a = document.activeElement as HTMLElement | null;
    return a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && !/^(range|checkbox|radio|button|color|file)$/.test((a as HTMLInputElement).type))) ? a : null;
  };
  const look = () => {
    // pinched in to read something: leave the page alone
    if (vv.scale > 1.05) return;
    if (Math.abs(window.innerWidth - wide) > 1) { wide = window.innerWidth; full = 0 }
    const a = typing(), h = Math.round(vv.height);
    if (!a || h > full) full = Math.max(h, a ? full : window.innerHeight);
    const up = !!a && full - h > 110, writing = up && !!a!.closest(".app-pad, .app-rhyme"), was = html.classList.contains("kb-pad");
    if (writing && a!.closest(".app-pad")) line = a;
    const held = writing !== was && line?.isConnected ? line : null, from = held?.getBoundingClientRect().top ?? 0;
    if (up) {
      html.style.setProperty("--kb-h", h + "px");
      html.style.setProperty("--kb-top", Math.max(0, Math.round(vv.offsetTop)) + "px");
    }
    html.classList.toggle("kb", up);
    html.classList.toggle("kb-pad", writing);
    html.classList.toggle("kb-short", up && h < 250);
    on = up;
    const pad = held?.closest<HTMLElement>(".app-pad");
    if (!held || !pad) return;
    pad.scrollTop += held.getBoundingClientRect().top - from;
    if (writing) requestAnimationFrame(() => {
      const r = held.getBoundingClientRect(), b = pad.getBoundingClientRect();
      const [above, below] = around(pad, held);
      if (r.top - above < b.top) pad.scrollTop -= b.top - r.top + above;
      else if (r.bottom + below > b.bottom) pad.scrollTop += r.bottom + below - b.bottom;
    });
  };
  const soon = () => { look(); setTimeout(look, 60); setTimeout(look, 350) };
  vv.addEventListener("resize", look);
  vv.addEventListener("scroll", look);
  document.addEventListener("focusin", soon);
  // from one line to the next the keyboard never goes, so nothing should flicker back
  document.addEventListener("focusout", (e) => { if (!(e.relatedTarget as HTMLElement | null)?.closest?.(".app-pad")) soon() });
  // with the keyboard up, a press on these keeps it up: the row can't move from under your thumb between the touch and the tap
  document.addEventListener("mousedown", (e) => {
    if (on && (e.target as HTMLElement).closest?.(".app-typing button, .app-rhyme button, .app-write-row button, .app-insert button, .app-header button")) e.preventDefault();
  });
  look();
}
