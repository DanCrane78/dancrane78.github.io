# hollow. source-use log (working, unchecked)

- name: hollow. is a working label, staging only. no announce, logo or domain.
- objects: twelve shapes drawn by formulas written for this instrument, in `hollow/make/modes.py`. no scanned or downloaded meshes.
- how they ring: each shape is cut into triangles and treated as a thin, unheld sheet. stretching is a spring along each edge, bending is the morley plate element (published 1968) with poisson's ratio 0.3, and the shapes it can vibrate in come from a standard eigenvalue solve. written from the textbook equations. mesh2faust, vega, faust libraries and other projects' code were not used or read.
- check: a flat free square plate has known answers. at 25 by 25 corners the first six pitches are within about 1.5 percent of the published ones (`check()` in the same file).
- voice: a bank of up to forty resonators per object, woken by one of eight short bursts (tap, felt, brush, crackle, chirp, scrape, bow, pebbles). original code from textbook modal synthesis. no samples.
- warp raises the upper shapes while the object rings hard and lets them fall back. spring is a second bank of fourteen resonators fed by the object and feeding back into it, with the loop kept under one by a bound worked out per sound. buzz clips one side of each swing, like a bridge that only just touches.
- drawing: the lines are the object's own corners, and it bends in its own first fourteen shapes, slowed down and made larger so an eye can follow.
- known limits: a few hundred corners per object is right for character, not a measurement of a real casting. forty shapes cap the brightness of the low objects. pads that share an object share its ringing live and in export; in stone. each hit is played as its own recording of up to 2.5 seconds.
