/* a newer version, saved and waiting. a dot on menu. is easy to miss, and then you're on the old one for days.
   so if it's there as you open draft., or come back to it after a while, it's swapped in before you've touched anything.
   never once you've started, never over a sound, a recording or words not saved yet, and never with something in the address to open */
type W = Window & { stitchApp?: { ready?: boolean; reload?: (() => boolean) | null }; stitchBusy?: () => boolean };
export function newerAtOnce() {
  const w = window as W, plain = !location.search && !location.hash;
  let touched = false, since = Date.now(), gone = 0;
  const touch = () => { touched = true };
  for (const e of ["pointerdown", "keydown", "input"]) document.addEventListener(e, touch, { capture: true, passive: true });
  const go = () => {
    if (touched || !plain || document.hidden || Date.now() - since > 8000 || !w.stitchApp?.ready) return;
    if (w.stitchBusy?.() || document.querySelector('.app-play[aria-pressed="true"]') || [...document.querySelectorAll("audio")].some((a) => !a.paused)) return;
    touched = true;
    w.stitchApp.reload?.();
  };
  window.addEventListener("stitch-new", () => setTimeout(go, 0));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return void (gone = Date.now());
    // back after five minutes, on the words, and they're saved: as good as opening it
    if (Date.now() - gone < 3e5 || !/^saved\.$/.test(document.querySelector(".app-saved")?.textContent?.trim() ?? "") || document.querySelector(".app-nav [aria-current]")?.textContent !== "write.") return;
    touched = false;
    since = Date.now();
    go();
  });
  go();
}
