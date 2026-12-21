// Daily tournament crawler (Vercel cron, see vercel.json).
// 1. PickleBase RSS: every Malaysian pickleball tournament, structured, goes live straight away.
// 2. Google News search (English + Malay) for badminton / pickleball / tennis tournaments in Johor, Malaysia and Singapore:
//    an AI model pulls out only events with a clear date; those wait as "pending" until an admin approves them in /admin.
// 3. Web search (Firecrawl when FIRECRAWL_API_KEY is set, else DuckDuckGo) for Facebook / Instagram posts and
//    registration forms (Jotform, Google Forms): that's where most Johor club tournaments are announced. Also "pending".
// Facebook and Instagram can't be read directly; public posts reach us through these searches.
const DB = 'https://phucvubabltiicbyynxj.supabase.co/rest/v1/';
const KEY = 'sb_publishable_xKWRbMXn5vKRTHiN0g8HkQ_SiP2bZjM';
const MODELS = (process.env.AQ_AI_MODELS || 'anthropic/claude-haiku-5.5,anthropic/claude-haiku-4.5,google/gemini-3.5-flash-lite,google/gemini-2.5-flash-lite,deepseek/deepseek-v4-flash').split(',').map((m) => m.trim()).filter(Boolean);
const QUERIES = [
  'Johor badminton tournament', 'Johor Bahru badminton championship registration', 'kejohanan badminton Johor',
  'Johor pickleball tournament', 'Malaysia badminton open tournament registration', 'Malaysia pickleball tournament 2027',
  'Singapore badminton tournament registration', 'Johor tennis tournament',
];

const dec = (s) => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (x, t) => dec((new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`).exec(x) || [])[1]);
const items = (xml) => (String(xml).match(/<item>[\s\S]*?<\/item>/g) || []);
// SHOUTED TITLES -> Title Case, keeping acronyms (DUPR, DDPSC, PCKT) and not capitalising after apostrophes
const KEEP = new Set(['DUPR', 'BWF', 'BAM', 'JHBA', 'SEA', 'KL', 'JB', 'MY', 'SG', 'ATP', 'PJ', 'MPA', 'U18', 'U15', 'U12']);
const word = (w) => (KEEP.has(w) || !/[AEIOUY]/.test(w.replace(/[^A-Z]/g, '')) && /[A-Z]{2}/.test(w)) ? w : w.charAt(0) + w.slice(1).toLowerCase();
const titleCase = (t) => (t === t.toUpperCase() && /[A-Z]{4}/.test(t)) ? t.split(/(\s+)/).map((w) => /\S/.test(w) ? word(w) : w).join('') : t;
const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);

async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AQTimesBot/1.0; +https://aqtimes.news/about)' }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.text();
}

async function picklebase() {
  const out = [];
  for (const it of items(await get('https://events.thepicklebase.com/feed.xml'))) {
    const title = titleCase(tag(it, 'title').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '').replace(/\s+/g, ' ').trim());
    const link = tag(it, 'link');
    const m = /tournament at (.+?), starting (\d{4}-\d{2}-\d{2})/i.exec(tag(it, 'description'));
    if (!title || !link || !m || m[2] < today()) continue;
    const parts = m[1].split(',').map((s) => s.trim()).filter(Boolean);
    const state = parts.length > 1 ? parts[parts.length - 1] : '';
    const city = parts.length > 2 ? parts[parts.length - 2] : parts[0] || '';
    const venue = parts[0] || '';
    const realCity = city && city.toLowerCase() !== venue.toLowerCase() ? city.replace(/\b\w/g, (c) => c.toUpperCase()) : '';
    out.push({ title, sport: 'pickleball', level: 'community', start_date: m[2], city: realCity, state, country: 'MY', venue,
      description: `Pickleball tournament${venue ? ' at ' + venue : ''}${realCity && realCity !== venue ? ', ' + realCity : ''}. Divisions, fees and deadline on the registration page.`,
      reg_url: link, info_url: link, source_url: link, status: 'published' });
  }
  return out;
}

async function news() {
  const seen = new Set(), out = [];
  const feeds = await Promise.allSettled(QUERIES.map((q) => get(`https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:30d')}&hl=en-MY&gl=MY&ceid=MY:en`)));
  for (const f of feeds) if (f.status === 'fulfilled') for (const it of items(f.value).slice(0, 12)) {
    const t = tag(it, 'title'), l = tag(it, 'link');
    if (!t || seen.has(t)) continue; seen.add(t);
    out.push({ title: t, link: l, date: tag(it, 'pubDate'), source: tag(it, 'source'), snippet: tag(it, 'description').slice(0, 300) });
  }
  return out.slice(0, 60);
}

const WEB_QUERIES = [
  'badminton tournament Johor 2027 registration', 'kejohanan badminton Johor 2027', '柔佛 羽毛球 比赛 2027 报名',
  'pickleball tournament Johor 2027', 'site:form.jotform.com badminton Johor', 'site:facebook.com badminton tournament Johor 2027 registration',
  'site:instagram.com badminton tournament Johor Bahru 2027',
];
async function webSearch(q) {
  if (process.env.FIRECRAWL_API_KEY) {
    const r = await fetch('https://api.firecrawl.dev/v2/search', { method: 'POST', headers: { Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: q, limit: 10, tbs: 'qdr:m', location: 'Malaysia' }), signal: AbortSignal.timeout(15000) });
    const j = await r.json();
    return ((j.data && (j.data.web || j.data)) || []).map((x) => ({ title: x.title || '', link: x.url || '', snippet: (x.description || '').slice(0, 400) }));
  }
  const html = await get(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}&kl=my-en&df=m`);
  const out = [];
  for (const m of html.matchAll(/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g)) {
    let link = m[1].replace(/&amp;/g, '&');
    const u = /[?&]uddg=([^&]+)/.exec(link); if (u) link = decodeURIComponent(u[1]);
    if (link.startsWith('//')) link = 'https:' + link;
    out.push({ title: dec(m[2]), link, snippet: dec(m[3]).slice(0, 400) });
  }
  return out;
}
async function web() {
  const seen = new Set(), out = [];
  const res = await Promise.allSettled(WEB_QUERIES.map(webSearch));
  for (const r of res) if (r.status === 'fulfilled') for (const it of r.value.slice(0, 10)) {
    if (!it.link || seen.has(it.link) || !/\b(202[6-9])\b|registration|register|daftar|报名/i.test(it.title + ' ' + it.snippet)) continue;
    seen.add(it.link); out.push(it);
  }
  return out.slice(0, 50);
}

async function ai(token, messages) {
  for (const model of MODELS) {
    try {
      const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, max_tokens: 3000, temperature: 0 }), signal: AbortSignal.timeout(40000) });
      if (!r.ok) continue;
      const j = await r.json();
      const txt = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (txt) return txt;
    } catch {}
  }
  return '';
}

async function extract(token, list) {
  if (!list.length || !token) return [];
  const sys = `You extract UPCOMING racket-sport tournaments (badminton, pickleball, tennis) from news headlines. Today is ${today()}.
Only include an event when the headline or snippet names the tournament AND gives (or clearly implies) its date, and the date is today or later. Never guess a date. Skip results, match reports, player news and past events.
Items may be news headlines, Facebook/Instagram posts or registration forms. Fill fee, reg_deadline and contact only when the text states them.
Return JSON only: {"events":[{"title":"","sport":"badminton|pickleball|tennis","level":"community|state|national|international|world","start_date":"YYYY-MM-DD","end_date":"YYYY-MM-DD or empty","city":"","state":"","country":"ISO2","venue":"","organizer":"","description":"one factual sentence","fee":"","reg_deadline":"YYYY-MM-DD or empty","contact":"","info_url":"the item's link"}]}. If none, {"events":[]}.`;
  const txt = await ai(token, [{ role: 'system', content: sys }, { role: 'user', content: JSON.stringify(list) }]);
  try {
    const j = JSON.parse((/\{[\s\S]*\}/.exec(txt) || ['{}'])[0]);
    return (j.events || []).filter((e) => e.title && /^\d{4}-\d{2}-\d{2}$/.test(e.start_date || '') && e.start_date >= today())
      .map((e) => {
        const link = e.info_url || '';
        const isForm = /jotform\.com|forms\.gle|docs\.google\.com\/forms|forms\.office\.com|ticket2u|eventbrite|thepicklebase/i.test(link);
        return { ...e, end_date: /^\d{4}-\d{2}-\d{2}$/.test(e.end_date || '') ? e.end_date : '', reg_deadline: /^\d{4}-\d{2}-\d{2}$/.test(e.reg_deadline || '') ? e.reg_deadline : '',
          country: String(e.country || 'MY').toUpperCase().slice(0, 2), reg_url: isForm ? link : '', source_url: link, status: 'pending' };
      });
  } catch { return []; }
}

async function ingest(rows) {
  if (!rows.length) return { added: 0, skipped: 0 };
  const r = await fetch(DB + 'rpc/events_ingest', { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_secret: process.env.AQ_AI_SECRET || '', p_rows: rows }) });
  return r.ok ? r.json() : { error: r.status };
}

module.exports = async (req, res) => {
  const auth = req.headers.authorization || '';
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) { res.statusCode = 401; return res.end('unauthorized'); }
  const token = process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
  const report = {};
  try { report.picklebase = await ingest(await picklebase()); } catch (e) { report.picklebase = { error: String(e.message || e) }; }
  const [n, w] = await Promise.all([news().catch(() => []), web().catch((e) => { report.webError = String(e.message || e); return []; })]);
  report.newsItems = n.length; report.webItems = w.length; report.webSource = process.env.FIRECRAWL_API_KEY ? 'firecrawl' : 'duckduckgo';
  const [en, ew] = await Promise.all([extract(token, n), extract(token, w)]);
  try { report.news = await ingest(en); } catch (e) { report.news = { error: String(e.message || e) }; }
  try { report.web = await ingest(ew); } catch (e) { report.web = { error: String(e.message || e) }; }
  console.log('crawl-events', JSON.stringify(report));
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(report));
};
