// look guide — colours, type, lettering, rules, voice. part of the look
// section in pack, with the logo. applies live to the sheet and the pack.

import { useEffect, useId, useState, type ReactNode } from "react";
import {
  appFontUrl,
  copyText,
  crazyDef,
  downloadBlob,
  downloadText,
  embeddedGoogleFontCss,
  eraDef,
  fontStack,
  googleFontUrl,
  safeColour,
  safeFontName,
  slugify,
  type Guide,
  type SheetData,
} from "./press";
import { EraPreview } from "./style";
import { effectiveLogo, logoColourway, logoStyleLabel, logoSvg } from "./logo-core";

const PRESETS: { name: string; guide: Partial<Guide> }[] = [
  {
    name: "paper, ink and brick.",
    guide: { paper: "#e8e2d8", ink: "#231a15", accent: "#8a5240", font: "Jost", fontSource: "google", lowercase: true, fullStops: true, margin: 7 },
  },
  {
    name: "black on white.",
    guide: { paper: "#ffffff", ink: "#111111", accent: "#111111", font: "Archivo", fontSource: "google", lowercase: false, fullStops: false, margin: 6 },
  },
  {
    name: "night.",
    guide: { paper: "#17130f", ink: "#e8e2d8", accent: "#c47b5a", font: "Jost", fontSource: "google", lowercase: true, fullStops: true, margin: 7 },
  },
  {
    name: "poster red.",
    guide: { paper: "#f4efe6", ink: "#1a1a1a", accent: "#b3392b", font: "Archivo", fontSource: "google", lowercase: false, fullStops: true, margin: 5 },
  },
  {
    name: "forest.",
    guide: { paper: "#ece7da", ink: "#22301f", accent: "#5a7247", font: "Newsreader", fontSource: "google", lowercase: true, fullStops: true, margin: 8 },
  },
  {
    name: "blue note.",
    guide: { paper: "#e9e7e0", ink: "#1c2430", accent: "#33526e", font: "Libre Franklin", fontSource: "google", lowercase: true, fullStops: false, margin: 7 },
  },
];

const GOOGLE_FONTS = ["Jost", "Archivo", "Libre Franklin", "Work Sans", "Newsreader", "IBM Plex Mono", "Space Grotesk", "Fraunces"];
const SYSTEM_FONTS: { name: string; stack: string }[] = [
  { name: "system sans.", stack: "system-ui, sans-serif" },
  { name: "helvetica / arial.", stack: "Helvetica, Arial, sans-serif" },
  { name: "georgia.", stack: "Georgia, serif" },
  { name: "courier.", stack: "'Courier New', monospace" },
];

export function GuideBuilder({
  data,
  update,
  say,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  say: (msg: string) => void;
}) {
  const guide = data.guide;
  const setGuide = (patch: Partial<Guide>) => update({ guide: { ...guide, ...patch } });
  const artist = data.artist.trim() || "your name";

  return (
    <div className="pb-10">

      <GuideSection title="starting points." hint="pick one, then make it yours.">
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => {
                setGuide(preset.guide);
                say(`preset applied: ${preset.name}`);
              }}
              className="border border-[var(--border)] p-3 text-left"
              style={{ background: preset.guide.paper, color: preset.guide.ink }}
            >
              <span className="block text-2xl font-light" style={{ fontFamily: preset.guide.font ? `"${preset.guide.font}", sans-serif` : undefined }}>
                {artist.toLowerCase()}
                {preset.guide.fullStops ? "." : ""}
              </span>
              <span className="mt-2 flex gap-1" aria-hidden>
                {[preset.guide.paper, preset.guide.ink, preset.guide.accent].map((c, i) => (
                  <span key={i} className="h-4 w-4 border border-black/20" style={{ background: c }} />
                ))}
              </span>
              <span className="mt-2 block text-sm">{preset.name}</span>
            </button>
          ))}
        </div>
      </GuideSection>

      {data.writing.era && (
        <GuideSection title="musical era." hint="picked in about, step 4 on sheet. preview and apply here.">
          <EraPreview data={data} update={update} say={say} />
        </GuideSection>
      )}

      <GuideSection title="colours." hint="three. paper, ink, one accent.">
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              ["paper", "paper."],
              ["ink", "ink."],
              ["accent", "accent."],
            ] as const
          ).map(([key, label]) => (
            <ColourField
              key={key}
              label={label}
              value={guide[key]}
              onCommit={(v) => setGuide({ [key]: v })}
            />
          ))}
        </div>
        <div
          className="mt-4 border border-[var(--border)] p-5"
          style={{ background: guide.paper, color: guide.ink, fontFamily: fontStack(guide), textTransform: guide.lowercase ? "lowercase" : "none" }}
        >
          <div className="text-4xl font-light">
            {artist}
            {guide.fullStops ? "." : ""}
          </div>
          <div className="mt-2 text-base">{data.oneLine.trim() || "your one line goes here."}</div>
          <div className="mt-3 h-1 w-24" style={{ background: guide.accent }} />
          <div className="mt-3 text-sm" style={{ color: guide.accent }}>
            accent is for rules, labels and the one thing that matters.
          </div>
        </div>
      </GuideSection>

      <GuideSection title="can people read it." hint="contrast ratios, one-tap fixes.">
        <ContrastCheck data={data} setGuide={setGuide} say={say} />
      </GuideSection>

      <GuideSection title="type." hint="one family, used everywhere.">
        <p className="mt-3 text-sm text-[var(--dim)]">google fonts.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {GOOGLE_FONTS.map((font) => (
            <FontChip
              key={font}
              label={font}
              family={`"${font}", sans-serif`}
              active={guide.fontSource === "google" && guide.font === font}
              onPick={() => setGuide({ font, fontSource: "google" })}
            />
          ))}
        </div>
        <p className="mt-4 text-sm text-[var(--dim)]">system fonts. no download, works everywhere.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {SYSTEM_FONTS.map((font) => (
            <FontChip
              key={font.stack}
              label={font.name}
              family={font.stack}
              active={guide.fontSource === "system" && guide.font === font.stack}
              onPick={() => setGuide({ font: font.stack, fontSource: "system" })}
            />
          ))}
        </div>
        <p className="mt-4 text-3xl font-light" style={{ fontFamily: fontStack(guide) }}>
          abcdefghijklmnopqrstuvwxyz
        </p>
        <p className="text-xl" style={{ fontFamily: fontStack(guide) }}>
          0123456789 — the quick brown fox.
        </p>
      </GuideSection>

      <GuideSection title="lettering." hint="display lettering from your name.">
        <Lettering data={data} say={say} />
      </GuideSection>

      <GuideSection title="rules." hint="the small decisions, settled.">
        <div className="mt-3 flex flex-col gap-2">
          <Toggle
            label={guide.lowercase ? "lowercase everywhere. on." : "lowercase everywhere. off."}
            pressed={guide.lowercase}
            onClick={() => setGuide({ lowercase: !guide.lowercase })}
          />
          <Toggle
            label={guide.fullStops ? "labels end in full stops. on." : "labels end in full stops. off."}
            pressed={guide.fullStops}
            onClick={() => setGuide({ fullStops: !guide.fullStops })}
          />
        </div>
        <label htmlFor="guide-margin" className="mt-5 flex items-baseline justify-between text-sm text-[var(--accent)]">
          <span>page margins.</span>
          <span className="text-[var(--dim)]">{guide.margin}%</span>
        </label>
        <input
          id="guide-margin"
          type="range"
          min={3}
          max={14}
          step={0.5}
          value={guide.margin}
          onChange={(e) => setGuide({ margin: Number(e.target.value) })}
          className="w-full accent-[var(--accent)]"
        />
        <GuideArea
          label="imagery rules."
          value={guide.imagery}
          onChange={(v) => setGuide({ imagery: v })}
          placeholder="black and white photos. real rooms…"
        />
        <GuideArea
          label="voice: do."
          value={guide.voiceDo}
          onChange={(v) => setGuide({ voiceDo: v })}
          placeholder="plain words. short sentences."
        />
        <GuideArea
          label="voice: don’t."
          value={guide.voiceDont}
          onChange={(v) => setGuide({ voiceDont: v })}
          placeholder="no hype. no invented numbers."
        />
      </GuideSection>

      <GuideSection title="download the guide." hint="as a file, and as colours and type for a designer.">
        <ExportGuide data={data} say={say} />
      </GuideSection>
    </div>
  );
}

/** hex typing keeps a local draft: only a whole, valid colour is ever
 *  committed, so "#e" halfway through typing cannot break the page. */
function ColourField({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: string;
  onCommit: (v: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const uid = useId().replace(/[^a-z0-9]+/gi, "");
  const shown = draft ?? value;
  const valid = /^#[0-9a-f]{6}$/i.test(shown.trim()) || /^#[0-9a-f]{3}$/i.test(shown.trim());
  const commit = (raw: string) => {
    const v = raw.trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) onCommit(v.toLowerCase());
    else if (/^#[0-9a-f]{3}$/i.test(v))
      onCommit(`#${v.slice(1).split("").map((c) => c + c).join("").toLowerCase()}`);
  };
  return (
    <div className="border border-[var(--border)] p-3">
      <label htmlFor={`colour-${uid}`} className="text-sm text-[var(--accent)]">
        {label}
      </label>
      <div className="mt-2 flex items-center gap-2">
        <input
          id={`colour-${uid}`}
          type="color"
          value={safeColour(value, "#231a15").length === 4
            ? `#${safeColour(value).slice(1).split("").map((c) => c + c).join("")}`
            : safeColour(value, "#231a15")}
          onChange={(e) => {
            setDraft(null);
            onCommit(e.target.value);
          }}
          className="h-12 w-14 flex-none cursor-pointer border border-[var(--border)] bg-transparent p-0"
        />
        <input
          aria-label={`${label} hex value`}
          value={shown}
          onChange={(e) => {
            const v = e.target.value;
            if (/^#?[0-9a-fA-F]{0,6}$/.test(v)) {
              setDraft(v.startsWith("#") || v === "" ? v : `#${v}`);
              commit(v.startsWith("#") ? v : `#${v}`);
            }
          }}
          onBlur={() => setDraft(null)}
          className="min-w-0 flex-1 border border-[var(--border)] bg-transparent px-2 py-2 text-base"
        />
      </div>
      {draft !== null && !valid && (
        <p className="mt-1 text-sm text-[var(--dim)]">keep typing. a full hex like #8a5240.</p>
      )}
    </div>
  );
}

function GuideSection({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="mt-10 border-t border-[var(--border)] pt-5">
      <h2 className="text-2xl font-light">{title}</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">{hint}</p>
      {children}
    </section>
  );
}

function FontChip({
  label,
  family,
  active,
  onPick,
}: {
  label: string;
  family: string;
  active: boolean;
  onPick: () => void;
}) {
  // load the chip's own google font so the chip shows the real face.
  useEffect(() => {
    const name = label;
    if (!GOOGLE_FONTS.includes(name)) return;
    const id = `chip-font-${name.replace(/\s+/g, "-")}`;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = appFontUrl(name);
    document.head.appendChild(link);
  }, [label]);
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onPick}
      className={`border px-4 py-3 text-lg ${active ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--text)]"}`}
      style={{ fontFamily: family }}
    >
      {label.toLowerCase()}
    </button>
  );
}

function Toggle({ label, pressed, onClick }: { label: string; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`border px-4 py-3 text-left ${pressed ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--text)]"}`}
    >
      {label}
    </button>
  );
}

function GuideArea({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const uid = useId().replace(/[^a-z0-9]+/gi, "");
  const id = `g-${uid}`;
  return (
    <div className="mt-4">
      <label htmlFor={id} className="text-sm text-[var(--accent)]">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        rows={2}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-base leading-relaxed placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
      />
    </div>
  );
}


// ---- contrast + accessibility ----------------------------------------------
// wcag ratios for the pairs the sheet actually uses, with a one-tap fix
// that walks the failing colour toward black or white until it passes.

function hexRgb(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m || !m[1]) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex: string): number {
  const rgb = hexRgb(hex);
  if (!rgb) return 0;
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** walk fg toward black or white, whichever direction helps, until it passes. */
function fixColour(fg: string, bg: string, target = 4.5): string | null {
  const rgb = hexRgb(fg);
  if (!rgb || contrastRatio(fg, bg) >= target) return null;
  const towardBlack = luminance(bg) > luminance(fg) || luminance(bg) > 0.18;
  for (let step = 1; step <= 40; step++) {
    const t = step / 40;
    const mixed = rgb.map((v) => Math.round(towardBlack ? v * (1 - t) : v + (255 - v) * t));
    const hex = `#${mixed.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    if (contrastRatio(hex, bg) >= target) return hex;
  }
  return towardBlack ? "#000000" : "#ffffff";
}

function ContrastCheck({
  data,
  setGuide,
  say,
}: {
  data: SheetData;
  setGuide: (patch: Partial<Guide>) => void;
  say: (msg: string) => void;
}) {
  const g = data.guide;
  const pairs: {
    label: string;
    fg: string;
    bg: string;
    fixKey: "ink" | "accent" | "paper" | null;
    /** the colour being replaced, and the colour it must pass against. */
    fixFrom: string;
    fixAgainst: string;
    note: string;
  }[] = [
    { label: "ink on paper. body text.", fg: g.ink, bg: g.paper, fixKey: "ink", fixFrom: g.ink, fixAgainst: g.paper, note: "needs 4.5 for normal text." },
    { label: "accent on paper. labels and links.", fg: g.accent, bg: g.paper, fixKey: "accent", fixFrom: g.accent, fixAgainst: g.paper, note: "needs 4.5, or 3 for large labels only." },
    { label: "paper on accent. buttons.", fg: g.paper, bg: g.accent, fixKey: "accent", fixFrom: g.accent, fixAgainst: g.paper, note: "button words need 4.5." },
    { label: "logo ink on logo paper.", fg: data.logo.ink, bg: data.logo.paper, fixKey: null, fixFrom: data.logo.ink, fixAgainst: data.logo.paper, note: "fix in the logo colours above." },
    { label: "logo accent on logo paper.", fg: data.logo.accent, bg: data.logo.paper, fixKey: null, fixFrom: data.logo.accent, fixAgainst: data.logo.paper, note: "fix in the logo colours above." },
  ];
  const verdict = (ratio: number) =>
    ratio >= 7 ? "aaa. excellent." : ratio >= 4.5 ? "aa. good for all text." : ratio >= 3 ? "large text only." : "too low. hard to read.";

  return (
    <div>
      <ul className="mt-3">
        {pairs.map((pair) => {
          const ratio = contrastRatio(pair.fg, pair.bg);
          const fixed = pair.fixKey ? fixColour(pair.fixFrom, pair.fixAgainst) : null;
          return (
            <li key={pair.label} className="border-b border-[var(--border)] py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-11 w-16 flex-none items-center justify-center border border-black/20 text-lg"
                    style={{ background: pair.bg, color: pair.fg }}
                    aria-hidden
                  >
                    Aa.
                  </span>
                  <div>
                    <div>{pair.label}</div>
                    <div className="text-sm text-[var(--dim)]">
                      {pair.fg} on {pair.bg}. {pair.note}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-light tabular-nums">{ratio.toFixed(2)}:1</div>
                  <div className={`text-sm ${ratio >= 4.5 ? "text-[var(--accent)]" : ""}`}>{verdict(ratio)}</div>
                </div>
              </div>
              {ratio < 4.5 && pair.fixKey && fixed && (
                <button
                  type="button"
                  onClick={() => {
                    setGuide({ [pair.fixKey as string]: fixed });
                    say(`${pair.fixKey} adjusted to ${fixed} so it passes. undo by picking your old colour above.`);
                  }}
                  className="mt-2 border border-[var(--text)] px-4 py-2 text-sm"
                >
                  fix it. set {pair.fixKey} to {fixed}.
                </button>
              )}
              {ratio < 4.5 && !pair.fixKey && (
                <p className="mt-2 text-sm text-[var(--dim)]">{pair.note}</p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
        the rest of access, plainly: links say where they go, the photo carries your name as alt text, tap
        targets are thumb-sized, and nothing important is colour alone — labels carry words too. if you switch
        lowercase off or pick a display face, check body text still reads at arm’s length on a phone.
      </p>
    </div>
  );
}

// ---- lettering -------------------------------------------------------------

type LetteringVariant = "plain" | "bold" | "cut" | "glitch";

function letteringSvg(
  data: SheetData,
  variant: LetteringVariant,
  specimen: boolean,
  fontCss?: string | null,
): string {
  const raw = data.guide;
  const g = {
    ...raw,
    paper: safeColour(raw.paper, "#e8e2d8"),
    ink: safeColour(raw.ink, "#231a15"),
    accent: safeColour(raw.accent, "#8a5240"),
  };
  const name = (data.artist.trim() || "your name").toLowerCase() + (g.fullStops ? "." : "");
  const family = g.fontSource === "google" ? safeFontName(g.font) : "sans-serif";
  const weight = variant === "bold" ? 650 : 320;
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const w = 1600;
  const nameSize = Math.min(300, Math.floor(1400 / Math.max(4, name.length * 0.52)));
  const h = specimen ? 1250 : 520;

  let nameLayer = "";
  if (variant === "glitch") {
    nameLayer = `
      <text x="86" y="330" font-size="${nameSize}" font-weight="${weight}" fill="${g.accent}" opacity="0.85">${esc(name)}</text>
      <text x="74" y="318" font-size="${nameSize}" font-weight="${weight}" fill="${g.ink}">${esc(name)}</text>
      <rect x="60" y="252" width="520" height="10" fill="${g.accent}"/>
      <rect x="900" y="356" width="380" height="8" fill="${g.ink}"/>`;
  } else if (variant === "cut") {
    nameLayer = `
      <defs><clipPath id="top"><rect x="0" y="0" width="${w}" height="272"/></clipPath>
      <clipPath id="bottom"><rect x="0" y="272" width="${w}" height="260"/></clipPath></defs>
      <g clip-path="url(#top)"><text x="80" y="330" font-size="${nameSize}" font-weight="${weight}" fill="${g.ink}">${esc(name)}</text></g>
      <g clip-path="url(#bottom)"><text x="104" y="330" font-size="${nameSize}" font-weight="${weight}" fill="${g.accent}">${esc(name)}</text></g>`;
  } else {
    nameLayer = `<text x="80" y="330" font-size="${nameSize}" font-weight="${weight}" fill="${g.ink}">${esc(name)}</text>
      <rect x="84" y="372" width="180" height="10" fill="${g.accent}"/>`;
  }

  const specimenLayer = specimen
    ? `<text x="80" y="560" font-size="92" font-weight="320" fill="${g.ink}">abcdefghijklm</text>
       <text x="80" y="690" font-size="92" font-weight="320" fill="${g.ink}">nopqrstuvwxyz</text>
       <text x="80" y="820" font-size="92" font-weight="320" fill="${g.ink}">0123456789</text>
       <text x="80" y="950" font-size="64" font-weight="320" fill="${g.accent}">the quick brown fox jumps over the lazy dog.</text>
       <text x="80" y="1090" font-size="44" font-weight="400" fill="${g.ink}">${esc(family.toLowerCase())} · ${variant} · paper ${g.paper} · ink ${g.ink} · accent ${g.accent}</text>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${esc(family)}, sans-serif">
  ${fontCss ? `<defs><style>${fontCss}</style></defs>` : ""}
  <rect width="${w}" height="${h}" fill="${g.paper}"/>
  ${nameLayer}
  ${specimenLayer}
</svg>`;
}

function Lettering({ data, say }: { data: SheetData; say: (msg: string) => void }) {
  const [variant, setVariant] = useState<LetteringVariant>("plain");
  const [specimen, setSpecimen] = useState(true);
  const svg = letteringSvg(data, variant, specimen);
  const base = slugify(data.artist) || "artist";

  const withFont = async (): Promise<string> => {
    // embed the google face in the file, or the png/svg falls back to
    // whatever font the opening machine happens to have.
    if (data.guide.fontSource !== "google") return svg;
    const css = await embeddedGoogleFontCss(data.guide.font);
    if (!css) {
      say("the font could not be embedded here, so the file may fall back to another face.");
      return svg;
    }
    return letteringSvg(data, variant, specimen, css);
  };

  const downloadPng = async () => {
    const blob = new Blob([await withFont()], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth * 2;
      canvas.height = img.naturalHeight * 2;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => {
        if (b) {
          downloadBlob(b, `${base}-lettering-${variant}.png`);
          say("lettering png sent to downloads (check it arrived).");
        }
      }, "image/png");
    };
    img.onerror = () => say("png didn’t work here. the svg download will.");
    img.src = url;
  };

  return (
    <div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="lettering variant">
        {(["plain", "bold", "cut", "glitch"] as LetteringVariant[]).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={variant === v}
            onClick={() => setVariant(v)}
            className={`border px-4 py-2 ${variant === v ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--text)]"}`}
          >
            {v}.
          </button>
        ))}
        <button
          type="button"
          aria-pressed={specimen}
          onClick={() => setSpecimen(!specimen)}
          className="border border-[var(--text)] px-4 py-2"
        >
          {specimen ? "alphabet on." : "alphabet off."}
        </button>
      </div>
      <div
        className="mt-3 border border-[var(--border)] [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <p className="mt-2 text-sm text-[var(--dim)]">
        this is lettering, not a font file. the svg keeps live text in {data.guide.fontSource === "google" ? data.guide.font : "your system font"} —
        install that font to edit it. it is not a true ttf and press doesn’t pretend otherwise.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={async () => {
            downloadText(await withFont(), `${base}-lettering-${variant}.svg`, "image/svg+xml");
            say("lettering svg sent to downloads (check it arrived).");
          }}
          className="border border-[var(--text)] px-5 py-3"
        >
          download svg.
        </button>
        <button type="button" onClick={downloadPng} className="border border-[var(--text)] px-5 py-3">
          download png.
        </button>
      </div>
    </div>
  );
}

// ---- export ----------------------------------------------------------------

export function guideHtml(data: SheetData): string {
  const raw = data.guide;
  const g = {
    ...raw,
    paper: safeColour(raw.paper, "#e8e2d8"),
    ink: safeColour(raw.ink, "#231a15"),
    accent: safeColour(raw.accent, "#8a5240"),
  };
  const artist = (data.artist.trim() || "artist").toLowerCase();
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const voiceLabel =
    data.writing.voice === "first"
      ? "first person voice"
      : data.writing.voice === "third"
        ? "third person voice"
        : data.writing.voice === "we"
          ? "we voice, as a band"
          : "direct address, talking to the reader";
  const swatch = (label: string, hex: string) =>
    `<div style="flex:1;"><div style="height:28mm;background:${hex};border:0.3mm solid ${g.ink}55;"></div><div style="margin-top:2mm;font-size:11pt;">${label}. ${hex}</div></div>`;
  const rule = (label: string, text: string) =>
    text.trim()
      ? `<section style="margin-top:7mm;"><div style="color:${g.accent};font-size:10pt;letter-spacing:0.14em;">${label}</div><p style="font-size:12.5pt;line-height:1.5;margin:2mm 0 0;">${esc(text.trim())}</p></section>`
      : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${esc(artist)} — style guide.</title>
${g.fontSource === "google" ? `<link href="${googleFontUrl(g.font)}" rel="stylesheet">` : ""}
<style>@page{size:A4;margin:0}body{margin:0;background:${g.paper};color:${g.ink};font-family:${fontStack(g)};text-transform:${g.lowercase ? "lowercase" : "none"}}
.sheet{width:210mm;min-height:297mm;padding:${(210 * g.margin) / 100}mm;margin:0 auto;box-sizing:border-box}
@media screen{.sheet{outline:1px solid ${g.ink}59;margin:10mm auto}}</style></head>
<body><div class="sheet">
<div style="font-size:40pt;font-weight:300;line-height:1.05;">${esc(artist)}${g.fullStops ? "." : ""}</div>
<div style="font-size:15pt;margin-top:3mm;">style guide.</div>
<div style="border-top:0.6mm solid ${g.accent};margin-top:7mm;"></div>
<section style="margin-top:8mm;"><div style="color:${g.accent};font-size:10pt;letter-spacing:0.14em;">colours.</div>
<div style="display:flex;gap:6mm;margin-top:3mm;">${swatch("paper", g.paper)}${swatch("ink", g.ink)}${swatch("accent", g.accent)}</div></section>
<section style="margin-top:8mm;"><div style="color:${g.accent};font-size:10pt;letter-spacing:0.14em;">type.</div>
<div style="font-size:30pt;font-weight:300;margin-top:3mm;">${esc(g.fontSource === "google" ? g.font.toLowerCase() : g.font)}</div>
<div style="font-size:16pt;">abcdefghijklmnopqrstuvwxyz 0123456789</div></section>
<section style="margin-top:8mm;"><div style="color:${g.accent};font-size:10pt;letter-spacing:0.14em;">rules.</div>
<p style="font-size:12.5pt;line-height:1.6;margin:2mm 0 0;">${g.lowercase ? "lowercase everywhere." : "normal case."} ${g.fullStops ? "labels end in full stops." : "no full stops on labels."} margins ${g.margin}%. square corners. as little design as possible.</p></section>
${rule("imagery.", g.imagery)}
${rule("voice: do.", g.voiceDo)}
${rule("voice: don’t.", g.voiceDont)}
<section style="margin-top:8mm;"><div style="color:${g.accent};font-size:10pt;letter-spacing:0.14em;">logo.</div>
<div style="margin-top:3mm;width:85mm;max-width:100%;">${logoSvg(effectiveLogo(data), logoColourway(effectiveLogo(data), "guide"), "guide").replace("<svg ", '<svg style="width:100%;height:auto;display:block;" ')}</div>
<p style="font-size:11pt;line-height:1.5;margin:3mm 0 0;">${data.logo.layout}. ${esc(logoStyleLabel(data.logo.style))} icon: ${data.logo.icon}. download svg, transparent, black, white, profile and favicon from look in pack.</p></section>
${rule(
    "writing style.",
    `${data.writing.style}, ${data.writing.tone} tone, ${data.writing.bioLength} bios, for ${data.writing.audience}, ${voiceLabel}${data.prep.genre.trim() ? `, genre ${data.prep.genre.trim()}` : ""}.${crazyDef(data.writing.crazy) ? ` crazy style for social, cover and poster: ${crazyDef(data.writing.crazy)?.label}` : ""} ${data.writing.readablePress ? "press sheet stays readable." : "crazy reaches the press sheet too."}`,
  )}
${eraDef(data.writing.era) ? rule(`era: ${eraDef(data.writing.era)?.label} ${eraDef(data.writing.era)?.years}.`, `${eraDef(data.writing.era)?.notes} layout: ${eraDef(data.writing.era)?.layout}. texture: ${eraDef(data.writing.era)?.effect}.`) : ""}
</div></body></html>`;
}

function ExportGuide({ data, say }: { data: SheetData; say: (msg: string) => void }) {
  const g = data.guide;
  const base = slugify(data.artist) || "artist";
  const css = `:root {\n  --paper: ${safeColour(g.paper, "#e8e2d8")};\n  --ink: ${safeColour(g.ink, "#231a15")};\n  --accent: ${safeColour(g.accent, "#8a5240")};\n  --font: ${fontStack(g)};\n  --margin: ${g.margin}%;\n  --radius: 0;\n}\n`;
  const json = JSON.stringify(
    {
      artist: data.artist.trim(),
      colours: { paper: g.paper, ink: g.ink, accent: g.accent },
      type: { family: g.font, source: g.fontSource },
      rules: { lowercase: g.lowercase, fullStops: g.fullStops, marginPercent: g.margin, squareCorners: true },
      logo: {
        layout: data.logo.layout,
        style: data.logo.style,
        icon: data.logo.icon,
        font: data.logo.font,
        fontSource: data.logo.fontSource,
        colours: { paper: data.logo.paper, ink: data.logo.ink, accent: data.logo.accent },
        case: data.logo.case,
        weight: data.logo.weight,
        spacing: data.logo.spacing,
        fullStop: data.logo.fullStop,
        useOnSheet: data.logo.useOnSheet,
        useInPrep: data.logo.useInPrep,
        variantsSaved: data.logo.variants.length,
      },
      imagery: g.imagery,
      voice: { do: g.voiceDo, dont: g.voiceDont },
      writing: {
        ...data.writing,
        genre: data.prep.genre.trim(),
        crazyLabel: crazyDef(data.writing.crazy)?.label ?? null,
        eraLabel: eraDef(data.writing.era)?.label ?? null,
        eraYears: eraDef(data.writing.era)?.years ?? null,
      },
    },
    null,
    2,
  );

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => {
          downloadText(guideHtml(data), `${base}-style-guide.html`, "text/html");
          say("style guide sent to downloads (check it arrived). open it and print, or save as pdf.");
        }}
        className="border border-[var(--text)] px-5 py-3"
      >
        guide file.
      </button>
      <button
        type="button"
        onClick={async () => say((await copyText(css)) ? "css tokens copied." : "copy didn’t work here.")}
        className="border border-[var(--text)] px-5 py-3"
      >
        copy css tokens.
      </button>
      <button
        type="button"
        onClick={() => {
          downloadText(json, `${base}-style-tokens.json`, "application/json");
          say("json tokens sent to downloads (check it arrived).");
        }}
        className="border border-[var(--text)] px-5 py-3"
      >
        download json tokens.
      </button>
    </div>
  );
}
