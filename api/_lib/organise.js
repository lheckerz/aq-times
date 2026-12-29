// Organiser Hub: tournament market data for organisers (venues, dates, categories, fees, sponsors),
// an AQ AI market view, a planner, a how-to guide and the AmpQuartz Badminton Club partner offer.
// computeStats() runs in the crawler (task=insights) and as a live fallback; body() renders web + in-app.

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COMMUNITY = 'https://chat.whatsapp.com/GioKCxFS8u6Cd5WAzLh8gy';
const WA = '60179172133';
const TG = 'https://t.me/abcleagueapp';

const AREAS = {
  johor: { label: 'Johor', short: 'Johor', test: (e) => e.country === 'MY' && JOHOR.test(`${e.state} ${e.city} ${e.venue} ${e.title}`) },
  'kuala-lumpur': { label: 'KL & Selangor', short: 'KL', test: (e) => e.country === 'MY' && KL.test(`${e.state} ${e.city} ${e.venue} ${e.title}`) },
  singapore: { label: 'Singapore', short: 'Singapore', test: (e) => e.country === 'SG' },
  malaysia: { label: 'All Malaysia', short: 'Malaysia', test: (e) => e.country === 'MY' },
};
const JOHOR = /johor|\bjb\b|skudai|kulai|pasir gudang|iskandar|nusajaya|gelang patah|austin|tebrau|muar|batu pahat|kluang|segamat|senai|masai|permas|bukit indah|setia tropika|mount austin|ulu tiram|pontian|kota tinggi|mersing/i;
const KL = /kuala lumpur|\bkl\b|selangor|petaling|subang|shah alam|klang|cheras|puchong|cyberjaya|putrajaya|bangsar|kepong|ampang|damansara|bukit jalil|setapak|seri kembangan|kajang|bangi|rawang|sri petaling|bandar utama/i;
const SPORTS = { all: 'All sports', badminton: 'Badminton', pickleball: 'Pickleball' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const BRANDS = ['Yonex', 'Victor', 'Li-Ning', 'Li Ning', 'Kumpoo', 'Apacs', 'Felet', 'Fleet', 'Maxbolt', 'RSL', 'ProKennex', 'Mizuno', 'Kawasaki', 'Ashaway', 'Joola', 'Selkirk', 'Franklin', 'Head', 'Babolat', 'Wilson', 'Paddletek', 'Gearbox', 'Onix', 'PROTECH', 'PRIND', 'AmpQuartz', 'AQ Smash', '100PLUS', 'Petronas', 'Maybank', 'CIMB', 'Milo', 'Yakult', 'Decathlon', 'Proton', 'Perodua'];
const CATS = [
  ['Men\'s', /\bmen'?s\b|\bmale\b|\blelaki\b|\b(ms|md)\b/i],
  ['Women\'s', /\bwomen'?s\b|\bladies\b|\bfemale\b|\bwanita\b|\b(ws|wd)\b/i],
  ['Mixed', /\bmixed\b|\bcampuran\b|\bxd\b/i],
  ['Junior', /\bjunior\b|\bu-? ?(9|10|11|12|13|14|15|16|17|18|19|21)\b|\bunder[ -]?(9|1\d|21)\b|\bremaja\b|\bkids\b|\byouth\b|\bbawah\b/i],
  ['Veteran / 35+', /\bveteran\b|\bvets?\b|\b(35|40|45|50|55|60|65)\s?\+|\bmasters\b|\babove (35|40|45|50)\b|\bsenior citizen\b/i],
  ['Open', /\bopen\b|\bterbuka\b/i],
  ['Team', /\bteam\b|\bberpasukan\b|\binter-?club\b|\bleague\b|\bsquad\b/i],
  ['Bakat Baru / beginner', /bakat baru|\bbeginner\b|\bnovice\b|\bnewbie\b/i],
  ['Amatur', /\bamat(eu)?ur\b|\bamateur\b/i],
  ['Semi-Pro', /semi[- ]?pro/i],
  ['DUPR / rating', /\bdupr\b|\b[2-5]\.[05]\b/i],
];
const MATCH = [['Singles', /\bsingles?\b|\bperseorangan\b|\b(ms|ws)\b/i], ['Doubles', /\bdoubles?\b|\bberegu\b|\b(md|wd)\b/i], ['Mixed doubles', /\bmixed\b|\bxd\b/i], ['Team', /\bteam\b|\bberpasukan\b|\binter-?club\b/i]];

const norm = (s) => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\b(sdn bhd|the|badminton|court|courts|hall|centre|center|arena|sports?|complex)\b/g, ' ').replace(/\s+/g, ' ').trim();
const ymd = (d) => new Date(d + 'T00:00:00+08:00');
const todayStr = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
const count = (arr) => arr.reduce((m, k) => (m[k] = (m[k] || 0) + 1, m), {});
const top = (obj, n = 10) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n);

function textOf(e) { return [e.title, e.categories, (e.divisions || []).map((d) => d.name).join(' | '), e.description].filter(Boolean).join(' | '); }
function feeOf(e) {
  const t = [e.fee, ...(e.divisions || []).map((d) => d.fee)].join(' ');
  const m = /(RM|MYR|S\$|SGD)\s?(\d{1,4}(?:\.\d+)?)/i.exec(t) || /(\d{1,4})\s?(RM|MYR)/i.exec(t);
  if (!m) return null;
  const cur = /S\$|SGD/i.test(m[0]) ? 'SGD' : 'MYR';
  const v = parseFloat(/\d/.test(m[2]) ? m[2] : m[1]);
  return v > 0 && v < 5000 ? { cur, v } : null;
}

function computeStats(events, orgs, area, sport) {
  const A = AREAS[area] || AREAS.johor;
  const today = todayStr();
  const list = events.filter((e) => e.status === 'published' && A.test(e) && (sport === 'all' || e.sport === sport));
  const past = list.filter((e) => e.history || e.start_date < today);
  const upcoming = list.filter((e) => !e.history && e.start_date >= today);
  const orgName = new Map((orgs || []).map((o) => [o.id, o]));
  // venues
  const vmap = new Map();
  for (const e of list) {
    const k = norm(e.venue); if (!k || k.length < 3 || /clusters|various|\btb[ac]\b|to be (confirmed|announced)|online|nationwide/i.test(e.venue)) continue;
    const v = vmap.get(k) || { names: {}, city: e.city || e.state || '', events: 0, orgs: new Set(), sports: new Set(), dates: [] };
    v.names[e.venue] = (v.names[e.venue] || 0) + 1; v.events++; if (e.organizer_id || e.organizer) v.orgs.add(e.organizer_id || e.organizer); v.sports.add(e.sport); v.dates.push(e.start_date);
    vmap.set(k, v);
  }
  let venues = [...vmap.values()].map((v) => {
    const ds = v.dates.sort(); const gaps = ds.slice(1).map((d, i) => (ymd(d) - ymd(ds[i])) / 864e5).filter((g) => g >= 0);
    const gap = gaps.length ? median(gaps) : null;
    const next = ds.find((d) => d >= today) || '';
    return { name: top(v.names, 1)[0][0], city: v.city, events: v.events, organisers: v.orgs.size, sports: [...v.sports], first: ds[0], last: ds[ds.length - 1], next, gap,
      freq: gap == null ? 'One event so far' : gap <= 10 ? 'About weekly' : gap <= 20 ? 'About every 2 weeks' : gap <= 45 ? 'About monthly' : 'Every few months',
      score: v.events * 2 + v.orgs.size * 3 + (gap != null ? Math.max(0, 60 - gap) / 15 : 0) };
  }).sort((a, b) => b.score - a.score);
  const sc = venues.map((v) => v.score), hi = Math.max(0, ...sc), lo = Math.min(hi, ...sc);
  venues = venues.map((v) => ({ ...v, stars: venues.length < 3 || hi === lo ? 3 : 1 + Math.round((4 * (v.score - lo)) / (hi - lo)) })).slice(0, 15);
  // timing
  const months = Array(12).fill(0), days = Array(7).fill(0), durations = { '1 day': 0, '2 days': 0, '3+ days': 0 }, starts = {};
  for (const e of list) {
    const d = ymd(e.start_date); months[d.getMonth()]++; days[(d.getDay() + 6) % 7]++;
    const len = e.end_date && e.end_date >= e.start_date ? Math.round((ymd(e.end_date) - d) / 864e5) + 1 : 1;
    durations[len >= 3 ? '3+ days' : len === 2 ? '2 days' : '1 day']++;
    const t = /(\d{1,2})[.:]?(\d{2})?\s*(am|pm)/i.exec(e.start_time || ''); if (t) { let h = +t[1] % 12 + (/pm/i.test(t[3]) ? 12 : 0); starts[h < 12 ? 'Morning (before 12pm)' : h < 17 ? 'Afternoon' : 'Evening'] = (starts[h < 12 ? 'Morning (before 12pm)' : h < 17 ? 'Afternoon' : 'Evening'] || 0) + 1; }
  }
  const leads = list.filter((e) => e.reg_deadline).map((e) => (ymd(e.start_date) - ymd(e.reg_deadline)) / 864e5).filter((x) => x >= 0 && x < 120);
  // categories & match types
  const cats = {}, match = {}; let withCats = 0;
  for (const e of list) {
    const t = textOf(e); let any = false;
    for (const [k, re] of CATS) if (re.test(t)) { cats[k] = (cats[k] || 0) + 1; any = true; }
    for (const [k, re] of MATCH) if (re.test(t)) match[k] = (match[k] || 0) + 1;
    if (any) withCats++;
  }
  // fees & prizes
  const fees = { MYR: [], SGD: [] }; for (const e of list) { const f = feeOf(e); if (f) fees[f.cur].push(f.v); }
  const withPrize = list.filter((e) => (e.prize || '').trim()).length;
  const cash = list.filter((e) => /\b(RM|MYR|S\$|SGD|cash)\b/i.test(e.prize || '')).length;
  // sponsors & brands
  const sp = {};
  for (const e of list) {
    const seen = new Set((e.sponsors || []).map((s) => s.trim()).filter(Boolean));
    const t = `${e.title} ${e.description || ''} ${e.prize || ''} ${e.categories || ''}`;
    for (const b of BRANDS) if (new RegExp(`\\b${b.replace(/[-\s]/g, '[- ]?')}\\b`, 'i').test(t)) seen.add(b.replace('Li Ning', 'Li-Ning'));
    for (const s of seen) sp[s] = (sp[s] || 0) + 1;
  }
  // organisers
  const om = {};
  for (const e of list) { const k = e.organizer_id || e.organizer; if (!k) continue; const o = om[k] || { id: e.organizer_id || '', name: (orgName.get(e.organizer_id) || {}).name || e.organizer, events: 0, venues: new Set(), trust: (orgName.get(e.organizer_id) || {}).trust_level || '' }; o.events++; if (e.venue) o.venues.add(norm(e.venue)); om[k] = o; }
  const organisers = Object.values(om).sort((a, b) => b.events - a.events).slice(0, 10).map((o) => ({ ...o, venues: o.venues.size }));
  const dates = list.map((e) => e.start_date).sort();
  const sportsCount = count(list.map((e) => e.sport));
  return {
    area, sport, label: A.label, n: list.length, past: past.length, upcoming: upcoming.length, organisers_n: Object.keys(om).length, venues_n: vmap.size,
    from: dates[0] || '', to: dates[dates.length - 1] || '', sports: sportsCount,
    venues, months, days, durations, starts, lead_days: median(leads),
    categories: top(cats, 12), match: top(match, 4), with_categories: withCats,
    fees: { MYR: { n: fees.MYR.length, median: median(fees.MYR), min: fees.MYR.length ? Math.min(...fees.MYR) : null, max: fees.MYR.length ? Math.max(...fees.MYR) : null }, SGD: { n: fees.SGD.length, median: median(fees.SGD), min: fees.SGD.length ? Math.min(...fees.SGD) : null, max: fees.SGD.length ? Math.max(...fees.SGD) : null } },
    prizes: { stated: withPrize, cash },
    sponsors: top(sp, 12), organisers,
    gaps: gaps({ list, months, days, cats, venues, sportsCount, sport, today }),
    computed_at: new Date().toISOString(),
  };
}

// rule-based gaps: facts from the data (the AI view adds opinion on top, clearly labelled)
function gaps({ list, months, days, cats, venues, sportsCount, sport, today }) {
  const out = []; if (list.length < 3) return out;
  const c = (k) => cats[k] || 0;
  if (c('Women\'s') < c('Men\'s') * 0.6) out.push({ title: 'Few women\'s categories', fact: `${c('Women\'s')} of ${list.length} events list a women's category, against ${c('Men\'s')} with a men's category.` });
  if (c('Junior') <= Math.max(1, list.length * 0.15)) out.push({ title: 'Junior events are scarce', fact: `Only ${c('Junior')} of ${list.length} events list junior or under-age categories.` });
  if (c('Veteran / 35+') <= Math.max(1, list.length * 0.1)) out.push({ title: 'Little for veteran players', fact: `Only ${c('Veteran / 35+')} of ${list.length} events list a veteran or 35+ category.` });
  if (c('Bakat Baru / beginner') <= Math.max(1, list.length * 0.1)) out.push({ title: 'Beginner-friendly events are rare', fact: `Only ${c('Bakat Baru / beginner')} of ${list.length} events are aimed at beginners (Bakat Baru / novice).` });
  const now = new Date(today + 'T00:00:00+08:00').getMonth(); if (list.length >= 15) { const next6 = [0, 1, 2, 3, 4, 5].map((i) => (now + i) % 12);
  const quiet = next6.filter((m) => months[m] === Math.min(...next6.map((x) => months[x]))).slice(0, 3);
  if (quiet.length) out.push({ title: `Quiet months ahead: ${quiet.map((m) => MONTHS[m]).join(', ')}`, fact: `Fewest tournaments listed in ${quiet.map((m) => MONTHS[m]).join(', ')} over the next six months.` }); }
  const wk = days[5] + days[6]; if (list.length >= 5 && wk / list.length > 0.75) out.push({ title: 'Almost everything is on weekends', fact: `${Math.round((wk / list.length) * 100)}% of events start on a Saturday or Sunday; weekday-evening leagues face little competition.` });
  if (sport === 'all' && (sportsCount.pickleball || 0) < (sportsCount.badminton || 0) * 0.5) out.push({ title: 'Pickleball is under-served', fact: `${sportsCount.pickleball || 0} pickleball events against ${sportsCount.badminton || 0} badminton events.` });
  const hot = venues.filter((v) => v.events >= 2 && (!v.next || (new Date(v.next) - new Date(today)) / 864e5 > 45)).slice(0, 2);
  for (const v of hot) out.push({ title: `Open dates at ${v.name}`, fact: `${v.events} tournaments have been held at ${v.name}, but nothing is listed there for the next 45 days.` });
  return out.slice(0, 7);
}

// ---------- AQ AI market view ----------
const AI_SYS = `You are AQ AI, the tournament-market analyst for The AQ Times (a sports community app in Johor Bahru, Malaysia).
You get statistics computed from the tournaments AQ Times has tracked for one area. Write a short, practical market view for tournament organisers.
Rules: use the numbers given and say when the sample is small. Where data is thin, give your prediction and reasoning, clearly as a view, never as a fact. Never invent venue names, sponsors or numbers that are not in the data. Prices in the local currency. Plain, friendly English.
Return JSON only: {"headline":"one line","summary":"3-4 sentences","best_time":"when to run (months, day, start time) and why","categories":"which categories to offer and why","venues":"venue advice","pricing":"entry fee and prize advice","gaps":[{"title":"","why":"","idea":"a concrete tournament idea"}],"confidence":"low|medium|high"}`;
async function aiView(complete, stats) {
  const slim = { ...stats, venues: stats.venues.slice(0, 8).map(({ name, city, events, organisers, freq, next, stars }) => ({ name, city, events, organisers, freq, next, stars })) };
  const txt = await complete([{ role: 'system', content: AI_SYS }, { role: 'user', content: JSON.stringify(slim) }]);
  try { const j = JSON.parse((/\{[\s\S]*\}/.exec(txt || '') || ['{}'])[0]); return j.summary ? { ...j, at: new Date().toISOString() } : {}; } catch { return {}; }
}

// ---------- content ----------
const PARTNER = {
  title: 'Partner with the AmpQuartz Badminton Club',
  lede: 'Run your tournament as an AmpQuartz Badminton Club (ABC) partner event and get the club, its sponsors and its 4,000+ members behind it.',
  benefits: [
    ['Sponsorship', 'ABC-approved tournaments get sponsorship support from AQ Smash and its brand partners.'],
    ['Collaboration', 'Co-host with the club, use its venues and community, and work with AQ KOL creators on content and livestreams.'],
    ['Tournament data system', 'Entries, draws, results and the market data on this page, so you plan with numbers, not guesses.'],
    ['Ranking points', 'Results count towards the ABC League ranking, and ABC signed players are eligible to play, so stronger fields come to you.'],
    ['Promotion', 'Featured on The AQ Times Events tab and shared with 4,000+ ABC members on WhatsApp and Telegram.'],
    ['AQ Trust badge', 'Partner organisers can be verified on their AQ Times organiser profile, so players trust your event.'],
  ],
  note: 'ABC approval works alongside BAM or state association sanctioning (in Johor, JHBA); it doesn\'t replace it.',
};
const HOWTO = [
  ['Choose your format and categories', 'Look at what players in your area enter (see "What players enter" above). Decide singles, doubles, mixed or team; the levels (Bakat Baru, Amatur, Semi-Pro, Open); and age groups like juniors or 35+.'],
  ['Get it sanctioned', 'BAM says every badminton tournament in Malaysia should be sanctioned by BAM and/or the state association. Sanctioning lets you appoint qualified umpires and referees and keeps rules in line with the BWF Laws. BAM lists fees of RM250 (state junior), RM500 (state adult), RM500 (national junior) and RM1,000 (national adult). BAM and state players and officials can be penalised for playing unsanctioned events.'],
  ['Book the venue early', 'Popular venues (ranked above) host events often, so book weeks ahead. Check you have enough courts: use the planner to work out court-hours from your entries.'],
  ['Set fees and prizes', 'Price against the local median (see "Fees and prizes"). Medals and vouchers suit Bakat Baru; cash and brand gear pull Semi-Pro and Open players.'],
  ['Line up officials, shuttles and scoring', 'Book a referee and umpires, order enough shuttles, and use the current scoring: from 4 January 2027 the BWF plays 15-point games (3×15).'],
  ['Bring in sponsors', 'Brands already active in your area are listed above. Offer them naming, court-side banners, prize sponsorship and social posts.'],
  ['Promote it', 'List it on The AQ Times for free, share it with the AmpQuartz Badminton Club community, and post the registration link early.'],
  ['Run the day and publish results', 'Keep to the schedule, publish draws and results the same day, and post photos. A good record builds your AQ Trust score for next time.'],
];
const FAQ = [
  ['How do I organise a badminton tournament in Johor?', 'Pick your categories and levels, get the tournament sanctioned by BAM and/or JHBA, book a venue with enough courts, set fees and prizes, line up a referee, umpires and shuttles, find sponsors, then promote it on The AQ Times and to the AmpQuartz Badminton Club community.'],
  ['Which venues host the most tournaments?', 'The Organiser Hub ranks venues by how many tournaments and different organisers they have hosted and how often, with a 1 to 5 star popularity rating. Venues that host events often are usually in demand with players.'],
  ['When is the best time to run a tournament?', 'The hub shows which months, days and start times are most common in each area, and which months are quiet. Quiet months mean less competition for entries; busy months show proven demand.'],
  ['What does an AmpQuartz Badminton Club partner tournament get?', 'Sponsorship support from AQ Smash and its brand partners, collaboration with the club, the AQ Times tournament data system, ABC League ranking points with ABC signed players eligible, promotion to 4,000+ members, and an AQ Trust badge on your organiser profile.'],
  ['Is the AQ AI market view a fact?', 'No. The numbers come from tournaments AQ Times has tracked. The AQ AI view is analysis and prediction based on those numbers, and is labelled as a view. It gets better as more tournaments are tracked.'],
];

// ---------- rendering ----------
const fmt = (n) => (n == null ? '–' : Number(n).toLocaleString('en-US'));
const dShort = (d) => (d ? new Date(d + 'T00:00:00+08:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const stars = (n) => `<span class="o-stars" aria-label="${n} out of 5 stars">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
function bars(items, max) { const m = max || Math.max(1, ...items.map((x) => x[1])); return `<div class="o-bars">${items.map(([k, v]) => `<div class="o-bar"><span>${esc(k)}</span><b><i style="width:${v ? Math.max(4, (v / m) * 100).toFixed(0) : 0}%"></i></b><em>${v}</em></div>`).join('')}</div>`; }
function tabs(area, sport, inApp) {
  const a = Object.entries(AREAS).filter(([k]) => k !== 'malaysia' || true).map(([k, v]) => inApp ? `<button type="button" class="o-tab${k === area ? ' on' : ''}" data-act="org-area:${k}">${esc(v.short)}</button>` : `<a class="o-tab${k === area ? ' on' : ''}" href="/organise/${k}">${esc(v.short)}</a>`).join('');
  const s = Object.entries(SPORTS).map(([k, v]) => inApp ? `<button type="button" class="o-chip${k === sport ? ' on' : ''}" data-act="org-sport:${k}">${esc(v)}</button>` : `<a class="o-chip${k === sport ? ' on' : ''}" href="/organise/${area}${k === 'all' ? '' : '?sport=' + k}">${esc(v)}</a>`).join('');
  return `<div class="o-tabs" role="tablist">${a}</div><div class="o-chips">${s}</div>`;
}
function partnerBox(compact = false) {
  const msg = encodeURIComponent('Hi AQ Smash, I organise tournaments and I\'d like to partner with the AmpQuartz Badminton Club. Here are my tournament details:');
  return `<section class="o-partner${compact ? ' compact' : ''}" id="partner"><div class="g-cta-k">AMPQUARTZ BADMINTON CLUB · PARTNER EVENTS</div><h2>${esc(PARTNER.title)}</h2><p>${esc(PARTNER.lede)}</p>
    ${compact ? '' : `<div class="o-ben">${PARTNER.benefits.map(([t, d]) => `<div><b>${esc(t)}</b><span>${esc(d)}</span></div>`).join('')}</div>`}
    <div class="o-pb"><a class="btn" href="https://wa.me/${WA}?text=${msg}" target="_blank" rel="noopener" data-ev="org:partner-wa">Apply to partner on WhatsApp</a>${compact ? '<a class="btn ghost-w" href="/organise#partner" data-act="organise:johor">See all partner benefits</a>' : '<a class="btn ghost-w" href="#lead" data-act="org-lead">Leave your details</a>'}</div>
    ${compact ? '' : `<p class="o-pnote">${esc(PARTNER.note)}</p>`}</section>`;
}
function leadForm(area, sport) {
  return `<section class="g-sec" id="lead"><h2 class="g-h2">Tell us about your tournament</h2><p class="g-p">Leave your details and the AQ Smash team will get back to you about sponsorship, collaboration and listing.</p>
  <form class="o-form" data-lead novalidate>
    <label>Your name<input name="name" required maxlength="120" autocomplete="name"></label>
    <label>Club or company<input name="organisation" maxlength="160" autocomplete="organization"></label>
    <label>WhatsApp number<input name="whatsapp" required inputmode="tel" maxlength="30" autocomplete="tel" placeholder="+60 1X-XXX XXXX"></label>
    <input type="hidden" name="area" value="${esc(area)}"><input type="hidden" name="sport" value="${esc(sport)}">
    <fieldset><legend>I'm interested in</legend>${['Sponsorship', 'Partnering with ABC', 'Listing my tournament', 'Venue booking', 'Tournament data'].map((x) => `<label class="o-chk"><input type="checkbox" name="interest" value="${x}"> ${x}</label>`).join('')}</fieldset>
    <label>About your tournament (optional)<textarea name="message" maxlength="1200" rows="3" placeholder="Sport, date, venue, categories, expected players…"></textarea></label>
    <button type="submit" class="btn">Send my details</button><p class="o-msg" role="status" aria-live="polite"></p>
  </form></section>`;
}
function planner(area, sport) {
  return `<section class="g-sec o-plan" id="planner" data-planner data-area="${esc(area)}" data-sport="${esc(sport)}"><h2 class="g-h2">Tournament planner</h2>
  <p class="g-p">Work out how many matches, courts and hours your tournament needs, then ask AQ AI for a plan based on the data for ${esc((AREAS[area] || AREAS.johor).label)}.</p>
  <div class="o-grid">
    <label>Categories<input type="number" name="cats" min="1" max="40" value="6"></label>
    <label>Entries per category<input type="number" name="entries" min="2" max="256" value="16"></label>
    <label>Format<select name="format"><option value="ko">Knockout</option><option value="groups">Groups of 4, then knockout</option><option value="rr">Round robin (small groups)</option></select></label>
    <label>Courts<input type="number" name="courts" min="1" max="60" value="8"></label>
    <label>Minutes per match<input type="number" name="mins" min="10" max="90" value="30"></label>
    <label>Hours per day<input type="number" name="hours" min="2" max="16" value="10"></label>
  </div>
  <div class="o-out" aria-live="polite"></div>
  <p class="hint">Minutes per match is your estimate: with 15-point games (3×15) matches are shorter than they were with 21 points.</p>
  <h3 class="g-h3">Ask AQ AI for a plan</h3>
  <div class="o-grid">
    <label>Month<select name="month">${MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}</select></label>
    <label>Players you want<select name="target"><option>Beginners (Bakat Baru)</option><option>Club players (Amatur)</option><option>Strong club / state (Semi-Pro)</option><option>Open / elite</option><option>Juniors</option><option>Veterans (35+)</option><option>Mixed levels</option></select></label>
    <label class="wide">Anything else (optional)<input name="notes" maxlength="300" placeholder="Venue in mind, budget, sponsors, prize ideas…"></label>
  </div>
  <button type="button" class="btn" data-plan-ai>Get my AQ AI plan</button>
  <div class="o-ai" aria-live="polite"></div></section>`;
}

function body(area, sport, row, inApp = false) {
  const A = AREAS[area] || AREAS.johor;
  const s = (row && row.stats && row.stats.n != null) ? row.stats : null;
  const ai = (row && row.ai && row.ai.summary) ? row.ai : null;
  let h = `<div class="g-k">THE AQ TIMES · ORGANISER HUB</div><h1 class="${inApp ? 'ev-title' : 'seo-h1'}">Plan a tournament players want to join</h1>
  <p class="sum">Data on every tournament AQ Times tracks in ${esc(A.label)}: the busiest venues, the best months and days, the categories players enter, fees, prizes and sponsors. Plus AQ AI's view of the gaps in the market.</p>
  ${tabs(area, sport, inApp)}`;
  if (!s || !s.n) {
    h += `<p class="g-note">Not enough tournaments tracked here yet for ${esc(SPORTS[sport] || sport)}. Try another area or sport; the data grows every day as AQ Times finds new events.</p>`;
  } else {
    h += `<div class="o-kpis"><div><b>${fmt(s.n)}</b><span>tournaments</span></div><div><b>${fmt(s.organisers_n)}</b><span>organisers</span></div><div><b>${fmt(s.venues_n)}</b><span>venues</span></div><div><b>${fmt(s.upcoming)}</b><span>upcoming</span></div></div>
    <p class="hint">Based on ${fmt(s.n)} tournaments AQ Times has tracked in ${esc(A.label)} (${dShort(s.from)} to ${dShort(s.to)}). Updated ${dShort(String(s.computed_at || '').slice(0, 10))}. ${s.n < 30 ? 'Early data: treat patterns as a guide.' : ''}</p>`;
    if (ai) h += `<section class="g-sec o-ai-view"><div class="o-ai-tag">AQ AI VIEW · ANALYSIS AND PREDICTIONS, NOT FACTS · CONFIDENCE: ${esc(String(ai.confidence || 'low').toUpperCase())}</div><h2 class="g-h2">${esc(ai.headline || 'The market right now')}</h2><p class="g-p">${esc(ai.summary)}</p>
      <div class="o-aigrid">${[['When to run it', ai.best_time], ['Categories to offer', ai.categories], ['Venues', ai.venues], ['Fees and prizes', ai.pricing]].filter((x) => x[1]).map(([t, d]) => `<div><b>${esc(t)}</b><span>${esc(d)}</span></div>`).join('')}</div></section>`;
    const gapsAll = [...(s.gaps || []).map((g) => ({ ...g, src: 'data' })), ...((ai && ai.gaps) || []).map((g) => ({ title: g.title, fact: g.why, idea: g.idea, src: 'ai' }))];
    if (gapsAll.length) h += `<section class="g-sec"><h2 class="g-h2">Gaps in the market</h2><p class="g-p">Where players are under-served. Cards marked <b>Data</b> come straight from the numbers; <b>AQ AI</b> cards are AQ AI's view.</p><div class="o-gaps">${gapsAll.map((g) => `<div class="o-gap ${g.src}"><span class="o-src">${g.src === 'ai' ? 'AQ AI view' : 'Data'}</span><b>${esc(g.title)}</b><p>${esc(g.fact || '')}</p>${g.idea ? `<p class="o-idea"><span>Idea</span>${esc(g.idea)}</p>` : ''}</div>`).join('')}</div></section>`;
    if (s.venues.length) h += `<section class="g-sec"><h2 class="g-h2">Most popular venues</h2><p class="g-p">Ranked by how many tournaments and different organisers a venue has hosted, and how often. When many organisers keep coming back to the same venue, it's usually because the events fill up.</p>
      <ol class="o-venues">${s.venues.slice(0, 10).map((v, i) => `<li><span class="o-rank">${i + 1}</span><div><b>${esc(v.name)}</b>${stars(v.stars)}<span class="o-vmeta">${esc(v.city || '')}${v.city ? ' · ' : ''}${v.events} tournament${v.events === 1 ? '' : 's'} · ${v.organisers} organiser${v.organisers === 1 ? '' : 's'} · ${esc(v.freq)}${v.next ? ' · next ' + dShort(v.next) : ''}</span></div></li>`).join('')}</ol>
      <p class="g-note">Stars rank venues against each other in this area (5 = busiest; everyone gets 3 until there's enough history to tell them apart). They show popularity with organisers, not court quality.</p></section>`;
    h += `<section class="g-sec"><h2 class="g-h2">When tournaments happen</h2><h3 class="g-h3">By month</h3>${bars(MONTHS.map((m, i) => [m, s.months[i]]))}
      <h3 class="g-h3">By day</h3>${bars(DAYS.map((d, i) => [d, s.days[i]]))}
      <div class="o-facts">${Object.entries(s.durations).map(([k, v]) => `<span><b>${v}</b> ${esc(k)}</span>`).join('')}${s.lead_days != null ? `<span>Entries usually close <b>${s.lead_days} days</b> before</span>` : ''}${Object.entries(s.starts || {}).map(([k, v]) => `<span><b>${v}</b> start in the ${esc(k.toLowerCase())}</span>`).join('')}</div></section>`;
    if (s.categories.length) h += `<section class="g-sec"><h2 class="g-h2">What players enter</h2><p class="g-p">Categories listed by tournaments in ${esc(A.label)} (${s.with_categories} of ${s.n} events list their categories).</p>${bars(s.categories)}${s.match.length ? `<h3 class="g-h3">Match types</h3>${bars(s.match)}` : ''}</section>`;
    const fm = s.fees.MYR, fsg = s.fees.SGD;
    if (fm.n || fsg.n || s.prizes.stated) h += `<section class="g-sec"><h2 class="g-h2">Fees and prizes</h2><div class="o-kpis">${fm.n ? `<div><b>RM${fmt(fm.median)}</b><span>typical entry (RM${fmt(fm.min)}–RM${fmt(fm.max)}, ${fm.n} events)</span></div>` : ''}${fsg.n ? `<div><b>S$${fmt(fsg.median)}</b><span>typical entry (S$${fmt(fsg.min)}–S$${fmt(fsg.max)})</span></div>` : ''}<div><b>${s.prizes.stated}</b><span>events state a prize${s.prizes.cash ? ` (${s.prizes.cash} with cash)` : ''}</span></div></div><p class="hint">Entry fees are the lowest fee each event lists, per player or pair as stated.</p></section>`;
    h += `<section class="g-sec"><h2 class="g-h2">Active sponsors and brands</h2>${s.sponsors.length ? bars(s.sponsors) : '<p class="g-note">Not enough sponsor data yet. AQ Times reads each tournament\'s page for sponsors; this list fills in as more events are tracked.</p>'}</section>`;
    if (s.organisers.length) h += `<section class="g-sec"><h2 class="g-h2">Most active organisers</h2><ol class="o-orgs">${s.organisers.map((o) => `<li><b>${o.id ? `<a href="/organisers/${slug(o.name)}-${o.id}" data-act="org:${o.id}">${esc(o.name)}</a>` : esc(o.name)}</b><span>${o.events} tournament${o.events === 1 ? '' : 's'} · ${o.venues} venue${o.venues === 1 ? '' : 's'}${o.trust ? ' · AQ Trust: ' + esc(o.trust) : ''}</span></li>`).join('')}</ol></section>`;
  }
  h += planner(area, sport);
  h += partnerBox();
  h += `<section class="g-sec"><h2 class="g-h2">How to organise a tournament, step by step</h2><ol class="g-steps">${HOWTO.map(([t, d], i) => `<li><b class="g-sn">${i + 1}</b><div><b>${esc(t)}</b><p>${esc(d)}</p></div></li>`).join('')}</ol>
    <p class="g-note">Sanctioning fees from <a href="https://bam.org.my/frequently-asked-questions" target="_blank" rel="noopener">BAM's FAQ</a>. New to the rules? Read the <a href="/guide" data-act="guide:main">badminton guide</a> and <a href="/guide/badminton-circuits-ranking-points" data-act="guide:badminton-circuits-ranking-points">circuits &amp; ranking points</a>.</p></section>`;
  h += leadForm(area, sport);
  h += `<section class="g-sec"><h2 class="g-h2">Questions organisers ask</h2>${FAQ.map(([q, a]) => `<details class="g-faq"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;
  h += `<aside class="g-cta big"><div class="g-cta-k">AMPQUARTZ BADMINTON CLUB · JOHOR BAHRU</div><h2>Bring your tournament to 4,000+ players</h2><p>Join the AQ Smash community to meet players, sponsors and venues.</p><div class="g-cta-b"><a class="btn" href="${COMMUNITY}" target="_blank" rel="noopener" data-ev="join:org-group">Join our WhatsApp group</a><a class="btn ghost-w" href="${TG}" target="_blank" rel="noopener" data-ev="join:org-telegram">Get updates on Telegram</a></div></aside>`;
  return h;
}
const slug = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/^(update)?$/, 'organiser');

// small promo card used across the app and pages
function promo(inApp = true) {
  return `<${inApp ? 'button type="button" data-act="organise:johor"' : 'a href="/organise"'} class="o-promo"><span class="o-promo-k">FOR ORGANISERS · NEW</span><b>Organising a tournament? Plan it with real data</b><span>Busiest venues, best dates, popular categories, gaps in the market, and partner with the AmpQuartz Badminton Club ›</span></${inApp ? 'button' : 'a'}>`;
}

module.exports = { AREAS, SPORTS, computeStats, aiView, body, promo, partnerBox, FAQ, PARTNER, HOWTO, slug };
