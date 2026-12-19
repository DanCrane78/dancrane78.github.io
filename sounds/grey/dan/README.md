# dan's own recordings, for grey sunday's kits.

this is the slot for your own sounds. they join the library ones, or replace them.

## where they go

one folder per kit, and one folder per sound in it, numbered as the rows in grey sunday, top to bottom:

```
sounds/grey/dan/kitchen/1/   pan             (the big one)
sounds/grey/dan/kitchen/2/   drawer shut     (thunk)
sounds/grey/dan/kitchen/3/   fridge door     (flap)
sounds/grey/dan/kitchen/4/   popcorn         (pop)
sounds/grey/dan/kitchen/5/   toaster         (click)
sounds/grey/dan/kitchen/6/   cereal          (rattle)
sounds/grey/dan/kitchen/7/   spoon & mug     (clink, plays the tune)
sounds/grey/dan/kitchen/8/   glass           (ting, plays the tune)

sounds/grey/dan/street/1 … 8   metal bin, door slam, postbox, tin can, steps, bottle bank, bike bell, car horn
sounds/grey/dan/office/1 … 8   filing cabinet, book shut, stapler, pen click, typing, paper, coin in a mug, desk bell
```

drop in wav, mp3, m4a (a phone voice memo is fine), aif, flac or ogg. one file can hold several hits: a few knocks with a
gap between them. the script finds each hit, cuts it from just before the attack, and fades it.

## then

```
python3 sounds/make_kits.py <folder with the bigsoundbank originals and meta.json>
```

your hits go first in that sound's round robin, so they're heard most. to hear only yours for a sound, put an empty file
called `ONLY` in its folder. the manifest lists them as your own recordings.

## a new kit of your own

copy a kit's block in `KITS` at the top of `sounds/make_kits.py`, give it a new name (say `shed`), list no library
recordings, and fill `sounds/grey/dan/shed/1` to `8`. then add a button for it in `greysunday/index.html` beside the others.
