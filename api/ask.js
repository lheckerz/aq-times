// The AQ Times: "Ask AQ AI" for a news story. POST { story_id, kind, question?, history? }
// kind: deeper | history | terms | johor (one-tap presets, cached per story) or ask (free question).
// Streams plain text back. Uses Vercel AI Gateway (signed in with the deployment's OIDC token).
// Limits and logging live in Supabase (ai_gate): 30 fresh answers per reader per hour, 3,000 a day overall.
const { createHash } = require('node:crypto');
const { SYSTEM, PRESETS, storyContext, SHARE_SYSTEM } = require('./_lib/ai-prompt.js');

const DB = 'https://phucvubabltiicbyynxj.supabase.co/rest/v1/';
const KEY = 'sb_publishable_xKWRbMXn5vKRTHiN0g8HkQ_SiP2bZjM';
// Best first. If the team's AI Gateway plan doesn't include a model (e.g. free credit only), the next one is tried.
const MODELS = (process.env.AQ_AI_MODELS || 'anthropic/claude-haiku-5.5,anthropic/claude-haiku-4.5,google/gemini-3.8-flash,google/gemini-3.5-flash-lite,google/gemini-3.1-flash-lite,google/gemini-2.5-flash-lite,deepseek/deepseek-v4-flash').split(',').map((m) => m.trim()).filter(Boolean);
const blocked = new Map(); // model -> time it was refused; re-tried after 10 minutes so a credit top-up is picked up quickly
const SPORT = { bad: 'Badminton', pickleball: 'Pickleball', tennis: 'Tennis' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const day = (d) => new Date(d).toLocaleDateString('en-GB', { timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'short', year: 'numeric' });

const rest = async (path, init = {}) => {
  const r = await fetch(DB + path, { ...init, headers: { apikey: KEY, 'Content-Type': 'application/json', Accept: 'application/json', ...(init.headers || {}) } });
  if (!r.ok) throw new Error('db ' + r.status);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
};

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

const MSG = {
  ip_limit: 'You have asked a lot of questions this hour. Please try again a little later.',
  daily_limit: 'AQ AI is very busy today. Please try again tomorrow.',
  denied: 'AQ AI is not available right now.',
};

// one non-streaming call with the same model fallback as answers
async function complete(messages, max_tokens) {
  const token = process.env.AI_GATEWAY_API_KEY || currentOidc || process.env.VERCEL_OIDC_TOKEN;
  let detail = '';
  for (const model of MODELS.filter((m) => !(blocked.get(m) > Date.now() - 10 * 60e3))) {
    let r;
    try {
      r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, max_tokens, temperature: 0.5 }) });
    } catch { continue; }
    if (r.ok) { const j = await r.json().catch(() => null); const t = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content; if (t) return t; continue; }
    detail = await r.text().catch(() => '');
    if (!/RestrictedModelsError|no_providers_available|not have access|model_not_found|not found/i.test(detail)) break;
    blocked.set(model, Date.now());
  }
  console.error('ai share', detail.slice(0, 300));
  return '';
}
let currentOidc = '';

const clip = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : t; };
function parseShare(text) {
  try {
    const m = /\{[\s\S]*\}/.exec(text || ''); if (!m) return null;
    const j = JSON.parse(m[0]);
    const points = (Array.isArray(j.points) ? j.points : []).map((p) => clip(p, 160)).filter((p) => p.length > 8).slice(0, 3);
    const hook = clip(j.hook, 110), club = clip(j.club, 220);
    return hook && points.length ? { hook, points, club } : null;
  } catch { return null; }
}

async function share(res, story, gate, ipHash) {
  const sendJson = (o) => { res.statusCode = 200; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(o)); };
  if (gate.cached) { const c = parseShare(gate.cached); if (c) return sendJson({ ...c, cached: true }); }
  const ctx = storyContext({ title: story.title, sport: SPORT[story.cat] || 'Badminton', is_johor: story.is_johor, source: story.source,
    date: day(story.news_at || story.created_at), summary: story.summary });
  const out = parseShare(await complete([{ role: 'system', content: `${SHARE_SYSTEM}\n\n${ctx}` }, { role: 'user', content: 'Write the share message as JSON.' }], 600));
  if (!out) { res.statusCode = 503; res.setHeader('Content-Type', 'application/json'); return res.end('{"error":"unavailable"}'); }
  try { await rest('rpc/ai_cache_put', { method: 'POST', body: JSON.stringify({ p_secret: process.env.AQ_AI_SECRET || '', p_story: story.id, p_kind: 'share', p_answer: JSON.stringify(out) }) }); } catch {}
  return sendJson(out);
}

module.exports = async (req, res) => {
  currentOidc = req.headers['x-vercel-oidc-token'] || '';
  const fail = (code, text) => { res.statusCode = code; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(text); };
  if (req.method !== 'POST') return fail(405, 'Use POST');
  let body;
  try { body = await readBody(req); } catch { return fail(400, 'Bad request'); }
  const id = String(body.story_id || '');
  const kind = PRESETS[body.kind] ? body.kind : body.kind === 'share' ? 'share' : 'ask';
  const question = kind === 'ask' ? String(body.question || '').replace(/\s+/g, ' ').trim().slice(0, 400) : kind === 'share' ? 'Write the share message.' : PRESETS[kind];
  if (!UUID.test(id) || !question) return fail(400, 'Bad request');
  const history = (Array.isArray(body.history) ? body.history : []).slice(-6)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  const fresh = kind === 'ask' || (kind !== 'share' && history.length > 0); // presets with no history, and share messages, are cacheable

  let story, related;
  try {
    [story] = await rest(`stories?select=id,cat,title,summary,source,news_at,created_at,is_johor&id=eq.${id}&status=eq.published`);
    if (!story) return fail(404, 'Story not found');
    related = await rest(`stories?select=title,source&status=eq.published&cat=eq.${story.cat}&id=neq.${id}&order=news_at.desc&limit=8`);
  } catch { return fail(503, 'AQ AI is not available right now. Please try again shortly.'); }

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  const ipHash = createHash('sha256').update(ip + '|aqtimes').digest('hex').slice(0, 32);
  let gate;
  try {
    gate = await rest('rpc/ai_gate', { method: 'POST', body: JSON.stringify({ p_secret: process.env.AQ_AI_SECRET || '', p_ip: ipHash, p_story: id, p_kind: fresh ? 'ask' : kind, p_question: question }) });
  } catch { return fail(503, 'AQ AI is not available right now. Please try again shortly.'); }
  if (!gate || !gate.ok) return fail(429, MSG[gate && gate.reason] || MSG.denied);
  if (kind === 'share') return share(res, story, gate, ipHash);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Accel-Buffering', 'no');

  if (!fresh && gate.cached) { res.setHeader('X-AQ-Cache', 'hit'); return res.end(gate.cached); }

  const token = process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
  const ctx = storyContext({
    title: story.title, sport: SPORT[story.cat] || 'Badminton', is_johor: story.is_johor, source: story.source,
    date: day(story.news_at || story.created_at), summary: story.summary,
  }, (related || []).map((r) => `${r.title}${r.source ? ` (${r.source})` : ''}`));
  const messages = [{ role: 'system', content: `${SYSTEM}\n\n${ctx}\n\nToday is ${day(Date.now())}.` }, ...history, { role: 'user', content: question }];

  let up, detail = '';
  const order = MODELS.filter((m) => !(blocked.get(m) > Date.now() - 10 * 60e3));
  for (const model of order) {
    try {
      up = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, stream: true, max_tokens: 1500, temperature: 0.4 }),
      });
    } catch { up = null; continue; }
    if (up.ok && up.body) { res.setHeader('X-AQ-Model', model); break; }
    detail = await up.text().catch(() => '');
    // try the next model only when this one isn't available on the plan or provider; other errors stop here
    if (!/RestrictedModelsError|no_providers_available|not have access|model_not_found|not found/i.test(detail)) break;
    blocked.set(model, Date.now());
  }
  if (!up || !up.ok || !up.body) {
    console.error('ai gateway', up && up.status, detail.slice(0, 600));
    res.statusCode = 503;
    return res.end(/customer_verification|credit card/i.test(detail) ? 'AQ AI is getting ready and will be switched on very soon. The summary and key points above have the main facts for now.' : 'AQ AI could not answer right now. Please try again in a moment.');
  }

  let full = '', buf = '';
  const dec = new TextDecoder();
  try {
    for await (const chunk of up.body) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') continue;
        try { const t = JSON.parse(data).choices?.[0]?.delta?.content; if (t) { full += t; res.write(t); } } catch {}
      }
    }
  } catch (e) { console.error('ai stream', e); }
  if (!full) res.write('Sorry, AQ AI could not answer right now. Please try again.');
  // save one-tap answers so the next reader gets them instantly (before ending, so the function isn't frozen first)
  if (!fresh && full.length > 80 && /FOLLOWUPS:/.test(full)) {
    try { await rest('rpc/ai_cache_put', { method: 'POST', body: JSON.stringify({ p_secret: process.env.AQ_AI_SECRET || '', p_story: id, p_kind: kind, p_answer: full }) }); } catch {}
  }
  res.end();
};
