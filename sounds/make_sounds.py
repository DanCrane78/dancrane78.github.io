#!/usr/bin/env python3
"""builds the sampled instruments in /sounds/ from their original libraries, and the licence manifest.
usage: python3 sounds/make_sounds.py LIBDIR
LIBDIR holds git checkouts of the source libraries, named as in LIBS below (sparse checkouts are fine).
every instrument comes from a CC0 library; each instrument folder keeps a copy of its library's licence file.
what it does to each sample: picks the notes and velocity layers listed here, checks the pitch against the file name,
trims the silence before the attack, fades the tail, bakes a seamless loop into sustained sounds, normalises the whole
instrument by one amount (so soft layers stay soft), and saves a small mono mp3 for phones.
it writes /sounds/lib.js (what the player reads), /sounds/MANIFEST.csv (every file: source, author, url, licence, date)."""
import sys, os, re, json, csv, shutil, subprocess, datetime, numpy as np
LIBDIR = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
SR = 44100
TODAY = '2026-12-16'
LIBS = {
 'bbb':  dict(repo='sfzinstruments/karoryfer.black-and-blue-basses', name='Black And Blue Basses', author='Karoryfer Samples', lic='license'),
 'bgg':  dict(repo='sfzinstruments/karoryfer.black-and-green-guitars', name='Black And Green Guitars', author='Karoryfer Samples (recorded by Brian Wood)', lic='LICENSE'),
 'vcsl': dict(repo='sgossner/VCSL', name='Versilian Community Sample Library (VCSL)', author='Versilian Studios (Samuel Gossner) and contributors', lic='LICENSE'),
 'vsco': dict(repo='sgossner/VSCO-2-CE', name='VSCO 2 Community Edition', author='Versilian Studios (Samuel Gossner) and contributors', lic='LICENSE'),
}
NOTE = {'c':0,'db':1,'c#':1,'d':2,'eb':3,'d#':3,'e':4,'f':5,'gb':6,'f#':6,'g':7,'ab':8,'g#':8,'a':9,'bb':10,'a#':10,'b':11}
def midi_of(name):  # scientific pitch, c4 = 60
  m = re.fullmatch(r'([a-g](?:b|#)?)(-?\d)', name.lower()); return 12 * (int(m.group(2)) + 1) + NOTE[m.group(1)]

def load(f):
  b = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
  return np.frombuffer(b, dtype=np.float32).copy()
def f0(x):
  pk = np.abs(x).max(); i = int(np.argmax(np.abs(x) > .1 * pk)); seg = x[i + int(.12 * SR): i + int(.12 * SR) + 16384]
  if len(seg) < 4096: seg = x[i: i + 16384]
  seg = seg * np.hanning(len(seg)); n = len(seg); ac = np.fft.irfft(np.abs(np.fft.rfft(seg, 2 * n)) ** 2)[:n]
  lo, hi = int(SR / 2500), int(SR / 25); k = lo + int(np.argmax(ac[lo:hi]))
  a, b, c = ac[k - 1], ac[k], ac[k + 1]; k = k + .5 * (a - c) / (a - 2 * b + c) if (a - 2 * b + c) else k
  return 69 + 12 * np.log2(SR / k / 440)
def onset(x):
  pk = np.abs(x).max(); i = int(np.argmax(np.abs(x) > .03 * pk)); return max(0, i - int(.004 * SR))

def bake_loop(x, ls, le, xf):
  """the last xf seconds before le crossfade into the xf seconds before ls, so playback can jump le -> ls without a seam"""
  n = int(xf * SR); a, b = int(ls * SR), int(le * SR); w = np.sin(np.linspace(0, np.pi / 2, n)) ** 2
  y = x.copy(); y[b - n:b] = x[b - n:b] * (1 - w) + x[a - n:a] * w; return y[:b + int(.05 * SR)]

INST = []
def inst(**k): INST.append(k)
# every entry: id, n (name), lib, pick (list of (path, layer, name_midi)), len (s), loop (ls, le) or None, octave (name -> sounding)
def files(lib, folder, rx, layer_of, note_of, keep=None):
  out = []; d = os.path.join(LIBDIR, lib, folder)
  found = sorted(os.path.relpath(os.path.join(r, f), d) for r, _, fs in os.walk(d) for f in fs)
  for rel in found:
    f = os.path.basename(rel); m = re.fullmatch(rx, f)
    if not m: continue
    L = layer_of(m)
    if L is None: continue
    nm = midi_of(note_of(m))
    if keep and not keep(nm): continue
    out.append((os.path.join(folder, rel), L, nm))
  return out
def every(step, lo, hi, offset=0): return lambda nm: lo <= nm + offset <= hi and (nm + offset - lo) % step == 0

# 1. electric bass: karoryfer dark black, fingers, three dynamics (p mf f), every minor third from c1. file names sit an octave above the pitch
inst(id='ebass', n='electric bass', lib='bbb', len=2.6, loop=None, oct=-12, rel=.12,
     pick=files('bbb', 'Samples/darkblack/reg', r'darkblack_([a-g]b?\d)_(p|mf|f)_rr1\.wav', lambda m: {'p': 0, 'mf': 1, 'f': 2}[m.group(2)], lambda m: m.group(1), every(3, 24, 63, -12)))
# 1. hollowbody guitar: karoryfer green gretsch anniversary, plucked, three dynamics, every minor third from e2
inst(id='hollow', n='hollowbody guitar', lib='bgg', len=2.6, loop=None, oct=-12, rel=.15,
     pick=files('bgg', 'Samples/green/ord', r'twang_([a-g]b?\d)_(p|mf|f)_rr1\.wav', lambda m: {'p': 0, 'mf': 1, 'f': 2}[m.group(2)], lambda m: m.group(1), every(3, 40, 85, -12)))
# 2. upright piano: vcsl knight upright, two layers, every other sample (a major third apart)
inst(id='upright', n='upright piano', lib='vcsl', by='Simon Dalzell (Ivy Audio), released in VCSL by Versilian Studios', len=3.2, loop=None, oct=12, rel=.35,
     pick=files('vcsl', 'Chordophones/Zithers/Upright Piano, Knight/Sustains', r'Player_vl([12])_rr1_([A-G]#?-?\d)\.wav', lambda m: int(m.group(1)) - 1, lambda m: m.group(2), lambda nm: 35 <= nm + 12 <= 99 and ((nm + 12) - 33) % 4 == 0))
# 2. vibraphone: vcsl, soft mallets (two layers) and hard mallets (loud)
def vib_layer(m): return {('soft', '1'): 0, ('soft', '2'): 1, ('hard', '3'): 2}.get((m.group(1), m.group(3)))
inst(id='vibes', n='vibraphone', lib='vcsl', len=3.0, loop=None, oct=12, rel=.5,
     pick=files('vcsl', 'Idiophones/Struck Idiophones/Vibraphone', r'Vibes_(soft|hard)_([A-G]#?\d)_v(\d)_rr\d_Main\.wav', vib_layer, lambda m: m.group(2)))
inst(id='marimba', n='marimba', lib='vcsl', len=1.8, loop=None, oct=12, rel=.25,
     # the soft c6 and f5 hits are mostly mallet noise with little note in them, so those two use the medium hit when played softly
     pick=files('vcsl', 'Idiophones/Struck Idiophones/Marimba', r'Marimba_hit_Outrigger_([A-G]#?\d)_(soft|med|loud)_01\.wav', lambda m: None if m.group(2) == 'soft' and m.group(1) in ('C6', 'F5') else {'soft': 0, 'med': 1, 'loud': 2}[m.group(2)], lambda m: m.group(1)))
# 2. folk harp: vcsl, two layers, every other string
inst(id='harp', n='folk harp', lib='vcsl', len=2.8, loop=None, oct=12, rel=.4,
     pick=files('vcsl', 'Chordophones/Composite Chordophones/Folk Harp', r'EWHarp_Normal_([A-G]#?\d)_v([23])_RR1\.wav', lambda m: int(m.group(2)) - 2, lambda m: m.group(1), lambda nm: (nm - 24) % 4 == 0))
# 3. strings: vsco 2 ce sections with vibrato, cellos low, violas in the middle, violins on top, two layers, looped
def sec(folder, rx, lay, lo, hi):
  return files('vsco', folder, rx, lay, lambda m: m.group(1), lambda nm: lo <= nm + 12 <= hi)  # vsco names sit an octave below the pitch
inst(id='strings', n='string section', lib='vsco', len=None, loop=(.9, 3.1), oct=12, rel=.45,
     pick=sec('Strings/Cello Section/susvib', r'susvib_([A-G]#?\d)_v([13])_1\.wav', lambda m: {'1': 0, '3': 1}[m.group(2)], 0, 52)
        + sec('Strings/Viola Section/susvib', r'ViolaEns_susvib_([A-G]#?\d)_v([12])_1\.wav', lambda m: int(m.group(2)) - 1, 53, 64)
        + sec('Strings/Violin Section/susVib', r'VlnEns_susVib_([A-G]#?\d)_v([12])\.wav', lambda m: int(m.group(2)) - 1, 65, 99))
# 3. brass: vsco 2 ce french horn sustains, three layers, looped
inst(id='horns', n='french horns', lib='vsco', len=None, loop=(.8, 2.6), oct=12, rel=.35,
     pick=files('vsco', 'Brass/F Horn/sus', r'MOHorn_sus_([A-G]#?\d)_v([123])_1\.wav', lambda m: int(m.group(2)) - 1, lambda m: m.group(1)))

def mp3(x, out):
  p = subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', out], input=x.astype(np.float32).tobytes(), check=True)

def main():
  lib_js, rows, report = {}, [], []
  for I in INST:
    L = LIBS[I['lib']]; d = os.path.join(HERE, I['id']); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    shutil.copyfile(os.path.join(LIBDIR, I['lib'], L['lic']), os.path.join(d, 'LICENSE.txt'))
    commit = subprocess.run(['git', '-C', os.path.join(LIBDIR, I['lib']), 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    raw = []
    for path, layer, nm in I['pick']:
      x = load(os.path.join(LIBDIR, I['lib'], path)); want = nm + I['oct']; got = f0(x)
      # the file name says which note; the octave is checked by ear (the detector), the name wins inside an octave
      # each library's octave naming is set by hand above (oct); the detector only warns, since mallets and harps fool it with strong overtones
      root = want
      if abs(got - want) > .6: report.append(f"{I['id']}: {os.path.basename(path)} named {want}, detector heard {got:.1f} (kept {want})")
      x = x[onset(x):]; raw.append(dict(path=path, layer=layer, root=int(root), x=x))
    # even the range out: each note's loudest layer is brought to the instrument's middle level (at most 12 db either way),
    # its softer layers moved with it, so a scale doesn't jump where the players or the microphones changed
    lv = lambda x: float(np.sqrt(np.mean(x[:int(.6 * SR)] ** 2))) + 1e-9
    top = {}
    for r in raw: top[r['root']] = max(top.get(r['root'], 0), lv(r['x']))
    med = float(np.median(list(top.values())))
    for r in raw: r['x'] = r['x'] * float(np.clip(med / top[r['root']], 10 ** (-12 / 20), 10 ** (12 / 20)))
    pk = max(np.abs(r['x']).max() for r in raw); g = .89 / pk
    zones = {}
    for r in raw:
      x = r['x'] * g
      if I['loop']:
        ls, le = I['loop']; le = min(le, len(x) / SR - .3); x = bake_loop(x, ls, le, .35); loop = [ls, round(le, 4)]
      else:
        n = int(I['len'] * SR); x = x[:n]; f = min(len(x), int(.5 * SR)); x[-f:] *= np.linspace(1, 0, f) ** 2; loop = None
      name = f"{r['root']}-{r['layer']}.mp3"; mp3(x, os.path.join(d, name))
      z = zones.setdefault(r['root'], {}); z[r['layer']] = name
      if loop: lib_js.setdefault('_loops', {})[I['id'] + '/' + name] = loop
      rows.append([f"sounds/{I['id']}/{name}", I['n'], L['name'], I.get('by') or L['author'], f"https://github.com/{L['repo']}/blob/{commit}/{r['path']}".replace(' ', '%20'),
                   'CC0 1.0 (public domain)', f"sounds/{I['id']}/LICENSE.txt", TODAY, 'trimmed to the attack, faded, levelled with its neighbours, normalised with its instrument, mono mp3' + (', loop crossfade baked in' if loop else '')])
    nl = 1 + max(r['layer'] for r in raw)
    # a soft zone falls back to the nearest layer that exists for that root
    Z = []
    for root in sorted(zones):
      lay = [zones[root].get(i) or zones[root][min(zones[root], key=lambda k: abs(k - i))] for i in range(nl)]
      Z.append([root, lay])
    # soft layers keep their softer sound but only half their loudness gap in db, so a light touch is still heard on a phone
    lr = [np.mean([np.sqrt(np.mean((r['x'][:int(.6 * SR)] * g) ** 2)) for r in raw if r['layer'] == i] or [1]) for i in range(nl)]
    lg = [round(float((lr[-1] / max(1e-6, v)) ** .5), 3) for v in lr]
    mf = [r for r in raw if r['layer'] == nl // 2]; rms = np.mean([np.sqrt(np.mean((r['x'][:int(.6 * SR)] * g) ** 2)) for r in mf])
    lib_js[I['id']] = dict(n=I['n'], rel=I['rel'], gain=round(float(.12 / rms / lg[nl // 2]), 3), lg=lg, loop=bool(I['loop']), z=Z,
                           credit=None, src=L['name'])
    print(I['id'], len(raw), 'files', nl, 'layers', len(Z), 'roots', Z[0][0], '-', Z[-1][0], 'gain', lib_js[I['id']]['gain'])
  loops = lib_js.pop('_loops', {})
  for k, v in lib_js.items(): v['loops'] = {n.split('/', 1)[1]: l for n, l in loops.items() if n.startswith(k + '/')}
  with open(os.path.join(HERE, 'lib.js'), 'w') as f:
    f.write('/* made by sounds/make_sounds.py: the sampled instruments. every file and its source is listed in sounds/MANIFEST.csv */\n')
    f.write('window.crSampleLib=' + json.dumps(lib_js, separators=(',', ':')) + ';\n')
  keep = [r for r in csv.reader(open(os.path.join(HERE, 'MANIFEST.csv')))][1:] if os.path.exists(os.path.join(HERE, 'MANIFEST.csv')) else []
  ids = {I['id'] for I in INST}; keep = [r for r in keep if r[0].split('/')[1] not in ids]
  with open(os.path.join(HERE, 'MANIFEST.csv'), 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['file', 'sound', 'source library', 'author', 'source url', 'licence', 'licence file', 'downloaded', 'changes']); w.writerows(keep + rows)
  print('\n'.join(report) or 'every pitch matched its file name')

if __name__ == '__main__': main()
