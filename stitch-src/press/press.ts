// press. shared logic: versions, visible sections, pitch email, a4 export.
// blank is omitted everywhere. nothing is invented: a quote without a
// source does not appear, a song without a title does not appear.

import { bytesToBase64 } from "../shell/sdk";
import type { ApiResponse } from "./api";
import type { api } from "./api";

export type Sheet = ApiResponse<typeof api, "listSheets">["sheets"][number];
export type SheetData = Sheet["data"];
export type Version = "radio" | "venue" | "blog";

export const VERSIONS: { id: Version; label: string; hint: string }[] = [
  { id: "radio", label: "radio.", hint: "release first, then songs and the short bio. contact at the foot." },
  { id: "venue", label: "venue.", hint: "live proof first. booking contact heads the foot of the page." },
  { id: "blog", label: "blog.", hint: "long bio and quotes first. contact at the foot." },
];

export function blankData(): SheetData {
  return {
    artist: "",
    oneLine: "",
    location: "",
    bioShort: "",
    bioLong: "",
    songs: [
      { title: "", link: "", note: "" },
      { title: "", link: "", note: "" },
      { title: "", link: "", note: "" },
    ],
    release: { title: "", kind: "", date: "", link: "", note: "" },
    live: ["", "", "", ""],
    quotes: [
      { quote: "", source: "", link: "" },
      { quote: "", source: "", link: "" },
      { quote: "", source: "", link: "" },
    ],
    contact: { email: "", booking: "", phone: "" },
    socials: { instagram: "", youtube: "", spotify: "", bandcamp: "", website: "" },
    credits: "",
    photoCredit: "",
    photoBw: true,
    pitchIntro: { radio: "", venue: "", blog: "" },
    prep: {
      genre: "",
      label: "",
      isrc: "",
      upc: "",
      language: "",
      explicit: "",
      copyright: "",
      publishing: "",
      distributor: "",
      done: [],
      canvaLink: "",
    },
    templates: [],
    guide: {
      paper: "#e8e2d8",
      ink: "#231a15",
      accent: "#8a5240",
      font: "Jost",
      fontSource: "google",
      lowercase: true,
      fullStops: true,
      margin: 7,
      imagery: "black and white photos. real rooms, real people. no stock, no filters.",
      voiceDo: "plain words. short sentences. say the true thing.",
      voiceDont: "no hype. no invented numbers. no exclamation marks.",
    },
    writing: {
      style: "plain",
      tone: "friendly",
      bioLength: "short",
      audience: "everyone",
      voice: "third",
      crazy: "",
      era: "",
      readablePress: true,
    },
    launch: { at: "", done: [], links: {} },
    extra: {
      presave: "",
      hostedUrl: "",
      gigs: [],
      coldTest: { testers: [] },
      nameCheck: [],
      clock: { done: [], moved: {}, alarmTime: "09:00", custom: [] },
      distributor: {
        choice: "", otherName: "", uploadUrl: "", status: "",
        spotifyLink: "", appleLink: "", lyrics: "", checks: [],
      },
    },
    logo: {
      name: "",
      tagline: "",
      showTagline: true,
      style: "dan",
      layout: "wordmark",
      icon: "disc",
      iconColour: "accent",
      font: "Jost",
      fontSource: "google",
      pairFont: "",
      pairFontSource: "google",
      fontMark: { mode: "none", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 38 },
      customFont: { name: "", family: "", src: "" },
      paper: "#e8e2d8",
      ink: "#231a15",
      accent: "#8a5240",
      case: "lower",
      weight: 320,
      spacing: 0,
      iconScale: 1,
      fullStop: true,
      frame: "none",
      align: "left",
      shape: "straight",
      treatment: "clean",
      motif: "none",
      words: "",
      wordsPlace: "through",
      chaos: 0,
      roughness: 0,
      overlap: 0,
      curve: 0,
      letterHeight: 100,
      letterWidth: 100,
      rotation: 0,
      skew: 0,
      stopScale: 100,
      readable: false,
      snap: true,
      letterMode: "single",
      letters: [],
      elements: {
        tagline: { dx: 0, dy: 0, rot: 0, scale: 1 },
        words: { dx: 0, dy: 0, rot: 0, scale: 1 },
        icon: { dx: 0, dy: 0, rot: 0, scale: 1 },
        motif: { dx: 0, dy: 0, rot: 0, scale: 1 },
      },
      locks: [],
      image: {
        src: "", name: "", description: "", treatment: "none", mask: "none",
        mode: "corners", colour: "ink", threshold: 50, detail: 48, invert: false,
        cropZoom: 100, cropX: 0, cropY: 0, colours: [], path: "", edgePath: "",
        tones: "", cols: 0, rows: 0, coverage: 0,
      },
      useOnSheet: false,
      useInPrep: true,
      variants: [],
    },
  };
}

// ---- style dropdowns -------------------------------------------------------
// writing style, tone, length, audience, voice, genre, and the crazy
// styles for social / cover / poster. choices are recorded on the sheet
// and in the style guide. drafts built from them are scaffolding only:
// facts come from the sheet, gaps stay as [brackets] to fill in.

export type Writing = SheetData["writing"];
export type CrazyStyle = Writing["crazy"];

export const WRITING_STYLES: { id: Writing["style"]; label: string; hint: string }[] = [
  { id: "plain", label: "plain.", hint: "short sentences. say the true thing." },
  { id: "warm", label: "warm.", hint: "human and close. made by a person." },
  { id: "dry", label: "dry.", hint: "understated. no selling." },
  { id: "bold", label: "bold.", hint: "confident, short, front foot." },
  { id: "poetic", label: "poetic.", hint: "image first, facts still true." },
  { id: "factual", label: "factual.", hint: "who, what, where, when. nothing else." },
];

export const TONES: { id: Writing["tone"]; label: string }[] = [
  { id: "friendly", label: "friendly." },
  { id: "formal", label: "formal." },
  { id: "playful", label: "playful." },
  { id: "serious", label: "serious." },
  { id: "deadpan", label: "deadpan." },
  { id: "enthusiastic", label: "enthusiastic." },
];

export const BIO_LENGTHS: { id: Writing["bioLength"]; label: string; aim: string }[] = [
  { id: "one-line", label: "one line.", aim: "aim 10–15 words" },
  { id: "short", label: "short.", aim: "aim 30–50 words" },
  { id: "standard", label: "standard.", aim: "aim 60–90 words" },
  { id: "long", label: "long.", aim: "aim 100–150 words" },
];

export const AUDIENCES: { id: Writing["audience"]; label: string }[] = [
  { id: "everyone", label: "everyone." },
  { id: "radio", label: "radio." },
  { id: "venues", label: "venues." },
  { id: "press", label: "blogs and press." },
  { id: "fans", label: "fans." },
  { id: "promoters", label: "promoters." },
  { id: "sync", label: "sync and film." },
];

export const VOICES: { id: Writing["voice"]; label: string }[] = [
  { id: "third", label: "third person. (name)" },
  { id: "first", label: "first person. (i)" },
  { id: "we", label: "we." },
  { id: "direct", label: "direct. (you)" },
];

export const GENRES = [
  "ambient hip hop",
  "hip hop",
  "electronic",
  "indie",
  "folk",
  "rock",
  "pop",
  "jazz",
  "soul / r&b",
  "classical",
  "experimental",
  "punk",
  "metal",
  "country",
  "dance",
  "spoken word",
];

export const CRAZY_STYLES: {
  id: Exclude<CrazyStyle, "">;
  label: string;
  prompt: string;
  font: string;
  paper: string;
  ink: string;
  accent: string;
  rotate: number;
  uppercase: boolean;
}[] = [
  { id: "glitch", label: "glitch.", prompt: "digital glitch art, sliced offset layers, rgb split, scan lines, corrupted pixels", font: "'Courier New', monospace", paper: "#101014", ink: "#e8e8f0", accent: "#ff2e88", rotate: 0, uppercase: false },
  { id: "photocopy-zine", label: "photocopy zine.", prompt: "photocopied zine page, harsh black and white contrast, grain, cut-and-paste type, stapled diy flyer", font: "'Courier New', monospace", paper: "#f2f2ee", ink: "#111111", accent: "#111111", rotate: -1.2, uppercase: false },
  { id: "rave-flyer", label: "rave flyer.", prompt: "90s rave flyer, fluorescent colours on black, warped bold type, starbursts, warehouse party energy", font: "Impact, 'Arial Black', sans-serif", paper: "#0d0d12", ink: "#f5f500", accent: "#ff2ea6", rotate: -2, uppercase: true },
  { id: "brutalist", label: "brutalist.", prompt: "brutalist graphic design, raw concrete grey, huge monospace type, hard grid, no decoration", font: "'Courier New', monospace", paper: "#b8b4ac", ink: "#141414", accent: "#141414", rotate: 0, uppercase: true },
  { id: "chrome", label: "chrome.", prompt: "liquid chrome 3d lettering, reflective silver metal, y2k, dark background, high shine", font: "'Arial Black', Arial, sans-serif", paper: "#14161c", ink: "#dfe6ee", accent: "#9fb4c8", rotate: 0, uppercase: false },
  { id: "acid", label: "acid.", prompt: "acid house smiley energy, neon yellow and black, melting shapes, 1988 warehouse poster", font: "'Arial Black', Arial, sans-serif", paper: "#f5e900", ink: "#111111", accent: "#111111", rotate: 1.5, uppercase: true },
  { id: "medieval", label: "medieval.", prompt: "medieval illuminated manuscript, parchment, blackletter calligraphy, gold leaf, hand-drawn borders", font: "Georgia, 'Times New Roman', serif", paper: "#e9dcbc", ink: "#2b1d10", accent: "#8a2b1d", rotate: 0, uppercase: false },
  { id: "space", label: "space.", prompt: "deep space, stars and nebula, retro sci-fi poster, small figure against the vast dark", font: "system-ui, sans-serif", paper: "#05070f", ink: "#e8ecf5", accent: "#7fd4ff", rotate: 0, uppercase: false },
  { id: "underwater", label: "underwater.", prompt: "underwater scene, blue-green light rays, bubbles, slow drifting shapes, calm and submerged", font: "Georgia, serif", paper: "#0b3542", ink: "#dff3f2", accent: "#5fd0c5", rotate: 0, uppercase: false },
  { id: "western-wanted", label: "western wanted.", prompt: "wild west wanted poster, aged paper, wood type lettering, engraved portrait frame, reward notice", font: "Georgia, 'Times New Roman', serif", paper: "#e3d3ae", ink: "#33241a", accent: "#7a4a21", rotate: -0.6, uppercase: true },
  { id: "tabloid", label: "tabloid.", prompt: "british tabloid front page, huge condensed headlines, red banner, shouty layout, newsprint", font: "Impact, 'Arial Narrow', sans-serif", paper: "#f7f5ef", ink: "#111111", accent: "#c8102e", rotate: 0, uppercase: true },
  { id: "dada-collage", label: "dada collage.", prompt: "dada collage, cut-up newspaper type at angles, random fragments, photomontage, anti-design", font: "Georgia, serif", paper: "#ece5d4", ink: "#1c1c1c", accent: "#b3392b", rotate: 2.2, uppercase: false },
];

export function crazyDef(id: string) {
  return CRAZY_STYLES.find((c) => c.id === id) ?? null;
}

/** crazy reaches the press sheet only when the readable toggle is off. */
export function sheetCrazy(data: SheetData) {
  return data.writing.readablePress ? null : crazyDef(data.writing.crazy);
}

// ---- musical eras, up to the 1950s ----------------------------------------
// one dropdown, deep matching: open google font, colours, texture, layout,
// writing voice, image prompt and guide notes per era. picking an era
// previews it and records the choice; applying it writes the guide.

export type EraStyle = Exclude<Writing["era"], "">;
export type Texture = "speckle" | "halftone" | "rays" | "stripes" | "vignette" | "grain" | "none";

export const ERA_STYLES: {
  id: EraStyle;
  label: string;
  years: string;
  font: string;
  paper: string;
  ink: string;
  accent: string;
  texture: Texture;
  effect: string;
  layout: string;
  voice: string;
  flavour: (base: string, artist: string) => string;
  prompt: string;
  imagery: string;
  notes: string;
}[] = [
  {
    id: "medieval-chant", label: "medieval chant.", years: "c. 800–1400",
    font: "UnifrakturMaguntia", paper: "#eadfc2", ink: "#2b1d10", accent: "#8a2b1d",
    texture: "speckle", effect: "parchment speckle, red initial letters, ruled staff lines",
    layout: "centred column, wide margins, one red initial, nothing competing",
    voice: "plainchant plainness. short lines, sung slowly, no ornament in the words",
    flavour: (b) => `here beginneth. ${b}`,
    prompt: "illuminated manuscript page, parchment, blackletter calligraphy, red and gold initials, neume chant notation, hand-drawn border",
    imagery: "parchment, stone, candlelight. no modern objects, no photographs.",
    notes: "chant is one line, sung together. keep layouts to one column and let the red initial do the work. type is decoration here — keep body text in a readable face.",
  },
  {
    id: "renaissance", label: "renaissance.", years: "c. 1400–1600",
    font: "Cormorant Garamond", paper: "#f0e7d3", ink: "#33261a", accent: "#7a5c2e",
    texture: "speckle", effect: "laid paper, fine rules, small caps, generous leading",
    layout: "symmetrical, centred title, balanced blocks, quiet borders",
    voice: "measured and courteous. balanced sentences, nothing shouted",
    flavour: (b) => b,
    prompt: "renaissance print shop broadside, letterpress on laid paper, woodcut ornament, balanced classical layout, sepia ink",
    imagery: "woodcut and engraving. instruments, architecture, hands. muted earth colours.",
    notes: "proportion is the point: symmetrical layouts, centred titles, one ornament at most. gold is an accent, never a background.",
  },
  {
    id: "baroque", label: "baroque.", years: "c. 1600–1750",
    font: "Playfair Display", paper: "#efe6d8", ink: "#241a12", accent: "#6e1423",
    texture: "vignette", effect: "deep vignette, ornate rules, dramatic contrast",
    layout: "grand title, layered blocks, ornament in the corners",
    voice: "ornate but precise. longer sentences, every clause earning its place",
    flavour: (b) => b,
    prompt: "baroque concert poster, engraved ornament, dramatic chiaroscuro, deep red and gold on cream, grand serif type",
    imagery: "engraving, candlelit rooms, instruments close up. drama through light, not clutter.",
    notes: "baroque loves ornament, so ration it: corners and rules only, body text stays plain. deep red accent, never bright red.",
  },
  {
    id: "classical", label: "classical.", years: "c. 1750–1820",
    font: "EB Garamond", paper: "#f4f1e8", ink: "#1f1d1a", accent: "#44506b",
    texture: "none", effect: "clean rules, small caps, even spacing, no texture",
    layout: "strict grid, left aligned, hairline rules between sections",
    voice: "clear and balanced. say it once, in order, then stop",
    flavour: (b) => b,
    prompt: "classical era concert programme, elegant serif type, hairline rules, restrained layout, cream paper, navy accent",
    imagery: "portraits and instruments, evenly lit. nothing dramatic, nothing cropped tight.",
    notes: "clarity over character: hairlines, small caps, even margins. if it looks decorated, take something away.",
  },
  {
    id: "romantic", label: "romantic.", years: "c. 1820–1900",
    font: "Italiana", paper: "#ece5da", ink: "#2a2320", accent: "#5d4a63",
    texture: "vignette", effect: "soft vignette, italic accents, flowing rules",
    layout: "title high, text low, large empty sky of paper between",
    voice: "feeling first, facts intact. weather, rooms, longing — then the details",
    flavour: (b) => b,
    prompt: "romantic era lithograph poster, misty landscape, elegant thin serif type, muted violet and grey, lots of empty sky",
    imagery: "landscape, weather, distance. the artist small in a large place.",
    notes: "leave the top third empty. italic for feeling, roman for facts. muted violet, never purple-bright.",
  },
  {
    id: "ragtime", label: "ragtime.", years: "c. 1895–1918",
    font: "Rye", paper: "#e8d9b0", ink: "#2e2013", accent: "#93392b",
    texture: "speckle", effect: "aged sheet-music paper, decorative borders, starbursts",
    layout: "sheet-music cover: big title top, picture middle, price-corner energy",
    voice: "syncopated and cheerful. short hops, then a longer line",
    flavour: (b, a) => `${a} presents: ${b}`,
    prompt: "ragtime sheet music cover, decorative victorian border, bold display lettering, aged cream paper, red and brown ink",
    imagery: "piano, parlour, printed ephemera. warm browns, no photographs in colour.",
    notes: "sheet-music covers sold the song: title huge, border busy, middle calm. keep the middle calm or it turns to noise.",
  },
  {
    id: "blues-1920s", label: "blues, 1920s.", years: "c. 1920–1935",
    font: "Special Elite", paper: "#e6ddcb", ink: "#26221c", accent: "#31556e",
    texture: "grain", effect: "record-label grain, typewriter type, worn edges",
    layout: "label layout: name in an arc or a block, catalogue-number details",
    voice: "plain spoken, first person, weather and work. no varnish",
    flavour: (b) => b,
    prompt: "1920s blues record label artwork, worn paper, typewriter lettering, deep blue and sepia, guitar silhouette, heavy grain",
    imagery: "porches, guitars, railway lines. sepia and deep blue, heavy grain.",
    notes: "treat it like a 78 label: name, title, small print. wear and grain are the decoration; keep colours to blue and sepia.",
  },
  {
    id: "jazz-age", label: "jazz age.", years: "c. 1920–1935",
    font: "Limelight", paper: "#14201e", ink: "#e9dfc8", accent: "#c9a227",
    texture: "rays", effect: "art deco sunburst, gold on deep green-black, stepped corners",
    layout: "deco symmetry, stepped frames, title in a marquee block",
    voice: "bright and clipped. short lines with a shine on them",
    flavour: (b) => b,
    prompt: "art deco jazz age poster, gold sunburst on deep green black, geometric stepped frames, elegant deco lettering, 1920s dance band",
    imagery: "deco geometry, brass, city lights. gold and deep green, nothing pastel.",
    notes: "deco is geometry: sunbursts, steps, symmetry. gold on near-black reads instantly; gold on white disappears.",
  },
  {
    id: "swing-big-band", label: "swing / big band.", years: "c. 1935–1946",
    font: "Poiret One", paper: "#f2ead8", ink: "#1d2733", accent: "#b3402a",
    texture: "stripes", effect: "pinstripes, dance-hall bunting colours, clean deco lines",
    layout: "poster hierarchy: band name biggest, date and hall beneath, one line of small print",
    voice: "announcer energy. name, place, date — in that order",
    flavour: (b, a) => `${a} and the band. ${b}`,
    prompt: "1930s big band dance poster, art deco lettering, navy cream and red, pinstripes, ballroom announcement layout",
    imagery: "ballrooms, brass sections, dancers. navy, cream, one red.",
    notes: "a dance poster has three jobs: who, where, when. everything else is small print. pinstripes, not polka dots.",
  },
  {
    id: "bebop", label: "bebop.", years: "c. 1940–1955",
    font: "Archivo Black", paper: "#ece7db", ink: "#191919", accent: "#274156",
    texture: "halftone", effect: "halftone photo, slanted type, blue-note spacing",
    layout: "off-grid: title slanted, photo cropped hard, white space as rhythm",
    voice: "fast, then a pause. short bursts, space between them",
    flavour: (b) => b,
    prompt: "bebop jazz album cover, halftone photograph, bold slanted sans type, lots of white space, blue and black ink, 1950s blue note style",
    imagery: "clubs, smoke, instruments close. halftone black and white, one blue.",
    notes: "space is the rhythm section: crop hard, slant the title once, leave the rest empty. one blue, no other colour.",
  },
  {
    id: "country-hillbilly", label: "country / hillbilly.", years: "c. 1925–1950",
    font: "Rye", paper: "#eadfc4", ink: "#33241a", accent: "#7a4a21",
    texture: "speckle", effect: "wood type, aged poster paper, handbill borders",
    layout: "handbill: stacked lines of wood type, each line a different size",
    voice: "front-porch plain. names, places, kin. no city words",
    flavour: (b) => b,
    prompt: "vintage country music handbill poster, wood type lettering stacked in lines, aged cream paper, brown ink, barn dance announcement",
    imagery: "barns, porches, fiddles, handbills on posts. brown ink on cream.",
    notes: "wood type means every line a different size, stacked tight. if it looks designed, it is wrong — it should look printed.",
  },
  {
    id: "gospel", label: "gospel.", years: "c. 1930–1960",
    font: "Alfa Slab One", paper: "#f3ead6", ink: "#2a1e14", accent: "#a33327",
    texture: "rays", effect: "sunrise rays, church-programme rules, warm red and gold",
    layout: "programme layout: name centred, service details beneath, rays behind",
    voice: "testimony voice. warm, direct, everybody in the room included",
    flavour: (b) => b,
    prompt: "vintage gospel concert poster, sunrise rays, bold slab lettering, church programme layout, warm red gold and cream",
    imagery: "churches, choirs, raised hands, morning light. warm red and gold.",
    notes: "programme, not poster: centred, ordered, welcoming. rays behind the title only, never behind body text.",
  },
  {
    id: "doo-wop", label: "doo-wop.", years: "c. 1950–1963",
    font: "Pacifico", paper: "#f6e8e4", ink: "#33302e", accent: "#c65b7c",
    texture: "halftone", effect: "halftone dots, script lettering, pastel pink and teal",
    layout: "45 label and teen magazine: script title, group photo, hearts optional",
    voice: "sweet and simple. short lines, harmonies implied",
    flavour: (b) => b,
    prompt: "doo-wop 45 record sleeve, script lettering, pastel pink and teal, halftone dots, 1950s vocal group portrait",
    imagery: "street corners, matching suits, jukeboxes. pastel pink and teal.",
    notes: "script for the title, plain type for everything else or it turns to icing. pastel, but keep the ink dark enough to read.",
  },
  {
    id: "rock-and-roll-1950s", label: "rock and roll, 1950s.", years: "c. 1954–1959",
    font: "Bungee", paper: "#f4ead2", ink: "#1c1c1c", accent: "#c8102e",
    texture: "halftone", effect: "halftone, starbursts, red black and cream, jukebox shine",
    layout: "gig poster: name enormous, support acts smaller, date in a starburst",
    voice: "shout it plain. name, song, date. exclamation rationed to one",
    flavour: (b, a) => `${a.toUpperCase()}! ${b}`,
    prompt: "1950s rock and roll gig poster, huge bold lettering, red black and cream, halftone photo, starburst, jukebox era",
    imagery: "guitars, jukeboxes, dance halls. red, black, cream. halftone everything.",
    notes: "name enormous or do not bother. red black cream only. one starburst, for the date, nowhere else.",
  },
];

export function eraDef(id: string) {
  return ERA_STYLES.find((e) => e.id === id) ?? null;
}

/** deterministic texture overlay for era / crazy artwork and templates. */
export function drawTexture(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  texture: Texture,
  ink: string,
  accent: string,
  seed = 7,
) {
  if (texture === "none") return;
  let s = seed * 9301 + 49297;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  ctx.save();
  if (texture === "speckle" || texture === "grain") {
    const n = texture === "grain" ? 2600 : 1500;
    ctx.fillStyle = ink;
    for (let i = 0; i < n; i++) {
      ctx.globalAlpha = 0.05 + rnd() * 0.16;
      const r = 1 + rnd() * (texture === "grain" ? 2.4 : 3.6);
      ctx.fillRect(rnd() * w, rnd() * h, r, r);
    }
  } else if (texture === "halftone") {
    ctx.fillStyle = ink;
    const step = Math.max(14, w / 46);
    for (let y = step / 2; y < h; y += step) {
      for (let x = step / 2; x < w; x += step) {
        ctx.globalAlpha = 0.1 + 0.22 * (y / h);
        ctx.beginPath();
        ctx.arc(x, y, step * 0.16 * (0.4 + y / h), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (texture === "rays") {
    ctx.fillStyle = accent;
    const cx = w / 2;
    const cy = h * 0.34;
    const R = Math.max(w, h);
    for (let i = 0; i < 24; i += 2) {
      const a1 = (i / 24) * Math.PI * 2;
      const a2 = ((i + 1) / 24) * Math.PI * 2;
      ctx.globalAlpha = 0.13;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R);
      ctx.lineTo(cx + Math.cos(a2) * R, cy + Math.sin(a2) * R);
      ctx.closePath();
      ctx.fill();
    }
  } else if (texture === "stripes") {
    ctx.fillStyle = ink;
    const step = Math.max(18, w / 34);
    for (let x = 0; x < w; x += step) {
      ctx.globalAlpha = 0.09;
      ctx.fillRect(x, 0, Math.max(2, step * 0.16), h);
    }
  } else if (texture === "vignette") {
    const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.36, w / 2, h / 2, Math.max(w, h) * 0.72);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(0,0,0,0.34)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

export type Guide = SheetData["guide"];

/** a font name that is safe inside css, whatever was typed or imported. */
export function safeFontName(family: string): string {
  return family.replace(/["'\\;{}<>]/g, "").trim() || "system-ui";
}

export function fontStack(guide: Guide): string {
  return guide.fontSource === "google"
    ? `"${safeFontName(guide.font)}", system-ui, sans-serif`
    : guide.font.replace(/[;{}<>]/g, "");
}

/** a colour that is safe inside css/svg, whatever was typed or imported. */
export function safeColour(colour: string, fallback = "#231a15"): string {
  const v = colour.trim();
  if (/^#[0-9a-f]{6}$/i.test(v) || /^#[0-9a-f]{3}$/i.test(v)) return v;
  return fallback;
}

// google rejects a css2 request whose axes the family does not have, so
// each family asks only for what it actually offers. unknown families get
// the plain request, which always works. (static faces like italiana or
// space grotesk 400 on a variable-axis request.)
const FONT_AXES: Record<string, string> = {
  Jost: ":ital,wght@0,300..800;1,300..800",
  Fraunces: ":ital,wght@0,300..800;1,300..800",
  Archivo: ":ital,wght@0,300..800;1,300..800",
  "Libre Franklin": ":ital,wght@0,300..800;1,300..800",
  "Work Sans": ":ital,wght@0,300..800;1,300..800",
  Newsreader: ":ital,wght@0,300..700;1,300..700",
  "Cormorant Garamond": ":ital,wght@0,300..700;1,300..700",
  "Playfair Display": ":ital,wght@0,400..800;1,400..800",
  "EB Garamond": ":ital,wght@0,400..800;1,400..800",
  Syne: ":wght@400..800",
  Unbounded: ":wght@300..800",
  "Bricolage Grotesque": ":wght@300..800",
  "Space Grotesk": ":wght@300..700",
  Cinzel: ":wght@400..900",
  "IBM Plex Mono": ":wght@300;400;500;600;700",
  "DM Serif Display": ":ital@0;1",
};

/** what this app itself loads. the site's own Jost needs no signal; the other faces come from google only once you pick them. */
export function appFontUrl(family: string): string {
  return family === "Jost" ? "/stitch/fonts/jost.css" : googleFontUrl(family);
}

export function googleFontUrl(family: string): string {
  const axes = FONT_AXES[family] ?? "";
  return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}${axes}&display=swap`;
}

export function googleFontsUrl(families: string[]): string {
  const parts = [...new Set(families)].map(
    (f) => `family=${encodeURIComponent(f)}${FONT_AXES[f] ?? ""}`,
  );
  return `https://fonts.googleapis.com/css2?${parts.join("&")}&display=swap`;
}

/** fetch that gives up instead of hanging a download or a generate forever. */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  ms = 60000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

const embeddedFontCache = new Map<string, string>();

/**
 * a google font as embedded @font-face css (woff2 data uri), so an svg
 * download or png looks right on a machine without the font. failures are
 * not cached: one offline moment must not poison every later download.
 */
export async function embeddedGoogleFontCss(family: string): Promise<string | null> {
  const cached = embeddedFontCache.get(family);
  if (cached) return cached;
  try {
    if (family === "Jost") {
      const own = await fetch("/stitch/fonts/jost-latin.woff2");
      if (!own.ok) return null;
      const css = `@font-face{font-family:"Jost";font-weight:300 600;src:url(data:font/woff2;base64,${bytesToBase64(new Uint8Array(await own.arrayBuffer()))}) format("woff2");}`;
      embeddedFontCache.set(family, css);
      return css;
    }
    const res = await fetchWithTimeout(googleFontUrl(family), {}, 15000);
    if (!res.ok) return null;
    const text = await res.text();
    const blocks = text.match(/@font-face\s*{[^}]+}/g) ?? [];
    const latin =
      blocks.find((b) => /unicode-range:[^;]*U\+0000-00FF/.test(b)) ?? blocks[blocks.length - 1];
    const url = latin ? /url\((https:[^)]+)\)/.exec(latin)?.[1] : null;
    if (!latin || !url) return null;
    const fontRes = await fetchWithTimeout(url, {}, 15000);
    if (!fontRes.ok) return null;
    const buf = new Uint8Array(await fontRes.arrayBuffer());
    const css = latin
      .replace(/url\(https:[^)]+\)/, `url(data:font/woff2;base64,${bytesToBase64(buf)})`)
      .replace(/unicode-range:[^;]+;/, "");
    embeddedFontCache.set(family, css);
    return css;
  } catch {
    return null;
  }
}

/** label with the guide's full-stop rule applied. */
export function ruled(label: string, guide: Guide): string {
  const base = label.replace(/\.$/, "");
  return guide.fullStops ? `${base}.` : base;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function downloadText(text: string, filename: string, type = "text/plain") {
  downloadBlob(new Blob([text], { type: `${type};charset=utf-8` }), filename);
}

/** add a missing-item note once. (this used to recurse into itself in
 *  pack.tsx and crash the zip whenever a photo was present.) */
export function addMissing(missing: string[], note: string) {
  if (!missing.includes(note)) missing.push(note);
}

export type ExportOutcome = "shared" | "download-started" | "cancelled" | "failed";

/** honest export: share sheet first where the device offers file
 *  sharing (its promise resolving is a real outcome), otherwise a
 *  download — which no web page can confirm landed, so it is only
 *  ever reported as started. call this straight off the tap with an
 *  already-built file, or ios may refuse the share sheet. */
export async function shareOrDownloadBlob(
  blob: Blob,
  filename: string,
  title: string,
): Promise<ExportOutcome> {
  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
    share?: (data: { files: File[]; title: string }) => Promise<void>;
  };
  const file = new File([blob], filename, { type: blob.type || "application/octet-stream" });
  if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title });
      return "shared";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return "cancelled";
      // fall through to a download rather than losing the file.
    }
  }
  try {
    downloadBlob(blob, filename);
    return "download-started";
  } catch {
    return "failed";
  }
}

export function exportOutcomeMessage(outcome: ExportOutcome, what: string): string {
  switch (outcome) {
    case "shared":
      return `${what} shared. if you saved it to files, it is in files now.`;
    case "download-started":
      return `${what} download started. check downloads or files — if nothing arrived, tap again and use share.`;
    case "cancelled":
      return "share cancelled. nothing sent.";
    case "failed":
      return `${what} couldn’t be sent from here. try again.`;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.readOnly = true;
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.fontSize = "16px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const clean = (s: string) => s.trim();
export const words = (s: string) => (clean(s) ? clean(s).split(/\s+/).length : 0);

export function href(raw: string): string {
  const v = clean(raw).replace(/\s+/g, "%20");
  if (!v) return "";
  if (/^(https?:\/\/|mailto:|tel:)/i.test(v)) return v;
  if (v.startsWith("//")) return `https:${v}`;
  return `https://${v}`;
}

/** instagram handle from whatever was pasted: @name, name, or a full url.
 *  dots are legal in handles, so a dot alone never means "this is a url". */
export function instagramHandle(raw: string): string {
  const v = clean(raw).replace(/^@/, "");
  const m = /instagram\.com\/([^/?#\s]+)/i.exec(v);
  return (m?.[1] ?? v).replace(/^@/, "");
}

export function instagramUrl(raw: string): string {
  const handle = instagramHandle(raw);
  return handle ? `https://instagram.com/${handle}` : "";
}

export function displayLink(raw: string): string {
  return clean(raw)
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/$/, "");
}

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

export function displayDate(raw: string): string {
  const v = clean(raw);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return v;
  const [, y = "", mo = "1", d = "1"] = m;
  const check = new Date(Number(y), Number(mo) - 1, Number(d));
  if (
    check.getFullYear() !== Number(y) ||
    check.getMonth() !== Number(mo) - 1 ||
    check.getDate() !== Number(d)
  )
    return v;
  const month = MONTHS[Number(mo) - 1] ?? "";
  return `${Number(d)} ${month} ${y}`;
}

export function releaseMeta(data: SheetData): string {
  const r = data.release;
  const bits = [clean(r.kind), r.date ? `out ${displayDate(r.date)}` : ""].filter(Boolean);
  return bits.join(" · ");
}

export type Block =
  | { id: "release"; label: string }
  | { id: "songs"; label: string }
  | { id: "bio"; label: string; text: string }
  | { id: "live"; label: string; lines: string[] }
  | { id: "quotes"; label: string; items: { quote: string; source: string; link: string }[] };

const ORDER: Record<Version, Block["id"][]> = {
  radio: ["release", "songs", "bio", "quotes", "live"],
  venue: ["live", "songs", "bio", "release", "quotes"],
  blog: ["bio", "quotes", "release", "songs", "live"],
};

export function visibleBlocks(data: SheetData, version: Version): Block[] {
  const bioText =
    version === "blog"
      ? clean(data.bioLong) || clean(data.bioShort)
      : clean(data.bioShort) || clean(data.bioLong);
  const all: Record<Block["id"], Block | null> = {
    release: clean(data.release.title) ? { id: "release", label: "the release." } : null,
    songs: data.songs.some((s) => clean(s.title)) ? { id: "songs", label: "start here." } : null,
    bio: bioText ? { id: "bio", label: "about.", text: bioText } : null,
    live: data.live.some((l) => clean(l))
      ? { id: "live", label: "live.", lines: data.live.map(clean).filter(Boolean) }
      : null,
    quotes: data.quotes.some((q) => clean(q.quote) && clean(q.source))
      ? {
          id: "quotes",
          label: "words.",
          items: data.quotes
            .filter((q) => clean(q.quote) && clean(q.source))
            .map((q) => ({ quote: clean(q.quote), source: clean(q.source), link: clean(q.link) })),
        }
      : null,
  };
  return ORDER[version].map((id) => all[id]).filter((b): b is Block => b !== null);
}

export type FooterLine = { label: string; text: string; href: string };

export function footerLines(data: SheetData, version: Version): FooterLine[] {
  const lines: FooterLine[] = [];
  const email = clean(data.contact.email);
  const booking = clean(data.contact.booking);
  const phone = clean(data.contact.phone);
  if (version === "venue" && booking) lines.push({ label: "booking.", text: booking, href: `mailto:${booking}` });
  if (email) lines.push({ label: "contact.", text: email, href: `mailto:${email}` });
  if (version !== "venue" && booking) lines.push({ label: "booking.", text: booking, href: `mailto:${booking}` });
  if (phone)
    lines.push({ label: "phone.", text: phone, href: `tel:${phone.replace(/[^0-9+]/g, "")}` });
  const ig = instagramHandle(data.socials.instagram);
  if (ig) {
    lines.push({ label: "instagram.", text: `@${ig}`, href: instagramUrl(data.socials.instagram) });
  }
  const social = (label: string, raw: string) => {
    if (clean(raw)) lines.push({ label, text: displayLink(raw), href: href(raw) });
  };
  social("youtube.", data.socials.youtube);
  social("spotify.", data.socials.spotify);
  social("bandcamp.", data.socials.bandcamp);
  social("web.", data.socials.website);
  return lines;
}

export function sheetIsBlank(data: SheetData): boolean {
  return (
    !clean(data.artist) &&
    !clean(data.oneLine) &&
    visibleBlocks(data, "radio").length === 0 &&
    footerLines(data, "radio").length === 0
  );
}

// ---- writing drafts --------------------------------------------------------
// scaffolding from the dropdowns. every fact comes from the sheet; a fact
// that is not there becomes a [bracket] to fill in, never an invention.

export type WritingDraft = { oneLine: string; bio: string; opening: string; caption: string };

const sentence = (s: string) => {
  const t = clean(s).replace(/\.$/, "");
  return t ? `${t}.` : "";
};

export function draftWriting(data: SheetData, version: Version, variant = 0): WritingDraft {
  const w = data.writing;
  const artist = clean(data.artist) || "[artist name]";
  const genre = clean(data.prep.genre);
  const place = clean(data.location);
  const oneLine = clean(data.oneLine);
  const release = clean(data.release.title);
  const meta = releaseMeta(data);
  const songs = data.songs.map((s) => clean(s.title)).filter(Boolean);
  const live = data.live.map(clean).filter(Boolean);
  const quotes = data.quotes.filter((q) => clean(q.quote) && clean(q.source));

  const subject =
    w.voice === "first" ? "i" : w.voice === "we" ? "we" : w.voice === "direct" ? "you" : artist;
  const makes = w.voice === "third" ? "makes" : "make";
  const beVerb = w.voice === "third" ? "is" : w.voice === "first" ? "am" : "are";
  const genreBit = genre ? `${genre} ` : "";
  const placeBit = place ? ` from ${place}` : "";

  const plainOne = oneLine || `${genreBit}music${placeBit}`.trim() || "[what you sound like, in one line]";
  const oneLineDraft =
    w.style === "poetic"
      ? sentence(oneLine || `${genreBit}songs for slow rooms${placeBit}`)
      : w.style === "bold"
        ? sentence(oneLine || `${artist}. ${genreBit}music, no filler`)
        : w.style === "dry"
          ? sentence(oneLine || `${genreBit}music${placeBit}. that is most of it`)
          : sentence(plainOne);

  const opener = (() => {
    switch (w.style) {
      case "warm":
        return sentence(`${subject} ${makes} ${genreBit}music${placeBit}, slowly and by hand`);
      case "dry":
        return sentence(`${subject} ${makes} ${genreBit}music${placeBit}`);
      case "bold":
        return sentence(`${artist}. ${genreBit}music${placeBit}, made to be heard properly`);
      case "poetic":
        return sentence(`${genreBit}songs${placeBit}, built from small sounds and long evenings`);
      case "factual":
        return sentence(`${artist}, ${genre || "[genre]"}${place ? `, ${place}` : ", [based in]"}`);
      default:
        return sentence(
          oneLine
            ? w.voice === "third"
              ? `${artist} — ${oneLine.replace(/\.$/, "")}`
              : `${subject} ${beVerb} ${artist}, ${oneLine.replace(/\.$/, "")}`
            : `${subject} ${makes} ${genreBit}music${placeBit}`,
        );
    }
  })();

  const releaseLine = release
    ? sentence(
        w.style === "factual"
          ? `“${release}”${meta ? `, ${meta}` : ""}`
          : `the ${clean(data.release.kind) || "release"} “${release}”${meta ? ` is ${meta}` : ""}`,
      )
    : "[what is out next, and when]";
  const songsLine = songs.length
    ? sentence(`start with ${songs.map((s) => `“${s}”`).join(", ")}`)
    : "[three songs to start with]";
  const liveLine = live.length ? sentence(live.join(". ")) : "";
  const quoteLine = quotes.length
    ? `“${clean(quotes[0]?.quote ?? "")}” — ${clean(quotes[0]?.source ?? "")}.`
    : "";
  const audienceLine =
    w.audience === "radio"
      ? "made for late listening as much as daytime."
      : w.audience === "venues"
        ? "[live setup and soundcheck needs, in one line]"
        : w.audience === "sync"
          ? "instrumentals and stems available on request. [check this is true before sending]"
          : w.audience === "fans"
            ? "thanks for listening. more soon."
            : "";

  // variants: same facts, different way in. nothing new is invented.
  const altOpeners = [
    opener,
    sentence(oneLine ? `${oneLine.replace(/\.$/, "")} — ${artist}${placeBit}` : `${artist}${placeBit}. ${genreBit}music`),
    sentence(release ? `${artist}${placeBit}, with “${release}”${meta ? ` ${meta}` : ""}` : `${subject} ${makes} ${genreBit}music${placeBit}`),
    sentence(songs.length ? `${artist}${placeBit}. start with “${songs[0]}”` : `${artist}${placeBit}. ${oneLine || `${genreBit}music`}`),
  ];
  const lead = altOpeners[Math.abs(variant) % altOpeners.length] ?? opener;
  const rest = [releaseLine, songsLine, liveLine, quoteLine, audienceLine].filter(Boolean);
  const all =
    variant % 4 === 1
      ? [releaseLine, lead, songsLine, liveLine, quoteLine, audienceLine].filter(Boolean)
      : variant % 4 === 2
        ? [songsLine, lead, liveLine, quoteLine, audienceLine].filter(Boolean)
        : variant % 4 === 3
          ? [lead, releaseLine, liveLine, quoteLine, audienceLine].filter(Boolean)
          : [lead, ...rest];
  const bio =
    w.bioLength === "one-line"
      ? oneLineDraft
      : w.bioLength === "short"
        ? all.slice(0, 3).join(" ")
        : w.bioLength === "standard"
          ? all.slice(0, 5).join(" ")
          : [...all, "[one more true thing: a place, a person, a record that mattered]"].join(" ");

  const hello =
    w.tone === "formal"
      ? "hello,"
      : w.tone === "playful"
        ? "hello hello,"
        : w.tone === "deadpan"
          ? "hello."
          : "hello,";
  const ask =
    version === "venue" || w.audience === "venues" || w.audience === "promoters"
      ? `i’m writing about booking ${artist}${place ? ` (${place})` : ""} for a live date.`
      : w.audience === "radio"
        ? `i’m sending over ${artist} for a listen${release ? ` — “${release}”${meta ? `, ${meta}` : ""}` : ""}.`
        : w.audience === "sync"
          ? `i’m sending over ${artist} in case anything fits a brief.`
          : `i’m sending over ${artist}${oneLine ? ` — ${oneLine.replace(/\.$/, "")}` : ""}, in case it fits what you cover.`;
  const opening = `${hello} ${ask}`;

  const captionBase = [artist, release ? `“${release}”${meta ? ` ${meta}` : ""}` : "", oneLine]
    .filter(Boolean)
    .join(" — ");
  const era = eraDef(w.era);
  const caption = w.crazy
    ? crazyCaption(w.crazy, captionBase, artist, release)
    : era
      ? era.flavour(sentence(captionBase), artist)
      : sentence(captionBase);
  const eraBio = era ? era.flavour(bio, artist) : bio;

  return {
    oneLine: oneLineDraft,
    bio: w.readablePress ? eraBio : crazyCaption(w.crazy, eraBio, artist, release),
    opening,
    caption,
  };
}

/** crazy flavour for social copy. same facts, louder frame. */
export function crazyCaption(crazy: string, base: string, artist: string, release: string): string {
  if (!crazy) return sentence(base);
  switch (crazy) {
    case "tabloid":
      return `SHOCK: ${artist.toUpperCase()}${release ? ` RELEASES “${release.toUpperCase()}”` : " IS BACK"}. ${sentence(base)}`;
    case "western-wanted":
      return `WANTED. ${artist}. ${sentence(base)} reward: a listen.`;
    case "rave-flyer":
      return `${artist.toUpperCase()} !!! ${sentence(base)} see you in the warehouse. [venue and date]`;
    case "medieval":
      return `here beginneth the tale of ${artist}. ${sentence(base)}`;
    case "space":
      return `transmission received. ${sentence(base)}`;
    case "underwater":
      return `from under the surface: ${sentence(base)}`;
    case "glitch":
      return `${artist}▓▒░ ${sentence(base)}`;
    case "photocopy-zine":
      return `${artist}. cut here. ${sentence(base)} pass it on.`;
    case "brutalist":
      return `${artist.toUpperCase()}. ${sentence(base)} NO DECORATION.`;
    case "chrome":
      return `${artist} ✦ ${sentence(base)}`;
    case "acid":
      return `${artist.toUpperCase()} :) ${sentence(base)}`;
    case "dada-collage":
      return `${artist} / ${release || "new work"} / ${sentence(base)} (cut up and rearrange as needed)`;
    default:
      return sentence(base);
  }
}

// ---- pitch email -----------------------------------------------------------

export function buildPitch(data: SheetData, version: Version): string {
  const artist = clean(data.artist) || "artist";
  const release = data.release;
  const subjectBits =
    version === "venue"
      ? [artist, clean(data.location), "live booking"]
      : [artist, clean(release.title) ? `“${clean(release.title)}”` : "", releaseMeta(data)];
  const subject = subjectBits.filter(Boolean).join(" — ");

  const intro = clean(data.pitchIntro[version]) || draftWriting(data, version).opening;

  const parts: string[] = [`subject: ${subject}`, "", intro];

  if (clean(release.title)) {
    const meta = releaseMeta(data);
    parts.push(
      "",
      `the release: “${clean(release.title)}”${meta ? ` (${meta})` : ""}.${clean(release.note) ? ` ${clean(release.note)}` : ""}${clean(release.link) ? ` listen: ${href(release.link)}` : ""}`,
    );
  }

  const songs = data.songs.filter((s) => clean(s.title));
  if (songs.length) {
    parts.push("", "start here:");
    for (const s of songs) {
      parts.push(
        `- ${clean(s.title)}${clean(s.note) ? ` — ${clean(s.note)}` : ""}${clean(s.link) ? ` ${href(s.link)}` : ""}`,
      );
    }
  }

  const bio = version === "blog" ? clean(data.bioLong) || clean(data.bioShort) : clean(data.bioShort) || clean(data.bioLong);
  if (bio) parts.push("", bio);

  const live = data.live.map(clean).filter(Boolean);
  if (version === "venue" && live.length) {
    parts.push("", "live:");
    for (const line of live) parts.push(`- ${line}`);
  }

  const quotes = data.quotes.filter((q) => clean(q.quote) && clean(q.source));
  if (quotes.length) {
    parts.push("");
    for (const q of quotes) parts.push(`“${clean(q.quote)}” — ${clean(q.source)}`);
  }

  const storeLinks = [
    clean(data.extra.distributor.spotifyLink) ? `spotify: ${href(data.extra.distributor.spotifyLink)}` : "",
    clean(data.extra.distributor.appleLink) ? `apple music: ${href(data.extra.distributor.appleLink)}` : "",
    clean(data.extra.presave) ? `pre-save: ${href(data.extra.presave)}` : "",
    clean(data.extra.hostedUrl) ? `press page: ${href(data.extra.hostedUrl)}` : "",
  ].filter(Boolean);
  if (storeLinks.length) parts.push("", ...storeLinks);

  parts.push("", "one-page press sheet attached / available on request. happy to send anything else you need.");

  const contact = [clean(data.contact.email), clean(data.contact.booking), clean(data.contact.phone)].filter(Boolean);
  const ig = instagramHandle(data.socials.instagram);
  const signoff = [artist, ...contact, ig ? `instagram @${ig}` : ""].filter(Boolean);
  parts.push("", "thank you,", ...signoff);

  return parts.join("\n");
}

// ---- a4 export -------------------------------------------------------------

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildSheetHtml(
  data: SheetData,
  version: Version,
  photoDataUrl: string | null,
  logoSvgMarkup: string | null = null,
): string {
  const cz = sheetCrazy(data);
  const rawGuide = cz
    ? { ...data.guide, paper: cz.paper, ink: cz.ink, accent: cz.accent, lowercase: !cz.uppercase }
    : data.guide;
  const g = {
    ...rawGuide,
    paper: safeColour(rawGuide.paper, "#e8e2d8"),
    ink: safeColour(rawGuide.ink, "#231a15"),
    accent: safeColour(rawGuide.accent, "#8a5240"),
  };
  const blocks = visibleBlocks(data, version);
  const footer = footerLines(data, version);
  const r = data.release;

  const blockHtml = (block: Block, first: boolean): string => {
    const size = first ? "13.5pt" : "11.5pt";
    let inner = "";
    if (block.id === "release") {
      inner = `<div style="font-size:${first ? "26pt" : "19pt"};font-weight:400;line-height:1.1;">${esc(clean(r.title))}${g.fullStops && !/[.!?…]$/.test(clean(r.title)) ? "." : ""}</div>
        ${releaseMeta(data) ? `<div style="color:${g.accent};font-size:11pt;margin-top:2mm;">${esc(releaseMeta(data))}${g.fullStops ? "." : ""}</div>` : ""}
        ${clean(r.note) ? `<p style="font-size:${size};line-height:1.45;margin:3mm 0 0;">${esc(clean(r.note))}</p>` : ""}
        ${clean(r.link) ? `<div style="font-size:10.5pt;margin-top:2mm;"><a href="${esc(href(r.link))}" style="color:${g.ink};">${esc(displayLink(r.link))}</a></div>` : ""}`;
    } else if (block.id === "songs") {
      inner = data.songs
        .filter((s) => clean(s.title))
        .map(
          (s) =>
            `<div style="font-size:${size};line-height:1.5;"><span style="font-weight:500;">${esc(clean(s.title))}</span>${clean(s.note) ? ` — ${esc(clean(s.note))}` : ""}${clean(s.link) ? ` · <a href="${esc(href(s.link))}" style="color:${g.accent};">${esc(displayLink(s.link))}</a>` : ""}</div>`,
        )
        .join("");
    } else if (block.id === "bio") {
      inner = block.text
        .split(/\n{2,}/)
        .map((p) => `<p style="font-size:${size};line-height:1.5;margin:0 0 3mm;">${esc(p.trim())}</p>`)
        .join("");
    } else if (block.id === "live") {
      inner = block.lines
        .map((l) => `<div style="font-size:${size};line-height:1.55;">${esc(l)}</div>`)
        .join("");
    } else if (block.id === "quotes") {
      inner = block.items
        .map(
          (q) =>
            `<div style="margin-bottom:3.5mm;"><div style="font-size:${first ? "15pt" : "12.5pt"};line-height:1.35;">“${esc(q.quote)}”</div><div style="font-size:10pt;color:${g.accent};margin-top:1mm;">— ${q.link ? `<a href="${esc(href(q.link))}" style="color:${g.accent};">${esc(q.source)}</a>` : esc(q.source)}</div></div>`,
        )
        .join("");
    }
    return `<section style="display:flex;gap:8mm;margin-top:8mm;">
      <div style="width:26mm;flex:none;color:${g.accent};font-size:9.5pt;letter-spacing:0.14em;padding-top:1mm;">${esc(ruled(block.label, g))}</div>
      <div style="flex:1;">${inner}</div>
    </section>`;
  };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(clean(data.artist) || "press sheet")} — press sheet.</title>
${g.fontSource === "google" ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link href="${googleFontUrl(g.font)}" rel="stylesheet">` : ""}${logoSvgMarkup && data.logo.fontSource === "google" && data.logo.font !== g.font ? `<link href="${googleFontUrl(data.logo.font)}" rel="stylesheet">` : ""}
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; background: ${g.paper}; font-family: ${cz ? cz.font : fontStack(g)}; color: ${g.ink}; }
  .sheet { text-transform: ${g.lowercase ? "lowercase" : "none"}; width: 210mm; height: 297mm; overflow: hidden; padding: ${(210 * g.margin) / 100}mm; margin: 0 auto; background: ${g.paper}; }
  a { text-decoration: none; }
  @media screen { .sheet { margin: 10mm auto; outline: 1px solid ${g.ink}59; } }
</style>
</head>
<body>
<div class="sheet">
  <header style="display:flex;gap:10mm;align-items:flex-start;">
    <div style="flex:1;">
      ${logoSvgMarkup ? `<div style="width:${data.logo.layout === "wordmark" ? "105mm" : "58mm"};max-width:100%;">${logoSvgMarkup.replace("<svg ", '<svg style="width:100%;height:auto;display:block;" ')}</div>` : `<div style="font-size:44pt;font-weight:300;line-height:1.02;letter-spacing:-0.01em;">${esc(clean(data.artist))}${clean(data.artist) && g.fullStops ? "." : ""}</div>`}
      ${clean(data.oneLine) && !(logoSvgMarkup && data.logo.showTagline && (clean(data.logo.tagline) || clean(data.oneLine)) === clean(data.oneLine)) ? `<div style="font-size:15pt;line-height:1.35;margin-top:4mm;">${esc(clean(data.oneLine))}</div>` : ""}
      ${clean(data.location) ? `<div style="font-size:11pt;color:${g.accent};margin-top:2mm;">${esc(clean(data.location))}${g.fullStops && !/[.!?…]$/.test(clean(data.location)) ? "." : ""}</div>` : ""}
    </div>
    ${photoDataUrl ? `<figure style="margin:0;width:58mm;flex:none;"><img src="${photoDataUrl}" alt="${esc(clean(data.artist))}" style="width:100%;aspect-ratio:4/5;object-fit:cover;display:block;${data.photoBw ? "filter:grayscale(1) contrast(1.05);" : ""}">${clean(data.photoCredit) ? `<figcaption style="font-size:8.5pt;color:${g.ink}99;margin-top:1.5mm;">photo: ${esc(clean(data.photoCredit))}${g.fullStops && !/[.!?…]$/.test(clean(data.photoCredit)) ? "." : ""}</figcaption>` : ""}</figure>` : ""}
  </header>
  <div style="border-top:0.6mm solid ${g.accent};margin-top:8mm;"></div>
  ${blocks.map((b, i) => blockHtml(b, i === 0)).join("")}
  ${footer.length || clean(data.credits) ? `<footer style="margin-top:10mm;border-top:0.3mm solid ${g.ink}66;padding-top:4mm;">
    ${footer.map((f) => `<div style="font-size:10.5pt;line-height:1.6;"><span style="color:${g.accent};">${esc(ruled(f.label, g))}</span> <a href="${esc(f.href)}" style="color:${g.ink};">${esc(f.text)}</a></div>`).join("")}
    ${clean(data.credits) ? `<div style="font-size:9pt;color:${g.ink}99;margin-top:3mm;">${esc(clean(data.credits))}</div>` : ""}
  </footer>` : ""}
</div>
</body>
</html>`;
}

// ---- shared pack helpers ---------------------------------------------------
// used by prep, the zip pack and the release room so names and metadata
// agree everywhere.

export function fileBase(data: SheetData): string {
  const artist = slugify(data.artist) || "artist";
  const release = slugify(data.release.title);
  return release ? `${artist}_${release}` : artist;
}

export function metadataRows(data: SheetData): [string, string][] {
  const p = data.prep;
  const r = data.release;
  return [
    ["artist", data.artist.trim()],
    ["release title", r.title.trim()],
    ["release kind", r.kind.trim()],
    ["release date", r.date ? displayDate(r.date) : ""],
    ["release link", r.link.trim() ? href(r.link) : ""],
    ["pre-save link", data.extra.presave.trim() ? href(data.extra.presave) : ""],
    ["genre", p.genre.trim()],
    ["label", p.label.trim()],
    ["isrc", p.isrc.trim()],
    ["upc", p.upc.trim()],
    ["language", p.language.trim()],
    ["explicit", p.explicit.trim()],
    ["copyright", p.copyright.trim()],
    ["publishing", p.publishing.trim()],
    ["distributor", p.distributor.trim()],
    ["distributor status", data.extra.distributor.status],
    ["spotify link", data.extra.distributor.spotifyLink.trim() ? href(data.extra.distributor.spotifyLink) : ""],
    ["apple music link", data.extra.distributor.appleLink.trim() ? href(data.extra.distributor.appleLink) : ""],
    ["lyrics", data.extra.distributor.lyrics.trim()],
    ["credits", data.credits.trim()],
    ["photo credit", data.photoCredit.trim()],
    ["one line", data.oneLine.trim()],
    ["short bio", data.bioShort.trim()],
    ["long bio", data.bioLong.trim()],
    ["contact email", data.contact.email.trim()],
    ["booking email", data.contact.booking.trim()],
    ["instagram", data.socials.instagram.trim()],
    ["youtube", data.socials.youtube.trim()],
    ["spotify", data.socials.spotify.trim()],
    ["bandcamp", data.socials.bandcamp.trim()],
    ["website", data.socials.website.trim()],
    ["press page", data.extra.hostedUrl.trim() ? href(data.extra.hostedUrl) : ""],
    ...data.songs
      .filter((s) => s.title.trim())
      .map((s, i): [string, string] => [`start here ${i + 1}`, `${s.title.trim()}${s.link.trim() ? ` ${href(s.link)}` : ""}`]),
    ...data.extra.gigs
      .filter((g) => g.date.trim() || g.venue.trim())
      .map((g, i): [string, string] => [
        `gig ${i + 1}`,
        [g.date ? displayDate(g.date) : "", g.venue.trim(), g.city.trim(), g.link.trim() ? href(g.link) : ""]
          .filter(Boolean)
          .join(" · "),
      ]),
  ];
}

/** csv text excel/sheets open cleanly: utf-8 bom, quoted, and a leading
 *  = + - @ can never become a spreadsheet formula. */
export function csvText(rows: [string, string][]): string {
  const cell = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return "\ufeff" + ["field,value", ...rows.map(([k, v]) => `${cell(k)},${cell(v)}`)].join("\r\n");
}

// ---- length clamps ---------------------------------------------------------
// the server schema has a maximum for every field. without a client clamp,
// one over-long paste makes every autosave fail and the whole sheet stops
// saving. clamp on the way in, so typing simply stops at the limit.

const cut = (v: string, max: number) => (v.length > max ? v.slice(0, max) : v);
const clampNum = (v: number, lo: number, hi: number) =>
  Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;

type LogoSettings = Omit<SheetData["logo"], "useOnSheet" | "useInPrep" | "variants">;
function clampLogo<T extends LogoSettings>(logo: T): T {
  const el = (e: LogoSettings["elements"]["tagline"]) => ({
    dx: clampNum(e.dx, -800, 800),
    dy: clampNum(e.dy, -800, 800),
    rot: clampNum(e.rot, -180, 180),
    scale: clampNum(e.scale, 0.2, 4),
  });
  return {
    ...logo,
    name: cut(logo.name, 80),
    tagline: cut(logo.tagline, 120),
    style: cut(logo.style, 40),
    font: cut(logo.font, 80),
    pairFont: cut(logo.pairFont, 80),
    fontMark: { ...logo.fontMark, letters: cut(logo.fontMark.letters, 6) },
    customFont: {
      name: cut(logo.customFont.name, 80),
      family: cut(logo.customFont.family, 80),
      src: cut(logo.customFont.src, 700000),
    },
    paper: cut(logo.paper, 20),
    ink: cut(logo.ink, 20),
    accent: cut(logo.accent, 20),
    weight: clampNum(logo.weight, 300, 800),
    spacing: clampNum(logo.spacing, -0.05, 0.4),
    iconScale: clampNum(logo.iconScale, 0.6, 1.6),
    words: cut(logo.words, 80),
    chaos: clampNum(logo.chaos, 0, 100),
    roughness: clampNum(logo.roughness, 0, 100),
    overlap: clampNum(logo.overlap, 0, 80),
    curve: clampNum(logo.curve, -100, 100),
    letterHeight: clampNum(logo.letterHeight, 40, 220),
    letterWidth: clampNum(logo.letterWidth, 40, 220),
    rotation: clampNum(logo.rotation, -60, 60),
    skew: clampNum(logo.skew, -60, 60),
    stopScale: clampNum(logo.stopScale, 50, 500),
    letters: logo.letters.slice(0, 48).map((l) => ({
      dx: clampNum(l.dx, -600, 600),
      dy: clampNum(l.dy, -600, 600),
      rot: clampNum(l.rot, -180, 180),
      scale: clampNum(l.scale, 0.2, 4),
      colour: cut(l.colour, 20),
    })),
    elements: {
      tagline: el(logo.elements.tagline),
      words: el(logo.elements.words),
      icon: el(logo.elements.icon),
      motif: el(logo.elements.motif),
    },
    locks: logo.locks.slice(0, 12).map((l) => cut(l, 20)),
    image: {
      ...logo.image,
      src: cut(logo.image.src, 140000),
      name: cut(logo.image.name, 120),
      description: cut(logo.image.description, 240),
      threshold: clampNum(logo.image.threshold, 5, 95),
      detail: clampNum(logo.image.detail, 24, 80),
      cropZoom: clampNum(logo.image.cropZoom, 55, 300),
      cropX: clampNum(logo.image.cropX, -50, 50),
      cropY: clampNum(logo.image.cropY, -50, 50),
      colours: logo.image.colours.slice(0, 8).map((c) => cut(c, 20)),
      path: cut(logo.image.path, 90000),
      edgePath: cut(logo.image.edgePath, 90000),
      tones: cut(logo.image.tones, 10000),
      cols: Math.round(clampNum(logo.image.cols, 0, 80)),
      rows: Math.round(clampNum(logo.image.rows, 0, 80)),
      coverage: clampNum(logo.image.coverage, 0, 100),
    },
  };
}

export function clampSheetData(data: SheetData): SheetData {
  const logo = clampLogo(data.logo);
  return {
    ...data,
    artist: cut(data.artist, 120),
    oneLine: cut(data.oneLine, 160),
    location: cut(data.location, 120),
    bioShort: cut(data.bioShort, 1200),
    bioLong: cut(data.bioLong, 3000),
    songs: data.songs.slice(0, 3).map((s) => ({
      title: cut(s.title, 120),
      link: cut(s.link, 500),
      note: cut(s.note, 160),
    })),
    release: {
      title: cut(data.release.title, 160),
      kind: cut(data.release.kind, 40),
      date: cut(data.release.date, 40),
      link: cut(data.release.link, 500),
      note: cut(data.release.note, 400),
    },
    live: data.live.slice(0, 4).map((l) => cut(l, 200)),
    quotes: data.quotes.slice(0, 3).map((q) => ({
      quote: cut(q.quote, 400),
      source: cut(q.source, 160),
      link: cut(q.link, 500),
    })),
    contact: {
      email: cut(data.contact.email, 200),
      booking: cut(data.contact.booking, 200),
      phone: cut(data.contact.phone, 60),
    },
    socials: {
      instagram: cut(data.socials.instagram, 200),
      youtube: cut(data.socials.youtube, 500),
      spotify: cut(data.socials.spotify, 500),
      bandcamp: cut(data.socials.bandcamp, 500),
      website: cut(data.socials.website, 500),
    },
    credits: cut(data.credits, 400),
    photoCredit: cut(data.photoCredit, 160),
    pitchIntro: {
      radio: cut(data.pitchIntro.radio, 600),
      venue: cut(data.pitchIntro.venue, 600),
      blog: cut(data.pitchIntro.blog, 600),
    },
    prep: {
      genre: cut(data.prep.genre, 120),
      label: cut(data.prep.label, 160),
      isrc: cut(data.prep.isrc, 40),
      upc: cut(data.prep.upc, 40),
      language: cut(data.prep.language, 60),
      explicit: cut(data.prep.explicit, 20),
      copyright: cut(data.prep.copyright, 200),
      publishing: cut(data.prep.publishing, 200),
      distributor: cut(data.prep.distributor, 120),
      done: data.prep.done.slice(0, 60).map((d) => cut(d, 60)),
      canvaLink: cut(data.prep.canvaLink, 500),
    },
    templates: data.templates.slice(0, 24).map((t) => ({
      ...t,
      id: cut(t.id, 40),
      name: cut(t.name, 80),
      headline: cut(t.headline, 160),
      subline: cut(t.subline, 240),
      footer: cut(t.footer, 160),
      scale: clampNum(t.scale, 0.6, 1.8),
      style: cut(t.style, 40),
    })),
    guide: {
      ...data.guide,
      paper: cut(data.guide.paper, 20),
      ink: cut(data.guide.ink, 20),
      accent: cut(data.guide.accent, 20),
      font: cut(data.guide.font, 80),
      margin: clampNum(data.guide.margin, 3, 14),
      imagery: cut(data.guide.imagery, 600),
      voiceDo: cut(data.guide.voiceDo, 600),
      voiceDont: cut(data.guide.voiceDont, 600),
    },
    launch: {
      at: cut(data.launch.at, 40),
      done: data.launch.done.slice(0, 200).map((d) => cut(d, 80)),
      links: Object.fromEntries(
        Object.entries(data.launch.links)
          .slice(0, 40)
          .map(([k, v]) => [cut(k, 40), cut(v, 500)]),
      ),
    },
    extra: {
      ...data.extra,
      presave: cut(data.extra.presave, 500),
      hostedUrl: cut(data.extra.hostedUrl, 500),
      gigs: data.extra.gigs.slice(0, 24).map((g) => ({
        date: cut(g.date, 40),
        venue: cut(g.venue, 160),
        city: cut(g.city, 120),
        link: cut(g.link, 500),
      })),
      coldTest: {
        testers: data.extra.coldTest.testers.slice(0, 5).map((t) => ({
          name: cut(t.name, 80),
          seconds: clampNum(t.seconds, 0, 86400),
          notes: cut(t.notes, 600),
          done: t.done.slice(0, 20).map((d) => cut(d, 40)),
        })),
      },
      nameCheck: data.extra.nameCheck.slice(0, 20).map((d) => cut(d, 40)),
      clock: {
        done: data.extra.clock.done.slice(0, 80).map((d) => cut(d, 60)),
        moved: Object.fromEntries(
          Object.entries(data.extra.clock.moved)
            .slice(0, 80)
            .map(([k, v]) => [cut(k, 60), cut(v, 10)]),
        ),
        alarmTime: cut(data.extra.clock.alarmTime, 5),
        custom: data.extra.clock.custom.slice(0, 24).map((c) => ({
          id: cut(c.id, 60),
          title: cut(c.title, 120),
          date: cut(c.date, 10),
        })),
      },
      distributor: {
        ...data.extra.distributor,
        otherName: cut(data.extra.distributor.otherName, 80),
        uploadUrl: cut(data.extra.distributor.uploadUrl, 500),
        spotifyLink: cut(data.extra.distributor.spotifyLink, 500),
        appleLink: cut(data.extra.distributor.appleLink, 500),
        lyrics: cut(data.extra.distributor.lyrics, 6000),
        checks: data.extra.distributor.checks.slice(0, 20).map((d) => cut(d, 40)),
      },
    },
    logo: {
      ...logo,
      variants: data.logo.variants.slice(0, 24).map((v) => ({
        ...clampLogo(v),
        id: cut(v.id, 40),
        label: cut(v.label, 80),
      })),
    },
  };
}

/** calendar text escaping + line folding (75-octet lines, never splitting
 *  a character). shared by the release clock and launch reminders. */
export const icsEscape = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

export function icsFold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const n = encoder.encode(ch).length;
    if (bytes + n > 73 && current) {
      parts.push(current);
      current = " ";
      bytes = 1;
    }
    current += ch;
    bytes += n;
  }
  parts.push(current);
  return parts.join("\r\n");
}

/** fetch the stored photo as a data url so exports are self-contained. */
export async function photoDataUrl(photoUrl: string | null): Promise<string | null> {
  if (!photoUrl) return null;
  try {
    const blob = await (await fetch(photoUrl)).blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}
