/* how draft. looks: paper to begin with, a dark studio, or colours of your own, and how big the words are. kept on this device.
   whatever you pick, the words stay readable: a colour too close to the background is moved until it isn't. */
import type { CSSProperties } from "react";

export type Look = { theme: "paper" | "studio" | "own"; bg: string; text: string; mark: string; size: 0 | 1 | 2; just: boolean; picked?: boolean };
const KEY = "draft-look";
const PAPER = "#e8e2d8", INK = "#231a15", BRICK = "#8a5240";
export const PLAIN: Look = { theme: "paper", bg: PAPER, text: INK, mark: BRICK, size: 0, just: false };
const isHex = (x: unknown): x is string => typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x);

export function readLook(): Look {
  try {
    const o = JSON.parse(window.localStorage.getItem(KEY) || "null") as Partial<Look> | null, night = window.localStorage.getItem("draft-night") === "on";
    if (!o || typeof o !== "object") return night ? { ...PLAIN, theme: "studio" } : PLAIN;
    // it opened on studio from 27 to 30 dec 2026, and wrote that down for everyone. studio stays only where it was picked: said so, night turned on in the page before, or gone back to from colours of your own
    const picked = night || o.picked === true || (isHex(o.bg) && o.bg !== PAPER) || (isHex(o.text) && o.text !== INK) || (isHex(o.mark) && o.mark !== BRICK);
    return {
      theme: o.theme === "own" ? "own" : o.theme === "studio" && picked ? "studio" : "paper",
      picked,
      bg: isHex(o.bg) ? o.bg : PAPER,
      text: isHex(o.text) ? o.text : INK,
      mark: isHex(o.mark) ? o.mark : BRICK,
      size: o.size === 1 || o.size === 2 ? o.size : 0,
      just: o.just === true,
    };
  } catch {
    return PLAIN;
  }
}
export function keepLook(l: Look) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(l));
  } catch {
    /* it still works for this visit */
  }
}

/* ---------- colours that can be read ---------- */
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const hex = (c: number[]) => "#" + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, k: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v * k + (y[i] as number) * (1 - k))); };
const lum = (h: string) => { const [r, g, b] = rgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/* the same colour, moved towards black or white only as far as it takes to read on every one of these */
function readable(c: string, on: string[], need = 4.6): string {
  const worst = (x: string) => Math.min(...on.map((b) => contrast(x, b)));
  if (worst(c) >= need) return c;
  const to = worst("#ffffff") > worst("#000000") ? "#ffffff" : "#000000";
  for (let k = 0.95; k > 0; k -= 0.05) { const x = mix(c, to, k); if (worst(x) >= need) return x; }
  return to;
}
export type Colours = { bg: string; text: string; dim: string; line: string; mark: string; markText: string; onMark: string; dark: boolean; moved: boolean };
export function coloursOf(l: Look): Colours {
  if (l.theme === "paper") return { bg: PAPER, text: INK, dim: mix(INK, PAPER, 0.68), line: mix(INK, PAPER, 0.2), mark: BRICK, markText: BRICK, onMark: PAPER, dark: false, moved: false };
  // plain brick on ink is too dark to read at night, so brick words lift towards paper. brick fills stay brick
  if (l.theme === "studio") return { bg: INK, text: PAPER, dim: mix(PAPER, INK, 0.62), line: mix(PAPER, INK, 0.24), mark: BRICK, markText: mix(BRICK, PAPER, 0.45), onMark: PAPER, dark: true, moved: false };
  const { bg, mark } = l, text = readable(l.text, [bg], 7 > Math.max(contrast(bg, "#ffffff"), contrast(bg, "#000000")) ? 4.6 : 7);
  // a line that is playing or picked sits on a wash of the marker colour, so the words have to read on that too
  const wash = mix(mark, bg, 0.22), dim = readable(mix(text, bg, 0.68), [bg, mix(text, bg, 0.07)]), markText = readable(mark, [bg, wash]);
  const onMark = [bg, text, "#ffffff", "#000000"].find((c) => contrast(c, mark) >= 4.5) ?? "#000000";
  return { bg, text, dim, line: mix(text, bg, 0.24), mark, markText, onMark, dark: lum(bg) < 0.18, moved: text !== l.text };
}

const SIZES = [1, 1.25, 1.5] as const, PAD = [1, 1.2, 1.4] as const; // the words on the pad start big, so they grow by less
const TYPE: [string, number, number][] = [["xs", 12, 16], ["sm", 14, 20], ["base", 16, 24], ["lg", 18, 28], ["xl", 20, 28], ["2xl", 24, 32], ["3xl", 30, 36]];
export function rootStyleOf(l: Look): CSSProperties {
  const c = coloursOf(l), k = SIZES[l.size], out: Record<string, string> = {
    "--bg": c.bg, "--surface": c.bg, "--text": c.text, "--dim": c.dim, "--border": c.line, "--brick": c.mark, "--accent": c.mark, "--brick-text": c.markText, "--on-accent": c.onMark, "--pad-k": String(PAD[l.size]),
  };
  if (l.size) for (const [n, s, h] of TYPE) { out[`--text-${n}`] = `${Math.round(s * k)}px`; out[`--text-${n}--line-height`] = `${Math.round(h * k)}px`; }
  return out as CSSProperties;
}
/* the page round the app, the slim bar at the top, and the phone's own bar */
export function dress(l: Look) {
  const c = coloursOf(l), r = document.documentElement, s = r.style;
  for (const [k, v] of Object.entries({ "--paper": c.bg, "--ss-bg": c.bg, "--ss-ink": c.text, "--ss-dim": c.dim, "--ss-line": c.line, "--ss-mark": c.markText })) l.theme === "paper" ? s.removeProperty(k) : s.setProperty(k, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", c.bg);
}

const THEMES: [Look["theme"], string, string][] = [["paper", "paper.", "light. the usual one."], ["studio", "studio.", "dark, for night."], ["own", "your own.", "three colours."]];
const NAMES = ["normal.", "large.", "largest."] as const;
export function LookSettings({ look, set, button }: { look: Look; set: (l: Look) => void; button: (on: boolean) => string }) {
  const c = coloursOf(look);
  return (
    <div className="app-look">
      <h2 className="mb-2 text-base">look.</h2>
      <div role="group" aria-label="colours" className="flex flex-wrap gap-2">
        {THEMES.map(([k, n, w]) => <button key={k} type="button" aria-pressed={look.theme === k} title={w} className={`${button(look.theme === k)} min-h-11`} onClick={() => set({ ...look, theme: k, picked: true })}>{n}</button>)}
      </div>
      {look.theme === "own" && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          {([["bg", "page."], ["text", "words."], ["mark", "marker."]] as const).map(([k, n]) => (
            <label key={k} className="flex min-h-11 items-center gap-2 text-sm">
              <input type="color" value={look[k]} onChange={(e) => set({ ...look, [k]: e.target.value.toLowerCase() })} className="h-11 w-14 border border-[var(--text)] bg-transparent p-1" />
              {n}
            </label>
          ))}
          <button type="button" className={`${button(false)} min-h-11`} onClick={() => set({ ...look, bg: PAPER, text: INK, mark: BRICK })}>start these again.</button>
          {c.moved && <p aria-live="polite" className="basis-full text-sm text-[var(--dim)]">those two are too close to read, so the words are shown a bit {lum(c.text) > lum(look.text) ? "lighter" : "darker"}.</p>}
        </div>
      )}
      <div role="group" aria-label="text size" className="mt-2 flex flex-wrap items-center gap-2">
        <span aria-hidden="true" className="text-sm text-[var(--dim)]">text.</span>
        {NAMES.map((n, i) => <button key={n} type="button" aria-pressed={look.size === i} aria-label={`${n} text`} className={`${button(look.size === i)} min-h-11`} onClick={() => set({ ...look, size: i as Look["size"] })}>{n}</button>)}
      </div>
    </div>
  );
}
