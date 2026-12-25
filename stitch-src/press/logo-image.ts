// logo from your image. free and on-device: the picture is sampled on a
// canvas here, never sent anywhere to be traced. out comes a simplified
// vector silhouette (contour-traced, then simplified), an edge drawing,
// a halftone tone grid and the picture's own colours.

import type { SheetData } from "./press";

export type LogoImage = SheetData["logo"]["image"];

export type ImageAnalysis = Pick<
  LogoImage,
  "path" | "edgePath" | "tones" | "cols" | "rows" | "colours" | "coverage"
>;

const hexOf = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("that picture could not be read here."));
    img.src = src;
  });
}

/** a small copy to keep with the sheet, so the trace can be redone later.
 *  transparency is kept (png); everything else becomes a modest jpeg. */
export async function prepareStoredImage(
  file: Blob,
): Promise<{ src: string; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const probe = document.createElement("canvas");
    const pw = Math.min(160, img.naturalWidth || 160);
    const ph = Math.max(1, Math.round((pw * (img.naturalHeight || pw)) / (img.naturalWidth || pw)));
    probe.width = pw;
    probe.height = ph;
    const pctx = probe.getContext("2d");
    if (!pctx) throw new Error("no canvas here.");
    pctx.drawImage(img, 0, 0, pw, ph);
    const px = pctx.getImageData(0, 0, pw, ph).data;
    let transparent = 0;
    for (let i = 3; i < px.length; i += 16) if ((px[i] ?? 255) < 240) transparent += 1;
    const hasAlpha = transparent > pw * ph * 0.01;

    for (const maxSide of [640, 512, 400, 320]) {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight, 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no canvas here.");
      if (!hasAlpha) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (hasAlpha) {
        const src = canvas.toDataURL("image/png");
        if (src.length <= 125000 || maxSide === 320) return { src, width: canvas.width, height: canvas.height };
      } else {
        for (const quality of [0.82, 0.68, 0.54, 0.42]) {
          const src = canvas.toDataURL("image/jpeg", quality);
          if (src.length <= 125000) return { src, width: canvas.width, height: canvas.height };
        }
      }
    }
    throw new Error("that picture is too detailed to keep with the sheet. try a smaller one.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

type Pt = { x: number; y: number };

function simplifyLoop(points: Pt[], epsilon: number): Pt[] {
  if (points.length < 5) return points;
  // drop collinear runs first: grid contours are mostly straight steps.
  const straight: Pt[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const prev = points[(i - 1 + points.length) % points.length] as Pt;
    const cur = points[i] as Pt;
    const next = points[(i + 1) % points.length] as Pt;
    const cross = (cur.x - prev.x) * (next.y - cur.y) - (cur.y - prev.y) * (next.x - cur.x);
    if (cross !== 0) straight.push(cur);
  }
  const pts = straight.length >= 3 ? straight : points;
  if (pts.length < 6) return pts;
  // douglas-peucker on the closed loop, anchored at its first point.
  const keep = new Array<boolean>(pts.length).fill(false);
  keep[0] = true;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop() as [number, number];
    if (b - a < 2) continue;
    const pa = pts[a] as Pt;
    const pb = pts[b] as Pt;
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const len = Math.hypot(dx, dy) || 1;
    let worst = -1;
    let worstDist = epsilon;
    for (let i = a + 1; i < b; i += 1) {
      const p = pts[i] as Pt;
      const dist = Math.abs(dy * p.x - dx * p.y + pb.x * pa.y - pb.y * pa.x) / len;
      if (dist > worstDist) {
        worstDist = dist;
        worst = i;
      }
    }
    if (worst >= 0) {
      keep[worst] = true;
      stack.push([a, worst], [worst, b]);
    }
  }
  const out = pts.filter((_, i) => keep[i]);
  return out.length >= 3 ? out : pts;
}

/** contour-trace a binary grid into simplified polygon paths, 0–100 box. */
function traceMask(mask: boolean[], detail: number): string {
  const at = (x: number, y: number) =>
    x < 0 || y < 0 || x >= detail || y >= detail ? false : Boolean(mask[y * detail + x]);
  const edges = new Map<string, Pt[]>();
  const addEdge = (from: Pt, to: Pt) => {
    const key = `${from.x},${from.y}`;
    const list = edges.get(key) ?? [];
    list.push(to);
    edges.set(key, list);
  };
  for (let y = 0; y < detail; y += 1) {
    for (let x = 0; x < detail; x += 1) {
      if (!at(x, y)) continue;
      if (!at(x, y - 1)) addEdge({ x: x + 1, y }, { x, y });
      if (!at(x, y + 1)) addEdge({ x, y: y + 1 }, { x: x + 1, y: y + 1 });
      if (!at(x - 1, y)) addEdge({ x, y }, { x, y: y + 1 });
      if (!at(x + 1, y)) addEdge({ x: x + 1, y: y + 1 }, { x: x + 1, y });
    }
  }
  const scale = 100 / detail;
  const num = (v: number) => Math.round(v * scale * 10) / 10;
  const loops: string[] = [];
  while (edges.size) {
    const firstKey = edges.keys().next().value as string;
    const [sx = 0, sy = 0] = firstKey.split(",").map(Number);
    const start: Pt = { x: sx, y: sy };
    const loop: Pt[] = [start];
    let cur = start;
    for (let guard = 0; guard < detail * detail * 4; guard += 1) {
      const key = `${cur.x},${cur.y}`;
      const outs = edges.get(key);
      if (!outs || !outs.length) break;
      const next = outs.pop() as Pt;
      if (!outs.length) edges.delete(key);
      if (next.x === start.x && next.y === start.y) break;
      loop.push(next);
      cur = next;
    }
    if (loop.length < 3) continue;
    const simple = simplifyLoop(loop, 0.9);
    loops.push(
      `M${simple.map((p) => `${num(p.x)} ${num(p.y)}`).join("L")}Z`,
    );
  }
  return loops.join("");
}

/** trace one picture. crop is a square window: zoom 100 = cover the square,
 *  under 100 pulls back, cropX/cropY nudge the focal point. */
export async function analyzeImage(
  src: string,
  opts: Pick<LogoImage, "mode" | "threshold" | "detail" | "invert" | "cropZoom" | "cropX" | "cropY">,
): Promise<ImageAnalysis> {
  const img = await loadImage(src);
  const S = 320;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas here.");
  const iw = img.naturalWidth || S;
  const ih = img.naturalHeight || S;
  const scale = Math.max(S / iw, S / ih) * (opts.cropZoom / 100);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (S - dw) / 2 + (opts.cropX / 100) * S;
  const dy = (S - dh) / 2 + (opts.cropY / 100) * S;
  ctx.drawImage(img, dx, dy, dw, dh);
  const px = ctx.getImageData(0, 0, S, S).data;
  const pixel = (x: number, y: number) => {
    const i = (y * S + x) * 4;
    return { r: px[i] ?? 0, g: px[i + 1] ?? 0, b: px[i + 2] ?? 0, a: px[i + 3] ?? 0 };
  };

  // the background, from the corners, for "different from the corners" mode.
  let bg = { r: 255, g: 255, b: 255 };
  {
    let r = 0, g = 0, b = 0, n = 0;
    for (const [cx, cy] of [[0, 0], [S - 14, 0], [0, S - 14], [S - 14, S - 14]] as const) {
      for (let y = cy; y < cy + 14; y += 2) {
        for (let x = cx; x < cx + 14; x += 2) {
          const p = pixel(x, y);
          if (p.a < 128) continue;
          r += p.r; g += p.g; b += p.b; n += 1;
        }
      }
    }
    if (n) bg = { r: r / n, g: g / n, b: b / n };
  }

  // colours, bucketed from the whole square.
  const buckets = new Map<string, { r: number; g: number; b: number; n: number }>();
  for (let y = 0; y < S; y += 4) {
    for (let x = 0; x < S; x += 4) {
      const p = pixel(x, y);
      if (p.a < 128) continue;
      const key = `${p.r >> 5}-${p.g >> 5}-${p.b >> 5}`;
      const cur = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
      cur.r += p.r; cur.g += p.g; cur.b += p.b; cur.n += 1;
      buckets.set(key, cur);
    }
  }
  const sorted = [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .map((c) => ({ r: c.r / c.n, g: c.g / c.n, b: c.b / c.n }));
  const picked: typeof sorted = [];
  for (const c of sorted) {
    if (picked.length >= 6) break;
    if (picked.every((q) => Math.hypot(q.r - c.r, q.g - c.g, q.b - c.b) > 44)) picked.push(c);
  }
  const colours = picked.map((c) => hexOf(c.r, c.g, c.b));

  // sample down to the trace grid.
  const detail = Math.max(24, Math.min(80, Math.round(opts.detail)));
  const cell = S / detail;
  const mask: boolean[] = [];
  const lumGrid: number[] = [];
  let tones = "";
  let filled = 0;
  for (let gy = 0; gy < detail; gy += 1) {
    for (let gx = 0; gx < detail; gx += 1) {
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      const x0 = Math.floor(gx * cell);
      const y0 = Math.floor(gy * cell);
      const step = Math.max(1, Math.floor(cell / 3));
      for (let y = y0; y < Math.min(S, y0 + cell); y += step) {
        for (let x = x0; x < Math.min(S, x0 + cell); x += step) {
          const p = pixel(x, y);
          r += p.r; g += p.g; b += p.b; a += p.a; n += 1;
        }
      }
      r /= n; g /= n; b /= n; a /= n;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      lumGrid.push(a < 40 ? 255 : lum);
      let inside: boolean;
      if (a < 90) {
        inside = false;
      } else if (opts.mode === "dark") {
        inside = lum < (opts.threshold / 100) * 255;
      } else if (opts.mode === "light") {
        inside = lum > ((100 - opts.threshold) / 100) * 255;
      } else {
        const dist = Math.hypot(r - bg.r, g - bg.g, b - bg.b) / 441;
        inside = dist > ((100 - opts.threshold) / 100) * 0.8;
      }
      if (opts.invert) inside = !inside;
      mask.push(inside);
      if (inside) filled += 1;
      let tone = a < 40 ? 0 : Math.round((1 - lum / 255) * 9);
      if (opts.invert) tone = 9 - tone;
      tones += String(Math.max(0, Math.min(9, tone)));
    }
  }

  // edges: strong luminance steps, merged into horizontal runs.
  const edgeCut = 118 - opts.threshold;
  const edgeCells: boolean[] = new Array(detail * detail).fill(false);
  for (let y = 0; y < detail; y += 1) {
    for (let x = 0; x < detail; x += 1) {
      const here = lumGrid[y * detail + x] ?? 255;
      const right = x + 1 < detail ? (lumGrid[y * detail + x + 1] ?? 255) : here;
      const down = y + 1 < detail ? (lumGrid[(y + 1) * detail + x] ?? 255) : here;
      if (Math.abs(right - here) + Math.abs(down - here) > edgeCut) {
        edgeCells[y * detail + x] = true;
      }
    }
  }
  const scale100 = 100 / detail;
  const num = (v: number) => Math.round(v * 10) / 10;
  let edgePath = "";
  for (let y = 0; y < detail; y += 1) {
    let runStart = -1;
    for (let x = 0; x <= detail; x += 1) {
      const on = x < detail && edgeCells[y * detail + x];
      if (on && runStart < 0) runStart = x;
      if (!on && runStart >= 0) {
        const cy = num((y + 0.5) * scale100);
        edgePath += `M${num(runStart * scale100)} ${cy}H${num(x * scale100)}`;
        runStart = -1;
      }
    }
  }

  return {
    path: traceMask(mask, detail),
    edgePath,
    tones,
    cols: detail,
    rows: detail,
    colours,
    coverage: Math.round((filled / (detail * detail)) * 1000) / 10,
  };
}

/** paper / ink / accent from an extracted palette. */
export function paletteRoles(colours: string[]): { paper: string; ink: string; accent: string } | null {
  const valid = colours.filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  if (valid.length < 2) return null;
  const rgb = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  };
  const lum = (hex: string) => {
    const { r, g, b } = rgb(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const sat = (hex: string) => {
    const { r, g, b } = rgb(hex);
    return Math.max(r, g, b) - Math.min(r, g, b);
  };
  const byLight = [...valid].sort((a, b) => lum(b) - lum(a));
  const paper = byLight[0] as string;
  const ink = byLight[byLight.length - 1] as string;
  const accent =
    [...valid].filter((c) => c !== paper && c !== ink).sort((a, b) => sat(b) - sat(a))[0] ?? ink;
  return { paper, ink, accent };
}
