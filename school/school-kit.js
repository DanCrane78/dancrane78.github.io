/* crumbs. for children and schools: grey sunday's classroom kit, one more choice beside the others. made in the browser as it plays, like the grey sunday
   kit itself, so there are no recordings and nothing to license: a hall door, a desk lid, a book, a ball, a pencil, a pencil case,
   a glockenspiel and the bell. loaded after /greysunday/kit.js in the children's look only.
   each sound is fn(ctx, time, destination, pitch), the same as the other kits. */
(function () {
  'use strict';
  const G = window.dcGrey; if (!G || G.kits.school) return;
  const NZ = new WeakMap();
  function noise(c) { let b = NZ.get(c); if (!b) { b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; NZ.set(c, b); } return b; }
  function env(g, t, a, pk, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(c, t, dest, type, f, pk, a, d, f2) { const s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (f2) s.frequency.exponentialRampToValueAtTime(f2, t + a + d * 0.6); env(g, t, a, pk, d); s.connect(g); g.connect(dest); s.start(t); s.stop(t + a + d + 0.05); }
  function hiss(c, t, dest, ft, f, q, pk, a, d, f2) { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(c); fl.type = ft; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d); fl.Q.value = q; env(g, t, a, pk, d); s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + a + d + 0.05); }
  const SCHOOL = [
    // 1 hall door: a heavy door swinging shut in a big room: a low boom and the latch
    (c, t, d) => { tone(c, t, d, 'sine', 110, 0.9, 0.003, 0.32, 46); hiss(c, t, d, 'lowpass', 700, 0.8, 0.35, 0.002, 0.12, 120); hiss(c, t + 0.05, d, 'bandpass', 2300, 3, 0.12, 0.001, 0.03); },
    // 2 desk lid: a wooden lid dropped shut: a knock with a bright edge
    (c, t, d) => { tone(c, t, d, 'triangle', 190, 0.5, 0.001, 0.09, 120); hiss(c, t, d, 'bandpass', 950, 1.4, 0.55, 0.001, 0.09); hiss(c, t, d, 'highpass', 3500, 0.7, 0.12, 0.0005, 0.02); },
    // 3 book shut: a soft slap of pages
    (c, t, d) => { hiss(c, t, d, 'lowpass', 2600, 0.7, 0.5, 0.001, 0.07, 500); tone(c, t, d, 'sine', 150, 0.3, 0.001, 0.06, 80); },
    // 4 ball bounce: a rubber ball on the hall floor
    (c, t, d) => { tone(c, t, d, 'sine', 230, 0.7, 0.001, 0.13, 95); tone(c, t, d, 'sine', 470, 0.12, 0.001, 0.05, 200); hiss(c, t, d, 'bandpass', 1800, 2, 0.08, 0.0005, 0.015); },
    // 5 pencil tap: the end of a pencil on the desk
    (c, t, d) => { hiss(c, t, d, 'bandpass', 3200, 2.5, 0.5, 0.0003, 0.018); tone(c, t, d, 'sine', 2350, 0.1, 0.0005, 0.03); },
    // 6 pencil case: a shake of pencils in a zip case
    (c, t, d) => { for (let i = 0; i < 7; i++) { const o = Math.random() * 0.12, a = 0.35 + Math.random() * 0.65; hiss(c, t + o, d, 'bandpass', 2500 + Math.random() * 3000, 2, 0.32 * a, 0.0005, 0.012 + Math.random() * 0.02); } hiss(c, t, d, 'highpass', 5000, 0.7, 0.05, 0.01, 0.12); },
    // 7 glockenspiel: a bar from the music cupboard. it plays a little tune
    (c, t, d, p) => { const f = 1046 * (p || 1); for (const [m, g, dd] of [[1, 0.2, 0.7], [2.76, 0.06, 0.25], [5.4, 0.025, 0.1]]) tone(c, t, d, 'sine', f * m, g, 0.0008, dd); hiss(c, t, d, 'highpass', 6000, 0.7, 0.05, 0.0003, 0.006); },
    // 8 school bell: one ring of a small bell
    (c, t, d, p) => { const f = 880 * (p || 1); for (const [m, g, dd] of [[1, 0.18, 1.1], [2.4, 0.07, 0.6], [3.9, 0.04, 0.35], [5.2, 0.02, 0.2]]) tone(c, t + 0.003, d, 'sine', f * m, g, 0.001, dd); hiss(c, t, d, 'bandpass', 4200, 2, 0.12, 0.0004, 0.008); }
  ];
  G.kits.school = SCHOOL;
  G.names.school = [['hall door', 'the big one'], ['desk lid', 'thunk'], ['book shut', 'flap'], ['ball bounce', 'pop'], ['pencil tap', 'click'], ['pencil case', 'rattle'], ['glockenspiel', 'tune'], ['school bell', 'ring']];
  const kn = G.kitName; G.kitName = (k) => (k === 'school' ? 'the classroom' : kn(k));
})();
