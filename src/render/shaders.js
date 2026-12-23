// Alle GLSL-Programme. Farben arbeiten durchgehend mit vormultipliziertem Alpha.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
`;
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
float caus(vec2 uv,float t){vec2 p=mod(uv*6.2831,6.2831)-250.;vec2 i=p;float c=1.;for(int n=0;n<3;n++){float k=t*(1.-(3.5/float(n+1)));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005)));}c/=3.;c=1.17-pow(c,1.4);return min(pow(abs(c),8.),1.6);}
vec3 hsv(float h,float s,float v){vec3 k=clamp(abs(mod(h*6.+vec3(0,4,2),6.)-3.)-1.,0.,1.);return v*mix(vec3(1),k,s);}
vec3 hueShift(vec3 c,float a){const vec3 k=vec3(.57735);float ca=cos(a),sa=sin(a);return c*ca+cross(k,c)*sa+k*dot(k,c)*(1.-ca);}
vec3 voro(vec2 p){vec2 g=floor(p),f=fract(p);float d1=9.,d2=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y);vec2 r=o+vec2(h21(g+o),h21(g+o+7.7))-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=h21(g+o+3.3);}else if(d<d2)d2=d;}return vec3(sqrt(d1),sqrt(d2),id);}
`;
// Gemeinsame Beleuchtung: Sonne von oben, Umgebungslicht, Punktlichter, Kaustik.
const LIGHT = `
uniform float uTime; uniform vec3 uSun,uAmb,uRim,uFogA,uFogB; uniform float uCaus; uniform vec2 uCam,uView;
uniform vec4 uL[14]; uniform vec3 uLc[14]; uniform int uLn;
vec3 fogCol(vec2 w){return mix(uFogA,uFogB,clamp((w.y-uCam.y)*uView.y*-.5+.5,0.,1.));}
vec3 shade(vec3 a,vec3 N,vec2 w,float gloss,float thick){
  vec3 L=normalize(vec3(-.25,-.85,.5));
  float d=dot(N,L);float dif=clamp(d*.75+.35,0.,1.4);
  vec3 c=a*(uAmb*(.8-.35*N.y)+uSun*dif*dif*1.25);
  float ca=uCaus>.01?caus(w*.0021,uTime*.55):0.;
  c+=a*uSun*ca*uCaus*smoothstep(.15,-.8,N.y)*1.1;
  float fr=pow(1.-clamp(N.z,0.,1.),2.6);
  c+=uRim*fr*(.55-.45*N.y)*thick;
  vec3 H=normalize(L+vec3(0,0,1));
  c+=uSun*pow(max(dot(N,H),0.),36.)*gloss;
  for(int i=0;i<uLn;i++){vec2 d2=uL[i].xy-w;float r=length(d2)/uL[i].z;if(r<1.){float f=(1.-r);f*=f;vec3 l=normalize(vec3(d2/uL[i].z,.35));c+=(a*1.1+.03)*uLc[i]*f*(max(dot(N,l),0.)*.9+.25)*uL[i].w;}}
  return c;
}
`;

export const FISH_VS = HEAD + `
layout(location=0) in vec2 aG;
layout(location=1) in vec4 i0; // x,y,winkel,flip
layout(location=2) in vec4 i1; // größe,layer,skin,anim
layout(location=3) in vec4 i2; // phase,amp,bend,maul
layout(location=4) in vec4 i3; // maul: hx,hy,len,zähne
layout(location=5) in vec4 i4; // tint, alpha
layout(location=6) in vec4 i5; // blitz, leuchten, nebel, status
uniform vec2 uCam,uView; uniform vec2 uSpine[40]; uniform int uSpineN;
out vec2 vP; out vec2 vW; out vec4 vRot; out float vYaw; flat out vec4 v1,v3,v4,v5; flat out float vMouth,vPh;
void main(){
  vec2 p=aG; float t=clamp((.72-p.x)/1.7,0.,1.),ph=i2.x,A=i2.y; int an=int(i1.w+.5); vYaw=0.;
  vec2 q=p;
  if(an==0){float w=A*(.012+t*t*.9),z=sin(ph-t*3.1)*w; q.y+=z*.17; q.x+=t*t*A*.10*(1.-cos(ph-t*3.1)); vYaw=cos(ph-t*3.1)*w*1.1; q.y*=1.-abs(z)*.10;}
  else if(an==1){q.y+=sin(ph-t*2.2)*A*(.01+pow(t,1.7)*.17); vYaw=0.;}
  else if(an==2){q.y+=sin(ph-t*6.5)*A*(.02+t*.13);vYaw=cos(ph-t*6.5)*A*.3;}
  else if(an==3){float s=smoothstep(.12,.5,abs(p.y)); q.y*=1.-s*A*.28*(.5+.5*sin(ph-p.x*1.4)); q.y+=t*t*sin(ph*.6-t*3.)*.05; q.x-=s*.05*cos(ph);vYaw=s*cos(ph)*.3;}
  else if(an==4){float f=max(0.,p.x-.12); q.y+=sin(ph*.8+p.x*7.+p.y*5.)*f*.16*(.4+A); q.y+=p.y*f*.5*sin(ph*.5)*A; float b=max(0.,-p.x-.1); q.y*=1.+.09*sin(ph)*smoothstep(0.,.3,b);}
  else if(an==5){float s=max(0.,p.y+.12); q.x+=sin(ph-p.y*9.+p.x*3.)*s*.13; float b=smoothstep(-.1,-.3,p.y); q.x*=1.+.10*sin(ph)*b; q.y-=.03*sin(ph)*b;}
  else if(an==7){float e=smoothstep(.08,.42,abs(p.y)),b=smoothstep(.1,-.8,p.x); q.x+=sin(ph*.5+p.y*9.+p.x*4.)*.045*e; q.y+=sin(ph*.42+p.x*7.)*.03*(e+b)*(.5+A);} // Blattlappen treiben, der Leib ruht
  else if(an==8){float y=abs(p.y),e=max(smoothstep(.08,.45,y)*smoothstep(.6,.2,p.x),t*t); q.y+=sin(ph*.75-t*5.2+p.y*3.)*(.35+A*.65)*(.008+e*.085); q.x+=cos(ph*.6+p.y*8.-t*3.)*e*.04; vYaw=cos(ph*.75-t*5.2)*e*.7;} // Schleier
  else if(an==9){float e=smoothstep(.08,.3,p.y)*step(-.6,p.x); q.x+=sin(ph*1.7+p.x*15.)*.035*e*(.5+A); q.y+=cos(ph*1.7+p.x*15.)*.02*e; q.y+=sin(ph*.8-t*3.)*t*t*.05*A;} // Beine laufen in Wellen
  else if(an==10){float s=max(0.,.08-p.x),b=smoothstep(-.05,.35,p.x),u=sin(ph*.7); q.y+=sin(ph*.62+p.x*6.5+p.y*4.)*s*s*(.09+.09*A)+p.y*s*u*.32*(.4+A); q.x-=s*u*.09; q.y*=1.+b*.055*u; q.x+=b*.018*u;} // Arme wogen, Glocke pumpt
  else if(an==11){float y=smoothstep(.1,.48,abs(p.y)),e=y*smoothstep(.45,.0,p.x),u=sin(ph*.9-abs(p.y)*2.); q.y*=1.-e*.2*(.5+.5*u)*(.5+A*.6); q.x-=e*.07*u; q.y+=t*t*sin(ph*.6-t*4.)*.045; vYaw=e*u*.4;} // Schwingen
  else if(an==6){q.x+=sin(ph*.5+p.y*4.)*.018*(1.+p.y*2.);}
  if(an<2){float fn=smoothstep(.16,.42,abs(p.y))*(1.-smoothstep(.55,.8,p.x)); q.x+=sin(ph*1.35+p.y*9.-p.x*5.)*fn*.035*(.5+A); q.y+=cos(ph*1.1+p.x*11.)*fn*.012;} // Flossen wellen sich
  float fl=i0.w; float be=i2.z*fl; q.y+=be*t*t*.55; q.x+=abs(be)*t*t*.12;
  float c=cos(i0.z),s=sin(i0.z);
  vec2 l=vec2(q.x,q.y*fl)*i1.x; vec2 w;
  if(uSpineN>0){ // Wirbelkette (Seeschlange)
    float f=clamp((.97-p.x)/1.94,0.,.9999)*float(uSpineN-1); int k=int(f); float u=f-float(k);
    vec2 a=uSpine[max(k-1,0)],b=uSpine[k],d=uSpine[min(k+1,uSpineN-1)],e=uSpine[min(k+2,uSpineN-1)];
    vec2 m=.5*(2.*b+(d-a)*u+(2.*a-5.*b+4.*d-e)*u*u+(3.*b-a-3.*d+e)*u*u*u);
    vec2 tg=normalize(mix(b-d,mix(a-b,d-e,step(.5,u)),abs(u-.5)*.6)+1e-4);
    w=m+vec2(-tg.y,tg.x)*p.y*fl*i1.x; c=tg.x;s=tg.y;
  } else w=i0.xy+vec2(l.x*c-l.y*s,l.x*s+l.y*c);
  vP=p; vW=w; vRot=vec4(c,s,fl,0); v1=i1; v3=i3; v4=i4; v5=i5; vMouth=i2.w; vPh=ph;
  gl_Position=vec4((w-uCam)*uView,0,1);
}`;

const SKINS = `
void skin(int k,inout vec3 a,inout vec3 N,vec2 p,float m,inout vec3 em,inout float gl,inout float al,float t){
  float l=dot(a,vec3(.3,.59,.11)); vec3 o=a,e=vec3(0); float g=gl,fr=pow(1.-N.z,2.);
  if(k==1){ // Gold
    float r=.5+.5*sin(N.y*5.+N.x*4.+p.x*3.); o=mix(vec3(.42,.17,.02),vec3(1.,.78,.22),clamp(l*.9+r*.45,0.,1.)); o+=vec3(1.,.9,.55)*pow(r,6.)*.55; g=1.5; float s=vn(p*70.+t); e=vec3(1.,.85,.4)*pow(s,14.)*4.*(.5+.5*sin(t*3.+p.x*30.));
  } else if(k==2){ // Diamant
    vec3 v=voro(p*vec2(12.,13.)); float f=v.z; N=normalize(N+vec3(f-.5,h21(vec2(f,3.))-.5,0)*1.3);
    o=mix(vec3(.16,.48,.86),vec3(.75,.95,1.),f*.8+N.x*.3)*(.5+l*.45); o+=hsv(fract(f*3.+t*.08+p.x),.6,.22); e=vec3(.8,.95,1.)*pow(max(0.,sin(f*40.+t*2.)),18.)*1.5; e+=vec3(.6,.9,1.)*(1.-smoothstep(.0,.05,v.y-v.x))*.4; g=2.4;
  } else if(k==3){ // Neon
    float ed=smoothstep(.35,.95,fr*2.2+.25*abs(N.y)); float st=smoothstep(.75,1.,sin(p.x*26.+sin(p.y*12.)*1.5-t*5.)); vec3 n1=mix(vec3(0.,1.,.95),vec3(1.,.1,.85),.5+.5*sin(p.x*4.+t*1.5)); o=vec3(.03,.02,.09)+a*.12; e=n1*(ed*1.6+st*.9+l*.18);
  } else if(k==4){ // Galaxie
    float n=fbm(p*5.+vec2(t*.05,0.)),n2=fbm(p*9.-t*.04+n*2.); o=mix(vec3(.04,.01,.14),vec3(.36,.07,.62),smoothstep(.25,.7,n)); o=mix(o,vec3(.05,.45,.9),smoothstep(.45,.8,n2)*.8); o+=vec3(1.,.35,.75)*pow(n*n2*2.2,3.)*1.2; e=o*.55; vec2 q=p*46.; float s=h21(floor(q)); e+=vec3(1.,.95,1.)*step(.955,s)*smoothstep(.45,.0,length(fract(q)-.5))*(1.+sin(t*4.+s*90.))*1.3; e+=vec3(.6,.4,1.)*fr*.9; o*=.7+l*.5;
  } else if(k==5){ // Regenbogen
    vec3 r=hsv(fract(p.x*.55-t*.18+N.y*.08+p.y*.3),.78,1.); o=r*(.35+l*.85); e=r*.18; g=1.;
  } else if(k==6){ // Lava
    vec3 v=voro(p*vec2(8.,9.)+fbm(p*6.)*.8); float c=1.-smoothstep(.02,.2,v.y-v.x); o=mix(vec3(.05,.03,.035),vec3(.17,.09,.08),l+vn(p*50.)*.3); float pu=.75+.35*sin(t*2.+p.x*6.+v.x*3.); e=mix(vec3(1.,.13,.0),vec3(1.,.75,.2),c)*pow(c,1.6)*2.1*pu+vec3(1.,.2,0.)*fr*.45; g=.3;
  } else if(k==7){ // Geist
    float n=fbm(p*6.+vec2(-t*.6,t*.15)); o=mix(vec3(.55,.8,1.),vec3(.95,1.,1.),l); e=vec3(.45,.8,1.)*(fr*1.6+n*.35); al*=.34+fr*.6+n*.22; g=.2;
  } else if(k==8){ // Cyber
    vec2 q=p*vec2(9.,11.); vec2 f=abs(fract(q)-.5),c=floor(q); float r=h21(c); float ln=(r>.5?smoothstep(.06,.02,abs(fract(q.y)-.5)):smoothstep(.06,.02,abs(fract(q.x)-.5)))*step(.25,r); float nd=smoothstep(.17,.1,length(fract(q)-.5))*step(.72,r); float pl=pow(max(0.,sin(p.x*7.-t*4.+r*2.)),6.); o=mix(vec3(.08,.11,.16),vec3(.42,.5,.6),l*.8+.15)*(1.-.45*step(.46,max(f.x,f.y))); e=vec3(.05,.95,1.)*(ln+nd)*(.35+pl*2.2)+vec3(1.,.15,.5)*nd*step(.9,r)*2.; g=1.6;
  } else if(k==9){ // Eis
    vec3 v=voro(p*vec2(9.,10.)); float c=1.-smoothstep(.0,.06,v.y-v.x); o=mix(vec3(.25,.6,.92),vec3(.93,.99,1.),l*.75+v.x*.5); N=normalize(N+vec3(v.x-.4,v.y-.6,0)*.5); e=vec3(.55,.9,1.)*(fr*.6+c*.28)+vec3(1.)*pow(vn(p*80.),18.)*4.; g=2.; al*=.93;
  } else if(k==10){ // Toxisch
    float n=fbm(p*7.+vec2(0.,-t*.25)); float b=0.; for(int i=0;i<3;i++){vec2 q=p*(9.+float(i)*4.)+vec2(float(i)*3.,t*(.5+float(i)*.2));vec2 c=floor(q);vec2 f=fract(q)-.5-.25*(vec2(h21(c),h21(c+3.))-.5);float d=length(f),r=.12+.2*h21(c+9.);b+=smoothstep(r,r-.05,d)*step(.5,h21(c+5.))*(.4+smoothstep(r*.4,r,d));} o=mix(vec3(.06,.16,.02),vec3(.5,.95,.06),clamp(l*.8+n*.5-.1,0.,1.)); e=vec3(.45,1.,.05)*(b*.6+fr*.8+smoothstep(.6,.8,n)*.5); 
  } else if(k==11){o=mix(vec3(.25,0.,.04),vec3(1.,.22,.2),l*1.15)+vec3(1.,.7,.6)*pow(l,4.)*.5;g=.7;}
  else if(k==12){o=mix(vec3(0.,.12,.08),vec3(.1,.85,.5),l*1.1)+vec3(.8,1.,.7)*pow(l,4.)*.5;g=.9;}
  else if(k==13){float s=smoothstep(.1,.25,sin(p.x*24.+fbm(p*7.)*5.+abs(p.y)*7.)-.35);o=mix(mix(vec3(.85,.35,.03),vec3(1.,.9,.72),smoothstep(.0,.3,p.y)),vec3(.05,.03,.04),s)*(.55+l*.7);}
  else if(k==14){o=vec3(.03,.03,.06)+l*vec3(.09,.09,.17);e=vec3(.45,.12,.9)*fr*1.2;g=1.;}
  else if(k==15){ // Phönix
    float n=fbm(p*vec2(5.,8.)+vec2(t*1.1,0.)); float f=smoothstep(.2,.8,n+(-p.x)*.35); o=mix(vec3(1.,.82,.3),vec3(.95,.12,.05),f)*(.5+l*.7); e=mix(vec3(1.,.75,.2),vec3(1.,.16,.02),f)*(.25+pow(n,2.5)*2.2+fr*.8); g=.9;
  }
  a=mix(a,o,m); em+=e*m; gl=mix(gl,g,m);
}
// Lebendes Licht der Kreaturen: verändert das gemalte Bild, statt es zu überdecken. e = Leuchtmaske
void live(int k,inout vec3 a,inout vec3 N,vec2 p,float m,float e,inout vec3 em,inout float gl,inout float al,float t){
  float fr=pow(1.-clamp(N.z,0.,1.),2.),l=dot(a,vec3(.3,.59,.11));
  if(k==20){ // Lichtimpuls läuft durch die Leuchtorgane
    float w=pow(.5+.5*sin(p.x*7.+t*2.6),4.); em*=.45+1.9*w; gl+=.3;
  } else if(k==21){ // Schillerhaut
    vec3 r=hsv(fract(N.y*.32+N.x*.2+p.x*.45+t*.05),.7,1.); a=mix(a,a*(.55+r*.95),m*.5); em+=r*fr*m*.28; em*=.8+.4*sin(t*2.+p.x*5.); gl=1.3;
  } else if(k==22){ // Farbzellen
    float n=vn(p*vec2(11.,15.)+t*.35),w=.5+.5*sin(t*1.5+n*5.+p.x*3.); a*=mix(.78,1.22,w*m+(1.-m)*.5); em*=.35+1.9*pow(w,2.); gl=.8;
  } else if(k==23){ // Sternenhaut
    vec2 q=p*38.+vec2(t*.22,0.); float s=h21(floor(q)); em+=vec3(1.,.95,1.)*step(.95,s)*smoothstep(.42,.0,length(fract(q)-.5))*(.5+.5*sin(t*3.+s*90.))*m*1.3; float n=fbm(p*4.+vec2(t*.07,t*.03)); em+=mix(vec3(.25,.3,1.),vec3(1.,.35,.8),n)*pow(n,3.)*m*.75+vec3(.45,.4,1.)*fr*m*.55; em*=.85+.3*sin(t*1.7+p.x*8.);
  } else if(k==24){ // Glut
    float n=fbm(p*vec2(7.,9.)+vec2(t*.35,-t*.12)); em*=.45+1.7*n*n*2.2; em+=vec3(1.,.28,.04)*(fr*.4+pow(n,4.)*1.3)*m; gl=.35;
  } else if(k==25){ // Facetten
    vec3 v=voro(p*vec2(11.,12.)); float g=pow(max(0.,sin(v.z*40.+t*1.6+p.x*4.)),22.); em+=hsv(fract(v.z*2.+t*.06+p.x*.5),.35,1.)*g*m*1.5; a=mix(a,a*(.72+hsv(fract(v.z+N.x*.3+t*.04),.4,.6)),m*.55); gl=2.2; em+=vec3(.6,.9,1.)*fr*m*.3;
  } else if(k==26){ // Seelenlicht
    float n=fbm(p*5.+vec2(t*.7,-t*.25)); em*=.6+1.3*n; em+=vec3(.25,1.,.8)*(fr*.3+pow(n,4.)*.7)*m; al*=.86+.14*sin(t*1.8+p.x*4.);
  } else if(k==27){ // Entladungen
    float w=pow(.5+.5*sin(p.x*5.+t*7.),6.); em*=.6+1.6*w; for(int i=0;i<2;i++){float o=float(i)*3.7,y=(vn(vec2(p.x*9.+o,floor(t*11.)+o))-.5)*.42; em+=vec3(.55,.9,1.)*smoothstep(.022,.0,abs(p.y-y))*step(.62,h21(vec2(floor(t*7.)+o,floor(p.x*2.5))))*1.6*step(.3,al);} gl=1.2;
  } else if(k==28){ // Polarlicht
    float b=p.x*1.1+p.y*.8,c=fbm(p*vec2(3.,2.)+vec2(t*.25,0.)); vec3 r=hsv(fract(.42+.33*sin(b*2.6+t*.55)+c*.3),.62,1.); float tail=smoothstep(.35,-.35,p.x); a=mix(a,(a*.55+.35)*r,mix(.35,.85,tail)*m); em+=r*m*(tail*(.16+.5*pow(.5+.5*sin(p.x*13.+p.y*5.-t*2.4),3.))+fr*.5); em*=.9; al*=mix(1.,.92+.08*sin(t+p.x*6.),tail); gl=1.;
  } else if(k==29){ // Goldschimmer
    float w=smoothstep(.12,0.,abs(fract(p.x*.45+p.y*.25-t*.16)-.5)); a+=a*vec3(1.,.85,.5)*w*m*.9; em*=.75+.5*sin(t*2.2+p.x*4.+p.y*6.); em+=vec3(1.,.8,.35)*pow(vn(p*64.+t*.7),16.)*m*3.; gl=1.6;
  } else if(k==30){ // Schwarzes Loch
    vec2 q=p-vec2(.06,0.); float r=length(q),an=atan(q.y,q.x),s=.5+.5*sin(an*3.+log(r+.02)*7.+t*3.2); float w=smoothstep(.5,.13,r)*smoothstep(.11,.14,r); em*=.7+.5*sin(t*3.-r*18.); em+=mix(vec3(.6,.15,1.),vec3(1.,.55,.25),smoothstep(.34,.12,r))*pow(s,3.)*w*1.3; if(r<.105){a=vec3(0.);em=vec3(0.);} em+=vec3(.5,.18,1.)*fr*m*.7; gl=1.1;
  } else if(k==31){ // Runen & Wasserlicht
    float w=pow(.5+.5*sin(p.x*8.+t*2.),5.); em*=.35+2.*w; float c=vn(p*vec2(13.,18.)+vec2(t*.8,t*.3)); a+=a*vec3(.5,1.,.9)*smoothstep(.62,.8,c)*m*.6; em+=vec3(.2,1.,.75)*fr*m*.3; gl=1.;
  }
}`;

export const FISH_FS = HEAD + NOISE + LIGHT + SKINS + `
in vec2 vP; in vec2 vW; in vec4 vRot; in float vYaw; flat in vec4 v1,v3,v4,v5; flat in float vMouth,vPh;
uniform sampler2DArray uCol,uNor; uniform int uUI; out vec4 o;
void main(){
  vec2 p=vP; vec2 dx=dFdx(p),dy=dFdy(p); float aa=length(dx)+length(dy);
  vec4 inside=vec4(0); float tooth=0.,mul=1.;
  if(v3.z>0.&&vMouth>.02){
    vec2 q=p-v3.xy; float r=length(q);
    if(q.x>-.002){
      float len=v3.z,k=1.-smoothstep(1.1,1.5,r/len)*.85; float an=atan(q.y,q.x),up=vMouth*.62*k,dn=vMouth*.78*k,H=1.5708;
      if(an<-up) p=v3.xy+r*vec2(cos(-(-an-up)/(H-up)*H),sin(-(-an-up)/(H-up)*H));
      else if(an>dn) p=v3.xy+r*vec2(cos((an-dn)/(H-dn)*H),sin((an-dn)/(H-dn)*H));
      else {
        float e=an<0.?-an/up:an/dn; float R=len*mix(.66,.97,pow(e,2.5)); float in1=smoothstep(R+aa,R-aa,r);
        vec3 c=mix(vec3(.10,.0,.03),vec3(.62,.08,.12),smoothstep(.1,1.,r/len)*.7+e*.25);
        float tg=smoothstep(.02,.0,length((q-vec2(len*.42,sin(dn*.55)*len*.42))*vec2(.5,1.))-len*.13); c=mix(c,vec3(.93,.35,.42),tg*.9);
        float du=(an+up)*r,dd=(dn-an)*r; float gum=smoothstep(len*.055,len*.03,min(du,dd)); c=mix(c,vec3(.80,.25,.32),gum);
        inside=vec4(c,1.)*in1;
        if(v3.w>0.){
          float th=len*.21*v3.w,n=v3.w>1.2?5.:7.; float f=r/len*n; float fall=smoothstep(.12,.45,r/len)*smoothstep(1.02,.93,r/len);
          float t1=(1.-abs(fract(f)*2.-1.))*th*fall*(.75+.5*h21(vec2(floor(f),1.))),t2=(1.-abs(fract(f+.5)*2.-1.))*th*fall*(.65+.5*h21(vec2(floor(f+.5),4.)));
          float s1=smoothstep(-aa,aa,t1-du)*step(.001,t1),s2=smoothstep(-aa,aa,t2-dd)*step(.001,t2); tooth=max(s1,s2)*smoothstep(1.,.96,r/len);
          vec3 tc=mix(vec3(.80,.80,.74),vec3(1.),s1>s2?du/max(t1,.001):dd/max(t2,.001))*mix(.8,1.,abs(fract(s1>s2?f:f+.5)-.35)*2.);
          inside=mix(inside,vec4(tc,1.),tooth);
        }
        mul=0.;
      }
    }
  }
  vec2 uv=vec2(p.x*.5+.5,p.y+.5); vec2 gx=vec2(dx.x*.5,dx.y),gy=vec2(dy.x*.5,dy.y);
  vec4 c=textureGrad(uCol,vec3(uv,v1.y),gx,gy)*mul,n=textureGrad(uNor,vec3(uv,v1.y),gx,gy);
  float al=c.a; vec3 a=al>.003?c.rgb/al:vec3(0);
  if(inside.a>0.){a=mix(a,inside.rgb/inside.a,inside.a);al=max(al,inside.a);n=mix(n,vec4(.5,.5,0.,0.),inside.a);}
  if(al<.004)discard;
  vec2 nn=n.xy*2.-1.; nn.x+=vYaw*.55; vec3 N=normalize(vec3(nn,sqrt(max(.04,1.-dot(nn,nn)))));
  float gl=.42,emk=n.z; vec3 em=a*emk*1.5; a*=mix(vec3(1),v4.rgb,n.w);
  int sk=int(v1.z+.5); if(sk>19)live(sk,a,N,p,n.w,emk,em,gl,al,uTime+vPh*.02);else if(sk>0)skin(sk,a,N,p,n.w,em,gl,al,uTime+vPh*.02);
  em*=v5.y;
  N.y*=vRot.z; N.xy=vec2(N.x*vRot.x-N.y*vRot.y,N.x*vRot.y+N.y*vRot.x);
  vec3 col=shade(a,N,vW,gl,.9)+em;
  if(inside.a<.01){float fr=1.-clamp(N.z,0.,1.); col+=hsv(fract(.5+N.y*.28+p.x*.35),.5,1.)*fr*fr*.34*(uSun*.6+uAmb*.4)*n.w; col+=a*uSun*(1.-smoothstep(.5,.96,c.a))*.55;} // Perlmuttrand; Licht fällt durch dünne Flossen
  if(tooth>0.)col=mix(col,vec3(.95,.97,.94)*(uAmb*.6+uSun*.75+.12),tooth*.75);
  int st=int(v5.w+.001);
  if(st==1){col=mix(col,vec3(.35,.95,.1)*(.3+dot(col,vec3(.4))),.5);} // vergiftet
  if(st==2){col=mix(col,vec3(1.,.75,.2),.25+.2*sin(uTime*12.));} // Fressrausch
  if(st>2){ // Markierung: Rand glüht rot (Gefahr), grün (Beute) oder golden (selten)
    float k=fract(v5.w),dim=1.-c.a; vec3 mc=st==3?vec3(1.,.13,.07):st==4?vec3(.18,1.,.35):vec3(1.,.75,.15); float ed=max(smoothstep(.45,.98,length(nn)),smoothstep(.02,.35,dim)*.8);
    col=mix(col,mc*1.15,clamp(ed*k*1.3,0.,.95)); col+=mc*ed*k*.6*(st==3?.75+.25*sin(uTime*7.):1.);}
  {float mx=max(col.r,max(col.g,col.b)); if(mx>.8)col*=(.8+.42*(1.-exp(-(mx-.8)*.9)))/mx;} // Spitzlichter behalten ihre Farbe
  col=mix(col,vec3(1.,.95,.9),v5.x*.85);
  col=mix(col,fogCol(vW),v5.z);
  al*=v4.a; o=vec4(col*al,al*(1.-emk*.0));
}`;

export const DECO_VS = HEAD + `
layout(location=0) in vec2 aG;           // x:-.5..5  y:0(unten)..1(oben)
layout(location=1) in vec4 i0;           // x,y,b,h
layout(location=2) in vec4 i1;           // rot,flip,layer,sway
layout(location=3) in vec4 i2;           // uv-Rechteck
layout(location=4) in vec4 i3;           // tint, nebel
layout(location=5) in vec4 i4;           // phase, hue, leuchten, alpha
uniform vec2 uCam,uView; uniform float uTime; uniform float uPar;
out vec2 vUv; out vec2 vW; flat out float vL; flat out vec4 vT,vE; flat out vec4 vR; out float vB;
void main(){
  float y=aG.y; float sw=i1.w*(sin(uTime*1.1+i4.x+y*2.2)+.45*sin(uTime*2.3+i4.x*1.7+y*4.))*y*y;
  vec2 l=vec2(aG.x*i0.z*i1.y+sw*i0.w*.12,-y*i0.w); vB=y*i0.w;
  float c=cos(i1.x),s=sin(i1.x); vec2 w=i0.xy+vec2(l.x*c-l.y*s,l.x*s+l.y*c);
  vUv=mix(i2.xy,i2.zw,vec2(aG.x+.5,1.-y)); vW=w; vL=i1.z; vT=i3; vE=i4; vR=vec4(c,s,i1.y,0);
  gl_Position=vec4((w-uCam*uPar)*uView,0,1);
}`;
export const DECO_FS = HEAD + NOISE + LIGHT + `
in vec2 vUv,vW; flat in float vL; flat in vec4 vT,vE,vR; in float vB; uniform sampler2DArray uCol,uNor; uniform float uPar; uniform float uBlur; uniform float uBase; out vec4 o;
void main(){
  vec4 c=texture(uCol,vec3(vUv,vL),uBlur); if(c.a<.01)discard; vec4 n=texture(uNor,vec3(vUv,vL),uBlur);
  vec3 a=c.rgb/c.a; if(vE.y!=0.)a=max(hueShift(a,vE.y),0.); a*=vT.rgb;
  vec2 nn=n.xy*2.-1.; vec3 N=normalize(vec3(nn.x*vR.z,nn.y,sqrt(max(.05,1.-dot(nn,nn)))));N.xy=vec2(N.x*vR.x-N.y*vR.y,N.x*vR.y+N.y*vR.x);
  vec2 w=vW+uCam*(1.-uPar);
  vec3 col=shade(a,N,w,.07,.42)+a*n.z*vE.z*(1.3+.35*sin(uTime*1.7+vE.x));
  col=mix(col,fogCol(w),vT.a);
  o=vec4(col,1.)*c.a*vE.w*(uBase>0.?smoothstep(2.,(34.+vn(vW*.08)*26.)*uBase,vB):1.); // Fuß läuft weich in den Sand aus
}`;

export const TERR_VS = HEAD + `
layout(location=0) in vec2 aP; layout(location=1) in float aV;
uniform vec2 uCam,uView; uniform float uPar; out vec2 vW; out float vV;
void main(){vW=aP;vV=aV;gl_Position=vec4((aP-uCam*uPar)*uView,0,1);}`;
export const TERR_FS = HEAD + NOISE + LIGHT + `
in vec2 vW; in float vV; uniform float uPar,uFogK; uniform vec3 uG1,uG2; out vec4 o;
void main(){
  vec2 q=vW/vec2(260.,110.); float d=vV; // Tiefe unter der Oberfläche
  float n=fbm(q*1.3),r=fbm(q*vec2(3.,7.)+n*2.);
  float rip=sin(vW.y*.16+sin(vW.x*.013)*3.+n*9.)*.5+.5; rip*=smoothstep(260.,20.,d);
  float g=vn(vW*.35)*.12+vn(vW*.9)*.08;
  vec3 a=mix(uG1,uG2,smoothstep(0.,420.,d+n*220.-60.)); a*=.72+rip*.22+r*.32+g;
  float peb=smoothstep(.80,.86,vn(vW*.09))*smoothstep(500.,60.,d); a=mix(a,uG2*(.8+g*3.),peb*.7);
  vec3 N=normalize(vec3((n-.5)*.8,-.75+rip*.35+smoothstep(0.,300.,d)*.7,.75));
  vec2 w=vW+uCam*(1.-uPar);
  vec3 c=shade(a,N,w,.03,.12);
  c+=a*uSun*exp(-d*.05)*.14; c*=.86*mix(1.,.25,smoothstep(120.,900.,d));
  c=mix(c,fogCol(w),uFogK*mix(1.,.8,smoothstep(0.,500.,d)));
  float al=smoothstep(-1.,5.,d); o=vec4(c*al,al);
}`;

const QUAD = HEAD + `out vec2 vUv; void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vUv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
export const FULL_VS = QUAD;
export const BG_FS = HEAD + NOISE + `
in vec2 vUv; uniform vec2 uCam,uSize; uniform float uTime,uRay,uSurf,uStars; uniform vec3 uTop,uMid,uBot,uRayC,uGlow; uniform vec4 uCave; uniform float uH; out vec4 o;
void main(){
  vec2 s=vec2(vUv.x-.5,.5-vUv.y); vec2 w=uCam+s*uSize;            // Weltposition
  float asp=uSize.x/uSize.y; float dep=clamp(w.y/uH,0.,1.);
  float g=clamp(dep*.62+vUv.y*-.38+.36,0.,1.);
  vec3 c=g<.45?mix(uTop,uMid,smoothstep(0.,.45,g)):mix(uMid,uBot,smoothstep(.45,1.,g));
  vec2 pw=uCam*.25+s*uSize*.6;
  float hz=fbm(pw*.0016+vec2(uTime*.02,0.)); c*=.86+hz*.3;
  // Sonnenkern
  vec2 sp=vec2(s.x*asp-.12,s.y+.62+dep*.9); float sd=length(sp*vec2(.8,1.)); c+=uRayC*exp(-sd*3.2)*uRay*.6;
  // Lichtstrahlen aus einem Punkt über der Oberfläche
  vec2 rp=vec2(s.x*asp-.12+uCam.x*.00006,s.y+1.35+dep*.25); float an=rp.x/rp.y;
  float ry=vn(vec2(an*9.+uTime*.05,uTime*.11))*.6+vn(vec2(an*21.-uTime*.07,uTime*.16+4.))*.4; ry=smoothstep(.42,.95,ry);
  float fine=vn(vec2(an*48.+uTime*.1,1.7))*.5+.6;
  c+=uRayC*ry*fine*uRay*.75*smoothstep(1.25,-.1,vUv.y*-1.+1.-.05+dep*.35)*(1.-dep*.45);
  // Wasseroberfläche von unten
  float sy=w.y/uSurf; if(uSurf>0.&&sy<1.){ float pz=1./max(.06,1.-sy*.96+.05); float z=1./max(sy+.10,.06);
    vec2 q=vec2((s.x*asp)*z*1.8+uCam.x*.0006,z*1.9+uTime*.22); float cc=caus(q*.16,uTime*.4)+fbm(q*3.)*.35;
    float f=smoothstep(1.,.0,sy); c=mix(c,c*1.15+uRayC*cc*.55,f); c+=uRayC*pow(f,6.)*.12; }
  // Ferne Felslandschaft mit Höhlen, Bögen und Zinnen: jedes Gebiet hat eine eigene Silhouette (uCave: Stärke, Form, Glut)
  if(uCave.x>.01)for(int i=0;i<2;i++){ float fi=float(i),k=.05+.06*fi; vec2 q=vec2(uCam.x*k*.001+s.x*asp*(1.5-.35*fi)+fi*7.3,s.y); float rg=vn(vec2(q.x*1.3,fi*4.))*.5+vn(vec2(q.x*3.7,fi*9.+2.))*.26+vn(vec2(q.x*11.,3.))*.07;
    float sp=pow(1.-abs(fract(q.x*1.7+vn(vec2(q.x*.8,1.))*.6)*2.-1.),2.+uCave.y*3.)*uCave.y*.34; float hgt=.30-dep*.22+fi*.13-rg*.55-sp; // Oberkante
    float m=smoothstep(-.006,.012,s.y-hgt); vec2 hq=vec2(q.x*2.1,(s.y-hgt)*3.4); float hole=smoothstep(.60,.66,vn(hq*1.1+vec2(0.,fi*5.))*.72+vn(hq*2.7)*.28)*smoothstep(.0,.05,s.y-hgt-.02); m*=1.-hole*.9;
    float roof=smoothstep(.012,-.006,s.y+.52+dep*.16-vn(vec2(q.x*1.9+4.,7.))*.26-pow(vn(vec2(q.x*7.,2.)),3.)*.16*uCave.y)*step(.0,uCave.w)*uCave.w; m=max(m,roof*(1.-fi*.4));
    vec3 rc=mix(uBot,uMid,.42-.2*fi)*(.95-.12*fi); float edge=smoothstep(.05,.0,abs(s.y-hgt)); rc+=uRayC*edge*.05*uRay; float gw=vn(vec2(q.x*5.,s.y*6.+uTime*.05)); rc+=uGlow*(pow(gw,5.)*1.6+hole*.35)*uCave.z; c=mix(c,rc,m*uCave.x*(.62+.2*fi)); }
  // Leuchtende Strömungen in der Tiefe
  if(uStars>.3){ vec2 q=vec2(s.x*asp*1.3+uCam.x*.00022,s.y*1.1+uCam.y*.0002); float n=vn(q*1.6+vec2(uTime*.03,0.)),y=q.y+.16+(n-.5)*.7; float l=exp(-abs(y)*9.)*.55+exp(-abs(y-.24+n*.2)*15.)*.35; float st=.45+.55*vn(vec2(q.x*9.+n*6.,uTime*.12)); c+=mix(uGlow,uRayC,n)*l*st*uStars*.3; }
  // Tiefsee-Leuchtpunkte
  if(uStars>0.){ for(int i=0;i<3;i++){ float k=1.+float(i)*.8; vec2 q=(uCam*(.12+.1*float(i))+s*uSize*.7)*.0035*k+float(i)*7.+vec2(uTime*.012,-uTime*.02*k); vec2 ci=floor(q); vec2 f=fract(q)-.5-(vec2(h21(ci),h21(ci+3.1))-.5)*.7; float r=h21(ci+9.); float b=smoothstep(.07*r+.02,0.,length(f))*step(.6,r)*(.5+.5*sin(uTime*(1.+r*2.)+r*50.)); c+=b*mix(vec3(.1,.9,1.),vec3(.8,.3,1.),h21(ci+5.))*uStars*.8; } }
  c+=(h21(gl_FragCoord.xy+fract(uTime))-.5)/200.;
  vec3 cap=min(uTop*1.02+.08,vec3(.97)); c=max(c,0.); c=c*cap/pow(pow(c,vec3(4.))+pow(cap,vec3(4.)),vec3(.25)); // weiche Obergrenze: Himmel bleibt farbig
  o=vec4(c,1.);
}`;

export const PART_VS = HEAD + `
layout(location=0) in vec2 aG; layout(location=1) in vec4 i0; // x,y,gr,rot
layout(location=2) in vec4 i1; // farbe, alpha
layout(location=3) in vec4 i2; // art, parameter, seitenverh., t
uniform vec2 uCam,uView; out vec2 vP; flat out vec4 vC,vK; out vec2 vW;
void main(){float c=cos(i0.w),s=sin(i0.w);vec2 l=aG*vec2(1.,i2.z)*i0.z;vec2 w=i0.xy+vec2(l.x*c-l.y*s,l.x*s+l.y*c);vP=aG;vC=i1;vK=i2;vW=w;gl_Position=vec4((w-uCam)*uView,0,1);}`;
export const PART_FS = HEAD + NOISE + `
in vec2 vP,vW; flat in vec4 vC,vK; uniform float uTime; out vec4 o;
void main(){
  int k=int(vK.x+.5); float r=length(vP),a=vC.a; vec3 c=vC.rgb; float t=vK.w;
  if(k==0){float g=exp(-r*r*5.)*smoothstep(1.,.6,r);o=vec4(c*g*a,0.);}                         // Glühen (additiv)
  else if(k==1){float ring=smoothstep(.98,.90,r)*smoothstep(.55,.95,r);float hi=smoothstep(.22,.05,length(vP-vec2(-.38,-.42)));float lo=smoothstep(.16,.02,length(vP-vec2(.42,.40)))*.5;float f=ring*.75+hi+lo+smoothstep(1.,.95,r)*.09;o=vec4(c*f*a,f*a*.35);} // Blase
  else if(k==2){float s=max(0.,1.-abs(vP.x)*abs(vP.y)*60.-r)*exp(-r*2.5);float g=exp(-r*r*30.);o=vec4((c*s*1.6+g)*a,0.);} // Funke
  else if(k==3){float w=vK.y;float g=smoothstep(1.,1.-w*.3,r)*smoothstep(1.-w*2.,1.-w*.3,r);o=vec4(c*g*a*1.4,g*a*.15);} // Ring
  else if(k==4){float n=fbm(vP*2.2+vK.y*10.+t*.25);float g=smoothstep(1.,.15,r+n*.55-.12);o=vec4(c*g*a,g*a);} // Tinte
  else if(k==5){ // Münze mit Drehung
    float sx=cos(t);float w=max(abs(sx),.16);vec2 p=vec2(vP.x/w,vP.y)*1.15;float d=length(p);if(d>1.)discard;float e=smoothstep(1.,.93,d);
    float rim=smoothstep(.80,.84,d);vec2 q=p;q.x*=sign(sx);float fb=length((q-vec2(.10,0.))*vec2(1.,1.65))-.42;float tl=max(abs(q.y)-(-q.x-.28)*.95,max(-q.x-.66,q.x+.28));float em=smoothstep(.04,-.02,min(fb,tl));em*=1.-smoothstep(.09,.05,length(q-vec2(.26,-.07)));
    vec3 g=mix(vec3(.78,.42,.03),vec3(1.,.84,.22),smoothstep(.9,-.8,vP.y+vP.x*.5));g=mix(g,vec3(1.,.93,.5),rim*smoothstep(.5,-.7,vP.y));g=mix(g,vec3(.62,.30,.02),(1.-rim)*em*.75);g*=.82+.3*abs(sx);g+=vec3(1.,.95,.7)*pow(max(0.,sin(t+vP.x*2.-vP.y*2.)),14.)*.7;if(abs(sx)<.18)g=vec3(.85,.52,.08);o=vec4(g,1.)*e*a;}
  else if(k==6){float n=vn(vP*4.+vK.y*30.);float g=smoothstep(.85+n*.2,.7+n*.2,r);o=vec4(c*(.6+n*.6)*g*a,g*a);} // Brocken
  else if(k==7){ // Gefahrenkreis
    float g=smoothstep(1.,.97,r)*smoothstep(.90,.96,r);float f=smoothstep(t,t-.02,r)*.32;float s=.10*step(.5,fract((vP.x+vP.y)*7.-uTime*.8))*step(r,.96);o=vec4(c*(g*1.2+f+s)*a,(g+f)*.35*a);}
  else if(k==8){ // Schutzschild
    float fr=pow(clamp(r,0.,1.),5.)*smoothstep(1.,.96,r);vec2 h=vP*7.;h.x*=1.1547;h.y+=mod(floor(h.x),2.)*.5;vec2 f=abs(mod(h,1.)-.5);float hx=smoothstep(.40,.5,max(f.x*1.5+f.y,f.y*2.)*.5+.02);float sw=smoothstep(.12,0.,abs(vP.y+vP.x*.4-sin(uTime*2.)*1.3))*.4;float g=fr*1.1+(hx*.16+sw+.05)*smoothstep(1.,.9,r);o=vec4(c*g*a,g*a*.25);}
  else if(k==9){ // Gefahrenlinie
    float e=smoothstep(1.,.85,abs(vP.y));float s=step(.5,fract(vP.x*12.-abs(vP.y)*.5-uTime*3.));float g=e*(.16+s*.22)+smoothstep(.12,.0,abs(abs(vP.y)-.92))*.8;g*=smoothstep(-1.,-.8,vP.x)*step(vP.x,t*2.-1.);o=vec4(c*g*a,g*a*.3);}
  else if(k==10){ // Zonentor: Strömungsvorhang
    float y=vP.y*vK.z;vec2 q=vec2(vP.x*2.,y*.9);float n=fbm(q*vec2(1.6,.7)+vec2(sin(y*.7+uTime)*.3,uTime*.9)),m=fbm(q*vec2(3.,1.1)-vec2(0.,uTime*1.5));float e=smoothstep(1.,.2,abs(vP.x));float g=e*(pow(n*m*3.2,2.)*.8+.07)+smoothstep(.06,0.,abs(vP.x+(n-.5)*.35))*.8;o=vec4(c*g*a,g*a*.12);}
  else if(k==11){ // Futterperle
    float g=exp(-r*r*7.)*.8;float d=smoothstep(.42,.36,r);vec3 b=mix(c*.75,vec3(1.),smoothstep(.36,.0,length(vP-vec2(-.12,-.14))));o=vec4(b*d*a+c*g*a,d*a);}
  else if(k==12){ // Energiegeschoss
    vec2 p=vP*vec2(1.,1.);float n=fbm(vec2(atan(p.y,p.x)*2.,r*3.-uTime*5.));float g=exp(-r*r*6.)*1.5+smoothstep(.75,.3,r+n*.3)*.7;o=vec4((c*g+vec3(1.)*exp(-r*r*28.))*a,g*.2*a);}
  else if(k==13){ // Strudel (Arena-Rand / Portal)
    float g=smoothstep(1.,.985,r)*smoothstep(.93,.99,r);float an=atan(vP.y,vP.x);float n=vn(vec2(an*24.+uTime*2.,r*40.-uTime*3.));o=vec4(c*(g*1.6+smoothstep(.90,1.,r)*step(r,1.)*n*.9)*a,g*.3*a);}
  else if(k==14){ // Pilzhut-Schweif / weiches Band
    float g=smoothstep(1.,0.,abs(vP.y))*smoothstep(-1.,1.,vP.x);o=vec4(c*g*a,0.);}
  else if(k==15){ // Tang/Blatt
    float w=.42*(1.-vP.x*vP.x);float g=smoothstep(w,w-.1,abs(vP.y));o=vec4(c*(.7+.5*smoothstep(.06,0.,abs(vP.y)))*g*a,g*a);}
  else if(k==16){float g=smoothstep(1.,.1,r);o=vec4(0.,.008,.02,1.)*g*g*a;} // Bodenschatten
  else if(k==17){float g=1.-abs(vP.y);g=g*g*(3.-2.*g);float q=pow(max(0.,1.-abs(vP.y)*3.2),2.);o=vec4((c*g*.75+vec3(1.)*q*.4)*a*mix(1.,vK.y,vP.x*.5+.5),0.);} // Lichtband
  else if(k==18){float an=atan(vP.y,vP.x),f=abs(mod(an+t*.4,1.0472)-.5236);vec2 q=r*vec2(cos(f),sin(f));float g=smoothstep(.05,.0,q.y)*step(r,.9);for(int i=1;i<4;i++){float x=float(i)*.24;vec2 d=q-vec2(x,0.);g+=smoothstep(.045,.0,abs(d.y-d.x*1.1))*step(0.,d.x)*step(d.x,.2-.03*float(i));}o=vec4(c*min(g,1.2)*a,g*a*.1);} // Schneestern
  else if(k==19){float g=smoothstep(.72,.66,r)*smoothstep(.56,.64,length(vP-vec2(.3,-.1)));o=vec4(c*(g*1.3+exp(-r*r*5.)*.25)*a,g*a*.2);} // Mondsichel
  else if(k==20){float an=atan(vP.y,vP.x)/6.2832,n=vK.y;float g=smoothstep(.022,.0,abs(r-.93))+smoothstep(.012,.0,abs(r-.8))*.7;float f=abs(fract(an*n)-.5);g+=smoothstep(.09,.05,f)*step(.8,r)*step(r,.93)*.8;float d=abs(fract(an*n/4.+.125)-.5);g+=smoothstep(.055,.0,length(vec2(d*6.2832/(n/4.)*r,r-.865)))*1.4;o=vec4(c*g*a,g*a*.08);} // Skalenring
  else if(k==21){float w=vK.y<.5?.5*(1.-vP.x*vP.x)*(.75+.25*vP.x):.42*(1.-abs(vP.x));float g=smoothstep(w+.03,w-.05,abs(vP.y));float s=vK.y<.5?smoothstep(.05,0.,abs(vP.y))*.4:step(0.,vP.y)*.45;o=vec4(mix(c,vec3(1.),s+smoothstep(.3,1.,vP.x)*.3)*g*a,g*a*.75);} // Blütenblatt / Splitter
  else if(k==22){vec2 d=vP/max(r,.001);float n=vn(d*5.+t*.13+vK.y)*.6+vn(d*12.-t*.1+vK.y)*.4;float g=pow(smoothstep(.35,.88,n),1.6)*pow(max(0.,1.-r),1.4);o=vec4(c*g*a*1.6,0.);} // Strahlenkranz
  else if(k==23){float an=atan(vP.y,vP.x);float s=.5+.5*sin(an*3.+log(r+.03)*6.5+t*2.6);float g=pow(s,2.5)*smoothstep(1.,.3,r)*smoothstep(.16,.34,r);o=vec4(mix(vec3(1.,.55,.3),c,smoothstep(.25,.7,r))*g*a,g*a*.25);} // Sog
  else if(k==24){float q=floor(t*13.);float y=(vn(vec2(vP.x*4.+q*3.1,q))-.5)*1.1*(1.-vP.x*vP.x)+(vn(vec2(vP.x*13.+q,q*2.))-.5)*.3*(1.-vP.x*vP.x);float d=abs(vP.y-y);float g=smoothstep(.07,0.,d)+exp(-d*7.)*.45;g*=smoothstep(1.,.85,abs(vP.x));o=vec4((c*g+vec3(1.)*smoothstep(.03,0.,d))*a,0.);} // Blitz
  else if(k==25){float q=max(0.,1.-r);q=q*q*(3.-2.*q)*a;o=vec4(c*q,q);} // dunkler Grund, damit Licht leuchtet statt zu überstrahlen
  else discard;
}`;

export const TEXT_VS = HEAD + `
layout(location=0) in vec2 aG; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2;
uniform vec2 uCam,uView; out vec2 vUv; flat out vec4 vC;
void main(){vUv=mix(i1.xy,i1.zw,aG*.5+.5);vC=i2;gl_Position=vec4((i0.xy+aG*i0.zw-uCam)*uView,0,1);}`;
export const TEXT_FS = HEAD + `in vec2 vUv; flat in vec4 vC; uniform sampler2D uT; out vec4 o;
void main(){vec4 t=texture(uT,vUv);o=vec4(mix(vec3(.02,.05,.14)*t.a,vC.rgb*t.a,t.r/max(t.a,.01)),t.a)*vC.a;}`;

export const SPR_FS = HEAD + NOISE + `in vec2 vUv; flat in vec4 vC; uniform sampler2D uT; out vec4 o; void main(){o=texture(uT,vUv)*vC.a*vec4(vC.rgb,1.);}`;

export const COPY_FS = HEAD + `in vec2 vUv; uniform sampler2D uT; out vec4 o; void main(){o=texture(uT,vUv);}`;
export const DOWN_FS = HEAD + `in vec2 vUv; uniform sampler2D uT; uniform vec2 uPx; uniform float uTh; out vec4 o;
void main(){vec3 s=texture(uT,vUv).rgb*4.;s+=texture(uT,vUv+uPx).rgb+texture(uT,vUv-uPx).rgb+texture(uT,vUv+uPx*vec2(1,-1)).rgb+texture(uT,vUv+uPx*vec2(-1,1)).rgb;s/=8.;
 if(uTh>0.){float m=max(s.r,max(s.g,s.b));s*=smoothstep(uTh,uTh+.6,m);}o=vec4(min(s,vec3(8.)),1.);}`;
export const UP_FS = HEAD + `in vec2 vUv; uniform sampler2D uT; uniform vec2 uPx; uniform float uK; out vec4 o;
void main(){vec2 p=uPx;vec3 s=texture(uT,vUv+vec2(-p.x*2.,0)).rgb+texture(uT,vUv+vec2(p.x*2.,0)).rgb+texture(uT,vUv+vec2(0,p.y*2.)).rgb+texture(uT,vUv+vec2(0,-p.y*2.)).rgb;
 s+=(texture(uT,vUv+p).rgb+texture(uT,vUv-p).rgb+texture(uT,vUv+p*vec2(1,-1)).rgb+texture(uT,vUv+p*vec2(-1,1)).rgb)*2.;o=vec4(s/12.*uK,0.);}`;
export const POST_FS = HEAD + NOISE + `in vec2 vUv; uniform sampler2D uT,uB; uniform float uTime,uBloom,uHurt,uInk,uDark; uniform vec3 uTintC,uRayC; uniform vec4 uRf; uniform vec2 uCenter; uniform float uAsp; out vec4 o;
void main(){
  vec2 uv=vUv+vec2(sin(vUv.y*17.+uTime*1.3),cos(vUv.x*15.+uTime*1.1))*.0006*(1.+uHurt*5.);
  vec2 d=vUv-.5; vec3 c=texture(uT,uv).rgb;
  if(uHurt>.01){c.r=texture(uT,uv+d*.012*uHurt).r;c.b=texture(uT,uv-d*.012*uHurt).b;}
  c+=texture(uB,uv).rgb*uBloom;
  if(uRf.x>.01){ // Lichtstrahlen auch vor der Spielebene: Volumen statt Kulisse
    vec2 rp=vec2((vUv.x-.5)*uAsp-.12+uRf.y,1.85-vUv.y+uRf.z*.25); float an=rp.x/rp.y; float r=smoothstep(.46,.92,vn(vec2(an*7.+uTime*.06+3.,uTime*.09))*.65+vn(vec2(an*19.-uTime*.08,uTime*.13))*.35);
    c+=uRayC*r*uRf.x*.3*smoothstep(-.05,1.05,vUv.y)*(1.-c*.45);}
  if(uDark>0.){vec2 q=(vUv-uCenter)*vec2(uAsp,1.);c*=mix(1.,smoothstep(.95,.16,length(q)),uDark*.9);}
  if(uInk>0.){vec2 q=(vUv-uCenter)*vec2(uAsp,1.);float n=fbm(vUv*vec2(uAsp,1.)*3.5+uTime*.12);c=mix(c,vec3(.015,.0,.035),clamp(uInk*smoothstep(.06,.34,length(q)+n*.3-.12),0.,.97));}
  c=c*(1.+c*.12)/(1.+c*.28)*1.14; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.17); c=mix(c,c*c*(3.-2.*c),.22*step(0.,1.-max(c.r,max(c.g,c.b)))); 
  float v=dot(d,d); c*=1.-v*.62; c=mix(c,vec3(.75,.02,.05),uHurt*smoothstep(.08,.5,v)*.75); c+=uTintC*smoothstep(.1,.5,v);
  o=vec4(c,1.);
}`;
