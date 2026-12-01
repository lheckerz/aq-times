// "Ask AQ AI" panel inside a story: one-tap explainers, free questions, streamed answers, tap-able follow-ups.
import { esc, $ } from './common.js';

export const AI_PRESETS = [
  ['deeper', 'Explain in depth'],
  ['history', 'Background & history'],
  ['terms', 'Key terms explained'],
  ['johor', 'What it means for Johor'],
];
const LABEL = Object.fromEntries(AI_PRESETS);
const threads = new Map(); // storyId -> { msgs: [{role, content, kind, followups, error}], busy }
const thread = (id) => { if (!threads.has(id)) threads.set(id, { msgs: [], busy: false, open: false }); return threads.get(id); };

// split the model's text into the visible answer and its follow-up suggestions
function splitAnswer(text) {
  const i = text.search(/\n?\s*FOLLOWUPS\s*:/i);
  if (i < 0) return { body: text, followups: [] };
  const tail = text.slice(i).replace(/^\s*FOLLOWUPS\s*:/i, '');
  return { body: text.slice(0, i), followups: tail.split('|').map((q) => q.replace(/[*_`]/g, '').trim()).filter((q) => q.length > 3 && q.length < 90).slice(0, 3) };
}

// small, safe markdown: **bold**, bullet lists, paragraphs
function md(text) {
  const out = []; let list = []; let com = false;
  const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,!?]|$)/g, '$1<i>$2</i>');
  const flush = () => { if (list.length) { out.push(`<ul${com ? ' class="ai-com"' : ''}>${list.map((l) => `<li>${inline(l)}</li>`).join('')}</ul>`); list = []; } };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const b = /^(?:[-•*]|\d+[.)])\s+(.*)$/.exec(line);
    if (b) { list.push(b[1]); continue; }
    flush();
    const h = /^#{1,4}\s+(.*)$/.exec(line);
    if (/^(\*\*|#+\s*)?For our Johor community/i.test(line)) com = true;
    out.push(h ? `<p${com ? ' class="ai-com"' : ''}><b>${inline(h[1])}</b></p>` : `<p${com ? ' class="ai-com"' : ''}>${inline(line)}</p>`);
  }
  flush();
  return out.join('');
}

function msgHTML(m, i, last) {
  if (m.role === 'user') return `<div class="ai-q"><span>${esc(m.kind && m.kind !== 'ask' ? LABEL[m.kind] : m.content)}</span></div>`;
  const { body, followups } = splitAnswer(m.content || '');
  const typing = last && !m.done;
  let h = `<div class="ai-a${m.error ? ' is-err' : ''}" data-i="${i}"><div class="ai-text">${m.error ? `<p class="ai-err">${esc(m.content)}</p>` : body ? md(body) : ''}${typing ? '<span class="ai-cursor" aria-hidden="true"></span>' : ''}</div>`;
  if (m.done && !m.error && followups.length) h += `<div class="ai-chips ai-follow">${followups.map((q) => `<button type="button" class="ai-chip" data-act="ai-q:${esc(q)}">${esc(q)}</button>`).join('')}</div>`;
  return h + '</div>';
}

export function aiPanelHTML(storyId) {
  const t = thread(storyId);
  // closed by default: the reader reads the summary first, then chooses to go further
  if (!t.open && !t.msgs.length) return `<section class="ai ai-closed" id="aiBox"><button type="button" class="ai-open" data-act="ai-open">
    <span class="ai-badge">✦ AQ AI</span><span class="ai-open-t">Go further on this story</span><span class="ai-open-s">Explain in depth · background &amp; history · key terms · ask anything</span><span class="ai-open-go" aria-hidden="true">›</span></button></section>`;
  // a preset counts as used only if it got a real answer (failed ones can be tapped again)
  const used = new Set(t.msgs.filter((m, i) => m.role === 'user' && t.msgs[i + 1] && !t.msgs[i + 1].error).map((m) => m.kind));
  const chips = AI_PRESETS.filter(([k]) => !used.has(k)).map(([k, l]) => `<button type="button" class="ai-chip" data-act="ai:${k}"${t.busy ? ' disabled' : ''}>${l}</button>`).join('');
  return `<section class="ai" id="aiBox" aria-label="Ask AQ AI about this story">
    <div class="ai-head"><span class="ai-badge">✦ AQ AI</span><span class="ai-title">Explain this story &amp; ask anything</span></div>
    <div class="ai-thread" id="aiThread" aria-live="polite">${t.msgs.map((m, i) => msgHTML(m, i, i === t.msgs.length - 1)).join('')}</div>
    ${chips ? `<div class="ai-chips">${chips}</div>` : ''}
    <form class="ai-form" data-form="ai" autocomplete="off">
      <input name="q" type="text" maxlength="400" enterkeyhint="send" placeholder="${t.msgs.length ? 'Ask a follow-up…' : 'e.g. What is the Thomas Cup?'}" aria-label="Ask AQ AI a question"${t.busy ? ' disabled' : ''}>
      <button type="submit" class="btn sm"${t.busy ? ' disabled' : ''}>Ask</button>
    </form>
    <p class="ai-note">AI answers from The AQ Times. They can contain mistakes, so check key details.</p>
  </section>`;
}

function paint(storyId) {
  const box = $('#aiBox');
  if (!box || box.closest('.sheet-body')?.dataset.id !== storyId) return;
  const typed = box.querySelector('input[name=q]')?.value || '';
  box.outerHTML = aiPanelHTML(storyId);
  const inp = $('#aiBox input[name=q]'); if (inp && typed) inp.value = typed;
}
// while streaming, only the last answer bubble changes (keeps the page and keyboard steady)
function paintLast(storyId) {
  const t = thread(storyId); const i = t.msgs.length - 1; const el = $(`#aiThread .ai-a[data-i="${i}"]`);
  if (!el) return paint(storyId);
  el.outerHTML = msgHTML(t.msgs[i], i, true);
}

export async function askAI(storyId, { kind = 'ask', question = '' } = {}) {
  const t = thread(storyId);
  if (t.busy) return;
  question = question.trim().slice(0, 400);
  if (kind === 'ask' && !question) return;
  const history = t.msgs.filter((m) => !m.error && m.done !== false).map((m) => ({ role: m.role, content: m.role === 'user' ? (m.kind && m.kind !== 'ask' ? LABEL[m.kind] : m.content) : splitAnswer(m.content).body.trim() })).slice(-6);
  t.msgs.push({ role: 'user', kind, content: question || LABEL[kind] });
  const ans = { role: 'assistant', content: '', done: false };
  t.msgs.push(ans); t.busy = true; paint(storyId);
  const body = $(`#sheetBody`); const q = $('#aiThread .ai-q:last-of-type'); if (body && q) body.scrollTo({ top: q.offsetTop - 70, behavior: 'smooth' });
  try { (window.dataLayer = window.dataLayer || []).push({ event: 'ai_ask', story_id: storyId, ai_kind: kind, ai_question: kind === 'ask' ? question : LABEL[kind] }); } catch {}
  try {
    const res = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ story_id: storyId, kind, question, history }) });
    if (!res.ok || !res.body) { ans.error = true; ans.content = (await res.text().catch(() => '')) || 'AQ AI could not answer right now. Please try again.'; }
    else {
      const reader = res.body.getReader(); const dec = new TextDecoder(); let last = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        ans.content += dec.decode(value, { stream: true });
        if (Date.now() - last > 60) { last = Date.now(); paintLast(storyId); }
      }
    }
  } catch { ans.error = true; ans.content = 'No connection. Check your internet and try again.'; }
  ans.done = true; t.busy = false; paint(storyId);
}

// events (delegated, so they work whenever the sheet is re-rendered)
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act^="ai"]'); if (!el) return;
  const id = $('#sheetBody')?.dataset.id; if (!id) return;
  const [act, val] = el.dataset.act.split(/:(.*)/s);
  if (act === 'ai-open') { thread(id).open = true; paint(id); const inp = $('#aiBox input[name=q]'); $('#aiBox')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); if (inp && matchMedia('(hover:hover)').matches) inp.focus({ preventScroll: true }); }
  else if (act === 'ai') askAI(id, { kind: val });
  else if (act === 'ai-q') askAI(id, { kind: 'ask', question: val });
  else if (act === 'ai-jump') { const b = $('#aiBox'); if (b) b.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-form="ai"]'); if (!f) return;
  e.preventDefault();
  const id = $('#sheetBody')?.dataset.id; const inp = f.querySelector('input[name=q]');
  if (!id || !inp || !inp.value.trim()) return;
  const q = inp.value; inp.value = ''; inp.blur();
  askAI(id, { kind: 'ask', question: q });
});
