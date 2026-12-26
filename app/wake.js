// Listens for "Hey Cube" and nothing else while music or a video plays. A small keyword model, running only on this computer.
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, 'wake');
module.exports = (sherpa, log) => {
  let spot = null, lines = [], last = 0, quiet = 0;
  const f = n => path.join(dir, n), make = (words, score, limit) => new sherpa.KeywordSpotter({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { transducer: { encoder: f('encoder.onnx'), decoder: f('decoder.onnx'), joiner: f('joiner.onnx') }, tokens: f('tokens.txt'), numThreads: 1, provider: 'cpu', debug: 0 }, keywordsFile: f(words), keywordsScore: score, keywordsThreshold: limit, maxActivePaths: 4, numTrailingBlanks: 1 });
  try {
    if (fs.existsSync(f('encoder.onnx'))) spot = make('keywords.txt', 2.5, 0.08);
  } catch (e) { log('ERROR wake word', e.message); }
  const line = name => ({ name, s: spot.createStream(), gain: 4, kept: new Float32Array(4800) });
  // Takes a moment of sound from one or two microphones. Returns the sound right after his name when he was called, else null
  function feed(parts) {
    if (!spot) return null; const now = Date.now(); if (now - last > 1200) lines = []; last = now; let hit = null;
    parts.forEach((b64, i) => {
      if (!b64) return; const b = Buffer.from(b64, 'base64'), n = b.length >> 1, x = new Float32Array(n); let q = 0; for (let k = 0; k < n; k++) { x[k] = b.readInt16LE(k * 2) / 32768; q += x[k] * x[k]; }
      const l = lines[i] = lines[i] || line(i ? 'plain microphone' : 'microphone'), want = Math.max(1, Math.min(30, 0.06 / (Math.sqrt(q / n) + 1e-5))); l.gain += (want - l.gain) * (want < l.gain ? 0.5 : 0.04); for (let k = 0; k < n; k++) x[k] = Math.max(-1, Math.min(1, x[k] * l.gain));
      const kept = new Float32Array(4800); kept.set(l.kept.subarray(Math.min(n, 4800))); kept.set(n > 4800 ? x.subarray(n - 4800) : x, Math.max(0, 4800 - n)); l.kept = kept;
      l.s.acceptWaveform({ sampleRate: 16000, samples: x });
      while (spot.isReady(l.s)) { spot.decode(l.s); const r = spot.getResult(l.s); if (r.keyword) { spot.reset(l.s); if (!hit && now > quiet) hit = { name: r.keyword, by: l.name, sound: l.kept }; } }
    });
    if (!hit) return null; quiet = now + 1500; const o = Buffer.alloc(hit.sound.length * 2); hit.sound.forEach((v, i) => o.writeInt16LE(Math.round(v * 32767), i * 2)); return { name: hit.name, by: hit.by, clean: o.toString('base64') };
  }
  // "Cube, you up?" on the boot screen, long before the real hearing has loaded. Takes 16-bit sound, returns the name of what it heard
  let early = null, es = null, eg = 4;
  function boot(b) {
    if (!early) { try { early = make('boot.txt', 3, 0.05); es = early.createStream(); } catch (e) { log('ERROR early hearing', e.message); early = { broken: true }; } } if (early.broken) return '';
    const n = b.length >> 1, x = new Float32Array(n); let q = 0; for (let k = 0; k < n; k++) { x[k] = b.readInt16LE(k * 2) / 32768; q += x[k] * x[k]; }
    const want = Math.max(1, Math.min(20, 0.06 / (Math.sqrt(q / Math.max(1, n)) + 1e-5))); eg += (want - eg) * (want < eg ? 0.5 : 0.05); for (let k = 0; k < n; k++) x[k] = Math.max(-1, Math.min(1, x[k] * eg));
    es.acceptWaveform({ sampleRate: 16000, samples: x }); let hit = ''; while (early.isReady(es)) { early.decode(es); const r = early.getResult(es); if (r.keyword) { hit = r.keyword; early.reset(es); } } return hit;
  }
  return { feed, boot, ready: () => !!spot };
};
