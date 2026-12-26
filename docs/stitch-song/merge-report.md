# stitch song. merge report

started 25 december 2026. one section per chunk: what landed, what was already there, what is partial or blocked, what it was tested on.
everything here was checked in chromium on a computer, at phone size. that is not proof of iphone sound, drift, camera or the share sheet. those are in the phone list at the end.

## chunk 0. what was here before (nothing changed)

| tool | route before | kept in |
|---|---|---|
| dep. | `/stage/` (with `/dep/` as a page about it) | indexeddb `dc-stage`: songs, audio, sets. localstorage `dc-stage` |
| draft. | `/stage/draft.html`, an earlier prototype | indexeddb `dep-draft-pad`, and the older `dep-draft`, read only |
| take. | `/stage/take.html`, an earlier prototype | localstorage `take-v1`, indexeddb `dep-take` |
| ident. | `/ident/` | localstorage `dep-clips`, indexeddb `dep-clips` |
| next thing., press., sleeve., landing | not there | |

- before this merge, tools handed songs over by reading each other's storage. there was no song pack.
- dep. already had: sets, talking time, one-file set backup, loudness and little desk levels, night stage, skip, panic. gig bag reuses those.
- all seven merge packs arrived complete. none is blocked.
- the contract's own 20 tests passed before anything was added.

## chunk 1. spine and shell

landed.
- `stitch/pack.js`: the song pack contract, exactly as supplied, with its schema, example and tests.
- `stitch/spine.js`: reads and writes every pack shape the tools use, writes only the fields a tool owns, passes everything else on untouched, and asks before a change. versions before a change are kept.
- `stitch/library/`: the whole library as one dated file, with a preview, add or replace, and put back.
- `stitch/bar.js`: the slim line with the patch and a list of tools. links only.

rules worth knowing:
- draft. works line times out from bars. those are guesses, so they are never passed to dep. as tapped times.
- a song pack holds 20 mb of audio. anything over is named with the reason. the library file has no such limit.
- flux and cloudflare keys, the pexels key and passes are never in a library file. promoters' details are only in if ticked.
- tested: 31 node tests and 31 browser checks, 375 wide, chromium.

## chunk 3. draft.

landed at `/draft/`, as its own tool.
- the supplied source, built from `stitch-src/draft`. changed on the way in: saving is on the device, packs go through the spine, the merge-pack export is gone, words about a server now say device.
- data preserved: every draft from the earlier page is in the same store and opens with its loop and its instrumental. drafts from the page before that are copied across once and that store is not written to. `/stage/draft.html` sends you here, `#song=` included.
- "open in draft." on a dep. song reads the song, shows it, and waits. dep. is not written to.
- what draft. doesn't use (dep.'s layers, versions, credits) goes back out in the pack.
- gone on purpose: the old one-tap "put the words on a dep. song". the brief says draft. isn't directly connected, so words go back by song pack. dan to say if he misses it.
- tested: 29 browser checks at 320, 375, 768, 844x390 and 1280, chromium. sound was not listened to.

## chunk 8. gig bag into dep., versions, dep. song packs

landed inside dep. no new tool, no new route.
- **gig bag.** the supplied page runs in its own box as a tab in dep.: tonight, pack, levels, check, panic. a promoter's email or file fills boxes you check; a box you corrected is never written over. leave home is worked back from load-in. calendar by file, share sheet or google link, each with your own confirm.
- **levels.** listens to the real set on the device, counting in dep.'s own loudness evening and each song's level, so nothing is corrected twice. suggested levels are shown first, set only when you say, and undone in one tap, even after a reload. the audio, words, timings and sync are never touched.
- **versions.** up to four other cuts of a song on the same words and timings. each has its own nudge and level. the line-up check says how many ms late or early, whether it drifts, and offers a one-tap fix. on stage: next bar, or at once if you choose that for the song, with undo. a missing or broken version is marked and the song plays on. the set file carries them and names any that are missing.
- **song packs.** out with the audio, the gig only if ticked, the promoter only if ticked separately. in: shows what would change, then use it, add it as another song, or leave it. the song before is kept whole, audio too, and can be put back.
- the set file no longer claims a file landed: it says the share sheet closed, or the download started.
- data preserved: no storage was renamed or moved. songs and sets now carry the time they last changed.
- the stage screen is unchanged for a song with no versions. a song with versions gets one more group of buttons in the parts row.
- tested: 47 browser checks at 320, 375 and 390, and 10 engine tests on the switching, sample by sample. chromium. not listened to on a phone.

where notes and source differed, or something was left for dan:
- the gig bag's big heading ("one bag. every cable.") and its own font link are gone, as page furniture. its section called "dep." is called "levels.", because it now sits in dep.
- its text still says "i'm dan" and "dan. voice." on the stage plot. right for dan, wrong for evaluators. left as written.
- its slot lengths by gig type are a guess. dep.'s own slot and talking time are used for the real set instead.
- every version is held in memory, for the song playing and the next one. several long versions in a row on an older phone is the thing to try.

## chunk 9. dep. and ident. subtraction

landed. nothing new, things taken away.
- **dep.** one row of tabs. the guide keeps its one line and one button, and no longer repeats the tabs or says "step 3 of 5". the first screen is what dep. is, then one brick button, add songs. the draft. and take. buttons on the set list are gone, because the tools list in the header has every tool. each song keeps one plain "open in draft."
- the old blank writing box is put away. words already left in it still show, and still go on the next track you load. a lyric file can still wait there.
- timed words, tapping, learn, sets and the gig bag are as they were. the stage screen's markup is byte for byte the same.
- **ident.** one song list instead of two. safe zones start off, with one button under the preview. the long list folds under its own headings and remembers what you left open. with no songs there is a real frame, drawn by the same code as the videos. warm paper by default; plain is still a choice under extras. the safe zones and handles are warm, not magenta and blue.
- "this page" is now "page colours". nothing showed made-up history: clips and "this one worked" only ever come from this device.
- data preserved: saved looks, clips made, what worked, handle and titles checked before and after. two settings start again once: safe zones go off, and anyone who was on the white page without choosing it gets warm paper.
- tested: 21 browser checks at 320, 375, 768 and 1280, chromium, plus everything from chunks 3 and 8 again.

## chunk 2. next thing.

landed at `/next/`.
- the supplied source, built from `stitch-src/next`. dep. big and first, the other five under it, the suggestion below. nothing locks. every tile opens its tool, with a song or without one.
- a song pack from any tool can be brought in: it shows what is in it and what would change, then adds a song or brings the matching one up to date. status and deadlines are a copy, with the day they came in. your ticks and notes are never changed by a pack.
- its own pack out is now the shared song pack. anything the pack already carried goes back out with it.
- changed on the way in: "prototype" and "live link" wording, because every tool now has an address here. the merge-pack footer is gone. there is no live link to other tools' storage: the brief says optional, and packs cover it.
- data preserved: same key, `next-thing-v1`. an unreadable save is kept aside and never written over. bringing a song up to date keeps a copy first. the old hub at `/stage/kept-set.html` sends you here. it only ever read dep.'s songs, so nothing was lost with it.
- tested: 29 browser checks at 320, 375, 390 and 1280, chromium.
- for dan: the "stay home." demo says 2 february 2027. the decisions list says 16 march 2027. left as the source has it.

## chunk 4. take.

landed at `/take/`. ident. can now open and save song packs.
- the supplied source, built from `stitch-src/take`: 9:16 camera, the words moving with the song, live vocal or original song, sync worked out with a nudge, the little extras.
- **pack in:** from draft., dep., ident. or take. it shows what is in it and what would change. "put back the last one." and "undo." both work. take. opens and films with no pack at all.
- **pack out:** the take, both songs, anchor, nudge, sound choice, credits, release link, caption and alt text. a pack holds 20 mb. at take.'s quality a take of about 15 seconds fits; a longer one is named in the pack and goes beside it as a file, and take. says so. the audio always goes in before the video.
- **ident.:** opens that pack with a look first, then lines up sound, nudge and words by itself. it also opens a pack with no take in it, words and audio only. "save these in the song pack" carries the caption and alt text on for press.
- **the optional link, on one phone:** dep.'s take. button shows the song first, and take.'s "open it in ident. on this phone." does the same. neither is needed and neither saves before you say yes.
- changed on the way in: the merge-pack footer is gone. "credits sheet." is now "print credits." and prints, as the notes ask. "add dep. song file." is now "open a song pack.", because that is what it opens. "send to ident." is still the share sheet, now with the pack in it.
- data preserved: `take-v1` and the unsaved take are read as they are. takes already passed to ident. still open. `/stage/take.html` sends you here.
- different from the older take. page: it no longer lists dep.'s songs inside take., and no longer writes a take or credits back onto dep.'s song. the pack carries those now.
- tested: 53 browser checks at 320, 375, 390 and 1280, chromium with a fake camera and mic. that proves the steps, not a real camera, mic, headphones or sync.

## chunk 5. press.

landed at `/press/`.
- the supplied source, built from `stitch-src/press`: sheet, pack, release. quick start, preview, look and logo maker, picture sizes, templates, the release clock, distributor field order, isrc and upc pull-back, update everywhere, press page, the zip. no upload is pretended and no password is asked for.
- **saving:** sheets were on a server. they are now on this device, with the server's own limits, clash check and older-shape recovery kept word for word. a deleted sheet's number is never used again. a save that fails says so and keeps the words.
- **pack in:** each line is shown with what it would replace. blank lines start ticked, lines that would replace your typing start unticked. "put back what was there." brings the sheet back. it can start a sheet of its own.
- **pack out:** you tick what goes. everything other tools put in the pack goes back out. email, booking, phone and quotes never go in.
- from sleeve.: the cover shows beside the sheet, to save or to use as the photo. from ident.: the caption and alt text, to copy.
- changed on the way in: the merge-pack footer is gone. "check your connection" now says the device may be full, because nothing here needs a signal. jost comes from this site. two layout fixes so the logo previews and type sample fit a narrow phone.
- one server habit not copied: adding a photo no longer counts as a newer version of the words. on the server that would have set off the "changed somewhere else" message at the next autosave.
- data preserved: nothing was live at this address before. the prototype's sheets are on its own server and do not come across by themselves.
- tested: 48 browser checks at 320, 375, 390 and 1280, chromium, including two tabs, a full device, an older sheet and print.
- for dan: opening "pack." asks google for the logo maker's typefaces, as the source does. opening press. itself asks for nothing. the flux button in press. calls cloudflare straight from the page; sleeve.'s own notes say browsers can't do that, so expect it to fail. left as the source has it.

## chunk 6. sleeve.

landed at `/sleeve/`. one part waits on cloudflare: flux.
- the supplied source, built from `stitch-src/sleeve`: cover first, full screen, drag, pinch, nudge, templates, project backup, 3000 square png or jpg, post and story.
- **flux:** a browser can't call cloudflare's image api itself, so it needs the small route in `functions/flux.js`. that runs on cloudflare pages, not github pages. here sleeve. checks for the route first, and if it isn't there your key never leaves the phone and it says to copy the prompt. the key is in no backup and no song pack. nobody has made a real picture with it yet.
- **song pack:** title, artist and credits in, ticked line by line, typed words left alone. the cover goes out as a 3000 square jpg; if the pack's audio leaves no room it goes as 1400, or it says there is no room. one pack holds one cover.
- the cover typefaces are now on this site with their licences, so covers are right with no signal.
- changed on the way in: the merge-pack footer is gone.
- data preserved: same keys as the source. nothing was live at this address before.
- tested: 40 browser checks at 320, 375, 390 and 1280, chromium, plus the flux route with made-up answers.
- for dan: a new person's first cover says "dan crane. / stay home." with the house, as the source has it. "try one free sketch" sends the prompt to pollinations.ai when tapped, also from the source.

## chunk 7. the stitch song. page.

landed at `/stitch/`. not announced: noindex, not in the sitemap, nothing on the site links to it.
- the supplied page, as written. dep. first and biggest, the order optional, the limits plain.
- changed on the way in: the merge pack and its script are gone, jost comes from this site, and the tool rows open the real tools, as the notes ask. so one line had to change: "tap any of them to see it in the demo above." is now "tap any of them to open it."
- tested: 18 browser checks at 320, 375, 390 and 1280, chromium.
- for dan, left as written: "this is a prototype of the home screen", "prototypes first, then the real thing", and the optional live link, which only take. has. the address is public to anyone who has it, once this reaches `main`.
- for dan: the tool pages load the site's visit counter (goatcounter, no cookies), as dep. and ident. always have. the decisions say diagnostics are opt-in. this page doesn't load it.

## chunk 10. hole hunt.

looked for, and held: empty, broken and wrong files; share cancelled; a full device; two tabs; silent, clipped and tiny songs in the levels page; impossible dates in a pasted email; release and gig dates in auckland, los angeles and london; very long names; one pack through sleeve., press. and ident. with nothing lost; the cloud pack into a second browser with press. and sleeve. in it and no key; an older or damaged pack; the page hidden and back; every tool opened with no signal, never having been visited.

found and fixed:
- press.: two quick taps on "start a sheet." made two sheets. now one.
- press.: dim text was a shade too faint to pass the contrast check.
- dep.: the set list told screen readers it was a pick list with a stray button in it. it is now a plain group. the chosen set is marked by its brick border, and its name stays ink so it can be read.
- song pack questions: tick boxes shrank beside long lines.

added: `node stitch/tests/gate.js` runs every suite and ends in "open" or "shut". "beta 0.1" shows at the foot of the tools list. `functions/_middleware.js` puts a password on the cloudflare copy and keeps it shut until one is set. `stitch-src/pages.js` gathers just the stitch song. pages for it, without the visit counter.

all of this is chromium on a desktop, at phone sizes. safari has not been run.

## staging. cloudflare pages.

a pages project called `stitch-song` builds from this repo. a push to `claude/loving-noether-bgu2ym` makes a new staging copy at `claude-loving-noether-bgu2ym.stitch-song.pages.dev`. nothing goes to production by itself: dan approves each one.
- **the password:** in cloudflare, workers & pages, stitch-song, settings, variables and secrets, add a secret named `STITCH_PASSWORD`, 12 letters or more, for preview (and later production). then retry the latest deployment. until then every page says "not open yet."
- **rollback:** deployments, pick an earlier production one, "rollback to this deployment".
- **the gate** runs itself in two places. cloudflare runs the quick tests first, and a failure there means no new copy; the old one stays up. github runs every browser test on each push to this branch and on any pull request to `main`, in chromium and in webkit, safari's engine. both have to pass. webkit skips the pinch in sleeve. and filming in take., so those are only proved on a phone.
- the other address, dep. on `backline`, builds from the `stage` repo and has not been touched.

## safari's engine. webkit, on github.

real, and fixed. none of these were in the first pass:
- dep. froze for good on an empty audio file, and the songs after it never went in. the same guard is in ident., draft. and the gig bag.
- dep. said "the page closed mid-song" when you had stopped the song and left the stage within a second. this one was in every browser.
- press.'s colour boxes were wider than a 320 phone.
- draft., take., press., sleeve. and next thing. let go of a download too soon. safari asks first, and a slow yes could lose the file. they now wait a minute.
- **draft. could lose the instrumental.** when a new draft first saved, its audio moved from one place to another, and the old copy was deleted without checking the new one was in. safari also kills a file once the record it came from goes. now the old copy only goes when the new one is written, and draft., take., sleeve. and the library take their own copy of anything they read back.
- draft. could go on saying "saving." when it was saved.
- ident. slid sideways on a 320 phone.

webkit on a server is not an iphone. it has no pinch, no real camera and no share sheet.

## evaluator readiness. 25 december 2026. beta 0.2.

1. **sleeve. before ident.** in every tools menu, next thing. and the stitch song. page. dep. is still first and biggest and the order still locks nothing. press.'s release clock already had the cover before the posts. ident. now takes the cover from a song pack: a tick, off when you already have a picture, and the picture it replaces can be put back. a sleeve. pack with no timed words used to be turned away; now its cover can be used.
2. **cloudflare pages.** staging builds on each push to the work branch. production builds only when dan says, from `main`, and refuses unless github's gate has passed in both browsers on that very commit. the version, date and build show at the foot of the tools list and of the stitch song. page. **rollback** was proved on a throwaway project in the same account (two production copies, one call back to the first, live again in about a second), then the project was deleted. on 26 december it was proved on `stitch-song` itself: two production copies of `14b8cf7`, back to the first in 0.9 seconds. the gate refused two builds before that, once unfinished and once shut.
3. **draft. to a song pack to dep. and back:** `node stitch/tests/roundtrip.e2e.js`. audio byte for byte, words, tapped times, the time of each word, parts, tempo, credits, release, fields no tool knows, look first, not now, what would change, put back, and missing audio by name.
4. **whole library:** `node stitch/tests/libraryall.e2e.js` puts one of everything every tool keeps into a file, an empty browser and a browser with its own of everything. it also shuts the gate if a tool starts keeping something the library doesn't know. two things fixed: the preview now names everything that could be written over, not the first 12, and replacing keeps draft and sheet numbers. it is still called "whole library": the share sheet save has not been proved on a phone.
5. **crumbs, make a song:** no 404 found. the link goes to `/song/`, which opens on github pages and on both cloudflare copies. nothing changed.
6. **a freeze, found by the gate and fixed.** on a first visit dep. makes its demo song in the background. leaving dep. in those seconds held the whole browser up until it was finished: 8 seconds on a fast computer, over 12 on github's. it is now made half a second at a time and stops when you leave. about 0.1 seconds.
7. **dep. versions.** most of this landed with chunk 8 (`a527a5b`): five kinds, shared words, parts and timings, loaded before the song plays, nudge and level, line-up and drift check, next bar or at once, crossfade, undo, and the song playing on if one is missing. added now: each version says whether it is ready, and the song says how much memory it all takes; and the line-up check no longer picks a match a beat or more away on a looped beat. test: `node stage/tests/versions.e2e.js`. twenty switches in a row with the place held to a thousandth of a second, and every version's kind, nudge, level and audio through a song pack and the whole library.

## before evaluators. 26 december 2026. beta 0.2.

1. **dep.'s stage** (`2b778b5`). the count and beat lights are drawn, so nothing shows as an empty square. an empty stage says why. nothing is cut off at nine sizes, upright and on its side. whole-song drift was 4 ms, and it opens and plays with the server gone. `node stage/tests/stage.e2e.js`
2. **the two week test** (`03623f7`), `/stitch/evaluators/`. linked from next thing. and the landing. answers and asking to join go by email, with the questions in. no form and nothing stored. `node stitch/tests/evaluators.e2e.js`
3. **versions** (`7b3b3cd`). four steps under versions in dep., starting with "bring two cuts of your own song". the engine underneath did not change. `node stage/tests/versions.e2e.js`
4. **one demo song** (`9b99568`), `stitch/demo.song.json`: dep.'s own demo as a song pack. every tool opens blank and offers it in a tap. dep. still makes its own. sleeve. starts with "your name." and "your song.". `node stitch/tests/demo.e2e.js`
5. **whole library** (`06a7c3f`). a draft the older page left behind is counted once. settings and untouched pages are not counted as things. the preview says what adding and replacing would each do. `node stitch/tests/library.e2e.js`
6. **links and the front page** (`1755140`). the front page leaves out shows that have been and gone. the date itself is in the press kit's own repo, `epk`, so the press kit page still lists it.
7. **cloudflare**: staging has all of this. production waits for dan.
