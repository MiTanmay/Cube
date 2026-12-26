// Optional: a much bigger free brain over the internet. Used only when a key is in online-key.txt and it is switched on.
// Only the text of your question goes out, never sound or pictures. Without internet he answers with his own brain.
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', 'online-key.txt');
const HELP = ['# CUBE online brain (free, optional)', '# 1. Sign in at https://console.groq.com/keys and press Create API Key. No card is needed.', '# 2. Paste the key on the empty line below and save this file (Ctrl+S).', '# 3. Say: go online', '# A key from Google AI Studio or OpenRouter works too. Do not share this file with anyone.', '', ''].join('\r\n');
const WHO = [
  { name: 'Groq', test: /^gsk_/, base: 'https://api.groq.com/openai/v1', models: ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'], extra: m => /gpt-oss/.test(m) ? { reasoning_effort: 'low' } : {} },
  { name: 'OpenRouter', test: /^sk-or-/, base: 'https://openrouter.ai/api/v1', models: ['openrouter/free', 'google/gemma-4-31b-it:free'], extra: () => ({}) },
  { name: 'Google', test: /^(?:AIza|AQ\.)/, base: 'https://generativelanguage.googleapis.com/v1beta/openai', models: ['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-3.5-flash-lite'], extra: () => ({}) }
];
module.exports = (log, test) => {
  let on = false, last = '', rest = 0;
  const key = () => { try { return (fs.readFileSync(FILE, 'utf8').split(/\r?\n/).map(l => l.trim()).find(l => l && !l.startsWith('#')) || '').replace(/^["']|["']$/g, ''); } catch { return ''; } };
  const who = () => { const k = key(); if (!k || /\s/.test(k)) return null; const w = test || WHO.find(x => x.test.test(k)); return w ? { ...w, k } : null; };
  on = !!who();
  async function chat(body, r, head) {
    const fail = (code, why) => { log('online brain:', why); r.writeHead(code, { ...head, 'Content-Type': 'application/json' }); r.end(JSON.stringify({ why })); };
    const w = on && who(); if (!w) return fail(503, 'off'); if (Date.now() < rest) return fail(503, 'resting after a limit');
    let j; try { j = JSON.parse(body); } catch { return fail(400, 'bad request'); }
    const stop = new AbortController; r.on('close', () => { if (!r.writableEnded) stop.abort(); }); let why = '';
    for (const model of w.models) {
      try {
        const slow = setTimeout(() => stop.abort(), 9000);
        const a = await fetch(w.base + '/chat/completions', { method: 'POST', signal: stop.signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + w.k }, body: JSON.stringify({ model, messages: j.messages, max_tokens: Math.min(6000, (+j.max_tokens || 500) + 600), temperature: +j.temperature || .6, stream: !!j.stream, ...w.extra(model) }) });
        clearTimeout(slow);
        if (!a.ok) { why = `${w.name} ${a.status}`; await a.text().catch(() => ''); if (a.status === 401 || a.status === 403) { on = false; return fail(502, why + ', the key was not accepted'); } if (a.status === 429) rest = 0; continue; }
        last = model.split('/').pop(); r.writeHead(200, { ...head, 'Content-Type': a.headers.get('content-type') || 'application/json' });
        for await (const c of a.body) r.write(c); r.end(); log('answered online by', last); return;
      } catch (e) { why = e.name === 'AbortError' ? 'too slow or stopped' : 'no internet'; if (r.headersSent) { r.end(); return; } if (stop.signal.aborted || why === 'no internet') break; }
    }
    if (/429/.test(why)) rest = Date.now() + 60000; else if (why === 'no internet') rest = Date.now() + 20000; if (!r.destroyed) fail(502, why);
  }
  return { chat, file: FILE, on: v => { on = v; rest = 0; }, setup() { if (!fs.existsSync(FILE)) fs.writeFileSync(FILE, HELP); }, about: () => { const w = who(); return { online: on && !!w, key: !!w, model: last || (w ? w.models[0].split('/').pop() : ''), service: w ? w.name : '' }; } };
};
