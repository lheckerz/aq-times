// Badminton guide (BWF, BAM, JHBA, tournament levels, AmpQuartz Badminton Club).
// One source, assets/guide.json, rendered here for the web pages, the in-app guide and AQ AI.
const G = require('../../assets/guide.json');

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COMMUNITY = 'https://chat.whatsapp.com/GioKCxFS8u6Cd5WAzLh8gy';
const WA = '60185959588';
let PDFV = {}; try { PDFV = require('../../assets/pdf-versions.json'); } catch {}
const pdfOf = (p) => { const f = (p && p.pdf) || '/aq-times-badminton-guide.pdf'; return f + (PDFV[f] ? '?v=' + PDFV[f] : ''); };
const PDF = pdfOf(G.pages[0]);
const TG = G.telegram;
const srcOf = (p) => (p && p.slug === 'badminton-circuits-ranking-points' ? G.circuits.sources : G.sources);

const pageOf = (slug) => G.pages.find((p) => p.slug === (slug || ''));
const pathOf = (p) => (p.slug ? `/guide/${p.slug}` : '/guide');

function cta(settings = {}, big = false) {
  const channel = /^https:\/\/(www\.)?whatsapp\.com\/channel\//.test(settings.whatsapp_channel || '') ? settings.whatsapp_channel : '';
  const ask = `https://wa.me/${WA}?text=${encodeURIComponent("Hi AQ Smash, I read the badminton guide on The AQ Times and I'd like to join the AmpQuartz Badminton Club. Which session suits my level?")}`;
  return `<aside class="g-cta${big ? ' big' : ''}"><div class="g-cta-k">AMPQUARTZ BADMINTON CLUB · JOHOR BAHRU</div>
    <h2>${big ? 'Play with 4,000+ members in JB' : 'Find your level. Find your people.'}</h2>
    <p>${big ? 'Social sessions at Austin Sports Hub, Rally 7 and Bubble Sports, fair matches for every level from Bakat Baru up, the ABC League and community events.' : 'From your first Bakat Baru game to Semi-Pro: join the AmpQuartz Badminton Club community.'}</p>
    <div class="g-cta-b"><a class="btn" href="${COMMUNITY}" target="_blank" rel="noopener" data-ev="join:guide-group">Join our WhatsApp group</a>
    <a class="btn ghost-w" href="${esc(TG)}" target="_blank" rel="noopener" data-ev="join:guide-telegram">Get updates on Telegram</a>
    ${channel ? `<a class="btn ghost-w" href="${esc(channel)}" target="_blank" rel="noopener" data-ev="join:guide-channel">Follow our WhatsApp channel</a>` : ''}
    ${big ? `<a class="btn ghost-w" href="${esc(G.abc.league)}" target="_blank" rel="noopener" data-ev="join:guide-league">Open the ABC League app</a><a class="g-cta-a" href="${ask}" target="_blank" rel="noopener" data-ev="join:guide-ask">Not sure of your level? Ask us on WhatsApp ›</a>` : ''}</div></aside>`;
}

const SECTIONS = {
  layers: () => `<section class="g-sec"><h2 class="g-h2">One sport, four layers of authority</h2>
    <p class="g-p">Every tournament in Malaysia follows the same Laws of Badminton, written at the top by the BWF, while a different body runs each layer below it.</p>
    <ol class="g-layers">${G.layers.map((l) => `<li class="g-layer t-${l.tone}"><b>${l.n}. ${esc(l.name)}</b><span>${esc(l.role)}</span></li>`).join('')}</ol>
    <p class="g-note">${esc(G.layersNote)}</p></section>`,
  tiers: () => `<section class="g-sec"><h2 class="g-h2">The four Malaysian tournament levels</h2>
    <p class="g-p">Local organisers split players into four categories so matches stay fair. The main gate is whether a player holds a <b>BAM ID</b> or <b>BWF ID</b>, proof they have competed in official state, national or international events.</p>
    <div class="g-stairs" role="img" aria-label="Skill staircase: Bakat Baru, Amatur, Semi-Pro, Pro/Open">${G.tiers.map((t, i) => `<div class="g-step s${i + 1}"><b>${esc(t.name)}</b><span>${esc(t.alias)}</span><em>ID: ${esc(t.idShort)}</em></div>`).join('')}</div>
    <div class="g-tiers">${G.tiers.map((t, i) => `<article class="g-tier s${i + 1}" id="${t.key}"><div class="g-tn">${i + 1}</div><h3>${esc(t.name)} <small>${esc(t.alias)}</small></h3><p><b>For:</b> ${esc(t.for)}.</p><p><b>BAM / BWF ID:</b> ${esc(t.id)}.</p><ul>${t.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul><p class="g-meta">Scoring: ${esc(t.scoring)} · Prizes: ${esc(t.prizes)}</p></article>`).join('')}</div>
    <p class="g-note">${esc(G.tiersNote)}</p></section>`,
  ids: () => `<section class="g-sec"><h2 class="g-h2">AQ ID, BAM ID and BWF ID: the player "passports"</h2>
    <p class="g-p">When a tournament poster mentions an "ID", it usually means one of two official player registrations: a BAM ID for Malaysian competition or a BWF ID for the international circuit. Social players in the AQ community also have an AQ ID.</p>
    <div class="g-ids">${G.ids.map((x, i) => `<div class="g-id ${({ 'AQ ID': 'aq', 'BAM ID': 'i2', 'BWF ID': 'i3' })[x.name] || 'i1'}"><b>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>` : esc(x.name)}</b><span>${esc(x.what)}</span><em>Fits: ${esc(x.fits)}</em></div>${i < G.ids.length - 1 ? `<div class="g-arrow" aria-hidden="true">${['Community', 'State', 'World'][i]} →</div>` : ''}`).join('')}</div>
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
  pathway: () => `<section class="g-sec"><h2 class="g-h2">From the Johor Closed to the world: the player pathway</h2>
    <p class="g-p">There's no single application form. Players climb by playing sanctioned tournaments, getting results and being noticed by coaches and selectors. Here's each step, who decides, and what comes next.</p>
    <ol class="g-path">${G.circuits.pathway.map((s, i) => `<li class="g-path-i t-${s.tone}"><div class="g-path-n"><b>${i + 1}</b><span>${esc(s.lv)}</span></div><div class="g-path-c"><b>${esc(s.name)}</b><p>${esc(s.what)}</p><p class="g-path-who"><span>Who decides</span>${esc(s.who)}</p><p class="g-path-next"><span>Next</span>${esc(s.next)}</p></div></li>`).join('')}</ol></section>`,
  selection: () => `<section class="g-sec"><h2 class="g-h2">Who picks who goes where</h2>
    <div class="g-sel">${G.circuits.selection.map(([w, who, how]) => `<div class="g-sel-r"><b>${esc(w)}</b><span class="g-sel-who">${esc(who)}</span><span class="g-sel-how">${esc(how)}</span></div>`).join('')}</div></section>`,
  earn: () => { const E = G.circuits.earn; return `<section class="g-sec"><h2 class="g-h2">Which tournaments earn ranking points?</h2>
    <p class="g-p">Not every tournament gives ranking points. Here's every level, from your club to the Olympics, and which ranking it counts for.</p>
    <div class="g-earn">${E.groups.map(([grp, rows]) => `<div class="g-earn-g">${esc(grp)}</div>${rows.map(([n, yes, which, pts]) => `<div class="g-earn-r"><span class="g-earn-c ${yes === 'yes' ? 'y' : 'n'}">${yes === 'yes' ? '✓ Points' : '✗ No points'}</span><div><b>${esc(n)}</b><span>${esc(which)}</span></div>${pts ? `<em>${esc(pts)}</em>` : '<em></em>'}</div>`).join('')}`).join('')}</div>
    <p class="g-note">${esc(E.note)} Source: <a href="${esc(E.source)}" target="_blank" rel="noopener">BAM national ranking overview</a>.</p></section>`; },
  trials: () => { const T = G.circuits.trials; return `<section class="g-sec"><h2 class="g-h2">How BAM picks its national squad</h2>
    <p class="g-p">BAM fills its national junior and senior squads through selection trials. There are three ways to get invited:</p>
    <div class="g-routes">${T.routes.map(([t, d], i) => `<div class="g-route"><b><i>${i + 1}</i>${esc(t)}</b><span>${esc(d)}</span></div>`).join('')}</div>
    <h3 class="g-h3">How players are scored at the trials</h3>
    <div class="g-trial-bar">${T.score.map(([t, v], i) => `<div class="s${i + 1}" style="flex:${v}"><b>${v}%</b><span>${esc(t)}</span></div>`).join('')}</div>
    <ul class="g-rules">${T.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
    <p class="g-note">Source: <a href="${esc(T.source)}" target="_blank" rel="noopener">BAM standard operating procedure for player intake</a>. Intake ages and dates can change: check with your state association or BAM.</p></section>`; },
  aqid: () => { const A = G.aqid; return `<section class="g-sec g-aqid"><div class="g-aqid-badge" aria-hidden="true"><span>AQ</span><b>ID</b></div><h2 class="g-h2">${esc(A.title)}</h2>${A.body.map((b) => `<p class="g-p">${esc(b)}</p>`).join('')}
    <div class="g-aqid-b"><a class="btn" href="${esc(A.league)}" target="_blank" rel="noopener" data-ev="join:aqid-league">Get your AQ ID at abcleague.app</a><a class="btn ghost" href="${esc(A.telegram)}" target="_blank" rel="noopener" data-ev="join:aqid-telegram">Follow ABC League on Telegram</a></div></section>`; },
  circuits: () => `<section class="g-sec"><h2 class="g-h2">Every circuit, from the world stage to your club</h2>
    <p class="g-p">Badminton tournaments sit on a ladder. The higher the circuit, the more ranking points and prize money, and the stronger the field. Here's every level a Malaysian player can climb.</p>
    <ol class="g-circ">${G.circuits.ladder.map((c) => `<li class="g-circ-i t-${c.tone}"><span class="g-circ-t">${esc(c.tier)}</span><div><b><a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.name)}</a></b><p>${esc(c.what)}</p><em>Who plays: ${esc(c.who)}</em></div></li>`).join('')}</ol></section>`,
  steps: () => `<section class="g-sec"><h2 class="g-h2">How ranking points work, in 5 steps</h2>
    <ol class="g-steps">${G.circuits.steps.map(([t, d], i) => `<li><b class="g-sn">${i + 1}</b><div><b>${esc(t)}</b><p>${esc(d)}</p></div></li>`).join('')}</ol></section>`,
  points: () => { const P = G.circuits.points; const max = P.rows[0][1]; return `<section class="g-sec"><h2 class="g-h2">BWF ranking points by tournament (2027)</h2>
    <p class="g-p">How many points a player earns for each result. The bar shows the winner's points.</p>
    <div class="g-pt">${P.rows.map((r) => `<div class="g-pt-r"><div class="g-pt-n">${esc(r[0])}</div><div class="g-pt-bar"><i style="width:${Math.max(4, (r[1] / max) * 100).toFixed(1)}%"></i></div><div class="g-pt-v">${r.slice(1).map((v, j) => `<span><small>${esc(P.cols[j])}</small>${v.toLocaleString('en-US')}</span>`).join('')}</div></div>`).join('')}</div>
    <p class="g-note">${esc(P.note)}</p></section>`; },
  example: () => { const E = G.circuits.example; const tot = E.rows.reduce((a, r) => a + r[2], 0); return `<section class="g-sec"><h2 class="g-h2">${esc(E.title)}</h2>
    <div class="g-tablewrap"><table class="ev-table g-ex-t"><thead><tr><th>Tournament</th><th>Result</th><th>Points</th></tr></thead><tbody>${E.rows.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td><b>${r[2].toLocaleString('en-US')}</b></td></tr>`).join('')}<tr class="g-tot"><td colspan="2"><b>Ranking total</b></td><td><b>${tot.toLocaleString('en-US')}</b></td></tr></tbody></table></div>
    <p class="g-note">${esc(E.note)}</p></section>`; },
  bamrank: () => { const B = G.circuits.bam; return `<section class="g-sec"><h2 class="g-h2">The BAM national ranking</h2><p class="g-p">${esc(B.body)}</p>
    <div class="g-tablewrap"><table class="ev-table g-bam-t"><thead><tr><th>Local tournament</th><th>Winner</th><th>Final</th><th>Semi</th></tr></thead><tbody>${B.rows.map((r) => `<tr><td><b>${esc(r[0])}</b><br><small>${esc(r[1])}</small></td>${r.slice(2, 5).map((v) => `<td>${v.toLocaleString('en-US')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="g-note">BWF tournaments count towards the BAM ranking with their BWF points. Source: <a href="${esc(B.source)}" target="_blank" rel="noopener">BAM national ranking overview</a>.</p></section>`; },
  scoring: () => `<section class="g-sec"><h2 class="g-h2">New in 2027: 15-point games (3x15)</h2>
    <div class="g-score"><div class="g-score-b"><span>Before</span><b>21 × 3</b></div><div class="g-score-arrow" aria-hidden="true">→</div><div class="g-score-b now"><span>From 4 Jan 2027</span><b>15 × 3</b></div></div>
    <ul class="g-rules">${G.circuits.scoring.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></section>`,
  abc: () => `<section class="g-sec g-abc"><h2 class="g-h2">${esc(G.abc.title)}</h2>${G.abc.body.map((b) => `<p class="g-p">${esc(b)}</p>`).join('')}</section>`,
};

function faqFor(p) { return (p.faq || G.faq.map((_, i) => i)).map((i) => G.faq[i]).filter(Boolean); }
function others(p) { return G.pages.filter((x) => x.slug !== p.slug); }

// the body of a guide page (used by the web page and the in-app sheet)
function body(slug, settings = {}, inApp = false) {
  const p = pageOf(slug); if (!p) return null;
  let h = `<div class="g-k">THE AQ TIMES · BADMINTON GUIDE</div><h1 class="${inApp ? 'ev-title' : 'seo-h1'}">${esc(p.h1)}</h1><p class="sum">${esc(p.slug ? p.desc : G.lede)}</p><p class="hint">Updated ${esc(new Date(G.updated + 'T00:00:00+08:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' }))}</p>
  <div class="g-tools"><a class="btn ghost sm" href="${pdfOf(p)}" download data-ev="guide:pdf">⬇ Download the PDF${p.pdf && p.slug ? '' : ' guide'}</a><a class="btn ghost sm" href="https://wa.me/?text=${encodeURIComponent('How badminton works in Malaysia: BWF, BAM, JHBA and the Bakat Baru to Open levels, explained simply. ' + 'https://aqtimes.news' + pathOf(p))}" target="_blank" rel="noopener" data-ev="guide:share-wa">Share on WhatsApp</a></div>`;
  h += cta(settings);
  h += p.sections.map((s) => SECTIONS[s]()).join('');
  const faq = faqFor(p);
  h += `<section class="g-sec"><h2 class="g-h2">Questions players ask</h2>${faq.map(([q, a]) => `<details class="g-faq"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;
  h += cta(settings, true);
  h += `<nav class="g-more" aria-label="More of the guide"><div class="g-k">MORE IN THE GUIDE</div>${others(p).map((x) => `<a href="${pathOf(x)}" data-act="guide:${x.slug || 'main'}">${esc(x.h1)} ›</a>`).join('')}<a href="/tournaments" data-act="ev-all">Find a tournament near you ›</a></nav>`;
  h += `<p class="g-note">Sources: ${srcOf(p).map(([t, u]) => `<a href="${esc(u)}" rel="noopener nofollow" target="_blank">${esc(t)}</a>`).join(' · ')}. Category rules vary by organiser: always check the tournament's own terms.</p>`;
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
    `- ${G.aqid.body.join(' ')} ABC League Telegram: ${G.telegram}`,
    'CIRCUITS, PATHWAY AND RANKING POINTS (aqtimes.news/guide/badminton-circuits-ranking-points):',
    ...G.circuits.pathway.map((x, i) => `- Pathway step ${i + 1} (${x.lv}), ${x.name}: ${x.what} Who decides: ${x.who} Next: ${x.next}`),
    ...G.circuits.selection.map(([w, who, how]) => `- Who picks ${w}: ${who}. ${how}.`),
    ...G.circuits.earn.groups.flatMap(([grp, rows]) => rows.map(([n, y, w, p]) => `- Points at ${n} (${grp}): ${y === 'yes' ? 'yes' : 'no'}. ${w}${p ? '. Winner: ' + p : ''}.`)),
    `- BAM squad trials: routes: ${G.circuits.trials.routes.map(([t, d]) => t + ': ' + d).join(' ')} Scoring: ${G.circuits.trials.score.map(([t, v]) => t + ' ' + v + '%').join(', ')}. ${G.circuits.trials.rules.join(' ')}`,
    ...G.circuits.ladder.map((c) => `- ${c.tier}, ${c.name}: ${c.what}`),
    ...G.circuits.steps.map(([t, d]) => `- ${t}: ${d}`),
    `- BWF points from 2027 (winner / runner-up / semi / quarter): ${G.circuits.points.rows.map((r) => `${r[0]} ${r.slice(1).join('/')}`).join('; ')}. ${G.circuits.points.note}`,
    `- BAM national ranking: ${G.circuits.bam.body} Local points (winner/final/semi): ${G.circuits.bam.rows.map((r) => `${r[0]} ${r.slice(2, 5).join('/')}`).join('; ')}.`,
    `- Scoring: ${G.circuits.scoring.join(' ')}`,
  ].join('\n');
}

// standalone printable document (used to build the downloadable PDF)
function printDoc(css = '', slug = '') {
  const upd = new Date(G.updated + 'T00:00:00+08:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' });
  // same content, same order as the main guide page on the site (G.pages[0])
  const main = pageOf(slug) || G.pages[0];
  const sec = main.sections.map((k) => SECTIONS[k]()).join('');
  const S = 'https://aqtimes.news';
  const LINKS = [['Join the AmpQuartz Badminton Club WhatsApp group', COMMUNITY], ['ABC League app', 'https://abcleague.app'], ['Ask AQ Smash on WhatsApp: +60 18-595 9588', 'https://wa.me/' + WA], ['AQ Smash', 'https://aqsmash.com'], ['The AQ Times', S], ['This guide online', S + pathOf(main)], ['Tournaments near Johor', S + '/tournaments/badminton-johor']];
  const linkBox = `<div class="p-links">${LINKS.map(([t, u]) => `<a href="${esc(u)}"><b>${esc(t)}</b><span>${esc(u.replace(/^https:\/\//, ''))}</span></a>`).join('')}</div>`;
  const more = `<nav class="g-more" aria-label="More of the guide"><div class="g-k">MORE IN THE GUIDE, ONLINE</div>${G.pages.filter((x) => x !== main).map((x) => `<a href="${S + pathOf(x)}">${esc(x.h1)} ›</a>`).join('')}<a href="${S}/tournaments">Find a tournament near you ›</a></nav>`;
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
.g-tier,.g-layer,.g-id,.g-grade,.g-cta,.g-stairs,.g-bars,.p-qa,.g-tablewrap,.g-exi,.g-rules li,.g-find li,.g-mx-r,.g-mx-g{break-inside:avoid}
.g-table{min-width:0;width:100%}
.ev-table{border-collapse:collapse;width:100%;font:400 11.5px/1.4 var(--sans)}
.ev-table th,.ev-table td{border:1px solid var(--line);padding:6px 7px;text-align:left;vertical-align:top}
.ev-table th{background:var(--navy);color:#fff;font-weight:800}
.p-qa{margin:0 0 10px}.p-qa b{display:block;font:800 13px/1.4 var(--sans)}.p-qa span{font:400 12.5px/1.5 var(--sans);color:var(--body)}
.p-src{font:500 10.5px/1.5 var(--sans);color:var(--muted);margin-top:16px;border-top:1px solid var(--line);padding-top:8px}
.p-src a{color:var(--blue)}
.g-cta .btn{text-decoration:none}
.p-brk{break-before:page}
.g-exi,.g-rules li,.g-find li,.g-mx,.g-ex,.g-more,.g-circ-i,.g-steps li,.g-pt-r,.g-aqid,.g-score,.g-path-i,.g-sel-r,.g-routes,.g-trial-bar,.g-earn-r{break-inside:avoid}
.g-sec:has(.g-mx),.g-sec:has(.g-find),.g-sec:has(.g-ids){break-inside:avoid}
.g-sec:has(.g-sel){break-before:page}
.g-sec:has(.g-routes){break-inside:avoid}
.g-p{break-after:avoid}
.g-h3{break-after:avoid}
.p-links{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:12px}
.p-links a{display:flex;flex-direction:column;gap:1px;padding:7px 9px;border:1px solid rgba(255,255,255,.35);text-decoration:none}
.p-links b{font:800 11px/1.3 var(--sans);color:#fff}.p-links span{font:600 10px var(--sans);color:var(--lightgreen)}
.g-more a{text-decoration:underline;text-underline-offset:2px}
</style></head><body><div class="doc">
<div class="p-mast"><div class="p-wm"><i>THE</i><b>AQ</b> <em>TIMES</em></div><div class="p-meta">BADMINTON GUIDE<br>aqtimes.news/guide · Updated ${esc(upd)}</div></div>
<h1 class="p-h1">${esc(main.h1)}</h1>
<p class="p-lede">${esc(main.slug ? main.desc : G.lede)}</p>
${cta({}).replace('</aside>', linkBox + '</aside>')}
${sec}
<section class="g-sec"><h2 class="g-h2">Questions players ask</h2>${faqFor(main).map(([q, a]) => `<div class="p-qa"><b>${esc(q)}</b><span>${esc(a)}</span></div>`).join('')}</section>
${cta({}, true).replace('</aside>', linkBox + '</aside>')}
${more}
<p class="p-src">Read it online, always up to date: <a href="${S + pathOf(main)}">${(S + pathOf(main)).replace('https://', '')}</a>. Sources: ${srcOf(main).map(([t, u]) => `<a href="${esc(u)}">${esc(t)}</a>`).join(' · ')}. Category rules vary by organiser: always check the tournament's own terms. Published by The AQ Times for the AQ Smash community, Johor Bahru, Malaysia.</p>
</div></body></html>`;
}

module.exports = { G, pageOf, pathOf, body, jsonLd, knowledge, cta, printDoc };
