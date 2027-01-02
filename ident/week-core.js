// ident.: the plain sums behind the week. no page, no storage, so it can be tested on its own. everything here is in seconds of the song unless it says so.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.IdentCore = make(); })(typeof self !== 'undefined' ? self : this, () => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r3 = (x) => Math.round(x * 1000) / 1000;
  // seven videos from one song. mode and len are ident.'s own clip lengths. max is the longest the place takes
  const VARIANTS = [
    { id: 'hook', n: 'hook', fmt: '9:16', mode: 'short', secs: 7, d: 'the first thing people see' },
    { id: 'reel', n: 'reel', fmt: '9:16', mode: 'reel', len: 30, secs: 30, d: 'reels, tiktok, shorts' },
    { id: 'story', n: 'story', fmt: '9:16', mode: 'story', secs: 15, d: 'one story' },
    { id: 'canvas', n: 'canvas loop', fmt: '9:16', mode: 'canvas', secs: 8, d: 'spotify canvas. silent, and it loops' },
    { id: 'post', n: 'post', fmt: '4:5', mode: 'story', secs: 15, d: 'the feed' },
    { id: 'square', n: 'square', fmt: '1:1', mode: 'reel', len: 30, secs: 30, d: 'feed, facebook, x' },
    { id: 'wide', n: 'wide', fmt: '16:9', mode: 'full', secs: 0, d: 'youtube. the whole song' }];
  const LIMITS = { short: [2, 15], story: [3, 15], reel: [5, 90], canvas: [3, 8] };

  // ---- bars. off is where a bar starts
  const grid = (bpm, off, beats) => (bpm >= 20 && bpm <= 400 ? { beat: 60 / bpm, bar: 60 / bpm * (beats || 4), off: +off || 0 } : null);
  const down = (t, g, u) => g.off + Math.floor((t - g.off) / (u || g.bar) + 1e-6) * (u || g.bar);
  const near = (t, g, u) => g.off + Math.round((t - g.off) / (u || g.bar)) * (u || g.bar);
  const bars = (a, b, g, u) => { const out = [], s = u || g.bar; for (let k = Math.ceil((a - g.off) / s - 1e-6); g.off + k * s <= b + 1e-6 && out.length < 5000; k++) out.push(g.off + k * s); return out; };
  // a clip of at most T seconds whose first and last moments are on bar lines: it starts on the bar line at or before the first word, so no word is cut
  function barCut(t0, T, end, g) { if (!g) return null; let n = Math.floor((T + 0.02) / g.bar), first = ((g.off % g.bar) + g.bar) % g.bar; if (n < 1) return null; if (first > g.bar - 1e-6) first = 0;
    let cs = down(t0 + 0.03, g); if (cs < first - 1e-6) return null; const last = down(end + 0.02, g) - n * g.bar, moved = cs > last + 1e-6; if (moved) cs = last; if (cs < first - 1e-6) { cs = first; n = Math.floor((end + 0.02 - first) / g.bar); } if (n < 1) return null; return { cs: Math.max(0, r3(cs)), ce: r3(cs + n * g.bar), bars: n, moved }; }
  // dragging an edge: keeps the clip inside the song and inside what the place allows
  function trim(cut, edge, t, { mode, end, g, snap }) { const [lo, hi] = LIMITS[mode] || [1, end]; let v = snap && g ? near(t, g) : t; let { cs, ce } = cut;
    if (edge === 'start') { v = clamp(v, Math.max(0, ce - hi), ce - lo); if (snap && g) { v = near(v, g); if (ce - v > hi + 0.02 || v < 0) v += g.bar; if (ce - v < lo) v -= g.bar; if (v < 0 || ce - v > hi + 0.02) return cut; } cs = v; }
    else { v = clamp(v, cs + lo, Math.min(end, cs + hi)); if (snap && g) { v = near(v, g); if (v - cs > hi + 0.02 || v > end + 0.02) v -= g.bar; if (v - cs < lo) v += g.bar; if (v > end + 0.02 || v - cs > hi + 0.02) return cut; } ce = v; }
    return { cs: r3(cs), ce: r3(ce) }; }

  // ---- picture cuts: where the shot changes inside a clip
  function cutsIn({ cs, ce, marks, every, g }) { let c = []; if (every === 'marks' || !every) c = (marks || []).slice(); else if (every !== 'none' && g) c = bars(cs, ce, g, g.bar * (+every || 1)); return [...new Set(c.map(r3))].filter((t) => t > cs + 0.1 && t < ce - 0.1).sort((a, b) => a - b); }
  // which shot is up at t, when it came up, and how far into its footage it starts (a shot that comes back carries on, it does not repeat)
  function shotAt(t, cs, ce, cuts, shots) { const n = shots.length; if (!n) return null; let k = 0; while (k < cuts.length && cuts[k] <= t + 1e-6) k++; const seg = (i) => [i ? cuts[i - 1] : cs, i < cuts.length ? cuts[i] : ce]; const i = k % n, D = shots[i].dur || 0; let used = 0; for (let j = i; j < k; j += n) { const [a, b] = seg(j); used += b - a; } const [a, b] = seg(k); let at = 0; if (D) { at = used % D; if (at + (b - a) > D && D >= b - a) at = Math.max(0, Math.min(at, D - (b - a))); } return { i, k, t0: a, t1: b, at, src: D ? (at + Math.max(0, t - a)) % D : 0 }; }
  const toggleMark = (marks, t, tol) => { const hit = (marks || []).findIndex((m) => Math.abs(m - t) <= (tol || 0.06)); return hit >= 0 ? marks.filter((_, i) => i !== hit) : [...(marks || []), r3(t)].sort((a, b) => a - b); };

  // ---- the caption pack. words and times come from the song, never from listening to it
  const stamp = (s, sep) => { const ms = Math.max(0, Math.round(s * 1000)), p = (n, w) => String(n).padStart(w, '0'); return `${p(Math.floor(ms / 3600000), 2)}:${p(Math.floor(ms / 60000) % 60, 2)}:${p(Math.floor(ms / 1000) % 60, 2)}${sep}${p(ms % 1000, 3)}`; };
  function cues(lines, cs, ce) { const on = (lines || []).filter((l) => l.t1 > cs + 0.1 && l.t0 < ce - 0.1); return on.map((l, i) => ({ a: Math.max(0, l.t0 - cs), b: Math.min(ce - cs, Math.max(l.t0 + 0.3, Math.min(l.t1, on[i + 1] ? on[i + 1].t0 : 1e9)) - cs), x: l.x })).filter((c) => c.b > c.a); }
  const srt = (c) => c.map((q, i) => `${i + 1}\r\n${stamp(q.a, ',')} --> ${stamp(q.b, ',')}\r\n${q.x}\r\n`).join('\r\n');
  const vtt = (c) => 'WEBVTT\n\n' + c.map((q) => `${stamp(q.a, '.')} --> ${stamp(q.b, '.')}\n${q.x.replace(/&/g, '&amp;').replace(/</g, '&lt;')}\n`).join('\n');
  const slug = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  const fileBase = ({ song, v, date }) => `${slug(song) || 'song'}-${VARIANTS.findIndex((x) => x.id === v.id) + 1}-${slug(v.n)}-${v.fmt.replace(':', 'x')}-${date}`;
  const csv = (rows) => '\ufeff' + rows.map((r) => r.map((x) => { let s = String(x == null ? '' : x); if (/^[=+@\t\r-]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n') + '\r\n';
  // what: [{file, n, fmt, secs, cap, tags, alt, cues, canvas}] -> [{name, text}]
  function captionPack(what) { const out = []; for (const w of what) { const b = w.file.replace(/\.[a-z0-9]+$/, ''); out.push({ name: `captions/${b}.txt`, text: `${w.cap}\n\n${w.tags}\n\nalt text:\n${w.alt}\n` }); if (w.cues.length && !w.canvas) out.push({ name: `captions/${b}.srt`, text: srt(w.cues) }, { name: `captions/${b}.vtt`, text: vtt(w.cues) }); }
    out.push({ name: 'captions/all.csv', text: csv([['file', 'for', 'shape', 'seconds', 'caption', 'hashtags', 'alt text'], ...what.map((w) => [w.file, w.n, w.fmt, Math.round(w.secs * 10) / 10, w.cap, w.tags, w.alt])]) }); return out; }

  // ---- clear of the buttons, as shares of the frame. each app moves its buttons now and then, so these are about right, not exact
  const ZONES = { instagram: { n: 'instagram', reel: [0.07, 0.14, 0.86, 0.65], story: [0.06, 0.14, 0.94, 0.8] }, tiktok: { n: 'tiktok', reel: [0.06, 0.08, 0.87, 0.75], story: [0.06, 0.08, 0.87, 0.75] }, shorts: { n: 'youtube shorts', reel: [0.05, 0.15, 0.87, 0.7], story: [0.05, 0.15, 0.87, 0.7] } };
  const zone = (id, kind) => { if (id !== 'all') return (ZONES[id] || ZONES.instagram)[kind]; const z = Object.values(ZONES).map((q) => q[kind]); return [Math.max(...z.map((q) => q[0])), Math.max(...z.map((q) => q[1])), Math.min(...z.map((q) => q[2])), Math.min(...z.map((q) => q[3]))]; };

  // ---- variations: new ideas from the layout you have. what is locked stays exactly as it is, and the words always stay readable
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16)), lum = (h) => { const c = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }, ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const hsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + (((h % 360) + 360) % 360) / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  const PARTS = { moves: ['style', 'pulse'], font: ['font', 'track', 'lh'], colours: ['bg', 'bg2', 'fg', 'hi', 'acc', 'v1', 'v2'], placing: ['align', 'pos', 'size', 'case', 'lay'], background: ['bgType', 'vis', 'dark', 'blur', 'grain', 'vignette', 'move', 'vid', 'edge'] };
  function colours(rnd) { for (let go = 0; go < 60; go++) { const h = rnd() * 360, d = rnd() < 0.6, c = { bg: hsl(h, 0.15 + rnd() * 0.4, d ? 0.07 + rnd() * 0.08 : 0.88 + rnd() * 0.08) }; c.bg2 = hsl(h + 30, 0.4, d ? 0.2 : 0.8); c.fg = hsl(h + 180, 0.15, d ? 0.95 : 0.1); c.hi = hsl(h + 120 + rnd() * 120, 0.8, d ? 0.68 : 0.34); c.acc = d ? '#000000' : '#ffffff'; c.v1 = c.hi; c.v2 = hsl(h + 60, 0.7, d ? 0.75 : 0.28); if (ratio(c.fg, c.bg) >= 7 && ratio(c.hi, c.bg) >= 4.5 && ratio(c.v2, c.bg) >= 4.5) return c; } return { bg: '#141414', bg2: '#262626', fg: '#ffffff', hi: '#ffd84d', acc: '#000000', v1: '#ffd84d', v2: '#ffffff' }; }
  // have: { styles, fonts, visuals, backs } what this device can draw. flash is left out: fast colour changes are not safe for everyone, so it is only ever your own choice
  function vary(look, locks, rnd, have) { const l = JSON.parse(JSON.stringify(look)), pick = (a) => a[Math.floor(rnd() * a.length) % a.length], free = (k) => !(locks || {})[k];
    if (free('moves')) l.style = pick(have.styles.filter((s) => s !== 'flash' && s !== look.style)); if (free('font')) { l.font = pick(have.fonts.filter((f) => f !== look.font)); l.track = 0; l.lh = 1.1; }
    if (free('placing')) { l.align = pick(['left', 'center', 'right']); l.pos = pick(['top', 'mid', 'bottom']); l.size = pick([0.85, 1, 1.15]); l.case = pick(['as', 'lower', 'upper']); l.lay = { ...(look.lay || {}) }; delete l.lay.words; }
    if (free('background')) { l.bgType = pick(have.backs); if (l.bgType === 'visual') l.vis = pick(have.visuals); l.grain = rnd() < 0.3; l.vignette = rnd() < 0.3; }
    const over = ['picture', 'video', 'shots', 'visual'].includes(l.bgType); if (free('background')) l.dark = over ? 0.4 : l.dark; if (free('colours')) { Object.assign(l, colours(rnd)); if (over) { l.fg = '#ffffff'; l.acc = '#000000'; if (lum(l.hi) < 0.35) l.hi = '#ffd84d'; l.v1 = l.hi; l.v2 = '#ffffff'; } } if (free('background')) l.edge = over ? 'drop' : 'none'; return l; }

  // ---- coverr: free, filmed clips only. asked for that way, and checked again here
  const COVERR = { api: 'https://api.coverr.co/videos', link: 'https://coverr.co/?utm_source=ident&utm_medium=referral&utm_campaign=api', credit: 'Videos by Coverr (coverr.co)', licence: 'https://coverr.co/license' };
  const coverrAsk = (q, page, tall) => `${COVERR.api}?${new URLSearchParams({ query: q, page, page_size: 18, urls: 'true', sort: 'popular', filter: `is_premium:false,-is_ai_generated:true${tall == null ? '' : `,is_vertical:${!!tall}`}` })}`;
  const coverrOk = (v) => !!(v && v.id && v.urls && /^https:\/\/([a-z0-9-]+\.)*coverr\.co\//.test(v.urls.mp4_download || v.urls.mp4 || '') && !v.is_premium && !v.premium && !v.is_ai_generated && !v.ai && !v.is_sponsored && !v.sponsored && !(v.tags || []).some((t) => /^(ai|ai[- ]generated|sponsored)$/i.test(t)) && !/shutterstock|istock|premiumbeat/i.test([v.source, v.provider, v.vendor].join(' ')));

  // ---- the queue: one video at a time. a failure never takes the finished ones with it
  class Queue { constructor(items) { this.items = items.map((x) => ({ state: 'waiting', why: '', ...x })); this.running = false; this.halt = false; }
    get left() { return this.items.filter((x) => x.state === 'waiting').length; }
    async run(make, on) { if (this.running) return; this.running = true; this.halt = false; try { for (;;) { const it = this.items.find((x) => x.state === 'waiting'); if (!it || this.halt) break; it.state = 'making'; on?.(it); try { it.out = await make(it); it.state = 'done'; } catch (e) { if (e && e.message === 'stopped') { it.state = 'waiting'; on?.(it); break; } it.state = 'failed'; it.why = (e && e.message) || 'it did not work'; } on?.(it); } } finally { this.running = false; } }
    retry(id) { const it = this.items.find((x) => x.id === id); if (it && it.state === 'failed') { it.state = 'waiting'; it.why = ''; } } }
  // where a beat falls, from the sound: the loudest regular pulse at this tempo. it finds the beat, not which beat is the one
  function phase(x, sr, bpm) { const hop = Math.round(sr / 200), n = Math.floor(x.length / hop), e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = i * hop; j < (i + 1) * hop; j += 2) s += x[j] * x[j]; e[i] = Math.log1p(1000 * s / hop); } const P = 60 / bpm * 200; let best = -1, at = 0; for (let p = 0; p < P; p++) { let s = 0; for (let t = p; t < n - 1; t += P) { const i = Math.round(t); if (i > 0) s += Math.max(0, e[i] - e[i - 1]); } if (s > best) { best = s; at = p; } } return at / 200; }
  // the tempo, from the sound and from where the lines start: two witnesses, because either alone is often out by a half or a third
  function tempo(x, sr, starts) { const hop = Math.round(sr / 200), n = Math.floor(x.length / hop), e = new Float32Array(n); let prev = 0, mean = 0; for (let i = 0; i < n; i++) { let s = 0; for (let j = i * hop; j < (i + 1) * hop; j++) s += x[j] * x[j]; const v = Math.log1p(1000 * Math.sqrt(s / hop)); e[i] = Math.max(0, v - prev); prev = v; mean += e[i] / n; } if (!(mean > 1e-5) || n < 800) return null; for (let i = 0; i < n; i++) e[i] -= mean;
    const top = Math.min(1700, n >> 1), ac = new Float32Array(top + 2); for (let l = 0; l <= top; l++) { let s = 0; for (let i = 0; i + l < n; i++) s += e[i] * e[i + l]; ac[l] = s / (n - l); } const at = (l) => { if (l > top) return 0; const i = Math.floor(l), f = l - i; return (ac[i] * (1 - f) + ac[i + 1] * f) / ac[0]; }, peak = (l) => Math.max(at(l - 1), at(l), at(l + 1)); const all = [];
    for (let b = 60; b <= 180; b += 0.1) { const L = 12000 / b; let s = peak(L) * 0.25 + peak(2 * L) * 0.25 + peak(4 * L) * 0.5; if (starts && starts.length > 3) { let r = 0, q = 0; for (const t of starts) { const a = 2 * Math.PI * t * b / 60; r += Math.cos(a); q += Math.sin(a); } s += 0.5 * Math.hypot(r, q) / starts.length; } s *= Math.exp(-Math.pow(Math.log2(b / 105) / 1.6, 2)); all.push([s, b]); }
    all.sort((a, b) => b[0] - a[0]); const near = all.filter((q) => q[0] > all[0][0] * 0.995 && Math.abs(q[1] - all[0][1]) < 1); let bpm = near.reduce((a, q) => a + q[1], 0) / near.length; if (Math.abs(bpm - Math.round(bpm)) < 0.25) bpm = Math.round(bpm); return { bpm: Math.round(bpm * 10) / 10, next: (all.find((q) => Math.abs(q[1] / bpm - 1) > 0.04) || [0, 0]).slice().reverse() }; }
  // which beat is the first of the bar: the one most lines start on
  function firstBeat(at, bpm, starts) { const b = 60 / bpm, n = [0, 0, 0, 0]; for (const t of starts || []) { const k = Math.round((t - at) / b); if (Math.abs(t - at - k * b) < b * 0.3) n[((k % 4) + 4) % 4]++; } return at + n.indexOf(Math.max(...n)) * b; }
  return { VARIANTS, LIMITS, grid, down, near, bars, barCut, trim, cutsIn, shotAt, toggleMark, cues, srt, vtt, stamp, slug, fileBase, csv, captionPack, ZONES, zone, PARTS, ratio, lum, colours, vary, Queue, phase, tempo, firstBeat, COVERR, coverrAsk, coverrOk };
});
