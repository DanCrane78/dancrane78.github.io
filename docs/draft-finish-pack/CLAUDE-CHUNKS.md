# Claude chunks. paste one at a time. 31 December 2026. version 4.

Dan: attach this whole pack, paste Chunk 0, wait for the report, do the stop
test, reply passed / blockers / stop. Then paste the next chunk. Never two.

Claude: you are working in the repo that holds live draft song. and dep.
Read DECISIONS.md and REQUIREMENTS.md in full before Chunk 0. Each chunk
below is complete on its own and repeats the rules it needs, because Dan may
paste it into a fresh session. Do not rely on memory of earlier chunks;
verify the state you find.

## rules for every chunk. no exceptions.

1. **Verify first.** Before building, report: live version and date found in
   source, branch and staging address you will use, routes and controls you
   inventoried, saved-data formats you must preserve, and anything in this
   pack that disagrees with the source. If a chunk item is already done,
   prove it with a test or a screenshot and build only the gap.
2. **Base is live source.** Prototypes and boards are reference for behaviour
   and look, never base. Merge exact supplied source where given; never
   rebuild a working part from a screenshot.
3. **Parity list is the test list.** The inventory below names every live
   control. Every one still works after your chunk, at phone and laptop
   width, unless the chunk explicitly changes it and Dan approved the change.
4. **Preserve data.** Saved songs, takes, picks, packs, links and settings
   survive. Migrations additive, tested against a copy of real saved state
   and an old pack. If preservation is impossible, stop and report.
5. **Staging only.** Branch plus staging address. Public production at
   dancrane78.github.io/draft/ stays untouched until Dan approves in words
   after his phone test. Rollback path named in every report.
6. **Tests.** Automated tests for what can be automated, run and reported
   with counts. Screenshot phone and laptop widths. Name phone-only proof
   as unproven; never claim audio, mic, latency, lock-screen, download or
   two-device behaviour from a desktop check.
7. **Stop point.** End the chunk at its stop test. Report, then wait.
   Do not start the next chunk, however obvious it looks.
8. **Report format, every chunk:** landed (per requirement number), partial,
   blocked, tests run with counts, staging link, commit, screenshots,
   phone-only unproven list, contradictions found, decisions needed from
   Dan, rollback path. One plain sentence at the top: what Dan should test.
9. **Never without Dan's words:** change production, charge money, activate
   pricing, recruit or contact anyone, post or announce, delete user data,
   buy a domain, change a control's words, or re-open a locked decision.
10. **Plain words.** Product copy lowercase with full stops, Jost, ink family.
    Report copy plain too. No jargon where behaviour can be stated.

## parity inventory. live draft song. beta 0.2, checked 30–31 December 2026.

Header: draft song., title field, saved., verse., song., play., menu.
Tabs: write., freestyle., voice., finish.
Write pad: demo notice and take it away., section markers intro, verse,
chorus, outro, free-form timed lines, syllable counts, rhyme letters, beat
footer with name and bpm, tools beat., add part., rhyme., loop beat., record.
Section marker selected: bars count, delete section, rhyme refusal words.
Menu: close.; song. — your songs., new song., rename., duplicate., delete
this song., whole library.; write help. — how the pad works., rhyme.,
freestyle., sections., the numbers.; beat. — choose a beat., bring your own
beat., tempo., loop.; voice. — record., your takes., hear yourself.; finish.
— hear the whole song., make an mp3., make a wav., share pack., download
pack., gig it with dep.; settings and help. — access., how it works., version.
Beat panel: beat name, waveform, bpm, loop the whole beat, loop this part,
tempo slower and faster, fine-tune with first beat, nudge earlier and later,
bars fewer and more, swing straight and swung, the key, change the beat,
bring your own beat, choose a file, close.
Add part tray: verse, chorus, bridge, instrumental, done.
Rhyme: rhymes for the tapped word, word chips, more. fuller list with
syllable breakdown, back to rhymes., your words aren't sent anywhere., close.
Freestyle panel: say it over the beat and it becomes words, start, not now.
Mic only when tapped. Every panel closes; pad controls never dead behind it.
Voice panel: sing it over the beat pick the best takes, record verse, your
takes, no takes yet empty state, more. with hear yourself, the guide vocal,
delete a take. Delete needs a take and says so.
Finish: finish title, lines and parts count, voices count, beat name and
bpm, voice optional words, hear the whole song., add your voice., mp3 or wav
words, not studio sound just a draft words, make an mp3., make a wav., the
song pack words, share pack., download pack., one finished thing a week.,
it's finished., whole library. Building state; download waits for it.
Hand-off: gig it with dep. in menu finish. Words, sections, timings, beat,
takes and picks survive in the pack and open in dep. Guide vocal off on
dep. stage by default. Backup, restore and safety never gated.
Version 4 additions, not in live beta 0.2 parity: obvious **save session.**
and **open session.** controls at every workflow stage, making/opening one
portable session file that opens elsewhere in draft song., patchwork. or
dep.; easy jumping between songs/sessions with recent, search, duplicate,
rename, archive/restore, autosave and recovery; and beat audition before
load with preview play/stop, loop, waveform, tempo, key, duration, volume,
comparison with the current beat, and explicit confirmation before loading.
Chunk 0 inventories placement and current song/beat routes without crowding
the pad; Chunk 1 builds the additions.

Known live faults to fix or re-verify, never assume: rhyme overflow and
truncated syllable list, sticky header clipping, outro half-clipped behind
the tool bar, add part tray overlapping a line, waveform and volume clipping
at phone width, counts disagreeing between screens, gig it dead or
misrouted, home-screen route dead, weak empty voice/comp/hear states, large
empty panels and columns, first load landing on demo instead of blank pad,
copy implying host-free-forever after staged pricing replaced it.

---

## chunk 0. baseline and fault sweep. no new features.

Paste this whole chunk. Attach the pack.

**Verify first (Step 0, report before building):** live version and date in
source; every route reachable from draft song. including menu, panels,
library, finish and gig it with dep.; every control in the parity inventory
present or named missing; saved-data format and where songs, takes and
settings live; current share pack / download pack / backup routes and
formats; where obvious save session. and open session. controls can sit at
every workflow stage (writing, freestyle, voice/demo., finish, song/session
list) at phone and laptop width without hiding words or core controls;
current recent/search/duplicate/rename/archive behaviour and autosave/
recovery state; current beat-choice flow and where an audition preview can
sit before load; how staging and
rollback work in this repo; which known faults above reproduce at phone
width (about 390px) and laptop width. Screenshot first load, pad, each
panel, finish, at both widths.

**Scope:** fix the fault list only. Rhyme overflow and truncation; sticky
header and outro clipping; add part tray overlap; waveform and volume
clipping; counts agreeing everywhere from one source of truth; gig it with
dep. reaching dep. with the pack or failing in plain words; home-screen and
install route landing on a working draft song.; empty voice, comp and hear
states teaching the next tap; empty panels and columns filled with the
controls that belong there or closed up honestly; first load for a new
visitor landing on the blank pad with the demo one labelled tap away;
returning writer landing where they left off; copy sweep removing
host-free-forever implications without showing prices (pricing is dormant,
Chunk 4). Sweep DECISIONS.md contradictions out of copy and comments:
unlimited free, no bundle, no multitrack, no collaboration, manual-pack-only,
user-theme-first. Do not change behaviour beyond the faults.

**Out of scope:** demo. merge, guest backend, pricing, reskin, patchwork.
itself, dep. changes beyond the gig it hand-off landing correctly, and
building save/open session, song/session jumping or beat audition itself.
Chunk 0 only inventories current pack, library and beat-choice routes and
reports proposed placement/flow for each; Dan approves them in the Chunk 0
stop test before Chunk 1 builds them.

**Data preservation:** existing saved songs and packs open unchanged; counts
fix must not delete or merge songs; first-load change must not hide a
returning writer's work. Test with a saved state containing demo plus real
songs, and with a virgin profile.

**Tests:** automated route and dialog open/close sweep; count agreement test;
virgin and returning first-load tests; phone and laptop screenshot set;
gig it hand-off test into dep. staging or plain-error test; regression test
for the freestyle sheet trap fixed 27 December (panel closes, pad live).

**Staging and stop:** staging link plus commit. Dan does the 30-minute phone
walk in DAN-TESTING-SCHEDULE.md session 1: every tab, panel and menu, counts,
clipping, dead taps. **Stop. Wait for passed / blockers / stop.**

**Report:** per rules above, requirement numbers 1.1–1.8 and 11.6 mainly,
plus a fault-by-fault table: reproduced, fixed, or not reproduced with
proof, and proposed save/open placement at every stage, song/session jump
flow and beat-audition flow shown in phone and laptop screenshots for Dan's
verdict.

---

## chunk 1. core song proof. one real song, start to dep.

Paste only after Dan passes Chunk 0. Attach the pack.

**Verify first:** Chunk 0 fixes present on staging and Dan's approved
save/open placement, song/session jump flow and beat-audition flow; current
state of beat import/audition, tempo detection, loop,
freestyle, voice takes, comp, export, pack, backup and restore in source,
each labelled working, partial or missing with proof; storage formats,
pack manifest and quota handling; what the automated tests already cover.
Report gaps before building; build only gaps.

**Scope, requirement by requirement:**
- Writing (2.1–2.7): sections with bar counts, cut/copy/paste with undo,
  .txt/.md and paste import, replace asks twice, autosave with visible
  saved state, crash recovery, just-words view, share-out heading with beat
  name and tempo, imported timings preserved. No AI lyrics anywhere.
- Help (3.1–3.6): rhyme, syllable, scheme, grid toggles remembered; margin
  counts and letters; tapped-word rhymes offline; suggest-word tap-only;
  dictionary sends one word only after saying so; marker-line refusal in
  plain words; "your words aren't sent anywhere" true or removed.
- Beat (4.1–4.9): own-beat import with plain decode errors; audition before
  load with preview play/stop, loop, waveform/playhead, duration, tempo and
  confidence, key or plainly unknown, and preview volume; compare candidate
  with current beat at controllable matched volume; load only on explicit
  **use this beat.** confirmation, while keep/close/cancel and decode failure
  leave current beat, tempo, loop and takes unchanged; tempo detection with
  confidence, tap, type, half, double, never overwriting a set tempo;
  first-beat nudge, bars, loop whole or part, swing, key; gapless loop on
  the audio clock; start again to section or song; waveform handles
  thumb-sized and unclipped; stall watchdog with plain recovery; lock and
  background honesty; per-song beat copy with visible storage use.
- Freestyle and voice (5.1–5.8): mic only on tap, speech-destination
  disclosure before recording, denied-permission path, headphones warning,
  transcription with unsure-word tap-fix and keep/edit/delete, never
  auto-insert, voice-note fallback offered honestly; section and whole-song
  takes with count-in and lit current line; comp by section, take or whole
  pass; deleted takes recoverable a week; optional auto level; guide vocal
  and timings ready for dep., off on stage by default.
- Songs, sessions, export and data (1.8–1.10 and 8.1–8.14, mix and pack
  parts; stems arrive with demo. in Chunk 2): obvious **save session.** and
  **open session.** controls at every workflow stage, one tap from writing,
  freestyle, voice/demo., finish or the song/session list, making/opening one
  portable self-contained versioned
  session file on the same song-pack spine, documented in the repo with
  manifest, fields, audio assets and preservation rules for draft song.,
  patchwork. and dep.; writer-chosen share sheet, Files, iCloud, Google
  Drive, Dropbox, USB or plain download; no account; dated/versioned file
  names; never silent overwrite; open-session preview with open as new,
  merge, replace-twice or keep writing, merge keeping both sides of a
  conflict; WAV and MP3 mix, words and .lrc; whole-library backup via share
  sheet, restore preview merge-or-replace; missing audio named plainly;
  Safari versus home-screen storage stated with the session route between
  them; recent songs, search, duplicate, rename, archive/restore and easy
  switching with current-song autosave, place restoration and crash recovery;
  save/open session, export and backup work unpaid, no account, offline
  where the platform allows.

**Out of scope:** demo. eight-track, guest link, pricing, reskin. Do not
rebuild working writing, rhyme or beat code to make it tidier.

**Data preservation:** every beta 0.2 saved song, take and pack opens;
round-trip test draft to dep. to draft with words, sections, timings, tempo,
key, beat, takes, picks, credits and versions compared field by field;
fixture session carrying patchwork.-only and dep.-only fields re-saves from
draft without stripping them; backup taken before the chunk restores after
it; save-session merge and replace fixtures prove no silent overwrite.

**Tests:** automated import format matrix; beat-audition tests proving
preview/compare/cancel/decode-failure do not mutate current song or beat and
only explicit confirmation loads; tempo and loop timing test over ten
minutes; song/session recent/search/duplicate/rename/archive/restore and
switch-place tests; autosave and crash-recovery test; save-session format and
round-trip field tests, unknown-field preservation test, merge-conflict and
replace-twice tests, backup/restore fresh-profile test, freestyle
keep/edit/delete and trap regression, export file content checks (duration,
format, timings in .lrc). Phone-only unproven list must name: real beat
feel, freestyle accuracy and bleed, mic latency, lock behaviour, save
session to Files / Drive / USB and re-open elsewhere.

**Staging and stop:** staging link plus commit. Dan writes one real song on
his iPhone across sessions 2–5 of DAN-TESTING-SCHEDULE.md: blank start, own
beat auditioned and compared before confirming load, verse and chorus,
freestyle, voice take and comp, save session from more than one workflow
stage to Files or Drive, jump to another song/session and back without loss,
reopen the saved session elsewhere, merge/replace preview, export, pack into
dep., backup and restore preview. **Stop. Dan's finished
song or blocker list decides Chunk 2.** No evaluators yet, whatever the
tests say.

**Report:** per rules, requirements 2–5 and 8, with the round-trip field
table and the phone-only list in plain words.

---

## chunk 2. demo. eight-track merge. persistence, mic, balance, tape.

Paste only after Dan passes Chunk 1. Attach the pack and, if Dan supplies it,
the demo. prototype source. Merge exact behaviour; never rebuild from
screenshots. If prototype source is not supplied, build to REQUIREMENTS.md
sections 6–7 and say so in Step 0.

**Verify first:** Chunk 1 state on staging; prototype behaviour inventory
against requirements 6.1–7.7, naming simulated parts (real mic, latency,
Bluetooth choice, downloads, guest link) as not proof; where takes will be
stored, quota behaviour, and how demo. state joins the song pack without
breaking old packs; audio graph plan for playback, recording, auto-balance
and offline bounce sharing one chain so export sounds like playback.

**Scope:**
- Machine (6.1–6.7): eight channels, seven strips, fixed names; cassette ink
  drawing with moving tape pack, reels, counter, transport keys; arm, mute,
  solo; count-in, section loop, punch in/out, bar counter; vertical level
  faders with ticks and wide caps; rotary place knobs with centre detent,
  drag, arrow keys, double-tap centre, plain value readout; takes per strip,
  section-scoped, never overwritten, undo last recording; full persistence
  per song between visits; same controls phone and laptop.
- Mic (7.1–7.3): picker listing only what the device offers, plain words
  where the platform hides choice; test level with too quiet / good /
  clipping guidance; headphones warning; latency calibration or plain nudge
  steps stored per mic; late take nudged into place by ear inside demo.
- Balance (7.4–7.5, 7.7): one-button auto level and balance seating verse,
  doubles, chorus, ad-libs and guest against beat and each other; limiter
  and clip protection; per-strip plain report; manual override respected;
  honest limits for quiet or clipped takes with re-record offered; master
  never clips; levels readable and repeatable.
- Tape (7.6): one dial clean to chewed driving saturation, gated hiss,
  wow and flutter, rolloff and gentle compression; transparent at clean;
  subtle default pending Dan's ear; heard on playback, printed into bounce,
  stems and guide; amount saved in the pack and restored from it.
- Export and save session (8.1–8.2 and 8.7–8.11 demo. parts): mix WAV/MP3,
  stems per strip named plainly, guide vocal, save/open session at every
  stage including demo., carrying takes, picks, faders, place, mute, solo and
  tape amount; song/session jumping preserves demo. state per song; old
  sessions and packs without demo. data still open; new sessions open in
  dep. with guide vocal off on stage and preserve patchwork. fields.

**Out of scope:** guest link and backend (Chunk 3), pricing, reskin beyond
demo. arriving in the ink family, extra tracks or effects, auto-tune.

**Data preservation:** songs without demo. data open unchanged; takes storage
migration tested with a full song; quota warning before loss; pack round-trip
including demo. settings field by field.

**Tests:** automated strip, fader, knob and detent tests; persistence across
reload; bounce-versus-playback chain test including tape at clean, warm and
chewed; auto-balance test on quiet, loud and clipped fixture takes with
no-clip assertion; stem and guide content checks; quota simulation.
Phone-only unproven: real mic sound, plug-in and Bluetooth choice, latency
feel, auto-balance taste, tape taste, iPhone download and share.

**Staging and stop:** staging link plus commit. Dan ear test, sessions 6–8:
device mic and plug-in mic, one verse and chorus with doubles and ad-libs,
auto-balance, tape dial clean/warm/worn, export and listen back. Dan sets
tape default and balance taste in words. **Stop. Wait for Dan's ear verdict.**

**Report:** per rules, requirements 6–8, with fixture levels before and
after auto-balance and the exact tape chain settings per dial position.

---

## chunk 3. guest link. two devices, permissions, chorus live.

Paste only after Dan passes Chunk 2. Attach the pack. This chunk has a
decision gate inside it: Step 0 proposes, Dan approves, then build.

**Verify first (Step 0, report and stop for Dan's approval before building
any backend):** smallest backend design that meets section 10 — provider,
data held, where it lives, monthly cost at 10, 100 and 1,000 guest sessions,
exit route with full export, abuse and rate-limit plan, audio format and
transcode plan for Safari and Chrome recordings, chorus-live transport with
offline fallback. Confirm solo offline path needs none of it. Name every
piece of personal data touched. **Wait for Dan to approve provider and cost
in words. Then build.**

**Scope (10.1–10.12):**
- Invite: per song, opt-in, two taps, host sends through their own messages;
  signed unguessable token, hash stored server-side; expiry with host extend;
  revoke in one tap, effective immediately; guest display name optional.
- Guest arrival: sees and hears whole song, reads all words, plays beat and
  mix, recording within one minute of opening. No account, install or payment.
- Permissions server-side on every request: guest edits only assigned verse
  and chorus words; audio layers only on guest, ad-libs and chorus double,
  only inside guest verse and chorus sections; beat, tempo, sections, host
  words and takes, title and pricing state refused to guest tokens, with
  refusals logged. Interface hiding is not the security.
- Chorus live: edits reach host and other guests promptly; version history
  with who, when, what changed; one-tap undo and restore; concurrent edits
  keep both versions, loser kept in history and named plainly; offline edits
  queue and sync without overwriting newer versions; guest always sees
  whether work has landed.
- Guest audio: in-browser recording over beat with count-in, test level,
  headphones warning, retake before sending; upload with retry that never
  forces re-recording; transcode to one playback format, original kept;
  size and rate limits; take stays on guest phone until server confirms.
- Host approval queue: listen, approve, ask for another, decline with an
  editable kind line. Approved layers section-scoped, never overwriting host
  takes. Auto-balance re-seats approved guest layers. In-person guest uses
  the same strips and approval on the host device.
- Delete and abuse: guest data delete that deletes; host delete of the whole
  session; abuse report route; plain privacy words naming what is held,
  where, and for how long. Age stance as Dan confirmed; closed invite-only,
  no discovery, no public profiles, no stranger contact.

**Out of scope:** comments, splits, chords, calls, presence, public rooms,
accounts for hosts or guests, sending email or messages from the product,
pricing changes. Narrow guest job only.

**Data preservation:** songs without invites untouched and fully offline;
host local song remains the master copy; server holds only live-invite data;
deleting the backend session never deletes the host's local song, words or
approved takes already landed.

**Tests:** automated permission attack tests (guest token tries host verse,
beat, tempo, sections, other sections' layers — all refused); concurrent
chorus edit and offline reconnect tests; revoke and expiry tests; upload
retry and transcode tests for Safari and Chrome formats; approval flow test;
delete test proving data gone; timing test invite-open to record-ready.
Two-device proof is Dan's: his phone plus a second phone or person.

**Staging and stop:** staging link plus commit, backend on staging data only.
Dan two-device test, sessions 9–10: invite timed under one minute, guest
writes verse, edits chorus live, records guest plus ad-libs and chorus
double, tries to break host parts, host approves, link revoked and reused.
**Stop. Guest proof or blocker list decides Chunk 4.**

**Report:** per rules, section 10 requirement by requirement, with provider,
costs, data inventory, permission test results and the timing measurement.

---

## chunk 4. pricing dormant. first song free, £12 / £19 / £25.

Paste only after Dan passes Chunk 3. Attach the pack. Pricing ships dormant
and invisible. Activating it is not part of this chunk and needs Dan's words
plus name checks.

**Verify first:** Dan's confirmed "finished song" definition (proposal in
requirement 9.2 — if Dan has not confirmed, ask in Step 0 and build nothing
until he does); current copy anywhere implying prices or free-forever;
licence and merchant options with fees, VAT handling, refund route and
offline verify design; evaluator free-forever flag design; name-check state
reported honestly (UK IPO 9/41/42, App Store, domains — done, partial, or
not done; never "clear" on web search).

**Scope (9.1–9.6):**
- Free state: first finished song complete — writing, guest, demo., export,
  dep. pack — no card, no account, no prompt. Drafts before finished are
  unlimited and unpunished. Guest work never counts against the guest.
- Unlock moment: starting a new song after the free finished one asks
  plainly — what is free, what £12 unlocks, one-off, no subscription,
  existing songs safe. Bundle £25 and dep. £19 presented without dark
  patterns. No prompt mid-recording, mid-guest-session or on dep. stage.
- Existing songs always open, play, edit words and export unpaid. Backup
  free. Deleting the finished song does not reset the free one.
- Licence: key by email, resend, revoke, offline verify; merchant of record
  for VAT; fourteen-day refund without a conversation; support route and
  reply time in plain words; prices in pounds, local currency by merchant.
- Evaluator flag: free forever, survives activation, invisible to others.
- Dormant flag Dan controls: off means no price shown, no prompt, no
  behaviour change for any writer. Test both flag states.

**Out of scope:** activating pricing, charging anyone, announcing prices,
buying domains, filing trademarks, dep. pricing screens beyond the bundle
hand-off named here (dep. finishes second, its own pack).

**Data preservation:** licence state never locks existing work; a revoked,
expired or unverifiable licence degrades to free-state rules, never to
lost songs; pricing state survives backup and restore without granting or
removing paid status silently — report exactly how.

**Tests:** automated state matrix — virgin, drafting, first finished, second
song unpaid, paid draft, paid bundle, evaluator, guest on paid and unpaid
songs, offline verify, revoked key, refund path, dormant flag on and off;
copy check that no price appears while dormant; existing-song export test
in every state.

**Staging and stop:** staging link plus commit, test merchant mode only.
Dan tests unpaid, paid and evaluator states, session 11, and confirms the
finished definition feels fair in his hands. **Stop. Activation waits for
Dan's words and name checks, separately.**

**Report:** per rules, section 9, with the state matrix results, merchant
fees at £12, £19 and £25, and name-check state named exactly.

---

## chunk 5. ink reskin. exact parity, write screen pilot first.

Paste only after Dan passes Chunk 4. Attach the pack. This chunk has a pilot
stop inside it: write screen first, Dan verdict, then the rest.

**Verify first:** parity inventory re-checked against current staging (it
will have grown: demo. strips, guest states, dormant pricing states);
current colours, type and spacing measured; accessibility state — large
text, contrast, reduced motion, focus, touch targets — recorded before
touching a pixel. Report the pilot plan and stop after the pilot.

**Scope (11.1–11.6):**
- One ink family across draft song.: ink #231a15, paper #e8e2d8, brick
  #c98a72 on ink, brick #8a5240 on paper, Jost, lowercase, full stops,
  square corners, hairlines, numbered ruled sections. No gradients, shadows,
  extra colours or stock icons where a word does the job.
- Brick only where live. Contrast checked on both grounds, every state,
  numbers in the report. The darker brick never sits on ink.
- Pad is the hero, tools quiet at the edge. Demo. cassette flat inside the
  same system. Vertical faders and rotary knobs keep their shapes and feel.
- Exact parity: every control in the inventory, plus demo., guest and
  save/open session controls at every workflow stage, song/session jumping
  controls and beat-audition controls, present, reachable and working at
  phone and laptop width. Skin only: sound engine, timing, storage, session
  and pack format, saving, backup, offline, guest permissions and dormant
  pricing untouched. Save/open stays obvious at all stages; audition still
  loads only after explicit confirmation.
- Accessibility parity or better: large text, reduced motion, voice control,
  keyboard focus visible, thumb-sized targets, keyboard never hiding the
  current line.

**Pilot then roll:** pilot the write screen on staging, screenshot phone and
laptop, **stop for Dan's beauty and phone verdict**. Only after Dan passes
the pilot, roll across freestyle, voice, demo., finish, menu, library and
guest screens in that order, parity-checking each, then report again.

**Out of scope:** dep. reskin (second, its own pack, same family), crumbs
for schools (the one exception), new features, wording changes Dan has not
approved, user colour themes returning through the back door.

**Data preservation:** saved songs, settings including accessibility choices,
packs and links untouched; a writer mid-song before the reskin is mid-song
after it, same section, same scroll.

**Tests:** automated parity sweep against the inventory; contrast table;
screenshot set every screen both widths; accessibility checks large text,
reduced motion, focus order; regression: freestyle trap, counts, gig it,
guest permissions, dormant pricing invisibility.

**Staging and stop:** pilot stop, then final staging link plus commit.
Dan beauty and phone verdict, session 12. **Stop. Dep. reskin waits for its
own pack and Dan's word.**

**Report:** per rules, section 11, with before/after screenshots, contrast
numbers and the parity sweep result line by line.

---

## chunk 6. evaluator readiness. recruit pack held.

Paste only after Dan passes Chunk 5. Attach the pack. This chunk prepares
evaluators; it does not recruit them. Recruiting and posting need Dan's
words after his proof, separately.

**Verify first:** Dan's iPhone proof state in plain words (real song
finished, guest under one minute, save/open session at every stage and
reopened elsewhere, song/session jumping without loss, beat audition before
load,
export/pack/backup nothing lost — passed or not, no rounding up); current hosting, staging and production approval
route; support and privacy copy state; age and safeguarding stance as Dan
confirmed; name-check state. If Dan's proof has not passed, build only the
held preparation below and say recruiting stays held.

**Scope:**
- Cloudflare password beta: staging and production addresses, Dan approves
  production, rollback named and tested, password route that evaluators can
  actually use on a phone, old sessions, packs and links still opening,
  save/open session, song/session jumping and beat audition working with no
  account inside the beta.
- Support and privacy pages in plain words: what is held where, speech
  disclosure, guest data, delete and export routes, support email
  dan@massivecranes.com, reply time, refund route, version visible.
- Evaluator pack held ready: invite wording, application questions (name,
  email, writing habit, phone model), home-test script — finish any finished
  piece draft to dep. in 14 days — feedback questions by email including
  finished, what broke, would gig with dep., prices £12/£19/£25 fair, quote
  consent; reminders day 7 and day 14; dropout extends deadline; free
  forever for finishers; fix-and-retest plan if not all five finish.
- Pass marks written down before anyone is recruited: all five finish in
  14 days; money mark 3 of 5 finish, would play live with dep., call the
  prices fair. Demand proof: 10 replies before picking five weekly writers.
- Bug log and device matrix ready: iPhone Safari, Android Chrome, laptop;
  every evaluator report lands in one place Dan can read in 30 minutes.

**Out of scope:** contacting, recruiting, posting, announcing, charging,
activating pricing, dep. finishing work, paper or crumbs anything.

**Data preservation:** beta migration keeps Dan's songs and packs; evaluator
data deletable on request; production approval never overwrites staging
proof or saved work.

**Tests:** password beta on a fresh phone profile; rollback rehearsal;
support and privacy pages read aloud for plainness; evaluator script timed
by someone who did not write it; feedback route tested end to end with a
dummy reply; old pack opens on beta.

**Staging and stop:** beta link plus commit. Dan approves or holds recruit
and post in words, session 13. **Stop. Nothing is sent until Dan says go.**

**Report:** per rules, with proof state, beta link, held recruit pack
contents, and the exact words Dan would post, ready for his edit.
