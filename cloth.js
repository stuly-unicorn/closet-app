/* Cloth: every garment is a small spring mesh drawn with WebGL. ART (art.js) holds, for each drawn garment,
   s = shading (white cloth, transparent background), n = surface normals, a = depth (red) and "takes the item colour" (green),
   h = the straight-on version used in the grid. Photos get the same treatment, with depth worked out from their outline. */
const Cloth=(()=>{
const NX=18,NY=22,W=NX+1,H=NY+1,CNT=W*H;
const still=matchMedia("(prefers-reduced-motion:reduce)");
const lin=v=>Math.pow(v/255,2.2),hex=c=>/^#[0-9a-f]{6}$/i.test(c)?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)):[136,136,136];
const load=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
const paint=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c};

/* ---- WebGL ---- */
const cv=paint(16,16);let gl=null,prog,loc,buf,idx,nIdx=0;const models={};
const VS=`#version 300 es
in vec2 uv;in vec3 d;in vec3 nn;in float z;uniform vec2 size,view,at;uniform vec3 rot;out vec2 v;out vec3 wn;out float hy;
void main(){vec3 p=vec3((uv.x-.5)*size.x,(.5-uv.y)*size.y,z*size.y);p+=d*size.y;
float a=rot.y,b=rot.x,c=rot.z;
mat3 Y=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a)),X=mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b)),Z=mat3(cos(c),sin(c),0.,-sin(c),cos(c),0.,0.,0.,1.);
p=Z*X*Y*p;wn=Z*X*Y*normalize(nn);float k=1./(1.-p.z/(size.y*4.));vec2 q=(at+p.xy*k)/view*2.;v=uv;hy=p.y/size.y;gl_Position=vec4(q,0.,1.);}`;
const FS=`#version 300 es
precision highp float;in vec2 v;in vec3 wn;in float hy;uniform sampler2D S,N,A;uniform vec3 tint;uniform float photo,light,grey,blur,sweep,warm;out vec4 o;
void main(){vec4 s=texture(S,v,blur);if(s.a<.01)discard;vec3 n0=normalize(texture(N,v,blur).xyz*2.-1.);
vec3 w=normalize(wn);vec3 n=normalize(vec3(n0.xy+w.xy*1.5,n0.z*max(w.z,.2)*.8));
vec3 L=normalize(vec3(.12,.78,.62));float d0=max(dot(n0,L),0.),d=max(dot(n,L),0.);
float relit=clamp((.22+d)/(.22+d0),.45,1.9);
vec3 base=pow(s.rgb,vec3(2.75))*1.12;float take=texture(A,v).g*(1.-photo);
vec3 alb=mix(vec3(1.),max(tint,vec3(.018)),take);vec3 c=base*alb*relit;
if(photo>.5)c*=.45+.95*d;
float fall=mix(.62,1.42,smoothstep(-.5,.5,hy));
vec3 lamp=mix(vec3(1.),vec3(1.12,.93,.74),warm);
c*=lamp*fall*light*(photo>.5?1.35:2.6);
float rim=pow(1.-clamp(n.z,0.,1.),2.5)*max(n.y+.25,0.);c+=vec3(1.,.62,.32)*rim*(.05+.13*dot(alb,vec3(.33)))*light*(1.-grey*.7);
/* worn: every colour turns the same cold, unlit ash grey, washing down from the collar */
float lum=photo>.5?mix(.42,dot(base,vec3(.3,.59,.11)),.4)*.62:mix(.20,dot(base,vec3(.333)),.55);
vec3 ash=vec3(.95,.985,1.02)*lum*mix(1.,relit,.6)*.60*min(light,1.)*(photo>.5?.55:1.);
float worn=smoothstep(0.,.16,grey*1.36-.18-(.5-hy)*.9+.16*step(.999,grey));c=mix(c,ash,worn);
float sw=exp(-pow((hy-(1.1-sweep*2.2)+v.x*.25-.12)*7.,2.));c+=(c*1.6+vec3(.10,.065,.035))*sw*step(.001,sweep);
c=c/(1.+c*.32);o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2))*s.a,s.a);}`;
function start(){
  gl=cv.getContext("webgl2",{alpha:true,premultipliedAlpha:true,antialias:true});if(!gl)return false;
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x};
  prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);gl.useProgram(prog);
  loc={};for(const k of["size","view","at","rot","S","N","A","tint","photo","light","grey","blur","sweep","warm"])loc[k]=gl.getUniformLocation(prog,k);
  buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  [["uv",2,0],["d",3,8],["nn",3,20],["z",1,32]].forEach(([n,c,o])=>{const l=gl.getAttribLocation(prog,n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,c,gl.FLOAT,false,36,o)});
  const ix=[];for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const a=j*W+i;ix.push(a,a+1,a+W,a+1,a+W+1,a+W)}
  idx=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);nIdx=ix.length;
  gl.uniform1i(loc.S,0);gl.uniform1i(loc.N,1);gl.uniform1i(loc.A,2);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  return true;
}
/* phones may drop the graphics context in the background: start over and reload on demand */
cv.addEventListener("webglcontextlost",e=>{e.preventDefault();gl=null;for(const k in models)delete models[k]});
cv.addEventListener("webglcontextrestored",()=>{try{start()}catch(e){gl=null}});
function tex(src){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
function depths(img,scale){const c=paint(W,H),g=c.getContext("2d");g.drawImage(img,0,0,W,H);const p=g.getImageData(0,0,W,H).data,z=new Float32Array(CNT);for(let i=0;i<CNT;i++)z[i]=(p[i*4]/255-.5)*scale;return z}
/* a photo is flat, so puff it up from its outline: thick in the middle, thin at the edges */
function puff(img){
  const w=96,h=Math.max(24,Math.round(96*img.height/img.width)),c=paint(w,h),g=c.getContext("2d",{willReadFrequently:true});g.drawImage(img,0,0,w,h);
  const p=g.getImageData(0,0,w,h).data;let a=new Float32Array(w*h),b=new Float32Array(w*h),m=new Float32Array(w*h);
  for(let i=0;i<w*h;i++)a[i]=m[i]=p[i*4+3]/255;
  for(let k=0;k<26;k++){for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;b[i]=m[i]*(.2*a[i]+.2*((x?a[i-1]:0)+(x<w-1?a[i+1]:0)+(y?a[i-w]:0)+(y<h-1?a[i+w]:0)))}[a,b]=[b,a]}
  for(let i=0;i<w*h;i++)a[i]=Math.sqrt(a[i]);
  const n=g.createImageData(w,h),q=g.createImageData(w,h),at=(x,y)=>a[Math.min(h-1,Math.max(0,y))*w+Math.min(w-1,Math.max(0,x))];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,dx=(at(x-1,y)-at(x+1,y))*3.2,dy=(at(x,y+1)-at(x,y-1))*3.2,l=Math.hypot(dx,dy,1);
    n.data.set([127.5+127.5*dx/l,127.5+127.5*dy/l,127.5+127.5/l,255],i);q.data.set([80+a[y*w+x]*95,0,0,255],i)}
  const N=paint(w,h),A=paint(w,h);N.getContext("2d").putImageData(n,0,0);A.getContext("2d").putImageData(q,0,0);return [N,A];
}
function model(it){
  const key=it.photo?"p:"+it.photo:"m:"+shape(it);
  if(models[key])return models[key];
  const m=models[key]={ready:false,photo:!!it.photo,ar:1};
  (async()=>{
    if(it.photo){
      const r=await fetch(Store.photo(it.photo));if(!r.ok)throw Error("photo");
      const bm=await createImageBitmap(await r.blob()),k=Math.min(1,900/Math.max(bm.width,bm.height)),c=paint(Math.max(2,Math.round(bm.width*k)),Math.max(2,Math.round(bm.height*k)));
      c.getContext("2d").drawImage(bm,0,0,c.width,c.height);const [N,A]=puff(c);
      if(!gl)return;m.ar=c.width/c.height;m.S=tex(c);m.N=tex(N);m.A=tex(A);m.z=depths(A,.35);
    }else{
      const a=ART[shape(it)],[s,n,d]=await Promise.all([load(a.s),load(a.n),load(a.a)]);
      if(!gl)return;m.S=tex(s);m.N=tex(n);m.A=tex(d);m.z=depths(d,.5);
    }
    m.ready=true;wake();
  })().catch(()=>{m.failed=true;wake()});
  return m;
}
const shape=it=>it.cat==="pants"&&it.jeans?"jeans":it.cat;

/* ---- physics ---- */
const flex=new Float32Array(CNT),hold=new Float32Array(CNT);
for(let j=0;j<H;j++)for(let i=0;i<W;i++){const y=j/NY,x=Math.abs(i/NX-.5)*2,f=Math.min(1,Math.max(0,(y-.12)/.88)+.35*Math.max(0,x-.55));flex[j*W+i]=f;hold[j*W+i]=150*(1-f)*(1-f)+10}
class Sim{
  constructor(seed){this.d=new Float32Array(CNT*3);this.v=new Float32Array(CNT*3);this.t=seed*7.3;this.seed=seed;this.y=0;this.vy=0;this.yaw=0;this.vyaw=0;this.roll=0;this.vroll=0;this.sweep=0;this.grey=null;this.acc=0;this.tilt=0;this.out=new Float32Array(CNT*9)}
  /* push the cloth at a point, in garment space (0..1) */
  poke(x,y,fx,fy,fz,r=.2){for(let j=0;j<H;j++)for(let i=0;i<W;i++){const q=((i/NX-x)**2+(j/NY-y)**2)/(r*r);if(q<4){const k=Math.exp(-q)*(.25+.75*flex[j*W+i]),n=(j*W+i)*3;this.v[n]+=fx*k;this.v[n+1]+=fy*k;this.v[n+2]+=fz*k}}}
  hop(){this.vy+=1.05;this.vyaw+=3.2;this.sweep=.001;for(let n=0;n<CNT;n++){this.v[n*3+2]+=flex[n]*(1.1+Math.sin(n*.7))*.7;this.v[n*3+1]-=flex[n]*.5}}
  step(dt,ax,wind){
    const {d,v}=this;this.t+=dt;const t=this.t,gust=wind*(.55+.45*Math.sin(t*.43+this.seed)+.35*Math.sin(t*1.07+this.seed*2));
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      const c=j*W+i,n=c*3,f=flex[c],h=hold[c],x=i/NX,y=j/NY;
      const wz=gust*f*(Math.sin(x*5.2-y*4.6+t*2.5)+.6*Math.sin(x*9.1+y*3.1-t*3.4+1.7)+.45*Math.sin(y*11-t*4.6)),wx=gust*f*f*(.75*Math.sin(y*3.6-t*1.55)+.35*Math.sin(t*.8+this.seed));
      const wy=gust*f*f*.34*Math.sin(x*7.5+t*2.05);
      for(let k=0;k<3;k++){
        const q=n+k,l=i?d[q-3]:d[q],r=i<NX?d[q+3]:d[q],u=j?d[q-W*3]:d[q],b=j<NY?d[q+W*3]:d[q];
        const F=(l+r+u+b-4*d[q])*(k===2?150:230)-d[q]*h+(k===2?wz*1.15:k?wy:wx*.9-ax*f);
        v[q]=(v[q]+F*dt)*(1-2.6*dt);
      }
    }
    for(let q=0;q<CNT*3;q++)d[q]=Math.max(-.22,Math.min(.22,d[q]+v[q]*dt));
    this.vy+=(-46*this.y-5.5*this.vy)*dt;this.y+=this.vy*dt;
    this.vyaw+=(-30*this.yaw-3.6*this.vyaw)*dt;this.yaw+=this.vyaw*dt;
    this.vroll+=(-26*this.roll-3.2*this.vroll-ax*.9)*dt;this.roll+=this.vroll*dt;
    if(this.sweep){this.sweep+=dt*1.15;if(this.sweep>1)this.sweep=0}
  }
  run(dt,ax,wind){this.acc=Math.min(.05,this.acc+dt);while(this.acc>=1/60){this.step(1/60,ax,wind);this.acc-=1/60}}
  verts(m){const {d,out}=this;for(let j=0;j<H;j++)for(let i=0;i<W;i++){const c=j*W+i,n=c*3,o=c*9,l=i?n-3:n,r=i<NX?n+3:n,u=j?n-W*3:n,b=j<NY?n+W*3:n;
    out[o]=i/NX;out[o+1]=j/NY;out[o+2]=d[n]*.55;out[o+3]=d[n+1]*.4;out[o+4]=d[n+2]*.6;
    out[o+5]=-(d[r+2]-d[l+2])*NX/2*.9;out[o+6]=(d[b+2]-d[u+2])*NY/2*.9;out[o+7]=1;out[o+8]=m.z[c]}return out}
}
function draw(m,sim,o){
  gl.bufferData(gl.ARRAY_BUFFER,sim.verts(m),gl.DYNAMIC_DRAW);
  [m.S,m.N,m.A].forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t)});
  gl.uniform2f(loc.size,o.h*m.ar,o.h);gl.uniform2f(loc.at,o.x,o.y);gl.uniform3f(loc.rot,o.pitch,o.yaw,o.roll);
  gl.uniform3fv(loc.tint,o.tint);gl.uniform1f(loc.photo,m.photo?1:0);gl.uniform1f(loc.light,o.light);gl.uniform1f(loc.grey,o.grey);gl.uniform1f(loc.blur,o.blur);gl.uniform1f(loc.sweep,sim.sweep);gl.uniform1f(loc.warm,1);
  gl.drawElements(gl.TRIANGLES,nIdx,gl.UNSIGNED_SHORT,0);
}

/* ---- a stage: one category's lit cabinet ---- */
const stages=new Set();let raf=0,last=0;
const wrap=(x,n)=>{x=((x%n)+n)%n;return x>n/2?x-n:x};
class Stage{
  constructor(canvas,on){Object.assign(this,{canvas,on,items:[],pos:0,vel:0,goal:0,drag:null,sims:{},seen:false,lamp:0,ring:0,info:()=>({}),dust:[...Array(16)].map(()=>[Math.random(),Math.random(),Math.random()])});
    this.g=canvas.getContext("2d");stages.add(this);
    this.io=new IntersectionObserver(e=>{this.seen=e[e.length-1].isIntersecting;if(this.seen){if(!this.lamp)this.lit=performance.now();wake()}},{rootMargin:"40px"});this.io.observe(canvas);
    this.ro=new ResizeObserver(()=>{this.w=0;wake()});this.ro.observe(canvas)}
  set(items,at){const id=this.items[this.index()]?.id;this.items=items;if(items[at]&&items[at].id!==id){this.pos=this.goal=at}else if(items.length)this.pos=this.goal=at;this.vel=0;wake()}
  index(){const n=this.items.length;return n?((Math.round(this.goal)%n)+n)%n:0}
  go(d){this.goal=Math.round(this.goal)+d;wake()}
  show(i){this.goal=Math.round(this.goal)+wrap(i-this.index(),this.items.length);wake()}
  sim(id){return this.sims[id]||(this.sims[id]=new Sim(Object.keys(this.sims).length*1.7+1))}
  hop(id){if(still.matches)return;this.sim(id).hop();this.ring=.001;wake()}
  get step(){return this.w>this.h*1.25?.3*this.w:.53*this.w}
  frame(dt,now){
    const {canvas:c,g}=this,r=Math.min(2,devicePixelRatio||1);
    if(!this.w){this.w=c.clientWidth;this.h=c.clientHeight;if(!this.w)return false;c.width=Math.round(this.w*r);c.height=Math.round(this.h*r)}
    const w=this.w,h=this.h,n=this.items.length,calm=still.matches,geo=this.geo;
    const age=this.lit?(now-this.lit)/1000:0;this.lamp=calm?1:age<.12?.5:age<.2?.12:age<.3?.75:age<.38?.3:Math.min(1,.3+(age-.38)*1.6);
    let v0=this.vel;
    if(!this.drag){if(calm){this.pos=this.goal;this.vel=0}else{for(let k=0;k<4;k++){this.vel+=((this.goal-this.pos)*62-this.vel*11.5)*dt/4;this.pos+=this.vel*dt/4}
      if(Math.abs(this.goal-this.pos)<.0005&&Math.abs(this.vel)<.001){this.pos=this.goal;this.vel=0}}}
    if(n&&Math.abs(this.goal)>n*50&&!this.drag&&!this.vel){const i=this.index();this.pos=this.goal=i}
    const ax=Math.max(-9,Math.min(9,(this.vel-v0)/Math.max(dt,.004)*.05+this.vel*.55));
    g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);
    const cx=w/2,ly=h*geo.lamp,py=h*geo.ped,L=this.lamp*(1-.85*(this.off||0)),flick=calm?1:1+.02*Math.sin(now/310)+.012*Math.sin(now/97);
    g.globalCompositeOperation="lighter";
    let gr=g.createRadialGradient(cx,ly,2,cx,ly,h*.62);gr.addColorStop(0,`rgba(255,196,120,${.26*L*flick})`);gr.addColorStop(.3,`rgba(255,164,84,${.17*L})`);gr.addColorStop(1,"rgba(255,150,70,0)");
    for(let k=1;k<=9;k++){const q=k/9;g.globalAlpha=.2;g.beginPath();g.moveTo(cx-w*.035*q,ly);g.lineTo(cx+w*.035*q,ly);g.lineTo(cx+geo.rx*w*1.12*q,py);g.lineTo(cx-geo.rx*w*1.12*q,py);g.closePath();g.fillStyle=gr;g.fill()}g.globalAlpha=1;
    gr=g.createRadialGradient(cx,h*geo.mid,h*.04,cx,h*geo.mid,h*.36);gr.addColorStop(0,`rgba(255,160,84,${.20*L*flick})`);gr.addColorStop(1,"rgba(255,140,60,0)");g.fillStyle=gr;g.fillRect(0,0,w,py+h*.03);
    const oval=(y,rx,ry,stops)=>{g.save();g.translate(cx,y);g.scale(1,ry/rx);const q=g.createRadialGradient(0,0,0,0,0,rx);stops.forEach(([a,b])=>q.addColorStop(a,b));g.fillStyle=q;g.beginPath();g.arc(0,0,rx,0,7);g.fill();g.restore()};
    oval(py,geo.rx*w*.98,geo.ry*h,[[0,`rgba(255,176,98,${.5*L})`],[.75,`rgba(255,160,84,${.34*L})`],[1,"rgba(255,150,70,0)"]]);
    g.globalCompositeOperation="source-over";
    const list=this.items.map((it,i)=>({it,rel:n===1?this.pos:wrap(i-this.pos,n)})).filter(x=>Math.abs(x.rel)<1.9).sort((a,b)=>Math.abs(b.rel)-Math.abs(a.rel));
    const C=list[list.length-1],cs=C&&this.sim(C.it.id),near=C?1-Math.min(1,Math.abs(C.rel)*1.6):0;this.off=(cs&&cs.grey||0)*near;
    if(C){const lift=1-cs.y*2.2;oval(py,geo.rx*w*.66*(1+cs.y),geo.ry*h*.62,[[0,`rgba(8,4,2,${.86*near*lift*L})`],[.55,`rgba(8,4,2,${.6*near*lift*L})`],[1,"rgba(8,4,2,0)"]])}
    if(gl&&C){
      const M=Math.max(cv.width,c.width),K=Math.max(cv.height,c.height);if(cv.width<M||cv.height<K){cv.width=M;cv.height=K}
      gl.viewport(0,0,c.width,c.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(loc.view,w,h);
      for(const {it,rel} of list){
        const m=model(it),s=this.sim(it.id),a=Math.min(1,Math.abs(rel)),st=this.info(it),want=st.today||st.spent?1:0;
        s.grey=s.grey==null||calm?want:s.grey+Math.max(-dt*1.7,Math.min(dt*1.5,want-s.grey));
        if(!calm)s.run(dt,ax*(1-a*.4),(1-.72*a)*(1-.7*s.grey));
        if(m.failed&&!s.told&&!a){s.told=true;this.fail?.()}
        if(!m.ready)continue;
        const t=now/1000+s.seed,e=a*a*(3-2*a),top=!/pants|shorts|suit/.test(it.cat),fit=m.photo?Math.min(.82,.78*w*.8/h/(m.ar*geo.size)):1;
        const hh=h*geo.size*fit*(1-.36*e)*(it.cat==="suit"||/pants/.test(it.cat)?1.08:1);
        draw(m,s,{x:rel*this.step,y:h*(.5-geo.mid)-h*.035*e+(calm?0:Math.sin(t*.9)*h*.007*(1-a*.5))+s.y*h*.2,h:hh,
          pitch:calm?0:.05*Math.sin(t*.7),yaw:(calm?0:.17*Math.sin(t*.52))*(1-a*.5)+s.yaw-rel*.35,roll:(top?-.13:-.06)*(1-e)+(calm?0:.03*Math.sin(t*.83))+s.roll*.6,
          tint:hex(it.color).map(lin),light:(1-.86*e)*(.12+.88*this.lamp)*flick,grey:s.grey,blur:e*1.6});
      }
      g.drawImage(cv,0,cv.height-c.height,c.width,c.height,0,0,w,h);
    }
    /* light trails, ring and dust in the beam */
    g.globalCompositeOperation="lighter";g.lineCap="round";
    if(!calm){
      const t=now/1000;
      for(let k=0;k<2;k++){const a0=t*(k?.42:.55)+k*2.6,ry=h*(.052+k*.02),rx=w*geo.rx*(1.0-.12*k),y=py-h*(.075+.07*k);
        for(let i=0;i<22;i++){const a=a0+i*.052,f=Math.sin(i/22*Math.PI)*near*L*(.55+.45*Math.sin(a));if(f<=0)continue;g.strokeStyle=`rgba(255,190,120,${f*.5})`;g.lineWidth=1.3;g.beginPath();g.ellipse(cx,y,rx,ry,-.12+k*.3,a,a+.056);g.stroke()}}
      if(this.ring){this.ring+=dt*1.3;if(this.ring>=1)this.ring=0;else{const q=this.ring,f=1-(1-q)**3;g.strokeStyle=`rgba(255,200,130,${(1-q)*.8})`;g.lineWidth=2.4*(1-q)+.4;g.beginPath();g.ellipse(cx,py,geo.rx*w*(.35+f*1.1),geo.ry*h*(.35+f*1.1),0,0,7);g.stroke()}}
      for(const p of this.dust){const y=((p[1]-t*(.012+p[2]*.014))%1+1)%1,x=cx+(p[0]-.5)*w*geo.rx*2*(.3+y)+Math.sin(t*.4+p[2]*9)*6;g.fillStyle=`rgba(255,214,160,${.42*L*Math.sin(y*Math.PI)*(.4+p[2]*.6)})`;g.beginPath();g.arc(x,ly+y*(py-ly),.5+p[2]*.7,0,7);g.fill()}
    }
    g.globalCompositeOperation="source-over";
    return true;
  }
  get geo(){return this.w>this.h*1.25?GEO.wide:GEO.tall}
}
function loop(now){raf=0;const dt=Math.min(.05,(now-last)/1000||.016);last=now;let any=false;
  for(const s of stages)if(s.seen&&s.canvas.isConnected&&!s.canvas.closest("[hidden]")){s.frame(dt,now);any=true}
  if(any&&!still.matches&&!document.hidden)raf=requestAnimationFrame(loop)}
function wake(){if(!raf){raf=requestAnimationFrame(loop)}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)wake()});
try{start()}catch(e){console.warn("cloth",e);gl=null}

/* ---- flat, tinted picture for the grid and lists ---- */
const flats={},src={};
const ready=Promise.all(Object.entries(ART).map(async([k,a])=>{const i=await load(a.h),w=i.width,h=i.height,c=paint(w,h),g=c.getContext("2d",{willReadFrequently:true});g.drawImage(i,0,0);const p=g.getImageData(0,0,w,h).data;
  let m=null;if(a.hm){const j=await load(a.hm);g.clearRect(0,0,w,h);g.drawImage(j,0,0,w,h);m=g.getImageData(0,0,w,h).data}src[k]={p,m,w,h}}));
const LIN=new Float32Array(256).map((_,i)=>Math.pow(i/255,2.6)*1.1);
function flat(it,worn){
  const k=shape(it),key=k+(worn?"worn":it.color);if(flats[key])return flats[key];const s=src[k];if(!s)return "";
  const c=paint(s.w,s.h),g=c.getContext("2d"),o=g.createImageData(s.w,s.h),t=worn?[.2,.2,.2]:hex(it.color).map(v=>Math.max(.018,lin(v))),f=worn?[.95,.985,1.02]:[1.1,.96,.82];
  for(let y=0;y<s.h;y++){const fall=worn?.85:1.3-.62*y/s.h;for(let x=0;x<s.w;x++){const i=(y*s.w+x)*4;if(!s.p[i+3])continue;const take=s.m&&!worn?s.m[i]/255:1;
    for(let k=0;k<3;k++){let v=(worn?.55*LIN[s.p[i+k]]+.09:LIN[s.p[i+k]])*(1+(t[k]-1)*take)*2.5*fall*f[k];v=v/(1+v*.32);o.data[i+k]=255*Math.pow(Math.min(1,v),1/2.2)}o.data[i+3]=s.p[i+3]}}
  g.putImageData(o,0,0);return flats[key]=c.toDataURL("image/png");
}
return {Stage,flat,ready,wake,ok:()=>!!gl,failed:it=>!!(models["p:"+it.photo]||{}).failed};
})();
