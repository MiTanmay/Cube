// Second hearing: when a short sentence is not a command but sounds almost exactly like one, take the command.
// "High numbers" is "hide numbers", "Close our door" is "close Arduino". It compares sounds, not letters, and remembers what you really meant.
window.Mend = (() => {
const FIX = `delete it|delete|delete that|select all|hide numbers|show numbers|remove numbers|remove the numbers|hide the numbers|minimize window|minimize this window|minimize this tab|minimize this|maximize window|maximize this|close window|close the window|close this window|close the tab|close this tab|full screen|exit full screen|click don't save|click save|click on save|click on file|click on cancel|click file|click cancel|click ok|click yes|click no|click later|click not now|click close|click add|click sign in|click next|click back|new sketch|open new sketch|verify|verify the code|upload|upload the code|compile|open serial monitor|serial monitor|go back|go to desktop|scroll down|scroll up|scroll to the top|scroll to the bottom|pause|pause the video|pause the music|resume|resume the video|resume the music|play the music|next song|previous song|skip this song|mute|unmute|volume up|volume down|full volume|half volume|turn up the volume|turn down the volume|increase the volume|decrease the volume|a bit louder|louder|quieter|shift to the left|shift to the right|shift to the center|shift to the corner|shift to the top|shift to the bottom|shift to the bottom left|shift to the bottom right|shift to the top left|shift to the top right|minimize yourself|come back|send it|read it|make it shorter|undo|redo|copy|paste|cut|save|save it|backspace|press enter|enter|escape|new tab|take a screenshot|screenshot|open screenshot folder|open downloads|open documents|open file explorer|open settings|start recording|stop recording|record the screen|read the screen|what is on my screen|stop|stop talking|close yourself|shut down|shut down the laptop|restart the laptop|lock the laptop|double click|right click|click|close everything|switch window|refresh|what does this code do|explain this code|explain this error|fix this error|what can you do|show me the code|run it|show commands`.split('|');
const APPS = 'Arduino|Chrome|Claude|WhatsApp|Spotify|YouTube|Notepad|calculator|file explorer|settings|VS Code|Fusion|ChatGPT|Gmail|Word|Excel|PowerPoint|Paint|camera|Edge'.split('|');
const VERBS = ['open', 'close', 'minimize', 'maximize', 'switch to'];
const RULES = [[/^kn/, 'N'], [/^wr/, 'R'], [/^wh/, 'W'], [/tion/, 'SN'], [/sion/, 'SN'], [/ght/, 'T'], [/gh/, ''], [/ph/, 'F'], [/tch/, 'C'], [/ch/, 'C'], [/sh/, 'S'], [/th/, 'T'], [/ck/, 'K'], [/dge/, 'J'], [/qu/, 'KW'], [/x/, 'KS'], [/c(?=[eiy])/, 'S'], [/c/, 'K'], [/q/, 'K'], [/g/, 'G'], [/j/, 'J'], [/^y/, 'Y'], [/(?:ee|ea|ie|ei|ey|ay|ai|igh|y|i|e)/, 'i'], [/(?:oo|ou|ow|oa|au|aw|o|u)/, 'u'], [/a/, 'a'], [/([bdfhklmnprstvwz])/, null]];
const WORDS = { chrome: 'KRuM', claude: 'KLuD', chatgpt: 'CaTGiPiTi', arduino: 'aRDuinu', numbers: 'NaMBRS', number: 'NaMBR', cube: 'KYuB', file: 'FaiL', undo: 'aNDu', the: 'Da', youtube: 'YuTuB', enter: 'iNTR', window: 'WiNDu', windows: 'WiNDuS', hide: 'HaiD', high: 'Hai', tab: 'TaB', all: 'uL', code: 'KuD', cord: 'KuRD', control: 'KNTRuL', ctrl: 'KNTRuL', our: 'aR', centre: 'SiNTR', center: 'SiNTR' };
const memo = new Map();
function sound(w) {
  if (WORDS[w]) return WORDS[w]; if (memo.has(w)) return memo.get(w); let s = w.length > 3 ? w.replace(/([^aeiou])e$/, '$1').replace(/([^aeiou])es$/, '$1s') : w, o = '';
  while (s) { let hit = false; for (const [r, v] of RULES) { const m = s.match(r); if (m && m.index === 0) { o += v === null ? m[0].toUpperCase() : v; s = s.slice(m[0].length); hit = true; break; } } if (!hit) s = s.slice(1); }
  o = o.replace(/(.)\1+/g, '$1'); memo.set(w, o); if (memo.size > 5000) memo.clear(); return o;
}
const norm = t => t.toLowerCase().replace(/[’']/g, '').replace(/minimise/g, 'minimize').replace(/maximise/g, 'maximize').replace(/centre/g, 'center').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const say = t => norm(t).split(' ').map(sound).join('');
const V = 'aiu', PAIR = { PB: .3, TD: .25, KG: .3, FV: .2, SZ: .1, WV: .2, SJ: .45, CJ: .3, SC: .4, LR: .45, MN: .4, BV: .4, FP: .5, TK: .55, TP: .6, DG: .6, DB: .5, GB: .55, KP: .6, DL: .5, DR: .5, TS: .6, FS: .6, HF: .6, NL: .5, DN: .55, CT: .5, JG: .5, KC: .5, DJ: .45, BM: .6, YH: .6 };
const sub = (a, b) => { if (a === b) return 0; const va = V.includes(a), vb = V.includes(b); if (va && vb) return .3; if (va || vb) return 1.1; return PAIR[a + b] || PAIR[b + a] || .9; };
const gap = c => V.includes(c) ? .4 : c === 'R' || c === 'H' ? .4 : .75;
function far(a, b) { // how different two sounds are, 0 = the same
  let p = [0]; for (let j = 1; j <= b.length; j++) p[j] = p[j - 1] + gap(b[j - 1]);
  for (let i = 1; i <= a.length; i++) { const c = [p[0] + gap(a[i - 1])]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + gap(a[i - 1]), c[j - 1] + gap(b[j - 1]), p[j - 1] + sub(a[i - 1], b[j - 1])); p = c; }
  return p[b.length] / (Math.max(a.length, b.length) * .6 + .6);
}
let list = [], known = new Set(), apps = [];
const rare = new Set();
const OK = `google|gmail|solidworks|openscad|autodesk|downloads|my downloads folder|downloads folder|bluetooth settings|wifi settings|desktop|show desktop|lock my laptop|all apps|the computer|shift to corner|shift to left|shift to right|shift to bottom|shift to top|shift left|shift right`.split('|');
function build(more = []) { rare.clear(); apps = [...new Set([...APPS, ...more.filter(a => a.length > 2 && a.length < 26)].map(a => a.trim()))]; apps.slice(APPS.length).forEach(a => rare.add('open ' + a)); const all = [...FIX, ...APPS.flatMap(a => VERBS.map(v => v + ' ' + a)), ...apps.slice(APPS.length, 90).map(a => 'open ' + a)]; list = all.map(t => ({ t, n: norm(t), s: say(t), odd: /^switch to|Gmail|Edge|Word|VS Code|Fusion|PowerPoint|camera|calculator|^run it|^new tab|^cut$|^refresh|^switch window|^enter$|^redo/.test(t) || rare.has(t) ? .05 : 0 })); known = new Set(list.map(x => x.n)); for (const w of OK) { known.add(w); known.add('open ' + w); known.add('close ' + w); } }
build();
const learned = new Map(); // what he heard -> what you meant
const ASK = /^(?:what|why|who|when|where|how|which|is|are|do|does|did|can|could|would|should|will|tell|explain|i |im |my |your |you |he |she |they |we |it |there |this |thank|please tell|hello|yes|yeah|no|okay|ok|sorry|write|type|search|play |make |find |set |remind|draft|reply|because|but |and |if )/;
// loose: he just said "once more?", so the same command is being repeated
function find(t, loose = false) {
  const n = norm(t); if (!n || known.has(n)) return null; const l = learned.get(n); if (l) return { t: l, d: 0, learned: true };
  const words = n.split(' '); if (words.length > 6 || /\d|\b(?:ctrl|control|alt|key)\b/.test(n)) return null; const s = say(n); if (s.length < 2) return null;
  let a = null, b = null; for (const x of list) { const d = far(s, x.s) + x.odd; if (!a || d < a.d) { if (a && a.n !== x.n) b = a; a = { ...x, d }; } else if (!b || d < b.d) b = { ...x, d }; }
  const verb = /^(?:open|close|closed|minimi[sz]e|maximi[sz]e|switch|click|press|scroll|shift|show|hide|high|select|delete|pause|resume|start|stop|remove|upload|verify)\b/.test(n), question = ASK.test(n + ' ');
  let room = words.length === 1 ? .3 : .34; if (verb) room += .08; if (loose) room += .1; if (question) room = .16; if (a.s.length < 6) room = Math.min(room, loose ? .3 : .2);
  if (a.d > room) return null; const core = x => x.n.replace(/\b(?:on|the|this|it|that|a)\b/g, '').replace(/ +/g, ' ').trim(); if (/^click/.test(n)) room = Math.min(room, .2);
  if (a.d > room) return null; if (b && b.d - a.d < .03 && core(b) !== core(a) && !loose) return null; return { t: a.t, d: a.d };
}
return { find, far, say, norm, build, known: t => known.has(norm(t)), learned, apps: () => apps, list: () => list };
})();
