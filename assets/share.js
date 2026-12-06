// Share a story to WhatsApp / Telegram as the AmpQuartz Badminton Club: hook headline, direct points,
// the club's line, and a link back to the same article on aqtimes.news (its preview shows the story image).
import { $, parseSummary, storyPath } from './common.js';

const SITE = 'https://aqtimes.news';
const EMOJI = { bad: '🏸', pickleball: '🏓', tennis: '🎾' };
const ready = new Map();   // storyId -> {hook, points, club} written by AQ AI
const pending = new Map(); // storyId -> Promise
const clip = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : t; };

// fetch the club-voice snippet in the background as soon as the story opens, so tapping Share is instant
export function prefetchShare(id) {
  if (ready.has(id) || pending.has(id)) return;
  pending.set(id, fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ story_id: id, kind: 'share' }) })
    .then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.hook && Array.isArray(j.points)) ready.set(id, j); })
    .catch(() => {}).finally(() => pending.delete(id)));
}

// used until (or if) the AI snippet isn't ready: built from the headline and key points
function fallback(s) {
  const { lead, points } = parseSummary(s.summary);
  const pts = (points.length ? points : lead ? [lead] : []).slice(0, 3).map((p) => clip(p, 150));
  return { hook: `${EMOJI[s.cat] || '🏸'} ${s.title}`, points: pts, club: 'Shared by the AmpQuartz Badminton Club community in Johor Bahru. Follow Malaysian and Johor badminton with us on The AQ Times.' };
}

export function shareUrl(s, source) {
  return `${SITE}${storyPath(s)}?utm_source=${source}&utm_medium=social&utm_campaign=aq_share`;
}

export function shareText(s, channel) {
  const d = ready.get(s.id) || fallback(s);
  const bold = (t) => (channel === 'whatsapp' ? `*${t}*` : t); // WhatsApp renders *bold*; Telegram share text is plain
  const lines = [bold(d.hook), ''];
  for (const p of d.points) lines.push(`• ${p}`);
  if (d.club) lines.push('', `💚 ${bold('AmpQuartz Badminton Club:')} ${d.club}`);
  return lines.join('\n');
}

export function shareBarHTML(s) {
  return `<div class="share" aria-label="Share this story">
    <span class="share-l">Share</span>
    <button type="button" class="share-b wa" data-act="share:whatsapp" aria-label="Share on WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1.1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>WhatsApp</button>
    <button type="button" class="share-b tg" data-act="share:telegram" aria-label="Share on Telegram"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.9 4.6 18.7 19.7c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.5 13.5 1.8 12c-1-.3-1-1 .2-1.5L20.6 3.4c.9-.3 1.6.2 1.3 1.2z"/></svg>Telegram</button>
    <button type="button" class="share-b cp" data-act="share:copy" aria-label="Copy the share message">Copy</button>
  </div>`;
}

function toast(msg) {
  let t = $('#aqToast');
  if (!t) { t = document.createElement('div'); t.id = 'aqToast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200);
}

export function doShare(s, channel) {
  const url = shareUrl(s, channel === 'copy' ? 'copy' : channel);
  const text = shareText(s, channel);
  try { (window.dataLayer = window.dataLayer || []).push({ event: 'share', method: channel, story_id: s.id, story_title: s.title, ai_snippet: ready.has(s.id) }); } catch {}
  if (channel === 'whatsapp') window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n\nRead the full story 👉 ${url}`)}`, '_blank', 'noopener');
  else if (channel === 'telegram') window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  else {
    const all = `${text}\n\nRead the full story 👉 ${url}`;
    (navigator.clipboard ? navigator.clipboard.writeText(all) : Promise.reject()).then(() => toast('Copied. Paste it anywhere to share.'), () => toast('Could not copy on this device.'));
  }
}

export const shareReady = (id) => ready.has(id);
