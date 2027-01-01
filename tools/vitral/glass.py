# Motor de vidriera: piezas con etiqueta -> plomo, vidrio soplado y grisalla por distancia
import cv2, sys
from scipy import ndimage as ndi
from figs import *
W, H, DY = 200, 430, -22
RNG = np.random.default_rng(11)
# colores de vidrio (sRGB) y su veta
G = dict(ruby=((196,18,34),(232,52,40)), rubyd=((138,8,34),(176,20,44)), amber=((226,112,16),(246,160,40)), amberd=((176,78,12),(206,116,28)), gold=((246,184,40),(255,216,100)), goldl=((255,232,150),(255,240,180)),
  cobalt=((24,62,190),(52,112,226)), blue=((16,40,142),(36,80,196)), blued=((11,26,104),(24,54,150)), azure=((66,136,214),(120,182,236)), green=((16,126,70),(52,164,84)), greend=((8,78,50),(20,110,64)),
  olive=((96,140,40),(150,180,64)), white=((236,232,214),(214,226,232)), whited=((176,190,206),(200,206,214)), murrey=((104,24,84),(146,44,116)), pink=((228,146,146),(236,170,160)), ink=((18,12,10),(18,12,10)))
lin = lambda c: (np.array(c, np.float32)/255)**2.2

def arch(w=W, h=H, x=0, y=0):
    """arco apuntado equilátero"""
    R = w; a = np.linspace(0, math.pi/3, 40); s = y + w*math.sin(math.pi/3)
    right = [(x + R*math.cos(t), s - R*math.sin(t)) for t in a]; left = [(x + w - R*math.cos(t), s - R*math.sin(t)) for t in a[::-1]]
    return Polygon([(x, y+h), (x+w, y+h)] + right + left[1:])

def ring(outer, inner, n):
    """bloques de una cenefa, simétricos respecto al eje"""
    X = outer.exterior; tot = X.length; ap = X.project(Point(W/2, 0)); rg = outer.difference(inner); out = []
    def ray(t):
        p = np.array(X.interpolate((ap+t*tot) % tot).coords[0]); q = np.array(inner.exterior.interpolate(inner.exterior.project(Point(p))).coords[0]); d = (q-p)/(np.hypot(*(q-p))+1e-9); return p-d*2, q+d*.6
    for i in range(n):
        t0, t1 = (i-.5)/n, (i+.5)/n; fan = [ray(t) for t in np.linspace(t0, t1, 7)]
        g = Polygon([f[0] for f in fan] + [f[1] for f in fan[::-1]]).buffer(0).intersection(rg); out.append(g)
    return out

def noise(h, w, sx, sy, seed, octv=3):
    r = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); amp = 1
    for k in range(octv):
        n = r.standard_normal((max(2, int(h/(sy/2**k)))+3, max(2, int(w/(sx/2**k)))+3)).astype(np.float32)
        o += amp*cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC); amp *= .55
    return o/1.3

def build(fig, pal, S, ocu=False):
    """etiquetas, color, relieve y pintura de una lanceta"""
    h, w = int((200 if ocu else H)*S), int(W*S); lab = np.zeros((h, w), np.int32); grp = np.zeros((h, w), np.int32); paint = np.zeros((h, w), np.float32); vol = np.ones((h, w), np.float32); fills = []
    cols = [None]; meta = []
    def fp(img, g, v):
        for p in polys(g): cv2.fillPoly(img, [np.round(np.array(p.exterior.coords)*S*16).astype(np.int32)] + [np.round(np.array(i.coords)*S*16).astype(np.int32) for i in p.interiors], v, cv2.LINE_8, 4)
    def add(g, c, gr, jit=.10):
        for p in polys(g): cols.append((c, jit)); fp(lab, p, len(cols)-1); fp(grp, p, gr)
    def strokes(pts_w, mask, k=1.0):
        t = np.zeros((h, w), np.uint8)
        for pts, ww in pts_w:
            q = spline(pts, 8) if len(pts) > 2 else np.array(pts); cv2.polylines(t, [np.round(q*S*16).astype(np.int32)], False, 255, max(1, int(round(ww*S*k))), cv2.LINE_AA, 4)
        m = mask > 0; paint[m] = np.maximum(paint[m], t[m]/255.)
    def clean(g): m = np.zeros((h, w), np.uint8); fp(m, g, 255); paint[m > 0] = 0
    A0 = Point(100, 100).buffer(99.5, 64) if ocu else arch(); r1, r2 = A0.buffer(-7), A0.buffer(-18.5); r3 = r2
    for p in ring(A0, r1, 31): add(p, 'white', 1, .05)
    dots = np.zeros((h, w), np.uint8); mid = A0.buffer(-4).exterior
    for c in np.linspace(0, 1, 150, endpoint=False): fp(dots, mid.interpolate(c, normalized=True).buffer(1.25), 255)
    add(r1, pal['b1'], 2)
    for i, p in enumerate(ring(r1, r2, 38)):
        add(p, pal['b1'] if i % 2 else pal['b2'], 2); m = np.zeros((h, w), np.uint8); fp(m, p.buffer(-1.5), 255); c = p.centroid
        if i % 2 == 0: strokes([([(c.x+3.1*math.cos(t), c.y+3.1*math.sin(t)) for t in np.linspace(0, 6.3, 12)], .8), ([(c.x-.6, c.y), (c.x+.6, c.y)], 2)], m)
        else: strokes([([(c.x-4, c.y-4), (c.x+4, c.y+4)], .8), ([(c.x-4, c.y+4), (c.x+4, c.y-4)], .8)], m)
    add(r2, 'gold', 3, .05)
    if ocu:
        for i in range(16):
            a0, a1 = (i-.5)*math.pi/8, (i+.5)*math.pi/8; q = lambda a, R=140: (100+R*math.sin(a), 100-R*math.cos(a))
            add(Polygon([(100, 100), q(a0), q(a1)]).intersection(r3), pal['g1'] if i % 2 else pal['g2'], 4, .1)
    # fondo: losanges con florecilla pintada
    qs = []; qw, qh = 39, 58
    for j in range(-1, 18):
        for i in range(-1, 7):
            cx = 100 + (i-2.5+.5)*qw + (qw/2 if j % 2 else 0); cy = 8 + j*qh/2
            q = Polygon([(cx, cy-qh/2), (cx+qw/2, cy), (cx, cy+qh/2), (cx-qw/2, cy)]).intersection(r3)
            for p in polys(q): qs.append((p, cx, cy, j))
    for p, cx, cy, j in ([] if ocu else qs):
        add(p, pal['g1'] if j % 2 else pal['g2'], 4, .11); m = np.zeros((h, w), np.uint8); fp(m, p.buffer(-3), 255)
        if p.area < qw*qh*.49: continue
        st = [([(cx, cy), (cx+5.5*math.sin(a), cy-7.5*math.cos(a))], .75) for a in (0, math.pi/2, math.pi, -math.pi/2)]
        for a in (0, math.pi/2, math.pi, -math.pi/2): st.append(([(cx+1.2*math.sin(a+.8), cy-1.8*math.cos(a+.8)), (cx+4.6*math.sin(a+.42), cy-6*math.cos(a+.42)), (cx+6.6*math.sin(a), cy-9.5*math.cos(a)), (cx+4.6*math.sin(a-.42), cy-6*math.cos(a-.42)), (cx+1.2*math.sin(a-.8), cy-1.8*math.cos(a-.8))], .6))
        strokes(st, m)
    # nimbo: el mismo círculo en las tres
    cx, cy = (100, -500) if ocu else (HEAD[0], HEAD[1]+DY); C = lambda r: Point(cx, cy).buffer(r, 48); rays = lambda n, o=0: [LineString([(cx, cy), (cx+70*math.sin(a), cy-70*math.cos(a))]) for a in np.arange(n)*2*math.pi/n+o]
    clean(C(47)); add(C(47), pal['g2'], 5)
    for i in range(24):
        a0, a1 = i*math.pi/12, (i+1)*math.pi/12; sec = Polygon([(cx, cy), (cx+80*math.sin(a0), cy-80*math.cos(a0)), (cx+80*math.sin(a1), cy-80*math.cos(a1))])
        add(C(47).difference(C(40)).intersection(sec), 'gold' if i % 2 else 'white', 5, .06)
    for i in range(12):
        a0, a1 = (i-.5)*math.pi/6, (i+.5)*math.pi/6; sec = Polygon([(cx, cy), (cx+80*math.sin(a0), cy-80*math.cos(a0)), (cx+80*math.sin(a1), cy-80*math.cos(a1))])
        add(C(40).intersection(sec), pal['n'], 5, .08)
        am = (a0+a1)/2; m = np.zeros((h, w), np.uint8); fp(m, C(38.5), 255); strokes([([(cx, cy), (cx+60*math.sin(am), cy-60*math.cos(am))], .8)], m)
    # suelo: filas de hojas ojivales, la misma ojiva que la ventana
    for k, (yy, c) in enumerate([] if ocu else ((371, pal['f1']), (383, pal['f2']), (395, pal['f3']))):
        n = 5; ww = 161/n
        for i in range(-1, n+1):
            x = 19.5 + (i+.5+(.5 if k % 2 else 0))*ww; g = arch(ww, 60, x-ww/2, yy).intersection(r3)
            if g.is_empty: continue
            clean(g); add(g, c, 6+k, .14); m = np.zeros((h, w), np.uint8); fp(m, g.buffer(-1.5), 255)
            strokes([([(x, yy+34), (x, yy+5)], 1)]+[([(x, yy+y+9), (x+d*.6, yy+y+3), (x+d, yy+y-3+abs(d)*.5)], .7) for y in (10, 17, 24) for d in (-8, 8)], m)
    # figura
    for l in fig():
        g = A.translate(l['g'], 0, DY).intersection(r3.buffer(1)); m = np.zeros((h, w), np.uint8); fp(m, g, 255); mm = m > 0
        if not mm.any(): continue
        if l.get('nolead'): fills.append((m.copy(), 'white')); continue
        paint[mm] = 0; vol[mm] = 1
        for p in cut(g, [A.translate(c, 0, DY) for c in l['cuts']]): add(p, l['c'] if isinstance(l['c'], str) else next(c for y, c in l['c'] if p.centroid.y-DY < y), 20, .07)
        strokes([([(x, y+DY) for x, y in p], ww) for p, ww in l['paint']], cv2.erode(m, None))
        ys, xs = np.where(mm); y0, y1, x0, x1 = max(ys.min()-8, 0), ys.max()+9, max(xs.min()-8, 0), xs.max()+9
        d = cv2.distanceTransform(m[y0:y1, x0:x1], cv2.DIST_L2, 5)/S; hh = cv2.GaussianBlur(np.sqrt(np.clip(d, 0, 16)), (0, 0), 1.6*S)
        gy, gx = np.gradient(hh); sh = 1 + l['vol']*S*1.15*(gx*.55+gy*.85)*1.0
        sub = m[y0:y1, x0:x1] > 0; vol[y0:y1, x0:x1][sub] = np.clip(sh, .42, 1.3)[sub]
        fills = [(np.where(mm, 0, fm), c) for fm, c in fills]
        for f, c in l['fills']: fm = np.zeros((h, w), np.uint8); fp(fm, A.translate(f, 0, DY), 255); fills.append((np.where(mm, fm, 0).astype(np.uint8), c))
    # fuera esquirlas: se funden con la pieza vecina (ningún taller corta vidrios así)
    for _ in range(2):
        cc_id = np.zeros_like(lab); n0 = 0
        gy = (lab[1:, :] != lab[:-1, :]); gx = (lab[:, 1:] != lab[:, :-1]); free = np.ones((h, w), np.uint8); free[1:, :][gy] = 0; free[:, 1:][gx] = 0
        nc, cc, stt, _ = cv2.connectedComponentsWithStats(free, connectivity=4); dist = cv2.distanceTransform(free, cv2.DIST_L2, 5)
        mx = ndi.maximum(dist, cc, np.arange(nc)); bad = (stt[:, 4] < 26*S*S) | (mx < 1.9*S)
        isfig = np.zeros(nc, bool); first = ndi.maximum(grp, cc, np.arange(nc)); isfig = first == 20; isb = first <= 3
        bad = np.where(isfig, (stt[:, 4] < 9*S*S) | (mx < .9*S), np.where(isb, stt[:, 4] < 5*S*S, bad)); bad[0] = True
        bm = bad[cc]; idx = ndi.distance_transform_edt(bm, return_distances=False, return_indices=True)
        lab = lab[idx[0], idx[1]]; grp = grp[idx[0], idx[1]]
    mask = np.zeros((h, w), np.uint8); fp(mask, A0, 255); mask[[0, -1], :] = 0; mask[:, [0, -1]] = 0
    inb = grp <= 1; paint[inb] = np.maximum(paint[inb], dots[inb]/255.*.8)
    return dict(lab=lab, grp=grp, cols=cols, paint=paint, vol=vol, fills=fills, mask=mask, S=S)

def edges(a):
    e = np.ones(a.shape, np.uint8); e[1:, :][a[1:, :] != a[:-1, :]] = 0; e[:, 1:][a[:, 1:] != a[:, :-1]] = 0
    return cv2.distanceTransform(e, cv2.DIST_L2, 5)

def render(b, seed=5):
    """vidrio a contraluz en luz lineal, sin la luz del día (se aplica después)"""
    S, lab, grp = b['S'], b['lab'], b['grp']; h, w = lab.shape; r = np.random.default_rng(seed); n = len(b['cols'])
    c0 = np.zeros((n, 3), np.float32); c1 = np.zeros((n, 3), np.float32); br = np.ones(n, np.float32); tone = r.uniform(0, 1, n).astype(np.float32); ori = r.integers(0, 4, n); off = r.uniform(-1, 1, n).astype(np.float32)
    for i, c in enumerate(b['cols']):
        if c is None: continue
        c0[i], c1[i] = lin(G[c[0]][0]), lin(G[c[0]][1]); br[i] = 1 + r.uniform(-1, 1)*c[1]*2.0
    maps = np.stack([noise(h, w, 60*S/2, 9*S, seed+1), noise(h, w, 9*S, 60*S/2, seed+2), noise(h, w, 26*S, 26*S, seed+3), noise(h, w, 14*S, 40*S, seed+4)])
    fine = noise(h, w, 2.2*S, 2.2*S, seed+9, 2)
    o = ori[lab]; tex = np.take_along_axis(maps, o[None], 0)[0] + off[lab]*.5
    k = np.clip(.5+.42*tex+(tone[lab]-.5)*.5, 0, 1)[..., None]
    col = c0[lab]*(1-k)+c1[lab]*k; col *= (br[lab]*(1+.17*tex+.05*fine))[..., None]
    # burbujas del vidrio soplado
    bub = np.zeros((h, w), np.uint8)
    for _ in range(int(h*w/(S*S)/260)): 
        x, y = r.integers(0, w), r.integers(0, h); cv2.ellipse(bub, (int(x), int(y)), (max(1, int(S*r.uniform(.25, .6))), max(1, int(S*r.uniform(.15, .35)))), 90, 0, 360, int(r.integers(90, 220)), -1, cv2.LINE_AA)
    col *= (1+.5*(cv2.GaussianBlur(bub, (0, 0), S*.12)/255.))[..., None]
    for fm, c in b['fills']: a = (cv2.GaussianBlur(fm, (0, 0), S*.15)/255.)[..., None]; col = col*(1-a)+lin(G[c][0])*a
    dp, dg = cv2.GaussianBlur(edges(lab), (0, 0), S*.16)/S, cv2.GaussianBlur(edges(grp), (0, 0), S*.16)/S
    dm = cv2.distanceTransform(b['mask'], cv2.DIST_L2, 5)/S
    hp = np.where((grp == 20) | (grp <= 3), 1.25, 1.35); lead = np.minimum(dp-hp, dg-1.9); lead = np.minimum(lead, dm-2.2)   # <0 = plomo
    patina = .50+.50*np.clip(lead/6.5, 0, 1)**.6
    col *= patina[..., None]*b['vol'][..., None]
    p = np.clip(b['paint'], 0, 1)[..., None]; col = col*(1-p*.86)+lin((60, 26, 12))*p*.12
    a = np.clip(.5-lead*S/1.6, 0, 1)
    # soldaduras en los cruces
    mn = cv2.erode(lab.astype(np.float32), np.ones((3, 3))); mxx = cv2.dilate(lab.astype(np.float32), np.ones((3, 3))); tri = ((lab != mn) & (lab != mxx) & (mn != mxx)).astype(np.uint8)
    sol = cv2.GaussianBlur(cv2.dilate(tri, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(3.6*S)|1,)*2)).astype(np.float32), (0, 0), S*.35); a = np.maximum(a, np.clip((sol-.35)*3, 0, 1)*(b['mask'] > 0))
    prof = np.clip(-lead/1.6, 0, 1); gy, gx = np.gradient(cv2.GaussianBlur(prof+sol*.5, (0, 0), S*.25)); rel = np.clip((-gx*.5-gy*.9)*S*1.6, -1, 1)
    return dict(col=np.clip(col, 0, 4).astype(np.float32), lead=a.astype(np.float32), rel=rel.astype(np.float32), mask=(b['mask']/255.).astype(np.float32))

def expose(r, light=1.45, amb=(.0075, .0075, .010), bloom=1.0):
    S = r['col'].shape[1]/W; a = r['lead'][..., None]; c = r['col']*light*(1-a)
    c = c + a*np.array(amb, np.float32)*(1+1.6*np.clip(r['rel'], 0, 1)[..., None]+.25*r['rel'][..., None])
    if bloom:
        g = cv2.GaussianBlur(c, (0, 0), 1.2*S)*.06 + cv2.GaussianBlur(c, (0, 0), 8*S)*.05; c = c*.95+g*bloom
    return c
def tone(c): return (np.clip(1-np.exp(-1.25*c), 0, 1)**(1/2.2)*255).astype(np.uint8)
BLUE = dict(g1='blued', g2='blue', b1='ruby', b2='cobalt', n='ruby', f1='greend', f2='green', f3='olive')
RED = dict(g1='ruby', g2='rubyd', b1='cobalt', b2='ruby', n='cobalt', f1='murrey', f2='blue', f3='cobalt')
FIRE = dict(g1='blued', g2='blue', b1='ruby', b2='cobalt', n='azure', f1='rubyd', f2='ruby', f3='amber')
def sun():
    out = []; c = (100, 100-DY)
    for i in list(range(1, 16, 2))+list(range(0, 16, 2)):  # rayos rectos, largos y cortos
        t = i*math.pi/8; p = lambda r, a: (c[0]+r*math.sin(a), c[1]-r*math.cos(a)); big = i % 2 == 0; R, hw = (74, .40) if big else (64, .30)
        out.append(L(Polygon([p(30, t-hw), p(R, t), p(30, t+hw)]), 'gold' if big else 'amber', paint=[([p(38, t), p(R-14, t)], 1.3)], vol=.4))
    out.append(L(Point(*c).buffer(33), 'gold', cuts=[], paint=[([(c[0]+r*math.cos(t), c[1]+r*math.sin(t)) for t in np.linspace(0, 6.3, 24)], 1.4) for r in (13, 24)]+[([(c[0]+14.5*math.cos(t), c[1]+14.5*math.sin(t)), (c[0]+22.5*math.cos(t), c[1]+22.5*math.sin(t))], 1.1) for t in np.arange(16)*math.pi/8], vol=1.4)); return out
def moon():
    c = (100, 100-DY); g = Point(96, c[1]).buffer(50, 48).difference(Point(120, c[1]-8).buffer(42, 48)); arc = [(96-38*math.sin(t), c[1]+38*math.cos(t)) for t in np.linspace(-.3, 3.0, 16)]
    out = [L(g, 'white', cuts=[LineString([(100, c[1]), (100+80*math.cos(t), c[1]+80*math.sin(t))]) for t in (1.9, 2.6, 3.3, 4.0)], paint=[(arc, 1.3)], vol=1.4)]
    star = lambda x, y, r: Polygon([(x+(r if k % 2 == 0 else r*.42)*math.sin(k*math.pi/5), y-(r if k % 2 == 0 else r*.42)*math.cos(k*math.pi/5)) for k in range(10)])
    return out + [L(star(122, c[1]-4, 19), 'gold', vol=.8)]
SUN = dict(g1='blue', g2='cobalt', b1='ruby', b2='cobalt'); MOON = dict(g1='blued', g2='blue', b1='ruby', b2='cobalt')
GREEN = dict(g1='greend', g2='green', b1='ruby', b2='cobalt', n='ruby', f1='blued', f2='blue', f3='azure')
SET = [(unicorn, BLUE), (dragon, RED), (phoenix, FIRE), (griffin, GREEN)]
if __name__ == '__main__':
    S = float(sys.argv[1]) if len(sys.argv) > 1 else 5
    out = []
    for i, (f, p) in enumerate([(sun, SUN), (moon, MOON)]): r = render(build(f, p | dict(n='ruby', f1='ruby', f2='ruby', f3='ruby'), S, True), 90+i*20); np.savez(f'o{i}.npz', **r); cv2.imwrite(f'o{i}.png', tone(expose(r))[..., ::-1])
    for i, (f, p) in enumerate(SET): r = render(build(f, p, S), 5+i*20); np.savez(f'w{i}.npz', **r); out.append(tone(expose(r))*(r['mask'][..., None] > .5))
    cv2.imwrite('win.png', np.hstack(out)[..., ::-1])
