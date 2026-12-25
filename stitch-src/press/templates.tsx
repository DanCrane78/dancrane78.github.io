// templates. — build your own in press, or link out to your canva.
// press never copies, scrapes or embeds canva templates: link only.

import { memo, useEffect, useId, useRef, useState } from "react";
import {
  CRAZY_STYLES,
  ERA_STYLES,
  copyText,
  crazyDef,
  displayDate,
  downloadBlob,
  downloadText,
  drawTexture,
  eraDef,
  fontStack,
  googleFontUrl,
  href,
  instagramHandle,
  safeColour,
  slugify,
  type SheetData,
  type Texture,
} from "./press";
import { StyleSelect } from "./style";
import { drawFontMark, drawLogoIcon, drawLogoImageMark, effectiveLogo, hasFontMark, hasLogoImage, logoDisplayName, logoFontStack } from "./logo-core";
import { registerCustomFont } from "./logo";

export type Template = SheetData["templates"][number];

const LAYOUTS = [
  { id: "press", label: "press sheet.", w: 1240, h: 1754, note: "a4 portrait." },
  { id: "social", label: "social post.", w: 1080, h: 1350, note: "feed portrait." },
  { id: "cover", label: "cover.", w: 3000, h: 3000, note: "square, distributor size." },
  { id: "poster", label: "poster.", w: 1240, h: 1754, note: "a4, big type." },
] as const;


// ---- 30 curated starting points --------------------------------------------
// artist jobs, not generic design: out now, gig poster, quote card, cover.
// every one fills from the sheet's own facts; gaps stay as [brackets].
// tap one and it lands in the builder below, fully editable.

export type CuratedTemplate = {
  id: string;
  name: string;
  note: string;
  layout: Template["layout"];
  style: string;
  align: Template["align"];
  scale: number;
  bar: boolean;
  usePhoto: boolean;
  fill: (data: SheetData) => { headline: string; subline: string; footer: string };
};

const artistOf = (d: SheetData) => d.artist.trim() || "[your name]";
const releaseOf = (d: SheetData) => d.release.title.trim() || "[release title]";
const dateOf = (d: SheetData) => (d.release.date.trim() ? displayDate(d.release.date) : "[release date]");
const handleOf = (d: SheetData) =>
  d.socials.instagram.trim() ? `@${instagramHandle(d.socials.instagram)}` : "[@handle]";
const todayKey = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
};
/** the next gig that has not happened yet; past dates never headline. */
const firstGig = (d: SheetData) =>
  [...d.extra.gigs]
    .filter((g) => (g.date.trim() && g.date >= todayKey()) || (!g.date.trim() && g.venue.trim()))
    .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"))[0];
const upcomingGigs = (d: SheetData) =>
  d.extra.gigs.filter((g) => g.date.trim() && g.date >= todayKey());
const quoteOf = (d: SheetData) => d.quotes.find((q) => q.quote.trim() && q.source.trim());

export const CURATED_TEMPLATES: CuratedTemplate[] = [
  { id: "out-now", name: "out now.", note: "release day post.", layout: "social", style: "", align: "left", scale: 1.15, bar: true, usePhoto: true,
    fill: (d) => ({ headline: releaseOf(d), subline: `out now. ${artistOf(d)}`, footer: handleOf(d) }) },
  { id: "countdown", name: "countdown.", note: "days to go, one line.", layout: "social", style: "", align: "centre", scale: 1.3, bar: false, usePhoto: false,
    fill: (d) => ({ headline: releaseOf(d), subline: dateOf(d), footer: `${artistOf(d)} · ${handleOf(d)}` }) },
  { id: "big-name", name: "big name.", note: "name only. brave.", layout: "social", style: "", align: "left", scale: 1.6, bar: true, usePhoto: false,
    fill: (d) => ({ headline: artistOf(d), subline: d.oneLine.trim() || "[one line]", footer: handleOf(d) }) },
  { id: "one-line", name: "one line.", note: "the sentence, huge.", layout: "social", style: "", align: "left", scale: 1.05, bar: false, usePhoto: true,
    fill: (d) => ({ headline: d.oneLine.trim() || "[what you sound like]", subline: artistOf(d), footer: handleOf(d) }) },
  { id: "quote-card", name: "quote card.", note: "someone else said it.", layout: "social", style: "", align: "left", scale: 0.95, bar: true, usePhoto: false,
    fill: (d) => { const q = quoteOf(d); return { headline: q ? `“${q.quote.trim()}”` : "[a quote, with its source]", subline: q ? `— ${q.source.trim()}` : artistOf(d), footer: handleOf(d) }; } },
  { id: "start-here", name: "start here.", note: "three songs, listed.", layout: "social", style: "", align: "left", scale: 1, bar: true, usePhoto: true,
    fill: (d) => ({ headline: "start here", subline: d.songs.map((s) => s.title.trim()).filter(Boolean).join(" · ") || "[three songs]", footer: artistOf(d) }) },
  { id: "lyric-card", name: "lyric card.", note: "one line of the song.", layout: "social", style: "", align: "centre", scale: 1.1, bar: false, usePhoto: true,
    fill: (d) => ({ headline: "[one lyric line]", subline: releaseOf(d), footer: artistOf(d) }) },
  { id: "thank-you", name: "thank you.", note: "after the gig, after the drop.", layout: "social", style: "", align: "centre", scale: 1.2, bar: false, usePhoto: true,
    fill: (d) => ({ headline: "thank you", subline: d.location.trim() ? `${d.location.trim()}. that was a night.` : "[town]. that was a night.", footer: artistOf(d) }) },
  { id: "cover-plain", name: "cover, plain.", note: "name, title, photo. done.", layout: "cover", style: "", align: "left", scale: 1, bar: true, usePhoto: true,
    fill: (d) => ({ headline: releaseOf(d), subline: artistOf(d), footer: "" }) },
  { id: "cover-type", name: "cover, type only.", note: "no photo needed.", layout: "cover", style: "", align: "left", scale: 1.5, bar: false, usePhoto: false,
    fill: (d) => ({ headline: releaseOf(d), subline: artistOf(d), footer: dateOf(d) }) },
  { id: "cover-centred", name: "cover, centred.", note: "quiet and sure.", layout: "cover", style: "", align: "centre", scale: 1.1, bar: false, usePhoto: true,
    fill: (d) => ({ headline: artistOf(d), subline: releaseOf(d), footer: "" }) },
  { id: "gig-poster", name: "gig poster.", note: "who, where, when.", layout: "poster", style: "", align: "left", scale: 1.25, bar: true, usePhoto: true,
    fill: (d) => { const g = firstGig(d); return { headline: artistOf(d), subline: g ? [g.venue.trim(), g.city.trim()].filter(Boolean).join(", ") || "[venue, town]" : "[venue, town]", footer: g?.date ? displayDate(g.date) : "[date]" }; } },
  { id: "tour-dates", name: "tour dates.", note: "every date, one poster.", layout: "poster", style: "", align: "left", scale: 1, bar: true, usePhoto: false,
    fill: (d) => ({ headline: artistOf(d), subline: upcomingGigs(d).map((g) => `${displayDate(g.date)} ${g.city.trim()}`).join(" · ") || "[dates and towns]", footer: handleOf(d) }) },
  { id: "press-clean", name: "press, clean.", note: "the sheet, as a template.", layout: "press", style: "", align: "left", scale: 1, bar: true, usePhoto: true,
    fill: (d) => ({ headline: artistOf(d), subline: d.oneLine.trim() || "[one line]", footer: d.contact.email.trim() || "[contact email]" }) },
  { id: "press-release", name: "press, release first.", note: "for radio inboxes.", layout: "press", style: "", align: "left", scale: 1.1, bar: true, usePhoto: true,
    fill: (d) => ({ headline: releaseOf(d), subline: `${artistOf(d)} · ${dateOf(d)}`, footer: d.contact.email.trim() || "[contact email]" }) },
  { id: "zine", name: "photocopy zine.", note: "cut, paste, staple.", layout: "poster", style: "photocopy-zine", align: "left", scale: 1.2, bar: false, usePhoto: true,
    fill: (d) => ({ headline: artistOf(d), subline: releaseOf(d), footer: handleOf(d) }) },
  { id: "rave", name: "rave flyer.", note: "warehouse energy.", layout: "social", style: "rave-flyer", align: "centre", scale: 1.3, bar: false, usePhoto: false,
    fill: (d) => ({ headline: artistOf(d), subline: releaseOf(d), footer: dateOf(d) }) },
  { id: "tabloid", name: "tabloid.", note: "shout it like news.", layout: "social", style: "tabloid", align: "left", scale: 1.25, bar: false, usePhoto: true,
    fill: (d) => ({ headline: releaseOf(d), subline: `${artistOf(d)} does it again`, footer: dateOf(d) }) },
  { id: "wanted", name: "wanted poster.", note: "reward: a listen.", layout: "poster", style: "western-wanted", align: "centre", scale: 1.15, bar: false, usePhoto: true,
    fill: (d) => ({ headline: "wanted", subline: artistOf(d), footer: releaseOf(d) }) },
  { id: "glitch-cover", name: "glitch cover.", note: "corrupted, on purpose.", layout: "cover", style: "glitch", align: "left", scale: 1.2, bar: false, usePhoto: true,
    fill: (d) => ({ headline: releaseOf(d), subline: artistOf(d), footer: "" }) },
  { id: "brutalist", name: "brutalist.", note: "no decoration.", layout: "poster", style: "brutalist", align: "left", scale: 1.4, bar: false, usePhoto: false,
    fill: (d) => ({ headline: artistOf(d), subline: releaseOf(d), footer: dateOf(d) }) },
  { id: "dada", name: "dada collage.", note: "cut up, rearrange.", layout: "social", style: "dada-collage", align: "left", scale: 1.1, bar: false, usePhoto: true,
    fill: (d) => ({ headline: releaseOf(d), subline: artistOf(d), footer: handleOf(d) }) },
  { id: "jazz-age", name: "jazz age.", note: "gold on near-black.", layout: "poster", style: "jazz-age", align: "centre", scale: 1.15, bar: false, usePhoto: false,
    fill: (d) => ({ headline: artistOf(d), subline: releaseOf(d), footer: dateOf(d) }) },
  { id: "bebop", name: "bebop.", note: "space is the rhythm.", layout: "cover", style: "bebop", align: "left", scale: 1.2, bar: false, usePhoto: true,
    fill: (d) => ({ headline: releaseOf(d), subline: artistOf(d), footer: "" }) },
  { id: "swing", name: "swing poster.", note: "name, hall, date.", layout: "poster", style: "swing-big-band", align: "centre", scale: 1.15, bar: false, usePhoto: false,
    fill: (d) => { const g = firstGig(d); return { headline: artistOf(d), subline: g ? [g.venue.trim(), g.city.trim()].filter(Boolean).join(", ") || "[hall, town]" : "[hall, town]", footer: g?.date ? displayDate(g.date) : "[date]" }; } },
  { id: "blues-label", name: "blues label.", note: "like a 78 side.", layout: "cover", style: "blues-1920s", align: "centre", scale: 1.05, bar: false, usePhoto: false,
    fill: (d) => ({ headline: releaseOf(d), subline: artistOf(d), footer: d.prep.label.trim() || "[label]" }) },
  { id: "gospel", name: "gospel programme.", note: "centred, ordered, warm.", layout: "poster", style: "gospel", align: "centre", scale: 1.15, bar: false, usePhoto: false,
    fill: (d) => ({ headline: artistOf(d), subline: releaseOf(d), footer: dateOf(d) }) },
  { id: "doo-wop", name: "doo-wop sleeve.", note: "script and pastel.", layout: "cover", style: "doo-wop", align: "centre", scale: 1.1, bar: false, usePhoto: true,
    fill: (d) => ({ headline: releaseOf(d), subline: artistOf(d), footer: "" }) },
  { id: "rock-roll", name: "rock and roll.", note: "name enormous.", layout: "poster", style: "rock-and-roll-1950s", align: "centre", scale: 1.35, bar: false, usePhoto: true,
    fill: (d) => { const g = firstGig(d); return { headline: artistOf(d), subline: releaseOf(d), footer: g?.date ? displayDate(g.date) : dateOf(d) }; } },
  { id: "medieval", name: "illuminated.", note: "here beginneth.", layout: "press", style: "medieval", align: "centre", scale: 1, bar: false, usePhoto: false,
    fill: (d) => ({ headline: artistOf(d), subline: releaseOf(d), footer: dateOf(d) }) },
];

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const rawWord of para.split(/\s+/).filter(Boolean)) {
      // one very long word breaks by character instead of running off.
      let word = rawWord;
      while (ctx.measureText(word).width > maxWidth && word.length > 1) {
        let cutAt = word.length - 1;
        while (cutAt > 1 && ctx.measureText(word.slice(0, cutAt)).width > maxWidth) cutAt--;
        if (line) {
          lines.push(line);
          line = "";
        }
        lines.push(word.slice(0, cutAt));
        word = word.slice(cutAt);
      }
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

export function drawTemplate(
  canvas: HTMLCanvasElement,
  t: Template,
  data: SheetData,
  photo: HTMLImageElement | null,
  renderScale = 1,
) {
  const layout = LAYOUTS.find((l) => l.id === t.layout) ?? LAYOUTS[0];
  canvas.width = Math.round(layout.w * renderScale);
  canvas.height = Math.round(layout.h * renderScale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  // template style: crazy or era. the press layout stays readable while
  // the readable-press toggle is on; social, cover and poster go loud.
  const styleId = t.style || "";
  const readable = t.layout === "press" && data.writing.readablePress;
  const cz = readable ? null : crazyDef(styleId);
  const era = readable ? null : eraDef(styleId);
  const rawGuide = cz
    ? { ...data.guide, paper: cz.paper, ink: cz.ink, accent: cz.accent, lowercase: !cz.uppercase }
    : era
      ? { ...data.guide, paper: era.paper, ink: era.ink, accent: era.accent }
      : data.guide;
  const g = {
    ...rawGuide,
    paper: safeColour(rawGuide.paper, "#e8e2d8"),
    ink: safeColour(rawGuide.ink, "#231a15"),
    accent: safeColour(rawGuide.accent, "#8a5240"),
  };
  const styleFont = cz ? cz.font : era ? `"${era.font}", Georgia, serif` : fontStack(g);
  const texture: Texture = era ? era.texture : cz ? "grain" : "none";
  const w = canvas.width;
  const h = canvas.height;
  const margin = (w * g.margin) / 100;
  const textW = w - margin * 2;
  const lower = (s: string) =>
    cz?.uppercase ? s.toUpperCase() : g.lowercase ? s.toLowerCase() : s;
  const xFor = (align: string) => (align === "centre" ? w / 2 : margin);
  ctx.textAlign = t.align === "centre" ? "center" : "left";
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = g.paper;
  ctx.fillRect(0, 0, w, h);
  if (texture !== "none") drawTexture(ctx, w, h, texture, g.ink, g.accent, 11);
  if (cz && cz.rotate !== 0) {
    ctx.translate(w / 2, h / 2);
    ctx.rotate((cz.rotate * Math.PI) / 180);
    ctx.translate(-w / 2, -h / 2);
  }

  let y = margin;
  if (t.bar) {
    ctx.fillStyle = g.accent;
    ctx.fillRect(margin, y, w * 0.16, Math.max(2, h * 0.006));
    y += h * 0.035;
  }

  const headlineSize = (t.layout === "poster" ? w * 0.16 : w * 0.105) * t.scale;
  ctx.fillStyle = g.ink;
  ctx.font = `300 ${headlineSize}px ${styleFont}`;
  const headlineText = lower(t.headline.trim() || data.artist.trim() || "headline");
  const headline = headlineText + (g.fullStops && !/[.!?…\]”]$/.test(headlineText) ? "." : "");
  // keep the headline clear of the logo mark in the top right.
  const headlineW = data.logo.useInPrep && t.align !== "centre" ? textW * 0.74 : textW;
  for (const line of wrapText(ctx, headline, headlineW)) {
    y += headlineSize * 1.08;
    ctx.fillText(line, xFor(t.align), y);
  }

  if (t.subline.trim()) {
    const subSize = w * 0.042 * t.scale;
    ctx.font = `400 ${subSize}px ${styleFont}`;
    y += subSize * 0.9;
    for (const line of wrapText(ctx, lower(t.subline.trim()), textW)) {
      y += subSize * 1.35;
      ctx.fillText(line, xFor(t.align), y);
    }
  }

  if (t.usePhoto && photo) {
    const photoTop = y + h * 0.04;
    const photoH = h - photoTop - margin - h * 0.07;
    if (photoH > h * 0.12) {
      const scale = Math.max(textW / photo.naturalWidth, photoH / photo.naturalHeight);
      const dw = photo.naturalWidth * scale;
      const dh = photo.naturalHeight * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(margin, photoTop, textW, photoH);
      ctx.clip();
      if (data.photoBw) ctx.filter = "grayscale(1) contrast(1.05)";
      ctx.drawImage(photo, margin + (textW - dw) / 2, photoTop + (photoH - dh) / 2, dw, dh);
      ctx.restore();
    }
  }

  // the logo mark, top right, when it is part of the prep pack.
  if (data.logo.useInPrep) {
    const logo = effectiveLogo(data);
    registerCustomFont(logo);
    const iconSize = w * 0.052 * logo.iconScale;
    let fontSize = w * 0.038;
    ctx.font = `${logo.weight} ${fontSize}px ${logoFontStack(logo)}`;
    const label = logoDisplayName(logo);
    while (fontSize > w * 0.016 && ctx.measureText(label).width > textW * 0.42) {
      fontSize *= 0.92;
      ctx.font = `${logo.weight} ${fontSize}px ${logoFontStack(logo)}`;
    }
    const labelW = ctx.measureText(label).width;
    const fontMark = hasFontMark(logo);
    const imageMark = hasLogoImage(logo) && !fontMark;
    const markSize = imageMark || fontMark ? iconSize * 1.5 : iconSize;
    const hasMark = imageMark || fontMark || logo.icon !== "none";
    const totalW = (hasMark ? markSize + w * 0.018 : 0) + labelW;
    const startX = w - margin - totalW;
    const topY = margin * 0.72;
    if (fontMark) {
      drawFontMark(ctx, logo, startX, topY - iconSize * 0.25, markSize, g.ink, g.accent);
    } else if (imageMark) {
      drawLogoImageMark(ctx, logo, startX, topY - iconSize * 0.25, markSize, g.ink, g.accent);
    } else if (logo.icon !== "none") {
      drawLogoIcon(ctx, logo.icon, startX, topY, iconSize, logo.iconColour === "ink" ? g.ink : g.accent);
    }
    ctx.fillStyle = g.ink;
    ctx.textAlign = "left";
    ctx.fillText(label, startX + (hasMark ? markSize + w * 0.018 : 0), topY + iconSize * 0.78);
    ctx.textAlign = t.align === "centre" ? "center" : "left";
  }

  if (t.footer.trim()) {
    let footSize = w * 0.034;
    ctx.fillStyle = g.accent;
    ctx.font = `400 ${footSize}px ${styleFont}`;
    const footer = lower(t.footer.trim());
    while (footSize > w * 0.014 && ctx.measureText(footer).width > textW) {
      footSize *= 0.92;
      ctx.font = `400 ${footSize}px ${styleFont}`;
    }
    ctx.fillText(footer, xFor(t.align), h - margin);
  }
}


const CuratedThumb = memo(
  function CuratedThumb({ curated, data, photo }: { curated: CuratedTemplate; data: SheetData; photo: HTMLImageElement | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [fontsReady, setFontsReady] = useState(0);
  useEffect(() => {
    let live = true;
    document.fonts?.ready.then(() => {
      if (live) setFontsReady((n) => n + 1);
    }).catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const layout = LAYOUTS.find((l) => l.id === curated.layout) ?? LAYOUTS[0];
    const t: Template = {
      id: curated.id,
      name: curated.name,
      layout: curated.layout,
      ...curated.fill(data),
      align: curated.align,
      scale: curated.scale,
      usePhoto: curated.usePhoto,
      bar: curated.bar,
      style: curated.style,
    };
    drawTemplate(canvas, t, data, photo, 360 / layout.w);
  }, [curated, data, photo, fontsReady]);
  return <canvas ref={ref} className="block w-full border border-[var(--border)]" aria-hidden />;
  },
  (a, b) =>
    a.curated === b.curated &&
    a.photo === b.photo &&
    JSON.stringify([
      a.data.artist, a.data.oneLine, a.data.location, a.data.release, a.data.songs,
      a.data.quotes, a.data.socials.instagram, a.data.contact.email, a.data.prep.label,
      a.data.extra.gigs, a.data.guide, a.data.writing, a.data.logo, a.data.photoBw,
    ]) ===
      JSON.stringify([
        b.data.artist, b.data.oneLine, b.data.location, b.data.release, b.data.songs,
        b.data.quotes, b.data.socials.instagram, b.data.contact.email, b.data.prep.label,
        b.data.extra.gigs, b.data.guide, b.data.writing, b.data.logo, b.data.photoBw,
      ]),
);

function CuratedGrid({
  data,
  photo,
  onPick,
}: {
  data: SheetData;
  photo: HTMLImageElement | null;
  onPick: (c: CuratedTemplate) => void;
}) {
  const [filter, setFilter] = useState<"all" | Template["layout"]>("all");
  const shown = CURATED_TEMPLATES.filter((c) => filter === "all" || c.layout === filter);

  // era faces for the thumbnails, loaded once.
  useEffect(() => {
    for (const era of ERA_STYLES) {
      if (!CURATED_TEMPLATES.some((c) => c.style === era.id)) continue;
      const id = `era-font-${era.id}`;
      if (document.getElementById(id)) continue;
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href = googleFontUrl(era.font);
      document.head.appendChild(link);
    }
  }, []);

  return (
    <div className="mt-6">
      <h4 className="text-base">30 starting points, in your name.</h4>
      <p className="mt-1 text-sm text-[var(--dim)]">
        made for artist jobs: out now, gig poster, quote card, cover. tap one, it lands in the builder below
        with your facts in it. brackets are gaps only you can fill.
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="filter templates">
        {(
          [
            ["all", `all ${CURATED_TEMPLATES.length}.`],
            ["social", "social."],
            ["cover", "cover."],
            ["poster", "poster."],
            ["press", "press."],
          ] as ["all" | Template["layout"], string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className={`border px-4 py-2 ${filter === id ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--text)]"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {shown.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onPick(c)}
            aria-label={`use template ${c.name} ${c.note}`}
            className="border border-[var(--border)] p-2 text-left"
          >
            <CuratedThumb curated={c} data={data} photo={photo} />
            <span className="mt-2 block">{c.name}</span>
            <span className="block text-sm text-[var(--dim)]">
              {c.note} {LAYOUTS.find((l) => l.id === c.layout)?.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Templates({
  data,
  update,
  photoUrl,
  say,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  photoUrl: string | null;
  say: (msg: string) => void;
}) {
  const [draft, setDraft] = useState<Template>({
    id: "draft",
    name: "my template.",
    layout: "social",
    headline: data.release.title || data.artist,
    subline: data.oneLine,
    footer: data.socials.instagram.trim() ? `@${instagramHandle(data.socials.instagram)}` : "",
    align: "left",
    scale: 1,
    usePhoto: Boolean(photoUrl),
    bar: true,
    style: data.writing.crazy || data.writing.era || "",
  });
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const layout = LAYOUTS.find((l) => l.id === draft.layout) ?? LAYOUTS[0];

  useEffect(() => {
    if (!photoUrl) {
      setPhoto(null);
      return;
    }
    let live = true;
    let objectUrl = "";
    fetch(photoUrl)
      .then((r) => r.blob())
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          if (live) setPhoto(img);
        };
        img.src = objectUrl;
      })
      .catch(() => setPhoto(null));
    return () => {
      live = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoUrl]);

  useEffect(() => {
    const era = eraDef(draft.style);
    if (!era) return;
    const id = `era-font-${era.id}`;
    if (!document.getElementById(id)) {
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href = googleFontUrl(era.font);
      document.head.appendChild(link);
    }
    document.fonts?.load(`300 40px "${era.font}"`).catch(() => {});
  }, [draft.style]);

  const [fontsReady, setFontsReady] = useState(0);
  useEffect(() => {
    let live = true;
    document.fonts?.ready
      .then(() => {
        if (live) setFontsReady((n) => n + 1);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [draft.style, data.guide.font]);

  useEffect(() => {
    const canvas = canvasRef.current;
    // preview at screen size; downloads still render full size.
    if (canvas) drawTemplate(canvas, draft, data, photo, Math.min(1, 720 / layout.w));
  }, [draft, data, photo, fontsReady, layout.w]);

  const set = (patch: Partial<Template>) => setDraft((d) => ({ ...d, ...patch }));

  const save = () => {
    const t: Template = { ...draft, id: `t-${Date.now()}` };
    const dropped = data.templates.length >= 24 ? data.templates[data.templates.length - 1] : null;
    update({ templates: [t, ...data.templates].slice(0, 24) });
    say(
      dropped
        ? `template saved: ${t.name} the oldest saved template, ${dropped.name}, was removed to stay at 24.`
        : `template saved: ${t.name}`,
    );
  };

  const exportPng = () => {
    const canvas = document.createElement("canvas");
    drawTemplate(canvas, draft, data, photo);
    try {
      canvas.toBlob((blob) => {
        if (blob) {
          downloadBlob(blob, `${slugify(data.artist) || "artist"}-${draft.layout}-${layout.w}x${layout.h}.png`);
          say(`template png sent to downloads (check it arrived) at ${layout.w} × ${layout.h}.`);
        } else {
          say("png didn’t work here. try without the photo.");
        }
      }, "image/png");
    } catch {
      say("png didn’t work with that photo. try without it.");
    }
  };

  const exportPrintFile = () => {
    const canvas = document.createElement("canvas");
    drawTemplate(canvas, draft, data, photo);
    let img = "";
    try {
      img = canvas.toDataURL("image/jpeg", 0.92);
    } catch {
      say("print file didn’t work with that photo. try without it.");
      return;
    }
    const page =
      draft.layout === "press" || draft.layout === "poster"
        ? "size:A4;margin:0"
        : `size:${layout.w / 10}mm ${layout.h / 10}mm;margin:0`;
    const escTitle = draft.name.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escTitle}</title><style>@page{${page}}body{margin:0}img{display:block;width:100vw;height:100vh;object-fit:contain}</style></head><body><img src="${img}" alt=""></body></html>`;
    downloadText(html, `${slugify(data.artist) || "artist"}-${draft.layout}-print.html`, "text/html");
    say("print file sent to downloads (check it arrived). open it and print, or save as pdf.");
  };

  const exportJson = () => {
    downloadText(
      JSON.stringify({ template: draft, guide: data.guide }, null, 2),
      `${slugify(draft.name) || "template"}.json`,
      "application/json",
    );
    say("template json sent to downloads (check it arrived). import it on another sheet to reuse.");
  };

  const importJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as { template?: unknown; guide?: unknown };
      const t = parsed.template as Partial<Template> | undefined;
      if (!t || typeof t !== "object" || !LAYOUTS.some((l) => l.id === t.layout)) {
        throw new Error("not a press template");
      }
      const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
      setDraft({
        id: "draft",
        name: str(t.name, 80) || "imported template.",
        layout: t.layout as Template["layout"],
        headline: str(t.headline, 160),
        subline: str(t.subline, 240),
        footer: str(t.footer, 160),
        align: t.align === "centre" ? "centre" : "left",
        scale:
          typeof t.scale === "number" && Number.isFinite(t.scale)
            ? Math.min(1.8, Math.max(0.6, t.scale))
            : 1,
        usePhoto: t.usePhoto === true && Boolean(photoUrl),
        bar: t.bar === true,
        style: str(t.style, 40),
      });
      say(
        parsed.guide
          ? "template imported into the builder. the guide in that file was not applied — your look stays yours."
          : "template imported into the builder.",
      );
    } catch {
      say("that file isn’t a press template.");
    }
  };

  return (
    <div>
      <h3 className="mt-5 text-lg">your own templates, in press.</h3>
      <p className="mt-1 text-sm text-[var(--dim)]">
        layouts follow your style guide automatically. save them, duplicate them, take them with you as json.
      </p>

      <CuratedGrid
        data={data}
        photo={photo}
        onPick={(c) => {
          setDraft({
            id: "draft",
            name: c.name,
            layout: c.layout,
            ...c.fill(data),
            align: c.align,
            scale: c.scale,
            usePhoto: c.usePhoto && Boolean(photoUrl),
            bar: c.bar,
            style: c.style,
          });
          say(`template loaded: ${c.name} make it yours below.`);
          document.getElementById("template-builder")?.scrollIntoView({ behavior: "smooth" });
        }}
      />

      <div id="template-builder" className="mt-8 flex scroll-mt-4 flex-wrap border border-[var(--text)]" role="group" aria-label="template layout">
        {LAYOUTS.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={draft.layout === l.id}
            onClick={() => set({ layout: l.id })}
            className={`flex-1 px-2 py-3 ${draft.layout === l.id ? "bg-[var(--text)] text-[var(--bg)]" : ""}`}
          >
            {l.label}
            <span className="block text-xs opacity-75">{l.note}</span>
          </button>
        ))}
      </div>

      <StyleSelect
        label="template style."
        value={draft.style}
        onChange={(v) => {
          set({ style: v });
          const cz = crazyDef(v);
          const era = eraDef(v);
          if (cz) update({ writing: { ...data.writing, crazy: cz.id, era: "" } });
          else if (era) update({ writing: { ...data.writing, era: era.id, crazy: "" } });
          else update({ writing: { ...data.writing, crazy: "", era: "" } });
        }}
        options={[
          { id: "", label: "none. guide style." },
          ...CRAZY_STYLES.map((c) => ({ id: c.id, label: `crazy: ${c.label}` })),
          ...ERA_STYLES.map((e) => ({ id: e.id, label: `era: ${e.label} ${e.years}.` })),
        ]}
        hint={
          draft.layout === "press" && data.writing.readablePress && draft.style
            ? "readable press version is on, so this press layout stays clean. switch to social, cover or poster to see it loud."
            : "colours, type and texture follow the style. recorded in the guide."
        }
      />

      <canvas
        ref={canvasRef}
        className="mt-4 w-full max-w-md border border-[var(--border)]"
        aria-label="template preview"
      />

      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <TField label="template name." value={draft.name} onChange={(v) => set({ name: v })} />
        <TField label="headline." value={draft.headline} onChange={(v) => set({ headline: v })} placeholder="big words" />
        <TField label="subline." value={draft.subline} onChange={(v) => set({ subline: v })} placeholder="the smaller line" />
        <TField label="footer." value={draft.footer} onChange={(v) => set({ footer: v })} placeholder="@handle, date, venue" />
      </div>

      <label htmlFor="template-scale" className="mt-4 flex items-baseline justify-between text-sm text-[var(--accent)]">
        <span>type size.</span>
        <span className="text-[var(--dim)]">{draft.scale.toFixed(2)}×</span>
      </label>
      <input
        id="template-scale"
        type="range"
        min={0.6}
        max={1.8}
        step={0.05}
        value={draft.scale}
        onChange={(e) => set({ scale: Number(e.target.value) })}
        className="w-full accent-[var(--accent)]"
      />

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={draft.align === "centre"}
          onClick={() => set({ align: draft.align === "left" ? "centre" : "left" })}
          className="border border-[var(--text)] px-4 py-2"
        >
          {draft.align === "left" ? "left aligned. tap to centre." : "centred. tap to left align."}
        </button>
        <button
          type="button"
          aria-pressed={draft.bar}
          onClick={() => set({ bar: !draft.bar })}
          className="border border-[var(--text)] px-4 py-2"
        >
          {draft.bar ? "accent bar on." : "accent bar off."}
        </button>
        <button
          type="button"
          aria-pressed={draft.usePhoto}
          disabled={!photoUrl}
          onClick={() => set({ usePhoto: !draft.usePhoto })}
          className="border border-[var(--text)] px-4 py-2 disabled:opacity-40"
        >
          {photoUrl ? (draft.usePhoto ? "sheet photo on." : "sheet photo off.") : "no sheet photo yet."}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={save} className="border border-[var(--text)] px-5 py-3">
          save template.
        </button>
        <button type="button" onClick={exportPng} className="border border-[var(--text)] px-5 py-3">
          download png.
        </button>
        <button type="button" onClick={exportPrintFile} className="border border-[var(--text)] px-5 py-3">
          pdf file.
        </button>
        <button type="button" onClick={exportJson} className="border border-[var(--text)] px-5 py-3">
          export json.
        </button>
        <button type="button" onClick={() => importRef.current?.click()} className="border border-[var(--text)] px-5 py-3">
          import json.
        </button>
        <input
          ref={importRef}
          type="file"
          accept="application/json,.json"
          aria-label="import a template json file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importJson(file);
            e.target.value = "";
          }}
        />
      </div>

      {data.templates.length > 0 && (
        <>
          <h4 className="mt-8 text-base">saved templates.</h4>
          <ul className="mt-2">
            {data.templates.map((t) => (
              <li key={t.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border)] py-3">
                <div>
                  <div>{t.name}</div>
                  <div className="text-sm text-[var(--dim)]">
                    {LAYOUTS.find((l) => l.id === t.layout)?.label} {t.headline}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setDraft({ ...t, id: "draft" })} className="border border-[var(--text)] px-3 py-2 text-sm">
                    open.
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const dropped =
                        data.templates.length >= 24 ? data.templates[data.templates.length - 1] : null;
                      update({
                        templates: [
                          { ...t, id: `t-${Date.now()}`, name: `${t.name.replace(/ copy\.?$/, "")} copy.` },
                          ...data.templates,
                        ].slice(0, 24),
                      });
                      say(
                        dropped
                          ? `template duplicated. the oldest saved template, ${dropped.name}, was removed to stay at 24.`
                          : "template duplicated.",
                      );
                    }}
                    className="border border-[var(--text)] px-3 py-2 text-sm"
                  >
                    duplicate.
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ templates: data.templates.filter((x) => x.id !== t.id) })}
                    className="px-2 py-2 text-sm text-[var(--dim)] underline"
                  >
                    delete.
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <CanvaLink data={data} update={update} say={say} />
    </div>
  );
}

function TField({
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
  const id = `t-${uid}`;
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
        className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-base placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
      />
    </div>
  );
}

function CanvaLink({
  data,
  update,
  say,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  say: (msg: string) => void;
}) {
  const link = data.prep.canvaLink.trim();
  const looksCanva = /canva\.com/i.test(link);
  return (
    <div className="mt-10 border-t border-[var(--border)] pt-5">
      <h3 className="text-lg">or use your canva.</h3>
      <p className="mt-1 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
        paste a link to your own canva design or template and open it from here. press stores the link only — it
        never copies, scrapes or embeds canva templates, and nothing from canva is stored in press.
      </p>
      <TField
        label="your canva template link."
        value={data.prep.canvaLink}
        onChange={(v) => update({ prep: { ...data.prep, canvaLink: v } })}
        placeholder="paste your canva link"
      />
      {link && !looksCanva && (
        <p className="mt-2 text-sm text-[var(--dim)]">that doesn’t look like a canva link. check it before opening.</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {link ? (
          <a
            href={href(link)}
            target="_blank"
            rel="noreferrer"
            className="border border-[var(--text)] px-5 py-3"
          >
            open in canva.
          </a>
        ) : (
          <span className="border border-[var(--border)] px-5 py-3 text-[var(--dim)]">open in canva.</span>
        )}
        <button
          type="button"
          disabled={!link}
          onClick={async () => say((await copyText(link)) ? "canva link copied." : "copy didn’t work here.")}
          className="border border-[var(--text)] px-5 py-3 disabled:opacity-40"
        >
          copy link.
        </button>
      </div>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
        licensing, plainly: anything you make in canva is under canva’s terms and your plan. canva pro elements
        are link-only here — press can’t give you rights to them. if you sell merch or artwork made with pro
        content, check your canva licence first. templates you build in press are yours.
      </p>
    </div>
  );
}
