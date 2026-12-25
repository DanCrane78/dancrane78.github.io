// release. — dates and alarms counted back from release day, distributor,
// pre-save, pitch emails, gigs, and the hosted press page. press does not
// host anything: the page is one standalone
// html file the artist puts wherever they like, then pastes the link back.
// embeds come only from links already on the sheet. blanks stay blank.

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import {
  VERSIONS,
  buildPitch,
  copyText,
  displayDate,
  displayLink,
  downloadText,
  fontStack,
  googleFontUrl,
  href,
  icsEscape,
  icsFold,
  instagramUrl,
  safeColour,
  photoDataUrl,
  releaseMeta,
  slugify,
  type SheetData,
  type Version,
} from "./press";
import { effectiveLogo, logoSvg } from "./logo-core";
import { LaunchRoom } from "./launch";

type Extra = SheetData["extra"];
type Gig = Extra["gigs"][number];

// ---- embeds ----------------------------------------------------------------
// only from the artist's own links. spotify, youtube and soundcloud have
// public embed players keyed by the link itself. bandcamp's player needs
// the numeric album id, which is not in a normal album link, so a plain
// bandcamp link stays a link unless the artist pastes the embed address.

export type Embed = { label: string; src: string; height: number; link: string };

export function embedFor(raw: string, label: string): Embed | null {
  const url = href(raw).replace(/^http:\/\//i, "https://");
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, "");
  if (host === "open.spotify.com") {
    const m = /^(?:\/intl-[a-z]{2}(?:-[a-z]{2})?)?\/(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/.exec(u.pathname);
    if (m) {
      return {
        label,
        src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`,
        height: m[1] === "track" || m[1] === "episode" ? 152 : 352,
        link: url,
      };
    }
    return null;
  }
  if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com" || host === "youtu.be") {
    let id = "";
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] ?? "";
    else if (u.pathname === "/watch") id = u.searchParams.get("v") ?? "";
    else {
      const m = /^\/(shorts|embed|live)\/([A-Za-z0-9_-]+)/.exec(u.pathname);
      if (m) id = m[2] ?? "";
    }
    if (/^[A-Za-z0-9_-]{6,}$/.test(id)) {
      return { label, src: `https://www.youtube-nocookie.com/embed/${id}`, height: 0, link: url };
    }
    return null;
  }
  if (host === "soundcloud.com") {
    // only a track or set path becomes a player; a profile or search
    // page stays an honest link.
    const parts = u.pathname.split("/").filter(Boolean);
    const reserved = ["discover", "search", "stream", "you", "upload", "pages", "people", "tags"];
    const playable =
      parts.length >= 2 && !reserved.includes(parts[0] ?? "") && parts[1] !== "sets" ? true
      : parts.length >= 3 && parts[1] === "sets";
    if (!playable) return null;
    return {
      label,
      src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&color=%238a5240&auto_play=false&hide_related=true&show_comments=false`,
      height: 166,
      link: url,
    };
  }
  if (host.endsWith("bandcamp.com") && u.pathname.includes("EmbeddedPlayer")) {
    return { label, src: url, height: 350, link: url };
  }
  return null;
}

/** every listen link on the sheet, classified. deduped, order kept. */
export function listenLinks(data: SheetData): { label: string; link: string; embed: Embed | null }[] {
  const out: { label: string; link: string; embed: Embed | null }[] = [];
  const seen = new Set<string>();
  const add = (label: string, raw: string) => {
    const link = raw.trim() ? href(raw) : "";
    if (!link || seen.has(link)) return;
    seen.add(link);
    out.push({ label, link, embed: embedFor(link, label) });
  };
  if (data.release.title.trim()) add(data.release.title.trim(), data.release.link);
  add("spotify.", data.extra.distributor.spotifyLink);
  add("apple music.", data.extra.distributor.appleLink);
  for (const s of data.songs) if (s.title.trim()) add(s.title.trim(), s.link);
  add("spotify.", data.socials.spotify);
  add("youtube.", data.socials.youtube);
  add("bandcamp.", data.socials.bandcamp);
  return out;
}

// ---- countdown -------------------------------------------------------------

export function releaseCountdown(data: SheetData, now = new Date()): string {
  const target = parseDay(data.release.date);
  if (!target) return "";
  const days = Math.round((target.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  if (days > 1) return `${days} days to go.`;
  if (days === 1) return "tomorrow.";
  if (days === 0) return "out today.";
  if (days === -1) return "out yesterday.";
  return `out ${-days} days ago.`;
}

function useNow(stepMs = 30000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), stepMs);
    return () => clearInterval(t);
  }, [stepMs]);
  return now;
}

// ---- release clock ---------------------------------------------------------
// set the release date, everything else counts backwards. dated alarms for
// the jobs that have to happen before anyone hears the song. ticks, snoozes
// and moved dates live on the sheet. no account, nothing sent anywhere:
// phone notifications only ring while press is open (and only where the
// phone allows them), so the calendar file is the alarm that always works.

type ClockState = Extra["clock"];

export type ClockTask = {
  id: string;
  title: string;
  detail: string;
  copyLabel: string;
  date: string; // yyyy-mm-dd, after any move/snooze
  planDate: string; // yyyy-mm-dd from the countdown plan
  offset: number | null; // days from release day, null for own tasks
  custom: boolean;
};

const CLOCK_PLAN: { id: string; title: string; offset: number; detail: string; copyLabel: string }[] = [
  {
    id: "cover",
    title: "sleeve cover finished.",
    offset: -35,
    detail:
      "final artwork, 3000 × 3000, no text near the edges. the distributor wants it with the upload, so it has to be done first, not last.",
    copyLabel: "copy cover checklist.",
  },
  {
    id: "press-sheet",
    title: "press sheet ready.",
    offset: -30,
    detail:
      "this sheet, finished: photo, one line, about, start-here songs, contact. make the pack and the press page now, so every pitch after today can just attach or link it.",
    copyLabel: "copy blog pitch.",
  },
  {
    id: "distributor",
    title: "distributor upload.",
    offset: -28,
    detail:
      "audio, cover and release details in, four weeks out. that leaves room for delivery, fixes, and pitching while the song is still unreleased. your distributor’s own deadline wins if it asks for longer. the distributor list below has every field in their order.",
    copyLabel: "copy release details.",
  },
  {
    id: "check-codes",
    title: "check codes + links.",
    offset: -25,
    detail:
      "three days after upload, go back to your distributor and pull back what it gave you: isrc, upc, pre-save link, spotify and apple links, and the status. paste them into codes and links back below and they land on your sheet, press page, pitches and captions. never type a code from memory.",
    copyLabel: "copy pull-back checklist.",
  },
  {
    id: "radio",
    title: "radio + bbc introducing pitch.",
    offset: -24,
    detail:
      "upload to bbc introducing for your local show, and email the radio pitch to the presenters and producers who play music like yours. personalise the first line for each person.",
    copyLabel: "copy radio pitch.",
  },
  {
    id: "spotify",
    title: "spotify editorial pitch.",
    offset: -21,
    detail:
      "once the song shows as upcoming in spotify for artists, pitch it there — it has to be unreleased, and at least a week before release day. three weeks out is comfortable.",
    copyLabel: "copy spotify pitch.",
  },
  {
    id: "presave",
    title: "pre-save live.",
    offset: -16,
    detail:
      "pre-save link from your distributor, pasted into press below, then into bios, captions and the press page. one link, everywhere, from today.",
    copyLabel: "copy pre-save line.",
  },
  {
    id: "ident",
    title: "ident batch made.",
    offset: -12,
    detail:
      "film or build the batch of posts in one sitting while you have energy for it: teaser, chorus, story behind it, out-now, thank-you. future you just presses post.",
    copyLabel: "copy batch plan.",
  },
  {
    id: "social",
    title: "social series starts.",
    offset: -10,
    detail:
      "the countdown begins in public. one post a day or every other day from the batch: the song, the story, the date, the pre-save link.",
    copyLabel: "copy countdown caption.",
  },
  {
    id: "release-day",
    title: "release day.",
    offset: 0,
    detail:
      "check it is actually live everywhere, swap pre-save links for listen links, post the out-now post, and tell everyone who helped before you tell the internet.",
    copyLabel: "copy out-now caption.",
  },
  {
    id: "follow-up",
    title: "follow-up.",
    offset: 3,
    detail:
      "thank everyone who played, posted or shared it. send the live link to the radio, blog and playlist people who did not reply — short, no guilt. then write down what worked while you remember.",
    copyLabel: "copy follow-up email.",
  },
];

const DAY_MS = 86400000;

export function parseDay(raw: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // 31 february must not quietly become 3 march.
  if (
    d.getFullYear() !== Number(m[1]) ||
    d.getMonth() !== Number(m[2]) - 1 ||
    d.getDate() !== Number(m[3])
  )
    return null;
  return d;
}

/** a real clock time, or 09:00. "24:00" is not a time a phone can ring at. */
export function alarmTimeOf(raw: string): string {
  const m = /^(\d{2}):(\d{2})$/.exec(raw.trim());
  if (!m) return "09:00";
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h <= 23 && min <= 59 ? raw.trim() : "09:00";
}

export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDaysKey(raw: string, days: number): string {
  const d = parseDay(raw);
  if (!d) return raw;
  // calendar days, not fixed 24h steps, so clock-change weekends
  // cannot shift an alarm by a day.
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
}

export function clockTasks(data: SheetData): ClockTask[] {
  const release = parseDay(data.release.date);
  if (!release) return [];
  const clock = data.extra.clock;
  const planned: ClockTask[] = CLOCK_PLAN.map((p) => {
    const planDate = dayKey(
      new Date(release.getFullYear(), release.getMonth(), release.getDate() + p.offset),
    );
    return {
      id: p.id,
      title: p.title,
      detail: p.detail,
      copyLabel: p.copyLabel,
      date: clock.moved[p.id] && parseDay(clock.moved[p.id] ?? "") ? (clock.moved[p.id] as string) : planDate,
      planDate,
      offset: p.offset,
      custom: false,
    };
  });
  const own: ClockTask[] = clock.custom
    .filter((c) => c.title.trim() && parseDay(c.date))
    .map((c) => ({
      id: c.id,
      title: c.title.trim(),
      detail: "your own alarm.",
      copyLabel: "copy reminder.",
      date: clock.moved[c.id] && parseDay(clock.moved[c.id] ?? "") ? (clock.moved[c.id] as string) : c.date,
      planDate: c.date,
      offset: null,
      custom: true,
    }));
  return [...planned, ...own].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export function clockDayLabel(raw: string): string {
  const d = parseDay(raw);
  if (!d) return raw;
  return `${WEEKDAYS[d.getDay()] ?? ""} ${displayDate(raw)}`;
}

export function clockRelative(raw: string, now = new Date()): string {
  const d = parseDay(raw);
  if (!d) return "";
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((d.getTime() - today.getTime()) / DAY_MS);
  if (diff === 0) return "today.";
  if (diff === 1) return "tomorrow.";
  if (diff > 1) return `in ${diff} days.`;
  if (diff === -1) return "1 day late.";
  return `${-diff} days late.`;
}

function offsetLabel(task: ClockTask): string {
  if (task.offset === null) return "your own date.";
  if (task.offset === 0) return "release day.";
  if (task.offset < 0) return `${-task.offset} days before.`;
  return `${task.offset} days after.`;
}

// copy that is ready when the alarm rings. built only from facts on the
// sheet; gaps stay as [brackets] for the artist to fill, never invented.
export function clockCopy(taskId: string, data: SheetData): string {
  const artist = data.artist.trim() || "[artist]";
  const title = data.release.title.trim() || "[song title]";
  const when = data.release.date.trim() ? displayDate(data.release.date) : "[release date]";
  const oneLine = data.oneLine.trim();
  const note = data.release.note.trim();
  const bio = data.bioShort.trim() || data.bioLong.trim();
  const presave = data.extra.presave.trim() ? href(data.extra.presave) : "[pre-save link]";
  const listen = data.release.link.trim() ? href(data.release.link) : "[listen link]";
  const hosted = data.extra.hostedUrl.trim() ? href(data.extra.hostedUrl) : "[press page link]";
  const gap = (v: string, label: string) => v.trim() || `[${label}]`;

  switch (taskId) {
    case "cover":
      return [
        `cover checklist — ${artist}, “${title}”.`,
        "3000 × 3000 px, square, jpg or png.",
        "artist and title readable at thumbnail size.",
        "nothing important near the edges.",
        "no logos, prices, urls or social handles on the artwork.",
        "check it small, in black and white, and next to other covers.",
        `credits: ${gap(data.credits, "who made the artwork")}`,
      ].join("\n");
    case "press-sheet":
      return buildPitch(data, "blog");
    case "distributor": {
      const p = data.prep;
      return [
        `release details — ${artist}, “${title}”.`,
        `release date: ${when}`,
        `genre: ${gap(p.genre, "genre")}`,
        `label: ${gap(p.label, "label")}`,
        `distributor: ${gap(p.distributor, "distributor")}`,
        `isrc: ${gap(p.isrc, "isrc, or let the distributor assign one")}`,
        `upc: ${gap(p.upc, "upc, or let the distributor assign one")}`,
        `language: ${gap(p.language, "language")}`,
        `explicit: ${gap(p.explicit, "yes or no")}`,
        `copyright: ${gap(p.copyright, "copyright line")}`,
        `publishing: ${gap(p.publishing, "publishing line")}`,
        `credits: ${gap(data.credits, "credits")}`,
        "cover: 3000 × 3000, final file.",
        "audio: final master, correct title and artist spelling everywhere.",
      ].join("\n");
    }
    case "radio":
      return buildPitch(data, "radio");
    case "spotify":
      return [
        `spotify editorial pitch — ${artist}, “${title}”, out ${when}.`,
        `genre: ${gap(data.prep.genre, "genre")}`,
        oneLine ? `one line: ${oneLine}` : "one line: [what it sounds like, in one line]",
        note ? `the story: ${note}` : "the story: [what the song is about, and anything true and specific behind it]",
        bio ? `about: ${bio}` : "about: [two or three true sentences]",
        "marketing: [what you will actually do — posts, gigs, radio, press. only things already planned]",
        `pre-save: ${presave}`,
        `press page: ${hosted}`,
      ].join("\n");
    case "presave":
      return `${artist} — “${title}”, out ${when}. pre-save it here so it lands in your library the morning it is out: ${presave}`;
    case "ident":
      return [
        `ident batch — ${artist}, “${title}”, out ${when}.`,
        "1. teaser: the hook, no explanation. date on screen.",
        "2. the story: why this song exists, in one breath.",
        "3. chorus, full screen, words on screen.",
        "4. out now: the best fifteen seconds, listen link.",
        "5. thank-you: everyone who helped, named.",
        `pre-save / listen: ${data.extra.presave.trim() ? presave : listen}`,
      ].join("\n");
    case "check-codes":
      return [
        `pull back from your distributor — ${artist}, “${title}”.`,
        `isrc: ${gap(data.prep.isrc, "paste from distributor")}`,
        `upc: ${gap(data.prep.upc, "paste from distributor")}`,
        `pre-save: ${presave}`,
        `spotify: ${data.extra.distributor.spotifyLink.trim() ? href(data.extra.distributor.spotifyLink) : "[paste from distributor]"}`,
        `apple music: ${data.extra.distributor.appleLink.trim() ? href(data.extra.distributor.appleLink) : "[paste from distributor]"}`,
        `status: ${gap(data.extra.distributor.status, "uploaded / in review / delivered / live")}`,
      ].join("\n");
    case "social":
      return `“${title}” is out ${when}. ${oneLine ? `${oneLine} ` : ""}pre-save: ${presave}`;
    case "release-day": {
      const spotify = data.extra.distributor.spotifyLink.trim()
        ? href(data.extra.distributor.spotifyLink)
        : "";
      const apple = data.extra.distributor.appleLink.trim() ? href(data.extra.distributor.appleLink) : "";
      const links = [spotify ? `spotify: ${spotify}` : "", apple ? `apple music: ${apple}` : ""]
        .filter(Boolean)
        .join(" · ");
      return `“${title}” is out today. ${oneLine ? `${oneLine} ` : ""}listen: ${listen}${links ? ` · ${links}` : ""} — thank you to everyone who helped make it.`;
    }
    case "follow-up":
      return [
        `subject: thank you — ${artist}, “${title}”`,
        "",
        "hello [name],",
        "",
        `thank you for [playing / posting / sharing] “${title}”. it is out now: ${listen}`,
        note ? `a line on the song: ${note}` : "",
        `press page, with everything in one place: ${hosted}`,
        "",
        "grateful,",
        artist,
        data.contact.email.trim() ? data.contact.email.trim() : "",
      ]
        .filter((l, i, a) => l !== "" || (a[i - 1] !== "" && i > 0))
        .join("\n");
    default:
      return `${artist} — “${title}”, out ${when}.`;
  }
}

// calendar file: one event per alarm at the chosen time, with a reminder
// the day before and fifteen minutes before. floating local time, so it
// rings at that time wherever the phone is.
export function buildClockIcs(data: SheetData, tasks: ClockTask[]): string {
  const artist = data.artist.trim() || "artist";
  const title = data.release.title.trim() || "release";
  const alarm = alarmTimeOf(data.extra.clock.alarmTime);
  const [ah = 9, am = 0] = alarm.split(":").map(Number);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const fmt = (d: Date) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}00`;
  const events = tasks.flatMap((task) => {
    const day = parseDay(task.date);
    if (!day) return [];
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), ah, am);
    const end = new Date(start.getTime() + 30 * 60000);
    return [
      [
        "BEGIN:VEVENT",
        `UID:press-clock-${slugify(artist)}-${slugify(title)}-${task.id}@press`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${fmt(start)}`,
        `DTEND:${fmt(end)}`,
        `SUMMARY:${icsEscape(`${task.title} ${artist} — “${title}”`)}`,
        `DESCRIPTION:${icsEscape(`${task.detail}\n\nopen press, release, for the copy that goes with this.`)}`,
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${icsEscape(task.title)}`,
        "TRIGGER:-P1D",
        "END:VALARM",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${icsEscape(task.title)}`,
        "TRIGGER:-PT15M",
        "END:VALARM",
        "END:VEVENT",
      ].join("\r\n"),
    ];
  });
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//press.//release clock//EN",
    "CALSCALE:GREGORIAN",
    ...events,
    "END:VCALENDAR",
  ]
    .join("\r\n")
    .split("\r\n")
    .map(icsFold)
    .join("\r\n");
}

// ---- hosted press page -----------------------------------------------------

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function sortedGigs(data: SheetData): Gig[] {
  return [...data.extra.gigs]
    .filter((g) => g.date.trim() || g.venue.trim() || g.city.trim())
    .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
}

export function buildHostedHtml(
  data: SheetData,
  photo: string | null,
  logoMarkup: string | null,
): string {
  const rawGuide = data.guide;
  const g = {
    ...rawGuide,
    paper: safeColour(rawGuide.paper, "#e8e2d8"),
    ink: safeColour(rawGuide.ink, "#231a15"),
    accent: safeColour(rawGuide.accent, "#8a5240"),
  };
  const artist = data.artist.trim() || "artist";
  const bio = data.bioLong.trim() || data.bioShort.trim();
  const listens = listenLinks(data);
  const gigs = sortedGigs(data);
  const quotes = data.quotes.filter((q) => q.quote.trim() && q.source.trim());
  const live = data.live.map((l) => l.trim()).filter(Boolean);
  const email = data.contact.email.trim();
  const booking = data.contact.booking.trim();
  const contactTo = booking || email;
  const socials: [string, string][] = [
    ...(data.socials.instagram.trim() ? [["instagram.", instagramUrl(data.socials.instagram)] as [string, string]] : []),
    ...(data.socials.youtube.trim() ? [["youtube.", href(data.socials.youtube)] as [string, string]] : []),
    ...(data.socials.spotify.trim() ? [["spotify.", href(data.socials.spotify)] as [string, string]] : []),
    ...(data.socials.bandcamp.trim() ? [["bandcamp.", href(data.socials.bandcamp)] as [string, string]] : []),
    ...(data.socials.website.trim() ? [["web.", href(data.socials.website)] as [string, string]] : []),
  ];
  const presave = data.extra.presave.trim();
  const countdown = releaseCountdown(data);

  const section = (label: string, inner: string) =>
    inner
      ? `<section><h2>${esc(label)}</h2>${inner}</section>`
      : "";

  const embedHtml = listens
    .map((l) =>
      l.embed
        ? `<div class="embed"><div class="embed-label">${esc(l.label)}</div>${
            l.embed.height === 0
              ? `<div class="video"><iframe src="${esc(l.embed.src)}" title="${esc(l.label)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`
              : `<iframe src="${esc(l.embed.src)}" title="${esc(l.label)}" loading="lazy" height="${l.embed.height}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>`
          }</div>`
        : `<p class="listen-link"><a href="${esc(l.link)}">${esc(l.label)} — ${esc(displayLink(l.link))}</a></p>`,
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(artist)} — press.</title>
<meta name="description" content="${esc(data.oneLine.trim() || artist)}">
${g.fontSource === "google" ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link href="${googleFontUrl(g.font)}" rel="stylesheet">` : ""}
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: ${g.paper}; color: ${g.ink}; font-family: ${fontStack(g)}; text-transform: ${g.lowercase ? "lowercase" : "none"}; }
  main { max-width: 760px; margin: 0 auto; padding: 7vw 7vw 12vw; }
  h1 { font-size: clamp(44px, 11vw, 84px); font-weight: 300; line-height: 1.02; margin: 0; letter-spacing: -0.01em; }
  .logo { width: min(420px, 100%); }
  .logo svg { width: 100%; height: auto; display: block; }
  .one-line { font-size: clamp(19px, 4.6vw, 26px); line-height: 1.35; margin-top: 18px; }
  .meta { color: ${g.accent}; margin-top: 10px; font-size: 17px; }
  .rule { border-top: 3px solid ${g.accent}; margin: 34px 0 6px; }
  section { margin-top: 38px; }
  h2 { color: ${g.accent}; font-size: 14px; font-weight: 500; letter-spacing: 0.14em; margin: 0 0 14px; }
  p { font-size: 18px; line-height: 1.55; margin: 0 0 14px; }
  a { color: ${g.ink}; }
  .photo { margin: 30px 0 0; }
  .photo img { width: 100%; display: block; ${data.photoBw ? "filter: grayscale(1) contrast(1.05);" : ""} }
  .photo figcaption { font-size: 13px; opacity: 0.65; margin-top: 8px; }
  .release-title { font-size: clamp(30px, 7vw, 44px); font-weight: 400; line-height: 1.1; }
  .button { display: inline-block; background: ${g.accent}; color: ${g.paper}; padding: 14px 26px; font-size: 18px; text-decoration: none; margin-top: 16px; }
  .embed { margin-bottom: 22px; }
  .embed-label { font-size: 15px; color: ${g.accent}; margin-bottom: 8px; }
  .embed iframe { width: 100%; border: 0; display: block; }
  .video { position: relative; padding-top: 56.25%; }
  .video iframe { position: absolute; inset: 0; height: 100%; }
  .gig { display: flex; flex-wrap: wrap; gap: 6px 18px; padding: 12px 0; border-bottom: 1px solid ${g.ink}40; font-size: 18px; }
  .gig .when { color: ${g.accent}; min-width: 170px; }
  blockquote { margin: 0 0 20px; font-size: 22px; line-height: 1.4; }
  blockquote footer { font-size: 15px; color: ${g.accent}; margin-top: 6px; }
  form label { display: block; font-size: 14px; color: ${g.accent}; margin: 16px 0 6px; }
  form input, form textarea { width: 100%; padding: 12px; font: inherit; font-size: 17px; color: ${g.ink}; background: transparent; border: 1px solid ${g.ink}66; border-radius: 0; }
  form button { background: ${g.accent}; color: ${g.paper}; border: 0; padding: 14px 26px; font: inherit; font-size: 18px; margin-top: 18px; cursor: pointer; }
  footer.page { margin-top: 56px; border-top: 1px solid ${g.ink}66; padding-top: 18px; font-size: 15px; line-height: 1.7; }
  footer.page a { margin-right: 18px; }
  .credits { opacity: 0.65; margin-top: 10px; }
</style>
</head>
<body>
<main>
  ${logoMarkup ? `<div class="logo">${logoMarkup}</div>` : `<h1>${esc(artist)}${g.fullStops ? "." : ""}</h1>`}
  ${data.oneLine.trim() ? `<div class="one-line">${esc(data.oneLine.trim())}</div>` : ""}
  ${data.location.trim() ? `<div class="meta">${esc(data.location.trim())}${g.fullStops && !/[.!?…]$/.test(data.location.trim()) ? "." : ""}</div>` : ""}
  ${photo ? `<figure class="photo"><img src="${photo}" alt="${esc(artist)}">${data.photoCredit.trim() ? `<figcaption>photo: ${esc(data.photoCredit.trim())}${g.fullStops && !/[.!?…]$/.test(data.photoCredit.trim()) ? "." : ""}</figcaption>` : ""}</figure>` : ""}
  <div class="rule"></div>
  ${section(
    "the release.",
    data.release.title.trim()
      ? `<div class="release-title">${esc(data.release.title.trim())}${g.fullStops && !/[.!?…]$/.test(data.release.title.trim()) ? "." : ""}</div>
         ${releaseMeta(data) || countdown ? `<div class="meta">${esc(releaseMeta(data))}${releaseMeta(data) && countdown ? " · " : ""}<span id="countdown">${esc(countdown)}</span></div>` : ""}
         ${data.release.note.trim() ? `<p style="margin-top:14px;">${esc(data.release.note.trim())}</p>` : ""}
         ${presave ? `<a class="button" id="presave" href="${esc(href(presave))}">pre-save.</a>` : ""}
         ${data.release.link.trim() ? `<a class="button" href="${esc(href(data.release.link))}">listen.</a>` : ""}`
      : "",
  )}
  ${section("listen.", embedHtml)}
  ${section("about.", bio ? bio.split(/\n{2,}/).map((p) => `<p>${esc(p.trim())}</p>`).join("") : "")}
  ${section(
    "words.",
    quotes
      .map(
        (q) =>
          `<blockquote>“${esc(q.quote.trim())}”<footer>— ${q.link.trim() ? `<a href="${esc(href(q.link))}">${esc(q.source.trim())}</a>` : esc(q.source.trim())}</footer></blockquote>`,
      )
      .join(""),
  )}
  ${section("live.", live.map((l) => `<p>${esc(l)}</p>`).join(""))}
  ${section(
    "gigs.",
    gigs
      .map(
        (gig) =>
          `<div class="gig"${gig.date ? ` data-date="${esc(gig.date)}"` : ""}><span class="when">${esc(gig.date ? displayDate(gig.date) : "date to come.")}</span><span>${esc([gig.venue.trim(), gig.city.trim()].filter(Boolean).join(", "))}</span>${gig.link.trim() ? `<a href="${esc(href(gig.link))}">tickets.</a>` : ""}</div>`,
      )
      .join(""),
  )}
  ${section(
    "contact.",
    contactTo
      ? `<p>${booking ? `booking: <a href="mailto:${esc(booking)}">${esc(booking)}</a>` : ""}${booking && email ? "<br>" : ""}${email ? `contact: <a href="mailto:${esc(email)}">${esc(email)}</a>` : ""}${data.contact.phone.trim() ? `<br>phone: <a href="tel:${esc(data.contact.phone.trim().replace(/[^0-9+]/g, ""))}">${esc(data.contact.phone.trim())}</a>` : ""}</p>
         <form id="contact-form">
           <label for="cf-name">your name.</label>
           <input id="cf-name" name="name" autocomplete="name">
           <label for="cf-subject">subject.</label>
           <input id="cf-subject" name="subject" value="${esc(artist)} — press enquiry">
           <label for="cf-message">message.</label>
           <textarea id="cf-message" name="message" rows="5"></textarea>
           <button type="submit">send with your email app.</button>
         </form>
         <script>
           document.getElementById("contact-form").addEventListener("submit", function (e) {
             e.preventDefault();
             var name = document.getElementById("cf-name").value.trim();
             var subject = document.getElementById("cf-subject").value.trim();
             var message = document.getElementById("cf-message").value.trim();
             var body = (name ? name + "\\n\\n" : "") + message;
             window.location.href = "mailto:${esc(contactTo)}?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
           });
         </script>`
      : "",
  )}
  <footer class="page">
    ${socials.map(([label, url]) => `<a href="${esc(url)}">${esc(label)}</a>`).join("")}
    ${data.credits.trim() ? `<div class="credits">${esc(data.credits.trim())}</div>` : ""}
  </footer>
</main>
<script>
  // the page keeps itself honest after upload: countdown from the release
  // date, past gigs hidden, pre-save gone once the song is out.
  (function () {
    var release = "${parseDay(data.release.date) ? data.release.date.trim() : ""}";
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    var now = new Date();
    var today = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
    if (release) {
      var days = Math.round((new Date(release + "T00:00:00") - new Date(today + "T00:00:00")) / 86400000);
      var el = document.getElementById("countdown");
      if (el) el.textContent = days > 1 ? days + " days to go." : days === 1 ? "tomorrow." : days === 0 ? "out today." : days === -1 ? "out yesterday." : "out " + (-days) + " days ago.";
      var pre = document.getElementById("presave");
      if (pre && days < 0) pre.style.display = "none";
    }
    var gigs = document.querySelectorAll(".gig[data-date]");
    for (var i = 0; i < gigs.length; i++) {
      if (gigs[i].getAttribute("data-date") < today) gigs[i].style.display = "none";
    }
  })();
</script>
</body>
</html>`;
}

function ReleaseClock({
  data,
  update,
  setExtra,
  say,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  setExtra: (patch: Partial<Extra>) => void;
  say: (msg: string) => void;
}) {
  const clock: ClockState = data.extra.clock;
  const setClock = (patch: Partial<ClockState>) => setExtra({ clock: { ...clock, ...patch } });
  const now = useNow(60000);
  const tasks = useMemo(() => clockTasks(data), [data]);
  const doneSet = new Set(clock.done);
  const remaining = tasks.filter((t) => !doneSet.has(t.id));
  const next = remaining[0] ?? null;
  const late = remaining.filter((t) => clockRelative(t.date, now).includes("late"));
  const [openId, setOpenId] = useState<string | null>(null);
  const [hideDone, setHideDone] = useState(false);
  const [ownTitle, setOwnTitle] = useState("");
  const [ownDate, setOwnDate] = useState("");
  const [ownError, setOwnError] = useState("");
  const [perm, setPerm] = useState<string>(() =>
    typeof Notification !== "undefined" ? Notification.permission : "unsupported",
  );
  const countdown = releaseCountdown(data, now);
  const hasDate = parseDay(data.release.date) !== null;
  const movedCount = Object.keys(clock.moved).length;

  const toggleDone = (task: ClockTask) =>
    setClock({
      done: doneSet.has(task.id) ? clock.done.filter((d) => d !== task.id) : [...clock.done, task.id],
    });
  const moveTask = (task: ClockTask, date: string) => {
    if (!parseDay(date)) return;
    setClock({ moved: { ...clock.moved, [task.id]: date } });
    say(`moved to ${clockDayLabel(date)}.`);
  };
  const resetTask = (task: ClockTask) => {
    const moved = { ...clock.moved };
    delete moved[task.id];
    setClock({ moved });
    say(`back to the plan: ${clockDayLabel(task.planDate)}.`);
  };

  // phone notifications, honestly: only while press is open, only where
  // the phone allows them. fired once per alarm per day on this device.
  useEffect(() => {
    if (perm !== "granted" || typeof Notification === "undefined") return;
    const check = () => {
      const today = dayKey(new Date());
      const [ah = 9, am = 0] = alarmTimeOf(clock.alarmTime).split(":").map(Number);
      const at = new Date();
      at.setHours(ah, am, 0, 0);
      if (Date.now() < at.getTime()) return;
      for (const task of tasks) {
        if (task.date !== today || doneSet.has(task.id)) continue;
        const key = `press-clock-fired-${slugify(data.artist)}-${slugify(data.release.title)}-${task.id}-${today}`;
        try {
          if (localStorage.getItem(key)) continue;
          new Notification(task.title, {
            body: `${data.artist.trim() || "artist"} — “${data.release.title.trim() || "release"}”. ${task.detail}`,
          });
          localStorage.setItem(key, "1");
        } catch {
          // some phones refuse page notifications; the calendar file still works.
        }
      }
    };
    check();
    const t = setInterval(check, 60000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perm, tasks, clock.alarmTime, clock.done]);

  const askNotifications = async () => {
    if (typeof Notification === "undefined") {
      say("this browser has no notifications. the calendar file still works.");
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPerm(result);
      say(
        result === "granted"
          ? "notifications on, while press is open."
          : "notifications not allowed. the calendar file still works.",
      );
    } catch {
      say("notifications could not be turned on here. the calendar file still works.");
    }
  };

  const downloadIcs = (list: ClockTask[], label: string) => {
    if (list.length === 0) {
      say("nothing left to put in the calendar.");
      return;
    }
    downloadText(
      buildClockIcs(data, list),
      `${slugify(data.artist) || "artist"}-${slugify(data.release.title) || "release"}-clock.ics`,
      "text/calendar",
    );
    say(`${label} sent to downloads (check it arrived). open it and add it to your phone calendar.`);
  };

  const shown = hideDone ? remaining : tasks;

  return (
    <section className="mt-8">
      <h2 className="text-3xl font-light">dates and alarms.</h2>
      <p className="mt-1 max-w-xl text-[var(--dim)]">
        set the release date. every alarm counts backwards from it.
      </p>

      <div className="grid gap-x-6 sm:grid-cols-3">
        <RField
          label="release title."
          value={data.release.title}
          onChange={(v) => update({ release: { ...data.release, title: v } })}
          placeholder="song title"
        />
        <RField
          label="release date."
          type="date"
          value={data.release.date}
          onChange={(v) => update({ release: { ...data.release, date: v } })}
        />
        <RField
          label="alarm time."
          type="time"
          value={clock.alarmTime}
          onChange={(v) => setClock({ alarmTime: v })}
        />
      </div>

      {!hasDate ? (
        <p className="mt-5 max-w-xl leading-relaxed">
          pick a release date and the clock sets itself: cover, press sheet, distributor upload, radio and
          bbc introducing, spotify pitch, pre-save, ident batch, social series, release day, follow-up —
          each with its date and its copy ready.
        </p>
      ) : (
        <>
          <p className="mt-5 text-4xl font-light leading-tight">
            {data.release.title.trim() || "the release."}
            {countdown ? <span className="text-[var(--accent)]"> {countdown}</span> : null}
          </p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            {clockDayLabel(data.release.date)} · alarms at {alarmTimeOf(clock.alarmTime)} · {tasks.length - remaining.length}{" "}
            of {tasks.length} done{late.length > 0 ? ` · ${late.length} late` : ""}.
          </p>
          <div className="mt-3 h-1.5 w-full bg-[var(--border)]" aria-hidden="true">
            <div
              className="h-full bg-[var(--accent)]"
              style={{ width: `${tasks.length ? ((tasks.length - remaining.length) / tasks.length) * 100 : 0}%` }}
            />
          </div>

          {next ? (
            <div className="mt-5 border-2 border-[var(--accent)] p-4">
              <p className="text-sm text-[var(--accent)]">next alarm.</p>
              <p className="mt-1 text-2xl font-light leading-snug">{next.title}</p>
              <p className="mt-1">
                {clockDayLabel(next.date)} · {clockRelative(next.date, now)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setOpenId(openId === next.id ? null : next.id)}
                  className="bg-[var(--accent)] px-5 py-3 text-[var(--on-accent)]"
                >
                  open it.
                </button>
                <button
                  type="button"
                  onClick={async () =>
                    say(
                      (await copyText(clockCopy(next.id, data)))
                        ? "copy ready on your clipboard."
                        : "copy didn’t work here.",
                    )
                  }
                  className="border border-[var(--text)] px-5 py-3"
                >
                  {next.copyLabel}
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-5 border-2 border-[var(--accent)] p-4 text-xl font-light">
              every alarm done. the song is out in the world.
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadIcs(remaining, "release clock")}
              className="border border-[var(--text)] px-5 py-3"
            >
              add alarms to calendar. (.ics)
            </button>
            {perm === "granted" ? (
              <button
                type="button"
                onClick={() => {
                  try {
                    new Notification("release clock.", {
                      body: next ? `next: ${next.title} ${clockDayLabel(next.date)}.` : "every alarm done.",
                    });
                    say("test notification sent.");
                  } catch {
                    say("this phone refused the notification. the calendar file still works.");
                  }
                }}
                className="border border-[var(--text)] px-5 py-3"
              >
                notifications on. test one.
              </button>
            ) : (
              <button type="button" onClick={askNotifications} className="border border-[var(--text)] px-5 py-3">
                turn on notifications.
              </button>
            )}
            <button
              type="button"
              aria-pressed={hideDone}
              onClick={() => setHideDone(!hideDone)}
              className="px-3 py-3 text-[var(--dim)] underline"
            >
              {hideDone ? "show done." : "hide done."}
            </button>
          </div>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
            honest limits: press has no account and no server pushing at your phone, so notifications only
            ring while press is open
            {perm === "unsupported"
              ? ", and this browser does not offer them at all"
              : perm === "denied"
                ? ", and this phone has them blocked for press"
                : ""}
            . some phones only allow them once press is added to the home screen. for an alarm that rings
            with press closed, add the calendar file above — that one always works. your ticks live on this
            sheet, on this device’s press, nowhere else.
          </p>

          <ul className="mt-6">
            {shown.map((task) => {
              const done = doneSet.has(task.id);
              const rel = clockRelative(task.date, now);
              const isLate = !done && rel.includes("late");
              const open = openId === task.id;
              const moved = task.date !== task.planDate;
              return (
                <li key={task.id} className="border-b border-[var(--border)]">
                  <div className="flex items-start gap-3 py-3">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => toggleDone(task)}
                      aria-label={`done: ${task.title}`}
                      className="mt-1.5 h-6 w-6 flex-none accent-[var(--accent)]"
                    />
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenId(open ? null : task.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className={`block text-lg leading-snug ${done ? "text-[var(--dim)] line-through" : ""}`}>
                        {task.title}
                      </span>
                      <span className={`block text-sm ${isLate ? "font-medium text-[var(--accent)]" : "text-[var(--dim)]"}`}>
                        {clockDayLabel(task.date)} · {done ? "done." : rel} {offsetLabel(task)}
                        {moved ? " moved." : ""}
                      </span>
                    </button>
                    <span aria-hidden="true" className="flex-none pt-1 text-[var(--dim)]">
                      {open ? "−" : "+"}
                    </span>
                  </div>
                  {open && (
                    <div className="pb-5 pl-9">
                      <p className="max-w-xl leading-relaxed">{task.detail}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={async () =>
                            say(
                              (await copyText(clockCopy(task.id, data)))
                                ? "copy ready on your clipboard."
                                : "copy didn’t work here.",
                            )
                          }
                          className="border border-[var(--text)] px-4 py-2.5"
                        >
                          {task.copyLabel}
                        </button>
                        {(task.id === "radio" || task.id === "press-sheet" || task.id === "follow-up") && (
                          <a
                            href={(() => {
                              const text = clockCopy(task.id, data);
                              const subject = /^subject: (.*)$/m.exec(text)?.[1] ?? task.title;
                              const body = text.replace(/^subject:.*\n\n?/, "");
                              return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
                            })()}
                            className="border border-[var(--text)] px-4 py-2.5"
                          >
                            open in email app.
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => downloadIcs([task], "alarm")}
                          className="border border-[var(--text)] px-4 py-2.5"
                        >
                          add this alarm to calendar.
                        </button>
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span className="text-sm text-[var(--dim)]">snooze:</span>
                        <button
                          type="button"
                          onClick={() => moveTask(task, addDaysKey(task.date, 1))}
                          className="border border-[var(--border)] px-3 py-2"
                        >
                          +1 day.
                        </button>
                        <button
                          type="button"
                          onClick={() => moveTask(task, addDaysKey(task.date, 7))}
                          className="border border-[var(--border)] px-3 py-2"
                        >
                          +1 week.
                        </button>
                        <label className="flex items-center gap-2 text-sm text-[var(--dim)]">
                          move to
                          <input
                            type="date"
                            value={task.date}
                            aria-label={`move ${task.title} to a date`}
                            onChange={(e) => moveTask(task, e.target.value)}
                            className="border border-[var(--border)] bg-transparent px-2 py-2 text-base text-[var(--text)]"
                          />
                        </label>
                        {moved && (
                          <button type="button" onClick={() => resetTask(task)} className="px-2 py-2 text-sm underline">
                            back to plan ({displayDate(task.planDate)}).
                          </button>
                        )}
                        {task.custom && (
                          <button
                            type="button"
                            onClick={() => {
                              setClock({
                                custom: clock.custom.filter((c) => c.id !== task.id),
                                done: clock.done.filter((d) => d !== task.id),
                              });
                              setOpenId(null);
                              say("alarm removed.");
                            }}
                            className="px-2 py-2 text-sm text-[var(--dim)] underline"
                          >
                            remove this alarm.
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {shown.length === 0 && <p className="mt-4 text-[var(--dim)]">nothing left. show done to see the whole run.</p>}

          <div className="mt-6">
            <h3 className="text-lg font-light">add your own alarm.</h3>
            <div className="grid gap-x-6 sm:grid-cols-2">
              <RField label="what." value={ownTitle} onChange={setOwnTitle} placeholder="e.g. order posters" />
              <RField label="when." type="date" value={ownDate} onChange={setOwnDate} />
            </div>
            {ownError && (
              <p role="alert" className="mt-2 text-sm text-[var(--accent)]">
                {ownError}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!ownTitle.trim()) {
                    setOwnError("give the alarm a name first.");
                    return;
                  }
                  if (!parseDay(ownDate)) {
                    setOwnError("pick a date for it.");
                    return;
                  }
                  setOwnError("");
                  setClock({
                    custom: [
                      ...clock.custom,
                      { id: `own-${Date.now()}`, title: ownTitle.trim().slice(0, 120), date: ownDate },
                    ],
                  });
                  setOwnTitle("");
                  setOwnDate("");
                  say("alarm added.");
                }}
                className="border border-[var(--text)] px-5 py-3"
              >
                add alarm.
              </button>
              {movedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setClock({ moved: {} });
                    say("every alarm back on the plan.");
                  }}
                  className="px-3 py-3 text-[var(--dim)] underline"
                >
                  reset all moved dates. ({movedCount})
                </button>
              )}
            </div>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
              change the release date and every alarm still on the plan moves with it. alarms you snoozed or
              moved keep their date until you reset them.
            </p>
          </div>
        </>
      )}
    </section>
  );
}

// ---- distributor push / pull-back ------------------------------------------
// push: one pack with every field in the distributor's order, copy each
// field, open the upload. pull back: paste what the distributor gave you
// and it lands on the sheet. honest limit, stated in the UI: no public
// solo-artist distributor API was found, so press does not upload for you
// and never asks for your distributor password. codes are only ever what
// the artist pasted — press never invents an isrc or upc.

type DistributorState = Extra["distributor"];
export type DistributorChoice = DistributorState["choice"];

export const DISTRIBUTORS: {
  id: Exclude<DistributorChoice, "">;
  name: string;
  openUrl: string;
  openLabel: string;
  order: string[];
}[] = [
  {
    id: "distrokid",
    name: "DistroKid",
    openUrl: "https://distrokid.com/new",
    openLabel: "open distrokid upload.",
    order: ["artist", "kind", "release-date", "label", "genre", "language", "explicit", "title", "credits", "lyrics", "copyright", "isrc", "upc", "one-line", "bio"],
  },
  {
    id: "tunecore",
    name: "TuneCore",
    openUrl: "https://www.tunecore.com/sell-your-music",
    openLabel: "open tunecore. sign in, then add release.",
    order: ["title", "artist", "language", "genre", "release-date", "kind", "explicit", "credits", "isrc", "upc", "label", "copyright", "publishing", "lyrics", "one-line", "bio"],
  },
  {
    id: "ditto",
    name: "Ditto",
    openUrl: "https://dittomusic.com/en/sell-your-music",
    openLabel: "open ditto.",
    order: ["title", "artist", "genre", "language", "explicit", "copyright", "credits", "release-date", "kind", "label", "isrc", "upc", "publishing", "lyrics", "one-line", "bio"],
  },
  {
    id: "landr",
    name: "LANDR",
    openUrl: "https://blog.landr.com/landr-select-distribution-guide/",
    openLabel: "open landr distribution guide.",
    order: ["artist", "title", "kind", "genre", "language", "explicit", "credits", "release-date", "label", "copyright", "isrc", "upc", "publishing", "lyrics", "one-line", "bio"],
  },
  {
    id: "cdbaby",
    name: "CD Baby",
    openUrl: "https://cdbaby.com/blog/distribution/how-to-release-your-music-with-cd-baby",
    openLabel: "open cd baby release guide.",
    order: ["title", "artist", "genre", "kind", "language", "explicit", "isrc", "credits", "copyright", "publishing", "label", "upc", "release-date", "lyrics", "one-line", "bio"],
  },
  {
    id: "amuse",
    name: "Amuse",
    openUrl: "https://support.amuse.io/en/articles/107727-upload-music-to-amuse-a-step-by-step-guide",
    openLabel: "open amuse upload guide.",
    order: ["title", "artist", "genre", "language", "explicit", "release-date", "kind", "lyrics", "credits", "label", "copyright", "publishing", "isrc", "upc", "one-line", "bio"],
  },
  {
    id: "other",
    name: "other",
    openUrl: "",
    openLabel: "open your distributor.",
    order: ["artist", "title", "kind", "release-date", "genre", "language", "explicit", "label", "credits", "copyright", "publishing", "isrc", "upc", "lyrics", "one-line", "bio"],
  },
];

export function distributorName(data: SheetData): string {
  const d = data.extra.distributor;
  if (d.choice === "other") return d.otherName.trim() || "your distributor";
  return DISTRIBUTORS.find((x) => x.id === d.choice)?.name ?? "";
}

export type PushField = {
  id: string;
  label: string;
  value: string;
  required: boolean;
  hint: string;
  multiline: boolean;
};

export function pushFields(data: SheetData): PushField[] {
  const p = data.prep;
  const all: PushField[] = [
    { id: "artist", label: "artist name.", value: data.artist, required: true, hint: "exactly as it should appear in stores.", multiline: false },
    { id: "title", label: "release / track title.", value: data.release.title, required: true, hint: "title only. no featuring or version words in here unless the form has no separate box.", multiline: false },
    { id: "kind", label: "release kind.", value: data.release.kind, required: false, hint: "single, ep or album.", multiline: false },
    { id: "release-date", label: "release date.", value: data.release.date, required: true, hint: data.release.date ? displayDate(data.release.date) : "set it on the clock above.", multiline: false },
    { id: "genre", label: "genre.", value: p.genre, required: true, hint: "pick the closest the form offers.", multiline: false },
    { id: "language", label: "language.", value: p.language, required: true, hint: "language of the lyrics, or instrumental.", multiline: false },
    { id: "explicit", label: "explicit.", value: p.explicit, required: true, hint: "clean, explicit or instrumental. be honest, stores check.", multiline: false },
    { id: "label", label: "label.", value: p.label, required: false, hint: "blank is fine on many plans. some plans need a paid tier for a custom label.", multiline: false },
    { id: "credits", label: "credits.", value: data.credits, required: true, hint: "who wrote, performed and produced it. most forms want at least one performer and one producer/engineer named separately — split this line up as the form asks.", multiline: true },
    { id: "copyright", label: "copyright.", value: p.copyright, required: false, hint: "© year and name.", multiline: false },
    { id: "publishing", label: "publishing.", value: p.publishing, required: false, hint: "publisher, if you have one.", multiline: false },
    { id: "isrc", label: "isrc.", value: p.isrc, required: false, hint: "only if you already have one. blank means the distributor assigns it. never make one up.", multiline: false },
    { id: "upc", label: "upc.", value: p.upc, required: false, hint: "only if you already have one. blank means the distributor assigns it. never make one up.", multiline: false },
    { id: "lyrics", label: "lyrics.", value: data.extra.distributor.lyrics, required: false, hint: "plain text, line by line. leave blank for instrumentals.", multiline: true },
    { id: "one-line", label: "one line.", value: data.oneLine, required: false, hint: "for profile and pitch boxes, where the form asks.", multiline: false },
    { id: "bio", label: "short bio.", value: data.bioShort, required: false, hint: "for artist profile boxes, where the form asks.", multiline: true },
  ];
  const order = DISTRIBUTORS.find((x) => x.id === data.extra.distributor.choice)?.order;
  if (!order) return all;
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i === -1 ? order.length : i;
  };
  return [...all].sort((a, b) => rank(a.id) - rank(b.id));
}

const PUSH_CHECKS: { id: string; label: string }[] = [
  { id: "audio-master", label: "audio is the final master. wav or flac, stereo, the version you mean to release." },
  { id: "audio-listen", label: "listened start to finish on headphones. no clicks, no wrong take, no long silence at the ends." },
  { id: "sleeve-3000", label: "sleeve cover is 3000 × 3000, square, jpg or png, readable as a thumbnail, no logos or web addresses on it." },
  { id: "rights", label: "samples and cover songs cleared or licensed, and everyone credited agreed to be on it." },
];

export function normaliseIsrc(raw: string): string {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}

/** format only: 2-letter country, 3-char registrant, 2-digit year, 5-digit designation. */
export function isrcProblem(raw: string): string {
  const v = normaliseIsrc(raw);
  if (!v) return "";
  if (!/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(v))
    return "that does not look like an isrc yet. it should be 12 characters: country, registrant, year, then five digits. copy it again from your distributor.";
  return "";
}

export function upcProblem(raw: string): string {
  const v = raw.replace(/[\s-]/g, "");
  if (!v) return "";
  if (!/^\d{12,13}$/.test(v)) return "a upc is 12 digits, an ean 13. copy it again from your distributor.";
  const digits = v.split("").map(Number);
  const check = digits[digits.length - 1] ?? 0;
  const body = digits.slice(0, -1);
  const sum = body.reduce((acc, d, i) => {
    // upc-a: odd positions (from left, 1-based) ×3. ean-13: even positions ×3.
    const fromLeft = i + 1;
    const triple = v.length === 12 ? fromLeft % 2 === 1 : fromLeft % 2 === 0;
    return acc + d * (triple ? 3 : 1);
  }, 0);
  if ((10 - (sum % 10)) % 10 !== check)
    return "the check digit does not add up, so a digit is probably mistyped. copy it again from your distributor.";
  return "";
}

export type PullBack = {
  isrc?: string;
  upc?: string;
  spotifyLink?: string;
  appleLink?: string;
  presave?: string;
  releaseLink?: string;
};

/** pull codes and links out of whatever the distributor showed you. */
export function parsePullBack(text: string): PullBack {
  const out: PullBack = {};
  const isrc = /\b[A-Z]{2}[A-Z0-9]{3}\d{7}\b/i.exec(text.replace(/([A-Z]{2})-([A-Z0-9]{3})-(\d{2})-(\d{5})/gi, "$1$2$3$4"));
  if (isrc) out.isrc = normaliseIsrc(isrc[0]);
  for (const candidate of text.match(/\b\d{13}\b|\b\d{12}\b/g) ?? []) {
    if (!upcProblem(candidate)) {
      out.upc = candidate;
      break;
    }
  }
  const urls = text.match(/https?:\/\/[^\s<>"')]+/gi) ?? [];
  for (const raw of urls) {
    const url = raw.replace(/[.,;\]}>]+$/, "");
    const low = url.toLowerCase();
    if (low.includes("open.spotify.com") && !out.spotifyLink) out.spotifyLink = url;
    else if (low.includes("music.apple.com") && !out.appleLink) out.appleLink = url;
    else if (
      /presave|pre-save|hyperfollow|linkfire|ffm\.to|feature\.fm/.test(low) &&
      !out.presave
    )
      out.presave = url;
    else if (!out.releaseLink) out.releaseLink = url;
  }
  return out;
}

function DistributorRoom({
  data,
  update,
  setExtra,
  say,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  setExtra: (patch: Partial<Extra>) => void;
  say: (msg: string) => void;
}) {
  const dist = data.extra.distributor;
  const setDist = (patch: Partial<DistributorState>) =>
    setExtra({ distributor: { ...dist, ...patch } });
  const [paste, setPaste] = useState("");
  const [parsed, setParsed] = useState<PullBack | null>(null);
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const fields = pushFields(data);
  const missing = fields.filter((f) => f.required && !f.value.trim());
  const checksDone = PUSH_CHECKS.filter((c) => dist.checks.includes(c.id)).length;
  const readyCount = fields.filter((f) => f.required && f.value.trim()).length + checksDone;
  const readyTotal = fields.filter((f) => f.required).length + PUSH_CHECKS.length;
  const preset = DISTRIBUTORS.find((x) => x.id === dist.choice);
  const openUrl = dist.uploadUrl.trim() ? href(dist.uploadUrl) : (preset?.openUrl ?? "");

  // lyrics live here, nowhere else. every other field is typed once in
  // sheet, pack or the dates above, and only copied from this list.
  const setLyrics = (value: string) => setDist({ lyrics: value });

  const choose = (choice: DistributorChoice) => {
    const name =
      choice === "other"
        ? dist.otherName.trim()
        : (DISTRIBUTORS.find((x) => x.id === choice)?.name ?? "");
    setExtra({ distributor: { ...dist, choice } });
    if (name) update({ prep: { ...data.prep, distributor: name } });
  };

  const applyPullBack = (p: PullBack) => {
    const next: SheetData = {
      ...data,
      prep: {
        ...data.prep,
        isrc: p.isrc ?? data.prep.isrc,
        upc: p.upc ?? data.prep.upc,
      },
      release: { ...data.release, link: p.releaseLink ?? data.release.link },
      extra: {
        ...data.extra,
        presave: p.presave ?? data.extra.presave,
        distributor: {
          ...dist,
          spotifyLink: p.spotifyLink ?? dist.spotifyLink,
          appleLink: p.appleLink ?? dist.appleLink,
        },
      },
    };
    update(next);
    setParsed(null);
    setPaste("");
    say("pulled back onto your sheet. pitches, press page and captions use it now.");
  };

  const parsedRows: { key: keyof PullBack; label: string; value: string }[] = parsed
    ? (
        [
          ["isrc", "isrc", parsed.isrc ?? ""],
          ["upc", "upc", parsed.upc ?? ""],
          ["spotifyLink", "spotify link", parsed.spotifyLink ?? ""],
          ["appleLink", "apple music link", parsed.appleLink ?? ""],
          ["presave", "pre-save link", parsed.presave ?? ""],
          ["releaseLink", "release link", parsed.releaseLink ?? ""],
        ] as [keyof PullBack, string, string][]
      )
        .filter(([, , v]) => v)
        .map(([key, label, value]) => ({ key, label, value }))
    : [];

  return (
    <ReleaseSection
      title="distributor."
      hint="send the details in their order. codes and links come back here."
    >
      <p className="mt-3 max-w-xl leading-relaxed">
        honest bit first: no public api for solo artists was found at these distributors, so press cannot
        upload for you and will never ask for your distributor password. what it can do is have every field
        ready in their order, open the upload, and pull the codes and links back afterwards.
      </p>

      <div className="mt-4">
        <label htmlFor="distributor-choice" className="text-sm text-[var(--accent)]">
          your distributor.
        </label>
        <select
          id="distributor-choice"
          value={dist.choice}
          onChange={(e) => choose(e.target.value as DistributorChoice)}
          className={`${inputCls} mt-1`}
        >
          <option value="">not chosen yet.</option>
          {DISTRIBUTORS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.id === "other" ? "other." : `${d.name}.`}
            </option>
          ))}
        </select>
      </div>
      {dist.choice === "other" && (
        <RField
          label="distributor name."
          value={dist.otherName}
          onChange={(v) => {
            setDist({ otherName: v });
            update({ prep: { ...data.prep, distributor: v } });
          }}
          placeholder="who you release through"
        />
      )}
      <RField
        label="your upload / dashboard link. (optional)"
        value={dist.uploadUrl}
        onChange={(v) => setDist({ uploadUrl: v })}
        placeholder="paste your own link to override the one below"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {openUrl ? (
          <a href={openUrl} target="_blank" rel="noreferrer" className="border border-[var(--text)] px-5 py-3">
            {dist.uploadUrl.trim() ? "open your distributor." : (preset?.openLabel ?? "open your distributor.")}
          </a>
        ) : (
          <span className="border border-[var(--border)] px-5 py-3 text-[var(--dim)]">
            choose a distributor, or paste your upload link.
          </span>
        )}
        <button
          type="button"
          onClick={async () => {
            const text = fields
              .map((f) => `${f.label.replace(/\.$/, "")}: ${f.value.trim() || "[blank]"}`)
              .join("\n");
            say((await copyText(text)) ? "all distributor details copied." : "copy didn’t work here.");
          }}
          className="border border-[var(--text)] px-5 py-3"
        >
          copy all of it.
        </button>
      </div>

      <h3 className="mt-8 text-xl font-light">send to your distributor.</h3>
      <p className="mt-1 text-sm text-[var(--dim)]">
        {readyCount} of {readyTotal} ready
        {missing.length > 0 ? ` · still missing: ${missing.map((f) => f.label.replace(/\.$/, "")).join(", ")}` : " · everything required is in."}{" "}
        fields are in {distributorName(data) || "distributor"} order. copy each one into their
        form. to change a field, change it where it lives: sheet, pack, or the dates above.
      </p>
      <ul className="mt-3">
        {PUSH_CHECKS.map((check) => {
          const done = dist.checks.includes(check.id);
          return (
            <li key={check.id} className="border-b border-[var(--border)]">
              <label className="flex cursor-pointer items-start gap-3 py-3">
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() =>
                    setDist({
                      checks: done ? dist.checks.filter((c) => c !== check.id) : [...dist.checks, check.id],
                    })
                  }
                  className="mt-1 h-5 w-5 flex-none accent-[var(--accent)]"
                />
                <span className={done ? "text-[var(--dim)] line-through" : ""}>{check.label}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <div>
        {fields.map((field) => (
          <div key={field.id} className="mt-4 border-b border-[var(--border)] pb-3">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm text-[var(--accent)]">
                {field.label}
                {field.required && !field.value.trim() ? <span className="text-[var(--text)]"> missing.</span> : null}
              </p>
              <button
                type="button"
                disabled={!field.value.trim()}
                onClick={async () =>
                  say((await copyText(field.value.trim())) ? `${field.label.replace(/\.$/, "")} copied.` : "copy didn’t work here.")
                }
                className="flex-none px-2 py-1 text-sm underline disabled:opacity-40"
              >
                copy.
              </button>
            </div>
            {field.id === "lyrics" ? (
              <>
                <label htmlFor="push-lyrics" className="sr-only">
                  lyrics.
                </label>
                <textarea
                  id="push-lyrics"
                  value={field.value}
                  rows={6}
                  onChange={(e) => setLyrics(e.target.value)}
                  placeholder="plain text, line by line. leave blank for instrumentals."
                  className={`${inputCls} mt-1 leading-relaxed`}
                />
              </>
            ) : (
              <p className="mt-1 whitespace-pre-line leading-relaxed">
                {field.value.trim() || <span className="text-[var(--dim)]">blank.</span>}
              </p>
            )}
            <p className="mt-1 text-sm text-[var(--dim)]">{field.hint}</p>
            {field.id === "isrc" && isrcProblem(field.value) && (
              <p role="alert" className="mt-1 text-sm text-[var(--accent)]">{isrcProblem(field.value)}</p>
            )}
            {field.id === "upc" && upcProblem(field.value) && (
              <p role="alert" className="mt-1 text-sm text-[var(--accent)]">{upcProblem(field.value)}</p>
            )}
          </div>
        ))}
      </div>

      <h3 className="mt-10 text-xl font-light">codes and links back.</h3>
      <p className="mt-1 max-w-xl leading-relaxed">
        the clock reminds you three days after upload. paste whatever your distributor shows you — a
        confirmation page, an email, a dashboard — and press picks out the codes and links. check them,
        then pull them in. they feed your pack, press page, pitch emails and captions.
      </p>
      <label htmlFor="pullback-paste" className="mt-4 block text-sm text-[var(--accent)]">
        paste from your distributor.
      </label>
      <textarea
        id="pullback-paste"
        value={paste}
        rows={5}
        onChange={(e) => {
          setPaste(e.target.value);
          setParsed(null);
        }}
        placeholder="isrc, upc, links, status — paste the lot"
        className={`${inputCls} mt-1 leading-relaxed`}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!paste.trim()}
          onClick={() => {
            const p = parsePullBack(paste);
            setParsed(p);
            setPicked(Object.fromEntries(Object.keys(p).map((k) => [k, true])));
            if (Object.keys(p).length === 0)
              say("no codes or links found in that. try pasting the distributor page again, or type them below.");
          }}
          className="border border-[var(--text)] px-5 py-3 disabled:opacity-40"
        >
          find codes + links.
        </button>
      </div>
      {parsed && parsedRows.length > 0 && (
        <div className="mt-4 border-2 border-[var(--accent)] p-4">
          <p className="text-sm text-[var(--accent)]">found. untick anything wrong, then pull in.</p>
          <ul className="mt-2 space-y-1">
            {parsedRows.map((row) => (
              <li key={row.key}>
                <label className="flex cursor-pointer items-start gap-3 py-1.5">
                  <input
                    type="checkbox"
                    checked={picked[row.key] !== false}
                    onChange={() => setPicked((p) => ({ ...p, [row.key]: p[row.key] === false }))}
                    className="mt-1 h-5 w-5 flex-none accent-[var(--accent)]"
                  />
                  <span className="break-all">
                    <span className="text-[var(--dim)]">{row.label}: </span>
                    {row.value}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={parsedRows.every((r) => picked[r.key] === false)}
            onClick={() =>
              applyPullBack(
                Object.fromEntries(
                  parsedRows.filter((r) => picked[r.key] !== false).map((r) => [r.key, r.value]),
                ) as PullBack,
              )
            }
            className="mt-3 border border-[var(--text)] px-5 py-3 disabled:opacity-40"
          >
            pull these in.
          </button>
        </div>
      )}

      <div className="grid gap-x-6 sm:grid-cols-2">
        <div>
          <RField
            label="isrc. (from distributor)"
            value={data.prep.isrc}
            onChange={(v) => update({ prep: { ...data.prep, isrc: v } })}
            placeholder="paste it, never invent it"
          />
          {isrcProblem(data.prep.isrc) && (
            <p role="alert" className="mt-1 text-sm text-[var(--accent)]">{isrcProblem(data.prep.isrc)}</p>
          )}
          {data.prep.isrc.trim() && !isrcProblem(data.prep.isrc) && (
            <p className="mt-1 text-sm text-[var(--dim)]">format looks right: {normaliseIsrc(data.prep.isrc)}.</p>
          )}
        </div>
        <div>
          <RField
            label="upc. (from distributor)"
            value={data.prep.upc}
            onChange={(v) => update({ prep: { ...data.prep, upc: v } })}
            placeholder="paste it, never invent it"
          />
          {upcProblem(data.prep.upc) && (
            <p role="alert" className="mt-1 text-sm text-[var(--accent)]">{upcProblem(data.prep.upc)}</p>
          )}
          {data.prep.upc.trim() && !upcProblem(data.prep.upc) && (
            <p className="mt-1 text-sm text-[var(--dim)]">check digit adds up.</p>
          )}
        </div>
        <RField
          label="release link."
          value={data.release.link}
          onChange={(v) => update({ release: { ...data.release, link: v } })}
          placeholder="main listen link"
        />
        <RField
          label="spotify link."
          value={dist.spotifyLink}
          onChange={(v) => setDist({ spotifyLink: v })}
          placeholder="track or album link"
        />
        <RField
          label="apple music link."
          value={dist.appleLink}
          onChange={(v) => setDist({ appleLink: v })}
          placeholder="track or album link"
        />
      </div>
      <div className="mt-4">
        <label htmlFor="distributor-status" className="text-sm text-[var(--accent)]">
          status.
        </label>
        <select
          id="distributor-status"
          value={dist.status}
          onChange={(e) => setDist({ status: e.target.value as DistributorState["status"] })}
          className={`${inputCls} mt-1`}
        >
          <option value="">not set.</option>
          <option value="not-uploaded">not uploaded yet.</option>
          <option value="uploaded">uploaded.</option>
          <option value="in-review">in review.</option>
          <option value="delivered">delivered to stores.</option>
          <option value="live">live.</option>
          <option value="problem">problem. needs fixing.</option>
        </select>
      </div>
      {(dist.spotifyLink.trim() || dist.appleLink.trim()) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {dist.spotifyLink.trim() && (
            <a href={href(dist.spotifyLink)} target="_blank" rel="noreferrer" className="border border-[var(--text)] px-4 py-2.5">
              open spotify link.
            </a>
          )}
          {dist.appleLink.trim() && (
            <a href={href(dist.appleLink)} target="_blank" rel="noreferrer" className="border border-[var(--text)] px-4 py-2.5">
              open apple link.
            </a>
          )}
        </div>
      )}
    </ReleaseSection>
  );
}

// ---- the room --------------------------------------------------------------

export function ReleaseRoom({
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
  const extra = data.extra;
  const setExtra = (patch: Partial<Extra>) => update({ extra: { ...extra, ...patch } });
  const now = useNow();
  const countdown = releaseCountdown(data, now);
  const listens = listenLinks(data);

  return (
    <div className="pb-10">
      <p className="max-w-xl pt-2 text-lg font-light leading-snug">
        dates, distributor, updating everywhere, pitches and your press page.
      </p>

      <ReleaseClock data={data} update={update} setExtra={setExtra} say={say} />
      <DistributorRoom data={data} update={update} setExtra={setExtra} say={say} />

      <ReleaseSection title="pre-save." hint="one link, everywhere, from the pre-save alarm onwards.">
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              const line = [
                data.artist.trim(),
                data.release.title.trim() ? `“${data.release.title.trim()}”` : "",
                releaseMeta(data),
                countdown,
                extra.presave.trim() ? href(extra.presave) : "",
              ]
                .filter(Boolean)
                .join(" — ");
              say((await copyText(line)) ? "countdown line copied." : "copy didn’t work here.");
            }}
            className="border border-[var(--text)] px-5 py-3"
          >
            copy countdown line.
          </button>
        </div>
        <RField
          label="pre-save link."
          value={extra.presave}
          onChange={(v) => setExtra({ presave: v })}
          placeholder="paste your pre-save link"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {extra.presave.trim() ? (
            <a href={href(extra.presave)} target="_blank" rel="noreferrer" className="border border-[var(--text)] px-5 py-3">
              open pre-save.
            </a>
          ) : (
            <span className="border border-[var(--border)] px-5 py-3 text-[var(--dim)]">open pre-save.</span>
          )}
          <button
            type="button"
            disabled={!extra.presave.trim()}
            onClick={async () => say((await copyText(href(extra.presave))) ? "pre-save link copied." : "copy didn’t work here.")}
            className="border border-[var(--text)] px-5 py-3 disabled:opacity-40"
          >
            copy pre-save link.
          </button>
        </div>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
          press doesn’t make pre-save links — your distributor or a service like the ones your distributor
          offers does. paste the link here and it lands on your press page, in your pitches and in the zip.
        </p>
      </ReleaseSection>

      <ReleaseSection
        title="update everywhere."
        hint="one pass on release day: every profile, same picture, same words."
      >
        <LaunchRoom data={data} update={update} say={say} />
      </ReleaseSection>

      <PitchEmails data={data} say={say} />
      <HostedPage data={data} setExtra={setExtra} photoUrl={photoUrl} listens={listens} say={say} />
      <Gigs data={data} setExtra={setExtra} say={say} />
      <ColdTest data={data} setExtra={setExtra} say={say} />
      <NameCheck data={data} setExtra={setExtra} />
    </div>
  );
}

function ReleaseSection({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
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

function RField({
  label,
  value,
  onChange,
  placeholder,
  type,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  const uid = useId();
  const id = `r-${uid.replace(/[^a-z0-9]+/gi, "")}`;
  return (
    <div className="mt-4">
      <label htmlFor={id} className="text-sm text-[var(--accent)]">
        {label}
      </label>
      <input
        id={id}
        aria-label={label}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputCls} mt-1`}
      />
    </div>
  );
}

// ---- pitch emails ----------------------------------------------------------

function PitchEmails({ data, say }: { data: SheetData; say: (msg: string) => void }) {
  const [version, setVersion] = useState<Version>("radio");
  const [drafts, setDrafts] = useState<Partial<Record<Version, string>>>({});
  const pitch = drafts[version] ?? buildPitch(data, version);
  const subject = /^subject: (.*)$/m.exec(pitch)?.[1] ?? "";
  const body = pitch.replace(/^subject:.*\n\n?/, "");

  return (
    <ReleaseSection title="pitch emails." hint="radio, venue and blog. same facts, different door.">
      <div className="mt-3 flex border border-[var(--text)]" role="group" aria-label="pitch version">
        {VERSIONS.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-pressed={version === v.id}
            onClick={() => setVersion(v.id)}
            className={`flex-1 py-3 text-lg ${version === v.id ? "bg-[var(--text)] text-[var(--bg)]" : ""}`}
          >
            {v.label}
          </button>
        ))}
      </div>
      <label htmlFor="pitch-email" className="mt-4 block text-sm text-[var(--accent)]">
        {version} pitch. edit it here, then copy or open in your email app.
      </label>
      {drafts[version] !== undefined && drafts[version] !== buildPitch(data, version) && (
        <p className="mt-2 text-sm text-[var(--accent)]" role="status">
          edited by you. sheet changes won’t reach this draft until you rebuild it.
        </p>
      )}
      <textarea
        id="pitch-email"
        value={pitch}
        rows={14}
        onChange={(e) => setDrafts((d) => ({ ...d, [version]: e.target.value }))}
        className={`${inputCls} mt-1 leading-relaxed`}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={async () => say((await copyText(pitch)) ? `${version} pitch copied.` : "copy didn’t work here. select the text and copy it.")}
          className="border border-[var(--text)] px-5 py-3"
        >
          copy {version} pitch.
        </button>
        <a
          href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
          className="border border-[var(--text)] px-5 py-3"
        >
          open in email app.
        </a>
        <button
          type="button"
          onClick={() => {
            setDrafts((d) => ({ ...d, [version]: buildPitch(data, version) }));
            say(`${version} pitch rebuilt from the sheet.`);
          }}
          className="px-3 py-3 text-[var(--dim)] underline"
        >
          rebuild from sheet.
        </button>
      </div>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
        personalise the first line per person before sending. attach the sheet file or the zip, or paste your
        press page link once it is live.
      </p>
    </ReleaseSection>
  );
}

// ---- hosted page -----------------------------------------------------------

function HostedPage({
  data,
  setExtra,
  photoUrl,
  listens,
  say,
}: {
  data: SheetData;
  setExtra: (patch: Partial<Extra>) => void;
  photoUrl: string | null;
  listens: ReturnType<typeof listenLinks>;
  say: (msg: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const extra = data.extra;

  const build = async (): Promise<string> => {
    const photo = await photoDataUrl(photoUrl);
    const logoMarkup = data.logo.useOnSheet
      ? logoSvg(effectiveLogo(data), { bg: null, fg: data.guide.ink, accent: data.guide.accent }, "hosted")
      : null;
    return buildHostedHtml(data, photo, logoMarkup);
  };

  return (
    <ReleaseSection title="your press page." hint="one file. players, gigs, contact. yours to put anywhere.">
      <p className="mt-3 max-w-xl leading-relaxed">
        press doesn’t host pages and won’t pretend to. this makes one standalone file — photo inside, spotify,
        youtube and soundcloud players from your own links, gigs, and a contact form that opens the sender’s
        email app. put the file on your own site or any static host, then paste the address back here and it
        travels with your pack.
      </p>
      <ul className="mt-4">
        {listens.length === 0 && (
          <li className="border-b border-[var(--border)] py-3 text-[var(--dim)]">
            no listen links yet. add song or streaming links on sheet and players appear here.
          </li>
        )}
        {listens.map((l) => (
          <li key={l.link} className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] py-3">
            <div className="min-w-0">
              <div>{l.label}</div>
              <div className="truncate text-sm text-[var(--dim)]">{displayLink(l.link)}</div>
            </div>
            <span className="flex-none text-sm text-[var(--accent)]">{l.embed ? "player." : "link only."}</span>
          </li>
        ))}
      </ul>
      {listens.some((l) => !l.embed && /bandcamp\.com/i.test(l.link)) && (
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
          bandcamp: a normal album link can’t become a player on its own — bandcamp’s player needs the album
          id from their share/embed button. paste that embed address as the link and it plays here. until then
          it is an honest link.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const html = await build();
              downloadText(html, `${slugify(data.artist) || "artist"}-press-page.html`, "text/html");
              say("press page sent to downloads (check it arrived). rename it index.html where you host it.");
            } finally {
              setBusy(false);
            }
          }}
          className="border border-[var(--text)] px-5 py-3 disabled:opacity-50"
        >
          {busy ? "making page." : "download press page."}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const html = await build();
              const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
              const opened = window.open(url, "_blank");
              if (!opened) say("preview was blocked here. download the page and open the file instead.");
              setTimeout(() => URL.revokeObjectURL(url), 60000);
            } finally {
              setBusy(false);
            }
          }}
          className="border border-[var(--text)] px-5 py-3 disabled:opacity-50"
        >
          preview page.
        </button>
      </div>
      <ol className="mt-5 max-w-xl list-decimal space-y-2 pl-5 leading-relaxed text-[var(--dim)]">
        <li>download the file above.</li>
        <li>
          put it where pages live: your own website, github pages, netlify drop, or any static host. rename it{" "}
          <span className="text-[var(--text)]">index.html</span> so it opens as the page itself.
        </li>
        <li>paste the live address below. copy it into pitches, bios and the zip from then on.</li>
      </ol>
      <RField
        label="your press page link."
        value={extra.hostedUrl}
        onChange={(v) => setExtra({ hostedUrl: v })}
        placeholder="paste the live address once it is up"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!extra.hostedUrl.trim()}
          onClick={async () => say((await copyText(href(extra.hostedUrl))) ? "press page link copied." : "copy didn’t work here.")}
          className="border border-[var(--text)] px-5 py-3 disabled:opacity-40"
        >
          copy link.
        </button>
        {extra.hostedUrl.trim() ? (
          <a href={href(extra.hostedUrl)} target="_blank" rel="noreferrer" className="border border-[var(--text)] px-5 py-3">
            open it.
          </a>
        ) : (
          <span className="border border-[var(--border)] px-5 py-3 text-[var(--dim)]">open it.</span>
        )}
      </div>
    </ReleaseSection>
  );
}

// ---- gigs ------------------------------------------------------------------

function Gigs({
  data,
  setExtra,
  say,
}: {
  data: SheetData;
  setExtra: (patch: Partial<Extra>) => void;
  say: (msg: string) => void;
}) {
  const gigs = data.extra.gigs;
  const setGig = (i: number, patch: Partial<Gig>) =>
    setExtra({ gigs: gigs.map((g, j) => (j === i ? { ...g, ...patch } : g)) });
  const today = dayKey(new Date());

  return (
    <ReleaseSection title="gigs." hint="dates for your press page and the pack. past dates stay, dimmed.">
      {gigs.length === 0 && <p className="mt-3 text-[var(--dim)]">no gigs yet.</p>}
      {gigs.map((gig, i) => (
        <div key={i} className={`mt-4 border-t border-[var(--border)] pt-2 ${gig.date && gig.date < today ? "opacity-50" : ""}`}>
          <div className="grid gap-x-6 sm:grid-cols-2">
            <RField label={`gig ${i + 1} date.`} type="date" value={gig.date} onChange={(v) => setGig(i, { date: v })} />
            <RField label={`gig ${i + 1} venue.`} value={gig.venue} onChange={(v) => setGig(i, { venue: v })} placeholder="venue" />
            <RField label={`gig ${i + 1} city.`} value={gig.city} onChange={(v) => setGig(i, { city: v })} placeholder="city" />
            <RField label={`gig ${i + 1} tickets link.`} value={gig.link} onChange={(v) => setGig(i, { link: v })} placeholder="ticket link, if any" />
          </div>
          <button
            type="button"
            onClick={() => setExtra({ gigs: gigs.filter((_, j) => j !== i) })}
            className="mt-2 px-1 py-2 text-sm text-[var(--dim)] underline"
          >
            remove gig {i + 1}.
          </button>
        </div>
      ))}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={gigs.length >= 24}
          onClick={() => setExtra({ gigs: [...gigs, { date: "", venue: "", city: "", link: "" }] })}
          className="border border-[var(--text)] px-5 py-3 disabled:opacity-40"
        >
          add a gig.
        </button>
        <button
          type="button"
          disabled={sortedGigs(data).length === 0}
          onClick={async () => {
            const text = sortedGigs(data)
              .map((g) =>
                [g.date ? displayDate(g.date) : "", g.venue.trim(), g.city.trim(), g.link.trim() ? href(g.link) : ""]
                  .filter(Boolean)
                  .join(" · "),
              )
              .join("\n");
            say((await copyText(text)) ? "gig list copied." : "copy didn’t work here.");
          }}
          className="border border-[var(--text)] px-5 py-3 disabled:opacity-40"
        >
          copy gig list.
        </button>
      </div>
    </ReleaseSection>
  );
}

// ---- five-artist cold test -------------------------------------------------

const COLD_TASKS: { id: string; label: string }[] = [
  { id: "sheet", label: "name, photo, one line and about in, without help." },
  { id: "pack", label: "found make my pack and the zip, downloaded it." },
  { id: "logo", label: "made or changed a logo and downloaded svg or png." },
  { id: "pitch", label: "copied a pitch email." },
  { id: "page", label: "downloaded the press page." },
  { id: "stuck", label: "never got stuck for more than a minute." },
];

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function ColdTest({
  data,
  setExtra,
  say,
}: {
  data: SheetData;
  setExtra: (patch: Partial<Extra>) => void;
  say: (msg: string) => void;
}) {
  const testers = data.extra.coldTest.testers;
  const [active, setActive] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useMemo(() => ({ t: 0 }), []);

  useEffect(() => {
    if (active === null) return;
    startedAt.t = Date.now() - elapsed * 1000;
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.t) / 1000)), 500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const setTester = (i: number, patch: Partial<Extra["coldTest"]["testers"][number]>) =>
    setExtra({
      coldTest: { testers: testers.map((t, j) => (j === i ? { ...t, ...patch } : t)) },
    });

  const finished = testers.filter((t) => t.seconds > 0);
  const sorted = [...finished].sort((a, b) => a.seconds - b.seconds);
  const median = sorted.length
    ? sorted.length % 2 === 1
      ? (sorted[Math.floor(sorted.length / 2)]?.seconds ?? 0)
      : Math.round(
          ((sorted[sorted.length / 2 - 1]?.seconds ?? 0) + (sorted[sorted.length / 2]?.seconds ?? 0)) / 2,
        )
    : 0;
  // a pass is the promise at the top: 5+ tasks alone, inside ten minutes.
  const passed = finished.filter((t) => t.done.length >= 5 && t.seconds <= 600).length;

  return (
    <ReleaseSection title="test with five artists." hint="hand them the phone. say nothing. watch.">
      <p className="mt-3 max-w-xl leading-relaxed">
        five artists who have never seen press. one job each: get from a blank sheet to a downloaded pack.
        start the timer, tick what they manage alone, write down where they stall. three of five finishing
        inside ten minutes means it works. anything else is a list of fixes, which is also useful.
      </p>
      {testers.map((tester, i) => (
        <div key={i} className="mt-6 border-t border-[var(--border)] pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg">artist {i + 1}.</h3>
            <span className="text-2xl font-light tabular-nums">
              {active === i ? fmtTime(elapsed) : tester.seconds > 0 ? fmtTime(tester.seconds) : "0:00"}
            </span>
          </div>
          <RField
            label={`artist ${i + 1} name.`}
            value={tester.name}
            onChange={(v) => setTester(i, { name: v })}
            placeholder="who tested it"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {active === i ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setTester(i, { seconds: elapsed });
                    setActive(null);
                    say(`artist ${i + 1} finished in ${fmtTime(elapsed)}.`);
                  }}
                  className="border border-[var(--text)] px-5 py-3"
                >
                  stop. finished.
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActive(null);
                    setElapsed(0);
                  }}
                  className="border border-[var(--text)] px-5 py-3"
                >
                  stop. gave up.
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setElapsed(tester.seconds);
                  setActive(i);
                }}
                className="border border-[var(--text)] px-5 py-3"
              >
                {tester.seconds > 0 ? "keep timing." : "start timer."}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (active !== null && i <= active) {
                  setActive(null);
                  setElapsed(0);
                }
                setExtra({ coldTest: { testers: testers.filter((_, j) => j !== i) } });
              }}
              className="px-3 py-3 text-sm text-[var(--dim)] underline"
            >
              remove artist {i + 1}.
            </button>
          </div>
          <ul className="mt-3">
            {COLD_TASKS.map((task) => {
              const done = tester.done.includes(task.id);
              return (
                <li key={task.id} className="border-b border-[var(--border)]">
                  <label className="flex cursor-pointer items-start gap-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() =>
                        setTester(i, {
                          done: done ? tester.done.filter((d) => d !== task.id) : [...tester.done, task.id],
                        })
                      }
                      className="mt-1 h-5 w-5 flex-none accent-[var(--accent)]"
                    />
                    <span className={done ? "text-[var(--dim)] line-through" : ""}>{task.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="mt-4">
            <label htmlFor={`cold-notes-${i}`} className="text-sm text-[var(--accent)]">
              where they stalled. their words, not yours.
            </label>
            <textarea
              id={`cold-notes-${i}`}
              value={tester.notes}
              rows={2}
              onChange={(e) => setTester(i, { notes: e.target.value })}
              className={`${inputCls} mt-1 leading-relaxed`}
            />
          </div>
        </div>
      ))}
      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={testers.length >= 5}
          onClick={() =>
            setExtra({
              coldTest: { testers: [...testers, { name: "", seconds: 0, notes: "", done: [] }] },
            })
          }
          className="border border-[var(--text)] px-5 py-3 disabled:opacity-40"
        >
          add an artist. ({testers.length} of 5)
        </button>
        <button
          type="button"
          disabled={finished.length === 0}
          onClick={async () => {
            const lines = testers.map((t, i) =>
              [
                `artist ${i + 1}${t.name.trim() ? ` (${t.name.trim()})` : ""}: ${t.seconds > 0 ? fmtTime(t.seconds) : "not finished"}, ${t.done.length} of ${COLD_TASKS.length} tasks alone.`,
                t.notes.trim() ? `  stalled: ${t.notes.trim()}` : "",
              ]
                .filter(Boolean)
                .join("\n"),
            );
            const text = `press cold test.\n${lines.join("\n")}\nmedian ${fmtTime(median)}. ${passed} of ${finished.length} did 5+ tasks alone inside ten minutes.`;
            say((await copyText(text)) ? "cold test summary copied." : "copy didn’t work here.");
          }}
          className="border border-[var(--text)] px-5 py-3 disabled:opacity-40"
        >
          copy summary.
        </button>
      </div>
      {finished.length > 0 && (
        <p className="mt-4 text-lg" role="status">
          {finished.length} finished. median {fmtTime(median)}. {passed} did 5+ tasks alone inside ten minutes.
          {finished.length >= 5
            ? passed >= 3
              ? " that is a pass. ship it."
              : " not a pass yet. fix the stalls above first."
            : ` ${5 - finished.length} more to go.`}
        </p>
      )}
    </ReleaseSection>
  );
}

// ---- name / trademark checklist --------------------------------------------

const NAME_CHECKS: { id: string; label: string }[] = [
  { id: "ukipo", label: "ukipo trade mark search for the name, in music and clothing classes." },
  { id: "euipo-uspto", label: "euipo and uspto searches if you tour or sell there." },
  { id: "streaming", label: "spotify, apple music and bandcamp: another artist with the same name?" },
  { id: "socials", label: "instagram, tiktok, youtube and x handles free, or close enough?" },
  { id: "domain", label: "domain free at a price you would actually pay?" },
  { id: "web", label: "plain web search, name in quotes: who already owns the first page?" },
  { id: "logo", label: "logo checked against marks in the same classes, not just the name." },
  { id: "advice", label: "before merch or registration: a trade mark attorney, one hour, money well spent." },
];

function NameCheck({
  data,
  setExtra,
}: {
  data: SheetData;
  setExtra: (patch: Partial<Extra>) => void;
}) {
  const done = data.extra.nameCheck;
  return (
    <ReleaseSection title="name check." hint="a checklist, not a clearance.">
      <p className="mt-3 max-w-xl leading-relaxed">
        press can’t clear a name and won’t claim to. a generic word is hard to own; a distinctive name plus
        your logo is a stronger mark. work through this before printing merch or paying to register anything.
        this is a prompt list, not legal advice.
      </p>
      <ul className="mt-3">
        {NAME_CHECKS.map((item) => {
          const checked = done.includes(item.id);
          return (
            <li key={item.id} className="border-b border-[var(--border)]">
              <label className="flex cursor-pointer items-start gap-3 py-3">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setExtra({ nameCheck: checked ? done.filter((d) => d !== item.id) : [...done, item.id] })
                  }
                  className="mt-1 h-5 w-5 flex-none accent-[var(--accent)]"
                />
                <span className={checked ? "text-[var(--dim)] line-through" : ""}>{item.label}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm text-[var(--dim)]">
        {done.filter((d) => NAME_CHECKS.some((c) => c.id === d)).length} of {NAME_CHECKS.length} checked.
      </p>
    </ReleaseSection>
  );
}
