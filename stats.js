// Visit counter: GoatCounter. No cookies and nothing personal is stored.
// It counts page opens, plus a few things people do in the music tools (see ACTIONS).
// Dashboard: https://dancrane78.goatcounter.com. If the account uses another name, change CODE.
(function () {
  var CODE = 'dancrane78';
  var off = location.protocol === 'file:' || /^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname);
  // A child's or a school's tab is never counted: the control section says so (children/control.js).
  try { if (sessionStorage.getItem('cr-kids')) off = true; } catch (e) {}
  var queue = [];
  function send(name, title) {
    if (off) return;
    var gc = window.goatcounter;
    if (gc && gc.count) gc.count({ path: name, title: title, event: true });
    else queue.push([name, title]);
  }
  window.dcCount = send;
  if (off) return;

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://' + CODE + '.goatcounter.com/count');
  s.onload = function () { var q = queue; queue = []; q.forEach(function (e) { send(e[0], e[1]); }); };
  document.head.appendChild(s);

  // Which tool this page is, from its address.
  var tool = (location.pathname.match(/^\/(drums|sampler|songmaker|pads|bass|voice|doodle|jam|stage|postcard|facekit|theremin|colours|hues|wobble|beatbox)\//) || [])[1];
  if (!tool) return;
  var NAME = { drums: 'drum machine', sampler: 'sampler', songmaker: 'tiny song.', pads: 'soft chords.', bass: 'bass maker', voice: 'ooh.', doodle: 'melody doodle', jam: 'the band.', stage: 'stage', postcard: 'postcard', facekit: 'facekit', theremin: 'hand theremin', colours: 'colours', hues: 'hues', wobble: 'wobble', beatbox: 'beatbox' }[tool];

  // Button id -> [event, label]. One event per kind of thing someone made.
  var ACTIONS = {
    pShare:  ['share-link', 'made a share link'],
    xShare:  ['share-mix', 'shared a mix'],
    eGo:     ['export-wav', 'exported a wav'],
    xMix:    ['export-wav', 'exported a wav'],
    xMaster: ['export-wav', 'exported a wav'],
    xTracks: ['export-wav', 'exported a wav'],
    xStems:  ['export-wav', 'exported a wav'],
    xSlices: ['export-wav', 'exported a wav'],
    tbSong:  ['to-song-maker', 'sent a beat to tiny song.'],
    eSong:   ['to-song-maker', 'sent a beat to tiny song.'],
    toSong:  ['to-song-maker', 'sent a beat to tiny song.'],
    pExport: ['save-file', 'saved a project file'],
    kExp:    ['save-file', 'saved a project file'],
    saveLoop: ['export-wav', 'exported a wav'],
    saveMidi: ['export-midi', 'saved a midi file'],
    toDrums: ['to-drum-machine', 'sent a bass line to the drum machine'],
    bOpen:   ['to-bass-maker', 'opened the bass in the bass maker'],
    ezWav:   ['export-wav', 'exported a wav'],
    ezAll:   ['drums-everything', 'opened the full drum machine'],
    mic:     ['voice-record', 'caught a sound with the mic'],
    saveSnd: ['export-wav', 'exported a wav'],
    dice:    ['doodle-surprise', 'asked for a surprise tune'],
    fill:    ['jam-fill', 'called a fill'],
    brk:     ['jam-breakdown', 'called a breakdown or drop'],
    goStage: ['stage-go', 'went on stage'],
    lrcOut:  ['save-lyrics', 'saved timed words as .lrc'],
    pcCam:   ['postcard-camera', 'pointed the camera at something'],
    pcWav:   ['export-wav', 'exported a wav'],
    pcSave:  ['save-postcard', 'saved a postcard'],
    pcStory: ['story-card', 'made a story card'],
    pcVid: ['story-video', 'made a postcard video'],
    pcFaces: ['postcard-faces', 'pressed faces'],
    pcFaces2: ['postcard-faces', 'pressed faces'],
    fkCam: ['facekit-camera', 'opened the camera in facekit'],
    fkVid: ['facekit-video', 'made a facekit video'],
    fkLoop: ['facekit-loop', 'recorded a facekit loop'],
    thCam: ['theremin-camera', 'opened the camera in the hand theremin'],
    thTouch: ['theremin-finger', 'played the hand theremin with a finger'],
    thVid: ['theremin-video', 'made a hand theremin video'],
    coCam: ['colours-camera', 'opened the camera in colours'],
    coPhoto: ['colours-photo', 'played a photo in colours'],
    coVid: ['colours-video', 'made a colours video'],
    coHues: ['colours-from-hues', 'played a bar from hues in colours'],
    prSong: ['hues-song', 'opened a song in hues'],
    prSong2: ['hues-song', 'opened a song in hues'],
    prDemo: ['hues-demo', 'tried girl and clown in hues'],
    prDemo2: ['hues-demo', 'tried girl and clown in hues'],
    prVid: ['hues-video', 'made a hues video'],
    prBar: ['hues-to-colours', 'took a bar from hues to colours'],
    wbStart: ['wobble-start', 'started the wobble bass'],
    wbDrop: ['wobble-drop', 'pressed drop on the wobble bass'],
    wbVid: ['wobble-video', 'made a wobble video'],
    bbMic: ['beatbox-mic', 'opened the microphone in beatbox'],
    bbLoop: ['beatbox-loop', 'recorded a beatbox loop'],
    bbVid: ['beatbox-video', 'made a beatbox video']
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button[id]');
    var a = b && ACTIONS[b.id];
    if (a) send(a[0] + '/' + tool, NAME + ': ' + a[1]);
  }, true);

  // Someone opened a beat that was shared with them.
  if (tool === 'drums' && /^#b=/.test(location.hash)) send('open-shared-beat', 'drum machine: opened a shared beat');
})();
