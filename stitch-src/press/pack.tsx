// pack. — the whole thing, one zip. built on the device from the sheet:
// press sheets, press page, logo files, look guide, release details, pitches, bios,
// photo crops and saved templates. blanks are listed as missing in the
// readme, never filled in for you.

import { useEffect, useRef, useState } from "react";
import {
  VERSIONS,
  addMissing,
  buildPitch,
  buildSheetHtml,
  csvText,
  displayDate,
  exportOutcomeMessage,
  fileBase,
  fontStack,
  href,
  instagramUrl,
  metadataRows,
  photoDataUrl,
  releaseMeta,
  safeColour,
  shareOrDownloadBlob,
  sheetCrazy,
  slugify,
  words,
  type SheetData,
} from "./press";
import { blobEntry, makeZip, textEntry, type ZipEntry } from "./zip";
import { effectiveLogo, logoColourway, logoSvg, type LogoSettings as LogoSettingsLike } from "./logo-core";
import { logoSvgForDownload, svgToPngBlob } from "./logo";
import { guideHtml } from "./guide";
import { drawTemplate } from "./templates";
import { buildHostedHtml, releaseCountdown, sortedGigs } from "./release";

const CROPS: { id: string; w: number; h: number; note: string }[] = [
  { id: "cover", w: 3000, h: 3000, note: "distributor cover. distributors want 3000 × 3000 from the original artwork." },
  { id: "profile", w: 1080, h: 1080, note: "profile picture, circle-safe subject." },
  { id: "feed", w: 1080, h: 1350, note: "feed post portrait." },
  { id: "story", w: 1080, h: 1920, note: "story / reel cover." },
  { id: "banner", w: 2560, h: 1440, note: "channel banner, safe area in the middle." },
];

async function loadPhoto(
  photoUrl: string | null,
): Promise<{ img: HTMLImageElement; url: string } | null> {
  if (!photoUrl) return null;
  try {
    const blob = await (await fetch(photoUrl)).blob();
    const url = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    return { img, url };
  } catch {
    return null;
  }
}

function canvasJpeg(canvas: HTMLCanvasElement, quality = 0.9): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), "image/jpeg", quality);
    } catch {
      resolve(null);
    }
  });
}

/** centre crop at the target shape, never upscaled past the photo itself. */
async function cropEntry(
  img: HTMLImageElement,
  name: string,
  targetW: number,
  targetH: number,
  bw: boolean,
): Promise<{ entry: ZipEntry; w: number; h: number } | null> {
  const scale = Math.min(1, img.naturalWidth / targetW, img.naturalHeight / targetH);
  const w = Math.max(2, Math.round(targetW * scale));
  const h = Math.max(2, Math.round(targetH * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const srcScale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * srcScale;
  const dh = img.naturalHeight * srcScale;
  if (bw) ctx.filter = "grayscale(1) contrast(1.05)";
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  const blob = await canvasJpeg(canvas);
  if (!blob) return null;
  return { entry: await blobEntry(name, blob), w, h };
}

const CORE_DETAILS = ["genre", "language", "explicit", "isrc", "upc", "distributor"];
function blankCoreDetails(data: SheetData): string[] {
  return metadataRows(data)
    .filter(([k, v]) => CORE_DETAILS.includes(k) && !v)
    .map(([k]) => k);
}

export async function buildPackZip(
  data: SheetData,
  photoUrl: string | null,
  onStep?: (step: string) => void,
): Promise<{ blob: Blob; filename: string; included: string[]; missing: string[] }> {
  const artist = slugify(data.artist) || "artist";
  const base = fileBase(data);
  const entries: ZipEntry[] = [];
  const included: string[] = ["readme.txt, with what is inside and what is missing"];
  // the readme lists the same missing things the pack screen showed.
  const missing: string[] = [...packMissing(data, photoUrl)];
  const noteMissing = (m: string) => addMissing(missing, m);
  const add = (entry: ZipEntry, label: string) => {
    entries.push(entry);
    included.push(label);
  };

  onStep?.("press sheets.");
  const photo = await photoDataUrl(photoUrl);
  const cz = sheetCrazy(data);
  const sheetLogo = data.logo.useOnSheet
    ? logoSvg(
        effectiveLogo(data),
        { bg: null, fg: cz ? cz.ink : data.guide.ink, accent: cz ? cz.accent : data.guide.accent },
        "sheet",
      )
    : null;
  for (const v of VERSIONS) {
    add(
      textEntry(
        `press-sheet/${artist}-press-sheet-${v.id}.html`,
        buildSheetHtml(data, v.id, photo, sheetLogo),
      ),
      `press sheet, ${v.id} (print file)`,
    );
  }
  if (!photoUrl) noteMissing("press photo — add one at the top of sheet and it embeds everywhere.");
  else if (!photo) noteMissing("press photo could not be read, so sheets have no photo embedded.");

  onStep?.("press page.");
  const hostedLogo = data.logo.useOnSheet
    ? logoSvg(effectiveLogo(data), { bg: null, fg: data.guide.ink, accent: data.guide.accent }, "hosted")
    : null;
  add(textEntry("press-page/index.html", buildHostedHtml(data, photo, hostedLogo)), "press page (index.html, ready to upload)");
  if (!data.extra.hostedUrl.trim())
    noteMissing("press page link — upload press-page/index.html somewhere, paste the address in release.");

  onStep?.("logo files.");
  if (data.logo.useInPrep) {
    const settings = effectiveLogo(data);
    for (const kind of ["guide", "transparent", "black", "white"] as const) {
      const suffix = kind === "guide" ? "" : `-${kind}`;
      add(
        textEntry(`logo/${artist}-logo-${settings.layout}${suffix}.svg`, await logoSvgForDownload(settings, logoColourway(settings, kind))),
        `logo svg, ${kind}`,
      );
    }
    const iconSettings = { ...settings, layout: "icon" as const };
    const pngs: [string, LogoSettingsLike, "transparent" | "guide", number, boolean, string][] = [
      [`logo/${artist}-logo-transparent-2400.png`, settings, "transparent", 2400, false, "logo png, transparent, 2400 wide"],
      [`logo/${artist}-logo-profile-1080.png`, iconSettings, "guide", 1080, true, "logo profile picture, 1080 × 1080"],
      [`logo/${artist}-logo-favicon-64.png`, iconSettings, "guide", 64, true, "favicon, 64 × 64"],
      [`logo/${artist}-logo-touch-icon-180.png`, iconSettings, "guide", 180, true, "touch icon, 180 × 180"],
    ];
    for (const [name, s2, kind, width, square, label] of pngs) {
      try {
        add(await blobEntry(name, await svgToPngBlob(s2, logoColourway(s2, kind), width, square)), label);
      } catch {
        noteMissing(`logo png (${label}) — it would not render here. download it from look, below.`);
      }
    }
  } else {
    noteMissing("logo files — turn on “in your pack” in look, below.");
  }

  onStep?.("guide, metadata, words.");
  add(textEntry(`guide/${artist}-style-guide.html`, guideHtml(data)), "look guide (print file)");
  const g = data.guide;
  add(
    textEntry(
      `guide/${artist}-style-tokens.css`,
      `:root {\n  --paper: ${safeColour(g.paper, "#e8e2d8")};\n  --ink: ${safeColour(g.ink, "#231a15")};\n  --accent: ${safeColour(g.accent, "#8a5240")};\n  --font: ${fontStack(g)};\n  --margin: ${g.margin}%;\n  --radius: 0;\n}\n`,
    ),
    "style tokens, css",
  );
  add(
    textEntry(
      `guide/${artist}-style-tokens.json`,
      JSON.stringify(
        {
          artist: data.artist.trim(),
          colours: { paper: g.paper, ink: g.ink, accent: g.accent },
          type: { family: g.font, source: g.fontSource },
          rules: { lowercase: g.lowercase, fullStops: g.fullStops, marginPercent: g.margin, squareCorners: true },
          imagery: g.imagery,
          voice: { do: g.voiceDo, dont: g.voiceDont },
          writing: data.writing,
        },
        null,
        2,
      ),
    ),
    "style tokens, json",
  );

  add(
    textEntry(`release/${base}_metadata.csv`, csvText(metadataRows(data))),
    "release details for distributors, csv",
  );
  const blankMeta = blankCoreDetails(data);
  if (blankMeta.length)
    noteMissing(`release details left blank: ${blankMeta.join(", ")} — in pack and release.`);
  add(
    textEntry(
      `release/${base}_credits.txt`,
      [data.credits.trim(), data.photoCredit.trim() ? `photo: ${data.photoCredit.trim()}` : ""].filter(Boolean).join("\n") ||
        "[credits. who did what, typed once.]",
    ),
    "credits",
  );
  if (!data.credits.trim()) noteMissing("credits — type who did what, once, in more details on sheet.");

  for (const v of VERSIONS) {
    add(textEntry(`pitches/${artist}-pitch-${v.id}.txt`, buildPitch(data, v.id)), `pitch email, ${v.id}`);
  }

  const bios = [
    ["one line.", data.oneLine.trim()],
    [`short bio. (${words(data.bioShort)} words)`, data.bioShort.trim()],
    [`long bio. (${words(data.bioLong)} words)`, data.bioLong.trim()],
  ]
    .filter(([, t]) => t)
    .map(([label, t]) => `${label}\n${t}`)
    .join("\n\n");
  add(textEntry(`words/${artist}-bios.txt`, bios || "[bios. write them on sheet.]"), "bios, every length you have written");
  if (!data.bioShort.trim() && !data.bioLong.trim()) noteMissing("bio — about, step 4 on sheet.");

  const links = [
    data.release.link.trim() ? `release: ${href(data.release.link)}` : "",
    data.extra.presave.trim() ? `pre-save: ${href(data.extra.presave)}` : "",
    data.extra.hostedUrl.trim() ? `press page: ${href(data.extra.hostedUrl)}` : "",
    ...data.songs.filter((s) => s.title.trim() && s.link.trim()).map((s) => `${s.title.trim()}: ${href(s.link)}`),
    data.socials.instagram.trim() ? `instagram: ${instagramUrl(data.socials.instagram)}` : "",
    data.socials.youtube.trim() ? `youtube: ${href(data.socials.youtube)}` : "",
    data.socials.spotify.trim() ? `spotify: ${href(data.socials.spotify)}` : "",
    data.socials.bandcamp.trim() ? `bandcamp: ${href(data.socials.bandcamp)}` : "",
    data.socials.website.trim() ? `web: ${href(data.socials.website)}` : "",
    data.contact.email.trim() ? `contact: ${data.contact.email.trim()}` : "",
    data.contact.booking.trim() ? `booking: ${data.contact.booking.trim()}` : "",
  ].filter(Boolean);
  add(textEntry(`words/${artist}-links.txt`, links.join("\n") || "[links. add them on sheet.]"), "links, all of them");

  const gigs = sortedGigs(data);
  const releaseText = [
    data.artist.trim(),
    data.release.title.trim() ? `“${data.release.title.trim()}”` : "",
    releaseMeta(data),
    releaseCountdown(data)
      ? `countdown when this pack was made (${displayDate(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(new Date().getDate()).padStart(2, "0")}`)}): ${releaseCountdown(data)}`
      : "",
    data.extra.presave.trim() ? `pre-save: ${href(data.extra.presave)}` : "",
    data.release.link.trim() ? `listen: ${href(data.release.link)}` : "",
    "",
    ...(gigs.length
      ? [
          "gigs.",
          ...gigs.map((gig) =>
            [gig.date ? displayDate(gig.date) : "", gig.venue.trim(), gig.city.trim(), gig.link.trim() ? href(gig.link) : ""]
              .filter(Boolean)
              .join(" · "),
          ),
        ]
      : []),
  ]
    .filter((l, i, arr) => l || (i > 0 && arr[i - 1]))
    .join("\n");
  add(textEntry(`release/${base}_release.txt`, releaseText), "release details and gigs");

  onStep?.("photo crops.");
  const loaded = await loadPhoto(photoUrl);
  const img = loaded?.img ?? null;
  if (img) {
    for (const crop of CROPS) {
      const made = await cropEntry(img, `images/${base}_${crop.id}.jpg`, crop.w, crop.h, data.photoBw);
      if (made) {
        add(made.entry, `${crop.id} crop, ${made.w} × ${made.h}${made.w < crop.w ? ` (photo is smaller than ${crop.w} × ${crop.h}; not upscaled)` : ""}`);
        if (crop.id === "cover" && made.w < crop.w)
          noteMissing("cover at 3000 × 3000 — the stored photo is smaller. use the original artwork file for distributors.");
      }
    }
    const pressPhoto = await cropEntry(img, `images/${artist}_press-photo.jpg`, img.naturalWidth, img.naturalHeight, data.photoBw);
    if (pressPhoto) add(pressPhoto.entry, `press photo, ${pressPhoto.w} × ${pressPhoto.h}`);
  } else if (photoUrl) {
    noteMissing("photo crops — the photo could not be read on this device.");
  }

  onStep?.("templates.");
  if (data.templates.length) {
    for (const t of data.templates.slice(0, 12)) {
      try {
        const canvas = document.createElement("canvas");
        drawTemplate(canvas, t, data, img, 1080 / 1240);
        const blob = await canvasJpeg(canvas, 0.92);
        if (blob) {
          add(
            await blobEntry(`templates/${slugify(t.name) || "template"}-${t.layout}.jpg`, blob),
            `saved template: ${t.name} (${t.layout}, preview size — download full size in pack)`,
          );
        } else {
          noteMissing(`saved template “${t.name}” — it would not render here. download it in pack.`);
        }
      } catch {
        noteMissing(`saved template “${t.name}” — it would not render here. download it in pack.`);
      }
    }
    if (data.templates.length > 12)
      noteMissing(`${data.templates.length - 12} saved templates beyond the first 12 — download those in pack.`);
  } else {
    noteMissing("saved templates — pick from the starting points in pack and save the ones you like.");
  }

  if (loaded) URL.revokeObjectURL(loaded.url);

  const readme = [
    `${data.artist.trim() || "artist"} — press pack.`,
    "",
    "inside:",
    ...included.map((i) => `- ${i}`),
    "",
    ...(missing.length ? ["still missing or blank (nothing invented):", ...missing.map((m) => `- ${m}`), ""] : []),
    "press-page/index.html is your press page. upload that one file to your",
    "own site or any static host, keep the name index.html, then paste the live",
    "address back into press, in release, so it travels with the next pack.",
    "",
    "press-sheet files print to one a4 page: open, print, or save as pdf.",
    "photo crops are centre crops — check them in pack and re-crop by hand if",
    "the subject sits off-centre. cover artwork for distributors must be",
    "3000 × 3000 from the original; press never upscales and pretends.",
    "",
    "name check: press cannot clear a name or logo. before merch or",
    "registration, search ukipo / euipo / uspto and take advice. the checklist",
    "is in release.",
  ].join("\n");
  entries.unshift(textEntry("readme.txt", readme));

  onStep?.("zipping.");
  return { blob: makeZip(entries), filename: `${base}_press-pack.zip`, included, missing };
}

/** what the zip will say is missing, worked out before downloading. */
export function packMissing(data: SheetData, photoUrl: string | null): string[] {
  const missing: string[] = [];
  if (!data.artist.trim()) missing.push("your name — step 1 on sheet.");
  if (!photoUrl) missing.push("press photo — add one at the top of sheet and it embeds everywhere.");
  if (!data.oneLine.trim()) missing.push("one line — step 3 on sheet.");
  if (!data.bioShort.trim() && !data.bioLong.trim()) missing.push("bio — about, step 4 on sheet.");
  if (!data.release.title.trim()) missing.push("release title — set it in release.");
  if (!data.release.date.trim()) missing.push("release date — set it in release.");
  if (!data.credits.trim()) missing.push("credits — type who did what, once, in more details on sheet.");
  if (!data.contact.email.trim()) missing.push("contact email — in more details on sheet.");
  if (!data.logo.useInPrep) missing.push("logo files — turn on “in your pack” in look, below.");
  const blankMeta = blankCoreDetails(data);
  if (blankMeta.length)
    missing.push(`release details left blank: ${blankMeta.join(", ")} — in pack and release.`);
  if (!data.extra.hostedUrl.trim())
    missing.push("press page link — upload press-page/index.html somewhere, paste the address in release.");
  if (!data.templates.length)
    missing.push("saved templates — pick from the starting points in pack and save the ones you like.");
  return missing;
}

type BuiltPack = {
  blob: Blob;
  filename: string;
  included: string[];
  missing: string[];
  key: string;
};

export function ZipPack({
  data,
  photoUrl,
  say,
}: {
  data: SheetData;
  photoUrl: string | null;
  say: (msg: string) => void;
}) {
  const [busy, setBusy] = useState("");
  const [ready, setReady] = useState<BuiltPack | null>(null);
  const [result, setResult] = useState<{ included: string[]; missing: string[] } | null>(null);
  const [visible, setVisible] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const missing = packMissing(data, photoUrl);
  // the zip is built before the tap, while this section is on screen,
  // so share/download fires straight off the tap (ios drops the share
  // sheet if a long build happens after it). any edit invalidates it.
  const key = `${photoUrl ?? ""}\n${JSON.stringify(data)}`;
  const current = ready && ready.key === key ? ready : null;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => setVisible(entries.some((e) => e.isIntersecting)),
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || current) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setBusy("making your pack.");
      buildPackZip(data, photoUrl, (step) => {
        if (!cancelled) setBusy(`making your pack. ${step}`);
      })
        .then((pack) => {
          if (!cancelled) setReady({ ...pack, key });
        })
        .catch(() => {
          if (!cancelled) say("the zip didn’t build here. try again, or download the pieces below.");
        })
        .finally(() => {
          if (!cancelled) setBusy("");
        });
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // key covers data + photo; data/photoUrl themselves are read inside.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, key]);

  const send = async () => {
    if (!current) {
      // not prebuilt yet (just edited): build now, then ask for the
      // second tap so the share sheet gets a fresh tap to open from.
      setBusy("making your pack.");
      try {
        const pack = await buildPackZip(data, photoUrl, setBusy);
        setReady({ ...pack, key });
        say("pack ready. tap share / download again to send it.");
      } catch {
        say("the zip didn’t build here. try again, or download the pieces below.");
      } finally {
        setBusy("");
      }
      return;
    }
    const outcome = await shareOrDownloadBlob(current.blob, current.filename, "press pack.");
    if (outcome === "shared" || outcome === "download-started") {
      setResult({ included: current.included, missing: current.missing });
    }
    say(exportOutcomeMessage(outcome, `pack (${current.filename})`));
  };

  return (
    <div id="pack-download" className="scroll-mt-4" ref={wrapRef}>
      <p className="mt-2 max-w-xl leading-relaxed">
        press sheets, press page, logo files, look guide, release details, credits, pitch emails,
        bios, links, photo crops and your saved templates. built here on your device. blanks are
        listed, never filled in for you.
      </p>

      <p className="mt-4 text-lg" role="status">
        {missing.length > 0
          ? `${missing.length} ${missing.length === 1 ? "thing" : "things"} missing. listed under the button.`
          : "nothing missing. ready to download."}
      </p>

      <button
        type="button"
        disabled={Boolean(busy)}
        onClick={() => void send()}
        className="mt-4 w-full bg-[var(--accent)] py-4 text-xl text-[var(--on-accent)] disabled:opacity-50"
      >
        {busy ? busy : current ? "share / download your pack. zip." : "make your pack. zip."}
      </button>
      {current && !busy && (
        <p className="mt-2 text-sm text-[var(--dim)]" role="status">
          pack built and ready. share saves it to files on iphone; download may not land inside
          some apps, so check it arrived.
        </p>
      )}
      {missing.length > 0 && (
        <div className="mt-4" role="status">
          <ul className="list-disc space-y-1 pl-5 text-[var(--dim)]">
            {missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-[var(--dim)]">
            you can download now and fill these in later. the zip lists them in its readme.
          </p>
        </div>
      )}
      {result && (
        <p className="mt-3" role="status">
          {result.included.length} files in the zip.
          {result.missing.length
            ? ` ${result.missing.length} things still missing, listed in the readme.`
            : " nothing missing."}
        </p>
      )}
    </div>
  );
}
