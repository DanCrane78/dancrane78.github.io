# draft song. requirements. numbered. 31 December 2026.

Claude builds to these numbers and reports against them, requirement by
requirement: met, partial, blocked, or unproven on a real phone.
DECISIONS.md wins any conflict. Plain words throughout: if a requirement
needs jargon to state, state the behaviour instead.

The job: write a song to your own beat, bring a guest in safely and free,
make a simple demo, export it, hand it to dep. Simple, clean, clear.
Writing and demo only, not a DAW.

## 1. first run and the pad.

- 1.1 A new visitor lands on a blank free-form pad, ready to type, with one
  plain line saying what this is and one tap to the labelled demo song.
  The demo never counts as the user's song and never mixes with their work.
- 1.2 A returning writer lands where they left off: same song, same section,
  same scroll, cursor where it was. Saved state is truthful everywhere;
  song counts agree on every screen, in the menu and in the library.
- 1.3 The pad is free-form. No line-per-bar boxes, ever. Lines are lines.
- 1.4 Header always shows draft song., title, saved state, play. and menu.
  Bottom always shows write., freestyle., voice., finish. Core controls are
  never hidden behind a menu, a sheet or a scroll.
- 1.8 Obvious **save session.** and **open session.** controls are available
  at every workflow stage: writing, freestyle, voice/demo., finish and the
  song/session list. Each is reachable in one tap at phone and laptop width,
  without opening menu or settings first. Placement may adapt to the screen,
  but labels and behaviour stay consistent; an icon alone is not enough.
  Autosave state and save session are different things and read differently:
  autosave keeps work on this device, save session makes a portable file.
- 1.9 Jumping between songs and sessions is easy from every workflow stage.
  The song/session list puts recent songs first and offers search by title,
  duplicate, rename, archive and restore from archive. Each row shows enough
  to choose safely: title, last edited, beat name/tempo where present, and
  finished or draft state. Switching first autosaves the current song and
  remembers its section, scroll and cursor; returning restores that place.
- 1.10 Autosave and recovery protect every jump. Killing the tab, locking
  the phone, losing signal or crashing during a song/session switch loses no
  typed word, take pick or setting. Recovery restores the last autosave,
  names the recovered song, and never replaces a newer saved session file
  silently.
- 1.5 Every panel, sheet and dialog opens, closes, and returns focus to the
  control that opened it. No trap states: pad controls never sit dead
  behind a sheet. Back, close and swipe-away all work where offered.
- 1.6 Nothing clips at phone or laptop width: no half-cut lyric line, no
  truncated header, no handle or fader cap cut by its panel, no tray
  overlapping the line being written. The on-screen keyboard never hides
  the current line.
- 1.7 Empty states teach the next tap in plain words: no beat yet, no takes
  yet, nothing to hear yet, no guest yet. An empty state is never a dead end
  and never pretends content exists.

## 2. writing.

- 2.1 Sections: intro, verse, chorus, bridge, instrumental, outro, added
  from the add part tray, renamed where the live tool allows, deleted with
  undo. Each section shows its bar count once a tempo and loop exist.
- 2.2 Multi-line cut, copy and paste with undo. Paste from Notes or any app
  keeps line breaks. Import .txt and .md. Replacing existing words asks twice.
- 2.3 Autosave on every change, on the device, with a visible saved state.
  Killing the tab, locking the phone or losing signal loses no typed word.
  Recovery after a crash restores the last autosave and says so plainly.
- 2.4 Undo covers typing, section changes, take picks and chorus guest edits.
  Undo history survives leaving and returning to the song.
- 2.5 Just-words view: words only, large, for reading and performing from.
  Copy and share-out carry beat name and tempo as a heading.
- 2.6 Imported line timings show in the margin, are saved, and re-export
  unchanged unless the writer edits them.
- 2.7 No AI lyrics anywhere: no generated lines, no "finish this verse",
  no style imitation. Help is rhyme, syllable and structure only.

## 3. rhyme, syllable and scheme help.

- 3.1 Rhyme, syllable, scheme and grid help each click on and off
  independently, and the choices are remembered per writer.
- 3.2 Syllable counts sit in the margin per line. Scheme letters mark
  perfect and near rhymes distinctly, with the section pattern readable
  at a glance. Counts and letters never clip or overlap the words.
- 3.3 Tapping a word shows rhymes for that word: perfect and near, filterable
  by syllable count, from an in-app word bank that works offline.
- 3.4 Suggest-word happens only when tapped, never automatically, never
  while typing. Tapping a suggestion swaps the line ending; undo reverses it.
  If a dictionary lookup needs the internet, the product says so before
  sending, sends the single word only, and works without it.
- 3.5 Rhyme help refuses politely on a section marker line, in plain words,
  and offers the nearest real line instead of failing silently.
- 3.6 The product can truthfully say "your words aren't sent anywhere" for
  writing help, or it stops saying it. No claim outlives its truth.

## 4. beat, tempo and loop.

- 4.1 Bring your own beat: file picker and drag-drop where the platform
  allows, common formats the phone can decode (mp3, wav, m4a at minimum),
  plain error naming the file and the problem when decode fails.
- 4.2 Tempo detection on the device with a confidence shown in plain words,
  plus tap tempo and type-the-number. Half and double are one tap each.
  Detection never overwrites a tempo the writer set without a tap.
- 4.3 First-beat nudge earlier and later, bars fewer and more, loop the
  whole beat or loop this part, swing straight to swung, key shown and
  editable by the writer, never invented silently.
- 4.4 Loop playback is gapless on the audio clock: no click, no drift, no
  stumble at the join, over ten minutes of looping. Start again returns to
  the start of the current section or the song, one tap.
- 4.5 Waveform shows the beat, the loop region and section markers; handles
  are thumb-sized and never clipped by their panel. Zoom keeps the playhead
  and the current section visible.
- 4.6 Lock-screen and background behaviour is honest: where the platform
  stops sound, the product says so before it happens and resumes cleanly
  after. No silent stall: if playback claims to play but the position has
  not moved in two seconds, show a plain message and one-tap recovery.
- 4.7 Each song keeps its own beat copy. Storage use is visible in plain
  words, with a warning before quota trouble, never after loss.
- 4.8 **Audition before load.** Choosing a new beat first opens an audition
  preview. It shows file/beat name, waveform with playhead, duration, tempo
  with detection confidence where available, key where known or plainly
  unknown, and preview volume. Controls include play/stop and loop on/off.
  Auditioning does not change the current song, beat, tempo, loop, sections
  or takes.
- 4.9 **Compare, then confirm.** Where a current beat exists, the writer can
  switch between current beat and candidate beat for comparison, with
  controllable volume and no sudden level jump. **use this beat.** loads the
  candidate only after explicit confirmation and states what will change
  (beat, detected tempo/key and loop reset or preservation). **keep current
  beat.**, close, back or cancel stops preview playback and leaves everything
  unchanged. A failed decode during audition names the file and problem and
  also leaves the current beat untouched.

## 5. freestyle and voice.

- 5.1 Freestyle button on the pad: say it over the beat and it becomes words.
  Headphones recommended before recording, to stop beat bleed, in plain words.
- 5.2 Before the mic opens, disclose where speech goes: on-device, or to
  Apple or Google where the browser does that. Mic permission is asked only
  on tap. Denied permission gets a plain path back, not a dead screen.
- 5.3 Transcription continues the written lyrics over the full beat.
  Unsure words are highlighted; tap offers alternatives; the writer keeps,
  edits or deletes the result. Nothing auto-inserts into the pad.
- 5.4 Where transcription is unavailable, voice-note fallback records the
  freestyle as audio pinned to the section. The fallback is offered, never
  silently substituted.
- 5.5 Voice takes: record by section or whole song, count-in, current line
  lit while recording, beat-only and with-my-voice switching while playing.
- 5.6 Simple comp: pick the best take per section, per take, or whole-song
  pass. Picks survive leaving and returning. Deleted takes are recoverable
  for a week, then gone, and the product says which.
- 5.7 Auto level for voice is optional, one tap, reversible. Wording stays
  honest: "not studio sound. just a draft you can hear."
- 5.8 Rough vocal and lyric timings export to dep. as the guide vocal.
  Guide vocal is off on dep. stage by default, always.

## 6. demo. eight-track.

- 6.1 Eight channels on seven strips, fixed names: stereo beat linked,
  verse, verse double, chorus, chorus double, ad-libs, guest. No adding
  tracks. The fixed shape is the simplicity.
- 6.2 Cassette machine in the ink family: cassette window, two reels, tape
  pack that moves across as the song plays, counter, head and pinch-roller
  detail, chunky transport keys, channel strips with waveform windows.
  No Tascam logo or borrowed trade dress. Flat ink drawing, no gradients,
  no shadows, no retro palette.
- 6.3 Transport: play, stop, record, count-in, section loop, punch in and
  out, bar counter. Big keys, thumb-sized, state readable at a glance.
  Recording arms one strip at a time unless the guest job needs otherwise;
  arm, mute and solo per strip, brick only where live.
- 6.4 **Vertical level faders**, up for more, tick marks, wide caps,
  pullable by finger and by keyboard. **Rotary place knobs**, left to right
  through a centre detent, drag or arrow keys, double-tap to centre, value
  read out in plain words. Nothing slides sideways.
- 6.5 Takes per strip, section-scoped, kept between visits. Undo for the
  last recording action. A take is never overwritten by a new take; the
  writer picks, deletes, or keeps both.
- 6.6 Persistence: demo. state — takes, picks, faders, place, tape amount,
  mute and solo — survives closing and reopening, per song. Storage quota
  is watched and warned about before it bites.
- 6.7 Phone and laptop carry the same controls and the same song. Laptop is
  not a stretched phone; phone is not a shrunk laptop. Faders stay vertical
  and knobs stay rotary at both widths.

## 7. demo. sound: mic, auto-balance, tape.

- 7.1 Mic picker lists what the device actually offers: device mic and
  plug-in or Bluetooth mics where the browser exposes them. Where the
  platform hides choice, the product says so and uses the system mic.
  Never show a picker that cannot pick.
- 7.2 Test level before recording: speak, see the level, plain guidance
  (too quiet, good, clipping). Headphones warning before any take that
  plays the beat aloud.
- 7.3 Latency is handled honestly: measured or calibrated per mic where
  possible, nudged in plain steps where not, stored per mic, and never
  claimed tighter than the device proves. A take recorded late can be
  nudged into place by ear without leaving demo.
- 7.4 Auto level and balance is one button: seats verse, doubles, chorus,
  ad-libs and guest against the beat and each other, guest layers included,
  with limiter and clip protection. It reports what it did per strip in
  plain words. Manual faders and knobs override it at any time, and
  re-running it never fights a manual move the writer just made.
- 7.5 Auto-balance flatters a phone mic within honesty: gentle compression,
  level matching, no auto-tune promise, no mastering claim. If it cannot
  fix a take, it says the take is quiet or clipped and offers a re-record.
- 7.6 Tape dial, clean to warm to worn to battered to chewed, one control
  driving saturation, hiss while the tape rolls, wow and flutter, high-end
  rolloff and gentle compression together. Default subtle; Dan sets the
  default by ear at the Chunk 2 stop. Heard on playback and printed into
  every bounce, stem and guide vocal. The setting saves in the song pack.
  At clean, the chain is transparent: no hiss, no wobble, no colour.
- 7.7 Playback of the demo. mix never clips at the master. Levels read in
  plain words and numbers a writer can repeat to Dan in a bug report.

## 8. save session, export, pack, backup.

- 8.1 Export the mix as WAV and MP3, stems per strip, guide vocal, words
  as text and .lrc with timings, and the song pack for dep. File names carry
  song title and what the file is. Building state is visible; download
  waits for it; failure names the file and the reason.
- 8.2 Song pack contents: words, sections, timings, tempo, key, beat audio
  or its plain absence, takes and picks, demo. settings including tape
  amount, credits and release details, guest attribution where present,
  song versions and format version. Opening previews first: open as new,
  merge, replace (asks twice), or keep writing. Nothing lost in a draft to
  patchwork. to dep. to draft round-trip, allowing for fields a tool does
  not use but must preserve when it saves again.
- 8.3 Whole-library backup via share sheet to Files, iCloud, Drive or
  Dropbox, dated and versioned, never overwriting the last backup silently.
  Restore previews contents and asks merge or replace. Backup is free,
  never gated, one tap from where writers actually are.
- 8.4 Missing or corrupt audio is named plainly — which song, which take,
  what still works — and the rest of the song opens anyway.
- 8.5 Safari and home-screen storage are separate on iPhone. The product
  detects or states this plainly and gives the pack route to move songs
  between them. No writer discovers this by losing a song.
- 8.6 Export and backup of existing work work unpaid, offline where the
  platform allows, and after any licence state change. Always.
- 8.7 **Save session format.** One tap on the save session. control at any
  workflow stage makes one portable, self-contained, versioned session file for
  the current song. It is the same song-pack spine used between tools, not
  a second incompatible format. The format is documented in the repo:
  manifest, field meanings, audio assets, format version, compatibility
  rules and what older tools must preserve. A session opens elsewhere in
  draft song., patchwork. or dep.; unknown or unused fields are preserved
  on re-save where the format allows, never stripped silently.
- 8.8 **Save session destinations.** The writer chooses share sheet, Files,
  iCloud, Google Drive, Dropbox, USB or plain download where the platform
  offers one. No account is needed to save or open. Saving works offline;
  cloud storage happens only through the writer's chosen share action.
  File names carry song title, date and version. Saving again makes a new
  dated/versioned file or asks plainly; it never silently overwrites an
  earlier session file. Building, saved and failed states are visible, and
  failure names the reason and the next tap.
- 8.9 **Open session preview, merge or replace.** Opening a session file
  previews title, saved date, format and song version, sections and word
  count, beat, takes, credits and anything missing before changing the
  current song. Choices are open as new, merge, replace or keep writing.
  Replace asks twice and names what will be replaced. Merge combines
  without silent overwrite: conflicting words, takes, timings, credits and
  versions are both kept or plainly reported for the writer to choose.
  Cancelling leaves the current song untouched.
- 8.10 **Cross-tool session proof.** A session saved from draft song. opens
  in patchwork. and dep. when those tools land, and a session saved back
  from either reopens in draft song. with words, beat, takes, timings,
  credits and versions intact. Until patchwork. exists, Chunk 1 proves the
  format, manifest and preservation rules with fixtures and the dep.
  hand-off; it does not claim patchwork. compatibility as phone-proven.
- 8.11 Save session and open session work unpaid, with no account, offline
  where the platform allows, and after any licence state change. Existing
  songs can always be saved out and opened elsewhere. Always.
- 8.12 **Save/open at all stages.** Save session. and open session. are
  present and working from writing, freestyle, voice/demo., finish and the
  song/session list at phone and laptop width. Starting either action does
  not discard unsaved typing, an in-progress take pick, scroll position or
  the current section. Cancelling returns the writer to exactly where they
  were; completing save returns there too.
- 8.13 **Song/session switching.** Recent songs, search, duplicate, rename,
  archive and restore work from the song/session list. Duplicate makes an
  independent copy with a clear name and does not alter the original. Rename
  updates lists, exports and future session filenames without changing song
  identity or history. Archive is reversible and never deletes audio, words
  or versions. Counts and recent order agree everywhere.
- 8.14 **Switch safety and recovery.** Before switching songs or opening a
  session, the current song autosaves. If autosave or recovery cannot be
  verified, the product stops the jump, names the risk in plain words, and
  offers save session. or keep writing. After a crash, recovery offers the
  last autosaved state and identifies it by song and time before replacing
  anything on screen.

## 9. pricing and licence. dormant until Dan activates.

- 9.1 Staged pricing, locked: first finished song free including guest,
  demo., export and dep. pack; then draft song. £12 one-off unlimited;
  dep. £19 one-off; both £25. No subscription. Guest always free.
  Evaluators who finish free forever.
- 9.2 Proposed "finished" definition, for Dan to confirm at Chunk 4 stop:
  a song counts as the free finished song when the writer marks it finished
  or exports its demo. mix or dep. pack, whichever comes first. Drafts
  before that moment are unlimited and unpunished. After it, starting a
  new song asks for the £12 unlock; every existing song still opens, plays,
  edits its words and exports. Deleting the finished song does not reset
  the free one. Guest work on someone else's song never counts against
  the guest. Claude builds exactly the definition Dan confirms, no variant.
- 9.3 The paywall moment is plain and kind: what is free, what £12 unlocks,
  one-off, no subscription, existing songs safe. No countdowns, no dark
  patterns, no prompt mid-recording, mid-guest-session or on dep. stage.
- 9.4 Licence: key by email, resend, revoke, offline verify so a paid
  writer on a plane or a stage is never locked out. Merchant of record
  handles VAT. Fourteen-day refund without a conversation. Support email
  with a stated reply time. Prices shown in pounds with local currency
  handled by the merchant, never hand-converted in copy.
- 9.5 Dormant means dormant: built and tested behind a flag Dan controls,
  invisible to writers, no price shown, no prompt, until Dan activates it
  and name checks pass. Evaluator free flag survives activation.
- 9.6 No charging, printing, announcing or domain buying until proper
  checks are done and named: UK IPO classes 9, 41, 42, App Store, domains.
  Web search alone never makes a name "clear" in copy or reports.

## 10. guest link. the smallest backend that does the job.

- 10.1 Invite is per song, opt-in, created by the host in two taps, sent by
  the host through their own messages. The product sends nothing itself
  until Dan approves a sending route. Link carries a signed, unguessable
  token; only its hash is stored server-side.
- 10.2 Guest opens the link, sees and hears the whole song, reads every
  word, plays beat and demo. mix, and can record within one minute of
  opening. No account, no app install, no payment, ever. A display name is
  asked once, in plain words, and can be skipped.
- 10.3 Permissions are enforced on the server on every request, not hidden
  in the interface: guest may edit only their assigned verse and the chorus
  words; guest may add audio layers only to guest, ad-libs and chorus
  double, only inside their verse and chorus sections; guest cannot change
  beat, tempo, sections, host words, host takes, title or pricing state.
  A hand-crafted request that tries is refused and logged, not honoured.
- 10.4 Chorus word edits go live to the host and any other guest on the
  song, with version history: who, when, what changed, one-tap undo and
  restore of any earlier chorus. Concurrent edits to the same line resolve
  without losing either version; the loser is kept in history, named plainly.
- 10.5 Guest audio: record in the browser over the beat, count-in, test
  level, headphones warning, retake before sending. Upload handles Safari
  and Chrome recording formats, transcodes server-side to one playback
  format, and keeps the original. A failed upload retries without
  re-recording; the take stays on the guest phone until the server confirms.
- 10.6 Host approval: guest takes arrive in a plain queue — listen, approve,
  ask for another, or decline with a kind pre-written line the host can
  edit. Approved layers land section-scoped and never overwrite host takes.
  Auto-balance re-seats approved guest layers against the host.
- 10.7 In-person guest uses the same strips and approval flow on the host
  device, no link needed. Same permissions by honour and interface; the
  server rules apply the moment a link exists.
- 10.8 Invite expiry (proposal: 14 days, host can extend), revoke in one
  tap that works immediately, guest data delete that actually deletes words
  contributions' attribution, audio and tokens, and host delete of the whole
  guest session. Rate limits and size limits on uploads and edits from day
  one. Abuse report route in plain words.
- 10.9 Offline guest: words typed offline queue and sync on reconnect
  without overwriting newer chorus versions; audio recorded offline uploads
  when signal returns. The guest always sees whether their work has landed.
- 10.10 Solo path untouched: no link, no server, no account, offline writing
  and demo. exactly as before. The backend holds only what a live invite
  needs, for only as long as it needs it, and the privacy page says what,
  where and for how long in plain words.
- 10.11 Provider and cost are Dan's decision at Chunk 3 Step 0: smallest
  option, monthly cost at 10, 100 and 1,000 guest sessions, data location,
  exit route with full export. No backend is built before Dan approves it.
- 10.12 Age and safeguarding stance is decided before public links:
  proposal is closed invite-only links between people who know each other,
  no discovery, no public profiles, no stranger contact. Dan confirms the
  stance and any age wording before Chunk 6.

## 11. design and access.

- 11.1 One ink family: ink #231a15, paper #e8e2d8, brick #c98a72 on ink,
  brick #8a5240 on paper. Jost, lowercase, full stops, square corners,
  hairlines, numbered ruled sections for depth sheets. No gradients, no
  shadows, no extra colours, no stock icons where a word does the job.
- 11.2 Brick only where live: now line, armed, playing, focus, grabbable.
  Contrast checked on both grounds for every text and control state.
- 11.3 Words first on the pad; tools quiet at the edge. The pad is the hero,
  not the chrome. Demo. cassette is drawn flat inside the same system.
- 11.4 Touch targets thumb-sized; faders and knobs pullable by hand and by
  keyboard, with visible focus. Large text, reduced motion and voice
  control keep working through every reskin. Accessibility is parity too.
- 11.5 Plain human words on every control, exactly as live unless Dan
  approves new words in a chunk report. No jargon, no AI-sounding copy,
  no funnel language. Product words, not marketing words.
- 11.6 Phone first, laptop same controls. Every screen checked at phone and
  laptop width before a chunk reports done; screenshots in the report.

## 12. non-functional requirements.

- 12.1 Performance: pad typing never lags behind the thumb; beat loop starts
  without a stumble; demo. playback and recording hold together on a
  mid-range phone; export of a three-minute demo. finishes in seconds, with
  progress shown, never a frozen screen.
- 12.2 Reliability: no silent failure anywhere. Every save, upload, export
  and sync either confirms or says plainly what failed and what to do next.
  Crash recovery restores words first, then takes, then settings.
- 12.3 Data preservation: migrations are additive and reversible where
  possible; old packs, old saved songs and old links keep opening; a chunk
  that cannot preserve data stops and reports instead of proceeding.
- 12.4 Security: tokens hashed, permissions server-side, uploads scanned by
  type and size, no public listing of songs or guests, secrets never in
  client code or reports. Licence verify works offline without weakening
  revoke for online checks.
- 12.5 Privacy: lyrics and takes are the writers' work; no AI training;
  analytics opt-in and anonymous; speech-to-text disclosure before the mic;
  plain export and plain delete of everything, host and guest.
- 12.6 Supportability: version visible in settings; a writer can copy a
  plain bug report (version, device, song state, last error) in one tap;
  support email dan@massivecranes.com until Dan changes it.
- 12.7 Cost discipline: solo use costs nothing to run; guest backend cost
  per session is measured and reported; no feature ships that needs a
  subscription to survive, because there is no subscription.
- 12.8 Browser honesty: tested in Safari on iPhone and Chrome on Android
  and desktop; where a browser cannot do a thing (mic choice, transcription,
  background audio), the product says so and offers the nearest honest path.

## 13. non-goals. do not build these.

No beat library or starter beats. No chords or tabs headline. No auto-tune
promise, mastering, plug-ins, endless tracks or timeline editing. No public
feed, stranger discovery, comments, splits negotiation, calls or presence
for its own sake. No AI lyrics, AI manager or AI anything in the writing.
No camera in draft song. No native rewrite before proof. No subscription.
No crumbs, paper or instrument work inside these chunks. Dep. changes only
where a chunk names the hand-off (pack, guide vocal, gig it) — dep. itself
is finished second, in its own pack, after draft.
