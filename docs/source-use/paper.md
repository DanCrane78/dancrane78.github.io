# paper. where the sound comes from

| part | what it is | licence |
|---|---|---|
| `paper/engine/paper.wasm` | the full paper synth's engine (0.37.1), compiled from its own C++ | ours. written for Dan Crane in the private repo DanCrane78/paper. the source is not in this repo |
| `paper/engine/presets.gen.mjs` | its 128 sounds, as settings. two are renamed here: `etched plate` and `twin steel` | ours |
| one hum inside the engine | Dan Crane, humming one note | ours |

Nothing from outside is in the engine: it asks the browser for no library, and its source names none. The full synth's mp3 encoder (lamejs, LGPL) was left behind on purpose.

- To bring in a newer engine: `python3 tools/paper-engine.py <path to the paper repo>`, then `npm run offline`. Never edit the `.gen.mjs` files by hand.
- `engine/synth.mjs` drives it live and offline. `engine/voice.mjs` prints with it: wait for its `ready` once before `renderNotes`.
- Parts saved with the earlier stand-in (settings `cutoff, detune, attack, release`) are turned into the nearest sound the engine can make (`fromOld`). The notes are untouched. It will not sound exactly the same.
- Not here: singing through the vocoder, your own recordings as grains, the arp, and the full list of 116 settings. They are in the full paper synth.
