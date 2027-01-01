from geo import *
# Cada figura: capas de atrás a delante -> dict(g, c=color, cuts=[...], paint=[(puntos, grosor)], vol=relieve)
def L(g, c, cuts=(), paint=(), vol=1.0, fills=()): return dict(g=g, c=c, cuts=list(cuts), paint=list(paint), vol=vol, fills=list(fills))

def hatch_along(pts, a, b, n, side, ln, w=.8, curve=.3):
    """pinceladas cortas y regulares a un lado de una línea: la misma textura en pelo, pluma y escama"""
    s = spline(pts, 20); out = []
    for t in np.linspace(a, b, n):
        i = int(t*(len(s)-2)); p = s[i][:2]; d = s[i+1][:2]-p; d = d/(np.hypot(*d)+1e-9); m = np.array([-d[1], d[0]])*side
        out.append(([tuple(p), tuple(p+m*ln*.5+d*ln*curve*.3), tuple(p+m*ln+d*ln*curve)], w))
    return out

def feather(root, ang, Ln, w, c, bend=0, **k):
    g, r, at, nrm = leaf(root, ang, Ln, w, bend, **k)
    a = math.radians(ang); d = np.array([math.sin(a), -math.cos(a)])
    p = [(r, 1.3)]
    for t in np.linspace(.34, .92, 6):
        for s in (-1, 1):
            q = at(t); p.append(([tuple(q), tuple(q + nrm*s*w*.55 + d*w*.55), tuple(q + nrm*s*w*.92 + d*w*1.25)], .65))
    return L(g, c, paint=p, vol=.8)

def mirror(layers, cx):
    out = []
    for l in layers:
        m = dict(l); m['g'] = A.scale(l['g'], -1, 1, origin=(cx, 0))
        m['cuts'] = [A.scale(x, -1, 1, origin=(cx, 0)) for x in l['cuts']]
        m['paint'] = [([(2*cx-x, y) for x, y in p], w) for p, w in l['paint']]
        m['fills'] = [(A.scale(f, -1, 1, origin=(cx, 0)), k) for f, k in l['fills']]
        out.append(m)
    return out

def local(pts, o, rot=0, s=1, flip=False):
    r = math.radians(rot); out = []
    for x, y in pts:
        x, y = x*s, y*s; X = x*math.cos(r)-y*math.sin(r); Y = x*math.sin(r)+y*math.cos(r)
        out.append((o[0]+(-X if flip else X), o[1]+Y))
    return out

def eye(c, s=1):
    x, y = c
    return [(Point(x, y).buffer(3.1*s), 'white'), (Point(x+.3*s, y).buffer(1.75*s), 'ink')]

HEAD = (100, 150)   # centro del nimbo: el mismo en las tres
FAN = [(9, 92), (24, 113), (38, 103), (54, 82), (73, 70), (93, 65), (113, 62)]  # el mismo abanico de ala para fénix y dragón

# ---------------------------------------------------------------- FÉNIX (mira a la izquierda)
def phoenix():
    out = []
    # cola
    tails = [(-38, 104, 'ruby'), (38, 104, 'ruby'), (-20, 120, 'amber'), (20, 120, 'amber'), (0, 128, 'gold')]
    for a, ln, c in tails:
        r = (100+a*.16, 292); g, ra, at, nrm = leaf(r, 180-a*.62, ln, 10.5, bend=(-.10 if a > 0 else .10 if a < 0 else 0), tip=1.0, base=.4)
        f = feather(r, 180-a*.62, ln, 10.5, c, bend=(-.10 if a > 0 else .10 if a < 0 else 0), tip=1.0, base=.4)
        e = at(.86); out.append(f)
        out.append(L(Point(*e).buffer(7.2), 'cobalt', vol=.5, fills=[(Point(*e).buffer(3), 'gold')]))
    # alas
    def wing():
        w = []; root = (114, 236)
        for (a, ln), c in reversed(list(zip(FAN, ['ruby', 'ruby', 'ruby', 'rubyd', 'rubyd', 'rubyd', 'rubyd']))): w.append(feather(root, a, ln, 11, c, bend=.10))
        for (a, ln) in reversed(FAN[:6]): w.append(feather(root, a+7, ln*.66, 9.5, 'amber', bend=.10))
        for (a, ln) in reversed(FAN[:5]): w.append(feather(root, a+13, ln*.38, 9, 'gold', bend=.06))
        return w
    wr = wing(); out += mirror(wr, 100) + wr
    # cuerpo y cuello, una sola forma
    bp = [(100, 308, 6), (100, 290, 15), (99, 264, 21), (102, 238, 18), (110, 214, 11), (111, 192, 8.2), (105, 173, 7.6), (98, 160, 9)]
    body = smooth(limb(bp), 3)
    cuts = [line([(60, y+8), (100, y-5), (140, y+8)]) for y in (288, 262, 236, 208, 182)]
    out.append(L(body, [(218, 'amber'), (252, 'ruby'), (999, 'rubyd')], cuts, scales(70, 176, 140, 312, 8), vol=1.5))
    for a, ln in ((84, 32), (54, 40), (24, 42)):
        g, r, at, n = leaf((102, 150), a, ln, 5.2, -.14)
        out.append(L(g, 'gold', paint=[(r, .9)], vol=.5)); out.append(L(Point(*at(.98)).buffer(5), 'ruby', vol=.5))
    out.append(L(shape([(91, 147), (81, 147), (72, 152), (68, 161), (70, 166), (76, 160), (90, 160)]), 'gold', paint=[([(91, 155), (82, 155), (74, 158)], 1.1)], vol=.6))
    hd = shape([(104, 140), (95, 141), (88, 147), (87, 157), (93, 164), (103, 168), (111, 163), (113, 153), (111, 145)])
    out.append(L(hd, 'amber', vol=1, fills=[(Point(96, 151.5).buffer(3), 'goldl'), (Point(95.8, 151.5).buffer(1.7), 'ink')],
        paint=[([(88, 147.5), (95, 146.5), (103, 150)], 1.6), ([(96, 163), (102, 158), (105, 152)], .9), ([(100, 166), (106, 160), (109, 153)], .9)]))
    return out

# ---------------------------------------------------------------- DRAGÓN (mira a la izquierda)
def dragon():
    out = []
    def wing():
        root = np.array((114, 236)); w = []; tips = []
        for a, ln in FAN:
            g, r, at, n = leaf(root, a, ln*1.02, 3, bend=.10); tips.append((at, r))
        for k in range(len(FAN)-1, 0, -1):
            (a1, r1), (a0, r0) = tips[k], tips[k-1]
            t1, t0 = a1(1), a0(1); mid = (t1+t0)/2*.84 + root*.16
            edge = spline([tuple(t0), tuple(mid), tuple(t1)], 10)
            g = Polygon([tuple(root)] + r0 + [tuple(x) for x in edge] + r1[::-1]).buffer(.6)
            pp = []
            for f in (.55, .74, .92):
                u, v = a0(f), a1(f); m = (u+v)/2*(.97)+root*.03; pp.append(([tuple(u), tuple(m), tuple(v)], .7))
            w.append(L(g, 'gold' if k % 2 else 'amber', cuts=[line([tuple(a0(.5)), tuple((a0(.5)+a1(.5))/2*.95+root*.05), tuple(a1(.5))])], paint=pp, vol=.5))
        for (at, r), (a, ln) in zip(tips, FAN):
            g = limb([(*at(t), x) for t, x in ((0, 4.2), (.3, 3.4), (.7, 2.8), (1, 2.2))]); w.append(L(g, 'greend', vol=.6))
        return w
    wr = wing(); out += mirror(wr, 100) + wr
    def hind():
        g = limb([(112, 288, 12), (124, 298, 17), (145, 310, 11.5), (149, 328, 7.6), (138, 344, 5.8), (140, 357, 5.2)])
        cl = [limb([(140, 356, 4.8), (140+dx, 364, 3.7), (140+dx*2, 374, .6)]) for dx in (-8, 0, 8)]
        return [L(x, 'gold', vol=.5) for x in cl] + [L(smooth(g, 2), 'green', cuts=[line([(122, 322), (142, 318), (164, 324)]), line([(128, 342), (140, 338), (156, 340)])], vol=1.2, paint=scales(100, 276, 160, 362))]
    h = hind(); out += mirror(h, 102)
    # cola + cuerpo + cuello
    tail = [(104, 306, 19), (118, 330, 14), (122, 352, 11.5), (104, 372, 10), (78, 372, 8.6), (62, 386, 7.4), (74, 402, 6.4), (102, 402, 5.4), (128, 394, 4.4), (146, 378, 3.2)]
    spade = shape([(141, 384), (150, 380), (160, 384), (158, 370), (164, 352), (150, 360), (136, 364), (144, 372)])
    out.append(L(spade, 'gold', vol=.6, paint=[([(147, 380), (152, 370), (160, 357)], 1)]))
    ts = spline(tail, 20); tc = []
    for t in np.linspace(.22, .95, 9):
        i = int(t*(len(ts)-2)); p = ts[i][:2]; d = ts[i+1][:2]-p; d /= np.hypot(*d); m = np.array([-d[1], d[0]])
        tc.append(line([tuple(p+m*18-d*4), tuple(p+d*2), tuple(p-m*18-d*4)]))
    out.append(L(smooth(limb(tail), 1), 'green', cuts=tc, vol=1.3, paint=scales(50, 300, 150, 412)))
    out += h
    trunk = [(104, 314, 18), (102, 292, 24), (99, 262, 24), (101, 232, 20), (109, 206, 14.5), (109, 184, 11.5), (101, 168, 11), (96, 158, 11)]
    body = smooth(limb(trunk), 3)
    bs = spline(trunk, 20)
    for t in np.linspace(.50, .93, 8):  # cresta del lomo
        i = int(t*(len(bs)-2)); p = bs[i]; d = bs[i+1][:2]-p[:2]; d /= np.hypot(*d); m = np.array([-d[1], d[0]])
        q = p[:2]+m*(p[2]-2); out.append(L(Polygon([tuple(q-d*6), tuple(q+d*6), tuple(q+m*11-d*5)]), 'gold', vol=.4))
    out.append(L(body, 'green', cuts=[line([(60, y+4), (100, y-4), (140, y+4)]) for y in (298, 270, 243, 217, 192)], vol=1.5, paint=scales(70, 160, 140, 330)))
    belly = smooth(limb([(99, 318, 8), (94, 292, 12), (90, 262, 12), (91, 234, 10), (98, 208, 7.5), (99, 186, 5.5), (92, 170, 4)]), 1).intersection(body.buffer(-1.5))
    out.append(L(belly, 'gold', cuts=[line([(70, y-3), (93, y+4), (120, y-3)]) for y in (306, 292, 278, 264, 250, 236, 222, 208, 195, 183)], vol=.9))
    o = (112, 150); loc = lambda p: local(p, o, 4, 1.0, True)
    # cuernos, aleta y barba
    for a, ln in ((82, 40), (56, 48)):
        g, r, at, n = leaf((106, 152), a, ln, 5, -.2, base=1)
        out.append(L(g, 'gold', vol=.7, paint=[([tuple(at(t)-n*5), tuple(at(t+.05)), tuple(at(t)+n*5)], .8) for t in (.3, .48, .66, .82)]))
    for a, ln in ((132, 26), (110, 30)):
        g, r, at, n = leaf((108, 162), a, ln, 6, 0); out.append(L(g, 'amber', vol=.5, paint=[(r, .9)]))
    out.append(L(shape(loc([(12, 12), (30, 8), (50, 10), (47, 22), (36, 28), (16, 22)]), 6), 'rubyd', vol=.3))
    tong = limb([(*q, r) for q, r in zip(loc([(18, 17), (32, 19), (44, 21), (54, 26), (63, 24)]), (2.6, 2.4, 2.1, 1.6, .4))])
    out.append(L(tong, 'ruby', vol=.3))
    g, r, at, n = leaf(loc([(36, 30)])[0], 200, 20, 4.2, .12); out.append(L(g, 'amber', vol=.5, paint=[(r, .8)]))
    # mandíbula recta y afilada
    jaw = Polygon(spline(loc([(2, 16), (14, 16.5), (27, 22), (40, 27)]), 8).tolist() + spline(loc([(47, 24.5), (43, 32), (30, 32.5), (16, 29), (4, 27)]), 8).tolist()).buffer(0)
    out.append(L(jaw, 'green', vol=.9))
    # cráneo: ceja marcada, hocico fino y pico curvo
    up = spline(loc([(-3, 8), (1, -3), (9, -10), (18, -12), (25, -7)]), 8).tolist() + spline(loc([(27, -3), (37, 0), (46, -1), (51, -7)]), 8).tolist() + spline(loc([(56, -4), (60, 4), (59, 13), (55, 20)]), 8).tolist() + spline(loc([(52, 13), (42, 12), (30, 11), (21, 14), (12, 23), (2, 22)]), 8).tolist()
    hd = Polygon(up).buffer(0); n = loc([(54, 2)])[0]; e = loc([(20, 0)])[0]
    teeth = [Polygon(loc([(x, 10.5), (x+5, 10.5), (x+2.8, 18)])) for x in (29, 37, 45)]
    out.append(L(hd, 'green', vol=1.1, fills=[(Polygon(loc([(13, 1), (18, -3.5), (27, 1), (21, 4)])), 'goldl'), (Polygon(loc([(20, -2.6), (21.6, 0), (20, 3), (18.6, 0)])), 'ink'), (Point(*n).buffer(1.5), 'ink')],
        paint=[(loc([(7, -6), (17, -6.5), (29, 1.5)]), 1.9), (loc([(33, 4), (42, 5), (50, 8)]), .9), (loc([(4, 18), (10, 12), (11, 4)]), .9), (loc([(-1, 13), (5, 8), (6, 0)]), .9)]))
    for t in teeth: out.append(dict(L(t, 'white', vol=.1), nolead=True))
    return out

def scales(x0, y0, x1, y1, s=7):
    pt = []; j = 0; y = y0
    while y < y1:
        x = x0 + (s/2 if j % 2 else 0)
        while x < x1: pt.append(([(x-s/2, y-2), (x-s*.32, y+1.6), (x, y+3), (x+s*.32, y+1.6), (x+s/2, y-2)], .75)); x += s
        y += s*.72; j += 1
    return pt

# ---------------------------------------------------------------- UNICORNIO (mira a la derecha)
def unicorn():
    out = []
    def lock(p, c, w):  # mechón: miembro que acaba en punta, con pelos pintados
        g = limb([(x, y, r) for x, y, r in p]); pp = [([(x, y) for x, y, r in p], .9)]
        for k in (-.5, .5):
            s = spline(p, 8); q = []
            for a, b in zip(s[:-1], s[1:]):
                d = b[:2]-a[:2]; d /= np.hypot(*d)+1e-9; q.append((a[0]-d[1]*a[2]*k, a[1]+d[0]*a[2]*k))
            pp.append((q, .65))
        return L(g, c, paint=pp, vol=.9)
    # cola
    out += [lock([(60, 292, 6), (40, 290, 8), (28, 308, 8.5), (30, 334, 7.5), (24, 356, 5), (14, 368, .6)], 'gold', 1),
            lock([(60, 298, 6), (46, 302, 7.5), (41, 322, 8), (47, 346, 7), (44, 370, 5), (34, 386, .6)], 'amber', 1),
            lock([(62, 300, 5), (56, 312, 5.5), (56, 334, 5.5), (62, 356, 4), (60, 374, .6)], 'gold', 1)]
    def leg(p, hoof, far=False, cuts=()):
        g = smooth(limb(p), 1.2)
        return [L(shape(hoof), 'gold', vol=.6), L(g, 'whited' if far else 'white', cuts=cuts, vol=1.3, paint=hair(50, 196, 176, 400))]
    def hoof(x, y, a=0, s=1): return local([(-5, -4), (4.5, -4), (8.5, 7), (1, 8.5), (-6.5, 7)], (x, y), a, s)
    # patas lejanas
    out += leg([(88, 300, 20), (112, 326, 13), (116, 344, 8.5), (106, 362, 6.4), (112, 380, 4.9), (116, 393, 5.6)], hoof(119, 401, -8), True, [line([(90, 350), (110, 356), (126, 350)])])
    out += leg([(118, 236, 15), (142, 246, 9), (160, 246, 6.8), (163, 262, 4.8), (160, 276, 5.4)], hoof(160, 285, 6), True, [line([(138, 232), (140, 246), (136, 262)])])
    # cuerpo + cuello
    tor = limb([(80, 304, 25), (86, 276, 25), (100, 246, 26), (112, 224, 25)]); nk = limb([(112, 222, 25), (108, 198, 21), (106, 176, 16.5), (112, 158, 13), (120, 150, 11)])
    body = smooth(unary_union([tor, nk]), 7)
    out.append(L(body, 'white', cuts=[line([(66, 214), (96, 214), (120, 196), (140, 196)]), line([(60, 262), (90, 252), (112, 262), (134, 260)]), line([(50, 292), (78, 282), (104, 292), (120, 290)]), line([(84, 178), (108, 182), (130, 172)])], vol=1.6,
        paint=hair(52, 176, 136, 330)))
    # pata trasera cercana y delantera cercana
    out += leg([(84, 276, 6), (80, 290, 19), (80, 304, 23), (92, 326, 15.5), (88, 346, 9.5), (72, 364, 6.8), (76, 382, 5.2), (79, 395, 5.9)], hoof(82, 403, -8), False, [line([(66, 340), (88, 334), (110, 338)]), line([(56, 358), (74, 366), (92, 358)])])
    out += leg([(104, 240, 5), (114, 229, 14), (122, 222, 15), (141, 212, 10.5), (158, 200, 7.4), (166, 214, 5.2), (165, 230, 5.7)], hoof(166, 239, 4), False, [line([(130, 196), (138, 212), (134, 230)]), line([(150, 190), (158, 202), (174, 200)])])
    # crin
    M = [lock([(112, 140, 5), (100, 144, 7.5), (90, 158, 7.5), (80, 166, 5), (68, 166, .6)], 'gold', 1), lock([(104, 156, 6), (94, 170, 8), (88, 186, 7.5), (76, 196, 5), (64, 196, .6)], 'amber', 1),
         lock([(98, 176, 6), (91, 192, 8), (86, 210, 7.5), (74, 220, 5), (62, 220, .6)], 'gold', 1), lock([(94, 196, 5.5), (88, 212, 7.5), (83, 232, 7), (72, 244, 5), (60, 246, .6)], 'amber', 1)]
    out += M[::-1]
    # oreja, cuerno, cabeza
    o = (114, 138); loc = lambda p: local(p, o, 20, 1.02)
    out.append(L(shape(loc([(-3, 4), (-9, -12), (-6, -22), (2, -12), (6, 1)]), 6), 'white', vol=.6, fills=[(shape(loc([(-2, 0), (-6, -10), (-5, -16), (0, -9), (2, 0)]), 6), 'pink')]))
    h0, h1 = loc([(16, -2), (32, -62)]); g = limb([(*h0, 5), ((h0[0]+h1[0])/2, (h0[1]+h1[1])/2, 3), (*h1, .5)])
    hp = []
    v = np.array(h1)-np.array(h0); m = np.array([-v[1], v[0]])/np.hypot(*v)
    for t in np.linspace(.1, .88, 8): c = np.array(h0)+v*t; hp.append(([tuple(c-m*5+v*.035), tuple(c), tuple(c+m*5-v*.035)], 1))
    hd = shape(loc([(0, -1), (12, -5), (24, -1), (38, 8), (50, 17), (55, 24), (53, 31), (46, 34), (40, 36), (33, 33), (24, 32), (14, 33), (4, 28), (-4, 16)]))
    out.append(L(g, 'gold', paint=hp, vol=.7))
    fl = lock([(*loc([(0, -3)])[0], 3.5), (*loc([(9, -1)])[0], 5), (*loc([(12, 8)])[0], 4), (*loc([(8, 20)])[0], .6)], 'gold', 1)
    nn = loc([(50, 25)])[0]
    out.append(L(hd, 'white', cuts=[line(loc([(38, -4), (34, 14), (36, 44)]))], vol=1.3, fills=[(shape(loc([(19, 9), (25, 5.5), (31, 10), (25, 12.5)]), 6), 'ink'), (Point(*loc([(24, 8)])[0]).buffer(.8), 'white')]+[(Point(*nn).buffer(1.5), 'ink')],
        paint=[(loc([(19, 6), (25, 4.5), (31, 9)]), 1.3), (loc([(53, 30), (47, 30), (43, 32)]), 1), (loc([(6, 26), (14, 24), (18, 16)]), .9)]))
    out.append(fl)
    k, c = .93, (100, 300)   # cabe entero dentro de la cenefa
    for l in out:
        sc = lambda g: A.translate(A.scale(g, k, k, origin=(c[0], c[1])), 3, 0)
        l['g'] = sc(l['g']); l['cuts'] = [sc(x) for x in l['cuts']]; l['fills'] = [(sc(f), q) for f, q in l['fills']]
        l['paint'] = [([(c[0]+(x-c[0])*k+3, c[1]+(y-c[1])*k) for x, y in p], w) for p, w in l['paint']]
    return out

def hair(x0, y0, x1, y1, s=11):
    pt = []; j = 0; y = y0
    while y < y1:
        x = x0 + (s/2 if j % 2 else 0)
        while x < x1: pt.append(([(x-2.6, y-3), (x-.6, y), (x+.4, y+4)], .6)); x += s
        y += s*.62; j += 1
    return pt

# ---------------------------------------------------------------- GRIFO (mira a la derecha)
def griffin():
    out = []
    # cola de león con borla
    for a, ln in ((-28, 34), (4, 38), (34, 32)):
        g, r, at, n = leaf((30, 352), 180+a, ln, 7.5, .05*(1 if a > 0 else -1)); out.append(L(g, 'ruby', paint=[(r, 1)], vol=.6))
    tail = [(66, 300, 6), (46, 306, 5.6), (34, 322, 5.2), (40, 338, 4.8), (30, 354, 4.6)]
    out.append(L(limb(tail), 'amber', cuts=[line([(40, 296), (48, 306), (44, 318)]), line([(24, 330), (36, 330), (50, 326)])], vol=1))
    # alas: el mismo abanico que fénix y dragón, recogido hacia atrás
    def wing(root, rot, k, cs):
        w = []
        for (a, ln) in reversed(FAN): w.append(feather(root, -(a-rot), ln*k, 11, cs[0], bend=-.10))
        for (a, ln) in reversed(FAN[:6]): w.append(feather(root, -(a+6-rot), ln*.66*k, 9.5, cs[1], bend=-.10))
        for (a, ln) in reversed(FAN[:5]): w.append(feather(root, -(a+11-rot), ln*.38*k, 9, cs[2], bend=-.06))
        return w
    out += wing((106, 232), 34, .96, ('blued', 'cobalt', 'azure'))[:7]
    def paw(x, y, far=False):
        return [L(limb([(x-3, y-6, 6), (x+5, y-1, 6.2), (x+10+d, y+1, 3.6)]), 'amber' if not far else 'amberd', vol=.7, paint=[([(x+4, y-4), (x+8, y+3)], .9), ([(x+8, y-4), (x+12, y+2)], .9)]) for d in (0,)]
    def leg(p, c, cuts=()): return [L(smooth(limb(p), 1.2), c, cuts=cuts, vol=1.3, paint=hair(50, 196, 176, 420))]
    def talon(p, cl, far=False):
        c = [limb([(*cl, 4.2), (cl[0]+dx*.6, cl[1]+6, 3.4), (cl[0]+dx*1.4, cl[1]+17, .6)]) for dx in (-7, 1, 9)]
        rings = [([(x-6, y-1), (x, y+2), (x+6, y-1)], .8) for x, y, r in spline([q for q in p[-3:]], 3)]
        return [L(x, 'gold', vol=.5) for x in c] + [L(smooth(limb(p), 1), 'gold', vol=1, paint=rings)]
    # patas lejanas
    out += paw(116, 402, True) + leg([(88, 300, 20), (112, 326, 14), (116, 346, 10), (106, 364, 8), (111, 382, 6.4), (113, 397, 6.6)], 'amberd', [line([(90, 350), (110, 356), (126, 350)])])
    out += talon([(124, 238, 10), (144, 250, 7), (158, 254, 5.4), (160, 268, 4.6)], (160, 270))
    # cuerpo
    tor = limb([(80, 304, 25), (86, 276, 24), (100, 246, 25), (110, 224, 24)]); nk = limb([(110, 224, 23), (107, 200, 19), (104, 178, 16), (106, 160, 15)])
    body = smooth(unary_union([tor, nk]), 7)
    out.append(L(body, 'amber', cuts=[line([(60, 262), (90, 252), (112, 262), (134, 260)]), line([(50, 292), (78, 282), (104, 292), (120, 290)])], vol=1.6, paint=hair(52, 236, 136, 330)))
    out += wing((96, 236), -3, 1.0, ('blue', 'cobalt', 'azure'))
    out += paw(80, 404) + leg([(84, 276, 6), (80, 290, 19), (80, 304, 23), (92, 326, 16.5), (88, 347, 11), (73, 365, 8.4), (75, 383, 6.8), (77, 398, 7)], 'amber', [line([(66, 340), (88, 334), (110, 338)]), line([(54, 358), (74, 366), (94, 358)])])
    # cuello y pecho de águila: plumas pintadas y una sola fila de plumas sueltas donde empieza el león
    for t in sorted(np.linspace(-1, 1, 6), key=lambda t: -abs(t)):
        out.append(feather((106+t*17, 228+t*7-abs(t)*3), 186-t*20, 33, 7.6, 'white'))
    chest = smooth(unary_union([nk, limb([(111, 232, 21), (110, 222, 23.5)])]), 5).buffer(.8)
    out.append(L(chest, 'white', cuts=[line([(76, 222), (104, 214), (138, 226)]), line([(78, 194), (104, 190), (132, 198)])], vol=1.6, paint=scales(70, 168, 150, 256, 9)))
    out += talon([(116, 232, 11), (137, 220, 8.6), (157, 205, 6.2), (164, 217, 5), (163, 230, 4.8)], (163, 232))
    out.append(L(smooth(limb([(106, 246, 5), (113, 234, 13), (122, 227, 14), (140, 216, 9.5)]), 1), 'white', vol=1.3, paint=scales(84, 204, 156, 256, 9)))
    # cabeza de águila: nuca de plumas, ceja marcada y pico curvo
    for a, ln in ((-70, 30), (-98, 33), (-126, 31)): out.append(feather((104, 156), a, ln, 7.4, 'white', bend=.05))
    for a, ln in ((-34, 27), (-10, 24)): out.append(L(leaf((103, 144), a, ln, 5.4, -.10)[0], 'gold', vol=.5, paint=[(leaf((103, 144), a, ln, 5.4, -.10)[1], .9)]))
    hd = shape([(96, 172), (91, 158), (94, 145), (104, 137), (117, 135), (128, 139), (132, 147), (128, 159), (119, 169), (107, 176)])
    out.append(L(shape([(127, 158), (137, 161), (143, 167), (136, 172), (126, 169), (120, 165)]), 'gold', vol=.4))
    out.append(L(shape([(125, 138), (136, 137), (148, 142), (156, 152), (157, 165), (152, 172), (149, 163), (141, 159), (131, 160), (122, 161), (120, 150)]), 'gold', paint=[([(122, 157), (134, 156), (145, 159)], 1.3), ([(138, 145), (142, 147)], 1.8)], vol=.8))
    out.append(L(hd, 'white', vol=1.2, fills=[(shape([(111, 150), (118, 145.5), (125, 150), (118, 154.5)], 6), 'goldl'), (Point(118.6, 150).buffer(2.2), 'ink')],
        paint=[([(105, 144), (115, 142), (128, 149)], 2.3), ([(104, 170), (111, 164), (114, 158)], .9), ([(99, 167), (104, 160), (105, 152)], .9), ([(112, 172), (118, 166), (121, 160)], .9)]))
    k, c = .95, (100, 300)
    for l in out:
        sc = lambda g: A.translate(A.scale(g, k, k, origin=(c[0], c[1])), 2, 0)
        l['g'] = sc(l['g']); l['cuts'] = [sc(x) for x in l['cuts']]; l['fills'] = [(sc(f), q) for f, q in l['fills']]
        l['paint'] = [([(c[0]+(x-c[0])*k+2, c[1]+(y-c[1])*k) for x, y in p], w) for p, w in l['paint']]
    return out
