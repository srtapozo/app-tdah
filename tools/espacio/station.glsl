uniform vec3 rot; uniform float zoom;
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
float cap(vec3 p,float l,float r){p.x-=clamp(p.x,-l,l);return length(p)-r;}
float cyl(vec3 p,float l,float r){vec2 d=vec2(length(p.yz)-r,abs(p.x)-l);return min(max(d.x,d.y),0.)+length(max(d,0.))-.012;}
float bx(vec3 p,vec3 b){vec3 d=abs(p)-b;return min(max(d.x,max(d.y,d.z)),0.)+length(max(d,0.));}
vec2 map(vec3 p){vec2 o=vec2(length(p*vec3(1,1.12,1))-.60,1.);
 // anillo habitable
 vec3 t=p;float tr=length(t.xz);float to=max(abs(tr-1.02)-.085,abs(t.y)-.095)-.03;o=U(o,vec2(to,2.));
 float an=atan(t.z,t.x),se=6.2831853/6.;an=mod(an+se*.5,se)-se*.5;vec3 q=vec3(tr*cos(an),t.y,tr*sin(an));o=U(o,vec2(cyl(q-vec3(.78,0,0),.22,.045),3.));
 o=U(o,vec2(cyl(vec3(p.y-.0,p.x,p.z),.98,.105),1.));o=U(o,vec2(cyl(vec3(p.y-.80,p.x,p.z),.10,.20),3.));o=U(o,vec2(cyl(vec3(p.y+.82,p.x,p.z),.12,.19),3.));
 // brazo y paneles
 vec3 a=p;a.x=abs(a.x);o=U(o,vec2(cyl(a-vec3(1.9,0,0),.95,.040),3.));vec3 w=a-vec3(2.28,0,0);w.y=abs(w.y)-.60;o=U(o,vec2(bx(w,vec3(.55,.50,.010)),4.));o=U(o,vec2(bx(w,vec3(.018,.52,.022)),3.));
 // parabólica
 vec3 d=p-vec3(.0,1.16,.0);float ds=abs(length(d-vec3(-.05,.22,.20))-.30)-.008;ds=max(ds,dot(d-vec3(0,0,0),normalize(vec3(-.2,.75,.65)))-.07);o=U(o,vec2(ds*.9,1.));
 vec3 l=p;l.x=abs(l.x);o=U(o,vec2(length(l-vec3(2.84,0,0))-.03,7.));o=U(o,vec2(length(p-vec3(0,-1.03,0))-.035,8.));return o;}
vec3 nrm(vec3 p){vec2 e=vec2(.0013,-.0013);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
float sh(vec3 o,vec3 d){float t=.03,r=1.;for(int i=0;i<60;i++){float h=map(o+d*t).x;r=min(r,12.*h/t);t+=clamp(h,.012,.25);if(r<.004||t>5.)break;}return clamp(r,0.,1.);}
vec3 env(vec3 d){return vec3(1.,.95,.88)*(pow(max(dot(d,normalize(vec3(-.55,.55,.62))),0.),30.)*6.+.5*smoothstep(.6,.95,dot(d,normalize(vec3(-.8,.3,.5)))))+vec3(.35,.14,.65)*pow(max(dot(d,normalize(vec3(.9,.1,-.2))),0.),3.)*.9+vec3(.05,.16,.42)*smoothstep(.1,-.9,d.y)*.9+vec3(.012,.014,.03);}
void main(){vec3 acc=vec3(0);float al=0.;mat3 I=transpose(rz(rot.z)*rx(rot.x)*ry(rot.y));for(int j=0;j<2;j++)for(int i=0;i<2;i++){vec2 uv=(gl_FragCoord.xy+O+(vec2(i,j)+.5)*.5-.5-.5*R)/R.x*2./zoom;vec3 ro=I*vec3(uv*1.1,10.),rd=I*normalize(vec3(uv*.09,-1.));float t=5.,id=0.;bool hit=false;for(int k=0;k<140;k++){vec2 m=map(ro+rd*t);if(m.x<.001){hit=true;id=m.y;break;}t+=m.x*.92;if(t>15.)break;}
 if(!hit)continue;vec3 p=ro+rd*t,n=nrm(p),alb=vec3(.80,.81,.86),em=vec3(0);float rg=.36,met=0.,ln=0.;float tr=length(p.xz),an=atan(p.z,p.x);
 if(id<1.5){if(length(p)<.75){ln=smoothstep(.008,.003,abs(p.y-.20))+smoothstep(.008,.003,abs(p.y+.20))+smoothstep(.008,.003,abs(sin(an*4.))*tr/4.)*step(.2,abs(p.y));float wi=step(abs(p.y),.055)*step(abs(fract(an*3.1831)-.5),.33);em=vec3(1.,.72,.38)*wi*2.3;alb=mix(alb,vec3(.02),wi);ln+=smoothstep(.006,.002,abs(abs(p.y)-.09));}}
 else if(id<2.5){float wi=step(abs(p.y),.030)*step(abs(fract(an*6.366)-.5),.30)*step(1.02,tr);em=vec3(1.,.74,.42)*wi*2.6;alb=mix(alb,vec3(.03),wi);ln=smoothstep(.007,.002,abs(sin(an*6.))*tr/6.);alb=mix(alb,vec3(.95,.42,.16),step(.075,abs(p.y))*step(1.06,tr)*.9);}
 else if(id<3.5){alb=vec3(.55,.57,.64);met=1.;rg=.28;}
 else if(id<4.5){vec2 w=vec2(abs(p.x)-2.28,abs(p.y)-.60);vec2 c=abs(fract(w*vec2(5.45,8.))-.5);float gr=smoothstep(.44,.48,max(c.x,c.y));alb=mix(vec3(.012,.035,.13)*(1.+.6*h3(vec3(floor(w*vec2(5.45,8.)),2.))),vec3(.40,.42,.50),gr);rg=.16;met=.35;}
 else em=(id<7.5?vec3(1.,.25,.18):vec3(.25,1.,.5))*7.;
 alb*=1.-.6*clamp(ln,0.,1.);vec3 L=normalize(vec3(-.62,.55,.62)),v=-rd,H=normalize(L+v);float nl=max(dot(n,L),0.),nv=max(dot(n,v),.02),nh=max(dot(n,H),0.),a2=pow(rg,4.),D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));vec3 F0=mix(vec3(.045),alb,met),Fr=F0+(1.-F0)*pow(1.-nv,5.)*(1.-rg*.6);float s=sh(p+n*.012,L),ao=clamp(.3+.7*map(p+n*.12).x/.12,0.,1.);
 vec3 c=alb*(1.-met)*nl*s*1.8*vec3(1.,.96,.9)+F0*min(D,40.)*nl*s*.55;c+=alb*(1.-met)*(vec3(.30,.13,.62)*max(dot(n,normalize(vec3(.92,.1,-.35))),0.)*.6+vec3(.03,.07,.17)*(.8-.6*n.y)*ao*1.3);c+=env(reflect(rd,n))*Fr*ao*(met>.5?1.5:1.1)*(id>3.5&&id<4.5?3.2:1.);acc+=c*mix(.6,1.,ao)+em;al+=1.;}F=vec4(acc*.25,al*.25);}
