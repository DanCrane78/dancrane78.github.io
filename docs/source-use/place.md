# place. source-use log (working name, staging only)
- rayleigh, duplex theory (1907): interaural time and level differences. idea only.
- woodworth, spherical head itd = (a / c)(theta + sin theta), a = 8.75 cm, c = 343 m/s. equation only. kuhn (1977) noted, not used.
- jeffress (1948): delay-line model. idea only. the fractional delay is a 4 point cubic (catmull-rom) read written here.
- blauert, spatial hearing (mit press, 1997): reference only. no figures, tables or data copied.
- rbj audio eq cookbook: the peaking biquad used as the notch. public formulas.
- original here: the constant power pan law with head-shadow scaling, the far-ear one-pole cutoff curve and its head-size scaling, the two-notch pinna stand-in (second at 1.7x), the height and back mappings, the air-absorption distance, the slow loudness match, the smoothing, the drag-the-dot drawing.
- no measured hrtf dataset is shipped (many are research-only). no proprietary schematic, code or panel art. no gpl code copied. no samples.
- known limits: a parametric head, not a measured one, so front/back and height are cues and not a promise; plain woodworth (no low-frequency correction); mono sum of a stereo input; 2 samples of latency (dry path delayed to match); wet + dry stem export not built.
