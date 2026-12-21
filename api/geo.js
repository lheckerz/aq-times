// Where the reader is, from Vercel's edge headers (no IP stored). Used to show the nearest tournaments first.
module.exports = (req, res) => {
  const h = (k) => { try { return decodeURIComponent(req.headers[k] || ''); } catch { return ''; } };
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify({ country: (h('x-vercel-ip-country') || '').toUpperCase().slice(0, 2), region: h('x-vercel-ip-country-region').slice(0, 8), city: h('x-vercel-ip-city').slice(0, 60) }));
};
