# draft song. report. 31 December 2026.

For Dan. Readable audit of the real live draft song., the prototypes, what is
missing, and what finishing it takes. Evidence is labelled so nothing is
claimed stronger than it is:

- **[live-checked]** seen on the real site, dated.
- **[code-claim]** in the feature list or source, automated tests only.
- **[prototype]** Muse Space; simulated parts named.
- **[decision]** Dan settled it. **[proposal]** Muse suggestion, not approved.
- **[unproven]** needs Dan's phone, a second device, or evaluators.

## plain answer.

Draft song. is the thing to finish first. Demo. eight-track and the free
guest changed it from a front door into a product: write to your own beat,
bring a guest in safely for free, make a simple demo that sounds like a
cassette machine, export it, hand it to dep. and gig alone. That whole job,
joined up, is what nobody else sells. Draft earns £12, dep. earns £19, both
£25, guest always free.

Assuming demo. works exactly to spec, the competitor score of 31 December
stands: draft + demo. idea 9, ease 9, beauty 9, depth 7, different 9;
dep. 8.5 / 8.5 / 8.5 / 7 / 8; together 9.5 idea, 7.5 commercial.
**Killer product for one job, yes. Killer business yet, no.** The gap between
those two sentences is proof: a real song on a real phone, a guest link that
works in under a minute, and five writers finishing. This pack is the road
from here to that proof, in seven chunks, each stopping for Dan's verdict.

## what the real live draft song. looks like.

Live at https://dancrane78.github.io/draft/, beta 0.2 dated 26 December 2026
**[live-checked 30 December desktop, read-only; 31 December phone width]**.

First load can land on the demo song with saved drafts already present, so a
new visitor does not reliably meet the blank pad first. Header: draft song.,
title field, saved., verse., song., play., menu. Bottom tabs: write.,
freestyle., voice., finish. The pad is free-form with section markers
(intro, verse, chorus, outro), syllable counts and rhyme letters in the
margin, and a beat footer with name and bpm. Tools under the pad: beat.,
add part., rhyme., loop beat., record.

Menu groups: song. (your songs, new song, rename, duplicate, delete, whole
library), write help. (how the pad works, rhyme, freestyle, sections, the
numbers), beat. (choose a beat, bring your own beat, tempo, loop), voice.
(record, your takes, hear yourself), finish. (hear the whole song, make an
mp3, make a wav, share pack, download pack, gig it with dep.), settings and
help. (access, how it works, version).

Beat panel: waveform, bpm, loop the whole beat or this part, tempo slower
and faster, first-beat fine-tune with nudge earlier and later, bars fewer
and more, swing, key, change the beat, bring your own beat. Add part tray:
verse, chorus, bridge, instrumental. Rhyme panel: rhymes for the tapped
word, word chips, a fuller list with syllable breakdown, and the line "your
words aren't sent anywhere." Freestyle panel: "say it over the beat and it
becomes words", start, not now. Voice panel: record verse, your takes, hear
yourself, guide vocal, delete a take. Finish: lines and parts count, voices
count, beat name and bpm, hear the whole song, add your voice, make an mp3,
make a wav, share pack, download pack, one finished thing a week, it's
finished, whole library. Building state exists and download waits for it.

That is a real writing tool already. The shape is right: blank pad, own
beat, sections, rhyme help, freestyle, voice, finish, pack to dep. What is
wrong is finish and proof, not direction.

## visible faults on the real thing.

Found live, to be fixed in Chunk 0 and re-checked on Dan's phone:

1. Rhyme grid overflows and clips; the rhyme "more" header truncates the
   syllable list. Help that clips is help that looks broken.
2. Sticky header clips content scrolling under it. The outro marker sits
   half-clipped behind the bottom tool bar.
3. Add part tray can overlap a lyric line.
4. Waveform handles and the volume control clip at phone width.
5. Counts disagree: 4 drafts in one place, library says 3. A writer who
   cannot trust the count cannot trust the autosave.
6. Gig it with dep. is dead or misrouted from where a thumb expects it to
   work. It lives in menu finish.; the hand-off was not proven live.
7. Home-screen route is dead: install or shortcut paths that land nowhere
   kill trust before the first song.
8. Empty states are weak: voice with no takes, comp with nothing to comp,
   hear with nothing to hear. Empty should teach the next tap, not shrug.
9. Large empty panels and columns: menu, voice and finish leave dark voids;
   the pad lyric column sits left with a wide empty right side.
10. No pricing shown anywhere. Correct for now — pricing is dormant until
    Chunk 4 and Dan activates it — but the copy still implies free forever
    for the host, which the staged pricing replaced. Sweep the words.

None of these needs a new feature. All of them make a good tool feel
unfinished. Chunk 0 is only this list, fixed and proven, nothing added.

## claimed but not proven end to end.

The beta 0.2 feature list **[code-claim]** is long: blank pad, paste and
.txt/.md import, demo labelled, resume; sections and bar counts, rhyme,
scheme and syllable, cut/copy/paste, just-words view, autosave, undo,
recovery; tempo detection, tap and type, first beat, bar loop, waveform
zoom, click; freestyle transcription with unsure-word tap-fix and
keep-only-on-choice, voice-note fallback; rough vocal by section or whole
song with count-in, takes picked per part, levels and auto level, timing
nudge, deleted takes back for a week; finish coach, hear whole, MP3/WAV,
.lrc, song pack, guest verse send and preview return, gig it with dep.,
weekly finish and streak; themes, large text, voice control, keyboard-up
line visibility. Automated Chrome and Safari engine tests sit behind some
of it.

Automated engine tests are not iPhone proof. **[unproven]** on a real phone:
own-beat import, gapless loop feel, tempo detection on Dan's own track,
freestyle accuracy and beat bleed, mic recording and latency, lock-screen
and background behaviour, offline install, export and share to Files and
re-open, song pack round-trip draft to dep. with nothing lost, whole-library
restore on a fresh phone. Dan confirmed the pad is visible on his iPhone
when Muse's browser rendered it black; that is the only phone fact recorded.
No pass, no blocker list, no finished real song yet. Chunk 1 exists to turn
this paragraph into facts, one real song at a time.

Stated limits in the same list, some now superseded: no account means no
sync and a lost phone without a saved file means lost work; iPhone lock or
app-switch stops sound; home-screen app and Safari keep separate songs;
freestyle is browser-dependent and some browsers send sound to Apple or
Google, disclosed first; no multitrack, no real-time collaboration, no
native app. Demo. and the guest link retire the multitrack and
collaboration limits in their narrow forms. The storage and lock limits are
real platform behaviour and must be stated honestly in the product, with the
backup route one tap away, not hidden in settings.

## what the prototypes add, and what they do not.

**Demo. eight-track** **[prototype, Space demo-four-track, shown 31 December]**:
cassette machine in ink, eight channels on seven strips — stereo beat
linked, verse, verse double, chorus, chorus double, ad-libs, guest.
Vertical level faders, rotary place knobs with centre detent, tape dial
clean to chewed heard on playback and printed into bounce, stems and guide,
auto level and balance with limiter, mic picker, transport with count-in,
loop, punch, takes and undo, WAV/MP3/stems/guide/song-pack export, and a
downloadable spec. Simulated or unproven: real mic recording, latency,
Bluetooth and USB mic choice, iPhone downloads, real two-device guest link.
It keeps nothing between visits; song-pack export is its only keep route.
Dan's verdict on look and sound is unrecorded. Chunk 2 merges this behaviour
into live draft song. with persistence, or it stays a lovely sketch.

**Collaborative draft** **[prototype, Spaces draft-together and
draft-collaborative, 30 December]**: simulated presence, invite, permissions,
a second writer typing from a phone, line notes, takes, snapshots, splits
totalling 100, offline queue, Drive backup pack. Real sync and Drive are
simulated. The research behind it is the useful part: live lyric editing
alone is not a differentiator, permissions must be enforced on the server,
audio never travels inside the text-sync channel, and the wedge is a private
room for known co-writers, not a public feed. Take those lessons. Do not
import comments, splits, chords or calls into the guest job. Dan's guest is
narrower and stronger: see everything, edit your verse and the chorus,
record your layers, host approves.

## the market, in one page.

From the 31 December competitor check **[checked then; re-verify before
reusing any price]**: Songcraft offers live lyric co-writing, free for five
songs, Pro about $96 a year, no demo multitrack and no guest lock. Voloco
gives one free layer and charges both sides for collaboration. Rapchat
charges for own-beat upload, WAV and mastering, with no rhyme or syllable
help found. Soundtrap's vocal tiers run about $13.59–16.59 a month billed
yearly. Stage Traxx is dep.'s trust benchmark: about $29.99 once, free for
six songs, native stems and MIDI for band rigs — a different act. Dep.'s
free 15 songs and 2 sets with backup never gated beats every rival free
tier checked. BandLab Studio leaves free on 22 January 2027 and every
collaborator then needs a paid plan. That date is an opening for "guest
free too", not a reason to rush unproven software out of the door.

Nobody joins the whole job: write to your own beat with rhyme and syllable
help, freestyle into words, guest sees everything and edits only their verse
and chorus live, records shared ad-libs and chorus double free by link,
fixed eight-track auto-balances, song pack into a live player, gig alone.
Rivals own pieces. The join is the product. The join is also exactly what is
unproven, which is why the chunks are ordered proof first, guest second,
money dormant until the proof holds.

## what is missing, in build order.

1. **Core trust (Chunks 0–1).** Fix clipping, dead routes, counts and empty
   states. Prove beat, loop, words, freestyle, voice, export, pack and
   backup on Dan's iPhone with one real song. Nothing else matters if a
   writer loses work or cannot finish.
2. **Demo. production (Chunk 2).** Merge the eight-track into live draft
   song., exact behaviour, with persistence between visits, takes storage
   that respects phone quotas, real mic and latency handling, auto-balance
   judged by ear, tape taste set by Dan.
3. **Guest link (Chunk 3).** Real two devices. Server-enforced section
   permissions, chorus words live with history and undo, shared ad-libs and
   chorus-double layers, host approval, audio upload and transcode across
   Safari and Chrome formats, expiry, revoke, abuse limits, delete.
4. **Pricing dormant (Chunk 4).** First finished song free, £12 / £19 / £25,
   licence key with email, resend, revoke and offline verify, refund route,
   existing-song export guarantee, evaluator free flag. Name checks before
   a penny is charged.
5. **Ink reskin parity (Chunk 5).** One ink family across draft song., every
   control kept, write screen pilot first, stop for Dan, then roll across.
   Dep. reskins second, after draft, same family.
6. **Evaluator readiness (Chunk 6).** Cloudflare password beta, staging and
   production approval, support and privacy pages in plain words, feedback
   to dan@massivecranes.com, recruit pack held until Dan's proof passes and
   Dan says go in words.

## risks, plainly.

- **Generic names.** Draft song. and stitch song. are neighbour-heavy and
  uncleared. Mitigation: checks before charging or announcing; pricing
  dormant; product copy never claims clearance.
- **Web-app trust.** A browser tool asking to hold a writer's songs and a
  performer's gig must earn trust with backup, restore and honesty about
  lock-screen and storage limits. Mitigation: Chunks 0–1 proof, backup free
  and one tap away, plain words about what the phone can and cannot do.
- **Phone-mic sound.** Auto-balance can level a bad recording; it cannot make
  it good. Mitigation: headphones warning, test level, honest "just a draft"
  promise, tape warmth as taste not repair, Dan's ear as the gate.
- **Guest abuse and ownership.** A link that lets a stranger edit a chorus
  is a liability. Mitigation: invite-only, expiry, revoke, rate limits,
  server permissions, version history, delete, age stance decided before
  public links. Lyrics and takes stay the writers' work.
- **Storage loss.** Own-beat copies plus eight tracks of takes eat phone
  storage; Safari and home-screen storage are separate. Mitigation: quota
  warnings before loss, pack and library backup, restore preview, missing
  audio named plainly.
- **Paywall killing discovery.** Charging too early or gating the guest
  would strangle the growth loop. Mitigation: first song free, guest always
  free, existing work always exportable, no subscription, dormant until proof.
- **Support load.** One person, five hours a week. Mitigation: plain help
  inside the product, email support with a weekly cap, refund route that
  does not need a conversation, no feature pile beyond the chunks.
- **Breadth eating proof.** Seventeen products rated, most unproven by ear
  or phone. Mitigation: the locked order. Draft first. Everything else waits.

## what "finished" means for draft song.

Draft song. is finished when a weekly writer who has never met Dan can:
start blank, bring their own beat, write a verse and chorus with help that
stays out of the way, freestyle a line into words, invite a guest free who
records their verse and ad-libs in under a minute without touching the
host's parts, hear an auto-balanced eight-track demo, export it, hand the
pack to dep., and trust that closing the phone loses nothing. Then five
such writers do it in 14 days, three say they would gig with dep. and call
£12, £19 and £25 fair. That is the finish line this pack builds toward.
