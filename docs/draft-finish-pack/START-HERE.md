# draft song. finish pack. 31 December 2026. version 4.

## what this is.

The full build pack to finish **draft song. first**, then dep., then everything else.
It covers the real live draft song. (beta 0.2, 26 December 2026, at
https://dancrane78.github.io/draft/), the demo. eight-track prototype, the narrow
guest job, staged pricing, the ink reskin, and evaluator readiness.

This version 4 replaces version 3, version 2 and the thin first pack of
the same date. Bin `draft-finish-pack-2026-12-31.zip`,
`draft-finish-pack-2026-12-31-v2.zip` and
`draft-finish-pack-2026-12-31-v3.zip`. Use only
`draft-finish-pack-2026-12-31-v4.zip`, whose START-HERE says "version 4".

Version 4 keeps Dan's 31 December evening decision and widens it: obvious
**save session.** and **open session.** controls are available at every
stage of the workflow, not only on the main writing page. One tap makes one
portable session file that can be kept through the share sheet, Files,
iCloud, Google Drive, Dropbox or USB, then opened elsewhere in draft song.,
patchwork. or dep. It carries words, beat, takes, timings, credits and
versions. No account. Opening it previews first and offers open as new,
merge or replace; nothing is silently overwritten.

Version 4 also adds easy jumping between songs and sessions: recent songs,
search, duplicate, rename and archive, with autosave and crash recovery
protecting the song being left. A beat can be auditioned before it loads:
preview play/stop, loop, waveform, tempo, key, duration and volume, compare
it with the current beat, and load it only after the writer confirms.
Auditioning or cancelling never overwrites the current beat or song.

## what Dan does.

1. Read REPORT.md. It is the readable audit. Ten minutes.
2. Give Claude Code this whole folder or zip, in the repo that holds live
   draft song. and dep.
3. Paste **Chunk 0 only** from CLAUDE-CHUNKS.md.
4. When Claude reports back with a staging link, do that chunk's stop test
   from DAN-TESTING-SCHEDULE.md. Thirty minutes, phone in hand, headphones on.
5. Send Claude one of three replies: **passed.**, **blockers:** plus the list,
   or **stop.** Nothing else is needed.
6. Only then paste the next chunk. One chunk at a time, in order, 0 to 6.
7. Never paste two chunks in one go. Each chunk stops for your phone verdict
   on purpose. That stop is the quality gate, not a delay.

## what Claude does.

- Reads DECISIONS.md and REQUIREMENTS.md before touching code.
- Runs one chunk, verify-first, on a branch and a staging address.
- Reports per item: landed, partial, blocked, tested where, unproven where.
- Stops. Waits for Dan. Does not roll into the next chunk.
- Never changes public production, charges money, recruits evaluators,
  announces anything, or deletes user data without Dan saying so in words.

## the order, and why.

| chunk | job | gate to pass |
|---|---|---|
| 0 | baseline, fault sweep, one spec source | Dan phone walk, no clipping or dead route |
| 1 | core song proof: beat audition/load, words, freestyle, voice, save/open session at every stage, song/session jumping, export, pack, backup | Dan finishes one real song on iPhone, jumps between songs without loss, auditions a beat before loading it, and reopens its saved session elsewhere |
| 2 | demo. eight-track merge, persistence, mic, auto-balance, tape | Dan ear test, device mic and plug-in mic |
| 3 | guest link: two devices, permissions, chorus live, approval | guest records in under one minute, cannot break host parts |
| 4 | pricing dormant: first song free, £12 / £19 / £25, licence | Dan tests unpaid, paid and evaluator states |
| 5 | ink reskin with exact parity, write screen pilot first | Dan beauty and phone verdict |
| 6 | evaluator readiness: password beta, support, privacy, recruit pack held | Dan approves recruit and post in words |

Draft first because demo. and the free guest made it a product that earns £12
and brings new writers in. Dep. second and close behind: £19, bundle £25,
gig proof. Paper synth. third. Crumbs schools after. Instruments one at a time.
Nothing in this pack builds patchwork., paper, crumbs, timber, tree,
forest, choir, scissors, stone or sheet. Those wait. This pack only fixes
the portable session format and draft song. side of the hand-off, so the
same session can later open in patchwork. and dep. without losing work.

## files in this pack.

- START-HERE.md — this file. The one plain instruction for Dan and Claude.
- REPORT.md — audit of the real live draft song. and the prototypes, what is
  missing, scores, risks. Readable, no code.
- DECISIONS.md — every locked decision, and every old position it replaced.
  Claude must not restore a superseded position.
- REQUIREMENTS.md — functional and non-functional requirements, numbered.
  Claude builds to these numbers and reports against them.
- CLAUDE-CHUNKS.md — seven paste-ready chunks, 0 to 6. Each chunk is complete
  on its own: verify first, scope, parity list, data preservation, tests,
  staging, stop point, report format. Paste one, wait, test, paste the next.
- ACCEPTANCE-TESTS.md — the pass/fail matrix. Every requirement that matters
  has a test ID, a method, and who proves it: Claude automated, Dan phone,
  or evaluators.
- DAN-TESTING-SCHEDULE.md — dated 30-minute sessions for Dan, with exact
  steps, pass marks, fail actions, and what to send back.

## base and reference. read this twice.

- **Base: live draft song. beta 0.2** in Dan's repo, served at
  https://dancrane78.github.io/draft/. All work branches from the live source.
- **Reference only:** the demo. eight-track Space `demo-four-track`, the
  collaborative Spaces `draft-together` and `draft-collaborative`, and every
  design board. Prototypes show behaviour and look. They are never the base,
  and their simulated parts (guest sync, mic choice, downloads) are not proof.
- Where prototype source is supplied to Claude, merge the exact source and
  behaviour. Never rebuild a working part from a screenshot.
- If live source and this pack disagree about what exists, live source wins
  for facts, this pack wins for decisions. Claude flags the disagreement in
  the chunk report instead of silently picking one.

## hard rules that travel with every chunk.

1. Preserve saved songs, takes, packs, links and settings. A migration that
   loses a word, a take, a timing or a credit is a failed chunk, however
   pretty the screen.
2. Backup, save session, open session and export of existing work are never
   paywalled, never blocked, and never need an account. Save/open stays
   reachable at every workflow stage.
3. Guest is always free. No account for a guest. Under one minute from
   opening the link to recording the first line.
4. Solo draft song. keeps working offline with no account. The guest link is
   opt-in, per song, and is the only part that needs a server.
5. No AI lyrics. No camera in draft song. Own beat only. Not a DAW.
6. Plain human words on every control. Lowercase, full stops, Jost, square
   corners, ink family. No jargon, no AI-sounding copy.
7. Nothing is called proven from a desktop check. Audio, mic, latency,
   lock-screen behaviour, downloads and two-device sync are Dan's phone
   proof or they are unproven. Say which, every time.
8. No name is called clear on web search alone. Proper UK IPO classes
   9/41/42, App Store and domain checks come before charging, printing,
   announcing or buying anything with a name on it.

## if Claude cannot read the zip.

Unzip it. Attach DECISIONS.md, REQUIREMENTS.md and CLAUDE-CHUNKS.md.
Paste Chunk 0. The other files are for Dan and for later chunks; attach
ACCEPTANCE-TESTS.md when Claude asks what "done" means.
