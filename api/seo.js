// The AQ Times — server-rendered pages for search engines and AI crawlers.
// Google's first pass and most AI crawlers (ChatGPT, Claude, Perplexity) don't run JavaScript,
// so every public page is rendered here as plain HTML with structured data, then the app
// takes over in the browser. Also serves sitemap.xml, feed.xml (RSS) and llms.txt.
// Cached at the edge for 2 minutes and served stale while refreshing, so it stays fast.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const SITE = 'https://aqtimes.news';
const GUIDE = require('./_lib/guide.js');
const ORG_HUB = require('./_lib/organise.js');
const DB = 'https://phucvubabltiicbyynxj.supabase.co/rest/v1/';
const KEY = 'sb_publishable_xKWRbMXn5vKRTHiN0g8HkQ_SiP2bZjM'; // public read-only key (row level security applies)
const TZ = 'Asia/Kuala_Lumpur';
const SPORTS = {
  badminton: { cat: 'bad', name: 'Badminton', blurb: 'Badminton news from Johor, Malaysia and Singapore: BAM, BWF tour results, Malaysian shuttlers and local clubs.' },
  pickleball: { cat: 'pickleball', name: 'Pickleball', blurb: 'Pickleball news from Johor, Malaysia and Singapore: tournaments, courts, clubs and the Malaysia Pickleball Association.' },
  tennis: { cat: 'tennis', name: 'Tennis', blurb: 'Tennis news for Malaysian and Singaporean fans: local players, ATP and WTA results and events in the region.' },
};
const SLUG_OF = { bad: 'badminton', pickleball: 'pickleball', tennis: 'tennis' };
const ORG = {
  '@type': 'NewsMediaOrganization',
  '@id': SITE + '/#org',
  name: 'The AQ Times',
  url: SITE + '/',
  logo: { '@type': 'ImageObject', url: SITE + '/icon-512.png', width: 512, height: 512 },
  description: 'The notice board and sports news page of the AQ Smash community in Johor Bahru, Malaysia.',
  areaServed: [{ '@type': 'City', name: 'Johor Bahru' }, { '@type': 'State', name: 'Johor' }, { '@type': 'Country', name: 'Malaysia' }],
  parentOrganization: { '@id': SITE + '/#aqsmash' },
  knowsAbout: ['Badminton', 'Pickleball', 'Tennis', 'Johor Bahru sports', 'Malaysian badminton'],
  contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', telephone: '+60179172133', areaServed: 'MY', availableLanguage: ['en', 'ms', 'zh'] },
  // Google News transparency: who publishes, how stories are made, how to ask for a correction (sections of /about)
  publishingPrinciples: SITE + '/about#editorial',
  correctionsPolicy: SITE + '/about#corrections',
};
const AQSMASH = {
  '@type': 'SportsOrganization', '@id': SITE + '/#aqsmash', name: 'AQ Smash', url: 'https://aqsmash.com/', sameAs: ['https://aqsmash.com/'],
  sport: ['Badminton', 'Pickleball', 'Tennis'], description: 'Racket sports community, events and retail in Johor Bahru, Malaysia: home of the 4,000+ member AmpQuartz Badminton Club and operator of the PRIND flagship and Malaysia\'s first Kumpoo flagship store in Mount Austin.',
  location: { '@type': 'Place', name: 'Mount Austin, Johor Bahru', address: { '@type': 'PostalAddress', addressLocality: 'Johor Bahru', addressRegion: 'Johor', addressCountry: 'MY' } },
};
const WA = '60179172133';
const COMMUNITY = 'https://chat.whatsapp.com/GioKCxFS8u6Cd5WAzLh8gy'; // AQ Smash WhatsApp community: where every "Join" button goes
const waLink = (msg) => `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
const VENUES = ['Austin Sports Hub', 'Rally 7', 'Bubble Sports'];
// questions people (and AI assistants) ask; shown on the page and marked up as FAQPage
const FAQ = {
  about: [
    ['What is The AQ Times?', 'The AQ Times (aqtimes.news) is the free notice board and sports news page of the AQ Smash community in Johor Bahru, Malaysia. It shows official AQ Smash announcements plus badminton, pickleball and tennis news from Johor, Malaysia and Singapore, updated through the day with Johor stories first.'],
    ['Who runs The AQ Times?', 'The AQ Times is published by AQ Smash in Johor Bahru, Malaysia, for its racket sports community. AQ Smash announcements are written by the AQ Smash team; news items are short summaries of an outlet\'s article, with the outlet named and linked on each story.'],
    ['How often is The AQ Times updated?', 'News is collected automatically several times an hour. AQ Smash announcements appear the moment the team posts them, and the app shows new stories live without refreshing.'],
    ['What is AQ Smash?', 'AQ Smash is a racket sports community, events and retail brand in Johor Bahru, Malaysia. It is home of the AmpQuartz Badminton Club (4,000+ members), runs the premium PRIND flagship store and Malaysia\'s first Kumpoo flagship store in Mount Austin, and works with the Johor Badminton Association (JHBA) and PROTECH to support Johor state players and the community. Its AQ KOL creator team makes content for brands and businesses.'],
    ['How do I join AQ Smash or the AmpQuartz Badminton Club?', 'Join the AQ Smash WhatsApp community (link on every page of The AQ Times) to get session times, membership details and upcoming events, or message AQ Smash on WhatsApp at +60 17-917 2133.'],
    ['Can I install The AQ Times as an app?', 'Yes. Open aqtimes.news on your phone and choose "Add to Home Screen" (iPhone) or "Install app" (Android). It works like an app and is free.'],
  ],
  badminton: [
    ['Where can I play badminton in Johor Bahru?', `The AmpQuartz Badminton Club, part of AQ Smash, runs social badminton sessions in Johor Bahru at ${VENUES.slice(0, -1).join(', ')} and ${VENUES.at(-1)}. Message AQ Smash on WhatsApp at +60 17-917 2133 for session times.`],
    ['Where can I find the latest Malaysian badminton news?', 'The AQ Times badminton page collects Malaysian, Johor and Singapore badminton news through the day, including BAM, BWF World Tour results and Malaysian shuttlers, with a short summary and key points for each story.'],
    ['Is there a badminton community in Johor Bahru I can join?', 'Yes. AQ Smash and the AmpQuartz Badminton Club welcome players of all levels in Johor Bahru, from family and recreational players to competitive players. Message +60 17-917 2133 on WhatsApp to join.'],
  ],
  pickleball: [
    ['Where can I find pickleball news in Malaysia?', 'The AQ Times pickleball page collects pickleball news from Johor, Malaysia and Singapore, including tournaments, new courts, clubs and the Malaysia Pickleball Association, with summaries and key points.'],
    ['How do I find pickleball players in Johor Bahru?', 'Message the AQ Smash community on WhatsApp at +60 17-917 2133. AQ Smash is growing its racket sports community in Johor Bahru beyond badminton into pickleball and tennis.'],
  ],
  tennis: [
    ['Where can I follow tennis news for Malaysian fans?', 'The AQ Times tennis page collects tennis news relevant to Malaysia and Singapore, including local players, ATP and WTA results and events in the region, with summaries and key points.'],
    ['Is there a tennis community in Johor Bahru?', 'AQ Smash is growing its racket sports community in Johor Bahru into tennis. Message +60 17-917 2133 on WhatsApp to hear about sessions and events.'],
  ],
};
const faqLd = (list) => ({ '@type': 'FAQPage', mainEntity: list.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const faqHtml = (list, heading = 'Questions people ask') => `<section class="seo-faq"><h2 class="seo-h2">${esc(heading)}</h2>${list.map(([q, a]) => `<details><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}</p></details>`).join('')}</section>`;

// ---------- helpers ----------
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const xml = (v) => String(v ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const day = (d) => new Date(d).toLocaleDateString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });
const dayTime = (d) => `${day(d)}, ${new Date(d).toLocaleTimeString('en-GB', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?(am|pm)$/i, (m, x) => ' ' + x.toUpperCase())} MYT`;
const longDate = () => new Date().toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase();
const slugify = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'update';
const updateUrl = (a) => `${SITE}/updates/${slugify(a.title)}-${a.id}`;
const sportSlug = (cat) => SLUG_OF[cat] || 'badminton';
const storyPath = (s) => `/news/${sportSlug(s.cat)}/${slugify(s.title)}-${s.id}`;
const storyUrl = (s) => SITE + storyPath(s);
const lines = (summary) => String(summary || '').split('\n').map((l) => l.trim()).filter(Boolean);
const lead = (summary) => (lines(summary).find((l) => !/^[•\-*]\s/.test(l)) || '');
const points = (summary) => lines(summary).filter((l) => /^[•\-*]\s/.test(l)).map((l) => l.replace(/^[•\-*]\s+/, ''));
const paras = (summary) => lines(summary).filter((l) => !/^[•\-*]\s/.test(l));
// only stories with a real summary get indexed; the rest stay reachable but noindex
const indexable = (s) => lead(s.summary).length >= 80;
const sportName = (cat) => (SPORTS[sportSlug(cat)] || SPORTS.badminton).name;
const iso = (d) => new Date(d).toISOString();// first sentence (not fooled by "No. 9", "Dr." or "U.S."), trimmed at a word boundary
const firstSentence = (t, max = 160) => {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  const m = /^(.{40,}?(?<!\b(?:No|Nos|Mr|Mrs|Ms|Dr|St|Jr|vs|Datuk|Dato|[A-Z]))[.!?])\s/.exec(s);
  const out = m ? m[1] : s;
  return out.length > max ? out.slice(0, max - 1).replace(/\s\S*$/, '') + '…' : out;
};

async function db(path) {
  const r = await fetch(DB + path, { headers: { apikey: KEY, Accept: 'application/json' } });
  if (!r.ok) throw new Error('db ' + r.status);
  return r.json();
}
// same duplicate filter as the app
const STOP = new Set('a an and are as at be been but by for from has have he her his in into is it its of on or our over she so than that the their them they this to up was were will with after before about against amid says said say new news latest today vs v how why what who when where which win wins won beat beats out off more most first second final finals open title round match matches game games set sets'.split(' '));
function tokens(t) { const o = new Set(); for (let w of String(t || '').toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/)) { if (!w || STOP.has(w) || (w.length < 3 && !/\d/.test(w))) continue; if (w.length > 4 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1); o.add(w); } return o; }
function similar(a, b) { if (!a.size || !b.size) return false; let i = 0; for (const w of a) if (b.has(w)) i++; const m = Math.min(a.size, b.size); return (m >= 3 && i / m >= 0.7) || i / (a.size + b.size - i) >= 0.5; }
function dedupe(list) { const kept = []; for (const s of list) { const t = tokens(s.title), at = new Date(s.news_at || s.created_at).getTime(); if (kept.some((k) => k.s.source_url === s.source_url || (Math.abs(k.at - at) <= 3 * 864e5 && similar(k.t, t)))) continue; kept.push({ s, t, at }); } return kept.map((k) => k.s); }

const stories = async (cat, limit = 60) => dedupe(await db(`stories?select=id,cat,title,summary,source,news_at,created_at,is_johor,image_url,source_url&status=eq.published&cat=${cat ? 'eq.' + cat : 'in.(bad,pickleball,tennis)'}&order=news_at.desc&limit=${limit}`));
const updates = async (limit = 50) => db(`announcements?select=id,tag,title,body,place,cta_label,cta_action,cta_target,img_url,featured,created_at,updated_at&live=eq.true&show_to=eq.Everyone&order=created_at.desc&limit=${limit}`);

function ctaHref(a) {
  const t = String(a.cta_target || '').trim();
  if (a.cta_action === 'whatsapp') { const d = t.replace(/[^\d]/g, ''); return d ? `https://wa.me/${d}?text=${encodeURIComponent(`Hi AQ Smash! I saw "${a.title}" on The AQ Times.`)}` : ''; }
  if ((a.cta_action === 'link' || a.cta_action === 'form' || a.cta_action === 'telegram') && t) return /^https?:\/\//i.test(t) ? t : 'https://' + t;
  return '';
}

// ---------- page shell for the standalone pages ----------
const NAV = [['/', 'Today'], ['/news/badminton', 'Badminton'], ['/news/pickleball', 'Pickleball'], ['/news/tennis', 'Tennis'], ['/tournaments', 'Tournaments'], ['/organise', 'Organisers'], ['/guide', 'Guide'], ['/updates', 'AQ Smash'], ['/about', 'About']];
const INDEX = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
// every page ends with a way into the community: search visitor -> AQ Smash member
const joinBox = () => `<aside class="seo-join"><b>Play with the AQ Smash community</b><p>Join 4,000+ members of the AmpQuartz Badminton Club. Social sessions in Johor Bahru at ${esc(VENUES.join(', '))}. Growing into pickleball and tennis too.</p><a class="btn" href="${COMMUNITY}" rel="noopener">Join our WhatsApp community</a></aside>`;
// Google shows about 155 characters of a description: cut at a word boundary so snippets never end mid-word
const clampDesc = (d) => { d = String(d || '').replace(/\s+/g, ' ').trim(); if (d.length <= 158) return d; const c = d.slice(0, 155); return c.slice(0, c.lastIndexOf(' ')).replace(/[,;:\-–(]+$/, '') + '…'; };
function page({ title, desc, path, body, json, robots = INDEX, image, type = 'website', published, modified, section, author, imageAlt }) {
  const url = SITE + path; desc = clampDesc(desc);
  return `<!doctype html>
<html lang="en-MY">
<head>
<meta charset="utf-8">
<!-- Google Tag Manager (GA4 is configured inside the container) -->
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
</script>
<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-5258VZTL"></script>
<!-- End Google Tag Manager -->
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${robots}">
<meta name="google-site-verification" content="UZJSIST-V1k7BvRyuqtWC33ZhHr2SMKAnRGZxHd-6U4" />
<link rel="canonical" href="${esc(url)}">
<meta name="theme-color" content="#12263F">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="The AQ Times">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image || SITE + '/share.png')}">
<meta property="og:image:alt" content="${esc(imageAlt || (image ? title : 'The AQ Times: your whole AQ day, on one page'))}">
<meta property="og:locale" content="en_MY">
${published ? `<meta property="article:published_time" content="${esc(published)}">\n<meta property="article:modified_time" content="${esc(modified || published)}">\n` : ''}${section ? `<meta property="article:section" content="${esc(section)}">\n` : ''}<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(image || SITE + '/share.png')}">
${author ? `<meta name="author" content="${esc(author)}">\n` : ''}<meta name="geo.region" content="MY-01">
<meta name="geo.placename" content="Johor Bahru">
<link rel="alternate" type="text/plain" title="LLM summary" href="${SITE}/llms.txt">
<link rel="alternate" type="application/rss+xml" title="The AQ Times" href="${SITE}/feed.xml">
<link rel="alternate" type="application/rss+xml" title="The AQ Times: Tournaments" href="${SITE}/tournaments/feed.xml">
<link rel="alternate" type="text/calendar" title="AQ Times tournaments calendar" href="${SITE}/tournaments.ics">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:ital,wght@0,600;0,700;0,800;0,900;1,800;1,900&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" media="print" onload="this.media='all'"><noscript><link href="https://fonts.googleapis.com/css2?family=Archivo:ital,wght@0,600;0,700;0,800;0,900;1,800;1,900&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet"></noscript>
<link rel="stylesheet" href="/assets/styles.css">
${(json || []).map(ld).join('\n')}
</head>
<body>
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-5258VZTL" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
<div class="app seo-page">
  <main class="scroll">
    <header class="mast">
      <div class="mast-top"><span>FOR THE AQ SPORTS COMMUNITY</span><span>${esc(longDate())}</span></div>
      <a href="/" class="wordmark" aria-label="The AQ Times home" style="text-decoration:none;color:inherit"><span class="the">THE</span><span class="aq">AQ</span><span class="slice">TIMES</span></a>
      <div class="rule"></div>
      <nav class="seo-nav" aria-label="Sections">${NAV.map(([h, l]) => `<a href="${h}"${path === h ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
    </header>
    <div class="pad">${body}${joinBox()}</div>
    <footer class="seo-foot">
      <p><b>The AQ Times</b> is the notice board and sports news page of the AQ Smash community in Johor Bahru, Malaysia. News updates automatically through the day; AQ Smash announcements are posted by the AQ Smash team.</p>
      <p><a href="/">Open the app</a> · <a href="/updates">AQ Smash updates</a> · <a href="/news">All sports news</a> · <a href="/tournaments">Tournaments</a> · <a href="/organise">Organiser Hub</a> · <a href="/guide">Badminton guide</a> · <a href="/about">About &amp; FAQ</a> · <a href="/feed.xml">RSS</a></p>
    </footer>
  </main>
  ${tabBar(path)}
</div>
<script>(function(){function f(){document.documentElement.style.setProperty("--app-h",window.innerHeight+"px")}f();addEventListener("resize",f);addEventListener("orientationchange",function(){setTimeout(f,300)})})();</script>${/data-planner|data-lead/.test(body) ? '<script type="module" src="/assets/organise.js?v=2"></script>' : ''}
</body>
</html>`;
}

const TAB_ICONS = {
  today: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/></svg>',
  news: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5h11l5 5v9z"/><path d="M8 13h8M8 16h5"/></svg>',
  events: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
  ann: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10v4h4l6 4V6L7 10H3z"/><path d="M17 9a4 4 0 0 1 0 6"/></svg>',
  me: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
};
// same bottom bar as the app, as links, so web pages never lose it
const tabOf = (path) => /^\/news/.test(path) ? 'news' : /^\/(tournaments|organisers)/.test(path) ? 'events' : /^\/updates/.test(path) ? 'ann' : path === '/' ? 'today' : '';
const tabBar = (path) => `<nav class="tabs" aria-label="Main" style="--n:5">${[['today', 'Today', '/'], ['news', 'News', '/?tab=news'], ['events', 'Events', '/?tab=events'], ['ann', 'Updates', '/?tab=ann'], ['me', 'Me', '/?tab=me']].map(([k, l, h]) => `<a href="${h}"${tabOf(path) === k ? ' aria-current="page"' : ''}><span class="ic">${TAB_ICONS[k]}</span>${l}</a>`).join('')}</nav>`;
const label = (t, sq = '') => `<div class="label"><span class="sq ${sq}"></span><span>${esc(t)}</span><span class="ln"></span></div>`;
const storyItem = (s, h = 'h3') => {
  const l = lead(s.summary);
  return `<article class="story"><span class="chip-row"><span class="ctag">${esc(sportName(s.cat).toUpperCase())}</span>${s.is_johor ? '<span class="jb">JOHOR</span>' : ''}</span>
  <a class="h" href="${esc(storyPath(s))}" data-act="story:${esc(s.id)}"><${h}>${esc(s.title)}</${h}></a>${l ? `<p class="teaser">${esc(firstSentence(l, 220))}</p>` : ''}
  <div class="src"><span>${esc(s.source || 'News')}</span><span class="ago"><time datetime="${esc(new Date(s.news_at || s.created_at).toISOString())}">${esc(day(s.news_at || s.created_at))}</time></span></div></article>`;
};
const updateItem = (a) => `<article class="story"><span class="chip-row"><span class="ctag" style="background:#43A055;color:#12263F">${esc(a.tag || 'UPDATE')}</span></span>
  <a class="h" href="${esc(updateUrl(a).replace(SITE, ''))}"><h3>${esc(a.title)}</h3></a><p class="teaser">${esc(firstSentence(a.body, 200))}</p>
  <div class="src"><span>AQ Smash${a.place ? ' · ' + esc(a.place) : ''}</span><span class="ago"><time datetime="${esc(new Date(a.created_at).toISOString())}">${esc(day(a.created_at))}</time></span></div></article>`;
const crumbs = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })) });

// ---------- pages ----------
async function home() {
  const shell = readFileSync(join(process.cwd(), 'shell.html'), 'utf8');
  let all = [], ups = [];
  try { [all, ups] = await Promise.all([stories(null, 40), updates(12)]); } catch { return shell; }
  const jb = all.filter((s) => s.is_johor), rest = all.filter((s) => !s.is_johor);
  const top = jb.concat(rest).slice(0, 12);
  let h = label('Top sports stories');
  h += top.slice(0, 1).map((s) => storyItem(s, 'h2')).join('');
  h += `<section class="g-home" aria-label="Badminton guide"><div class="g-cta-k">FREE GUIDE · THE AQ TIMES × AMPQUARTZ BADMINTON CLUB</div><h2>How badminton works in Malaysia</h2><p>BWF, BAM and JHBA explained, what Bakat Baru, Amatur, Semi-Pro and Open mean, and which tournament category is yours.</p><div class="g-chips"><span>Bakat Baru</span><span>Amatur</span><span>Semi-Pro</span><span>Pro / Open</span></div><div class="g-home-b"><a class="btn full" href="/guide">Read the guide</a><a class="btn ghost-w full" href="/guide/badminton-circuits-ranking-points">New: circuits &amp; ranking points ›</a><a class="btn ghost-w" href="/aq-times-badminton-guide.pdf?v=68676163" download>⬇ PDF</a><a class="btn ghost-w" href="${COMMUNITY}" rel="noopener">Join our group</a></div></section>` + ORG_HUB.promo(false);
  h += top.slice(1).map((s) => storyItem(s, 'h3')).join('');
  h += `<p class="hint" style="margin-top:10px">More: <a href="/news/badminton">badminton</a> · <a href="/news/pickleball">pickleball</a> · <a href="/news/tennis">tennis</a></p>`;
  try {
    const evs = (await eventsList(200)).sort((a, b) => (evJohor(b) - evJohor(a)) || a.start_date.localeCompare(b.start_date)).slice(0, 6);
    if (evs.length) h += label('Tournaments near Johor') + evs.map((e) => evItem(e)).join('') + `<p class="hint" style="margin-top:10px"><a href="/tournaments">All tournaments &amp; events</a> · <a href="/tournaments/badminton-johor">Badminton in Johor</a> · <a href="/tournaments/pickleball-johor">Pickleball in Johor</a></p>`;
  } catch {}
  if (ups.length) h += label('From AQ Smash', 'blue') + ups.slice(0, 6).map(updateItem).join('') + `<p class="hint" style="margin-top:10px"><a href="/updates">All AQ Smash updates</a></p>`;
  const json = [
    { '@context': 'https://schema.org', '@graph': [
      ORG, AQSMASH,
      { '@type': 'WebSite', '@id': SITE + '/#site', url: SITE + '/', name: 'The AQ Times', alternateName: ['AQ Times', 'aqtimes.news'], inLanguage: 'en-MY', publisher: { '@id': SITE + '/#org' } },
      { '@type': 'WebPage', '@id': SITE + '/#home', url: SITE + '/', name: 'The AQ Times: Johor badminton, pickleball & tennis news and AQ Smash updates', isPartOf: { '@id': SITE + '/#site' }, about: { '@id': SITE + '/#aqsmash' },
        dateModified: top[0] ? iso(top[0].news_at || top[0].created_at) : iso(Date.now()), speakable: { '@type': 'SpeakableSpecification', cssSelector: ['#view .story h2', '#view .story .teaser'] } },
      { '@type': 'ItemList', name: 'Top sports stories today', itemListElement: top.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: storyUrl(s), name: s.title })) },
    ] },
  ];
  return shell
    .replace('<div id="view" class="pad"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>', `<div id="view" class="pad" data-ssr="1">${h}</div>`)
    .replace('</head>', `<link rel="alternate" type="application/rss+xml" title="The AQ Times" href="${SITE}/feed.xml">
<link rel="alternate" type="application/rss+xml" title="The AQ Times: Tournaments" href="${SITE}/tournaments/feed.xml">
<link rel="alternate" type="text/calendar" title="AQ Times tournaments calendar" href="${SITE}/tournaments.ics">\n${json.map(ld).join('\n')}\n</head>`);
}

async function news(slug) {
  const sport = slug ? SPORTS[slug] : null;
  if (slug && !sport) return null;
  const list = await stories(sport ? sport.cat : null, 60);
  const jb = list.filter((s) => s.is_johor), rest = list.filter((s) => !s.is_johor);
  const name = sport ? sport.name : 'Sports';
  const title = sport ? `${name} News Johor & Malaysia Today | The AQ Times` : 'Johor & Malaysia Badminton, Pickleball and Tennis News | The AQ Times';
  const desc = sport ? sport.blurb + ' Updated through the day.' : 'Badminton, pickleball and tennis news from Johor, Malaysia and Singapore, updated through the day. Johor stories first.';
  const path = sport ? `/news/${slug}` : '/news';
  let h = `<h1 class="seo-h1">${esc(name)} news: Johor, Malaysia &amp; Singapore</h1><p class="p">${esc(sport ? sport.blurb : desc)} ${list.length} stories from the last few weeks, newest first.</p>`;
  if (jb.length) h += '<div class="group">IN JOHOR</div>' + jb.map((s) => storyItem(s)).join('');
  if (rest.length) h += `<div class="group">${jb.length ? 'MALAYSIA &amp; BEYOND' : 'LATEST'}</div>` + rest.map((s) => storyItem(s)).join('');
  if (!list.length) h += '<p class="p">No stories yet. New ones appear here through the day.</p>';
  h += `<p class="hint" style="margin-top:14px">Other sections: ${Object.entries(SPORTS).filter(([k]) => k !== slug).map(([k, v]) => `<a href="/news/${k}">${v.name}</a>`).join(' · ')}</p>`;
  const faq = slug ? FAQ[slug] : FAQ.badminton.slice(0, 1).concat(FAQ.pickleball.slice(0, 1), FAQ.tennis.slice(0, 1));
  h += faqHtml(faq);
  const updated = list[0] ? iso(list[0].news_at || list[0].created_at) : iso(Date.now());
  h = h.replace('</p>', ` <span class="muted">Last updated <time datetime="${updated}">${esc(day(updated))}</time>.</span></p>`);
  const json = [{ '@context': 'https://schema.org', '@graph': [
    ORG, AQSMASH,
    { '@type': 'CollectionPage', '@id': SITE + path, url: SITE + path, name: title, description: desc, inLanguage: 'en-MY', isPartOf: { '@id': SITE + '/#site' }, about: { '@type': 'Thing', name: `${name} in Johor and Malaysia` }, dateModified: updated,
      mainEntity: { '@type': 'ItemList', itemListElement: list.slice(0, 30).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: storyUrl(s), name: s.title })) } },
    faqLd(faq),
    crumbs(sport ? [['The AQ Times', '/'], ['News', '/news'], [name, path]] : [['The AQ Times', '/'], ['News', '/news']]),
  ] }];
  return page({ title, desc, path, body: h, json });
}

async function updatesList() {
  const ups = await updates(50);
  const title = 'AQ Smash Announcements & Updates, Johor Bahru | The AQ Times';
  const desc = 'Official announcements from AQ Smash in Johor Bahru: events, sessions, opportunities and community news for badminton and racket sports players.';
  let h = `<h1 class="seo-h1">AQ Smash updates</h1><p class="p">${esc(desc)}</p>` + (ups.length ? ups.map(updateItem).join('') : '<p class="p">No updates yet.</p>');
  const json = [{ '@context': 'https://schema.org', '@graph': [ORG,
    { '@type': 'CollectionPage', url: SITE + '/updates', name: title, description: desc, mainEntity: { '@type': 'ItemList', itemListElement: ups.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: updateUrl(a), name: a.title })) } },
    crumbs([['The AQ Times', '/'], ['AQ Smash updates', '/updates']])] }];
  return page({ title, desc, path: '/updates', body: h, json });
}

async function updateOne(slug) {
  const id = (UUID.exec(slug || '') || [])[1];
  if (!id) return null;
  const [a] = await db(`announcements?select=*&id=eq.${id}&live=eq.true&show_to=eq.Everyone`);
  if (!a) return null;
  const path = updateUrl(a).replace(SITE, '');
  if (`/updates/${slug}` !== path) return { redirect: path };
  const href = ctaHref(a);
  const desc = firstSentence(a.body, 155);
  const img = a.img_url && /^https:\/\//.test(a.img_url) ? a.img_url : '';
  let h = `<article class="seo-article"><span class="chip-row"><span class="ctag" style="background:#43A055;color:#12263F">${esc(a.tag || 'UPDATE')}</span></span>
    <h1 class="seo-h1">${esc(a.title)}</h1>
    <div class="byline"><b>By AQ Smash</b><span>·</span><time datetime="${esc(new Date(a.created_at).toISOString())}">${esc(dayTime(a.created_at))}</time>${a.place ? `<span>·</span><span>${esc(a.place)}</span>` : ''}</div>
    ${img ? `<figure class="seo-fig"><img class="seo-img" src="${esc(img)}" alt="${esc(a.title)}" fetchpriority="high" decoding="async" onerror="this.parentNode.remove()"><figcaption>Photo: AQ Smash</figcaption></figure>` : ''}
    ${String(a.body || '').split(/\n{2,}/).map((p) => `<p class="sum">${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}
    ${href ? `<p style="margin-top:16px"><a class="btn" href="${esc(href)}" rel="noopener">${esc(a.cta_label || 'Find out more')}</a></p>` : ''}
    <p class="hint" style="margin-top:16px"><a href="/updates">← All AQ Smash updates</a></p></article>`;
  const json = [{ '@context': 'https://schema.org', '@graph': [ORG,
    { '@type': 'NewsArticle', '@id': SITE + path + '#article', mainEntityOfPage: { '@type': 'WebPage', '@id': SITE + path }, url: SITE + path, headline: String(a.title).slice(0, 110), description: desc, articleBody: a.body,
      datePublished: new Date(a.created_at).toISOString(), dateModified: new Date(a.updated_at || a.created_at).toISOString(), inLanguage: 'en-MY', isAccessibleForFree: true, articleSection: 'AQ Smash',
      image: [img || SITE + '/share-wide.png'], author: { '@type': 'Organization', name: 'AQ Smash', url: 'https://aqsmash.com/' }, publisher: { '@id': SITE + '/#org' }, isPartOf: { '@id': SITE + '/#site' },
      speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.seo-h1', '.sum'] },
      contentLocation: a.place ? { '@type': 'Place', name: a.place } : { '@type': 'City', name: 'Johor Bahru' } },
    crumbs([['The AQ Times', '/'], ['AQ Smash updates', '/updates'], [a.title, path]])] }];
  return page({ title: `${a.title} | AQ Smash, The AQ Times`, desc, path, body: h, json, image: img || undefined, type: 'article', published: iso(a.created_at), modified: iso(a.updated_at || a.created_at), section: 'AQ Smash', author: 'AQ Smash', imageAlt: a.title });
}

const UUID = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const SPORT_EMOJI = { bad: '🏸', pickleball: '🏓', tennis: '🎾' };
const clipText = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : t; };
// WhatsApp / Telegram share links, written as the AmpQuartz Badminton Club, pointing back to this article
function shareLinks(s, d) {
  const url = (src) => `${storyUrl(s)}?utm_source=${src}&utm_medium=social&utm_campaign=aq_share`;
  const text = (bold) => [bold ? `*${d.hook}*` : d.hook, '', ...d.points.map((p) => `• ${p}`), ...(d.club ? ['', `💚 ${bold ? '*AmpQuartz Badminton Club:*' : 'AmpQuartz Badminton Club:'} ${d.club}`] : [])].join('\n');
  const wa = `https://wa.me/?text=${encodeURIComponent(`${text(true)}\n\nRead the full story 👉 ${url('whatsapp')}`)}`;
  const tg = `https://t.me/share/url?url=${encodeURIComponent(url('telegram'))}&text=${encodeURIComponent(text(false))}`;
  return `<div class="share" aria-label="Share this story"><span class="share-l">Share</span>
    <a class="share-b wa" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>
    <a class="share-b tg" href="${esc(tg)}" target="_blank" rel="noopener">Telegram</a></div>`;
}
async function storyOne(sport, slug) {
  const id = (UUID.exec(slug || '') || [])[1];
  if (!id) return null;
  const [s] = await db(`stories?select=id,cat,title,summary,source,source_url,news_at,created_at,published_at,is_johor,image_url&id=eq.${id}&status=eq.published`);
  if (!s) return null;
  const path = storyPath(s);
  if (`/news/${sport}/${slug}` !== path) return { redirect: path };
  const [relList, shareRows] = await Promise.all([stories(s.cat, 14), db(`story_ai?select=answer&story_id=eq.${s.id}&kind=eq.share`).catch(() => [])]);
  const related = relList.filter((x) => x.id !== s.id).slice(0, 6);
  let snip = null; try { snip = shareRows[0] && JSON.parse(shareRows[0].answer); } catch {}
  const l = lead(s.summary), pts = points(s.summary), more = paras(s.summary).slice(1);
  const name = sportName(s.cat), at = s.news_at || s.created_at;
  const img = s.image_url && /^https:\/\//.test(s.image_url) ? s.image_url : '';
  // the outlet's own article: linked on the page so the original reporting gets the credit and the click
  const srcUrl = /^https?:\/\//.test(s.source_url || '') ? s.source_url : '';
  const srcDirect = srcUrl && !/news\.google\.com/.test(srcUrl) ? srcUrl : '';
  let srcSite = ''; try { if (srcDirect) srcSite = new URL(srcDirect).origin + '/'; } catch {}
  const desc = snip && snip.hook ? clipText(`${snip.hook.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '')} ${snip.points && snip.points[0] ? '· ' + snip.points[0] : ''}`, 190)
    : l ? firstSentence(l, 155) : `${name} news: ${s.title}. Summary and key points on The AQ Times.`;
  const shareData = snip && snip.hook ? snip : { hook: `${SPORT_EMOJI[s.cat] || '🏸'} ${s.title}`, points: (pts.length ? pts : l ? [l] : []).slice(0, 3).map((p) => clipText(p, 150)),
    club: 'Shared by the AmpQuartz Badminton Club community in Johor Bahru. Follow Malaysian and Johor badminton with us on The AQ Times.' };
  let h = `<article class="seo-article"><span class="chip-row"><span class="ctag">${esc(name.toUpperCase())}</span>${s.is_johor ? '<span class="jb">JOHOR</span>' : ''}</span>
    <h1 class="seo-h1">${esc(s.title)}</h1>
    <div class="byline">${s.source ? `<b>${esc(s.source)}</b><span>·</span>` : ''}<time datetime="${esc(iso(at))}">${esc(dayTime(at))}</time></div>
    ${img ? `<figure class="seo-fig"><img class="seo-img" src="${esc(img)}" alt="${esc(s.title)}" fetchpriority="high" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.remove()">${s.source ? `<figcaption>Photo: ${esc(s.source)}</figcaption>` : ''}</figure>` : ''}
    <h2 class="seo-h2">Summary</h2>
    ${l ? `<p class="sum">${esc(l)}</p>` + more.map((p) => `<p class="sum">${esc(p)}</p>`).join('') : '<p class="sum">A summary for this story is being prepared. Open it in the app for the latest.</p>'}
    ${pts.length ? `<h2 class="seo-h2">Key points</h2><ul class="points">${pts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    ${s.source && l ? `<p class="credit">Summary by The AQ Times based on reporting by ${esc(s.source)}, ${esc(day(at))}.${srcUrl ? ` <a href="${esc(srcUrl)}" target="_blank" rel="noopener">Read the full story at ${esc(s.source)} ›</a>` : ''} · <a href="/about#editorial">How we make our summaries</a></p>` : ''}
    ${shareLinks(s, shareData)}
    <p style="margin-top:14px"><a class="btn sm" href="/#story-${esc(s.id)}">✦ Ask AQ AI about this story</a></p></article>`;
  if (related.length) h += `<h2 class="seo-h2" style="margin-top:22px">More ${esc(name.toLowerCase())} news</h2>` + related.map((x) => storyItem(x)).join('');
  h += `<p class="hint" style="margin-top:12px"><a href="/news/${sportSlug(s.cat)}">← All ${esc(name.toLowerCase())} news</a></p>`;
  const json = [{ '@context': 'https://schema.org', '@graph': [ORG,
    { '@type': 'NewsArticle', '@id': SITE + path + '#article', mainEntityOfPage: { '@type': 'WebPage', '@id': SITE + path }, url: SITE + path,
      headline: String(s.title).slice(0, 110), description: desc, articleSection: name, inLanguage: 'en-MY',
      datePublished: iso(at), dateModified: iso(s.published_at && new Date(s.published_at) > new Date(at) ? s.published_at : at), image: [img || SITE + '/share-wide.png'],
      author: s.source ? { '@type': 'Organization', name: s.source, ...(srcSite ? { url: srcSite } : {}) } : { '@type': 'Organization', name: 'The AQ Times', url: SITE + '/about' },
      publisher: { '@id': SITE + '/#org' }, isPartOf: { '@id': SITE + '/#site' }, isAccessibleForFree: true,
      ...(srcDirect ? { isBasedOn: srcDirect, citation: srcDirect } : {}),
      ...(l ? { abstract: l } : {}), ...(pts.length ? { articleBody: [l, ...pts].join(' ') } : {}),
      about: [{ '@type': 'Thing', name }, ...(s.is_johor ? [{ '@type': 'Place', name: 'Johor, Malaysia' }] : [])],
      speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.seo-h1', '.sum', '.points'] } },
    crumbs([['The AQ Times', '/'], ['News', '/news'], [name, `/news/${sportSlug(s.cat)}`], [s.title, path]])] }];
  return page({ title: `${s.title} | ${name} News, The AQ Times`, desc, path, body: h, json, image: img || undefined, type: 'article', published: iso(at), modified: iso(s.published_at && new Date(s.published_at) > new Date(at) ? s.published_at : at), section: name, author: s.source || 'The AQ Times', imageAlt: s.title,
    robots: indexable(s) ? INDEX : 'noindex, follow' });
}

async function about() {
  const title = 'About The AQ Times & AQ Smash, Johor Bahru | FAQ';
  const desc = 'The AQ Times is the free sports news page and notice board of AQ Smash, the racket sports community in Johor Bahru, Malaysia. How it works, who runs it and how to join.';
  let h = `<h1 class="seo-h1">About The AQ Times</h1>
    <p class="p">The AQ Times is the free notice board and sports news page of <b>AQ Smash</b>, the racket sports community in Johor Bahru, Malaysia. It puts everything the community needs on one page: official AQ Smash announcements, plus badminton, pickleball and tennis news from Johor, Malaysia and Singapore, with Johor stories first.</p>
    <h2 class="seo-h2">What you'll find</h2>
    <ul class="points"><li><a href="/updates">AQ Smash updates</a>: events, sessions, tournaments and opportunities, posted by the AQ Smash team.</li>
    <li><a href="/news/badminton">Badminton news</a>: BAM, BWF World Tour results, Malaysian and Singaporean shuttlers and Johor clubs.</li>
    <li><a href="/news/pickleball">Pickleball news</a> and <a href="/news/tennis">tennis news</a> for players in Malaysia and Singapore.</li>
    <li>A short summary and the key points of every story, with the original outlet credited.</li></ul>
    <h2 class="seo-h2">About AQ Smash</h2>
    <p class="p">AQ Smash is a racket sports community, events and retail brand in Johor Bahru. It is home of the <b>AmpQuartz Badminton Club</b>, with 4,000+ members and social badminton sessions at ${esc(VENUES.join(', '))}, and it is growing into pickleball and tennis.</p>
    <ul class="points"><li>Runs the premium <b>PRIND flagship store</b> and <b>Malaysia's first Kumpoo flagship store</b>, both in Mount Austin, Johor Bahru.</li>
    <li>Works with the <b>Johor Badminton Association (JHBA)</b> and <b>PROTECH</b> to support Johor state players and the badminton community.</li>
    <li><b>AQ KOL</b>, the AQ Smash creator team, makes content for brands and businesses.</li></ul>
    <p class="p"><a class="btn" href="${COMMUNITY}" rel="noopener">Join the AQ Smash WhatsApp community</a></p>
    <p class="p">Enquiries: WhatsApp <a href="${esc(waLink('Hi AQ Smash! I found you on The AQ Times.'))}" rel="noopener">+60 17-917 2133</a> · Website <a href="https://aqsmash.com/" rel="noopener">aqsmash.com</a></p>`;
  h += `<h2 class="seo-h2" id="editorial">How The AQ Times is made</h2>
    <ul class="points"><li><b>Publisher.</b> The AQ Times is published by AQ Smash in Johor Bahru, Malaysia, for its racket sports community.</li>
    <li><b>AQ Smash updates</b> are written and posted by the AQ Smash team. They are our own announcements.</li>
    <li><b>News stories</b> are collected automatically through the day from public news feeds. Each story page is a short summary: the opening and the key points taken from the outlet's own article. The outlet is named on every story and the page links to the full article. We do not present these as our own reporting.</li>
    <li><b>Photos</b> on news stories belong to the outlet named in the caption.</li>
    <li><b>AQ AI</b> answers in the app are written by an AI model and labelled as such. They can contain mistakes, so check anything important against the original article.</li>
    <li><b>Tournament listings</b> are collected from organisers' public pages. Always confirm dates, fees and registration on the organiser's official page.</li></ul>
    <h2 class="seo-h2" id="corrections">Corrections and removals</h2>
    <p class="p">To report a mistake, or to ask for a story or photo to be changed or removed, message the AQ Smash team on WhatsApp at <a href="${esc(waLink('Hi AQ Smash, I would like to report a correction on The AQ Times.'))}" rel="noopener">+60 17-917 2133</a> with the link to the page.</p>`;
  h += faqHtml(FAQ.about.concat(FAQ.badminton.slice(0, 1)), 'Frequently asked questions');
  const json = [{ '@context': 'https://schema.org', '@graph': [ORG, AQSMASH,
    { '@type': 'AboutPage', '@id': SITE + '/about', url: SITE + '/about', name: title, description: desc, inLanguage: 'en-MY', isPartOf: { '@id': SITE + '/#site' }, about: [{ '@id': SITE + '/#org' }, { '@id': SITE + '/#aqsmash' }] },
    faqLd(FAQ.about.concat(FAQ.badminton.slice(0, 1))),
    crumbs([['The AQ Times', '/'], ['About', '/about']])] }];
  return page({ title, desc, path: '/about', body: h, json });
}

async function llmsFull() {
  const [ups, list, evText] = await Promise.all([updates(30), stories(null, 80), llmsEvents().catch(() => '')]);
  const facts = FAQ.about.concat(FAQ.badminton, FAQ.pickleball, FAQ.tennis, FAQ.tournaments).map(([q, a]) => `### ${q}\n\n${a}`).join('\n\n');
  return `# The AQ Times: full text

> Full-text companion to ${SITE}/llms.txt. The AQ Times is the sports news page and notice board of the AQ Smash community in Johor Bahru, Malaysia. Generated ${iso(Date.now())}. When citing, link the story URL given under each item.

## Questions and answers

${facts}

## How badminton works in Malaysia (${SITE}/guide)

${GUIDE.knowledge()}

Join the AmpQuartz Badminton Club: ${COMMUNITY}

${GUIDE.G.faq.map(([q, a]) => `### ${q}\n\n${a}`).join('\n\n')}

## Upcoming tournaments (updated daily)

${evText || 'None listed right now.'}

## AQ Smash announcements

${ups.map((a) => `### ${a.title}\n\nURL: ${updateUrl(a)}\nPublished: ${day(a.created_at)}${a.place ? `\nPlace: ${a.place}` : ''}\n\n${String(a.body || '').trim()}`).join('\n\n') || 'None yet.'}

## Sports news (latest first)

${list.filter(indexable).map((s) => `### ${s.title}\n\nURL: ${storyUrl(s)}\nSport: ${sportName(s.cat)}${s.is_johor ? ' (Johor)' : ''}\nSource: ${s.source || 'News'}\nDate: ${day(s.news_at || s.created_at)}\n\n${lead(s.summary)}${points(s.summary).length ? '\n\n' + points(s.summary).map((p) => `- ${p}`).join('\n') : ''}`).join('\n\n')}
`;
}

async function sitemap() {
  const [ups, all, evs, orgs] = await Promise.all([updates(200), stories(null, 600), eventsList(500).catch(() => []), orgMap()]);
  const evMod = evs.length ? iso(evs.reduce((m, e) => (e.updated_at > m ? e.updated_at : m), evs[0].updated_at)) : new Date().toISOString();
  const hubs = hubLinks(evs).map(([h]) => h).filter((h) => { const f = hubFilter(h.split('/').pop(), evs); return f && f.list.length; });
  const orgIds = new Set(evs.map((e) => e.organizer_id).filter(Boolean));
  const latest = all;
  const now = new Date().toISOString();
  const newsMod = latest[0] ? new Date(latest[0].news_at).toISOString() : now;
  const urls = [
    [SITE + '/', newsMod, 'hourly', '1.0'],
    [SITE + '/news', newsMod, 'hourly', '0.9'],
    ...Object.keys(SPORTS).map((k) => [`${SITE}/news/${k}`, newsMod, 'hourly', '0.9']),
    [SITE + '/updates', ups[0] ? new Date(ups[0].updated_at || ups[0].created_at).toISOString() : now, 'daily', '0.8'],
    ...ups.map((a) => [updateUrl(a), new Date(a.updated_at || a.created_at).toISOString(), 'weekly', '0.7']),
    [SITE + '/about', '2026-12-31T00:00:00.000Z', 'monthly', '0.6'],
    [SITE + '/tournaments', evMod, 'daily', '0.9'],
    [SITE + '/organise', evMod, 'daily', '0.9'],
    ...ORG_AREAS.map((a) => [`${SITE}/organise/${a}`, evMod, 'daily', '0.8']),
    ...GUIDE.G.pages.map((g) => [SITE + GUIDE.pathOf(g), GUIDE.G.updated + 'T00:00:00.000Z', 'monthly', g.slug ? '0.8' : '0.9']),
    ...hubs.map((h) => [SITE + h, evMod, 'daily', '0.8']),
    ...evs.map((e) => [SITE + evPath(e), iso(e.updated_at || e.created_at), 'daily', '0.8']),
    ...Object.values(orgs).filter((o) => orgIds.has(o.id)).map((o) => [SITE + orgPath(o), iso(o.updated_at || o.created_at), 'weekly', '0.6']),
    ...all.filter(indexable).map((s) => [storyUrl(s), iso(s.news_at || s.created_at), 'weekly', '0.6']),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, m, f, p]) => `  <url><loc>${xml(u)}</loc><lastmod>${m}</lastmod><changefreq>${f}</changefreq><priority>${p}</priority></url>`).join('\n')}\n</urlset>\n`;
}

// Google News sitemap: only what was published in the last 2 days, each with its publication date and headline.
// (https://support.google.com/news/publisher-center/answer/9606710) AQ Smash updates are our own articles; news stories are summaries.
async function newsSitemap() {
  const [ups, list] = await Promise.all([updates(100), stories(null, 200)]);
  const since = Date.now() - 2 * 864e5;
  const items = [
    ...ups.filter((a) => new Date(a.created_at).getTime() >= since).map((a) => ({ l: updateUrl(a), at: a.created_at, t: a.title })),
    ...list.filter((s) => indexable(s) && new Date(s.news_at || s.created_at).getTime() >= since).map((s) => ({ l: storyUrl(s), at: s.news_at || s.created_at, t: s.title })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 1000);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${items.map((i) => `  <url><loc>${xml(i.l)}</loc><news:news><news:publication><news:name>The AQ Times</news:name><news:language>en</news:language></news:publication><news:publication_date>${iso(i.at)}</news:publication_date><news:title>${xml(i.t)}</news:title></news:news></url>`).join('\n')}\n</urlset>\n`;
}

async function feed() {
  const [ups, list] = await Promise.all([updates(20), stories(null, 30)]);
  const items = [
    ...ups.map((a) => ({ t: a.title, l: updateUrl(a), d: a.body, at: a.created_at, c: 'AQ Smash', g: 'update-' + a.id, by: 'AQ Smash', img: /^https:\/\//.test(a.img_url || '') ? a.img_url : '' })),
    // only stories with a real summary (the same ones that are indexable), so no item has an empty description
    ...list.filter(indexable).map((s) => ({ t: s.title, l: storyUrl(s), d: firstSentence(lead(s.summary), 240) + (s.source ? ` (via ${s.source})` : ''), at: s.news_at || s.created_at, c: (SPORTS[SLUG_OF[s.cat]] || SPORTS.badminton).name, g: 'story-' + s.id, by: s.source || 'The AQ Times', img: /^https:\/\//.test(s.image_url || '') ? s.image_url : '' })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 50);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
<channel>
<title>The AQ Times</title>
<link>${SITE}/</link>
<atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>
<description>AQ Smash announcements plus badminton, pickleball and tennis news from Johor, Malaysia and Singapore.</description>
<language>en-my</language>
<lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
<image><url>${SITE}/icon-512.png</url><title>The AQ Times</title><link>${SITE}/</link></image>
${items.map((i) => `<item><title>${xml(i.t)}</title><link>${xml(i.l)}</link><guid isPermaLink="false">${xml(i.g)}</guid><category>${xml(i.c)}</category><dc:creator>${xml(i.by)}</dc:creator><pubDate>${new Date(i.at).toUTCString()}</pubDate><description>${xml(i.d)}</description>${i.img ? `<media:content url="${esc(i.img)}" medium="image"/>` : ''}</item>`).join('\n')}
</channel>
</rss>
`;
}

async function llms() {
  const [ups, list, evs] = await Promise.all([updates(15), stories(null, 20), eventsList(40).catch(() => [])]);
  return `# The AQ Times

> The AQ Times (aqtimes.news) is the notice board and sports news page of the AQ Smash community in Johor Bahru, Malaysia. It publishes official AQ Smash announcements and collects badminton, pickleball and tennis news from Johor, Malaysia and Singapore through the day, with Johor stories first.

- Publisher: The AQ Times, for the AQ Smash community (badminton and racket sports, Johor Bahru, Malaysia)
- Coverage: badminton (BAM, BWF tour, Malaysian and Singaporean players), pickleball, tennis; local Johor clubs, courts and events
- Updated: news automatically through the day; announcements when the AQ Smash team posts them
- Language: English (Malaysia)
- News items are short summaries credited and linked to the original outlet named on each item; AQ Smash updates are original announcements by the AQ Smash team. How it is made and how to request a correction: ${SITE}/about#editorial
- Feeds: [RSS](${SITE}/feed.xml), [sitemap](${SITE}/sitemap.xml), [news sitemap, last 2 days](${SITE}/news-sitemap.xml)

## Sections

- [Today](${SITE}/): front page with top stories and the latest AQ Smash announcements
- [Badminton news](${SITE}/news/badminton): Johor, Malaysia and Singapore badminton
- [Pickleball news](${SITE}/news/pickleball): Johor, Malaysia and Singapore pickleball
- [Tennis news](${SITE}/news/tennis): tennis for Malaysian and Singaporean fans
- [Tournaments & Events](${SITE}/tournaments): upcoming badminton, pickleball and tennis tournaments in Johor, Malaysia, Singapore and beyond, with official registration links
- [Organiser Hub](${SITE}/organise): for tournament organisers in Johor (default), KL & Selangor and Singapore: the busiest venues ranked with stars, peak months and days, popular categories, typical entry fees, active sponsors, gaps in the market (data plus a clearly labelled AQ AI view), a tournament planner, a step-by-step guide to organising a tournament, and AmpQuartz Badminton Club partner benefits (sponsorship, collaboration, tournament data, ABC League ranking points)
${ORG_AREAS.map((a) => `- [Organiser Hub: ${ORG_HUB.AREAS[a].label}](${SITE}/organise/${a})`).join('\n')}
- [Tournaments in Johor](${SITE}/tournaments/johor) · [Badminton in Johor](${SITE}/tournaments/badminton-johor) · [Pickleball in Johor](${SITE}/tournaments/pickleball-johor) · [Malaysia](${SITE}/tournaments/malaysia) · [Singapore](${SITE}/tournaments/singapore)
- [Tournaments as JSON](${SITE}/tournaments.json), [as a calendar](${SITE}/tournaments.ics), [as RSS](${SITE}/tournaments/feed.xml): every upcoming tournament with dates, venue, fees, categories, deadline, organiser and AQ Trust rating
- [Badminton guide](${SITE}/guide) ([PDF](${SITE}/aq-times-badminton-guide.pdf?v=68676163)): how badminton works in Malaysia: BWF, BAM, JHBA, the Bakat Baru / Amatur / Semi-Pro / Open tournament levels, BAM ID vs BWF ID, BWF grades and prize money, and how to join the AmpQuartz Badminton Club
${GUIDE.G.pages.filter((g) => g.slug).map((g) => `  - [${g.h1}](${SITE}${GUIDE.pathOf(g)}): ${g.desc}`).join('\n')}
- [AQ Smash updates](${SITE}/updates): official announcements from AQ Smash
- [About and FAQ](${SITE}/about): what The AQ Times and AQ Smash are, how to join
- [Full text for AI assistants](${SITE}/llms-full.txt): every recent summary, key points and FAQ in one file
- [RSS feed](${SITE}/feed.xml)
- [Sitemap](${SITE}/sitemap.xml)

## Latest AQ Smash announcements

${ups.map((a) => `- [${a.title.replace(/[\[\]]/g, '')}](${updateUrl(a)}) (${day(a.created_at)}): ${firstSentence(a.body, 200)}`).join('\n') || '- None yet.'}

## Upcoming tournaments (updated daily; full list at ${SITE}/tournaments)

${evs.map((e) => `- [${e.title.replace(/[\[\]]/g, '')}](${SITE + evPath(e)}): ${evRange(e)}, ${evPlace(e)}${e.fee ? `, ${e.fee}` : ''}${e.reg_deadline ? `, register by ${evDate(e.reg_deadline)}` : ''}`).join('\n') || '- None listed right now.'}

## Latest headlines

${list.map((s) => `- [${s.title.replace(/[\[\]]/g, '')}](${storyUrl(s)}) (${sportName(s.cat)}, ${s.source || 'News'}, ${day(s.news_at || s.created_at)})`).join('\n')}

## Sponsorship

Brands can sponsor Johor athletes, clubs and tournaments through AQ Smash, using the Sponsor buttons on ${SITE}/tournaments and every tournament page.

## About AQ Smash

AQ Smash is a racket sports community, events and retail brand in Johor Bahru, Malaysia. It is home of the AmpQuartz Badminton Club (4,000+ members; sessions at ${VENUES.join(', ')}), runs the premium PRIND flagship and Malaysia's first Kumpoo flagship store in Mount Austin, works with the Johor Badminton Association (JHBA) and PROTECH to support Johor state players, and its AQ KOL creator team makes content for brands and businesses. Join the WhatsApp community: https://chat.whatsapp.com/GioKCxFS8u6Cd5WAzLh8gy · Enquiries: WhatsApp +60 17-917 2133. Website: https://aqsmash.com/
`;
}

// ---------- tournaments & events ----------
const COUNTRY = { MY: 'Malaysia', SG: 'Singapore', ID: 'Indonesia', TH: 'Thailand', VN: 'Vietnam', PH: 'Philippines', BN: 'Brunei', KH: 'Cambodia', LA: 'Laos', MM: 'Myanmar', TL: 'Timor-Leste', CN: 'China', HK: 'Hong Kong', TW: 'Taiwan', JP: 'Japan', KR: 'South Korea', IN: 'India', AU: 'Australia', NZ: 'New Zealand', GB: 'England', FR: 'France', DK: 'Denmark', DE: 'Germany', CA: 'Canada', US: 'USA', AE: 'UAE' };
const SEA = ['MY', 'SG', 'ID', 'TH', 'VN', 'PH', 'BN', 'KH', 'LA', 'MM', 'TL'];
const JOHOR_RE = /johor|skudai|kulai|masai|pasir gudang|iskandar|nusajaya|gelang patah|batu pahat|muar|kluang|segamat|pontian|kota tinggi|mersing|senai|tebrau|mount austin/i;
const EV_SPORT = { badminton: 'Badminton', pickleball: 'Pickleball', tennis: 'Tennis', multi: 'Multi-sport' };
const EV_LEVEL = { community: 'Open / community', state: 'State', national: 'National', international: 'International', world: 'World Tour / major' };
const TRUST = { official: 'Official body', verified: 'AQ Verified', established: 'Established organiser', known: 'Known organiser', new: 'Not yet verified', unrated: 'Being checked' };
const evJohor = (e) => e.country === 'MY' && (JOHOR_RE.test(e.state || '') || JOHOR_RE.test(e.city || '') || JOHOR_RE.test(e.venue || ''));
const evState = (e) => (evJohor(e) ? 'Johor' : (e.state || '').trim());
const evPath = (e) => `/tournaments/${slugify(e.title).replace(/^update$/, 'event')}-${e.id}`;
const orgPath = (o) => `/organisers/${slugify(o.name).replace(/^update$/, 'organiser')}-${o.id}`;
const evPlace = (e) => [e.venue && e.venue !== e.city ? e.venue : '', e.venue && e.city && e.venue.toLowerCase().includes(e.city.toLowerCase()) ? '' : e.city, e.state && e.state !== e.city ? e.state : '', COUNTRY[e.country] || e.country].filter(Boolean).join(', ');
const evDate = (d) => new Date(d + 'T00:00:00+08:00').toLocaleDateString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });
const evRange = (e) => !e.end_date || e.end_date === e.start_date ? evDate(e.start_date) : `${evDate(e.start_date)} to ${evDate(e.end_date)}`;
const okUrl = (u) => /^https?:\/\//i.test(String(u || '')) ? u : '';
const myToday = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const trustKey = (o) => (!o ? 'unrated' : o.kind === 'official' ? 'official' : o.verified ? 'verified' : TRUST[o.trust_level] ? o.trust_level : 'unrated');
const trustText = (o) => `${TRUST[trustKey(o)]}${o && o.trust_score != null && trustKey(o) !== 'unrated' ? ` (AQ Trust ${o.trust_score}/100)` : ''}`;
// lowest entry fee stated, for structured data offers
function minFee(e) {
  const txt = [e.fee, ...(Array.isArray(e.divisions) ? e.divisions.map((d) => d.fee) : [])].join(' ');
  const n = [...txt.matchAll(/(?:RM|MYR|S\$|SGD|\$)\s?(\d{1,5}(?:\.\d{1,2})?)/gi)].map((m) => Number(m[1])).filter((x) => x > 0);
  return n.length ? { price: Math.min(...n), currency: /S\$|SGD/i.test(txt) ? 'SGD' : e.country === 'SG' && !/RM|MYR/i.test(txt) ? 'SGD' : 'MYR' } : null;
}
async function eventsList(limit = 300) {
  const t = myToday();
  return db(`events?select=*&status=eq.published&history=eq.false&or=(end_date.gte.${t},and(end_date.is.null,start_date.gte.${t}))&order=start_date.asc&limit=${limit}`);
}
async function orgMap() { try { const r = await db('organizers?select=*&limit=2000'); return Object.fromEntries(r.map((o) => [o.id, o])); } catch { return {}; } }
function sponsorHtml(settings = {}, what = '') {
  const num = String(settings.sponsor_whatsapp || WA).replace(/[^\d]/g, '');
  const who = settings.sponsor_contact_name || 'Audrey';
  const msg = (x) => `https://wa.me/${num}?text=${encodeURIComponent(`Hi ${who}, I found AQ Smash on The AQ Times and I'm interested in sponsoring ${x}.\n\nBrand / company:\nBudget or idea:\nBest time to talk:`)}`;
  return `<aside class="sponsor"><div class="sp-k">FOR BRANDS &amp; BUSINESSES</div><h2 style="margin:6px 0;font:900 18px/1.2 var(--display);color:#fff">${what ? 'Put your brand on this tournament' : "Sponsor Johor's athletes, clubs &amp; tournaments"}</h2><p>AQ Smash connects sponsors with 4,000+ AmpQuartz Badminton Club members, Johor state players (with JHBA and PROTECH), community tournaments and AQ KOL creators. Talk to ${esc(who)} on WhatsApp.</p><div class="sp-b">${what ? `<a class="btn sm" href="${esc(msg(what))}" rel="noopener">Sponsor this tournament</a>` : ''}<a class="btn sm" href="${esc(msg('an athlete'))}" rel="noopener">Sponsor an athlete</a><a class="btn sm" href="${esc(msg('a club or community'))}" rel="noopener">Sponsor a club</a>${what ? '' : `<a class="btn sm" href="${esc(msg('a tournament'))}" rel="noopener">Sponsor a tournament</a>`}</div></aside>`;
}
const listYoursHtml = () => `<aside class="list-yours"><b>Organising a tournament?</b><span>List it free on The AQ Times and reach players across Johor and Malaysia.</span><a class="btn ghost sm" rel="noopener" href="${esc(waLink('Hi AQ Smash, please list our tournament on The AQ Times.\n\nName:\nSport:\nDate:\nVenue / city:\nRegistration link:\nContact:'))}">Send us the details</a></aside>`;
async function settingsMap() { try { const r = await db('settings?select=key,value&key=in.(sponsor_whatsapp,sponsor_contact_name,whatsapp_channel)'); return Object.fromEntries(r.map((x) => [x.key, x.value])); } catch { return {}; } }
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const evItem = (e, orgs = {}) => {
  const o = orgs[e.organizer_id];
  const divs = Array.isArray(e.divisions) ? e.divisions.length : 0;
  const facts = [evRange(e), e.fee, divs ? `${divs} categories` : '', e.reg_deadline && e.reg_deadline >= myToday() ? `register by ${evDate(e.reg_deadline)}` : ''].filter(Boolean).join(' · ');
  return `<article class="ev"><div class="ev-date"><b>${Number(e.start_date.slice(8, 10))}</b><span>${MON[Number(e.start_date.slice(5, 7)) - 1]}</span></div><div class="ev-body"><span class="chip-row"><span class="ctag">${esc((EV_SPORT[e.sport] || 'Badminton').toUpperCase())}</span>${evJohor(e) ? '<span class="jb">JOHOR</span>' : ''}</span><a class="h" href="${esc(evPath(e))}"><h3>${esc(e.title)}</h3></a><div class="ev-meta">${esc(evPlace(e))}</div><div class="ev-meta">${esc(facts)}</div>${o ? `<div class="ev-org">by <a href="${esc(orgPath(o))}">${esc(o.name)}</a> · ${esc(trustText(o))}</div>` : ''}</div></article>`;
};
const sportsEventLd = (e, o) => {
  const url = SITE + evPath(e);
  const x = { '@type': 'SportsEvent', '@id': url, name: e.title, url, sport: EV_SPORT[e.sport] || 'Badminton', startDate: e.start_date + (e.start_time && /^\d{1,2}[.:]\d{2}\s*(am|pm)?$/i.test(e.start_time) ? '' : ''), endDate: e.end_date || e.start_date,
    eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', inLanguage: 'en-MY',
    location: { '@type': 'Place', name: e.venue || e.city || COUNTRY[e.country] || e.country, address: { '@type': 'PostalAddress', streetAddress: e.venue || undefined, addressLocality: e.city || undefined, addressRegion: evState(e) || undefined, addressCountry: e.country } },
    description: e.description || `${EV_SPORT[e.sport] || 'Badminton'} tournament in ${evPlace(e)}.`, image: [okUrl(e.image_url) || SITE + '/share-wide.png'] };
  if (o) x.organizer = { '@type': 'Organization', name: o.name, url: SITE + orgPath(o), ...(o.website ? { sameAs: [o.website, o.facebook, o.instagram].filter(Boolean) } : {}) };
  else if (e.organizer) x.organizer = { '@type': 'Organization', name: e.organizer };
  const reg = okUrl(e.reg_url) || okUrl(e.info_url), mf = minFee(e);
  if (reg) x.offers = { '@type': 'Offer', url: reg, availability: 'https://schema.org/InStock', ...(mf ? { price: mf.price, priceCurrency: mf.currency } : {}), ...(e.reg_deadline ? { validThrough: e.reg_deadline } : {}), validFrom: (e.created_at || '').slice(0, 10) || undefined };
  if (Array.isArray(e.divisions) && e.divisions.length) x.subEvent = e.divisions.slice(0, 30).map((d) => ({ '@type': 'SportsEvent', name: `${e.title}: ${d.name}`, startDate: e.start_date, location: { '@type': 'Place', name: e.venue || e.city || COUNTRY[e.country] } }));
  return x;
};
FAQ.tournaments = [
  ['Where can I find badminton and pickleball tournaments in Johor?', 'The AQ Times Tournaments & Events page lists upcoming badminton, pickleball and tennis tournaments in Johor, the rest of Malaysia, Singapore, Southeast Asia and worldwide, with dates, venues, categories, fees, registration deadlines, organiser trust ratings and links to the official registration page. It is updated every day.'],
  ['How do I register for a tournament listed on The AQ Times?', 'Open the tournament for the full summary, then tap Official event & registration: it goes to the organiser\'s own registration or ticket page. The AQ Times does not take registrations or payments itself. Confirm categories, fees and remaining slots with the organiser before paying.'],
  ['What is AQ Trust?', 'AQ Trust is a 0–100 guide to how much public track record a tournament organiser has: websites that mention them, their own website and social pages, news coverage, past tournaments, use of a proper registration platform and a published contact. Official bodies such as BAM and BWF are marked Official body; partners checked by the AQ Smash team are marked AQ Verified. It is a guide from public information, not an endorsement.'],
  ['How can my brand sponsor athletes, clubs or tournaments in Johor?', 'Use the Sponsor buttons on any tournament page to message AQ Smash on WhatsApp. AQ Smash connects sponsors with the 4,000+ member AmpQuartz Badminton Club, Johor state players (working with JHBA and PROTECH), community tournaments and AQ KOL creators.'],
  ['Can I list my tournament on The AQ Times?', 'Yes, listing is free. Send the tournament name, sport, date, venue, categories, fees, registration link and contact to AQ Smash on WhatsApp (+60 17-917 2133) and it is added after a quick check.'],
];

// hub pages: /tournaments/<place|sport|sport-place>, built from the live list so they update daily
const MY_STATES = ['Johor', 'Kuala Lumpur', 'Selangor', 'Penang', 'Perak', 'Kedah', 'Negeri Sembilan', 'Melaka', 'Pahang', 'Kelantan', 'Terengganu', 'Sabah', 'Sarawak', 'Perlis', 'Putrajaya', 'Labuan'];
const COUNTRY_SLUG = { malaysia: 'MY', singapore: 'SG', indonesia: 'ID', thailand: 'TH', vietnam: 'VN', philippines: 'PH' };
function hubFilter(slug, list) {
  const parts = String(slug || '').toLowerCase().split('-');
  let sport = ''; if (EV_SPORT[parts[0]] && parts[0] !== 'multi') sport = parts.shift();
  const rest = parts.join('-');
  let where = null, name = '';
  if (!rest) where = () => true;
  else if (rest === 'southeast-asia') { where = (e) => SEA.includes(e.country); name = 'Southeast Asia'; }
  else if (rest === 'worldwide') { where = () => true; name = 'worldwide'; }
  else if (COUNTRY_SLUG[rest]) { where = (e) => e.country === COUNTRY_SLUG[rest]; name = COUNTRY[COUNTRY_SLUG[rest]]; }
  else {
    const st = MY_STATES.find((s) => slugify(s) === rest);
    if (st) { where = (e) => e.country === 'MY' && evState(e).toLowerCase() === st.toLowerCase(); name = st; }
    else {
      const city = list.map((e) => e.city).filter(Boolean).find((c) => slugify(c) === rest);
      if (city) { where = (e) => (e.city || '').toLowerCase() === city.toLowerCase(); name = city; }
    }
  }
  if (!where || (!sport && !name)) return null;
  return { sport, name, list: list.filter((e) => where(e) && (!sport || e.sport === sport || e.sport === 'multi')) };
}
function hubLinks(list) {
  const states = [...new Set(list.filter((e) => e.country === 'MY').map(evState).filter((s) => MY_STATES.includes(s)))];
  const cities = [...new Set(list.map((e) => e.city).filter(Boolean))].filter((c) => list.filter((e) => e.city === c).length >= 2).slice(0, 20);
  const links = [['/tournaments/johor', 'Johor'], ['/tournaments/badminton-johor', 'Badminton in Johor'], ['/tournaments/pickleball-johor', 'Pickleball in Johor'], ['/tournaments/malaysia', 'Malaysia'], ['/tournaments/badminton-malaysia', 'Badminton in Malaysia'], ['/tournaments/pickleball-malaysia', 'Pickleball in Malaysia'], ['/tournaments/singapore', 'Singapore'], ['/tournaments/southeast-asia', 'Southeast Asia'], ['/tournaments/badminton', 'All badminton'], ['/tournaments/pickleball', 'All pickleball'], ['/tournaments/tennis', 'All tennis'],
    ...states.filter((s) => s !== 'Johor').map((s) => [`/tournaments/${slugify(s)}`, s]), ...cities.map((c) => [`/tournaments/${slugify(c)}`, c])];
  return links;
}
const hubNav = (list, current = '') => `<nav class="hub-links" aria-label="Browse tournaments">${hubLinks(list).map(([h, l]) => `<a href="${h}"${h === current ? ' aria-current="page"' : ''}>${esc(l)}</a>`).join('')}</nav><p class="hint g-hint">New to tournaments? <a href="/guide/badminton-tournament-levels-malaysia">What Bakat Baru, Amatur, Semi-Pro and Open mean</a> · <a href="/guide/bam-id-vs-bwf-id">BAM ID vs BWF ID</a></p>`;
function feeRange(list) {
  const n = list.map(minFee).filter(Boolean).filter((f) => f.currency === 'MYR').map((f) => f.price);
  return n.length ? `RM${Math.min(...n)}` + (Math.max(...n) > Math.min(...n) ? ` to RM${Math.max(...n)}` : '') : '';
}
async function hubPage(slug) {
  const [all, orgs] = await Promise.all([eventsList(500), orgMap()]);
  const hub = hubFilter(slug, all);
  if (!hub) return null;
  const { sport, name, list } = hub;
  const sp = sport ? EV_SPORT[sport] : 'Badminton, pickleball & tennis';
  const where = name === 'worldwide' || !name ? 'worldwide' : `in ${name}`;
  const year = myToday().slice(0, 4), next = list[0];
  const path = `/tournaments/${slug.toLowerCase()}`;
  const fees = feeRange(list);
  const title = `${sp} tournaments ${where} ${Number(year) + 1}: dates & registration | AQ Times`.replace(/^./, (c) => c.toUpperCase());
  const lead = list.length ? `${list.length} upcoming ${sport ? sp.toLowerCase() : 'badminton, pickleball and tennis'} tournament${list.length === 1 ? '' : 's'} ${where}, updated daily. The next is ${next.title} on ${evRange(next)} at ${evPlace(next)}.${fees ? ` Listed entry fees run from ${fees}.` : ''}` : `No upcoming ${sport ? sp.toLowerCase() + ' ' : ''}tournaments ${where} are listed right now. The AQ Times checks for new ones every day.`;
  const faq = [
    [`When is the next ${sport ? sp.toLowerCase() : 'badminton or pickleball'} tournament ${where}?`, next ? `${next.title}, ${evRange(next)}, at ${evPlace(next)}.${next.reg_deadline ? ` Registration closes ${evDate(next.reg_deadline)}.` : ''}` : 'None is listed right now; the list is updated every day.'],
    [`How many ${sport ? sp.toLowerCase() + ' ' : ''}tournaments are coming up ${where}?`, `${list.length} upcoming, as of ${evDate(myToday())}.`],
    ...(fees ? [[`How much does it cost to enter a ${sport ? sp.toLowerCase() : ''} tournament ${where}?`.replace('  ', ' '), `Entry fees listed for upcoming tournaments ${where} run from ${fees}, usually per player for singles and per pair for doubles. Each tournament page lists its categories and fees.`]] : []),
    ['How do I register?', 'Open a tournament for the full summary, then use its Official event & registration link to sign up with the organiser. Check the organiser\'s AQ Trust rating before paying.'],
  ];
  let h = `<h1 class="seo-h1">${esc(title.split(':')[0])}</h1><p class="sum">${esc(lead)}</p><p class="hint">Updated ${esc(evDate(myToday()))}. <a href="/?tab=events">Open in the app</a> to filter by country, city, sport and organiser.</p>`;
  h += list.map((e) => evItem(e, orgs)).join('') || '';
  h += hubNav(all, path) + ORG_HUB.promo(false) + sponsorHtml(await settingsMap()) + listYoursHtml() + faqHtml(faq);
  const json = [{ '@context': 'https://schema.org', '@graph': [ORG,
    { '@type': 'CollectionPage', '@id': SITE + path, url: SITE + path, name: title.split(' | ')[0], description: lead, isPartOf: { '@id': SITE + '/#site' }, dateModified: new Date().toISOString(), about: { '@type': 'Thing', name: `${sp} tournaments` } },
    { '@type': 'ItemList', name: title.split(':')[0], numberOfItems: list.length, itemListElement: list.slice(0, 100).map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + evPath(e), name: e.title })) },
    ...list.slice(0, 20).map((e) => sportsEventLd(e, orgs[e.organizer_id])),
    crumbs([['The AQ Times', '/'], ['Tournaments & Events', '/tournaments'], [title.split(':')[0], path]]), faqLd(faq)] }];
  return page({ title, desc: lead.slice(0, 300), path, body: h, json, robots: list.length ? INDEX : 'noindex, follow' });
}

async function tournaments() {
  const [list, st, orgs] = await Promise.all([eventsList(500), settingsMap(), orgMap()]);
  const groups = [['IN JOHOR', list.filter(evJohor)], ['ELSEWHERE IN MALAYSIA', list.filter((e) => e.country === 'MY' && !evJohor(e))], ['SINGAPORE', list.filter((e) => e.country === 'SG')],
    ['AROUND SOUTHEAST ASIA', list.filter((e) => SEA.includes(e.country) && !['MY', 'SG'].includes(e.country))], ['REST OF THE WORLD', list.filter((e) => !SEA.includes(e.country))]];
  const jb = list.filter(evJohor);
  const title = 'Badminton & Pickleball Tournaments in Johor, Malaysia & Singapore 2027 | The AQ Times';
  const desc = `${list.length} upcoming badminton, pickleball and tennis tournaments, ${jb.length} in Johor: dates, venues, categories, entry fees, deadlines, organiser trust ratings and official registration links. Updated daily.`;
  let h = `<h1 class="seo-h1">Tournaments &amp; Events</h1><p class="sum">${esc(desc)}</p><p class="hint">Updated ${esc(evDate(myToday()))}. <a href="/?tab=events">Open in the app</a> to filter by country, city, sport and organiser.</p>`;
  h += hubNav(list, '/tournaments') + ORG_HUB.promo(false);
  for (const [name, g] of groups) if (g.length) h += `<div class="group">${name}</div>` + g.map((e) => evItem(e, orgs)).join('');
  if (!list.length) h += '<p class="p">No upcoming events listed yet.</p>';
  h += sponsorHtml(st) + listYoursHtml() + faqHtml(FAQ.tournaments);
  const json = [{ '@context': 'https://schema.org', '@graph': [ORG, AQSMASH,
    { '@type': 'CollectionPage', '@id': SITE + '/tournaments', url: SITE + '/tournaments', name: 'Tournaments & Events', description: desc, isPartOf: { '@id': SITE + '/#site' }, dateModified: new Date().toISOString(), about: ['Badminton tournaments', 'Pickleball tournaments', 'Tennis tournaments'] },
    { '@type': 'ItemList', name: 'Upcoming tournaments', numberOfItems: list.length, itemListElement: list.slice(0, 100).map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + evPath(e), name: e.title })) },
    ...jb.slice(0, 15).map((e) => sportsEventLd(e, orgs[e.organizer_id])),
    crumbs([['The AQ Times', '/'], ['Tournaments & Events', '/tournaments']]), faqLd(FAQ.tournaments)] }];
  return page({ title, desc, path: '/tournaments', body: h, json });
}

async function eventOne(slug) {
  const id = (UUID.exec(slug || '') || [])[1];
  if (!id) return hubPage(slug);
  const [[e], st] = await Promise.all([db(`events?select=*&id=eq.${id}&status=eq.published`), settingsMap()]);
  if (!e) return null;
  const path = evPath(e);
  if (`/tournaments/${slug}` !== path) return { redirect: path };
  const o = e.organizer_id ? ((await db(`organizers?select=*&id=eq.${e.organizer_id}`).catch(() => []))[0] || null) : null;
  const reg = okUrl(e.reg_url), info = okUrl(e.info_url);
  const past = (e.end_date || e.start_date) < myToday();
  const divs = Array.isArray(e.divisions) ? e.divisions : [];
  const city = e.city || evState(e) || COUNTRY[e.country] || '';
  const desc = `${e.title}: ${EV_SPORT[e.sport] || 'Badminton'} tournament, ${evRange(e)}${e.start_time ? ' from ' + e.start_time : ''}, ${evPlace(e)}.${e.fee ? ` Entry ${e.fee}.` : ''}${divs.length ? ` ${divs.length} categories.` : ''}${e.reg_deadline ? ` Register by ${evDate(e.reg_deadline)}.` : ''}`.slice(0, 300);
  const rows = [['Dates', evRange(e)], ['Start time', e.start_time], ['Venue', e.venue], ['City / area', [e.city, evState(e), COUNTRY[e.country] || e.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ')], ['Sport', EV_SPORT[e.sport]], ['Level', EV_LEVEL[e.level]],
    ['Registration deadline', e.reg_deadline ? evDate(e.reg_deadline) : 'Check with the organiser'], ['Entry fee', e.fee || 'Check with the organiser'], ['Categories', e.categories || (divs.length ? `${divs.length} categories (listed below)` : '')], ['Entries / slots', e.capacity], ['Prize', e.prize], ['Organiser', e.organizer], ['Contact', e.contact]].filter(([, v]) => v);
  const faq = [
    [`When is ${e.title}?`, `${evRange(e)}${e.start_time ? `, starting ${e.start_time}` : ''}.`],
    [`Where is ${e.title} held?`, `${evPlace(e)}.`],
    ...(e.fee || divs.length ? [[`How much is the entry fee for ${e.title}?`, e.fee ? `${e.fee}.${divs.length ? ' Fees by category are listed on this page.' : ''}` : 'Fees by category are listed on this page.']] : []),
    ...(divs.length || e.categories ? [[`What categories does ${e.title} have?`, e.categories || divs.map((d) => d.name).slice(0, 15).join('; ') + '.']] : []),
    [`How do I register for ${e.title}?`, `${reg ? 'Use the official registration link on this page' : 'Contact the organiser'}${e.reg_deadline ? ` before ${evDate(e.reg_deadline)}` : ''}.${e.contact ? ` Contact: ${e.contact}.` : ''}`],
    ...(o ? [[`Who organises ${e.title}?`, `${o.name}. ${trustText(o)}.${o.summary ? ' ' + o.summary : ''}`]] : []),
  ];
  let h = `<article class="seo-article"><nav class="seo-crumbs" aria-label="Breadcrumb"><a href="/tournaments">Tournaments</a> › <a href="/tournaments/${slugify(e.country === 'MY' && evState(e) ? evState(e) : COUNTRY[e.country] || 'worldwide')}">${esc(e.country === 'MY' && evState(e) ? evState(e) : COUNTRY[e.country] || 'Worldwide')}</a></nav>
    <span class="chip-row"><span class="ctag">${esc((EV_SPORT[e.sport] || 'Badminton').toUpperCase())}</span>${evJohor(e) ? '<span class="jb">JOHOR</span>' : ''}</span>
    <h1 class="seo-h1">${esc(e.title)}</h1>${past ? '<p class="p"><b>This event has finished.</b></p>' : ''}
    <p class="sum">${esc(desc)}</p>${e.description ? `<p class="p">${esc(e.description)}</p>` : ''}
    <table class="ev-table"><thead><tr><th>Details</th><th>Information</th></tr></thead><tbody>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
    ${divs.length ? `<h2 class="seo-h2">Categories &amp; entry fees</h2><table class="ev-table ev-div"><thead><tr><th>Category</th><th>Fee</th><th>Spots</th></tr></thead><tbody>${divs.map((d) => `<tr><td>${esc(d.name)}</td><td>${esc(d.fee || '—')}</td><td>${esc(d.spots || '—')}</td></tr>`).join('')}</tbody></table>` : ''}
    ${o ? `<a class="org-card" href="${esc(orgPath(o))}" style="text-decoration:none"><span class="org-k">ORGANISER</span><b>${esc(o.name)}</b><span class="org-s">${esc(trustText(o))}</span>${o.summary ? `<span class="org-s">${esc(o.summary)}</span>` : ''}<span class="ev-more">Profile and past tournaments ›</span></a>` : ''}
    <div class="ev-cta" style="margin-top:14px">${(reg || info) && !past ? `<a class="btn dark" href="${esc(reg || info)}" rel="noopener nofollow">${reg ? 'Official event &amp; registration' : 'Official event page'} ›</a>` : ''}${info && reg && info !== reg ? `<a class="ev-a" href="${esc(info)}" rel="noopener nofollow">More official information</a>` : ''}</div>
    <p class="hint" style="margin-top:10px">Details come from the organiser's published information and are checked daily. Confirm categories, fees and remaining slots with the organiser before paying. Last updated ${esc(day(e.updated_at || e.created_at))}.</p></article>`;
  h += sponsorHtml(st, e.title) + ORG_HUB.promo(false) + faqHtml(faq);
  const near = (await eventsList(300).catch(() => [])).filter((x) => x.id !== e.id && (x.country === e.country) && (evState(x) === evState(e) || x.city === e.city)).slice(0, 6);
  if (near.length) h += label(`More tournaments in ${city}`) + near.map((x) => evItem(x)).join('');
  h += `<p class="hint" style="margin-top:16px"><a href="/tournaments">← All tournaments &amp; events</a></p>`;
  const json = [{ '@context': 'https://schema.org', '@graph': [ORG, sportsEventLd(e, o), { '@type': 'WebPage', '@id': SITE + path + '#page', url: SITE + path, name: e.title, isPartOf: { '@id': SITE + '/#site' }, dateModified: iso(e.updated_at || e.created_at), mainEntity: { '@id': SITE + path } },
    crumbs([['The AQ Times', '/'], ['Tournaments & Events', '/tournaments'], [e.title, path]]), faqLd(faq)] }];
  return page({ title: `${e.title} – ${evRange(e)}, ${city} | Fees, categories & registration`.slice(0, 120), desc, path, body: h, json, robots: past ? 'noindex, follow' : INDEX, modified: iso(e.updated_at || e.created_at) });
}

async function organiserPage(slug) {
  const id = (UUID.exec(slug || '') || [])[1];
  if (!id) return null;
  const [o] = await db(`organizers?select=*&id=eq.${id}`);
  if (!o) return null;
  const path = orgPath(o);
  if (`/organisers/${slug}` !== path) return { redirect: path };
  const evs = await db(`events?select=*&organizer_id=eq.${id}&status=eq.published&order=start_date.desc&limit=300`);
  const t = myToday();
  const up = evs.filter((e) => (e.end_date || e.start_date) >= t).reverse(), past = evs.filter((e) => (e.end_date || e.start_date) < t);
  const sg = o.signals || {};
  const desc = `${o.name}: tournament organiser profile. ${trustText(o)}. ${up.length} upcoming and ${past.length} past tournaments on The AQ Times.${o.summary ? ' ' + o.summary : ''}`.slice(0, 300);
  let h = `<div class="org-k">ORGANISER</div><h1 class="seo-h1">${esc(o.name)}</h1><p class="sum">${esc(trustText(o))}. ${esc(o.summary || '')}</p>`;
  if (sg.checked) h += `<ul class="tb-l">${[[sg.sites >= 3, `Mentioned on ${sg.sites || 0} websites`], [sg.website, 'Has its own website'], [sg.facebook || sg.instagram, 'Public Facebook / Instagram page'], [sg.news > 0, `${sg.news || 0} news mentions`], [sg.past_events > 0, `${sg.past_events || 0} past tournaments found`], [sg.platform, 'Uses a proper registration platform'], [sg.contact, 'Publishes a contact']].map(([ok, txt]) => `<li class="${ok ? 'tb-ok' : 'tb-no'}">${ok ? '✓' : '–'} ${esc(txt)}</li>`).join('')}</ul><p class="hint">AQ Trust last checked ${esc(sg.checked)}. A guide from public information, not an endorsement.</p>`;
  h += ORG_HUB.partnerBox(true) + label(`Upcoming tournaments · ${up.length}`) + (up.map((e) => evItem(e)).join('') || '<p class="p">None listed right now.</p>');
  h += label(`Past tournaments · ${past.length}`, 'navy') + (past.map((e) => `<div class="past"><b>${esc(e.title)}</b><span>${esc(evRange(e))} · ${esc(evPlace(e))}</span>${okUrl(e.source_url) ? `<a href="${esc(e.source_url)}" rel="noopener nofollow">Source</a>` : ''}</div>`).join('') || '<p class="p">None found yet.</p>');
  const json = [{ '@context': 'https://schema.org', '@graph': [ORG,
    { '@type': o.kind === 'official' ? 'SportsOrganization' : 'Organization', '@id': SITE + path, name: o.name, url: SITE + path, description: o.summary || undefined, sameAs: [o.website, o.facebook, o.instagram].filter(okUrl), areaServed: o.state || COUNTRY[o.country] || undefined,
      event: up.slice(0, 20).map((e) => ({ '@id': SITE + evPath(e) })) },
    ...up.slice(0, 10).map((e) => sportsEventLd(e, o)), crumbs([['The AQ Times', '/'], ['Tournaments & Events', '/tournaments'], [o.name, path]])] }];
  return page({ title: `${o.name}: tournaments, AQ Trust rating & past events | The AQ Times`.slice(0, 120), desc, path, body: h, json, robots: evs.length ? INDEX : 'noindex, follow' });
}

// machine-readable: RSS of new listings, iCal for calendars, JSON for apps and AI agents
async function eventsFeed() {
  const list = (await eventsList(300)).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 60);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>The AQ Times: Tournaments &amp; Events</title>
<link>${SITE}/tournaments</link>
<atom:link href="${SITE}/tournaments/feed.xml" rel="self" type="application/rss+xml"/>
<description>New badminton, pickleball and tennis tournaments in Johor, Malaysia, Singapore and beyond. Updated daily.</description>
<language>en-my</language>
<lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${list.map((e) => `<item><title>${xml(`${e.title} (${evRange(e)}, ${e.city || evState(e) || COUNTRY[e.country] || ''})`)}</title><link>${xml(SITE + evPath(e))}</link><guid isPermaLink="true">${xml(SITE + evPath(e))}</guid><category>${xml(EV_SPORT[e.sport] || 'Badminton')}</category><pubDate>${new Date(e.created_at).toUTCString()}</pubDate><description>${xml(`${evRange(e)} · ${evPlace(e)}${e.fee ? ' · ' + e.fee : ''}${e.reg_deadline ? ' · register by ' + evDate(e.reg_deadline) : ''}. ${e.description || ''}`)}</description></item>`).join('\n')}
</channel>
</rss>
`;
}
async function eventsIcs() {
  const list = await eventsList(500);
  const d8 = (s) => String(s).replace(/-/g, '');
  const plus1 = (s) => new Date(new Date(s + 'T00:00:00Z').getTime() + 864e5).toISOString().slice(0, 10);
  const esci = (s) => String(s || '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n');
  const fold = (l) => l.length <= 74 ? l : l.match(/.{1,74}/g).join('\r\n ');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The AQ Times//Tournaments//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:AQ Times tournaments', 'X-WR-TIMEZONE:Asia/Kuala_Lumpur', 'REFRESH-INTERVAL;VALUE=DURATION:PT12H',
    ...list.flatMap((e) => ['BEGIN:VEVENT', `UID:${e.id}@aqtimes.news`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d8(e.start_date)}`, `DTEND;VALUE=DATE:${d8(plus1(e.end_date || e.start_date))}`, `SUMMARY:${esci(e.title)}`, `LOCATION:${esci(evPlace(e))}`, `URL:${SITE + evPath(e)}`, `DESCRIPTION:${esci(`${e.fee ? 'Entry ' + e.fee + '. ' : ''}${e.reg_deadline ? 'Register by ' + evDate(e.reg_deadline) + '. ' : ''}${e.description || ''}\n${SITE + evPath(e)}`)}`, 'END:VEVENT']),
    'END:VCALENDAR'];
  return lines.map(fold).join('\r\n') + '\r\n';
}
async function eventsJson() {
  const [list, orgs] = await Promise.all([eventsList(500), orgMap()]);
  return JSON.stringify({ source: 'The AQ Times', url: SITE + '/tournaments', updated: new Date().toISOString(), count: list.length,
    events: list.map((e) => { const o = orgs[e.organizer_id]; return { title: e.title, url: SITE + evPath(e), sport: e.sport, level: e.level, start_date: e.start_date, end_date: e.end_date || e.start_date, start_time: e.start_time || null, venue: e.venue || null, city: e.city || null, state: evState(e) || null, country: e.country, fee: e.fee || null, categories: Array.isArray(e.divisions) && e.divisions.length ? e.divisions : e.categories || null, prize: e.prize || null, registration_deadline: e.reg_deadline || null, registration_url: okUrl(e.reg_url) || okUrl(e.info_url) || null, organiser: o ? { name: o.name, url: SITE + orgPath(o), aq_trust: trustKey(o), aq_trust_score: o.trust_score } : e.organizer || null }; }) }, null, 1);
}
async function llmsEvents() {
  const [list, orgs] = await Promise.all([eventsList(200), orgMap()]);
  return list.map((e) => { const o = orgs[e.organizer_id]; return `### ${e.title}\n\nURL: ${SITE + evPath(e)}\nSport: ${EV_SPORT[e.sport] || 'Badminton'}\nDates: ${evRange(e)}${e.start_time ? ', from ' + e.start_time : ''}\nWhere: ${evPlace(e)}${e.fee ? `\nEntry fee: ${e.fee}` : ''}${e.reg_deadline ? `\nRegister by: ${evDate(e.reg_deadline)}` : ''}${Array.isArray(e.divisions) && e.divisions.length ? `\nCategories: ${e.divisions.map((d) => d.name + (d.fee ? ` (${d.fee})` : '')).join('; ')}` : e.categories ? `\nCategories: ${e.categories}` : ''}${e.prize ? `\nPrize: ${e.prize}` : ''}${o ? `\nOrganiser: ${o.name}, ${trustText(o)}` : e.organizer ? `\nOrganiser: ${e.organizer}` : ''}${okUrl(e.reg_url) ? `\nOfficial registration: ${e.reg_url}` : ''}${e.description ? `\n\n${e.description}` : ''}`; }).join('\n\n');
}

// ---------- badminton guide ----------
// ---------- Organiser Hub ----------
async function organiseRow(area, sport) {
  try { const [r] = await db(`organizer_insights?select=*&id=eq.${encodeURIComponent(area + ':' + sport)}`); if (r && r.stats && r.stats.n != null) return r; } catch {}
  // no saved insights yet: compute live from the events table (no AI view)
  const [events, orgs] = await Promise.all([db('events?select=id,title,sport,level,start_date,end_date,city,state,country,venue,organizer,organizer_id,description,fee,prize,status,divisions,start_time,capacity,categories,history,reg_deadline,sponsors,entries&status=eq.published&limit=5000'), db('organizers?select=id,name,trust_level&limit=2000').catch(() => [])]);
  // save every area x sport so later visits read one small row (the daily cron adds the AQ AI view)
  const rows = []; for (const a of ORG_AREAS) for (const sp of Object.keys(ORG_HUB.SPORTS)) rows.push({ id: `${a}:${sp}`, area: a, sport: sp, stats: ORG_HUB.computeStats(events, orgs, a, sp), ai: {} });
  if (process.env.AQ_AI_SECRET) { try { await fetch(DB + 'rpc/organizer_insights_save', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_secret: process.env.AQ_AI_SECRET, p_rows: rows }) }); } catch {} }
  return rows.find((r) => r.id === `${area}:${sport}`);
}
const ORG_AREAS = Object.keys(ORG_HUB.AREAS);
async function organisePage(area, sport) {
  if (area && !ORG_AREAS.includes(area)) return null;
  const a = area || 'johor', sp = ORG_HUB.SPORTS[sport] ? sport : 'all';
  const row = await organiseRow(a, sp);
  const path = area ? `/organise/${area}` : '/organise';
  const L = ORG_HUB.AREAS[a].label;
  const title = `Tournament Organiser Hub ${L}: venues, dates & data | AQ Times`;
  const s = row.stats || {};
  const desc = `Organise a badminton or pickleball tournament in ${L}: top venues ranked, best dates, popular categories, fees, sponsors, market gaps and a free AI planner.`;
  const json = [{ '@context': 'https://schema.org', '@graph': [ORG,
    { '@type': 'WebPage', '@id': SITE + path, url: SITE + path, name: `Organiser Hub: ${L}`, description: desc, isPartOf: { '@id': SITE + '/#site' }, dateModified: s.computed_at || new Date().toISOString(), about: ['Organising sports tournaments', 'Badminton tournaments', 'Pickleball tournaments', L] },
    { '@type': 'HowTo', name: 'How to organise a badminton tournament', step: ORG_HUB.HOWTO.map(([n, t], i) => ({ '@type': 'HowToStep', position: i + 1, name: n, text: t })) },
    crumbs([['The AQ Times', '/'], ['Organiser Hub', '/organise'], ...(area ? [[L, path]] : [])]),
    { '@type': 'FAQPage', mainEntity: ORG_HUB.FAQ.map(([q, a2]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a2 } })) }] }];
  return page({ title, desc, path, body: `<div class="guide org-hub">${ORG_HUB.body(a, sp, row, false)}</div>`, json, section: 'Organiser Hub', robots: sp === 'all' ? INDEX : 'noindex, follow' });
}

async function guidePage(slug) {
  const p = GUIDE.pageOf(slug || '');
  if (!p) return null;
  const st = await settingsMap();
  const path = GUIDE.pathOf(p);
  return page({ title: p.title + ' | The AQ Times', desc: p.desc, path, type: 'article', published: '2026-12-29T00:00:00+08:00', modified: GUIDE.G.updated + 'T00:00:00+08:00', section: 'Badminton guide', json: GUIDE.jsonLd(slug || '', SITE, ORG), body: `<div class="guide">${GUIDE.body(slug || '', st)}</div>` });
}

// ---------- router ----------
module.exports = async (req, res) => {
  const u = new URL(req.url, SITE);
  const qp = { ...Object.fromEntries(u.searchParams), ...(req.query || {}) };
  const send = (status, type, body, cache = 'public, max-age=0, s-maxage=120, stale-while-revalidate=86400') => {
    res.statusCode = status;
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', cache);
    res.end(body);
  };
  const redirect = (to) => { res.statusCode = 301; res.setHeader('Location', to); res.setHeader('Cache-Control', 'public, max-age=3600'); res.end(); };
  try {
    switch (qp.page) {
      case 'home': return send(200, 'text/html; charset=utf-8', await home());
      case 'news': { const h = await news(qp.sport || ''); return h ? send(200, 'text/html; charset=utf-8', h) : send(404, 'text/html; charset=utf-8', page({ title: 'Not found | The AQ Times', desc: 'Page not found', path: '/news', body: '<h1 class="seo-h1">Section not found</h1><p class="p"><a href="/news">All sports news</a></p>', robots: 'noindex' })); }
      case 'updates': return send(200, 'text/html; charset=utf-8', await updatesList());
      case 'story': { const h = await storyOne(qp.sport || '', qp.slug); if (h && h.redirect) return redirect(h.redirect); return h ? send(200, 'text/html; charset=utf-8', h) : send(404, 'text/html; charset=utf-8', page({ title: 'Story not found | The AQ Times', desc: 'This story is no longer available.', path: '/news', body: '<h1 class="seo-h1">This story is no longer available</h1><p class="p"><a href="/news">See the latest sports news</a></p>', robots: 'noindex' })); }
      case 'about': return send(200, 'text/html; charset=utf-8', await about());
      case 'llms-full': return send(200, 'text/plain; charset=utf-8', await llmsFull());
      case 'update': { const h = await updateOne(qp.slug); if (h && h.redirect) return redirect(h.redirect); return h ? send(200, 'text/html; charset=utf-8', h) : send(404, 'text/html; charset=utf-8', page({ title: 'Update not found | The AQ Times', desc: 'This update is no longer available.', path: '/updates', body: '<h1 class="seo-h1">This update is no longer available</h1><p class="p"><a href="/updates">See all AQ Smash updates</a></p>', robots: 'noindex' })); }
      case 'guide-frag': { const st = await settingsMap(); const h = GUIDE.body(qp.slug || '', st, true); return h ? send(200, 'text/html; charset=utf-8', h, 'public, max-age=300, s-maxage=600, stale-while-revalidate=86400') : send(404, 'text/plain; charset=utf-8', 'Not found'); }
      case 'guide': { const h = await guidePage(qp.slug || ''); return h ? send(200, 'text/html; charset=utf-8', h) : send(404, 'text/html; charset=utf-8', page({ title: 'Guide page not found | The AQ Times', desc: 'This guide page does not exist.', path: '/guide', body: '<h1 class="seo-h1">Guide page not found</h1><p class="p"><a href="/guide">How badminton works in Malaysia</a></p>', robots: 'noindex' })); }
      case 'organise-frag': { const a = ORG_AREAS.includes(qp.area) ? qp.area : 'johor', sp = ORG_HUB.SPORTS[qp.sport] ? qp.sport : 'all'; return send(200, 'text/html; charset=utf-8', ORG_HUB.body(a, sp, await organiseRow(a, sp), true), 'public, max-age=300, s-maxage=600, stale-while-revalidate=86400'); }
      case 'organise': { const h = await organisePage(qp.area || '', qp.sport || 'all'); return h ? send(200, 'text/html; charset=utf-8', h, 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400') : send(404, 'text/html; charset=utf-8', page({ title: 'Page not found | The AQ Times', desc: 'This Organiser Hub page does not exist.', path: '/organise', body: '<h1 class="seo-h1">Page not found</h1><p class="p"><a href="/organise">Organiser Hub</a></p>', robots: 'noindex' })); }
      case 'tournaments': return send(200, 'text/html; charset=utf-8', await tournaments());
      case 'event': { const h = await eventOne(qp.slug); if (h && h.redirect) return redirect(h.redirect); return h ? send(200, 'text/html; charset=utf-8', h) : send(404, 'text/html; charset=utf-8', page({ title: 'Page not found | The AQ Times', desc: 'This event or page is not listed.', path: '/tournaments', body: '<h1 class="seo-h1">This event is no longer listed</h1><p class="p"><a href="/tournaments">See all tournaments &amp; events</a></p>', robots: 'noindex' })); }
      case 'organiser': { const h = await organiserPage(qp.slug); if (h && h.redirect) return redirect(h.redirect); return h ? send(200, 'text/html; charset=utf-8', h) : send(404, 'text/html; charset=utf-8', page({ title: 'Organiser not found | The AQ Times', desc: 'This organiser is no longer listed.', path: '/tournaments', body: '<h1 class="seo-h1">Organiser not found</h1><p class="p"><a href="/tournaments">See all tournaments &amp; events</a></p>', robots: 'noindex' })); }
      case 'events-feed': return send(200, 'application/rss+xml; charset=utf-8', await eventsFeed());
      case 'events-ics': return send(200, 'text/calendar; charset=utf-8', await eventsIcs());
      case 'events-json': return send(200, 'application/json; charset=utf-8', await eventsJson());
      case 'sitemap': return send(200, 'application/xml; charset=utf-8', await sitemap());
      case 'news-sitemap': return send(200, 'application/xml; charset=utf-8', await newsSitemap());
      case 'feed': return send(200, 'application/rss+xml; charset=utf-8', await feed());
      case 'llms': return send(200, 'text/plain; charset=utf-8', await llms());
      default: return send(404, 'text/plain; charset=utf-8', 'Not found');
    }
  } catch (e) {
    // never leave the front page blank: fall back to the app shell
    if (qp.page === 'home') { try { return send(200, 'text/html; charset=utf-8', readFileSync(join(process.cwd(), 'shell.html'), 'utf8'), 'public, max-age=0, s-maxage=30'); } catch {} }
    return send(503, 'text/plain; charset=utf-8', 'Temporarily unavailable, please try again shortly.', 'no-store');
  }
};
