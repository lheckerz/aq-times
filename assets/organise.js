// The AQ Times Organiser Hub: tournament planner sizing, AQ AI plan and the organiser lead form.
// Works on the web pages (/organise) and inside the app's sheet: everything is event delegation on document.
const DB = 'https://phucvubabltiicbyynxj.supabase.co/rest/v1/';
const KEY = 'sb_publishable_xKWRbMXn5vKRTHiN0g8HkQ_SiP2bZjM';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (root, name) => { const el = root.querySelector(`[name="${name}"]`); return el ? el.value : ''; };
const track = (event, extra = {}) => { try { (window.dataLayer = window.dataLayer || []).push({ event, ...extra }); } catch {} };

export function sizing(root) {
  const cats = Math.max(1, +n(root, 'cats') || 1), e = Math.max(2, +n(root, 'entries') || 2), fmt = n(root, 'format') || 'ko';
  const courts = Math.max(1, +n(root, 'courts') || 1), mins = Math.max(10, +n(root, 'mins') || 30), hours = Math.max(2, +n(root, 'hours') || 10);
  let per;
  if (fmt === 'groups') { const g = Math.ceil(e / 4); per = g * 6 + Math.max(0, 2 * g - 1); }
  else if (fmt === 'rr') { if (e <= 8) per = (e * (e - 1)) / 2; else { const g = Math.ceil(e / 4); per = g * 6 + Math.max(0, g - 1); } }
  else per = e - 1;
  const matches = Math.round(cats * per);
  const courtHours = Math.round(((matches * mins) / 60) * 1.1 * 10) / 10; // +10% for warm-ups and changeovers
  const days = Math.max(1, Math.ceil(courtHours / (courts * hours)));
  return { cats, entries: e, format: fmt, courts, mins, hours, matches, courtHours, days, perDayHours: Math.min(hours, Math.ceil((courtHours / courts / days) * 2) / 2), shuttles: Math.ceil(matches * 2.5) };
}
function renderSizing(root) {
  const s = sizing(root), out = root.querySelector('.o-out');
  if (!out) return s;
  out.innerHTML = `<div class="o-kpis"><div><b>${s.matches.toLocaleString()}</b><span>matches</span></div><div><b>${s.courtHours.toLocaleString()}</b><span>court-hours</span></div><div><b>${s.days}</b><span>day${s.days === 1 ? '' : 's'} on ${s.courts} courts</span></div><div><b>~${s.shuttles.toLocaleString()}</b><span>shuttles (rough)</span></div></div>
  <p class="hint">${s.cats} categories × ${s.entries} entries. About ${s.perDayHours} hours of play a day. Court-hours include 10% for warm-ups and changeovers; shuttles assume about 2.5 per match.</p>`;
  return s;
}

async function askPlan(root, btn) {
  const box = root.querySelector('.o-ai');
  const s = sizing(root);
  btn.disabled = true; const label = btn.textContent; btn.textContent = 'AQ AI is planning…';
  box.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
  track('organiser_plan', { org_area: root.dataset.area });
  try {
    const r = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ area: root.dataset.area, sport: root.dataset.sport, month: n(root, 'month'), target: n(root, 'target'), notes: n(root, 'notes'), sizing: s }) });
    if (!r.ok) throw new Error((await r.text()) || 'AQ AI is not available right now.');
    const j = await r.json();
    box.innerHTML = `<div class="o-ai-view"><div class="o-ai-tag">AQ AI PLAN · ANALYSIS AND SUGGESTIONS FROM ${j.based_on || 0} TRACKED TOURNAMENTS IN ${esc(String(j.area || '').toUpperCase())}, NOT FACTS</div><div class="o-plan-txt">${esc(j.plan)}</div>
      <p class="hint">Want help making it happen? <a href="#lead" data-act="org-lead">Send us your details</a> or <a href="https://wa.me/60185959588?text=${encodeURIComponent('Hi AQ Smash, I used the AQ Times tournament planner and I would like to partner with the AmpQuartz Badminton Club.')}" target="_blank" rel="noopener" data-ev="org:plan-wa">WhatsApp the AQ Smash team</a>.</p></div>`;
  } catch (err) { box.innerHTML = `<p class="g-note">${esc(err.message || 'AQ AI is not available right now.')}</p>`; }
  btn.disabled = false; btn.textContent = label;
}

async function sendLead(form) {
  const msg = form.querySelector('.o-msg'), btn = form.querySelector('button[type="submit"]');
  const name = n(form, 'name').trim(), wa = n(form, 'whatsapp').trim();
  if (name.length < 2 || !/^[+\d][\d\s-]{6,}$/.test(wa)) { msg.textContent = 'Please add your name and a WhatsApp number.'; return; }
  btn.disabled = true; msg.textContent = 'Sending…';
  const row = { name: name.slice(0, 120), organisation: n(form, 'organisation').trim().slice(0, 160), whatsapp: wa.slice(0, 30), area: n(form, 'area'), sport: n(form, 'sport'),
    interest: [...form.querySelectorAll('[name="interest"]:checked')].map((x) => x.value).slice(0, 8), message: n(form, 'message').trim().slice(0, 1200) };
  try {
    const r = await fetch(DB + 'organizer_leads', { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) });
    if (!r.ok) throw new Error();
    form.reset(); msg.textContent = 'Thanks! The AQ Smash team will WhatsApp you soon.'; track('organiser_lead', { org_area: row.area });
  } catch { msg.innerHTML = 'Couldn\'t send right now. Please <a href="https://wa.me/60185959588" target="_blank" rel="noopener">WhatsApp us</a> instead.'; }
  btn.disabled = false;
}

let ready = false;
export function initOrganise() {
  if (ready) return; ready = true;
  document.addEventListener('input', (e) => { const p = e.target.closest('[data-planner]'); if (p && e.target.closest('.o-grid')) renderSizing(p); });
  document.addEventListener('change', (e) => { const p = e.target.closest('[data-planner]'); if (p) renderSizing(p); });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-plan-ai]'); if (b) { e.preventDefault(); askPlan(b.closest('[data-planner]'), b); return; }
    const l = e.target.closest('[data-act="org-lead"]'); if (l) { e.preventDefault(); const f = document.querySelector('#lead'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  document.addEventListener('submit', (e) => { const f = e.target.closest('form[data-lead]'); if (f) { e.preventDefault(); sendLead(f); } });
  refresh();
}
// fill the sizing box of any planner on the page (call after the sheet re-renders)
export function refresh() { document.querySelectorAll('[data-planner]').forEach((p) => { if (!p.querySelector('.o-out').innerHTML) renderSizing(p); }); }
initOrganise();
