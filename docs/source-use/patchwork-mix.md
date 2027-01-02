# patchwork. the mix and the master. source-use log (working, unchecked)

- code: all original. no library, no gpl, nothing added to what the page loads except our own files.
- loudness: `shared/inkseam/loudness.mjs`, written from the published itu-r bs.1770 description. the filter is worked out again for each sample rate.
- checked against: libebur128 (mit), run on a desk, never shipped. only its answers for five made-up signals at 44.1, 48 and 96 khz are kept, in `tests/unit/mix.test.mjs`. they agree within 0.1 lu.
- true peak: four times oversampled. live it is an estimate and the page says "about". in an export it is measured on the finished file.
- auto mix: `patchwork/engine/mix.mjs`. rules, not a trained model. it levels first, then balances by what each part does, then places, then opens the rooms. it is a starting balance and the page says so.
- limits of auto mix: no part moves more than 9 db in one press. a part further off than that needs a second press. a short sharp part is not raised past -5 db peak, so it can sit under its target.
- hand first: a thread pulled by hand is never moved by auto mix unless you press "let it move those too."
- master: `shared/inkseam/master.mjs`. off, clean, warm and loud. off is the same samples. the others stay under -1 db true peak.
- exports: stems carry level, left and right, rooms and duck, so they add up to the mix before the master. only the mix file goes through the master.
- not proven: anything by ear, and a real phone.
