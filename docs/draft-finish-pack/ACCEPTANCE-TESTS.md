# acceptance tests. pass or fail, no rounding up. 31 December 2026.

How to read: **ID** is cited in chunk reports. **Method** says how it is
proved. **Who** is Claude automated, Dan phone, second device, or evaluators.
A test marked Dan phone cannot pass on a desktop check; Claude reports it
unproven until Dan sends passed. Fail action is always: fix in the same
chunk, retest, report again. No chunk passes with a failed must-pass test.

## a. first run, pad, panels. chunk 0.

| id | test | pass mark | method | who |
|---|---|---|---|---|
| A1 | virgin first load | blank pad ready to type, demo one labelled tap away, demo not counted as user's | fresh profile | Claude + Dan |
| A2 | returning load | same song, section, scroll and cursor as left | saved-state fixture | Claude + Dan |
| A3 | counts agree | song counts identical in header, menu, library, finish | automated sweep | Claude |
| A4 | no clipping | no half-cut line, header, handle or fader at phone and laptop width | screenshots both widths | Claude + Dan |
| A5 | panels behave | every panel opens, closes, returns focus; pad never dead behind a sheet | automated sweep | Claude |
| A6 | freestyle trap regression | freestyle sheet closes, pad controls live after | automated | Claude |
| A7 | empty states teach | no beat / no takes / nothing to hear each name the next tap | screenshots | Dan |
| A8 | gig it hand-off | reaches dep. with pack, or plain error naming the problem | staging both tools | Claude + Dan |
| A9 | home-screen route | install/shortcut lands on working draft song. | real iPhone | Dan |
| A10 | copy sweep | no host-free-forever implication, no price shown while dormant | text search + read | Claude |
| A11 | save/open placement proposed | save session. and open session. placement shown for writing, freestyle, voice/demo., finish and song/session list at phone and laptop width; no words/core controls hidden | screenshots both widths | Claude + Dan |
| A12 | jump/audition flows proposed | song/session jump flow and beat-audition-before-load flow shown plainly for Dan approval before Chunk 1 builds them | screenshots + flow read | Claude + Dan |

## b. writing and help. chunk 1.

| id | test | pass mark | method | who |
|---|---|---|---|---|
| B1 | sections | add, bar counts, delete with undo, all section kinds | automated + phone | Claude + Dan |
| B2 | paste and import | multi-line paste, .txt/.md import, replace asks twice | fixtures | Claude |
| B3 | autosave and recovery | kill tab mid-line, reopen, no word lost, recovery stated | automated + phone | Claude + Dan |
| B4 | undo depth | typing, sections, take picks, chorus edits all undoable after return | automated | Claude |
| B5 | just-words and share | words-only view; share heading carries beat name and tempo | phone | Dan |
| B6 | timings preserved | imported timings show, save, re-export unchanged | fixture pack | Claude |
| B7 | help toggles | rhyme/syllable/scheme/grid independent, remembered | automated | Claude |
| B8 | rhyme offline | tapped-word rhymes with signal off; suggest tap-only | aeroplane mode | Dan |
| B9 | dictionary honesty | one word sent only after saying so; works without it | network log | Claude |
| B10 | marker refusal | rhyme on marker line refuses plainly, offers real line | automated | Claude |
| B11 | no AI lyrics | no generated lines anywhere; help is words and structure only | full copy read | Dan |

## c. beat, tempo, loop. chunk 1.

| id | test | pass mark | method | who |
|---|---|---|---|---|
| C1 | beat import | mp3/wav/m4a import; bad file named with plain reason | format matrix | Claude + Dan |
| C2 | tempo detection | confidence shown; tap, type, half, double work; set tempo never overwritten silently | Dan's own track | Dan |
| C3 | first beat and bars | nudge earlier/later, bars fewer/more, loop whole/part, swing, key | phone | Dan |
| C4 | gapless loop | no click or drift over ten minutes looping | timing test + ear | Claude + Dan |
| C5 | start again | one tap to section start or song start | phone | Dan |
| C6 | waveform handles | thumb-sized, unclipped, zoom keeps playhead visible | screenshots + thumb | Dan |
| C7 | stall watchdog | frozen position over two seconds shows plain recovery | fault injection | Claude |
| C8 | lock honesty | lock/background behaviour stated before, resumes cleanly after | real iPhone | Dan |
| C9 | storage warning | beat-copy storage visible; warning before quota trouble | quota simulation | Claude |
| C10 | audition before load | choosing candidate opens preview with play/stop, loop, waveform/playhead, duration, tempo/confidence, key or unknown, volume; current song/beat/tempo/loop/takes unchanged while auditioning | fixtures + phone | Claude + Dan |
| C11 | compare beats | switch current/candidate at controllable matched volume with no sudden jump; preview stops cleanly on close | phone + ear | Dan |
| C12 | confirm or keep | use this beat. alone loads candidate and states changes; keep current beat./close/back/cancel leaves everything unchanged | fixtures + phone | Claude + Dan |
| C13 | audition failure safe | undecodable candidate names file/problem and leaves current beat and song untouched | bad-file fixture | Claude + Dan |

## d. freestyle and voice. chunk 1.

| id | test | pass mark | method | who |
|---|---|---|---|---|
| D1 | mic consent | mic asked only on tap; speech destination disclosed first | phone | Dan |
| D2 | denied permission | plain path back, no dead screen | deny and recover | Dan |
| D3 | headphones warning | shown before beat plays aloud into a take | phone | Dan |
| D4 | transcription flow | unsure words highlighted, tap-fix, keep/edit/delete, never auto-insert | headphones, real voice | Dan |
| D5 | fallback honesty | no transcription means voice-note offered, not silently swapped | unsupported browser | Claude |
| D6 | takes and comp | section and whole takes, count-in, lit line, comp picks persist | phone | Dan |
| D7 | deleted takes | recoverable for a week, then gone, product says which | clock fixture | Claude |
| D8 | guide vocal | rough vocal and timings reach dep.; off on stage by default | staging both tools | Claude + Dan |

## e. save session, export, pack, backup. chunks 1–2.

| id | test | pass mark | method | who |
|---|---|---|---|---|
| E1 | mix export | WAV and MP3 correct duration and content; building state visible | file checks | Claude + Dan |
| E2 | words export | text and .lrc timings match pad | file checks | Claude |
| E3 | pack round-trip | draft to dep. to draft, field-by-field nothing lost | automated compare | Claude |
| E4 | pack preview | open as new / replace twice / keep writing; never silent overwrite | fixtures | Claude + Dan |
| E5 | library backup | share-sheet backup dated, versioned, no silent overwrite | real iPhone Files | Dan |
| E6 | restore preview | fresh profile restore asks merge or replace, contents previewed | fresh profile | Claude + Dan |
| E7 | missing audio | missing take named plainly, rest of song opens | corrupt fixture | Claude |
| E8 | Safari vs home-screen | separate storage stated, pack route between them works | real iPhone | Dan |
| E9 | unpaid export | existing songs export in every licence state, offline where possible | state matrix | Claude |
| E10 | stems and guide | per-strip stems named plainly; guide vocal correct; tape printed | file checks + ear | Claude + Dan |
| E11 | save/open at all stages | obvious labelled save session. and open session. controls, one tap from writing, freestyle, voice/demo., finish and song/session list at phone and laptop width, no menu/settings first; cancel/complete returns to same place | screenshots + phone | Claude + Dan |
| E12 | portable session contents | one self-contained versioned file carries words, sections, timings, tempo, key, beat, takes, picks, demo. settings, credits, release details, guest attribution, song versions and format version | fixture compare | Claude |
| E13 | save destinations | writer can choose share sheet, Files, iCloud, Google Drive, Dropbox, USB or plain download where platform offers one; no account; dated/versioned name; second save never silently overwrites first | real iPhone + laptop | Dan |
| E14 | open elsewhere | session saved on one device/browser opens on another in draft song.; dep. hand-off opens; patchwork. compatibility proven by fixture until patchwork. exists, then by real round-trip | two devices / fixtures | Claude + Dan |
| E15 | open preview | preview shows title, date, versions, words, beat, takes, credits and missing items before current song changes; cancel leaves current song untouched | fixtures + phone | Claude + Dan |
| E16 | merge session | merge keeps both sides of conflicting words, takes, timings, credits and versions, or reports the choice plainly; no silent overwrite | conflict fixtures | Claude + Dan |
| E17 | replace session | replace asks twice, names what will be replaced, and only then replaces; open as new and keep writing also work | fixtures + phone | Claude + Dan |
| E18 | unknown fields preserved | session carrying patchwork.-only and dep.-only fields re-saves from draft song. without stripping them | automated compare | Claude |
| E19 | save/open free and offline | save session and open session work unpaid, no account, offline where platform allows, in every licence state | state matrix + phone | Claude + Dan |
| E20 | recent and search | recent songs first; search by title finds draft/finished/archived as labelled; rows show last edited, beat/tempo where present and state; counts/order agree everywhere | seeded library + phone | Claude + Dan |
| E21 | duplicate and rename | duplicate is independent and clearly named, original unchanged; rename updates lists/exports/future session filenames without changing identity/history | fixtures + phone | Claude + Dan |
| E22 | archive and restore | archive hides from everyday list without deleting words/audio/versions; restore returns song intact and findable | fixtures + phone | Claude + Dan |
| E23 | jump without loss | switching songs/sessions autosaves current work and restores section/scroll/cursor on return; no word, take pick or setting lost | seeded songs + phone | Claude + Dan |
| E24 | recovery protects jump | kill/crash/lock during switch recovers last autosave, names song/time, and never silently replaces newer session file | fault injection + phone | Claude + Dan |
| E25 | unsafe jump stopped | if autosave/recovery cannot be verified, jump stops with plain risk and save session./keep writing choices | fault injection | Claude |

## f. demo. eight-track. chunk 2.

| id | test | pass mark | method | who |
|---|---|---|---|---|
| F1 | fixed shape | 8 channels, 7 strips, fixed names, no adding tracks | automated + phone | Claude + Dan |
| F2 | cassette machine | reels, moving tape pack, counter, transport readable; ink only, no gradients | screenshots | Dan |
| F3 | transport | play/stop/record/count-in/loop/punch/bar counter, thumb-sized | phone | Dan |
| F4 | faders vertical | level faders vertical, ticks, wide caps, finger and keyboard | phone + laptop | Dan |
| F5 | place knobs rotary | centre detent, drag, arrows, double-tap centre, plain readout | phone + laptop | Dan |
| F6 | takes kept | per-strip section takes persist between visits, never overwritten | reload test | Claude + Dan |
| F7 | mic picker honesty | lists only real choices; plain words where platform hides choice | device + plug-in mic | Dan |
| F8 | test level | too quiet / good / clipping guidance before recording | real voice | Dan |
| F9 | latency | calibration or nudge stored per mic; late take fixable by ear | device + plug-in mic | Dan |
| F10 | auto-balance | one button seats all strips incl. guest; report per strip; no master clip | fixtures + ear | Claude + Dan |
| F11 | manual override | fader/knob moves respected; re-run does not fight the writer | phone | Dan |
| F12 | honest limits | quiet/clipped take named, re-record offered, no mastering claim | fixtures + copy read | Claude + Dan |
| F13 | tape dial | clean transparent; warm/worn/chewed audible; printed to bounce/stems/guide; saved in pack | ear + file checks | Dan + Claude |
| F14 | quota | takes storage warned before loss; full song survives | quota simulation | Claude |
| F15 | parity widths | same controls and song phone and laptop | screenshots both | Claude + Dan |

## g. guest link. chunk 3.

| id | test | pass mark | method | who |
|---|---|---|---|---|
| G1 | invite creation | per song, two taps, host sends via own messages | phone | Dan |
| G2 | under one minute | link open to record-ready timed under 60 seconds | second device, stopwatch | Dan + guest |
| G3 | guest free | no account, install or payment at any point | second device | Dan + guest |
| G4 | sees and hears all | whole song words, beat and mix available to guest | second device | Dan + guest |
| G5 | permission attacks | guest token refused on host verse, beat, tempo, sections, wrong layers; refusals logged | automated attacks | Claude |
| G6 | chorus live | chorus edit reaches host promptly with history and undo | two devices | Dan + guest |
| G7 | concurrent edits | same-line clash keeps both versions, loser in history | automated + two devices | Claude + Dan |
| G8 | offline guest | queued words sync without overwriting; audio uploads on reconnect; landed state visible | aeroplane mode | Dan + guest |
| G9 | guest audio formats | Safari and Chrome recordings upload, transcode, play back; original kept | format matrix | Claude |
| G10 | upload retry | failed upload retries without re-recording | fault injection | Claude |
| G11 | approval queue | listen/approve/ask again/decline; approved layers never overwrite host | two devices | Dan + guest |
| G12 | shared tracks | guest ad-libs and chorus double land section-scoped; auto-balance re-seats | ear | Dan |
| G13 | expiry and revoke | expired link refused; revoked link dead immediately, reuse fails | automated + phone | Claude + Dan |
| G14 | delete | guest data delete removes words attribution, audio, tokens; host session delete works | server check | Claude |
| G15 | abuse limits | rate and size limits enforced; abuse route plain | automated | Claude |
| G16 | solo untouched | no invite means no server, offline writing and demo. unchanged | aeroplane mode | Dan |
| G17 | cost and data | provider, data inventory, cost at 10/100/1,000 sessions reported | Step 0 report | Dan approves |

## h. pricing dormant. chunk 4.

| id | test | pass mark | method | who |
|---|---|---|---|---|
| H1 | first song free | writing, guest, demo., export, dep. pack free; no card or account | state matrix | Claude + Dan |
| H2 | finished definition | exactly Dan's confirmed definition; drafts before it unpunished | state matrix | Dan confirms |
| H3 | unlock moment | new song after free finished asks plainly; £12/£19/£25, one-off, no subscription | phone | Dan |
| H4 | no dark patterns | no prompt mid-recording, mid-guest, or on dep. stage; no countdowns | copy + flow read | Dan |
| H5 | existing safe | existing songs open/edit/export unpaid; delete does not reset free song | state matrix | Claude |
| H6 | guest never counts | guest work free on paid and unpaid songs | two devices | Dan + guest |
| H7 | licence life | key email, resend, revoke, offline verify; revoked degrades to free rules, never lost songs | test merchant | Claude + Dan |
| H8 | refund and VAT | fourteen-day refund without conversation; merchant handles VAT; fees reported | merchant test mode | Claude |
| H9 | evaluator flag | free forever, survives activation, invisible to others | state matrix | Claude |
| H10 | dormant means dormant | flag off: no price, no prompt, no behaviour change | text search + phone | Claude + Dan |
| H11 | name checks named | UK IPO 9/41/42, App Store, domains state exact; never "clear" on web search | report read | Dan |

## i. ink reskin and access. chunk 5.

| id | test | pass mark | method | who |
|---|---|---|---|---|
| I1 | one ink family | tokens exact; Jost lowercase full stops; square corners; hairlines | screenshot + source check | Claude + Dan |
| I2 | brick discipline | brick only where live; darker brick never on ink | screenshots | Dan |
| I3 | contrast numbers | every text/control state on both grounds, numbers reported | automated contrast | Claude |
| I4 | parity sweep | every inventory control present and working, both widths | automated sweep | Claude |
| I5 | pilot gate | write screen pilot passed by Dan before roll-out | phone | Dan |
| I6 | access parity | large text, reduced motion, voice control, focus, targets, keyboard line visible | phone settings | Dan |
| I7 | mid-song safety | writer mid-song before reskin is mid-song after, same place | saved fixture | Claude |

## j. evaluator readiness. chunk 6.

| id | test | pass mark | method | who |
|---|---|---|---|---|
| J1 | Dan proof first | real song finished, guest under a minute, nothing lost — passed in words | Dan sessions | Dan |
| J2 | password beta | fresh phone profile joins beta; old packs open | fresh profile | Claude + Dan |
| J3 | rollback | rehearsed rollback restores previous version and data | staging rehearsal | Claude |
| J4 | plain pages | support and privacy read plain: data, speech, guest, delete, refund | read aloud | Dan |
| J5 | recruit pack held | invite, questions, script, feedback, reminders ready; nothing sent | pack read | Dan |
| J6 | pass marks pre-written | all five finish 14 days; 3 of 5 gig and prices fair; 10 replies demand proof | pack read | Dan |
| J7 | feedback route | dummy feedback lands readable; bug log and device matrix ready | end-to-end dummy | Claude |
| J8 | evaluators finish | five weekly writers finish in 14 days at home | evaluator run | evaluators |
| J9 | money mark | 3 of 5 would gig with dep. and call £12/£19/£25 fair | feedback email | evaluators |

## release gate. all must hold before public or charging.

Dan proof passed (J1). Chunks 0–5 must-pass tests green or Dan-waived in
words. Pricing activation separate from building it, after name checks
(H11). Recruit and post only on Dan's word (J5). Production change only on
Dan's approval after phone test, rollback named. Anything unproven is
listed as unproven in the release note, in plain words, where writers see it.
