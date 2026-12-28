// Badminton guide (BWF, BAM, JHBA, tournament levels, AmpQuartz Badminton Club).
// One source, assets/guide.json, rendered here for the web pages, the in-app guide and AQ AI.
const G = require('../../assets/guide.json');

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COMMUNITY = 'https://chat.whatsapp.com/GioKCxFS8u6Cd5WAzLh8gy';
const WA = '60185959588';
const PDF = '/aq-times-badminton-guide.pdf?v=5f9fda34';

const pageOf = (slug) => G.pages.find((p) => p.slug === (slug || ''));
const pathOf = (p) => (p.slug ? `/guide/${p.slug}` : '/guide');

function cta(settings = {}, big = false) {
  const channel = /^https:\/\/(www\.)?whatsapp\.com\/channel\//.test(settings.whatsapp_channel || '') ? settings.whatsapp_channel : '';
  const ask = `https://wa.me/${WA}?text=${encodeURIComponent("Hi AQ Smash, I read the badminton guide on The AQ Times and I'd like to join the AmpQuartz Badminton Club. Which session suits my level?")}`;
  return `<aside class="g-cta${big ? ' big' : ''}"><div class="g-cta-k">AMPQUARTZ BADMINTON CLUB · JOHOR BAHRU</div>
    <h2>${big ? 'Play with 4,000+ members in JB' : 'Find your level. Find your people.'}</h2>
    <p>${big ? 'Social sessions at Austin Sports Hub, Rally 7 and Bubble Sports, fair matches for every level from Bakat Baru up, the ABC League and community events.' : 'From your first Bakat Baru game to Semi-Pro: join the AmpQuartz Badminton Club community.'}</p>
    <div class="g-cta-b"><a class="btn" href="${COMMUNITY}" target="_blank" rel="noopener" data-ev="join:guide-group">Join our WhatsApp group</a>
    ${channel ? `<a class="btn ghost-w" href="${esc(channel)}" target="_blank" rel="noopener" data-ev="join:guide-channel">Follow our WhatsApp channel</a>` : ''}
    ${big ? `<a class="btn ghost-w" href="${esc(G.abc.league)}" target="_blank" rel="noopener" data-ev="join:guide-league">Open the ABC League app</a><a class="g-cta-a" href="${ask}" target="_blank" rel="noopener" data-ev="join:guide-ask">Not sure of your level? Ask us on WhatsApp ›</a>` : ''}</div></aside>`;
}

const SECTIONS = {
  layers: () => `<section class="g-sec"><h2 class="g-h2">One sport, four layers of authority</h2>
    <p class="g-p">Every tournament in Malaysia follows the same Laws of Badminton, written at the top by the BWF, while a different body runs each layer below it.</p>
    <ol class="g-layers">${G.layers.map((l) => `<li class="g-layer t-${l.tone}"><b>${l.n}. ${l.url ? `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)}</a>` : esc(l.name)}</b><span>${esc(l.role)}</span></li>`).join('')}</ol>
    <p class="g-note">${esc(G.layersNote)}</p></section>`,
  tiers: () => `<section class="g-sec"><h2 class="g-h2">The four Malaysian tournament levels</h2>
    <p class="g-p">Local organisers split players into four categories so matches stay fair. The main gate is whether a player holds a <b>BAM ID</b> or <b>BWF ID</b>, proof they have competed in official state, national or international events.</p>
    <div class="g-stairs" role="img" aria-label="Skill staircase: Bakat Baru, Amatur, Semi-Pro, Pro/Open">${G.tiers.map((t, i) => `<div class="g-step s${i + 1}"><b>${esc(t.name)}</b><span>${esc(t.alias)}</span><em>ID: ${esc(t.idShort)}</em></div>`).join('')}</div>
    <div class="g-tiers">${G.tiers.map((t, i) => `<article class="g-tier s${i + 1}" id="${t.key}"><div class="g-tn">${i + 1}</div><h3>${esc(t.name)} <small>${esc(t.alias)}</small></h3><p><b>For:</b> ${esc(t.for)}.</p><p><b>BAM / BWF ID:</b> ${esc(t.id)}.</p><ul>${t.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul><p class="g-meta">Scoring: ${esc(t.scoring)} · Prizes: ${esc(t.prizes)}</p></article>`).join('')}</div>
    <p class="g-note">${esc(G.tiersNote)}</p></section>`,
  ids: () => `<section class="g-sec"><h2 class="g-h2">BAM ID vs BWF ID: the two player "passports"</h2>
    <p class="g-p">When a tournament poster mentions an "ID", it means one of two official player registrations: one for Malaysian competition, one for the international BWF circuit.</p>
    <div class="g-ids">${G.ids.map((x, i) => `<div class="g-id i${i + 1}"><b>${esc(x.name)}</b><span>${esc(x.what)}</span><em>Fits: ${esc(x.fits)}</em></div>${i < G.ids.length - 1 ? `<div class="g-arrow" aria-hidden="true">${i === 0 ? 'State' : 'World'} →</div>` : ''}`).join('')}</div>
    <p class="g-note">${esc(G.idsNote)}</p></section>`,
  grades: () => `<section class="g-sec"><h2 class="g-h2">Inside the BWF: tournament grades</h2>
    <div class="g-grades">${G.grades.map((g) => `<div class="g-grade"><b>${esc(g.grade)}</b><span>${esc(g.what)}</span></div>`).join('')}</div></section>`,
  prizes: () => { const max = Math.max(...G.prizes.map((p) => p.usd)); return `<section class="g-sec"><h2 class="g-h2">BWF prize money by level (2027)</h2>
    <div class="g-bars">${G.prizes.map((p) => `<div class="g-bar"><span class="g-bl">${esc(p.level)}${p.eg ? `<small>${esc(p.eg)}</small>` : ''}</span><span class="g-bt"><i style="width:${Math.max(1.5, (p.usd / max) * 78).toFixed(1)}%"></i><b>${esc(p.label)}</b></span></div>`).join('')}</div>
    <p class="g-note">${esc(G.prizesNote)}</p></section>`; },
  cheat: () => { const M = G.matrix; const cell = (v) => v === 'yes' ? '<b class="g-y" aria-label="Allowed">✓</b>' : v === 'no' ? '<b class="g-n" aria-label="Not allowed">✗</b>' : `<span>${esc(v)}</span>`; return `<section class="g-sec"><h2 class="g-h2">Cheat sheet: who can enter which category</h2>
    <p class="g-p">Read across a row: <b class="g-y">✓</b> means you can usually enter, <b class="g-n">✗</b> means you usually can't.</p>
    <div class="g-mx" role="table" aria-label="Who can enter each badminton category"><div class="g-mx-r g-mx-h" role="row"><span role="columnheader"></span>${M.cols.map((c, i) => `<span role="columnheader" class="s${i + 1}">${esc(c)}</span>`).join('')}</div>
    ${M.rows.map((r) => r.group ? `<div class="g-mx-g" role="row"><span role="rowheader">${esc(r.group)}</span></div>` : `<div class="g-mx-r" role="row"><span role="rowheader">${esc(r.label)}</span>${r.cells.map((v) => `<span role="cell">${cell(v)}</span>`).join('')}</div>`).join('')}</div>
    <p class="g-note">Moving up is always allowed: a Bakat Baru player can enter Amatur or Semi-Pro. Moving down is what the rules stop. Always check the tournament's own terms.</p></section>`; },
  finder: () => `<section class="g-sec"><h2 class="g-h2">Which category am I? Check in 10 seconds</h2>
    <p class="g-p">Start at question 1. The first "yes" is your category.</p>
    <ol class="g-find">${G.finder.map((f, i) => `<li><span class="g-fq"><b>${i + 1}</b>${esc(f.q)}</span><span class="g-fa ${f.k}">${i < G.finder.length - 1 ? 'Yes → ' : '→ '}${esc(f.to)}</span></li>`).join('')}</ol><p class="g-note"><b>Doubles:</b> ${esc(G.finderNote)}</p></section>`,
  pairs: () => { const tone = { 'Bakat Baru': 's1', Amatur: 's2', 'Semi-Pro': 's3', 'Pro / Open': 's4' }; return `<section class="g-sec"><h2 class="g-h2">Singles or doubles: who do the rules apply to?</h2>
    <ul class="g-rules">${G.pairs.rules.map((r, i) => `<li${i === G.pairs.rules.length - 1 ? ' class="x"' : ''}>${esc(r)}</li>`).join('')}</ul>
    <h3 class="g-h3">Examples</h3><div class="g-ex">${G.pairs.examples.map((e) => `<div class="g-exi"><p>${esc(e.who)}</p><div class="g-tags"><span class="g-tl">Can enter:</span>${e.can.map((c) => `<span class="g-tag ${tone[c]}">${esc(c)}</span>`).join('')}</div></div>`).join('')}</div></section>`; },
  abc: () => `<section class="g-sec g-abc"><h2 class="g-h2">${esc(G.abc.title)}</h2>${G.abc.body.map((b) => `<p class="g-p">${esc(b)}</p>`).join('')}</section>`,
};

function faqFor(p) { return (p.faq || G.faq.map((_, i) => i)).map((i) => G.faq[i]).filter(Boolean); }
function others(p) { return G.pages.filter((x) => x.slug !== p.slug); }

// the body of a guide page (used by the web page and the in-app sheet)
function body(slug, settings = {}, inApp = false) {
  const p = pageOf(slug); if (!p) return null;
  let h = `<div class="g-k">THE AQ TIMES · BADMINTON GUIDE</div><h1 class="${inApp ? 'ev-title' : 'seo-h1'}">${esc(p.h1)}</h1><p class="sum">${esc(p.slug ? p.desc : G.lede)}</p><p class="hint">Updated ${esc(new Date(G.updated + 'T00:00:00+08:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' }))}</p>
  <div class="g-tools"><a class="btn ghost sm" href="${PDF}" download data-ev="guide:pdf">⬇ Download the PDF guide</a><a class="btn ghost sm" href="https://wa.me/?text=${encodeURIComponent('How badminton works in Malaysia: BWF, BAM, JHBA and the Bakat Baru to Open levels, explained simply. ' + 'https://aqtimes.news' + pathOf(p))}" target="_blank" rel="noopener" data-ev="guide:share-wa">Share on WhatsApp</a></div>`;
  h += cta(settings);
  h += p.sections.map((s) => SECTIONS[s]()).join('');
  const faq = faqFor(p);
  h += `<section class="g-sec"><h2 class="g-h2">Questions players ask</h2>${faq.map(([q, a]) => `<details class="g-faq"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;
  h += cta(settings, true);
  h += `<nav class="g-more" aria-label="More of the guide"><div class="g-k">MORE IN THE GUIDE</div>${others(p).map((x) => `<a href="${pathOf(x)}" data-act="guide:${x.slug || 'main'}">${esc(x.h1)} ›</a>`).join('')}<a href="/tournaments" data-act="ev-all">Find a tournament near you ›</a></nav>`;
  h += `<p class="g-note">Sources: ${G.sources.map(([t, u]) => `<a href="${esc(u)}" rel="noopener nofollow" target="_blank">${esc(t)}</a>`).join(' · ')}. Category rules vary by organiser: always check the tournament's own terms.</p>`;
  return h;
}

function jsonLd(slug, SITE, ORG) {
  const p = pageOf(slug); const url = SITE + pathOf(p);
  const faq = faqFor(p);
  const terms = [...G.tiers.map((t) => ({ name: t.name, description: `${t.for}. BAM/BWF ID: ${t.id}. Scoring: ${t.scoring}.` })), ...G.ids.map((x) => ({ name: x.name, description: x.what }))];
  return [{ '@context': 'https://schema.org', '@graph': [ORG,
    { '@type': 'Article', '@id': url + '#article', headline: p.title.slice(0, 110), description: p.desc, url, mainEntityOfPage: url, inLanguage: 'en-MY', dateModified: G.updated, datePublished: '2026-12-29', author: { '@id': SITE + '/#org' }, publisher: { '@id': SITE + '/#org' }, image: [SITE + '/share-wide.png'],
      about: [{ '@type': 'Thing', name: 'Badminton in Malaysia' }, { '@type': 'Organization', name: 'Badminton World Federation', alternateName: 'BWF' }, { '@type': 'Organization', name: 'Badminton Association of Malaysia', alternateName: 'BAM' }, { '@type': 'Organization', name: 'Johor Badminton Association', alternateName: 'JHBA' }] },
    { '@type': 'DefinedTermSet', '@id': SITE + '/guide#terms', name: 'Malaysian badminton tournament levels and player IDs', hasDefinedTerm: terms.map((t) => ({ '@type': 'DefinedTerm', name: t.name, description: t.description, inDefinedTermSet: SITE + '/guide#terms' })) },
    ...(p.slug === 'ampquartz-badminton-club' || !p.slug ? [{ '@type': 'SportsOrganization', '@id': SITE + '/guide/ampquartz-badminton-club#club', name: 'AmpQuartz Badminton Club', alternateName: 'ABC', sport: 'Badminton', areaServed: 'Johor Bahru, Malaysia', description: G.abc.body[0], sameAs: [G.abc.league], parentOrganization: { '@type': 'Organization', name: 'AQ Smash' } }] : []),
    { '@type': 'FAQPage', '@id': url + '#faq', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'The AQ Times', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Badminton guide', item: SITE + '/guide' }, ...(p.slug ? [{ '@type': 'ListItem', position: 3, name: p.h1, item: url }] : [])] }] }];
}

// plain-text knowledge for AQ AI and llms files
function knowledge() {
  return [
    'BADMINTON STRUCTURE IN MALAYSIA (from The AQ Times badminton guide, aqtimes.news/guide):',
    ...G.layers.map((l) => `- Layer ${l.n}, ${l.name}: ${l.role}`),
    `- ${G.layersNote}`,
    ...G.tiers.map((t) => `- ${t.name} (${t.alias}): for ${t.for.toLowerCase()}. BAM/BWF ID: ${t.id}. Scoring: ${t.scoring}. Prizes: ${t.prizes}.`),
    `- ${G.tiersNote}`,
    `- Singles and doubles: ${G.pairs.rules.join(' ')} ${G.finderNote}`,
    `- Which category am I: ${G.finder.map((f) => f.q + ' → ' + f.to).join(' ')}`,
    ...G.ids.map((x) => `- ${x.name}: ${x.what} Fits ${x.fits}.`),
    `- ${G.idsNote}`,
    ...G.grades.map((g) => `- BWF ${g.grade}: ${g.what}`),
    `- BWF total prize pools (2027): ${G.prizes.map((p) => `${p.level} ${p.label}`).join(', ')}.`,
    ...G.abc.body.map((b) => `- ${b}`),
  ].join('\n');
}

// standalone printable document (used to build the downloadable PDF)
function printDoc(css = '') {
  const upd = new Date(G.updated + 'T00:00:00+08:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' });
  const S = 'https://aqtimes.news';
  const TOC = [['layers', 'Who runs badminton: BWF, BAM, JHBA, clubs', '/guide/who-runs-badminton-malaysia'], ['finder', 'Which category am I?', '/guide/badminton-tournament-levels-malaysia'], ['pairs', 'Singles or doubles: who the rules apply to', '/guide/badminton-tournament-levels-malaysia'], ['cheat', 'Cheat sheet: who can enter which category', '/guide/badminton-tournament-levels-malaysia'], ['tiers', 'The four tournament levels in detail', '/guide/badminton-tournament-levels-malaysia'], ['ids', 'BAM ID vs BWF ID', '/guide/bam-id-vs-bwf-id'], ['grades', 'BWF tournament grades', '/guide/bwf-tournament-grades-prize-money'], ['prizes', 'BWF prize money (2027)', '/guide/bwf-tournament-grades-prize-money'], ['abc', 'Where the AmpQuartz Badminton Club fits', '/guide/ampquartz-badminton-club']];
  const sec = TOC.map(([k, , path]) => { let h = SECTIONS[k](); return `<div id="sec-${k}">${h.replace(/<\/section>$/, `<p class="p-online"><a href="${S + path}">Read this online at ${(S + path).replace('https://', '')} ›</a>${k === 'tiers' || k === 'cheat' ? ` · <a href="${S}/tournaments/badminton-johor">Find a tournament near Johor ›</a>` : ''}</p></section>`)}</div>`; }).join('');
  const toc = `<nav class="p-toc"><b>Inside this guide</b><ol>${TOC.map(([k, t]) => `<li><a href="#sec-${k}">${esc(t)}</a></li>`).join('')}<li><a href="#sec-faq">Questions players ask</a></li><li><a href="#sec-links">Useful links</a></li></ol></nav>`;
  const links = `<section class="g-sec" id="sec-links"><h2 class="g-h2">Useful links</h2><table class="p-links">${G.links.map(([t, u]) => `<tr><td>${esc(t)}</td><td><a href="${esc(u)}">${esc(u.replace(/^https:\/\//, ''))}</a></td></tr>`).join('')}</table></section>`;
  return `<!doctype html><html lang="en-MY"><head><meta charset="utf-8"><title>${esc(G.title)} | The AQ Times</title>
<style>${css}
:root{--display:'Archivo','Archivo Black',system-ui,sans-serif}
@page{size:A4;margin:14mm 14mm 16mm}
html,body{background:#fff;height:auto}
body{font-family:var(--sans);color:var(--navy);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.doc{max-width:none;margin:0}
.p-mast{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid var(--navy);padding-bottom:8px}
.p-wm{font:900 30px var(--display);letter-spacing:-.01em}.p-wm i{font-style:normal;font-size:15px;margin-right:4px}.p-wm b{color:var(--green)}.p-wm em{font-style:italic;color:var(--blue)}
.p-meta{font:700 10px var(--sans);letter-spacing:.12em;color:var(--muted);text-align:right}
h1.p-h1{font:900 30px/1.1 var(--display);margin:16px 0 8px}
.p-lede{font:500 13.5px/1.55 var(--sans);color:var(--body);margin:0 0 6px}
.g-h2{break-after:avoid}
.g-tier,.g-layer,.g-id,.g-grade,.g-cta,.g-stairs,.g-bars,.p-qa,.g-tablewrap,.g-exi,.g-rules li,.g-find li,.g-mx,.g-ex{break-inside:avoid}
.g-table{min-width:0;width:100%}
.ev-table{border-collapse:collapse;width:100%;font:400 11.5px/1.4 var(--sans)}
.ev-table th,.ev-table td{border:1px solid var(--line);padding:6px 7px;text-align:left;vertical-align:top}
.ev-table th{background:var(--navy);color:#fff;font-weight:800}
.p-qa{margin:0 0 10px}.p-qa b{display:block;font:800 13px/1.4 var(--sans)}.p-qa span{font:400 12.5px/1.5 var(--sans);color:var(--body)}
.p-src{font:500 10.5px/1.5 var(--sans);color:var(--muted);margin-top:16px;border-top:1px solid var(--line);padding-top:8px}
.p-src a{color:var(--blue)}
.g-cta .btn{text-decoration:none}
.p-brk{break-before:page}
#sec-cheat section,#sec-finder section,#sec-ids section{break-inside:avoid}
.p-toc{margin:12px 0 4px;border:1.5px solid var(--navy);padding:10px 14px}
.p-toc b{font:900 13px var(--display)}
.p-toc ol{margin:6px 0 0;padding-left:20px;columns:2;column-gap:24px}
.p-toc li{font:600 11.5px/1.7 var(--sans)}
.p-toc a{color:var(--blue);text-decoration:none}
.p-online{break-before:avoid;font:700 11px var(--sans);margin:10px 0 0}.p-online a{color:var(--blue)}
.p-url{font:600 10.5px/1.5 var(--sans);color:#D3DCE7!important;margin:10px 0 0!important}.p-url a{color:var(--lightgreen)}
.g-layer b a{color:inherit;text-decoration:underline;text-underline-offset:2px}
.p-links{width:100%;border-collapse:collapse}
.p-links td{border-bottom:1px solid var(--line);padding:6px 4px;font:600 11.5px/1.4 var(--sans);vertical-align:top}
.p-links td:last-child{font-weight:700}.p-links a{color:var(--blue)}
.p-links tr{break-inside:avoid}
</style></head><body><div class="doc">
<div class="p-mast"><div class="p-wm"><i>THE</i><b>AQ</b> <em>TIMES</em></div><div class="p-meta">BADMINTON GUIDE<br>aqtimes.news/guide · Updated ${esc(upd)}</div></div>
<h1 class="p-h1">How badminton works in Malaysia</h1>
<p class="p-lede">${esc(G.lede)}</p>
${toc}
${cta({}, true).replace('</aside>', '<p class="p-url">WhatsApp group: <a href="https://chat.whatsapp.com/GioKCxFS8u6Cd5WAzLh8gy">chat.whatsapp.com/GioKCxFS8u6Cd5WAzLh8gy</a> · ABC League: <a href="https://abcleague.app">abcleague.app</a> · Ask us: <a href="https://wa.me/60185959588">+60 18-595 9588</a></p></aside>')}
${sec}
<section class="g-sec" id="sec-faq"><h2 class="g-h2">Questions players ask</h2>${G.faq.map(([q, a]) => `<div class="p-qa"><b>${esc(q)}</b><span>${esc(a)}</span></div>`).join('')}</section>
${links}
${cta({}, true).replace('</aside>', '<p class="p-url">WhatsApp group: <a href="https://chat.whatsapp.com/GioKCxFS8u6Cd5WAzLh8gy">chat.whatsapp.com/GioKCxFS8u6Cd5WAzLh8gy</a> · ABC League: <a href="https://abcleague.app">abcleague.app</a> · Ask us: <a href="https://wa.me/60185959588">+60 18-595 9588</a></p></aside>')}
<p class="p-src">Read it online, always up to date: <a href="https://aqtimes.news/guide">aqtimes.news/guide</a>. Sources: ${G.sources.map(([t, u]) => `<a href="${esc(u)}">${esc(t)}</a>`).join(' · ')}. Category rules vary by organiser: always check the tournament's own terms. Published by The AQ Times for the AQ Smash community, Johor Bahru, Malaysia.</p>
</div></body></html>`;
}

module.exports = { G, pageOf, pathOf, body, jsonLd, knowledge, cta, printDoc };
