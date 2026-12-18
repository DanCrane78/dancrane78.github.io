#!/usr/bin/env python3
"""builds the recorded drum kit in /sounds/vdrums/ from Virtuosity Drums (Versilian Studios and Karoryfer Samples, CC0 1.0).
usage: python3 sounds/make_drums.py LIBDIR
LIBDIR holds a git checkout of https://github.com/sfzinstruments/virtuosity_drums named vd (a sparse, blob-less clone is fine:
the files are taken with `git cat-file`, so only the ones used are downloaded).
for every drum it takes three loudness layers and two takes of each. each hit is the kick mic, the snare mic and the overheads
mixed together, as the library's own basic kit plays them, trimmed to the attack, faded, and saved as a small mono mp3.
each hit is normalised on its own: the layer gives the sound of a soft or hard hit, and the drum machine sets how loud it plays. it writes /sounds/vdrums/kit.js (what the drum machine
reads) and the vdrums rows of /sounds/MANIFEST.csv."""
import sys, os, csv, json, shutil, subprocess, numpy as np
LIB = os.path.join(sys.argv[1], 'vd')
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'vdrums')
SR = 44100
TODAY = '2026-12-18'
REPO = 'sfzinstruments/virtuosity_drums'
COMMIT = subprocess.run(['git', '-C', LIB, 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
# voice: (what, folder, articulation, [(layer, [takes])...], seconds kept, mic mix kick/snare/overheads)
R = lambda *v: [(f'vl{a}', [f'_rr{r}' for r in (1, 2)]) for a in v]          # layers with numbered takes
N = lambda *p: [(f'vl{a}', [''] if b is None else ['', f'#vl{b}']) for a, b in p]  # neighbouring layers stand in as the second take
KIT = {
 'bd': ('kick', 'kick', 'kick_snoff', R(1, 3, 4), 1.1, (1, .5, .8)),
 'sd': ('snare', 'snare', 'snare_center', N((8, 9), (20, 21), (33, 34)), 1.0, (.4, 1, .9)),
 'rs': ('cross-stick', 'snare', 'snare_crossstick', N((3, 4), (9, 10), (15, 16)), .5, (.3, 1, .8)),
 'ch': ('closed hi-hat', 'hh', 'hh_closed', R(1, 3, 4), .45, (.2, .6, 1)),
 'oh': ('open hi-hat', 'hh', 'hh_open', R(2, 3, 4), 1.4, (.2, .6, 1)),
 'lt': ('low tom', 'ltom', 'ltom_center', N((3, 4), (9, 10), (15, 16)), 1.4, (.5, .6, 1)),
 'ht': ('high tom', 'htom', 'htom_center', N((3, 4), (9, 10), (15, 16)), 1.2, (.5, .6, 1)),
 'cy': ('crash', 'crash', 'crash_crash', R(1, 2, 3), 2.8, (.2, .4, 1)),
 'rd': ('ride', 'ride', 'ride_ride', R(1, 2, 3), 2.2, (.2, .4, 1)),
}

def blob(path):
  b = subprocess.run(['git', '-C', LIB, 'cat-file', 'blob', f'HEAD:{path}'], capture_output=True, check=True).stdout
  x = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', '-', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], input=b, capture_output=True, check=True).stdout
  return np.frombuffer(x, dtype=np.float32).copy()
def mixed(folder, name, mix):
  parts = [];
  for m, g in zip(('kickmic', 'snaremic', 'oh'), mix):
    p = f'Samples/{m}/{folder}/{m}_{name}.flac'; parts.append((blob(p) * g, p))
  n = max(len(x) for x, _ in parts); y = np.zeros(n, np.float32)
  for x, _ in parts: y[:len(x)] += x
  return y, [p for _, p in parts]
def cut(x, keep):
  pk = np.abs(x).max(); i = int(np.argmax(np.abs(x) > .02 * pk)); i = max(0, i - int(.002 * SR))
  y = x[i: i + int(keep * SR)].copy(); f = int(len(y) * .35); y[-f:] *= np.linspace(1, 0, f) ** 2; return y
def save(x, out):
  subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', out],
                 input=x.astype(np.float32).tobytes(), check=True)

def main():
  if os.path.isdir(OUT): shutil.rmtree(OUT)
  os.makedirs(OUT); shutil.copyfile(os.path.join(LIB, 'LICENSE'), os.path.join(OUT, 'LICENSE.txt'))
  hits = []
  for k, (what, folder, art, layers, keep, mix) in KIT.items():
    for li, (vl, takes) in enumerate(layers):
      for ti, t in enumerate(takes):
        name = f'{art}_{t[1:]}' if t.startswith('#') else f'{art}_{vl}{t}'
        x, src = mixed(folder, name, mix); hits.append((k, li, ti, what, cut(x, keep), src))
  kit, rows = {}, []
  for k, li, ti, what, x, src in hits:
    f = f'{k}-{li}-{ti}.mp3'; save(x * (.89 / np.abs(x).max()), os.path.join(OUT, f))
    kit.setdefault(k, [[] for _ in KIT[k][3]])[li].append(f)
    rows.append([f'sounds/vdrums/{f}', f'{what} (recorded kit)', 'Virtuosity Drums', 'Versilian Studios and Karoryfer Samples (drummer Austin McMahon)',
                 ' + '.join(f'https://github.com/{REPO}/blob/{COMMIT}/{p}' for p in src), 'CC0 1.0 (public domain)', 'sounds/vdrums/LICENSE.txt', TODAY,
                 'kick, snare and overhead mics mixed to mono, trimmed to the attack, faded, normalised, mp3'])
    print(f, what, round(len(x) / SR, 2), 's')
  with open(os.path.join(OUT, 'kit.js'), 'w') as f:
    f.write('/* made by sounds/make_drums.py: the recorded jazz kit (Virtuosity Drums, CC0). every file and its source is in /sounds/MANIFEST.csv.\n'
            '   each drum: [soft, medium, loud], each a list of takes to alternate between */\n')
    f.write('window.crDrumKit=' + json.dumps({'v': 1, 'dir': '/sounds/vdrums/', 'hits': kit}, separators=(',', ':')) + ';\n')
  man = os.path.join(HERE, 'MANIFEST.csv'); old = list(csv.reader(open(man)))
  keep = [r for r in old[1:] if not r[0].startswith('sounds/vdrums/')]
  with open(man, 'w', newline='') as f: w = csv.writer(f); w.writerow(old[0]); w.writerows(keep + rows)
  print(len(rows), 'drum files')

main()
