# Capilla: piedra, columnillas y luz calculada de verdad (cada punto del suelo mira al sol a través del vidrio)
import sys
from glass import *
PW, PH, K = 358, 360, 4.5; w, h = int(PW*K), int(PH*K); FY, YH, DD = 292, 150, 520; E = FY-YH
WIN = [(22, 84, 92), (129, 62, 100), (244, 84, 92)]; BOT = 280
OCU = [(68, 42, 42), (290, 42, 42)]
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); X, Y = (xx+.5)/K, (yy+.5)/K
def load():
    """vidrio en el plano de la pared, a la escala de la escena"""
    col = np.zeros((h, w, 3), np.float32); lead = np.zeros((h, w), np.float32); rel = lead.copy(); mask = lead.copy()
    def put(f, x, y, ww, hh):
        r = np.load(f); a, b, c, d = int(x*K), int(y*K), int(ww*K), int(hh*K); rs = lambda m: cv2.resize(m, (c, d), interpolation=cv2.INTER_AREA)
        l, m = rs(r['lead']), rs(r['mask']); col[b:b+d, a:a+c] = rs(r['col']*(1-r['lead'][..., None])*r['mask'][..., None]); lead[b:b+d, a:a+c] = l*m; rel[b:b+d, a:a+c] = rs(r['rel'])*m; mask[b:b+d, a:a+c] = np.maximum(mask[b:b+d, a:a+c], m)
    for i, (x, y, ww) in enumerate(WIN): put(f'w{i}.npz', x, y, ww, BOT-y)
    for i, (x, y, d) in enumerate(OCU): put(f'o{i}.npz', x-d/2, y-d/2, d, d)
    return col, lead, rel, mask
COL, LEAD, REL, MASK = load()
def stone():
    """albedo y relieve de la pared: sillares, molduras alrededor de cada hueco y columnillas"""
    r = np.random.default_rng(3); d = cv2.distanceTransform((MASK < .5).astype(np.uint8), cv2.DIST_L2, 5)/K
    row = np.floor(Y/23).astype(int); bx = np.floor((X+(row % 2)*21)/42).astype(int); tone_ = r.uniform(.84, 1.1, (40, 20))[row % 40, bx % 20]
    jy = np.abs((Y/23) % 1-.5); jx = np.abs(((X+(row % 2)*21)/42) % 1-.5); joint = np.maximum(np.clip((jy-.474)/.018, 0, 1), np.clip((jx-.486)/.01, 0, 1))
    flat = np.clip((d-9.5)/1, 0, 1); n1 = noise(h, w, 22*K, 14*K, 5, 4); n2 = noise(h, w, 1.1*K, 1.1*K, 6, 2)
    alb = (1+.10*n1+.05*n2)*(1+(tone_-1)*flat)*(1-.45*joint*flat)
    # perfil: bisel, bocel, escocia, bocel
    prof = np.interp(d, [0, 2.2, 3, 4, 5, 6, 7.2, 8.4, 9.4, 400], [0, 2.4, 2.5, 3.5, 2.6, 2.0, 2.4, 3.4, 2.6, 2.6]).astype(np.float32)
    hm = cv2.GaussianBlur(prof, (0, 0), .28*K)+.10*n2*.3-.5*cv2.GaussianBlur((joint*flat).astype(np.float32), (0, 0), .2*K)
    def col_(x0, y0, y1, rad):  # columnilla con basa y capitel
        nonlocal hm, alb
        q = (X-x0); ra = rad+np.interp(Y, [y0-7, y0-6.8, y0-5, y0, y0+1.2, y0+1.3, y0+2.4, y0+2.5, y1-7, y1-6.9, y1-4.5, y1-4.4, y1], [4.2, 4.2, 3.6, .6, .6, 1.4, 1.4, 0, 0, 1.6, 1.6, 3, 3]); ins = (np.abs(q) < ra) & (Y > y0-7) & (Y < y1)
        hm = np.where(ins, 3+np.sqrt(np.clip(ra**2-q**2, 0, None))*1.1, hm); alb = np.where(ins, 1.04+.05*n2, alb)
    for x0 in (121.5, 236.5): col_(x0, 168, FY, 2.9)
    for x0 in (12.5, 345.5): col_(x0, 168, FY, 2.9)
    sill = (Y > BOT+3.5) & (Y < BOT+8.5); hm = np.where(sill & (d > 2.5), 5.5-np.abs(Y-BOT-6)*.9, hm)
    hm = cv2.GaussianBlur(hm.astype(np.float32), (0, 0), .12*K); gy, gx = np.gradient(hm, 1/K)
    nz = 1/np.sqrt(1+gx**2+gy**2); ao = np.clip(.55+.45*np.clip(d/3, 0, 1), 0, 1)
    return alb.astype(np.float32), (-gx*nz).astype(np.float32), (-gy*nz).astype(np.float32), nz.astype(np.float32), ao
ALB, NX, NY, NZ, AO = stone()
STONE = lin((232, 205, 168))
def floor():
    s = np.clip((Y-YH)/E, 1, None); Z = DD*(1-1/s); Xf = 179+(X-179)/s
    t = 30; u, v = (Xf-179)/t+.5, Z/t*1.0; iu, iv = np.floor(u), np.floor(v); ch = ((iu+iv) % 2)
    r = np.random.default_rng(8).uniform(.86, 1.1, (64, 64)); tn = r[(iu % 64).astype(int), (iv % 64).astype(int)]
    gr = np.maximum(np.abs(u % 1-.5), np.abs(v % 1-.5)); g = np.clip((gr-.475)/.02, 0, 1)
    alb = np.where(ch > 0, .62, .34)*tn*(1-.55*g)*(1+.08*noise(h, w, 30*K, 5*K, 12)); return Z.astype(np.float32), Xf.astype(np.float32), alb.astype(np.float32)
FZ, FX, FALB = floor(); ISF = np.clip((Y-FY)*K+.5, 0, 1)
def samp(img, Xw, Hw): return cv2.remap(img, (Xw*K-.5).astype(np.float32), ((FY-Hw)*K-.5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
T = { # sun: color, m (lado), k (altura), foco en el vidrio, interior
 '9': dict(sun=(1.22, 1.0, .74), m=-.72, k=.92, hot=(40, 130), amb=(.075, .070, .068), gl=1.30, sh=2.3, fl=1.5),
 '14': dict(sun=(1.20, 1.16, 1.06), m=.06, k=1.45, hot=(185, 20), amb=(.125, .117, .108), gl=1.55, sh=1.7, fl=1.7),
 '19': dict(sun=(1.42, .80, .40), m=.80, k=.80, hot=(322, 150), amb=(.078, .052, .046), gl=1.32, sh=2.4, fl=1.8),
 '23': dict(sun=(.34, .48, .92), m=.38, k=1.25, hot=(275, 40), amb=(.0075, .0095, .020), gl=.50, sh=1.6, fl=.55, candles=1)}
def mid(a, b, f, **k):
    A_, B_ = T[a], T[b]; m = {q: (tuple(x*(1-f)+y*f for x, y in zip(A_[q], B_[q])) if isinstance(A_[q], tuple) else A_[q]*(1-f)+B_[q]*f) for q in A_ if q != 'candles'}; return {**m, **k}
T['7'] = dict(sun=(1.24, .72, .56), m=-.98, k=.70, hot=(6, 190), amb=(.046, .040, .052), gl=.92, sh=1.9, fl=1.35)
T['11'] = mid('9', '14', .5, m=-.34, k=1.24); T['16'] = mid('14', '19', .5, m=.42, k=1.16)
T['21'] = dict(sun=(.72, .50, .78), m=.62, k=1.0, hot=(330, 170), amb=(.022, .020, .034), gl=.74, sh=1.5, fl=.95, candles=1)
def scene(key):
    t = T[key]; sun_ = np.array(t['sun'], np.float32); hot = np.exp(-(((X-t['hot'][0])/150)**2+((Y-t['hot'][1])/130)**2))
    glass_ = COL*(sun_*t['gl']*(.72+.75*hot[..., None]))
    lit = COL*sun_*t['fl']
    b1, b2, b3 = (cv2.GaussianBlur(lit, (0, 0), s*K) for s in (.9, 2.2, 4.5))
    # suelo
    Hw, Xw = FZ*t['k'], FX+FZ*t['m']; zz = np.clip(FZ/150, 0, 1)[..., None]
    L1, L2, L3 = (samp(b, Xw, Hw) for b in (b1, b2, b3)); Lf = np.where(zz < .5, L1*(1-zz*2)+L2*zz*2, L2*(2-zz*2)+L3*(zz*2-1))
    amb = np.array(t['amb'], np.float32); warm = np.zeros((h, w, 3), np.float32)
    if t.get('candles'):
        for cx, cy in CAND:
            q = ((X-cx)**2+(Y-cy)**2)/46**2; warm += (np.array((1.0, .50, .16), np.float32)*.20)*(1/(1+q*3.2)**1.6)[..., None]
    # reflejo pulido de la ventana en el suelo
    s_ = np.clip((Y-YH)/E, 1, None); refl = cv2.remap(cv2.GaussianBlur(glass_, (0, 0), sigmaX=1.6*K, sigmaY=5*K), (X*K).astype(np.float32), ((2*FY-Y-(Y-FY)*1.2)*K).astype(np.float32), cv2.INTER_LINEAR)
    fl = FALB[..., None]*STONE*(amb*1.5+Lf*1.35+warm*1.2)+refl*.05
    # pared: ambiente + rebote del color del suelo + resplandor del vidrio en las molduras
    bounce = cv2.GaussianBlur(Lf*ISF[..., None], (0, 0), 34*K/2)*1.4
    halo = cv2.GaussianBlur(glass_, (0, 0), 3.2*K)*.30+cv2.GaussianBlur(glass_, (0, 0), 15*K)*.14
    side = np.sign(t['m'])*-1
    sh = np.clip(NZ*.60+(-NY)*.72+NX*(-side)*.50, .05, 1.7); low = np.clip(NZ*.5+NY*.6+.2, .05, 1.2); vig = .72+.28*np.clip(1-((X-179)/230)**2-((Y-170)/300)**2, 0, 1)
    wall = (ALB*AO)[..., None]*STONE*(amb*(sh*1.55*vig)[..., None]+bounce*low[..., None]+halo*(.35+.65*(1-NZ))[..., None]+warm*(sh*.9)[..., None])
    img = wall*(1-ISF[..., None])+fl*ISF[..., None]; img *= (1-.45*np.exp(-np.abs(Y-FY)/2.2))[..., None]
    m = MASK[..., None]; leadc = np.array((.006, .006, .0085), np.float32)*(1+1.4*np.clip(REL, 0, 1))[..., None]+halo*.02
    img = img*(1-m)+(glass_+leadc*LEAD[..., None])*m
    # haces de luz en el aire
    acc = np.zeros_like(img); n = 34; src = cv2.GaussianBlur(lit, (0, 0), 1.5*K)
    for z in np.linspace(4, 190, n):
        s = DD/(DD-z); Xp = 179+(X-179)/s; Hp = E-(Y-YH)/s; ok = (Hp > 0)[..., None]; acc += samp(src, Xp+z*t['m'], Hp+z*t['k'])*ok*math.exp(-z/130)
    acc = cv2.GaussianBlur(acc/n, (0, 0), 1.0*K); img += acc*t['sh']*.30*(1-.55*m)
    img += cv2.GaussianBlur(img, (0, 0), 2*K)*.05+cv2.GaussianBlur(img, (0, 0), 10*K)*.06
    if t.get('candles'): img = candles(img)
    return img
CAND = [(20, 276), (338, 276), (121.5, 283), (236.5, 283)]
def candles(img):
    for i, (cx, cy) in enumerate(CAND):
        hh = (26, 26, 17, 17)[i]; base = cy+hh+5; q = np.abs(X-cx)
        bod = np.clip((2.5-q)*K, 0, 1)*((Y > cy+5) & (Y < base)); g = np.clip(1-(Y-cy-5)/hh, 0, 1); cyl = np.sqrt(np.clip(1-(q/2.6)**2, 0, 1))
        c = (np.array((.95, .70, .40), np.float32)*((.10+.75*g**2)*(.4+.6*cyl))[..., None]); img = img*(1-bod[..., None])+c*bod[..., None]
        pl = np.clip((1-np.sqrt(((X-cx)/6.5)**2+((Y-base)/1.5)**2))*6, 0, 1)[..., None]; img = img*(1-pl)+np.array((.30, .17, .06), np.float32)*pl*(.5+.5*np.clip((base-Y)/1.5, 0, 1))[..., None]
        v = (Y-(cy-4))/9.5; wd = np.where((v > 0) & (v < 1), 2.3*np.sin(np.pi*np.clip(v, 0, 1)**1.7), 0); fl = np.clip((wd-q)*K*.5, 0, 1)*((v > 0) & (v < 1)); fl = cv2.GaussianBlur(fl.astype(np.float32), (0, 0), .25*K)[..., None]
        img = img*(1-fl)+np.array((3.2, 1.9, .62), np.float32)*fl*(.55+.6*np.clip(1-q/1.6, 0, 1))[..., None]
        img += np.array((1, .48, .14), np.float32)*(np.exp(-((X-cx)**2+(Y-cy)**2)/(2*11**2))*.16)[..., None]
    return img
if __name__ == '__main__':
    for k in (sys.argv[1:] or T):
        im = tone(scene(k)*1.25); im = cv2.resize(im, (1074, 1080), interpolation=cv2.INTER_AREA); cv2.imwrite(f's{k}.png', im[..., ::-1])
