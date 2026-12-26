// CUBE's voice and hearing, through sherpa-onnx: Supertonic 3 speaks, Parakeet listens. Only reachable from this computer.
const http = require('http'), fs = require('fs'), path = require('path');
const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? '' : process.argv[i + 1]; };
const port = +arg('port'), dir = arg('model');
// The log goes straight into the CUBE folder, so it survives even if CUBE is not closed properly
const book = path.join(__dirname, '..', 'voice-log.txt'); let lines = port ? ['Log of ' + new Date().toLocaleString()] : [], saving = null;
if (port) try { if (fs.existsSync(book)) fs.renameSync(book, book.replace(/\.txt$/, '-before.txt')); } catch {}
const keep = () => { saving = null; try { fs.writeFileSync(book, lines.join('\r\n') + '\r\n'); } catch {} };
const log = (...a) => { const l = [new Date().toTimeString().slice(0, 8), ...a].join(' '); console.log(l); if (port) { lines.push(l); if (lines.length > 600) lines.splice(40, 100); saving = saving || setTimeout(keep, 1500); } };
const sherpa = require(path.join(arg('engine') || __dirname, 'node_modules', 'sherpa-onnx-node'));
const f = n => path.join(dir, n), threads = Math.max(2, Math.min(4, Math.floor(require('os').cpus().length / 2)));

let tts = null, busy = Promise.resolve(), first = null;
const model = { supertonic: { durationPredictor: f('duration_predictor.int8.onnx'), textEncoder: f('text_encoder.int8.onnx'), vectorEstimator: f('vector_estimator.int8.onnx'), vocoder: f('vocoder.int8.onnx'), ttsJson: f('tts.json'), unicodeIndexer: f('unicode_indexer.bin'), voiceStyle: f('voice.bin') } };

const made = new Map(); // lines he says often are kept in memory, so they start at once
async function speak(text, speed = 1.05, steps = 5) {
  const t = Date.now(), k = speed + text + (steps > 5 ? '+' : '');
  if (made.has(k)) return made.get(k);
  // Voices are stored alphabetically: F1 to F5, then M1 to M5. Number 8 is M4.
  const o = { text, enableExternalBuffer: false, generationConfig: new sherpa.GenerationConfig({ sid: 8, speed, numSteps: steps, extra: { lang: 'en' } }) };
  const a = await tts.generateAsync(o), n = a.samples.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(a.sampleRate, 24); b.writeUInt32LE(a.sampleRate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(a.samples[i] * 32767))), 44 + i * 2);
  log(`${((Date.now() - t) / 1000).toFixed(2)}s to make ${(n / a.sampleRate).toFixed(2)}s of speech: ${text.length} letters`);
  speak.last = a;
  if (text.length < 70) { made.set(k, b); if (made.size > 120) made.delete(made.keys().next().value); }
  return b;
}

const earDir = arg('ears'), g = n => path.join(earDir, n);
let ears = null, noears = false;
async function hear(samples, sampleRate = 16000) {
  const t = Date.now(), s = ears.createStream();
  s.acceptWaveform({ sampleRate, samples });
  const r = await ears.decodeAsync(s), text = String((r || ears.getResult(s)).text || '').trim();
  log(`${((Date.now() - t) / 1000).toFixed(2)}s to hear ${(samples.length / sampleRate).toFixed(2)}s of speech`);
  return text;
}

// Opening things: sites and searches from this list, and installed apps by name through control.js. Never a free command.
const { spawn } = require('child_process');
const web = { spotifyweb: 'https://open.spotify.com', youtube: 'https://www.youtube.com', google: 'https://www.google.com', gmail: 'https://mail.google.com', maps: 'https://www.google.com/maps', github: 'https://github.com', whatsapp: 'https://web.whatsapp.com', instagram: 'https://www.instagram.com', linkedin: 'https://www.linkedin.com', wikipedia: 'https://en.wikipedia.org', chatgpt: 'https://chatgpt.com', claude: 'https://claude.ai', netflix: 'https://www.netflix.com', amazon: 'https://www.amazon.in' };
const uri = { wallpaper: 'ms-settings:personalization-background', bluetooth: 'ms-settings:bluetooth', wifi: 'ms-settings:network-wifi', display: 'ms-settings:display', sound: 'ms-settings:sound', battery: 'ms-settings:batterysaver', updates: 'ms-settings:windowsupdate', settings: 'ms-settings:', camera: 'microsoft.windows.camera:', clock: 'ms-clock:', calendar: 'outlookcal:', photos: 'ms-photos:' };
const exe = { notepad: 'notepad', calculator: 'calc', paint: 'mspaint', explorer: 'explorer', taskmanager: 'taskmgr', word: 'winword', excel: 'excel', powerpoint: 'powerpnt', edge: 'msedge', chrome: 'chrome', vscode: 'code' };
const find = { search: 'https://www.google.com/search?q=', youtubesearch: 'https://www.youtube.com/results?search_query=', spotifysearch: 'https://open.spotify.com/search/' };
const key = { volup: '[char]175*5', voldown: '[char]174*5', mute: '[char]173', playpause: '[char]179', next: '[char]176', prev: '[char]177' };
const run = (c, a, hide = false) => { const p = spawn(c, a, { detached: true, stdio: 'ignore', windowsHide: hide }); p.on('error', e => log('ERROR opening', e.message)); p.unref(); return true; };
const visit = u => run('rundll32.exe', ['url.dll,FileProtocolHandler', u]);
function open(what, q) {
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  if (what === 'spotify') return fs.existsSync(path.join(process.env.APPDATA || '', 'Spotify', 'Spotify.exe')) || fs.existsSync(path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WindowsApps', 'Spotify.exe')) ? visit('spotify:') : visit(web.spotifyweb);
  if (what === 'url') return /^https:\/\/[\w.-]+(?:\/[\w./?=&%-]*)?$/.test(q) && visit(q);
  if (own(web, what)) return visit(web[what]);
  if (own(uri, what)) return visit(uri[what]);
  if (own(find, what)) return visit(find[what] + encodeURIComponent(String(q || '').slice(0, 200)).replace(/'/g, '%27'));
  if (own(exe, what)) return run('rundll32.exe', ['shell32.dll,ShellExec_RunDLL', exe[what]]);
  if (own(key, what)) { const [c, n] = key[what].split('*'); return run('powershell.exe', ['-NoProfile', '-Command', `$w=New-Object -ComObject WScript.Shell;1..${n || 1}|%{$w.SendKeys(${c})}`], true); }
  return false;
}

const online = require('./online.js')(log), control = require('./control.js')(log, open, online), wake = control.wake = require('./wake.js')(sherpa, log), viewers = new Set();
const brainAt = arg('brain'), after = process.argv.includes('--after'); let brainUp = !brainAt;
const brainReady = !brainAt ? Promise.resolve() : new Promise(res => { const look = () => { const q = http.get(brainAt + '/health', { timeout: 2000 }, r => { r.resume(); if (r.statusCode === 200) { brainUp = true; log('Brain ready'); res(); } else setTimeout(look, 300); }); q.on('timeout', () => q.destroy()); q.on('error', () => setTimeout(look, 300)); }; look(); });
const server = http.createServer((q, r) => {
  // The boot screen: three fixed files and one state, only for this computer
  const home = q.headers.host === '127.0.0.1:' + port, own = 'http://127.0.0.1:' + port, json = o => { r.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(o)); };
  if (q.method === 'GET' && home && /^\/(?:boot|view\.js|bootstate|line\d)(?:\?|$)/.test(q.url)) {
    if (q.url.startsWith('/bootstate')) return json({ brain: brainUp, tts: !!first, ears: !!ears && !!ears.ready, noears: !earDir || noears, par: !after, seen: control.seen() });
    const n = q.url.startsWith('/view.js') ? ['ui', 'view.js', 'text/javascript'] : q.url.startsWith('/line') ? ['app', path.join('hello', 'up-' + q.url[5] + '.wav'), 'audio/wav'] : ['ui', 'boot.html', 'text/html; charset=utf-8'];
    return fs.readFile(path.join(__dirname, '..', n[0], n[1]), (e, b) => { r.writeHead(e ? 404 : 200, { ...(n[2] === 'audio/wav' ? { 'Access-Control-Allow-Origin': '*' } : {}), 'Content-Type': n[2], 'Cache-Control': 'no-store' }); r.end(b || ''); });
  }
  if (q.method === 'POST' && home && q.headers.origin === own && /^\/boot(?:ear|done)$/.test(q.url)) {
    const parts = []; let size = 0; q.on('data', d => { size += d.length; if (size > 2e5) q.destroy(); else parts.push(d); });
    return q.on('end', async () => {
      if (q.url === '/bootear') { const w = wake.boot(Buffer.concat(parts)); if (w) log('heard on the boot screen:', w); return json({ hit: w }); }
      control.seen(true); json({ ok: true });
    });
  }
  const from = q.headers.origin || '';
  if (!/^http:\/\/127\.0\.0\.1:478[234]\d$/.test(from)) { r.writeHead(403); return r.end(); }
  const head = { 'Access-Control-Allow-Origin': from, 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store' };
  if (q.method === 'OPTIONS') { r.writeHead(204, head); return r.end(); }
  if (q.method === 'GET' && q.url === '/float') { // the floating window asks for pictures of the cube
    r.useChunkedEncodingByDefault = false; r.writeHead(200, { 'Content-Type': 'application/octet-stream' }); r.flushHeaders(); viewers.add(r); return r.on('close', () => viewers.delete(r));
  }
  if (q.url.startsWith('/frame?')) {
    const w = +new URL(q.url, 'http://x').searchParams.get('w'), parts = []; let n = 0;
    q.on('data', d => { n += d.length; if (n > 4.3e6) q.destroy(); else parts.push(d); });
    return q.on('end', () => { if (w >= 16 && w <= 1024 && n === w * w * 4) { const h = Buffer.alloc(4); h.writeInt32LE(w); const f = Buffer.concat([h, ...parts]); for (const v of viewers) if (v.writableLength < f.length * 2) v.write(f); } r.writeHead(204, head); r.end(); });
  }
  if (q.method === 'GET' && q.url === '/events') {
    control.home(from, port); // news for the page as it happens
    r.writeHead(200, { ...head, 'Content-Type': 'text/event-stream', Connection: 'keep-alive' });
    const off = control.listen(e => r.write('data: ' + JSON.stringify(e) + '\n\n')), t = setInterval(() => r.write(':\n\n'), 15000);
    return r.on('close', () => { off(); clearInterval(t); });
  }
  if (q.method === 'GET') { r.writeHead(200, { ...head, 'Content-Type': 'application/json' }); return r.end(JSON.stringify({ tts: !!first, ears: !!ears && !!ears.ready, noears: !earDir || noears })); }
  if (q.url === '/hear') { // raw 32-bit samples at 16 kHz in, words out
    const parts = []; let size = 0;
    q.on('data', d => { size += d.length; if (size > 4e6) q.destroy(); else parts.push(d); });
    return q.on('end', async () => {
      try { const b = Buffer.concat(parts), a = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))); const text = await hear(a); r.writeHead(200, { ...head, 'Content-Type': 'application/json' }); r.end(JSON.stringify({ text })); }
      catch (e) { log('ERROR hearing', e.message); r.writeHead(500, head); r.end(); }
    });
  }
  if (q.url.startsWith('/save?')) { // CAD files only, and only into the models folder
    const u = new URL(q.url, 'http://x').searchParams, ext = u.get('ext'), parts = []; let size = 0;
    if (!['step', 'stl', 'scad'].includes(ext)) { r.writeHead(400, head); return r.end(); }
    q.on('data', d => { size += d.length; if (size > 8e7) q.destroy(); else parts.push(d); });
    return q.on('end', () => {
      try { const dir = path.join(__dirname, '..', 'models'), name = require('./control.js').safe(u.get('name')); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name + '.' + ext), Buffer.concat(parts)); log('saved', name + '.' + ext); r.writeHead(200, { ...head, 'Content-Type': 'application/json' }); r.end(JSON.stringify({ ok: true, name })); }
      catch (e) { log('ERROR saving', e.message); r.writeHead(500, head); r.end(); }
    });
  }
  if (q.url === '/plan' || q.url === '/draft') { // the build plan for the part on screen, for Fusion
    let b = ''; q.on('data', d => { b += d; if (b.length > 3e6) q.destroy(); });
    return q.on('end', () => { if (q.url === '/plan') control.plan = b; else control.draft = b; r.writeHead(200, head); r.end(); });
  }
  if (q.url === '/online') { let b = ''; q.on('data', d => { b += d; if (b.length > 2e5) q.destroy(); }); return q.on('end', () => online.chat(b, r, head)); }
  if (q.url === '/do') {
    let b = ''; q.on('data', d => { b += d; if (b.length > 4000) q.destroy(); });
    return q.on('end', async () => {
      let a = { ok: false };
      try { const j = JSON.parse(b), what = String(j.what); a = await control.doIt(what, j.q) || { ok: what !== 'url' && !!open(what, j.q), why: 'unknown' }; if (!/^(?:note|said|stats|memory|where)$/.test(what)) log('do', what, what === 'type' ? '' : String(j.q || '').slice(0, 60), a.ok ? 'ok' : 'no: ' + (a.why || '')); }
      catch (e) { log('ERROR doing', e.message); }
      r.writeHead(200, { ...head, 'Content-Type': 'application/json' }); r.end(JSON.stringify(a));
    });
  }
  let body = '', gone = false; r.on('close', () => { gone = !r.writableEnded; });
  q.on('data', d => { body += d; if (body.length > 20000) q.destroy(); });
  q.on('end', () => {
    busy = busy.then(async () => {
      if (gone) return; // interrupted before we got to it
      try {
        const j = JSON.parse(body), text = String(j.input || '').slice(0, 900).trim();
        if (!text) throw new Error('no text');
        const w = await speak(text, Math.max(0.7, Math.min(1.5, +j.speed || 1.05)), j.fine ? 8 : 5); r.writeHead(200, { ...head, 'Content-Type': 'audio/wav', 'Content-Length': w.length }); r.end(w);
      } catch (e) { log('ERROR', e.message); r.writeHead(500, head); r.end(); }
    });
  });
});
if (port) { server.listen(port, '127.0.0.1'); setTimeout(() => control.hand('wins').then(a => a.ok && control.early()).catch(() => {}), 1500); setTimeout(() => control.warm().catch(() => {}), 12000); }

(async () => {
  if (after) await brainReady; // a pendrive reads one big thing at a time
  log(`Loading Supertonic 3 with ${threads} threads`);
  tts = await sherpa.OfflineTts.createAsync({ model: { ...model, debug: false, numThreads: threads, provider: 'cpu' }, maxNumSentences: 1 });
  await speak('Ready when you are.'); // warms the engine up, so the first real sentence is quick
  if (!port) await speak('Hey Cube, set your humor to twenty percent.');
  else first = true;
  log('Voice ready');
  if (earDir) {
    try {
      ears = await sherpa.OfflineRecognizer.createAsync({
        featConfig: { sampleRate: 16000, featureDim: 80 },
        modelConfig: { transducer: { encoder: g('encoder.int8.onnx'), decoder: g('decoder.int8.onnx'), joiner: g('joiner.int8.onnx') }, tokens: g('tokens.txt'), numThreads: threads, provider: 'cpu', debug: 0, modelType: 'nemo_transducer' },
      });
      const heard = await hear(speak.last.samples, speak.last.sampleRate); // warm up on our own voice
      ears.ready = true; log('Hearing ready, heard myself say:', heard);
    } catch (e) { ears = null; noears = true; log('FAILED hearing', e.message); }
  }
  if (!port) { log(ears ? 'Voice and hearing test passed' : 'Voice test passed, hearing test failed'); process.exit(0); }
})().catch(e => { log('FAILED', e.message); process.exit(1); });
