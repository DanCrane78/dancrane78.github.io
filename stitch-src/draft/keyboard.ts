/* the phone's keyboard. an iPhone lays it over the page and doesn't tell the layout, so the pad's bottom rows would sit behind it.
   here the page is made exactly as tall as what's left, and while you're on the pad it keeps only what writing needs:
   the top bar with play. and menu., the words, and the row with freestyle. everything comes back when the keyboard goes. */
export function watchKeyboard() {
  const html = document.documentElement, vv = window.visualViewport;
  if (!vv) return;
  let full = 0, wide = 0, on = false;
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
    const up = !!a && full - h > 110;
    if (up) {
      html.style.setProperty("--kb-h", h + "px");
      html.style.setProperty("--kb-top", Math.max(0, Math.round(vv.offsetTop)) + "px");
    }
    html.classList.toggle("kb", up);
    html.classList.toggle("kb-pad", up && !!a!.closest(".app-pad"));
    html.classList.toggle("kb-short", up && h < 250);
    if (up !== on) {
      on = up;
      const pad = a?.closest<HTMLElement>(".app-pad");
      if (up && a && pad) requestAnimationFrame(() => {
        const r = a.getBoundingClientRect(), b = pad.getBoundingClientRect();
        if (r.bottom > b.bottom) pad.scrollTop += r.bottom - b.bottom + 8;
        else if (r.top < b.top) pad.scrollTop -= b.top - r.top + 8;
      });
    }
  };
  const soon = () => { look(); setTimeout(look, 60); setTimeout(look, 350) };
  vv.addEventListener("resize", look);
  vv.addEventListener("scroll", look);
  document.addEventListener("focusin", soon);
  document.addEventListener("focusout", soon);
  // with the keyboard up, a press on these keeps it up: the row can't move from under your thumb between the touch and the tap
  document.addEventListener("mousedown", (e) => {
    if (on && (e.target as HTMLElement).closest?.(".app-write-row button, .app-insert button, .app-header button")) e.preventDefault();
  });
  look();
}
