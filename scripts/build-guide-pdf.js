// Builds the downloadable PDFs of the badminton guides from assets/guide.json.
// Run: node scripts/build-guide-pdf.js   (needs Google Chrome). Writes the PDFs and assets/pdf-versions.json.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const { printDoc, G } = require('../api/_lib/guide.js');
const css = fs.readFileSync(path.join(root, 'assets/styles.css'), 'utf8').replace(/@import[^;]+;/g, '');
const versions = {};
for (const p of G.pages.filter((x) => x.pdf)) {
  const tmp = path.join(require('os').tmpdir(), 'aq-guide-' + (p.slug || 'main') + '.html');
  fs.writeFileSync(tmp, printDoc(css, p.slug));
  const out = path.join(root, p.pdf.replace(/^\//, ''));
  execFileSync(process.env.CHROME || '/usr/bin/google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--no-proxy-server', '--no-pdf-header-footer', '--print-to-pdf=' + out, 'file://' + tmp], { stdio: 'ignore' });
  versions[p.pdf] = crypto.createHash('md5').update(fs.readFileSync(out)).digest('hex').slice(0, 8);
  console.log('built', p.pdf, versions[p.pdf]);
}
fs.writeFileSync(path.join(root, 'assets/pdf-versions.json'), JSON.stringify(versions, null, 2) + '\n');
// keep the hard-coded homepage PDF links on the latest version
for (const f of ['api/seo.js', 'assets/member.js']) {
  const fp = path.join(root, f); let src = fs.readFileSync(fp, 'utf8');
  for (const [pdf, v] of Object.entries(versions)) src = src.split(pdf).map((part, i) => (i === 0 ? part : part.replace(/^\?v=[0-9a-f]+/, ''))).join(pdf).split(pdf).join(pdf + '?v=' + v);
  fs.writeFileSync(fp, src);
}
