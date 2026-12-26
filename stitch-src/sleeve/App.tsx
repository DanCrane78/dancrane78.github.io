import { useCallback, useEffect, useRef, useState } from "react";
import { SafeAreaTopScrim, bytesToBase64 } from "../shell/sdk";
import type { Pack } from "../shell/spine";
import { api } from "./api";
import * as songPack from "./pack";

/* sleeve. — cover designer in stitch song. by dan crane.
   local and on-device: design in localStorage, image in IndexedDB. */

type LayerId = "artist" | "title" | "logo";
type Format = "square" | "story" | "post";
type FilterKind = "none" | "mono" | "duotone" | "halftone" | "faded" | "vivid";

interface Word {
  text: string; font: string; size: number; color: string;
  x: number; y: number; spacing: number; upper: boolean; show: boolean; rot: number;
}
interface Design {
  bg: string; filter: FilterKind; bright: number; contrast: number; sat: number;
  duoDark: string; duoLight: string; grain: number;
  imgScale: number; imgX: number; imgY: number;
  frame: number; frameColor: string; credits: string;
  words: Record<LayerId, Word>;
}

const PAPER = "#e8e2d8", INK = "#231a15", BRICK = "#8a5240";
const DEFAULTS: Design = {
  bg: PAPER, filter: "none", bright: 100, contrast: 100, sat: 100,
  duoDark: INK, duoLight: PAPER, grain: 0,
  imgScale: 1, imgX: 0, imgY: 0, frame: 0, frameColor: INK, credits: "",
  words: {
    artist: { text: "your name.", font: "Jost", size: 0.052, color: INK, x: 0.5, y: 0.13, spacing: 0.18, upper: false, show: true, rot: 0 },
    title: { text: "your song.", font: "Jost", size: 0.105, color: BRICK, x: 0.5, y: 0.82, spacing: 0.02, upper: false, show: true, rot: 0 },
    logo: { text: "", font: "Jost", size: 0.04, color: INK, x: 0.5, y: 0.93, spacing: 0.3, upper: false, show: true, rot: 0 },
  },
};

const FONT_GROUPS: { label: string; fonts: string[] }[] = [
  { label: "suggested.", fonts: ["Jost", "Archivo Black", "Playfair Display", "DM Serif Display", "Caveat", "Space Mono"] },
  { label: "era. up to the 1950s.", fonts: ["UnifrakturMaguntia", "Rye", "Cinzel", "Limelight", "Abril Fatface", "Special Elite", "Bebas Neue", "Pacifico"] },
  { label: "crazy.", fonts: ["Monoton", "Rubik Glitch", "Rubik Bubbles", "Faster One", "Nosifer", "Permanent Marker"] },
];
const ALL_FONTS = FONT_GROUPS.flatMap((g) => g.fonts);
const SWATCHES = [PAPER, INK, BRICK, "#ffffff", "#111111", "#c8a24a", "#31456b", "#5c7150", "#a03a2e", "#e5b8a2", "#22223b", "#f2c14e"];
const FORMATS: { id: Format; label: string; ratio: number }[] = [
  { id: "square", label: "square.", ratio: 1 },
  { id: "post", label: "post. 4:5", ratio: 4 / 5 },
  { id: "story", label: "story. 9:16", ratio: 9 / 16 },
];

interface Template { name: string; apply: (d: Design) => Design }
function styled(d: Design, p: Partial<Design>, w: Partial<Record<LayerId, Partial<Word>>>): Design {
  const words = { ...d.words };
  (Object.keys(w) as LayerId[]).forEach((k) => { words[k] = { ...words[k], ...w[k] }; });
  return { ...d, ...p, words };
}
const TEMPLATES: Template[] = [
  { name: "paper.", apply: (d) => styled(d, { bg: PAPER, filter: "none", grain: 0, frame: 0 }, { artist: { font: "Jost", color: INK, x: 0.5, y: 0.13, size: 0.052, spacing: 0.18, rot: 0 }, title: { font: "Jost", color: BRICK, x: 0.5, y: 0.82, size: 0.105, spacing: 0.02, rot: 0 }, logo: { color: INK, x: 0.5, y: 0.93 } }) },
  { name: "ink.", apply: (d) => styled(d, { bg: INK, filter: "mono", grain: 18, frame: 0 }, { artist: { font: "Jost", color: PAPER, x: 0.5, y: 0.12, spacing: 0.3 }, title: { font: "Archivo Black", color: PAPER, x: 0.5, y: 0.85, size: 0.1 }, logo: { color: BRICK, x: 0.5, y: 0.94 } }) },
  { name: "brick duo.", apply: (d) => styled(d, { bg: PAPER, filter: "duotone", duoDark: BRICK, duoLight: PAPER, grain: 10, frame: 0 }, { artist: { font: "Jost", color: INK, x: 0.5, y: 0.1, spacing: 0.25 }, title: { font: "DM Serif Display", color: INK, x: 0.5, y: 0.88, size: 0.11 }, logo: { color: BRICK, x: 0.5, y: 0.95 } }) },
  { name: "poster.", apply: (d) => styled(d, { bg: "#f2c14e", filter: "vivid", grain: 0, frame: 10, frameColor: INK }, { artist: { font: "Bebas Neue", color: INK, x: 0.5, y: 0.1, size: 0.07, spacing: 0.35, upper: true }, title: { font: "Archivo Black", color: INK, x: 0.5, y: 0.86, size: 0.12, upper: true }, logo: { color: INK, x: 0.5, y: 0.95 } }) },
  { name: "deco.", apply: (d) => styled(d, { bg: "#1d2433", filter: "duotone", duoDark: "#1d2433", duoLight: "#c8a24a", grain: 0, frame: 6, frameColor: "#c8a24a" }, { artist: { font: "Limelight", color: "#c8a24a", x: 0.5, y: 0.12, size: 0.055, spacing: 0.15, upper: true }, title: { font: "Limelight", color: "#e8e2d8", x: 0.5, y: 0.85, size: 0.09, upper: true }, logo: { color: "#c8a24a", x: 0.5, y: 0.94 } }) },
  { name: "typewriter.", apply: (d) => styled(d, { bg: "#efe9dc", filter: "faded", grain: 28, frame: 0 }, { artist: { font: "Special Elite", color: INK, x: 0.16, y: 0.1, size: 0.045, spacing: 0 }, title: { font: "Special Elite", color: INK, x: 0.5, y: 0.87, size: 0.085 }, logo: { font: "Special Elite", color: BRICK, x: 0.84, y: 0.94 } }) },
  { name: "western.", apply: (d) => styled(d, { bg: "#e3d3ae", filter: "halftone", duoDark: "#4a2c17", duoLight: "#e3d3ae", grain: 14, frame: 8, frameColor: "#4a2c17" }, { artist: { font: "Rye", color: "#4a2c17", x: 0.5, y: 0.11, size: 0.055, upper: true }, title: { font: "Rye", color: "#a03a2e", x: 0.5, y: 0.86, size: 0.1, upper: true }, logo: { color: "#4a2c17", x: 0.5, y: 0.94 } }) },
  { name: "glitch.", apply: (d) => styled(d, { bg: "#0d0d12", filter: "duotone", duoDark: "#0d0d12", duoLight: "#7ee0c3", grain: 22, frame: 0 }, { artist: { font: "Space Mono", color: "#7ee0c3", x: 0.5, y: 0.1, size: 0.045, spacing: 0.3, upper: true }, title: { font: "Rubik Glitch", color: "#ffffff", x: 0.5, y: 0.84, size: 0.11 }, logo: { color: "#7ee0c3", x: 0.5, y: 0.94 } }) },
  { name: "script.", apply: (d) => styled(d, { bg: PAPER, filter: "faded", grain: 8, frame: 0 }, { artist: { font: "Jost", color: INK, x: 0.5, y: 0.1, spacing: 0.35, upper: true, size: 0.04 }, title: { font: "Pacifico", color: BRICK, x: 0.5, y: 0.83, size: 0.11, rot: -3 }, logo: { color: INK, x: 0.5, y: 0.94 } }) },
  { name: "hand.", apply: (d) => styled(d, { bg: "#f6f1e7", filter: "none", grain: 6, frame: 0 }, { artist: { font: "Permanent Marker", color: INK, x: 0.3, y: 0.12, size: 0.055, rot: -2 }, title: { font: "Caveat", color: BRICK, x: 0.5, y: 0.84, size: 0.14, rot: -2 }, logo: { color: INK, x: 0.7, y: 0.94 } }) },
];

/* a template is a whole look, not a layer over the last one: adjustments,
   hidden words, tilts and capitals reset before it applies, so every
   template looks the same whenever you tap it. your words and image stay. */
function applyTemplate(d: Design, t: Template): Design {
  const base = styled(d,
    { bright: 100, contrast: 100, sat: 100, duoDark: INK, duoLight: PAPER },
    {
      artist: { show: true, upper: false, rot: 0, spacing: 0.18, size: 0.052 },
      title: { show: true, upper: false, rot: 0, spacing: 0.02, size: 0.105 },
      logo: { show: true, upper: false, rot: 0, spacing: 0.3, size: 0.04, font: "Jost" },
    });
  return t.apply(base);
}

/* ---------- drawing ---------- */
function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const v = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
function rng(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function luminance(hex: string): number {
  const [r, g, b] = hexRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}
function drawHouse(ctx: CanvasRenderingContext2D, W: number, H: number, d: Design) {
  const s = Math.min(W, H) * 0.44 * d.imgScale;
  const cx = W / 2 + d.imgX * W, cy = H * 0.56 + d.imgY * H;
  const darkBg = luminance(d.bg) < 0.25;
  const line = darkBg ? PAPER : INK;
  ctx.save(); ctx.translate(cx, cy);
  ctx.strokeStyle = line; ctx.lineWidth = s * 0.012; ctx.lineCap = "square";
  // smoke
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(s * 0.24 + i * s * 0.05, -s * 0.58 - i * s * 0.12, s * (0.04 + i * 0.018), 0, Math.PI * 2); ctx.stroke(); }
  // chimney + roof + body
  ctx.fillStyle = BRICK; ctx.fillRect(s * 0.18, -s * 0.52, s * 0.12, s * 0.3);
  ctx.beginPath(); ctx.moveTo(-s * 0.46, -s * 0.12); ctx.lineTo(0, -s * 0.5); ctx.lineTo(s * 0.46, -s * 0.12); ctx.closePath(); ctx.fillStyle = line; ctx.fill();
  ctx.fillStyle = BRICK; ctx.fillRect(-s * 0.36, -s * 0.12, s * 0.72, s * 0.56);
  ctx.fillStyle = PAPER; ctx.fillRect(-s * 0.09, s * 0.08, s * 0.18, s * 0.36);
  ctx.fillRect(-s * 0.28, s * 0.02, s * 0.13, s * 0.13); ctx.fillRect(s * 0.15, s * 0.02, s * 0.13, s * 0.13);
  ctx.strokeStyle = line; ctx.beginPath(); ctx.moveTo(-s * 0.62, s * 0.44); ctx.lineTo(s * 0.62, s * 0.44); ctx.stroke();
  ctx.restore();
}

function drawImage(ctx: CanvasRenderingContext2D, W: number, H: number, d: Design, img: HTMLImageElement) {
  const base = Math.max(W / img.naturalWidth, H / img.naturalHeight) * d.imgScale;
  const dw = img.naturalWidth * base, dh = img.naturalHeight * base;
  const dx = (W - dw) / 2 + d.imgX * W, dy = (H - dh) / 2 + d.imgY * H;
  const adj = `brightness(${d.bright}%) contrast(${d.contrast}%) saturate(${d.sat}%)`;
  if (d.filter === "duotone" || d.filter === "halftone") {
    const cap = W > 1200 ? 3200 : Math.max(320, Math.round(W * 1.6)), k = Math.min(1, cap / Math.max(dw, dh));
    const off = document.createElement("canvas");
    off.width = Math.max(2, Math.round(dw * k)); off.height = Math.max(2, Math.round(dh * k));
    const octx = off.getContext("2d"); if (!octx) return;
    octx.filter = adj; octx.drawImage(img, 0, 0, off.width, off.height); octx.filter = "none";
    const [dr, dg, db] = hexRgb(d.duoDark), [lr, lg, lb] = hexRgb(d.duoLight);
    if (d.filter === "duotone") {
      const data = octx.getImageData(0, 0, off.width, off.height), px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        const lum = (0.2126 * (px[i] ?? 0) + 0.7152 * (px[i + 1] ?? 0) + 0.0722 * (px[i + 2] ?? 0)) / 255;
        px[i] = dr + (lr - dr) * lum; px[i + 1] = dg + (lg - dg) * lum; px[i + 2] = db + (lb - db) * lum;
      }
      octx.putImageData(data, 0, 0);
      ctx.drawImage(off, dx, dy, dw, dh);
    } else {
      const data = octx.getImageData(0, 0, off.width, off.height).data;
      ctx.save(); ctx.beginPath(); ctx.rect(dx, dy, dw, dh); ctx.clip();
      ctx.fillStyle = d.duoLight; ctx.fillRect(dx, dy, dw, dh);
      ctx.fillStyle = d.duoDark;
      const cell = Math.max(3, W / 110), scaleX = off.width / dw, scaleY = off.height / dh;
      for (let y = cell / 2; y < dh; y += cell) for (let x = cell / 2; x < dw; x += cell) {
        const sx = Math.min(off.width - 1, Math.floor(x * scaleX)), sy = Math.min(off.height - 1, Math.floor(y * scaleY));
        const i = (sy * off.width + sx) * 4;
        const lum = (0.2126 * (data[i] ?? 0) + 0.7152 * (data[i + 1] ?? 0) + 0.0722 * (data[i + 2] ?? 0)) / 255;
        const r = (1 - lum) * cell * 0.52;
        if (r > 0.4) { ctx.beginPath(); ctx.arc(dx + x, dy + y, r, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.restore();
    }
    return;
  }
  const extra = d.filter === "mono" ? " grayscale(100%)" : d.filter === "faded" ? " sepia(35%) saturate(70%) brightness(106%)" : d.filter === "vivid" ? " saturate(160%) contrast(108%)" : "";
  ctx.save(); ctx.filter = adj + extra; ctx.drawImage(img, dx, dy, dw, dh); ctx.restore();
}

export interface Box { x: number; y: number; w: number; h: number; cx: number; cy: number; rot: number }
function draw(ctx: CanvasRenderingContext2D, W: number, H: number, d: Design, img: HTMLImageElement | null, opts: { guides?: boolean; selected?: LayerId } = {}): Record<LayerId, Box> {
  ctx.fillStyle = d.bg; ctx.fillRect(0, 0, W, H);
  if (img) drawImage(ctx, W, H, d, img); else drawHouse(ctx, W, H, d);
  if (d.grain > 0) {
    /* same coverage at any size, so preview and export agree */
    const rand = rng(42), n = Math.round(d.grain * 75.4 * (H / W)), dot = Math.max(0.6, W / 1400);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = rand() > 0.5 ? "rgba(35,26,21,0.20)" : "rgba(246,241,231,0.20)";
      ctx.fillRect(rand() * W, rand() * H, dot, dot);
    }
  }
  if (d.frame > 0) {
    ctx.strokeStyle = d.frameColor; ctx.lineWidth = (d.frame / 1000) * W * 2;
    const inset = W * 0.035; ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
  }
  const boxes = {} as Record<LayerId, Box>;
  (Object.keys(d.words) as LayerId[]).forEach((id) => {
    const w = d.words[id];
    const text = w.upper ? w.text.toUpperCase() : w.text;
    const lines = text.split("\n");
    ctx.save();
    let px = w.size * W;
    ctx.font = `${px}px "${w.font}", "Jost", sans-serif`;
    (ctx as unknown as { letterSpacing: string }).letterSpacing = `${w.spacing * px}px`;
    let tw = Math.max(0, ...lines.map((line) => ctx.measureText(line).width));
    /* long words shrink to fit the cover instead of running off the edge */
    if (tw > W * 0.92) {
      px = px * ((W * 0.92) / tw);
      ctx.font = `${px}px "${w.font}", "Jost", sans-serif`;
      (ctx as unknown as { letterSpacing: string }).letterSpacing = `${w.spacing * px}px`;
      tw = Math.max(0, ...lines.map((line) => ctx.measureText(line).width));
    }
    const lineH = px * 1.08, totalH = lineH * lines.length;
    boxes[id] = { x: w.x * W - tw / 2, y: w.y * H - totalH / 2, w: tw, h: totalH, cx: w.x * W, cy: w.y * H, rot: w.rot };
    if (w.show && text.trim()) {
      ctx.translate(w.x * W, w.y * H); ctx.rotate((w.rot * Math.PI) / 180);
      ctx.fillStyle = w.color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      lines.forEach((line, i) => ctx.fillText(line, 0, (i - (lines.length - 1) / 2) * lineH));
    }
    ctx.restore();
  });
  if (opts.guides) {
    ctx.save(); ctx.strokeStyle = BRICK; ctx.lineWidth = Math.max(1, W / 500); ctx.setLineDash([W / 90, W / 90]);
    ctx.strokeRect(W * 0.07, H * 0.07, W * 0.86, H * 0.86);
    ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
    ctx.restore();
  }
  if (opts.selected) {
    const b = boxes[opts.selected];
    if (b && d.words[opts.selected].text.trim()) {
      ctx.save(); ctx.strokeStyle = BRICK; ctx.lineWidth = Math.max(1.5, W / 400); ctx.setLineDash([W / 70, W / 100]);
      ctx.translate(b.cx, b.cy); ctx.rotate((b.rot * Math.PI) / 180);
      ctx.strokeRect(-b.w / 2 - W * 0.015, -b.h / 2 - W * 0.012, b.w + W * 0.03, b.h + W * 0.024); ctx.restore();
    }
  }
  return boxes;
}

/* ---------- IndexedDB for the image ---------- */
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open("sleeve", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("img");
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
interface StoredVariant { blob: Blob; label: string; prompt: string }
async function idbPut(key: string, value: Blob | StoredVariant[] | null) {
  const db = await idb();
  return new Promise<void>((res, rej) => {
    const tx = db.transaction("img", "readwrite");
    if (value) tx.objectStore("img").put(value, key); else tx.objectStore("img").delete(key);
    tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
  });
}
async function idbSet(blob: Blob | null) { return idbPut("current", blob); }
async function idbGetKey<T>(key: string): Promise<T | null> {
  const db = await idb();
  return new Promise((res, rej) => {
    const rq = db.transaction("img").objectStore("img").get(key);
    rq.onsuccess = () => { if (rq.result == null) res(null); else StitchSpine.fresh(rq.result as T).then(res, rej); }; rq.onerror = () => rej(rq.error);
  });
}
async function idbGet(): Promise<Blob | null> { return idbGetKey<Blob>("current"); }

/* a saved design is untrusted input: an old version, a half-written save or
   a hand-edited value must never crash the cover or paint nonsense. every
   field is checked and clamped, anything wrong falls back to the example. */
function cleanNum(v: unknown, fallback: number, min: number, max: number): number {
  return typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}
function cleanColor(v: unknown, fallback: string): string {
  return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
}
function cleanWord(v: unknown, fallback: Word): Word {
  const w = (v && typeof v === "object" ? v : {}) as Partial<Word>;
  return {
    text: typeof w.text === "string" ? w.text.slice(0, 240) : fallback.text,
    font: typeof w.font === "string" && ALL_FONTS.includes(w.font) ? w.font : fallback.font,
    size: cleanNum(w.size, fallback.size, 0.02, 0.24),
    color: cleanColor(w.color, fallback.color),
    x: cleanNum(w.x, fallback.x, -0.05, 1.05),
    y: cleanNum(w.y, fallback.y, -0.05, 1.05),
    spacing: cleanNum(w.spacing, fallback.spacing, -0.05, 0.6),
    upper: typeof w.upper === "boolean" ? w.upper : fallback.upper,
    show: typeof w.show === "boolean" ? w.show : fallback.show,
    rot: cleanNum(w.rot, fallback.rot, -20, 20),
  };
}
function cleanDesign(input: unknown): Design {
    const p = (input && typeof input === "object" ? input : {}) as Partial<Design>;
    const filters: FilterKind[] = ["none", "mono", "duotone", "halftone", "faded", "vivid"];
    return {
      bg: cleanColor(p.bg, DEFAULTS.bg),
      filter: p.filter && filters.includes(p.filter) ? p.filter : DEFAULTS.filter,
      bright: cleanNum(p.bright, 100, 40, 170),
      contrast: cleanNum(p.contrast, 100, 40, 180),
      sat: cleanNum(p.sat, 100, 0, 220),
      duoDark: cleanColor(p.duoDark, INK),
      duoLight: cleanColor(p.duoLight, PAPER),
      grain: cleanNum(p.grain, 0, 0, 60),
      imgScale: cleanNum(p.imgScale, 1, 0.3, 4),
      imgX: cleanNum(p.imgX, 0, -0.65, 0.65),
      imgY: cleanNum(p.imgY, 0, -0.65, 0.65),
      frame: cleanNum(p.frame, 0, 0, 16),
      frameColor: cleanColor(p.frameColor, INK),
      credits: typeof p.credits === "string" ? p.credits.slice(0, 4000) : "",
      words: {
        artist: cleanWord(p.words?.artist, DEFAULTS.words.artist),
        title: cleanWord(p.words?.title, DEFAULTS.words.title),
        logo: cleanWord(p.words?.logo, DEFAULTS.words.logo),
      },
    };
}
function loadDesign(): Design {
  try {
    const raw = localStorage.getItem("sleeve-design-v1");
    if (!raw) return DEFAULTS;
    return cleanDesign(JSON.parse(raw));
  } catch { return DEFAULTS; }
}

/* honest outcomes only: a share that fails is a failure with the file
   kept ready to retry, never a silent download claimed as saved. a
   download cannot be verified from here, so it says started, not saved. */
interface ShareResult { status: "shared" | "download-started" | "cancelled" | "failed"; message: string }
async function shareOrDownload(blob: Blob, name: string): Promise<ShareResult> {
  const file = new File([blob], name, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title: name });
      return { status: "shared", message: "share finished. check where you saved it." };
    } catch (e) {
      /* cancelling the share sheet means cancel, not download instead */
      if (e instanceof DOMException && e.name === "AbortError") {
        return { status: "cancelled", message: "share cancelled. nothing saved." };
      }
      return { status: "failed", message: "share did not open here. the file is ready below. tap try again." };
    }
  }
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return { status: "download-started", message: `download started as ${name}. check your downloads or files. if it is not there, tap try again below.` };
  } catch {
    return { status: "failed", message: "download did not start here. the file is ready below. tap try again." };
  }
}

async function blobToB64(blob: Blob): Promise<string> {
  return bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
}
function b64ToBlob(data: unknown, type: unknown): Blob | null {
  if (typeof data !== "string" || typeof type !== "string" || !type.startsWith("image/")) return null;
  if (data.length > 60_000_000 || !/^[A-Za-z0-9+/=\s]+$/.test(data)) return null;
  try {
    const bin = atob(data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type });
  } catch { return null; }
}

/* ---------- free flux. bring your own cloudflare key. ---------- */
const FLUX_MOODS = ["quiet.", "tender.", "joyful.", "eerie.", "bold.", "restless.", "lonely.", "hopeful."];
const FLUX_STYLES: { label: string; prompt: string }[] = [
  { label: "photo.", prompt: "photograph, natural light, honest and unposed" },
  { label: "illustration.", prompt: "flat illustration, simple shapes, lots of empty space" },
  { label: "print poster.", prompt: "screen-printed poster, limited colours, visible ink texture" },
  { label: "1920s deco.", prompt: "1920s art deco poster, geometric shapes, gold and deep ink" },
  { label: "1930s travel poster.", prompt: "1930s travel poster, flat colour, clean shapes" },
  { label: "1940s pulp.", prompt: "1940s pulp magazine cover painting, dramatic light" },
  { label: "1950s record sleeve.", prompt: "1950s jazz record sleeve design, abstract shapes, muted colour" },
  { label: "crazy. glitch.", prompt: "glitch art, broken pixels, scan lines, corrupted image" },
  { label: "crazy. neon.", prompt: "neon signs at night, wet pavement reflections, saturated colour" },
  { label: "crazy. collage.", prompt: "cut paper collage, torn edges, mismatched scales, photocopied texture" },
  { label: "crazy. dream.", prompt: "surreal dream scene, impossible scale, soft fog" },
];
const FLUX_COLOURS: { label: string; prompt: string }[] = [
  { label: "paper, ink, brick.", prompt: "paper cream, dark ink brown and brick red only" },
  { label: "black and white.", prompt: "black and white only" },
  { label: "warm.", prompt: "warm amber, rust and cream colours" },
  { label: "cold.", prompt: "cold blue, grey and pale green colours" },
  { label: "vivid.", prompt: "vivid saturated colours" },
  { label: "faded.", prompt: "faded sun-bleached colours" },
  { label: "any.", prompt: "" },
];
interface Variant { url: string; blob: Blob; label: string; prompt: string }
function b64Blob(b64: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: "image/jpeg" });
}
function stored(key: string): string {
  try { return localStorage.getItem(key) ?? ""; } catch { return ""; }
}

/* format, guides, layer and the flux builder persist too, so a reload
   picks up where you left off. the cloudflare key is never part of
   settings or of a project backup. */
interface Settings {
  format: Format; guides: boolean; layer: LayerId;
  fluxSubject: string; fluxMood: string; fluxStyle: string; fluxColours: string;
  fluxNoText: boolean; fluxNoFaces: boolean; fluxSpace: boolean;
  fluxCount: number; fluxSteps: number; fluxPromptEdit: string | null;
  generatedPrompt: string;
}
const DEFAULT_SETTINGS: Settings = {
  format: "square", guides: false, layer: "title",
  fluxSubject: "", fluxMood: "quiet.", fluxStyle: FLUX_STYLES[1]!.label,
  fluxColours: FLUX_COLOURS[0]!.label, fluxNoText: true, fluxNoFaces: true,
  fluxSpace: true, fluxCount: 4, fluxSteps: 4, fluxPromptEdit: null,
  generatedPrompt: "",
};
function cleanSettings(input: unknown): Settings {
  const v = (input && typeof input === "object" ? input : {}) as Partial<Settings>;
  const str = (x: unknown, fallback: string, max: number) => typeof x === "string" ? x.slice(0, max) : fallback;
  const bool = (x: unknown, fallback: boolean) => typeof x === "boolean" ? x : fallback;
  return {
    format: v.format === "post" || v.format === "story" ? v.format : "square",
    guides: bool(v.guides, false),
    layer: v.layer === "artist" || v.layer === "logo" ? v.layer : "title",
    fluxSubject: str(v.fluxSubject, "", 600),
    fluxMood: FLUX_MOODS.includes(v.fluxMood ?? "") ? (v.fluxMood as string) : DEFAULT_SETTINGS.fluxMood,
    fluxStyle: FLUX_STYLES.some((x) => x.label === v.fluxStyle) ? (v.fluxStyle as string) : DEFAULT_SETTINGS.fluxStyle,
    fluxColours: FLUX_COLOURS.some((x) => x.label === v.fluxColours) ? (v.fluxColours as string) : DEFAULT_SETTINGS.fluxColours,
    fluxNoText: bool(v.fluxNoText, true),
    fluxNoFaces: bool(v.fluxNoFaces, true),
    fluxSpace: bool(v.fluxSpace, true),
    fluxCount: v.fluxCount === 1 || v.fluxCount === 2 ? v.fluxCount : 4,
    fluxSteps: v.fluxSteps === 8 ? 8 : 4,
    fluxPromptEdit: typeof v.fluxPromptEdit === "string" ? v.fluxPromptEdit.slice(0, 2048) : null,
    generatedPrompt: str(v.generatedPrompt, "", 2048),
  };
}
function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem("sleeve-settings-v1");
    return raw ? cleanSettings(JSON.parse(raw)) : DEFAULT_SETTINGS;
  } catch { return DEFAULT_SETTINGS; }
}
const INITIAL_SETTINGS = loadSettings();

interface PendingProject {
  design: Design; settings: Settings; imageBlob: Blob | null;
  variants: Variant[]; exportedAt: string; skippedVariants: number;
}

function TemplateThumb({ t, design, img, tick }: { t: Template; design: Design; img: HTMLImageElement | null; tick: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) draw(ctx, 180, 180, applyTemplate(design, t), img, {});
  }, [t, design, img, tick]);
  return <canvas ref={ref} width={180} height={180} aria-hidden="true" className="block aspect-square w-full" />;
}

interface Snap { design: Design; blob: Blob | null; has: boolean; format?: Format; variants?: Variant[]; settings?: Settings }

export function App() {
  const [design, setDesign] = useState<Design>(loadDesign);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [format, setFormat] = useState<Format>(INITIAL_SETTINGS.format);
  const [sheet, setSheet] = useState<null | "image" | "words" | "export">(null);
  const [history, setHistory] = useState<Snap[]>([]);
  /* separate save states: a design save succeeding must never clear an
     image, settings or variants failure, and every failure stays on
     screen until that same save later succeeds. */
  const [designSaving, setDesignSaving] = useState(false);
  const [imageSaving, setImageSaving] = useState(false);
  const [designError, setDesignError] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [settingsError, setSettingsError] = useState(false);
  const [variantError, setVariantError] = useState(false);
  const [readyFile, setReadyFile] = useState<{ blob: Blob; name: string } | null>(null);
  const [exportReadyKey, setExportReadyKey] = useState("");
  const [pendingProject, setPendingProject] = useState<PendingProject | null>(null);
  const [projectBusy, setProjectBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [thumbDesign, setThumbDesign] = useState<Design>(design);
  const [confirm, setConfirm] = useState<null | "remove" | "reset" | "forget">(null);
  const [fluxOpen, setFluxOpen] = useState(false);
  const [keyOpen, setKeyOpen] = useState(false);
  const [fontTick, setFontTick] = useState(0);
  const [coverArea, setCoverArea] = useState({ w: 360, h: 360 });
  const [layer, setLayer] = useState<LayerId>(INITIAL_SETTINGS.layer);
  /* full screen is an overlay on top of the page, never a replacement:
     closing it returns to the same sheet, scroll place and selection. */
  const [full, setFull] = useState(false);
  const [fsSel, setFsSel] = useState<LayerId | "image">("title");
  const [fsArea, setFsArea] = useState({ w: 360, h: 520 });
  const [guides, setGuides] = useState(INITIAL_SETTINGS.guides);
  const [notice, setNotice] = useState("");
  const [palette, setPalette] = useState<string[]>([]);
  const [fluxSubject, setFluxSubject] = useState(INITIAL_SETTINGS.fluxSubject);
  const [fluxMood, setFluxMood] = useState(INITIAL_SETTINGS.fluxMood);
  const [fluxStyle, setFluxStyle] = useState(INITIAL_SETTINGS.fluxStyle);
  const [fluxColours, setFluxColours] = useState(INITIAL_SETTINGS.fluxColours);
  const [fluxNoText, setFluxNoText] = useState(INITIAL_SETTINGS.fluxNoText);
  const [fluxNoFaces, setFluxNoFaces] = useState(INITIAL_SETTINGS.fluxNoFaces);
  const [fluxSpace, setFluxSpace] = useState(INITIAL_SETTINGS.fluxSpace);
  const [fluxCount, setFluxCount] = useState(INITIAL_SETTINGS.fluxCount);
  const [fluxSteps, setFluxSteps] = useState(INITIAL_SETTINGS.fluxSteps);
  const [fluxPromptEdit, setFluxPromptEdit] = useState<string | null>(INITIAL_SETTINGS.fluxPromptEdit);
  const [cfAccount, setCfAccount] = useState(() => stored("sleeve-cf-account"));
  const [cfToken, setCfToken] = useState(() => stored("sleeve-cf-token"));
  const [showToken, setShowToken] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [generatedPrompt, setGeneratedPrompt] = useState(INITIAL_SETTINGS.generatedPrompt);
  /* the song pack: what came in stays whole beside the cover, and goes back out */
  const [packIn, setPackIn] = useState<Pack | null>(null);
  const [packReady, setPackReady] = useState<{ file: File; of: Design; img: number } | null>(null);
  const [packBefore, setPackBefore] = useState<string | null>(null);
  const [packBusy, setPackBusy] = useState(false);
  const packFileRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fsCanvasRef = useRef<HTMLCanvasElement>(null);
  const fsAreaRef = useRef<HTMLDivElement>(null);
  const nativeFull = useRef(false);
  const coverAreaRef = useRef<HTMLDivElement>(null);
  const boxesRef = useRef<Record<LayerId, Box> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const projectFileRef = useRef<HTMLInputElement>(null);
  const idbQueue = useRef<Promise<void>>(Promise.resolve());
  const idbPending = useRef(0);
  const variantsTouched = useRef(false);
  const imgVersion = useRef(0);
  const exportCache = useRef(new Map<string, { blob: Blob; name: string; fontMissing: boolean }>());
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const blobRef = useRef<Blob | null>(null);
  const imgUrlRef = useRef<string | null>(null);
  const loadToken = useRef(0);
  const fullBtnRef = useRef<HTMLButtonElement>(null);
  const backBtnRef = useRef<HTMLButtonElement>(null);
  const fsDialogRef = useRef<HTMLDivElement>(null);
  const committedRef = useRef<Snap>({ design, blob: null, has: false });
  const firstSave = useRef(true);
  const drag = useRef<{ mode: "word" | "image" | "pinch"; id?: LayerId; lastX: number; lastY: number; pinchDist?: number; pinchMid?: { x: number; y: number }; startX: number; startY: number; moved: boolean }>({ mode: "image", lastX: 0, lastY: 0, startX: 0, startY: 0, moved: false });

  const ratio = FORMATS.find((f) => f.id === format)?.ratio ?? 1;
  const PW = 900, PH = Math.round(PW / ratio);

  useEffect(() => {
    try { localStorage.setItem("sleeve-design-v1", JSON.stringify(design)); setDesignError(false); }
    catch { setDesignError(true); }
    if (firstSave.current) { firstSave.current = false; return; }
    setDesignSaving(true);
    const t = setTimeout(() => setDesignSaving(false), 450);
    return () => clearTimeout(t);
  }, [design]);

  useEffect(() => {
    const settings: Settings = {
      format, guides, layer, fluxSubject, fluxMood, fluxStyle, fluxColours,
      fluxNoText, fluxNoFaces, fluxSpace, fluxCount, fluxSteps, fluxPromptEdit,
      generatedPrompt,
    };
    try { localStorage.setItem("sleeve-settings-v1", JSON.stringify(settings)); setSettingsError(false); }
    catch { setSettingsError(true); }
  }, [format, guides, layer, fluxSubject, fluxMood, fluxStyle, fluxColours,
    fluxNoText, fluxNoFaces, fluxSpace, fluxCount, fluxSteps, fluxPromptEdit, generatedPrompt]);

  /* undo: when edits settle, the previous settled state goes on the stack */
  useEffect(() => {
    if (design === committedRef.current.design) return;
    const t = setTimeout(() => {
      const prev = committedRef.current;
      setHistory((h) => [...h.slice(-19), prev]);
      committedRef.current = { design, blob: blobRef.current, has: !!blobRef.current };
    }, 350);
    return () => clearTimeout(t);
  }, [design]);

  /* redraw once the words' fonts arrive, so preview matches export */
  useEffect(() => {
    let live = true;
    Promise.all(Object.values(design.words).map((w) => document.fonts.load(`40px "${w.font}"`).catch(() => [])))
      .then(() => { if (live) setFontTick((t) => t + 1); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design.words.artist.font, design.words.title.font, design.words.logo.font]);

  useEffect(() => {
    if (sheet !== "image") return;
    let live = true;
    Promise.all(ALL_FONTS.map((f) => document.fonts.load(`40px "${f}"`).catch(() => [])))
      .then(() => { if (live) setFontTick((t) => t + 1); });
    return () => { live = false; };
  }, [sheet]);

  /* template thumbnails redraw from a settled snapshot, so dragging a
     slider never repaints ten covers per frame */
  useEffect(() => {
    if (sheet !== "image") return;
    const t = setTimeout(() => setThumbDesign(design), 350);
    return () => clearTimeout(t);
  }, [design, sheet]);

  /* every IndexedDB write goes through one queue, in order, so a slow
     earlier save can never land after a newer one and resurrect it. */
  const enqueueIdb = useCallback((job: () => Promise<boolean>): Promise<boolean> => {
    idbPending.current++;
    setImageSaving(true);
    const run = idbQueue.current.then(job, job);
    idbQueue.current = run.then(() => undefined, () => undefined);
    return run.finally(() => {
      idbPending.current--;
      if (idbPending.current <= 0) setImageSaving(false);
    });
  }, []);

  const persistImage = useCallback((blob: Blob | null): Promise<boolean> =>
    enqueueIdb(async () => {
      try { await idbSet(blob); setImageError(false); return true; }
      catch { setImageError(true); return false; }
    }), [enqueueIdb]);

  const persistVariants = useCallback((list: Variant[]): Promise<boolean> =>
    enqueueIdb(async () => {
      try {
        await idbPut("variants", list.map((v) => ({ blob: v.blob, label: v.label, prompt: v.prompt })));
        setVariantError(false); return true;
      } catch { setVariantError(true); return false; }
    }), [enqueueIdb]);

  const replaceVariants = useCallback((next: Variant[], persist = true) => {
    variantsTouched.current = true;
    setVariants((old) => {
      old.forEach((v) => { if (!next.some((n) => n.url === v.url)) URL.revokeObjectURL(v.url); });
      return next;
    });
    if (persist) void persistVariants(next);
  }, [persistVariants]);

  /* variants made last time come back too, unless new ones were made
     before the saved ones finished loading. */
  useEffect(() => {
    idbGetKey<StoredVariant[]>("variants").then((list) => {
      if (!Array.isArray(list) || variantsTouched.current) return;
      const clean = list
        .filter((v) => v && v.blob instanceof Blob && v.blob.type.startsWith("image/"))
        .slice(0, 8)
        .map((v) => ({
          blob: v.blob,
          url: URL.createObjectURL(v.blob),
          label: typeof v.label === "string" ? v.label.slice(0, 80) : "variant.",
          prompt: typeof v.prompt === "string" ? v.prompt.slice(0, 2048) : "",
        }));
      if (clean.length) setVariants(clean);
    }).catch(() => setVariantError(true));
  }, []);

  /* decode first, commit second: a file this phone cannot open (heic on
     some browsers, a corrupt download) never overwrites the saved image,
     and a slow load can never resurrect an image already removed. */
  const decodeBlob = useCallback((blob: Blob): Promise<HTMLImageElement | null> => {
    const url = URL.createObjectURL(blob);
    return new Promise((res) => {
      const el = new Image();
      el.onload = () => {
        if (el.naturalWidth < 2 || el.naturalHeight < 2) { URL.revokeObjectURL(url); res(null); return; }
        if (imgUrlRef.current) URL.revokeObjectURL(imgUrlRef.current);
        imgUrlRef.current = url;
        res(el);
      };
      el.onerror = () => { URL.revokeObjectURL(url); res(null); };
      el.src = url;
    });
  }, []);

  const applyLoadedImage = useCallback((el: HTMLImageElement, blob: Blob) => {
    imgVersion.current++;
    blobRef.current = blob;
    setImg(el);
    const c = document.createElement("canvas"); c.width = 48; c.height = 48;
    const cx = c.getContext("2d");
    if (cx) {
      try {
        cx.drawImage(el, 0, 0, 48, 48);
        const px = cx.getImageData(0, 0, 48, 48).data, buckets = new Map<string, number>();
        for (let i = 0; i < px.length; i += 16) {
          if ((px[i + 3] ?? 0) < 128) continue;
          const key = [px[i] ?? 0, px[i + 1] ?? 0, px[i + 2] ?? 0].map((v) => Math.round(v / 32) * 32).join(",");
          buckets.set(key, (buckets.get(key) ?? 0) + 1);
        }
        setPalette([...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => "#" + k.split(",").map((v) => Math.min(255, Number(v)).toString(16).padStart(2, "0")).join("")));
      } catch { setPalette([]); }
    }
  }, []);

  const setImageFromBlob = useCallback(async (blob: Blob, initial = false): Promise<boolean> => {
    const token = ++loadToken.current;
    const el = await decodeBlob(blob);
    if (!el || token !== loadToken.current) return false;
    applyLoadedImage(el, blob);
    if (initial) committedRef.current = { ...committedRef.current, blob, has: true };
    return true;
  }, [decodeBlob, applyLoadedImage]);

  const clearImage = useCallback(() => {
    imgVersion.current++;
    loadToken.current++;
    blobRef.current = null;
    setImg(null); setPalette([]);
  }, []);

  /* the saved image loads once, and only if nothing newer has replaced it */
  useEffect(() => {
    const token = loadToken.current;
    idbGet().then((b) => {
      if (b && token === loadToken.current && !blobRef.current) void setImageFromBlob(b, true);
    }).catch(() => setImageError(true));
  }, [setImageFromBlob]);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    let live = true;
    const render = () => { if (live) boxesRef.current = draw(ctx, PW, PH, design, img, { guides, selected: sheet === "words" ? layer : undefined }); };
    render();
    document.fonts?.ready.then(render).catch(() => {});
    return () => { live = false; };
  }, [design, img, PW, PH, guides, layer, sheet, fontTick]);

  /* the cover fills whatever space the sheet leaves it */
  useEffect(() => {
    const el = coverAreaRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setCoverArea({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setCoverArea({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  /* full screen: same drawing, as big as the phone allows, selected layer outlined */
  useEffect(() => {
    if (!full) return;
    const canvas = fsCanvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    let live = true;
    const render = () => { if (live) boxesRef.current = draw(ctx, PW, PH, design, img, { guides, selected: fsSel !== "image" ? fsSel : undefined }); };
    render();
    document.fonts?.ready.then(render).catch(() => {});
    return () => { live = false; };
  }, [full, design, img, PW, PH, guides, fsSel, fontTick]);

  useEffect(() => {
    if (!full) return;
    const el = fsAreaRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setFsArea({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setFsArea({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [full]);

  useEffect(() => { if (full) backBtnRef.current?.focus(); }, [full]);

  function openFull() {
    setFsSel(layer);
    setFsArea({ w: window.innerWidth, h: Math.max(240, window.innerHeight - 190) });
    setFull(true);
    /* best effort only: iphones and some embeds refuse, and the overlay
       already fills the screen without it. */
    try { void document.documentElement.requestFullscreen?.().catch(() => {}); } catch { /* overlay still works */ }
  }
  const closeFull = useCallback(() => {
    setFull(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    requestAnimationFrame(() => fullBtnRef.current?.focus());
  }, []);

  /* if the phone leaves native full screen itself, close the overlay too */
  useEffect(() => {
    const onChange = () => {
      if (document.fullscreenElement) nativeFull.current = true;
      else if (nativeFull.current) { nativeFull.current = false; setFull(false); }
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeFull(); };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("fullscreenchange", onChange); window.removeEventListener("keydown", onKey); };
  }, [closeFull]);

  const patch = (p: Partial<Design>) => setDesign((d) => ({ ...d, ...p }));
  const patchWord = (id: LayerId, p: Partial<Word>) => setDesign((d) => ({ ...d, words: { ...d.words, [id]: { ...d.words[id], ...p } } }));

  const currentSettings = (): Settings => ({
    format, guides, layer, fluxSubject, fluxMood, fluxStyle, fluxColours,
    fluxNoText, fluxNoFaces, fluxSpace, fluxCount, fluxSteps, fluxPromptEdit,
    generatedPrompt,
  });
  function applySettings(v: Settings) {
    setFormat(v.format); setGuides(v.guides); setLayer(v.layer);
    setFluxSubject(v.fluxSubject); setFluxMood(v.fluxMood);
    setFluxStyle(v.fluxStyle); setFluxColours(v.fluxColours);
    setFluxNoText(v.fluxNoText); setFluxNoFaces(v.fluxNoFaces);
    setFluxSpace(v.fluxSpace); setFluxCount(v.fluxCount);
    setFluxSteps(v.fluxSteps); setFluxPromptEdit(v.fluxPromptEdit);
    setGeneratedPrompt(v.generatedPrompt);
  }

  const snapshotNow = (full = false): Snap => full
    ? { design, blob: blobRef.current, has: !!blobRef.current, format, variants, settings: currentSettings() }
    : { design, blob: blobRef.current, has: !!blobRef.current };
  const pushHistory = (full = false) => setHistory((h) => [...h.slice(-19), snapshotNow(full)]);

  function restoreSnap(snap: Snap) {
    committedRef.current = snap;
    setDesign(snap.design);
    if (snap.settings) applySettings(snap.settings);
    else if (snap.format) setFormat(snap.format);
    if (snap.variants) {
      /* fresh object urls: the old ones may have been revoked since */
      replaceVariants(snap.variants.map((v) => ({ ...v, url: URL.createObjectURL(v.blob) })));
    }
    if (snap.has && snap.blob) {
      void persistImage(snap.blob);
      void setImageFromBlob(snap.blob).then((ok) => {
        if (!ok) setNotice("that earlier image would not open again. your words are back, the image is not.");
      });
    } else {
      clearImage();
      void persistImage(null);
    }
  }

  function undo() {
    setConfirm(null);
    /* an edit still settling undoes to the last settled state first,
       never straight past it */
    if (design !== committedRef.current.design) {
      restoreSnap(committedRef.current);
      setNotice("undone.");
      return;
    }
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory(history.slice(0, -1));
    restoreSnap(prev);
    setNotice("undone.");
  }

  function removeImage() {
    pushHistory();
    committedRef.current = { design, blob: null, has: false };
    clearImage(); setConfirm(null); setGeneratedPrompt("");
    void persistImage(null);
    setNotice("image removed. the house is back. undo brings it back.");
  }

  function resetAll() {
    pushHistory();
    committedRef.current = { design: DEFAULTS, blob: null, has: false };
    clearImage(); setConfirm(null); setSheet(null); setGeneratedPrompt("");
    setDesign(DEFAULTS);
    void persistImage(null);
    setNotice("back to a blank cover, house and all. undo brings yours back.");
  }

  /* pointer: drag words by hand, drag image, pinch to crop/zoom */
  function canvasPos(e: React.PointerEvent) {
    const rect = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * PW, y: ((e.clientY - rect.top) / rect.height) * PH, fx: (e.clientX - rect.left) / rect.width, fy: (e.clientY - rect.top) / rect.height };
  }
  function onDown(e: React.PointerEvent, inFull = false) {
    (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = canvasPos(e);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      if (a && b) drag.current = { mode: "pinch", lastX: e.clientX, lastY: e.clientY, pinchDist: Math.hypot(a.x - b.x, a.y - b.y), pinchMid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, startX: e.clientX, startY: e.clientY, moved: true };
      return;
    }
    const boxes = boxesRef.current;
    const hit = (["logo", "title", "artist"] as LayerId[]).find((id) => {
      const b = boxes?.[id]; if (!b || !design.words[id].text.trim() || !design.words[id].show) return false;
      /* test the point in the word's own tilted frame, not the page's */
      const rad = (-b.rot * Math.PI) / 180;
      const dx = p.x - b.cx, dy = p.y - b.cy;
      const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
      const pad = PW * 0.03;
      return Math.abs(lx) <= b.w / 2 + pad && Math.abs(ly) <= b.h / 2 + pad;
    });
    if (hit) {
      setLayer(hit);
      if (inFull) setFsSel(hit);
      drag.current = { mode: "word", id: hit, lastX: p.fx, lastY: p.fy, startX: e.clientX, startY: e.clientY, moved: false };
    } else {
      /* grabbing anywhere that is not a word grabs the image layer */
      if (inFull) setFsSel("image");
      drag.current = { mode: "image", lastX: p.fx, lastY: p.fy, startX: e.clientX, startY: e.clientY, moved: false };
    }
  }
  function onMove(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    if (Math.hypot(e.clientX - drag.current.startX, e.clientY - drag.current.startY) > 8) drag.current.moved = true;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag.current.mode === "pinch" && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      if (a && b && drag.current.pinchDist) {
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const k = dist / drag.current.pinchDist;
        drag.current.pinchDist = dist;
        /* the image follows the pinch midpoint too, so it zooms
           towards your fingers instead of the middle of the cover */
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const rect = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
        const mdx = drag.current.pinchMid ? (mid.x - drag.current.pinchMid.x) / rect.width : 0;
        const mdy = drag.current.pinchMid ? (mid.y - drag.current.pinchMid.y) / rect.height : 0;
        drag.current.pinchMid = mid;
        setDesign((d) => ({
          ...d,
          imgScale: Math.min(4, Math.max(0.3, d.imgScale * k)),
          imgX: Math.min(0.65, Math.max(-0.65, d.imgX + mdx)),
          imgY: Math.min(0.65, Math.max(-0.65, d.imgY + mdy)),
        }));
      }
      return;
    }
    const p = canvasPos(e), dx = p.fx - drag.current.lastX, dy = p.fy - drag.current.lastY;
    drag.current.lastX = p.fx; drag.current.lastY = p.fy;
    if (drag.current.mode === "word" && drag.current.id) {
      const id = drag.current.id;
      setDesign((d) => ({ ...d, words: { ...d.words, [id]: { ...d.words[id], x: Math.min(1.05, Math.max(-0.05, d.words[id].x + dx)), y: Math.min(1.05, Math.max(-0.05, d.words[id].y + dy)) } } }));
    } else {
      setDesign((d) => ({ ...d, imgX: Math.min(0.65, Math.max(-0.65, d.imgX + dx)), imgY: Math.min(0.65, Math.max(-0.65, d.imgY + dy)) }));
    }
  }
  function onUp(e: React.PointerEvent, inFull = false) {
    pointers.current.delete(e.pointerId);
    /* one finger left after a pinch keeps dragging the image from where
       that finger actually is. without this the cover jumps. */
    if (drag.current.mode === "pinch" && pointers.current.size === 1) {
      const [rest] = [...pointers.current.values()];
      const rect = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
      if (rest) {
        drag.current = {
          mode: "image",
          lastX: (rest.x - rect.left) / rect.width,
          lastY: (rest.y - rect.top) / rect.height,
          startX: rest.x, startY: rest.y, moved: true,
        };
      }
      return;
    }
    if (pointers.current.size > 0) return;
    /* a tap on a word opens its words sheet. a drag just pulls it.
       in full screen a tap only selects the layer, it never leaves. */
    if (!inFull && !drag.current.moved && drag.current.mode === "word" && drag.current.id) {
      setLayer(drag.current.id);
      setSheet("words");
    }
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setNotice("that file is not an image."); return; }
    if (file.size > 40 * 1024 * 1024) { setNotice("that image is over 40mb. export a smaller copy and import that."); return; }
    const token = ++loadToken.current;
    const el = await decodeBlob(file);
    if (token !== loadToken.current) return;
    if (!el) {
      setNotice("this phone could not open that image. heic does this on some browsers. export it as jpg or png and import that. your saved cover is untouched.");
      return;
    }
    /* very large photos are shrunk to 4000px once, here, so every later
       drag, filter and export stays quick and the save stays small */
    let blob: Blob = file;
    let note = "";
    if (Math.max(el.naturalWidth, el.naturalHeight) > 4000) {
      const k = 4000 / Math.max(el.naturalWidth, el.naturalHeight);
      const c = document.createElement("canvas");
      c.width = Math.round(el.naturalWidth * k); c.height = Math.round(el.naturalHeight * k);
      const cx = c.getContext("2d");
      if (cx) {
        cx.drawImage(el, 0, 0, c.width, c.height);
        const shrunk = await new Promise<Blob | null>((res) =>
          c.toBlob(res, file.type === "image/png" ? "image/png" : "image/jpeg", 0.92));
        if (shrunk) { blob = shrunk; note = " shrunk to 4000px so the phone stays quick. still plenty for a 3000 cover."; }
      }
    }
    if (file.type === "image/gif") note += " a gif imports as its first frame.";
    pushHistory();
    const next: Design = { ...design, imgScale: 1, imgX: 0, imgY: 0 };
    committedRef.current = { design: next, blob, has: true };
    setDesign(next);
    applyLoadedImage(el, blob);
    setGeneratedPrompt("");
    setSheet(null);
    const savedOk = await persistImage(blob);
    setNotice(savedOk
      ? `image in.${note} drag it to crop, pinch to zoom. pull the words by hand.`
      : "image in, but this phone would not save it. it will be gone when you leave. free up space, or export now.");
  }

  function surprise() {
    const t = TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)] ?? TEMPLATES[0]!;
    let d = applyTemplate(design, t);
    const font = ALL_FONTS[Math.floor(Math.random() * ALL_FONTS.length)] ?? "Jost";
    const filters: FilterKind[] = ["none", "mono", "duotone", "halftone", "faded", "vivid"];
    d = styled(d, { filter: filters[Math.floor(Math.random() * filters.length)] ?? "none", grain: Math.floor(Math.random() * 25) }, { title: { font } });
    setDesign(d);
    setNotice(`surprise. ${t.name} with ${font.toLowerCase()}. pull it about, or surprise again.`);
  }

  /* exports are rendered before the tap where possible: rendering a
     3000px cover after the tap can lose the phone's permission to open
     the share sheet. the main size pre-renders while the export sheet
     is open; any size that still fails to share stays ready below for
     a second tap, which opens share straight off that tap. */
  interface ExportSpec { w: number; h: number; type: "image/png" | "image/jpeg"; label: string }
  const primarySpec: ExportSpec = format === "post"
    ? { w: 1080, h: 1350, type: "image/png", label: "post-1080x1350" }
    : format === "story"
      ? { w: 1080, h: 1920, type: "image/png", label: "story-1080x1920" }
      : { w: 3000, h: 3000, type: "image/png", label: "3000x3000" };
  const exportKey = (spec: ExportSpec) =>
    JSON.stringify([design, imgVersion.current, spec.w, spec.h, spec.type, spec.label]);

  const renderExport = useCallback(async (spec: ExportSpec) => {
    const key = JSON.stringify([design, imgVersion.current, spec.w, spec.h, spec.type, spec.label]);
    const cached = exportCache.current.get(key);
    if (cached) return cached;
    const loaded = await Promise.all(Object.values(design.words).map((wd) =>
      document.fonts.load(`${Math.round(wd.size * spec.w)}px "${wd.font}"`).catch(() => [] as FontFace[])));
    const fontMissing = loaded.some((faces) => faces.length === 0);
    const c = document.createElement("canvas"); c.width = spec.w; c.height = spec.h;
    const ctx = c.getContext("2d"); if (!ctx) throw new Error("no canvas");
    draw(ctx, spec.w, spec.h, design, img, {});
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, spec.type, 0.92));
    if (!blob) throw new Error("export failed");
    const slug = (text: string, fallback: string) =>
      text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || fallback;
    const name = `${slug(design.words.artist.text, "artist")}-${slug(design.words.title.text, "cover")}-${spec.label}.${spec.type === "image/png" ? "png" : "jpg"}`;
    const made = { blob, name, fontMissing };
    if (exportCache.current.size > 6) exportCache.current.clear();
    exportCache.current.set(key, made);
    return made;
  }, [design, img]);

  useEffect(() => {
    if (sheet !== "export") return;
    const spec = primarySpec;
    const key = exportKey(spec);
    if (exportCache.current.has(key)) { setExportReadyKey(key); return; }
    const t = setTimeout(() => {
      renderExport(spec)
        .then(() => setExportReadyKey(key))
        .catch(() => { /* the tap still tries, and says so plainly */ });
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, design, img, format, renderExport]);

  async function handOver(blob: Blob, name: string, extra = "") {
    const result = await shareOrDownload(blob, name);
    if (result.status === "shared") setReadyFile(null);
    else setReadyFile({ blob, name });
    setNotice(extra ? `${result.message} ${extra}` : result.message);
    return result;
  }

  async function exportImage(w: number, h: number, type: "image/png" | "image/jpeg", label: string) {
    if (exporting) return;
    setExporting(true);
    try {
      const made = await renderExport({ w, h, type, label });
      await handOver(made.blob, made.name, made.fontMissing
        ? "one font had not loaded, so a stand-in was used. check the words, then export again once you are back online."
        : "");
    } catch { setNotice("export did not work here. try the png, or a smaller size."); }
    finally { setExporting(false); }
  }

  async function retryReadyFile() {
    if (!readyFile) return;
    await handOver(readyFile.blob, readyFile.name);
  }

  /* project backup: the whole cover in one file — design, image,
     variants and settings, never the cloudflare key — so one local
     slot on one phone is not the only copy. opening a backup asks
     first, and undo brings the previous cover back whole. */
  async function exportProject() {
    if (projectBusy) return;
    setProjectBusy(true);
    try {
      const imageBlob = blobRef.current;
      const project = {
        kind: "sleeve-project", version: 1,
        exportedAt: new Date().toISOString(),
        design, settings: currentSettings(),
        image: imageBlob ? { type: imageBlob.type, data: await blobToB64(imageBlob) } : null,
        variants: await Promise.all(variants.map(async (v) => ({
          label: v.label, prompt: v.prompt, type: v.blob.type, data: await blobToB64(v.blob),
        }))),
      };
      const slug = (text: string, fallback: string) =>
        text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || fallback;
      const name = `${slug(design.words.artist.text, "artist")}-${slug(design.words.title.text, "cover")}-sleeve-project.json`;
      await handOver(new Blob([JSON.stringify(project)], { type: "application/json" }), name,
        "that is the whole cover in one file. keep it in files or icloud.");
    } catch { setNotice("the project backup did not build here. try again."); }
    finally { setProjectBusy(false); }
  }

  async function onProjectFile(file: File | undefined) {
    if (!file || projectBusy) return;
    if (file.size > 80 * 1024 * 1024) { setNotice("that backup is over 80mb. it is not a sleeve. project backup."); return; }
    setProjectBusy(true);
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      if (parsed.kind !== "sleeve-project" || parsed.version !== 1) {
        setNotice("that file is not a sleeve. project backup. nothing changed.");
        return;
      }
      const nextDesign = cleanDesign(parsed.design);
      const nextSettings = cleanSettings(parsed.settings);
      let imageBlob: Blob | null = null;
      const rawImage = parsed.image as { type?: unknown; data?: unknown } | null;
      if (rawImage) {
        imageBlob = b64ToBlob(rawImage.data, rawImage.type);
        if (!imageBlob || imageBlob.size > 40 * 1024 * 1024) {
          setNotice("the image inside that backup is damaged. nothing changed.");
          return;
        }
        /* decode-check before anything is replaced */
        const ok = await new Promise<boolean>((res) => {
          const url = URL.createObjectURL(imageBlob as Blob);
          const el = new Image();
          el.onload = () => { URL.revokeObjectURL(url); res(el.naturalWidth >= 2); };
          el.onerror = () => { URL.revokeObjectURL(url); res(false); };
          el.src = url;
        });
        if (!ok) { setNotice("this phone could not open the image inside that backup. nothing changed."); return; }
      }
      const rawVariants = Array.isArray(parsed.variants) ? parsed.variants.slice(0, 8) : [];
      const nextVariants: Variant[] = [];
      let skipped = 0;
      for (const rv of rawVariants as { label?: unknown; prompt?: unknown; type?: unknown; data?: unknown }[]) {
        const blob = rv && typeof rv === "object" ? b64ToBlob(rv.data, rv.type) : null;
        if (!blob || blob.size > 40 * 1024 * 1024) { skipped++; continue; }
        nextVariants.push({
          blob, url: URL.createObjectURL(blob),
          label: typeof rv.label === "string" ? rv.label.slice(0, 80) : "variant.",
          prompt: typeof rv.prompt === "string" ? rv.prompt.slice(0, 2048) : "",
        });
      }
      setPendingProject({
        design: nextDesign, settings: nextSettings, imageBlob,
        variants: nextVariants,
        exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt.slice(0, 40) : "",
        skippedVariants: skipped,
      });
      setSheet("export");
    } catch { setNotice("that backup would not open here. nothing changed."); }
    finally { setProjectBusy(false); }
  }

  async function applyPendingProject() {
    const pending = pendingProject;
    if (!pending || projectBusy) return;
    setProjectBusy(true);
    try {
      let el: HTMLImageElement | null = null;
      if (pending.imageBlob) {
        el = await decodeBlob(pending.imageBlob);
        if (!el) { setNotice("that backup image would not open. nothing changed."); return; }
      }
      pushHistory(true);
      committedRef.current = {
        design: pending.design, blob: pending.imageBlob,
        has: !!pending.imageBlob, format: pending.settings.format,
        variants: pending.variants, settings: pending.settings,
      };
      setDesign(pending.design);
      applySettings(pending.settings);
      if (el && pending.imageBlob) applyLoadedImage(el, pending.imageBlob);
      else clearImage();
      /* old variant urls stay alive for undo; restore makes fresh ones */
      variantsTouched.current = true;
      setVariants(pending.variants);
      void persistVariants(pending.variants);
      setPendingProject(null);
      setSheet(null);
      const savedOk = await persistImage(pending.imageBlob);
      setNotice(savedOk
        ? "project backup open. undo brings your previous cover back whole."
        : "project backup open, but this phone would not save the image. export a backup again, or free up space.");
    } finally { setProjectBusy(false); }
  }

  function cancelPendingProject() {
    pendingProject?.variants.forEach((v) => URL.revokeObjectURL(v.url));
    setPendingProject(null);
    setNotice("backup not opened. your cover is untouched.");
  }

  const carryNotes = [
    `sleeve. carry notes for ident. and press.`,
    `artist. ${design.words.artist.text}`,
    `title. ${design.words.title.text}`,
    design.words.logo.text ? `logo words. ${design.words.logo.text}` : "",
    `background. ${design.bg}`,
    `artist colour. ${design.words.artist.color} · title colour. ${design.words.title.color}`,
    palette.length ? `photo colours. ${palette.join(" ")}` : "",
    `fonts. artist ${design.words.artist.font}, title ${design.words.title.font}`,
    design.credits ? `credits. ${design.credits}` : "",
    generatedPrompt ? `background prompt. ${generatedPrompt}` : "",
    `exports. 3000×3000 distributor, 1080×1350 post, 1080×1920 story.`,
  ].filter(Boolean).join("\n");

  async function copyText(text: string, label: string) {
    try { await navigator.clipboard.writeText(text); setNotice(`${label} copied.`); }
    catch { setNotice(`copy did not work here. press and hold the text to copy it by hand.`); }
  }
  async function shareText(text: string, name: string) {
    await handOver(new Blob([text], { type: "text/plain" }), name);
  }

  useEffect(() => {
    void songPack.base().then(setPackIn);
    void StitchSpine.store.prevs("sleeve").then((p) => setPackBefore(p[0]?.k ?? null));
  }, []);
  const packRun = async (work: () => Promise<string>) => {
    if (packBusy) return;
    setPackBusy(true);
    try { const say = await work(); if (say) setNotice(say); }
    catch { setNotice("this phone would not save that. nothing changed. free up space and try again."); }
    finally { setPackBusy(false); }
  };

  /* a pack only ever offers words. your typed ones stay unless you tick them away */
  const openSongPack = (file: File, demo = false) => packRun(async () => {
    const got = await songPack.read(file);
    if ("say" in got) return got.say;
    const { pack } = got, says = songPack.saysIn(pack), w = design.words;
    const example = (id: "artist" | "title") => [DEFAULTS.words[id].text, id === "artist" ? "dan crane." : "stay home."].includes(w[id].text);
    const now = { artist: w.artist.text, title: w.title.text, credits: design.credits };
    const free = { artist: example("artist") || !now.artist.trim(), title: example("title") || !now.title.trim(), credits: !now.credits.trim() };
    const ids = (["title", "artist", "credits"] as const).filter((k) => says[k] && !songPack.same(says[k], now[k]));
    // the demo on an untouched cover is one tap. over your own words it asks, like any pack
    const ans = demo && free.artist && free.title && free.credits ? { id: "go", ticks: Object.fromEntries(ids.map((k) => [k, true])) as Record<string, boolean> } : await StitchSpine.ask({
      title: `${pack.song.title || "untitled"}.`,
      lead: [
        `${StitchSpine.contents(pack).join(" · ")}.`,
        ids.length ? "tick the words that go on this cover." : "your cover already says this. the pack is kept with it, so your cover can go back out in it.",
      ],
      ticks: ids.map((k) => ({ id: k, on: free[k], label: now[k].trim() ? `${k}: ${now[k].replace(/\s+/g, " ").slice(0, 80)} → ${says[k].slice(0, 80)}` : `${k}: ${says[k].slice(0, 80)}` })),
      choices: [{ id: "go", label: ids.length ? "use the ticked." : "keep the pack.", go: true }],
    });
    if (!ans) return "left as it was.";
    const k = await StitchSpine.store.keep("sleeve", now.title || "untitled", { words: now, pack: packIn });
    await songPack.setBase(pack);
    setPackBefore(k); setPackIn(pack); setPackReady(null);
    const dot = (v: string) => (/[.!?]$/.test(v) ? v : `${v}.`);
    setDesign((d) => ({
      ...d, credits: ans.ticks.credits ? says.credits.slice(0, 4000) : d.credits,
      words: {
        ...d.words,
        artist: ans.ticks.artist ? { ...d.words.artist, text: dot(says.artist).slice(0, 240) } : d.words.artist,
        title: ans.ticks.title ? { ...d.words.title, text: dot(says.title).slice(0, 240) } : d.words.title,
      },
    }));
    return demo ? "this is the demo song, not yours. undo takes it away." : `${pack.song.title || "the song"} is with this cover. undo brings your words back.`;
  });

  const packBack = () => packRun(async () => {
    const p = (await StitchSpine.store.prevs("sleeve"))[0];
    if (!p) return "there is nothing to put back.";
    const was = p.data.words as songPack.Said;
    const ans = await StitchSpine.ask({
      title: "put back what was there?",
      lead: [`the words before the song pack: ${was.artist || "no artist"} / ${was.title || "no title"}. the image and look stay as they are now.`],
      choices: [{ id: "go", label: "put them back.", go: true }],
    });
    if (!ans) return "left as it was.";
    await songPack.setBase(p.data.pack ?? null);
    await StitchSpine.store.drop(p.k);
    setPackIn(p.data.pack ?? null); setPackReady(null);
    setDesign((d) => ({ ...d, credits: was.credits, words: { ...d.words, artist: { ...d.words.artist, text: was.artist }, title: { ...d.words.title, text: was.title } } }));
    setPackBefore((await StitchSpine.store.prevs("sleeve"))[0]?.k ?? null);
    return "the words before the pack are back.";
  });

  /* the cover leaves in the pack as a square jpg. the png export above is still the one for a distributor */
  const makeSongPack = () => packRun(async () => {
    const from = packIn, s = from?.song, w = design.words;
    const now = { title: w.title.text.trim(), artist: w.artist.text.trim(), credits: design.credits.trim() };
    const was = { title: s?.title ?? "", artist: s?.artist ?? "", credits: s ? songPack.creditLine(s.credits) : "" };
    const ids = (["title", "artist", "credits"] as const).filter((k) => now[k] && !songPack.same(now[k], was[k]));
    const old = from?.assets.find((a) => a.kind === "cover");
    const ans = await StitchSpine.ask({
      title: "put this cover in a song pack.",
      lead: [
        from ? `${from.song.title || "untitled"}, with everything the other tools put in it.` : "a new song pack, from this cover.",
        old ? "this cover takes the place of the one in it." : "the cover goes in as a 3000 square.",
        "tick any words that go too.",
      ],
      ticks: ids.map((k) => ({ id: k, on: !was[k], label: was[k] ? `${k}: ${was[k].slice(0, 80)} → ${now[k].replace(/\s+/g, " ").slice(0, 80)}` : `${k}: ${now[k].replace(/\s+/g, " ").slice(0, 80)}` })),
      choices: [{ id: "go", label: "make it.", go: true }],
      close: "not now.",
    });
    if (!ans) return "left as it was.";
    const imgNow = imgVersion.current;
    let made = await renderExport({ w: 3000, h: 3000, type: "image/jpeg", label: "3000x3000" }), size = 3000;
    if (made.blob.size > songPack.room(from)) { made = await renderExport({ w: 1400, h: 1400, type: "image/jpeg", label: "1400x1400" }); size = 1400; }
    if (made.blob.size > songPack.room(from)) return "there is no room left in that pack beside its audio. export the cover on its own and send it with the pack. nothing changed.";
    const pack = await songPack.make(from, { blob: made.blob, name: made.name, size },
      Object.fromEntries(ids.filter((k) => ans.ticks[k]).map((k) => [k, now[k]])),
      { background: design.bg, colours: { artist: w.artist.color, title: w.title.color }, photoColours: palette, fonts: { artist: w.artist.font, title: w.title.font } });
    const ok = StitchSpine.contract.validate(pack);
    if (!ok.ok) return `the pack could not be made: ${ok.errors[0]}. nothing changed.`;
    await songPack.setBase(pack);
    setPackIn(pack);
    setPackReady({ file: StitchSpine.toFile(pack), of: design, img: imgNow });
    return `the song pack is made${size < 3000 ? ", with a 1400 cover because the audio takes the room" : ""}. send it now.${made.fontMissing ? " one font had not loaded, so a stand-in was used." : ""}`;
  });
  /* a pack made before the last change is never sent as if it were this cover */
  const packFile = packReady && packReady.of === design && packReady.img === imgVersion.current ? packReady.file : null;

  const fluxPrompt = fluxPromptEdit ?? [
    fluxSubject.trim() || "a small house with chimney smoke at dusk",
    `${fluxMood.replace(".", "")} mood`,
    FLUX_STYLES.find((s) => s.label === fluxStyle)?.prompt ?? "",
    FLUX_COLOURS.find((c) => c.label === fluxColours)?.prompt ?? "",
    "square album cover background, one clear subject, simple composition",
    fluxSpace ? "calm empty space near the top and bottom for title words" : "",
    fluxNoText ? "no text, no letters, no words, no logo, no watermark" : "",
    fluxNoFaces ? "no faces, no people looking at camera" : "",
  ].filter(Boolean).join(", ");

  function saveKey(accountRaw: string, tokenRaw: string) {
    const account = accountRaw.trim(), token = tokenRaw.trim();
    setCfAccount(account); setCfToken(token);
    try {
      if (account) localStorage.setItem("sleeve-cf-account", account); else localStorage.removeItem("sleeve-cf-account");
      if (token) localStorage.setItem("sleeve-cf-token", token); else localStorage.removeItem("sleeve-cf-token");
    } catch { /* storage full or blocked */ }
  }

  async function generateFlux() {
    if (generating) return;
    if (!fluxPrompt.trim()) { setNotice("the prompt is empty. describe the background first."); return; }
    if (fluxPrompt.length > 2048) { setNotice("that prompt is too long for flux. shorten it under the prompt. edit or copy it."); return; }
    if (!cfAccount.trim() || !cfToken.trim()) {
      setNotice("add your cloudflare account id and token first, or copy the prompt and run it in your dashboard. the free trial sketch below needs no key.");
      return;
    }
    setGenerating(true);
    const made: Variant[] = [];
    let failure = "";
    try {
      for (let i = 0; i < fluxCount; i++) {
        setNotice(`making ${i + 1} of ${fluxCount} with flux.1 schnell on your cloudflare account…`);
        const r = await api.fluxGenerate({
          accountId: cfAccount.trim(), token: cfToken.trim(),
          prompt: fluxPrompt, steps: fluxSteps,
          seed: Math.floor(Math.random() * 2147483647),
        });
        if (!r.ok || !r.image) {
          failure = r.error ?? "flux did not answer. copy the prompt and run it in your cloudflare dashboard instead.";
          break;
        }
        const blob = b64Blob(r.image);
        made.push({ url: URL.createObjectURL(blob), blob, label: `flux ${made.length + 1}.`, prompt: fluxPrompt });
        setVariants((old) => {
          old.forEach((v) => { if (!made.includes(v)) URL.revokeObjectURL(v.url); });
          return [...made];
        });
      }
      if (made.length) { variantsTouched.current = true; void persistVariants(made); }
      if (made.length && failure) setNotice(`${made.length} made, then it stopped. ${failure} tap use this on one you like.`);
      else if (made.length) setNotice(`${made.length} made. tap use this on the one you like, then crop, filter and pull your words over it. it is scaffolding, not a finished cover.`);
      else if (failure) setNotice(failure);
    } catch {
      if (made.length) { variantsTouched.current = true; void persistVariants(made); }
      setNotice(made.length
        ? `${made.length} made, then flux stopped answering. tap use this on one you like.`
        : "flux did not answer here. copy the prompt and run it in your cloudflare dashboard, then import the image.");
    } finally { setGenerating(false); }
  }

  async function trialSketch() {
    if (generating) return;
    if (!fluxPrompt.trim()) { setNotice("the prompt is empty. describe the background first."); return; }
    if (fluxPrompt.length > 1200) { setNotice("that prompt is too long for the trial sketch. shorten it, or use your cloudflare key."); return; }
    setGenerating(true);
    setNotice("making one free trial sketch. no key, one at a time, it can take a while…");
    try {
      const seed = Math.floor(Math.random() * 1000000);
      const res = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(fluxPrompt)}?width=1024&height=1024&seed=${seed}`,
        { signal: AbortSignal.timeout(90_000) });
      if (res.status === 402 || res.status === 429) {
        setNotice("the free trial is pacing you. wait about a minute and try again, or use your own cloudflare key for proper flux.");
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      if (!blob.type.startsWith("image/")) throw new Error("not an image");
      replaceVariants(
        [{ url: URL.createObjectURL(blob), blob, label: "trial sketch.", prompt: fluxPrompt }, ...variants].slice(0, 8),
      );
      setNotice("trial sketch made. check it for a small pollinations logo before using it as a final cover.");
    } catch {
      setNotice("the trial sketch did not work here. copy the prompt, or use your own cloudflare key.");
    } finally { setGenerating(false); }
  }

  async function useVariant(v: Variant) {
    if (generating) return;
    const token = ++loadToken.current;
    const el = await decodeBlob(v.blob);
    if (token !== loadToken.current) return;
    if (!el) { setNotice("that variant would not open. make another, or import your own image."); return; }
    pushHistory();
    const next: Design = { ...design, imgScale: 1, imgX: 0, imgY: 0 };
    committedRef.current = { design: next, blob: v.blob, has: true };
    setDesign(next);
    applyLoadedImage(el, v.blob);
    setGeneratedPrompt(v.prompt);
    setSheet(null);
    const savedOk = await persistImage(v.blob);
    setNotice(savedOk
      ? "background in. drag to crop, pinch to zoom, then pull your words over it."
      : "background in, but this phone would not save it. export now, or free up space.");
  }

  const keyReady = cfAccount.trim().length >= 16 && cfToken.trim().length >= 10;
  const word = design.words[layer];
  const btn = "border border-[var(--text)] px-3 py-2 text-base bg-[var(--surface)] active:bg-[var(--accent)] active:text-[var(--on-accent)]";
  const chip = (on: boolean) => `border px-3 py-2 text-base ${on ? "bg-[var(--text)] text-[var(--bg)] border-[var(--text)]" : "bg-[var(--surface)] border-[var(--border)]"}`;
  const label = "block text-sm text-[var(--dim)] mt-3 mb-1";
  const coverW = Math.max(120, Math.min(coverArea.w - 16, (coverArea.h - 8) * ratio));
  const coverH = coverW / ratio;
  const fsCoverW = Math.max(120, Math.min(fsArea.w, fsArea.h * ratio));
  const fsCoverH = fsCoverW / ratio;
  const fsWord = fsSel !== "image" ? design.words[fsSel] : null;
  const fsChip = (on: boolean) => `flex-1 whitespace-nowrap border px-1 py-2 text-base ${on ? "bg-[#e8e2d8] text-[#231a15] border-[#e8e2d8]" : "bg-transparent text-[#e8e2d8] border-[#8a7a6c]"}`;
  const fsBtn = "flex-1 whitespace-nowrap border border-[#8a7a6c] px-1 py-2 text-base text-[#e8e2d8] active:bg-[#8a5240]";
  const saveProblems = [
    designError ? "words and look could not save" : "",
    imageError ? "image could not save" : "",
    settingsError ? "settings could not save" : "",
    variantError ? "variants could not save" : "",
  ].filter(Boolean);
  const saveText = saveProblems.length
    ? `${saveProblems.join(". ")}. export a project backup now.`
    : designSaving || imageSaving ? "saving…" : "saved on this phone.";

  return (
    <div className="mx-auto flex h-dvh max-w-3xl flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <header className="flex items-baseline justify-between px-3 pb-1 pt-2">
        <p className="text-lg leading-none">sleeve.</p>
        <p className="text-sm text-[var(--dim)]">stitch song. by dan crane</p>
      </header>

      {/* the cover fills the screen. drag words, drag image, pinch to crop. */}
      <div ref={coverAreaRef} className="flex min-h-0 flex-1 items-center justify-center">
        <div className="relative" style={{ width: coverW, height: coverH }}>
          <canvas
            ref={canvasRef} width={PW} height={PH}
            aria-label="cover preview. drag the words or the image, pinch to zoom the image, tap a word to edit it."
            className="block touch-none border border-[var(--border)]"
            style={{ width: coverW, height: coverH }}
            onPointerDown={(e) => onDown(e)} onPointerMove={onMove} onPointerUp={(e) => onUp(e)} onPointerCancel={(e) => onUp(e)}
          />
        </div>
      </div>

      {/* beside the cover, never on it: margins, full screen, undo, saved */}
      <div className="flex flex-none flex-wrap items-center gap-1 px-3 py-1">
        <button type="button" aria-label="toggle safe margins" aria-pressed={guides} onClick={() => setGuides(!guides)}
          className={`border px-2 py-2 text-sm ${guides ? "bg-[var(--text)] text-[var(--bg)] border-[var(--text)]" : "bg-[var(--surface)] border-[var(--border)]"}`}>
          margins.
        </button>
        <button ref={fullBtnRef} type="button" aria-label="make the cover full screen" onClick={openFull}
          className="border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-sm active:bg-[var(--accent)] active:text-[var(--on-accent)]">
          full screen.
        </button>
        <button type="button" aria-label="undo last change" disabled={history.length === 0 && design === committedRef.current.design} onClick={undo}
          className="border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-sm disabled:opacity-40 active:bg-[var(--accent)] active:text-[var(--on-accent)]">
          undo.
        </button>
        <span aria-live="polite" className={`ml-auto max-w-[52%] text-right text-xs leading-tight ${saveProblems.length ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}>{saveText}</span>
      </div>

      <input ref={fileRef} type="file" accept="image/*" aria-label="import a photo or drawing" className="hidden"
        onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = ""; }} />

      {!sheet && (
        <div className="flex-none px-3 pb-2">
          {img ? (
            <button type="button" className="w-full bg-[var(--accent)] px-4 py-3 text-xl text-[var(--on-accent)]" onClick={() => setSheet("export")}>
              export cover.
            </button>
          ) : (
            <button type="button" className="w-full bg-[var(--accent)] px-4 py-3 text-xl text-[var(--on-accent)]" onClick={() => fileRef.current?.click()}>
              add your image.
            </button>
          )}
          <p className="pt-1 text-center text-sm text-[var(--dim)]">drag the words. pinch the image. tap a word to change it.</p>
          {!img && !packIn && design.words.artist.text === DEFAULTS.words.artist.text && design.words.title.text === DEFAULTS.words.title.text && (
            <button type="button" disabled={packBusy} className="block min-h-11 w-full text-center text-base underline underline-offset-4" onClick={() => void StitchSpine.demo().then((f) => openSongPack(f, true), () => setNotice("the demo song couldn't be fetched. try again with a signal."))}>
              try the demo song.
            </button>
          )}
        </div>
      )}

      {notice && (
        <div role="status" className="flex flex-none items-start gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-3 py-1">
          <p className="flex-1 text-sm text-[var(--accent)]">{notice}</p>
          <button type="button" aria-label="dismiss message" className="px-2 text-lg leading-none" onClick={() => setNotice("")}>×</button>
        </div>
      )}

      {readyFile && (
        <div className="flex flex-none flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-3 py-2">
          <p className="min-w-0 flex-1 text-sm">{readyFile.name} is ready.</p>
          <button type="button" className={`${btn} py-2`} aria-label={`share or download ${readyFile.name} again`} onClick={() => void retryReadyFile()}>
            try again.
          </button>
          <button type="button" className={`${btn} py-2`} aria-label="dismiss ready file" onClick={() => setReadyFile(null)}>
            dismiss.
          </button>
        </div>
      )}

      {sheet === "image" && (
        <section aria-label="image sheet" className="flex h-[38dvh] flex-none flex-col border-t-2 border-[var(--text)] bg-[var(--bg)]">
          <div className="flex items-center justify-between px-3 pt-2">
            <h2 className="text-xl">image.</h2>
            <button type="button" aria-label="close sheet" className={`${btn} px-3`} onClick={() => setSheet(null)}>done.</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
            <div>
                <button type="button" className="mt-3 w-full bg-[var(--accent)] px-4 py-4 text-xl text-[var(--on-accent)]" onClick={() => fileRef.current?.click()}>
                  {img ? "replace image." : "import a photo or drawing."}
                </button>
                <p className="mt-1 text-sm text-[var(--dim)]">only upload images you own or have permission to use. it stays on this phone. no account.</p>
                <label className={label} htmlFor="img-zoom">zoom. or pinch the cover, drag to crop.</label>
                <input id="img-zoom" aria-label="image zoom" type="range" min={0.3} max={4} step={0.01} className="w-full" value={design.imgScale} onChange={(e) => patch({ imgScale: Number(e.target.value) })} />
                <span className={label}>nudge the image. or drag it on the cover.</span>
                <div className="flex gap-2">
                  {([["←", -0.02, 0], ["↑", 0, -0.02], ["↓", 0, 0.02], ["→", 0.02, 0]] as [string, number, number][]).map(([arrow, dx, dy]) => (
                    <button key={arrow} type="button" aria-label={`nudge image ${arrow}`} className={`${btn} flex-1 text-xl`}
                      onClick={() => patch({ imgX: Math.min(0.65, Math.max(-0.65, design.imgX + dx)), imgY: Math.min(0.65, Math.max(-0.65, design.imgY + dy)) })}>{arrow}</button>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <button type="button" className={`${btn} flex-1`} onClick={() => patch({ imgScale: 1, imgX: 0, imgY: 0 })}>fill the cover.</button>
                  <button type="button" className={`${btn} flex-1`} onClick={() => patch({ imgX: 0, imgY: 0 })}>centre image.</button>
                  {img && confirm !== "remove" && <button type="button" className={`${btn} flex-1`} onClick={() => setConfirm("remove")}>remove image.</button>}
                </div>
                {confirm === "remove" && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="flex-1 text-base">remove this image?</span>
                    <button type="button" className={`${btn} flex-1`} onClick={removeImage}>yes, remove.</button>
                    <button type="button" className={`${btn} flex-1`} onClick={() => setConfirm(null)}>keep it.</button>
                  </div>
                )}
                {confirm === "reset" ? (
                  <div className="mt-4 flex items-center gap-2">
                    <span className="flex-1 text-base">start again? words, look and image go back to blank.</span>
                    <button type="button" className={`${btn} flex-1`} onClick={resetAll}>yes, start again.</button>
                    <button type="button" className={`${btn} flex-1`} onClick={() => setConfirm(null)}>keep mine.</button>
                  </div>
                ) : (
                  <button type="button" className={`${btn} mt-4`} onClick={() => setConfirm("reset")}>start again from blank.</button>
                )}
            </div>
            <h3 className="mt-5 border-t border-[var(--border)] pt-3 text-lg">look.</h3>
            {!img && <p className="mt-1 text-sm text-[var(--dim)]">templates, background, grain and frame work on the house now. filters and brightness apply once your image is in.</p>}
            <div>
                <span className={label}>templates. your words and image stay. tap one to try it, undo to go back.</span>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {TEMPLATES.map((t) => (
                    <button key={t.name} type="button" aria-label={`template ${t.name}`} className="border border-[var(--border)] bg-[var(--surface)] p-1 text-center active:border-[var(--accent)]"
                      onClick={() => { setDesign((d) => applyTemplate(d, t)); setNotice(`${t.name} applied. pull the words where you want them, or undo.`); }}>
                      <TemplateThumb t={t} design={thumbDesign} img={img} tick={fontTick} />
                      <span className="block py-1 text-sm">{t.name}</span>
                    </button>
                  ))}
                </div>
                <button type="button" className={`${btn} mt-3 w-full py-3 text-lg`} onClick={surprise}>surprise me.</button>

                <span className={label}>filter.</span>
                <div className="flex flex-wrap gap-1">
                  {(["none", "mono", "duotone", "halftone", "faded", "vivid"] as FilterKind[]).map((f) => (
                    <button key={f} type="button" aria-label={`filter ${f}`} className={chip(design.filter === f)} onClick={() => patch({ filter: f })}>{f}.</button>
                  ))}
                </div>
                {([["bright", "brightness.", 40, 170], ["contrast", "contrast.", 40, 180], ["sat", "colour strength.", 0, 220], ["grain", "grain.", 0, 60]] as const).map(([key, lab, min, max]) => (
                  <div key={key}>
                    <label className={label} htmlFor={`look-${key}`}>{lab}</label>
                    <input id={`look-${key}`} aria-label={lab} type="range" min={min} max={max} step={1} className="w-full" value={design[key]} onChange={(e) => patch({ [key]: Number(e.target.value) } as Partial<Design>)} />
                  </div>
                ))}
                <span className={label}>background colour.</span>
                <div className="flex flex-wrap items-center gap-2">
                  {SWATCHES.map((c) => (
                    <button key={c} type="button" aria-label={`background colour ${c}`} className="h-10 w-10 border border-[var(--border)]" style={{ background: c }} onClick={() => patch({ bg: c })} />
                  ))}
                  <input type="color" aria-label="custom background colour" className="h-10 w-14" value={design.bg} onChange={(e) => patch({ bg: e.target.value })} />
                </div>
                {palette.length > 0 && (
                  <>
                    <span className={label}>colours from your photo. tap to use as background.</span>
                    <div className="flex gap-2">
                      {palette.map((c) => (
                        <button key={c} type="button" aria-label={`photo colour ${c}`} className="h-11 flex-1 border border-[var(--border)]" style={{ background: c }} onClick={() => patch({ bg: c })} />
                      ))}
                    </div>
                  </>
                )}
                {(design.filter === "duotone" || design.filter === "halftone") && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={label} htmlFor="duo-dark">duotone dark.</label>
                    <input id="duo-dark" aria-label="duotone dark colour" type="color" className="h-11 w-full" value={design.duoDark} onChange={(e) => patch({ duoDark: e.target.value })} />
                  </div>
                  <div>
                    <label className={label} htmlFor="duo-light">duotone light.</label>
                    <input id="duo-light" aria-label="duotone light colour" type="color" className="h-11 w-full" value={design.duoLight} onChange={(e) => patch({ duoLight: e.target.value })} />
                  </div>
                </div>
                )}
                <label className={label} htmlFor="frame">frame line.</label>
                <input id="frame" aria-label="frame line thickness" type="range" min={0} max={16} step={1} className="w-full" value={design.frame} onChange={(e) => patch({ frame: Number(e.target.value) })} />
                {design.frame > 0 && (
                  <>
                    <label className={label} htmlFor="frame-color">frame colour.</label>
                    <input id="frame-color" aria-label="frame colour" type="color" className="h-11 w-full" value={design.frameColor} onChange={(e) => patch({ frameColor: e.target.value })} />
                  </>
                )}
                {img && design.imgScale >= 1 && <p className="mt-2 text-sm text-[var(--dim)]">your image fills the cover, so the background colour only shows if you zoom the image out.</p>}
            </div>
            <details open={fluxOpen} onToggle={(e) => setFluxOpen((e.target as HTMLDetailsElement).open)} className="mt-5 border-t border-[var(--border)] pt-3">
              <summary className="text-lg">make a background with flux. {keyReady ? "key saved." : "needs a free key."}</summary>
              <div>
                <p className="mt-2 text-base">describe a background, make a few, pick one. scaffolding, not a finished cover. your own photo is just as good a start.</p>
                <label className={label} htmlFor="flux-subject">what is in it.</label>
                <input id="flux-subject" aria-label="flux subject" maxLength={600} className="w-full border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-lg"
                  placeholder="a small house, chimney smoke, winter light." value={fluxSubject}
                  onChange={(e) => { setFluxSubject(e.target.value); setFluxPromptEdit(null); }} />
                <span className={label}>mood.</span>
                <div className="flex flex-wrap gap-1">
                  {FLUX_MOODS.map((m) => (
                    <button key={m} type="button" aria-label={`mood ${m}`} className={chip(fluxMood === m)} onClick={() => { setFluxMood(m); setFluxPromptEdit(null); }}>{m}</button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={label} htmlFor="flux-style">style. era to the 1950s, and crazy.</label>
                    <select id="flux-style" aria-label="flux style" className="w-full border border-[var(--border)] bg-[var(--surface)] px-2 py-3 text-base" value={fluxStyle}
                      onChange={(e) => { setFluxStyle(e.target.value); setFluxPromptEdit(null); }}>
                      {FLUX_STYLES.map((s) => <option key={s.label} value={s.label}>{s.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={label} htmlFor="flux-colours">colours.</label>
                    <select id="flux-colours" aria-label="flux colours" className="w-full border border-[var(--border)] bg-[var(--surface)] px-2 py-3 text-base" value={fluxColours}
                      onChange={(e) => { setFluxColours(e.target.value); setFluxPromptEdit(null); }}>
                      {FLUX_COLOURS.map((c) => <option key={c.label} value={c.label}>{c.label}</option>)}
                    </select>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                  {([["no text in the image.", fluxNoText, setFluxNoText], ["no faces.", fluxNoFaces, setFluxNoFaces], ["leave space for words.", fluxSpace, setFluxSpace]] as [string, boolean, (v: boolean) => void][]).map(([lab, val, set]) => (
                    <label key={lab} className="flex items-center gap-2 text-base">
                      <input type="checkbox" aria-label={lab} checked={val} className="h-5 w-5"
                        onChange={(e) => { set(e.target.checked); setFluxPromptEdit(null); }} />{lab}
                    </label>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-base">make</span>
                  {[1, 2, 4].map((n) => (
                    <button key={n} type="button" aria-label={`make ${n} variants`} className={chip(fluxCount === n)} onClick={() => setFluxCount(n)}>{n}</button>
                  ))}
                  <span className="text-base">at</span>
                  {[4, 8].map((n) => (
                    <button key={n} type="button" aria-label={`${n} steps`} className={chip(fluxSteps === n)} onClick={() => setFluxSteps(n)}>{n} steps.</button>
                  ))}
                </div>
                <p aria-live="polite" className="mt-3 border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base">
                  {keyReady
                    ? "your cloudflare key. saved on this phone, ready to make."
                    : cfAccount.trim() || cfToken.trim()
                      ? "your cloudflare key. half saved. add both the account id and the token to make with flux."
                      : "no cloudflare key yet. flux needs your own free key. add it below, or try the free sketch."}
                </p>
                {keyReady ? (
                  <button type="button" disabled={generating} className="mt-2 w-full bg-[var(--accent)] px-4 py-4 text-xl text-[var(--on-accent)] disabled:opacity-60" onClick={() => void generateFlux()}>
                    {generating ? "making…" : `make ${fluxCount} with free flux.`}
                  </button>
                ) : (
                  <button type="button" className="mt-2 w-full bg-[var(--accent)] px-4 py-4 text-xl text-[var(--on-accent)]"
                    onClick={() => { setKeyOpen(true); requestAnimationFrame(() => document.getElementById("flux-key")?.scrollIntoView({ behavior: "smooth", block: "start" })); }}>
                    add your free key.
                  </button>
                )}
                <p className="mt-1 text-sm text-[var(--dim)]">4 steps is the fast free default. 8 can look finer and uses more of the daily allowance.</p>
                {variants.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-2" aria-label="generated variants">
                    {variants.map((v, i) => (
                      <figure key={v.url} className="border border-[var(--border)] bg-[var(--surface)] p-1">
                        <img src={v.url} alt={`generated cover background ${i + 1}, ${v.label}`} className="block aspect-square w-full object-cover" />
                        <figcaption className="px-1 pt-1 text-sm text-[var(--dim)]">{v.label}</figcaption>
                        <button type="button" disabled={generating} aria-label={`use variant ${i + 1} as cover background`} className={`${btn} mt-1 w-full disabled:opacity-50`} onClick={() => void useVariant(v)}>use this.</button>
                      </figure>
                    ))}
                  </div>
                )}
                <button type="button" className={`${btn} mt-3 w-full`} disabled={generating} onClick={() => void trialSketch()}>try one free sketch. no key.</button>
                <p className="mt-1 text-sm text-[var(--dim)]">the trial sketch comes from pollinations, not cloudflare flux. the model can change, it may carry a small pollinations logo, your prompt travels in a public web address, and it allows about one image a minute. a sketch to test the idea. for a final cover, use your own image or your own cloudflare key, and check the rights before you release.</p>
                <details className="mt-3 border border-[var(--border)] bg-[var(--surface)] p-3">
                  <summary className="text-lg">the prompt. edit or copy it.</summary>
                  <label className={label} htmlFor="flux-prompt">the prompt.</label>
                  <textarea id="flux-prompt" aria-label="flux prompt" minLength={1} maxLength={2048} rows={3} className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-base"
                    value={fluxPrompt} onChange={(e) => setFluxPromptEdit(e.target.value)} />
                  <button type="button" className={`${btn} mt-2 w-full`} onClick={() => void copyText(fluxPrompt, "prompt")}>copy prompt.</button>
                </details>
                <details id="flux-key" open={keyOpen} onToggle={(e) => setKeyOpen((e.target as HTMLDetailsElement).open)} className="mt-2 border border-[var(--border)] bg-[var(--surface)] p-3">
                  <summary className="text-lg">your free cloudflare key. {cfToken ? "saved on this phone." : "two minutes to set up."}</summary>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-base">
                    <li>make a free account at cloudflare.com. no card needed for the free plan.</li>
                    <li>in the dashboard, open ai, then workers ai.</li>
                    <li>choose use rest api, then create a workers ai api token.</li>
                    <li>copy the token and your account id, and paste them here.</li>
                  </ol>
                  <p className="mt-2 text-base">cloudflare gives every account 10,000 neurons a day free, resetting at midnight utc. one square flux.1 schnell image uses a small slice of that, so roughly 60 to 170 images a day depending on steps. on the free plan, going over just stops until tomorrow. on a paid workers plan, extra use can be billed to you, and sleeve. cannot cap it.</p>
                  <p className="mt-2 text-base">your key is stored only on this phone. it is never built into sleeve. or shared. when you press make, it passes through sleeve.&rsquo;s server to cloudflare, because browsers cannot call cloudflare directly, and it is not stored there. if you would rather it never left the phone, copy the prompt and run it in your cloudflare dashboard, then import the image.</p>
                  <label className={label} htmlFor="cf-account">cloudflare account id.</label>
                  <input id="cf-account" aria-label="cloudflare account id" minLength={16} maxLength={64} autoComplete="off" className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-3 text-base"
                    placeholder="from your cloudflare dashboard" value={cfAccount} onChange={(e) => saveKey(e.target.value, cfToken)} />
                  <label className={label} htmlFor="cf-token">cloudflare api token.</label>
                  <input id="cf-token" aria-label="cloudflare api token" minLength={10} maxLength={256} type={showToken ? "text" : "password"} autoComplete="off" className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-3 text-base"
                    placeholder="your workers ai token" value={cfToken} onChange={(e) => saveKey(cfAccount, e.target.value)} />
                  <div className="mt-2 flex gap-2">
                    <button type="button" className={`${btn} flex-1`} onClick={() => setShowToken(!showToken)}>{showToken ? "hide token." : "show token."}</button>
                    {confirm === "forget" ? (
                      <button type="button" className={`${btn} flex-1`} onClick={() => { saveKey("", ""); setConfirm(null); setNotice("key forgotten on this phone."); }}>yes, forget it.</button>
                    ) : (
                      <button type="button" className={`${btn} flex-1`} onClick={() => setConfirm("forget")}>forget my key.</button>
                    )}
                    <a className={`${btn} flex-1 text-center`} href="https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/" target="_blank" rel="noreferrer">cloudflare flux docs.</a>
                  </div>
                </details>
              </div>
            </details>
          </div>
        </section>
      )}

      {sheet === "words" && (
        <section aria-label="words sheet" className="flex h-[38dvh] flex-none flex-col border-t-2 border-[var(--text)] bg-[var(--bg)]">
          <div className="px-3 pt-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xl">words.</h2>
              <button type="button" aria-label="close sheet" className={`${btn} px-3`} onClick={() => setSheet(null)}>done.</button>
            </div>
            
          </div>
          <div className="px-3 pt-2">
            <div className="flex gap-1">
              {(["artist", "title", "logo"] as LayerId[]).map((id) => (
                <button key={id} type="button" aria-label={`edit ${id} words`} className={`${chip(layer === id)} flex-1`} onClick={() => setLayer(id)}>{id}.</button>
              ))}
            </div>
            <textarea aria-label={`${layer} text`} rows={2} maxLength={240} className="mt-2 w-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xl"
              value={word.text} placeholder={layer === "logo" ? "logo words, if you want them." : `${layer} words.`} onChange={(e) => patchWord(layer, { text: e.target.value })} />
            <p className="text-sm text-[var(--dim)]">return starts a new line. long words shrink to fit the cover.</p>
            {!img && word.show && word.text.trim() && Math.abs(luminance(word.color) - luminance(design.bg)) < 0.12 && (
              <p className="text-sm text-[var(--accent)]">these words are nearly the background colour. they will be hard to read. pick a stronger colour below.</p>
            )}
            {!word.show && <p className="text-sm text-[var(--accent)]">these words are hidden. show. below brings them back.</p>}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
            <h3 className="mt-2 text-lg">font.</h3>
            <div>
                {FONT_GROUPS.map((g) => (
                  <div key={g.label}>
                    <span className={label}>{g.label}</span>
                    <div className="grid grid-cols-2 gap-1">
                      {g.fonts.map((f) => (
                        <button key={f} type="button" aria-label={`use font ${f}`} onClick={() => patchWord(layer, { font: f })}
                          className={`border px-2 py-2 text-left text-lg ${word.font === f ? "bg-[var(--text)] text-[var(--bg)]" : "border-[var(--border)] bg-[var(--surface)]"}`}
                          style={{ fontFamily: `"${f}", sans-serif` }}>{word.text.trim() ? word.text.slice(0, 16) : f.toLowerCase()}</button>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
            <h3 className="mt-5 border-t border-[var(--border)] pt-3 text-lg">style.</h3>
            <div>
                <label className={label} htmlFor="word-size">size.</label>
                <input id="word-size" aria-label={`${layer} size`} type="range" min={0.02} max={0.24} step={0.002} className="w-full" value={word.size} onChange={(e) => patchWord(layer, { size: Number(e.target.value) })} />
                <label className={label} htmlFor="word-spacing">letter spacing.</label>
                <input id="word-spacing" aria-label={`${layer} letter spacing`} type="range" min={-0.05} max={0.6} step={0.01} className="w-full" value={word.spacing} onChange={(e) => patchWord(layer, { spacing: Number(e.target.value) })} />
                <label className={label} htmlFor="word-rot">tilt.</label>
                <input id="word-rot" aria-label={`${layer} tilt`} type="range" min={-20} max={20} step={0.5} className="w-full" value={word.rot} onChange={(e) => patchWord(layer, { rot: Number(e.target.value) })} />
                <span className={label}>colour.</span>
                <div className="flex flex-wrap items-center gap-2">
                  {SWATCHES.map((c) => (
                    <button key={c} type="button" aria-label={`${layer} colour ${c}`} className="h-10 w-10 border border-[var(--border)]" style={{ background: c }} onClick={() => patchWord(layer, { color: c })} />
                  ))}
                  <input type="color" aria-label={`${layer} custom colour`} className="h-10 w-14" value={word.color} onChange={(e) => patchWord(layer, { color: e.target.value })} />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className={btn} aria-label="toggle capitals" onClick={() => patchWord(layer, { upper: !word.upper })}>{word.upper ? "lowercase." : "capitals."}</button>
                  <button type="button" className={btn} aria-label="centre these words" onClick={() => patchWord(layer, { x: 0.5 })}>centre.</button>
                  <button type="button" className={btn} aria-label="show or hide these words" onClick={() => patchWord(layer, { show: !word.show })}>{word.show ? "hide." : "show."}</button>
                </div>
                <span className={label}>nudge. or drag the words on the cover.</span>
                <div className="flex gap-2">
                  {([["←", -0.01, 0], ["↑", 0, -0.01], ["↓", 0, 0.01], ["→", 0.01, 0]] as [string, number, number][]).map(([arrow, dx, dy]) => (
                    <button key={arrow} type="button" aria-label={`nudge ${layer} ${arrow}`} className={`${btn} flex-1 text-xl`}
                      onClick={() => patchWord(layer, { x: Math.min(1.05, Math.max(-0.05, word.x + dx)), y: Math.min(1.05, Math.max(-0.05, word.y + dy)) })}>{arrow}</button>
                  ))}
                </div>
            </div>
          </div>
        </section>
      )}

      {sheet === "export" && (
        <section aria-label="export sheet" className="flex h-[38dvh] flex-none flex-col border-t-2 border-[var(--text)] bg-[var(--bg)]">
          <div className="flex items-center justify-between px-3 pt-2">
            <h2 className="text-xl">export.</h2>
            <button type="button" aria-label="close sheet" className={`${btn} px-3`} onClick={() => setSheet(null)}>done.</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
            <div>
                <span className={label}>preview shape.</span>
                <div className="flex flex-wrap items-center gap-2">
                  {FORMATS.map((f) => (
                    <button key={f.id} type="button" aria-label={`export preview ${f.label}`} className={chip(format === f.id)} onClick={() => setFormat(f.id)}>{f.label}</button>
                  ))}
                </div>
                {format === "square" ? (
                  <button type="button" disabled={exporting} className="mt-3 w-full bg-[var(--accent)] px-4 py-4 text-xl text-[var(--on-accent)] disabled:opacity-60" onClick={() => void exportImage(3000, 3000, "image/png", "3000x3000")}>
                    {exporting ? "making…" : "distributor cover. 3000×3000 png."}
                  </button>
                ) : format === "post" ? (
                  <button type="button" disabled={exporting} className="mt-3 w-full bg-[var(--accent)] px-4 py-4 text-xl text-[var(--on-accent)] disabled:opacity-60" onClick={() => void exportImage(1080, 1350, "image/png", "post-1080x1350")}>
                    {exporting ? "making…" : "post. 1080×1350 png."}
                  </button>
                ) : (
                  <button type="button" disabled={exporting} className="mt-3 w-full bg-[var(--accent)] px-4 py-4 text-xl text-[var(--on-accent)] disabled:opacity-60" onClick={() => void exportImage(1080, 1920, "image/png", "story-1080x1920")}>
                    {exporting ? "making…" : "story. 1080×1920 png."}
                  </button>
                )}
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {format !== "square" && <button type="button" disabled={exporting} className={`${btn} py-3 text-lg disabled:opacity-50`} onClick={() => void exportImage(3000, 3000, "image/png", "3000x3000")}>distributor. 3000 png.</button>}
                  <button type="button" disabled={exporting} className={`${btn} py-3 text-lg disabled:opacity-50`} onClick={() => void exportImage(3000, 3000, "image/jpeg", "3000x3000")}>3000×3000 jpg.</button>
                  <button type="button" disabled={exporting} className={`${btn} py-3 text-lg disabled:opacity-50`} onClick={() => void exportImage(1080, 1080, "image/png", "square-1080")}>square. 1080.</button>
                  {format !== "post" && <button type="button" disabled={exporting} className={`${btn} py-3 text-lg disabled:opacity-50`} onClick={() => void exportImage(1080, 1350, "image/png", "post-1080x1350")}>post. 1080×1350.</button>}
                  {format !== "story" && <button type="button" disabled={exporting} className={`${btn} py-3 text-lg disabled:opacity-50`} onClick={() => void exportImage(1080, 1920, "image/png", "story-1080x1920")}>story. 1080×1920.</button>}
                </div>
                {img && Math.min(img.naturalWidth, img.naturalHeight) < 3000 && (
                  <p className="mt-2 text-sm text-[var(--accent)]">your image is {img.naturalWidth}×{img.naturalHeight}. the 3000 export stretches it bigger, so it may look soft. a photo at least 3000px on its short side stays sharp.</p>
                )}
                <p aria-live="polite" className="mt-2 text-sm text-[var(--dim)]">
                  {exportReadyKey === exportKey(primarySpec)
                    ? "the main export is ready, so share opens straight off your tap."
                    : "preparing the main export so share opens straight off your tap."}
                </p>
                <p className="mt-1 text-sm text-[var(--dim)]">exports open the share sheet where the phone allows it, otherwise they download. if share does not open, the file stays ready and try again. opens it off that tap. margins are a guide beside the cover. they never print.</p>
            </div>
            <h3 className="mt-5 border-t border-[var(--border)] pt-3 text-lg">notes for ident. and press.</h3>
            <div>
                <label className={label} htmlFor="credits">credits. carried to ident. and press.</label>
                <textarea id="credits" aria-label="credits" rows={3} maxLength={4000} className="w-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base"
                  placeholder="written by… produced by… photo by…" value={design.credits} onChange={(e) => patch({ credits: e.target.value })} />
                <span className={label}>carry notes. colours, fonts and credits for ident. and press.</span>
                <pre className="whitespace-pre-wrap border border-[var(--border)] bg-[var(--surface)] p-3 text-sm">{carryNotes}</pre>
                <div className="mt-2 flex gap-2">
                  <button type="button" className={`${btn} flex-1`} onClick={() => void copyText(carryNotes, "carry notes")}>copy notes.</button>
                  <button type="button" className={`${btn} flex-1`} onClick={() => void shareText(carryNotes, "sleeve-carry-notes.txt")}>share notes.</button>
                </div>
            </div>
            <h3 className="mt-5 border-t border-[var(--border)] pt-3 text-lg">song pack.</h3>
            <div>
                <p className="mt-1 text-base">
                  {packIn
                    ? `with this cover: ${packIn.song.title || "untitled"}. ${StitchSpine.contents(packIn).join(" · ")}.`
                    : "one file between the tools. open one for the title, artist and credits. put your cover in one for press. and ident."}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" disabled={packBusy} className={`${btn} flex-1 py-3 disabled:opacity-50`} onClick={() => packFileRef.current?.click()}>open a song pack.</button>
                  <button type="button" disabled={packBusy} className={`${btn} flex-1 py-3 disabled:opacity-50`} onClick={() => void makeSongPack()}>
                    {packBusy ? "working…" : "put the cover in a song pack."}
                  </button>
                </div>
                {packFile && (
                  <button type="button" className="mt-2 w-full bg-[var(--accent)] px-4 py-3 text-lg text-[var(--on-accent)]" onClick={() => void StitchSpine.send(packFile).then((r) => setNotice(r.say))}>
                    send the song pack.
                  </button>
                )}
                {packBefore && <button type="button" disabled={packBusy} className="mt-2 px-1 py-2 text-base text-[var(--dim)] underline" onClick={() => void packBack()}>put back what was there.</button>}
                <input ref={packFileRef} type="file" accept=".json,application/json" aria-label="choose a song pack" className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void openSongPack(f); }} />
            </div>
            <h3 className="mt-5 border-t border-[var(--border)] pt-3 text-lg">project backup.</h3>
            <div>
                <p className="mt-1 text-base">one cover lives on this phone. save a project backup to files or icloud and the whole cover travels: words, look, image, variants and settings. your cloudflare key is never in it.</p>
                {saveProblems.length > 0 && (
                  <p className="mt-1 text-base text-[var(--accent)]">{saveText}</p>
                )}
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={projectBusy} className={`${btn} flex-1 py-3 disabled:opacity-50`} onClick={() => void exportProject()}>
                    {projectBusy ? "working…" : "save project backup."}
                  </button>
                  <button type="button" disabled={projectBusy} className={`${btn} flex-1 py-3 disabled:opacity-50`} onClick={() => projectFileRef.current?.click()}>
                    open project backup.
                  </button>
                </div>
                <input ref={projectFileRef} type="file" accept=".json,application/json" aria-label="open a sleeve project backup" className="hidden"
                  onChange={(e) => { void onProjectFile(e.target.files?.[0]); e.target.value = ""; }} />
                {pendingProject && (
                  <div className="mt-3 border border-[var(--accent)] bg-[var(--surface)] p-3">
                    <p className="text-base">
                      open this backup? {pendingProject.design.words.artist.text || "no artist words"} / {pendingProject.design.words.title.text || "no title words"}
                      {pendingProject.imageBlob ? ", with its image" : ", no image"}
                      {pendingProject.variants.length ? `, ${pendingProject.variants.length} variant${pendingProject.variants.length === 1 ? "" : "s"}` : ""}
                      {pendingProject.exportedAt ? `. saved ${pendingProject.exportedAt.slice(0, 10)}` : ""}.
                      it replaces the cover on this phone. undo brings yours back whole.
                      {pendingProject.skippedVariants > 0 ? ` ${pendingProject.skippedVariants} damaged variant${pendingProject.skippedVariants === 1 ? " was" : "s were"} skipped.` : ""}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={projectBusy} className="flex-1 bg-[var(--accent)] px-3 py-3 text-lg text-[var(--on-accent)] disabled:opacity-50" onClick={() => void applyPendingProject()}>
                        yes, open it.
                      </button>
                      <button type="button" disabled={projectBusy} className={`${btn} flex-1 py-3 disabled:opacity-50`} onClick={cancelPendingProject}>
                        keep mine.
                      </button>
                    </div>
                  </div>
                )}
            </div>
          </div>
        </section>
      )}

      {/* three big thumb actions. everything else lives in their sheets. */}
      <nav aria-label="sleeve actions" className="pb-safe flex-none border-t border-[var(--border)] bg-[var(--bg)]">
        <div className="grid grid-cols-3">
          {([
            ["image", "image.", "photo · look · flux"],
            ["words", "words.", "font · colour"],
            ["export", "export.", "sizes · notes"],
          ] as const).map(([id, title, sub]) => (
            <button key={id} type="button" aria-label={`${id} actions`} aria-expanded={sheet === id}
              className={`px-2 py-3 text-center ${sheet === id ? "bg-[var(--text)] text-[var(--bg)]" : "active:bg-[var(--surface)]"}`}
              onClick={() => { if (id === "image") setThumbDesign(design); setSheet(sheet === id ? null : id); }}>
              <span className="block text-2xl leading-tight">{title}</span>
              <span className={`block text-xs ${sheet === id ? "" : "text-[var(--dim)]"}`}>{sub}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* full screen. the page underneath is untouched, so back lands
          exactly where you were: same sheet, same scroll, same layer. */}
      {full && (
        <div ref={fsDialogRef} role="dialog" aria-modal="true" aria-label="cover full screen"
          className="fixed inset-0 z-50 flex flex-col bg-[#231a15] text-[#e8e2d8]"
          onKeyDown={(e) => {
            if (e.key !== "Tab") return;
            const focusables = Array.from(fsDialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled])") ?? []);
            if (!focusables.length) return;
            const first = focusables[0]!, last = focusables[focusables.length - 1]!;
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
          }}>
          <div className="mt-2 flex flex-none items-center justify-between px-3 pb-2 pt-safe">
            <button ref={backBtnRef} type="button" aria-label="back from full screen" onClick={closeFull}
              className="border border-[#e8e2d8] bg-[#e8e2d8] px-4 py-2 text-lg text-[#231a15] active:bg-[#8a5240] active:text-[#f6f1e7]">
              back.
            </button>
            <button type="button" aria-label="undo last change" disabled={history.length === 0 && design === committedRef.current.design} onClick={undo}
              className="border border-[#8a7a6c] px-3 py-2 text-base text-[#e8e2d8] disabled:opacity-40 active:bg-[#8a5240]">
              undo.
            </button>
            <p className="text-sm text-[#c9bcab]">drag the layers. pinch the image.</p>
          </div>
          <div ref={fsAreaRef} className="flex min-h-0 flex-1 items-center justify-center">
            <canvas
              ref={fsCanvasRef} width={PW} height={PH}
              aria-label="cover full screen. drag the artist, title, logo or image layer, pinch to zoom the image, tap a layer to select it."
              className="block touch-none"
              style={{ width: fsCoverW, height: fsCoverH }}
              onPointerDown={(e) => onDown(e, true)} onPointerMove={onMove} onPointerUp={(e) => onUp(e, true)} onPointerCancel={(e) => onUp(e, true)}
            />
          </div>
          <div className="flex-none px-3 pb-safe">
            <div className="flex gap-1" role="group" aria-label="choose a layer">
              {(["artist", "title", "logo", "image"] as const).map((id) => (
                <button key={id} type="button" aria-label={`select ${id} layer`} aria-pressed={fsSel === id} className={fsChip(fsSel === id)}
                  onClick={() => { setFsSel(id); if (id !== "image") setLayer(id); }}>{id}.</button>
              ))}
            </div>
            {fsWord && !fsWord.text.trim() ? (
              <p className="py-3 text-center text-base text-[#c9bcab]">no {fsSel} words yet. back, then words. to add them.</p>
            ) : (
              <div className="mt-1 flex gap-1 pb-2">
                {fsSel === "image" ? (
                  <>
                    <button type="button" aria-label="zoom image out" className={fsBtn} onClick={() => patch({ imgScale: Math.max(0.3, design.imgScale / 1.12) })}>zoom out.</button>
                    <button type="button" aria-label="zoom image in" className={fsBtn} onClick={() => patch({ imgScale: Math.min(4, design.imgScale * 1.12) })}>zoom in.</button>
                    <button type="button" aria-label="centre image" className={fsBtn} onClick={() => patch({ imgX: 0, imgY: 0 })}>centre.</button>
                  </>
                ) : (
                  <>
                    <button type="button" aria-label={`make ${fsSel} words smaller`} className={fsBtn}
                      onClick={() => fsWord && patchWord(fsSel, { size: Math.max(0.02, fsWord.size - 0.006) })}>smaller.</button>
                    <button type="button" aria-label={`make ${fsSel} words bigger`} className={fsBtn}
                      onClick={() => fsWord && patchWord(fsSel, { size: Math.min(0.24, fsWord.size + 0.006) })}>bigger.</button>
                    <button type="button" aria-label={`centre ${fsSel} words`} className={fsBtn} onClick={() => patchWord(fsSel, { x: 0.5 })}>centre.</button>
                  </>
                )}
                <button type="button" aria-label="toggle safe margins" aria-pressed={guides}
                  className={`${fsBtn} ${guides ? "bg-[#8a5240]" : ""}`} onClick={() => setGuides(!guides)}>
                  margins.
                </button>
              </div>
            )}
            {!(fsWord && !fsWord.text.trim()) && (
              <div className="flex gap-1 pb-2" role="group" aria-label={`nudge ${fsSel} layer`}>
                {([["←", -0.01, 0], ["↑", 0, -0.01], ["↓", 0, 0.01], ["→", 0.01, 0]] as [string, number, number][]).map(([arrow, dx, dy]) => (
                  <button key={arrow} type="button" aria-label={`nudge ${fsSel} ${arrow}`} className={`${fsBtn} text-xl`}
                    onClick={() => {
                      if (fsSel === "image") patch({ imgX: Math.min(0.65, Math.max(-0.65, design.imgX + dx)), imgY: Math.min(0.65, Math.max(-0.65, design.imgY + dy)) });
                      else if (fsWord) patchWord(fsSel, { x: Math.min(1.05, Math.max(-0.05, fsWord.x + dx)), y: Math.min(1.05, Math.max(-0.05, fsWord.y + dy)) });
                    }}>{arrow}</button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
