// Tournaments & Events: nearest first (by the reader's IP location), filters by area, country and sport,
// registration / contact links, and the sponsorship and "list your tournament" CTAs.
import { sb, esc } from './common.js';

const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
export const COMMUNITY = 'https://chat.whatsapp.com/GioKCxFS8u6Cd5WAzLh8gy';
const AQ_WA = '60185959588';
const SEA = ['MY', 'SG', 'ID', 'TH', 'VN', 'PH', 'BN', 'KH', 'LA', 'MM', 'TL'];
const NEIGHBOUR = { MY: ['SG'], SG: ['MY'] };
const JOHOR_RE = /johor|skudai|kulai|masai|pasir gudang|iskandar|nusajaya|gelang patah|batu pahat|muar|kluang|segamat|pontian|kota tinggi|mersing|senai|tebrau|mount austin/i;
const COUNTRY = { MY: 'Malaysia', SG: 'Singapore', ID: 'Indonesia', TH: 'Thailand', VN: 'Vietnam', PH: 'Philippines', BN: 'Brunei', KH: 'Cambodia', LA: 'Laos', MM: 'Myanmar', TL: 'Timor-Leste', CN: 'China', HK: 'Hong Kong', TW: 'Taiwan', JP: 'Japan', KR: 'South Korea', IN: 'India', AU: 'Australia', NZ: 'New Zealand', GB: 'England', FR: 'France', DK: 'Denmark', DE: 'Germany', CA: 'Canada', US: 'USA', AE: 'UAE' };
const FLAG = (cc) => cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : '';
const SPORT = { badminton: ['BADMINTON', '#12263F', '#fff'], pickleball: ['PICKLEBALL', '#43A055', '#12263F'], tennis: ['TENNIS', '#21558A', '#fff'], multi: ['MULTI-SPORT', '#C9A227', '#12263F'] };
const LEVEL = { community: 'Open / community', state: 'State', national: 'National', international: 'International', world: 'World Tour / major' };

export const ev = {
  list: [], loaded: false,
  geo: LS.get('aq.geo', null),            // {country, region, city, johor}
  scope: LS.get('aq.evScope', 'near'),    // near | johor | MY | SG | SEA | world | XX (country)
  sport: LS.get('aq.evSport', 'all'),
  settings: {},
};

export async function loadEvents() {
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Malaysia date
  const { data } = await sb.from('events').select('*').or(`end_date.gte.${today},and(end_date.is.null,start_date.gte.${today})`).order('start_date').limit(400);
  ev.list = data || []; ev.loaded = true;
}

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
  const s = ev.scope;
  if (s === 'johor') l = l.filter(isJohor);
  else if (s === 'SEA') l = l.filter((e) => SEA.includes(e.country));
  else if (s === 'world' || s === 'near') {} // all
  else if (/^[A-Z]{2}$/.test(s)) l = l.filter((e) => e.country === s);
  return l;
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

function card(e, compact = false) {
  const [sl, sbg, sfg] = SPORT[e.sport] || SPORT.badminton;
  const now = e.start_date <= new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const dl = e.reg_deadline ? daysTo(e.reg_deadline) : null;
  const closing = dl !== null && dl >= 0 && dl <= 10;
  const reg = safeUrl(e.reg_url), info = safeUrl(e.info_url);
  let h = `<article class="ev${e.featured ? ' is-feat' : ''}"><div class="ev-date"><b>${d(e.start_date).getDate()}</b><span>${MON[d(e.start_date).getMonth()]}</span>${e.end_date && e.end_date !== e.start_date ? `<i>to ${fmt(e.end_date)}</i>` : ''}</div><div class="ev-body">`;
  h += `<div class="chip-row"><span class="ctag" style="background:${sbg};color:${sfg}">${sl}</span>${isJohor(e) ? '<span class="jb">JOHOR</span>' : ''}${now ? '<span class="new">● ON NOW</span>' : ''}${closing ? `<span class="ev-close">Registration closes ${dl === 0 ? 'today' : `in ${dl} day${dl === 1 ? '' : 's'}`}</span>` : ''}</div>`;
  h += `<h3>${esc(e.title)}</h3><div class="ev-meta">${FLAG(e.country)} ${esc(place(e))}</div>`;
  if (!compact) {
    h += `<div class="ev-meta">${esc(range(e))} · ${esc(LEVEL[e.level] || '')}${e.fee ? ` · ${esc(e.fee)}` : ''}${e.reg_deadline && !closing && dl > 0 ? ` · Register by ${esc(fmt(e.reg_deadline))}` : ''}</div>`;
    if (e.description) h += `<p class="ev-desc">${esc(e.description)}</p>`;
    if (e.organizer) h += `<div class="ev-meta">Organiser: ${esc(e.organizer)}</div>`;
    h += `<div class="ev-actions">${reg ? `<a class="btn sm" href="${esc(reg)}" target="_blank" rel="noopener" data-ev="register:${esc(e.id)}">${e.level === 'world' && /ticket/i.test(reg) ? 'Get tickets' : 'Register'} ›</a>` : ''}${info && info !== reg ? `<a class="ev-a" href="${esc(info)}" target="_blank" rel="noopener" data-ev="info:${esc(e.id)}">Official info</a>` : ''}${contactLink(e.contact)}<button type="button" class="ev-a" data-act="ev-share:${esc(e.id)}">Share</button></div>`;
  } else h += `<div class="ev-meta">${esc(range(e))}${reg ? ` · <a href="${esc(reg)}" target="_blank" rel="noopener">Register ›</a>` : ''}</div>`;
  return h + '</div></article>';
}

// sponsor + organiser CTAs (flywheel: readers → sponsors, organisers → listings → more readers)
export function sponsorBox(settings = {}) {
  const num = String(settings.sponsor_whatsapp || AQ_WA).replace(/[^\d]/g, '');
  const who = settings.sponsor_contact_name || 'Audrey';
  const msg = (what) => `https://wa.me/${num}?text=${encodeURIComponent(`Hi ${who}, I found AQ Smash on The AQ Times and I'm interested in sponsoring ${what}.\n\nBrand / company:\nBudget or idea:\nBest time to talk:`)}`;
  return `<aside class="sponsor"><div class="sp-k">FOR BRANDS &amp; BUSINESSES</div><h3>Sponsor Johor's athletes, clubs &amp; tournaments</h3>
    <p>Put your brand on the court. AQ Smash connects sponsors with 4,000+ AmpQuartz Badminton Club members, Johor state players (with JHBA and PROTECH), community tournaments and AQ KOL creators. Talk to ${esc(who)} on WhatsApp.</p>
    <div class="sp-b"><a class="btn sm" href="${esc(msg('an athlete'))}" target="_blank" rel="noopener" data-ev="sponsor:athlete">Sponsor an athlete</a>
    <a class="btn sm" href="${esc(msg('a club or community'))}" target="_blank" rel="noopener" data-ev="sponsor:club">Sponsor a club</a>
    <a class="btn sm" href="${esc(msg('a tournament'))}" target="_blank" rel="noopener" data-ev="sponsor:tournament">Sponsor a tournament</a></div></aside>`;
}
const listYours = () => `<aside class="list-yours"><b>Organising a tournament?</b><span>List it free on The AQ Times and reach players across Johor and Malaysia.</span>
  <a class="btn ghost sm" target="_blank" rel="noopener" data-ev="list:tournament" href="https://wa.me/${AQ_WA}?text=${encodeURIComponent('Hi AQ Smash, please list our tournament on The AQ Times.\n\nName:\nSport:\nDate:\nVenue / city:\nRegistration link:\nContact:')}">Send us the details</a></aside>`;

const SCOPES = () => { const h = home(); return [['near', `Nearest${h.city ? ` (${h.johor ? 'Johor' : h.city})` : ''}`], ['johor', 'Johor'], ['MY', 'Malaysia'], ['SG', 'Singapore'], ['SEA', 'SE Asia'], ['world', 'Worldwide']]; };

export function eventsView() {
  const list = filtered();
  let h = `<div class="ev-head"><h2 class="ev-h">Tournaments &amp; Events</h2><p class="hint">Badminton, pickleball and tennis tournaments, nearest to you first. Tap Register to sign up with the organiser.</p></div>`;
  h += `<div class="seg ev-scope" role="tablist" aria-label="Where">${SCOPES().map(([k, l]) => `<button type="button" role="tab" aria-selected="${ev.scope === k}" data-act="ev-scope:${k}">${esc(l)}</button>`).join('')}</div>`;
  const countries = [...new Set(ev.list.map((e) => e.country))].sort((a, b) => (COUNTRY[a] || a).localeCompare(COUNTRY[b] || b));
  h += `<div class="ev-filters"><div class="seg" role="tablist" aria-label="Sport">${[['all', 'All sports'], ['badminton', 'Badminton'], ['pickleball', 'Pickleball'], ['tennis', 'Tennis']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${ev.sport === k}" data-act="ev-sport:${k}">${l}</button>`).join('')}</div>
    <label class="ev-country"><span>Country</span><select data-act="ev-country"><option value="">Any</option>${countries.map((c) => `<option value="${c}" ${ev.scope === c ? 'selected' : ''}>${FLAG(c)} ${esc(COUNTRY[c] || c)}</option>`).join('')}</select></label></div>`;
  if (!ev.loaded) return h + '<div class="skeleton"></div><div class="skeleton"></div>';
  if (!list.length) h += `<p class="p">No upcoming ${ev.sport === 'all' ? '' : esc(ev.sport) + ' '}events here yet. Try another area, or tell us about one below.</p>`;
  else if (ev.scope === 'near') {
    const groups = [[], [], [], [], []];
    list.forEach((e) => groups[tier(e)].push(e));
    let shown = 0;
    groups.forEach((g, i) => { if (g.length) { h += `<div class="group">${esc(tierLabel(i).toUpperCase())}</div>` + g.map((e) => card(e)).join(''); shown += g.length; } });
  } else h += list.map((e) => card(e)).join('');
  h += sponsorBox(ev.settings) + listYours();
  return h + '<div style="height:18px"></div>';
}

// three nearest upcoming events for the front page
export function eventsHomeHTML() {
  if (!ev.loaded || !ev.list.length) return '';
  const pick = ev.list.slice().sort((a, b) => tier(a) - tier(b) || a.start_date.localeCompare(b.start_date)).slice(0, 3);
  const h = home();
  return `<section class="ev-home"><div class="label"><span class="sq"></span><span>Tournaments near you${h.johor ? ' · Johor' : ''}</span><span class="ln"></span></div>
    ${pick.map((e) => card(e, true)).join('')}
    <button type="button" class="btn ghost sm" style="margin-top:10px" data-act="tab:events">All tournaments &amp; events ›</button>
    <p class="hint" style="margin-top:8px">Brands: <button type="button" class="linkbtn" data-act="tab:events" data-ev="sponsor:home">sponsor Johor's athletes, clubs and tournaments ›</button></p></section>`;
}

export function shareEvent(id) {
  const e = ev.list.find((x) => x.id === id); if (!e) return;
  const url = `https://aqtimes.news${eventPath(e)}?utm_source=whatsapp&utm_medium=social&utm_campaign=aq_event`;
  const text = `🏸 *${e.title}*\n📅 ${range(e)}\n📍 ${place(e)}${e.reg_deadline ? `\n⏳ Register by ${fmtY(e.reg_deadline)}` : ''}\n\nFound on The AQ Times by the AmpQuartz Badminton Club 💚\n${url}`;
  try { (window.dataLayer = window.dataLayer || []).push({ event: 'share', method: 'whatsapp', content_type: 'event', item_id: id }); } catch {}
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

export function setScope(v) { ev.scope = v; LS.set('aq.evScope', v); }
export function setSport(v) { ev.sport = v; LS.set('aq.evSport', v); }

// analytics for outbound clicks (register, sponsor, list)
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-ev]'); if (!a) return;
  const [kind, val] = a.dataset.ev.split(':');
  try { (window.dataLayer = window.dataLayer || []).push({ event: kind === 'sponsor' ? 'sponsor_lead' : kind === 'list' ? 'organiser_lead' : 'event_click', ev_action: kind, ev_value: val }); } catch {}
});
