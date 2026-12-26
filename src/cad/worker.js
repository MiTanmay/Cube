import init from 'replicad-opencascadejs';
import {output,R} from './build.js';
import {plan,scad} from './plan.js';
let ready=null,last=null,sp0=null,b0=null;
const start=()=>ready||(ready=(async()=>{R.setOC(await init({locateFile:()=>'/cad/cad.wasm',print(){},printErr(){}}))})());
onmessage=async e=>{const{id,sp,file,name}=e.data;try{await start();if(sp){const o=output(sp);last=o.shape;sp0=o.sp;b0=o.bounds;delete o.shape;postMessage({id,...o},[o.v.buffer,o.n.buffer,o.i.buffer,o.e.buffer])}
 else if(file==='plan'&&last){const p=plan(sp0,b0);p.name=name||'Part';postMessage({id,data:JSON.stringify(p)})}
 else if(file==='scad'&&last)postMessage({id,data:scad(plan(sp0,b0),name||'Part')});
 else if(file&&last){const b=file==='stl'?last.blobSTL({binary:true,tolerance:.02,angularTolerance:.1}):R.exportSTEP([{shape:last,name:name||'Part'}],{unit:'MM',modelUnit:'MM'});const a=await b.arrayBuffer();postMessage({id,data:a},[a])}else postMessage({id,ok:true})}
 catch(x){ready=ready&&R?ready:null;postMessage({id,error:String(x&&x.message||x)})}};
