uniform float seed, calm; uniform vec3 cA, cB, cC; uniform vec2 core;
vec3 stars(vec2 p,float sc,float dens,float mn){vec2 g=floor(p*sc),f=fract(p*sc);vec3 c=vec3(0);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(i,j),r=h22(g+o+sc*7.+seed),q=h22(g+o+sc*13.+seed+5.);if(q.x>dens)continue;float d=length(o+r-f)/sc;float m=pow(q.y,7.)*1.+mn;vec3 t=mix(vec3(1.,.78,.58),vec3(.62,.78,1.),smoothstep(.1,.9,r.y));c+=t*m*exp(-d*d/(2.*pow(.00075+.0011*m,2.)));}return c;}
void main(){vec2 px=gl_FragCoord.xy+O;vec2 p=px/R.x;float H=R.y/R.x;vec3 col=vec3(0);
 vec3 q=vec3(p*1.5,seed);vec3 w=vec3(fbm(q*1.3,5),fbm(q*1.3+5.2,5),fbm(q*1.3+9.7,4));vec3 w2=vec3(fbm(q*1.1+w*2.2,6),fbm(q*1.1+w*2.2+3.3,6),0.);
 float band=exp(-pow((p.y-core.y-(p.x-core.x)*.55)/.42,2.));float T=1.;
 for(int i=0;i<14;i++){float z=float(i)/14.;vec3 s=q+vec3((p-core)*z*.35,z*.9)+(w2-.5)*1.5;float d=fbm(s*1.35,7);float fil=ridge(s*2.1+w,6);
  float gas=smoothstep(.44,.82,d)*band,dust=smoothstep(.50,.78,fbm(s*2.3+w*1.5+20.,6))*band;float L=exp(-length(p-core)*2.1);
  vec3 e=mix(cA,cB,smoothstep(.25,.75,w2.x+z*.2-.1));e=mix(e,cC,L*.75);col+=T*e*gas*(.25+1.6*fil*fil)*(.22+1.5*L)*.16;T*=exp(-dust*.33-gas*.03);}
 float fade=mix(1.,smoothstep(.0,.85,p.y/H),calm);col*=fade;
 vec3 st=stars(p,26.,.42,.03)+stars(p+3.1,55.,.30,.014)+stars(p+7.7,11.,.13,.28);col+=st*mix(1.,.55,step(.01,calm))*mix(.35,1.,T)*mix(1.,.05+.95*pow(fade,1.6),step(.01,calm));
 col+=mix(vec3(.0042,.0052,.0135),vec3(.0055,.0045,.016),p.y/H);F=vec4(col,1.);}
