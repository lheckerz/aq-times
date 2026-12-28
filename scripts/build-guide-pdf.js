// Builds the downloadable PDF of the badminton guide from assets/guide.json.
// Run: node scripts/build-guide-pdf.js   (needs Google Chrome; writes aq-times-badminton-guide.pdf)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const { printDoc } = require('../api/_lib/guide.js');
const css = fs.readFileSync(path.join(root, 'assets/styles.css'), 'utf8').replace(/@import[^;]+;/g, '');
const tmp = path.join(require('os').tmpdir(), 'aq-guide-print.html');
fs.writeFileSync(tmp, printDoc(css));
execFileSync(process.env.CHROME || '/usr/bin/google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--no-proxy-server', '--no-pdf-header-footer', '--print-to-pdf=' + path.join(root, 'aq-times-badminton-guide.pdf'), 'file://' + tmp], { stdio: 'inherit' });
console.log('ok');
