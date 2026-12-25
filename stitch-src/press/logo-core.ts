// logo. — parametric vector logo generator. no llm, no api, no cost:
// type + original geometric shapes, drawn as svg. the same builder feeds
// the preview, the downloads, the press sheet, the guide and prep files.

import type { SheetData } from "./press";
import { CRAZY_STYLES, ERA_STYLES, crazyDef, eraDef, googleFontUrl, googleFontsUrl, safeColour, safeFontName } from "./press";

export type LogoData = SheetData["logo"];
export type LogoSettings = Omit<LogoData, "useOnSheet" | "useInPrep" | "variants">;
export type LogoVariant = LogoData["variants"][number];
export type LogoLayout = LogoSettings["layout"];
export type LogoIcon = LogoSettings["icon"];

export const LOGO_LAYOUTS: { id: LogoLayout; label: string; hint: string }[] = [
  { id: "wordmark", label: "wordmark.", hint: "name, with an icon if you want one. posters, headers, footers." },
  { id: "stacked", label: "stacked.", hint: "icon over name. covers, square posts, merch." },
  { id: "badge", label: "badge.", hint: "name round a circle. stickers, stamps, avatars." },
  { id: "monogram", label: "monogram.", hint: "initials big. small spaces, favicons, spines." },
  { id: "icon", label: "icon only.", hint: "the mark alone. profile pictures and favicons." },
];

// ---- original geometric icons, drawn in a 100 × 100 box --------------------
// plain shapes anyone could draw with a ruler and compass: discs, bars,
// steps, arches. nothing traced, nothing borrowed.

type IconDef = { label: string; d: string; strokeD?: string; strokeWidth?: number; evenOdd?: boolean };

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r},${cy} a${r},${r} 0 1,0 ${r * 2},0 a${r},${r} 0 1,0 ${-r * 2},0 Z`;

export const LOGO_ICONS: Record<LogoIcon, IconDef> = {
  none: { label: "none.", d: "" },
  disc: { label: "disc.", d: circle(50, 50, 44) },
  ring: { label: "ring.", d: `${circle(50, 50, 46)} ${circle(50, 50, 30)}`, evenOdd: true },
  "half-disc": { label: "half disc.", d: "M6,58 a44,44 0 0,1 88,0 Z M6,72 H94 V84 H6 Z" },
  square: { label: "square.", d: "M10,10 H90 V90 H10 Z" },
  "frame-square": { label: "square frame.", d: "M6,6 H94 V94 H6 Z M24,24 H76 V76 H24 Z", evenOdd: true },
  diamond: { label: "diamond.", d: "M50,4 L96,50 L50,96 L4,50 Z" },
  triangle: { label: "triangle.", d: "M50,8 L94,90 H6 Z" },
  bars: {
    label: "bars.",
    d: "M10,38 H26 V90 H10 Z M42,14 H58 V90 H42 Z M74,52 H90 V90 H74 Z",
  },
  wave: {
    label: "wave.",
    d: "",
    strokeD: "M4,50 C16,24 28,24 40,50 C52,76 64,76 76,50 C84,34 90,30 96,38",
    strokeWidth: 9,
  },
  steps: { label: "steps.", d: "M6,94 V72 H28 V54 H50 V36 H72 V18 H94 V94 Z" },
  plus: { label: "plus.", d: "M38,6 H62 V38 H94 V62 H62 V94 H38 V62 H6 V38 H38 Z" },
  asterisk: {
    label: "asterisk.",
    d: "",
    strokeD: "M50,8 V92 M14,29 L86,71 M86,29 L14,71",
    strokeWidth: 11,
  },
  sun: {
    label: "sun.",
    d: circle(50, 50, 19),
    strokeD:
      "M50,4 V18 M50,82 V96 M4,50 H18 M82,50 H96 M17,17 L27,27 M73,73 L83,83 M83,17 L73,27 M27,73 L17,83",
    strokeWidth: 8,
  },
  moon: { label: "moon.", d: "M70,6 A45,45 0 1,0 70,94 A37,37 0 1,1 70,6 Z" },
  eye: {
    label: "eye.",
    d: `M4,50 Q50,4 96,50 Q50,96 4,50 Z ${circle(50, 50, 19)} ${circle(50, 50, 9)}`,
    evenOdd: true,
  },
  arch: {
    label: "arch.",
    d: "M14,94 V50 a36,36 0 0,1 72,0 V94 H69 V50 a19,19 0 0,0 -38,0 V94 Z",
  },
  dots: {
    label: "dots.",
    d: [20, 50, 80]
      .flatMap((y) => [20, 50, 80].map((x) => circle(x, y, 10)))
      .join(" "),
  },
  bolt: { label: "bolt.", d: "M57,4 L19,57 H43 L37,96 L81,39 H54 Z" },
  note: {
    label: "note.",
    d: `${circle(33, 77, 16)} M45,14 H55 V77 H45 Z M55,14 L84,25 V46 L55,35 Z`,
  },
  vinyl: {
    label: "vinyl.",
    d: `${circle(50, 50, 46)} ${circle(50, 50, 29)} ${circle(50, 50, 9)}`,
    evenOdd: true,
  },
};

export const LOGO_ICON_IDS = Object.keys(LOGO_ICONS) as LogoIcon[];

/** svg for one icon at (x, y) top-left, `size` square. */
export function iconSvg(icon: LogoIcon, x: number, y: number, size: number, colour: string): string {
  const def = LOGO_ICONS[icon];
  if (!def.d && !def.strokeD) return "";
  const s = size / 100;
  const fill = def.d
    ? `<path d="${def.d}" fill="${colour}"${def.evenOdd ? ' fill-rule="evenodd"' : ""}/>`
    : "";
  const stroke = def.strokeD
    ? `<path d="${def.strokeD}" fill="none" stroke="${colour}" stroke-width="${def.strokeWidth ?? 9}" stroke-linecap="round"/>`
    : "";
  return `<g transform="translate(${x} ${y}) scale(${s})">${fill}${stroke}</g>`;
}

/** draw one icon on canvas (templates). same paths as the svg. */
export function drawLogoIcon(
  ctx: CanvasRenderingContext2D,
  icon: LogoIcon,
  x: number,
  y: number,
  size: number,
  colour: string,
) {
  const def = LOGO_ICONS[icon];
  if (!def.d && !def.strokeD) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  if (def.d) {
    ctx.fillStyle = colour;
    ctx.fill(new Path2D(def.d), def.evenOdd ? "evenodd" : "nonzero");
  }
  if (def.strokeD) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = def.strokeWidth ?? 9;
    ctx.lineCap = "round";
    ctx.stroke(new Path2D(def.strokeD));
  }
  ctx.restore();
}

// ---- styles ----------------------------------------------------------------

export const LOGO_STYLES: { id: string; label: string }[] = [
  { id: "dan", label: "dan crane. paper, ink and brick." },
  { id: "guide", label: "my look. colours and font from look." },
  ...ERA_STYLES.map((e) => ({ id: `era:${e.id}`, label: `era: ${e.label} ${e.years}.` })),
  ...CRAZY_STYLES.map((c) => ({ id: `crazy:${c.id}`, label: `crazy: ${c.label}` })),
];

export function logoStyleLabel(id: string): string {
  return LOGO_STYLES.find((s) => s.id === id)?.label ?? id;
}

/** apply a style preset: colours, font, case. name, layout and icon stay. */
export function applyLogoStyle(
  settings: LogoSettings,
  styleId: string,
  guide: SheetData["guide"],
): LogoSettings {
  const base = { ...settings, style: styleId };
  if (styleId === "dan") {
    return {
      ...base, paper: "#e8e2d8", ink: "#231a15", accent: "#8a5240",
      font: "Jost", fontSource: "google", case: "lower", fullStop: true,
      weight: 320, spacing: 0, frame: "none", iconColour: "accent",
      shape: "straight", treatment: "clean", motif: "none", chaos: 0, roughness: 0,
      overlap: 0, curve: 0, letterHeight: 100, letterWidth: 100, rotation: 0,
      skew: 0, stopScale: 100, letterMode: "single", letters: [],
    };
  }
  if (styleId === "guide") {
    return {
      ...base, paper: guide.paper, ink: guide.ink, accent: guide.accent,
      font: guide.font, fontSource: guide.fontSource,
      case: guide.lowercase ? "lower" : "as-typed", fullStop: guide.fullStops,
    };
  }
  if (styleId.startsWith("era:")) {
    const era = eraDef(styleId.slice(4));
    if (era) {
      const flavour: Partial<LogoSettings> =
        era.id === "medieval-chant" || era.id === "renaissance" || era.id === "baroque"
          ? { shape: "arch", curve: 42, treatment: "stamp", roughness: 42, chaos: 6 }
          : era.id === "classical" || era.id === "romantic"
            ? { shape: "curve", curve: 26, treatment: "clean", roughness: 8, chaos: 0 }
            : era.id === "bebop"
              ? { shape: "wave", curve: 48, treatment: "cut", roughness: 30, chaos: 34, rotation: -3 }
              : era.id === "doo-wop"
                ? { shape: "wave", curve: 38, treatment: "collage", roughness: 18, chaos: 12 }
                : era.id === "rock-and-roll-1950s"
                  ? { shape: "warp", curve: 42, treatment: "outline", roughness: 22, chaos: 24, stopScale: 220 }
                  : era.id === "country-hillbilly" || era.id === "gospel"
                    ? { shape: "arch", curve: 34, treatment: "stamp", roughness: 48, chaos: 8 }
                    : { shape: "arch", curve: 36, treatment: "jitter", roughness: 38, chaos: 16 };
      return {
        ...base, paper: era.paper, ink: era.ink, accent: era.accent,
        font: era.font, fontSource: "google", case: "lower", fullStop: true, weight: 400,
        letterHeight: 100, letterWidth: 100, overlap: 0, skew: 0, letterMode: "single",
        ...flavour,
      };
    }
  }
  if (styleId.startsWith("crazy:")) {
    const cz = crazyDef(styleId.slice(6));
    if (cz) {
      const flavour: Partial<LogoSettings> =
        cz.id === "glitch"
          ? { shape: "wave", curve: 30, treatment: "glitch", roughness: 62, chaos: 38 }
          : cz.id === "photocopy-zine"
            ? { shape: "straight", treatment: "grain", roughness: 82, chaos: 20, rotation: -1.2 }
            : cz.id === "rave-flyer"
              ? { shape: "warp", curve: 55, treatment: "collage", roughness: 30, chaos: 44, overlap: 24, letterMode: "alternate" }
              : cz.id === "brutalist"
                ? { shape: "straight", treatment: "outline", roughness: 10, chaos: 0, overlap: 28, letterHeight: 142 }
                : cz.id === "chrome"
                  ? { shape: "warp", curve: 60, treatment: "outline", roughness: 12, chaos: 8, letterHeight: 118 }
                  : cz.id === "acid"
                    ? { shape: "wave", curve: 68, treatment: "jitter", roughness: 40, chaos: 48, letterMode: "cycle" }
                    : cz.id === "medieval"
                      ? { shape: "arch", curve: 40, treatment: "stamp", roughness: 44, chaos: 6 }
                      : cz.id === "space"
                        ? { shape: "curve", curve: 38, treatment: "clean", roughness: 6, chaos: 4, spacing: 0.18 }
                        : cz.id === "underwater"
                          ? { shape: "wave", curve: 58, treatment: "jitter", roughness: 26, chaos: 14 }
                          : cz.id === "western-wanted"
                            ? { shape: "arch", curve: 30, treatment: "stamp", roughness: 58, chaos: 8, letterHeight: 124 }
                            : cz.id === "tabloid"
                              ? { shape: "straight", treatment: "clean", roughness: 8, chaos: 0, overlap: 18, letterHeight: 152, stopScale: 260 }
                              : { shape: "straight", treatment: "collage", roughness: 46, chaos: 78, rotation: -3, letterMode: "cycle" };
      return {
        ...base, paper: cz.paper, ink: cz.ink, accent: cz.accent,
        font: cz.font, fontSource: "system",
        case: cz.uppercase ? "upper" : "lower", fullStop: false,
        weight: ["rave-flyer", "tabloid", "acid", "chrome"].includes(cz.id) ? 700 : 400,
        letterWidth: 100, skew: 0,
        ...flavour,
      };
    }
  }
  return base;
}

// suggested fonts: open-licence google fonts that actually work as logos,
// with the honest catch for each. the big logo makers (canva, looka,
// brandmark) lead with a curated font list and pairings; this is ours,
// picked for artists rather than startups.
export type SuggestedFont = {
  name: string;
  kind: "quiet" | "bold" | "serif" | "script" | "condensed";
  why: string;
  bestFor: string;
  small: string;
  weight: number;
  pair: string;
  pairNote: string;
};

export const SUGGESTED_FONTS: SuggestedFont[] = [
  { name: "Jost", kind: "quiet", why: "geometric, calm, lots of air. the dan crane house font.", bestFor: "ambient, folk, anything understated.", small: "light weights vanish small — use 400 or more for avatars.", weight: 400, pair: "Fraunces", pairNote: "fraunces for the tagline adds warmth under the geometry." },
  { name: "Syne", kind: "bold", why: "wide, strange, gallery-poster energy. nobody mistakes it for a bank.", bestFor: "electronic, art-pop, club posters.", small: "very wide and tight inside — give it room, avoid favicon size.", weight: 800, pair: "Space Grotesk", pairNote: "space grotesk keeps the tagline technical and calm." },
  { name: "Unbounded", kind: "bold", why: "rounded and wide, like a logo already. friendly but odd.", bestFor: "playful electronic, kids' music, merch.", small: "holds small, but eats horizontal space fast.", weight: 700, pair: "Jost", pairNote: "jost underneath stops it turning into a toy brand." },
  { name: "Bricolage Grotesque", kind: "bold", why: "a grotesque with wonky details. character without a costume.", bestFor: "indie, diy posters, zines.", small: "holds well small; the quirks soften but stay.", weight: 700, pair: "IBM Plex Mono", pairNote: "mono tagline makes it feel printed, not designed." },
  { name: "Space Grotesk", kind: "quiet", why: "technical, slightly off. reads like a label catalogue.", bestFor: "electronic, alt, producer names.", small: "holds very well small. a safe avatar font.", weight: 600, pair: "Fraunces", pairNote: "a serif tagline warms the circuitry up." },
  { name: "Archivo Black", kind: "bold", why: "one heavy weight, poster punch, zero fuss.", bestFor: "hip hop, punk, big-room names.", small: "holds small. one weight only, so the slider does nothing.", weight: 400, pair: "Archivo", pairNote: "archivo regular is its own quieter sibling." },
  { name: "Anton", kind: "condensed", why: "tall condensed headline type. fits a long name in a square.", bestFor: "rap, rock, festival line-ups.", small: "holds small and tall. uppercase suits it best.", weight: 400, pair: "Space Grotesk", pairNote: "space grotesk tagline keeps the poster modern." },
  { name: "Bebas Neue", kind: "condensed", why: "the tall caps of film posters and gig flyers.", bestFor: "cinematic, Americana, one-word names.", small: "holds small; it only really does capitals.", weight: 400, pair: "Jost", pairNote: "jost lowercase underneath softens the shout." },
  { name: "Alfa Slab One", kind: "bold", why: "heavy slab, western-poster weight with a grin.", bestFor: "country, blues, soul revues.", small: "counters fill in at favicon size — keep it big.", weight: 400, pair: "Special Elite", pairNote: "typewriter tagline completes the wanted poster." },
  { name: "Young Serif", kind: "serif", why: "soft, bookish serif. warm without being twee.", bestFor: "folk, singer-songwriters, storytellers.", small: "delicate at tiny sizes; fine from avatar up.", weight: 400, pair: "Jost", pairNote: "jost tagline keeps the book from getting dusty." },
  { name: "Fraunces", kind: "serif", why: "wonky old-style serif, variable weight. instant character.", bestFor: "indie, jazz, anything handmade.", small: "use a heavier weight small; light fraunces melts.", weight: 600, pair: "Space Grotesk", pairNote: "grotesk tagline, serif name: old and new in one mark." },
  { name: "DM Serif Display", kind: "serif", why: "elegant display serif, record-sleeve manners.", bestFor: "soul, jazz, classic songwriting.", small: "thin horizontals vanish small — poster and cover size.", weight: 400, pair: "Jost", pairNote: "jost underneath, letterspaced, like a sleeve credit." },
  { name: "Abril Fatface", kind: "serif", why: "fashion-masthead Didone. drama in every stem.", bestFor: "diva, cabaret, high-gloss pop.", small: "hairlines disappear small. big only, honestly.", weight: 400, pair: "Archivo", pairNote: "plain archivo tagline lets the masthead do the talking." },
  { name: "Cinzel", kind: "serif", why: "carved roman capitals. stone, ceremony, film titles.", bestFor: "classical crossover, scores, ritual music.", small: "fine lines and capitals only — keep it large.", weight: 700, pair: "Jost", pairNote: "jost tagline brings the monument down to earth." },
  { name: "Pacifico", kind: "script", why: "brush script with surf-shop sunshine.", bestFor: "doo-wop, surf, feel-good pop.", small: "script turns to string at small sizes. big and proud.", weight: 400, pair: "Bebas Neue", pairNote: "bebas caps under script is the classic diner sign." },
];

export const LOGO_GOOGLE_FONTS = [
  ...SUGGESTED_FONTS.map((f) => f.name),
  "Archivo", "Libre Franklin", "Work Sans", "Newsreader", "IBM Plex Mono",
  ...ERA_STYLES.map((e) => e.font).filter((f, i, a) => a.indexOf(f) === i),
].filter((f, i, a) => a.indexOf(f) === i);

export const LOGO_SYSTEM_FONTS: { name: string; stack: string }[] = [
  { name: "system sans.", stack: "system-ui, sans-serif" },
  { name: "helvetica / arial.", stack: "Helvetica, Arial, sans-serif" },
  { name: "arial black.", stack: "'Arial Black', Arial, sans-serif" },
  { name: "impact.", stack: "Impact, 'Arial Narrow', sans-serif" },
  { name: "georgia.", stack: "Georgia, 'Times New Roman', serif" },
  { name: "courier.", stack: "'Courier New', monospace" },
];

export function logoFontStack(settings: LogoSettings): string {
  return settings.fontSource === "google" || settings.fontSource === "upload"
    ? `"${safeFontName(settings.font)}", system-ui, sans-serif`
    : settings.font.replace(/[;{}<>]/g, "");
}

export const logoGoogleFontUrl = googleFontUrl;
export const logoGoogleFontsUrl = googleFontsUrl;

// ---- text helpers ------------------------------------------------------------

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function logoInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "dc";
  if (parts.length === 1) return (parts[0] ?? "").slice(0, 2);
  return parts.map((p) => p[0] ?? "").join("").slice(0, 3);
}

function applyCase(text: string, mode: LogoSettings["case"]): string {
  if (mode === "lower") return text.toLowerCase();
  if (mode === "upper") return text.toUpperCase();
  if (mode === "title")
    return text.toLowerCase().replace(/(^|\s)(\S)/g, (_, sp: string, ch: string) => sp + ch.toUpperCase());
  return text;
}

/** settings with sheet fallbacks filled in: blank name = artist name. */
/** a stored value can never break out of svg/css: colours are hex or a
 *  fallback, font names lose quotes/braces, embedded files are data urls
 *  with a plain base64 body or they are dropped. */
export function sanitizeLogoSettings(s: LogoSettings): LogoSettings {
  const dataUrl = (v: string) =>
    /^data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+$/i.test(v.trim()) ? v.trim() : "";
  return {
    ...s,
    paper: safeColour(s.paper, "#e8e2d8"),
    ink: safeColour(s.ink, "#231a15"),
    accent: safeColour(s.accent, "#8a5240"),
    font: s.fontSource === "system" ? s.font.replace(/[;{}<>"]/g, "") : safeFontName(s.font),
    pairFont: !s.pairFont ? "" : s.pairFontSource === "system" ? s.pairFont.replace(/[;{}<>"]/g, "") : safeFontName(s.pairFont),
    customFont: {
      ...s.customFont,
      family: s.customFont.family ? safeFontName(s.customFont.family) : "",
      src: dataUrl(s.customFont.src),
    },
    letters: s.letters.map((l) => ({ ...l, colour: l.colour ? safeColour(l.colour, "") : "" })),
    image: {
      ...s.image,
      src: dataUrl(s.image.src),
      colours: s.image.colours.map((c) => safeColour(c, "#231a15")),
    },
  };
}

export function effectiveLogo(data: SheetData, settings?: LogoSettings): LogoSettings {
  const s = sanitizeLogoSettings(settings ?? data.logo);
  return {
    ...s,
    name: s.name.trim() || data.artist.trim() || "your name",
    tagline: s.showTagline ? s.tagline.trim() || data.oneLine.trim() : "",
  };
}

export function logoDisplayName(settings: LogoSettings): string {
  const name = applyCase(settings.name.trim() || "your name", settings.case);
  return settings.fullStop && !/[.!?…]$/.test(name) ? `${name}.` : name;
}

function displayTagline(settings: LogoSettings): string {
  return applyCase(settings.tagline.trim(), settings.case === "title" ? "lower" : settings.case);
}

/** rough text width so the viewBox fits. generous on purpose: whitespace
 *  at the edge beats a clipped letter. */
function textWidth(text: string, fontSize: number, settings: LogoSettings, extraSpacing = 0): number {
  const mono = /mono|courier/i.test(settings.font);
  const display = /black|impact|bungee|alfa|archivo black/i.test(settings.font);
  const script = /pacifico/i.test(settings.font);
  const condensed = /anton|bebas/i.test(settings.font);
  const wide = /syne|unbounded/i.test(settings.font);
  const factor = mono ? 0.62 : condensed ? 0.46 : wide ? 0.74 : display ? 0.66 : script ? 0.52 : 0.56;
  const weightFactor = 1 + Math.max(0, settings.weight - 400) / 4000;
  return text.length * fontSize * (factor * weightFactor * (settings.letterWidth / 100) + settings.spacing + extraSpacing);
}

function fitFontSize(text: string, maxWidth: number, base: number, settings: LogoSettings, extraSpacing = 0): number {
  const w = textWidth(text, base, settings, extraSpacing);
  return w <= maxWidth ? base : Math.max(28, Math.floor((base * maxWidth) / w));
}


// ---- your image, as the mark ------------------------------------------------
// the old drawn motifs are gone. upload a photo, drawing or logo you own
// and press traces it on the device (logo-image.ts): silhouette, stencil,
// outline, edges, duotone, halftone or cutout, in a crop mask if you want
// one. the traced paths live on the sheet, so preview, downloads, press
// sheet and templates all draw the same mark.

export type LogoShape = LogoSettings["shape"];
export type LogoTreatment = LogoSettings["treatment"];
export type LogoImageTreatment = LogoSettings["image"]["treatment"];
export type LogoImageMask = LogoSettings["image"]["mask"];

export const LOGO_SHAPES: { id: LogoShape; label: string }[] = [
  { id: "straight", label: "straight." },
  { id: "arch", label: "arch." },
  { id: "curve", label: "curve." },
  { id: "wave", label: "wave." },
  { id: "warp", label: "warp. (stretch and squash)" },
  { id: "vertical", label: "vertical. (letters stacked)" },
];

export const LOGO_TREATMENTS: { id: LogoTreatment; label: string }[] = [
  { id: "clean", label: "clean." },
  { id: "outline", label: "outline / hollow." },
  { id: "cut", label: "cut. (sliced letters)" },
  { id: "glitch", label: "glitch." },
  { id: "grain", label: "photocopy grain." },
  { id: "stamp", label: "stamp." },
  { id: "jitter", label: "hand-drawn jitter." },
  { id: "collage", label: "collage blocks." },
];

export const LOGO_IMAGE_TREATMENTS: { id: LogoImageTreatment; label: string; hint: string }[] = [
  { id: "silhouette", label: "silhouette.", hint: "one solid shape, traced from your image." },
  { id: "stencil", label: "stencil.", hint: "the shape with stencil bridges cut through it." },
  { id: "outline", label: "outline.", hint: "just the traced edge, hollow inside." },
  { id: "edges", label: "edges.", hint: "the strong lines inside the picture, drawn plain." },
  { id: "halftone", label: "halftone.", hint: "newspaper dots, bigger where the picture is darker." },
  { id: "duotone", label: "duotone.", hint: "the photo itself, in ink and paper only." },
  { id: "cutout", label: "cutout.", hint: "the photo clipped inside its own traced shape." },
  { id: "none", label: "off.", hint: "no image mark. the picture stays saved below." },
];

export const LOGO_IMAGE_MASKS: { id: LogoImageMask; label: string }[] = [
  { id: "none", label: "no mask." },
  { id: "circle", label: "circle." },
  { id: "arch", label: "arch." },
  { id: "square", label: "square." },
  { id: "diamond", label: "diamond." },
  { id: "blob", label: "blob." },
];

export function hasLogoImage(settings: LogoSettings): boolean {
  const im = settings.image;
  return im.treatment !== "none" && Boolean(im.path || im.edgePath || im.tones || im.src);
}

const MASK_PATHS: Record<Exclude<LogoImageMask, "none">, string> = {
  circle: "M50 2a48 48 0 1 0 0 96a48 48 0 1 0 0-96Z",
  arch: "M6 98V46a44 44 0 0 1 88 0v52Z",
  square: "M4 4h92v92H4Z",
  diamond: "M50 2 98 50 50 98 2 50Z",
  blob: "M50 3c22 0 40 12 45 32 5 21-6 38-20 50C60 98 38 99 24 88 9 76 3 55 9 36 15 16 30 3 50 3Z",
};

const channel = (hex: string, i: number) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return i === 0 ? 0.14 : 0.1;
  return parseInt((m[1] as string).slice(i * 2, i * 2 + 2), 16) / 255;
};

/** the image mark as svg, centred at (cx, cy), `size` square. */
export function imageMarkSvg(
  settings: LogoSettings,
  cx: number,
  cy: number,
  size: number,
  fg: string,
  accent: string,
  paper: string,
  idSuffix: string,
): string {
  const im = settings.image;
  if (!hasLogoImage(settings)) return "";
  const colour = im.colour === "accent" ? accent : fg;
  const uid = `${idSuffix}-${Math.round(cx)}-${Math.round(cy)}`;
  let defs = "";
  let inner = "";

  const raster = (extraAttrs = "") => {
    const zoom = Math.max(0.55, im.cropZoom / 100);
    const w = 100 * zoom;
    const x = (100 - w) / 2 + im.cropX;
    const y = (100 - w) / 2 + im.cropY;
    return `<image href="${esc(im.src)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" preserveAspectRatio="xMidYMid slice" ${extraAttrs}/>`;
  };

  if (im.treatment === "silhouette" || im.treatment === "stencil") {
    if (im.treatment === "stencil") {
      defs += `<mask id="stencil-${uid}"><rect width="100" height="100" fill="#fff"/><rect x="-2" y="31" width="104" height="5" fill="#000"/><rect x="-2" y="63" width="104" height="5" fill="#000"/></mask>`;
      inner = `<path d="${im.path}" fill="${colour}" fill-rule="evenodd" mask="url(#stencil-${uid})"/>`;
    } else {
      inner = `<path d="${im.path}" fill="${colour}" fill-rule="evenodd"/>`;
    }
  } else if (im.treatment === "outline") {
    inner = `<path d="${im.path}" fill="none" stroke="${colour}" stroke-width="2.4" stroke-linejoin="round"/>`;
  } else if (im.treatment === "edges") {
    inner = im.edgePath
      ? `<path d="${im.edgePath}" fill="none" stroke="${colour}" stroke-width="1.7" stroke-linecap="round"/>`
      : `<path d="${im.path}" fill="none" stroke="${colour}" stroke-width="2.4" stroke-linejoin="round"/>`;
  } else if (im.treatment === "halftone") {
    const cols = im.cols || 0;
    const rows = im.rows || 0;
    if (cols && rows && im.tones) {
      const factor = Math.max(1, Math.ceil(cols / 56));
      const cell = 100 / cols;
      let dots = "";
      for (let y = 0; y < rows; y += factor) {
        for (let x = 0; x < cols; x += factor) {
          let sum = 0;
          let n = 0;
          for (let yy = y; yy < Math.min(rows, y + factor); yy += 1) {
            for (let xx = x; xx < Math.min(cols, x + factor); xx += 1) {
              sum += Number(im.tones[yy * cols + xx] ?? 0);
              n += 1;
            }
          }
          const tone = n ? sum / n / 9 : 0;
          if (tone < 0.06) continue;
          const r = Math.max(0.18, tone * cell * factor * 0.62);
          dots += `<circle cx="${((x + factor / 2) * cell).toFixed(1)}" cy="${((y + factor / 2) * cell).toFixed(1)}" r="${r.toFixed(2)}"/>`;
        }
      }
      inner = `<g fill="${colour}">${dots}</g>`;
    }
  } else if (im.treatment === "duotone") {
    const table = (i: number) => `${channel(colour, i).toFixed(3)} ${channel(paper, i).toFixed(3)}`;
    defs += `<filter id="duotone-${uid}" x="0%" y="0%" width="100%" height="100%"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="table" tableValues="${table(0)}"/><feFuncG type="table" tableValues="${table(1)}"/><feFuncB type="table" tableValues="${table(2)}"/></feComponentTransfer></filter>`;
    inner = im.src ? raster(`filter="url(#duotone-${uid})"`) : `<path d="${im.path}" fill="${colour}" fill-rule="evenodd"/>`;
  } else if (im.treatment === "cutout") {
    if (im.src && im.path) {
      defs += `<clipPath id="cutout-${uid}"><path d="${im.path}" clip-rule="evenodd"/></clipPath>`;
      inner = `<g clip-path="url(#cutout-${uid})">${raster()}</g>`;
    } else if (im.src) {
      inner = raster();
    } else {
      inner = `<path d="${im.path}" fill="${colour}" fill-rule="evenodd"/>`;
    }
  }
  if (!inner) return "";

  if (im.mask !== "none") {
    defs += `<clipPath id="mask-${uid}"><path d="${MASK_PATHS[im.mask]}"/></clipPath>`;
    inner = `<g clip-path="url(#mask-${uid})">${inner}</g>`;
  }
  const s = size / 100;
  return `${defs ? `<defs>${defs}</defs>` : ""}<g transform="translate(${(cx - size / 2).toFixed(1)} ${(cy - size / 2).toFixed(1)}) scale(${s.toFixed(4)})">${inner}</g>`;
}

/** draw the image mark on canvas (templates). vector treatments draw as
 *  traced; duotone / cutout fall back to the silhouette at template size. */
export function drawLogoImageMark(
  ctx: CanvasRenderingContext2D,
  settings: LogoSettings,
  x: number,
  y: number,
  size: number,
  fg: string,
  accent: string,
) {
  const im = settings.image;
  if (!hasLogoImage(settings)) return;
  const colour = im.colour === "accent" ? accent : fg;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  if (im.mask !== "none") ctx.clip(new Path2D(MASK_PATHS[im.mask]));
  if (im.treatment === "outline" || (im.treatment === "edges" && !im.edgePath)) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";
    ctx.stroke(new Path2D(im.path));
  } else if (im.treatment === "edges") {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.7;
    ctx.lineCap = "round";
    ctx.stroke(new Path2D(im.edgePath));
  } else if (im.treatment === "halftone" && im.cols && im.tones) {
    const cell = 100 / im.cols;
    ctx.fillStyle = colour;
    for (let gy = 0; gy < im.rows; gy += 1) {
      for (let gx = 0; gx < im.cols; gx += 1) {
        const tone = Number(im.tones[gy * im.cols + gx] ?? 0) / 9;
        if (tone < 0.06) continue;
        ctx.beginPath();
        ctx.arc((gx + 0.5) * cell, (gy + 0.5) * cell, Math.max(0.18, tone * cell * 0.62), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (im.path) {
    ctx.fillStyle = colour;
    ctx.fill(new Path2D(im.path), "evenodd");
    if (im.treatment === "stencil") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillRect(-2, 31, 104, 5);
      ctx.fillRect(-2, 63, 104, 5);
      ctx.globalCompositeOperation = "source-over";
    }
  }
  ctx.restore();
}


// ---- the font itself as the image -------------------------------------------
// no icon, no picture needed: the letterforms are the mark. a huge cropped
// initial, interlocked initials, a ligature, letters filled with your
// uploaded image or a pattern, letters knocked out of a solid block, or
// hollow outline letters with an offset echo.

export type LogoFontMarkMode = LogoSettings["fontMark"]["mode"];

export const LOGO_FONT_MARK_MODES: { id: LogoFontMarkMode; label: string; hint: string }[] = [
  { id: "cropped", label: "cropped.", hint: "one huge letter, cut off by the square. pull the crop about." },
  { id: "interlock", label: "interlock.", hint: "initials overlapping, each knocking a gap in the next." },
  { id: "ligature", label: "ligature.", hint: "initials joined tight on one baseline, underlined as one piece." },
  { id: "filled", label: "filled.", hint: "letters filled with your image, or a pattern. outline keeps them readable." },
  { id: "negative", label: "negative.", hint: "letters knocked out of a solid block. the strongest small-size mark here." },
  { id: "outline", label: "outline.", hint: "hollow letters with an accent echo behind them." },
  { id: "none", label: "off.", hint: "no font mark. icon or your image takes the slot." },
];

export function hasFontMark(settings: LogoSettings): boolean {
  return settings.fontMark.mode !== "none";
}

export function fontMarkLetters(settings: LogoSettings): string {
  const typed = settings.fontMark.letters.trim();
  const raw = typed || logoInitials(settings.name);
  const cased = typed && settings.case === "as-typed" ? raw : applyCase(raw, settings.case === "title" ? "lower" : settings.case);
  return [...cased.replace(/\s+/g, "")].slice(0, 4).join("") || "d";
}

const fitMarkSize = (len: number) => (len <= 1 ? 96 : len === 2 ? 78 : len === 3 ? 58 : 44);

/** the font mark as svg, centred at (cx, cy), `size` square. */
export function fontMarkSvg(
  settings: LogoSettings,
  cx: number,
  cy: number,
  size: number,
  fg: string,
  accent: string,
  paper: string,
  idSuffix: string,
): string {
  const fm = settings.fontMark;
  if (fm.mode === "none") return "";
  const letters = fontMarkLetters(settings);
  const chars = [...letters];
  const uid = `${idSuffix}-fm-${Math.round(cx)}-${Math.round(cy)}`;
  const weight = settings.weight;
  let defs = "";
  let inner = "";
  const text = (x: number, y: number, fontSize: number, fill: string, extra = "", content = letters) =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" font-size="${fontSize.toFixed(1)}" font-weight="${weight}" fill="${fill}" ${extra}>${esc(content)}</text>`;

  if (fm.mode === "cropped") {
    const clip =
      fm.shape === "circle"
        ? `<circle cx="50" cy="50" r="49"/>`
        : fm.shape === "arch"
          ? `<path d="M4 98V46a46 46 0 0 1 92 0v52Z"/>`
          : `<rect width="100" height="100"/>`;
    defs += `<clipPath id="fm-clip-${uid}">${clip}</clipPath>`;
    const fontSize = fm.cropZoom;
    // one huge initial by default; typed letters are respected as typed.
    const content = fm.letters.trim() ? letters : (chars[0] ?? letters);
    inner = `<g clip-path="url(#fm-clip-${uid})">${text(50 + fm.cropX, 50 + fontSize * 0.36 + fm.cropY, fontSize, fg, "", content)}</g>`;
  } else if (fm.mode === "interlock") {
    const list = chars.length === 1 ? [chars[0] ?? "d", "."] : chars.slice(0, 3);
    const fontSize = list.length > 2 ? 66 : 84;
    const step = fontSize * 0.52 * (1 - fm.overlap / 170);
    const startX = 50 - ((list.length - 1) * step) / 2;
    inner = list
      .map((ch, i) =>
        text(
          startX + i * step,
          50 + fontSize * 0.36 + (i % 2 ? fontSize * 0.1 : -fontSize * 0.06),
          fontSize,
          i % 2 ? accent : fg,
          `stroke="${paper}" stroke-width="${(fontSize * 0.055).toFixed(1)}" paint-order="stroke" stroke-linejoin="round"`,
          ch,
        ),
      )
      .join("");
  } else if (fm.mode === "ligature") {
    const fontSize = fitMarkSize(chars.length) + 6;
    const step = fontSize * 0.56 * (1 - fm.overlap / 130);
    const startX = 50 - ((chars.length - 1) * step) / 2;
    const baseY = 46 + fontSize * 0.36;
    const barW = Math.max(step * (chars.length - 1) + fontSize * 0.5, fontSize * 0.5);
    inner =
      chars.map((ch, i) => text(startX + i * step, baseY, fontSize, i === chars.length - 1 && chars.length > 1 ? accent : fg, "", ch)).join("") +
      `<rect x="${(50 - barW / 2).toFixed(1)}" y="${(baseY + fontSize * 0.14).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(3, fontSize * 0.07).toFixed(1)}" fill="${accent}"/>`;
  } else if (fm.mode === "filled") {
    const fontSize = fitMarkSize(chars.length) + 4;
    let fill = accent;
    if (fm.fill === "image" && settings.image.src) {
      defs += `<pattern id="fm-fill-${uid}" patternUnits="userSpaceOnUse" width="100" height="100"><image href="${esc(settings.image.src)}" width="100" height="100" preserveAspectRatio="xMidYMid slice"/></pattern>`;
      fill = `url(#fm-fill-${uid})`;
    } else if (fm.fill === "stripes") {
      defs += `<pattern id="fm-fill-${uid}" patternUnits="userSpaceOnUse" width="13" height="13" patternTransform="rotate(24)"><rect width="13" height="13" fill="${accent}"/><rect width="6" height="13" fill="${fg}"/></pattern>`;
      fill = `url(#fm-fill-${uid})`;
    } else if (fm.fill === "dots") {
      defs += `<pattern id="fm-fill-${uid}" patternUnits="userSpaceOnUse" width="14" height="14"><rect width="14" height="14" fill="${paper}"/><circle cx="7" cy="7" r="4.6" fill="${fg}"/></pattern>`;
      fill = `url(#fm-fill-${uid})`;
    } else if (fm.fill === "halftone") {
      let dots = "";
      for (let row = 0; row < 8; row += 1)
        for (let col = 0; col < 8; col += 1) {
          const r = 1 + ((row + col) / 14) * 4.4;
          dots += `<circle cx="${6 + col * 12.5}" cy="${6 + row * 12.5}" r="${r.toFixed(1)}" fill="${fg}"/>`;
        }
      defs += `<pattern id="fm-fill-${uid}" patternUnits="userSpaceOnUse" width="100" height="100"><rect width="100" height="100" fill="${accent}"/>${dots}</pattern>`;
      fill = `url(#fm-fill-${uid})`;
    }
    inner = text(50, 50 + fontSize * 0.36, fontSize, fill, `stroke="${fg}" stroke-width="1.3" paint-order="stroke" stroke-linejoin="round"`);
  } else if (fm.mode === "negative") {
    const fontSize = fitMarkSize(chars.length);
    const block =
      fm.shape === "circle"
        ? `<circle cx="50" cy="50" r="49" fill="#fff"/>`
        : fm.shape === "arch"
          ? `<path d="M4 98V46a46 46 0 0 1 92 0v52Z" fill="#fff"/>`
          : `<rect width="100" height="100" fill="#fff"/>`;
    const blockDraw =
      fm.shape === "circle"
        ? `<circle cx="50" cy="50" r="49" fill="${fg}"/>`
        : fm.shape === "arch"
          ? `<path d="M4 98V46a46 46 0 0 1 92 0v52Z" fill="${fg}"/>`
          : `<rect width="100" height="100" fill="${fg}"/>`;
    defs += `<mask id="fm-neg-${uid}">${block}${text(50, 50 + fontSize * 0.36, fontSize, "#000")}</mask>`;
    inner = `<g mask="url(#fm-neg-${uid})">${blockDraw}</g>`;
  } else {
    // outline with an offset echo
    const fontSize = fitMarkSize(chars.length) + 4;
    const y = 50 + fontSize * 0.36;
    inner =
      text(53.5, y + 3.5, fontSize, "none", `stroke="${accent}" stroke-width="2" opacity="0.85"`) +
      text(50, y, fontSize, "none", `stroke="${fg}" stroke-width="2.4"`);
  }
  const scale = size / 100;
  return `${defs ? `<defs>${defs}</defs>` : ""}<g transform="translate(${(cx - size / 2).toFixed(1)} ${(cy - size / 2).toFixed(1)}) scale(${scale.toFixed(4)})">${inner}</g>`;
}

/** draw the font mark on canvas (templates). letters only, plain fill:
 *  the svg logo carries the full treatment. */
export function drawFontMark(
  ctx: CanvasRenderingContext2D,
  settings: LogoSettings,
  x: number,
  y: number,
  size: number,
  fg: string,
  accent: string,
) {
  if (!hasFontMark(settings)) return;
  const letters = fontMarkLetters(settings);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (settings.fontMark.mode === "negative") {
    ctx.fillStyle = fg;
    ctx.fillRect(x, y, size, size);
    ctx.globalCompositeOperation = "destination-out";
    ctx.font = `${settings.weight} ${size * 0.62}px ${logoFontStack(settings)}`;
    ctx.fillText(letters, x + size / 2, y + size / 2);
    ctx.globalCompositeOperation = "source-over";
  } else {
    ctx.font = `${settings.weight} ${size * 0.8}px ${logoFontStack(settings)}`;
    ctx.fillStyle = fg;
    ctx.fillText(letters, x + size / 2, y + size / 2);
    ctx.fillStyle = accent;
    ctx.fillRect(x + size * 0.2, y + size * 0.88, size * 0.6, Math.max(2, size * 0.05));
  }
  ctx.restore();
}

// ---- templates: twelve starting points, tap to wear -------------------------
// the template grid every logo maker leads with, but artist-led: font-first
// marks, era and poster type, nothing corporate.

export type LogoTemplate = { id: string; label: string; note: string; patch: Partial<LogoSettings> };

const tplBase: Partial<LogoSettings> = {
  shape: "straight", treatment: "clean", chaos: 0, roughness: 0, overlap: 0,
  curve: 0, rotation: 0, skew: 0, letterHeight: 100, letterWidth: 100,
  stopScale: 100, letterMode: "single", letters: [], spacing: 0, frame: "none",
  words: "", readable: false,
};

export const LOGO_TEMPLATES: LogoTemplate[] = [
  { id: "quiet", label: "quiet.", note: "jost, stacked, disc. paper ink brick.", patch: { ...tplBase, layout: "stacked", font: "Jost", fontSource: "google", weight: 320, case: "lower", fullStop: true, icon: "disc", paper: "#e8e2d8", ink: "#231a15", accent: "#8a5240", fontMark: { mode: "none", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 38 } } },
  { id: "cropped-syne", label: "cropped letter.", note: "syne initial, cut off by the square.", patch: { ...tplBase, layout: "stacked", font: "Syne", fontSource: "google", weight: 800, case: "lower", fullStop: false, icon: "none", fontMark: { mode: "cropped", letters: "", fill: "image", shape: "square", cropX: -8, cropY: 6, cropZoom: 168, overlap: 38 } } },
  { id: "interlock", label: "interlock.", note: "archivo black initials, knocked together.", patch: { ...tplBase, layout: "stacked", font: "Archivo Black", fontSource: "google", weight: 400, case: "lower", fullStop: true, icon: "none", fontMark: { mode: "interlock", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 46 } } },
  { id: "ligature", label: "ligature.", note: "fraunces initials joined as one piece.", patch: { ...tplBase, layout: "wordmark", font: "Fraunces", fontSource: "google", weight: 650, case: "lower", fullStop: true, icon: "none", pairFont: "Space Grotesk", pairFontSource: "google", fontMark: { mode: "ligature", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 44 } } },
  { id: "filled", label: "filled letters.", note: "anton initials filled with your image (accent until you upload one).", patch: { ...tplBase, layout: "stacked", font: "Anton", fontSource: "google", weight: 400, case: "upper", fullStop: false, icon: "none", fontMark: { mode: "filled", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 38 } } },
  { id: "negative", label: "negative block.", note: "bebas initials knocked out of a block. avatar-proof.", patch: { ...tplBase, layout: "stacked", font: "Bebas Neue", fontSource: "google", weight: 400, case: "upper", fullStop: false, icon: "none", fontMark: { mode: "negative", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 38 } } },
  { id: "outline", label: "outline echo.", note: "unbounded hollow letters, accent echo.", patch: { ...tplBase, layout: "stacked", font: "Unbounded", fontSource: "google", weight: 700, case: "lower", fullStop: false, icon: "none", fontMark: { mode: "outline", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 38 } } },
  { id: "bookish", label: "bookish.", note: "young serif wordmark, jost tagline.", patch: { ...tplBase, layout: "wordmark", font: "Young Serif", fontSource: "google", weight: 400, case: "lower", fullStop: true, icon: "none", pairFont: "Jost", pairFontSource: "google", fontMark: { mode: "none", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 38 } } },
  { id: "diner", label: "diner sign.", note: "pacifico script over bebas caps.", patch: { ...tplBase, layout: "stacked", font: "Pacifico", fontSource: "google", weight: 400, case: "lower", fullStop: false, icon: "none", pairFont: "Bebas Neue", pairFontSource: "google", fontMark: { mode: "none", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 38 } } },
  { id: "poster", label: "poster.", note: "anton stretched tall, letters overlapping.", patch: { ...tplBase, layout: "wordmark", font: "Anton", fontSource: "google", weight: 400, case: "upper", fullStop: false, icon: "none", overlap: 16, letterHeight: 138, fontMark: { mode: "none", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 38 } } },
  { id: "carved", label: "carved badge.", note: "cinzel round a badge, initials centre.", patch: { ...tplBase, layout: "badge", font: "Cinzel", fontSource: "google", weight: 700, case: "upper", fullStop: false, icon: "none", fontMark: { mode: "none", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 38 } } },
  { id: "zine", label: "zine cut.", note: "bricolage, cut treatment, a little chaos.", patch: { ...tplBase, layout: "wordmark", font: "Bricolage Grotesque", fontSource: "google", weight: 750, case: "lower", fullStop: true, icon: "none", treatment: "cut", roughness: 40, chaos: 16, rotation: -1.5, fontMark: { mode: "none", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 38 } } },
];

// ---- expressive name rendering ----------------------------------------------
// every letter is its own <text>, so shape, chaos, overlap, per-letter
// colour and hand-dragged offsets all compose. deterministic: the same
// settings always draw the same logo, in preview and in downloads.

type Ex = {
  shape: LogoShape;
  treatment: LogoTreatment;
  chaos: number;
  roughness: number;
  overlap: number;
  curve: number;
  skew: number;
  rotation: number;
  letterMode: LogoSettings["letterMode"];
  stopScale: number;
};

function expressive(s: LogoSettings): Ex {
  if (s.readable) {
    return {
      shape: "straight", treatment: "clean", chaos: 0, roughness: 0, overlap: 0,
      curve: 0, skew: 0, rotation: 0, letterMode: "single", stopScale: 100,
    };
  }
  return {
    shape: s.shape, treatment: s.treatment, chaos: s.chaos, roughness: s.roughness,
    overlap: s.overlap, curve: s.curve, skew: s.skew, rotation: s.rotation,
    letterMode: s.letterMode, stopScale: s.stopScale,
  };
}

/** deterministic pseudo-random in [0,1) from an index and a salt. */
function seeded(i: number, salt: number): number {
  let n = (i + 1) * 374761393 + salt * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function charFactor(ch: string, s: LogoSettings): number {
  if (ch === " ") return 0.34;
  if ("ilj.,'!|".includes(ch)) return 0.3;
  if ("mwMW".includes(ch)) return 0.88;
  if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) return 0.68;
  if (/anton|bebas/i.test(s.font)) return 0.46;
  if (/syne|unbounded/i.test(s.font)) return 0.74;
  const mono = /mono|courier/i.test(s.font);
  return mono ? 0.62 : 0.56;
}

function charAdvance(ch: string, size: number, s: LogoSettings, ex: Ex): number {
  const base = charFactor(ch, s) * size * (s.letterWidth / 100);
  const squeezed = ch === " " ? base : base * (1 - ex.overlap / 130);
  return squeezed + s.spacing * size;
}

export function nameWidth(name: string, size: number, s: LogoSettings): number {
  const ex = expressive(s);
  if (ex.shape === "vertical") return size * 0.95 * (s.letterWidth / 100);
  return [...name].reduce((sum, ch) => sum + charAdvance(ch, size, s, ex), 0);
}

/** extra room the expressive settings need above / below the baseline. */
function nameRoom(size: number, s: LogoSettings): { top: number; bottom: number } {
  const ex = expressive(s);
  const arch = (ex.shape === "arch" || ex.shape === "curve") && ex.curve > 0 ? (ex.curve / 100) * size * 0.8 : 0;
  const dip = (ex.shape === "arch" || ex.shape === "curve") && ex.curve < 0 ? (-ex.curve / 100) * size * 0.8 : 0;
  const wave = ex.shape === "wave" ? Math.abs(ex.curve / 100) * size * 0.5 : 0;
  const wild = (ex.chaos / 100) * size * 0.35 + (ex.roughness / 100) * size * 0.12;
  const stop = Math.max(0, ex.stopScale - 100) / 100 * size * 0.35;
  return { top: arch + wave + wild + stop * 0.4, bottom: dip + wave + wild + stop };
}

function letterColour(s: LogoSettings, ex: Ex, i: number, fg: string, accent: string): string {
  const own = s.readable ? "" : s.letters[i]?.colour;
  if (own) return own;
  if (ex.letterMode === "alternate") return i % 2 ? accent : fg;
  if (ex.letterMode === "cycle") return [fg, accent, fg][i % 3] ?? fg;
  return fg;
}

function renderName(
  s: LogoSettings,
  name: string,
  size: number,
  fg: string,
  accent: string,
  paper: string,
  x: number,
  y: number,
  anchor: "start" | "middle",
  idSuffix: string,
  editor: boolean,
): string {
  const ex = expressive(s);
  const chars = [...name];
  const total = nameWidth(name, size, s);
  const startX = anchor === "middle" ? x - total / 2 : x;
  const cx = startX + total / 2;
  const cy = y - size * 0.35;
  const defs: string[] = [];
  const parts: string[] = [];
  let cursor = startX;

  chars.forEach((ch, i) => {
    const adv = charAdvance(ch, size, s, ex);
    const t = chars.length > 1 ? i / (chars.length - 1) : 0.5;
    let lx = cursor + adv / 2;
    let ly = y;
    let rot = 0;
    let sx = s.letterWidth / 100;
    let sy = s.letterHeight / 100;

    if (ex.shape === "vertical") {
      lx = x;
      ly = y + i * size * 0.94 * (1 - ex.overlap / 220);
      rot = (seeded(i, 9) - 0.5) * ex.chaos * 0.4;
    } else if (ex.shape === "arch" || ex.shape === "curve") {
      const bend = ex.shape === "arch" ? 1 : 0.65;
      ly -= (ex.curve / 100) * size * 0.8 * bend * (1 - Math.pow(2 * t - 1, 2));
      rot += (2 * t - 1) * ex.curve * 0.32 * bend;
    } else if (ex.shape === "wave") {
      ly += Math.sin(t * Math.PI * 2) * (ex.curve / 100) * size * 0.45;
      rot += Math.cos(t * Math.PI * 2) * ex.curve * 0.22;
    } else if (ex.shape === "warp") {
      sy *= 1 + Math.sin(t * Math.PI) * (ex.curve / 100) * 0.85;
      sx *= 1 - Math.sin(t * Math.PI) * (ex.curve / 100) * 0.25;
      ly += Math.sin(t * Math.PI * 2) * (ex.curve / 100) * size * 0.12;
    }

    if (ex.chaos > 0) {
      ly += (seeded(i, 1) - 0.5) * (ex.chaos / 100) * size * 0.55;
      lx += (seeded(i, 2) - 0.5) * (ex.chaos / 100) * size * 0.3;
      rot += (seeded(i, 3) - 0.5) * ex.chaos * 0.65;
      const grow = 1 + (seeded(i, 4) - 0.5) * (ex.chaos / 100) * 0.8;
      sx *= grow;
      sy *= grow;
    }
    const jitterAmt = ex.treatment === "jitter" ? Math.max(ex.roughness, 35) : ex.roughness;
    if (jitterAmt > 0) {
      ly += (seeded(i, 5) - 0.5) * (jitterAmt / 100) * size * 0.16;
      rot += (seeded(i, 6) - 0.5) * jitterAmt * 0.14;
    }

    const own = s.readable ? undefined : s.letters[i];
    if (own) {
      lx += own.dx;
      ly += own.dy;
      rot += own.rot;
      sx *= own.scale;
      sy *= own.scale;
    }
    const isStop = ch === "." && i === chars.length - 1;
    if (isStop) {
      sx *= ex.stopScale / 100;
      sy *= ex.stopScale / 100;
    }
    const colour = isStop && ex.letterMode === "single" && !own?.colour ? accent : letterColour(s, ex, i, fg, accent);
    const opacity = ex.letterMode === "cycle" && i % 3 === 2 && !own?.colour ? 0.55 : 1;
    const transform = `translate(${lx.toFixed(1)} ${ly.toFixed(1)}) rotate(${rot.toFixed(1)}) skewX(${ex.skew}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`;
    const hit = editor
      ? `<rect x="${(-adv / 2).toFixed(1)}" y="${(-size * 0.88).toFixed(1)}" width="${Math.max(adv, size * 0.5).toFixed(1)}" height="${(size * 1.05).toFixed(1)}" fill="transparent"/>`
      : "";
    const text = (fill: string, dx = 0, dy = 0, op = opacity, extra = "") =>
      `<text x="${dx}" y="${dy}" text-anchor="middle" font-size="${size}" font-weight="${s.weight}" fill="${fill}" opacity="${op}" ${extra}>${esc(ch)}</text>`;

    let inner = "";
    if (ex.treatment === "collage" && ch !== " ") {
      const block = i % 2 ? fg : accent;
      const letterFill = own?.colour || paper;
      inner =
        `<rect x="${(-adv / 2 - 3).toFixed(1)}" y="${(-size * 0.82).toFixed(1)}" width="${(adv + 6).toFixed(1)}" height="${(size * 1.02).toFixed(1)}" fill="${block}" transform="rotate(${((seeded(i, 7) - 0.5) * 7).toFixed(1)})"/>` +
        text(letterFill);
    } else if (ex.treatment === "outline") {
      inner = text("none", 0, 0, opacity, `stroke="${colour}" stroke-width="${Math.max(1.6, size * 0.032).toFixed(1)}"`);
    } else if (ex.treatment === "glitch" && ch !== " ") {
      const off = 2.5 + ex.roughness / 9;
      inner =
        text(accent, -off, off * 0.4, 0.75) +
        text(fg, off, -off * 0.4, 0.55) +
        text(colour);
    } else if (ex.treatment === "cut" && ch !== " ") {
      const topId = `cut-top-${idSuffix}-${i}`;
      const botId = `cut-bot-${idSuffix}-${i}`;
      const slice = -size * 0.34;
      defs.push(
        `<clipPath id="${topId}"><rect x="${-size}" y="${-size * 1.2}" width="${size * 2}" height="${size * 1.2 + slice}"/></clipPath>`,
        `<clipPath id="${botId}"><rect x="${-size}" y="${slice}" width="${size * 2}" height="${size * 1.4}"/></clipPath>`,
      );
      const shift = 3 + ex.roughness / 8;
      inner =
        `<g clip-path="url(#${topId})">${text(colour, shift, 0)}</g>` +
        `<g clip-path="url(#${botId})">${text(colour, -shift * 0.6, 0)}</g>`;
    } else {
      inner = text(colour);
    }

    parts.push(
      `<g ${editor ? `data-drag="letter:${i}" style="cursor:grab;touch-action:none"` : ""} transform="${transform}">${hit}${inner}</g>`,
    );
    cursor += adv;
  });

  const filter =
    ex.treatment === "grain" || ex.treatment === "stamp"
      ? ` filter="url(#rough-${idSuffix})"`
      : "";
  const stampBorder =
    ex.treatment === "stamp" && ex.shape !== "vertical"
      ? `<rect x="${(startX - 26).toFixed(1)}" y="${(y - size * 1.02).toFixed(1)}" width="${(total + 52).toFixed(1)}" height="${(size * 1.42).toFixed(1)}" fill="none" stroke="${accent}" stroke-width="5"/><rect x="${(startX - 15).toFixed(1)}" y="${(y - size * 0.91).toFixed(1)}" width="${(total + 30).toFixed(1)}" height="${(size * 1.2).toFixed(1)}" fill="none" stroke="${accent}" stroke-width="2.5"/>`
      : "";
  const wholeRot = ex.rotation + (ex.treatment === "stamp" ? -2.5 : 0);
  return `${defs.length ? `<defs>${defs.join("")}</defs>` : ""}<g transform="rotate(${wholeRot} ${cx.toFixed(1)} ${cy.toFixed(1)})"${filter}>${stampBorder}${parts.join("")}</g>`;
}

type El = LogoSettings["elements"]["tagline"];

function elementWrap(kind: string, el: El, cx: number, cy: number, inner: string, editor: boolean): string {
  if (!inner) return "";
  return `<g ${editor ? `data-drag="${kind}" style="cursor:grab;touch-action:none"` : ""} transform="translate(${el.dx} ${el.dy}) rotate(${el.rot} ${cx} ${cy})">${inner}</g>`;
}

/** lyric / tagline words woven through, around, under or beside the name. */
function renderWords(
  s: LogoSettings,
  fg: string,
  accent: string,
  cx: number,
  cy: number,
  nameW: number,
  size: number,
  idSuffix: string,
  editor: boolean,
): string {
  const words = applyCase(s.words.trim(), s.case === "title" ? "lower" : s.case);
  if (!words || s.readable) return "";
  const el = s.elements.words;
  const base = Math.max(26, Math.min(size * 0.52, (nameW * 1.7) / Math.max(6, words.length)));
  const fontSize = base * el.scale;
  const pairFamily = s.pairFont ? ` font-family="${esc(s.pairFontSource === "google" ? s.pairFont : s.pairFont.split(",")[0]?.replace(/['"]/g, "") ?? s.pairFont)}"` : "";
  const attrs = `font-size="${fontSize.toFixed(1)}" font-weight="600" letter-spacing="${(fontSize * 0.08).toFixed(1)}" fill="${accent}"${pairFamily}`;
  let inner = "";
  if (s.wordsPlace === "through") {
    inner = `<text x="${cx}" y="${cy + fontSize * 0.34}" text-anchor="middle" transform="rotate(-5 ${cx} ${cy})" ${attrs}>${esc(words)}</text>`;
  } else if (s.wordsPlace === "around") {
    const r = Math.max(nameW / 2 + 46, 190);
    inner =
      `<defs><path id="words-arc-${idSuffix}" d="M ${cx - r},${cy + 30} A ${r},${r * 0.72} 0 0,1 ${cx + r},${cy + 30}" fill="none"/></defs>` +
      `<text ${attrs}><textPath href="#words-arc-${idSuffix}" startOffset="50%" text-anchor="middle">${esc(words)}</textPath></text>`;
  } else if (s.wordsPlace === "side") {
    inner = `<text x="${cx - nameW / 2 - 44}" y="${cy}" text-anchor="middle" transform="rotate(-90 ${cx - nameW / 2 - 44} ${cy})" ${attrs}>${esc(words)}</text>`;
  } else {
    inner = `<text x="${cx}" y="${cy + size * 1.05}" text-anchor="middle" ${attrs}>${esc(words)}</text>`;
  }
  void fg;
  return elementWrap("words", el, cx, cy, inner, editor);
}

function roughFilter(s: LogoSettings, idSuffix: string): string {
  const ex = expressive(s);
  if (ex.treatment !== "grain" && ex.treatment !== "stamp") return "";
  const scale = ex.treatment === "stamp" ? 4 + ex.roughness / 7 : 2.5 + ex.roughness / 6;
  return `<defs><filter id="rough-${idSuffix}" x="-8%" y="-8%" width="116%" height="116%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${scale.toFixed(1)}"/></filter></defs>`;
}

// ---- randomise, with locks ----------------------------------------------------

export const LOGO_LOCKS = [
  { id: "layout", label: "layout." },
  { id: "style", label: "colours + font." },
  { id: "shape", label: "shape." },
  { id: "treatment", label: "treatment." },
  { id: "icon", label: "icon." },
  { id: "motif", label: "your image." },
  { id: "fontmark", label: "font as image." },
  { id: "letters", label: "letters." },
  { id: "words", label: "words." },
] as const;

export function randomLogo(
  current: LogoSettings,
  guide: SheetData["guide"],
  rand: () => number = Math.random,
): LogoSettings {
  const locks = new Set(current.locks);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)] as T;
  const range = (lo: number, hi: number) => Math.round(lo + rand() * (hi - lo));
  let next: LogoSettings = { ...current, readable: false };

  if (!locks.has("style")) {
    const styleId = pick(LOGO_STYLES).id;
    next = applyLogoStyle(next, styleId, guide);
  }
  if (!locks.has("layout")) next.layout = pick(["wordmark", "wordmark", "stacked", "badge", "monogram"] as const);
  if (!locks.has("shape")) {
    next.shape = pick(["straight", "arch", "curve", "wave", "warp", "arch", "wave"] as const);
    next.curve = next.shape === "straight" ? 0 : range(18, 78) * (rand() < 0.18 ? -1 : 1);
  }
  if (!locks.has("treatment")) {
    next.treatment = pick(["clean", "outline", "cut", "glitch", "grain", "stamp", "jitter", "collage"] as const);
    next.roughness = range(15, 85);
  }
  if (!locks.has("icon")) {
    next.icon = pick(LOGO_ICON_IDS);
    next.iconScale = Math.round((0.7 + rand() * 0.8) * 100) / 100;
    next.iconColour = pick(["accent", "ink"] as const);
  }
  if (!locks.has("motif") && hasLogoImage(next)) {
    // randomise how the uploaded image is treated, never the image itself.
    next.image = {
      ...next.image,
      treatment: pick(["silhouette", "stencil", "outline", "edges", "halftone", "duotone", "cutout"] as const),
      mask: pick(["none", "none", "circle", "arch", "square", "diamond", "blob"] as const),
      colour: pick(["ink", "ink", "accent"] as const),
    };
  }
  if (!locks.has("letters")) {
    next.chaos = pick([0, 0, range(8, 55)]);
    next.overlap = pick([0, 0, range(6, 42)]);
    next.letterHeight = range(82, 155);
    next.letterWidth = range(82, 125);
    next.rotation = pick([0, 0, range(-7, 7)]);
    next.skew = pick([0, 0, range(-14, 14)]);
    next.stopScale = pick([100, 100, range(160, 340)]);
    next.letterMode = pick(["single", "single", "alternate", "cycle"] as const);
    next.weight = pick([300, 400, 500, 650, 800]);
    next.spacing = Math.round((rand() * 0.14 - 0.02) * 100) / 100;
    next.letters = [];
  }
  if (!locks.has("fontmark")) {
    next.fontMark = {
      ...next.fontMark,
      mode: pick(["none", "none", "cropped", "interlock", "ligature", "filled", "negative", "outline"] as const),
      fill: pick(["image", "accent", "stripes", "dots", "halftone"] as const),
      shape: pick(["square", "square", "circle", "arch"] as const),
      cropX: range(-24, 24),
      cropY: range(-18, 18),
      cropZoom: range(125, 210),
      overlap: range(24, 62),
    };
  }
  if (!locks.has("style") && rand() < 0.45) {
    const f = pick(SUGGESTED_FONTS);
    next.font = f.name;
    next.fontSource = "google";
    next.weight = f.weight;
    next.pairFont = f.pair;
    next.pairFontSource = "google";
  }
  if (!locks.has("words")) {
    next.wordsPlace = pick(["through", "around", "under", "side"] as const);
  }
  return next;
}

// ---- colourways --------------------------------------------------------------

export type LogoColourway = { bg: string | null; fg: string; accent: string };

export function logoColourway(
  rawSettings: LogoSettings,
  kind: "guide" | "transparent" | "black" | "white" | "reversed" | "mono",
): LogoColourway {
  const settings = {
    ...rawSettings,
    paper: safeColour(rawSettings.paper, "#e8e2d8"),
    ink: safeColour(rawSettings.ink, "#231a15"),
    accent: safeColour(rawSettings.accent, "#8a5240"),
  };
  switch (kind) {
    case "transparent":
      return { bg: null, fg: settings.ink, accent: settings.accent };
    case "black":
      return { bg: null, fg: "#111111", accent: "#111111" };
    case "white":
      return { bg: null, fg: "#ffffff", accent: "#ffffff" };
    case "reversed":
      return { bg: settings.ink, fg: settings.paper, accent: settings.accent };
    case "mono":
      return { bg: settings.paper, fg: settings.ink, accent: settings.ink };
    default:
      return { bg: settings.paper, fg: settings.ink, accent: settings.accent };
  }
}

// ---- the svg builder -----------------------------------------------------------

export function logoSvg(
  rawSettings: LogoSettings,
  rawColourway: LogoColourway,
  idSuffix = "logo",
  editor = false,
): string {
  const settings = sanitizeLogoSettings(rawSettings);
  const colourway: LogoColourway = {
    bg: rawColourway.bg === null ? null : safeColour(rawColourway.bg, "#e8e2d8"),
    fg: safeColour(rawColourway.fg, "#231a15"),
    accent: safeColour(rawColourway.accent, "#8a5240"),
  };
  const name = logoDisplayName(settings);
  const tagline = displayTagline(settings);
  const initials = applyCase(logoInitials(settings.name), settings.case === "as-typed" ? "lower" : settings.case);
  const family = settings.font;
  const { bg, fg, accent } = colourway;
  const paper = bg ?? settings.paper;
  const iconColour = settings.iconColour === "ink" ? fg : accent;
  const ex = expressive(settings);
  const els = settings.elements;
  const fontMarkOn = hasFontMark(settings);
  const imageOn = hasLogoImage(settings) && !fontMarkOn;

  let w = 720;
  let h = 720;
  let body = "";

  const taglineText = (x: number, y: number, anchor: "start" | "middle", size = 33) => {
    if (!tagline) return "";
    const fontSize = size * els.tagline.scale;
    return elementWrap(
      "tagline",
      els.tagline,
      x,
      y,
      `<text x="${x}" y="${y}" ${anchor === "middle" ? 'text-anchor="middle"' : ""} font-size="${fontSize.toFixed(1)}" font-weight="400" letter-spacing="${(0.16 * fontSize).toFixed(1)}" fill="${fg}" opacity="0.78"${settings.pairFont ? ` font-family="${esc(settings.pairFontSource === "google" ? settings.pairFont : settings.pairFont.split(",")[0]?.replace(/['"]/g, "") ?? settings.pairFont)}"` : ""}>${esc(tagline)}</text>`,
      editor,
    );
  };
  const iconAt = (x: number, y: number, size: number) =>
    elementWrap(
      "icon",
      els.icon,
      x + size / 2,
      y + size / 2,
      iconSvg(settings.icon, x + (size - size * els.icon.scale) / 2, y + (size - size * els.icon.scale) / 2, size * els.icon.scale, iconColour),
      editor,
    );
  // the image mark rides in the old motif element slot, so drag / pinch /
  // sliders / saved positions keep working. label says image everywhere.
  const imageAt = (cx: number, cy: number, size: number) => {
    if (!imageOn && !fontMarkOn) return "";
    const drawn = size * els.motif.scale;
    return elementWrap(
      "motif",
      els.motif,
      cx,
      cy,
      fontMarkOn
        ? fontMarkSvg(settings, cx, cy, drawn, fg, accent, paper, idSuffix)
        : imageMarkSvg(settings, cx, cy, drawn, fg, accent, paper, idSuffix),
      editor,
    );
  };

  if (settings.layout === "wordmark") {
    const size = ex.shape === "vertical" ? 104 : 118;
    const pad = 48;
    const iconSize = imageOn ? 0 : settings.icon === "none" ? 0 : 118 * settings.iconScale;
    const markSize = imageOn || fontMarkOn ? 168 : iconSize;
    const gap = markSize ? 38 : 0;
    const nW = nameWidth(name, size, settings);
    const room = nameRoom(size, settings);
    const verticalH = ex.shape === "vertical" ? [...name].length * size * 0.94 : 0;
    const topExtra = room.top + (settings.words && settings.wordsPlace === "around" && !settings.readable ? 84 : 0);
    const bottomExtra = room.bottom + (settings.words && settings.wordsPlace === "under" && !settings.readable ? 74 : 0);
    const textX = pad + markSize + gap + (settings.words && settings.wordsPlace === "side" && !settings.readable ? 56 : 0);
    w = Math.round(textX + nW + pad);
    const nameY = 126 + topExtra;
    h = Math.round(Math.max(tagline ? 252 : 200, verticalH + 150, markSize + 72) + topExtra + bottomExtra);
    const nameCx = textX + nW / 2;
    const nameCy = nameY - size * 0.35 + (ex.shape === "vertical" ? verticalH / 2 : 0);
    body = `
      ${imageOn || fontMarkOn ? imageAt(pad + markSize / 2, h / 2, markSize) : iconSize ? iconAt(pad, (h - iconSize) / 2, iconSize) : ""}
      ${renderName(settings, name, size, fg, accent, paper, ex.shape === "vertical" ? textX + nW / 2 : textX, nameY, ex.shape === "vertical" ? "middle" : "start", idSuffix, editor)}
      ${tagline && ex.shape !== "vertical" ? `<rect x="${textX + 3}" y="${nameY + 26 + room.bottom * 0.4}" width="72" height="7" fill="${accent}"/>${taglineText(textX, nameY + 86 + room.bottom * 0.4, "start")}` : ""}
      ${renderWords(settings, fg, accent, nameCx, nameCy, nW, size, idSuffix, editor)}`;
  } else if (settings.layout === "stacked") {
    w = 760;
    const iconSize = imageOn ? 0 : settings.icon === "none" ? 0 : 168 * settings.iconScale;
    const markSize = imageOn || fontMarkOn ? 228 : iconSize;
    const size = fitFontSize(name, 660, 108, settings);
    const nW = nameWidth(name, size, settings);
    const room = nameRoom(size, settings);
    const top = 52 + room.top * 0.4 + (settings.words && settings.wordsPlace === "around" && !settings.readable ? 70 : 0);
    const nameY = top + (markSize ? markSize + 44 : 30) + size * 0.92 + room.top * 0.6;
    const ruleY = nameY + 36 + room.bottom * 0.5;
    const tagY = ruleY + 60;
    h = Math.round((tagline ? tagY : ruleY) + 54 + room.bottom * 0.5 + (settings.words && settings.wordsPlace === "under" && !settings.readable ? 70 : 0));
    body = `
      ${imageOn || fontMarkOn ? imageAt(w / 2, top + markSize / 2, markSize) : iconSize ? iconAt((w - iconSize) / 2, top, iconSize) : ""}
      ${renderName(settings, name, size, fg, accent, paper, w / 2, nameY, "middle", idSuffix, editor)}
      <rect x="${w / 2 - 60}" y="${ruleY}" width="120" height="8" fill="${accent}"/>
      ${taglineText(w / 2, tagY, "middle", 32)}
      ${renderWords(settings, fg, accent, w / 2, nameY - size * 0.35, nW, size, idSuffix, editor)}`;
  } else if (settings.layout === "badge") {
    w = 720;
    h = 720;
    const cx = 360;
    const cy = 360;
    const nameSize = Math.max(34, Math.min(66, Math.floor(760 / Math.max(6, name.length * 0.72))));
    const bottomText = settings.words.trim() && !settings.readable ? applyCase(settings.words.trim(), "lower") : tagline;
    const tagSize = bottomText
      ? Math.max(24, Math.min(40, Math.floor(700 / Math.max(8, bottomText.length * 0.78))))
      : 32;
    const centre = imageOn || fontMarkOn
      ? imageAt(cx, cy, 240)
      : settings.icon !== "none"
        ? iconAt(cx - 95 * settings.iconScale, cy - 95 * settings.iconScale, 190 * settings.iconScale)
        : `<text x="${cx}" y="${cy + 58}" text-anchor="middle" font-size="168" font-weight="${settings.weight}" fill="${fg}">${esc(initials)}${settings.fullStop ? `<tspan fill="${accent}">.</tspan>` : ""}</text>`;
    const filter = ex.treatment === "grain" || ex.treatment === "stamp" ? ` filter="url(#rough-${idSuffix})"` : "";
    body = `
      <defs>
        <path id="badge-top-${idSuffix}" d="M ${cx - 252},${cy} A 252,252 0 0,1 ${cx + 252},${cy}" fill="none"/>
        <path id="badge-bottom-${idSuffix}" d="M ${cx - 238},${cy} A 238,238 0 0,0 ${cx + 238},${cy}" fill="none"/>
      </defs>
      <g transform="rotate(${ex.rotation} ${cx} ${cy})"${filter}>
      <circle cx="${cx}" cy="${cy}" r="338" fill="none" stroke="${fg}" stroke-width="7"/>
      <circle cx="${cx}" cy="${cy}" r="312" fill="none" stroke="${accent}" stroke-width="3"/>
      <text font-size="${nameSize}" font-weight="${settings.weight}" letter-spacing="${(settings.spacing * nameSize).toFixed(1)}" fill="${ex.treatment === "outline" ? "none" : fg}" ${ex.treatment === "outline" ? `stroke="${fg}" stroke-width="1.8"` : ""}><textPath href="#badge-top-${idSuffix}" startOffset="50%" text-anchor="middle">${esc(name)}</textPath></text>
      ${bottomText ? `<text font-size="${tagSize}" font-weight="400" letter-spacing="${(0.14 * tagSize).toFixed(1)}" fill="${accent}"><textPath href="#badge-bottom-${idSuffix}" startOffset="50%" text-anchor="middle">${esc(bottomText)}</textPath></text>` : ""}
      <circle cx="${cx - 272}" cy="${cy}" r="8" fill="${accent}"/>
      <circle cx="${cx + 272}" cy="${cy}" r="8" fill="${accent}"/>
      ${centre}
      </g>`;
  } else if (settings.layout === "monogram") {
    w = 720;
    const iconSize = imageOn ? 0 : settings.icon === "none" ? 0 : 92 * settings.iconScale;
    const markSize = imageOn || fontMarkOn ? 172 : iconSize;
    const monoSize = initials.length > 2 ? 250 : 320;
    const nameSize = fitFontSize(name, 600, 54, settings, 0.1);
    const room = nameRoom(monoSize, settings);
    const top = 56 + room.top * 0.3;
    const monoY = top + (markSize ? markSize + 30 : 40) + monoSize * 0.82 + room.top * 0.5;
    const ruleY = monoY + 46 + room.bottom * 0.4;
    const nameY = ruleY + 76;
    const tagY = nameY + 54;
    h = Math.round((tagline ? tagY : nameY) + 58 + room.bottom * 0.4);
    body = `
      ${imageOn || fontMarkOn ? imageAt(w / 2, top + markSize / 2, markSize) : iconSize ? iconAt((w - iconSize) / 2, top, iconSize) : ""}
      ${renderName(settings, initials + (settings.fullStop ? "." : ""), monoSize, fg, accent, paper, w / 2, monoY, "middle", idSuffix, editor)}
      <rect x="${w / 2 - 60}" y="${ruleY}" width="120" height="8" fill="${accent}"/>
      <text x="${w / 2}" y="${nameY}" text-anchor="middle" font-size="${nameSize}" font-weight="400" letter-spacing="${(0.1 * nameSize).toFixed(1)}" fill="${fg}">${esc(name)}</text>
      ${taglineText(w / 2, tagY, "middle", 30)}
      ${renderWords(settings, fg, accent, w / 2, monoY - monoSize * 0.35, nameWidth(initials, monoSize, settings), monoSize, idSuffix, editor)}`;
  } else {
    // icon only (your image takes the stage if one is chosen)
    w = 720;
    h = 720;
    if (imageOn || fontMarkOn) {
      body = imageAt(w / 2, h / 2 - 30, 470);
    } else if (settings.icon !== "none") {
      const size = 520 * settings.iconScale;
      body = iconAt((w - size) / 2, (h - size) / 2, size);
    } else {
      const monoSize = initials.length > 2 ? 300 : 380;
      body = renderName(settings, initials + (settings.fullStop ? "." : ""), monoSize, fg, accent, paper, w / 2, h / 2 + monoSize * 0.36, "middle", idSuffix, editor);
    }
    body += renderWords(settings, fg, accent, w / 2, h - 120, 420, 90, idSuffix, editor);
  }

  const frame =
    settings.frame === "line"
      ? `<rect x="14" y="14" width="${w - 28}" height="${h - 28}" fill="none" stroke="${accent}" stroke-width="5"/>`
      : settings.frame === "double"
        ? `<rect x="14" y="14" width="${w - 28}" height="${h - 28}" fill="none" stroke="${fg}" stroke-width="5"/><rect x="30" y="30" width="${w - 60}" height="${h - 60}" fill="none" stroke="${accent}" stroke-width="3"/>`
        : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${esc(family)}">
  ${roughFilter(settings, idSuffix)}
  ${bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ""}
  ${body}
  ${frame}
</svg>`;
}

export function logoSvgSize(svg: string): { w: number; h: number } {
  const m = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
  return { w: Number(m?.[1] ?? 720), h: Number(m?.[2] ?? 720) };
}
