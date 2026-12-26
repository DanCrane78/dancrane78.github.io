/* say a button instead of tapping it. off until you turn it on, every time, and it waits while you freestyle or record.
   it only ever presses a button that is on the screen and called exactly what you said. */
import { useEffect, useRef, useState } from "react";
import { EARS_OFF, canHear, hearsHere, lang, maker } from "./takes";

const NUM: Record<string, string> = { one: "1", two: "2", three: "3", four: "4", eight: "8", sixteen: "16", plus: "+", add: "+" };
const plain = (s: string) => s.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}+ ]/gu, " ").replace(/\+/g, " + ").split(/\s+/).filter(Boolean).map((w) => NUM[w] ?? w).join(" ");
const bare = (s: string) => s.replace(/\+ /g, "").trim();
/* what a button may be called: the words on it, the first of them, or the start of its spoken name */
const names = (e: HTMLElement) => {
  const seen = (e.innerText || "").trim(), label = e.getAttribute("aria-label") ?? "";
  return new Set([seen, seen.split(/[.\n]/)[0] ?? "", label, label.split(/[.,]/)[0] ?? ""].map(plain).filter(Boolean));
};
const scroller = (e: HTMLElement | null) => {
  while (e && !(e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement;
  return e;
};
const reach = (e: HTMLElement) => {
  if (!e.checkVisibility({ visibilityProperty: true }) || e.closest("[inert]")) return false;
  let r = e.getBoundingClientRect();
  // only the list you would scroll yourself. scrollIntoView also moves things that are meant to stay put
  const box = scroller(e.parentElement), was = box?.scrollTop ?? 0, v = box?.getBoundingClientRect();
  if (box && v && (r.top < v.top || r.bottom > v.bottom)) {
    box.scrollTop += r.top + r.height / 2 - (v.top + v.height / 2);
    r = e.getBoundingClientRect();
  }
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  if (hit && e.contains(hit)) return true;
  if (box) box.scrollTop = was;
  return false;
};
/* returns what to tell you */
export function press(said: string): string {
  const want = plain(said), short = want.replace(/^(tap|press|click|open|go to|show) (?=.)/, "");
  if (!want) return "";
  const scroll = /^scroll (down|up)$/.exec(want);
  if (scroll) {
    // whatever scrolls under the middle of the screen
    let box: HTMLElement | null = null;
    for (const y of [0.5, 0.35, 0.65]) {
      box = scroller(document.elementFromPoint(window.innerWidth / 2, window.innerHeight * y) as HTMLElement | null);
      if (box) break;
    }
    if (!box) return "nothing here scrolls.";
    box.scrollBy({ top: (scroll[1] === "down" ? 0.8 : -0.8) * box.clientHeight });
    return `scrolled ${scroll[1]}.`;
  }
  const every = [...document.querySelectorAll<HTMLElement>("button:not([disabled]), summary")].map((e) => ({ e, n: names(e) }));
  const by = (f: (n: string) => boolean) => every.filter((x) => [...x.n].some(f) && reach(x.e)).map((x) => x.e);
  let hits = by((n) => n === want);
  if (!hits.length) hits = by((n) => n === short);
  if (!hits.length) hits = by((n) => bare(n) === bare(short) && bare(n) !== "");
  // the five tabs win over a button of the same name
  const tab = hits.find((e) => e.closest(".app-nav"));
  if (tab) hits = [tab];
  if (!hits.length) return `heard "${said.trim()}". no button here says that.`;
  if (hits.length > 1) return `${hits.length} buttons here say "${said.trim()}". tap the one you mean.`;
  // browsers only open the file picker for a finger
  let file = false;
  const stop = (ev: Event) => {
    const t = ev.target as HTMLElement;
    if (t instanceof HTMLInputElement && t.type === "file") {
      ev.preventDefault();
      file = true;
    }
  };
  document.addEventListener("click", stop, true);
  (hits[0] as HTMLElement).click();
  document.removeEventListener("click", stop, true);
  return file ? "that opens your files, so the browser needs a tap for it." : `"${said.trim()}". done.`;
}

export function useSay(busy: boolean) {
  const [on, setOn] = useState(false), [say, setSay] = useState(""), [here, setHere] = useState(false);
  const live = on && !busy;
  const off = useRef(() => setOn(false));
  useEffect(() => {
    if (!live) return;
    const M = maker();
    if (!M) return;
    let up = true, rec: InstanceType<typeof M> | null = null, starts: number[] = [], again = 0;
    const quit = (why: string) => { up = false; setSay(why); off.current(); };
    const go = (here: boolean) => {
      if (!up) return;
      let done = 0;
      const r = (rec = new M());
      r.continuous = true; r.interimResults = false; r.maxAlternatives = 1; r.lang = lang();
      if (here) r.processLocally = true;
      r.onresult = (e) => {
        for (; done < e.results.length && up; done++) {
          const x = e.results[done];
          if (!x?.isFinal) break;
          const said = x[0]?.transcript ?? "";
          if (/^stop listening$/.test(plain(said))) return quit("stopped listening.");
          const out = press(said);
          if (out) setSay(out);
        }
      };
      r.onerror = (e) => { if (up && EARS_OFF[e.error]) quit(EARS_OFF[e.error] as string); };
      r.onend = () => {
        if (!up) return;
        // it stops by itself after a pause
        starts = [...starts.filter((t) => Date.now() - t < 4000), Date.now()];
        if (starts.length > 6) return quit("the browser keeps stopping listening.");
        again = window.setTimeout(() => go(here), 150);
      };
      try { r.start(); } catch { quit("the browser wouldn't start listening."); }
    };
    // asked only once you have turned it on
    void hearsHere().then((x) => { if (up) { setHere(x); go(x); } });
    const hide = () => { if (document.visibilityState === "hidden") quit("stopped listening because the page was left."); };
    document.addEventListener("visibilitychange", hide);
    return () => {
      up = false;
      clearTimeout(again);
      document.removeEventListener("visibilitychange", hide);
      try { rec?.abort(); } catch { /* already stopped */ }
    };
  }, [live]);
  return { on, live, say, here, set: (x: boolean) => { setSay(""); setOn(x); } };
}
export type Say = ReturnType<typeof useSay>;

/* on every tab while it is on, so it is never listening without showing it */
export function SayBar({ s }: { s: Say }) {
  if (!s.on) return null;
  return (
    <div className="app-say mx-auto flex w-full app-inner max-w-3xl items-center gap-3 px-3 sm:px-4">
      <p aria-live="polite" className="min-w-0 flex-1 truncate text-sm">{s.live ? s.say || "listening. say a button." : "waiting while your mic is busy."}</p>
      <button type="button" className="min-h-11 shrink-0 text-sm underline underline-offset-4" onClick={() => s.set(false)}>stop listening.</button>
    </div>
  );
}
export function SaySettings({ s, button }: { s: Say; button: (on: boolean) => string }) {
  return (
    <div className="app-say-settings">
      <h2 className="mb-2 text-base">voice control.</h2>
      {canHear() ? (
        <>
          <button type="button" aria-pressed={s.on} className={`${button(s.on)} min-h-11`} onClick={() => s.set(!s.on)}>say a button {s.on ? "on." : "off."}</button>
          <p className="mt-2 text-sm text-[var(--dim)]">say the words on any button to press it, or "scroll down". it's off each time you open draft., and it waits while you freestyle or record. {s.here ? "your browser listens on this device." : "some browsers send what they hear to apple or google to do it."}</p>
          {!s.on && s.say && <p role="status" className="mt-1 text-sm">{s.say}</p>}
        </>
      ) : (
        <p className="text-sm text-[var(--dim)]">this browser can't listen for buttons. the voice control built into your phone or computer works here: every button is called what it says.</p>
      )}
    </div>
  );
}
