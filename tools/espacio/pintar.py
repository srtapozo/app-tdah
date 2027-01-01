# Imágenes de la temática espacial (V2.72). Necesita node con playwright (gl.js dibuja con WebGL) y numpy, opencv, pillow
from art import *
from PIL import Image
OUT=os.environ.get('OUT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','src','img','')); os.makedirs('out',exist_ok=True)
def rgba(name): return cv2.cvtColor(cv2.imread(name,-1),cv2.COLOR_BGRA2RGBA)
def webp(a,name,q): Image.fromarray(a).save(OUT+name+'.webp',quality=q,method=6,alpha_quality=80); print(name,a.shape[1],a.shape[0],os.path.getsize(OUT+name+'.webp')//1024,'KB')
def nave():
    W,H=264*2,450*2; kw=dict(rot=(.10,-.34,0.),zoom=2/3.5,thr=1.,mode=1.,off=(0.,-.08)); Z=(0.,0.,0.)
    r=lambda h,f,t: gl('ship','nv',W,H,hull=h,fin=f,tr1=t,tr2=Z,**kw); one=(1.,1.,1.)
    B=r(Z,Z,Z); h=r(one,Z,Z)[...,:3]-B[...,:3]; f=r(Z,one,Z)[...,:3]-B[...,:3]; e=(.8,.8,.8); l=r(e,e,one)[...,:3]-r(e,e,Z)[...,:3]
    enc=lambda x,s: np.clip(np.maximum(x,0)/s,0,1)**(1/2.2); al=B[...,3]
    t=[cv2.resize(np.dstack([enc(x,s),al]),(264,450),interpolation=cv2.INTER_AREA) for x,s in ((B[...,:3],1.6),(h,2.4),(f,2.4),(l,4.))]
    a=(np.hstack(t)*255).round().astype(np.uint8); a[...,:3][a[...,3]==0]=0; webp(a,'nave',93)
    o=[]
    for n,c1,c2 in TR:
        p=gl('ship','pl_',280,610,rot=(.0,0.,0.),hull=WH,fin=OR,tr1=c1,tr2=c2,zoom=2/3.05,thr=1.15,mode=2.,off=(0.,1.35+3.05/2)); p[...,3]=0; sprite(p,'out/p.png',.62,.9); o.append(cv2.resize(rgba('out/p.png'),(168,366),interpolation=cv2.INTER_AREA))
    webp(np.hstack(o),'estelas',80)
def mundos():
    N=dict(PL); N.pop('luna')
    N.update(agenda=dict(kind=1.,seed=15.2,spin=.4,c1=(.03,.10,.34),c2=(.14,.34,.78),c3=(.56,.78,1.),atm=(.3,.6,1.),tilt=(.2,.2)), avisos=dict(kind=0.,seed=9.3,spin=1.9,c1=(.16,.05,.02),c2=(.62,.30,.08),c3=(.90,.66,.28),atm=(1.,.70,.25),tilt=(.3,.2)),
      bandeja=dict(kind=3.,seed=7.7,spin=.2,rings=1.,c1=(.20,.15,.12),c2=(.42,.34,.28),c3=(.62,.52,.44),atm=(.7,.5,.4),tilt=(-.34,.30)), cuaderno=dict(kind=2.,seed=2.9,spin=1.,c1=(.02,.22,.22),c2=(.10,.56,.52),c3=(.70,1.,.90),atm=(.25,1.,.85),tilt=(.3,.1)),
      crono=dict(kind=1.,seed=21.,spin=.1,rings=1.,c1=(.08,.16,.26),c2=(.34,.52,.66),c3=(.80,.92,1.),atm=(.5,.8,1.),tilt=(.30,.28)), archivo=dict(kind=3.,seed=11.4,spin=.9,c1=(.10,.10,.14),c2=(.24,.24,.31),c3=(.42,.42,.50),atm=(.45,.5,.8),tilt=(.1,.1)),
      donde=dict(kind=0.,seed=5.6,spin=.3,c1=(.01,.16,.22),c2=(.16,.34,.20),c3=(.62,.62,.46),atm=(.25,.9,1.),tilt=(.2,.3)), ejercicio=dict(kind=5.,seed=14.8,spin=.6,c1=(.34,.12,.01),c2=(.86,.44,.06),c3=(1.,.86,.40),atm=(1.,.70,.20),tilt=(.4,.1)),
      ajustes=dict(kind=4.,seed=8.8,spin=.5,c1=(.07,.07,.13),c2=(.20,.20,.34),c3=(.42,.82,1.),atm=(.45,.6,1.),tilt=(.2,.1)), compartido=dict(kind=5.,seed=6.1,spin=.2,c1=(.10,.04,.30),c2=(.36,.20,.72),c3=(.72,.80,1.),atm=(.5,.5,1.),tilt=(.2,.2)),
      rescate=dict(kind=2.,seed=17.3,spin=.7,c1=(.30,.05,.05),c2=(.66,.18,.12),c3=(1.,.80,.62),atm=(1.,.45,.30),tilt=(.2,.2)))
    o=[]
    for k,d in N.items():
        d={'rings':0.,**d}; a=gl('planet','pp',320,320,cs=0.,zoom=.425 if d['rings'] else .72,L0=(-.66,.50,.56),off=(0.,0.),**d); sprite(a,'out/w.png',.62,1.); m=rgba('out/w.png').astype(np.float32); q=np.hypot(*(np.mgrid[0:320,0:320]-159.5))/160; e=np.clip((1-q)/(.06 if d['rings'] else .22),0,1); m[...,3]*=e*e*(3-2*e) if not d['rings'] else e; o.append(cv2.resize(m.round().astype(np.uint8),(160,160),interpolation=cv2.INTER_AREA))
    print(list(N)); webp(np.vstack([np.hstack(o[i:i+5]) for i in range(0,20,5)]),'mundos',80)
# ------------------------------------------------ la órbita de Hoy, por capas
TOP=54; CUT=slice(TOP*K,(54+358)*K)
def orbita():
    import art
    for k,n in (('9','alba'),('14','dia'),('19','ocaso'),('23','noche')):
        s=gl('nebula','hn',w,h,seed=6.1,calm=0.,**NEB[k])[...,:3]; lu=s.max(2,keepdims=True); s=s*np.clip(lu/.55,0,1)**.55*(.27 if k!='14' else .21)+s*(lu>.9)*.25; s=s+np.array({'9':(.006,.008,.022),'14':(.004,.010,.030),'19':(.012,.006,.020),'23':(.004,.006,.020)}[k])*(1.2-.5*(Y/HH)[...,None])
        rr=np.hypot(X-PC[0],Y-PC[1])
        if k=='23':
            an=np.arctan2(X-PC[0],PC[1]-Y); nn=noise1(an*26,3); cur=np.clip((rr-PR)/34,0,1); au=np.where(rr>PR,np.exp(-cur*3.0)*np.clip(nn,0,1)**1.4*(1-np.exp(-(rr-PR)/2)),0)*np.exp(-((X-150)/135)**2); s=s+au[...,None]*(np.array((.08,.95,.55))*(1-cur[...,None])+np.array((.45,.18,.95))*cur[...,None])*.95
            m=gl('planet','hm',300,300,cs=0.,kind=3.,seed=5.,spin=.5,zoom=.60,rings=0.,L0=(-.55,.35,.62),c1=(.34,.35,.40),c2=(.62,.62,.66),c3=(.80,.80,.82),atm=(.5,.6,.9),tilt=(.2,.1),off=(0.,0.)); put(s,m,300,150,58,1.)
        im=np.clip(aces(bloom(s)*.78)**(1/2.2)*255+np.random.default_rng(1).normal(0,.5,s.shape[:2]+(1,)),0,255).astype(np.uint8)[CUT]; webp(cv2.resize(im,(1170,1074),interpolation=cv2.INTER_AREA),f'cielo_{n}',82)
        L=SUN[k][2] if SUN[k] else (.25,.50,-.85); atm={'9':(.42,.62,1.),'14':(.22,.52,1.),'19':(.95,.48,.34),'23':(.10,.42,.62)}[k]
        p=gl('planet','hp',w,h,kind=0.,seed=2.1,cs=5.5,spin=2.2+U[k]*.9,zoom=PR/(HH/2),rings=0.,L0=L,c1=(.010,.055,.16),c2=(.07,.14,.045),c3=(.25,.19,.11),atm=atm,tilt=(.30,.10),off=(0.,(HH/2-PC[1])/PR))
        c=p[...,:3]*{'9':.50,'14':.55,'19':.48,'23':1.}[k]*(np.array((.30,.34,.46)) if k=='23' else 1.)
        c=c*(1-.80*np.clip((Y-278)/46,0,1)*p[...,3])[...,None]; cc=bloom(c,((1.2,.10),(5,.07),(14,.05))); g=aces(cc*.78)**(1/2.2); al=np.maximum(p[...,3],np.clip(g.max(2)*1.05-.02,0,1)); rgb=np.where(p[...,3:]>.999,g,np.clip(g/np.maximum(al,1e-3)[...,None],0,1))
        a=(np.dstack([rgb,al])*255).round().astype(np.uint8)[CUT]; webp(cv2.resize(a,(780,716),interpolation=cv2.INTER_AREA),f'globo_{n}',78)
    N=600; y,x=np.mgrid[0:N,0:N].astype(np.float32); x=(x-N/2)/2.; y=(y-N/2)/2.; d=np.hypot(x,y); an=np.arctan2(y,x); v=np.exp(-(d/5.5)**2)*42+np.exp(-(d/13)**2)*3.2+.55/(1+(d/11)**2)
    for i in range(4): q=np.abs(np.sin(an-(.26+i*math.pi/4)))*d; v+=np.exp(-(q/.55)**2)*np.exp(-d/(20 if i%2 else 11))*1.9
    v+=np.exp(-(y/.8)**2)*np.exp(-np.abs(x)/45)*.75; v=cv2.GaussianBlur(v,(0,0),1)+cv2.GaussianBlur(v,(0,0),10)*.06; g=aces(v*.78)**(1/2.2)*np.clip((150-d)/40,0,1)**1.5; webp((np.dstack([np.ones((N,N,3)),g])*255).astype(np.uint8),'destello',75)
def nebulosa():
    b=gl('nebula','bgp',720,1558,seed=3.3,calm=.72,cA=(.04,.17,.60),cB=(.22,.13,.62),cC=(.34,.38,.80),core=(.72,1.72))[...,:3]; webp(dev(b,.36,1.2),'nebulosa',82)
def resto():
    c=gl('hole','hole',1170,780,inc=.17,zoom=.96,spin=1.)[...,:3]; H=780; y=np.arange(H)[:,None]/H; f=np.clip(np.minimum(y/.16,(1-y)/.20),0,1); x=np.arange(1170)[None]/1170; f=f*np.clip(np.minimum(x,1-x)/.06,0,1); f=f*f*(3-2*f); webp(cv2.resize(np.dstack([dev(c,.80,2.),(f*255).astype(np.uint8)]),(900,600),interpolation=cv2.INTER_AREA),'agujero',84)
    sprite(gl('station','st',1170,640,rot=(.42,-.5,.10),zoom=.66),'out/s.png',.80,1.2); webp(cv2.resize(rgba('out/s.png'),(900,492),interpolation=cv2.INTER_AREA),'estacion',78)
    R=[]
    for i in range(6): sprite(gl('rock','rk',300,300,seed=1.3+i*1.7,L0=(-.7,.6,.4),rot=(.4+i,.8+i*1.3,0.)),'out/r.png',.80,.5,((1.5,.03),)); R.append(rgba('out/r.png'))
    webp(np.hstack([cv2.resize(r,(180,180),interpolation=cv2.INTER_AREA) for r in R[:4]]),'rocas',84)
    # el cinturón: un anillo de rocas pequeñas en perspectiva, con polvo
    W,H=760,560; im=np.zeros((H,W,4),np.float32); y,x=np.mgrid[0:H,0:W].astype(np.float32); e=np.hypot((x-W/2)/(W*.44),(y-H/2)/(H*.40)); du=np.exp(-((e-.98)/.11)**2)*.20; im[...,:3]=np.array((.74,.58,.50))*du[...,None]; im[...,3]=du
    q=np.random.default_rng(4); L_=[]
    for _ in range(330): a=q.uniform(0,2*math.pi); L_.append((math.sin(a),a,q.normal(.98,.085),q.uniform(9,30)*(1+math.sin(a)*.38),int(q.integers(0,6)),q.uniform(0,360)))
    for s_,a,d,z,i,ro in sorted(L_):
        cx,cy=W/2+W*.44*d*math.cos(a),H/2+H*.40*d*s_; n=max(4,int(z)); m=cv2.getRotationMatrix2D((150,150),ro,1); r=cv2.resize(cv2.warpAffine(R[i].astype(np.float32)/255,m,(300,300)),(n,n),interpolation=cv2.INTER_AREA); x0,y0=int(cx-n/2),int(cy-n/2)
        if x0<0 or y0<0 or x0+n>W or y0+n>H: continue
        br=.55+.45*(s_*.5+.5); al=r[...,3:]; t=im[y0:y0+n,x0:x0+n]; t[...,:3]=t[...,:3]*(1-al)+r[...,:3]*al*br; t[...,3:]=t[...,3:]*(1-al)+al
    al=im[...,3:]; webp((np.dstack([np.clip(im[...,:3]/np.maximum(al,1e-3),0,1),al])*255).astype(np.uint8),'cinturon',78)
if __name__=='__main__':
    for f in (sys.argv[1:] or ['nave','mundos','orbita','nebulosa','resto']): globals()[f]()
