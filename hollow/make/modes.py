# works out how twelve objects that do not exist would ring. run: python3 hollow/make/modes.py  (needs numpy and scipy). writes hollow/engine/objects.mjs.
# each object is a thin sheet drawn by a formula and cut into triangles. stretching is a spring along every edge, bending a hinge across every edge; the free, unheld
# shapes it vibrates in are the eigenvectors of stiffness against mass. textbook thin-shell mechanics, written for this; no mesh2faust, vega or other library code.
# coarse on purpose (a few hundred corners): right for character, not a measurement of a real casting.
import numpy as np, base64, json, os
from scipy.linalg import eigh
TAU = 2 * np.pi; MODES = 40
class Mesh:
    def __init__(s): s.p = []; s.t = []; s.lines = []
    def grid(s, f, nu, nv, wrapu=False, wrapv=False, lu=1, lv=1, skip=None):
        base = len(s.p); idx = lambda i, j: base + (i % nu) * nv + (j % nv)
        for i in range(nu):
            for j in range(nv): s.p.append(f(i / (nu if wrapu else nu - 1), j / (nv if wrapv else nv - 1)))
        for i in range(nu if wrapu else nu - 1):
            for j in range(nv if wrapv else nv - 1):
                if skip and skip(i, j): continue
                a, b, c, d = idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)
                s.t += [(a, b, c), (a, c, d)] if (i + j) % 2 else [(a, b, d), (b, c, d)]
        for i in range(0, nu, lu): s.lines.append([idx(i, j) for j in range(nv + (1 if wrapv else 0))])
        for j in range(0, nv, lv): s.lines.append([idx(i, j) for i in range(nu + (1 if wrapu else 0))])
        if not wrapu and (nu - 1) % lu: s.lines.append([idx(nu - 1, j) for j in range(nv + (1 if wrapv else 0))])
        if not wrapv and (nv - 1) % lv: s.lines.append([idx(i, nv - 1) for i in range(nu + (1 if wrapu else 0))])
    def weld(s, tol):
        p = np.array(s.p, float); m = np.arange(len(p))
        for i in range(len(p)):
            d = np.linalg.norm(p[:i] - p[i], axis=1)
            if i and d.min() < tol: m[i] = m[int(d.argmin())]
        used = sorted({m[v] for t in s.t for v in t}); new = {o: k for k, o in enumerate(used)}
        s.p = p[used]; s.t = [tuple(new[m[v]] for v in t) for t in s.t]; s.t = [t for t in s.t if len(set(t)) == 3]
        L = []
        for l in s.lines:
            run = []
            for v in l:
                k = new.get(m[v])
                if k is None:
                    if len(run) > 1: L.append(run)
                    run = []
                elif not run or run[-1] != k: run.append(k)
            if len(run) > 1: L.append(run)
        s.lines = L; return s
def frame(curve, n, closed):
    t = np.linspace(0, 1, n, endpoint=not closed); c = np.array([curve(x) for x in t]); T = np.gradient(c, axis=0)
    if closed: T = (np.roll(c, -1, 0) - np.roll(c, 1, 0))
    T /= np.linalg.norm(T, axis=1)[:, None]; N = np.zeros_like(T); a = np.cross(T[0], [0.3, 0.2, 1]); N[0] = a / np.linalg.norm(a)
    for i in range(1, n): a = N[i - 1] - T[i] * (N[i - 1] @ T[i]); N[i] = a / np.linalg.norm(a)
    B = np.cross(T, N)
    if closed: # spread the leftover twist so the tube meets itself
        a = N[-1] - T[0] * (N[-1] @ T[0]); ang = np.arctan2(np.cross(a, N[0]) @ T[0], a @ N[0])
        for i in range(n): k = ang * i / n; N[i], B[i] = N[i] * np.cos(k) + B[i] * np.sin(k), B[i] * np.cos(k) - N[i] * np.sin(k)
    return c, N, B
def tube(curve, rad, nu, nv, closed, **k):
    c, N, B = frame(curve, nu, closed); m = Mesh(); q = nu if closed else nu - 1
    def f(u, v): i = int(round(u * q)) % nu; r = rad(u, v); return c[i] + r * (N[i] * np.cos(TAU * v) + B[i] * np.sin(TAU * v))
    m.grid(f, nu, nv, closed, True, **k); return m
def O(name, base, thick, mesh, view, words): return dict(name=name, base=base, thick=thick, mesh=mesh.weld(1e-4), view=view, words=words)
def bowl():
    m = Mesh()
    def f(u, v): r = 0.16 + 0.84 * u; a = TAU * v; rib = 1 + 0.07 * u * np.cos(9 * a); return [r * np.cos(a) * 1.15 * rib + 0.18 * u * u, r * np.sin(a) * 0.9 * rib, 0.85 * u ** 2.3 + 0.10 * u * np.cos(a + 0.6)]
    m.grid(f, 9, 36, wrapv=True, lu=2, lv=2); return m
def fork():
    m = Mesh(); m.grid(lambda u, v: [-1 + 2 * u, -0.6 + 1.2 * v, 0.05 * np.sin(3 * u)], 17, 9, lu=2, lv=2)
    for y in (-0.15, 0.15): m.grid(lambda u, v, y=y: [-0.0 + 0.125 * v, y, 0.05 * np.sin(3 * (0.5 + 0.0625 * v)) + 1.7 * u * (1 if y < 0 else 0.86)], 17, 2)
    return m
def shell(): 
    c = lambda t: [(0.12 + 0.9 * t ** 1.6) * np.cos(TAU * 2.1 * t), (0.12 + 0.9 * t ** 1.6) * np.sin(TAU * 2.1 * t), 0.75 * (1 - t) ** 1.1]
    return tube(c, lambda u, v: 0.045 + 0.36 * u ** 1.9 * (1 + 0.08 * np.cos(5 * TAU * v)), 42, 9, False, lu=2, lv=3)
def cymbal():
    m = Mesh()
    def f(u, v): a = TAU * (0.02 + 0.93 * v); r = 0.12 + 0.95 * u * (1 + 0.10 * np.sin(3 * a)); return [r * np.cos(a), r * np.sin(a), 0.22 * np.exp(-9 * u) + 0.12 * u ** 2 * np.sin(5 * a) + 0.30 * u * (v - 0.5) ** 3 * 4]
    m.grid(f, 10, 38, lu=2, lv=3); return m
def knot():
    c = lambda t: [0.42 * (np.sin(TAU * t) + 2 * np.sin(2 * TAU * t)) * 0.8, 0.42 * (np.cos(TAU * t) - 2 * np.cos(2 * TAU * t)) * 0.8, -0.42 * np.sin(3 * TAU * t)]
    return tube(c, lambda u, v: 0.16 + 0.05 * np.cos(2 * TAU * u), 60, 7, True, lu=2, lv=2)
def leaf():
    m = Mesh()
    def f(u, v): w = 0.62 * np.sin(np.pi * (0.04 + 0.92 * u) ** 0.8) ** 0.9 * (1 + 0.06 * np.sin(22 * u)); y = (v - 0.5) * 2; return [-1.25 + 2.5 * u, w * y, 0.35 * abs(y) * w + 0.35 * (u - 0.4) ** 2 - 0.10 * np.cos(10 * u) * abs(y)]
    m.grid(f, 27, 13, lu=2, lv=3); return m
def ribbon():
    m = Mesh(); n = 48; nv = 7; base = []
    for i in range(n):
        a = TAU * i / n
        for j in range(nv): w = 0.36 * (j / (nv - 1) - 0.5) * 2; m.p.append([(1 + w * np.cos(a / 2)) * np.cos(a), (1 + w * np.cos(a / 2)) * np.sin(a) * 0.85, w * np.sin(a / 2) + 0.16 * np.sin(2 * a)])
    k = lambda i, j: (i * nv + j) if i < n else (nv - 1 - j)
    for i in range(n):
        for j in range(nv - 1): a, b, c, d = k(i, j), k(i + 1, j), k(i + 1, j + 1), k(i, j + 1); m.t += [(a, b, c), (a, c, d)] if (i + j) % 2 else [(a, b, d), (b, c, d)]
    m.lines = [[k(i, j) for j in range(nv)] for i in range(0, n, 2)] + [[k(i, j) for i in range(n + 1)] for j in range(0, nv)]; return m
def horn():
    c = lambda t: [1.5 * t - 0.9 + 0.0, 0.55 * np.sin(2.4 * t) - 0.3, 0.35 * np.cos(3.5 * t)]
    return tube(c, lambda u, v: (0.07 + 0.72 * u ** 3.2) * (1 + 0.16 * u ** 2 * np.cos(4 * TAU * v)), 30, 12, False, lu=2, lv=2)
def pleat():
    m = Mesh()
    def f(u, v): z = 0.22 * abs(((u * 7 + 0.25 * np.sin(6 * v)) % 1) - 0.5) * 2; return [(-1 + 2 * u) * (0.55 + 0.45 * v), -0.75 + 1.5 * v, z + 0.35 * (v - 0.5) ** 2 + 0.12 * u]
    m.grid(f, 29, 12, lu=2, lv=2); return m
def holed():
    m = Mesh()
    def f(u, v): a, b = TAU * u, TAU * v; r = 0.36 * (1 + 0.30 * np.cos(a + 0.8) + 0.10 * np.sin(3 * a)); R = 0.74 + 0.10 * np.cos(2 * a); return [(R + r * np.cos(b)) * np.cos(a) * 1.15, (R + r * np.cos(b)) * np.sin(a) * 0.9, r * np.sin(b) * 1.2]
    m.grid(f, 30, 12, True, True, lu=2, lv=2); return m
def comb():
    m = Mesh(); m.grid(lambda u, v: [-1.2 + 2.4 * u, 0.28 * v - 0.5, 0.16 * np.sin(np.pi * u)], 25, 3, lu=2)
    for k in range(9): L = 1.25 * (0.35 + 0.65 * abs(np.sin(1.1 + k * 0.72))); x = -1.2 + 2.4 * (3 * k) / 24; m.grid(lambda u, v, L=L, k=k: [-1.2 + 0.1 * (min(3 * k, 23) + v), -0.22 + L * u, 0.16 * np.sin(np.pi * (min(3 * k, 23) + v) / 24) * (1 - u) + 0.3 * u * u], 9, 2)
    return m
def lantern():
    m = Mesh()
    def f(u, v): a = TAU * v + 0.9 * (u - 0.5); r = 0.45 + 0.45 * np.sin(np.pi * u) ** 1.1 + 0.05 * np.cos(2 * TAU * v); return [r * np.cos(a), r * np.sin(a) * 0.9, -1 + 2 * u]
    m.grid(f, 15, 24, wrapv=True, lu=2, skip=lambda i, j: 2 <= i < 12 and j % 3 == 1); return m
ALL = [O('ribbed bowl', 148, .030, bowl(), (62, 12), 'a lopsided bowl with nine ribs'), O('fork on a plate', 176, .045, fork(), (64, 28), 'a tuning fork grown out of a steel plate'), O('spiral shell', 226, .030, shell(), (48, 20), 'a horn wound twice round itself'), O('torn cymbal', 92, .016, cymbal(), (58, 200), 'a wavy disc with one rip to the middle'),
       O('hollow knot', 262, .040, knot(), (18, 0), 'a pipe tied in a knot with no ends'), O('leaf gong', 84, .020, leaf(), (52, 24), 'a folded leaf as long as an arm'), O('one sided ribbon', 118, .024, ribbon(), (52, 30), 'a strip with a half twist, so it has one side'), O('square horn', 196, .026, horn(), (30, 14), 'a bell whose mouth is almost square'),
       O('pleated sheet', 134, .018, pleat(), (56, 18), 'sheet metal folded like paper'), O('stone with a hole', 310, .060, holed(), (50, 10), 'a hollow pebble you could wear'), O('uneven comb', 158, .050, comb(), (55, 16), 'nine teeth, no two the same length'), O('slatted lantern', 104, .022, lantern(), (68, 12), 'twisted slats between two rings')]
def solve(o):
    m = o['mesh']; P = np.array(m.p); P = P - P.mean(0); P /= np.abs(P).max(); T = np.array(m.t); n = len(P); K = np.zeros((3 * n, 3 * n)); M = np.zeros(n); h = o['thick']
    N = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); A = np.linalg.norm(N, axis=1) / 2; N /= (2 * A + 1e-15)[:, None]; edges = {}
    for k, t in enumerate(T):
        for v in t: M[v] += A[k] / 3 * h
        for a, b, c in ((t[0], t[1], t[2]), (t[1], t[2], t[0]), (t[2], t[0], t[1])): edges.setdefault((min(a, b), max(a, b)), []).append((k, c))
    def add(vs, g, w): ix = np.concatenate([[3 * v, 3 * v + 1, 3 * v + 2] for v in vs]); K[np.ix_(ix, ix)] += w * np.outer(g, g)
    nu = 0.3; eid = {e: i for i, e in enumerate(edges)}; C = np.array([[1, nu, 0], [nu, 1, 0], [0, 0, 2 * (1 - nu)]]) * h ** 3 / 12
    for (a, b), f in edges.items(): d = P[b] - P[a]; L = np.linalg.norm(d); d /= L; add((a, b), np.concatenate([-d, d]), h * sum(A[k] for k, _ in f) / 3 / L ** 2 * 1.15)
    # bending: each triangle has one curvature, both ways and the twist, read from how far it leans from the middle of each of its edges. every edge may turn on its own
    # (the morley plate element); those turns carry no weight, so they are solved away and only the corners are left.
    ne = len(edges); G = np.zeros((3 * n + ne, 3 * n + ne))
    for k, t in enumerate(T):
        x = P[t[1]] - P[t[0]]; x /= np.linalg.norm(x); y = np.cross(N[k], x); ix = np.concatenate([[3 * v, 3 * v + 1, 3 * v + 2] for v in t] + [[3 * n + eid[(min(t[i], t[(i + 1) % 3]), max(t[i], t[(i + 1) % 3]))] for i in range(3)]]); B = np.zeros((3, 12))
        for i in range(3):
            a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; e = P[b] - P[a]; L = np.linalg.norm(e); d = e / L; pp = np.cross(N[k], d); u = (P[c] - P[a]) @ d / L; gc = N[k] / (2 * A[k] / L); row = np.zeros(12)
            row[3 * i:3 * i + 3] = -(1 - u) * gc; j = (i + 1) % 3; row[3 * j:3 * j + 3] = -u * gc; j = (i + 2) % 3; row[3 * j:3 * j + 3] = gc; f = edges[(min(a, b), max(a, b))]; flip = 1
            if f[0][0] != k: flip = -1 # the two triangles lean away from the same edge in opposite senses
            row[9 + i] = -flip; tx, ty = pp @ x, pp @ y; B += np.outer([tx * tx, ty * ty, tx * ty], row) * L / A[k]
        G[np.ix_(ix, ix)] += A[k] * B.T @ C @ B
    X, Y = G[:3 * n, 3 * n:], G[3 * n:, 3 * n:]; K += G[:3 * n, :3 * n] - X @ np.linalg.solve(Y + 1e-12 * np.trace(Y) / ne * np.eye(ne), X.T)
    Mi = np.repeat(M, 3); w, V = eigh(K, np.diag(Mi), subset_by_index=[0, MODES + 11]); keep = [i for i in range(len(w)) if w[i] > max(1e-7, w[6] * 0.2 if w[6] > 0 else 0) and i >= 6][:MODES]; w, V = np.sqrt(w[keep]), V[:, keep]
    vn = np.zeros((n, 3)); ref = {}
    for k, t in enumerate(T):
        for v in t: nn = N[k] * A[k]; vn[v] += nn if vn[v] @ nn >= 0 else -nn
    vn /= np.linalg.norm(vn, axis=1)[:, None] + 1e-15; area = M / h
    F = np.einsum('vcm,vc->vm', V.reshape(n, 3, -1), vn); 
    ears = np.array([[-1.6, -1.2, 1.5], [1.6, -1.2, 1.5]]); out = np.array([(area[:, None] * F / np.linalg.norm(P - e, axis=1)[:, None] * (1 + 0.5 * (P @ e / np.linalg.norm(e))[:, None])).sum(0) for e in ears]); leak = np.sqrt((area[:, None] * F ** 2).sum(0) / area.sum()) * area.sum(); out = out + 0.22 * leak * np.array([[1], [1]]) * np.where(np.arange(len(w)) % 2, [[1], [-1]], [[1], [1]])
    out *= (w / w[0]) ** 0.5; peak = np.abs(F).max(0); ratio = w / w[0]; g = out * peak; g /= np.abs(g).max(); q = np.round(F / peak * 127).astype(np.int8)
    az, el = np.radians(o['view'][1]), np.radians(o['view'][0]); R1 = np.array([[np.cos(az), -np.sin(az), 0], [np.sin(az), np.cos(az), 0], [0, 0, 1]]); R2 = np.array([[1, 0, 0], [0, np.cos(el), np.sin(el)], [0, -np.sin(el), np.cos(el)]]); Q = (R2 @ R1 @ P.T).T; nq = (R2 @ R1 @ vn.T).T; lo, hi = Q[:, :2].min(0), Q[:, :2].max(0); c, sc = (lo + hi) / 2, (hi - lo).max() / 2; Q = np.column_stack([(Q[:, 0] - c[0]) / sc, -(Q[:, 1] - c[1]) / sc, Q[:, 2] / sc])
    # eight places to strike: far apart, and different in what they wake.
    wake = np.abs(F * np.abs(out).max(0)); wake /= wake.sum(1)[:, None] + 1e-12; loud = np.abs(F * np.abs(out).max(0)).sum(1); ok = np.where(loud > np.quantile(loud, 0.35))[0]; pts = [int(ok[np.argmax(loud[ok])])]
    while len(pts) < 8: d = np.min([np.abs(wake[ok] - wake[p]).sum(1) + 0.5 * np.linalg.norm(P[ok] - P[p], axis=1) for p in pts], axis=0); pts.append(int(ok[np.argmax(d)]))
    b = lambda a: base64.b64encode(a.tobytes()).decode(); print(f"{o['name']:20s} corners {n} ratios {np.round(ratio[:8], 2)} ... {ratio[-1]:.1f}")
    return dict(name=o['name'], words=o['words'], base=o['base'], n=n, ratio=[round(float(x), 4) for x in ratio], left=[round(float(x), 4) for x in g[0]], right=[round(float(x), 4) for x in g[1]], points=pts, wide=round(float((hi - lo)[0] / sc / 2), 3), tall=round(float((hi - lo)[1] / sc / 2), 3), xyz=b(np.round(Q * 9000).astype('<i2')), lift=b(np.round(nq[:, :2] * np.array([1, -1]) * 127).astype(np.int8)), shape=b(q), lines=m.lines)
def check(n=21): # a flat free square plate has known answers
    m = Mesh(); m.grid(lambda u, v: [-1 + 2 * u, -1 + 2 * v, 0], n, n); return solve(O('flat square', 100, .02, m, (50, 10), ''))['ratio'][:6]
if __name__ == '__main__':
    R = [solve(o) for o in ALL]; here = os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(here, '..', 'engine', 'objects.mjs'), 'w') as f: f.write('// made by hollow/make/modes.py from formulas. how twelve objects that do not exist would ring. do not edit by hand.\nexport const MODES = %d;\nexport const RAW = [\n%s\n];\n' % (MODES, ',\n'.join(json.dumps(r, separators=(',', ':')) for r in R)))
