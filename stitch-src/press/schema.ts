/* what a sheet may hold: the prototype server's own rules, kept word for word. a sheet from an older shape is merged over a blank one, never blanked. */
import { z } from "zod";

const songSchema = z.object({
  title: z.string().max(120),
  link: z.string().max(500),
  note: z.string().max(160),
});

const quoteSchema = z.object({
  quote: z.string().max(400),
  source: z.string().max(160),
  link: z.string().max(500),
});

// logo generator: parametric vector settings. defaults keep sheets saved
// before the logo tab existed valid. variants are saved snapshots.
const elementSchema = z
  .object({
    dx: z.number().min(-800).max(800).default(0),
    dy: z.number().min(-800).max(800).default(0),
    rot: z.number().min(-180).max(180).default(0),
    scale: z.number().min(0.2).max(4).default(1),
  })
  .default({ dx: 0, dy: 0, rot: 0, scale: 1 });


// uploaded-image logo mark: traced on the device, free. src is a small
// resized copy kept with the sheet so the trace can be redone; path /
// edgePath / tones are the simplified vector result that actually renders.
const logoImageSchema = z
  .object({
    src: z.string().max(140000).default(""),
    name: z.string().max(120).default(""),
    description: z.string().max(240).default(""),
    treatment: z
      .enum(["none", "silhouette", "stencil", "outline", "edges", "duotone", "halftone", "cutout"])
      .default("none"),
    mask: z.enum(["none", "circle", "arch", "square", "diamond", "blob"]).default("none"),
    mode: z.enum(["corners", "dark", "light"]).default("corners"),
    colour: z.enum(["ink", "accent"]).default("ink"),
    threshold: z.number().min(5).max(95).default(50),
    detail: z.number().min(24).max(80).default(48),
    invert: z.boolean().default(false),
    cropZoom: z.number().min(55).max(300).default(100),
    cropX: z.number().min(-50).max(50).default(0),
    cropY: z.number().min(-50).max(50).default(0),
    colours: z.array(z.string().max(20)).max(8).default([]),
    path: z.string().max(90000).default(""),
    edgePath: z.string().max(90000).default(""),
    tones: z.string().max(10000).default(""),
    cols: z.number().int().min(0).max(80).default(0),
    rows: z.number().int().min(0).max(80).default(0),
    coverage: z.number().min(0).max(100).default(0),
  })
  .default({
    src: "", name: "", description: "", treatment: "none", mask: "none",
    mode: "corners", colour: "ink", threshold: 50, detail: 48, invert: false,
    cropZoom: 100, cropX: 0, cropY: 0, colours: [], path: "", edgePath: "",
    tones: "", cols: 0, rows: 0, coverage: 0,
  });

const logoSettingsSchema = z.object({
  name: z.string().max(80).default(""),
  tagline: z.string().max(120).default(""),
  showTagline: z.boolean().default(true),
  style: z.string().max(40).default("dan"),
  layout: z.enum(["wordmark", "stacked", "badge", "monogram", "icon"]).default("wordmark"),
  icon: z
    .enum([
      "none", "disc", "ring", "half-disc", "square", "frame-square", "diamond",
      "triangle", "bars", "wave", "steps", "plus", "asterisk", "sun", "moon",
      "eye", "arch", "dots", "bolt", "note", "vinyl",
    ])
    .default("disc"),
  iconColour: z.enum(["accent", "ink"]).default("accent"),
  font: z.string().max(80).default("Jost"),
  fontSource: z.enum(["google", "system", "upload"]).default("google"),
  // font pairing: a second face for the tagline and the words through it.
  pairFont: z.string().max(80).default(""),
  pairFontSource: z.enum(["google", "system"]).default("google"),
  // the font itself as the image: a huge cropped letter, interlocked
  // initials, a ligature, letters filled with your image or a pattern,
  // letters knocked out of a solid block, or hollow outline letters.
  fontMark: z
    .object({
      mode: z.enum(["none", "cropped", "interlock", "ligature", "filled", "negative", "outline"]).default("none"),
      letters: z.string().max(6).default(""),
      fill: z.enum(["image", "accent", "stripes", "dots", "halftone"]).default("image"),
      shape: z.enum(["square", "circle", "arch"]).default("square"),
      cropX: z.number().min(-60).max(60).default(0),
      cropY: z.number().min(-60).max(60).default(0),
      cropZoom: z.number().min(60).max(320).default(150),
      overlap: z.number().min(0).max(80).default(38),
    })
    .default({ mode: "none", letters: "", fill: "image", shape: "square", cropX: 0, cropY: 0, cropZoom: 150, overlap: 38 }),
  // your own font file, kept with the sheet (small files only). variants
  // keep the name, not another copy of the file.
  customFont: z
    .object({
      name: z.string().max(80).default(""),
      family: z.string().max(80).default(""),
      src: z.string().max(700000).default(""),
    })
    .default({ name: "", family: "", src: "" }),
  paper: z.string().max(20).default("#e8e2d8"),
  ink: z.string().max(20).default("#231a15"),
  accent: z.string().max(20).default("#8a5240"),
  case: z.enum(["lower", "upper", "title", "as-typed"]).default("lower"),
  weight: z.number().min(300).max(800).default(320),
  spacing: z.number().min(-0.05).max(0.4).default(0),
  iconScale: z.number().min(0.6).max(1.6).default(1),
  fullStop: z.boolean().default(true),
  frame: z.enum(["none", "line", "double"]).default("none"),
  align: z.enum(["left", "centre"]).default("left"),
  // expressive word-logo engine. defaults keep the clean corporate-free
  // original look; every value is slider/drag adjustable in the UI.
  shape: z.enum(["straight", "arch", "curve", "wave", "warp", "vertical"]).default("straight"),
  treatment: z
    .enum(["clean", "outline", "cut", "glitch", "grain", "stamp", "jitter", "collage"])
    .default("clean"),
  motif: z
    .enum(["none", "mug", "kettle", "chair", "house", "key", "spoon", "tv", "cassette", "plant", "umbrella", "sock", "bike", "lamp"])
    .default("none"),
  words: z.string().max(80).default(""),
  wordsPlace: z.enum(["through", "around", "under", "side"]).default("through"),
  chaos: z.number().min(0).max(100).default(0),
  roughness: z.number().min(0).max(100).default(0),
  overlap: z.number().min(0).max(80).default(0),
  curve: z.number().min(-100).max(100).default(0),
  letterHeight: z.number().min(40).max(220).default(100),
  letterWidth: z.number().min(40).max(220).default(100),
  rotation: z.number().min(-60).max(60).default(0),
  skew: z.number().min(-60).max(60).default(0),
  stopScale: z.number().min(50).max(500).default(100),
  readable: z.boolean().default(false),
  snap: z.boolean().default(true),
  letterMode: z.enum(["single", "alternate", "cycle"]).default("single"),
  letters: z
    .array(
      z.object({
        dx: z.number().min(-600).max(600).default(0),
        dy: z.number().min(-600).max(600).default(0),
        rot: z.number().min(-180).max(180).default(0),
        scale: z.number().min(0.2).max(4).default(1),
        colour: z.string().max(20).default(""),
      }),
    )
    .max(48)
    .default([]),
  elements: z
    .object({
      tagline: elementSchema,
      words: elementSchema,
      icon: elementSchema,
      motif: elementSchema,
    })
    .default({
      tagline: { dx: 0, dy: 0, rot: 0, scale: 1 },
      words: { dx: 0, dy: 0, rot: 0, scale: 1 },
      icon: { dx: 0, dy: 0, rot: 0, scale: 1 },
      motif: { dx: 0, dy: 0, rot: 0, scale: 1 },
    }),
  locks: z.array(z.string().max(20)).max(12).default([]),
  image: logoImageSchema,
});

const blankLogo = {
  name: "",
  tagline: "",
  showTagline: true,
  style: "dan",
  layout: "wordmark" as const,
  icon: "disc" as const,
  iconColour: "accent" as const,
  font: "Jost",
  fontSource: "google" as const,
  pairFont: "",
  pairFontSource: "google" as const,
  fontMark: { mode: "none" as const, letters: "", fill: "image" as const, shape: "square" as const, cropX: 0, cropY: 0, cropZoom: 150, overlap: 38 },
  customFont: { name: "", family: "", src: "" },
  paper: "#e8e2d8",
  ink: "#231a15",
  accent: "#8a5240",
  case: "lower" as const,
  weight: 320,
  spacing: 0,
  iconScale: 1,
  fullStop: true,
  frame: "none" as const,
  align: "left" as const,
  shape: "straight" as const,
  treatment: "clean" as const,
  motif: "none" as const,
  words: "",
  wordsPlace: "through" as const,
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
  letterMode: "single" as const,
  letters: [],
  elements: {
    tagline: { dx: 0, dy: 0, rot: 0, scale: 1 },
    words: { dx: 0, dy: 0, rot: 0, scale: 1 },
    icon: { dx: 0, dy: 0, rot: 0, scale: 1 },
    motif: { dx: 0, dy: 0, rot: 0, scale: 1 },
  },
  locks: [],
  image: {
    src: "", name: "", description: "", treatment: "none" as const, mask: "none" as const,
    mode: "corners" as const, colour: "ink" as const, threshold: 50, detail: 48,
    invert: false, cropZoom: 100, cropX: 0, cropY: 0, colours: [], path: "",
    edgePath: "", tones: "", cols: 0, rows: 0, coverage: 0,
  },
  useOnSheet: false,
  useInPrep: true,
  variants: [],
};


export const sheetDataSchema = z.object({
  artist: z.string().max(120),
  oneLine: z.string().max(160),
  location: z.string().max(120),
  bioShort: z.string().max(1200),
  bioLong: z.string().max(3000),
  songs: z.array(songSchema).max(3),
  release: z.object({
    title: z.string().max(160),
    kind: z.string().max(40),
    date: z.string().max(40),
    link: z.string().max(500),
    note: z.string().max(400),
  }),
  live: z.array(z.string().max(200)).max(4),
  quotes: z.array(quoteSchema).max(3),
  contact: z.object({
    email: z.string().max(200),
    booking: z.string().max(200),
    phone: z.string().max(60),
  }),
  socials: z.object({
    instagram: z.string().max(200),
    youtube: z.string().max(500),
    spotify: z.string().max(500),
    bandcamp: z.string().max(500),
    website: z.string().max(500),
  }),
  credits: z.string().max(400),
  photoCredit: z.string().max(160),
  photoBw: z.boolean(),
  pitchIntro: z.object({
    radio: z.string().max(600),
    venue: z.string().max(600),
    blog: z.string().max(600),
  }),
  // uniform prep: distributor metadata (blank until the artist fills it)
  // and export-pack checklist state.
  prep: z.object({
    genre: z.string().max(120),
    label: z.string().max(160),
    isrc: z.string().max(40),
    upc: z.string().max(40),
    language: z.string().max(60),
    explicit: z.string().max(20),
    copyright: z.string().max(200),
    publishing: z.string().max(200),
    distributor: z.string().max(120),
    done: z.array(z.string().max(60)).max(60),
    canvaLink: z.string().max(500),
  }),
  templates: z
    .array(
      z.object({
        id: z.string().max(40),
        name: z.string().max(80),
        layout: z.enum(["press", "social", "cover", "poster"]),
        headline: z.string().max(160),
        subline: z.string().max(240),
        footer: z.string().max(160),
        align: z.enum(["left", "centre"]),
        scale: z.number().min(0.6).max(1.8),
        usePhoto: z.boolean(),
        bar: z.boolean(),
        style: z.string().max(40).default(""),
      }),
    )
    .max(24),
  // band style guide, applied to the sheet and prep files.
  guide: z.object({
    paper: z.string().max(20),
    ink: z.string().max(20),
    accent: z.string().max(20),
    font: z.string().max(80),
    fontSource: z.enum(["google", "system"]),
    lowercase: z.boolean(),
    fullStops: z.boolean(),
    margin: z.number().min(3).max(14),
    imagery: z.string().max(600),
    voiceDo: z.string().max(600),
    voiceDont: z.string().max(600),
  }),
  // writing + image/template style choices. defaults keep sheets saved
  // before these dropdowns existed valid. crazy styles are for social,
  // cover and poster; readablePress keeps the press sheet clean.
  writing: z
    .object({
      style: z.enum(["plain", "warm", "dry", "bold", "poetic", "factual"]).default("plain"),
      tone: z
        .enum(["friendly", "formal", "playful", "serious", "deadpan", "enthusiastic"])
        .default("friendly"),
      bioLength: z.enum(["one-line", "short", "standard", "long"]).default("short"),
      audience: z
        .enum(["everyone", "radio", "venues", "press", "fans", "promoters", "sync"])
        .default("everyone"),
      voice: z.enum(["first", "third", "we", "direct"]).default("third"),
      crazy: z
        .enum([
          "",
          "glitch",
          "photocopy-zine",
          "rave-flyer",
          "brutalist",
          "chrome",
          "acid",
          "medieval",
          "space",
          "underwater",
          "western-wanted",
          "tabloid",
          "dada-collage",
        ])
        .default(""),
      era: z
        .enum([
          "",
          "medieval-chant",
          "renaissance",
          "baroque",
          "classical",
          "romantic",
          "ragtime",
          "blues-1920s",
          "jazz-age",
          "swing-big-band",
          "bebop",
          "country-hillbilly",
          "gospel",
          "doo-wop",
          "rock-and-roll-1950s",
        ])
        .default(""),
      readablePress: z.boolean().default(true),
    })
    .default({
      style: "plain",
      tone: "friendly",
      bioLength: "short",
      audience: "everyone",
      voice: "third",
      crazy: "",
      era: "",
      readablePress: true,
    }),
  // launch room: guided simultaneous update. ticks, launch time and the
  // user's own platform links. no passwords, no fake direct export.
  launch: z
    .object({
      at: z.string().max(40).default(""),
      done: z.array(z.string().max(80)).max(200).default([]),
      links: z.record(z.string().max(40), z.string().max(500)).default({}),
    })
    .default({ at: "", done: [], links: {} }),
  // release room + hosted page + prove-it checks. gigs and pre-save are
  // the artist's own facts; cold-test and name-check ticks are theirs too.
  extra: z
    .object({
      presave: z.string().max(500).default(""),
      hostedUrl: z.string().max(500).default(""),
      gigs: z
        .array(
          z.object({
            date: z.string().max(40).default(""),
            venue: z.string().max(160).default(""),
            city: z.string().max(120).default(""),
            link: z.string().max(500).default(""),
          }),
        )
        .max(24)
        .default([]),
      coldTest: z
        .object({
          testers: z
            .array(
              z.object({
                name: z.string().max(80).default(""),
                seconds: z.number().min(0).max(86400).default(0),
                notes: z.string().max(600).default(""),
                done: z.array(z.string().max(40)).max(20).default([]),
              }),
            )
            .max(5)
            .default([]),
        })
        .default({ testers: [] }),
      nameCheck: z.array(z.string().max(40)).max(20).default([]),
      // release clock: dated tasks counted back from the release date.
      // done ticks, moved/snoozed dates, alarm time, own extra tasks.
      clock: z
        .object({
          done: z.array(z.string().max(60)).max(80).default([]),
          moved: z.record(z.string().max(60), z.string().max(10)).default({}),
          alarmTime: z.string().max(5).default("09:00"),
          custom: z
            .array(
              z.object({
                id: z.string().max(60),
                title: z.string().max(120),
                date: z.string().max(10),
              }),
            )
            .max(24)
            .default([]),
        })
        .default({ done: [], moved: {}, alarmTime: "09:00", custom: [] }),
      // distributor push/pull-back. choice + the artist's own upload link,
      // push-pack ticks and lyrics, and what came back after upload:
      // status and store links. isrc/upc live in prep, release link and
      // pre-save in their usual places, so everything downstream agrees.
      // codes are only ever what the artist pasted. never invented.
      distributor: z
        .object({
          choice: z
            .enum(["", "distrokid", "tunecore", "ditto", "landr", "cdbaby", "amuse", "other"])
            .default(""),
          otherName: z.string().max(80).default(""),
          uploadUrl: z.string().max(500).default(""),
          status: z
            .enum(["", "not-uploaded", "uploaded", "in-review", "delivered", "live", "problem"])
            .default(""),
          spotifyLink: z.string().max(500).default(""),
          appleLink: z.string().max(500).default(""),
          lyrics: z.string().max(6000).default(""),
          checks: z.array(z.string().max(40)).max(20).default([]),
        })
        .default({
          choice: "", otherName: "", uploadUrl: "", status: "",
          spotifyLink: "", appleLink: "", lyrics: "", checks: [],
        }),
    })
    .default({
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
    }),
  // logo generator settings + saved variants + where the logo is used.
  logo: logoSettingsSchema
    .extend({
      useOnSheet: z.boolean().default(false),
      useInPrep: z.boolean().default(true),
      variants: z
        .array(
          logoSettingsSchema.extend({
            id: z.string().max(40),
            label: z.string().max(80),
          }),
        )
        .max(24)
        .default([]),
    })
    .default(blankLogo),
});

export type SheetData = z.infer<typeof sheetDataSchema>;

export function blankSheet(): SheetData {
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
    logo: { ...blankLogo, variants: [] },
  };
}

/** merge stored json over a blank sheet, so a sheet saved by an older
 *  shape keeps every field it has instead of blanking wholesale (and then
 *  being overwritten blank on the next autosave). */
export function salvage(value: unknown, base: unknown): unknown {
  if (Array.isArray(base)) return Array.isArray(value) ? value : base;
  if (base && typeof base === "object") {
    const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        out[k] = k in out ? salvage(v, out[k]) : v;
      }
    }
    return out;
  }
  return value === undefined ? base : value;
}

export function storedDataIsSound(raw: string): boolean {
  try {
    sheetDataSchema.parse(JSON.parse(raw));
    return true;
  } catch {
    return false;
  }
}

