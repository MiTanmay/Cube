// Speech to text (Moonshine tiny, MIT) in its own thread. Work grows with the length of the speech, not a fixed 30 seconds.
import * as ort from 'onnxruntime-web/wasm';import tok from 'llama-tokenizer-js';
ort.env.wasm.wasmPaths='/listen/';ort.env.wasm.numThreads=1;ort.env.logLevel='error';
const N=6,H=8,D=36;let enc,dec;
const load=async()=>{enc=await ort.InferenceSession.create('/listen/ears_encoder.onnx');dec=await ort.InferenceSession.create('/listen/ears_decoder.onnx')};
async function hear(audio){let peak=0;for(const v of audio)peak=Math.max(peak,Math.abs(v));
 // trim the silence around the words: short commands like "stop" are missed otherwise
 const lim=Math.max(.003,peak*.015);let i0=0,i1=audio.length-1;while(i0<i1&&Math.abs(audio[i0])<lim)i0++;while(i1>i0&&Math.abs(audio[i1])<lim)i1--;audio=audio.slice(Math.max(0,i0-800),Math.min(audio.length,i1+3200));if(audio.length<4000)return'';if(peak>.001&&peak<.5){const g=.5/peak;audio=audio.map(v=>v*g)}
 const h=(await enc.run({input_values:new ort.Tensor('float32',audio,[1,audio.length])})).last_hidden_state;let past={};for(let i=0;i<N;i++)for(const a of['decoder','encoder'])for(const b of['key','value'])past[`past_key_values.${i}.${a}.${b}`]=new ort.Tensor('float32',new Float32Array(0),[0,H,1,D]);
 const out=[];let last=1;const max=Math.max(8,Math.trunc(audio.length/16000*7));for(let i=0;i<max;i++){const r=await dec.run({input_ids:new ort.Tensor('int64',BigInt64Array.from([BigInt(last)]),[1,1]),encoder_hidden_states:h,use_cache_branch:new ort.Tensor('bool',[i>0]),...past});
  const L=r.logits.data,off=L.length-r.logits.dims[2];let m=off;for(let k=off+1;k<L.length;k++)if(L[k]>L[m])m=k;last=m-off;if(last===2)break;out.push(last);
  for(const k in past){const n=k.replace('past_key_values','present');if(i===0||k.includes('decoder.'))past[k]=r[n]}}
 return tok.decode(out.filter(t=>t<32000),false,false).trim()}
const ready=load().then(()=>hear(new Float32Array(16000))).then(()=>postMessage({ready:true})).catch(e=>postMessage({error:String(e&&e.message||e)}));
onmessage=async e=>{await ready;const t=performance.now();try{postMessage({id:e.data.id,text:await hear(e.data.audio),ms:performance.now()-t})}catch(x){postMessage({id:e.data.id,text:'',error:String(x&&x.message||x)})}};
