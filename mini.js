/* mini drum machine on the homepage: 4 sounds x 8 steps, 808-style sounds made in the browser (nothing to download).
   "keep going" opens the full drum machine with the same pattern, as a normal beat link (#b=..., the drum machine's v2 share format). */
(function () {
  var root = document.getElementById('mini');
  if (!root) return;
  var ROWS = ['bd', 'sd', 'ch', 'cp'], STEPS = 8, BPM = 90;
  var cells = {}, ctx = null, noise = null, playing = false, step = 0, nextT = 0, timer = 0, counted = false;
  var playBtn = document.getElementById('miniPlay'), openA = document.getElementById('miniOpen');

  ROWS.forEach(function (k) { cells[k] = [].slice.call(root.querySelectorAll('.mini__cell[data-k="' + k + '"]')); });
  var on = function (k, i) { return cells[k][i].getAttribute('aria-pressed') === 'true'; };

  // ---- sounds ----
  function ac() {
    if (!ctx) {
      var C = window.AudioContext || window.webkitAudioContext; ctx = new C();
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function env(g, t, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dec); }
  function nz(t, type, f, q, peak, dec, delay) {
    var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    s.connect(fl); fl.connect(g); g.connect(ctx.destination); env(g, t + (delay || 0), peak, dec);
    s.start(t + (delay || 0)); s.stop(t + (delay || 0) + dec + 0.05);
  }
  var SOUND = {
    bd: function (t) { var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
      o.connect(g); g.connect(ctx.destination); env(g, t, 0.9, 0.55); o.start(t); o.stop(t + 0.6); },
    sd: function (t) { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(190, t);
      o.connect(g); g.connect(ctx.destination); env(g, t, 0.35, 0.1); o.start(t); o.stop(t + 0.15); nz(t, 'highpass', 1800, 0.7, 0.45, 0.17); },
    ch: function (t) { nz(t, 'highpass', 7000, 0.8, 0.28, 0.05); },
    cp: function (t) { [0, 0.011, 0.022].forEach(function (d) { nz(t, 'bandpass', 1100, 1.4, 0.5, 0.03, d); }); nz(t, 'bandpass', 1100, 1.4, 0.45, 0.2, 0.03); }
  };

  // ---- playback ----
  var stepDur = 60 / BPM / 2; // eighth notes
  function show(i) { root.querySelectorAll('.is-now').forEach(function (c) { c.classList.remove('is-now'); });
    if (i >= 0) ROWS.forEach(function (k) { cells[k][i].classList.add('is-now'); }); }
  function tick() {
    while (nextT < ctx.currentTime + 0.12) {
      var i = step, t = nextT;
      ROWS.forEach(function (k) { if (on(k, i)) SOUND[k](t); });
      setTimeout(function () { if (playing) show(i); }, Math.max(0, (t - ctx.currentTime) * 1000));
      step = (step + 1) % STEPS; nextT += stepDur;
    }
  }
  function play() { ac(); playing = true; step = 0; nextT = ctx.currentTime + 0.05; tick(); timer = setInterval(tick, 25);
    playBtn.setAttribute('aria-pressed', 'true'); playBtn.textContent = '■ stop';
    if (!counted && window.dcCount) { counted = true; window.dcCount('mini-play/home', 'home: played the mini drum machine'); } }
  function stop() { playing = false; clearInterval(timer); show(-1); playBtn.setAttribute('aria-pressed', 'false'); playBtn.textContent = '▶ play'; }
  playBtn.addEventListener('click', function () { playing ? stop() : play(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && playing) stop(); });

  root.addEventListener('click', function (e) {
    var c = e.target.closest('.mini__cell'); if (!c) return;
    var v = c.getAttribute('aria-pressed') !== 'true';
    c.setAttribute('aria-pressed', String(v));
    if (v && !playing) { ac(); SOUND[c.dataset.k](ctx.currentTime + 0.01); }
    link();
  });
  document.getElementById('miniClear').addEventListener('click', function () {
    ROWS.forEach(function (k) { cells[k].forEach(function (c) { c.setAttribute('aria-pressed', 'false'); }); }); link();
  });

  // ---- hand-off to the full drum machine ----
  function b64u(u) { var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function squeeze(txt) {
    var u = new TextEncoder().encode(txt);
    if (typeof CompressionStream === 'undefined') return Promise.resolve('j' + b64u(u));
    return new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()
      .then(function (ab) { return 'z' + b64u(new Uint8Array(ab)); });
  }
  var seq = 0;
  function link() {
    var pat = {}, my = ++seq;
    ROWS.forEach(function (k) { var ch = []; for (var i = 0; i < STEPS; i++) if (on(k, i)) ch.push(i * 2, 1); if (ch.length) pat[k] = { '~': ch }; });
    var o = { v: 2, n: 'my first beat', s: { bpm: BPM, kit: '808', slots: { A: { pat: pat } } } };
    squeeze(JSON.stringify(o)).then(function (z) { if (my === seq) openA.href = '/drums/#b=' + z; }).catch(function () {});
  }
  openA.addEventListener('click', function () { if (playing) stop(); if (window.dcCount) window.dcCount('mini-open/home', 'home: took a mini beat to the drum machine'); });
  link();
})();
