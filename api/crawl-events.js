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
    return (j.events || []).filter((e) => e.title && /^\d{4}-\d{2}-\d{2}$/.test(e.start_date || '') && e.start_date > today())
      .map((e) => {
        const link = e.info_url || '';
        const isForm = /jotform\.com|forms\.gle|docs\.google\.com\/forms|forms\.office\.com|ticket2u|eventbrite|thepicklebase/i.test(link);
        return { ...e, end_date: /^\d{4}-\d{2}-\d{2}$/.test(e.end_date || '') ? e.end_date : '', reg_deadline: /^\d{4}-\d{2}-\d{2}$/.test(e.reg_deadline || '') ? e.reg_deadline : '',
          country: String(e.country || 'MY').toUpperCase().slice(0, 2), reg_url: isForm ? link : '', source_url: link, status: 'published' };
      });
  } catch { return []; }
}

async function ingest(rows) {
  if (!rows.length) return { added: 0, skipped: 0 };
  const r = await fetch(DB + 'rpc/events_ingest', { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_secret: process.env.AQ_AI_SECRET || '', p_rows: rows }) });
  return r.ok ? r.json() : { error: r.status };
}


// ---------- enrich: read each event's official page and fill in categories, fees, spots, time, prize ----------
const rest = (path, opt = {}) => fetch(DB + path, { ...opt, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(opt.headers || {}) } }).then((r) => r.ok ? r.json() : Promise.reject(new Error('db ' + r.status)));
const rpc = (fn, body) => rest('rpc/' + fn, { method: 'POST', body: JSON.stringify({ p_secret: process.env.AQ_AI_SECRET || '', ...body }) });
const GENERIC = /corporate\.bwfbadminton\.com\/events\/calendar|news\.google\.com/i;
const pageText = (html) => String(html).replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d)[^>]*>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ').replace(/<a [^>]*href="([^"]+)"[^>]*>/gi, ' [$1] ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
function json(txt) { try { return JSON.parse((/\{[\s\S]*\}/.exec(txt || '') || ['{}'])[0]); } catch { return {}; } }

// page text: through Firecrawl when a key is set (gets past bot walls, renders JS), else a plain fetch
async function readPage(url) {
  if (process.env.FIRECRAWL_API_KEY) {
    try {
      const r = await fetch('https://api.firecrawl.dev/v2/scrape', { method: 'POST', headers: { Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, formats: ['markdown'], onlyMainContent: true, maxAge: 86400000 }), signal: AbortSignal.timeout(25000) });
      const j = await r.json();
      const md = j && j.data && j.data.markdown;
      if (md) return md;
    } catch {}
  }
  return pageText(await get(url));
}
async function enrichOne(token, e) {
  const url = [e.source_url, e.reg_url, e.info_url].find((u) => /^https?:\/\//.test(u || '') && !GENERIC.test(u) && !/facebook\.com|instagram\.com|threads\./i.test(u));
  let patch = {};
  if (url) {
    try {
      const text = (await readPage(url)).slice(0, 14000);
      const sys = `You read a sports tournament web page and pull out facts for a listings site. Use ONLY what the page states; leave a field empty if it is not stated. Never invent numbers.
Return JSON only: {"divisions":[{"name":"category / division name","fee":"e.g. RM238 per pair","spots":"e.g. 32 pairs, or empty"}],"fee":"short fee summary, e.g. RM88–RM338 per pair","prize":"prize pool if stated","start_time":"e.g. 8.00am","capacity":"total entries/slots if stated","categories":"one line listing the category types, e.g. Men's/Women's/Mixed doubles, U10–U12 juniors","contact":"name and phone if stated","organizer":"organising club, company or association if stated","reg_deadline":"YYYY-MM-DD if stated","reg_url":"the direct registration link if the page links to one","description":"2 factual sentences summarising the tournament","sponsors":["brand or company names the page lists as sponsors, partners or prize sponsors"],"entries":"number of players/pairs/teams registered or expected, if stated"}`;
      patch = json(await ai(token, [{ role: 'system', content: sys }, { role: 'user', content: `Tournament: ${e.title}\nPage: ${url}\n\n${text}` }]));
      if (Array.isArray(patch.divisions)) patch.divisions = patch.divisions.filter((d) => d && d.name).slice(0, 40).map((d) => ({ name: String(d.name).slice(0, 120), fee: String(d.fee || '').slice(0, 40), spots: String(d.spots || '').slice(0, 40) }));
      if (Array.isArray(patch.sponsors)) patch.sponsors = patch.sponsors.map((x) => String(x || '').trim().slice(0, 60)).filter(Boolean).slice(0, 12); else delete patch.sponsors;
      if (patch.entries != null) patch.entries = String(patch.entries).slice(0, 60);
      if (!patch.organizer && /thepicklebase/.test(url) && e.venue) patch.organizer = e.venue.split(' - ')[0].trim();
    } catch {}
  }
  await rpc('events_enrich', { p_id: e.id, p_patch: patch });
  return { id: e.id, title: e.title, got: Object.keys(patch).filter((k) => patch[k] && (!Array.isArray(patch[k]) || patch[k].length)) };
}
async function enrich(token, n = 6) {
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const list = await rest(`events?select=id,title,venue,source_url,reg_url,info_url&status=eq.published&enriched_at=is.null&history=eq.false&start_date=gte.${today}&order=start_date.asc&limit=${n}`);
  return Promise.all(list.map((e) => enrichOne(token, e).catch((err) => ({ id: e.id, error: String(err.message || err) }))));
}

// ---------- AQ Trust: how much of a public track record an organiser has ----------
const SOCIAL = /facebook\.com|instagram\.com|threads\.|tiktok\.com|youtube\.com|x\.com|twitter\.com|linkedin\.com|wa\.me|whatsapp/i;
const PLATFORMS = /thepicklebase|sportssync|ticket2u|eventbrite|bwfbadminton|ltam\.my|jotform|forms\.gle|google\.com\/forms/i;
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
async function trustOne(token, o) {
  const evs = await rest(`events?select=title,start_date,reg_url,info_url,contact,sport,history&organizer_id=eq.${o.id}&limit=200`);
  const sport = (evs.find((x) => x.sport && x.sport !== 'multi') || {}).sport || 'badminton';
  const [a, b, newsXml] = await Promise.all([
    webSearch(`"${o.name}"`).catch(() => []), webSearch(`${o.name} ${sport} tournament`).catch(() => []),
    get(`https://news.google.com/rss/search?q=${encodeURIComponent('"' + o.name + '"')}&hl=en-MY&gl=MY&ceid=MY:en`).catch(() => ''),
  ]);
  if (!a.length && !b.length) return { name: o.name, skipped: 'web search unavailable: add FIRECRAWL_API_KEY in Vercel' };
  const seen = new Set(), results = [];
  for (const r of a.concat(b)) if (r.link && !seen.has(r.link)) { seen.add(r.link); results.push(r); }
  const words = o.name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/club|sports?|badminton|pickleball|tennis|malaysia|johor|the|and|association/.test(w));
  const mentions = results.filter((r) => words.length ? words.some((w) => (r.title + ' ' + r.snippet).toLowerCase().includes(w)) : (r.title + ' ' + r.snippet).toLowerCase().includes(o.name.toLowerCase()));
  const domains = new Set(mentions.map((r) => host(r.link)).filter(Boolean));
  const website = (mentions.find((r) => !SOCIAL.test(r.link) && words.some((w) => host(r.link).includes(w))) || {}).link || '';
  const facebook = (mentions.find((r) => /facebook\.com/.test(r.link)) || {}).link || '';
  const instagram = (mentions.find((r) => /instagram\.com/.test(r.link)) || {}).link || '';
  const news = items(newsXml).length;
  const usesPlatform = evs.some((x) => PLATFORMS.test((x.reg_url || '') + ' ' + (x.info_url || '')));
  const hasContact = evs.some((x) => x.contact);
  // what the web says, plus past tournaments it mentions
  const sys = `You check the public footprint of a sports tournament organiser for a community listings site. Today is ${today()}. Use only the search results given.
Return JSON only: {"summary":"2 neutral, factual sentences on what is publicly known about this organiser (what they run, where, since when if stated). If little is found, say so plainly. No praise, no accusations.","kind":"club|venue|company|community|organiser","past_events":[{"title":"","start_date":"YYYY-MM-DD","sport":"badminton|pickleball|tennis","city":"","state":"","country":"ISO2","venue":"","source_url":""}]}.
past_events: only tournaments this organiser ran BEFORE today, within the last 3 years, with a date stated in the result. Never guess dates.`;
  const ai1 = json(await ai(token, [{ role: 'system', content: sys }, { role: 'user', content: JSON.stringify({ organiser: o.name, results: mentions.slice(0, 25) }) }]));
  const past = (Array.isArray(ai1.past_events) ? ai1.past_events : []).filter((p) => p.title && /^\d{4}-\d{2}-\d{2}$/.test(p.start_date || '') && p.start_date < today()).slice(0, 12)
    .map((p) => ({ ...p, organizer: o.name, history: true, country: String(p.country || 'MY').toUpperCase().slice(0, 2), source_url: p.source_url || '', status: 'published' }));
  const pastCount = evs.filter((x) => x.history || x.start_date < today()).length + past.length;
  const score = Math.round(20 + Math.min(20, domains.size * 2) + (website ? 10 : 0) + (facebook ? 5 : 0) + (instagram ? 5 : 0) + Math.min(10, news * 2) + Math.min(15, pastCount * 3) + (usesPlatform ? 10 : 0) + (hasContact ? 5 : 0));
  const level = score >= 70 ? 'established' : score >= 50 ? 'known' : 'new';
  const signals = { sites: domains.size, website: !!website, facebook: !!facebook, instagram: !!instagram, news, past_events: pastCount, upcoming: evs.filter((x) => !x.history && x.start_date >= today()).length, platform: usesPlatform, contact: hasContact, checked: today() };
  if (past.length) await ingest(past).catch(() => {});
  await rpc('organizer_trust_save', { p_id: o.id, p_patch: { trust_score: score, trust_level: level, signals, summary: String(ai1.summary || '').slice(0, 800), website, facebook, instagram } });
  return { name: o.name, score, level, past: past.length };
}
async function trust(token, n = 3) {
  const list = await rest(`organizers?select=id,name&kind=neq.official&or=(checked_at.is.null,checked_at.lt.${new Date(Date.now() - 30 * 864e5).toISOString()})&order=checked_at.asc.nullsfirst&limit=${n}`);
  return Promise.all(list.map((o) => trustOne(token, o).catch((err) => ({ name: o.name, error: String(err.message || err) }))));
}

// ---------- RallySport: weekly-checked calendar of Malaysian and Singapore badminton tournaments ----------
async function rallysport(token) {
  const now = new Date(Date.now() + 8 * 3600e3);
  const months = [0, 1, 2, 3].map((i) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1)); return d.toISOString().slice(0, 7); });
  const pages = months.flatMap((m) => [['malaysia', 'MY', m], ['singapore', 'SG', m]]);
  const res = await Promise.all(pages.map(async ([c, cc, m]) => {
    let text = '';
    try { text = (await readPage(`https://www.rallysport.app/badminton-tournaments/${c}/${m}`)).slice(0, 15000); } catch { return []; }
    if (!/tournament/i.test(text)) return [];
    const sys = `This is RallySport's calendar of badminton tournaments in ${c === 'malaysia' ? 'Malaysia' : 'Singapore'} for ${m} (year-month). Each entry shows day(s), name, organiser · venue · city/state · fee, entry status and closing date, and a link [url].
Return JSON only: {"events":[{"title":"","organizer":"","venue":"","city":"","state":"","start_date":"YYYY-MM-DD","end_date":"YYYY-MM-DD or empty","fee":"e.g. From MYR 80 per player","reg_deadline":"YYYY-MM-DD or empty","info_url":"the entry's rallysport event link","entries_closed":false}]}. Closing dates without a year fall before the event date. Use only what is shown.`;
    const j = json(await ai(token, [{ role: 'system', content: sys }, { role: 'user', content: text }]));
    return (j.events || []).filter((e) => e.title && /^\d{4}-\d{2}-\d{2}$/.test(e.start_date || '') && e.start_date >= today()).map((e) => ({
      title: e.title, sport: 'badminton', level: 'community', start_date: e.start_date, end_date: /^\d{4}-\d{2}-\d{2}$/.test(e.end_date || '') ? e.end_date : '',
      city: e.city || '', state: e.state || (cc === 'SG' ? '' : ''), country: cc, venue: e.venue || '', organizer: e.organizer || '', fee: e.fee || '',
      reg_deadline: /^\d{4}-\d{2}-\d{2}$/.test(e.reg_deadline || '') ? e.reg_deadline : '', info_url: /^https:\/\/www\.rallysport\.app\//.test(e.info_url || '') ? e.info_url : `https://www.rallysport.app/badminton-tournaments/${c}/${m}`,
      source_url: /^https:\/\/www\.rallysport\.app\//.test(e.info_url || '') ? e.info_url : '',
      description: `${e.entries_closed ? 'Entries closed. ' : ''}Badminton tournament${e.venue ? ' at ' + e.venue : ''}${e.city ? ', ' + e.city : ''}${e.organizer ? ', organised by ' + e.organizer : ''}.`, status: 'published',
    }));
  }));
  const rows = res.flat();
  return { found: rows.length, ...(await ingest(rows)) };
}

// ---------- Organiser Hub insights: market stats per area x sport, plus a labelled AQ AI view ----------
const ORG = require('./_lib/organise.js');
async function insights(token) {
  const [events, orgs] = await Promise.all([
    rest('events?select=id,title,sport,level,start_date,end_date,city,state,country,venue,organizer,organizer_id,description,fee,prize,status,divisions,start_time,capacity,categories,history,reg_deadline,sponsors,entries&status=eq.published&limit=5000'),
    rest('organizers?select=id,name,trust_level&limit=2000'),
  ]);
  const complete = (messages) => ai(token, messages);
  const rows = [], out = {};
  for (const area of Object.keys(ORG.AREAS)) for (const sport of Object.keys(ORG.SPORTS)) {
    const stats = ORG.computeStats(events, orgs, area, sport);
    let view = {};
    // the AI view for the headline combinations only (keeps the run inside the time limit)
    if (token && stats.n >= 3 && (sport === 'all' || area === 'johor')) view = await ORG.aiView(complete, stats).catch(() => ({}));
    rows.push({ id: `${area}:${sport}`, area, sport, stats, ai: view });
    out[`${area}:${sport}`] = { n: stats.n, ai: !!view.summary };
  }
  await rpc('organizer_insights_save', { p_rows: rows });
  return out;
}

module.exports = async (req, res) => {
  const auth = req.headers.authorization || '';
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) { res.statusCode = 401; return res.end('unauthorized'); }
  const token = process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
  const report = {};
  const task = (new URL(req.url, 'https://aqtimes.news').searchParams.get('task')) || 'find';
  if (task === 'enrich' || task === 'trust' || task === 'rallysport' || task === 'insights') {
    try { report[task] = task === 'enrich' ? await enrich(token) : task === 'trust' ? await trust(token) : task === 'insights' ? await insights(token) : await rallysport(token); } catch (e) { report.error = String(e.message || e); }
    console.log('crawl-events', task, JSON.stringify(report));
    res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store');
    return res.end(JSON.stringify(report));
  }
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
