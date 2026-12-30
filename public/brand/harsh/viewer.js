// Shared renderer for the mascot studio and the customer storefront.
// Harsh.glb is the original authored model; no third-party runtime or network service.
export function mountHarsh(container,{hero=false,peek=false,opening="Welcome"}={}){
const root=hero?container:document.documentElement;
let heroStopped=false, pending=false, replay=null, raf=0;
let mirror=null, requested=peek?'Wave':opening;
const gestures=new Set(['Idle','Blink','Wave','Happy','Surprised','Jump','Point','Present','Welcome','Wink','Glance']);
const wave=(event)=>{
  const next=event.detail?.gesture;
  requested=gestures.has(next)?next:(peek?'Wave':'Welcome');
  mirror=event.detail?.surface?.getContext('2d')||null;
  if(replay)replay();else pending=true;
};
if(hero)root.addEventListener('jic-wave',wave);
const canvas=container.querySelector('canvas');
if(!canvas)throw Error('Missing Harsh canvas');
const onLost=()=>{heroStopped=true;if(hero)root.dataset.harshState='fallback';};
canvas.addEventListener('webglcontextlost',onLost);
if(hero){root.dataset.harshState='loading';canvas.width=canvas.height=560;}
const controller=new AbortController();
async function init(){
const C=canvas,N=C.width,G=C.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:false}),{sin,cos}=Math
if (!G) { throw new Error('WebGL2 unavailable'); }
let bytes;
try {
 if(!hero)container.querySelector('#note').textContent='Loading Harsh…'
 const response=await fetch(new URL("./Harsh.glb",import.meta.url),{signal:controller.signal})
 if(!response.ok) throw Error('Model unavailable')
 bytes=new Uint8Array(await response.arrayBuffer());
 if(heroStopped)return;
 if(!hero)container.querySelector('#note').textContent='Drag to turn · Choose a gesture'
} catch(error) { throw error; }
let size=new Uint32Array(bytes.buffer)[3],model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+size)))
function get(i){let a=model.accessors[i],v=model.bufferViews[a.bufferView],T={5121:Uint8Array,5125:Uint32Array,5126:Float32Array}[a.componentType];return new T(bytes.buffer,28+size+v.byteOffset,v.byteLength/T.BYTES_PER_ELEMENT)}
let parts=model.meshes.flatMap(m=>m.primitives.map(a=>({v:get(a.attributes.POSITION),t:get(a.indices),n:get(a.attributes.NORMAL),weights:get(a.attributes.WEIGHTS_0),joints:Float32Array.from(get(a.attributes.JOINTS_0)),deltas:a.targets?.map(d=>get(d.POSITION))||[],color:model.materials[a.material].name})))
let clips=model.animations.map(a=>({name:a.name,duration:get(a.samplers[0].input).at(-1),tracks:a.channels.map(c=>({...c.target,data:get(a.samplers[c.sampler].output)}))}))
let joints=model.nodes.slice(0,32),parents=[],inverse=get(model.skins[0].inverseBindMatrices),palette=new Float32Array(512),expression=new Float32Array(6)
joints.forEach((j,i)=>j.children?.forEach(k=>parents[k]=i))
function mul(a,b){let v=new Float32Array(16);for(let i=0;i<16;i++){let r=i%4,k=i-r;v[i]=a[r]*b[k]+a[r+4]*b[k+1]+a[r+8]*b[k+2]+a[r+12]*b[k+3]}return v}
function matrix({translation:t,rotation:q=[0,0,0,1],scale:s=[1,1,1]}){
 let [x,y,z,w]=q.map(v=>v/Math.hypot(...q)),[a,b,c]=s
 return [(1-2*y*y-2*z*z)*a,2*(x*y+w*z)*a,2*(x*z-w*y)*a,0,2*(x*y-w*z)*b,(1-2*x*x-2*z*z)*b,2*(y*z+w*x)*b,0,2*(x*z+w*y)*c,2*(y*z-w*x)*c,(1-2*x*x-2*y*y)*c,0,...t,1]}
function sample(id,t){
 let state=joints.map(n=>({...n})),f=[0,0,0,0,0,0]
 if(id>=0)for(let {node,path,data} of clips[id].tracks){
 let n=path==='weights'?6:path==='rotation'?4:3,x=Math.min(data.length/n-1,t*(data.length/n-1)/clips[id].duration),i=Math.floor(x),j=Math.ceil(x)
 let v=Array.from({length:n},(_,k)=>data[n*i+k]+(x-i)*(data[n*j+k]-data[n*i+k]))
 if(path==='weights')f=v;else state[node][path]=v}
 // Rest the free hand on the wordmark, keeping the authored wave on the opposite side.
 if(peek && joints[7].name==='Shoulder.L' && joints[9].name==='Wrist.L'){
   const roll=r=>[0,0,sin(r/2),cos(r/2)];
   state[7].rotation=roll(1.14);
   state[8].rotation=roll(.63);
   state[9].rotation=roll(-2.02);
 }
 return {state,f}}
function apply({state,f}){
 expression.set(f);let world=[]
 state.forEach((j,i)=>{let m=matrix(j);world[i]=i?mul(world[parents[i]],m):m;palette.set(mul(world[i],inverse.subarray(i*16)),16*i)})
}
let angle=0,zoom=peek?.94:.89

function setup(g){g.viewport(0,0,N,N);g.clearColor(0,0,0,0);
const shader=(type,s)=>{let a=g.createShader(type);g.shaderSource(a,'#version 300 es\nprecision highp float;\n'+s);g.compileShader(a);if(!g.getShaderParameter(a,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(a));return a}
function program(v,f){let p=g.createProgram();g.attachShader(p,shader(g.VERTEX_SHADER,v));g.attachShader(p,shader(g.FRAGMENT_SHADER,f));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));g.useProgram(p);return name=>g.getUniformLocation(p,name)}
let loc=program(`
layout(location=0) in vec3 rest;layout(location=3) in vec3 leftLid;layout(location=4) in vec3 rightLid;layout(location=5) in vec3 gaze;layout(location=6) in vec3 smile;layout(location=7) in vec3 surprise;layout(location=8) in vec3 speak;layout(location=9) in vec4 joints;uniform mat4 bones[32];uniform float mood[6];
layout(location=1) in vec3 norm;
layout(location=2) in vec4 weights;
uniform vec4 cam;
out vec3 n;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
vec3 pos=rest+leftLid*mood[0]+rightLid*mood[1]+gaze*mood[2]+smile*mood[3]+surprise*mood[4]+speak*mood[5];
mat4 skin=bones[int(joints.x)]*weights.x+bones[int(joints.y)]*weights.y;
vec3 q=(skin*vec4(pos,1.)).xyz*vec3(500.,-500.,500.)+vec3(0.,271.,0.);
mat2 R=mat2(cam.x,-cam.y,cam.y,cam.x);
q.xz=R*q.xz;
gl_Position=vec4(q.xy*vec2(1,-1)*cam.z/330.,-q.z/400.,1);
n=mat3(skin)*norm;n.xz=R*n.xz;
}`,`
in vec3 n;uniform vec4 paint;out vec4 col;
void main(){
vec3 v=normalize(n);if(v.z<0.)v=-v;
float d=dot(v,normalize(vec3(-.52,.68,.54)));
float shine=pow(max(0.,dot(v,normalize(vec3(-.32,.41,.85)))),26.);
vec3 rgb=paint.rgb*(.83+.21*d)+shine*.115;

if(paint.a>.8){
 float band=dot(v,normalize(vec3(-.55,.26,.79)));
 float glint=smoothstep(.968,.996,band);
 float stripe=smoothstep(.915,.992,dot(v,normalize(vec3(.74,.27,.61))));
 rgb=mix(vec3(.96,.74,.43),paint.rgb,smoothstep(-.77,.27,d));
 rgb=mix(rgb,vec3(1.,1.,.998),clamp(.78*glint+.75*stripe+.42*shine+.22*smoothstep(.1,.67,d),0.,1.));
 rgb+=vec3(.022,.044,.075)*smoothstep(.64,.96,1.-v.z);
}else if(paint.a>.5){
 rgb=paint.rgb*(.67+.43*d)+vec3(.128,.16,.245)*smoothstep(.64,1.,d)+shine*.075;
}else if(paint.r>.92&&paint.g>.92){
 rgb=mix(vec3(.78,.77,.82),vec3(1.,.992,.982),smoothstep(-.54,.5,d))+.07*shine;
}
if(paint.a<.12)rgb=paint.rgb*(.98+.04*d);col=vec4(rgb,paint.a);
}`)
let scene=g.getParameter(g.CURRENT_PROGRAM),bones=loc('bones[0]'),mood=loc('mood[0]'),cam=loc('cam'),paint=loc('paint')
let meshes=parts.map(({v,n,t,weights,color,deltas,joints})=>{
let vao=g.createVertexArray();g.bindVertexArray(vao)
;[v,n,weights,...Array.from({length:6},(_,i)=>deltas[i]),joints].forEach((x,i)=>{if(!x)return;g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,x,g.STATIC_DRAW);g.enableVertexAttribArray(i);g.vertexAttribPointer(i,i===2||i===9?4:3,g.FLOAT,false,0,0)})
g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ELEMENT_ARRAY_BUFFER,t,g.STATIC_DRAW)
return [vao,t.length,[...[0,2,4].map(i=>parseInt(color.slice(i,i+2),16)/255),color==='fff4de'?1:color==='092878'?.6:['ffa896','ffdfca','fffefe','ff5548','ff8070','094ab2','080922'].includes(color)?.1:.2]]
})
g.bindVertexArray(null)
let fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fb)
for(let i=0;i<2;i++){g.activeTexture(g.TEXTURE0+i);let t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texStorage2D(g.TEXTURE_2D,1,i?g.DEPTH_COMPONENT24:g.RGBA8,N,N);for(let k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST);g.framebufferTexture2D(g.FRAMEBUFFER,i?g.DEPTH_ATTACHMENT:g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0)}
let uni=program('void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}',`
uniform sampler2D base;uniform highp sampler2D depth;out vec4 col;
void main(){
ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(base,p,0);
float z=texelFetch(depth,p,0).r;
float edge=0.;
for(int j=0;j<8;j++){
float a=float(j)*.785398;
ivec2 q=clamp(p+ivec2(round(vec2(cos(a),sin(a))*5.)),ivec2(0),textureSize(base,0)-1);
float gap=z-texelFetch(depth,q,0).r;
float other=texelFetch(base,q,0).a;
if(other>.5&&c.a>.5&&abs(other-c.a)>.25&&gap>0.) edge=max(edge,.88);
edge=max(edge,smoothstep(.021,.046,gap));
}
col=vec4(mix(c.rgb,vec3(.028,.043,.145),edge),max(step(.01,c.a),edge));
}`)
let post=g.getParameter(g.CURRENT_PROGRAM);g.uniform1i(uni('depth'),1)
return w=>{
g.bindFramebuffer(g.FRAMEBUFFER,fb);g.enable(g.DEPTH_TEST);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.useProgram(scene);g.uniformMatrix4fv(bones,false,palette);g.uniform1fv(mood,expression);g.uniform4f(cam,cos(angle),sin(angle),zoom,w)
for(let [vao,count,rgb] of meshes){g.bindVertexArray(vao);g.uniform4fv(paint,rgb);g.drawElements(g.TRIANGLES,count,g.UNSIGNED_INT,0)}
g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindVertexArray(null);g.disable(g.DEPTH_TEST);g.useProgram(post);g.drawArrays(g.TRIANGLES,0,3)
}}
const draw=setup(G);
function render(){
 draw(0);
 // Mirror a frame into just the active product's reserved space. No second WebGL context.
 if(mirror && mirror.canvas.isConnected){
   const {width,height}=mirror.canvas;
   mirror.clearRect(0,0,width,height);
   mirror.drawImage(C,0,0,width,height);
   mirror.canvas.dataset.drawn='true';
 }else mirror=null;
}
let id=-1,time=0,playing=false,spin=false,last=0,drag=null,rate=0,target=0,previous=null,blend=1
const $=s=>container.querySelector(s),buttons=hero?[]:clips.map((c,i)=>{let b=document.createElement('button');if([0,1,3,4,5,6,8,10,13,14,15].includes(i))return document.createElement("button");b.textContent=c.name;b.onclick=()=>choose(i);$('section').append(b);return b})
function choose(i){previous=sample(id,time);id=i;time=0;if(i>=14){spin=false;rate=0;target=Math.round(angle/(2*Math.PI))*2*Math.PI+Math.PI/2;}blend=0;playing=id>=0;sync()}
function sync(){if(hero)return;buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===id));$('#play').textContent=playing?'Pause':'Play';$('#spin').setAttribute('aria-pressed',spin)}
if(!hero){
$('#rest').onclick=()=>choose(-1)
$('#spin').onclick=()=>{spin=!spin;sync()}
$('#front').onclick=()=>{spin=false;rate=0;target=Math.round(angle/(2*Math.PI))*2*Math.PI;sync()}
$('#play').onclick=()=>{if(id<0)return choose(0);if(id>=14&&!playing&&time>=clips[id].duration)return choose(id);playing=!playing;sync()}
C.onpointerdown=e=>{drag=e.clientX;spin=false;rate=0;target=angle;C.setPointerCapture(e.pointerId);sync()}
C.onpointermove=e=>{if(drag!==null){target+=(e.clientX-drag)*6/C.clientWidth;drag=e.clientX}}
C.onlostpointercapture=()=>drag=null
}
let heroElapsed=0;
function frame(now){
 if(heroStopped)return;
 let dt=Math.min(.05,(now-last)/1000);last=now
 if(hero){
   heroElapsed+=dt;
   if(heroElapsed>=clips[id].duration || motion.matches || document.hidden){
     playing=false;id=-1;time=0;apply(sample(-1,0));render();return;
   }
 }
 let dirty=playing||blend<1||spin||Math.abs(rate)>.0001||Math.abs(target-angle)>.00001
 rate+=((spin?.69:0)-rate)*(1-Math.exp(-dt*8));target+=rate*dt;angle+=(target-angle)*(1-Math.exp(-dt*17))
 if(playing){time+=dt;if(time>=clips[id].duration&&id>=14){time=clips[id].duration;playing=false;sync()}else time%=clips[id].duration}
 if(dirty){
 let p=sample(id,time)
 // Combine the peek with a short wink near the end of the wave.
 if(hero && peek && id===waveIndex && winkIndex>=0 && time>1.06){
   const wink=sample(winkIndex,time-1.06);
   p.f=wink.f;
 }
 if(blend<1){
 blend=Math.min(1,blend+dt*5);let h=blend*blend*(3-2*blend),mix=(a,b)=>a.map((x,j)=>x+(b[j]-x)*h)
 p.f=mix(previous.f,p.f)
 p.state.forEach((n,i)=>{for(let k of ['rotation','translation','scale']){let a=previous.state[i][k],b=n[k],def=k==='rotation'?[0,0,0,1]:[1,1,1];if(k==="scale"&&(i===4||i===25))continue;if(a||b)n[k]=mix(a||def,b||def)}})}
 apply(p);render(0)}
 raf=requestAnimationFrame(frame)}

apply(sample(-1,0));render(0);sync()
if(hero)root.dataset.harshState='ready';
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const waveIndex=clips.findIndex(c=>c.name==='Wave');
const winkIndex=clips.findIndex(c=>c.name==='Wink');
if(hero){
 replay=()=>{
   if(heroStopped)return;
   cancelAnimationFrame(raf);
   const index=clips.findIndex(c=>c.name===requested);
   if(index<0 || motion.matches || document.hidden){
     id=-1;playing=false;time=0;apply(sample(-1,0));render();
     root.dataset.gesture='Still';
     return;
   }
   heroElapsed=0;last=performance.now();
   choose(index);
   root.dataset.gesture=clips[index].name;
   raf=requestAnimationFrame(frame);
 };
 if(!peek||pending)replay();
}else requestAnimationFrame(frame)
}
init().catch(() => {
 if(heroStopped)return;
 if(hero){heroStopped=true;root.dataset.harshState='fallback';return;}
 const canvas = container.querySelector('canvas');
 if (canvas) canvas.outerHTML = '<img style="width:min(100%,46vh);margin:auto;display:block" alt="Harsh resting pose" src="/brand/mascot-peek.png">';
 container.querySelector('nav').style.display = 'none';
 container.querySelector('section').replaceChildren();
 container.querySelector('#note').textContent = '3D unavailable. Try again later.';
});
 return ()=>{heroStopped=true;controller.abort();cancelAnimationFrame(raf);root.removeEventListener('jic-wave',wave);canvas.removeEventListener('webglcontextlost',onLost);};
}
