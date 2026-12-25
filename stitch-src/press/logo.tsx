// logo. — a decent logo generator. the core is parametric vector: type and
// original geometric shapes, free, no account, no api cost. ai icon ideas
// are optional, clearly labelled, and never the final logo.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { bytesToBase64 } from "@hatch/space-sdk/client";
import {
  ERA_STYLES,
  copyText,
  displayDate,
  downloadBlob,
  downloadText,
  embeddedGoogleFontCss,
  fetchWithTimeout,
  slugify,
  type SheetData,
} from "./press";
import {
  sanitizeLogoSettings,
  LOGO_GOOGLE_FONTS,
  LOGO_ICONS,
  LOGO_ICON_IDS,
  LOGO_LAYOUTS,
  LOGO_IMAGE_MASKS,
  LOGO_IMAGE_TREATMENTS,
  LOGO_LOCKS,
  LOGO_SHAPES,
  LOGO_STYLES,
  LOGO_TREATMENTS,
  LOGO_SYSTEM_FONTS,
  LOGO_FONT_MARK_MODES,
  LOGO_TEMPLATES,
  SUGGESTED_FONTS,
  fontMarkLetters,
  hasFontMark,
  logoGoogleFontsUrl,
  applyLogoStyle,
  effectiveLogo,
  hasLogoImage,
  iconSvg,
  logoColourway,
  logoGoogleFontUrl,
  logoSvg,
  logoSvgSize,
  randomLogo,
  type LogoColourway,
  type LogoSettings,
} from "./logo-core";
import { StyleSelect } from "./style";
import {
  analyzeImage,
  paletteRoles,
  prepareStoredImage,
  type LogoImage,
} from "./logo-image";

const customFontsLoaded = new Set<string>();

/** register an uploaded font file with the page, once per family. */
export function registerCustomFont(settings: LogoSettings) {
  const cf = settings.customFont;
  if (!cf.src || !cf.family || customFontsLoaded.has(cf.family)) return;
  customFontsLoaded.add(cf.family);
  try {
    const face = new FontFace(cf.family, `url(${cf.src})`);
    void face
      .load()
      .then((loaded) => (document.fonts as unknown as { add(f: FontFace): void }).add(loaded))
      .catch(() => customFontsLoaded.delete(cf.family));
  } catch {
    customFontsLoaded.delete(cf.family);
  }
}

export function ensureGoogleFont(family: string) {
  if (!family) return;
  const id = `logo-font-${family.replace(/[^a-z0-9]+/gi, "-")}`;
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = logoGoogleFontUrl(family);
  document.head.appendChild(link);
}

export function LogoMark({
  settings,
  colourway,
  className,
  editor = false,
}: {
  settings: LogoSettings;
  colourway: LogoColourway;
  className?: string;
  /** editor previews carry drag targets; downloads never do. */
  editor?: boolean;
}) {
  const rawId = useId().replace(/[^a-z0-9]/gi, "");
  const fontKey = `${settings.fontSource}:${settings.font}|${settings.pairFontSource}:${settings.pairFont}|${settings.customFont.family}`;
  useEffect(() => {
    if (settings.fontSource === "google") ensureGoogleFont(settings.font);
    if (settings.pairFont && settings.pairFontSource === "google") ensureGoogleFont(settings.pairFont);
    registerCustomFont(settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontKey]);
  const svg = logoSvg(settings, colourway, rawId, editor);
  return (
    <div
      className={className}
      role="img"
      aria-label={`${settings.name} logo`}
      dangerouslySetInnerHTML={{ __html: svg.replace("<svg ", '<svg style="width:100%;height:auto;display:block;" ') }}
    />
  );
}

// ---- downloads: svg with the google font embedded where possible, so the
// file looks right on a machine without the font. text stays live/editable.

const embeddedFontCss = embeddedGoogleFontCss;

export async function logoSvgForDownload(
  rawSettings: LogoSettings,
  colourway: LogoColourway,
): Promise<string> {
  const settings = sanitizeLogoSettings(rawSettings);
  const svg = logoSvg(settings, colourway, "download");
  const parts: string[] = [];
  if (settings.fontSource === "google") {
    const css = await embeddedFontCss(settings.font);
    if (css) parts.push(css);
  } else if (settings.fontSource === "upload" && settings.customFont.src && settings.customFont.family) {
    parts.push(
      `@font-face{font-family:"${settings.customFont.family}";src:url(${settings.customFont.src});}`,
    );
  }
  if (settings.pairFont && settings.pairFontSource === "google" && settings.pairFont !== settings.font) {
    const css = await embeddedFontCss(settings.pairFont);
    if (css) parts.push(css);
  }
  if (!parts.length) return svg;
  return svg.replace(/(<svg[^>]*>)/, `$1<style>${parts.join("\n")}</style>`);
}

export async function svgToPngBlob(
  settings: LogoSettings,
  colourway: LogoColourway,
  targetWidth: number,
  square = false,
): Promise<Blob> {
  const svg = await logoSvgForDownload(settings, colourway);
  const { w, h } = logoSvgSize(svg);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const canvas = document.createElement("canvas");
    if (square) {
      canvas.width = targetWidth;
      canvas.height = targetWidth;
    } else {
      canvas.width = targetWidth;
      canvas.height = Math.round((targetWidth * h) / w);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    if (square && colourway.bg) {
      ctx.fillStyle = colourway.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    const scale = Math.min(canvas.width / w, canvas.height / h);
    const dw = w * scale;
    const dh = h * scale;
    ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no png"))), "image/png"),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---- the generator -----------------------------------------------------------

type LogoData = SheetData["logo"];
type Selected =
  | { kind: "letter"; index: number }
  | { kind: "tagline" | "words" | "icon" | "motif" }
  | null;

const clampNum = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round2 = (v: number) => Math.round(v * 100) / 100;

export function LogoGenerator({
  data,
  update,
  say,
  photoUrl = null,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  say: (msg: string) => void;
  photoUrl?: string | null;
}) {
  // local override is the live truth while dragging / sliding; it commits
  // to the sheet (autosaved by the parent) and feeds undo/redo.
  const [override, setOverride] = useState<LogoData | null>(null);
  const logo: LogoData = override ?? data.logo;
  // the last logo this component sent to the sheet. if the sheet's logo
  // changes some other way (inspiration colours, brand kit, another
  // section), the stale override must not hide it or overwrite it.
  const lastSent = useRef<string | null>(null);
  const sendLogo = (next: LogoData) => {
    lastSent.current = JSON.stringify(next);
    update({ logo: next });
  };
  useEffect(() => {
    const incoming = JSON.stringify(data.logo);
    if (lastSent.current !== null && incoming !== lastSent.current) {
      lastSent.current = incoming;
      setOverride(null);
    }
  }, [data.logo]);
  const settings = effectiveLogo(data, logo);
  const [busy, setBusy] = useState("");
  const [selected, setSelected] = useState<Selected>(null);
  const [past, setPast] = useState<LogoData[]>([]);
  const [future, setFuture] = useState<LogoData[]>([]);
  const [surprises, setSurprises] = useState<LogoSettings[]>([]);
  const [imageVariants, setImageVariants] = useState<LogoSettings[]>([]);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageNote, setImageNote] = useState("");
  const imageFileRef = useRef<HTMLInputElement>(null);
  const fontFileRef = useRef<HTMLInputElement>(null);
  const [fontFilter, setFontFilter] = useState("all");
  const [fontNote, setFontNote] = useState("");
  const tracedKey = useRef("");
  const base = slugify(settings.name) || "artist";
  const previewRef = useRef<HTMLDivElement>(null);
  const lastCommit = useRef<{ key: string; at: number }>({ key: "", at: 0 });

  const commit = (next: LogoData, coalesceKey = "") => {
    const now = Date.now();
    const coalesce =
      coalesceKey && lastCommit.current.key === coalesceKey && now - lastCommit.current.at < 900;
    if (!coalesce) {
      setPast((p) => [...p.slice(-59), logo]);
      setFuture([]);
    }
    lastCommit.current = { key: coalesceKey, at: now };
    setOverride(next);
    sendLogo(next);
  };
  const set = (patch: Partial<LogoSettings>) =>
    commit({ ...logo, ...patch }, Object.keys(patch).sort().join(","));
  const setRaw = (patch: Partial<LogoData>) =>
    commit({ ...logo, ...patch }, Object.keys(patch).sort().join(","));

  const undo = () => {
    const prev = past[past.length - 1];
    if (!prev) return;
    setPast(past.slice(0, -1));
    setFuture((f) => [logo, ...f].slice(0, 60));
    setOverride(prev);
    sendLogo(prev);
    say("undone.");
  };
  const redo = () => {
    const next = future[0];
    if (!next) return;
    setFuture(future.slice(1));
    setPast((p) => [...p.slice(-59), logo]);
    setOverride(next);
    sendLogo(next);
    say("redone.");
  };

  const snapVal = (v: number, step: number) => (logo.snap ? Math.round(v / step) * step : v);

  const letterAt = (from: LogoData, i: number) =>
    from.letters[i] ?? { dx: 0, dy: 0, rot: 0, scale: 1, colour: "" };
  const withLetter = (from: LogoData, i: number, patch: Partial<LogoData["letters"][number]>): LogoData => {
    const letters = [...from.letters];
    while (letters.length <= i) letters.push({ dx: 0, dy: 0, rot: 0, scale: 1, colour: "" });
    letters[i] = { ...letterAt(from, i), ...patch };
    return { ...from, letters: letters.slice(0, 48) };
  };
  const withElement = (
    from: LogoData,
    kind: "tagline" | "words" | "icon" | "motif",
    patch: Partial<LogoData["elements"]["tagline"]>,
  ): LogoData => ({
    ...from,
    elements: { ...from.elements, [kind]: { ...from.elements[kind], ...patch } },
  });

  // ---- pull by hand: drag, pinch, handles -----------------------------------
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{
    target: Selected;
    startX: number;
    startY: number;
    orig: LogoData;
    moved: boolean;
  } | null>(null);
  const pinch = useRef<{ dist: number; angle: number; orig: LogoData; target: Selected } | null>(null);
  const handleDrag = useRef<{
    mode: "curve" | "width" | "height" | "skew" | "corner";
    startX: number;
    startY: number;
    orig: LogoData;
    centreX: number;
    centreY: number;
    startDist: number;
    startAngle: number;
  } | null>(null);

  const viewScale = () => {
    const svg = previewRef.current?.querySelector("svg");
    if (!svg) return 1;
    const rect = svg.getBoundingClientRect();
    const vb = logoSvgSize(logoSvg(settings, logoColourway(settings, "guide"), "measure"));
    return rect.width ? vb.w / rect.width : 1;
  };

  const applyDragDelta = (orig: LogoData, target: Selected, dx: number, dy: number): LogoData => {
    if (!target) return orig;
    if (target.kind === "letter") {
      const l = letterAt(orig, target.index);
      return withLetter(orig, target.index, {
        dx: clampNum(snapVal(l.dx + dx, 10), -600, 600),
        dy: clampNum(snapVal(l.dy + dy, 10), -600, 600),
      });
    }
    const el = orig.elements[target.kind];
    return withElement(orig, target.kind, {
      dx: clampNum(snapVal(el.dx + dx, 10), -800, 800),
      dy: clampNum(snapVal(el.dy + dy, 10), -800, 800),
    });
  };

  const applyScaleRotate = (
    orig: LogoData,
    target: Selected,
    scaleFactor: number,
    rotDelta: number,
  ): LogoData => {
    const rot = (v: number) => clampNum(snapVal(v + rotDelta, 5), -180, 180);
    const scale = (v: number) => clampNum(snapVal(v * scaleFactor, 0.05), 0.2, 4);
    if (!target) {
      // pinch with nothing picked: turn and stretch the whole name.
      return {
        ...orig,
        rotation: clampNum(snapVal(orig.rotation + rotDelta, 5), -60, 60),
        letterWidth: clampNum(Math.round(orig.letterWidth * scaleFactor), 40, 220),
        letterHeight: clampNum(Math.round(orig.letterHeight * scaleFactor), 40, 220),
      };
    }
    if (target.kind === "letter") {
      const l = letterAt(orig, target.index);
      return withLetter(orig, target.index, { rot: rot(l.rot), scale: round2(scale(l.scale)) });
    }
    const el = orig.elements[target.kind];
    return withElement(orig, target.kind, { rot: rot(el.rot), scale: round2(scale(el.scale)) });
  };

  const onPreviewPointerDown = (e: React.PointerEvent) => {
    const el = (e.target as Element).closest?.("[data-drag]") as Element | null;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      if (a && b) {
        pinch.current = {
          dist: Math.hypot(a.x - b.x, a.y - b.y),
          angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
          orig: logo,
          target: selected,
        };
        drag.current = null;
      }
      return;
    }
    if (!el) return;
    const kind = el.getAttribute("data-drag") ?? "";
    const target: Selected = kind.startsWith("letter:")
      ? { kind: "letter", index: Number(kind.slice(7)) }
      : kind === "tagline" || kind === "words" || kind === "icon" || kind === "motif"
        ? { kind }
        : null;
    if (!target) return;
    setSelected(target);
    if (logo.readable) say("readable is on, so letters stay put. turn readable off to pull them about.");
    drag.current = { target, startX: e.clientX, startY: e.clientY, orig: logo, moved: false };
  };

  const onPreviewPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      setOverride(
        applyScaleRotate(
          pinch.current.orig,
          pinch.current.target,
          pinch.current.dist ? dist / pinch.current.dist : 1,
          angle - pinch.current.angle,
        ),
      );
      return;
    }
    const d = drag.current;
    if (!d) return;
    const scale = viewScale();
    const dx = (e.clientX - d.startX) * scale;
    const dy = (e.clientY - d.startY) * scale;
    if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true;
    setOverride(applyDragDelta(d.orig, d.target, dx, dy));
  };

  const endPointer = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pinch.current && pointers.current.size < 2) {
      const orig = pinch.current.orig;
      pinch.current = null;
      if (override && override !== orig) {
        setPast((p) => [...p.slice(-59), orig]);
        setFuture([]);
        sendLogo(override);
        say("pinched. sliders below show the new numbers.");
      }
      return;
    }
    const d = drag.current;
    drag.current = null;
    if (d?.moved && override) {
      setPast((p) => [...p.slice(-59), d.orig]);
      setFuture([]);
      sendLogo(override);
      say("moved. sliders below show the new numbers. undo is above the preview.");
    }
  };

  const startHandle = (mode: NonNullable<typeof handleDrag.current>["mode"]) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const rect = previewRef.current?.getBoundingClientRect();
    const centreX = rect ? rect.left + rect.width / 2 : e.clientX;
    const centreY = rect ? rect.top + rect.height / 2 : e.clientY;
    handleDrag.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      orig: logo,
      centreX,
      centreY,
      startDist: Math.max(24, Math.hypot(e.clientX - centreX, e.clientY - centreY)),
      startAngle: (Math.atan2(e.clientY - centreY, e.clientX - centreX) * 180) / Math.PI,
    };
  };
  const moveHandle = (e: React.PointerEvent) => {
    const hd = handleDrag.current;
    if (!hd) return;
    const dx = e.clientX - hd.startX;
    const dy = e.clientY - hd.startY;
    const o = hd.orig;
    if (hd.mode === "curve") {
      const shape = o.shape === "straight" ? "arch" : o.shape;
      setOverride({
        ...o,
        shape,
        curve: clampNum(snapVal(o.curve - dy * 0.55, 5), -100, 100),
      });
    } else if (hd.mode === "width") {
      setOverride({ ...o, letterWidth: clampNum(snapVal(o.letterWidth + dx * 0.45, 5), 40, 220) });
    } else if (hd.mode === "height") {
      setOverride({ ...o, letterHeight: clampNum(snapVal(o.letterHeight - dy * 0.45, 5), 40, 220) });
    } else if (hd.mode === "skew") {
      setOverride({ ...o, skew: clampNum(snapVal(o.skew + dx * 0.3, 5), -60, 60) });
    } else {
      const dist = Math.max(24, Math.hypot(e.clientX - hd.centreX, e.clientY - hd.centreY));
      const angle = (Math.atan2(e.clientY - hd.centreY, e.clientX - hd.centreX) * 180) / Math.PI;
      setOverride(applyScaleRotate(o, selected, dist / hd.startDist, angle - hd.startAngle));
    }
  };
  const endHandle = () => {
    const hd = handleDrag.current;
    handleDrag.current = null;
    if (hd && override && override !== hd.orig) {
      setPast((p) => [...p.slice(-59), hd.orig]);
      setFuture([]);
      sendLogo(override);
      say("pulled. sliders below mirror it exactly.");
    }
  };

  const handleBtn =
    "absolute z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center";
  const handleDot =
    "flex h-6 w-6 items-center justify-center border-2 border-[var(--accent)] bg-[var(--bg)] text-[10px] leading-none text-[var(--accent)]";

  // load every google font the preview and saved variants need.
  const fontsNeeded = [
    ...(settings.fontSource === "google" ? [settings.font] : []),
    ...(settings.pairFont && settings.pairFontSource === "google" ? [settings.pairFont] : []),
    ...logo.variants.filter((v) => v.fontSource === "google").map((v) => v.font),
    ...surprises.filter((v) => v.fontSource === "google").map((v) => v.font),
    ...surprises.filter((v) => v.pairFont && v.pairFontSource === "google").map((v) => v.pairFont),
  ];
  // one combined stylesheet so the font picker and template grid preview
  // every suggested and era face in your actual name.
  useEffect(() => {
    const id = "logo-suggested-fonts";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = logoGoogleFontsUrl([
      ...SUGGESTED_FONTS.map((f) => f.name),
      ...SUGGESTED_FONTS.map((f) => f.pair),
      ...ERA_STYLES.map((e) => e.font),
      ...LOGO_TEMPLATES.map((t) => t.patch.font ?? "").filter(Boolean),
      "Archivo",
      "IBM Plex Mono",
    ]);
    document.head.appendChild(link);
  }, []);
  useEffect(() => {
    registerCustomFont(settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.customFont.family, settings.customFont.src]);
  const fontsKey = [...new Set(fontsNeeded)].join("|");
  useEffect(() => {
    for (const family of fontsKey.split("|").filter(Boolean)) {
      const id = `logo-font-${family.replace(/\s+/g, "-")}`;
      if (document.getElementById(id)) continue;
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href = logoGoogleFontUrl(family);
      document.head.appendChild(link);
    }
  }, [fontsKey]);

  const downloadSvg = async (kind: "guide" | "transparent" | "black" | "white") => {
    setBusy(`svg-${kind}`);
    try {
      const svg = await logoSvgForDownload(settings, logoColourway(settings, kind));
      const suffix = kind === "guide" ? "" : `-${kind}`;
      downloadText(svg, `${base}-logo-${settings.layout}${suffix}.svg`, "image/svg+xml");
      say(`logo svg sent to downloads (check it arrived)${kind === "guide" ? "" : ` (${kind})`}. text stays editable.`);
    } catch {
      say("that download didn’t work here. try again.");
    } finally {
      setBusy("");
    }
  };

  const downloadPng = async (
    kind: "guide" | "transparent" | "black" | "white",
    width: number,
    label: string,
    overrideSettings?: Partial<LogoSettings>,
    square = false,
  ) => {
    setBusy(label);
    try {
      const s = { ...settings, ...overrideSettings };
      const blob = await svgToPngBlob(s, logoColourway(s, kind), width, square);
      downloadBlob(blob, `${base}-logo-${label}.png`);
      say(`logo png sent to downloads (check it arrived): ${label}.`);
    } catch {
      say("that png didn’t work here. the svg download will.");
    } finally {
      setBusy("");
    }
  };

  const saveVariant = () => {
    const variant = {
      ...settings,
      image: { ...settings.image, src: "" },
      customFont: { ...settings.customFont, src: "" },
      name: logo.name,
      tagline: logo.tagline,
      id: `logo-${Date.now()}`,
      label: `${settings.layout}. ${settings.font.toLowerCase()}. ${hasFontMark(settings) ? `${settings.fontMark.mode} letters. ` : ""}${settings.shape}. ${settings.treatment}.`,
    };
    const dropped = logo.variants.length >= 24 ? logo.variants[logo.variants.length - 1] : null;
    setRaw({ variants: [variant, ...logo.variants].slice(0, 24) });
    say(
      dropped
        ? `variant saved. the oldest saved version was removed to stay at 24.`
        : `variant saved: ${variant.label}`,
    );
  };

  const applyRandom = (next: LogoSettings) => {
    commit({ ...logo, ...next, name: logo.name, tagline: logo.tagline, variants: logo.variants, useOnSheet: logo.useOnSheet, useInPrep: logo.useInPrep });
  };


  // ---- logo from your image: upload, trace on-device, generate variants ----
  const image = logo.image;
  const setImage = (patch: Partial<LogoImage>) =>
    commit(
      { ...logo, image: { ...logo.image, ...patch } },
      `image-${Object.keys(patch).sort().join(",")}`,
    );

  const makeImageVariants = (base: LogoSettings): LogoSettings[] => {
    const combos: {
      layout: LogoSettings["layout"];
      treatment: LogoImage["treatment"];
      mask: LogoImage["mask"];
      shape?: LogoSettings["shape"];
      curve?: number;
    }[] = [
      { layout: "stacked", treatment: "silhouette", mask: "none" },
      { layout: "badge", treatment: "stencil", mask: "none" },
      { layout: "stacked", treatment: "halftone", mask: "circle" },
      { layout: "stacked", treatment: "duotone", mask: "arch" },
      { layout: "badge", treatment: "cutout", mask: "circle" },
      { layout: "wordmark", treatment: "edges", mask: "none", shape: "arch", curve: 36 },
    ];
    return combos.map((c) => ({
      ...base,
      layout: c.layout,
      icon: "none" as const,
      motif: "none" as const,
      shape: c.shape ?? base.shape,
      curve: c.curve ?? base.curve,
      elements: {
        ...base.elements,
        motif: { dx: 0, dy: 0, rot: 0, scale: 1 },
      },
      image: { ...base.image, treatment: c.treatment, mask: c.mask },
    }));
  };

  const traceKeyOf = (im: LogoImage) =>
    [im.src.length, im.mode, im.threshold, im.detail, im.invert, im.cropZoom, im.cropX, im.cropY].join("|");

  const acceptImage = async (blob: Blob, name: string) => {
    setImageBusy(true);
    setImageNote("");
    try {
      const { src } = await prepareStoredImage(blob);
      const draft: LogoImage = {
        ...logo.image,
        src,
        name,
        treatment: "silhouette",
        mask: "none",
        mode: "corners",
        threshold: 50,
        detail: 48,
        invert: false,
        cropZoom: 100,
        cropX: 0,
        cropY: 0,
      };
      const traced = await analyzeImage(src, draft);
      const reads = traced.coverage >= 3 && traced.coverage <= 92 && traced.path;
      const nextImage: LogoImage = {
        ...draft,
        ...traced,
        treatment: reads ? "silhouette" : "duotone",
      };
      const roles = paletteRoles(traced.colours);
      const next: LogoData = {
        ...logo,
        layout: "stacked",
        icon: "none",
        motif: "none",
        ...(roles ?? {}),
        elements: { ...logo.elements, motif: { dx: 0, dy: 0, rot: 0, scale: 1 } },
        image: nextImage,
      };
      tracedKey.current = traceKeyOf(nextImage);
      commit(next);
      setSelected({ kind: "motif" });
      setImageVariants(makeImageVariants(effectiveLogo(data, next)));
      setImageNote(
        reads
          ? `traced on this device. the shape covers ${traced.coverage}% of the square. six logos from it below — tap one, then pull it about.`
          : "that picture did not separate into a shape at these settings, so it starts as duotone. try threshold, invert, or a plainer background for a silhouette.",
      );
      say("logo made from your image. colours came from the picture too.");
    } catch (e) {
      setImageNote(e instanceof Error ? e.message : "that picture could not be read here. try a jpg or png.");
    } finally {
      setImageBusy(false);
    }
  };

  // re-trace when the trace controls move. debounced; the result commits
  // once, and the same result never commits twice.
  const imageTraceKey = image.src ? traceKeyOf(image) : "";
  useEffect(() => {
    if (!image.src || !imageTraceKey) return;
    if (tracedKey.current === imageTraceKey) return;
    if (!tracedKey.current && image.path) {
      tracedKey.current = imageTraceKey;
      return;
    }
    const timer = setTimeout(() => {
      void analyzeImage(image.src, image)
        .then((traced) => {
          tracedKey.current = imageTraceKey;
          if (
            traced.path !== image.path ||
            traced.edgePath !== image.edgePath ||
            traced.tones !== image.tones ||
            traced.coverage !== image.coverage
          ) {
            commit(
              { ...logo, image: { ...image, ...traced } },
              "image-trace",
            );
          }
        })
        .catch(() => setImageNote("the trace could not be redone here. the last good trace is still on the logo."));
    }, 280);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageTraceKey]);

  const markLabel = hasFontMark(settings) ? "font mark" : "image";
  const setFontMark = (patch: Partial<LogoSettings["fontMark"]>) =>
    commit(
      { ...logo, fontMark: { ...logo.fontMark, ...patch } },
      `fontmark-${Object.keys(patch).sort().join(",")}`,
    );

  const acceptFont = async (file: File) => {
    setFontNote("");
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!["woff2", "woff", "ttf", "otf"].includes(ext)) {
      setFontNote("that is not a font file press can use. woff2, woff, ttf or otf, please.");
      return;
    }
    if (file.size > 450_000) {
      setFontNote(
        `that font is ${Math.round(file.size / 1000)}kb. press keeps fonts under 450kb with the sheet — a woff2 subset usually fits easily.`,
      );
      return;
    }
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const mime =
        ext === "woff2" ? "font/woff2" : ext === "woff" ? "font/woff" : ext === "otf" ? "font/otf" : "font/ttf";
      const src = `data:${mime};base64,${bytesToBase64(buf)}`;
      const baseName = file.name.replace(/\.[^.]+$/, "");
      const family = `press-${slugify(baseName) || "custom"}-${Date.now().toString(36)}`;
      const face = new FontFace(family, `url(${src})`);
      await face.load();
      (document.fonts as unknown as { add(f: FontFace): void }).add(face);
      customFontsLoaded.add(family);
      commit({
        ...logo,
        font: family,
        fontSource: "upload",
        customFont: { name: baseName, family, src },
      });
      setFontNote(
        `${baseName} is on your logo and saved with this sheet. it embeds in svg downloads. check its licence allows logo use — press cannot check that for you.`,
      );
      say("your font is on the logo.");
    } catch {
      setFontNote("that font file could not be read here. try a woff2 version of it.");
    }
  };

  const inputCls =
    "w-full border border-[var(--border)] bg-transparent px-3 py-3 text-base placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none";

  return (
    <div className="pb-10">
      <p className="max-w-xl pt-2 text-lg font-light leading-snug">
        a word logo with some life in it. pull the letters about, bend it, rough it up.
      </p>
      <p className="mt-1 max-w-xl text-sm text-[var(--dim)]">
        drag letters, words, icon and your image on the preview. pinch to scale and turn. every slider has a
        number box, and the numbers mirror your hands.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={!past.length} onClick={undo} className="border border-[var(--text)] px-4 py-2 disabled:opacity-40">
          undo.
        </button>
        <button type="button" disabled={!future.length} onClick={redo} className="border border-[var(--text)] px-4 py-2 disabled:opacity-40">
          redo.
        </button>
        <button
          type="button"
          aria-pressed={logo.snap}
          onClick={() => set({ snap: !logo.snap })}
          className={`border px-4 py-2 ${logo.snap ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--text)]"}`}
        >
          snap {logo.snap ? "on." : "off."}
        </button>
        <button
          type="button"
          aria-pressed={logo.readable}
          onClick={() => set({ readable: !logo.readable })}
          className={`border px-4 py-2 ${logo.readable ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--text)]"}`}
        >
          readable {logo.readable ? "on." : "off."}
        </button>
        <button
          type="button"
          onClick={() => {
            applyRandom(randomLogo(settings, data.guide));
            say("randomised. locked bits stayed put. undo if it is worse.");
          }}
          className="border border-[var(--text)] px-4 py-2"
        >
          surprise me.
        </button>
      </div>
      <p className="mt-2 text-sm text-[var(--dim)]" role="status">
        {selected
          ? selected.kind === "letter"
            ? `letter ${selected.index + 1} picked. drag it, pinch it, or use the picked-letter sliders below.`
            : `${selected.kind === "motif" ? markLabel : selected.kind} picked. drag it, pinch it, or use its sliders below.`
          : "tap a letter, the words, the icon or your image to pick it. pinch with nothing picked turns the whole name."}
        {logo.readable ? " readable is on: shape, treatment and chaos are parked, not deleted." : ""}
      </p>

      {/* main preview: pull by hand */}
      <div
        ref={previewRef}
        className="relative mt-3 touch-none select-none border border-[var(--border)]"
        style={{ background: settings.paper }}
        onPointerDown={onPreviewPointerDown}
        onPointerMove={onPreviewPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
      >
        <LogoMark
          settings={settings}
          colourway={logoColourway(settings, "guide")}
          className="mx-auto max-w-2xl p-4"
          editor
        />
        {/* curve point: pull up/down to bend */}
        <button
          type="button"
          aria-label="curve handle. drag up or down to bend the name"
          className={handleBtn}
          style={{ left: "50%", top: `${clampNum(16 - logo.curve * 0.09, 4, 30)}%` }}
          onPointerDown={startHandle("curve")}
          onPointerMove={moveHandle}
          onPointerUp={endHandle}
          onPointerCancel={endHandle}
        >
          <span className={`${handleDot} rounded-full`}>⌒</span>
        </button>
        <button
          type="button"
          aria-label="letter width handle. drag sideways to stretch or squash letters"
          className={handleBtn}
          style={{ left: "97%", top: "50%" }}
          onPointerDown={startHandle("width")}
          onPointerMove={moveHandle}
          onPointerUp={endHandle}
          onPointerCancel={endHandle}
        >
          <span className={handleDot}>↔</span>
        </button>
        <button
          type="button"
          aria-label="letter height handle. drag up or down to stretch or squash letters"
          className={handleBtn}
          style={{ left: "3%", top: "50%" }}
          onPointerDown={startHandle("height")}
          onPointerMove={moveHandle}
          onPointerUp={endHandle}
          onPointerCancel={endHandle}
        >
          <span className={handleDot}>↕</span>
        </button>
        <button
          type="button"
          aria-label="skew handle. drag sideways to lean the letters"
          className={handleBtn}
          style={{ left: "97%", top: "92%" }}
          onPointerDown={startHandle("skew")}
          onPointerMove={moveHandle}
          onPointerUp={endHandle}
          onPointerCancel={endHandle}
        >
          <span className={handleDot}>◢</span>
        </button>
        {selected && (
          <button
            type="button"
            aria-label="scale and rotate handle for the picked piece. drag round it"
            className={handleBtn}
            style={{ left: "88%", top: "10%" }}
            onPointerDown={startHandle("corner")}
            onPointerMove={moveHandle}
            onPointerUp={endHandle}
            onPointerCancel={endHandle}
          >
            <span className={`${handleDot} rounded-full`}>⟳</span>
          </button>
        )}
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">
        handles: ⌒ curve · ↔ letter width · ↕ letter height · ◢ skew{selected ? " · ⟳ scale + turn the picked piece" : ""}.
        snap {logo.snap ? "on: hands land on tidy numbers" : "off: freehand"}.
      </p>

      {/* downloads right under the preview, no scrolling to find them */}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={busy === "svg-guide"}
          onClick={() => downloadSvg("guide")}
          className="flex-1 bg-[var(--accent)] px-3 py-4 text-lg text-[var(--on-accent)] disabled:opacity-50"
        >
          {busy === "svg-guide" ? "making it." : "download svg."}
        </button>
        <button
          type="button"
          disabled={busy === "transparent-2400"}
          onClick={() => downloadPng("transparent", 2400, "transparent-2400")}
          className="flex-1 border border-[var(--text)] px-3 py-4 text-lg disabled:opacity-50"
        >
          {busy === "transparent-2400" ? "making it." : "download png."}
        </button>
        <button
          type="button"
          disabled={busy === "profile-1080"}
          onClick={() => downloadPng("guide", 1080, "profile-1080", { layout: "icon" }, true)}
          className="flex-1 border border-[var(--text)] px-3 py-4 text-lg disabled:opacity-50"
        >
          {busy === "profile-1080" ? "making it." : "profile png."}
        </button>
      </div>
      <p className="mt-2 text-sm text-[var(--dim)]" role="status">
        {LOGO_LAYOUTS.find((l) => l.id === settings.layout)?.hint} more sizes and one-colour versions in
        download, below.
      </p>

      <LogoSection title="name." hint="blank uses your artist name and one line.">
        <div className="grid gap-x-6 sm:grid-cols-2">
          <div className="mt-4">
            <label htmlFor="logo-name" className="text-sm text-[var(--accent)]">
              logo name.
            </label>
            <input
              id="logo-name"
              value={logo.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder={data.artist.trim() || "your name"}
              className={`${inputCls} mt-1`}
            />
          </div>
          <div className="mt-4">
            <label htmlFor="logo-tagline" className="text-sm text-[var(--accent)]">
              tagline.
            </label>
            <input
              id="logo-tagline"
              value={logo.tagline}
              onChange={(e) => set({ tagline: e.target.value })}
              placeholder={data.oneLine.trim() || "what you sound like, in one line."}
              className={`${inputCls} mt-1`}
            />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Toggle
            label={logo.showTagline ? "tagline on." : "tagline off."}
            pressed={logo.showTagline}
            onClick={() => set({ showTagline: !logo.showTagline })}
          />
          <Toggle
            label={logo.fullStop ? "full stop on." : "full stop off."}
            pressed={logo.fullStop}
            onClick={() => set({ fullStop: !logo.fullStop })}
          />
        </div>
      </LogoSection>

      <LogoSection title="style." hint="dan crane, your guide, an era, or a crazy style.">
        <StyleSelect
          label="logo style."
          value={logo.style}
          onChange={(v) => setRaw({ ...applyLogoStyle(settings, v, data.guide), name: logo.name, tagline: logo.tagline })}
          options={LOGO_STYLES}
          hint="sets colours, font and case. your name, layout and icon stay."
        />
        <div className="mt-5 flex flex-wrap border border-[var(--text)]" role="group" aria-label="logo layout">
          {LOGO_LAYOUTS.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={logo.layout === l.id}
              onClick={() => set({ layout: l.id })}
              className={`min-w-[31%] flex-1 px-2 py-3 sm:min-w-0 ${logo.layout === l.id ? "bg-[var(--text)] text-[var(--bg)]" : ""}`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </LogoSection>

      <LogoSection
        title="font as image."
        hint="the letterforms are the mark. no icon needed — a cropped initial, interlocked letters, letters filled with your image."
      >
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-7" role="group" aria-label="font as image mode">
          {LOGO_FONT_MARK_MODES.map((m) => {
            const preview: LogoSettings = {
              ...settings,
              layout: "icon",
              words: "",
              fontMark: { ...logo.fontMark, mode: m.id },
            };
            const on = logo.fontMark.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={on}
                aria-label={`font as image: ${m.label} ${m.hint}`}
                onClick={() => {
                  setFontMark({ mode: m.id });
                  if (m.id !== "none") setSelected({ kind: "motif" });
                  say(m.id === "none" ? "font mark off. icon or your image takes the slot." : `${m.label} ${m.hint} drag it on the preview.`);
                }}
                className={`border p-2 text-left ${on ? "border-[var(--accent)]" : "border-[var(--border)]"}`}
                style={{ background: settings.paper }}
              >
                {m.id === "none" ? (
                  <span className="flex aspect-square items-center justify-center text-sm" style={{ color: settings.ink }}>
                    off.
                  </span>
                ) : (
                  <LogoMark settings={preview} colourway={logoColourway(preview, "guide")} />
                )}
                <span className="mt-1 block text-center text-xs" style={{ color: settings.ink }}>
                  {m.label}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-sm text-[var(--dim)]" role="status">
          {LOGO_FONT_MARK_MODES.find((m) => m.id === logo.fontMark.mode)?.hint}
          {hasFontMark(settings)
            ? ` letters: “${fontMarkLetters(settings)}”. it takes the icon/image slot in every layout, and the profile download uses it.`
            : ""}
        </p>
        {hasFontMark(settings) && (
          <div>
            <div className="grid gap-x-6 sm:grid-cols-2">
              <div className="mt-4">
                <label htmlFor="fontmark-letters" className="text-sm text-[var(--accent)]">
                  letters. (blank = your initials)
                </label>
                <input
                  id="fontmark-letters"
                  value={logo.fontMark.letters}
                  maxLength={6}
                  onChange={(e) => setFontMark({ letters: e.target.value })}
                  placeholder={fontMarkLetters({ ...settings, fontMark: { ...logo.fontMark, letters: "" } })}
                  className={`${inputCls} mt-1`}
                />
              </div>
              {logo.fontMark.mode === "filled" && (
                <StyleSelect
                  label="letters filled with."
                  value={logo.fontMark.fill}
                  onChange={(v) => setFontMark({ fill: v as LogoSettings["fontMark"]["fill"] })}
                  options={[
                    { id: "image", label: image.src ? "my uploaded image." : "my image. (upload one below first)" },
                    { id: "accent", label: "flat accent." },
                    { id: "stripes", label: "stripes." },
                    { id: "dots", label: "dots." },
                    { id: "halftone", label: "halftone dots." },
                  ]}
                  hint={image.src ? "your picture, clipped inside the letterforms." : "no image yet, so accent fills in. upload under your image, below."}
                />
              )}
              {(logo.fontMark.mode === "cropped" || logo.fontMark.mode === "negative") && (
                <StyleSelect
                  label="block shape."
                  value={logo.fontMark.shape}
                  onChange={(v) => setFontMark({ shape: v as LogoSettings["fontMark"]["shape"] })}
                  options={[
                    { id: "square", label: "square." },
                    { id: "circle", label: "circle." },
                    { id: "arch", label: "arch." },
                  ]}
                />
              )}
            </div>
            {logo.fontMark.mode === "cropped" && (
              <div className="grid gap-x-6 sm:grid-cols-3">
                <Slider label="crop zoom." value={logo.fontMark.cropZoom} min={60} max={320} step={5} display={`${logo.fontMark.cropZoom}%`} onChange={(v) => setFontMark({ cropZoom: v })} />
                <Slider label="crop sideways." value={logo.fontMark.cropX} min={-60} max={60} display={`${logo.fontMark.cropX}`} onChange={(v) => setFontMark({ cropX: v })} />
                <Slider label="crop up / down." value={logo.fontMark.cropY} min={-60} max={60} display={`${logo.fontMark.cropY}`} onChange={(v) => setFontMark({ cropY: v })} />
              </div>
            )}
            {(logo.fontMark.mode === "interlock" || logo.fontMark.mode === "ligature") && (
              <div className="grid gap-x-6 sm:grid-cols-2">
                <Slider label="letter overlap." value={logo.fontMark.overlap} min={0} max={80} display={`${logo.fontMark.overlap}`} onChange={(v) => setFontMark({ overlap: v })} />
              </div>
            )}
            <p className="mt-3 text-sm text-[var(--dim)]">
              drag the mark on the preview, pinch to scale and turn it. its exact numbers are under
              pull it about, as “font mark”.
            </p>
          </div>
        )}
      </LogoSection>

      <LogoSection
        title="suggested fonts."
        hint="open-licence google fonts that work as logos, previewed in your name. tap one to wear it, pair it, or upload your own."
      >
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="filter suggested fonts">
          {["all", "quiet", "bold", "serif", "condensed", "script", "era"].map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={fontFilter === f}
              onClick={() => setFontFilter(f)}
              className={`border px-3 py-2 text-sm ${fontFilter === f ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--border)]"}`}
            >
              {f}.
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-[var(--dim)]" role="status">
          wearing:{" "}
          {logo.fontSource === "upload"
            ? `${logo.customFont.name || "your uploaded font"} (yours).`
            : logo.fontSource === "google"
              ? `${logo.font.toLowerCase()}.`
              : "a system font."}
          {logo.pairFont ? ` paired with ${logo.pairFont.toLowerCase()} for the tagline and words.` : " no pairing font yet."}
        </p>
        <div className="mt-3 grid gap-2 lg:grid-cols-2">
          {SUGGESTED_FONTS.filter((f) => fontFilter === "all" || fontFilter === f.kind).map((f) => {
            const on = logo.fontSource === "google" && logo.font === f.name;
            return (
              <div key={f.name} className={`border p-3 ${on ? "border-[var(--accent)]" : "border-[var(--border)]"}`} style={{ background: settings.paper, color: settings.ink }}>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={`wear ${f.name}. ${f.why} best for ${f.bestFor}`}
                  onClick={() => {
                    set({ font: f.name, fontSource: "google", weight: f.weight });
                    say(`${f.name.toLowerCase()} on. ${f.small}`);
                  }}
                  className="block w-full text-left"
                >
                  <span
                    className="block truncate text-3xl leading-tight"
                    style={{ fontFamily: `"${f.name}", sans-serif`, fontWeight: f.weight }}
                  >
                    {(settings.name || "your name").toLowerCase()}
                    {settings.fullStop ? "." : ""}
                  </span>
                  <span className="mt-1 block text-sm" style={{ color: settings.accent }}>
                    {f.name.toLowerCase()}. {f.kind}. {on ? "wearing it." : "tap to wear."}
                  </span>
                  <span className="mt-1 block text-sm leading-snug opacity-80">
                    {f.why} best for {f.bestFor} small: {f.small}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`pair ${f.name} with ${f.pair} for the tagline`}
                  onClick={() => {
                    set({ font: f.name, fontSource: "google", weight: f.weight, pairFont: f.pair, pairFontSource: "google" });
                    say(`${f.name.toLowerCase()} with ${f.pair.toLowerCase()} underneath. ${f.pairNote}`);
                  }}
                  className="mt-2 border px-3 py-2 text-sm"
                  style={{ borderColor: settings.ink, color: settings.ink }}
                >
                  pair with {f.pair.toLowerCase()}.{" "}
                  <span style={{ fontFamily: `"${f.pair}", sans-serif` }}>
                    {(settings.tagline || "your tagline").toLowerCase()}
                  </span>
                </button>
              </div>
            );
          })}
          {(fontFilter === "all" || fontFilter === "era") &&
            ERA_STYLES.map((era) => {
              const on = logo.fontSource === "google" && logo.font === era.font;
              return (
                <div key={era.id} className={`border p-3 ${on ? "border-[var(--accent)]" : "border-[var(--border)]"}`} style={{ background: era.paper, color: era.ink }}>
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={`wear era font ${era.font} from ${era.label}`}
                    onClick={() => {
                      set({ font: era.font, fontSource: "google", weight: 400 });
                      say(`${era.font.toLowerCase()} on, from ${era.label} the full era look is in style, above.`);
                    }}
                    className="block w-full text-left"
                  >
                    <span className="block truncate text-3xl leading-tight" style={{ fontFamily: `"${era.font}", serif` }}>
                      {(settings.name || "your name").toLowerCase()}
                    </span>
                    <span className="mt-1 block text-sm" style={{ color: era.accent }}>
                      {era.font.toLowerCase()}. era: {era.label} {era.years}. {on ? "wearing it." : "tap to wear."}
                    </span>
                  </button>
                </div>
              );
            })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {logo.pairFont && (
            <button
              type="button"
              onClick={() => {
                set({ pairFont: "" });
                say("pairing off. tagline back in the main font.");
              }}
              className="border border-[var(--text)] px-4 py-2 text-sm"
            >
              remove pairing ({logo.pairFont.toLowerCase()}).
            </button>
          )}
          <input
            ref={fontFileRef}
            type="file"
            accept=".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf"
            aria-label="upload your own font file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void acceptFont(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fontFileRef.current?.click()}
            className="border border-dashed border-[var(--accent)] px-4 py-3"
          >
            upload my own font. (woff2 / woff / ttf / otf, under 450kb)
          </button>
          {logo.customFont.family && logo.fontSource !== "upload" && (
            <button
              type="button"
              onClick={() => {
                set({ font: logo.customFont.family, fontSource: "upload" });
                say(`${logo.customFont.name.toLowerCase()} back on the logo.`);
              }}
              className="border border-[var(--text)] px-4 py-2 text-sm"
            >
              wear my uploaded font ({logo.customFont.name.toLowerCase()}).
            </button>
          )}
          {logo.customFont.family && (
            <button
              type="button"
              onClick={() => {
                commit({
                  ...logo,
                  font: logo.fontSource === "upload" ? "Jost" : logo.font,
                  fontSource: logo.fontSource === "upload" ? "google" : logo.fontSource,
                  customFont: { name: "", family: "", src: "" },
                });
                say("uploaded font removed from this sheet.");
              }}
              className="px-2 py-2 text-sm text-[var(--dim)] underline"
            >
              remove uploaded font.
            </button>
          )}
        </div>
        {fontNote && (
          <p className="mt-2 max-w-xl text-sm text-[var(--dim)]" role="status">
            {fontNote}
          </p>
        )}
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
          licences, plainly: the suggested and era fonts are google fonts under open licences (mostly
          the sil open font licence), which allow logo use — but check the individual font’s licence
          before merch or registration, and never sell the font file itself. an uploaded font is your
          responsibility: only use one you have the rights for.
        </p>
      </LogoSection>

      <LogoSection
        title="templates."
        hint="twelve starting points in your name, like the big logo makers — but font-first and artist-led. tap one, then pull it about."
      >
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3" aria-label="logo templates">
          {LOGO_TEMPLATES.map((t) => {
            const variant: LogoSettings = {
              ...settings,
              ...t.patch,
              name: logo.name,
              tagline: logo.tagline,
              image: settings.image,
              customFont: settings.customFont,
              elements: {
                tagline: { dx: 0, dy: 0, rot: 0, scale: 1 },
                words: { dx: 0, dy: 0, rot: 0, scale: 1 },
                icon: { dx: 0, dy: 0, rot: 0, scale: 1 },
                motif: { dx: 0, dy: 0, rot: 0, scale: 1 },
              },
            };
            const vs = effectiveLogo(data, variant);
            return (
              <button
                key={t.id}
                type="button"
                aria-label={`wear template ${t.label} ${t.note}`}
                onClick={() => {
                  applyRandom(variant);
                  say(`template on: ${t.label} ${t.note} pull it about or save it as a variant.`);
                }}
                className="border border-[var(--border)] p-2 text-left"
                style={{ background: vs.paper }}
              >
                <LogoMark settings={vs} colourway={logoColourway(vs, "guide")} />
                <span className="mt-1 block text-xs" style={{ color: vs.ink }}>
                  {t.label} {t.note}
                </span>
              </button>
            );
          })}
        </div>
      </LogoSection>

      <LogoSection title="shape + treatment." hint="bend it, slice it, photocopy it. readable parks all of this without deleting it.">
        <div className="grid gap-x-6 sm:grid-cols-2">
          <StyleSelect
            label="shape."
            value={logo.shape}
            onChange={(v) =>
              set({
                shape: v as LogoSettings["shape"],
                curve: v === "straight" ? logo.curve : logo.curve === 0 ? 42 : logo.curve,
              })
            }
            options={LOGO_SHAPES}
            hint="or pull the ⌒ handle on the preview."
          />
          <StyleSelect
            label="treatment."
            value={logo.treatment}
            onChange={(v) => set({ treatment: v as LogoSettings["treatment"] })}
            options={LOGO_TREATMENTS}
            hint="roughness below drives grain, stamp, glitch and jitter."
          />
          <StyleSelect
            label="letter colours."
            value={logo.letterMode}
            onChange={(v) => set({ letterMode: v as LogoSettings["letterMode"] })}
            options={[
              { id: "single", label: "one colour. (big full stop in accent)" },
              { id: "alternate", label: "alternate ink / accent." },
              { id: "cycle", label: "cycle ink / accent / faded." },
            ]}
            hint="pick a letter on the preview to colour just that one."
          />
          <StyleSelect
            label="words sit."
            value={logo.wordsPlace}
            onChange={(v) => set({ wordsPlace: v as LogoSettings["wordsPlace"] })}
            options={[
              { id: "through", label: "through the name." },
              { id: "around", label: "around, on an arc." },
              { id: "under", label: "under the name." },
              { id: "side", label: "up the side." },
            ]}
          />
        </div>
        <div className="mt-4">
          <label htmlFor="logo-words" className="text-sm text-[var(--accent)]">
            words through it. (a lyric, a place, a year)
          </label>
          <input
            id="logo-words"
            value={logo.words}
            onChange={(e) => set({ words: e.target.value })}
            placeholder="stay home · est. 2027 · songs for sitting down"
            className={`${inputCls} mt-1`}
          />
          <p className="mt-1 text-sm text-[var(--dim)]">drag the words on the preview, pinch to scale and turn them.</p>
        </div>
      </LogoSection>

      <LogoSection
        title="your image."
        hint="upload a photo, a drawing or your own logo sketch. press traces it here, free, and makes the mark from it. no drawn motifs."
      >
        <input
          ref={imageFileRef}
          type="file"
          accept="image/*"
          aria-label="upload an image for your logo"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void acceptImage(file, file.name.replace(/\.[^.]+$/, ""));
            e.target.value = "";
          }}
        />
        {!image.src ? (
          <div className="mt-3">
            <button
              type="button"
              disabled={imageBusy}
              onClick={() => imageFileRef.current?.click()}
              className="w-full border border-dashed border-[var(--accent)] px-4 py-6 text-lg disabled:opacity-50"
            >
              {imageBusy ? "tracing it." : "upload an image. generate my logo from it."}
              <span className="mt-1 block text-sm text-[var(--dim)]">
                silhouette, stencil, outline, edges, halftone, duotone or cutout — traced on this
                device, nothing sent away to be traced. a plain background traces cleanest.
              </span>
            </button>
            {photoUrl && (
              <button
                type="button"
                disabled={imageBusy}
                onClick={async () => {
                  try {
                    const blob = await (await fetch(photoUrl)).blob();
                    await acceptImage(blob, "press photo");
                  } catch {
                    setImageNote("your press photo could not be read here. upload the picture instead.");
                  }
                }}
                className="mt-2 w-full border border-[var(--text)] py-3 disabled:opacity-50"
              >
                use my press photo instead.
              </button>
            )}
          </div>
        ) : (
          <div className="mt-3">
            <div className="flex items-start gap-4">
              <div
                className="relative h-28 w-28 flex-none overflow-hidden border border-[var(--border)]"
                style={{ background: settings.paper }}
              >
                <img
                  src={image.src}
                  alt="your uploaded logo image, cropped as traced"
                  className="h-full w-full object-cover"
                  style={{
                    transform: `translate(${image.cropX}%, ${image.cropY}%) scale(${Math.max(0.55, image.cropZoom / 100)})`,
                  }}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="break-words text-base">
                  {image.name || "your image."}
                  <span className="block text-sm text-[var(--dim)]">
                    shape covers {image.coverage}% of the square. drag it on the preview, pinch to
                    scale and turn, combine it with the words.
                  </span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={imageBusy}
                    onClick={() => imageFileRef.current?.click()}
                    className="border border-[var(--text)] px-3 py-2 text-sm disabled:opacity-50"
                  >
                    {imageBusy ? "tracing it." : "replace image."}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImageVariants([]);
                      commit({
                        ...logo,
                        image: {
                          ...image,
                          src: "", name: "", treatment: "none", path: "", edgePath: "",
                          tones: "", cols: 0, rows: 0, colours: [], coverage: 0,
                        },
                      });
                      say("image removed from the logo.");
                    }}
                    className="px-2 py-2 text-sm text-[var(--dim)] underline"
                  >
                    remove image.
                  </button>
                </div>
              </div>
            </div>

            <p className="mt-5 text-sm text-[var(--accent)]">treatment. how your image becomes the mark.</p>
            <div className="mt-2 grid grid-cols-4 gap-2" role="group" aria-label="image treatment">
              {LOGO_IMAGE_TREATMENTS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={image.treatment === t.id}
                  aria-label={`image treatment: ${t.label} ${t.hint}`}
                  onClick={() => {
                    setImage({ treatment: t.id });
                    if (t.id !== "none") setSelected({ kind: "motif" });
                  }}
                  className={`border px-1 py-3 text-sm sm:text-base ${image.treatment === t.id ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--border)]"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <p className="mt-1 text-sm text-[var(--dim)]" role="status">
              {LOGO_IMAGE_TREATMENTS.find((t) => t.id === image.treatment)?.hint}
              {image.treatment === "silhouette" || image.treatment === "stencil" || image.treatment === "outline"
                ? " this is real vector now: svg downloads stay sharp at any size."
                : image.treatment === "duotone" || image.treatment === "cutout"
                  ? " this keeps the photo inside the logo, so the svg carries a small copy of it."
                  : ""}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="crop mask shape">
              <span className="text-sm text-[var(--accent)]">crop mask.</span>
              {LOGO_IMAGE_MASKS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={image.mask === m.id}
                  onClick={() => setImage({ mask: m.id })}
                  className={`border px-3 py-2 text-sm ${image.mask === m.id ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--border)]"}`}
                >
                  {m.label}
                </button>
              ))}
              <span className="text-sm text-[var(--accent)]">mark colour.</span>
              {(["ink", "accent"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={image.colour === c}
                  onClick={() => setImage({ colour: c })}
                  className={`border px-3 py-2 text-sm ${image.colour === c ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--border)]"}`}
                >
                  {c}.
                </button>
              ))}
            </div>

            <div className="grid gap-x-6 sm:grid-cols-2">
              <Slider label="threshold. higher takes more of the picture." value={image.threshold} min={5} max={95} display={`${image.threshold}`} onChange={(v) => setImage({ threshold: v })} />
              <Slider label="trace detail." value={image.detail} min={24} max={80} step={4} display={`${image.detail}`} onChange={(v) => setImage({ detail: v })} />
              <Slider label="crop zoom." value={image.cropZoom} min={55} max={300} step={5} display={`${image.cropZoom}%`} onChange={(v) => setImage({ cropZoom: v })} />
              <Slider label="crop sideways." value={image.cropX} min={-50} max={50} display={`${image.cropX}`} onChange={(v) => setImage({ cropX: v })} />
              <Slider label="crop up / down." value={image.cropY} min={-50} max={50} display={`${image.cropY}`} onChange={(v) => setImage({ cropY: v })} />
              <StyleSelect
                label="what counts as the shape."
                value={image.mode}
                onChange={(v) => setImage({ mode: v as LogoImage["mode"] })}
                options={[
                  { id: "corners", label: "different from the corners. (drawings, logos)" },
                  { id: "dark", label: "the dark parts. (ink, silhouettes)" },
                  { id: "light", label: "the light parts. (white on dark)" },
                ]}
                hint="if the trace grabs the background, try another one, or invert."
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Toggle
                label={image.invert ? "invert on. background becomes the shape." : "invert off."}
                pressed={image.invert}
                onClick={() => setImage({ invert: !image.invert })}
              />
              <button
                type="button"
                onClick={() => setImage({ cropZoom: 100, cropX: 0, cropY: 0 })}
                className="border border-[var(--text)] px-4 py-2"
              >
                reset crop.
              </button>
            </div>
            {(image.coverage < 3 || image.coverage > 92) && image.treatment !== "duotone" && (
              <p className="mt-3 text-sm text-[var(--accent)]" role="status">
                the trace is grabbing {image.coverage < 3 ? "almost nothing" : "almost everything"} at
                these settings. move threshold, try invert or another “what counts”, or use duotone /
                halftone, which suit busy photos.
              </p>
            )}

            {image.colours.length > 0 && (
              <div className="mt-5">
                <p className="text-sm text-[var(--accent)]">colours from your image. tap one to copy its hex.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {image.colours.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`copy colour ${hex} from your image`}
                      onClick={async () => say((await copyText(hex)) ? `${hex} copied.` : "copy didn’t work here.")}
                      className="border border-[var(--border)] p-1 text-left"
                    >
                      <span className="block h-10 w-14" style={{ background: hex }} aria-hidden />
                      <span className="mt-1 block text-xs">{hex}</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const roles = paletteRoles(image.colours);
                    if (!roles) return;
                    commit({ ...logo, ...roles });
                    say(`logo colours set from your image: paper ${roles.paper}, ink ${roles.ink}, accent ${roles.accent}.`);
                  }}
                  className="mt-3 border border-[var(--text)] px-4 py-2"
                >
                  use these colours in my logo.
                </button>
              </div>
            )}

            <div className="mt-5">
              <label htmlFor="logo-image-description" className="text-sm text-[var(--accent)]">
                what is it? (optional — feeds the ai prompt below)
              </label>
              <input
                id="logo-image-description"
                value={image.description}
                onChange={(e) => setImage({ description: e.target.value })}
                placeholder="a house at dusk, my grandad’s chair, a crane I drew"
                className={`${inputCls} mt-1`}
              />
            </div>

            <div className="mt-6">
              <button
                type="button"
                onClick={() => {
                  setImageVariants(makeImageVariants(settings));
                  say("six logos from your image below. tap one to wear it.");
                }}
                className="border border-[var(--text)] px-5 py-3"
              >
                show me six from my image.
              </button>
              {imageVariants.length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3" aria-label="logos generated from your image">
                  {imageVariants.map((variant, i) => {
                    const vs = effectiveLogo(data, variant);
                    return (
                      <button
                        key={i}
                        type="button"
                        aria-label={`wear image logo ${i + 1}: ${variant.image.treatment}, ${variant.layout}, mask ${variant.image.mask}`}
                        onClick={() => {
                          applyRandom(variant);
                          setSelected({ kind: "motif" });
                          say(`${variant.image.treatment}, ${variant.layout}. pull the image and letters about, or save it as a variant below.`);
                        }}
                        className="border border-[var(--border)] p-2 text-left"
                        style={{ background: vs.paper }}
                      >
                        <LogoMark settings={vs} colourway={logoColourway(vs, "guide")} />
                        <span className="mt-1 block text-xs" style={{ color: vs.ink }}>
                          {variant.image.treatment}. {variant.layout}.
                          {variant.image.mask !== "none" ? ` ${variant.image.mask} mask.` : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
        {imageNote && (
          <p className="mt-3 max-w-xl text-sm text-[var(--dim)]" role="status">
            {imageNote}
          </p>
        )}
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
          rights, plainly: only upload an image you own or have permission to use. tracing it does
          not clear anyone else’s rights or trademark, and press cannot check that for you. a small
          copy of the picture is saved with this sheet so you can re-trace it; remove the image and
          the copy goes too.
        </p>
      </LogoSection>

      <LogoSection title="fine tune." hint="every number is a slider and a box. hands on the preview move these too.">
        <div className="grid gap-x-6 sm:grid-cols-2">
          <Slider label="chaos." value={logo.chaos} min={0} max={100} display={`${logo.chaos}`} onChange={(v) => set({ chaos: v })} />
          <Slider label="roughness." value={logo.roughness} min={0} max={100} display={`${logo.roughness}`} onChange={(v) => set({ roughness: v })} />
          <Slider label="overlap." value={logo.overlap} min={0} max={80} display={`${logo.overlap}`} onChange={(v) => set({ overlap: v })} />
          <Slider label="curve." value={logo.curve} min={-100} max={100} display={`${logo.curve}`} onChange={(v) => set({ curve: v, shape: logo.shape === "straight" && v !== 0 ? "arch" : logo.shape })} />
          <Slider label="letter height." value={logo.letterHeight} min={40} max={220} display={`${logo.letterHeight}%`} onChange={(v) => set({ letterHeight: v })} />
          <Slider label="letter width." value={logo.letterWidth} min={40} max={220} display={`${logo.letterWidth}%`} onChange={(v) => set({ letterWidth: v })} />
          <Slider label="letter spacing." value={Math.round(logo.spacing * 100)} min={-5} max={40} display={`${Math.round(logo.spacing * 100)}%`} onChange={(v) => set({ spacing: v / 100 })} />
          <Slider label="weight." value={logo.weight} min={300} max={800} step={10} display={String(logo.weight)} onChange={(v) => set({ weight: v })} />
          <Slider label="whole-name turn." value={logo.rotation} min={-60} max={60} display={`${logo.rotation}°`} onChange={(v) => set({ rotation: v })} />
          <Slider label="skew / lean." value={logo.skew} min={-60} max={60} display={`${logo.skew}°`} onChange={(v) => set({ skew: v })} />
          <Slider label="big full stop." value={logo.stopScale} min={50} max={500} step={10} display={`${logo.stopScale}%`} onChange={(v) => set({ stopScale: v })} />
          <Slider label="icon size." value={Math.round(logo.iconScale * 100)} min={60} max={160} display={`${Math.round(logo.iconScale * 100)}%`} onChange={(v) => set({ iconScale: v / 100 })} />
        </div>

        <h3 className="mt-8 text-xl font-light">pick a piece.</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          tap a letter here or on the preview. then drag, pinch, or use its exact numbers.
        </p>
        <div className="mt-3 flex flex-wrap gap-1" role="group" aria-label="pick a letter">
          {[...settings.name].map((ch, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={selected?.kind === "letter" && selected.index === i}
              aria-label={`pick letter ${i + 1}: ${ch === " " ? "space" : ch}`}
              onClick={() => setSelected({ kind: "letter", index: i })}
              className={`min-w-11 border px-2 py-2 text-lg ${selected?.kind === "letter" && selected.index === i ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--border)]"}`}
            >
              {ch === " " ? "␣" : ch}
            </button>
          ))}
          {(["tagline", "words", "icon", "motif"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={selected?.kind === kind}
              onClick={() => setSelected({ kind })}
              className={`border px-3 py-2 ${selected?.kind === kind ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--border)]"}`}
            >
              {kind === "motif" ? `${markLabel}.` : `${kind}.`}
            </button>
          ))}
        </div>

        {selected?.kind === "letter" &&
          (() => {
            const i = selected.index;
            const l = letterAt(logo, i);
            const patch = (p: Partial<typeof l>) => commit(withLetter(logo, i, p), `letter-${i}-${Object.keys(p).join(",")}`);
            return (
              <div className="mt-2">
                <div className="grid gap-x-6 sm:grid-cols-2">
                  <Slider label={`letter ${i + 1} sideways.`} value={Math.round(l.dx)} min={-300} max={300} display={`${Math.round(l.dx)}`} onChange={(v) => patch({ dx: v })} />
                  <Slider label={`letter ${i + 1} up / down.`} value={Math.round(l.dy)} min={-300} max={300} display={`${Math.round(l.dy)}`} onChange={(v) => patch({ dy: v })} />
                  <Slider label={`letter ${i + 1} turn.`} value={Math.round(l.rot)} min={-180} max={180} display={`${Math.round(l.rot)}°`} onChange={(v) => patch({ rot: v })} />
                  <Slider label={`letter ${i + 1} size.`} value={Math.round(l.scale * 100)} min={20} max={400} display={`${Math.round(l.scale * 100)}%`} onChange={(v) => patch({ scale: v / 100 })} />
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <label htmlFor="letter-colour" className="text-sm text-[var(--accent)]">
                    this letter’s colour.
                  </label>
                  <input
                    id="letter-colour"
                    type="color"
                    value={/^#[0-9a-f]{6}$/i.test(l.colour) ? l.colour : settings.accent}
                    onChange={(e) => patch({ colour: e.target.value })}
                    className="h-12 w-12 cursor-pointer border border-[var(--border)] bg-transparent p-0"
                  />
                  <span className="text-sm">{l.colour || "following the letter-colours setting."}</span>
                  {l.colour && (
                    <button type="button" onClick={() => patch({ colour: "" })} className="text-sm underline">
                      back to following.
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => patch({ dx: 0, dy: 0, rot: 0, scale: 1, colour: "" })}
                    className="border border-[var(--text)] px-3 py-2 text-sm"
                  >
                    reset this letter.
                  </button>
                </div>
              </div>
            );
          })()}

        {selected && selected.kind !== "letter" &&
          (() => {
            const kind = selected.kind;
            const el = logo.elements[kind];
            const patch = (p: Partial<typeof el>) => commit(withElement(logo, kind, p), `${kind}-${Object.keys(p).join(",")}`);
            return (
              <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
                <Slider label={`${kind === "motif" ? markLabel : kind} sideways.`} value={Math.round(el.dx)} min={-400} max={400} display={`${Math.round(el.dx)}`} onChange={(v) => patch({ dx: v })} />
                <Slider label={`${kind === "motif" ? markLabel : kind} up / down.`} value={Math.round(el.dy)} min={-400} max={400} display={`${Math.round(el.dy)}`} onChange={(v) => patch({ dy: v })} />
                <Slider label={`${kind === "motif" ? markLabel : kind} turn.`} value={Math.round(el.rot)} min={-180} max={180} display={`${Math.round(el.rot)}°`} onChange={(v) => patch({ rot: v })} />
                <Slider label={`${kind === "motif" ? markLabel : kind} size.`} value={Math.round(el.scale * 100)} min={20} max={400} display={`${Math.round(el.scale * 100)}%`} onChange={(v) => patch({ scale: v / 100 })} />
                <button
                  type="button"
                  onClick={() => patch({ dx: 0, dy: 0, rot: 0, scale: 1 })}
                  className="mt-4 self-end border border-[var(--text)] px-3 py-2 text-sm"
                >
                  reset {kind === "motif" ? markLabel : kind}.
                </button>
              </div>
            );
          })()}

        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              set({ letters: [] });
              say("every letter back in line. shape and chaos still apply.");
            }}
            className="border border-[var(--text)] px-4 py-2"
          >
            reset all letters.
          </button>
          <button
            type="button"
            onClick={() => {
              set({
                shape: "straight", treatment: "clean", chaos: 0, roughness: 0, overlap: 0, curve: 0,
                letterHeight: 100, letterWidth: 100, rotation: 0, skew: 0, stopScale: 100,
                letterMode: "single", letters: [], readable: false,
                elements: {
                  tagline: { dx: 0, dy: 0, rot: 0, scale: 1 },
                  words: { dx: 0, dy: 0, rot: 0, scale: 1 },
                  icon: { dx: 0, dy: 0, rot: 0, scale: 1 },
                  motif: { dx: 0, dy: 0, rot: 0, scale: 1 },
                },
              });
              say("back to clean and straight. colours, font, icon and your image kept.");
            }}
            className="border border-[var(--text)] px-4 py-2"
          >
            straighten everything.
          </button>
        </div>
      </LogoSection>

      <LogoSection title="surprise me." hint="lock the bits you love, randomise the rest. tap a variant to wear it.">
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="lock bits before randomising">
          {LOGO_LOCKS.map((lock) => {
            const on = logo.locks.includes(lock.id);
            return (
              <button
                key={lock.id}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  set({ locks: on ? logo.locks.filter((x) => x !== lock.id) : [...logo.locks, lock.id] })
                }
                className={`border px-3 py-2 text-sm ${on ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--border)]"}`}
              >
                {on ? "locked: " : "lock "}{lock.label}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              applyRandom(randomLogo(settings, data.guide));
              say("randomised. locked bits stayed put.");
            }}
            className="border border-[var(--text)] px-5 py-3"
          >
            surprise me once.
          </button>
          <button
            type="button"
            onClick={() => {
              setSurprises(Array.from({ length: 12 }, () => randomLogo(settings, data.guide)));
              say("twelve variants below. tap one to wear it, then pull it about.");
            }}
            className="border border-[var(--text)] px-5 py-3"
          >
            show me twelve.
          </button>
        </div>
        {surprises.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3" aria-label="surprise variants">
            {surprises.map((variant, i) => {
              const vs = effectiveLogo(data, variant);
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`wear surprise variant ${i + 1}: ${variant.layout}, ${variant.shape}, ${variant.treatment}`}
                  onClick={() => {
                    applyRandom(variant);
                    say(`variant ${i + 1} on. ${variant.shape}, ${variant.treatment}. pull it about or save it below.`);
                  }}
                  className="border border-[var(--border)] p-2 text-left"
                  style={{ background: vs.paper }}
                >
                  <LogoMark settings={vs} colourway={logoColourway(vs, "guide")} />
                  <span className="mt-1 block text-xs" style={{ color: vs.ink }}>
                    {variant.layout}. {variant.shape}. {variant.treatment}.
                    {hasFontMark(variant) ? ` ${variant.fontMark.mode} letters.` : hasLogoImage(variant) ? ` ${variant.image.treatment}.` : ""}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </LogoSection>

      <LogoSection title="icon." hint="original geometric shapes. drawn here, yours to use.">
        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-7" role="group" aria-label="logo icon">
          {LOGO_ICON_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={logo.icon === id}
              aria-label={`icon: ${LOGO_ICONS[id].label}`}
              onClick={() => set({ icon: id })}
              className={`border p-2 ${logo.icon === id ? "border-[var(--text)] bg-[var(--text)]" : "border-[var(--border)]"}`}
              style={{ background: logo.icon === id ? undefined : settings.paper }}
            >
              {id === "none" ? (
                <span className="flex h-10 items-center justify-center text-sm" style={{ color: settings.ink }}>
                  none.
                </span>
              ) : (
                <span
                  className="block [&>svg]:mx-auto [&>svg]:h-10 [&>svg]:w-10"
                  dangerouslySetInnerHTML={{
                    __html: `<svg viewBox="0 0 100 100" aria-hidden="true">${iconSvg(id, 4, 4, 92, logo.icon === id ? settings.paper : logo.iconColour === "ink" ? settings.ink : settings.accent)}</svg>`,
                  }}
                />
              )}
              <span
                className="mt-1 block text-center text-xs"
                style={{ color: logo.icon === id ? "var(--on-accent)" : settings.ink }}
              >
                {LOGO_ICONS[id].label}
              </span>
            </button>
          ))}
        </div>
        <div className="grid gap-x-6 sm:grid-cols-2">
          <StyleSelect
            label="icon colour."
            value={logo.iconColour}
            onChange={(v) => set({ iconColour: v as LogoSettings["iconColour"] })}
            options={[
              { id: "accent", label: "accent." },
              { id: "ink", label: "ink. (one colour with the type)" },
            ]}
          />
          <Slider
            label="icon size."
            value={Math.round(logo.iconScale * 100)}
            min={60}
            max={160}
            display={`${Math.round(logo.iconScale * 100)}%`}
            onChange={(v) => set({ iconScale: v / 100 })}
          />
        </div>
      </LogoSection>

      <LogoSection title="type and colour." hint="from your guide, unless you change it here.">
        <div className="grid gap-x-6 sm:grid-cols-2">
          <StyleSelect
            label="font."
            value={`${logo.fontSource}:${logo.font}`}
            onChange={(v) => {
              const [source, ...rest] = v.split(":");
              set({ fontSource: source as LogoSettings["fontSource"], font: rest.join(":") });
            }}
            options={[
              ...(logo.customFont.family
                ? [{ id: `upload:${logo.customFont.family}`, label: `${(logo.customFont.name || "my font").toLowerCase()}. (uploaded)` }]
                : []),
              ...LOGO_GOOGLE_FONTS.map((f) => ({ id: `google:${f}`, label: `${f.toLowerCase()}. (google)` })),
              ...LOGO_SYSTEM_FONTS.map((f) => ({ id: `system:${f.stack}`, label: `${f.name} (system)` })),
            ]}
            hint="display fonts may only have one weight. the slider then does little."
          />
          <StyleSelect
            label="case."
            value={logo.case}
            onChange={(v) => set({ case: v as LogoSettings["case"] })}
            options={[
              { id: "lower", label: "lowercase." },
              { id: "upper", label: "UPPERCASE." },
              { id: "title", label: "Title Case." },
              { id: "as-typed", label: "as typed." },
            ]}
          />
          <Slider
            label="letter spacing."
            value={Math.round(logo.spacing * 100)}
            min={-5}
            max={40}
            display={`${Math.round(logo.spacing * 100)}%`}
            onChange={(v) => set({ spacing: v / 100 })}
          />
          <StyleSelect
            label="frame."
            value={logo.frame}
            onChange={(v) => set({ frame: v as LogoSettings["frame"] })}
            options={[
              { id: "none", label: "no frame." },
              { id: "line", label: "one line." },
              { id: "double", label: "double line." },
            ]}
          />
          <StyleSelect
            label="align."
            value={logo.align}
            onChange={(v) => set({ align: v as LogoSettings["align"] })}
            options={[
              { id: "left", label: "left." },
              { id: "centre", label: "centre." },
            ]}
            hint="stacked, badge and monogram are always centred."
          />
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3">
          {(
            [
              ["paper", "paper."],
              ["ink", "ink."],
              ["accent", "accent."],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="border border-[var(--border)] p-3">
              <label htmlFor={`logo-colour-${key}`} className="text-sm text-[var(--accent)]">
                {label}
              </label>
              <div className="mt-2 flex items-center gap-2">
                <input
                  id={`logo-colour-${key}`}
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(logo[key]) ? logo[key] : "#000000"}
                  onChange={(e) => set({ [key]: e.target.value })}
                  className="h-12 w-10 flex-none cursor-pointer border border-[var(--border)] bg-transparent p-0"
                />
                <span className="min-w-0 flex-1 break-all text-xs">{logo[key]}</span>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setRaw({ ...applyLogoStyle(settings, "dan", data.guide), name: logo.name, tagline: logo.tagline, layout: logo.layout, icon: logo.icon })}
          className="mt-4 border border-[var(--text)] px-4 py-2"
        >
          back to paper, ink and brick.
        </button>
      </LogoSection>

      <LogoSection title="at small sizes." hint="avatar, poster, tee, one colour. if it dies small, simplify it.">
        <Contexts data={data} settings={settings} />
      </LogoSection>

      <LogoSection title="download." hint="svg for print and design tools. png for everywhere else.">
        <div className="mt-3 flex flex-wrap gap-2">
          <DownloadButton busy={busy === "svg-guide"} onClick={() => downloadSvg("guide")} primary>
            svg.
          </DownloadButton>
          <DownloadButton busy={busy === "svg-transparent"} onClick={() => downloadSvg("transparent")}>
            svg transparent.
          </DownloadButton>
          <DownloadButton busy={busy === "svg-black"} onClick={() => downloadSvg("black")}>
            svg black.
          </DownloadButton>
          <DownloadButton busy={busy === "svg-white"} onClick={() => downloadSvg("white")}>
            svg white.
          </DownloadButton>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <DownloadButton busy={busy === "transparent-2400"} onClick={() => downloadPng("transparent", 2400, "transparent-2400")}>
            png transparent. 2400 wide.
          </DownloadButton>
          <DownloadButton busy={busy === "paper-2400"} onClick={() => downloadPng("guide", 2400, "paper-2400")}>
            png on paper.
          </DownloadButton>
          <DownloadButton busy={busy === "black-2400"} onClick={() => downloadPng("black", 2400, "black-2400")}>
            png black.
          </DownloadButton>
          <DownloadButton busy={busy === "white-2400"} onClick={() => downloadPng("white", 2400, "white-2400")}>
            png white. (for dark tees)
          </DownloadButton>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <DownloadButton
            busy={busy === "profile-1080"}
            onClick={() => downloadPng("guide", 1080, "profile-1080", { layout: "icon" }, true)}
          >
            profile picture. icon, 1080 × 1080.
          </DownloadButton>
          <DownloadButton
            busy={busy === "favicon-64"}
            onClick={() => downloadPng("guide", 64, "favicon-64", { layout: "icon" }, true)}
          >
            favicon. 64 × 64.
          </DownloadButton>
          <DownloadButton
            busy={busy === "touch-icon-180"}
            onClick={() => downloadPng("guide", 180, "touch-icon-180", { layout: "icon" }, true)}
          >
            touch icon. 180 × 180.
          </DownloadButton>
        </div>
        <p className="mt-3 text-sm text-[var(--dim)]">
          svg text stays editable and the font is embedded where possible (google or your uploaded
          file), so it opens looking right. black and white versions are one colour, for stamps,
          photocopies and one-colour print. suggested fonts are open-licence and allow logo use;
          check the individual licence before merch.
        </p>
      </LogoSection>

      <LogoSection title="saved versions." hint="save the ones you like. load one to keep working on it.">
        <button type="button" onClick={saveVariant} className="mt-3 border border-[var(--text)] px-5 py-3">
          save this version.
        </button>
        {logo.variants.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--dim)]">none saved yet.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {logo.variants.map((v) => {
              const vs = effectiveLogo(data, v);
              return (
                <div key={v.id} className="border border-[var(--border)]">
                  <div style={{ background: vs.paper }} className="p-3">
                    <LogoMark settings={vs} colourway={logoColourway(vs, "guide")} className="mx-auto max-w-[260px]" />
                  </div>
                  <p className="px-3 pt-2 text-sm">{v.label}</p>
                  <div className="flex flex-wrap gap-2 p-3">
                    <button
                      type="button"
                      onClick={() => {
                        const { id: _id, label: _label, ...rest } = v;
                        setRaw({
                          ...rest,
                          // only borrow the current file back when it is
                          // the same image/font the variant was saved with.
                          image: {
                            ...rest.image,
                            src:
                              rest.image.src ||
                              (rest.image.name && rest.image.name === logo.image.name
                                ? logo.image.src
                                : ""),
                          },
                          customFont: {
                            ...rest.customFont,
                            src:
                              rest.customFont.src ||
                              (rest.customFont.family &&
                              rest.customFont.family === logo.customFont.family
                                ? logo.customFont.src
                                : ""),
                          },
                        });
                        say(`variant loaded: ${v.label}`);
                      }}
                      className="border border-[var(--text)] px-3 py-2 text-sm"
                    >
                      load.
                    </button>
                    <button
                      type="button"
                      aria-label={`download variant ${v.label} as svg`}
                      onClick={async () => {
                        const svg = await logoSvgForDownload(vs, logoColourway(vs, "guide"));
                        downloadText(svg, `${base}-logo-${vs.layout}-variant.svg`, "image/svg+xml");
                        say("variant svg sent to downloads (check it arrived).");
                      }}
                      className="border border-[var(--text)] px-3 py-2 text-sm"
                    >
                      svg.
                    </button>
                    <button
                      type="button"
                      aria-label={`delete variant ${v.label}`}
                      onClick={() => setRaw({ variants: logo.variants.filter((x) => x.id !== v.id) })}
                      className="px-2 py-2 text-sm text-[var(--dim)] underline"
                    >
                      delete.
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </LogoSection>

      <LogoSection title="use it everywhere." hint="one logo, applied across press.">
        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              update({
                guide: {
                  ...data.guide,
                  paper: settings.paper,
                  ink: settings.ink,
                  accent: settings.accent,
                  ...(settings.fontSource === "upload"
                    ? {}
                    : { font: settings.font, fontSource: settings.fontSource }),
                  lowercase: settings.case === "lower",
                  fullStops: settings.fullStop,
                },
                logo: { ...logo, useOnSheet: true, useInPrep: true },
              });
              say(
                settings.fontSource === "upload"
                  ? "brand kit applied: colours to your guide, logo on the sheet and in the pack. your uploaded font stays on the logo itself — the guide keeps its own font."
                  : "applied: colours and font to your guide, logo on the sheet and in your pack. one look everywhere.",
              );
            }}
            className="border border-[var(--text)] px-4 py-4 text-left text-lg"
          >
            use this look everywhere. (guide, sheet and pack)
          </button>
          <Toggle
            label={logo.useOnSheet ? "on the press sheet. on. it replaces the big name." : "on the press sheet. off."}
            pressed={logo.useOnSheet}
            onClick={() => setRaw({ useOnSheet: !logo.useOnSheet })}
          />
          <Toggle
            label={
              logo.useInPrep
                ? "in your pack. on. logo files in the zip, mark on templates."
                : "in your pack. off."
            }
            pressed={logo.useInPrep}
            onClick={() => setRaw({ useInPrep: !logo.useInPrep })}
          />
        </div>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
          honest bit: press cannot clear a trademark, and a generator cannot promise nobody else uses a
          similar mark. before you print merch or register anything, search the ukipo, uspto and euipo
          registers and check similar artists. the shapes here are plain geometry, which is exactly why
          they can also look like someone else’s.
        </p>
      </LogoSection>

      <LogoSection title="icon ideas, with ai." hint="optional. the generator above is free and final. this is for sparks.">
        <AiIconIdeas data={data} settings={settings} say={say} />
      </LogoSection>
    </div>
  );
}

function LogoSection({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="mt-10 border-t border-[var(--border)] pt-5">
      <h2 className="text-2xl font-light">{title}</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">{hint}</p>
      {children}
    </section>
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

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display: string;
  onChange: (v: number) => void;
}) {
  const uid = useId().replace(/[^a-z0-9]+/gi, "");
  const id = `logo-${uid}`;
  const [draft, setDraft] = useState<string | null>(null);
  const commitDraft = () => {
    if (draft === null) return;
    const v = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
    setDraft(null);
  };
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm text-[var(--accent)]">
          {label}
        </label>
        <span className="flex items-center gap-2">
          <span className="text-sm text-[var(--dim)]">{display}</span>
          <input
            type="number"
            aria-label={`${label} exact number`}
            min={min}
            max={max}
            step={step}
            value={draft ?? value}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
            className="w-20 border border-[var(--border)] bg-transparent px-2 py-1 text-right text-base focus:border-[var(--accent)] focus:outline-none"
          />
        </span>
      </div>
      <input
        id={id}
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-[var(--accent)]"
      />
    </div>
  );
}

function DownloadButton({
  children,
  onClick,
  busy,
  primary = false,
}: {
  children: ReactNode;
  onClick: () => void;
  busy: boolean;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className={`px-4 py-3 disabled:opacity-50 ${primary ? "bg-[var(--text)] text-[var(--bg)]" : "border border-[var(--text)]"}`}
    >
      {busy ? "making it." : children}
    </button>
  );
}

// ---- contexts: avatar, poster, tee, one colour, tiny -------------------------

function Contexts({ data, settings }: { data: SheetData; settings: LogoSettings }) {
  const iconSettings = { ...settings, layout: "icon" as const };
  const release = data.release;
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <figure className="m-0 border border-[var(--border)] p-4" style={{ background: settings.paper }}>
        <div className="flex items-end gap-4">
          {[96, 48, 24].map((size) => (
            <div
              key={size}
              className="flex-none overflow-hidden rounded-full"
              style={{ width: size, height: size, background: settings.paper }}
            >
              <LogoMark settings={iconSettings} colourway={logoColourway(settings, "guide")} />
            </div>
          ))}
          <div className="min-w-0 flex-1">
            {[160, 88].map((width) => (
              <div key={width} style={{ width }} className="mb-2 max-w-full">
                <LogoMark settings={settings} colourway={logoColourway(settings, "guide")} />
              </div>
            ))}
          </div>
        </div>
        <figcaption className="mt-3 text-sm" style={{ color: settings.ink }}>
          avatar at 96, 48 and 24 pixels. logo at 160 and 88 wide.
        </figcaption>
      </figure>

      <figure className="m-0 border border-[var(--border)] p-4" style={{ background: settings.ink }}>
        <LogoMark settings={settings} colourway={logoColourway(settings, "reversed")} className="mx-auto max-w-[300px]" />
        <figcaption className="mt-3 text-sm" style={{ color: settings.paper }}>
          reversed, on ink.
        </figcaption>
      </figure>

      <figure
        className="m-0 border border-[var(--border)] p-5"
        style={{ background: settings.paper, color: settings.ink, aspectRatio: "3 / 4" }}
      >
        <div className="w-2/5">
          <LogoMark settings={settings} colourway={{ bg: null, fg: settings.ink, accent: settings.accent }} />
        </div>
        <div className="mt-10 break-words text-4xl font-light leading-tight">
          {(release.title.trim() || settings.name).toLowerCase()}
          {settings.fullStop ? "." : ""}
        </div>
        <div className="mt-3 h-1 w-16" style={{ background: settings.accent }} />
        <p className="mt-3 text-base">
          {release.kind.trim() ? `${release.kind.trim().toLowerCase()} ` : ""}
          {release.date ? `out ${displayDate(release.date)}.` : data.oneLine.trim()}
        </p>
        <figcaption className="mt-8 text-sm opacity-70">poster. logo top left, doing no shouting.</figcaption>
      </figure>

      <figure className="m-0 border border-[var(--border)] bg-[#f4f1ea] p-4">
        <div className="relative mx-auto max-w-[300px]">
          <svg viewBox="0 0 200 200" className="block w-full" aria-hidden="true">
            <path
              d="M70,18 L38,30 L14,72 L44,86 L44,182 L156,182 L156,86 L186,72 L162,30 L130,18 Q100,40 70,18 Z"
              fill="#141414"
            />
          </svg>
          <div className="absolute left-1/2 top-[34%] w-[52%] -translate-x-1/2">
            <LogoMark settings={settings} colourway={logoColourway(settings, "white")} />
          </div>
        </div>
        <figcaption className="mt-3 text-sm text-[#33302e]">tee, white one-colour print.</figcaption>
      </figure>

      <figure className="m-0 border border-[var(--border)] p-4" style={{ background: settings.paper }}>
        <div className="relative mx-auto aspect-square max-w-[300px] rounded-full bg-[#141414]">
          {[86, 74, 62].map((pct) => (
            <div
              key={pct}
              aria-hidden
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15"
              style={{ width: `${pct}%`, height: `${pct}%` }}
            />
          ))}
          <div
            className="absolute left-1/2 top-1/2 flex aspect-square w-[46%] -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full p-[7%]"
            style={{ background: settings.paper }}
          >
            <LogoMark settings={iconSettings} colourway={logoColourway(settings, "guide")} className="w-full" />
          </div>
          <div aria-hidden className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#141414]" />
        </div>
        <figcaption className="mt-3 text-sm" style={{ color: settings.ink }}>
          vinyl label. the mark alone, centre of the record.
        </figcaption>
      </figure>

      <figure
        className="m-0 flex aspect-square flex-col border border-[var(--border)] p-5"
        style={{ background: settings.ink, color: settings.paper }}
      >
        <div className="w-3/5">
          <LogoMark settings={settings} colourway={logoColourway(settings, "reversed")} />
        </div>
        <div className="mt-auto">
          <div className="break-words text-3xl font-light leading-tight">
            {(release.title.trim() || settings.name).toLowerCase()}
            {settings.fullStop ? "." : ""}
          </div>
          <p className="mt-2 text-base opacity-80">
            {release.date ? `out ${displayDate(release.date)}.` : data.oneLine.trim()}
          </p>
        </div>
        <figcaption className="mt-4 text-sm opacity-70">square post. logo, title, date. nothing else.</figcaption>
      </figure>

      <figure className="m-0 border border-[var(--border)] bg-white p-4">
        <LogoMark settings={settings} colourway={logoColourway(settings, "black")} className="mx-auto max-w-[300px]" />
        <figcaption className="mt-3 text-sm text-[#33302e]">one colour, black. stamp and photocopy test.</figcaption>
      </figure>

      <figure className="m-0 border border-[var(--border)] bg-black p-4">
        <LogoMark settings={settings} colourway={logoColourway(settings, "white")} className="mx-auto max-w-[300px]" />
        <figcaption className="mt-3 text-sm text-[#e8e2d8]">one colour, white.</figcaption>
      </figure>
    </div>
  );
}

// ---- optional ai icon ideas ----------------------------------------------------
// bring your own key, same as prep artwork. generated raster is an idea,
// never the final logo: redraw it as shapes, or trace and simplify.

type Provider = "cloudflare" | "copy";

function AiIconIdeas({
  data,
  settings,
  say,
}: {
  data: SheetData;
  settings: LogoSettings;
  say: (msg: string) => void;
}) {
  const [subject, setSubject] = useState("");
  const [provider, setProvider] = useState<Provider>("cloudflare");
  const [cfAccount, setCfAccount] = useState(() => localStorage.getItem("press.cf.account") ?? "");
  const [cfToken, setCfToken] = useState(() => localStorage.getItem("press.cf.token") ?? "");
  const [generated, setGenerated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const genre = data.prep.genre.trim();
  const fromImage = settings.image.src
    ? [
        settings.image.description.trim()
          ? `inspired by my own uploaded image: ${settings.image.description.trim()}`
          : "inspired by my own uploaded image",
        settings.image.colours.length
          ? `colours pulled from that image: ${settings.image.colours.join(", ")}`
          : "",
        "redraw it as an original simple mark, do not copy the image itself or any logo in it",
      ].filter(Boolean)
    : [];
  const prompt = [
    `minimal geometric logo icon for ${settings.name}${genre ? `, ${genre} artist` : ""}`,
    subject.trim() ? `based on ${subject.trim()}` : fromImage.length ? "" : "one bold simple shape",
    ...fromImage,
    `single colour ${settings.ink} on a plain ${settings.paper} background, accent ${settings.accent} used once at most`,
    "flat vector style, thick shapes, centred, lots of empty space around it",
    "no text, no letters, no gradients, no shadows, no mockup, no watermark, no photograph",
  ].filter(Boolean).join(". ") + ".";

  const generate = async () => {
    setNote("");
    if (provider === "copy") {
      say((await copyText(prompt)) ? "prompt copied. paste it into your image tool." : "copy didn’t work here.");
      return;
    }
    setBusy(true);
    try {
        if (!cfAccount.trim() || !cfToken.trim()) {
          setNote("add your cloudflare account id and token below, or copy the prompt and run it in your dashboard.");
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
        if (!res.ok || !image) throw new Error(json?.errors?.[0]?.message ?? `cloudflare answered ${res.status}`);
        setGenerated((prev) => {
          if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
          return `data:image/jpeg;base64,${image}`;
        });
        setNote("made with flux.1 schnell on your cloudflare account, free daily allowance. an idea, not a logo yet.");
    } catch (e) {
      setNote(
        `couldn’t generate from here (${e instanceof Error ? e.message : "network error"}). copy the prompt and run it with the provider. the vector generator above needs none of this.`,
      );
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    "w-full border border-[var(--border)] bg-transparent px-3 py-3 text-base placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none";

  return (
    <div>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
        the logo above is parametric vector, traced from your image where you gave one: free, sharp
        at any size, finished. ai can suggest an icon
        shape you had not thought of, but what comes back is a raster picture — soft edges, stray
        details, sometimes fake letters. treat it as a sketch. redraw the shape with the icons above, or
        trace it in a vector editor (inkscape trace bitmap, illustrator image trace), simplify to one
        colour, then test it at 16 pixels before you call it a logo.
      </p>
      <div className="mt-4">
        <label htmlFor="logo-ai-subject" className="text-sm text-[var(--accent)]">
          icon idea, in words. (optional)
        </label>
        <input
          id="logo-ai-subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="a house, a crane, a waveform in a circle"
          className={`${inputCls} mt-1`}
        />
      </div>
      <div className="mt-4">
        <label htmlFor="logo-ai-prompt" className="text-sm text-[var(--accent)]">
          the prompt.
        </label>
        <textarea id="logo-ai-prompt" value={prompt} readOnly rows={4} className={`${inputCls} mt-1 leading-relaxed`} />
      </div>

      <div className="mt-4 flex border border-[var(--text)]" role="group" aria-label="icon idea provider">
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
          ? "flux.1 schnell on cloudflare workers ai. bring your own key, free daily allowance, no cost to press."
            : "take the prompt to any image tool you already use."}
      </p>

      {provider === "cloudflare" && (
        <div className="mt-2 border border-[var(--border)] p-4">
          <div>
            <label htmlFor="logo-cf-account" className="text-sm text-[var(--accent)]">
              cloudflare account id.
            </label>
            <input
              id="logo-cf-account"
              value={cfAccount}
              onChange={(e) => {
                setCfAccount(e.target.value);
                localStorage.setItem("press.cf.account", e.target.value);
              }}
              placeholder="from your cloudflare dashboard"
              className={`${inputCls} mt-1`}
            />
          </div>
          <div className="mt-4">
            <label htmlFor="logo-cf-token" className="text-sm text-[var(--accent)]">
              cloudflare api token.
            </label>
            <input
              id="logo-cf-token"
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
            stored only in this browser, on this device, shared with the prep artwork tool. never sent
            anywhere except cloudflare when you press generate.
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
          disabled={busy}
          onClick={generate}
          className="flex-1 border border-[var(--text)] py-4 text-lg disabled:opacity-50"
        >
          {busy ? "generating." : provider === "copy" ? "copy prompt." : "generate an idea."}
        </button>
        <button
          type="button"
          onClick={async () => say((await copyText(prompt)) ? "prompt copied." : "copy didn’t work here.")}
          className="flex-1 border border-[var(--text)] py-4 text-lg"
        >
          copy prompt.
        </button>
      </div>
      {note && <p className="mt-3 text-sm text-[var(--dim)]">{note}</p>}

      {generated && (
        <div className="mt-4">
          <img src={generated} alt="ai icon idea, raster sketch" className="w-full max-w-sm border border-[var(--border)]" />
          <p className="mt-2 max-w-xl text-sm text-[var(--dim)]">
            raster sketch, not a final logo. pick the shape, redraw or trace it as vector, simplify,
            then rebuild it above so every size stays sharp.
          </p>
          <button
            type="button"
            onClick={async () => {
              const blob = await (await fetch(generated)).blob();
              const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
              downloadBlob(blob, `${slugify(settings.name) || "artist"}-icon-idea.${ext}`);
              say("icon idea sent to downloads (check it arrived).");
            }}
            className="mt-3 border border-[var(--text)] px-5 py-3"
          >
            download the idea.
          </button>
        </div>
      )}
    </div>
  );
}
