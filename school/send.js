/* crumbs. for children and schools: the one-thing-at-a-time activities' shared layer. every activity page loads this after its own markup.
   - the eight activities: their names (what you make), three-word instructions, tints and the teacher's notes,
     and two more for just play. (feel the beat, copy me), with no goal;
   - just play: ?play, or a play-only activity. the levels become ways to play, all open, and nothing is announced;
   - one way to press: touch, mouse, keyboard, a switch (space or enter), resting to press (crumbs-access), or a scan that
     steps through the big buttons for a single switch;
   - how easy a press is (sensitivity), kept on this device;
   - levels that open as a pupil goes: counted on this device only, never about who;
   - the teacher's panel: notes, the loudest it can go, sensitivity, scanning, low contrast, start again;
   - keep my song: the song goes into a link, and school.js shows it as one qr code;
   - the camera (face or hand) on this device only, through the same face and hand readers as facekit and the theremin.
   no accounts, no names, nothing sent. colours, letters and sizes come from /children/kids.css, the rules from /children/control.js. */
(function () {
  'use strict';
  if (window.SEND) return;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TINTS = ['var(--peach)', 'var(--leaf)', 'var(--grape)', 'var(--berry)', 'var(--sky)', 'var(--sun)'];

  /* ---------- the eight ---------- */
  const ACTS = {
    band: { t: 'play one note in a band.', say: 'tap your note.', s: 'everyone has one note. the teacher\'s screen keeps the band in time.', out: 'you keep: your part, as a link.', tint: 'var(--grape)', net: 1,
      lv: [['your note', 0], ['keep it going', 8], ['your own rhythm', 24]],
      n: { time: '15 to 25 minutes.', idea: 'an ensemble: one note each, and together it\'s music. every note fits the chord, so nothing sounds wrong.', how: 'open this on the board and press be the conductor. pupils scan the code and tap their note. you start the beat, change the speed, quieten a device or swap two notes. each change waits for the next bar.', ask: 'can we play our notes from the lowest to the highest, one at a time?', access: 'the note is one big button: tap, space, enter, a switch, or resting to press. it also works on its own, without the board.' } },
    cause: { t: 'make a sound happen.', say: 'press for sound.', s: 'press anywhere, any way. a sound and a colour, straight away.', out: 'you keep: what you played, as a link.', tint: 'var(--peach)',
      lv: [['one sound', 0], ['a little tune', 10], ['two sides', 25]],
      n: { time: '5 to 10 minutes, as often as you like.', idea: 'cause and effect: i do something, and the music answers. there are no wrong notes.', how: 'the whole screen is the button. any key, a switch, a tap, or resting to press all work. set how easy a press is below.', ask: 'can you make it wait, then play?', access: 'for pupils who press by accident, choose steady: a press must be held a moment, and repeats close together are ignored.' } },
    mysounds: { t: 'play the sounds of your classroom.', s: 'record a clap, a tap or a voice, then play it in tune.', say: 'record, then play.', out: 'you keep: the pattern, as a link. the sounds stay here.', tint: 'var(--leaf)', mic: 1,
      lv: [['a sound', 0], ['a tune', 6], ['a pattern', 20]],
      n: { time: '10 to 20 minutes.', idea: 'any sound can be music: high and low, short and long.', how: 'press record and make a sound for two seconds. it plays back straight away, and again as a tune. no microphone? the ready-made sounds work the same.', ask: 'whose sound makes the best low note?', access: 'every sound is a big button. delete is beside each one and asks nothing: one press and it\'s gone.' } },
    choose: { t: 'build a song by choosing.', say: 'pick one of two.', s: 'two big choices at a time. each one adds to your song.', out: 'you keep: your song, as a link.', tint: 'var(--berry)',
      lv: [['three choices', 0], ['seven choices', 1], ['a chorus too', 3]],
      n: { time: '5 to 15 minutes.', idea: 'composing is choosing: a beat, a sound, a shape for the tune.', how: 'two big buttons. listen to each, then pick one. from seven choices, there\'s a choice of drums (real or a drum machine) and of bass (a bass guitar or a synth). after the last choice your song plays, and two things can be drawn on it: the rhythm, a grid of squares to paint across with a finger (piano, bass, kick, snare and hat), and the pad, a line drawn across the song for how loud the held chords swell. the pad shapes under it do the same with one press.', ask: 'which choice changed the song the most?', access: 'with two switches: space picks the left, enter picks the right. with one switch, turn on scanning below: the choices light up in turn and any press picks the lit one. the drawing is extra: every square is a button, so a keyboard or a switch can turn them on one at a time, and the pad shapes stand in for drawing the line.' } },
    calm: { t: 'listen to a calm loop.', say: 'press to start.', s: 'slow, soft music that never jumps. stop it any time.', out: 'you keep: your calm loop, as a link.', tint: 'var(--sky)',
      lv: [['listen', 0], ['choose a colour', 1], ['add a bell', 3]],
      n: { time: 'as long as it helps. it can stop itself after a few minutes.', idea: 'tempo and dynamics: slow and quiet music changes how we feel.', how: 'press start. the music fades in slowly and is quieter than the rest. stop is always on screen and every key stops it.', ask: 'what does this music make you think of?', access: 'no sudden sounds, no drums, soft at the top for ear defenders. a low contrast screen and stillness are one press away.' } },
    faces: { t: 'play in a face orchestra.', say: 'move your face.', s: 'open your mouth to sing, raise your eyebrows to go higher. every device plays one part.', out: 'you keep: your part, as a link.', tint: 'var(--sun)', cam: 1,
      lv: [['one move', 0], ['two moves', 10], ['in time', 30]],
      n: { time: '10 to 15 minutes.', idea: 'an orchestra: different instruments, one piece. everything is in the same key, so the room always sounds together.', how: 'each device picks a part: choir, bells, bass or drum. turn on the camera, or tap the big button instead. hands-free: no touching needed once it\'s on.', ask: 'if only the bass plays, what\'s missing?', access: 'the camera is optional and only reads movement on this device: it never records, saves or sends a picture. it never follows the eyes. sensitivity sets how big a move must be.' } },
    story: { t: 'tell a story in sounds.', say: 'pick, then play.', s: 'choose pictures, and each one becomes a sound. play your story back.', out: 'you keep: your story, as a link.', tint: 'var(--peach)',
      lv: [['three pictures', 0], ['six pictures', 1], ['loud and soft', 3]],
      n: { time: '10 to 20 minutes.', idea: 'structure: a beginning, a middle and an end, told in sound.', how: 'pick a picture for each box, then play. a starter gives a story to begin with.', ask: 'what would happen next in your story?', access: 'pictures are big buttons with words, read out by screen readers. play reads each picture\'s name as it sounds.' } },
    move: { t: 'conduct the music.', say: 'move to conduct.', s: 'your hand, a switch or the arrows make the music faster, slower, louder or softer.', out: 'you keep: your conducting, as a link.', tint: 'var(--leaf)', cam: 1,
      lv: [['loud and soft', 0], ['fast and slow', 20], ['stop and go', 60]],
      n: { time: '5 to 15 minutes.', idea: 'tempo and dynamics: a conductor shows speed and loudness, and the band follows.', how: 'press start. with the camera: hand high is loud, hand low is soft; to the right is faster, to the left slower. without it: tap the beat to set the speed, and use the two big buttons for loudness.', ask: 'can you make the music sound tired, then excited?', access: 'one switch taps the speed. resting on the big buttons works for eye-gaze devices. the camera is optional and reads the hand only, on this device.' } }
  };
  /* ---------- just play: two more, with no goal. their ways are all open from the start ---------- */
  ACTS.feel = { t: 'feel the beat.', say: 'see it. feel it.', s: 'a slow ring on every beat that you can see, and a low thump you can feel. tap along, or just watch.', out: 'no goal. nothing to keep.', tint: 'var(--berry)', play: 1, cam: 1,
    lv: [['just the beat', 0], ['strong and soft', 0], ['a rhythm', 0]],
    n: { time: 'as long as you like.', idea: 'the beat: a steady pulse under music. strong and soft beats make a pattern; a rhythm sits on top of the beat.', how: 'press the big square to start. the beat shows as a ring that swells slowly and settles, a number, and four beat marks, and thumps low. tap the square along with it, or just watch. slower and faster change the speed. sound off keeps the picture. stop, or escape, ends it at any time.', ask: 'can you clap the strong beat? can you walk to it?', access: 'made for pupils who are deaf or hard of hearing as much as anyone: every beat is seen (ring, number, marks) as well as heard, and the thump is low so it can be felt through a table or a speaker. nothing flashes: the background stays still, the ring grows and shrinks slowly, and there are never more than three changes a second. with reduced motion or stillness on, the ring fades instead of growing, and gentle is a low contrast look. some android tablets can also buzz on the beat; ipads and iphones can\'t, and nothing needs it. any key, a switch, resting to press, or opening your mouth with the camera all tap.' } };
  ACTS.copy = { t: 'copy me.', say: 'listen, then copy.', s: 'it plays a few notes. you play them back. there are no wrong notes.', out: 'no goal. nothing to keep.', tint: 'var(--grape)', play: 1,
    lv: [['see and hear', 0], ['just see', 0], ['your turn first', 0]],
    n: { time: '5 to 15 minutes.', idea: 'call and response: listening, remembering, and answering. it\'s how songs are taught and how bands talk to each other.', how: 'press listen. the big shapes light up one by one as a short tune plays. then play it back on the pads. it starts with two pads and two notes; more notes, more pads, slower and faster are at the bottom. just see turns the sound off: the shapes still light up in order. your turn first: you play, and it copies you. there\'s no score, and again replays the tune whenever you like.', ask: 'can you copy three notes? can you make up a tune for a friend to copy?', access: 'two to four big pads, each with its own colour, shape and number. keys 1 to 4 play them, a switch with scanning steps through them, and resting to press works too. the pattern is always shown as well as played, so it works for pupils who are deaf or hard of hearing and with the sound off. if a pupil plays something else, it says so kindly and offers the tune again: nothing is ever wrong.' } };
  /* the teacher hid the microphone: play the sounds of your classroom plays the ready sounds, and says so */
  if (window.schoolMicOn && !window.schoolMicOn()) { const m = ACTS.mysounds; m.s = 'a clap, a block and a bell, played in tune.'; m.say = 'ready sounds, then play.';
    m.n = Object.assign({}, m.n, { how: 'press use ready sounds. each plays straight away, and again as a tune. the microphone is hidden on this device.' }); }
  /* the teacher hid the camera activities: these three play with their big buttons, and their words and notes say only that */
  if (window.schoolSettings && window.schoolSettings.get().camera === false) {
    const f = ACTS.faces, m = ACTS.move, b = ACTS.feel;
    f.say = 'press to sing.'; f.s = 'press the big button to sing your part. every device plays one part.';
    f.n = Object.assign({}, f.n, { how: 'each device picks a part: choir, bells, bass or drum. tap the big button to play it.', access: 'one big button: a tap, a switch, the keyboard or resting to press all play it.' });
    m.s = 'a switch, a tap or the arrows make the music faster, slower, louder or softer.';
    m.n = Object.assign({}, m.n, { how: 'press start. tap the beat to set the speed, and use the two big buttons for loudness.', access: 'one switch taps the speed. resting on the big buttons works for eye-gaze devices.' });
    b.n = Object.assign({}, b.n, { access: b.n.access.replace(', or opening your mouth with the camera all tap.', ' or resting to press all tap.').replace('any key, a switch, resting to press or resting', 'any key, a switch or resting') });
  }
  const ORDER = ['cause', 'choose', 'calm', 'mysounds', 'band', 'faces', 'story', 'move'];
  window.SEND_ACTS = ACTS; window.SEND_ORDER = ORDER; window.SEND_TINTS = TINTS;
  /* ---------- offline: the same offline copy as the tools, from the home page too ---------- */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) addEventListener('load', () => { navigator.serviceWorker.register('/studio-sw.js', { scope: '/' }).catch(() => {}); });

  const slug = document.body && document.body.dataset.send;
  const A = ACTS[slug];
  if (!A) return; /* the home page reads the list and nothing more */
  /* just play: from the just play. list (?play), and always for the play-only activities. no levels to open, no goal:
     the levels become ways to play, all open, and there is nothing to keep */
  const PLAY = !!A.play || /[?&]play\b/.test(location.search);

  /* ---------- settings and levels: this device only ---------- */
  const SK = 'school-send', PK = 'school-send-progress';
  const rd = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || '{}')); } catch (e) { return d; } };
  const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const SET = rd(SK, { sens: 1 }); /* 0 gentle, 1 middle, 2 steady */
  let PROG = rd(PK, {});

  /* ---------- the page around the activity ---------- */
  const css = `
html.kids{--paper:var(--k-paper);--ink:var(--k-ink);--brick:var(--k-a);--muted:var(--k-dim);--rule:var(--k-soft);--tint:${A ? A.tint : 'var(--peach)'}}
body{margin:0;background:var(--paper);color:var(--ink);text-transform:lowercase;font:400 18px/1.45 var(--k-body);min-height:100svh;display:flex;flex-direction:column}
.sd-bar{display:flex;align-items:center;gap:12px;padding:8px var(--gutter,16px);border-bottom:1px solid var(--rule)}
.sd-mark{display:inline-flex;align-items:center;gap:10px;min-height:48px;min-width:48px;font-size:20px;color:var(--ink);text-decoration:none}
.sd-mark img{width:30px;height:30px;display:block}
.sd-acc{margin-left:auto;font-size:15px}
.sd-tch{min-height:48px;min-width:48px;padding:0 10px;background:none;border:0;color:var(--ink);font:inherit;font-size:15px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.sd-head{padding:6px 0 0;display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 18px}
.sd-head h1{margin:0;font:600 clamp(28px,5vw,48px)/1 var(--k-disp);line-height:1;letter-spacing:-.01em}
.sd-say{margin:0;font-size:clamp(20px,3vw,28px);color:var(--brick);font-weight:500}
.sd-main{flex:1;display:flex;flex-direction:column;padding:8px var(--gutter,16px) 12px;gap:12px;min-height:0}
.sd-foot{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px var(--gutter,16px) 16px;border-top:1px solid var(--rule)}
.sd-lv{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.sd-lv b{font-weight:500;font-size:15px;margin-right:4px}
.sd-btn,.sd-lv button,.sd-row button{min-height:56px;min-width:56px;padding:0 18px;border:2px solid var(--ink);background:var(--paper);color:var(--ink);font:500 18px var(--k-body);text-transform:lowercase;border-radius:var(--k-r);cursor:pointer;touch-action:manipulation}
.sd-lv button[aria-pressed=true],.sd-row button[aria-pressed=true]{background:var(--ink);color:var(--paper)}
.sd-row .sd-big[aria-pressed=true]{color:var(--k-dk)}
.sd-lv button[aria-disabled=true]{border-style:dashed;color:var(--muted);cursor:default}
.sd-btn.go{background:var(--ink);color:var(--paper)}
.sd-keep{margin-left:auto}
.sd-keep.sd-quiet{border-width:1px;min-height:48px;font-weight:400;font-size:16px;color:var(--muted)}
.sd-big{box-shadow:var(--k-sh);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:6px;border:3px solid var(--ink);background:var(--tint);color:var(--k-dk);font:500 clamp(22px,4vw,34px)/1.1 var(--k-body);text-transform:lowercase;border-radius:var(--k-r);cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;min-height:120px;padding:12px}
.sd-big small{font-size:16px;font-weight:400}
button:focus-visible,a:focus-visible,[tabindex]:focus-visible{outline:4px solid var(--brick);outline-offset:3px}
.sd-scan{outline:6px solid var(--brick)!important;outline-offset:4px!important}
.sd-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.sd-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sd-toast{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);background:var(--ink);color:var(--paper);padding:12px 18px;font-size:18px;max-width:min(92vw,560px);z-index:50;pointer-events:none}
.sd-toast[hidden]{display:none}
.sd-cam{font-size:15px;color:var(--muted);margin:0}
.sd-dlg{border:2px solid var(--ink);border-radius:var(--k-r);background:var(--paper);color:var(--ink);padding:0;width:min(620px,96vw);max-height:92svh;font:16px/1.45 var(--k-body);text-transform:lowercase}
.sd-dlg::backdrop{background:rgba(35,26,21,.55)}
.sd-dlg form{padding:20px}
.sd-dlg h2{margin:0 0 8px;font-weight:400;font-size:30px;line-height:1}
.sd-dlg h3{margin:18px 0 6px;font:500 17px var(--k-body)}
.sd-dlg dl{display:grid;grid-template-columns:7em minmax(0,1fr);gap:6px 12px;margin:0}
.sd-dlg dt{color:var(--muted)}.sd-dlg dd{margin:0}
.sd-dlg fieldset{border:0;border-top:1px solid var(--rule);margin:12px 0 0;padding:10px 0 0}
.sd-dlg legend{font-weight:500;padding:0}
.sd-dlg .sd-row button{min-height:48px;font-size:16px;padding:0 14px}
.sd-dlg input[type=range]{width:100%;min-height:48px;accent-color:var(--brick)}
.sd-dlg .hint{font-size:14px;color:var(--muted);margin:4px 0 0}
html.cr-still .sd-anim{animation:none!important;transition:none!important}
@media (max-width:560px){.sd-head{padding-top:2px}.sd-keep{margin-left:0}.sd-mark span{display:none}}
.sd-bar{background:var(--k-f1);border-bottom:3px solid var(--k-edge);padding-top:calc(8px + env(safe-area-inset-top,0px));flex-wrap:wrap}
.sd-bar h1{flex:1;margin:0;color:var(--k-dk);font:600 clamp(20px,5vw,26px)/1.1 var(--k-disp)}.sd-bar .k-b{min-height:52px;font-size:16px;padding:6px 14px;display:inline-flex;align-items:center;text-decoration:none}
@media (max-width:560px){.sd-bar h1{order:3;flex-basis:100%}.sd-bar .k-halt{margin-left:auto}.sd-bar .k-b{padding:6px 10px}}
html.kids body[data-send] :is(.sd-main,.sd-foot) button{border-radius:var(--k-r)!important}
.sd-more{display:flex;gap:8px;flex-basis:100%;flex-wrap:wrap}
/* a bright button has dark words and dark lines in every look, dark mode too */
html.kids body[data-send] .sd-big,html.kids body[data-send] .sd-big[aria-pressed]{--ink:var(--k-dk);--muted:var(--k-dk);color:var(--k-dk);border-color:var(--k-edge)}
html.kids body[data-send] .sd-big[aria-pressed=true]{outline:4px solid var(--k-ink);outline-offset:2px}
html.kids body[data-send] .stage{border:0!important;background:none!important;border-radius:0!important}
`;
  const st = document.createElement('style'); st.id = 'sd-css'; st.textContent = css; document.head.append(st);
  

  const live = document.createElement('p'); live.className = 'sd-live'; live.setAttribute('aria-live', 'polite');
  const toastEl = document.createElement('p'); toastEl.className = 'sd-toast'; toastEl.hidden = true; toastEl.setAttribute('aria-hidden', 'true');
  let toastT = 0;
  function say(t, show) { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); if (show !== false) { toastEl.textContent = t; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, 2600); } }

  function shell() {
    document.title = A.t.replace(/\.$/, '') + ' · crumbs. for '+(window.kidsControl.SCHOOL?'schools':'children');
    const bar = document.createElement('header'); bar.className = 'sd-bar';
    const K = window.kids, go = K.el('a', { class: 'k-b k-ui', href: '/children/', 'aria-label': 'home', text: 'home' });
    /* sound off keeps the picture, for anyone watching or feeling the beat. stop ends everything */
    const mute = K.btn('sound off', 'k-ui sc-mute', () => { const on = K.mute(!window.__schoolMuted); mute.textContent = on ? 'sound on' : 'sound off'; mute.setAttribute('aria-pressed', String(on)); });
    mute.setAttribute('aria-pressed', 'false');
    const tch = K.btn('how to help', 'k-ui', teacher); tch.id = 'sdTeacher'; tch.setAttribute('aria-haspopup', 'dialog');
    bar.append(go, K.el('h1', { text: A.t }), K.btn('■ stop', 'k-ui k-stop k-halt', K.stopAll), mute);
    const head = document.createElement('div'); head.className = 'sd-head';
    head.innerHTML = '<p class="sd-say" id="sdSay">' + esc(A.say) + '</p>';
    const main = $('main') || document.body;
    main.classList.add('sd-main'); main.id = main.id || 'main';
    document.body.prepend(bar); main.prepend(head);
    const foot = document.createElement('footer'); foot.className = 'sd-foot';
    foot.innerHTML = '<div class="sd-lv" role="group" aria-label="' + (PLAY ? 'ways to play' : 'levels') + '" id="sdLv"></div><button type="button" class="sd-btn sd-keep' + (PLAY ? ' sd-quiet' : '') + '" id="sdKeep" hidden>keep my song</button>';
    foot.append(K.el('div', { class: 'sd-more' }, K.btn('my settings', 'k-ui', K.settings), tch)); main.after(foot); document.body.append(live, toastEl);
    paintLevels();
  }

  /* ---------- levels ---------- */
  const P = () => (PROG[slug] = PROG[slug] || { n: 0, at: 0 });
  let lvHook = null, cur = 0;
  function unlocked() { if (PLAY) return A.lv.length - 1; const p = P(); let u = 0; A.lv.forEach((l, i) => { if (p.n >= l[1]) u = i; }); return u; }
  function paintLevels() {
    const box = $('#sdLv'); if (!box) return; const u = unlocked();
    box.innerHTML = '<b>' + (PLAY ? 'ways' : 'level') + '</b>' + A.lv.map((l, i) => '<button type="button" data-lv="' + i + '" aria-pressed="' + (i === cur) + '"' + (i > u ? ' aria-disabled="true" data-why="opens as you play."' : '') + '>' + (PLAY ? '' : (i + 1) + '. ') + esc(l[0]) + '</button>').join('');
    $$('[data-lv]', box).forEach((b) => b.onclick = () => { const i = +b.dataset.lv; if (i > unlocked()) { say('this opens as you play.'); return; } level(i); });
  }
  function level(i, quiet) { cur = i; P().at = i; wr(PK, PROG); paintLevels(); if (lvHook) lvHook(i); if (!quiet) say(PLAY ? A.lv[i][0] + '.' : 'level ' + (i + 1) + ': ' + A.lv[i][0] + '.'); }
  /* a success: counted, and a new level opens when it's reached. never more than a count, on this device */
  function win(k) {
    if (PLAY) { P().n += k || 1; wr(PK, PROG); return; } /* just play: counted quietly, never announced */
    const before = unlocked(); P().n += k || 1; wr(PK, PROG); const after = unlocked();
    if (after > before) { paintLevels(); say('new: ' + A.lv[after][0] + '. press level ' + (after + 1) + ' when you\'re ready.'); const b = $('[data-lv="' + after + '"]'); if (b) b.classList.add('sd-new'); }
  }

  /* ---------- pressing: one handler for every way in ---------- */
  const GUARD = [0, 180, 650], HOLDMS = [0, 0, 220];
  function press(el, fn, opt) {
    opt = opt || {}; let last = -1e9, downT = 0, pend = 0;
    const go = (e, how) => { const t = performance.now(), g = opt.guard === false ? 0 : GUARD[SET.sens]; if (t - last < g) return; last = t; fn(e, how); };
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return; if (opt.hold === false || !HOLDMS[SET.sens] || !e.isTrusted) { e.preventDefault(); go(e, 'pointer'); return; }
      downT = performance.now(); clearTimeout(pend); pend = setTimeout(() => go(e, 'pointer'), HOLDMS[SET.sens]);
    });
    const cancel = () => { clearTimeout(pend); };
    el.addEventListener('pointerup', (e) => { if (downT && performance.now() - downT < HOLDMS[SET.sens]) cancel(); downT = 0; if (opt.up) opt.up(e); });
    el.addEventListener('pointercancel', (e) => { cancel(); if (opt.up) opt.up(e); }); el.addEventListener('pointerleave', (e) => { if (opt.up && e.buttons) opt.up(e); });
    el.addEventListener('click', (e) => { if (e.detail === 0) go(e, 'key'); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.__sdPress = (how) => go(null, how || 'scan');
    return el;
  }
  /* any key or switch press (space, enter, 1, 2, the arrows) for pages where the whole screen is the button */
  function keys(map) {
    addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target; if (t && t.closest && t.closest('dialog,input,select,textarea,.sc-mute')) return;
      if (scanOn() && (e.key === ' ' || e.key === 'Enter')) return;
      const f = map[e.key] || map[e.code] || (map.any && !/^(Tab|Shift|Escape|F\d+)$/.test(e.key) ? map.any : null);
      if (!f) return; if (t && t.matches && t.matches('button,a') && (e.key === ' ' || e.key === 'Enter') && !map.claim) return;
      e.preventDefault(); f(e);
    });
  }

  /* ---------- scanning, for one switch: the big buttons light up in turn, any press picks the lit one ---------- */
  let scanT = 0, scanI = -1, scanSel = '.sd-big:not([hidden]):not([aria-disabled=true])';
  const scanMs = () => (window.kids ? window.kids.scan() : 0), scanOn = () => scanMs() > 0; /* my settings, one switch */
  function scanTargets() { return $$(scanSel).filter((el) => el.offsetParent !== null && !el.closest('dialog')); }
  function scanStep() { const xs = scanTargets(); $$('.sd-scan').forEach((x) => x.classList.remove('sd-scan')); if (!xs.length) return; scanI = (scanI + 1) % xs.length; const el = xs[scanI]; el.classList.add('sd-scan'); if (scanHook) scanHook(el); }
  let scanHook = null;
  function scanStart() { clearInterval(scanT); $$('.sd-scan').forEach((x) => x.classList.remove('sd-scan')); scanI = -1; if (!scanOn()) return; scanStep(); scanT = setInterval(scanStep, scanMs()); }
  function scanPick() { const el = $('.sd-scan'); if (!el) return false; if (el.__sdPress) el.__sdPress('scan'); else el.click(); clearInterval(scanT); scanT = setTimeout(() => { scanT = setInterval(scanStep, scanMs()); }, Math.max(1200, scanMs())); return true; }
  addEventListener('keydown', (e) => { if (!scanOn() || e.repeat) return; if (e.target && e.target.closest && e.target.closest('dialog')) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); scanPick(); } }, true);

  /* ---------- audio: the same engine as every crumbs. tool, through the school's loudness ceiling ---------- */
  let ctx = null, out = null, master = null;
  function audio() {
    const SND = window.dcSounds; if (SND && SND.unmuteIOS) SND.unmuteIOS();
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return { c: ctx, out, master }; }
    const AC = window.AudioContext || window.webkitAudioContext; ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    out = ctx.createGain(); out.connect(SND && SND.finish ? SND.finish(ctx, master) : master);
    return { c: ctx, out, master };
  }

  /* ---------- keep my song: the song in a link, shown as one qr code ---------- */
  const b64 = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
  /* just play has nothing to keep; the one-thing versions keep my song, when the teacher allows it */
  function keepable(get) { const b = $('#sdKeep'); if (!b || PLAY) return; if (window.schoolKeepOn && !window.schoolKeepOn()) return; b.hidden = false; b.onclick = () => { const o = get(); if (!o) { say('make something first, then keep it.'); return; } const url = location.origin + location.pathname + '#k=' + b64(JSON.stringify(o)); if (window.schoolKeep) window.schoolKeep(url); else prompt('keep this link:', url); }; }
  function kept() { if (PLAY || (window.schoolKeepOn && !window.schoolKeepOn())) return null; /* just play keeps nothing, so it brings nothing back either */ const m = /#k=([A-Za-z0-9_-]+)/.exec(location.hash); if (!m) return null; try { return JSON.parse(unb64(m[1])); } catch (e) { return null; } }

  /* ---------- the camera, on this device only ---------- */
  const camOK = () => !(window.schoolSettings && window.schoolSettings.get().camera === false) && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  let V = null;
  async function vision(kind) {
    V = V || await import('/postcard/vendor/vision_bundle.mjs');
    const files = await V.FilesetResolver.forVisionTasks('/postcard/vendor');
    if (kind === 'face') {
      const opts = (d) => ({ baseOptions: { modelAssetPath: '/postcard/vendor/face_landmarker.task', delegate: d }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true });
      try { return await V.FaceLandmarker.createFromOptions(files, opts('GPU')); } catch (e) { return V.FaceLandmarker.createFromOptions(files, opts('CPU')); }
    }
    const opts = (d) => ({ baseOptions: { modelAssetPath: '/postcard/vendor/hand_landmarker.task', delegate: d }, runningMode: 'VIDEO', numHands: 1 });
    try { return await V.HandLandmarker.createFromOptions(files, opts('GPU')); } catch (e) { return V.HandLandmarker.createFromOptions(files, opts('CPU')); }
  }
  /* starts the camera into a video element and runs the reader every frame; onFrame(result) gets what it found. returns stop() */
  async function camera(kind, video, onFrame) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } });
    video.srcObject = stream; video.muted = true; video.playsInline = true; await video.play().catch(() => {});
    const R = await vision(kind); let on = true, last = -1;
    const loop = () => { if (!on) return; if (video.readyState >= 2 && video.currentTime !== last) { last = video.currentTime; try { onFrame(R.detectForVideo(video, performance.now())); } catch (e) {} } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    return () => { on = false; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; try { R.close(); } catch (e) {} };
  }

  /* ---------- the teacher's panel ---------- */
  let extra = null;
  function teacher() {
    const n = A.n, K = window.kids, el = K.el, row = (t, x) => [el('dt', { text: t }), el('dd', { text: x })];
    const ex = el('div', { id: 'sdExtra' });
    const d = K.dialog('how to help.', [
      el('dl', { class: 'sd-n' }, ...row('how long', n.time), ...row('the music idea', n.idea), ...row('how', n.how), ...row('ask', n.ask), ...row('access', n.access),
        ...row(PLAY ? 'ways to play' : 'levels', A.lv.map((l, i) => (PLAY ? '' : (i + 1) + '. ') + l[0]).join(', ') + (PLAY ? '. all open from the start.' : '. each opens as a child plays, counted on this device only.'))),
      el('h3', { text: 'how easy a press is' }), K.opts('how easy a press is', [[0, 'gentle'], [1, 'middle'], [2, 'steady']], SET.sens, (v) => { SET.sens = v; wr(SK, SET); if (sensHook) sensHook(v); }),
      el('p', { class: 'k-note', text: 'gentle: every touch counts. steady: a press is held a moment, and repeats close together are ignored. for the camera and microphone, gentle needs the smallest move or sound.' }),
      ex,
      ...(PLAY ? [] : [K.btn('close the levels again', 'k-wide', (e) => { PROG[slug] = { n: 0, at: 0 }; wr(PK, PROG); level(0, true); e.target.textContent = 'done. back to level 1.'; })]),
      el('p', { class: 'k-note', text: 'switches, big buttons, colours and eye gaze are in settings. how loud it gets, the camera and what can be kept are in the control section.' }),
      el('div', { class: 'k-row k-end' }, K.btn('done', 'k-go', () => d.kClose()), K.btn('the control section', '', () => { d.kClose(); K.gate('the control section is for parents and teachers.', K.grown); }))
    ], { cls: 'k-set', end: scanStart });
    if (extra) extra(ex, d);
    clearInterval(scanT);
  }
  let sensHook = null;

  shell();
  window.SEND = {
    ACTS, TINTS, set: SET, say, press, keys, audio, keepable, kept, win, camOK, camera, esc, $, $$,
    get level() { return cur; }, unlocked,
    onLevel(fn) { lvHook = fn; const p = P(); cur = Math.min(p.at || 0, unlocked()); paintLevels(); fn(cur); },
    setLevel: (i) => level(i, true),
    teacherExtra(fn) { extra = fn; }, onSens(fn) { sensHook = fn; },
    scan: { start: scanStart, on: scanOn, set sel(s) { scanSel = s; }, onStep(fn) { scanHook = fn; } },
    play: PLAY, sens: () => SET.sens, instruct(t) { const s = $('#sdSay'); if (s) s.textContent = t; }
  };
  setTimeout(scanStart, 300);
  document.addEventListener('close', () => setTimeout(scanStart, 60), true); /* a setting may have changed */
})();
