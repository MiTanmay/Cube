// Lets only CUBE's own page, on this computer, use the microphone without asking. It edits CUBE's own Edge profile, never your normal one.
const fs = require('fs'), path = require('path'), dir = path.join(process.argv[2] || '', 'Default'), file = path.join(dir, 'Preferences');
try {
  let p = {}; if (fs.existsSync(file)) p = JSON.parse(fs.readFileSync(file, 'utf8'));
  const at = (o, k) => o[k] && typeof o[k] === 'object' ? o[k] : (o[k] = {}), ex = at(at(at(p, 'profile'), 'content_settings'), 'exceptions'), mic = at(ex, 'media_stream_mic');
  const now = String((BigInt(Date.now()) + 11644473600000n) * 1000n);
  for (const k of Object.keys(mic)) if (/^http:\/\/127\.0\.0\.1:\d+,\*$/.test(k)) delete mic[k];
  const extra = +process.argv[3]; if (extra > 1023 && extra < 65536) mic[`http://127.0.0.1:${extra},*`] = { last_modified: now, setting: 1 };
  for (let port = 47821; port <= 47840; port++) { const old = mic[`http://127.0.0.1:${port},*`]; if (!old || old.setting !== 1) mic[`http://127.0.0.1:${port},*`] = { last_modified: now, setting: 1 }; }
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file + '.new', JSON.stringify(p)); fs.renameSync(file + '.new', file); console.log('microphone allowed for CUBE');
} catch (e) { console.log('microphone setting not saved:', e.message); }
