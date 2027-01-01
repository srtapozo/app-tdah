import subprocess, os, math, sys
from dev import *
ENV=dict(os.environ)
def gl(sh, name, w, h, **u):
    f=f'{name}.f32'; a=['node','gl.cjs',sh+'.glsl',f,str(w),str(h)]+[f"{k}={','.join(str(x) for x in (v if isinstance(v,(tuple,list)) else (v,)))}" for k,v in u.items()]
    r=subprocess.run(a,env=ENV,capture_output=True,text=True); assert r.returncode==0,(r.stdout,r.stderr); return load(f,w,h)
WH=(.82,.83,.88); OR=(.93,.30,.12)
def ship(name,w,h,ang=0,zoom=.8,off=(0,0),hull=WH,fin=OR,tr1=(1.,.46,.14),tr2=(.9,.14,.10),thr=1.,rx_=.10,ry_=-.34): return gl('ship',name,w,h,rot=(rx_,ry_,ang),hull=hull,fin=fin,tr1=tr1,tr2=tr2,zoom=zoom,thr=thr,mode=0.,off=off)
def sprite(a,out,ex=.62,k=1.,bl=((1.5,.10),(6,.08),(20,.05))):
    """con transparencia: el resplandor se suma al fondo"""
    c=bloom(a[...,:3],bl,k); s=aces(c*ex)**(1/2.2); al=np.clip(np.maximum(a[...,3],s.max(2)),0,1); edge=np.minimum(np.minimum(np.arange(a.shape[0]),np.arange(a.shape[0])[::-1])[:,None],np.minimum(np.arange(a.shape[1]),np.arange(a.shape[1])[::-1])[None])/(a.shape[1]*.06); al=al*np.clip(edge,0,1)**.8
    rgb=np.clip(s/np.maximum(al,1e-3)[...,None],0,1); rgb=np.where(a[...,3:]>.999,s,rgb); cv2.imwrite(out,(np.dstack([rgb[...,::-1],al])*255).round().astype(np.uint8))
# ---------------------------------------------------------------- órbita de hoy
HW,HH,K=390,412,3; w,h=HW*K,HH*K; yy,xx=np.mgrid[0:h,0:w].astype(np.float32); X,Y=(xx+.5)/K,(yy+.5)/K
PR,PC=360,(195,630)     # radio y centro del planeta: el horizonte queda a 230
AR=PR+66
NEB={'9':dict(cA=(.10,.30,.62),cB=(.55,.26,.50),cC=(1.,.66,.42),core=(.30,.42)),'14':dict(cA=(.06,.30,.72),cB=(.20,.24,.75),cC=(.62,.80,1.),core=(.62,.62)),'19':dict(cA=(.20,.14,.66),cB=(.72,.16,.46),cC=(1.,.46,.22),core=(.78,.45)),'23':dict(cA=(.04,.20,.48),cB=(.24,.10,.55),cC=(.35,.45,.95),core=(.35,.72))}
SUN={'9':(74,266,(-.72,.60,-.26),(1.,.80,.56)),'14':(244,150,(.14,.95,-.27),(1.,.96,.90)),'19':(326,272,(.74,.58,-.27),(1.,.58,.28)),'23':None}
U={'9':1/15,'14':.4,'19':11/15,'23':.93}
def hero(k):
    n=gl('nebula','hn',w,h,seed=6.1,calm=0.,**NEB[k])[...,:3]; lu=n.max(2,keepdims=True); n=n*np.clip(lu/.55,0,1)**.55*(.27 if k!='14' else .21)+n*(lu>.9)*.25
    L=SUN[k][2] if SUN[k] else (.25,.50,-.85); atm={'9':(.42,.62,1.),'14':(.22,.52,1.),'19':(.95,.48,.34),'23':(.10,.42,.62)}[k]
    p=gl('planet','hp',w,h,kind=0.,seed=2.1,cs=5.5,spin=2.2+U[k]*.9,zoom=PR/(HH/2),rings=0.,L0=L,c1=(.010,.055,.16),c2=(.07,.14,.045),c3=(.25,.19,.11),atm=atm,tilt=(.30,.10),off=(0.,(HH/2-PC[1])/PR))
    n+=np.array({'9':(.006,.008,.022),'14':(.004,.010,.030),'19':(.012,.006,.020),'23':(.004,.006,.020)}[k])*(1.2-.5*(Y/HH)[...,None])
    A=p[...,3:]; pl=p[...,:3]*({'9':.50,'14':.55,'19':.48,'23':1.}[k])*(np.where((p[...,:3]>0),1,1) if k!='23' else np.array((.30,.34,.46))); c=n*(1-A)+pl
    rr=np.hypot(X-PC[0],Y-PC[1])
    if SUN[k]:
        sx,sy,_,sc=SUN[k]; sc=np.array(sc,np.float32); d=np.hypot(X-sx,Y-sy); oc=(1-A); core=np.exp(-(d/5.5)**2)*42+np.exp(-(d/13)**2)*3.2
        c+=core[...,None]*(sc*.35+.65)*oc; halo=.85/(1+(d/11)**2)+.055*np.exp(-d/70); c+=halo[...,None]*(sc*np.array((.95,.90,1.05)))*(oc*.72+.28)
        ang=np.arctan2(Y-sy,X-sx); sp=np.zeros_like(d)
        for i in range(4):   # destello de seis puntas fino y uno anamórfico
            t=ang-(.26+i*math.pi/4); q=np.abs(np.sin(t))*d; sp+=np.exp(-(q/.55)**2)*np.exp(-d/(20 if i%2 else 11))*1.9
        sp+=np.exp(-((Y-sy)/.8)**2)*np.exp(-np.abs(X-sx)/60)*.75; c+=sp[...,None]*(sc*.6+.4)*(oc*.8+.2)
        # horizonte encendido hacia el sol
        lim=np.exp(-np.abs(rr-PR)/3.2)*np.exp(-((X-sx)/95)**2); c+=lim[...,None]*np.array(atm)*2.6
    else:   # noche: aurora y luna
        an=np.arctan2(X-PC[0],PC[1]-Y); nn=noise1(an*26,3); cur=np.clip((rr-PR)/34,0,1); au=np.where(rr>PR,np.exp(-cur*3.0)*np.clip(nn,0,1)**1.4*(1-np.exp(-(rr-PR)/2)),0)*np.exp(-((X-150)/135)**2)
        c+=au[...,None]*(np.array((.08,.95,.55))*(1-cur[...,None])+np.array((.45,.18,.95))*cur[...,None])*.95
        m=gl('planet','hm',300,300,kind=3.,seed=5.,spin=.5,zoom=.60,rings=0.,L0=(-.55,.35,.62),c1=(.34,.35,.40),c2=(.62,.62,.66),c3=(.80,.80,.82),atm=(.5,.6,.9),tilt=(.2,.1),off=(0.,0.)); put(c,m,312,128,300/K*.62,1.0)
    # recorrido: lo hecho brilla, lo que queda son puntos
    an=np.arctan2(X-PC[0],PC[1]-Y); a0,a1=-.395,.395; u=(an-a0)/(a1-a0); dr=np.abs(rr-AR); uu=U[k]; us=uu-.085
    ln=np.exp(-(dr/.75)**2)*((u>0)&(u<us))*np.clip(u/.06,0,1); gl_=np.exp(-dr/4.2)*((u>0)&(u<us)); tc=np.array((.45,.78,1.)); c+=(ln*1.5+gl_*.16*np.clip(u/us if us>0 else 0,0,1))[...,None]*tc
    for t in np.linspace(0,1,40):
        if t<uu+.07: continue
        a=a0+(a1-a0)*t; c+=(np.exp(-(((X-PC[0]-AR*math.sin(a))**2+(Y-PC[1]+AR*math.cos(a))**2)/.9**2))*.75)[...,None]*np.array((.72,.80,1.))
    for t,s,co in ((0,3.,(1.,.78,.36)),(1,3.6,(.72,.76,1.))):
        a=a0+(a1-a0)*t; d=np.hypot(X-PC[0]-AR*math.sin(a),Y-PC[1]+AR*math.cos(a)); c+=((d<s)*1.0+np.exp(-d/5)*.55)[...,None]*np.array(co)
    c*=(1-.80*np.clip((Y-278)/46,0,1)*A[...,0])[...,None]
    a=a0+(a1-a0)*uu; s=ship('hs',900,420,-(math.pi/2+a),zoom=.80,off=(.95*math.cos(a),-.95*math.sin(a)),thr=1.25); put(c,s,PC[0]+AR*math.sin(a)-20*math.cos(a),PC[1]-AR*math.cos(a)-20*math.sin(a),118,1.0)
    c=bloom(c,((1.2,.10),(5,.07),(18,.05),(60,.03)),1.)
    f=np.clip((HH-Y)/64,0,1)[...,None]; f=f*f*(3-2*f); rgb=aces(c*.78)**(1/2.2); cv2.imwrite(f'hero{k}.png',(np.clip(np.dstack([rgb[...,::-1],f]),0,1)*255+.0).astype(np.uint8))
def noise1(x,s):
    r=np.random.default_rng(s).random(4096); i=np.floor(x).astype(int); f=x-i; f=f*f*(3-2*f); a=lambda q:r[q%4096]*(1-f)+r[(q+1)%4096]*f
    return a(i)*.6+(lambda y:(lambda j,g:r[(j+77)%4096]*(1-g)+r[(j+78)%4096]*g)(np.floor(y).astype(int),y-np.floor(y)))(x*3.1)*.4
def put(c,s,cx,cy,wpt,g):
    W=int(wpt*K); H=int(s.shape[0]*W/s.shape[1]); z=cv2.resize(s,(W,H),interpolation=cv2.INTER_AREA); x0,y0=int(cx*K-W/2),int(cy*K-H/2); a0,b0=max(0,-x0),max(0,-y0); a1,b1=min(W,c.shape[1]-x0),min(H,c.shape[0]-y0)
    if a1<=a0 or b1<=b0: return
    z=z[b0:b1,a0:a1]; r=c[y0+b0:y0+b1,x0+a0:x0+a1]; r[:]=r*(1-z[...,3:])+z[...,:3]*g
PL={ # cada módulo, su mundo
 'hogar':dict(kind=0.,seed=2.1,spin=.6,c1=(.012,.07,.20),c2=(.10,.20,.05),c3=(.36,.27,.14),atm=(.22,.52,1.),tilt=(.35,.2)),
 'cocina':dict(kind=5.,seed=3.7,spin=.2,c1=(.012,.10,.075),c2=(.06,.34,.17),c3=(.55,.72,.38),atm=(.25,.95,.55),tilt=(.2,.1)),
 'gastos':dict(kind=1.,seed=4.4,spin=.3,rings=1.,c1=(.50,.26,.09),c2=(.80,.52,.22),c3=(.95,.78,.50),atm=(1.,.66,.30),tilt=(-.38,.34)),
 'salud':dict(kind=5.,seed=8.2,spin=1.1,c1=(.36,.05,.14),c2=(.80,.24,.34),c3=(1.,.74,.72),atm=(1.,.42,.55),tilt=(.5,.2)),
 'estudio':dict(kind=2.,seed=6.3,spin=.4,c1=(.10,.34,.46),c2=(.46,.74,.84),c3=(.92,.98,1.),atm=(.35,.85,1.),tilt=(.1,.2)),
 'gente':dict(kind=4.,seed=1.9,spin=.8,c1=(.09,.06,.07),c2=(.26,.17,.13),c3=(1.,.62,.24),atm=(1.,.62,.28),tilt=(.3,.1)),
 'ocio':dict(kind=1.,seed=9.1,spin=.9,rings=1.,c1=(.24,.05,.38),c2=(.66,.14,.52),c3=(.98,.52,.72),atm=(.85,.35,1.),tilt=(.42,.30)),
 'proyectos':dict(kind=3.,seed=3.2,spin=.5,c1=(.34,.10,.04),c2=(.66,.26,.10),c3=(.88,.50,.28),atm=(1.,.45,.22),tilt=(.2,.1)),
 'objetivos':dict(kind=2.,seed=12.4,spin=.2,c1=(.12,.06,.36),c2=(.36,.24,.80),c3=(.84,.74,1.),atm=(.58,.42,1.),tilt=(.4,.2)),
 'luna':dict(kind=3.,seed=5.,spin=.5,c1=(.20,.21,.24),c2=(.46,.46,.50),c3=(.66,.66,.68),atm=(.5,.6,.9),tilt=(.2,.1))}
def planets(px=300):
    for k,d in PL.items():
        d={'rings':0.,**d}; a=gl('planet','pp',px,px,zoom=.44 if d['rings'] else .74,L0=(-.66,.50,.56),off=(0.,0.),**d); sprite(a,f'pl_{k}.png',.60,px/300)
TR=[('Fuego',(1.,.46,.14),(.9,.14,.10)),('Arcoíris',(.30,.95,.60),(.75,.25,1.)),('Polvo',(.40,.85,1.),(.25,.45,1.)),('Galaxia',(1.,.36,.72),(.38,.40,1.))]
if __name__=='__main__':
    q=sys.argv[1:] or ['hero','pl','ship','etc']
    if 'hero' in q: [hero(k) for k in NEB]
    if 'pl' in q: planets()
    if 'ship' in q:
        sprite(ship('sv',660,1120,-.10,zoom=.42,off=(0.,.95)),'ship_up.png',.64,1.)
        cols=[(WH,OR),((.90,.62,.16),(.50,.14,.85)),((.90,.42,.58),(.10,.55,.66)),((.30,.45,.88),(.90,.14,.24))]
        for i,((n,a,b),(hu,fi)) in enumerate(zip(TR,cols)): sprite(ship('sv',480,880,-.12,zoom=.405,off=(0.,1.02),hull=hu,fin=fi,tr1=a,tr2=b,ry_=-.34),f'tr{i}.png',.64,.8)
        s=ship('st_',400,400,0.,zoom=.42,off=(0.,.55),rx_=.0); sprite(s,'ship_s.png',.64,.5)
    if 'etc' in q:
        c=gl('hole','hole',1170,780,inc=.17,zoom=.96,spin=1.)[...,:3]; H=780; y=np.arange(H)[:,None]/H; f=np.clip(np.minimum(y/.14,(1-y)/.22),0,1); f=f*f*(3-2*f); x=np.arange(1170)[None]/1170; rgb=dev(c,.80,2.); cv2.imwrite('hole_a.png',np.dstack([rgb[...,::-1],(np.broadcast_to(f,(H,1170))*255).astype(np.uint8)]))
        sprite(gl('station','st',1170,640,rot=(.42,-.5,.10),zoom=.66),'station.png',.80,1.2)
        for i in range(6): sprite(gl('rock','rk',260,260,seed=1.3+i*1.7,L0=(-.7,.6,.4),rot=(.4+i,.8+i*1.3,0.)),f'rock{i}.png',.95,.5,((1.5,.03),))
        b=gl('nebula','bgp',585,1266,seed=3.3,calm=.72,cA=(.04,.17,.60),cB=(.22,.13,.62),cC=(.34,.38,.80),core=(.72,1.72))[...,:3]; cv2.imwrite('bg.jpg',dev(b,.36)[...,::-1],[cv2.IMWRITE_JPEG_QUALITY,92])
