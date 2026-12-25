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
