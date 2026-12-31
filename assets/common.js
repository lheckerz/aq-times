// Shared helpers for The AQ Times
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

export const SUPABASE_URL = 'https://phucvubabltiicbyynxj.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_xKWRbMXn5vKRTHiN0g8HkQ_SiP2bZjM';
export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);

export const COVERS = {
  blue: { bg: '#21558A', fg: '#FFFFFF', accent: '#8FD69D', line: 'rgba(255,255,255,0.18)', label: 'AQ Blue' },
  green: { bg: '#43A055', fg: '#12263F', accent: '#FFFFFF', line: 'rgba(18,38,63,0.18)', label: 'Smash Green' },
  navy: { bg: '#12263F', fg: '#FFFFFF', accent: '#43A055', line: 'rgba(255,255,255,0.14)', label: 'Navy' },
  mint: { bg: '#DDF1E2', fg: '#1F5E2D', accent: '#1F5E2D', line: 'rgba(31,94,45,0.15)', label: 'Mint' },
};
export const BADGES = {
  'COMING SOON': { bg: '#21558A', fg: '#FFFFFF', label: 'SOON' },
  UPDATE: { bg: '#43A055', fg: '#12263F', label: 'UPDATE' },
  PINNED: { bg: '#12263F', fg: '#FFFFFF', label: 'PINNED' },
  URGENT: { bg: '#B42318', fg: '#FFFFFF', label: 'URGENT' },
  EVENT: { bg: '#21558A', fg: '#FFFFFF', label: 'EVENT' },
  OPPORTUNITY: { bg: '#DDF1E2', fg: '#1F5E2D', label: 'OPP' },
};
export const CATS = {
  aq: { label: 'AQ SMASH', bg: '#43A055', fg: '#12263F', name: 'AQ Smash' },
  bad: { label: 'BADMINTON', bg: '#12263F', fg: '#FFFFFF', name: 'Badminton' },
  pickleball: { label: 'PICKLEBALL', bg: '#21558A', fg: '#FFFFFF', name: 'Pickleball' },
  tennis: { label: 'TENNIS', bg: '#FFFFFF', fg: '#12263F', name: 'Tennis' },
  johor: { label: 'JOHOR', bg: '#FFFFFF', fg: '#12263F', name: 'Johor' },
  opp: { label: 'OPPORTUNITY', bg: '#DDF1E2', fg: '#1F5E2D', name: 'Opportunity' },
};
export const AREAS = {
  'Johor Bahru': { lat: 1.4927, lon: 103.7414, place: 'Johor Bahru' },
  Johor: { lat: 2.0301, lon: 103.3185, place: 'Kluang, Johor' },
  Singapore: { lat: 1.3521, lon: 103.8198, place: 'Singapore' },
  Malaysia: { lat: 3.139, lon: 101.6869, place: 'Kuala Lumpur' },
};

// Who sees a piece of content: "Johor" includes Johor Bahru; "Malaysia" includes all of Johor.
export function visibleTo(showTo, area) {
  if (!showTo || showTo === 'Everyone') return true;
  if (showTo === area) return true;
  if (showTo === 'Johor' && area === 'Johor Bahru') return true;
  if (showTo === 'Malaysia' && (area === 'Johor Bahru' || area === 'Johor')) return true;
  return false;
}

const KL = 'Asia/Kuala_Lumpur';
export const fmtDateLong = (d = new Date()) => d.toLocaleDateString('en-GB', { timeZone: KL, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase().replace(',', ',');
export const fmtTime = (d) => new Date(d).toLocaleTimeString('en-GB', { timeZone: KL, hour: '2-digit', minute: '2-digit' });
export const fmtDay = (d) => new Date(d).toLocaleDateString('en-GB', { timeZone: KL, day: 'numeric', month: 'short' });
export function sinceLabel(d) {
  const t = new Date(d);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: KL });
  const that = t.toLocaleDateString('en-CA', { timeZone: KL });
  if (today === that) return 'today';
  return 'since ' + t.toLocaleDateString('en-US', { timeZone: KL, month: 'short', day: 'numeric' });
}
export function feedWhen(d) {
  const t = new Date(d);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: KL });
  return t.toLocaleDateString('en-CA', { timeZone: KL }) === today ? fmtTime(t) : fmtDay(t);
}

export function timeAgo(d) {
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return m + 'm ago';
  const h = Math.round(m / 60);
  if (h < 24) return h + 'h ago';
  const dd = Math.round(h / 24);
  return dd < 7 ? dd + 'd ago' : fmtDay(d);
}

// Where a call-to-action button goes
export function ctaHref(a) {
  const target = (a.cta_target || '').trim();
  if (a.cta_action === 'whatsapp') {
    const digits = target.replace(/[^\d]/g, '');
    if (!digits) return '';
    const msg = encodeURIComponent(`Hi AQ Smash! I saw "${a.title}" on The AQ Times.`);
    return `https://wa.me/${digits}?text=${msg}`;
  }
  if (a.cta_action === 'telegram') {
    if (!target) return '';
    if (/^@?[A-Za-z0-9_]{4,}$/.test(target)) return 'https://t.me/' + target.replace(/^@/, '');
    return /^https?:\/\//i.test(target) ? target : 'https://' + target.replace(/^\/+/, '');
  }
  if (a.cta_action === 'link' || a.cta_action === 'form') {
    if (!target) return '';
    return /^https?:\/\//i.test(target) ? target : 'https://' + target;
  }
  return '';
}
export const hasButton = (a) => a.cta_action !== 'none' && a.cta_label && (a.cta_action === 'app' || !!ctaHref(a));

export function coverHTML(a, { height = 150, featured = false, small = false } = {}) {
  const c = COVERS[a.cover_color] || COVERS.blue;
  if (a.img_url && a.img_checked) {
    return `<div class="cover" style="height:${height}px"><img src="${esc(a.img_url)}" alt="${esc(a.title)}" loading="lazy">${featured ? '<span class="fbadge">★ FEATURED</span>' : ''}</div>`;
  }
  const word = a.cover_word || (a.title || '').split(':')[0];
  if (small) return `<span style="position:absolute;left:5px;bottom:4px;right:3px;font:italic 900 9.5px/1 var(--display);color:${c.fg}">${esc(word.toUpperCase().slice(0, 16))}</span>`;
  return `<div class="cover" role="img" aria-label="${esc(word)}" style="height:${height}px;background:${c.bg}">
    <svg class="lines" viewBox="0 0 350 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="${c.line}" stroke-width="2"><path d="M150 -10 L350 34 L350 180 L90 140 Z"/><path d="M170 24 L350 62"/><path d="M245 10 L218 160"/></g></svg>
    ${featured ? '<span class="fbadge">★ FEATURED</span>' : ''}
    <div class="cw"><div class="kick" style="color:${c.accent}">${esc(a.place || a.tag)}</div><div class="word" style="color:${c.fg}">${esc(word.toUpperCase())}</div></div></div>`;
}
export function thumbHTML(a) {
  const c = COVERS[a.cover_color] || COVERS.blue;
  if (a.img_url && a.img_checked) return `<span class="thumb" aria-hidden="true"><img src="${esc(a.img_url)}" alt="" loading="lazy"></span>`;
  return `<span class="thumb" aria-hidden="true" style="background:${c.bg}">${coverHTML(a, { small: true })}</span>`;
}

export const ICONS = {
  today: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/></svg>',
  ann: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10v4h4l6 4V6L7 10H3z"/><path d="M17 9a4 4 0 0 1 0 6"/></svg>',
  news: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5h11l5 5v9z"/><path d="M8 13h8M8 16h5"/></svg>',
  events: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
  me: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  post: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/></svg>',
  more: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
};

// An open sheet shows its public page address (/news/..., /tournaments/...). Reloading that address would load the
// public web page instead of the app, so the app sets window.aqReloadTo to say where to come back to: an in-app
// link that reopens the same sheet. (A window hook, not an import, so a cached older copy of either file still works.)
function reloadApp() {
  let to = null; try { to = typeof window.aqReloadTo === 'function' && window.aqReloadTo(); } catch {}
  // same history entry and state (so Back still closes the sheet and returns to what was open before), pointed at the app
  if (to && location.pathname !== '/') { try { history.replaceState(history.state, '', to); } catch {} }
  location.reload();
}

// Pull down at the top of the page to refresh: clears the offline copy and reloads the newest version.
export async function hardRefresh() {
  try { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))); } catch {}
  try { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); } catch {}
  reloadApp();
}
export function pullToRefresh(el) {
  if (!el || !('ontouchstart' in window)) return;
  const tip = document.createElement('div');
  tip.className = 'ptr'; tip.innerHTML = '<span class="ptr-i">↓</span><span class="ptr-t">Pull to refresh</span>';
  document.body.appendChild(tip);
  let y0 = null, dy = 0, busy = false;
  const MAX = 110, GO = 70;
  const show = (d) => { tip.style.transform = `translate(-50%, ${Math.min(d, MAX) - 56}px)`; tip.style.opacity = String(Math.min(1, d / GO)); tip.classList.toggle('ready', d >= GO); tip.querySelector('.ptr-t').textContent = d >= GO ? 'Release to refresh' : 'Pull to refresh'; };
  const reset = () => { y0 = null; dy = 0; tip.style.transition = 'transform .2s, opacity .2s'; show(0); setTimeout(() => { tip.style.transition = ''; }, 220); };
  el.addEventListener('touchstart', (e) => { if (busy || el.scrollTop > 0 || e.touches.length !== 1) return; y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    dy = (e.touches[0].clientY - y0) * 0.55;
    if (dy <= 0 || el.scrollTop > 0) { if (dy < 0) reset(); return; }
    show(dy);
  }, { passive: true });
  el.addEventListener('touchend', () => {
    if (y0 == null) return;
    if (dy >= GO) { busy = true; tip.classList.add('spin'); tip.querySelector('.ptr-t').textContent = 'Refreshing…'; tip.style.transform = 'translate(-50%, 14px)'; hardRefresh(); }
    else reset();
  });
}

// Installed apps can stay open for days, so check for a new release whenever the app comes back to the screen
// (and every 10 minutes while it's open) and reload into it. Never mid-typing.
export function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  let reg = null, loaded = null, pending = false;
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((r) => { reg = r; }).catch(() => {});
  const live = () => fetch('/api/version', { cache: 'no-store' }).then((r) => r.json()).then((j) => j.v).catch(() => null);
  const busy = () => { const a = document.activeElement; return a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && a.type !== 'button')); };
  const apply = async () => {
    if (busy()) { pending = true; return; }
    try { if (reg) await reg.update(); } catch {}
    reloadApp();
  };
  const check = async () => {
    const v = await live(); if (!v) return;
    if (!loaded) { loaded = v; return; }
    if (v !== loaded) apply();
  };
  check();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') (pending ? apply() : check()); });
  window.addEventListener('focus', () => { if (pending) apply(); });
  setInterval(check, 10 * 60 * 1000);
}

// ---------- story summaries & duplicate checks (mirror of supabase/functions/_shared/summarize.ts) ----------
const STOP = new Set(('a an and are as at be been but by for from has have he her his in into is it its of on or our over she so than that the their them they this to up was were will with after before about against amid says said say new news latest today vs v how why what who when where which win wins won beat beats out off more most first second final finals open title round match matches game games set sets').split(' '));
export function titleTokens(t) {
  const out = new Set();
  for (let w of String(t || '').toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/)) {
    if (!w || STOP.has(w)) continue;
    if (w.length < 3 && !/\d/.test(w)) continue;
    if (w.length > 4 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
    out.add(w);
  }
  return out;
}
export function similarTitles(a, b) {
  if (!a.size || !b.size) return false;
  let inter = 0; for (const w of a) if (b.has(w)) inter++;
  const min = Math.min(a.size, b.size);
  return (min >= 3 && inter / min >= 0.7) || inter / (a.size + b.size - inter) >= 0.5;
}
// Keep the first of any near-identical headlines (same story from different outlets)
export function dedupeStories(list) {
  const kept = [];
  for (const s of list) {
    const t = titleTokens(s.title), at = new Date(s.news_at || s.created_at).getTime();
    if (kept.some((k) => (k.s.source_url && k.s.source_url === s.source_url) || (Math.abs(k.at - at) <= 3 * 864e5 && similarTitles(k.t, t)))) continue;
    kept.push({ s, t, at });
  }
  return kept.map((k) => k.s);
}
// summary text: paragraph(s), then "• point" lines
export function parseSummary(text) {
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const points = lines.filter((l) => /^[•\-*]\s/.test(l)).map((l) => l.replace(/^[•\-*]\s+/, ''));
  const paras = lines.filter((l) => !/^[•\-*]\s/.test(l));
  return { lead: paras[0] || '', more: paras.slice(1), points };
}

// Public, indexable page for a story (same slug rule as api/seo.js). In the app the click still opens the in-app sheet.
const SPORT_SLUG = { bad: 'badminton', pickleball: 'pickleball', tennis: 'tennis' };
export const slugify = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'update';
export const storyPath = (s) => `/news/${SPORT_SLUG[s.cat] || 'badminton'}/${slugify(s.title)}-${s.id}`;
