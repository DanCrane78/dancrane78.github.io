/* The merge pack: one downloadable file carrying the exact
   current source of this prototype, for merging take. into
   kept set. The files below are imported as text, so the pack
   is always the code that is actually running, never a snapshot
   someone has to remember to refresh.

   The client files come through merge-source/*.txt, which are
   hard links to the real files: importing a .tsx file as text
   directly makes the bundler dedupe it with the live module
   and refuse, and a symlink gets resolved to the same refusal.
   A hard link is a second name for the same file, so editing
   App.tsx edits what the pack carries. theme.css needs the same
   treatment for a second reason: imported directly as text it
   dedupes with the live stylesheet import in main.tsx, the CSS
   loader wins, and the "text" arrives as an empty object, which
   made building the pack throw. If a future edit ever replaces
   a file instead of writing through it, re-link with:
     ln -f client/src/App.tsx client/src/merge-source/App.tsx.txt
   (and likewise mergePack.ts, theme.css, main.tsx, api.ts,
   globals.d.ts and client/index.html).

   It is a source pack, not a runnable standalone page: this
   prototype is React + Tailwind inside the Muse shell. take.
   itself is already local-only — the instrumental, camera, mic
   and finished video never leave the phone, the small settings
   save in localStorage, and the server action only reports
   readiness. The notes in the pack say what may change on
   merge and what must not. */

// @ts-ignore - bun text loader, the file contents as a string
import appSource from "./merge-source/App.tsx.txt" with { type: "text" };
// @ts-ignore - bun text loader
import mergePackSource from "./merge-source/mergePack.ts.txt" with { type: "text" };
// @ts-ignore - bun text loader
import themeSource from "./merge-source/theme.css.txt" with { type: "text" };
// @ts-ignore - bun text loader
import mainSource from "./merge-source/main.tsx.txt" with { type: "text" };
// @ts-ignore - bun text loader
import apiSource from "./merge-source/api.ts.txt" with { type: "text" };
// @ts-ignore - bun text loader
import globalsSource from "./merge-source/globals.d.ts.txt" with { type: "text" };
// @ts-ignore - bun text loader
import indexSource from "./merge-source/index.html.txt" with { type: "text" };
// @ts-ignore - bun text loader
import actionsSource from "../../server/src/actions.ts" with { type: "text" };
// @ts-ignore - bun text loader
import schemaSource from "../../server/src/schema.ts" with { type: "text" };

const FILES: { path: string; lang: string; source: string }[] = [
  { path: "client/src/App.tsx", lang: "tsx", source: appSource as string },
  { path: "client/src/mergePack.ts", lang: "ts", source: mergePackSource as string },
  { path: "client/src/theme.css", lang: "css", source: themeSource as string },
  { path: "client/src/main.tsx", lang: "tsx", source: mainSource as string },
  { path: "client/src/api.ts", lang: "ts", source: apiSource as string },
  { path: "client/src/globals.d.ts", lang: "ts", source: globalsSource as string },
  { path: "client/index.html", lang: "html", source: indexSource as string },
  { path: "server/src/actions.ts", lang: "ts", source: actionsSource as string },
  { path: "server/src/schema.ts", lang: "ts", source: schemaSource as string },
];

const NOTES = `# take. merge pack.

Taken from the take. prototype. This file carries the full
current source of the prototype, exactly as it runs, so it can
be merged into kept set. as the film room: draft. write,
dep. play, take. film, ident. post. kept set. is a working
name only; trademark and domains are unchecked. Do not claim
the name is clear or ownable, and do not add launch copy.

## Merge this code exactly. Do not rebuild it.

- Merge the source below exactly as written. Do not rebuild
  take. from this description, do not redesign it, and do not
  reinterpret the layout, controls, wording or behaviour. If
  these notes and the prototype source ever disagree, the
  prototype source wins and you flag the disagreement.
- The only changes allowed on merge are: (1) swap saving for
  local storage on the device where the kept set. shared song
  needs it, (2) wire the shared song send/receive described
  below, and (3) the minimum path/asset fixes needed to run
  on Dan's site. Anything else that looks wrong, missing or
  improvable: leave it, list it in your report, Dan decides.
- If this pack is missing, unreadable or incomplete, stop
  before the take. chunk, say exactly what you need, and do
  not build a substitute from description.

## What this is, and what it is not

- It is the complete source: the 9:16 camera stage, the local
  instrumental player, the words overlay and timing, the
  count-in and recording, the preview, the ident. pack export,
  and this merge pack export. Nothing is summarised or left
  out.
- It is not a standalone page that runs on its own. The
  prototype is React 19 + Tailwind CSS v4, bundled with Bun,
  inside the Muse shell. client/src/main.tsx, client/src/
  api.ts, client/index.html and the server files are that
  shell's wiring, included so the seams are visible; on Dan's
  static site they are replaced by the site's own entry point.
  App.tsx imports SafeAreaTopScrim from the shell SDK; replace
  that one import with the site's safe-area equivalent and
  change nothing else about the layout for it.
- take. is already local-only. There is no server saving to
  swap out: server/src/actions.ts only reports readiness and
  server/src/schema.ts has no tables. Title, words, imported
  timings, words source (dep. / dep.-edited / own), dep. title,
  sound choice (live take / original song), sync nudge, tempo,
  song start point, take length, camera facing, credits
  (writer / producer / featured / release), release link,
  caption, alt text and the "this one worked." mark with its
  hook line persist in localStorage under the key take-v1. The instrumental file,
  the original song file, the camera/mic stream and the
  finished take are session-local object URLs and blobs;
  nothing is uploaded, ever.
- client/src/mergePack.ts (the file that built this pack) is
  included so the pack is complete. In the merged room it
  does not need to travel: remove the "take it with you."
  section, its state and handlers, and the dynamic import of
  ./mergePack from App.tsx, or keep the export working by
  recreating the merge-source text imports. Removing that
  export seam is the one deletion that is not a redesign;
  everything else in App.tsx stays.

## The settled shape. Keep all of it.

- One screen, three steps: 1. the song. 2. the words.
  3. film it. Then preview, time the words, send it to ident.
  No timeline, no effects suite, no account, no upload.
- The stage is a 9:16 frame. Front or back camera, front
  mirrored in preview. Ideal capture is 1080x1920 at 9:16,
  falling back to plainer constraints, then to video without
  mic with a plain warning that the take will be silent. Mic
  capture asks for echo cancellation, noise suppression and
  auto gain off, so the vocal is not processed.
- Add a local instrumental (mp3, m4a, wav and friends). The
  title fills from the filename if empty. Hear it from the
  chosen start point; set that start point with a slider and
  -5s/-1s/+1s/+5s nudges. The song start point is the sync
  anchor ident. needs: that point in the song equals 0:00 of
  the video. Moving the slider moves the start line with it
  when the words are timed.
- Add the original song too: the full mix with the recorded
  vocal, same edit as the instrumental. Filming always plays
  the instrumental in the headphones. The original is for
  ident.: the sound choice, shown both before filming and
  after the take, is live take. (mic vocal + instrumental laid
  under it in ident.) or original song. (take audio muted,
  original mix laid under the video — never the instrumental
  on its own). If the two files' lengths differ by more than
  a second, warn plainly that they may be different edits and
  the sync may drift.
- Tempo for the count-in, typed in bpm, clamped 40-220.
  Take length 15s, 30s, 45s, 60s or until I stop; a fixed
  length auto-stops the recording.
- Words from dep. come first, in a bordered panel: if the
  words already exist in dep., they are pulled in whole —
  title, tempo and line timings included — and become the
  autocue while filming and the timed overlay in ident. In
  this prototype dep. is a different site and cannot be read
  directly, so the pull arrives as a dep. song file (.json
  song export in the shapes parseDepWords accepts, timed
  .lrc, or .txt) or a clipboard paste; the copy says so
  plainly and says kept set. needs no file step. In kept set.
  the file/paste step is replaced by reading the shared song
  record directly (see wiring below) — the panel, its status
  line (title, lines, timed count) and everything after the
  pull stay exactly as prototyped.
- Dep. line timings are song times and canonical. The
  autocue follows song position (anchor + time into the
  take), shows the current line large with the next under
  it, counts down to the first line when the take starts
  before it, and carries an "autocue · dep." marker on the
  stage. Next/previous line jump the autocue by hand and it
  picks the dep. timings back up at the following line; no
  tapped stamps are kept for dep. words and nothing in take.
  or ident. rewrites dep. timings. Pulling dep. words whose
  first timed line starts well into the song, with no start
  point chosen yet, sets the start point two seconds before
  that line and says so. "keep words, drop dep. timings."
  is the explicit way out. Editing dep. words in the box
  marks them dep.-edited, keeps timings lined up with their
  lines, and never changes dep. itself.
- Own words still work: one line per line in a big box,
  paste from the clipboard, or import a .txt/.lrc file.
  Timed .lrc lines keep their timings (song times) and move
  on their own while filming. Tap a line to start the take
  from there; earlier lines dim; a timed selected line offers
  "start song 2s before this line." Editing the words box
  keeps timings aligned by line instead of clearing them.
- The words sit big on the stage, paper on ink over a fade,
  current line large with the next line under it, three word
  sizes. They are a prompt for the performer only and are
  never burned into the video; ident. lays them on clean.
- Record: four-count-in at the tempo, big numbers, beeps
  (higher on the last count) and a buzz where the phone
  allows it, cancel any time. Then the song starts at the
  start point and the camera records together. Headphones
  copy is plain: headphones in, so the song does not leak
  into the mic; the take audio is mic only and ident. lays
  the clean song under it after.
- While recording: elapsed clock with the chosen length,
  line counter, huge next line. and stop. in the thumb bar,
  previous line beside them. With untimed words, tapping
  next line stamps that line's start time for ident. With
  timed words the lines advance themselves (dep. autocue
  above); tapping only jumps the display.
- Recording format is whatever the browser honestly
  supports: mp4 first, then webm vp9/opus, vp8/opus, plain
  webm. The saved file extension follows the recorder's real
  mime type. The prototype does not label the format before
  recording; if the kept set. brief asks for that, flag the
  gap rather than quietly redesigning around it.
- Stop lands on preview, which is where the ident. sound is
  proved: the live take. / original song. choice again, the
  automatic-sync line (0:00 of the video = the anchor in the
  song), a sync nudge (-0.5/-0.1/+0.1/+0.5s, reset, clamped
  to +/-5s) that shifts the chosen sound against the picture
  in ident. only and never rewrites dep. timings, the
  different-edit warning when lengths differ, and a plain
  note if original song. is chosen but no original file is
  added yet. Play take. plays the video with the chosen
  sound synced from the anchor plus nudge (live: mic audio
  plus instrumental at reduced volume; original: video muted
  plus the full mix), drift-corrected against the picture
  while it plays; switching choice or nudging mid-play
  re-syncs straight away. Retake pauses everything.
- Preview words follow the dep./stamped timings converted to
  video times (song time minus anchor); the line list shows
  both clocks ("0:12 in clip · 0:24 song"). Dep.-timed words
  need no tapping and show no tap-in or clear-timings
  controls. Untimed words keep tap-in against playback
  (rewinds and plays; each tap stamps the next line) and
  clear timings, which spreads lines evenly in the pack
  instead; the pack says so plainly when timings are
  estimated.
- Send it to ident.: share/save the clean video (share sheet
  first, download fallback), save the ident pack .txt, save
  the timed .lrc, save the ident handoff .json, or copy the
  pack. The .lrc times are video times, ready for the ident.
  overlay: dep. song times converted by the anchor, a line
  already under way at the clip start clamped to 0:00, lines
  finished before the clip left out. The ident pack carries
  the take filename and length, where the words came from,
  the sound choice, both song filenames, the sync anchor,
  the sync nudge, the tempo, step-by-step ident. instructions
  that branch on the sound choice, honest notes (words not
  burned in, mic-only audio, different-edit lengths,
  estimated timings), the plain words, the timed .lrc and
  the handoff JSON. The handoff (kind take-ident-handoff,
  version 1) is the machine-readable form ident. reads in
  kept set.: title, words source, sound choice, tempo,
  anchor, nudge, filenames, and every line with songTimeSec
  and videoTimeSec. This ident pack is a different thing
  from this merge pack; keep both names straight.
- Camera or mic refused, no getUserMedia, or no
  MediaRecorder: plain lowercase copy saying what happened
  and what to do next, and the fallback always offered — film
  in the camera app and add the video file instead. An added
  video lands in the same preview, tap-in timing and ident.
  pack flow.
- The thumb bar is fixed above the safe area and always
  carries the primary action for the current state: record
  take. / counting in with cancel. / next line. and stop. /
  share-save and retake.
- Style: paper #e8e2d8, ink #231a15, brick #8a5240 only.
  Jost. Lowercase with full stops. Square corners. No extra
  colours, no shadows. Dark mode follows the system: ink
  page, paper text, same brick. The one gradient is the ink
  fade behind the words on the stage, there so the words
  stay readable over video; it is part of the settled shape.
- The little extras. One collapsed section below the filming
  flow, so the main flow stays uncluttered; skipping it changes
  nothing. Super simple, no scheduler, no accounts, no
  dashboard, and generic social media throughout (story, reel,
  feed or short — never one platform only):
  - Credits typed once: written by, produced by, featuring,
    release, plus the release link. They carry into the ident
    pack, the handoff JSON (credits, releaseLink, endCard),
    the caption and the credits sheet. Credits arriving on a
    dep. song file (credits object or writer/producer/featured/
    release fields, releaseLink/link/url) pull in with the
    words; empty fields never wipe typed ones. In kept set.
    they live on the shared song record and every room reads
    the same fields — never re-type them per room.
  - Print credits.: a credits sheet preview (title, credit
    rows, release link, words source, tempo). The print styles
    in theme.css (@page A4, 18mm) put the sheet alone on a
    clean A4 page, white background, ink text; everything else
    is hidden. In this prototype print is blocked inside the
    in-app browser, so the button reads "credits sheet." and
    explains share/copy to Files and print from there; share
    credits. (file) and copy credits. sit beside it with the
    same words. On Dan's site, where print works, label that
    button "print credits." and have it call window.print()
    after opening the extras — that one label/handler swap is
    part of the merge, not a redesign. Keep share/copy beside
    it either way.
  - Caption and alt text: editable boxes, "make caption." /
    "make alt text." fill them from title, hook line, credits
    and release link, copy buttons beside them. Empty boxes
    fall back to the generated text in the pack and handoff,
    so the post always has both. The caption carries the
    credits and the release link.
  - Captions: ident. burns the timed words in as captions
    inside the safe zones (handoff captions.burnIn, pack step
    5); save captions (.srt). exports the same timings as
    .srt, video times. The end card carries title + release
    link inside the safe zones.
  - "this one worked." toggle: marks the post, remembers the
    hook line (the start line), rides in the pack and handoff
    (worked.thisOneWorked / hookLine) so the next batch in
    ident. starts from that hook. No stats, no dashboard.
  - Whole-song pack: save song pack. writes one small JSON
    file (kind kept-set-song-pack, version 1: title, tempo,
    start point, sound choice, nudge, words with timings,
    credits, release link, caption, alt text, worked mark,
    and the audio/video filenames). Restore song pack. reads
    it back through the same dep.-words parser plus the extra
    fields. Audio and video bytes deliberately do not travel
    in the pack; the copy says to add the files again. In
    kept set. this is the backup / second-device route for
    the shared song record — same fields, same honesty about
    media files.
- The merge pack itself leaves the app four ways, under
  "take it with you.": share (the iPhone share sheet with
  the pack as a file, then save to files), copy to the
  clipboard, show in full as selectable text, and download.
  Share is first because a download inside the in-app browser
  may never land in Files. The pack is built as soon as the
  page opens, so the share sheet opens straight off the tap.

## Wiring into kept set. (the allowed changes)

- Open from kept set.: a shared song fills title, words with
  their line timings, tempo and, where the files are
  available on the device, the instrumental and the original
  song. If the words already exist in dep., they are pulled
  directly from the shared song record into the autocue —
  no file, no paste, no re-typing, no re-timing; the dep.
  panel shows them as already pulled. Show what will change
  and ask before overwriting anything already in take.; keep
  the previous words restorable. Never silently overwrite
  timed words.
- Dep. timings stay canonical across the chain: take. reads
  them, ident. overlays them, and neither rewrites them.
  Edits or tapped timings in take., and the sync nudge in
  ident., are local to the take/clip unless Dan explicitly
  confirms writing them back to the shared song, with
  preview. A nudge never becomes a timing edit.
- Send on: the finished take goes to ident. with the handoff
  exactly as prototyped — sound choice (live take / original
  song), sync anchor, sync nudge, every line on both clocks,
  credits, release link and end card, caption, alt text,
  burned-captions flag and the worked mark — and the song
  record gains the take reference, anchor, nudge and choice.
  Ident. shows the credits and release link on the end card,
  burns captions in inside the safe zones, and starts the
  next batch from the worked hook when one is marked. The
  credits sheet prints from ident. too, same A4 styles. Ident. applies it automatically:
  chosen sound starts at anchor + nudge against video 0:00,
  words overlay at videoTimeSec, preview scrub keeps sound
  and words locked to the picture, and the live/original
  toggle there is the same choice, changeable without
  re-syncing by hand. If the original and instrumental are
  different edits (lengths differ, or ident. knows the files
  differ), ident. warns and offers the nudge; it does not
  silently stretch or re-time anything.
- Preserve every saved set, song, word, timing, section,
  tempo, layout and draft already on the device. Storage
  changes are additive and versioned; do not move or rename
  existing dep./ident. keys, and keep take-v1 readable or
  migrate it additively.
- Audio and video files stay on the device. Store them in
  IndexedDB only if the existing site code already does so
  safely; otherwise session-local with plain copy that the
  file needs adding again on reopen, while title, words,
  timings and tempo restore.

## Merge order that worked in the prototype

1. Stage, camera on/flip, words overlay first.
2. Song load, start point, tempo, take length.
3. Count-in, record, next-line timing, stop to preview.
4. Tap-in timing, ident. pack, share/save.
5. Dep. words pull, autocue, original song, sound choice,
   automatic sync preview and nudge, ident. handoff.
6. The little extras: credits + release link, print credits
   sheet, caption / alt text, captions .srt, worked mark,
   whole-song pack save/restore.
7. Camera-refused fallbacks and the added-video route last.

Test on a real iPhone as you go: camera and mic permission,
count-in sync against a real instrumental, headphone bleed,
the dep. autocue landing on the right lines, preview sync
for both sound choices, recording format and share/save
into Files or Photos, and the ident. pack landing in ident.
with words already timed and the chosen sound synced, the
credits sheet printing clean on A4 from the real phone (and
the share/copy fallback when print is blocked in-app), and a
song pack saved on one phone restoring on another, are
the parts a desktop browser cannot prove. Do not claim
camera, microphone or sync tests you did not run.
`;

export async function buildMergePack(): Promise<string> {
  const when = new Date().toLocaleString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const parts = [NOTES, `Built ${when}.\n`];
  for (const file of FILES) {
    // A text import that deduped with a live module arrives as an
    // object, not a string. Fail loudly here rather than shipping
    // a pack with a file silently missing or mangled.
    if (typeof file.source !== "string" || file.source.length === 0) {
      throw new Error(`merge pack: ${file.path} did not load as text`);
    }
    parts.push(
      `\n## ${file.path}\n\n\`\`\`\`${file.lang}\n${file.source.replace(/\n$/, "")}\n\`\`\`\`\n`,
    );
  }
  return parts.join("\n");
}
