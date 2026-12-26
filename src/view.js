import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
// CUBE as one object made of about a thousand small blocks. It opens to listen, turns its layers while thinking, and its faces move with the voice.
const FLOOR=-.72,UPY=.5,BIG=.77;
// opt.boot: start as loose pieces and assemble as far as build(p) says. opt.dark: the light inside starts low.
export function start(canvas,look,poke,labels,tick=()=>{},opt={}){
 const R=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.12;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(26,1,.1,200);
 const pm=new T.PMREMGenerator(R);scene.environment=pm.fromScene(new RoomEnvironment(),.03).texture;scene.environmentIntensity=.72;pm.dispose();
 const key=new T.DirectionalLight('#dbe8f4',2.7);key.position.set(-4,6,8);const rim=new T.DirectionalLight('#a9cbe6',2.2);rim.position.set(6,3,-6);scene.add(key,rim);
 const ICE=new T.Color('#4fd2ff'),WHITE=new T.Color('#ffffff'),DEEP=new T.Color('#0b6f9c');
 // Blocks of several real sizes packed on a 12 by 12 grid, two layers deep, with loose ones along the edges.
 // The light sits inside: every face that looks into a gap picks it up, stronger the deeper it is.
 const N=12,H=(N-1)/2,S=.17,cells=[],used=new Set;let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,id=(x,y,z)=>x*400+y*20+z,HALF=N*S/2;
 const block=(x,y,z,w,h,d,k,lift,loose)=>{for(let a=0;a<w;a++)for(let b=0;b<h;b++)for(let c=0;c<d;c++)used.add(id(x+a,y+b,z+c));const p=new T.Vector3(x-H+(w-1)/2,y-H+(h-1)/2,z-H+(d-1)/2),ax=[x===0?-1:x+w===N?1:0,y===0?-1:y+h===N?1:0,z===0?-1:z+d===N?1:0],n=new T.Vector3(...ax);if(n.lengthSq())n.normalize();
  cells.push({g:[x,y,z],e:[w,h,d],p,n,far:new T.Vector3((rnd()-.5)*7,(rnd()-.5)*5,(rnd()-.5)*7),s:new T.Vector3(w-1+k,h-1+k,d-1+k),d:0,ring:Math.round(Math.min(5,Math.hypot(p.x,p.y,p.z)-H+1)),lift,loose,delay:rnd()*.45,f:rnd()*6.28})};
 const free=(x,y,z,w,h,d)=>{if(x+w>N||y+h>N||z+d>N)return false;for(let a=0;a<w;a++)for(let b=0;b<h;b++)for(let c=0;c<d;c++)if(used.has(id(x+a,y+b,z+c)))return false;return true};
 // a few big slabs, gathered near the front top corner and one side
 for(const[x,y,z,w,h,d]of[[8,10,8,2,2,3],[10,9,7,2,3,2],[8,10,11,3,2,1],[10,9,9,2,2,2],[0,10,1,2,2,2],[2,10,0,3,2,2],[0,10,4,2,2,2],[5,11,2,2,1,2],[9,10,0,3,2,2],[2,11,8,2,1,2]])if(free(x,y,z,w,h,d))block(x,y,z,w,h,d,.95,.1,0);
 for(let i=0;i<70;i++){const f=rnd()*5|0,a=1+(rnd()*(N-3)|0),b=1+(rnd()*(N-3)|0),w=rnd()<.6?2:1,v=w===1?2:rnd()<.5?2:1,e=[[N-1,a,b,1,w,v],[a,b,N-1,w,v,1],[a,N-1,b,w,1,v],[0,a,b,1,w,v],[a,b,0,w,v,1]][f];if(free(...e))block(...e,.93,.05+rnd()*.3,0)}
 for(let x=0;x<N;x++)for(let y=0;y<N;y++)for(let z=0;z<N;z++){if(used.has(id(x,y,z)))continue;const a=[x,y,z].map(v=>Math.min(v,N-1-v)),m=Math.min(...a);if(m>1)continue;const edge=a.filter(v=>v===0).length;
  if(m===1){if(rnd()<.72)block(x,y,z,1,1,1,.66+rnd()*.3,0,0);continue}
  if(edge>1)block(x,y,z,1,1,1,.46+rnd()*.2,.1+rnd()*.42,1);else block(x,y,z,1,1,1,rnd()<.2?.6+rnd()*.16:.8+rnd()*.17,(rnd()-.35)*.36,0)}
 const cube=new T.Group();scene.add(cube);const U={t:{value:0},lum:{value:.6},cut:{value:HALF},ice:{value:new T.Color('#3fcbff')}};
 const mat=new T.MeshPhysicalMaterial({color:'#13171c',metalness:.5,roughness:.3,clearcoat:.45,clearcoatRoughness:.2,envMapIntensity:.42});
 mat.onBeforeCompile=q=>{Object.assign(q.uniforms,{uT:U.t,uL:U.lum,uH:U.cut,uC:U.ice});
  q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP;varying vec3 vN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=(instanceMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(instanceMatrix)*normal);');
  q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vP;varying vec3 vN;uniform float uT,uL,uH;uniform vec3 uC;').replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   vec3 a=abs(vP);float m=max(a.x,max(a.y,a.z));vec3 o=a.x>=m?vec3(sign(vP.x),0.,0.):a.y>=m?vec3(0.,sign(vP.y),0.):vec3(0.,0.,sign(vP.z));
   float side=1.-abs(dot(normalize(vN),o)),deep=smoothstep(1.03,.8,m/uH),into=max(0.,-dot(normalize(vN),normalize(vP)));
   vec3 w=vP*2.6;float n=sin(w.x*1.7+uT*.5)*sin(w.y*1.9-uT*.4+1.3)*sin(w.z*1.6+uT*.3+.6)+.55*sin(w.x*3.7-uT*.7+2.)*sin(w.y*3.1+.4)*sin(w.z*3.9+uT*.5);
   float hot=smoothstep(.12,.95,n+uL*.5-.2-vP.y*.26);
   float g=(side*(.25+deep*1.15)+into*.55)*(.035+hot*1.4)*uL;
   totalEmissiveRadiance+=mix(uC*vec3(.62,.9,1.),vec3(.8,.97,1.),clamp(g*.8-.42,0.,.8))*g*1.5;`)};
 const blocks=new T.InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.05),mat,cells.length);blocks.frustumCulled=false;cube.add(blocks);
 const core=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:'#04222f',toneMapped:false}));cube.add(core);const lamp=new T.PointLight('#46cfff',0,7,1.3);cube.add(lamp);
 // thin light lines on every face, just under the surface
 const net=(()=>{const P=[],h=HALF*.965;for(let i=1;i<N;i++){const v=(i-N/2)*S;for(const q of[-h,h])P.push(-h,v,q,h,v,q, v,-h,q,v,h,q, q,-h,v,q,h,v, q,v,-h,q,v,h, -h,q,v,h,q,v, v,q,-h,v,q,h)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));return new T.LineSegments(g,new T.LineBasicMaterial({color:'#58d2ff',transparent:true,opacity:.3,depthWrite:false,toneMapped:false}))})();cube.add(net);
 // Studio floor: soft shadow, the light he throws down, and one thin ring
 const soft=(stops,w)=>{const k=document.createElement('canvas');k.width=k.height=256;const g=k.getContext('2d'),r=g.createRadialGradient(128,128,0,128,128,128);stops.forEach(([a,c])=>r.addColorStop(a,c));g.fillStyle=r;g.fillRect(0,0,256,256);const x=new T.CanvasTexture(k);x.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,w),new T.MeshBasicMaterial({map:x,transparent:true,depthWrite:false,toneMapped:false}));m.rotation.x=-Math.PI/2;return m};
 const floor=new T.Group();floor.position.y=FLOOR;scene.add(floor);const shadow=soft([[0,'rgba(40,52,64,.75)'],[.45,'rgba(60,74,88,.32)'],[1,'rgba(90,105,120,0)']],4.1),glow=soft([[0,'rgba(190,244,255,1)'],[.16,'rgba(74,205,250,.85)'],[.5,'rgba(74,190,240,.22)'],[1,'rgba(74,190,240,0)']],3);glow.position.y=.01;floor.add(shadow,glow);
 const line=(r,w,a0,a1,c,o)=>{const m=new T.Mesh(new T.RingGeometry(r-w,r,160,1,a0,a1-a0),new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,toneMapped:false,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;floor.add(m);return m};const ringA=line(1.98,.011,0,Math.PI*2,'#3d4b58',.8);const sweep=line(1.99,.024,0,.7,'#2a9fd0',.95);
 // The part on the bench
 const bench=new T.Group(),part=new T.Group();bench.rotation.x=-Math.PI/2;bench.add(part);scene.add(bench);let info=null,shown=0,want=0,grid=null;const COL={aluminium:['#b9c0c6',.75,.42],steel:['#8b939b',.85,.36],brass:['#c9a659',.85,.34],copper:['#c07f5c',.85,.36],titanium:['#9a9a9c',.8,.45],plastic:['#d8dcdf',0,.55]};
 const orbit={a:-.7,e:.5,z:1,ta:-.7,te:.5,tz:1,held:false,auto:0};
 const VIEWS={top:[0,1.5707],bottom:[0,-1.5707],front:[0,0],back:[Math.PI,0],left:[-Math.PI/2,0],right:[Math.PI/2,0],isometric:[-Math.PI/4,.6155]};
 function model(m,tint,fresh){if(fresh){orbit.ta=orbit.a=-.7;orbit.te=.5;orbit.tz=1;orbit.auto=0}for(const o of[...part.children]){o.geometry.dispose();o.material.dispose();part.remove(o)}if(grid){bench.remove(grid);grid.geometry.dispose();grid=null}want=m?1:0;if(!m){info=null;labels(null);return}
  const c=COL[tint]||COL.aluminium,g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(m.v,3));g.setAttribute('normal',new T.BufferAttribute(m.n,3));g.setIndex(new T.BufferAttribute(m.i,1));part.add(new T.Mesh(g,new T.MeshStandardMaterial({color:c[0],metalness:c[1],roughness:c[2],side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})));
  const e=new T.BufferGeometry();e.setAttribute('position',new T.BufferAttribute(m.e,3));part.add(new T.LineSegments(e,new T.LineBasicMaterial({color:'#10161c',transparent:true,opacity:.75})));
  const[a,b]=m.bounds,s=[0,1,2].map(i=>b[i]-a[i]),k=2.9/Math.hypot(...s);part.scale.setScalar(k);part.position.set(-(a[0]+b[0])/2*k,-(a[1]+b[1])/2*k,-(a[2]+b[2])/2*k);
  // dimension lines
  const z=a[2],o=Math.max(...s)*.09,x0=a[0],x1=b[0],y0=a[1],y1=b[1],t=o*.35,L=[x0,y0-o,z,x1,y0-o,z, x0,y0-o*.2,z,x0,y0-o-t,z, x1,y0-o*.2,z,x1,y0-o-t,z, x1+o,y0,z,x1+o,y1,z, x1+o*.2,y0,z,x1+o+t,y0,z, x1+o*.2,y1,z,x1+o+t,y1,z, x0-o*.7,y0-o*.7,z,x0-o*.7,y0-o*.7,b[2], x0-o*.2,y0-o*.2,z,x0-o*.7-t,y0-o*.7-t,z, x0-o*.2,y0-o*.2,b[2],x0-o*.7-t,y0-o*.7-t,b[2]];
  const d=new T.BufferGeometry();d.setAttribute('position',new T.Float32BufferAttribute(L,3));part.add(new T.LineSegments(d,new T.LineBasicMaterial({color:'#3d4b58'})));
  info={size:s,at:[[(x0+x1)/2,y0-o-t,z],[x1+o+t,(y0+y1)/2,z],[x0-o*.7-t,y0-o*.7-t,(z+b[2])/2]].map(q=>new T.Vector3(...q))};
  // ground grid in a round step
  const span=Math.max(s[0],s[1])*1.9,step=[1,2,5,10,20,50,100,200,500,1000].find(q=>span/q<26)||1000,n=Math.ceil(span/step/2),P=[];for(let i=-n;i<=n;i++)P.push(i*step*k,-n*step*k,0,i*step*k,n*step*k,0,-n*step*k,i*step*k,0,n*step*k,i*step*k,0);const gg=new T.BufferGeometry();gg.setAttribute('position',new T.Float32BufferAttribute(P,3));grid=new T.LineSegments(gg,new T.LineBasicMaterial({color:'#3d4b58',transparent:true,opacity:.17}));grid.position.z=-s[2]/2*k-.004;bench.add(grid);tone()}
 function view(n){if(n==='spin'){orbit.auto=orbit.auto?0:1;return}if(!VIEWS[n])return;orbit.auto=0;[orbit.ta,orbit.te]=VIEWS[n];orbit.a=((orbit.a-orbit.ta+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI+orbit.ta}
 const zoom=k=>{orbit.tz=T.MathUtils.clamp(orbit.tz*k,.4,3)};
 let drag=null;canvas.addEventListener('pointerdown',e=>{poke();if(info){drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);orbit.auto=0}});canvas.addEventListener('pointermove',e=>{if(!drag)return;orbit.ta-=(e.clientX-drag[0])*.008;orbit.te=T.MathUtils.clamp(orbit.te+(e.clientY-drag[1])*.008,-1.5707,1.5707);orbit.a=orbit.ta;orbit.e=orbit.te;drag=[e.clientX,e.clientY]});canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('wheel',e=>{if(info){zoom(e.deltaY<0?1.1:.9);e.preventDefault()}},{passive:false});
 const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;let t=0,prev=0,drift=0,boot=calm||opt.ready?1:0,tn=0,spin=0,hop=0,turns=[],next=0,ratio=Math.min(1.5,devicePixelRatio),slow=0,wide=1;const P={gap:0,think:0,talk:0,listen:0,sleep:0,amp:0,dance:0,tilt:.5};
 const M=new T.Matrix4(),Q=new T.Quaternion(),V=new T.Vector3(),X=new T.Vector3(),q2=new T.Quaternion(),ONE=new T.Vector3(1,1,1),AX=[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)],ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
 function loop(n){requestAnimationFrame(loop);if(!flying)frame(n)}
 function frame(now){const s=look();if(!flying&&document.hidden||now-prev<(flying?(P.sleep>.95?300:s.talk||s.listen||s.think||turns.length?50:115):P.sleep>.95?95:s.think&&!s.dance?40:30))return;const dt=Math.min(.08,(now-prev)/1000);if(prev&&!s.think&&!flying){slow=now-prev>75?slow+1:Math.max(0,slow-1);if(slow>15&&ratio>.6){ratio*=.8;slow=0;size()}}prev=now;t+=dt;
  const to=(k,v,sp)=>P[k]+=(v-P[k])*(1-Math.exp(-dt*sp));to('think',s.think?1:0,5);to('talk',s.talk?1:0,8);to('listen',s.listen?1:0,8);to('sleep',s.asleep?1:0,1.5);to('amp',s.amp,s.amp>P.amp?20:8);to('dance',s.dance?1:0,4);
  if(s.trickN!==tn){tn=s.trickN;if(s.trick==='spin')spin=1;else if(s.trick==='jump')hop=1}spin=Math.max(0,spin-dt*.7);hop=Math.max(0,hop-dt*1.8);boot=loose?1:Math.min(1,boot+dt/1.7);flash*=Math.exp(-dt*2.6);lit+=(litTo-lit)*(1-Math.exp(-dt*3));for(const w of waves){w.t+=dt/1.5;const r=.6+w.t*5.2;w.m.visible=w.t<1;w.m.scale.set(r,r,1);w.m.material.opacity=Math.pow(1-Math.min(1,w.t),2)*Math.min(1,.55*w.k)}waves=waves.filter(w=>w.t<1);shown+=(want-shown)*(1-Math.exp(-dt*5));
  to('gap',s.asleep?-.004:s.dance?.03:s.listen?.022+P.amp*.03:s.talk?.004+P.amp*.009:s.think?.01:.003+Math.sin(t*1.1)*.002,8);
  // While thinking, layers turn a quarter at a time
  if((s.think||s.dance)&&t>next&&!calm){next=t+(s.dance?.25:.34);const a=Math.random()*3|0;if(!turns.length||turns.every(q=>q.a===a)){turns.push({a,k:Math.random()*N|0,s:Math.random()<.5?-1:1,t:0});if(!s.dance)tick()}}
  for(const q of turns)q.t+=dt/(s.dance?.24:.42);turns=turns.filter(q=>q.t<1);
  const sp=s.spectrum,step=S+P.gap,open=1+P.listen*1.1+P.amp*.35-P.sleep*.7+flash*1.5,lum=(.92+.08*Math.sin(t*1.1)+P.amp*.8+P.think*.3+P.listen*.35)*(1-P.sleep*.88)*boot*lit+flash*1.1;U.t.value=t*(1+P.think*2);U.lum.value=lum;U.cut.value=HALF*step/S;
  let fresh=0;cells.forEach((c,i)=>{if(c.orb&&!c.t0&&(goal>=c.at||calm))c.t0=t;const away=c.orb?c.t0?Math.min(1,(t-c.t0)/(quick?.24+c.delay*.25:.75+c.delay)):c.out?Math.max(0,1-(t-c.out)/(.7+c.delay)):0:1;if(c.orb&&c.t0&&!c.in&&away>=1){c.in=1;fresh++;locked++}const b=c.orb?away*away*(3-2*away):calm?1:ease(T.MathUtils.clamp((boot*1.45-c.delay),0,1)),band=sp&&(s.talk||s.dance)?sp[2+Math.min(60,c.ring*9+(i%5))]/255:0,g=band*band*.16*(P.talk+P.dance);c.d+=(g-c.d)*(1-Math.exp(-dt*(g>c.d?24:9)));
   V.copy(c.p).multiplyScalar(step).addScaledVector(c.n,c.d+c.lift*S*open+Math.sin(t*.9+c.f)*(c.loose?.01:.003));Q.identity();for(const q of turns)if(c.g[q.a]<=q.k&&c.g[q.a]+c.e[q.a]>q.k){q2.setFromAxisAngle(AX[q.a],q.s*ease(q.t)*Math.PI/2);V.applyQuaternion(q2);Q.premultiply(q2)}
   if(c.orb&&b<1){const[r,a,y,w]=c.orb,g=a+t*w+b*2.4,k=r*(1-.35*b);X.set(Math.cos(g)*k,y,Math.sin(g)*k);V.lerpVectors(X,V,Math.pow(b,1.6));q2.setFromAxisAngle(AX[i%3],(1-b)*(a+t*.8));Q.premultiply(q2);ONE.copy(c.s).multiplyScalar(S*(.2+.8*b)*Math.min(1,t*1.2))}else{V.lerp(c.far,1-b);ONE.copy(c.s).multiplyScalar(S*(.001+b))}blocks.setMatrixAt(i,M.compose(V,Q,ONE))});blocks.instanceMatrix.needsUpdate=true;if(fresh&&t-lastTick>.07){lastTick=t;tick(fresh)}
  const made=loose?locked/cells.length:1;core.visible=made>.12;core.scale.setScalar((N-4)*step*Math.min(1,made*2.4));core.material.color.set('#06202d').multiplyScalar(.5+lum*.6);lamp.intensity=lum*2.5;net.scale.setScalar(step/S);net.material.opacity=(.2+Math.min(1.6,lum)*.16)*boot*Math.pow(made,3)*(turns.length?.35:1);sweep.rotation.z=-t*(.25+P.think*1.6+P.talk*.4);sweep.material.opacity=.95*(1-P.sleep*.8);
  // He shows a corner to you and sways a little. While thinking he turns.
  drift+=dt*(P.think*.7+P.dance*1.6);if(!s.think&&!s.dance)drift+=(Math.round(drift/(Math.PI/2))*Math.PI/2-drift)*(1-Math.exp(-dt*1.6));const sq=1-spin;cube.rotation.set(.3+Math.sin(t*.5)*.02,Math.PI/4+.06+Math.sin(t*.17)*.24+drift+(spin>0?ease(sq)*Math.PI*2:0),0,'XYZ');
  const e=tiny?0:ease(T.MathUtils.clamp(shown,0,1)),small=BIG*(1-e*.72);cube.scale.setScalar(small*(1-P.sleep*.08));cube.position.set(e*corner.x,(hop>0?Math.sin(hop*Math.PI)*.4:0)+(1-e)*(UPY+Math.sin(t*.8)*.02)+e*corner.y,0);floor.visible=e<.98&&!flying;floor.scale.setScalar(Math.max(.01,1-e));shadow.material.opacity=1-e;glow.material.opacity=(1-e)*Math.min(1,lum*1.05)*(.25+.75*made);sweep.visible=ringA.visible=made>.02;ringA.material.opacity=.8*Math.min(1,made*3)*Math.max(.25,lit);
  // bench camera is expressed as turning the part, so the cube stays still
  if(orbit.auto)orbit.ta+=dt*.5;const f=1-Math.exp(-dt*(drag?30:6));orbit.a+=(orbit.ta-orbit.a)*f;orbit.e+=(orbit.te-orbit.e)*f;orbit.z+=(orbit.tz-orbit.z)*f;
  bench.visible=shown>.02&&!!info&&!tiny;if(tiny&&info)labels(null);if(bench.visible){bench.rotation.set(-Math.PI/2+orbit.e-tiltCam,0,-orbit.a,'XYZ');bench.scale.setScalar(orbit.z*(.75+.25*e)*wide);bench.position.set(-.55*wide,-.1,0);bench.updateMatrixWorld(true);const w=innerWidth,h=innerHeight;labels(e>.6?info.at.map((q,i)=>{V.copy(q);part.localToWorld(V);V.project(cam);return{x:(V.x+1)/2*w,y:(1-V.y)/2*h,v:info.size[i],off:i===0&&(Math.abs(Math.sin(orbit.a))>.985&&Math.abs(orbit.e)<.1)||i===1&&(Math.abs(Math.cos(orbit.a))>.985&&Math.abs(orbit.e)<.1)||i===2&&Math.abs(orbit.e)>1.45}}):null)}
  R.render(scene,cam);if(flying)send()}
 // Dark room: the lamp in the middle does the work, the floor lines turn light
 let night=false;const dimLines=()=>night?['#7f97a8','#c3d3de',.26]:['#3d4b58','#10161c',.17];
 function theme(d){night=d;ringA.material.color.set(d?'#6f8798':'#3d4b58');sweep.material.color.set(d?'#5fd4ff':'#2a9fd0');shadow.material.color.set(d?'#05080b':'#ffffff');glow.material.blending=d?T.AdditiveBlending:T.NormalBlending;glow.material.needsUpdate=true;mat.color.set(d?'#1b2128':'#13171c');mat.envMapIntensity=d?.34:.42;key.intensity=d?1.5:2.7;rim.intensity=d?3.4:2.2;R.toneMappingExposure=d?1.2:1.12;tone()}
 function tone(){const[a,,o]=dimLines();part.children.forEach((c,i)=>{if(i===2)c.material.color.set(a);if(i===1)c.material.color.set(night?'#0a0f14':'#10161c')});if(grid){grid.material.color.set(a);grid.material.opacity=o}}
 // Building himself: the inside first, then outwards. Each block leaves the swirl, flies in and locks.
 let loose=!!opt.boot,quick=false,goal=opt.boot?0:1,lit=opt.dim==null?1:opt.dim,litTo=lit,flash=0,waves=[],locked=0,lastTick=0;
 const orbits=()=>[...cells].sort((a,b)=>a.p.length()+a.delay*4-b.p.length()-b.delay*4).forEach((c,i)=>{c.at=.02+.96*i/cells.length;c.t0=0;const a=c.f,r=2.3+((c.f*7.3)%1)*2.9;c.orb=[r,a,((c.f*3.1)%1-.5)*2.6,.1+((c.f*5.7)%1)*.2]});if(opt.boot)orbits();
 const waveOf=()=>{const m=new T.Mesh(new T.RingGeometry(.94,1,160),new T.MeshBasicMaterial({color:'#7fdcff',transparent:true,opacity:0,depthWrite:false,toneMapped:false,side:T.DoubleSide,blending:T.AdditiveBlending}));m.rotation.x=-Math.PI/2;m.position.y=.02;m.visible=false;floor.add(m);return m},pool=[waveOf(),waveOf(),waveOf(),waveOf()];
 function pulse(k=1){flash=Math.max(flash,k);const m=pool.find(q=>!waves.some(w=>w.m===q));if(m)waves.push({m,t:0,k})}
 function burst(){pulse(3);setTimeout(()=>pulse(2),140);setTimeout(()=>pulse(1.4),330);spin=1}
 function scatter(){if(calm)return;if(!cells[0].orb)orbits();if(!loose||goal>0)for(const c of cells){c.t0=0;c.in=0;c.out=t}loose=true;quick=true;locked=0;goal=0}
 const build=p=>{goal=Math.max(goal,p)},light=(v,now)=>{litTo=v;if(now)lit=v};
 const corner={x:0,y:0},tiltCam=0;let tiny=false;
 // Floating: only the cube, on nothing, handed out as pictures for a see-through window
 let flying=null,buf=null,out=null;const FW=260;
 function send(){const g=R.getContext();buf=buf||new Uint8Array(FW*FW*4);out=out||new Uint8Array(FW*FW*4);g.readPixels(0,0,FW,FW,g.RGBA,g.UNSIGNED_BYTE,buf);for(let y=0;y<FW;y++){let a=y*FW*4,b=(FW-1-y)*FW*4;for(let x=0;x<FW;x++,a+=4,b+=4){out[b]=buf[a+2];out[b+1]=buf[a+1];out[b+2]=buf[a];out[b+3]=buf[a+3]}}flying(out,FW)}
 let fly=0;function float(cb){clearInterval(fly);flying=cb||null;if(cb)fly=setInterval(()=>frame(performance.now()),66);size()}
 function size(){if(flying){tiny=true;R.setPixelRatio(1);R.setSize(FW,FW,false);cam.aspect=1;cam.position.set(0,UPY+1.5,7.7);cam.lookAt(0,UPY-.02,0);cam.updateProjectionMatrix();cam.updateMatrixWorld();return}const w=innerWidth,h=innerHeight;tiny=w<=560&&h<=420;R.setPixelRatio(ratio);R.setSize(w,h);cam.aspect=w/h;const z=Math.max(10.6,10.6*1.05/Math.min(1.05,cam.aspect));const low=tiny?.1:-.52;cam.position.set(0,2.55+low,tiny?10.4:z*1.02);cam.lookAt(0,low+.12,0);cam.updateProjectionMatrix();cam.updateMatrixWorld();const hh=Math.tan(13*Math.PI/180)*z,hw=hh*cam.aspect;corner.x=-hw+Math.max(.55,hw*.1);corner.y=-hh-.02;wide=Math.min(1,cam.aspect/1.45)}
 size();addEventListener('resize',size);requestAnimationFrame(loop);return{model,view,zoom,float,theme,scatter,build,pulse,burst,light,made:()=>locked/cells.length,tint(n){const c=COL[n],o=part.children[0];if(c&&o){o.material.color.set(c[0]);o.material.metalness=c[1];o.material.roughness=c[2]}}}}
