# Geometría común: todas las criaturas salen de las mismas tres formas (miembro, pluma/hoja y perfil)
import numpy as np, math
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box
from shapely.ops import unary_union, split
from shapely import affinity as A

def spline(p, n=14, closed=False):
    p = np.array(p, float)
    if closed: q = np.vstack([p[-1], p, p[0], p[1]])
    else: q = np.vstack([2*p[0]-p[1], p, 2*p[-1]-p[-2]])
    out = []
    for i in range(1, len(q)-2):
        a, b, c, d = q[i-1], q[i], q[i+1], q[i+2]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    if not closed: out.append(q[-2])
    return np.array(out)

def limb(p, n=10):
    s = spline(p, n); s[:, 2] = np.maximum(s[:, 2], .3)
    parts = []
    for a, b in zip(s[:-1], s[1:]):
        parts.append(unary_union([Point(a[0], a[1]).buffer(a[2], 24), Point(b[0], b[1]).buffer(b[2], 24)]).convex_hull)
    return unary_union(parts)

def shape(p, n=10): return Polygon(spline(p, n, True)).buffer(0)
def smooth(g, r): return g.buffer(r).buffer(-2*r).buffer(r)
def line(p, n=12): return LineString(spline(p, n)) if len(p) > 2 else LineString(p)

def leaf(root, ang, L, w, bend=0, tip=.55, base=.35):
    """pluma u hoja: ang en grados desde la vertical (+ a la derecha), bend = curva hacia arriba"""
    a = math.radians(ang); d = np.array([math.sin(a), -math.cos(a)]); nrm = np.array([d[1], -d[0]])
    def at(t): return np.array(root) + d*L*t + nrm*bend*L*(t*t)
    prof = [(0, base), (.22, .7), (.5, 1), (.72, .94), (.88, .6), (1, tip*.16)]
    g = limb([(*at(t), w*k) for t, k in prof], 8)
    rach = [tuple(at(t)) for t in np.linspace(.04, 1.0, 9)]
    return g, rach, at, nrm

def cut(g, lines):
    pcs = [g]
    for l in lines:
        nxt = []
        for p in pcs:
            try: nxt += [x for x in split(p, l).geoms if x.area > .05]
            except Exception: nxt.append(p)
        pcs = nxt
    return pcs

def polys(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [x for x in getattr(g, 'geoms', []) if x.geom_type == 'Polygon']
