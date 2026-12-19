#!/usr/bin/env python3
"""builds grey sunday's recorded kits (the kitchen, the street, the office) in /sounds/grey/, and their rows in the licence manifest.
usage: python3 sounds/make_kits.py RAWDIR
RAWDIR holds the original recordings from BigSoundBank and the meta.json written when they were fetched
(title, author, sound number, page url, the page's licence line, the date). every one was checked on its own page to read
"CC0 (public domain)" before it was downloaded; a file whose page didn't say so would not be in meta.json as ok, and is refused here.

what it does: finds each separate hit in a recording (a door slam, a popcorn pop, a key), keeps up to three of the cleanest,
cuts each from just before its attack, shortens and fades it, evens their loudness so the round robin doesn't jump,
and saves a small mono mp3 for phones. it writes /sounds/grey/kits.js (what grey sunday reads) and the kit rows of /sounds/MANIFEST.csv.

dan's own recordings: put them in sounds/grey/dan/<kit>/<row 1-8>/ (wav, mp3, m4a, aif) and run this again. they are cut the
same way and go first in that sound's round robin. put an empty file called ONLY in a row's folder and the library sounds
for that row are left out, so only his play. see sounds/grey/dan/README.md."""
import sys, os, re, json, csv, glob, shutil, subprocess, numpy as np
RAW = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'grey')
SR = 44100

# each kit: 8 sounds in the order of grey sunday's rows (1 the big one, 2 the backbeat, 3 a flap, 4 a pop, 5 a short click,
# 6 a rattle, 7 and 8 the two that play a little tune). per sound: name, what it does, the recordings, longest hit in seconds
KITS = {
 'kitchen': ('the kitchen', [
  ('pan', 'the big one', ['casserole-1-s2956', 'casserole-2-s2957', 'fond-poele-en-aluminium-26cm-sample-s0382'], .7),
  ('drawer shut', 'thunk', ['wooden-drawer-closing-s1500', 'wooden-drawer-1-s1267'], .45),
  ('fridge door', 'flap', ['fridge-door-s1158', 'cupboard-s0046'], .4),
  ('popcorn', 'pop', ['pop-corn-corn-bursting-s0413'], .35),
  ('knife', 'chop', ['cutting-board-zucchini-1-s2068', 'cutting-board-zucchini-2-s2069'], .16),
  ('cereal', 'rattle', ['cereal-in-bowl-1-s2071', 'raw-rice-poured-into-a-saucepan-s0201'], .4),
  ('spoon & mug', 'clink', ['spoon-into-a-mug-of-coffee-s0410', 'spoon-in-a-mug-empty-s0411'], .6),
  ('glass', 'ting', ['3-glasses-on-table-s1205'], .9)]),
 'street': ('the street', [
  ('metal bin', 'the big one', ['metal-trash-can-s1266', 'metal-bucket-s0543'], .7),
  ('door slam', 'slam', ['door-slamming-s0103', 'door-slamming-2-s0223', 'door-slamming-3-s1339'], .5),
  ('postbox', 'flap', ['metal-mailbox-1-s1527', 'metal-mailbox-2-s1528'], .4),
  ('tin can', 'kick', ['tin-1-s0246', 'tin-can-2-s0247', 'tin-can-3-s0248'], .35),
  ('steps', 'step', ['footsteps-shoe-on-concrete-s0514', 'fast-steps-on-concrete-s1318'], .18),
  ('bottle bank', 'smash', ['recycling-bin-glass-s0649', 'recycling-bin-glass-2-s2681'], .6),
  ('bike bell', 'ring', ['bell-bike-1-s0028', 'bell-bike-2-s0275'], .7),
  ('car horn', 'beep', ['horn-1-s2520', 'horn-2-s2521'], .4)]),
 'office': ('the office', [
  ('filing cabinet', 'the big one', ['metal-filing-cabinet-s0773', 'metal-drawers-1-s0792'], .6),
  ('book shut', 'thump', ['closed-book-1-s1410', 'closed-book-2-s1411'], .4),
  ('stapler', 'chunk', ['stapler-s0009', 'stapler-on-wood-s1580'], .35),
  ('pen click', 'click', ['pen-click-s0613', 'clicks-pen-s0810', 'pen-cap-s0054'], .2),
  ('typing', 'tap', ['computer-keyboard-s0229', 'quick-keyboard-s1734'], .14),
  ('paper', 'crunch', ['ball-paper-1-s1220', 'torn-paper-s0018'], .4),
  ('coin in a mug', 'clink', ['coin-in-cup-1-s0339', 'coin-in-cup-2-s0340'], .5),
  ('desk bell', 'ding', ['counter-bell-s0479', 'counter-bell-2-s2530'], 1.0)])}

def load(f):
  b = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
  return np.frombuffer(b, dtype=np.float32).copy()
def mp3(x, out):
  subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', out], input=x.astype(np.float32).tobytes(), check=True)

HOP = int(.005 * SR)
def frames(x):
  n = len(x) // HOP; return 20 * np.log10(np.sqrt(np.mean(x[:n * HOP].reshape(n, HOP) ** 2, axis=1)) + 1e-9)

def hits(x, maxlen, want=3):
  """the separate hits in a recording, cleanest first: each a short array starting 4 ms before its attack"""
  db = frames(x); top = db.max(); found = []
  for i in range(10, len(db)):
    before = db[max(0, i - 10):i].min()                      # the quietest moment in the 50 ms before
    if db[i] > top - 30 and db[i] - before > 9 and (not found or i - found[-1] > 6): found.append(i)
  out = []
  for k, i in enumerate(found):
    a = max(0, i * HOP - int(.009 * SR))
    seg = np.abs(x[a:a + int(.08 * SR)]); j = int(np.argmax(seg > .3 * seg.max())) if len(seg) else 0
    s = max(0, a + j - int(.004 * SR))                        # 4 ms before the main attack (a small scuff before it is skipped, so it lands on the beat)
    nxt = found[k + 1] * HOP if k + 1 < len(found) else len(x)
    room = nxt - s - int(.008 * SR)                           # stop before the next hit starts
    n = min(int(maxlen * SR), room)
    if n < int(.05 * SR): continue
    h = x[s:s + n].copy()
    e = frames(h); pk = e.max(); hold = int(.03 * SR / HOP)  # let it ring until it has fallen 42 db, then fade
    tail = next((q for q in range(hold, len(e)) if e[q] < pk - 42), len(e))
    h = h[:max(int(.05 * SR), tail * HOP)]
    f = min(len(h), max(int(.02 * SR), int(len(h) * .35))); h[-f:] *= np.linspace(1, 0, f) ** 2
    clean = room / SR >= min(.25, maxlen)                     # nothing else lands on top of its ring
    ring = min(1, len(h) / SR / (.6 * maxlen))                 # a hit that gets to ring out beats one cut short
    out.append((float(np.max(np.abs(h))) * (1.6 if clean else 1) * (.4 + .6 * ring), h))
  if not out:                                                 # a steady sound (rice pouring): its loudest stretch
    e = frames(x); c = int(np.argmax(e)) * HOP; s = max(0, c - int(maxlen * SR / 2)); h = x[s:s + int(maxlen * SR)].copy()
    h[:int(.005 * SR)] *= np.linspace(0, 1, int(.005 * SR)); f = int(len(h) * .35); h[-f:] *= np.linspace(1, 0, f) ** 2
    out = [(1, h)]
  out.sort(key=lambda o: -o[0]); return [h for _, h in out[:want]]

# recordings with more than one kind of hit in them: keep only the hits whose strongest note is in this band (hz) and that ring at least this long (s).
# the kitchen glass: the rim of the one glass, about 2.1 khz, not the thuds of its base on the table
RIM = {'3-glasses-on-table-s1205': (2000, 2300, .18)}

def rim(h, lo, hi, least):
  seg = h[int(.02 * SR):int(.02 * SR) + 4096]; seg = np.pad(seg, (0, 4096 - len(seg)))
  f = np.abs(np.fft.rfft(seg * np.hanning(4096))); fr = np.fft.rfftfreq(4096, 1 / SR)
  return lo < fr[f.argmax()] < hi and f[fr < 800].sum() / f.sum() < .4 and len(h) / SR > least

def level(h): return float(np.sqrt(np.mean(h[:int(.15 * SR)] ** 2))) + 1e-9

def main():
  meta = json.load(open(os.path.join(RAW, 'meta.json')))
  shutil.rmtree(OUT + '/kitchen', ignore_errors=True); shutil.rmtree(OUT + '/street', ignore_errors=True); shutil.rmtree(OUT + '/office', ignore_errors=True)
  lib, rows = {}, []
  for kid, (kname, sounds) in KITS.items():
    d = os.path.join(OUT, kid); os.makedirs(d, exist_ok=True); K = dict(n=kname, names=[], rows=[], dan=[])
    for r, (name, sub, srcs, maxlen) in enumerate(sounds):
      cut = []                                                 # (hit, source)
      dan_dir = os.path.join(OUT, 'dan', kid, str(r + 1))
      dan = sorted(f for f in glob.glob(os.path.join(dan_dir, '*')) if re.search(r'\.(wav|mp3|m4a|aiff?|flac|ogg)$', f, re.I))
      for f in dan:
        for h in hits(load(f), maxlen, 3): cut.append((h, ('dan', os.path.relpath(f, HERE))))
      if not os.path.exists(os.path.join(dan_dir, 'ONLY')):
        per = [hits(load(os.path.join(RAW, meta[s + '.html']['file'])), maxlen, 40 if s in RIM else 3) if meta.get(s + '.html', {}).get('ok') else [] for s in srcs]
        per = [[h for h in hs if rim(h, *RIM[s])][:3] if s in RIM else hs for s, hs in zip(srcs, per)]
        for s, m in zip(srcs, per):
          if not meta.get(s + '.html', {}).get('ok'): print('REFUSED (licence not verified):', s)
        for i in range(3):                                     # take turns between the recordings, for variety
          for s, hs in zip(srcs, per):
            if i < len(hs): cut.append((hs[i], ('bsb', s)))
      cut = cut[:max(3, len(dan))] if dan else cut[:3]
      ref = np.median([level(h) for h, _ in cut])
      cut = [(h * (ref / level(h)) ** .8, src) for h, src in cut]  # most of the way to even, so the round robin doesn't jump
      top = max(np.abs(h).max() for h, _ in cut); cut = [(h * (.89 / top), src) for h, src in cut]  # the loudest hit of each sound peaks at the same level
      files = []
      for i, (h, (kind, src)) in enumerate(cut):
        fn = f'{r}-{i}.mp3'; mp3(h, os.path.join(d, fn)); files.append(fn)
        if kind == 'dan':
          K['dan'].append(fn); rows.append([f'sounds/grey/{kid}/{fn}', f'{kname}: {name}', "Dan Crane's own recording", 'Dan Crane', src, "Dan Crane's own (all rights his)", '', '', 'cut to one hit, faded, levelled, mono mp3'])
        else:
          m = meta[src + '.html']
          rows.append([f'sounds/grey/{kid}/{fn}', f'{kname}: {name}', f"BigSoundBank #{m['number']}: {m['title']}", m['author'], m['url'],
                       'CC0 1.0 (public domain), as stated on the sound\'s own page: "' + m['licence'] + '"', 'sounds/grey/LICENSE-bigsoundbank.txt', m['got'],
                       'one hit cut from the recording, faded, levelled with the others, mono mp3'])
      K['names'].append([name, sub]); K['rows'].append(dict(f=files, rms=round(float(np.mean([level(h) for h, _ in cut])), 4)))
      print(kid, r + 1, name, len(files), 'hits', [round(len(h) / SR, 2) for h, _ in cut])
    lib[kid] = K
  with open(os.path.join(OUT, 'kits.js'), 'w') as f:
    f.write('/* made by sounds/make_kits.py: grey sunday\'s recorded kits. where every file came from is in /sounds/MANIFEST.csv */\n')
    f.write('window.crGreyKits=' + json.dumps(lib, separators=(',', ':')) + ';\n')
  man = os.path.join(HERE, 'MANIFEST.csv')
  old = list(csv.reader(open(man))) if os.path.exists(man) else []
  head = old[0] if old else ['file', 'sound', 'source', 'author', 'source url', 'licence', 'licence file', 'downloaded', 'changes']
  keep = [r for r in old[1:] if not r[0].startswith('sounds/grey/')]
  with open(man, 'w', newline='') as f: w = csv.writer(f); w.writerow(head); w.writerows(keep + rows)
  print(len(rows), 'kit files')

main()
