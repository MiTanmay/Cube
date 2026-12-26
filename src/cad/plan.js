// One neutral build plan for a part: named sizes plus simple steps. Fusion and OpenSCAD both follow it.
const TAU=Math.PI*2,AF={3:5.5,4:7,5:8,6:10,8:13,10:16,12:18,14:21,16:24,18:27,20:30,24:36},af=M=>AF[M]||+(M*1.5).toFixed(1),r3=v=>+v.toFixed(4);
const ngon=(r,n)=>[...Array(n)].map((_,i)=>[r3(r*Math.cos(i*TAU/n)),r3(r*Math.sin(i*TAU/n))]);
export function gearPoints(m,z,bore){const rp=m*z/2,pa=20*Math.PI/180,rb=rp*Math.cos(pa),ra=rp+m,rf=Math.max(rp-1.25*m,bore/2+1),inv=a=>Math.tan(a)-a,half=Math.PI/(2*z)+inv(pa),pts=[],P=(r,a)=>pts.push([r3(r*Math.cos(a)),r3(r*Math.sin(a))]),r0=Math.max(rb,rf),fl=[];
 for(let i=0;i<=7;i++){const r=r0+(ra-r0)*i/7,al=Math.acos(Math.min(1,rb/r));fl.push([r,half-inv(al)])}
 for(let i=0;i<z;i++){const c=i*TAU/z;if(rf<rb-1e-6)P(rf,c-fl[0][1]);for(const[r,a]of fl)P(r,c-a);for(const[r,a]of[...fl].reverse())P(r,c+a);if(rf<rb-1e-6)P(rf,c+fl[0][1]);const g=TAU/z-2*fl[0][1];P(rf,c+Math.PI/z-g*.18);P(rf,c+Math.PI/z+g*.18)}return pts}
// Where an added block, legs or a cut-out goes
export function addon(sp,f,b,open){const p=sp.p,X=(b[1][0]-b[0][0])/2,Y=(b[1][1]-b[0][1])/2,top=b[1][2],bot=b[0][2],base=open?(p.t||2):top;
 if(f.k==='legs'){const round='d'in p&&sp.part!=='table',k=round?.68:1,x=round?X*k*.72:X-f.d*.75,y=round?Y*k*.72:Y-f.d*.75;if(x<=0||y<=0)return null;return{pts:[[-x,-y],[x,-y],[x,y],[-x,y]],d:f.d,z:bot-f.h,h:f.h+.0}}
 const hx=(f.d||f.l)/2,hy=(f.d||f.w)/2;if(hx>X*1.001||hy>Y*1.001)return null;const x=r3(f.at[0]*(X-hx)*(f.d||f.k==='slot'?.8:1)),y=r3(f.at[1]*(Y-hy)*(f.d||f.k==='slot'?.8:1));
 if(f.k==='slot')return{pts:[[x,y]],l:f.l,w:f.w,z:f.h?top-f.h:bot-1,h:(f.h||top-bot+1)+1};
 return{pts:[[x,y]],d:f.d,l:f.l,w:f.w,z:base,h:f.h}}
export function plan(sp,bounds){const p=sp.p,K={},S=[];
 const par=(n,v)=>{K[n]=r3(v);return n},rect=(w,h,o={})=>({t:'rect',w,h,x:0,y:0,...o}),cir=(d,at=[[0,0]])=>({t:'circle',d,at}),poly=pts=>({t:'poly',pts}),step=(op,shape,z,h,o={})=>S.push({op,shape,z,h,...o});
 const THRU=(shape,o={})=>step('cut',shape,-1000,2000,o),L=()=>par('part_length',p.l),W=()=>par('part_width',p.w),D=()=>par('outer_diameter',p.d),B=()=>par('bore',p.id);
 switch(sp.part){
 case'plate':case'box':case'cube':step('new',rect(L(),W()),0,par(sp.part==='plate'?'thickness':'part_height',p.h));break;
 case'enclosure':{const r=Math.min(6,p.l/8,p.w/8),t=par('wall',p.t);step('new',rect(L(),W(),{r}),0,par('part_height',p.h));step('cut',rect('part_length - 2 * wall','part_width - 2 * wall',{r:Math.max(.5,r-p.t)}),t,'part_height');break}
 case'cylinder':case'shaft':step('new',cir(D()),0,par(sp.part==='shaft'?'part_length':'part_height',p.h));if(sp.part==='shaft')S.push({op:'chamfer',r:r3(Math.min(1,p.d/12,p.h/8))});break;
 case'stepped':step('new',cir(D()),0,par('length_1',p.l));step('join',cir(par('diameter_2',p.d2)),'length_1',par('length_2',p.l2));break;
 case'tube':case'washer':step('new',cir(D()),0,par(sp.part==='tube'?'part_length':'thickness',p.h));THRU(cir(B()));break;
 case'cone':S.push({op:'revolve',pts:p.d2?[[0,0],[p.d/2,0],[p.d2/2,p.h],[0,p.h]]:[[0,0],[p.d/2,0],[0,p.h]]});break;
 case'sphere':S.push({op:'sphere',d:p.d,z:p.d/2});break;
 case'gear':par('gear_module',p.m);step('new',poly(gearPoints(p.m,p.z,p.id)),0,par('face_width',p.h));THRU(cir(B()));break;
 case'pulley':{const R=p.d/2,h=p.h,g=Math.min(R*.3,h*.6),i=p.id/2;S.push({op:'revolve',pts:[[i,0],[R,0],[R,h*.12],[R-g,h*.38],[R-g,h*.62],[R,h*.88],[R,h],[i,h]].map(q=>q.map(r3))});break}
 case'flange':{const hub=(p.id+p.d)/2*.72+p.id*.12,hd=Math.max(p.id*1.35,Math.min(hub,p.d-p.b*4)),pc=(Math.max(hd,p.id)+p.d)/4;step('new',cir(D()),0,par('thickness',p.h));if(hd>p.id+2&&hd<p.d-p.b*3)step('join',cir(par('hub_diameter',hd)),0,r3(p.h*2.4));THRU(cir(B()));THRU(cir(par('bolt_hole',p.b),ngon(pc,p.n)));break}
 case'bracket':{const x=p.l,z=p.h,t=par('thickness',p.t),d=Math.min(p.b,p.w/4);step('new',rect(L(),W()),0,t);step('join',rect(t,W(),{x:r3(-x/2+p.t/2)}),0,par('part_height',z));const q=p.w/4;THRU(cir(par('hole_size',d),[-1,1].map(s=>[r3((x+p.t)/2+p.t*.4-x/2),s*q])));THRU(cir('hole_size',[-1,1].map(s=>[s*q,r3((z+p.t)/2+p.t*.4)])),{plane:'YZ'});break}
 case'channel':step('new',rect(L(),W()),0,par('part_height',p.h));step('cut',rect('part_length + 2 mm','part_width - 2 * wall'),par('wall',p.t),'part_height');break;
 case'beam':{const t=par('flange_thickness',p.t);step('new',rect(L(),W()),0,t);step('join',rect('part_length',par('web_thickness',p.t*.8)),0,par('part_height',p.h));step('join',rect('part_length','part_width'),'part_height - flange_thickness',t);break}
 case'mount':{step('new',rect(L(),W(),{r:Math.min(5,p.l/10)}),0,par('thickness',p.h));THRU(cir(22.5));const c=(x,y)=>[[-x,-y],[x,-y],[x,y],[-x,y]];THRU(cir(3.4,c(15.5,15.5)));if(p.l>=54&&p.w>=54)THRU(cir(4.5,c(p.l/2-5,p.w/2-5)));break}
 case'link':{const c=p.l/2-p.w/2,l=2*c-p.w*1.1,w=p.w*.42;step('new',rect(L(),W(),{r:p.w/2-.01}),0,par('thickness',p.h));THRU(cir(B(),[[-c,0],[c,0]]));if(l>w*1.3)THRU(rect(r3(l),r3(w),{r:w/2-.01}));break}
 case'table':{const x=p.l/2-p.d,y=p.w/2-p.d;par('part_height',p.h);step('new',rect(L(),W()),'part_height - top_thickness',par('top_thickness',p.t));step('join',cir(par('leg_size',p.d),[[-x,-y],[x,-y],[x,y],[-x,y]]),0,'part_height - top_thickness');break}
 case'bolt':{const k=r3(p.M*.65);step('new',poly(ngon(af(p.M)/Math.sqrt(3),6)),0,k);step('join',cir(par('thread_size',p.M)),k,par('part_length',p.l));break}
 case'nut':step('new',poly(ngon(af(p.M)/Math.sqrt(3),6)),0,r3(p.M*.8));THRU(cir(r3(p.M*.85)));break;
 case'polygon':step('new',poly(ngon(p.d/2,p.n)),0,par('part_height',p.h))}
 const order={shell:0,fillet:1,chamfer:1,legs:2,add:3,slot:4,hole:5},round=sp.part!=='table'&&'d'in p,open=sp.part==='enclosure'||sp.f.some(f=>f.k==='shell');let b=bounds.map(q=>[...q]);let hn=0;
 // the box around the part before anything was added, kept up to date while adding
 for(const f of sp.f){if(f.k==='legs')b[0][2]+=f.h;if(f.k==='add'&&!open)b[1][2]-=f.h}
 for(const f of[...sp.f].sort((a,c)=>order[a.k]-order[c.k])){
  if(f.k==='shell')S.push({op:'shell',t:par('wall',f.t)});if(f.k==='fillet'||f.k==='chamfer')S.push({op:f.k,r:par(f.k==='fillet'?'rounding':'chamfer_size',f.r)});
  if(f.k==='legs'||f.k==='add'||f.k==='slot'){const o=addon(sp,f,b,open);if(!o)continue;step(f.k==='slot'?'cut':'join',o.d?cir(o.d,o.pts):rect(o.l,o.w,{x:o.pts[0][0],y:o.pts[0][1]}),r3(o.z),r3(o.h));if(f.k==='legs')b[0][2]-=f.h;if(f.k==='add')b[1][2]=Math.max(b[1][2],o.z+o.h)}
  if(f.k==='hole'){const q=holes(sp,f,round);if(q)THRU(cir(par('hole_size'+(hn++?'_'+hn:''),f.d),q))}}
 return{name:'',params:K,steps:S,material:sp.mat}}
export function holes(sp,f,round){const p=sp.p,n=f.n,d=f.d,W=round?p.d:p.l||50,D=round?p.d:p.w||50,pts=[];if(d>=Math.min(W,D)*(n===1?1:.45))return null;
 if(n===1)pts.push([0,0]);else if(round||f.at==='circle'||![2,4,6,8].includes(n)){const r=Math.min(W,D)*.36;return ngon(r,n)}
 else{const x=W/2-Math.max(d,W*.1),y=D/2-Math.max(d,D*.15);if(n===2)pts.push([-x,0],[x,0]);else{pts.push([-x,-y],[x,-y],[x,y],[-x,y]);if(n>=6)pts.push([0,-y],[0,y]);if(n===8)pts.push([-x,0],[x,0])}}return pts.map(q=>q.map(r3))}
// The same plan as an OpenSCAD file with its sizes on top, ready to change
export function scad(pl,title){const v=e=>typeof e==='number'?String(e):e.replace(/ mm\b/g,''),out=[`// ${title}, made by CUBE. Change the sizes here and press F5.`];for(const k in pl.params)out.push(`${k} = ${pl.params[k]};`);out.push('$fn = 96;','');
 const flat=s=>s.t==='circle'?`for (p = [${s.at.map(q=>`[${q}]`).join(', ')}]) translate(p) circle(d = ${v(s.d)});`:s.t==='poly'?`polygon([${s.pts.map(q=>`[${q}]`).join(', ')}]);`:s.r?`translate([${s.x}, ${s.y}]) offset(r = ${r3(s.r)}) square([${v(s.w)} - ${r3(2*s.r)}, ${v(s.h)} - ${r3(2*s.r)}], center = true);`:`translate([${s.x}, ${s.y}]) square([${v(s.w)}, ${v(s.h)}], center = true);`;
 const solid=s=>s.op==='revolve'?`rotate_extrude() polygon([${s.pts.map(q=>`[${q}]`).join(', ')}]);`:s.op==='sphere'?`translate([0, 0, ${s.z}]) sphere(d = ${s.d});`:s.plane==='YZ'?`rotate([90, 0, 90]) translate([0, 0, ${v(s.z)}]) linear_extrude(${v(s.h)}) ${flat(s.shape)}`:`translate([0, 0, ${v(s.z)}]) linear_extrude(${v(s.h)}) ${flat(s.shape)}`;
 let body='',skipped=[];for(const s of pl.steps){if(['fillet','chamfer','shell'].includes(s.op)){if(s.op==='shell'){body=`difference() {\n${body}\n// hollow, open at the top\ntranslate([0, 0, ${v(s.t)}]) linear_extrude(1000) offset(delta = -${v(s.t)}) projection() {\n${body}\n}\n}`}else skipped.push(s.op==='fillet'?'rounded edges':'chamfer');continue}
  body=!body?solid(s):`${s.op==='cut'?'difference':'union'}() {\n${body}\n${solid(s)}\n}`}
 if(skipped.length)out.push(`// Not in this file: ${[...new Set(skipped)].join(', ')}. They are in the STEP file.`,'');return out.join('\n')+body+'\n'}
