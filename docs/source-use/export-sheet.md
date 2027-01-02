# source use: the export sheet

Every writer in `shared/inkseam/daw/` was written for inkseam. No GPL, AGPL, LGPL or unlicensed code was read into it or shipped.

| part | what it was written from | what ships |
|---|---|---|
| wav, zip, sha-256, gzip | the published formats (RIFF, PKWARE appnote, FIPS 180-4, RFC 1952) | own code |
| midi | the standard midi file 1.0 layout | own code |
| reaper .rpp | the plain text project format | own code |
| dawproject | the open dawproject format by bitwig (MIT) | own code |
| ableton .als | the gzip xml layout of a live 11 set | own code, and a blank set written by inkseam. it was never saved by live |
| aaf | the aaf object model and microsoft's published compound file format | own code, plus the one data file below |

## the one file that is not ours
`shared/inkseam/daw/aaf-dictionary.json` holds the standard aaf class and type definitions, taken from a file written by pyaaf2 1.7.1. Its licence:

```
The MIT License (MIT)

Copyright (c) 2017 Mark Reid

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## looked at and not used
`rppp` (no licence), `@opendaw/*` and `@volter/editor-dawproject` (AGPL), `@naomiarotest/lib-dawproject` (LGPL).

## how it was checked
Files from all nine instruments were read back with tools we did not write: pyaaf2, python `rpp`, mido, python `wave` and `ableton-als`. They are not in the repository.
Reading a file back is not proof that a program opens it. No export has been opened in reaper, cubase, studio one, bitwig, live, logic, pro tools or fl studio yet (DAW-20 to DAW-25).

Time budget: 12 takes of 4 bars on a 4x slowed processor took 15 s (stems), 18 s (ableton) and 22 s (aaf), and the page never froze for more than 0.12 s. Limits: 15 minutes, 1.5 gb.
