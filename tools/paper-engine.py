#!/usr/bin/env python3
"""bring the full paper synth's engine and its sounds into the suite. usage: python3 tools/paper-engine.py <path to the paper repo>, then npm run offline.
   writes paper/engine/paper.wasm, params.gen.mjs and presets.gen.mjs. never edit those by hand. nothing in the paper repo is changed."""
import glob, json, os, re, shutil, sys
src, out = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'paper', 'engine')
# two names that read as a style of music or a person. the sounds are the same.
NAMES = {'acid etch': 'etched plate', 'reese steel': 'twin steel'}
KIND = ['pad', 'keys', 'texture', 'lead', 'bass']; PACKS = ['first', 'loom', 'kiln', 'lathe']
version = json.load(open(src + '/web/package.json'))['version']
ps = [(m[0], float(m[1]), float(m[2]), float(m[3])) for m in re.findall(r"\{ key: '(\w+)', min: (\S+), max: (\S+), def: (\S+) \}", open(src + '/web/src/audio/params.gen.ts').read())]
num = lambda v: int(v) if float(v).is_integer() else v
defs = {k: d for k, _, _, d in ps}
sounds = [json.load(open(f)) for f in sorted(glob.glob(src + '/presets/*.json'))]
assert all(not s.get('sample') and s['category'] in KIND for s in sounds)
sounds.sort(key=lambda s: (KIND.index(s['category']), PACKS.index(s['pack']), s['name']))
rows = []
for s in sounds:
    n = s['name'].rstrip('.'); p = {k: num(v) for k, v in s['params'].items() if v != defs[k]}
    rows.append(json.dumps({'name': NAMES.get(n, n), 'kind': s['category'], 'octave': s['octave'], 'params': p}, separators=(',', ':')))
assert len({json.loads(r)['name'] for r in rows}) == len(rows)
head = '// written by tools/paper-engine.py from the full paper synth. do not edit by hand.\n'
open(out + '/params.gen.mjs', 'w').write(head + 'export const PARAMS = [\n' + ''.join(f"  ['{k}', {num(a)}, {num(b)}, {num(d)}],\n" for k, a, b, d in ps) + '];\n')
open(out + '/presets.gen.mjs', 'w').write(head + f"export const VERSION = '{version}';\n" + '// only what differs from the engine\'s own starting values is written down.\nexport const SOUNDS = [\n' + ',\n'.join(rows) + '\n];\n')
shutil.copyfile(src + '/web/src/audio/engine.wasm', out + '/paper.wasm'); os.chmod(out + '/paper.wasm', 0o644)
print(len(ps), 'settings,', len(rows), 'sounds,', os.path.getsize(out + '/paper.wasm'), 'bytes of engine', version)
