uniform vec3 rot, hull, fin, tr1, tr2; uniform float zoom, thr, mode; uniform vec2 off;
// perfil del casco: una ojiva limpia
float rad(float y){float a=clamp((y-.05)/1.45,0.,1.);float up=.43*pow(max(1.-a*a,0.),.78);float b=clamp((.05-y)/1.2,0.,1.);return y>.05?up:.43-.12*b*b;}
float poly(vec2 p){vec2 v[6]=vec2[6](vec2(.26,-.28),vec2(.28,-1.06),vec2(.50,-1.16),vec2(.86,-1.56),vec2(.90,-1.20),vec2(.66,-.72));float d=dot(p-v[0],p-v[0]),s=1.;for(int i=0,j=5;i<6;j=i,i++){vec2 e=v[j]-v[i],w=p-v[i],b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d);}
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
vec2 map(vec3 p){float r=length(p.xz);float y=clamp(p.y,-1.16,1.49);float body=max((r-rad(y))*.80,max(p.y-1.495,-1.16-p.y));
 vec3 q=p;float an=atan(q.z,q.x);float sec=6.2831853/4.;an=mod(an+sec*.5,sec)-sec*.5;q.xz=r*vec2(cos(an),sin(an));
 float th=.030*(1.-.45*clamp((q.x-.3)/.6,0.,1.));vec2 w=vec2(poly(q.xy),abs(q.z)-th);float f=min(max(w.x,w.y),0.)+length(max(w,0.))-.014;
 vec2 o=vec2(body,1.);o.x=sm(body,f,.05);if(f<body)o.y=2.;
 // anillos y banda
 float ring=length(vec2(r-rad(-1.10)-.006,p.y+1.10))-.030;o=U(o,vec2(ring,3.));
 // tobera acampanada
 float ny=clamp((-1.14-p.y)/.34,0.,1.);float nr=.17+.13*sqrt(ny);float noz=max(abs(r-nr)-.016,max(p.y+1.14,-1.48-p.y))*.8;o=U(o,vec2(noz,4.));
 float cup=max(r-.16,abs(p.y+1.17)-.02);o=U(o,vec2(cup,4.));
 // ojo de buey
 vec3 c=p-vec3(0.,.42,rad(.42)+.005);float wr=max(abs(length(c.xy)-.186)-.017,abs(c.z+.07)-.085)-.014;o=U(o,vec2(wr,5.));
 vec3 g=c-vec3(0,0,-.13);float gl=length(g)-.215;gl=max(gl,length(c.xy)-.18);o=U(o,vec2(gl,6.));
 // dos luces de posición y antena
 o=U(o,vec2(length(vec3(abs(p.x)-.405,p.y+.32,p.z-.12))-.028,7.));
 o=U(o,vec2(max(r-.012,abs(p.y-1.56)-.12),3.));o=U(o,vec2(length(p-vec3(0,1.69,0))-.026,7.));return o;}
vec3 nrm(vec3 p){vec2 e=vec2(.0012,-.0012);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
float sh(vec3 o,vec3 d){float t=.02,r=1.;for(int i=0;i<48;i++){float h=map(o+d*t).x;r=min(r,9.*h/t);t+=clamp(h,.01,.2);if(r<.005||t>4.)break;}return clamp(r,0.,1.);}
vec3 env(vec3 d){float k=pow(max(dot(d,normalize(vec3(-.55,.55,.62))),0.),26.)*7.;float soft=smoothstep(.55,.95,dot(d,normalize(vec3(-.85,.25,.45))))*.9;vec3 c=vec3(1.,.96,.90)*(k+soft);c+=vec3(.42,.16,.75)*pow(max(dot(d,normalize(vec3(.9,.15,-.25))),0.),3.)*.9;c+=vec3(.05,.30,.55)*pow(max(dot(d,normalize(vec3(.2,-.8,.3))),0.),2.)*.55;return c+vec3(.012,.014,.03);}
vec3 shade(vec3 ro,vec3 rd,float t,float id){vec3 p=ro+rd*t,n=nrm(p);float r=length(p.xz);vec3 alb=hull;float ro_=.34,met=0.,line=0.,emi=0.;vec3 em=vec3(0);
 if(id<1.5){float an=atan(p.z,p.x);float pl=min(min(abs(p.y-.86),abs(p.y+.12)),min(abs(p.y+.62),abs(p.y-.02-.0)));float vl=abs(sin(an*3.+.5))*r/3.;
   if(p.y>.90){alb=fin;} if(p.y<-.66&&p.y>-.86)alb=fin; line=smoothstep(.007,.002,abs(p.y-.90))+smoothstep(.006,.002,abs(p.y+.12))+smoothstep(.006,.002,abs(p.y+.52))+smoothstep(.006,.002,vl)*step(p.y,-.12)*step(-.52,p.y)+smoothstep(.006,.002,abs(p.y+.66))+smoothstep(.006,.002,abs(p.y+.86));
   float rv=smoothstep(.006,.003,length(vec2((fract(an*6.366)-.5)*r/6.366,min(abs(p.y+.16),min(abs(p.y+.48),abs(p.y-.86))))));line=max(line,rv*.6);
   alb*=.94+.10*fbm(vec3(an*3.,p.y*7.,1.),3);}
 else if(id<2.5){alb=fin;line=smoothstep(.006,.002,abs(poly(vec2(r,p.y))+.055))*.8;alb=mix(alb,hull,smoothstep(.0,.01,-(poly(vec2(r,p.y))+.06))*.0);}
 else if(id<3.5){alb=vec3(.60,.62,.68);met=1.;ro_=.24;}
 else if(id<4.5){alb=vec3(.20,.20,.235);met=1.;ro_=.36;float in_=smoothstep(-1.14,-1.50,p.y);emi=step(dot(n.xz,p.xz),0.);em=tr1*emi*7.*thr*(1.1-.7*in_)+tr1*.55*thr*smoothstep(-1.40,-1.49,p.y);}
 else if(id<5.5){alb=vec3(.72,.74,.80);met=1.;ro_=.20;}
 else if(id<6.5){alb=vec3(.012,.05,.075);ro_=.06;vec2 c=vec2(p.x,p.y-.42);em=vec3(.10,.62,.85)*(.16+.55*smoothstep(.20,.0,length(c-vec2(.035,-.05))))+vec3(1.,.72,.38)*.35*smoothstep(.10,.0,length(c-vec2(-.05,-.10)));}
 else {em=(p.y>1.?vec3(1.,.22,.18):(p.x<0.?vec3(1.,.25,.18):vec3(.2,1.,.45)))*7.;}
 alb*=1.-.72*clamp(line,0.,1.);
 vec3 L=normalize(vec3(-.62,.55,.62)),v=-rd,H=normalize(L+v);float nl=max(dot(n,L),0.),nv=max(dot(n,v),.02),nh=max(dot(n,H),0.);float a2=pow(ro_,4.);float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.));float k=pow(ro_+1.,2.)/8.;float G=nl/(nl*(1.-k)+k)*nv/(nv*(1.-k)+k);
 vec3 F0=mix(vec3(.045),alb,met);vec3 Fr=F0+(1.-F0)*pow(1.-nv,5.)*(1.-ro_*.6);float s=sh(p+n*.012,L);float ao=clamp(.35+.65*map(p+n*.10).x/.10,0.,1.);
 vec3 c=alb*(1.-met)*nl*s*1.75*vec3(1.,.965,.91)+F0*D*G/(4.*nv+.01)*s*2.2;
 // luz de relleno: nebulosa por la derecha, azul por abajo y el fuego propio
 float rim=max(dot(n,normalize(vec3(.92,.10,-.35))),0.);c+=alb*(1.-met)*(vec3(.30,.13,.62)*rim*.62+vec3(.035,.060,.135)*(.8-.5*n.y)*ao*1.25);
 float fd=length(p-vec3(0,-1.9,0));vec3 fl=normalize(vec3(0,-1.9,0)-p);c+=(alb*(1.-met)*.9+F0*.6)*tr1*max(dot(n,fl),0.)*thr*1.9/(fd*fd*1.6+.12)*ao;
 vec3 rf=reflect(rd,n);c+=env(rf)*Fr*ao*mix(1.,.55,ro_)*(met>.5?1.7:1.)*(id>5.5&&id<6.5?2.2:1.);return c*mix(.65,1.,ao)+em;}
// chorro: densidad con diamantes de choque, turbulencia y núcleo
vec4 plume(vec3 p){float y=-1.44-p.y;if(y<0.)return vec4(0);float L=2.1*thr+.15;float u=y/L;if(u>1.25)return vec4(0);float r=length(p.xz);
 float wob=(fbm(vec3(p.xz*5.,p.y*3.+4.),3)-.5)*u*.34;r+=wob;float w=(.215+.10*u)*(1.-.60*u*u)*(1.+.13*cos(y*11.5)*exp(-u*2.6));
 float body=exp(-pow(r/w,2.)*2.3)*pow(max(1.-u*.80,0.),1.7);float core=exp(-pow(r/(w*.44),2.)*2.)*pow(max(1.-u*1.05,0.),1.4);
 float dia=exp(-pow(r/(w*.34),2.)*2.)*pow(.5+.5*cos(y*11.5+3.1),7.)*exp(-u*3.2);float tx=.65+.7*fbm(vec3(p.xz*9.,p.y*5.5),4);
 vec3 c=mix(tr1,tr2,smoothstep(.0,.9,u+.25*r/w))*body*tx*3.0+mix(vec3(1.,.97,.92),tr1,.25)*core*6.5+vec3(1.,.98,.95)*dia*9.;return vec4(c,1.);}
void main(){vec3 acc=vec3(0);float al=0.;const int AA=2;mat3 M=rz(rot.z)*rx(rot.x)*ry(rot.y);mat3 I=transpose(M);
 for(int j=0;j<AA;j++)for(int i=0;i<AA;i++){vec2 px=gl_FragCoord.xy+O+(vec2(i,j)+.5)/float(AA)-.5;vec2 uv=(px-.5*R)/R.y*2./zoom-off;
  vec3 ro=I*vec3(uv*.72,8.),rd=I*normalize(vec3(uv*.28*1./8.*1.,-1.));float t=5.,id=0.;bool hit=false;if(mode<1.5)for(int k=0;k<110;k++){vec2 m=map(ro+rd*t);if(m.x<.0009){hit=true;id=m.y;break;}t+=m.x*.9;if(t>12.)break;}
  vec3 c=vec3(0);if(hit){c=shade(ro,rd,t,id);al+=1.;}float te=hit?t:12.;vec3 e=vec3(0);float ds=.045,j0=h1(dot(px,vec2(.13,.71)));if(mode<.5||mode>1.5)for(float s=5.;s<te&&s<11.5;s+=ds){vec3 q=ro+rd*(s+ds*j0);if(q.y<-1.42&&length(q.xz)<1.)e+=plume(q).rgb*ds;}c+=e*thr;acc+=c;}
 float n=float(AA*AA);F=vec4(acc/n,al/n);}
