/* Epic checkmate animation: the piece that gives mate leaps off the board, turns once in slow motion and slams down.
   One WebGL canvas over the whole app draws all of it; the real board, already in its final position, waits hidden underneath,
   so nothing the app redraws meanwhile matters. index.html decides when (EPM, mateArm, animBoard). Prototype: dev/looks/mate-jump.
   A mate with a rook in line with the king has its own film (mate-rook.js, loaded by itself later); when it is not ready or the device is too slow, it leaps too.
   Everything drawn is worked out from the time t, so any instant can be drawn alone (__mateSeek, for the tests). */
const D2R=Math.PI/180;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,u)=>a+(b-a)*u,seg=(t,a,b)=>clamp((t-a)/(b-a));
const E={l:u=>u,o:u=>1-(1-u)**3,i:u=>u**3,io:u=>u<.5?4*u**3:1-(-2*u+2)**3/2};
/* value of a track of [time,value,ease] at t */
function tr(t,k){if(t<=k[0][0])return k[0][1];for(let i=1;i<k.length;i++)if(t<k[i][0]){const a=k[i-1],b=k[i];return mix(a[1],b[1],E[b[2]||'l']((t-a[0])/(b[0]-a[0])));}return k[k.length-1][1];}
let seedN=1;const rnd=()=>{seedN=(seedN*16807)%2147483647;return seedN/2147483647;};
/* ---- timeline, in seconds: up = it takes off, hit = it lands ---- */
const V={up:.18,hit:1.95,end:3.3};
let S0=null;/* the mate on screen: f,g = from,to (squares from the centre), k = the king, pos, cap, me */
let W=0,H=0,OX=0,OY=0,q=0,d=0,SW=0,PR=1;
/* one clock for the whole flight: height, travel and the turn all follow it, so nothing stops before something else starts.
   c = when it is slowest, a = how slow */
const flight=(u,c,a)=>a*u+(1-a)*((u-c)**3+c**3)/((1-c)**3+c**3);
function pose(t){const v=V,{f,g}=S0,h=v.hit,side=Math.sign(f[0]-g[0])||(g[0]>0?-1:1),k=flight(seg(t,v.up,h),.4,.42),T=.38,z=1-(k<T?1-k/T:(k-T)/(1-T))**2;
  /* o = how far from the middle of the view: it crosses the screen in an arc */
  const p={o:[side*.9*(1-1.6*k),.5*(1-k)-1.9*k*(1-k)],x:mix(f[0],g[0],k),y:mix(f[1],g[1],k),z:12.8*z,ax:-360*k,ay:-28*Math.sin(k*2*Math.PI)*(1-k*.5),az:-30*Math.sin(k*Math.PI),s:1+1.3*z};
  if(t<v.up)p.s=1-.13*Math.sin(seg(t,0,v.up)*Math.PI*.9);
  if(t>h){const a=t-h;p.s=1+.2*Math.exp(-a*9)*Math.cos(a*26);}
  return p;}
function camAt(t){const v=V,h=v.hit,c={rx:tr(t,[[0,0],[.62,19,'io'],[h-.22,13],[h,9],[h+.8,0,'io']]),rz:tr(t,[[0,0],[.62,-9,'io'],[h-.22,9],[h,4],[h+.8,0,'io']]),dist:tr(t,[[0,0],[v.up,-1.2,'o'],[.62,2,'o'],[h-.22,.5],[h,-3.5,'i'],[h+.8,0,'io']]),tk:tr(t,[[0,0],[.62,.86,'io'],[h-.65,.87],[h,.5,'io'],[h+.8,0,'io']])};
  const a=t-h,k=a>0?Math.exp(-a*7)*.34:0;c.sx=k*Math.sin(a*88);c.sy=k*Math.cos(a*73);c.rz+=k*5*Math.sin(a*60);return c;}
/* ---- maths: camera space from the centre of the board, x right, y down, z towards the eye, which is at distance d ---- */
const mul=(a,b)=>{const r=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)r.push(a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j]);return r;},ap=(m,v)=>[0,1,2].map(i=>m[i*3]*v[0]+m[i*3+1]*v[1]+m[i*3+2]*v[2]);
const RX=a=>{const c=Math.cos(a*D2R),s=Math.sin(a*D2R);return[1,0,0,0,c,-s,0,s,c]},RY=a=>{const c=Math.cos(a*D2R),s=Math.sin(a*D2R);return[c,0,s,0,1,0,-s,0,c]},RZ=a=>{const c=Math.cos(a*D2R),s=Math.sin(a*D2R);return[c,-s,0,s,c,0,0,0,1]};
const TH=.085; /* half thickness of the piece, in squares */
function rig(t){const c=camAt(t),p=pose(t),R=mul(RX(c.rx),RZ(c.rz)),o=p.o,P=ap(R,[(p.x-o[0])*q,(p.y-o[1])*q,p.z*q]),T=[-P[0]*c.tk+c.sx*q,-P[1]*c.tk+c.sy*q,-c.dist*q];return{c,p,R,T};}
const world=(g,v)=>{const a=ap(g.R,[v[0]*q,v[1]*q,v[2]*q]);return[a[0]+g.T[0],a[1]+g.T[1],a[2]+g.T[2]];};
const scr=w=>{const k=d/Math.max(d*.04,d-w[2]);return[w[0]*k,w[1]*k,k];}; /* from the centre of the stage */
/* ---- WebGL ---- */
let gl=null,cvs=null;
const VS=`#version 300 es
layout(location=0)in vec3 p;layout(location=1)in vec2 u;layout(location=2)in vec4 c;uniform vec3 uV;uniform vec2 uO;out vec2 uv;out vec4 co;
void main(){uv=u;co=c;float w=uV.z-p.z;gl_Position=vec4((p.x*uV.z+uO.x*w)/(uV.x*.5),-(p.y*uV.z+uO.y*w)/(uV.y*.5),0.,w);}`;
const FSPR=`#version 300 es
precision mediump float;in vec2 uv;in vec4 co;uniform sampler2D uT;out vec4 o;void main(){o=texture(uT,uv)*co;}`;
/* the board: out of focus, dark, with the wave of the hit and the red square of the king */
const FBRD=`#version 300 es
precision highp float;in vec2 uv;in vec4 co;uniform sampler2D uT;uniform float uRad,uLod,uBri,uSat,uA,uRed;uniform vec2 uE,uKg;out vec4 o;
vec4 tap(vec2 p){vec2 w=max(fwidth(uv),vec2(uRad*.4)),e=smoothstep(-w*.5,w*.5,p)*smoothstep(-w*.5,w*.5,1.-p);return vec4(textureLod(uT,clamp(p,.001,.999),uLod).rgb,1.)*e.x*e.y;}
void main(){vec4 c;
 if(uRad>0.){c=tap(uv);for(int i=0;i<8;i++){float a=float(i)*2.4,r=sqrt((float(i)+.7)/8.);c+=tap(uv+vec2(cos(a),sin(a))*r*uRad);}c/=9.;}
 else{vec2 w=fwidth(uv),e=smoothstep(-w*.5,w*.5,uv)*smoothstep(-w*.5,w*.5,1.-uv);c=vec4(texture(uT,uv).rgb,1.)*e.x*e.y;}
 if(uA>=0.){vec2 q=floor(uv*8.)-3.5,k=(fract(uv*8.)-.5)*step(length(q-uKg),.1);float r=length(k)/.707;
  if(length(q-uKg)<.1){float al=r<.35?mix(1.,.6,r/.35):mix(.6,0.,min(1.,(r-.35)/.37));c.rgb=mix(c.rgb,mix(vec3(1.,.165,.165),vec3(.9,0.,0.),min(1.,r/.35)),al*uRed*c.a);}
  float ds=length(q-uE),u=uA-ds*.055;if(u>0.&&u<.32)c.rgb=mix(c.rgb,vec3(c.a),(1.-u/.32)*.62*exp(-ds*.2));}
 float g=dot(c.rgb,vec3(.213,.715,.072));c.rgb=mix(vec3(g),c.rgb,uSat)*uBri;o=c;}`;
/* any flat piece drawing becomes a solid slab with lit sides; several instants are averaged when it moves fast */
const FPC=`#version 300 es
precision highp float;uniform vec2 uR;uniform float uPR,uD,uH,uRest,uBlk;uniform int uN;uniform float uK[8];uniform vec3 uT[8];uniform mat3 uM[8];uniform sampler2D uC,uS;out vec4 o;
float sd(vec2 p){vec2 c=clamp(p,-.5,.5);return textureLod(uS,c+.5,0.).r+length(p-c);}
vec4 one(vec3 W,vec3 T,mat3 M,float K){
 vec3 ro=(vec3(0,0,uD)-T)*M/K,rd=W*M/K; /* v*M = transpose(M)*v */
 vec3 b=vec3(.5,.5,uH),inv=1./(rd+vec3(1e-7)),a1=(-b-ro)*inv,a2=(b-ro)*inv,mn=min(a1,a2),mx=max(a1,a2);
 float t0=max(max(mn.x,mn.y),max(mn.z,0.)),t1=min(mx.x,min(mx.y,mx.z));if(t0>=t1)return vec4(0);
 float t=t0,l=length(rd.xy);vec3 p=ro+rd*t;float s=sd(p.xy);bool face=abs(abs(p.z)-uH)<1e-3&&s<0.,hit=face;
 if(!hit)for(int i=0;i<40;i++){t+=max(s,.002)/l;if(t>t1)break;p=ro+rd*t;s=sd(p.xy);if(s<.001){hit=true;break;}}
 if(!hit)return vec4(0);
 vec2 e=vec2(.011,0);vec2 g=vec2(sd(p.xy+e.xy)-sd(p.xy-e.xy),sd(p.xy+e.yx)-sd(p.xy-e.yx));g/=max(length(g),1e-4);
 vec3 n,al;float sz=sign(p.z);
 if(face){float bv=smoothstep(-.05,0.,s);n=normalize(vec3(g*bv*.95,sz));vec4 c=textureLod(uC,p.xy+.5,clamp(log2(512./(uPR*K))-.6,0.,5.));al=c.rgb/max(c.a,.3);al=pow(al,vec3(2.2));al=mix(al,vec3(.012),smoothstep(.95,.6,c.a)*smoothstep(-.03,-.006,s));}
 else{float r=smoothstep(uH*.72,uH,abs(p.z));n=normalize(vec3(g,sz*r*.9));al=mix(vec3(.17,.165,.18),vec3(.03,.03,.036),uBlk)*mix(1.,.55,r);}
 n=normalize(M*n);vec3 v=normalize(-W),L=normalize(vec3(-.45,-.65,.75)),B=normalize(vec3(.6,.25,-.35));
 float df=max(dot(n,L),0.),sp=pow(max(dot(n,normalize(L+v)),0.),38.),rim=pow(1.-max(dot(n,v),0.),2.6);
 vec3 lit=al*(.2+df*1.02)+sp*mix(.22,.3,uBlk)+vec3(.45,.6,1.)*(rim*mix(.38,.6,uBlk)+max(dot(n,B),0.)*.3+uBlk*.018);
 vec3 c=mix(lit,al,uRest); /* at rest on the board it is exactly the app's piece */
 return vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}
void main(){vec2 F=vec2(gl_FragCoord.x-uR.x,uR.y-gl_FragCoord.y);vec4 s=vec4(0);for(int i=0;i<uN;i++)s+=one(vec3((F+fract(vec2(.755,.57)*float(i)+.5)-.5)/uPR,-uD),uT[i],uM[i],uK[i]);o=s/float(uN);}`;
let PS,PB,PP,vbo,PG=null;const VB=new Float32Array(9*6*900);let vn=0,tex=null,T={};
/* compiled without waiting for the result, so the app does not stop meanwhile */
function prog(fs){const sh=(k,s)=>{const x=gl.createShader(k);gl.shaderSource(x,s);gl.compileShader(x);return x;},p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);return p;}
function uni(p){if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('shader: '+gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)).join(' '));const u={p};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name;u[a.replace('[0]','')]=gl.getUniformLocation(p,a);}return u;}
function upload(k,src,mip=true){const t=T[k]||(T[k]=gl.createTexture());gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);if(mip)gl.generateMipmap(gl.TEXTURE_2D);
  const P=(a,b)=>gl.texParameteri(gl.TEXTURE_2D,a,b);P(gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);P(gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);P(gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);}
function view(u){gl.uniform3f(u.uV,W,H,d);gl.uniform2f(u.uO,OX,OY);}
function send(){gl.bufferSubData(gl.ARRAY_BUFFER,0,VB,0,vn);const n=vn/9;vn=0;return n;}
function flush(){if(!vn)return;gl.useProgram(PS.p);view(PS);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T[tex]);gl.drawArrays(gl.TRIANGLES,0,send());}
/* a textured quad in camera space. col is [r,g,b] 0-1; add = light on top of what is there */
function quad4(t,uv,A,B,C,D,col,a,add){if(a<=0)return;if(t!==tex||vn+54>VB.length){flush();tex=t;}a=Math.min(1,a);const r=col[0]*a,g=col[1]*a,b=col[2]*a,k=add?0:a,[u0,v0,u1,v1]=uv;
  for(const[p,u,v]of[[A,u0,v0],[B,u1,v0],[C,u1,v1],[A,u0,v0],[C,u1,v1],[D,u0,v1]]){VB[vn++]=p[0];VB[vn++]=p[1];VB[vn++]=p[2]||0;VB[vn++]=u;VB[vn++]=v;VB[vn++]=r;VB[vn++]=g;VB[vn++]=b;VB[vn++]=k;}}
const hx={},rgb=c=>hx[c]||(hx[c]=[1,3,5].map(i=>parseInt(c.substr(i,2),16)/255));
/* atlas: 12 pieces, soft dot, white */
const cell=(c,r)=>[(c*256+1)/2048,(r*256+1)/1024,(c*256+255)/2048,(r*256+255)/1024],ORD='KQRBNP',pcUV=k=>cell(ORD.indexOf(k[1]),k[0]==='w'?0:1),DOTuv=cell(0,2),WHT=[300/2048,600/1024,400/2048,700/1024];
const rect=(t,uv,x,y,w,h,c,a,add,rot=0)=>{const s=Math.sin(rot),k=Math.cos(rot),P=(i,j)=>[x+i*w*k-j*h*s,y+i*w*s+j*h*k,0];quad4(t,uv,P(-.5,-.5),P(.5,-.5),P(.5,.5),P(-.5,.5),rgb(c),a,add);};
const spr=(c,X,Y,r,a)=>{if(r>0)rect('atlas',DOTuv,X,Y,2*r,2*r,c,a,1);};
function line(x1,y1,x2,y2,w,c,a){const l=Math.hypot(x2-x1,y2-y1)||1,nx=-(y2-y1)/l*w/2,ny=(x2-x1)/l*w/2;quad4('atlas',WHT,[x1+nx,y1+ny],[x2+nx,y2+ny],[x2-nx,y2-ny],[x1-nx,y1-ny],rgb(c),a,1);}
function frame(g,x,y,h,rot,c,w,a){if(a<=0)return;const k=Math.cos(rot),s=Math.sin(rot),P=[[-h,-h],[h,-h],[h,h],[-h,h]].map(([i,j])=>scr(world(g,[x+i*k-j*s,y+i*s+j*k,0])));P.forEach((p,i)=>{const n=P[(i+1)%4],l=Math.hypot(n[0]-p[0],n[1]-p[1])||1,u=(n[0]-p[0])/l*w/2,v=(n[1]-p[1])/l*w/2;line(p[0]-u,p[1]-v,n[0]+u,n[1]+v,w,c,a);});}
/* a flat thing lying on the board: centre, size, angle, all in squares */
function flat(g,uv,x,y,z,s,rot,c,a){const k=Math.cos(rot)*s/2,m=Math.sin(rot)*s/2,P=(i,j)=>world(g,[x+i*k-j*m,y+i*m+j*k,z]);quad4('atlas',uv,P(-1,-1),P(1,-1),P(1,1),P(-1,1),c,a,0);}
/* exact distance transform, one line at a time */
function edt(f,n){const g=new Float64Array(n*n),v=new Int32Array(n),z=new Float64Array(n+1),r=new Float64Array(n);
  const one=(get,set)=>{let k=0;v[0]=0;z[0]=-1e20;z[1]=1e20;for(let i=1;i<n;i++){let s;do{const j=v[k];s=((get(i)+i*i)-(get(j)+j*j))/(2*i-2*j);}while(s<=z[k]&&--k>=0);k++;v[k]=i;z[k]=s;z[k+1]=1e20;}
    k=0;for(let i=0;i<n;i++){while(z[k+1]<i)k++;r[i]=(i-v[k])**2+get(v[k]);}for(let i=0;i<n;i++)set(i,r[i]);};
  for(let x=0;x<n;x++)one(i=>f[i*n+x],(i,a)=>{g[i*n+x]=a});for(let y=0;y<n;y++)one(i=>g[y*n+i],(i,a)=>{g[y*n+i]=a});return g;}
/* ---- the pieces of the set in use ---- */
let IMG={},SET=null;
const cv=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d',{willReadFrequently:true})];};
const idle=()=>new Promise(r=>window.requestIdleCallback?requestIdleCallback(()=>r(),{timeout:400}):setTimeout(r,30));
const setOf=()=>[...document.documentElement.classList].find(c=>c.startsWith('ps-'))||'';
async function loadSet(){const my=setOf(),im={};if(my==='ps-blind'){SET=null;return;}
  const pr=document.createElement('div');pr.style.cssText='position:fixed;left:-99px;width:9px;height:9px;visibility:hidden';document.body.append(pr);const urls={};let pad=.88;
  for(const c of'wb')for(const p of ORD){pr.className='pc '+c+p;const s=getComputedStyle(pr);urls[c+p]=/url\("?(.*?)"?\)/.exec(s.backgroundImage)?.[1];const z=parseFloat(s.backgroundSize);if(/%/.test(s.backgroundSize)&&z>30)pad=z/100;}pr.remove();
  for(const k in urls){/* a size of its own, or some browsers draw nothing */
    let s=await (await fetch(urls[k].replace(/\\"/g,'"'))).text();if(!/<svg[^>]*\swidth=/.test(s))s=s.replace('<svg','<svg width="512" height="512"');
    const i=new Image();i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);await i.decode();const[c,x]=cv(512),m=512*(1-pad)/2;x.drawImage(i,m,m,512*pad,512*pad);im[k]=c;await idle();}
  while(S0?.on)await new Promise(r=>setTimeout(r,150));if(my!==setOf())return loadSet();
  for(const k in T)if(/^[cs][wb][A-Z]$/.test(k)){gl.deleteTexture(T[k]);delete T[k];}
  IMG=im;const[c,x]=cv(2048,1024);for(const k in IMG){const u=pcUV(k);x.drawImage(IMG[k],Math.round(u[0]*2048-1)+1,Math.round(u[1]*1024-1)+1,254,254);}
  let g=x.createRadialGradient(128,640,0,128,640,126);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.5)');g.addColorStop(.6,'rgba(255,255,255,.11)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,512,256,256);x.fillStyle='#fff';x.fillRect(256,512,256,256);upload('atlas',c);await idle();
  for(const k in IMG){if(S0?.on||my!==setOf())break;loadPiece(k);await idle();}
  if(my!==setOf())return loadSet();SET=my;}
/* the shape of a piece as distances to its edge, worked out once per piece */
function loadPiece(k){if(T['s'+k])return;const n=192,[,y]=cv(n);y.drawImage(IMG[k],0,0,n,n);const a=y.getImageData(0,0,n,n).data,I=1e12,fo=new Float64Array(n*n),fi=new Float64Array(n*n);for(let i=0;i<n*n;i++){const on=a[i*4+3]>70;fo[i]=on?0:I;fi[i]=on?I:0;}
  const o=edt(fo,n),i2=edt(fi,n),s=new Float32Array(n*n);for(let i=0;i<n*n;i++)s[i]=(Math.sqrt(o[i])-Math.sqrt(i2[i]))/n;
  const b=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){let m=0,w=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const X=x+i,Y=y+j;if(X<0||Y<0||X>=n||Y>=n)continue;m+=s[Y*n+X];w++;}b[y*n+x]=m/w;}
  upload('c'+k,IMG[k]);const t=T['s'+k]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.R16F,n,n,0,gl.RED,gl.FLOAT,b);
  for(const[p,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,p,v);}
/* two pictures of the board, as it looks in the app: in flight (pieces painted in, so the blur is one cheap lookup) and for the hit (empty: the pieces move on their own) */
function pictures(el,cols){const B=1024,C=B/8,co=el?[...el.querySelectorAll('.co')].filter(e=>e.offsetParent):[],r0=el?.getBoundingClientRect();
  const[c,x]=cv(B);for(let r=0;r<8;r++)for(let f=0;f<8;f++){x.fillStyle=cols[r*8+f];x.fillRect(f*C,r*C,C,C);}
    x.textBaseline='middle';x.textAlign='center';for(const e of co){const r=e.getBoundingClientRect(),s=getComputedStyle(e);x.fillStyle=s.color;x.font=`${s.fontWeight} ${parseFloat(s.fontSize)*B/r0.width}px ${s.fontFamily}`;x.fillText(e.textContent,(r.x+r.width/2-r0.x)/r0.width*B,(r.y+r.height/2-r0.y)/r0.height*B);}
    upload('hit',c);for(const[p,s]of[...S0.pos,...(S0.cap?[S0.cap]:[])])x.drawImage(IMG[p],(s[0]+3.5)*C,(s[1]+3.5)*C,C,C);upload('air',c);}
/* dx, dy in squares and angle of the falling king, a seconds after the hit; it ends as .km leaves it on the real board */
function kingFall(a){const u=a-.3;if(a<=0)return[0,0,0];if(u<=0)return[Math.sin(a*70)*.05*(1-a/.3),0,0];const m=Math.min(1,u/.3);return[-m*.03,m*.06,-D2R*(u<.3?88*(u/.3)**2:88-13*Math.abs(Math.sin((u-.3)*11))*Math.exp(-(u-.3)*6))];}
function drawBoard(t,g){const v=V,a=t-v.hit,e=S0.g,kq=S0.k;
  const n=t<=0?0:a<0?E.o(seg(t,.05,.6))*(1-.35*seg(t,v.hit-.45,v.hit)):.65*(1-E.io(seg(a,.12,.95))),bl=t<=0||a>=0?0:.7*seg(t,v.up,.6)*(1-seg(t,v.hit-.5,v.hit-.08));
  const A=n*.93;gl.clearColor(7/255*A,9/255*A,17/255*A,A);gl.clear(gl.COLOR_BUFFER_BIT);
  const bri=1-.66*n,M=4.24,P=(i,j)=>world(g,[i*M,j*M,0]),m=(M-4)/8;
  vn=0;quad4(null,[-m,-m,1+m,1+m],P(-1,-1),P(1,-1),P(1,1),P(-1,1),[1,1,1],1);tex=null;
  gl.useProgram(PB.p);view(PB);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T[a>=0?'hit':'air']);gl.uniform1f(PB.uRad,bl*.0115);gl.uniform1f(PB.uLod,bl>0?Math.max(1.2,bl*2.2):0);gl.uniform1f(PB.uBri,bri);gl.uniform1f(PB.uSat,1-.45*n);gl.uniform1f(PB.uA,a>=0?a:-1);gl.uniform1f(PB.uRed,a>0?clamp(a/.12)*mix(.8+.2*Math.cos(a*9)*Math.max(0,1-a/1.1),1,seg(a,.9,1.3)):0);gl.uniform2f(PB.uE,...e);gl.uniform2f(PB.uKg,...kq);gl.drawArrays(gl.TRIANGLES,0,send());
  if(t>0&&a<.4){const p=g.p,sz=1.1+p.z*.16;flat(g,DOTuv,p.x+p.z*.06,p.y+p.z*.08+.08,0,sz*1.25,0,[0,0,0],clamp(1.05-p.z*.045)*(a>0?1-a/.4:1)*.95*seg(t,0,.1));}
  if(a>=0){const c=[bri,bri,bri];for(const[pc,p]of S0.pos){let dx=0,dy=0,k=1,r=0;
      if(p[0]===kq[0]&&p[1]===kq[1]){[dx,dy,r]=kingFall(a);dx+=.08*Math.sin(r);dy+=.08*(1-Math.cos(r));}
      else{const D=Math.hypot(p[0]-e[0],p[1]-e[1]),w=(a-D*.05)/.34;if(w>0&&w<1){const u=Math.sin(w*Math.PI);dy=-u*.34*Math.exp(-D*.22);k=1+.16*u*Math.exp(-D*.2);r=Math.sin(w*6.283)*7*D2R*Math.exp(-D*.25)*(p[0]<e[0]?-1:1);}}
      flat(g,pcUV(pc),p[0]+dx,p[1]+dy,0,k,r,c,1);}
    if(a>.45)flat(g,pcUV(S0.me),e[0],e[1],0,1,0,c,1);
    if(S0.cap){const u=seg(a,0,.7),p=S0.cap[1];if(u<1)flat(g,pcUV(S0.cap[0]),p[0]-u*4.2,p[1]-(u*3.3-u*u*2.5),u*2,1+u*.6,-u*620*D2R,c,1-u*u);}}
  flush();}
const pieceM=g=>{const p=g.p;return mul(g.R,mul(RX(p.ax),mul(RY(p.ay),RZ(p.az))));};
function drawPiece(t){const v=V;if(t<=0||t>v.hit+.45)return;flush();
  const at=ti=>{const g=rig(ti),p=g.p,w=world(g,[p.x,p.y,p.z+TH]),M=pieceM(g),K=q*p.s,pts=[];for(const i of[-.5,.5])for(const j of[-.5,.5])for(const k of[-TH,TH]){const c=ap(M,[i*K,j*K,k*K]);pts.push(scr([c[0]+w[0],c[1]+w[1],c[2]+w[2]]));}return{g,w,M,K,pts};};
  /* as many instants as the piece has moved on screen: motion blur when it is fast, clean edges when it is slow */
  const SH=.009,A=at(t),B=at(t-SH);let mv=0;A.pts.forEach((p,i)=>mv=Math.max(mv,Math.hypot(p[0]-B.pts[i][0],p[1]-B.pts[i][1])));const still=t<v.up||t>v.hit,n=still?3:clamp(Math.ceil(mv/3.5),3,7),S=[A];for(let i=1;i<n;i++)S.push(still?A:at(t-SH*i/(n-1)));
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const s of S)for(const p of s.pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}
  x0=Math.max(-W/2-OX,x0-2);x1=Math.min(W/2-OX,x1+2);y0=Math.max(-H/2-OY,y0-2);y1=Math.min(H/2-OY,y1+2);if(x1<=x0||y1<=y0)return;
  const w=cvs.width,h=cvs.height;gl.useProgram(PP.p);view(PP);gl.uniform2f(PP.uR,w/2+OX*w/W,h/2-OY*h/H);gl.uniform1f(PP.uPR,w/W);gl.uniform1f(PP.uD,d);gl.uniform1f(PP.uH,TH);gl.uniform1f(PP.uBlk,S0.me[0]==='b'?1:0);
  gl.uniform1f(PP.uRest,t<v.up?1-seg(t,0,v.up):seg(t,v.hit+.05,v.hit+.4));
  gl.uniform1i(PP.uN,n);gl.uniform1fv(PP.uK,S.map(s=>s.K));gl.uniform3fv(PP.uT,S.flatMap(s=>s.w));gl.uniformMatrix3fv(PP.uM,true,S.flatMap(s=>s.M));
  gl.uniform1i(PP.uC,0);gl.uniform1i(PP.uS,1);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,T['s'+S0.me]);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T['c'+S0.me]);
  vn=0;quad4(null,[0,0,1,1],[x0,y0],[x1,y0],[x1,y1],[x0,y1],[1,1,1],1);tex=null;gl.drawArrays(gl.TRIANGLES,0,send());}
/* ---- light, dust and sparks ---- */
function drawFx(t,g){const v=V,{f,g:e}=S0;if(t<=0)return;
  const flash=(a,c)=>rect('atlas',WHT,-OX,-OY,W,H,c,a,1);
  if(t<v.up+1){const p=scr(world(g,[f[0],f[1],0])),ch=seg(t,0,v.up),a=t-v.up;
    if(a<0){spr('#7fa6ff',p[0],p[1],q*(1.5-.5*ch)*p[2],ch*.75);frame(g,f[0],f[1],mix(.95,.5,E.o(ch)),0,'#a9c2ff',2,ch);}
    else{spr('#8fb0ff',p[0],p[1],q*(1.6+a*5)*p[2],1-a/.45);spr('#ffffff',p[0],p[1],q*(.9+a*2)*p[2],1-a/.2);
      for(let i=0;i<2;i++)frame(g,f[0],f[1],.5+E.o(seg(a,i*.07,.6+i*.07))*(1.7-i*.5),0,'#b9ccff',2.5-i,(1-seg(a,i*.07,.55+i*.07))*(a>i*.07?1:0));
      seedN=42;for(let i=0;i<46;i++){const an=rnd()*6.283,sp=1+rnd()*3.4,up=2+rnd()*8,L=.35+rnd()*.5,sz=.05+rnd()*.12,u=a/L;if(u>1)continue;const k=1-Math.exp(-a*4),s=scr(world(g,[f[0]+Math.cos(an)*sp*k*.7,f[1]+Math.sin(an)*sp*k*.7,Math.max(0,up*a-7*a*a)]));spr(i%3?'#8fb0ff':'#ffffff',s[0],s[1],q*sz*s[2]*(1.3-u*.6),(1-u)*.95);}}}
  /* trail behind the piece while it climbs */
  if(t>v.up&&t<1.25){seedN=7;for(let i=0;i<44;i++){const te=mix(v.up,.6,i/44),a=t-te,o=[rnd()-.5,rnd()-.5,rnd()-.5],L=.3+rnd()*.3;if(a<0||a>L)continue;const p=pose(te),s=scr(world(g,[p.x+o[0]*.8,p.y+o[1]*.8,p.z+o[2]-a*2])),u=a/L;if(s[2]<4)spr('#6f95ff',s[0],s[1],q*(.55-.3*u)*s[2],(1-u)*.42);}}
  /* floating dust in slow motion above the board */
  const s0=.45,s1=v.hit;if(t>s0&&t<s1){seedN=21;const a=t-s0;for(let i=0;i<36;i++){const X=(rnd()-.5)*Math.min(W,SW*1.7),Y=(rnd()-.5)*Math.min(H,SW*1.7),z=.3+rnd(),r=(1+rnd()*2.6)*z;spr('#a9c2ff',X+Math.sin(a+i)*6,Y-a*14*z,r*2,.55*Math.min(1,a*4)*(1-seg(t,s1-.2,s1)));}
    const k=seg(t,s1-.2,s1);if(k>0){const c=scr(world(g,[e[0],e[1],0]));frame(g,e[0],e[1],mix(1.6,.5,k),(1-k)*.6,'#ffe9b0',2,k*.8);seedN=3;for(let i=0;i<34;i++){const an=rnd()*6.283,r=(.28+rnd()*.7)*SW,L=SW*.16*k,x=Math.cos(an),y=Math.sin(an);line(c[0]+x*r,c[1]+y*r,c[0]+x*(r+L),c[1]+y*(r+L),1.2,'#e6edff',.4*k);}}}
  const a=t-v.hit;if(a>=0&&a<1.3){const c=scr(world(g,[e[0],e[1],0]));
    for(let i=0;i<26;i++){const u=a/(.55+.5*((i*.618)%1));if(u>1)continue;const an=i/26*6.283,k=.45+(1+1.3*((i*.37)%1))*E.o(u),s=scr(world(g,[e[0]+Math.cos(an)*k,e[1]+Math.sin(an)*k,.1+u*.4])),r=q*(.28+u*.5);rect('atlas',DOTuv,s[0],s[1],2*r,2*r,'#d9cfb8',(1-u)**2*.42,0);}
    flash(.3-a*5,'#fff4d6');spr('#ffc860',c[0],c[1],q*(2.6+a*4),.75*(1-a/.4));spr('#ffffff',c[0],c[1],q*1.3,.6-a/.12);
    for(let i=0;i<3;i++){const u=seg(a,i*.06,.55+i*.09);if(u>0)frame(g,e[0],e[1],.5+E.o(u)*(2.7-i*.75),(i-1)*.22*E.o(u),i===1?'#ffffff':'#ffd98a',4*(1-u)+.6,(1-u)*.95);}
    seedN=99;for(let i=0;i<64;i++){const an=rnd()*6.283,sp=1.2+rnd()*5,up=2+rnd()*8,L=.4+rnd()*.75,sz=.035+rnd()*.08,u=a/L;if(u>1)continue;const k=(1-Math.exp(-a*3.2))/2.2,z=up*a-9*a*a,s=scr(world(g,[e[0]+Math.cos(an)*(.6+sp*k),e[1]+Math.sin(an)*(.6+sp*k),Math.abs(z)*(z<0?.35:1)]));spr(i%4===0?'#ffffff':'#ffc861',s[0],s[1],q*sz*s[2]*1.6,(1-u)*1.1);}}}
function render(t){const g=rig(t);gl.viewport(0,0,cvs.width,cvs.height);drawBoard(t,g);drawPiece(t);drawFx(t,g);flush();}
/* ---- sound: air, bass and the wooden "tock" of the app. In two parts, so the hit is always with the picture ---- */
let NB,bus=null;
function stopSnd(){if(bus){const b=bus;bus=null;b.gain.setTargetAtTime(0,b.context.currentTime,.02);setTimeout(()=>b.disconnect(),200);}}
/* T = the moment of the sound clock when t was 0 */
function sound(c,part,T,chord){if(!NB||NB.c!==c){const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;NB={c,b};}
  if(!bus){bus=c.createGain();bus.gain.value=.85;const lim=c.createDynamicsCompressor();lim.threshold.value=-8;bus.connect(lim).connect(c.destination);}const out=bus,at=x=>Math.max(c.currentTime,T+x);
  const env=(g,k)=>{g.gain.setValueAtTime(.0001,at(k[0][0]));for(const[a,b]of k.slice(1))g.gain.exponentialRampToValueAtTime(Math.max(b,.0001),at(a));};
  const go=(n,p,k,fr,g)=>{p.setValueAtTime(fr[0][1],at(fr[0][0]));for(const[a,b]of fr.slice(1))p.exponentialRampToValueAtTime(b,at(a));env(g,k);g.connect(out);n.start(at(k[0][0]));n.stop(at(k[k.length-1][0]+.05));};
  const air=(k,fr,Q=1,ty='bandpass')=>{const n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();n.buffer=NB.b;n.loop=true;f.type=ty;f.Q.value=Q;n.connect(f).connect(g);go(n,f.frequency,k,fr,g);};
  const osc=(k,fr,ty='sine')=>{const o=c.createOscillator(),g=c.createGain();o.type=ty;o.connect(g);go(o,o.frequency,k,fr,g);};
  const tock=(b,m,vol)=>{for(const[f,a]of[[520,1],[690,.8],[745,.6],[1120,.35]])osc([[b,0],[b+.001,a*.5*vol],[b+.09,0]],[[b,f*m]]);};
  const u=V.up,h=V.hit,top=.62;
  if(part===1){osc([[0,0],[u,.16],[u+.05,0]],[[0,70],[u,150]],'triangle');osc([[u,0],[u+.012,.6],[u+.4,0]],[[u,120],[u+.35,38]]);air([[u,0],[u+.05,.5],[top,.22],[top+.25,0]],[[u,300],[top,3600]],.9);
    /* slow motion: the air closes, a low hum, two heartbeats */
    const m1=h-.22;air([[top,0],[top+.2,.1],[m1,.07],[m1+.1,0]],[[top,420],[m1,240]],1.5,'lowpass');for(const f of[55,82.5,110.4])osc([[top,0],[top+.25,.09],[m1,.12],[h,0]],[[top,f]]);
    for(const b of[.95,1.17])osc([[b,0],[b+.012,.42],[b+.17,0]],[[b,78],[b+.15,42]]);}
  else{air([[h-.42,0],[h-.03,.62],[h,0]],[[h-.42,350],[h-.02,4200]],1.1);
    tock(h,.62,1.5);tock(h+.004,1,1);osc([[h,0],[h+.004,.95],[h+.55,0]],[[h,135],[h+.3,36]]);air([[h,0],[h+.002,.8],[h+.13,0]],[[h,1500],[h+.13,250]],.6,'lowpass');air([[h+.02,0],[h+.05,.13],[h+.7,0]],[[h+.02,5200],[h+.7,1200]],.5);
    tock(h+.13,1.25,.28);tock(h+.17,1.1,.2);tock(h+.6,.85,.75);tock(h+.74,.95,.3);
    if(chord){[392,494,587,784].forEach((f,i)=>{const b=h+.2+i*.11;osc([[b,0],[b+.01,.17],[b+(i===3?1.5:.6),0]],[[b,f]],'triangle');});osc([[h+.53,0],[h+.56,.14],[h+1.8,0]],[[h+.53,196]]);}}}
/* ---- size and quality: a limit of pixels for each kind of device, and less if it cannot keep up (remembered on this device) ---- */
let Q=1;try{const v=localStorage.getItem('mateQ');/* the queen's film kept its pixels under this same name for a while */if(parseFloat(v)>1){if(!localStorage.getItem('mateQn'))localStorage.setItem('mateQn',v);localStorage.removeItem('mateQ');}else Q=clamp(+v||1,.45,1);}catch(e){}
const keepQ=()=>{try{Q<1?localStorage.setItem('mateQ',Q.toFixed(2)):localStorage.removeItem('mateQ');}catch(e){}};
function size(r){W=innerWidth;H=innerHeight;q=r.width/8;d=q*21;SW=q*8.9;OX=r.x+r.width/2-W/2;OY=r.y+r.height/2-H/2;fit();}
function fit(){const max=matchMedia('(pointer:coarse)').matches?1.1e6:2.2e6;PR=Math.min(Math.max(1.5,Math.min(2,devicePixelRatio||1)),Math.sqrt(max/(W*H)))*Q;cvs.width=Math.round(W*PR);cvs.height=Math.round(H*PR);}
/* ---- run ---- */
let raf=0;
function end(){if(!S0?.on)return;S0.on=false;cancelAnimationFrame(raf);const s=S0;s.el.style.visibility='';if(s.done)return;s.done=1;s.el.classList.add('km');
  /* the real board is already as the last frame: a short fade hides what little changes */
  cvs.style.pointerEvents='none';const c=cvs,hide=()=>{if(!S0?.on){c.style.display='none';c.width=c.height=1;}};if(s.t>V.hit+.9){const an=c.animate([{opacity:1},{opacity:0}],{duration:140});an.onfinish=an.oncancel=hide;}else{hide();stopSnd();}
  removeEventListener('keydown',onKey,true);removeEventListener('popstate',end);removeEventListener('resize',onSize);document.removeEventListener('visibilitychange',end);s.onEnd?.();}
/* a key only skips it: Escape must not also close what is behind */
const onKey=e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;e.preventDefault();e.stopImmediatePropagation();end();};
const onSize=()=>{if(Math.abs(innerWidth-W)>2||Math.abs(innerHeight-H)>90)end();};
/* el = the board (already redrawn), o = {from,to,before,after (maps square -> piece),drag,ctx,chord,onEnd} */
function stage(el,o){const r=el.getBoundingClientRect(),sq=[...el.querySelectorAll(':scope>.sq')];if(sq.length!==64||r.width<80)return false;
  const flip=sq[0].dataset.s==='h1'?-1:1,xy=s=>[(s.charCodeAt(0)-97-3.5)*flip,(8-s[1]-3.5)*flip],me=o.after[o.to],B=o.before||{};
  const king=Object.keys(o.after).find(s=>o.after[s]===(me[0]==='w'?'b':'w')+'K');if(!king)return false;
  /* the piece it takes flies off with the hit; a dragged move has already taken it, so the piece leaps from where it was dropped */
  let cs=null;if(!o.drag&&o.from!==o.to){if(B[o.to])cs=o.to;else if(me[1]==='P'&&o.from[0]!==o.to[0])cs=o.to[0]+o.from[1];}
  S0={on:true,el,me,f:xy(o.drag?o.to:o.from),g:xy(o.to),k:xy(king),pos:Object.entries(o.after).filter(([s])=>s!==o.to).map(([s,p])=>[p,xy(s)]),cap:cs&&B[cs]&&B[cs][0]!==me[0]?[B[cs],xy(cs)]:null,onEnd:o.onEnd,t:0};
  /* the colours of the squares as they are now; the red one of the king comes with the hit */
  const cs0=getComputedStyle(document.documentElement),V_=n=>cs0.getPropertyValue(n).trim(),cols=sq.map(e=>{const d=e.classList.contains('d'),l=e.classList.contains('last');return V_(l?(d?'--lastd':'--lastl'):d?'--dk':'--lt');});
  loadPiece(me);pictures(el,cols);size(r);return true;}
let RK=null,KN=null,PW=null,QN=null,BI=null;/* mate-rook.js, mate-knight.js, mate-pawn.js, mate-queen.js, mate-bishop.js */
function play(el,o){if(!ready())return false;stop();if(RK?.can(o)&&RK.play(el,o)||KN?.can(o)&&KN.play(el,o)||PW?.can(o)&&PW.play(el,o)||BI?.can(o)&&BI.play(el,o)||QN?.can(o)&&QN.play(el,o))return true;
  try{if(!stage(el,o)){S0=null;return false;}render(.004);}catch(e){console.warn('mate',e);if(S0)S0.on=false;return false;}
  const c=cvs;c.getAnimations().forEach(a=>a.cancel());const host=el.closest('dialog[open]')||document.body;if(c.parentNode!==host)host.append(c);c.style.display='block';c.style.pointerEvents='auto';el.style.visibility='hidden';
  addEventListener('keydown',onKey,true);addEventListener('popstate',end);addEventListener('resize',onSize);document.addEventListener('visibilitychange',end);
  let t0=0,last=0,wait=12,part=0,buzz=0,slow=0,cnt=0,run=0,runT=0;const s=S0,ctx=o.ctx,at0=performance.now();
  raf=requestAnimationFrame(function f(n){if(s!==S0||!s.on)return;/* the move has just redrawn half the app: the clock starts at the first calm frame, or soon anyway */
    if(!t0){const calm=last&&n-last<25;last=n;if(!calm&&wait-->0&&n<at0+260){raf=requestAnimationFrame(f);return;}t0=n-4;}
    const gap=last?n-last:0;last=n;let t=(n-t0)/1000;
    /* a hiccup before the hit is waited for, not jumped over */
    if(gap>50&&t<V.hit-.42){t0+=gap-17;t=(n-t0)/1000;}
    if(gap){cnt++;if(gap>25)slow++;run++;if(gap>22)runT++;/* a loose hiccup is not the graphics: only a steady one lowers the quality */if(run===12){if(runT>5&&Q>.45){Q=Math.max(.45,Q*.75);fit();}run=runT=0;}}
    if(ctx&&part<1){part=1;sound(ctx,1,ctx.currentTime-t);}if(ctx&&part<2&&t>V.hit-.45){part=2;sound(ctx,2,ctx.currentTime-t,o.chord);}
    if(t>=V.hit&&!buzz){buzz=1;try{navigator.vibrate?.([45,60,20]);}catch(e){}}
    s.t=t;if(t<V.end){render(t);raf=requestAnimationFrame(f);}
    else{window.__mateStat={cnt,slow,Q,PR};if(slow<cnt*.03&&Q<1)Q=Math.min(1,Q*1.15);keepQ();end();}});
  return true;}
let OK=false,busy=null,NOGL=false;
const ready=()=>OK&&SET!==null&&SET===setOf()&&!!gl&&!gl.isContextLost();
async function init(){if(NOGL)return;if(busy)return busy;return busy=(async()=>{try{
  if(!gl||gl.isContextLost()){OK=false;T={};cvs?.remove();cvs=document.createElement('canvas');cvs.id='mateCv';cvs.width=cvs.height=1;cvs.style.cssText='position:fixed;left:0;top:0;width:100%;height:100%;z-index:2147483000;display:none;touch-action:none';cvs.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();end();});cvs.addEventListener('webglcontextlost',()=>{OK=false;end();again(3000,1);});document.body.append(cvs);SET=null;/* its pictures went with the old one */
    /* no graphics card: the usual mate, instead of a slow animation */
    gl=cvs.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true,depth:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:!window.__MATE_SW});if(gl&&!window.__MATE_SW){/* some browsers draw with the processor and do not say so: getting ready would keep it busy for minutes */const x=gl.getExtension('WEBGL_debug_renderer_info');if(/swiftshader|llvmpipe|softpipe|basic render/i.test(gl.getParameter(x?x.UNMASKED_RENDERER_WEBGL:gl.RENDERER))){gl.getExtension('WEBGL_lose_context')?.loseContext();gl=null;}}if(!gl){NOGL=true;return;}
    const ps=[FSPR,FBRD,FPC].map(prog),ext=gl.getExtension('KHR_parallel_shader_compile');if(ext)while(!ps.every(p=>gl.getProgramParameter(p,ext.COMPLETION_STATUS_KHR)))await new Promise(r=>setTimeout(r,40));else await idle();
    [PS,PB,PP]=ps.map(uni);vbo=gl.createBuffer();gl.bindVertexArray(gl.createVertexArray());gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,VB.byteLength,gl.DYNAMIC_DRAW);
    [[0,3,0],[1,2,12],[2,4,20]].forEach(([i,n,o])=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,36,o);});gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);}
  if(SET!==setOf())await loadSet();if(SET===null){return;}
  /* draw a few moments small and unseen, so the first real one does not stutter */
  if(!OK&&!S0?.on){await idle();S0={me:'wQ',f:[0,0],g:[1,1],k:[3.5,-3.5],pos:[['bK',[3.5,-3.5]]],cap:null};pictures(null,Array(64).fill('#888'));W=H=64;OX=OY=0;q=6;d=q*21;SW=60;cvs.width=cvs.height=64;for(const t of[.1,.5,1.2,V.hit-.1,V.hit+.1]){render(t);await idle();}cvs.width=cvs.height=1;S0=null;OK=true;}
 }catch(e){console.warn('mate',e);}finally{busy=null;}queen();})();}
const quiet=async()=>{await idle();while(MATE.busy())await new Promise(r=>setTimeout(r,150));/* never while another film plays */};
/* the queen's film is made ready first: most checkmates are hers */
async function queen(){if(!OK||SET===null)return;if(SET!==setOf()&&setOf()!=='ps-blind')return init();/* other pieces were chosen meanwhile */try{QN=QN||(await import('./mate-queen.js')).QUEEN;await QN.init(IMG,SET,quiet);}catch(e){console.warn('mate-queen',e);}rook();}
/* the rook's film is made ready afterwards, without hurry */
async function rook(){if(!OK||SET===null)return;try{RK=RK||(await import('./mate-rook.js')).ROOK;await RK.init(IMG,SET,quiet);}catch(e){console.warn('mate-rook',e);}knight();}
/* and then the knight's, in the style chosen in the settings (ot.mateN) */
async function knight(){if(!OK||SET===null)return;try{KN=KN||(await import('./mate-knight.js')).KNIGHT;await KN.init(IMG,SET,quiet);/* the style was changed while it was getting ready */if(!KN.fits())await KN.init(IMG,SET,quiet);}catch(e){console.warn('mate-knight',e);}pawn();}
/* and the pawn's */
async function pawn(){if(!OK||SET===null)return;try{PW=PW||(await import('./mate-pawn.js')).PAWN;await PW.init(IMG,SET,quiet);}catch(e){console.warn('mate-pawn',e);}bishop();}
/* and the bishop's */
async function bishop(){if(!OK||SET===null)return;try{BI=BI||(await import('./mate-bishop.js')).BISHOP;await BI.init(IMG,SET,quiet);}catch(e){console.warn('mate-bishop',e);}}
const stop=()=>{end();BI?.end();RK?.end();KN?.end();PW?.end();QN?.end();};
new MutationObserver(()=>{if(gl&&SET!==setOf()&&setOf()!=='ps-blind')setTimeout(init,300);}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
/* what was left half ready (the app went to the background, the graphics card dropped it) is finished later: without this there was no animation until the app was opened again */
const wanted=()=>{try{return localStorage.getItem('ot.mate')!=='0';}catch(e){return true;}},half=()=>!ready()||[QN,RK,KN,PW,BI].some(m=>!m||!m.done);
let agT=0,lost=0;function again(ms,l){if(l&&++lost>4)return;/* a card that keeps dropping it: leave it alone */clearTimeout(agT);agT=setTimeout(()=>{if(gl&&!document.hidden&&wanted()&&setOf()!=='ps-blind'&&half())init();},ms);}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)again(1500);});addEventListener('mate-lost',()=>again(3000,1));
/* the tap that skips a film must not also press the button under it */
let eat=false;addEventListener('pointerdown',e=>{eat=/^mate(Cv|Qn|Rk|Kn|Pw|Bp)$/.test(e.target.id);},true);addEventListener('click',e=>{if(!eat||!e.detail)return;eat=false;e.preventDefault();e.stopImmediatePropagation();},true);
window.__mateSeek=(el,o,t)=>{cancelAnimationFrame(raf);if(!stage(el,o))return false;S0.on=false;document.body.append(cvs);cvs.style.display='block';el.style.visibility='hidden';render(t);gl.finish();return true;};
window.MATE={init,ready,get off(){return NOGL;}/* no graphics card: there will be no animation */,play,end:stop,busy:()=>!!S0?.on||!!BI?.busy()||!!RK?.busy()||!!KN?.busy()||!!PW?.busy()||!!QN?.busy(),get bishop(){return BI;},get rook(){return RK;},get knight(){return KN;},get pawn(){return PW;},get queen(){return QN;}};
