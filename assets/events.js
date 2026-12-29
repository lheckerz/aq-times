// Tournaments & Events: nearest first (by the reader's IP location), filters by area, country and sport,
// registration / contact links, and the sponsorship and "list your tournament" CTAs.
import { sb, esc } from './common.js';

const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
export const COMMUNITY = 'https://chat.whatsapp.com/GioKCxFS8u6Cd5WAzLh8gy';
const AQ_WA = '60179172133';
const SEA = ['MY', 'SG', 'ID', 'TH', 'VN', 'PH', 'BN', 'KH', 'LA', 'MM', 'TL'];
const NEIGHBOUR = { MY: ['SG'], SG: ['MY'] };
const JOHOR_RE = /johor|skudai|kulai|masai|pasir gudang|iskandar|nusajaya|gelang patah|batu pahat|muar|kluang|segamat|pontian|kota tinggi|mersing|senai|tebrau|mount austin/i;
const COUNTRY = { MY: 'Malaysia', SG: 'Singapore', ID: 'Indonesia', TH: 'Thailand', VN: 'Vietnam', PH: 'Philippines', BN: 'Brunei', KH: 'Cambodia', LA: 'Laos', MM: 'Myanmar', TL: 'Timor-Leste', CN: 'China', HK: 'Hong Kong', TW: 'Taiwan', JP: 'Japan', KR: 'South Korea', IN: 'India', AU: 'Australia', NZ: 'New Zealand', GB: 'England', FR: 'France', DK: 'Denmark', DE: 'Germany', CA: 'Canada', US: 'USA', AE: 'UAE' };
const FLAG = (cc) => cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : '';
const SPORT = { badminton: ['BADMINTON', '#12263F', '#fff'], pickleball: ['PICKLEBALL', '#43A055', '#12263F'], tennis: ['TENNIS', '#21558A', '#fff'], multi: ['MULTI-SPORT', '#C9A227', '#12263F'] };
const LEVEL = { community: 'Open / community', state: 'State', national: 'National', international: 'International', world: 'World Tour / major' };

export const ev = {
  list: [], loaded: false, extra: {},
  geo: LS.get('aq.geo', null),            // {country, region, city, johor}
  scope: LS.get('aq.evScope', 'near'),    // near | johor | MY | SG | SEA | world | XX (country)
  sport: LS.get('aq.evSport', 'all'),
  city: LS.get('aq.evCity', ''),
  org: '', orgs: {},
  settings: {},
};

export async function loadEvents() {
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Malaysia date
  const [{ data }, { data: orgs }] = await Promise.all([
    sb.from('events').select('*').eq('history', false).or(`end_date.gte.${today},and(end_date.is.null,start_date.gte.${today})`).order('start_date').limit(500),
    sb.from('organizers').select('*').limit(1000),
  ]);
  ev.list = data || []; ev.orgs = Object.fromEntries((orgs || []).map((o) => [o.id, o])); ev.loaded = true;
}

// ---------- AQ Trust ----------
const TRUST = {
  official: ['Official body', 'tr-official', 'A governing body or official organising committee.'],
  verified: ['AQ Verified', 'tr-verified', 'Checked and confirmed by the AQ Smash team.'],
  established: ['Established', 'tr-established', 'A solid public track record: websites, social pages, past tournaments.'],
  known: ['Known organiser', 'tr-known', 'Some public track record. Worth a quick check before paying.'],
  new: ['Not yet verified', 'tr-new', 'Little public information found yet. Confirm details directly before paying.'],
  unrated: ['Being checked', 'tr-unrated', 'AQ Trust check is in progress.'],
};
export const orgOf = (e) => (e && e.organizer_id && ev.orgs[e.organizer_id]) || null;
const trustKey = (o) => (o ? (o.kind === 'official' ? 'official' : o.verified ? 'verified' : TRUST[o.trust_level] ? o.trust_level : 'unrated') : 'unrated');
const SHIELD = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3z"/><path fill="none" stroke="var(--tr-bg,#12263F)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m8.5 12 2.4 2.4 4.6-4.8"/></svg>';
export function trustBadge(o, big = false) {
  const k = trustKey(o), [l, cls] = TRUST[k];
  const score = o && o.trust_score != null && k !== 'unrated' ? o.trust_score : null;
  return `<span class="trust ${cls}${big ? ' big' : ''}" title="AQ Trust: ${esc(l)}">${score != null ? `<b class="tr-score">${score}</b>` : `<b class="tr-score tr-icon">${SHIELD}</b>`}<span class="tr-txt"><i>AQ TRUST</i>${esc(l)}</span></span>`;
}
// organiser row on a card: its own big tap target, separate from the card's own link
export function orgRow(o) {
  return `<button type="button" class="ev-orgbtn" data-act="org:${esc(o.id)}" aria-label="Organiser ${esc(o.name)}: profile and AQ Trust"><span class="eo-k">Organised by</span><span class="eo-n">${esc(o.name)} ›</span>${trustBadge(o)}</button>`;
}
const unconfirmed = (e) => e.source === 'crawler' && !/thepicklebase|bwfbadminton|ltam\.my|jotform|forms\.gle|sportssync|ticket2u/i.test((e.reg_url || '') + ' ' + (e.source_url || ''));

// where the reader is, from the network (Vercel edge headers); remembered for a day
export async function loadGeo() {
  if (ev.geo && Date.now() - (ev.geo.at || 0) < 864e5) return;
  try {
    const r = await fetch('/api/geo', { cache: 'no-store' });
    if (r.ok) { const g = await r.json(); ev.geo = { ...g, at: Date.now() }; LS.set('aq.geo', ev.geo); }
  } catch {}
}

const home = () => {
  const g = ev.geo || {};
  const country = g.country || 'MY';
  const johor = country === 'MY' && (g.region === '01' || JOHOR_RE.test(g.city || '') || !g.country);
  return { country, johor, city: g.city || (johor ? 'Johor' : COUNTRY[country] || '') };
};
const isJohor = (e) => e.country === 'MY' && (JOHOR_RE.test(e.state || '') || JOHOR_RE.test(e.city || '') || JOHOR_RE.test(e.venue || ''));

// 0 = your state/city, 1 = your country, 2 = next door (MY/SG), 3 = Southeast Asia, 4 = the world
function tier(e) {
  const h = home();
  if (h.johor && isJohor(e)) return 0;
  if (e.country === h.country) return h.johor ? 1 : 0;
  if ((NEIGHBOUR[h.country] || []).includes(e.country)) return 2;
  if (SEA.includes(e.country) && SEA.includes(h.country)) return 3;
  return 4;
}
function tierLabel(t) {
  const h = home();
  return [h.johor ? 'In Johor' : `In ${COUNTRY[h.country] || 'your country'}`, h.johor ? 'Elsewhere in Malaysia' : `Elsewhere in ${COUNTRY[h.country] || 'your country'}`,
    `Next door: ${(NEIGHBOUR[h.country] || []).map((c) => COUNTRY[c]).join(', ')}`, 'Around Southeast Asia', 'Rest of the world'][t];
}

function filtered() {
  let l = ev.list.filter((e) => ev.sport === 'all' || e.sport === ev.sport || (e.sport === 'multi'));
  if (ev.org) l = l.filter((e) => e.organizer_id === ev.org);
  const s = ev.scope;
  if (s === 'johor') l = l.filter(isJohor);
  else if (s === 'SEA') l = l.filter((e) => SEA.includes(e.country));
  else if (s === 'world' || s === 'near') {} // all
  else if (/^[A-Z]{2}$/.test(s)) l = l.filter((e) => e.country === s);
  return l;
}
// state (Johor, Selangor…) groups its cities (Johor Bahru, Masai, Skudai…); a Johor venue with no state still counts as Johor
const stateOf = (e) => (isJohor(e) ? 'Johor' : (e.state || '').trim());
const cityOf = (e) => (e.city || '').trim();
function byCity(l) {
  if (!ev.city) return l;
  const [k, v] = [ev.city.slice(0, 1), ev.city.slice(2)];
  return l.filter((e) => (k === 's' ? stateOf(e) === v : cityOf(e) === v));
}
// country -> state -> city choices for the events in a list
function placeOptions(l) {
  const tree = new Map();
  for (const e of l) {
    const st = stateOf(e) || cityOf(e); if (!st) continue;
    if (!tree.has(st)) tree.set(st, new Set());
    if (cityOf(e) && cityOf(e) !== st) tree.get(st).add(cityOf(e));
  }
  return [...tree.entries()].sort((a, b) => (a[0] === 'Johor' ? -1 : b[0] === 'Johor' ? 1 : a[0].localeCompare(b[0])));
}

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const d = (s) => new Date(s + 'T00:00:00+08:00');
const fmt = (s) => d(s).toLocaleDateString('en-GB', { timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'short' });
const fmtY = (s) => d(s).toLocaleDateString('en-GB', { timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'short', year: 'numeric' });
function range(e) {
  if (!e.end_date || e.end_date === e.start_date) return fmtY(e.start_date);
  return `${fmt(e.start_date)} – ${fmtY(e.end_date)}`;
}
const daysTo = (s) => Math.ceil((d(s) - Date.now()) / 864e5);
const slug = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'event';
export const eventPath = (e) => `/tournaments/${slug(e.title)}-${e.id}`;
const place = (e) => [e.venue && e.venue !== e.city ? e.venue : '', e.venue && e.city && e.venue.toLowerCase().includes(e.city.toLowerCase()) ? '' : e.city, e.state && e.state !== e.city ? e.state : '', COUNTRY[e.country] || e.country].filter(Boolean).join(', ');
const safeUrl = (u) => /^https?:\/\//i.test(String(u || '')) ? u : '';
function contactLink(c) {
  c = String(c || '').trim(); if (!c) return '';
  if (/@/.test(c) && !/\s/.test(c)) return `<a class="ev-a" href="mailto:${esc(c)}">Email organiser</a>`;
  const digits = c.replace(/[^\d]/g, '');
  if (digits.length >= 8) return `<a class="ev-a" href="tel:+${esc(digits.startsWith('0') ? '6' + digits : digits)}">Call ${esc(c)}</a>`;
  return `<span class="ev-c">${esc(c)}</span>`;
}

function statusChip(e) {
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  if (e.start_date <= today) return '<span class="new">● ON NOW</span>';
  if (e.reg_deadline) {
    const dl = daysTo(e.reg_deadline);
    if (dl < 0) return '<span class="ev-closed">Registration closed</span>';
    if (dl <= 10) return `<span class="ev-close">Registration closes ${dl === 0 ? 'today' : `in ${dl} day${dl === 1 ? '' : 's'}`}</span>`;
  }
  return '';
}
// list card: a summary only. Registration and contact live on the event page, so readers see the facts first.
function card(e, compact = false) {
  const [sl, sbg, sfg] = SPORT[e.sport] || SPORT.badminton;
  const divs = Array.isArray(e.divisions) ? e.divisions.length : 0;
  const facts = [range(e) + (e.start_time ? ', ' + e.start_time : ''), e.fee, !compact && divs ? divs + ' categories' : '', !compact && e.prize ? 'Prize: ' + e.prize : '', e.reg_deadline && daysTo(e.reg_deadline) >= 0 ? 'Register by ' + fmt(e.reg_deadline) : ''].filter(Boolean).map(esc).join(' · ');
  const o = orgOf(e);
  return `<article class="ev${e.featured ? ' is-feat' : ''}"><a class="ev-link" href="${esc(eventPath(e))}" data-act="event:${esc(e.id)}" aria-label="${esc(e.title)}: details"></a>
    <div class="ev-date"><b>${d(e.start_date).getDate()}</b><span>${MON[d(e.start_date).getMonth()]}</span>${e.end_date && e.end_date !== e.start_date ? `<i>to ${fmt(e.end_date)}</i>` : ''}</div><div class="ev-body">
    <div class="chip-row"><span class="ctag" style="background:${sbg};color:${sfg}">${sl}</span>${isJohor(e) ? '<span class="jb">JOHOR</span>' : ''}${statusChip(e)}</div>
    <h3>${esc(e.title)}</h3><div class="ev-meta">${FLAG(e.country)} ${esc(place(e))}</div><div class="ev-meta">${facts}</div>
    ${o ? orgRow(o) : ''}${unconfirmed(e) ? '<div class="ev-unconf">Found online · details not yet confirmed</div>' : ''}
    ${!compact && e.description ? `<p class="ev-desc">${esc(e.description)}</p>` : ''}<span class="ev-more">View details ›</span></div></article>`;
}

const phoneOf = (c) => { const m = /(\+?\d[\d\s-]{7,})/.exec(String(c || '')); if (!m) return ''; let n = m[1].replace(/[^\d]/g, ''); if (n.startsWith('0')) n = '6' + n; return n.length >= 10 ? n : ''; };
const ymd = (s) => String(s || '').replace(/-/g, '');
function calLink(e) {
  const end = new Date(d(e.end_date || e.start_date).getTime() + 864e5).toISOString().slice(0, 10);
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.title)}&dates=${ymd(e.start_date)}/${ymd(end)}&location=${encodeURIComponent(place(e))}&details=${encodeURIComponent((e.description || '') + '\n\nhttps://aqtimes.news' + eventPath(e))}`;
}
export const findEvent = (id) => ev.list.find((x) => x.id === id) || ev.extra[id];
export async function fetchEvent(id) {
  if (findEvent(id)) return findEvent(id);
  const { data } = await sb.from('events').select('*').eq('id', id).eq('status', 'published').maybeSingle();
  if (data) ev.extra[id] = data;
  return data;
}
// organiser profile: AQ Trust, what the web says, upcoming and past tournaments
export async function fetchOrgEvents(id) {
  const { data } = await sb.from('events').select('*').eq('organizer_id', id).order('start_date', { ascending: false }).limit(300);
  return data || [];
}
export function orgSheetHTML(o, list) {
  const sg = o.signals || {};
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const up = list.filter((e) => (e.end_date || e.start_date) >= today).sort((a, b) => a.start_date.localeCompare(b.start_date));
  const past = list.filter((e) => (e.end_date || e.start_date) < today);
  const years = [...new Set(past.map((e) => e.start_date.slice(0, 4)))];
  const tick = (ok, t) => `<li class="${ok ? 'tb-ok' : 'tb-no'}">${ok ? '✓' : '–'} ${t}</li>`;
  let h = `<header class="sheet-bar"><button type="button" class="back" data-act="close-story" aria-label="Back">‹ Back</button>
    <span class="sheet-wm" aria-hidden="true"><i>THE</i><b>AQ</b><em>TIMES</em></span><span style="width:64px"></span></header><div class="sheet-body" id="sheetBody">`;
  h += `<div class="org-k">ORGANISER</div><h1 id="sheetTitle" class="ev-title">${esc(o.name)}</h1>${trustBadge(o, true)}
    <p class="ev-lede">${esc(o.summary || TRUST[trustKey(o)][2])}</p>
    <div class="trust-box"><div class="tb-h">AQ Trust${o.trust_score != null && trustKey(o) !== 'unrated' ? ` <b>${o.trust_score}/100</b>` : ''}</div><p>${esc(TRUST[trustKey(o)][2])}</p>
    ${sg.early ? `<ul class="tb-l">${tick(sg.listed, 'Listed on a tournament directory (RallySport, PickleBase, BWF…)')}${tick(sg.platform, 'Uses its own registration form or platform')}${tick(sg.contact, 'Publishes a contact')}${tick(sg.aq_events > 1, `${sg.aq_events || 0} tournament${sg.aq_events === 1 ? '' : 's'} on The AQ Times`)}</ul><p class="hint">Early rating from what The AQ Times knows so far. A full web check (websites, social pages, news, past tournaments) updates it.</p>` : ''}
    ${o.kind === 'official' || !sg.checked ? '' : `<ul class="tb-l">${tick(sg.sites >= 3, `Mentioned on ${sg.sites || 0} website${sg.sites === 1 ? '' : 's'}`)}${tick(sg.website, 'Has its own website')}${tick(sg.facebook || sg.instagram, 'Public Facebook / Instagram page')}${tick(sg.news > 0, `${sg.news || 0} news mention${sg.news === 1 ? '' : 's'}`)}${tick(sg.past_events > 0, `${sg.past_events || 0} past tournament${sg.past_events === 1 ? '' : 's'} found`)}${tick(sg.platform, 'Uses a proper registration platform')}${tick(sg.contact, 'Publishes a contact')}</ul><p class="hint">Last checked ${esc(sg.checked)}.</p>`}
    <p class="hint">AQ Trust is a guide built from public information, not an endorsement. Always confirm details with the organiser before paying.</p></div>
    <div class="org-links">${[o.website && ['Website', o.website], o.facebook && ['Facebook', o.facebook], o.instagram && ['Instagram', o.instagram]].filter(Boolean).map(([l, u]) => `<a class="ev-a" href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${l} ›</a>`).join('')}</div>`;
  h += `<div class="label" style="margin-top:20px"><span class="sq"></span><span>Upcoming · ${up.length}</span><span class="ln"></span></div>` + (up.length ? up.map((e) => card(e, true)).join('') : '<p class="p">No upcoming tournaments listed.</p>');
  h += `<div class="label" style="margin-top:20px"><span class="sq navy"></span><span>Past tournaments · ${past.length}</span><span class="ln"></span></div>`;
  h += past.length ? years.map((y) => `<div class="group">${y}</div>` + past.filter((e) => e.start_date.startsWith(y)).map((e) => `<div class="past"><b>${esc(e.title)}</b><span>${esc(range(e))} · ${esc(place(e))}</span>${safeUrl(e.source_url) ? `<a href="${esc(e.source_url)}" target="_blank" rel="noopener">Source ›</a>` : ''}</div>`).join('')).join('') : '<p class="p">No past tournaments found yet. The AQ Times keeps looking.</p>';
  h += orgPromoHTML() + `<button type="button" class="btn ghost sm" style="margin-top:16px" data-act="ev-all">All tournaments &amp; events</button><div style="height:calc(24px + var(--safe-b))"></div></div>`;
  return h;
}

// event page inside the app: summary table first, then the organiser's links
export function eventSheetHTML(e) {
  const [sl, sbg, sfg] = SPORT[e.sport] || SPORT.badminton;
  const reg = safeUrl(e.reg_url), info = safeUrl(e.info_url), wa = phoneOf(e.contact);
  const dl = e.reg_deadline ? daysTo(e.reg_deadline) : null;
  const o = orgOf(e);
  const divs = Array.isArray(e.divisions) ? e.divisions : [];
  const rows = [['Dates', range(e)], ['Start time', e.start_time], ['Venue', e.venue], ['City / area', [e.city, e.state, COUNTRY[e.country] || e.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ')],
    ['Registration deadline', e.reg_deadline ? fmtY(e.reg_deadline) + (dl < 0 ? ' (closed)' : dl <= 10 ? ` (${dl === 0 ? 'today' : dl + ' day' + (dl === 1 ? '' : 's') + ' left'})` : '') : 'Check with organiser'],
    ['Entry fee', e.fee || 'Check with organiser'], ['Categories', e.categories || (divs.length ? divs.length + ' categories (below)' : '')], ['Entries / slots', e.capacity], ['Prize', e.prize], ['Level', LEVEL[e.level]], ['Organiser', e.organizer], ['Contact', e.contact]].filter(([, v]) => v);
  const waMsg = `Hi, I saw ${e.title} (${range(e)}) on The AQ Times. Could I get more details on categories, fees and registration?`;
  const near = ev.list.filter((x) => x.id !== e.id && (x.country === e.country) && x.start_date >= e.start_date).slice(0, 3);
  let h = `<header class="sheet-bar"><button type="button" class="back" data-act="close-story" aria-label="Back">‹ Back</button>
    <span class="sheet-wm" aria-hidden="true"><i>THE</i><b>AQ</b><em>TIMES</em></span><span style="width:64px"></span></header><div class="sheet-body" id="sheetBody">`;
  h += `<div class="chip-row"><span class="ctag" style="background:${sbg};color:${sfg}">${sl}</span>${isJohor(e) ? '<span class="jb">JOHOR</span>' : ''}${statusChip(e)}</div>
    <h1 id="sheetTitle" class="ev-title">${esc(e.title)}</h1>${e.featured ? '<span class="ev-pill">Featured event</span>' : ''}
    ${e.description ? `<p class="ev-lede">${esc(e.description)}</p>` : ''}
    <table class="ev-table"><thead><tr><th>Details</th><th>Information</th></tr></thead><tbody>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
    ${divs.length || e.categories ? `<p class="hint" style="margin:8px 0 0"><button type="button" class="linkbtn" data-act="guide:badminton-tournament-levels-malaysia">Not sure which category fits you? Read the levels guide ›</button></p>` : ''}
    ${divs.length ? `<h2 class="ev-h2">Categories &amp; entry fees</h2><table class="ev-table ev-div"><thead><tr><th>Category</th><th>Fee</th><th>Spots</th></tr></thead><tbody>${divs.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(x.fee || '—')}</td><td>${esc(x.spots || '—')}</td></tr>`).join('')}</tbody></table>` : ''}
    ${o ? `<button type="button" class="org-card" data-act="org:${esc(o.id)}"><span class="org-k">ORGANISER</span><b>${esc(o.name)}</b>${trustBadge(o, true)}<span class="org-s">${esc(o.summary || TRUST[trustKey(o)][2])}</span><span class="ev-more">See their profile and past tournaments ›</span></button>` : ''}
    ${unconfirmed(e) ? '<p class="ev-unconf">Found online by The AQ Times and not yet confirmed by the organiser.</p>' : ''}
    <p class="hint">Details come from the organiser's published information. Confirm categories, fees and remaining slots with them before paying.</p>
    <div class="ev-cta">${reg || info ? `<a class="btn dark" href="${esc(reg || info)}" target="_blank" rel="noopener" data-ev="register:${esc(e.id)}">${reg ? (/ticket/i.test(reg) ? 'Official tickets' : 'Official event & registration') : 'Official event page'} ›</a>` : ''}
    ${wa ? `<a class="btn ghost" href="https://wa.me/${wa}?text=${encodeURIComponent(waMsg)}" target="_blank" rel="noopener" data-ev="wa-organiser:${esc(e.id)}">WhatsApp organiser</a>` : ''}
    ${reg && info && info !== reg ? `<a class="ev-a" href="${esc(info)}" target="_blank" rel="noopener" data-ev="info:${esc(e.id)}">More official information</a>` : ''}</div>
    <div class="ev-tools"><button type="button" class="ev-a" data-act="ev-share:${esc(e.id)}">Share on WhatsApp</button><a class="ev-a" href="${esc(calLink(e))}" target="_blank" rel="noopener" data-ev="calendar:${esc(e.id)}">Add to calendar</a></div>`;
  h += sponsorBox(ev.settings, e.title) + orgPromoHTML();
  if (near.length) h += `<div class="label" style="margin-top:22px"><span class="sq"></span><span>More events coming up</span><span class="ln"></span></div>` + near.map((x) => card(x, true)).join('');
  h += `<button type="button" class="btn ghost sm" style="margin-top:14px" data-act="ev-all">All tournaments &amp; events</button><div style="height:calc(24px + var(--safe-b))"></div></div>`;
  return h;
}

// sponsor + organiser CTAs (flywheel: readers → sponsors, organisers → listings → more readers)
export function sponsorBox(settings = {}, eventTitle = '') {
  const num = String(settings.sponsor_whatsapp || AQ_WA).replace(/[^\d]/g, '');
  const who = settings.sponsor_contact_name || 'Audrey';
  const msg = (what) => `https://wa.me/${num}?text=${encodeURIComponent(`Hi ${who}, I found AQ Smash on The AQ Times and I'm interested in sponsoring ${what}.\n\nBrand / company:\nBudget or idea:\nBest time to talk:`)}`;
  if (eventTitle) return `<aside class="sponsor"><div class="sp-k">FOR BRANDS &amp; BUSINESSES</div><h3>Put your brand on this tournament</h3><p>AQ Smash connects sponsors with tournaments, Johor state players and 4,000+ AmpQuartz Badminton Club members. Talk to ${esc(who)} on WhatsApp.</p><div class="sp-b"><a class="btn sm" href="${esc(msg(eventTitle))}" target="_blank" rel="noopener" data-ev="sponsor:event">Sponsor this tournament</a><a class="btn sm" href="${esc(msg('an athlete'))}" target="_blank" rel="noopener" data-ev="sponsor:athlete">Sponsor an athlete</a></div></aside>`;
  return `<aside class="sponsor"><div class="sp-k">FOR BRANDS &amp; BUSINESSES</div><h3>Sponsor Johor's athletes, clubs &amp; tournaments</h3>
    <p>Put your brand on the court. AQ Smash connects sponsors with 4,000+ AmpQuartz Badminton Club members, Johor state players (with JHBA and PROTECH), community tournaments and AQ KOL creators. Talk to ${esc(who)} on WhatsApp.</p>
    <div class="sp-b"><a class="btn sm" href="${esc(msg('an athlete'))}" target="_blank" rel="noopener" data-ev="sponsor:athlete">Sponsor an athlete</a>
    <a class="btn sm" href="${esc(msg('a club or community'))}" target="_blank" rel="noopener" data-ev="sponsor:club">Sponsor a club</a>
    <a class="btn sm" href="${esc(msg('a tournament'))}" target="_blank" rel="noopener" data-ev="sponsor:tournament">Sponsor a tournament</a></div></aside>`;
}
export const orgPromoHTML = () => `<button type="button" class="o-promo" data-act="organise:johor"><span class="o-promo-k">FOR ORGANISERS · NEW</span><b>Organising a tournament? Plan it with real data</b><span>Busiest venues, best dates, popular categories, gaps in the market, and partner with the AmpQuartz Badminton Club ›</span></button>`;
const listYours = () => `<aside class="list-yours"><b>Organising a tournament?</b><span>List it free on The AQ Times and reach players across Johor and Malaysia.</span>
  <a class="btn ghost sm" target="_blank" rel="noopener" data-ev="list:tournament" href="https://wa.me/${AQ_WA}?text=${encodeURIComponent('Hi AQ Smash, please list our tournament on The AQ Times.\n\nName:\nSport:\nDate:\nVenue / city:\nRegistration link:\nContact:')}">Send us the details</a></aside>`;



export function eventsView() {
  if (ev.scope === 'johor') { ev.scope = 'MY'; ev.city = 's:Johor'; } // older saved choice
  const h0 = home();
  const sportList = ev.list.filter((e) => ev.sport === 'all' || e.sport === ev.sport || e.sport === 'multi');
  const all = filtered();
  // city choices: the chosen country's, or (near me) the reader's own country's
  const cityCountry = /^[A-Z]{2}$/.test(ev.scope) ? ev.scope : ev.scope === 'near' ? h0.country : '';
  const opts = cityCountry ? placeOptions(sportList.filter((e) => e.country === cityCountry)) : [];
  const valid = new Set(opts.flatMap(([st, cs]) => ['s:' + st, ...[...cs].map((c) => 'c:' + c)]));
  if (ev.city && !valid.has(ev.city)) ev.city = '';
  const list = byCity(ev.scope === 'near' && ev.city ? all.filter((e) => e.country === cityCountry) : all);
  const countries = [...new Set(ev.list.map((e) => e.country))].sort((a, b) => (a === h0.country ? -1 : b === h0.country ? 1 : (COUNTRY[a] || a).localeCompare(COUNTRY[b] || b)));
  const where = ev.city ? ev.city.slice(2) : ev.scope === 'near' ? 'near you' : ev.scope === 'SEA' ? 'Southeast Asia' : ev.scope === 'world' ? 'worldwide' : COUNTRY[ev.scope] || ev.scope;
  let h = `<div class="ev-head"><h2 class="ev-h">Tournaments &amp; Events</h2><p class="hint">Badminton, pickleball and tennis tournaments, nearest to you first. Tap any event for the full details.</p></div>
  <button type="button" class="g-promo" data-act="guide:badminton-tournament-levels-malaysia"><span class="g-promo-k">BADMINTON GUIDE</span><b>Bakat Baru, Amatur, Semi-Pro or Open: which category is yours?</b><span>How BWF, BAM and JHBA fit together, and what a BAM ID means ›</span></button>${orgPromoHTML()}`;
  h += `<div class="ev-filters"><div class="ev-where">
    <label class="ev-sel"><span>Country</span><select data-act="ev-country">
      <option value="near" ${ev.scope === 'near' ? 'selected' : ''}>📍 Near me</option>
      ${countries.map((c) => `<option value="${c}" ${ev.scope === c ? 'selected' : ''}>${FLAG(c)} ${esc(COUNTRY[c] || c)}</option>`).join('')}
      <option value="SEA" ${ev.scope === 'SEA' ? 'selected' : ''}>🌏 Southeast Asia</option><option value="world" ${ev.scope === 'world' ? 'selected' : ''}>🌍 Worldwide</option></select></label>
    <label class="ev-sel"><span>State / city</span><select data-act="ev-city" ${opts.length ? '' : 'disabled'}><option value="">${opts.length ? 'All' : '—'}</option>
      ${opts.map(([st, cs]) => cs.size ? `<optgroup label="${esc(st)}"><option value="s:${esc(st)}" ${ev.city === 's:' + st ? 'selected' : ''}>All of ${esc(st)}</option>${[...cs].sort().map((c) => `<option value="c:${esc(c)}" ${ev.city === 'c:' + c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</optgroup>` : `<option value="s:${esc(st)}" ${ev.city === 's:' + st ? 'selected' : ''}>${esc(st)}</option>`).join('')}</select></label></div>
    ${(() => { const ids = [...new Set(ev.list.map((e) => e.organizer_id).filter(Boolean))].filter((id) => ev.orgs[id]); if (ev.org && !ids.includes(ev.org)) ev.org = ''; return ids.length ? `<label class="ev-sel" style="margin-top:8px"><span>Organiser</span><select data-act="ev-org"><option value="">All organisers</option>${ids.map((id) => ev.orgs[id]).sort((a, b) => a.name.localeCompare(b.name)).map((o) => `<option value="${o.id}" ${ev.org === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>` : ''; })()}
    <div class="seg" role="tablist" aria-label="Sport">${[['all', 'All sports'], ['badminton', 'Badminton'], ['pickleball', 'Pickleball'], ['tennis', 'Tennis']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${ev.sport === k}" data-act="ev-sport:${k}">${l}</button>`).join('')}</div></div>
    <p class="hint" style="margin:10px 0 0">${list.length} upcoming event${list.length === 1 ? '' : 's'} ${esc(where === 'near you' ? 'nearest to you first' : 'in ' + where)}.</p>`;
  if (!ev.loaded) return h + '<div class="skeleton"></div><div class="skeleton"></div>';
  if (!list.length) h += `<p class="p">No upcoming ${ev.sport === 'all' ? '' : esc(ev.sport) + ' '}events here yet. Try another place, or tell us about one below.</p>`;
  else if (ev.scope === 'near' && !ev.city) {
    const groups = [[], [], [], [], []];
    list.forEach((e) => groups[tier(e)].push(e));
    groups.forEach((g, i) => { if (g.length) h += `<div class="group">${esc(tierLabel(i).toUpperCase())}</div>` + g.map((e) => card(e)).join(''); });
  } else if (/^[A-Z]{2}$/.test(ev.scope) && !ev.city) {
    // a country: group by state, home state first
    for (const [st] of placeOptions(list)) h += `<div class="group">${esc(st.toUpperCase())}</div>` + list.filter((e) => (stateOf(e) || cityOf(e)) === st).map((e) => card(e)).join('');
    const rest = list.filter((e) => !stateOf(e) && !cityOf(e));
    if (rest.length) h += `<div class="group">OTHER</div>` + rest.map((e) => card(e)).join('');
  } else h += list.map((e) => card(e)).join('');
  h += sponsorBox(ev.settings) + orgPromoHTML() + listYours();
  return h + '<div style="height:18px"></div>';
}

// three nearest upcoming events for the front page
export function eventsHomeHTML() {
  if (!ev.loaded || !ev.list.length) return '';
  const pick = ev.list.slice().sort((a, b) => tier(a) - tier(b) || a.start_date.localeCompare(b.start_date)).slice(0, 4);
  const h = home();
  return `<section class="ev-home"><div class="label"><span class="sq"></span><span>Tournaments near you${h.johor ? ' · Johor' : ''}</span><span class="ln"></span></div>
    ${pick.map((e) => card(e, true)).join('')}
    <button type="button" class="btn ghost sm" style="margin-top:10px" data-act="tab:events">All tournaments &amp; events ›</button>
    <p class="hint" style="margin-top:8px">Brands: <button type="button" class="linkbtn" data-act="tab:events" data-ev="sponsor:home">sponsor Johor's athletes, clubs and tournaments ›</button></p></section>`;
}

export function shareEvent(id) {
  const e = findEvent(id); if (!e) return;
  const url = `https://aqtimes.news${eventPath(e)}?utm_source=whatsapp&utm_medium=social&utm_campaign=aq_event`;
  const text = `🏸 *${e.title}*\n📅 ${range(e)}\n📍 ${place(e)}${e.reg_deadline ? `\n⏳ Register by ${fmtY(e.reg_deadline)}` : ''}\n\nFound on The AQ Times by the AmpQuartz Badminton Club 💚\n${url}`;
  try { (window.dataLayer = window.dataLayer || []).push({ event: 'share', method: 'whatsapp', content_type: 'event', item_id: id }); } catch {}
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

export function setScope(v) { ev.scope = v; ev.city = ''; LS.set('aq.evScope', v); }
export function setOrg(v) { ev.org = v; }
export function setCity(v) { ev.city = v; LS.set('aq.evCity', v); }
export function setSport(v) { ev.sport = v; LS.set('aq.evSport', v); }

// analytics for outbound clicks (register, sponsor, list)
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-ev]'); if (!a) return;
  const [kind, val] = a.dataset.ev.split(':');
  try { (window.dataLayer = window.dataLayer || []).push({ event: kind === 'sponsor' ? 'sponsor_lead' : kind === 'list' ? 'organiser_lead' : 'event_click', ev_action: kind, ev_value: val }); } catch {}
});
