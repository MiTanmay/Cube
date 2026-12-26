// Turns a spoken sentence into a part and its sizes. Everything is in millimetres.
(function(root){
const ONES={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
function numbers(t){let w=t.toLowerCase().replace(/\b(?:(?:in|on|with|using|inside|to|into) )?(?:the )?(?:autodesk ?)?(?:fusion(?: ?(?:360|three sixty|three hundred(?: and)? sixty))?|autodesk|open ?s ?cad|solid ?works|free ?cad)\b/g,' ').replace(/[×✕]/g,' by ').replace(/(\d)\s*[x*]\s*(?=\d)/g,'$1 by ').replace(/(\d),(\d{3})\b/g,'$1$2').replace(/[ø⌀]/g,' diameter ').replace(/(\d)([a-z])/g,'$1 $2').replace(/\bm(\d)/g,'m $1').replace(/\bnema ?(?:17|seventeen)\b/g,'nema').replace(/[^a-z0-9. ]/g,' ').replace(/\.(?!\d)/g,' ').split(/\s+/).filter(Boolean),o=[];
 for(let i=0;i<w.length;i++){const isN=x=>x in ONES;if(!isN(w[i])&&!(w[i]==='a'&&w[i+1]==='hundred')){if(w[i]==='half'&&/^(?:a|an|inch|mm|centi|milli)/.test(w[i+1]||'')){o.push('0.5');if(/^an?$/.test(w[i+1]))i++;continue}o.push(w[i]);continue}
  let v=w[i]==='a'?1:ONES[w[i]],j=i+1;if(v>=20&&v%10===0&&isN(w[j])&&ONES[w[j]]<10&&ONES[w[j]]>0)v+=ONES[w[j++]];if(w[j]==='hundred'){v*=100;j++;if(w[j]==='and'&&isN(w[j+1]))j++;if(isN(w[j])){let r=ONES[w[j++]];if(r>=20&&isN(w[j])&&ONES[w[j]]<10)r+=ONES[w[j++]];v+=r}}
  if(w[j]==='point'&&(isN(w[j+1])||/^\d$/.test(w[j+1]||''))){let s='';j++;while(isN(w[j])&&ONES[w[j]]<10||/^\d$/.test(w[j]||''))s+=isN(w[j])?ONES[w[j++]]:w[j++];v=+(v+'.'+s)}
  else if(w[j]==='and'&&w[j+1]==='a'&&w[j+2]==='half'){v+=.5;j+=3}o.push(String(v));i=j-1}
 let s=' '+o.join(' ')+' ';s=s.replace(/ m m /g,' mm ').replace(/ c m /g,' cm ');
 // units become millimetres
 const U=[[/ (\d+(?:\.\d+)?) (?:millimet(?:er|re)s?|mm|mils?|millis?)(?= )/g,1],[/ (\d+(?:\.\d+)?) (?:centimet(?:er|re)s?|cms?)(?= )/g,10],[/ (\d+(?:\.\d+)?) (?:inch(?:es)?)(?= )/g,25.4],[/ (\d+(?:\.\d+)?) (?:met(?:er|re)s?)(?= )/g,1000]];
 // "10 by 6 by 1 centimetres": the unit belongs to all of them
 s=s.replace(/ ((?:\d+(?:\.\d+)? by )+)(\d+(?:\.\d+)?) (centimet(?:er|re)s?|cms?|inch(?:es)?|met(?:er|re)s?)(?= )/g,(m,a,b,u)=>' '+a.replace(/(\d+(?:\.\d+)?) by /g,`$1 ${u} by `)+b+' '+u);
 for(const[r,k]of U)for(let n=0;n<2;n++)s=s.replace(r,(m,a)=>' '+ +(a*k).toFixed(3));
 return s.replace(/\s+/g,' ').trim()}
const N='(\\d+(?:\\.\\d+)?)';
const LAB={d:'(?:outer |outside |external )?(?:diameter|dia|od|thick bore)',id:'(?:inner diameter|inside diameter|internal diameter|inner dia|id|bore|hole)',r:'radius',h:'(?:height|high|tall)',t:'(?:thickness|thick|wall|walls)',l:'(?:length|long|depth|deep)',w:'(?:width|wide)',z:'(?:teeth|tooth|teeths)',m:'(?:module|modulus)',f:'(?:face width|face)'};
function get(s,k){const L=LAB[k],a=s.match(new RegExp(`\\b${L}(?: (?:of|is|to|equal to|equals|as|at))? ${N}`)),b=s.match(new RegExp(`\\b${N} ${L}\\b`));if(a&&b){const same=a.index>b.index&&a.index<b.index+b[0].length;if(!same)return+(a.index<b.index?a[1]:b[1]);const after=s.slice(a.index+a[0].length),next=Object.values(LAB).some(x=>new RegExp(`^ ${x}\\b`).test(after));return+(next&&!new RegExp(`by ${b[1].replace('.','\\.')} ${L}\\b`).test(s)?b[1]:a[1])}return a?+a[1]:b?+b[1]:undefined}
const PARTS={
 plate:{re:/\b(?:plate|sheet|slab|panel)\b/,def:{l:100,w:60,h:10},name:'Plate',by:['l','w','h'],h:['t','h']},
 cube:{re:/\bcube\b/,def:{l:50,w:50,h:50},name:'Cube',by:['l','w','h'],h:['h','t']},
 box:{re:/\b(?:box|block|cuboid|brick|bar|rectangle|prism)\b/,def:{l:80,w:50,h:40},name:'Block',by:['l','w','h'],h:['h','t']},
 enclosure:{re:/\b(?:enclosure|case|housing|tray|container|open box|hollow box)\b/,def:{l:100,w:70,h:35,t:2.5},name:'Enclosure',by:['l','w','h'],h:['h']},
 stepped:{re:/\bstepped (?:shaft|rod|pin)\b/,def:{d:30,l:40,d2:20,l2:50},name:'Stepped shaft'},
 shaft:{re:/\b(?:shaft|rod|axle|pin|dowel|roller)\b/,def:{d:20,h:100},name:'Shaft',by:['d','h'],h:['l','h']},
 cylinder:{re:/\b(?:cylinder|disc|disk|puck|round bar)\b/,def:{d:50,h:40},name:'Cylinder',by:['d','h'],h:['h','l','t']},
 washer:{re:/\bwasher\b/,def:{d:24,id:13,h:2.5},name:'Washer',by:['d','id','h'],h:['t','h']},
 tube:{re:/\b(?:tube|pipe|ring|bush|bushing|sleeve|spacer|collar|hollow cylinder)\b/,def:{d:40,id:30,h:50},name:'Tube',by:['d','id','h'],h:['l','h']},
 cone:{re:/\bcone\b/,def:{d:50,d2:0,h:60},name:'Cone',by:['d','h'],h:['h']},
 sphere:{re:/\b(?:sphere|ball)\b/,def:{d:50},name:'Sphere',by:['d']},
 gear:{re:/\b(?:spur gears?|gears?|gear wheel|cog|pinion)\b/,def:{m:2,z:24,h:12,id:10},name:'Spur gear',h:['f','t','h','w']},
 pulley:{re:/\bpulley\b/,def:{d:60,h:18,id:10},name:'V-belt pulley',by:['d','h'],h:['w','t','h']},
 flange:{re:/\bflange\b/,def:{d:120,h:14,id:40,n:6,b:11},name:'Flange',by:['d','h'],h:['t','h']},
 bracket:{re:/\b(?:bracket|angle|l shape|l section)\b/,def:{l:60,h:60,w:40,t:6,b:6.5},name:'L bracket',by:['l','h','w'],h:['h']},
 channel:{re:/\b(?:channel|u shape|u section)\b/,def:{l:120,w:40,h:30,t:4},name:'U channel',by:['l','w','h'],h:['h']},
 beam:{re:/\b(?:i beam|h beam|beam|girder)\b/,def:{l:200,w:50,h:100,t:6},name:'I-beam',by:['l','w','h'],h:['h']},
 mount:{re:/\b(?:motor mount|motor plate|motor bracket|nema|stepper mount)\b/,def:{l:60,w:60,h:6},name:'NEMA 17 motor mount',by:['l','w','h'],h:['t','h']},
 link:{re:/\b(?:link|robot arm|robotic arm|lever|connecting plate|arm segment)\b/,def:{l:150,w:40,h:10,id:12},name:'Robot arm link',by:['l','w','h'],h:['t','h']},
 table:{re:/\b(?:table|desk|stool|bench)\b/,def:{l:120,w:70,h:60,t:5,d:6},name:'Table',by:['l','w','h'],h:['h']},
 bolt:{re:/\b(?:bolt|screw)\b/,def:{M:8,l:40},name:'Hex bolt'},
 nut:{re:/\bnut\b/,def:{M:8},name:'Hex nut'},
 polygon:{re:/\b(?:hexagon|hexagonal|octagon|octagonal|pentagon|triangle|triangular)\b/,def:{d:50,h:20,n:6},name:'Polygon prism',by:['d','h'],h:['h','t']}
};
const ORDER=['mount','stepped','enclosure','table','beam','washer','bolt','nut','flange','pulley','gear','bracket','channel','link','polygon','tube','cone','sphere','cylinder','shaft','plate','cube','box'];
const ASK=/\b(?:build|make|create|model|design|draw|generate|give me|i need|i want|show me|construct|sketch|do)\b/,CAD=/\b(?:cad|3 d|3d|three d|solid|part|model)\b/;
const say=v=>String(+(+v).toFixed(2));
function features(s,p,sp){const f=[];let m;
 // holes: "with four 6 mm holes", "4 holes of 6", "a 10 mm hole in the centre"
 const re=/(?:\b(\d+|a|an|one|some) )?(?:holes?|bolt holes?|mounting holes?)\b/;
 if(/\b(?:holes?)\b/.test(s)&&!['flange','mount','link','bracket'].includes(p)){let n,d;
  if((m=s.match(new RegExp(`\\b(\\d+) (?:m )?${N}(?: diameter| dia)?(?: (?:corner|mounting|bolt|through|round))* holes?`)))){n=+m[1];d=+m[2]}
  else if((m=s.match(new RegExp(`\\b(\\d+)(?: (?:corner|mounting|bolt|through|round|more))* holes(?: (?:of|with|at|each|that are|a|diameter|dia|size|in|the|corners?))* ${N}`)))){n=+m[1];d=+m[2]}
  else if((m=s.match(new RegExp(`${N}(?: diameter| dia)?(?: (?:centre|center|central|through|round))* hole\\b`)))){n=1;d=+m[1]}
  else if((m=s.match(new RegExp(`\\bhole(?: (?:of|with|a|diameter|dia|in|the|centre|center|middle|size))* ${N}`)))){n=1;d=+m[1]}
  else if((m=s.match(/\b(\d+)(?: (?:corner|mounting|bolt|through))* holes/)))n=+m[1];else if(/\bholes\b/.test(s))n=4;else n=1;
  f.push({k:'hole',n:Math.min(60,n),d:d||(n>1?6:10),at:n===1?'center':/\b(?:circle|round|bolt circle|pcd)\b/.test(s)?'circle':''})}
 if((m=s.match(new RegExp(`\\b(?:fillet(?:s|ed)?|round(?:ed)?(?: the)?(?: (?:edges?|corners?|off))*|rounded (?:edges?|corners?))(?: (?:of|with|by|to|at|radius|a|edges?|corners?))* ${N}`))||s.match(new RegExp(`${N}(?: radius)? (?:fillets?|rounded|rounding|round)\\b`))))f.push({k:'fillet',r:+m[1]});
 else if(/\bfillet|\bround(?:ed)?(?: the| all| off)*(?: the)? (?:edges?|corners?)|\bsmooth the edges\b/.test(s))f.push({k:'fillet',r:2});
 if((m=s.match(new RegExp(`\\bchamfer(?:s|ed)?(?: (?:of|with|by|to|at|the|edges?|a))* ${N}`))||s.match(new RegExp(`${N} chamfer`))))f.push({k:'chamfer',r:+m[1]});else if(/\bchamfer/.test(s))f.push({k:'chamfer',r:1});
 if(/\b(?:hollow (?:it|this)?|hollow out|shell (?:it|this)|shelled)\b/.test(s)&&sp!=='tube'&&sp!=='enclosure')f.push({k:'shell',t:get(s,'t')||+(s.match(new RegExp(N))||[0,2])[1]});
 return f}
const WHERE=[[/\b(?:back|rear|far) left|left (?:back|rear)/,[-1,1]],[/\b(?:back|rear|far) right|right (?:back|rear)/,[1,1]],[/\bfront left|left front/,[-1,-1]],[/\bfront right|right front/,[1,-1]],[/\bleft\b/,[-1,0]],[/\bright\b/,[1,0]],[/\bfront\b/,[0,-1]],[/\b(?:back|rear)\b/,[0,1]]];
function extra(s){let m;const at=(WHERE.find(([r])=>r.test(s))||[0,[0,0]])[1];
 if(/\b(?:add|put|attach|stick|place|join|give)\b/.test(s)&&/\blegs?\b/.test(s)){const d=get(s,'d')||((m=s.match(new RegExp(`${N} (?:thick|wide)`)))&&+m[1])||8,h=get(s,'l')||get(s,'h')||40;return{k:'legs',d,h}}
 if(/\b(?:add|put|attach|stick|place|join)\b/.test(s)&&(m=s.match(/\b(cylinder|boss|post|peg|rod|pin|tube|box|block|cube|rib|wall)\b/))){const round=/cyl|boss|post|peg|rod|pin|tube/.test(m[1]),b=s.match(new RegExp(`${N} by ${N}(?: by ${N})?`)),n1=s.match(new RegExp(N));
  if(round){const d=get(s,'d')||(get(s,'r')||0)*2||(b?+b[1]:n1?+n1[1]:20);return{k:'add',s:'cyl',d,h:get(s,'h')||get(s,'l')||(b?+b[2]:0)||20,at}}
  const l=b?+b[1]:n1?+n1[1]:20,w=b?+b[2]:l;return{k:'add',s:'box',l,w,h:get(s,'h')||(b&&b[3]?+b[3]:m[1]==='cube'?l:0)||20,at}}
 if(/\b(?:cut|add|make|mill|put|carve)\b/.test(s)&&/\b(?:slot|pocket|groove|recess|square hole|rectangular hole|window|cutout)\b/.test(s)){const b=s.match(new RegExp(`${N} by ${N}(?: by ${N})?`)),n1=s.match(new RegExp(N)),l=b?+b[1]:n1?+n1[1]:20,w=b?+b[2]:/slot|groove/.test(s)?Math.max(2,+(l/4).toFixed(1)):l;return{k:'slot',l,w,h:(m=s.match(new RegExp(`${N} (?:deep|depth)`))||s.match(new RegExp(`depth(?: of)? ${N}`)))?+m[1]:b&&b[3]?+b[3]:0,at}}
 return null}
const strip=s=>s.replace(new RegExp(`\\b(?:with|and|add|plus)? ?(?:a )?\\d* ?(?:m )?${N}?(?: diameter| dia)?(?: (?:corner|mounting|bolt|through|round|centre|center|central))* holes?(?: (?:of|with|at|in|the|a|diameter|dia|each|centre|center|middle|corners?))*(?: ${N})?`,'g'),' ').replace(new RegExp(`\\b(?:fillets?|round(?:ed)?(?: the)?(?: edges?| corners?)*|chamfers?)(?: (?:of|with|by|to))* ${N}`,'g'),' ').replace(new RegExp(`${N} (?:fillets?|chamfers?)`,'g'),' ').replace(/\s+/g,' ');
function parse(raw){const s=numbers(raw);const part=ORDER.find(k=>PARTS[k].re.test(s));if(!part||!(ASK.test(s)||CAD.test(s)))return null;
 if(/\b(?:what|why|how|who|explain|joke|story|code|program|game|website|song|open|close|play)\b/.test(s)&&!CAD.test(s))return null;
 if(['bar','case','ring','rod','ball','angle','pin','nut','table','desk','bench','stool','link','block','panel','sheet','arm','box','container'].some(w=>new RegExp(`\\b${w}\\b`).test(s))&&!CAD.test(s)&&!/\d/.test(s)&&!/\b(?:build|make|create|design|draw|construct|generate)\b/.test(s))return null;
 const P=PARTS[part],p={...P.def},f=features(s,part,part),own=['flange','link','bracket','washer','tube','gear','pulley'].includes(part),q=own?s:strip(s),given=new Set;let m;
 const set=(k,v)=>{if(v!==undefined&&isFinite(v)&&v>0){p[k]=v;given.add(k)}};
 if((m=q.match(new RegExp(`${N} by ${N}(?: by ${N})?`)))&&P.by)P.by.forEach((k,i)=>m[i+1]&&set(k,+m[i+1]));
 if(part==='bolt'||part==='nut'||part==='washer'){if((m=s.match(/\bm (\d+(?:\.\d+)?)/))){const M=+m[1];if(part==='washer'){set('id',+(M*1.08).toFixed(1));set('d',M*2);set('h',+Math.max(.8,M*.2).toFixed(1))}else set('M',M)}if((m=s.match(/\bm \d+(?:\.\d+)? by (\d+)/)))set('l',+m[1])}
 if('d'in P.def&&part!=='polygon'||part==='polygon'){const d=get(s.replace(/(?:inner|inside|internal) (?:diameter|dia)(?: of)? \d+(?:\.\d+)?|\d+(?:\.\d+)? (?:inner|inside|internal) (?:diameter|dia)/g,' '),'d'),r=get(s,'r');set('d',d);if(r&&!f.some(x=>x.k==='fillet'))set('d',r*2)}
 if('id'in P.def)set('id',get(s,'id'));
 if(part==='gear'){set('z',get(s,'z'));set('m',get(s,'m'))}
 if(part==='flange'){if((m=s.match(/\b(\d+)(?: (?:bolt|mounting|\d+(?:\.\d+)?))* holes/)))set('n',+m[1]);if((m=s.match(new RegExp(`\\b\\d+ ${N} (?:bolt |mounting )?holes`))))set('b',+m[1]);const c=s.match(new RegExp(`${N} (?:centre|center|central|middle) hole`));if(c)set('id',+c[1])}
 if(part==='polygon'){p.n=/oct/.test(s)?8:/pent/.test(s)?5:/tri/.test(s)?3:6}
 if(P.h)for(const k of P.h){const v=get(q,k);if(v&&!(k in P.def&&k!=='h'&&k!=='w')){if(!given.has('h')||v!==p.h)set('h',v);break}}
 for(const k of['l','w','t'])if(k in P.def&&!given.has(k))set(k,get(q,k));if('h'in P.def&&!given.has('h'))set('h',get(q,'h'));
 // one lone size: "a 40 millimetre cube", "a sphere of 30"
 if(!given.size&&(m=q.match(new RegExp(N)))&&+m[1]>0){if(part==='cube'){p.l=p.w=p.h=+m[1]}else if('d'in P.def)p.d=+m[1];else if('l'in P.def&&part!=='bolt')p.l=+m[1]}
 if(part==='cube'&&given.size===1){const v=p[[...given][0]];p.l=p.w=p.h=v}
 if(part==='tube'){if(given.has('d')&&!given.has('id'))p.id=+(p.d*.75).toFixed(2);if(given.has('id')&&!given.has('d'))p.d=+(p.id*1.33).toFixed(2)}if(part==='tube'&&!given.has('id')&&p.id>=p.d)p.id=+(p.d*.75).toFixed(2);if(part==='flange'&&given.has('d')){if(!given.has('id'))p.id=+(p.d/3).toFixed(1);if(!given.has('b'))p.b=+(p.d*.09).toFixed(1)}if(part==='link'&&!given.has('id'))p.id=+(p.w*.3).toFixed(1);if(part==='pulley'&&!given.has('id')&&p.id>p.d/3)p.id=+(p.d/5).toFixed(1);
 return{part,p,f:f.concat(/\b(?:hollow|shelled)\b/.test(s)&&!f.some(x=>x.k==='shell')&&['cube','box','cylinder'].includes(part)?[{k:'shell',t:get(s,'t')||2}]:[]),mat:material(s)||'aluminium',err:check({part,p})}}
const MAT={aluminium:2.7,steel:7.85,brass:8.5,copper:8.96,titanium:4.43,plastic:1.24};
function material(s){return/\balumin/.test(s)?'aluminium':/\bsteel|\biron\b/.test(s)?'steel':/\bbrass\b/.test(s)?'brass':/\bcopper\b/.test(s)?'copper':/\btitanium\b/.test(s)?'titanium':/\b(?:plastic|pla|abs|petg|nylon)\b/.test(s)?'plastic':''}
function check({part,p}){for(const k in p)if(!(p[k]>=0)||p[k]>5000)return'That size is out of range. I can go up to five metres.';if(p.id&&p.d&&p.id>=p.d&&part!=='gear')return'The hole is bigger than the part. Give me the sizes again.';if(part==='gear'){if(p.z<6||p.z>200)return'A gear needs between 6 and 200 teeth.';if(p.id>=p.m*(p.z-2.5)-2)return'The bore is too big for that gear.'}if(p.t&&(p.t*2>=Math.min(p.w||1e9,p.h||1e9)||p.t>=(p.l||1e9)))return'The walls are too thick for that size.';return''}
// Changes to the part on screen
const DIM=[[/\b(?:height|high|tall(?:er)?|higher|shorter)\b/,'h'],[/\b(?:long(?:er)?|length)\b/,'l'],[/\b(?:wid(?:e|er|th)|narrower)\b/,'w'],[/\b(?:thick(?:er|ness)?|thinner)\b/,'t'],[/\b(?:inner diameter|bore|inside diameter)\b/,'id'],[/\b(?:diameter|dia)\b/,'d'],[/\bteeth\b/,'z'],[/\bmodule\b/,'m']];
function real(sp,k){const P=sp.p;if(k in P&&!(k==='t'&&false))return k;if(k==='t'&&'h'in P)return'h';if(k==='l'&&'h'in P)return'h';if((k==='w'||k==='l')&&'d'in P)return'd';if(k==='h'&&'l'in P)return'l';return null}
function edit(raw,sp){const s=numbers(raw),o=JSON.parse(JSON.stringify(sp));let m,did=false;
 if(/\b(?:remove|delete|no|without)\b.*\bholes?\b/.test(s)){o.f=o.f.filter(x=>x.k!=='hole');return o}
 if(/\b(?:remove|delete|no)\b.*\b(?:fillets?|rounding|chamfers?)\b|\bsharp edges\b/.test(s)){o.f=o.f.filter(x=>x.k!=='fillet'&&x.k!=='chamfer');return o}
 if(/\b(?:scale|bigger|smaller|twice|double|triple|half)\b/.test(s)&&!DIM.some(([r])=>r.test(s))){const k=/\btwice|\bdouble/.test(s)?2:/\btriple/.test(s)?3:/\bhalf|0\.5/.test(s)?.5:(m=s.match(new RegExp(`${N}(?: (times|percent))?`)))?(m[2]==='percent'?(/smaller/.test(s)?1-m[1]/100:/bigger/.test(s)?1+m[1]/100:m[1]/100):/smaller/.test(s)?1/m[1]:+m[1]):/smaller/.test(s)?.8:1.25;for(const d in o.p)if(!['z','n'].includes(d))o.p[d]=+(o.p[d]*k).toFixed(3);o.f.forEach(x=>['d','r','t','l','w','h'].forEach(d=>x[d]&&(x[d]=+(x[d]*k).toFixed(3))));o.err=check(o);return o}
 if(/\b(?:remove|delete)\b.*\b(?:legs?|cylinder|boss|post|box|block|cube|slots?|pockets?|groove|window|cutout)\b/.test(s)){const kinds=/slot|pocket|groove|window|cutout/.test(s)?['slot']:/leg/.test(s)?['legs']:['add'];o.f=o.f.filter(x=>!kinds.includes(x.k));return o}
 const ex=extra(s);if(ex){if(ex.k==='legs')o.f=o.f.filter(x=>x.k!=='legs');o.f.push(ex);return o}
 const add=/\b(?:add|drill|put|cut|make|give|fillet|round|chamfer|hollow|shell)\b/.test(s)?features(s,o.part==='flange'?'x':'x',o.part):[];if(add.length){for(const a of add){if(a.k!=='hole')o.f=o.f.filter(x=>x.k!==a.k&&!(a.k==='fillet'&&x.k==='chamfer')&&!(a.k==='chamfer'&&x.k==='fillet'));else o.f=o.f.filter(x=>!(x.k==='hole'&&(x.n===1)===(a.n===1)));o.f.push(a)}return o}
 const mat=material(s);if(mat&&/\b(?:make|change|use|set|in|of|material)\b/.test(s)&&!/\d/.test(s)){o.mat=mat;o.onlyMat=true;return o}
 const hits=DIM.filter(([r])=>r.test(s));for(let[r,k0]of hits.slice(0,hits.length>1&&k0dup(hits)?1:3)){if(/\bshorter\b/.test(s)&&k0==='h'&&['plate','link','channel','beam','bolt','mount'].includes(o.part))k0='l';const k=real(o,k0);if(!k)continue;const at=s.search(r),near=[...s.matchAll(new RegExp(N,'g'))].sort((a,b)=>Math.abs(a.index-at)-Math.abs(b.index-at))[0],less=/\b(?:shorter|narrower|thinner|less|smaller|reduce|decrease)\b/.test(s),more=/\b(?:taller|higher|longer|wider|thicker|more|increase|extend)\b/.test(s);
  let v;if(/\bdouble|\btwice/.test(s))v=o.p[k]*2;else if(/\bhal(?:f|ve)/.test(s))v=o.p[k]/2;else if(!near){if(less)v=o.p[k]*.8;else if(more)v=o.p[k]*1.25;else continue}else{const n=+near[1];v=(less||more)&&!new RegExp(`\\bto ${N}`).test(s)?o.p[k]+(less?-n:n):n}
  if(!(v>0))return{...o,err:'That would leave nothing.'};o.p[k]=+v.toFixed(3);if(o.part==='cube'&&/\b(?:cube|sides?)\b/.test(s))o.p.l=o.p.w=o.p.h=o.p[k];did=true}
 if(!did)return null;if(o.part==='cube'&&new Set([o.p.l,o.p.w,o.p.h]).size>1)o.part='box';o.err=check(o);return o}
const k0dup=()=>false;
const UNIT=' millimetres';
function title(sp){const p=sp.p;return sp.part==='bolt'?`M${say(p.M)} hex bolt`:sp.part==='nut'?`M${say(p.M)} hex nut`:sp.part==='polygon'?`${{3:'Triangular',5:'Pentagonal',6:'Hexagonal',8:'Octagonal'}[p.n]||''} prism`:PARTS[sp.part].name}
const LBL={l:'Length',w:'Width',h:'Height',d:'Diameter',d2:'Second diameter',l2:'Second length',id:'Bore',t:'Wall',z:'Teeth',m:'Module',n:'Bolt holes',b:'Hole size',M:'Thread size'};
function table(sp){const p=sp.p,o=[];const H={plate:'Thickness',washer:'Thickness',shaft:'Length',tube:'Length',gear:'Face width',flange:'Thickness',mount:'Thickness',link:'Thickness',pulley:'Width'}[sp.part];
 for(const k in p){if(sp.part==='polygon'&&k==='n'){o.push(['Sides',say(p[k])]);continue}if(sp.part==='cone'&&k==='d2'&&!p[k])continue;o.push([k==='h'&&H?H:k==='t'&&(sp.part==='bracket'||sp.part==='table')?(sp.part==='table'?'Top thickness':'Thickness'):sp.part==='table'&&k==='d'?'Leg size':LBL[k],say(p[k])+(['z','n'].includes(k)?'':' mm')])}
 for(const f of sp.f)o.push(f.k==='hole'?[f.n===1?'Centre hole':'Holes',(f.n>1?f.n+' × ':'')+say(f.d)+' mm']:f.k==='legs'?['Legs, four',`${say(f.d)} × ${say(f.h)} mm`]:f.k==='add'?[f.s==='cyl'?'Added cylinder':'Added block',f.s==='cyl'?`${say(f.d)} × ${say(f.h)} mm`:`${say(f.l)} × ${say(f.w)} × ${say(f.h)} mm`]:f.k==='slot'?['Cut-out',`${say(f.l)} × ${say(f.w)}${f.h?' × '+say(f.h):''} mm`]:f.k==='shell'?['Hollow, wall',say(f.t)+' mm']:[f.k==='fillet'?'Rounded edges':'Chamfer',say(f.r)+' mm']);return o}
function spoken(sp){const p=sp.p,b=sp.part;let s=title(sp).replace(/^M(\d)/,'M $1');
 s+=b==='gear'?`, ${p.z} teeth, module ${say(p.m)}`:b==='bolt'?`, ${say(p.l)} long`:b==='nut'?'':'d'in p&&b!=='table'?`, ${say(p.d)} across${p.h?` and ${say(p.h)} ${['shaft','tube'].includes(b)?'long':['washer','flange'].includes(b)?'thick':'high'}`:''}`:`, ${say(p.l)} by ${say(p.w)} by ${say(p.h)}`;
 const h=sp.f.find(x=>x.k==='hole');if(h)s+=h.n===1?`, with a ${say(h.d)} millimetre hole`:`, with ${h.n} holes of ${say(h.d)}`;return s+'.'}
root.CubeCad={parse,edit,numbers,table,title,spoken,material,MAT,PARTS};
if(typeof module!=='undefined')module.exports=root.CubeCad;
})(typeof window==='undefined'?globalThis:window);
