// Decides which app or window a spoken name means, then asks hands.ps1 to act on it.
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
module.exports = (log, open, online = { about: () => ({ online: false, key: false }), on() {}, setup() {} }) => {
  const tell = new Set(), say = e => { for (const f of tell) f(e); }; // news for the page: hotkey, music, window size
  let api = null;
  let mini = false, left = false, busy = 0, player = null, quietUntil = 0;
  let kid = null, ready = null, n = 0, apps = [], appsAt = 0, down = 0;
  const wait = new Map();
  function start() {
    if (ready) return ready;
    if (process.platform !== 'win32' && !module.exports.fake || down > 3) return Promise.resolve(false);
    return ready = new Promise(res => {
      try { kid = module.exports.fake ? module.exports.fake() : spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'hands.ps1')], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }); }
      catch (e) { log('ERROR hands', e.message); return res(false); }
      let buf = ''; kid.stdout.setEncoding('utf8');
      kid.stdout.on('data', d => { buf += d; const ls = buf.split('\n'); buf = ls.pop(); for (const l of ls) { let a; try { a = JSON.parse(l); } catch { continue; } if (a.event) { if (a.event === 'pcm') { const w = api && api.wake && api.wake.feed([a.a, a.b]); if (w) { log('wake word', w.name, 'by the', w.by); say({ event: 'wake', clean: w.clean }); } continue; } if (a.event === 'nokey') log('Ctrl+Alt+C is taken by another app'); else if (a.event === 'grow') big().catch(() => {}); else if (a.event === 'lost') { log('floating cube lost its pictures'); big().catch(() => {}); } else { if (a.event === 'ear') log(a.note); if (a.event === 'noear') log('cannot listen through music:', a.why); if (a.event === 'voice') log(a.part === 2 ? 'the same voice, longer,' : 'maybe a voice over the music,', a.share, a.pick || '', a.clean ? (a.clean.length * 0.75 / 32000).toFixed(1) + 's kept' : ''); say(a); } } else if (a.ready) { log('Hands ready'); res(true); } else { const f = wait.get(a.id); wait.delete(a.id); if (f) f(a); } } });
      kid.stderr.on('data', d => log('hands:', String(d).trim().slice(0, 300)));
      kid.stdin.on('error', () => {});
      const end = e => { if (e && e.message) log('ERROR hands', e.message); kid = null; ready = null; down++; res(false); for (const f of wait.values()) f({ ok: false, why: 'stopped' }); wait.clear(); };
      kid.on('error', end); kid.on('exit', () => end());
      setTimeout(() => res(false), 30000).unref();
    });
  }
  async function hand(cmd, more = {}, ms = 15000) {
    if (!await start()) return { ok: false, why: 'nohands' };
    busy++;
    return new Promise(res => { const id = ++n, done = a => { busy--; res(a); }, t = setTimeout(() => { wait.delete(id); done({ ok: false, why: 'slow' }); }, ms); wait.set(id, a => { clearTimeout(t); done(a); }); kid.stdin.write(JSON.stringify({ ...more, id, cmd }).replace(/[\u0080-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '\n'); });
  }
  const list = x => x == null ? [] : Array.isArray(x) ? x : [x];
  async function loadApps() { if (!apps.length || Date.now() - appsAt > 6e5) { const a = await hand('apps', {}, 30000); if (a.ok) { apps = list(a.apps).filter(x => x.n && x.id && !/uninstall|read ?me|release notes|license|documentation|\bhelp\b|website|manual/i.test(x.n)); appsAt = Date.now(); log(apps.length, 'apps found'); } } return apps; }

  // CUBE's own window: small in the corner while you work, full when you want him
  const self = async () => { const a = await hand('wins'); return a.ok && list(a.wins).find(w => browser.test(w.proc) && w.t.trim() === me); };
  let canFloat = true, origin = '', port = 0;
  async function small() {
    if (mini) return { ok: true }; const w = await self(); if (!w) return { ok: false };
    if (canFloat && port && origin) {
      say({ event: 'float', on: true }); const a = await hand('float', { h: w.h, port, origin, side: 260, left }, 12000);
      if (a.ok) { mini = true; log('floating'); say({ event: 'mini', on: true }); return a; }
      canFloat = false; log('floating did not work:', a.why, '- using the corner window'); say({ event: 'float', on: false }); await new Promise(r => setTimeout(r, 200));
    } const a = await hand('corner', { h: w.h, w: 300, t: 236, left }); if (a.ok) { mini = true; log('corner window', a.size); say({ event: 'mini', on: true }); } return a; }
  async function big() { const w = await self(); if (!w) return { ok: false }; const a = await hand('full', { h: w.h }); mini = false; say({ event: 'float', on: false }); say({ event: 'mini', on: false }); return a; }
  // What is playing, checked every two seconds so CUBE always knows, also when you press play yourself
  let mediaBad = 0;
  async function media() { if (busy || !kid || mediaBad > 3) return player; const a = await hand('media', {}, 9000); if (!a.ok) { if (++mediaBad > 3) log('Windows media control is not available:', a.why || ''); return player; } mediaBad = 0; const now = { playing: !!a.playing, title: String(a.title || '').slice(0, 120), artist: String(a.artist || '').slice(0, 80) }; if (Date.now() > quietUntil && JSON.stringify(now) !== JSON.stringify(player)) { player = now; log('music', now.playing ? 'playing' : 'not playing'); hand('meter', { on: now.playing }).catch(() => {}); say({ event: 'media', ...now }); } return player; }
  async function press(what) { quietUntil = 0; const a = await hand('player', { what }, 9000); if (!a.ok && !a.none) { const k = { pause: 0xB3, play: 0xB3, next: 0xB0, prev: 0xB1 }[what]; if (k && !(what === 'pause' && player && !player.playing)) { await hand('keys', { k: [k] }); a.ok = true; a.key = true; } } log('player', what, a.ok ? 'ok' : a.none ? 'nothing there' : 'no: ' + (a.why || ''), a.key ? 'by key' : ''); setTimeout(() => media().catch(() => {}), 700); return a; }

  // How well a spoken name fits a real one, 0 to 1
  const norm = s => String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), tight = s => norm(s).replace(/ /g, '');
  function lev(a, b) { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; } return p[b.length]; }
  function fit(said, real) {
    const a = norm(said), b = norm(real), x = tight(said), y = tight(real); if (!x || !y) return 0;
    if (x === y) return 1;
    const aw = a.split(' '), bw = b.split(' ');
    if (x.length > 2 && aw.every(w => bw.includes(w))) return .8 + .1 * aw.length / bw.length;
    if (x.length > 3 && y.startsWith(x)) return .8;
    if (y.length > 3 && bw.every(w => aw.includes(w))) return .75;
    const s = 1 - lev(x, y) / Math.max(x.length, y.length); if (x.length > 3 && s >= .74) return s * .95;
    return x.length > 4 && bw.some(w => w.length > 4 && 1 - lev(x, w) / Math.max(x.length, w.length) >= .8) ? .7 : 0;
  }
  const best = (said, items, names) => { let r = null, top = 0; for (const it of items) for (const nm of names(it)) { const s = fit(said, nm); if (s > top || (s === top && s && r && String(names(it)[0]).length < String(names(r)[0]).length)) { top = s; r = it; } } return top >= .7 ? { it: r, s: top } : null; };

  const REAL = { calculator: 'Calculator', explorer: 'File Explorer', taskmanager: 'Task Manager', vscode: 'Visual Studio Code', edge: 'Microsoft Edge', chrome: 'Google Chrome', powerpoint: 'PowerPoint', word: 'Word', excel: 'Excel', settings: 'Settings', camera: 'Camera', clock: 'Clock', photos: 'Photos', paint: 'Paint', notepad: 'Notepad', spotify: 'Spotify', whatsapp: 'WhatsApp', netflix: 'Netflix', instagram: 'Instagram', linkedin: 'LinkedIn', claude: 'Claude', chatgpt: 'ChatGPT', calendar: 'Calendar' };
  const FOLDER = { screenshots: 'Screenshots', screenshot: 'Screenshots', captures: 'Screenshots', photos: 'My Pictures', downloads: 'Downloads', download: 'Downloads', documents: 'Personal', document: 'Personal', desktop: 'Desktop', pictures: 'My Pictures', picture: 'My Pictures', videos: 'My Video', video: 'My Video', music: 'My Music' };
  const SITES = { flipkart: 'https://www.flipkart.com', facebook: 'https://www.facebook.com', twitter: 'https://x.com', x: 'https://x.com', reddit: 'https://www.reddit.com', pinterest: 'https://www.pinterest.com', hotstar: 'https://www.hotstar.com', 'prime video': 'https://www.primevideo.com', 'stack overflow': 'https://stackoverflow.com', drive: 'https://drive.google.com', 'google drive': 'https://drive.google.com', 'google docs': 'https://docs.google.com', canva: 'https://www.canva.com', 'arduino docs': 'https://docs.arduino.cc', gemini: 'https://gemini.google.com', perplexity: 'https://www.perplexity.ai' };
  const PAGES = ['youtube', 'google', 'gmail', 'maps', 'github', 'wikipedia', 'amazon'];
  const browser = /^(?:msedge|chrome|firefox|brave|opera|vivaldi)$/i;
  // Buttons that spend, send or remove something are read back before they are pressed
  const RISK = /\b(?:delete|remove|erase|format|uninstall|buy|pay|purchase|order|checkout|check out|send|post|publish|submit|transfer|subscribe|sign out|log ?out|reset|empty|discard|don'?t save|shut ?down|restart)\b/i;
  // Programs he can write code into. keys: new file, check, upload, serial monitor
  const IDE = {
    arduino: { name: 'Arduino', app: /^arduino/i, ready: /\.ino|sketch|arduino/i, click: true, settle: 3500, keys: { new: [17, 78], verify: [17, 82], upload: [17, 85], serial: [17, 16, 77], save: [17, 83] } },
    vscode: { name: 'Visual Studio Code', app: /^visual studio code/i, ready: /./, click: false, settle: 700, keys: { new: [17, 78], save: [17, 83] } }
  };
  const ideOf = w => /arduino/i.test(w.proc + ' ' + w.desc) || /\.ino\b.*arduino|\| Arduino/i.test(w.t) ? 'arduino' : /^code$/i.test(w.proc) || /visual studio code/i.test(w.desc) ? 'vscode' : '';
  let codeIn = null;
  // What he was told to remember, and how your words sound to him. Kept on this drive, readable and deletable.
  const memFile = path.join(__dirname, '..', 'cube-memory.json');
  const memory = () => { try { const m = JSON.parse(fs.readFileSync(memFile, 'utf8')); return { facts: Array.isArray(m.facts) ? m.facts.map(String) : [], learned: m.learned && typeof m.learned === 'object' ? m.learned : {}, ...(typeof m.song === 'string' ? { song: m.song } : {}), ...(m.loud >= 0 ? { loud: m.loud } : {}), ...(m.seen ? { seen: m.seen } : {}) }; } catch { return { facts: [], learned: {} }; } };
  const TEN = { ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, five: 5, half: 50, full: 100 };
  // The loudness for the entrance: set by voice, or told as something to remember, like "when I start you play it on volume ten"
  function songLoud(m) { if (m.loud >= 0) return m.loud; for (const f of m.facts.slice().reverse()) { const n = /\b(?:re)?(?:boot|start|wake|plug|welcome|intro)/i.test(f) && f.match(/volume (?:(?:to|at|on|level) )?(\d{1,3}|ten|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|five|half|full)\b|(\d{1,3}|ten|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|five|half|full) (?:percent )?volume/i), v = n && (TEN[(n[1] || n[2]).toLowerCase()] || +(n[1] || n[2])); if (v > 0 && v <= 100) return v; } return -1; }
  let low = songLoud(memory()) >= 0; // only the entrance song is quiet: a later volume or song request gives Spotify its full level back
  const full = async () => { if (low) { low = false; await hand('applevel', { app: 'spotify', to: 100 }).catch(() => {}); } };
  const day = () => { const d = new Date(Date.now() - 4 * 36e5); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }; // a night ends at four
  const seen = set => { const m = memory(); if (set) { m.seen = day(); keepMemory(m); } return m.seen === day(); };
  const keepMemory = m => { try { fs.writeFileSync(memFile + '.new', JSON.stringify(m, null, 1)); fs.renameSync(memFile + '.new', memFile); return true; } catch (e) { log('ERROR memory', e.message); return false; } };
  let ticks = null;
  function stats() { const os = require('os'), t = os.cpus().reduce((a, c) => { const s = Object.values(c.times).reduce((x, y) => x + y, 0); a[0] += c.times.idle; a[1] += s; return a; }, [0, 0]), d = ticks ? [t[0] - ticks[0], t[1] - ticks[1]] : null; ticks = t; let free = -1; try { const s = fs.statfsSync(path.join(__dirname, '..')); free = s.bavail * s.bsize; } catch {} return { ok: true, cpu: d && d[1] > 0 ? 1 - d[0] / d[1] : -1, mem: 1 - os.freemem() / os.totalmem(), total: os.totalmem(), free, online: online.about() }; }
  let marks = [], chosen = null, rec = null, lastShot = '', lastFilm = '';
  const front = async () => { await small(); const ws = await windows(); return ws && ws[0]; };
  async function pressOn(t, how) { if (how !== 'none' && RISK.test(t.n)) { chosen = { t, how }; return { ok: false, why: 'confirm', name: t.n.slice(0, 50) }; } const a = await hand('point', { x: t.x, y: t.y, press: how === 'none' ? '' : how }); return { ...a, name: t.n.slice(0, 50) }; }
  async function findOn(q, h) {
    let a = await hand('targets', { h }, 25000), all = list(a.list); if (a.ok && all.length < 6) { await new Promise(r => setTimeout(r, 900)); a = await hand('targets', { h }, 25000); all = list(a.list); } // browsers switch this on when first asked
    const hit = best(q, all.filter(t => t.n), t => [t.n]); if (hit && hit.s >= .75) return hit.it;
    const r = await hand('read', { h, words: true }, 20000), w = list(r.words), n = norm(q).split(' ').length; let top = .84, got = null;
    for (let i = 0; i + n <= w.length; i++) { const s = fit(q, w.slice(i, i + n).map(x => x.n).join(' ')); if (s > top) { top = s; const b = w[i], e = w[i + n - 1]; got = { n: q, x: Math.round((b.x + e.x) / 2), y: Math.round((b.y + e.y) / 2) }; } }
    if (got || hit) return got || hit.it;
    const x = tight(q.replace(/^(?:for|to|the|on|a) /i, '')), room = x.length < 4 ? 0 : x.length < 7 ? 1 : 2, near = all.map(t => ({ t, d: Math.min(lev(x, tight(t.n)), /s$/.test(x) ? lev(x.slice(0, -1), tight(t.n)) : 99) })).filter(a => a.t.n && a.d <= room).sort((a, b) => a.d - b.d);
    return near.length && (near.length === 1 || near[0].d < near[1].d || tight(near[0].t.n) === tight(near[1].t.n)) ? near[0].t : null;
  }
  // Screen recorder: FFmpeg, fetched once from the npm registry and checked before use
  const cam = path.join(__dirname, '..', 'voicebox', 'ffmpeg.exe'), CAMSUM = 'Drt5u2vzDnIONf4ZEkKtFlbvwj6rI3kxw1Ck9fpudmtgaZIHD4ucsWB2lCZBXRxJgXR+2IMSti+4rtM4C4rXgg==';
  const saving = path.join(__dirname, '..', 'voicebox', 'saving.txt'); try { fs.unlinkSync(saving); } catch {}
  async function getCam() {
    if (fs.existsSync(cam)) return true;
    say({ event: 'wait', text: 'Getting the recorder. This happens once.' });
    const r = await fetch('https://registry.npmjs.org/@ffmpeg-installer/win32-x64/-/win32-x64-4.1.0.tgz', { signal: AbortSignal.timeout(240000) }), z = Buffer.from(await r.arrayBuffer());
    if (require('crypto').createHash('sha512').update(z).digest('base64') !== CAMSUM) throw new Error('the recorder download was damaged');
    const b = require('zlib').gunzipSync(z);
    for (let i = 0; i + 512 <= b.length;) { const name = b.toString('utf8', i, i + 100).replace(/\0.*$/s, ''), size = parseInt(b.toString('utf8', i + 124, i + 136), 8) || 0; if (!name) break; if (/ffmpeg\.exe$/.test(name)) { fs.writeFileSync(cam + '.new', b.subarray(i + 512, i + 512 + size)); fs.renameSync(cam + '.new', cam); return true; } i += 512 + Math.ceil(size / 512) * 512; }
    return false;
  }
  const micName = () => new Promise(res => { let out = ''; const p = spawn(cam, ['-hide_banner', '-list_devices', 'true', '-f', 'dshow', '-i', 'dummy'], { windowsHide: true }); p.stderr.on('data', d => out += d); p.on('error', () => res('')); p.on('close', () => res(module.exports.mic(out))); setTimeout(() => p.kill(), 9000).unref(); });
  async function film(how) { const voice = how === 'voice', silent = how === 'silent';
    if (rec) return { ok: true, already: true };
    const v = await hand('videos'); if (!v.ok) return v; if (v.free < 2e9) return { ok: false, why: 'space' };
    try { if (!await getCam()) return { ok: false, why: 'recorder' }; } catch (e) { log('ERROR recorder', e.message); return { ok: false, why: 'download' }; }
    const mic = voice ? await micName() : '', d = new Date(), two = x => String(x).padStart(2, '0'), file = path.join(v.dir, `Recording ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}.${two(d.getSeconds())}.mp4`);
    // The sound starts a moment before the picture, so nothing is missing at the beginning
    const tape = silent ? null : file.replace(/\.mp4$/, ' sound.wav'), t = tape ? await hand('tape', { path: tape }) : { ok: false }; if (tape && !t.ok) log('no computer sound:', t.why || '');
    const p = spawn(cam, module.exports.filmArgs(file, mic), { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true }); let tail = '', from = 0; rec = { p, file, mic: !!mic, tape: t.ok ? tape : '', tapeAt: t.at || 0, get from() { return from || spawned; } }; const spawned = Date.now() / 1000; p.stdin.on('error', () => {});
    p.stderr.on('data', x => { tail = (tail + x).slice(-4000); if (!from) { const m = tail.match(/start: (\d{9,}\.\d+)/); if (m) from = +m[1]; } });
    const done = new Promise(res => { p.on('error', e => { tail = e.message; res(-1); }); p.on('close', res); }); rec.done = done;
    done.then(c => { log('recording ended', c, c ? tail.replace(/\s+/g, ' ').slice(-300) : ''); rec = null; say({ event: 'rec', on: false }); });
    const early = await Promise.race([done.then(() => true), new Promise(r => setTimeout(() => r(false), 1800))]);
    if (early) { if (t.ok) { await hand('untape'); fs.unlink(tape, () => {}); } return { ok: false, why: 'recorder' }; } lastFilm = file; log('recording', t.ok ? 'with the computer sound' : 'without computer sound', mic ? 'and microphone' : ''); say({ event: 'rec', on: true, at: Date.now() }); return { ok: true, mic: !!mic, sound: t.ok };
  }
  async function cut() {
    if (!rec) return { ok: false, why: 'notrec' }; const r = rec; try { fs.writeFileSync(saving, 'saving'); } catch {}
    r.p.stdin.write('q'); await Promise.race([r.done, new Promise(x => setTimeout(x, 5000))]); if (rec === r) { log('recorder stopped the hard way'); r.p.kill(); await r.done; }
    let sound = '', top = 0; if (r.tape) { const t = await hand('untape', {}, 9000); top = t.top || 0; if (fs.existsSync(r.tape)) sound = r.tape; if (!t.ok) log('computer sound:', t.why || 'ended early'); }
    // The picture is safe already. This puts the computer's sound under it, in step, and writes a normal MP4.
    const neat = r.file + '.tmp.mp4', late = r.from - r.tapeAt, ok = await new Promise(res => { let err = ''; const p = spawn(cam, module.exports.joinArgs(r.file, sound, late, r.mic, neat), { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true }), t = setTimeout(() => p.kill(), 600000); p.stderr.on('data', d => { err = (err + d).slice(-300); }); p.on('error', () => res(false)); p.on('close', c => { clearTimeout(t); if (c) log('joining sound:', err.replace(/\s+/g, ' ')); res(c === 0); }); });
    try { if (ok && fs.statSync(neat).size > 1000) { fs.renameSync(neat, r.file); if (sound) fs.unlinkSync(sound); } else if (fs.existsSync(neat)) fs.unlinkSync(neat); } catch (e) { log('ERROR recording', e.message); }
    try { fs.unlinkSync(saving); } catch {}
    log('recording saved', ok ? '' : 'without joining', sound ? `sound ${late.toFixed(2)}s earlier, loudest ${Math.round(top / 327.67)}%` : 'no computer sound'); return { ok: fs.existsSync(r.file) && fs.statSync(r.file).size > 1000, file: r.file, sound: ok && !!sound, silent: !!sound && top < 60, mic: r.mic };
  }

  const term = /^(?:cmd|powershell|pwsh|conhost|openconsole|windowsterminal|mintty|bash)$/i;
  const KEYS = { enter: [13], escape: [27], tab: [9], space: [32], save: [17, 83], undo: [17, 90], redo: [17, 89], copy: [17, 67], paste: [17, 86], selectall: [17, 65], find: [17, 70], new: [17, 78], print: [17, 80], newtab: [17, 84], closetab: [17, 87], reopentab: [17, 16, 84], nexttab: [17, 9], lasttab: [17, 16, 9], refresh: [116], delete: [46], backspace: [8], arrowleft: [37], arrowup: [38], arrowright: [39], arrowdown: [40], start: [0x5B], switchapp: [18, 9], cut: [17, 88], bold: [17, 66], back: [18, 37], forward: [18, 39], fullscreen: [122], down: [34], up: [33], top: [17, 36], bottom: [17, 35], zoomin: [17, 187], zoomout: [17, 189] };
  const models = path.join(__dirname, '..', 'models'), safe = module.exports.safe;
  let me = 'CUBE'; try { me = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'ui', 'settings.json'), 'utf8')).name || me; } catch {}
  const mine = w => browser.test(w.proc) && w.t.trim() === me || /^(?:cmd|powershell|conhost|openconsole|windowsterminal)$/i.test(w.proc) && /cube/i.test(w.t);
  const system = w => /^(?:Program Manager|Windows Input Experience|Settings Host)$/.test(w.t) || /^(?:TextInputHost|SearchHost|StartMenuExperienceHost|ShellExperienceHost)$/i.test(w.proc);
  async function windows() { const a = await hand('wins'); return a.ok ? list(a.wins).filter(w => !mine(w) && !system(w)) : null; }
  const parts = t => [t, ...t.split(/ [-\u2013\u2014|] /)];
  // Every window of one app, or a single window or browser tab found by its title
  function match(said, wins) {
    const real = REAL[said] || said, a = PAGES.includes(said) ? null : best(real, wins, w => [w.desc, w.proc].filter(Boolean));
    const hostless = w => /^ApplicationFrameHost$/i.test(w.proc);
    const t = best(real, wins, w => parts(browser.test(w.proc) ? w.t.replace(/ [-\u2013\u2014] [^-\u2013\u2014]*(?:Google Chrome|Edge|Firefox|Brave|Opera|Vivaldi)$/u, '').replace(/ and \d+ more pages?/, '') : w.t));
    if (a && !hostless(a.it) && (!t || a.s >= t.s || t.it.proc === a.it.proc)) return { wins: wins.filter(w => w.proc === a.it.proc), name: a.it.desc || a.it.proc };
    if (t) return browser.test(t.it.proc) ? { tab: t.it, name: real } : { wins: [t.it], name: real };
    return null;
  }
  const short = t => String(t).replace(/\s*[([].*?[)\]]/g, '').replace(/ - (?:Remastered|Remaster|From|Radio Edit).*$/i, '').trim().slice(0, 70);

  // The entrance song, found in your own Spotify while he loads, silent and paused at its first note
  let cueing = null;
  async function cue() {
    const m = memory(), q = m.song == null ? 'Back in Black AC/DC' : m.song, v = songLoud(m); if (!q) return { ok: false, none: true, why: 'none' }; low = v >= 0;
    const t = Date.now(), md = await hand('media', {}, 9000); if (md.ok && md.playing) { log('welcome song not ready: other music is playing'); return { ok: false, why: 'busy' }; }
    const w = await self(); if (w) await hand('above', { h: w.h, on: true }); let a = { ok: false, why: 'failed' }, load = '';
    // Spotify may still be closed. It is ready when its page is, and he can do other things while it loads
    const o = await hand('spotopen'); if (!o.ok) { if (w) await hand('above', { h: w.h, on: false }); log('welcome song not ready:', o.why); return { ok: false, why: o.why || 'missing' }; }
    for (let same = 0, was = -1; Date.now() - t < 60000 && same < 2;) { const s = await hand('spotstate'); if (s.n >= 25) { same = Math.abs(s.n - was) < 12 ? same + 1 : 1; was = s.n; } else if (!s.ok && s.why === 'nohands') break; else if (!s.h) await hand('spotopen'); if (same < 2) await new Promise(r => setTimeout(r, 600)); }
    load = `Spotify ${o.started ? 'opened and ' : ''}loaded in ${((Date.now() - t) / 1000).toFixed(1)}s`;
    try { a = await hand('cue', { q, uri: 'spotify:search:' + encodeURIComponent(q).replace(/'/g, '%27'), to: v < 0 ? 100 : v }, 60000); } finally { if (w) { await hand('above', { h: w.h, on: false }); if (a.why !== 'busy' && !mini) await hand('focus', { h: w.h }); } }
    log('welcome song', a.ok ? `ready after ${((Date.now() - t) / 1000).toFixed(1)}s: ${a.now}, back to the start: ${a.moved}, at ${a.at} ms` : 'not ready: ' + a.why, load + ',', a.steps || ''); return a;
  }
  async function doIt(what, q) {
    q = String(q || '').slice(0, 200).trim();
    if (what === 'mini') return small();
    if (what === 'full') return big();
    if (what === 'shift') { // his own place on the screen
      const [m, a, b] = q.split(','); if (!mini) { const r = await small(); if (!r.ok) return r; }
      const x = +a, y = +b; if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false }; if (!canFloat) { left = m === 'to' && x < .4; mini = false; return small(); }
      return hand('floatto', m === 'to' ? { fx: Math.max(0, Math.min(1, x)), fy: Math.max(0, Math.min(1, y)), dx: 0, dy: 0 } : { fx: -1, fy: 0, dx: Math.round(x), dy: Math.round(y) });
    }
    if (what === 'draft') { // puts a text CUBE wrote where it belongs. It is never sent from here.
      let d; try { d = JSON.parse(api.draft); } catch { return { ok: false }; }
      const text = String(d.text || '').slice(0, 6000), subject = String(d.subject || '').slice(0, 200), enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16)), ws = await front(), chat = ws && /whatsapp/i.test(ws.t + ws.desc);
      if (d.app === 'whatsapp' && !chat) { const has = (await loadApps()).some(a => /^whatsapp/i.test(a.n)); return { ...await hand('launch', { target: (has ? 'whatsapp://send?text=' : 'https://web.whatsapp.com/send?text=') + enc(text.slice(0, 1500)) }), where: 'whatsapp' }; }
      if (d.app === 'gmail') return { ...await hand('launch', { target: 'https://mail.google.com/mail/?view=cm&fs=1&su=' + enc(subject) + '&body=' + enc(text.slice(0, 1500)) }), where: 'gmail' };
      if (d.app === 'mail') return { ...await hand('launch', { target: 'mailto:?subject=' + enc(subject) + '&body=' + enc(text.slice(0, 1500)) }), where: 'mail' };
      let w = ws; if (d.app === 'notepad' || !w) { await hand('launch', { target: 'notepad.exe' }); await new Promise(r => setTimeout(r, 900)); w = await front(); }
      if (!w) return { ok: false, why: 'notopen' }; if (term.test(w.proc)) return { ok: false, why: 'terminal' };
      return { ...await hand('paste', { h: w.h, text: (subject ? subject + '\n\n' : '') + text, undo: !!d.undo }), where: w.desc || w.proc };
    }
    if (what === 'where') { const ws = await windows(), w = ws && ws[0]; return w ? { ok: true, name: w.desc || w.proc, title: String(w.t).slice(0, 120), ide: ideOf(w) } : { ok: false, why: 'notopen' }; }
    if (what === 'code' || what === 'ide') { // the code CUBE wrote goes into the program made for it, always into a new file
      const [kind, step] = q.split(':'), I = IDE[kind]; if (!I) return { ok: false, why: 'unknown' }; await small(); const wait = ms => new Promise(r => setTimeout(r, ms)), mine = async () => list(await windows()).filter(w => ideOf(w) === kind);
      let ws = await mine(), fresh = false;
      if (!ws.length) {
        if (what === 'ide' && step !== 'new') return { ok: false, why: 'notopen', name: I.name };
        const app = (await loadApps()).filter(a => I.app.test(a.n)).sort((a, b) => b.n.length - a.n.length)[0]; if (!app) return { ok: false, why: 'missing', name: I.name };
        log('opening', app.n); await hand('launch', { target: 'shell:AppsFolder\\' + app.id }); fresh = true;
        for (let i = 0; i < 60 && !ws.length; i++) { await wait(1000); ws = (await mine()).filter(w => w.t && I.ready.test(w.t)); } if (!ws.length) return { ok: false, why: 'slow', name: I.name }; await wait(5000); ws = await mine();
      }
      let w = (codeIn && ws.find(x => x.h === codeIn.h)) || ws[0], d = {}; if (what === 'code') try { d = JSON.parse(api.draft); } catch { return { ok: false }; }
      if (what === 'ide' && step !== 'new') { const k = I.keys[step]; if (!k) return { ok: false, why: 'unknown' }; return { ...await hand('combo', { h: ws[0].h, k, n: 1 }), name: I.name }; }
      if (!(d.again && codeIn && w.h === codeIn.h)) { // never on top of your own work
        const id = x => kind === 'arduino' ? String(x.h) : x.h + x.t, old = new Set(ws.map(id)); await hand('combo', { h: w.h, k: I.keys.new, n: 1 }); let got = null;
        for (let i = 0; i < 40 && !got; i++) { await wait(500); got = (await mine()).find(x => !old.has(id(x))); }
        if (!got) return { ok: false, why: 'nonew', name: I.name }; w = got; await wait(I.settle);
      }
      if (what === 'ide') return { ok: true, name: I.name };
      const a = await hand('putcode', { h: w.h, text: String(d.text || '').slice(0, 60000), click: I.click }, 30000); if (a.ok) codeIn = { h: w.h }; log('code into', I.name, a.ok ? 'ok' : 'no: ' + (a.why || ''), fresh ? 'freshly opened' : ''); return { ...a, name: I.name };
    }
    if (what === 'keycombo') {
      const p = q.toLowerCase().split('+'), M = { ctrl: 17, shift: 16, alt: 18, win: 0x5B }, N = { enter: 13, escape: 27, tab: 9, space: 32, delete: 46, backspace: 8, home: 36, end: 35, left: 37, up: 38, right: 39, down: 40, plus: 187, minus: 189, comma: 188, dot: 190 }, k = p.map((x, i) => i < p.length - 1 ? M[x] : M[x] || N[x] || (/^[a-z0-9]$/.test(x) ? x.toUpperCase().charCodeAt(0) : /^f([1-9]|1[0-2])$/.test(x) ? 111 + +x.slice(1) : 0));
      if (k.some(x => !x) || k.length > 4) return { ok: false, why: 'unknown' }; const w = await front(); if (!w) return { ok: false, why: 'notopen' }; if (term.test(w.proc)) return { ok: false, why: 'terminal' }; return hand('combo', { h: w.h, k, n: 1 });
    }
    if (what === 'side') { left = q === 'left'; mini = false; return small(); }
    if (what === 'stats') return stats();
    if (what === 'duck') return hand('duck', { on: q === 'on' });
    if (what === 'cue') { let c = await (cueing = cueing || cue()); if (!c.ok && !['none', 'busy', 'missing', 'nohands'].includes(c.why)) c = await (cueing = cue()); if (!c.ok) cueing = null; return c; }
    if (what === 'song-is') { const m = memory(); return { ok: true, name: m.song == null ? 'Back in Black AC/DC' : m.song, loud: songLoud(m) }; }
    // 'cue' waits until the entrance song stands ready
    if (what === 'welcome') { // lets it play. The page moves the cube with its real loudness
      cueing = cueing || cue(); let c = await cueing; if (!c.ok && !['none', 'busy', 'missing', 'nohands'].includes(c.why)) c = await (cueing = cue()); if (!c.ok) { cueing = null; return c; } const v = songLoud(memory());
      let a = await hand('go', { to: v < 0 ? 100 : v }); if (!a.ok && a.why !== 'nohands') { log('welcome song again:', a.why); cueing = cue(); c = await cueing; a = c.ok ? await hand('go', { to: v < 0 ? 100 : v }) : c; }
      cueing = null; if (a.ok) quietUntil = 0; log('welcome song', a.ok ? 'playing' : 'failed ' + a.why); return { ok: !!a.ok, why: a.why || '', name: short(c.now || '') };
    }
    if (what === 'eject') { // a copy in the temp folder waits until everything here is closed
      const root = path.join(__dirname, '..'); if (!/^[a-z]:/i.test(root)) return { ok: false, why: 'unknown' }; const tmp = path.join(require('os').tmpdir(), 'cube-eject.ps1'); fs.copyFileSync(path.join(__dirname, 'eject.ps1'), tmp);
      const p = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', tmp, '-Drive', root.slice(0, 2), '-Root', root], { cwd: require('os').tmpdir(), detached: true, stdio: 'ignore', windowsHide: true }); p.on('error', e => log('ERROR eject', e.message)); p.unref(); return { ok: true };
    }
    if (what === 'autostart') return new Promise(res => { const p = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'autostart.ps1'), q === 'off' ? '-Off' : '-On'], { windowsHide: true, stdio: 'ignore' }); p.on('error', () => res({ ok: false, why: 'failed' })); p.on('close', c => res({ ok: c === 0, why: c ? 'failed' : '' })); });
    if (what === 'online') { if (q === 'setup') { online.setup(); await small(); open('url', 'https://console.groq.com/keys'); await hand('launch', { target: online.file }); return { ok: true }; } if (q) online.on(q === 'on'); return { ok: true, ...online.about() }; }
    if (what === 'memory') return { ok: true, ...memory() };
    if (what === 'remember') { const m = memory(), t = q.trim().slice(0, 200); if (!t) return { ok: false, why: 'empty' }; if (!m.facts.some(f => f.toLowerCase() === t.toLowerCase())) m.facts.push(t); while (m.facts.length > 40) m.facts.shift(); return { ok: keepMemory(m), facts: m.facts }; }
    if (what === 'song-pref') { const m = memory(); if (/^\d+$/.test(q)) m.loud = Math.min(100, +q); else m.song = q.slice(0, 80); return { ok: keepMemory(m) }; }
    if (what === 'forget') { const m = memory(), w = norm(q).split(' ').filter(x => x.length > 2), was = m.facts.length; m.facts = q === '*' ? [] : m.facts.filter(f => { const n = norm(f).split(' '); return !(w.length && w.every(x => n.some(y => y === x || y.startsWith(x)))); }); keepMemory(m); return { ok: m.facts.length < was, left: m.facts.length, gone: was - m.facts.length, facts: m.facts }; }
    if (what === 'learn') { const [a, b] = q.split('|'), m = memory(); if (!a || !b) return { ok: false }; m.learned[a.slice(0, 60)] = b.slice(0, 60); const k = Object.keys(m.learned); while (k.length > 300) delete m.learned[k.shift()]; return { ok: keepMemory(m) }; }
    if (what === 'apps') return { ok: true, names: (await loadApps()).map(a => a.n).slice(0, 250) };
    if (what === 'grab') { // the whole text of the code window, for explaining or fixing it
      const ws = await windows(), w = ws && ws[0]; if (!w || !ideOf(w)) return { ok: false, why: 'notopen' }; await small(); const a = await hand('grab', { h: w.h, click: IDE[ideOf(w)].click }, 15000);
      if (a.ok) codeIn = { h: w.h }; return { ok: a.ok && !!String(a.text || '').trim(), text: String(a.text || '').slice(0, 12000), where: ideOf(w), name: IDE[ideOf(w)].name, title: String(w.t).slice(0, 80) };
    }
    if (what === 'said') { log(q.slice(0, 300)); return { ok: true }; }
    if (what === 'note') { log('note:', q.slice(0, 240)); return { ok: true }; }
    if (what === 'clickon') { const w = await front(); if (!w) return { ok: false, why: 'notopen' }; const [how, ...n] = q.split(':'), t = await findOn(n.join(':'), w.h); return t ? pressOn(t, how) : { ok: false, why: 'nofind' }; }
    if (what === 'numbers') { const w = await front(); if (!w) return { ok: false, why: 'notopen' }; const a = await hand('targets', { h: w.h, show: true }, 25000); marks = list(a.list); if (a.ok && marks.length < 3) { const r = await hand('read', { h: w.h, words: true }, 20000), ws = list(r.words).filter(x => /[\p{L}\p{N}]{2}/u.test(x.n)).slice(0, 150); if (ws.length > marks.length) { marks = ws; a.shown = (await hand('mark', { h: w.h, l: ws.map(x => x.l), t: ws.map(x => Math.max(0, x.t - 14)), n: ws.map((x, i) => String(i + 1)) })).ok; } } log('numbers', marks.length, a.shown ? 'shown' : 'NOT shown'); return { ok: a.ok && marks.length > 0, count: marks.length, why: 'nofind' }; }
    if (what === 'clicknum') { const [how, n] = q.split(':'), t = marks[+n - 1]; if (!t) return { ok: false, why: 'nofind' }; return pressOn(t, how); }
    if (what === 'clicksure') { const c = chosen; chosen = null; return c ? hand('point', { x: c.t.x, y: c.t.y, press: c.how }) : { ok: false }; }
    if (what === 'unmark') return hand('unmark');
    if (what === 'click') { if (!['left', 'right', 'double', 'hold', 'release'].includes(q)) return { ok: false, why: 'unknown' }; await small(); const u = q === 'release' || q === 'hold' ? {} : await hand('under'); if (u.name && RISK.test(u.name)) { chosen = null; const c = u.name.slice(0, 50); return { ok: false, why: 'confirmhere', name: c }; } return hand('mouse', { press: q }); }
    if (what === 'clickhere') return hand('mouse', { press: q === 'right' || q === 'double' ? q : 'left' });
    if (what === 'move') { const [dx, dy] = q.split(',').map(Number); if (![dx, dy].every(Number.isFinite)) return { ok: false }; await small(); return hand('point', { dx, dy }); }
    if (what === 'moveto') { const [fx, fy] = q.split(',').map(Number); if (![fx, fy].every(v => v >= 0 && v <= 1)) return { ok: false }; const w = await front(), a = w ? await hand('area', { h: w.h }) : { ok: false }; return a.ok ? hand('point', { x: Math.round(a.l + fx * a.w), y: Math.round(a.t + fy * a.b) }) : a; }
    if (what === 'wheel') return hand('wheel', { d: Math.max(-2400, Math.min(2400, +q || 0)) });
    if (what === 'shot') { const a = q === 'window' ? await (async () => { const w = await front(); return w ? hand('shot', { h: w.h }) : { ok: false, why: 'notopen' }; })() : await hand('shot'); if (a.ok) lastShot = a.path; return a; }
    if (what === 'openshot' || what === 'openfilm') { const f = what === 'openshot' ? lastShot : lastFilm; if (!f || !fs.existsSync(f)) return { ok: false, why: 'nofile' }; await small(); return hand('launch', { target: f }); }
    if (what === 'read') { const w = await front(); if (!w) return { ok: false, why: 'notopen' }; const a = await hand('read', { h: w.h }, 20000); return { ok: a.ok, why: a.why, text: String(a.text || '').slice(0, 4000), name: w.desc || w.proc }; }
    if (what === 'record') return film(q === 'voice');
    if (what === 'cut') return cut();
    if (what === 'frontwin') { const w = await front(); if (!w) return { ok: false, why: 'notopen' }; const n = w.desc || w.proc; return { ...await (q === 'close' ? hand('close', { h: [w.h] }) : q === 'max' ? hand('max', { h: w.h }) : hand('min', { h: [w.h] })), name: n }; }
    if (what === 'volume') { // "40", "+10", "-10", "mute", "unmute" or nothing to only ask
      if (/^\+?\d+$/.test(q)) await full();
      const a = await hand('volume', q === 'mute' ? { mute: 1 } : q === 'unmute' ? { mute: 0 } : /^[+-]\d+$/.test(q) ? { by: +q } : /^\d+$/.test(q) ? { to: Math.min(100, +q) } : {}); if (a.ok) return a;
      if (/^[+-]\d+$/.test(q)) return { ...await hand('keys', { k: [q[0] === '+' ? 0xAF : 0xAE], n: Math.max(1, Math.round(Math.abs(+q) / 2)) }), at: -1 }; if (/mute/.test(q)) return { ...await hand('keys', { k: [0xAD], n: 1 }), at: -1 };
      if (/^\d+$/.test(q)) { await hand('keys', { k: [0xAE], n: 50 }); return { ...(+q ? await hand('keys', { k: [0xAF], n: Math.round(+q / 2) }) : { ok: true }), at: +q }; } return a;
    }
    if (what === 'light') return hand('light', /^[+-]/.test(q) ? { to: -1, by: +q } : { to: +q || 0 });
    if (what === 'power') return ['off', 'restart', 'sleep', 'cancel'].includes(q) ? hand('power', { what: q }) : { ok: false };
    if (what === 'findfile') { await small(); return hand('launch', { target: 'search-ms:query=' + encodeURIComponent(q).replace(/'/g, '%27') }); }
    if (what === 'films') { const v = await hand('videos'); if (!v.ok) return v; await small(); return hand('launch', { target: v.dir }); }
    if (what === 'player') return ['pause', 'play', 'next', 'prev'].includes(q) ? press(q) : { ok: false, why: 'unknown' };
    if (['search', 'youtubesearch', 'spotifysearch', 'song', 'video', 'models'].includes(what)) await small();
    if (what === 'openany') {
      const real = REAL[q] || q, f = FOLDER[norm(q).replace(/^(?:my|the) | folder$/g, '').replace(/^(?:my|the) /, '')];
      if (/ folder$/.test(norm(q)) && f || /^(?:downloads|documents|pictures|screenshots)$/.test(norm(q))) await small();
      if (/ folder$/.test(norm(q)) && f || /^(?:downloads|documents|pictures|screenshots)$/.test(norm(q))) return hand('launch', { target: 'shell:' + f }).then(a => ({ ...a, name: 'the ' + q }));
      const hit = best(real, await loadApps(), a => [a.n]), site = SITES[norm(q)];
      if (hit || site || REAL[q] || PAGES.includes(q) || /\.| dot /.test(q)) await small();
      if (hit && (hit.s === 1 || !PAGES.includes(q)) && (hit.s >= .9 || REAL[q] || !site)) {
        const ws = await windows(), w = ws && best(hit.it.n, ws.filter(w => !browser.test(w.proc) || /edge|chrome|firefox|brave|opera/i.test(hit.it.n)), w => [w.desc, w.proc, ...parts(w.t)].filter(Boolean));
        if (w && w.s >= .9 && (await hand('focus', { h: w.it.h })).ok) return { ok: true, name: hit.it.n, was: true };
        const a = await hand('launch', { target: 'shell:AppsFolder\\' + hit.it.id }); if (a.ok) return { ok: true, name: hit.it.n };
      }
      if (REAL[q] || PAGES.includes(q)) return { ok: open(q), name: q };
      const url = site || (/^[\w-]+(?:\.[\w-]+)*\.(?:com|in|org|net|io|ai|dev|edu|co)$/.test(q.toLowerCase().replace(/ dot /g, '.')) && 'https://' + q.toLowerCase().replace(/ dot /g, '.'));
      if (url) { open('url', url); return { ok: true, name: q }; }
      return { ok: false, why: 'unknown' };
    }
    if (what === 'closeany' || what === 'focusany' || what === 'minany' || what === 'maxany') {
      const ws = await windows(); if (!ws) return { ok: false, why: 'nohands' };
      let m = match(q, ws);
      if (what === 'closeany' && (!m || !m.tab && m.name !== REAL[q] && PAGES.includes(q))) { // perhaps it is a tab that is not in front
        const b = ws.filter(w => browser.test(w.proc)), a = b.length ? await hand('tabs', { h: b.map(w => w.h) }) : { ok: false }, t = a.ok && best(REAL[q] || q, list(a.tabs), t => parts(t.n));
        if (t) return { ...await hand('closetab', { h: t.it.h, name: t.it.n }), name: REAL[q] || q };
      }
      if (!m) return { ok: false, why: 'notopen' };
      if (what === 'closeany') return { ...(m.tab ? await hand('tab', { h: m.tab.h }) : await hand('close', { h: m.wins.map(w => w.h) })), name: m.name };
      const hs = m.tab ? [m.tab.h] : m.wins.map(w => w.h);
      return { ...(what === 'minany' ? await hand('min', { h: hs }) : await hand(what === 'maxany' ? 'max' : 'focus', { h: hs[0] })), name: m.name };
    }
    if (what === 'closeall' || what === 'minall') { const ws = await windows(); if (!ws) return { ok: false }; return ws.length ? { ...await hand(what === 'minall' ? 'min' : 'close', { h: ws.map(w => w.h) }, 20000), count: ws.length } : { ok: true, count: 0 }; }
    if (what === 'running') { const ws = await windows(); return ws ? { ok: true, names: [...new Set(ws.map(w => /^ApplicationFrameHost$/i.test(w.proc) ? w.t : w.desc || w.proc))].slice(0, 8) } : { ok: false }; }
    if (what === 'song') {
      await full();
      const liked = /^(?:my )?(?:liked|favou?rite)s?(?: songs?| music)?$/.test(q);
      const a = await hand('song', { q: liked ? 'liked songs' : q, web: liked ? 'https://open.spotify.com/collection/tracks' : q ? 'https://open.spotify.com/search/' + encodeURIComponent(q).replace(/'/g, '%27') : 'https://open.spotify.com', uri: liked ? 'spotify:collection:tracks' : 'spotify:search:' + encodeURIComponent(q).replace(/'/g, '%27') }, 60000);
      log('song', a.ok ? 'playing' : 'failed ' + a.why, a.steps || '');
      if (a.now) { const [by, ...s] = a.now.split(' - '); a.name = s.length ? `${short(s.join(' - '))} by ${by}` : 'Spotify, after this advert'; }
      return a;
    }
    if (what === 'nowplaying' && player && player.title) return { ok: player.playing, name: short(player.title) + (player.artist ? ` by ${player.artist.split(',')[0]}` : '') };
    if (what === 'nowplaying') { const a = await hand('now'); if (a.ok) { const [by, ...s] = a.now.split(' - '); a.name = s.length ? `${short(s.join(' - '))} by ${by}` : 'an advert'; } return a; }
    if (what === 'video') {
      const page = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
      try {
        const h = await (await fetch(page, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36', 'Accept-Language': 'en' }, signal: AbortSignal.timeout(9000) })).text();
        const v = module.exports.video(h);
        if (v) { open('url', 'https://www.youtube.com/watch?v=' + v.id); return { ok: true, name: short(v.title) || q }; }
        log('no video found in the page');
      } catch (e) { log('ERROR video', e.message); }
      open('youtubesearch', q); return { ok: true, listed: true };
    }
    if (what === 'press' || what === 'type') {
      const ws = await windows(); if (!ws) return { ok: false, why: 'nohands' };
      const tabby = /tab$/.test(q) && what === 'press', w = tabby ? ws.find(w => browser.test(w.proc)) : ws[0]; // windows come front first
      if (!w) return { ok: false, why: 'notopen' };
      if (what === 'type') return term.test(w.proc) ? { ok: false, why: 'terminal' } : { ...await hand('type', { h: w.h, text: q }), name: w.desc || w.proc };
      const [name, n] = q.split('*'), k = Object.prototype.hasOwnProperty.call(KEYS, name) && KEYS[name]; if (!k) return { ok: false, why: 'unknown' };
      if (term.test(w.proc) && /^(?:enter|paste)$/.test(name)) return { ok: false, why: 'terminal' };
      return { ...await hand('combo', { h: w.h, k, n: Math.min(20, +n || 1) }), name: w.desc || w.proc };
    }
    if (what === 'models') { fs.mkdirSync(models, { recursive: true }); return hand('launch', { target: models }); }
    if (what === 'openscad') {
      const file = path.join(models, safe(q) + '.scad'); if (!fs.existsSync(file)) return { ok: false, why: 'nofile' };
      const has = (await loadApps()).some(a => /^openscad/i.test(a.n)); if (!has) return { ok: false, why: 'missing' };
      await small(); return hand('openwith', { file, paths: ['%ProgramFiles%\\OpenSCAD\\openscad.exe', '%ProgramFiles%\\OpenSCAD (Nightly)\\openscad.exe', '%ProgramFiles(x86)%\\OpenSCAD\\openscad.exe', '%LocalAppData%\\Programs\\OpenSCAD\\openscad.exe'] });
    }
    if (what === 'cadopen') { const file = path.join(models, safe(q) + '.step'); if (!fs.existsSync(file)) return { ok: false, why: 'nofile' }; await small(); return hand('launch', { target: file }); }
    if (what === 'fusion' || what === 'fusionupdate') {
      const file = path.join(models, safe(q) + '.step'); if (!fs.existsSync(file)) return { ok: false, why: 'nofile' };
      const app = (await loadApps()).find(a => /^(?:autodesk )?fusion(?: 360)?$/i.test(a.n)), ws = await windows() || [], on = ws.find(w => /^Fusion360$/i.test(w.proc));
      if (what === 'fusionupdate' && !on) return { ok: false, why: 'closed' };
      if (!app && !on) { await small(); return { ...await hand('launch', { target: file }), plain: true }; }
      // The add-in goes into Fusion's own add-ins folder on this computer
      const to = path.join(process.env.APPDATA || '', 'Autodesk', 'Autodesk Fusion 360', 'API', 'AddIns', 'CUBE'), box = path.join(process.env.LOCALAPPDATA || '', 'CUBE'), read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
      fs.mkdirSync(to, { recursive: true }); fs.mkdirSync(box, { recursive: true });
      for (const f of ['CUBE.py', 'CUBE.manifest']) { const src = read(path.join(__dirname, 'fusion', f)); if (read(path.join(to, f)) !== src) fs.writeFileSync(path.join(to, f), src); }
      let alive = false; try { const a = JSON.parse(read(path.join(box, 'fusion-alive.json'))); alive = a.version >= 2 && Date.now() / 1000 - a.at < 40; } catch {}
      const copy = path.join(box, path.basename(file)), id = Date.now(), result = path.join(box, 'fusion-result.json'); fs.copyFileSync(file, copy);
      let plan = null; try { plan = JSON.parse(api.plan); } catch {}
      fs.writeFileSync(path.join(box, 'fusion-job.new'), JSON.stringify({ id, path: copy, plan, update: what === 'fusionupdate' })); fs.renameSync(path.join(box, 'fusion-job.new'), path.join(box, 'fusion-job.json'));
      const answer = () => { try { const a = JSON.parse(read(result)); return a.id === id ? a : null; } catch { return null; } };
      const report = a => { log('fusion', a.ok ? a.how : 'failed', String(a.why || '').replace(/\s+/g, ' ').slice(-400), (a.skipped || []).join()); return a; };
      if (what === 'fusion') await small();
      if (on && !alive) { log('fusion open, add-in not running'); await hand('focus', { h: on.h }); return { ok: true, restart: true }; }
      if (on) { if (what === 'fusion') await hand('focus', { h: on.h }); for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 400)); const a = answer(); if (a) { report(a); return { ok: a.ok, how: a.how, skipped: a.skipped, why: a.ok ? '' : 'failed' }; } } log('fusion did not answer'); return { ok: false, why: 'silent' }; }
      const a = await hand('launch', { target: 'shell:AppsFolder\\' + app.id });
      let n = 0; const t = setInterval(() => { const r = answer(); if (r) { clearInterval(t); report(r); say({ event: 'fusion', ok: r.ok, how: r.how }); } else if (++n > 150) { clearInterval(t); log('fusion started, but the add-in never answered'); say({ event: 'fusion', ok: false }); } }, 2000); t.unref();
      return { ...a, starting: true };
    }
    if (what === 'lock') return hand('lock');
    if (what === 'bye') { if (rec) await cut(); const w = await self(); return w ? hand('close', { h: [w.h] }) : { ok: false }; }
    return null;
  }
  const beat = setInterval(() => { if (tell.size) media().catch(() => {}); }, 2000); beat.unref();
  api = { doIt, seen, early: () => cueing = cueing || cue().then(c => c.ok || ['none', 'busy', 'missing', 'nohands'].includes(c.why) ? c : cue()), wake: null, plan: null, draft: null, home(o, p) { origin = o; port = p; }, listen(f) { tell.add(f); f({ event: 'mini', on: mini }); if (player) f({ event: 'media', ...player }); if (rec) f({ event: 'rec', on: true, at: Date.now() }); return () => { tell.delete(f); setTimeout(() => { if (!tell.size && rec) cut().catch(() => {}); }, 300); }; }, warm: () => loadApps(), hand, _: { fit, match, best } };
  return api;
};
module.exports.mic = out => { const i = out.search(/DirectShow audio devices/i), m = i < 0 ? null : out.slice(i).match(/"([^"@][^"]*)"/); return m ? m[1] : ''; };
module.exports.joinArgs = (video, sound, late, mic, out) => { // late: seconds the picture began after the sound
  const off = !sound ? [] : late >= 0 ? ['-ss', late.toFixed(3)] : ['-itsoffset', (-late).toFixed(3)];
  return ['-hide_banner', '-loglevel', 'error', '-y', '-i', video, ...(sound ? [...off, '-i', sound] : []), ...(sound && mic ? ['-filter_complex', '[0:a]aresample=48000,volume=1.6[a];[1:a]aresample=48000,volume=1.0[b];[a][b]amix=inputs=2:duration=longest:dropout_transition=0,volume=1.6[m]', '-map', '0:v', '-map', '[m]'] : sound ? ['-map', '0:v', '-map', '1:a'] : ['-map', '0']), '-c:v', 'copy', ...(sound || mic ? ['-c:a', 'aac', '-b:a', '160k'] : []), ...(sound ? ['-shortest'] : []), '-movflags', '+faststart', out];
};
module.exports.filmArgs = (file, mic) => ['-hide_banner', '-loglevel', 'info', '-nostats', '-y', '-f', 'gdigrab', '-framerate', '15', '-draw_mouse', '1', '-thread_queue_size', '256', '-i', 'desktop', ...(mic ? ['-f', 'dshow', '-thread_queue_size', '512', '-i', 'audio=' + mic] : []), '-t', '7200', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '27', '-g', '30', '-pix_fmt', 'yuv420p', ...(mic ? ['-c:a', 'aac', '-b:a', '128k'] : []), '-movflags', '+frag_keyframe+empty_moov+default_base_moof', file];
module.exports.safe = n => String(n).replace(/[^\w .-]+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, 60) || 'Part';
module.exports.video = h => {
  const m = h.match(/"videoRenderer":\{"videoId":"([\w-]{11})"/) || h.match(/"contentId":"([\w-]{11})"/) || h.match(/"videoId":"([\w-]{11})"/); if (!m) return null;
  const t = h.slice(m.index, m.index + 6000).match(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/); let title = ''; try { title = t ? JSON.parse('"' + t[1] + '"') : ''; } catch {}
  return { id: m[1], title };
};
