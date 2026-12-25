// pack. — files every release needs, named the same way
// every time. crop tool, abstract artwork, prompt builder with bring-your-
// own-key providers, distributor metadata. blank fields stay blank.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  CRAZY_STYLES,
  ERA_STYLES,
  GENRES,
  copyText,
  csvText,
  crazyDef, downloadBlob,
  downloadText,
  drawTexture,
  eraDef,
  fetchWithTimeout,
  fileBase,
  href,
  instagramUrl,
  safeColour,
  metadataRows,
  slugify,
  words,
  type SheetData,
  type Texture
} from "./press";
import { Templates } from "./templates";
import { ZipPack } from "./pack";
import { StyleSelect } from "./style";

type PrepData = SheetData["prep"];

const CROPS = [
  { id: "cover", label: "cover.", w: 3000, h: 3000, note: "distributors and streaming. keep type inside the dashed margin." },
  { id: "profile", label: "profile.", w: 1080, h: 1080, note: "square, but shown in a circle. keep the subject inside the circle." },
  { id: "feed", label: "feed.", w: 1080, h: 1350, note: "portrait post. the tallest the feed shows in full." },
  { id: "story", label: "story / reel.", w: 1080, h: 1920, note: "keep faces and type between the dashed lines." },
  { id: "banner", label: "banner.", w: 2560, h: 1440, note: "channel banner. only the dashed middle shows everywhere." },
] as const;
type CropId = (typeof CROPS)[number]["id"];

function packFiles(data: SheetData): { id: string; label: string; filename: string; note: string }[] {
  const base = fileBase(data);
  const artist = slugify(data.artist) || "artist";
  return [
    { id: "cover", label: "cover artwork.", filename: `${base}_cover_3000x3000.jpg`, note: "3000 × 3000. no borders, no logos, no web addresses." },
    { id: "profile", label: "profile picture.", filename: `${artist}_profile_1080x1080.jpg`, note: "1080 × 1080, circle-safe." },
    { id: "banner", label: "banner.", filename: `${artist}_banner_2560x1440.jpg`, note: "2560 × 1440, safe area in the middle." },
    { id: "feed", label: "feed post.", filename: `${base}_feed_1080x1350.jpg`, note: "1080 × 1350." },
    { id: "story", label: "story / reel cover.", filename: `${base}_story_1080x1920.jpg`, note: "1080 × 1920." },
    { id: "press-photo", label: "press photo.", filename: `${artist}_press-photo.jpg`, note: "biggest you have, black and white version too." },
    { id: "press-sheet", label: "press sheet.", filename: `${artist}-press-sheet-radio.html`, note: "from sheet, print file. one per version." },
    { id: "metadata", label: "release details.", filename: `${base}_metadata.csv`, note: "from below. blanks stay blank until you fill them." },
    { id: "credits", label: "credits.", filename: `${base}_credits.txt`, note: "who did what, typed once." },
    ...(data.logo.useInPrep
      ? [
          { id: "logo-svg", label: "logo, vector.", filename: `${artist}-logo-${data.logo.layout}.svg`, note: "from look, below. print and design tools." },
          { id: "logo-transparent", label: "logo, transparent.", filename: `${artist}-logo-${data.logo.layout}-transparent.svg`, note: "sits on any background. black and white versions too." },
          { id: "logo-png", label: "logo, png.", filename: `${artist}-logo-transparent-2400.png`, note: "2400 wide, transparent." },
          { id: "logo-profile", label: "logo profile picture.", filename: `${artist}-logo-profile-1080.png`, note: "icon only, 1080 × 1080, circle-safe." },
          { id: "logo-favicon", label: "favicon.", filename: `${artist}-logo-favicon-64.png`, note: "64 × 64, plus a 180 touch icon." },
        ]
      : []),
  ];
}

export function packTotal(data: SheetData): number {
  return CHECKLIST.length + (data.logo.useInPrep ? 1 : 0);
}
/** ticks that still count: stale ids and a logo tick with logo files off
 *  must not push the count past the total. */
export function packDoneCount(data: SheetData): number {
  const ids = new Set(CHECKLIST.map((c) => c.id));
  if (data.logo.useInPrep) ids.add("logo");
  return data.prep.done.filter((d) => ids.has(d)).length;
}
const CHECKLIST: { id: string; label: string }[] = [
  { id: "cover", label: "cover artwork 3000 × 3000, checked small as a thumbnail." },
  { id: "profile", label: "profile picture updated everywhere, circle-safe." },
  { id: "banner", label: "banner updated, safe area checked on phone and tv." },
  { id: "feed-story", label: "feed and story crops made from the same artwork." },
  { id: "metadata", label: "release details filled: genre, language, explicit flag." },
  { id: "isrc-upc", label: "isrc and upc added, or left blank for the distributor to assign." },
  { id: "credits", label: "credits typed once and pasted everywhere." },
  { id: "bios", label: "bio lengths pasted: one line, short, long." },
  { id: "links", label: "links checked: listen, socials, website all open the right page." },
  { id: "press-sheet", label: "press sheet versions made: radio, venue, blog." },
  { id: "pitch", label: "pitch emails copied and personalised per person." },
];

export function Prep({
  data,
  update,
  photoUrl,
  onUseAsPhoto,
  say,
  children,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  photoUrl: string | null;
  onUseAsPhoto: (blob: Blob) => Promise<void>;
  say: (msg: string) => void;
  /** the look section: logo and guide, once. */
  children?: ReactNode;
}) {
  const prep = data.prep;
  const setPrep = (patch: Partial<PrepData>) => update({ prep: { ...prep, ...patch } });
  const [cropSource, setCropSource] = useState<string | null>(null);

  const sendToCrop = (url: string) => {
    setCropSource(url);
    say("sent to picture sizes below.");
    document.getElementById("crop-tool")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="pb-10">
      <p className="max-w-xl pt-2 text-lg font-light leading-snug">
        what is missing, then the download. everything else is below, in order.
      </p>

      <PrepSection title="your pack." hint="one zip, everything in it.">
        <ZipPack data={data} photoUrl={photoUrl} say={say} />
      </PrepSection>

      {children}

      <PrepSection title="checklist." hint="tick as each file lands.">
        <ul className="mt-2">
          {[
            ...CHECKLIST,
            ...(data.logo.useInPrep
              ? [{ id: "logo", label: "logo files downloaded: svg, transparent, black, white, profile, favicon." }]
              : []),
          ].map((item) => {
            const done = prep.done.includes(item.id);
            return (
              <li key={item.id} className="border-b border-[var(--border)]">
                <label className="flex cursor-pointer items-start gap-3 py-3">
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() =>
                      setPrep({
                        done: done ? prep.done.filter((d) => d !== item.id) : [...prep.done, item.id],
                      })
                    }
                    className="mt-1 h-5 w-5 flex-none accent-[var(--accent)]"
                  />
                  <span className={done ? "text-[var(--dim)] line-through" : ""}>{item.label}</span>
                </label>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-sm text-[var(--dim)]">
          {packDoneCount(data)} of {packTotal(data)} done.
        </p>

        <h3 className="mt-8 text-lg">file names.</h3>
        <ul className="mt-2">
          {packFiles(data).map((f) => (
            <li key={f.id} className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] py-3">
              <div className="min-w-0">
                <div>{f.label}</div>
                <div className="truncate text-sm text-[var(--dim)]">{f.filename}</div>
                <div className="text-sm text-[var(--dim)]">{f.note}</div>
              </div>
              <button
                type="button"
                aria-label={`copy file name ${f.filename}`}
                onClick={async () => say((await copyText(f.filename)) ? "file name copied." : "copy didn’t work here.")}
                className="flex-none border border-[var(--text)] px-3 py-2 text-sm"
              >
                copy.
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={async () => {
            const list = packFiles(data).map((f) => f.filename).join("\n");
            say((await copyText(list)) ? "whole file list copied." : "copy didn’t work here.");
          }}
          className="mt-4 w-full border border-[var(--text)] py-3"
        >
          copy the whole list.
        </button>
      </PrepSection>

      <PrepSection title="picture sizes." hint="exact sizes, safe zones shown.">
        <CropTool data={data} photoUrl={photoUrl} source={cropSource} say={say} />
      </PrepSection>

      <PrepSection title="cover art." hint="make it here, or generate it.">
        <Artwork data={data} update={update} say={say} sendToCrop={sendToCrop} onUseAsPhoto={onUseAsPhoto} />
      </PrepSection>

      <PrepSection title="templates." hint="posters and posts, in your look.">
        <Templates data={data} update={update} photoUrl={photoUrl} say={say} />
      </PrepSection>

      <PrepSection title="release details." hint="for distributors. blanks stay blank.">
        <Metadata data={data} setPrep={setPrep} say={say} />
      </PrepSection>

      <PrepSection title="bios and links." hint="copy, paste, done.">
        <BiosLinks data={data} say={say} />
      </PrepSection>
    </div>
  );
}

function PrepSection({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="mt-10 border-t border-[var(--border)] pt-5">
      <h2 className="text-2xl font-light">{title}</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">{hint}</p>
      {children}
    </section>
  );
}

const inputCls =
  "w-full border border-[var(--border)] bg-transparent px-3 py-3 text-base placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none";

function PField({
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
  const id = `p-${uid}`;
  return (
    <div className="mt-4">
      <label htmlFor={id} className="text-sm text-[var(--accent)]">
        {label}
      </label>
      <input
        id={id}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputCls} mt-1`}
      />
    </div>
  );
}

// ---- crop tool -------------------------------------------------------------

function CropTool({
  data,
  photoUrl,
  source,
  say,
}: {
  data: SheetData;
  photoUrl: string | null;
  source: string | null;
  say: (msg: string) => void;
}) {
  const [cropId, setCropId] = useState<CropId>("cover");
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(320);
  const zoomId = useId();
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth || 320));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const dragRef = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const crop = CROPS.find((c) => c.id === cropId) ?? CROPS[0];

  const load = (url: string) => {
    const i = new Image();
    i.onload = () => {
      setImgUrl((prev) => {
        if (prev && prev.startsWith("blob:") && prev !== url) URL.revokeObjectURL(prev);
        return url;
      });
      setImg(i);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    i.onerror = () => say("that image couldn’t be opened.");
    i.src = url;
  };

  useEffect(() => {
    if (source) load(source);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  // geometry: image cover-fits the box, then zoom + drag offset, clamped.
  const boxH = (boxW * crop.h) / crop.w;
  const baseScale = img ? Math.max(boxW / img.naturalWidth, boxH / img.naturalHeight) : 1;
  const dispW = img ? img.naturalWidth * baseScale * zoom : boxW;
  const dispH = img ? img.naturalHeight * baseScale * zoom : boxH;
  const clamp = (o: { x: number; y: number }) => ({
    x: Math.min(0, Math.max(boxW - dispW, o.x)),
    y: Math.min(0, Math.max(boxH - dispH, o.y)),
  });
  const pos = clamp(offset);

  const download = () => {
    if (!img) return;
    const canvas = document.createElement("canvas");
    canvas.width = crop.w;
    canvas.height = crop.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const k = crop.w / boxW;
    ctx.fillStyle = data.guide.paper;
    ctx.fillRect(0, 0, crop.w, crop.h);
    ctx.drawImage(img, pos.x * k, pos.y * k, dispW * k, dispH * k);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const name =
          crop.id === "profile" || crop.id === "banner"
            ? `${slugify(data.artist) || "artist"}_${crop.id}_${crop.w}x${crop.h}.jpg`
            : `${fileBase(data)}_${crop.id}_${crop.w}x${crop.h}.jpg`;
        downloadBlob(blob, name);
        say(`${crop.label} sent to downloads (check it arrived) at ${crop.w} × ${crop.h}.`);
      },
      "image/jpeg",
      0.92,
    );
  };

  return (
    <div id="crop-tool">
      <div className="mt-4 flex flex-wrap border border-[var(--text)]" role="group" aria-label="crop size">
        {CROPS.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={cropId === c.id}
            onClick={() => {
              setCropId(c.id);
              setOffset({ x: 0, y: 0 });
            }}
            className={`flex-1 px-2 py-3 ${cropId === c.id ? "bg-[var(--text)] text-[var(--bg)]" : ""}`}
          >
            {c.label}
            <span className="block text-xs opacity-75">
              {c.w} × {c.h}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-[var(--dim)]">{crop.note}</p>

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => fileRef.current?.click()} className="flex-1 border border-[var(--text)] py-3">
          upload an image.
        </button>
        {photoUrl && (
          <button
            type="button"
            onClick={async () => {
              try {
                const blob = await (await fetch(photoUrl)).blob();
                load(URL.createObjectURL(blob));
              } catch {
                say("couldn’t open the sheet photo here.");
              }
            }}
            className="flex-1 border border-[var(--text)] py-3"
          >
            use sheet photo.
          </button>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        aria-label="choose an image to crop"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) load(URL.createObjectURL(file));
          e.target.value = "";
        }}
      />

      <div
        ref={boxRef}
        tabIndex={img ? 0 : undefined}
        role={img ? "application" : undefined}
        aria-label={img ? "crop area. drag, or focus and use arrow keys to position the image." : undefined}
        onKeyDown={(e) => {
          if (!img) return;
          const step = e.shiftKey ? 20 : 4;
          const moves: Record<string, { x: number; y: number }> = {
            ArrowLeft: { x: -step, y: 0 },
            ArrowRight: { x: step, y: 0 },
            ArrowUp: { x: 0, y: -step },
            ArrowDown: { x: 0, y: step },
          };
          const m = moves[e.key];
          if (m) {
            e.preventDefault();
            setOffset(clamp({ x: pos.x + m.x, y: pos.y + m.y }));
          }
        }}
        className="relative mx-auto mt-4 w-full touch-none select-none overflow-hidden border border-[var(--border)]"
        style={{
          aspectRatio: `${crop.w} / ${crop.h}`,
          // keep the true aspect on tall crops: narrow the box, never squash it.
          maxWidth: `min(28rem, calc(70vh * ${crop.w} / ${crop.h}))`,
          background: safeColour(data.guide.paper, "#e8e2d8"),
        }}
        onPointerDown={(e) => {
          if (!img) return;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          dragRef.current = { px: e.clientX, py: e.clientY, ox: pos.x, oy: pos.y };
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d) return;
          setOffset(clamp({ x: d.ox + (e.clientX - d.px), y: d.oy + (e.clientY - d.py) }));
        }}
        onPointerUp={() => (dragRef.current = null)}
        onPointerCancel={() => (dragRef.current = null)}
      >
        {img && imgUrl ? (
          <img
            src={imgUrl}
            alt="image being cropped"
            draggable={false}
            className="absolute max-w-none"
            style={{ width: dispW, height: dispH, left: pos.x, top: pos.y }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-[var(--dim)]">
            upload an image, use the sheet photo, or send artwork here.
          </div>
        )}
        {img && crop.id === "profile" && (
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed"
            style={{
              width: "92%",
              aspectRatio: "1",
              borderColor: data.guide.accent,
              boxShadow: `0 0 0 999px ${data.guide.ink}55`,
            }}
          />
        )}
        {img && crop.id === "banner" && (
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border-2 border-dashed"
            style={{ width: "48.2%", height: "23.5%", borderColor: data.guide.accent }}
          >
            <span
              className="absolute -top-6 left-0 text-xs"
              style={{ color: data.guide.accent }}
            >
              safe everywhere.
            </span>
          </div>
        )}
        {img && crop.id === "story" && (
          <>
            <div aria-hidden className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed" style={{ top: "14%", borderColor: data.guide.accent }} />
            <div aria-hidden className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed" style={{ bottom: "20%", borderColor: data.guide.accent }} />
          </>
        )}
        {img && crop.id === "cover" && (
          <div
            aria-hidden
            className="pointer-events-none absolute border border-dashed"
            style={{ inset: "7%", borderColor: data.guide.accent }}
          />
        )}
      </div>

      {img && (
        <>
          <p className="mt-3 text-sm text-[var(--dim)]">
            your image is {img.naturalWidth} × {img.naturalHeight}.
            {img.naturalWidth < crop.w || img.naturalHeight < crop.h
              ? ` smaller than ${crop.w} × ${crop.h}, so the download will be stretched up and may look soft.`
              : " big enough for this size."}
          </p>
          <label htmlFor={zoomId} className="mt-4 flex items-baseline justify-between text-sm text-[var(--accent)]">
            <span>zoom. drag the image to position it.</span>
            <span className="text-[var(--dim)]">{zoom.toFixed(2)}×</span>
          </label>
          <input
            id={zoomId}
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
          <button type="button" onClick={download} className="mt-2 w-full border border-[var(--text)] py-4 text-lg">
            download {crop.label} {crop.w} × {crop.h}
          </button>
        </>
      )}
    </div>
  );
}

// ---- artwork: abstract generator + prompt + providers ----------------------

const ABSTRACT_STYLES = ["arcs.", "bars.", "sun.", "steps.", "lines."] as const;

function drawAbstract(
  canvas: HTMLCanvasElement,
  style: string,
  seed: number,
  guide: SheetData["guide"],
  text: string,
  treatment?: { paper: string; ink: string; accent: string; texture: Texture } | null,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const u = Math.min(w, h);
  let s = seed * 9301 + 49297;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  ctx.fillStyle = treatment?.paper ?? guide.paper;
  ctx.fillRect(0, 0, w, h);
  const ink = treatment?.ink ?? guide.ink;
  const accent = treatment?.accent ?? guide.accent;

  if (style === "arcs.") {
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.strokeStyle = i % 2 ? accent : ink;
      ctx.lineWidth = u * (0.02 + rnd() * 0.05);
      const r = u * (0.16 + i * 0.11);
      const start = rnd() * Math.PI;
      ctx.arc(w / 2, h * 0.62, r, start, start + Math.PI * (0.7 + rnd()));
      ctx.stroke();
    }
  } else if (style === "bars.") {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const bw = w / (n * 1.6);
      const bh = h * (0.25 + rnd() * 0.6);
      ctx.fillStyle = i === Math.floor(n / 2) ? accent : ink;
      ctx.fillRect(w * 0.14 + i * bw * 1.6, h - bh - h * 0.14, bw, bh);
    }
  } else if (style === "sun.") {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(w * (0.35 + rnd() * 0.3), h * 0.42, u * 0.21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.fillRect(w * 0.1, h * 0.68, w * 0.8, u * 0.018);
    ctx.fillRect(w * 0.1, h * 0.74, w * 0.55, u * 0.018);
  } else if (style === "steps.") {
    const n = 6;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i === n - 1 ? accent : ink;
      const sw = (w * 0.76) / n;
      ctx.fillRect(w * 0.12 + i * sw, h * 0.82 - (i + 1) * h * 0.1, sw, h * 0.1);
    }
  } else {
    for (let i = 0; i < 9; i++) {
      ctx.strokeStyle = i === 4 ? accent : ink;
      ctx.lineWidth = u * 0.012;
      ctx.beginPath();
      const y = h * 0.18 + i * h * 0.075;
      ctx.moveTo(w * 0.12, y);
      ctx.lineTo(w * (0.5 + rnd() * 0.38), y);
      ctx.stroke();
    }
  }

  if (treatment) drawTexture(ctx, w, h, treatment.texture, ink, accent, seed);
  if (text.trim()) {
    ctx.fillStyle = ink;
    let size = Math.round(u * 0.085);
    ctx.font = `300 ${size}px "Jost", system-ui, sans-serif`;
    while (size > 12 && ctx.measureText(text.trim().toLowerCase()).width > w * 0.8) {
      size = Math.floor(size * 0.92);
      ctx.font = `300 ${size}px "Jost", system-ui, sans-serif`;
    }
    ctx.textBaseline = "alphabetic";
    ctx.fillText(text.trim().toLowerCase(), w * 0.1, h * 0.93);
  }
}

const PROMPT_STYLES = [
  { id: "guide", label: "my guide colours.", text: "" },
  { id: "bw", label: "black and white photo.", text: "black and white photograph, real room, natural light, grain, no retouching" },
  { id: "drawn", label: "drawn lines.", text: "hand-drawn ink lines on paper, one accent colour, lots of empty space" },
  { id: "abstract", label: "abstract shapes.", text: "flat abstract shapes, arcs and bars, print poster, lots of empty space" },
  { id: "type", label: "type only.", text: "typography only, lowercase words on plain paper, nothing else" },
] as const;

type Provider = "cloudflare" | "copy";

const CRAZY_TEXTURE: Record<string, Texture> = {
  glitch: "grain", "photocopy-zine": "grain", "rave-flyer": "rays", brutalist: "none",
  chrome: "vignette", acid: "rays", medieval: "speckle", space: "speckle",
  underwater: "vignette", "western-wanted": "speckle", tabloid: "halftone", "dada-collage": "speckle",
};

/** palette + texture for the recorded crazy / era choice, if any. */
function treatmentFor(data: SheetData) {
  const cz = crazyDef(data.writing.crazy);
  if (cz) return { paper: cz.paper, ink: cz.ink, accent: cz.accent, texture: CRAZY_TEXTURE[cz.id] ?? "grain" };
  const era = eraDef(data.writing.era);
  if (era) return { paper: era.paper, ink: era.ink, accent: era.accent, texture: era.texture };
  return null;
}

function Artwork({
  data,
  update,
  say,
  sendToCrop,
  onUseAsPhoto,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  say: (msg: string) => void;
  sendToCrop: (url: string) => void;
  onUseAsPhoto: (blob: Blob) => Promise<void>;
}) {
  const guide = data.guide;
  const [style, setStyle] = useState<string>("arcs.");
  const [seed, setSeed] = useState(3);
  const [withText, setWithText] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [subject, setSubject] = useState("");
  const [promptStyle, setPromptStyle] = useState<string>(() =>
    data.writing.crazy ? `crazy:${data.writing.crazy}` : data.writing.era ? `era:${data.writing.era}` : "guide",
  );
  const [provider, setProvider] = useState<Provider>("cloudflare");
  const [cfAccount, setCfAccount] = useState(() => localStorage.getItem("press.cf.account") ?? "");
  const [cfToken, setCfToken] = useState(() => localStorage.getItem("press.cf.token") ?? "");
  const [generated, setGenerated] = useState<string | null>(null);
  const [genBusy, setGenBusy] = useState(false);
  const [genNote, setGenNote] = useState("");

  const artworkText = withText ? data.release.title || data.artist : "";
  const treatment = treatmentFor(data);
  const treatmentKey = `${data.writing.crazy}|${data.writing.era}`;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) drawAbstract(canvas, style, seed, guide, artworkText, treatmentFor(data));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, seed, guide, artworkText, treatmentKey]);

  const downloadAbstract = (size: number, label: string) => {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    drawAbstract(canvas, style, seed, guide, artworkText, treatment);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        downloadBlob(blob, `${fileBase(data)}_${label}_${size}x${size}.jpg`);
        say(`artwork sent to downloads (check it arrived) at ${size} × ${size}.`);
      },
      "image/jpeg",
      0.92,
    );
  };

  const prompt = (() => {
    const chosen = PROMPT_STYLES.find((p) => p.id === promptStyle);
    const cz = promptStyle.startsWith("crazy:") ? crazyDef(promptStyle.slice(6)) : null;
    const era = promptStyle.startsWith("era:") ? eraDef(promptStyle.slice(4)) : null;
    const styleText = cz
      ? `${cz.prompt}, colours ${cz.paper} ${cz.ink} ${cz.accent}`
      : era
        ? `${era.prompt}, colours ${era.paper} ${era.ink} ${era.accent}, ${era.effect}`
        : promptStyle === "guide"
          ? `flat paper background ${guide.paper}, ink ${guide.ink}, accent ${guide.accent} only, square corners, lowercase type, as little design as possible`
          : (chosen?.text ?? "");
    const bits = [
      subject.trim() || `cover artwork for ${data.artist.trim() || "an artist"}${data.release.title.trim() ? `, “${data.release.title.trim()}”` : ""}`,
      styleText,
      "square composition, subject centred with room around it, no gradients, no shadows, no extra colours, no watermark, no logos",
    ];
    return bits.join(". ") + ".";
  })();

  const generate = async () => {
    setGenNote("");
    if (provider === "copy") {
      say((await copyText(prompt)) ? "prompt copied. paste it into your image tool." : "copy didn’t work here.");
      return;
    }
    setGenBusy(true);
    try {
        if (!cfAccount.trim() || !cfToken.trim()) {
          setGenNote("add your cloudflare account id and token below, or copy the prompt and run it in your dashboard.");
          return;
        }
        const res = await fetchWithTimeout(
          `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAccount.trim())}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${cfToken.trim()}`, "Content-Type": "application/json" },
            body: JSON.stringify({ prompt, steps: 4 }),
          },
        );
        const json = (await res.json().catch(() => null)) as {
          result?: { image?: string };
          errors?: { message?: string }[];
        } | null;
        const image = json?.result?.image;
        if (!res.ok || !image) {
          throw new Error(json?.errors?.[0]?.message ?? `cloudflare answered ${res.status}`);
        }
        setGenerated((prev) => {
          if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
          return `data:image/jpeg;base64,${image}`;
        });
        setGenNote("made with cloudflare flux.1 schnell on your account.");
    } catch (e) {
      setGenNote(
        `couldn’t generate from here (${e instanceof Error ? e.message : "network error"}). copy the prompt and run it with the provider, or use the abstract artwork above.`,
      );
    } finally {
      setGenBusy(false);
    }
  };

  return (
    <div>
      <h3 className="mt-5 text-lg">abstract artwork, made here.</h3>
      <p className="mt-1 text-sm text-[var(--dim)]">
        paper, ink and your accent. no account, no key, works offline.
      </p>
      <canvas ref={canvasRef} width={720} height={720} className="mt-3 w-full max-w-md border border-[var(--border)]" aria-label="abstract artwork preview" />
      <div className="grid gap-x-6 sm:grid-cols-2">
        <StyleSelect
          label="artwork style."
          value={style}
          onChange={setStyle}
          options={ABSTRACT_STYLES.map((s) => ({ id: s, label: s }))}
        />
        <StyleSelect
          label="treatment. (crazy or era)"
          value={data.writing.crazy ? `crazy:${data.writing.crazy}` : data.writing.era ? `era:${data.writing.era}` : ""}
          onChange={(v) => {
            if (v.startsWith("crazy:")) {
              update({ writing: { ...data.writing, crazy: v.slice(6) as SheetData["writing"]["crazy"], era: "" } });
              setPromptStyle(v);
            } else if (v.startsWith("era:")) {
              update({ writing: { ...data.writing, era: v.slice(4) as SheetData["writing"]["era"], crazy: "" } });
              setPromptStyle(v);
            } else {
              update({ writing: { ...data.writing, crazy: "", era: "" } });
              setPromptStyle("guide");
            }
          }}
          options={[
            { id: "", label: "none. guide colours." },
            ...CRAZY_STYLES.map((c) => ({ id: `crazy:${c.id}`, label: `crazy: ${c.label}` })),
            ...ERA_STYLES.map((e) => ({ id: `era:${e.id}`, label: `era: ${e.label} ${e.years}.` })),
          ]}
          hint="colours and texture follow the choice. recorded in the guide."
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setSeed(seed + 1)} className="border border-[var(--text)] px-4 py-2">
          another.
        </button>
        <button
          type="button"
          aria-pressed={withText}
          onClick={() => setWithText(!withText)}
          className="border border-[var(--text)] px-4 py-2"
        >
          {withText ? "title on. tap to hide." : "title off. tap to show."}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => downloadAbstract(3000, "cover")} className="border border-[var(--text)] px-5 py-3">
          download cover 3000 × 3000.
        </button>
        <button type="button" onClick={() => downloadAbstract(1080, "profile")} className="border border-[var(--text)] px-5 py-3">
          download 1080 × 1080.
        </button>
        <button
          type="button"
          onClick={() => {
            const canvas = document.createElement("canvas");
            canvas.width = 1600;
            canvas.height = 1600;
            drawAbstract(canvas, style, seed, guide, artworkText, treatment);
            sendToCrop(canvas.toDataURL("image/jpeg", 0.92));
          }}
          className="border border-[var(--text)] px-5 py-3"
        >
          send to crop.
        </button>
      </div>

      <h3 className="mt-10 text-lg">or generate one.</h3>
      <PField
        label="what should it show?"
        value={subject}
        onChange={setSubject}
        placeholder="a house at night, one lit window"
      />
      <StyleSelect
        label="image style."
        value={promptStyle}
        onChange={(v) => {
          setPromptStyle(v);
          if (v.startsWith("crazy:"))
            update({ writing: { ...data.writing, crazy: v.slice(6) as SheetData["writing"]["crazy"], era: "" } });
          if (v.startsWith("era:"))
            update({ writing: { ...data.writing, era: v.slice(4) as SheetData["writing"]["era"], crazy: "" } });
        }}
        options={[
          ...PROMPT_STYLES.map((p) => ({ id: p.id, label: p.label })),
          ...CRAZY_STYLES.map((c) => ({ id: `crazy:${c.id}`, label: `crazy: ${c.label}` })),
          ...ERA_STYLES.map((e) => ({ id: `era:${e.id}`, label: `era: ${e.label} ${e.years}.` })),
        ]}
        hint="crazy and era choices are recorded in the style guide."
      />
      <div className="mt-4">
        <label htmlFor="art-prompt" className="text-sm text-[var(--accent)]">
          the prompt.
        </label>
        <textarea id="art-prompt" value={prompt} readOnly rows={4} className={`${inputCls} mt-1 leading-relaxed`} />
      </div>

      <div className="mt-4 flex border border-[var(--text)]" role="group" aria-label="image provider">
        {(
          [
            ["cloudflare", "cloudflare flux."],
            ["copy", "copy prompt."],
          ] as [Provider, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={provider === id}
            onClick={() => setProvider(id)}
            className={`flex-1 px-2 py-3 ${provider === id ? "bg-[var(--text)] text-[var(--bg)]" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-[var(--dim)]">
        {provider === "cloudflare"
          ? "recommended. flux.1 schnell on cloudflare workers ai, free daily allowance on your own account."
            : "take the prompt to any image tool you already use."}
      </p>

      {provider === "cloudflare" && (
        <div className="mt-2 border border-[var(--border)] p-4">
          <PField
            label="cloudflare account id."
            value={cfAccount}
            onChange={(v) => {
              setCfAccount(v);
              localStorage.setItem("press.cf.account", v);
            }}
            placeholder="from your cloudflare dashboard"
          />
          <div className="mt-4">
            <label htmlFor="cf-token" className="text-sm text-[var(--accent)]">
              cloudflare api token.
            </label>
            <input
              id="cf-token"
              type="password"
              autoComplete="off"
              value={cfToken}
              placeholder="workers ai token"
              onChange={(e) => {
                setCfToken(e.target.value);
                localStorage.setItem("press.cf.token", e.target.value);
              }}
              className={`${inputCls} mt-1`}
            />
          </div>
          <p className="mt-3 text-sm text-[var(--dim)]">
            stored only in this browser, on this device. never sent anywhere except cloudflare when you press
            generate. never share your token with anyone, including us.
          </p>
          {(cfAccount || cfToken) && (
            <button
              type="button"
              onClick={() => {
                setCfAccount("");
                setCfToken("");
                localStorage.removeItem("press.cf.account");
                localStorage.removeItem("press.cf.token");
                say("key removed from this browser.");
              }}
              className="mt-2 text-sm underline"
            >
              remove key from this browser.
            </button>
          )}
        </div>
      )}

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          disabled={genBusy}
          onClick={generate}
          className="flex-1 border border-[var(--text)] py-4 text-lg disabled:opacity-50"
        >
          {genBusy ? "generating." : provider === "copy" ? "copy prompt." : "generate."}
        </button>
        <button
          type="button"
          onClick={async () => say((await copyText(prompt)) ? "prompt copied." : "copy didn’t work here.")}
          className="flex-1 border border-[var(--text)] py-4 text-lg"
        >
          copy prompt.
        </button>
      </div>
      {genNote && <p className="mt-3 text-sm text-[var(--dim)]">{genNote}</p>}

      {generated && (
        <div className="mt-4">
          <img src={generated} alt="generated artwork" className="w-full max-w-md border border-[var(--border)]" />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                const blob = await (await fetch(generated)).blob();
                const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
                downloadBlob(blob, `${fileBase(data)}_generated_1024x1024.${ext}`);
                say("generated image sent to downloads (check it arrived).");
              }}
              className="border border-[var(--text)] px-5 py-3"
            >
              download.
            </button>
            <button type="button" onClick={() => sendToCrop(generated)} className="border border-[var(--text)] px-5 py-3">
              send to crop.
            </button>
            <button
              type="button"
              onClick={async () => {
                const blob = await (await fetch(generated)).blob();
                await onUseAsPhoto(blob).catch(() => say("couldn’t add that as the sheet photo."));
              }}
              className="border border-[var(--text)] px-5 py-3"
            >
              use as sheet photo.
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---- metadata --------------------------------------------------------------

function Metadata({
  data,
  setPrep,
  say,
}: {
  data: SheetData;
  setPrep: (patch: Partial<PrepData>) => void;
  say: (msg: string) => void;
}) {
  const p = data.prep;
  const csv = () => csvText(metadataRows(data));
  const text = () => metadataRows(data).map(([k, v]) => `${k}: ${v}`).join("\n");

  return (
    <div>
      <p className="mt-2 text-sm text-[var(--dim)]">
        isrc, upc and your distributor are in release, typed once there. they are in the csv below.
      </p>
      <div className="grid gap-x-6 sm:grid-cols-2">
        <StyleSelect
          label="genre."
          value={p.genre.trim()}
          onChange={(v) => setPrep({ genre: v })}
          options={[
            { id: "", label: "not set." },
            ...GENRES.map((g) => ({ id: g, label: `${g}.` })),
            ...(p.genre.trim() && !GENRES.includes(p.genre.trim())
              ? [{ id: p.genre.trim(), label: `${p.genre.trim()}. (typed)` }]
              : []),
          ]}
        />
        <PField label="label." value={p.label} onChange={(v) => setPrep({ label: v })} placeholder="label name, if any" />
        <PField label="language." value={p.language} onChange={(v) => setPrep({ language: v })} placeholder="english" />
        <div className="mt-4">
          <label htmlFor="explicit" className="text-sm text-[var(--accent)]">
            explicit.
          </label>
          <select
            id="explicit"
            value={p.explicit}
            onChange={(e) => setPrep({ explicit: e.target.value })}
            className={`${inputCls} mt-1`}
          >
            <option value="">not set.</option>
            <option value="clean">clean.</option>
            <option value="explicit">explicit.</option>
            <option value="instrumental">instrumental.</option>
          </select>
        </div>
        <PField label="copyright." value={p.copyright} onChange={(v) => setPrep({ copyright: v })} placeholder="© year name" />
        <PField label="publishing." value={p.publishing} onChange={(v) => setPrep({ publishing: v })} placeholder="publisher, if any" />
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            downloadText(csv(), `${fileBase(data)}_metadata.csv`, "text/csv");
            say("release details csv sent to downloads (check it arrived).");
          }}
          className="border border-[var(--text)] px-5 py-3"
        >
          download csv.
        </button>
        <button
          type="button"
          onClick={async () => say((await copyText(text())) ? "metadata copied as text." : "copy didn’t work here.")}
          className="border border-[var(--text)] px-5 py-3"
        >
          copy as text.
        </button>
        <button
          type="button"
          onClick={() => {
            const credits = [data.credits.trim(), data.photoCredit.trim() ? `photo: ${data.photoCredit.trim()}` : ""]
              .filter(Boolean)
              .join("\n");
            if (!credits) {
              say("no credits typed yet. add them on sheet, under more details.");
              return;
            }
            downloadText(credits, `${fileBase(data)}_credits.txt`);
            say("credits file sent to downloads (check it arrived).");
          }}
          className="border border-[var(--text)] px-5 py-3"
        >
          download credits.
        </button>
      </div>
    </div>
  );
}

// ---- bios and links --------------------------------------------------------

function BiosLinks({ data, say }: { data: SheetData; say: (msg: string) => void }) {
  const bios: { label: string; text: string; note: string }[] = [
    { label: "one line.", text: data.oneLine.trim(), note: `${data.oneLine.trim().length} characters. profiles and pitches.` },
    { label: "short bio.", text: data.bioShort.trim(), note: `${words(data.bioShort)} words. radio, venue, streaming profiles.` },
    { label: "long bio.", text: data.bioLong.trim(), note: `${words(data.bioLong)} words. blogs and programmes.` },
  ];
  const links: { label: string; text: string }[] = [
    { label: "release listen link.", text: data.release.link.trim() ? href(data.release.link) : "" },
    ...data.songs
      .filter((s) => s.title.trim())
      .map((s) => ({ label: `${s.title.trim().toLowerCase()} link.`, text: s.link.trim() ? href(s.link) : "" })),
    { label: "instagram.", text: data.socials.instagram.trim() ? instagramUrl(data.socials.instagram) : "" },
    { label: "youtube.", text: data.socials.youtube.trim() ? href(data.socials.youtube) : "" },
    { label: "spotify.", text: data.socials.spotify.trim() ? href(data.socials.spotify) : "" },
    { label: "bandcamp.", text: data.socials.bandcamp.trim() ? href(data.socials.bandcamp) : "" },
    { label: "website.", text: data.socials.website.trim() ? href(data.socials.website) : "" },
    { label: "contact email.", text: data.contact.email.trim() },
  ];

  const row = (label: string, text: string, note?: string, key?: string) => (
    <li key={key ?? label} className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] py-3">
      <div className="min-w-0">
        <div>{label}</div>
        <div className="truncate text-sm text-[var(--dim)]">{text || "blank. fill it in on sheet."}</div>
        {note && <div className="text-sm text-[var(--dim)]">{note}</div>}
      </div>
      <button
        type="button"
        disabled={!text}
        aria-label={`copy ${label}`}
        onClick={async () => say((await copyText(text)) ? `${label} copied.` : "copy didn’t work here.")}
        className="flex-none border border-[var(--text)] px-3 py-2 text-sm disabled:opacity-40"
      >
        copy.
      </button>
    </li>
  );

  return (
    <div>
      <ul className="mt-2">{bios.map((b) => row(b.label, b.text, b.note))}</ul>
      <ul className="mt-4">{links.map((l, i) => row(l.label, l.text, undefined, `${i}-${l.label}`))}</ul>
      <button
        type="button"
        onClick={async () => {
          const all = [
            ...bios.filter((b) => b.text).map((b) => `${b.label}\n${b.text}`),
            ...links.filter((l) => l.text).map((l) => `${l.label} ${l.text}`),
          ].join("\n\n");
          say((await copyText(all)) ? "bios and links copied together." : "copy didn’t work here.");
        }}
        className="mt-4 w-full border border-[var(--text)] py-3"
      >
        copy all of it.
      </button>
    </div>
  );
}
