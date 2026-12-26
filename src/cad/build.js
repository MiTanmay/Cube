// Builds the real solid with OpenCascade through replicad, and returns a mesh to draw plus STEP and STL files.
import * as R from 'replicad';
import {addon} from './plan.js';
const {draw,drawCircle,drawRoundedRectangle,drawPolysides,makeCylinder,makeSphere}=R;
const ext=(d,h,z=0)=>d.sketchOnPlane('XY',z).extrude(h);
const cyl=(d,h,x=0,y=0,z=0,dir=[0,0,1])=>makeCylinder(d/2,h,[x,y,z],dir);
const poly=pts=>{const p=draw(pts[0]);for(const q of pts.slice(1))p.lineTo(q);return p.close()};
const hex=(af,h,z=0)=>{const r=af/Math.sqrt(3);return ext(poly([...Array(6)].map((_,i)=>[r*Math.cos(i*Math.PI/3),r*Math.sin(i*Math.PI/3)])),h,z)};
const AF={3:5.5,4:7,5:8,6:10,8:13,10:16,12:18,14:21,16:24,18:27,20:30,24:36},af=M=>AF[M]||+(M*1.5).toFixed(1);
function gear(m,z,h,bore){const rp=m*z/2,pa=20*Math.PI/180,rb=rp*Math.cos(pa),ra=rp+m,rf=Math.max(rp-1.25*m,bore/2+1),inv=a=>Math.tan(a)-a,half=Math.PI/(2*z)+inv(pa),pts=[],P=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
 const r0=Math.max(rb,rf),flank=[];for(let i=0;i<=7;i++){const r=r0+(ra-r0)*i/7,al=Math.acos(Math.min(1,rb/r));flank.push([r,half-inv(al)])}
 for(let i=0;i<z;i++){const c=i*2*Math.PI/z;if(rf<rb-1e-6)pts.push(P(rf,c-flank[0][1]));for(const[r,a]of flank)pts.push(P(r,c-a));for(const[r,a]of[...flank].reverse())pts.push(P(r,c+a));if(rf<rb-1e-6)pts.push(P(rf,c+flank[0][1]));const g=2*Math.PI/z-2*flank[0][1];pts.push(P(rf,c+Math.PI/z-g*.18),P(rf,c+Math.PI/z+g*.18))}
 let s=ext(poly(pts),h);if(bore>0)s=s.cut(cyl(bore,h+2,0,0,-1));return s}
const BUILD={
 plate:p=>ext(drawRoundedRectangle(p.l,p.w,0),p.h),box:p=>ext(drawRoundedRectangle(p.l,p.w,0),p.h),cube:p=>ext(drawRoundedRectangle(p.l,p.w,0),p.h),
 enclosure:p=>{const r=Math.min(6,p.l/8,p.w/8);return ext(drawRoundedRectangle(p.l,p.w,r),p.h).cut(ext(drawRoundedRectangle(p.l-2*p.t,p.w-2*p.t,Math.max(.5,r-p.t)),p.h,p.t))},
 cylinder:p=>cyl(p.d,p.h),shaft:p=>{const s=cyl(p.d,p.h);try{return s.chamfer(Math.min(1,p.d/12,p.h/8))}catch{return s}},stepped:p=>cyl(p.d,p.l).fuse(cyl(p.d2,p.l2,0,0,p.l)),
 tube:p=>cyl(p.d,p.h).cut(cyl(p.id,p.h+2,0,0,-1)),washer:p=>cyl(p.d,p.h).cut(cyl(p.id,p.h+2,0,0,-1)),
 cone:p=>{const a=p.d/2,b=(p.d2||0)/2;return poly(b?[[0,0],[a,0],[b,p.h],[0,p.h]]:[[0,0],[a,0],[0,p.h]]).sketchOnPlane("XZ").revolve([0,0,1])},
 sphere:p=>makeSphere(p.d/2).translate([0,0,p.d/2]),gear:p=>gear(p.m,p.z,p.h,p.id),
 pulley:p=>{const R0=p.d/2,h=p.h,g=Math.min(R0*.3,h*.6);return poly([[p.id/2,0],[R0,0],[R0,h*.12],[R0-g,h*.38],[R0-g,h*.62],[R0,h*.88],[R0,h],[p.id/2,h]]).sketchOnPlane('XZ').revolve([0,0,1])},
 flange:p=>{const hub=(p.id+p.d)/2*.72+p.id*.12,hd=Math.max(p.id*1.35,Math.min(hub,p.d-p.b*4));let s=cyl(p.d,p.h);if(hd>p.id+2&&hd<p.d-p.b*3)s=s.fuse(cyl(hd,p.h*2.4));s=s.cut(cyl(p.id,p.h*4,0,0,-1));const pc=(Math.max(hd,p.id)+p.d)/4;for(let i=0;i<p.n;i++)s=s.cut(cyl(p.b,p.h+2,pc*Math.cos(i*2*Math.PI/p.n),pc*Math.sin(i*2*Math.PI/p.n),-1));return s},
 bracket:p=>{const x=p.l,z=p.h,t=p.t;let s=poly([[0,0],[x,0],[x,t],[t,t],[t,z],[0,z]]).sketchOnPlane('XZ').extrude(p.w).translate([0,p.w/2,0]);try{s=s.fillet(Math.min(t,x-t-1,z-t-1)*.9,e=>e.inDirection('Y').containsPoint([t,0,t]))}catch{}
  const d=Math.min(p.b,p.w/4);for(const q of[-1,1]){s=s.cut(cyl(d,t+2,(x+t)/2+t*.4,q*p.w/4,-1));s=s.cut(cyl(d,t+2,-1,q*p.w/4,(z+t)/2+t*.4,[1,0,0]))}return s.translate([-x/2,0,0])},
 channel:p=>ext(drawRoundedRectangle(p.l,p.w,0),p.h).cut(ext(drawRoundedRectangle(p.l+2,p.w-2*p.t,0),p.h,p.t)),
 beam:p=>{const a=p.w/2,h=p.h,t=p.t,w=p.t*.4;return poly([[-a,0],[a,0],[a,t],[w,t],[w,h-t],[a,h-t],[a,h],[-a,h],[-a,h-t],[-w,h-t],[-w,t],[-a,t]]).sketchOnPlane('YZ').extrude(p.l).translate([-p.l/2,0,0])},
 mount:p=>{let s=ext(drawRoundedRectangle(p.l,p.w,Math.min(5,p.l/10)),p.h).cut(cyl(22.5,p.h+2,0,0,-1));for(const a of[-1,1])for(const b of[-1,1]){s=s.cut(cyl(3.4,p.h+2,a*15.5,b*15.5,-1));if(p.l>=54&&p.w>=54)s=s.cut(cyl(4.5,p.h+2,a*(p.l/2-5),b*(p.w/2-5),-1))}return s},
 link:p=>{const c=p.l/2-p.w/2;let s=ext(drawRoundedRectangle(p.l,p.w,p.w/2-.01),p.h).cut(cyl(p.id,p.h+2,-c,0,-1)).cut(cyl(p.id,p.h+2,c,0,-1));const L=2*c-p.w*1.1,W=p.w*.42;if(L>W*1.3)s=s.cut(ext(drawRoundedRectangle(L,W,W/2-.01),p.h+2,-1));return s},
 table:p=>{let s=ext(drawRoundedRectangle(p.l,p.w,0),p.t,p.h-p.t);const x=p.l/2-p.d,y=p.w/2-p.d;for(const a of[-1,1])for(const b of[-1,1])s=s.fuse(cyl(p.d,p.h-p.t,a*x,b*y,0));return s},
 bolt:p=>{const k=p.M*.65;let s=hex(af(p.M),k).fuse(cyl(p.M,p.l,0,0,k));return s},nut:p=>hex(af(p.M),p.M*.8).cut(cyl(p.M*.85,p.M*2,0,0,-1)),
 polygon:p=>ext(poly([...Array(p.n)].map((_,i)=>[p.d/2*Math.cos(i*2*Math.PI/p.n),p.d/2*Math.sin(i*2*Math.PI/p.n)])),p.h)
};
export function build(sp){const p=sp.p,note=[];let s=BUILD[sp.part](p);
 const round=sp.part!=='table'&&'d'in p,W=round?p.d:p.l||50,D=round?p.d:p.w||50,open=sp.part==='enclosure'||sp.f.some(f=>f.k==='shell');
 const order={shell:0,fillet:1,chamfer:1,legs:2,add:3,slot:4,hole:5};for(const f of[...sp.f].sort((a,b)=>order[a.k]-order[b.k])){
  if(f.k==='shell'){try{const top=s.boundingBox.bounds[1][2];s=s.shell(f.t,q=>q.inPlane('XY',top))}catch{note.push('hollow')}}
  if(f.k==='fillet'||f.k==='chamfer'){let bb=s.boundingBox.bounds,r=Math.min(f.r,.48*Math.min(...[0,1,2].map(i=>bb[1][i]-bb[0][i]))),v0=R.measureVolume(s),ok=false;for(let i=0;i<5&&!ok;i++){try{const n=s[f.k](r);const v=R.measureVolume(n),nb=n.boundingBox.bounds;if(v>0&&v<v0*1.001&&nb[1].every((q,i)=>q<bb[1][i]+.2)&&n.mesh({tolerance:.5}).triangles.length){s=n;ok=true}else r*=.6}catch{r*=.6}}if(!ok)note.push(f.k==='fillet'?'rounding':'chamfer');else if(r!==f.r){f.r=+r.toFixed(2);note.push('smaller '+(f.k==='fillet'?'rounding':'chamfer'))}}
  if(f.k==='legs'||f.k==='add'||f.k==='slot'){const o=addon(sp,f,s.boundingBox.bounds,open);if(!o){note.push(f.k==='slot'?'cut-out':'added part');continue}for(const[x,y]of o.pts){const q=o.d?cyl(o.d,o.h,x,y,o.z):ext(drawRoundedRectangle(o.l,o.w,0),o.h,o.z).translate([x,y,0]);s=f.k==='slot'?s.cut(q):s.fuse(q)}continue}
  if(f.k==='hole'){const H=s.boundingBox.bounds[1][2]+2,Z=Math.min(0,s.boundingBox.bounds[0][2]);const pts=[],n=f.n,d=f.d;if(n===1)pts.push([0,0]);else if(round||f.at==='circle'||(n!==4&&n!==2&&n!==6&&n!==8)){const r=Math.min(W,D)*.36;for(let i=0;i<n;i++)pts.push([r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n)])}
   else{const x=W/2-Math.max(d,W*.1),y=D/2-Math.max(d,D*.15);if(n===2)pts.push([-x,0],[x,0]);else{pts.push([-x,-y],[x,-y],[x,y],[-x,y]);if(n>=6)pts.push([0,-y],[0,y]);if(n===8)pts.push([-x,0],[x,0])}}
   if(d>=Math.min(W,D)*(n===1?1:.45)){note.push('holes');continue}for(const[x,y]of pts)s=s.cut(cyl(d,H-Z+4,x,y,Z-2))}}
 return{s,note}}
export function output(sp){const{s,note}=build(sp),b=s.boundingBox.bounds,span=Math.max(...[0,1,2].map(i=>b[1][i]-b[0][i])),q={tolerance:span/900,angularTolerance:.2},f=s.mesh(q),e=s.meshEdges(q);
 return{note,sp,v:Float32Array.from(f.vertices),n:Float32Array.from(f.normals),i:Uint32Array.from(f.triangles),e:Float32Array.from(e.lines),bounds:b,volume:R.measureVolume(s),shape:s}}
export{R};
