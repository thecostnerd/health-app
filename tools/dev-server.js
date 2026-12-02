// Local test server: serves the PWA on :8080 and runs the real Code.gs (against in-memory sheets) on :8081 as the "web app".
const http = require('http'), fs = require('fs'), path = require('path');
const { createGas } = require('./gas-mock.js');
const gas = createGas(); const code = gas.ctx.setup();
const pub = path.join(__dirname, '../app/public');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(pub, p);
  if (!f.startsWith(pub) || !fs.existsSync(f)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(8080);
http.createServer((req, res) => {
  const hdr = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
  if (req.method === 'OPTIONS') { res.writeHead(400, hdr); return res.end(); } // Apps Script does not answer preflights; the app must not need one.
  if (req.url === '/__setupcode') { res.writeHead(200, hdr); return res.end(JSON.stringify({ code })); }
  if (req.url.startsWith('/__prop?')) { const q = new URL(req.url, 'http://x').searchParams; gas.props[q.get('k')] = q.get('v'); res.writeHead(200, hdr); return res.end('{"ok":true}'); }
  if (req.url === '/__sheets') { res.writeHead(200, hdr); return res.end(JSON.stringify(Object.fromEntries(Object.entries(gas.sheets).map(([k, v]) => [k, v.data])))); }
  let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
    if (req.method === 'GET') { res.writeHead(200, hdr); return res.end(gas.ctx.doGet().text); }
    if (!/text\/plain/.test(req.headers['content-type'] || '')) { res.writeHead(415, hdr); return res.end('{"ok":false,"error":"content-type"}'); }
    setTimeout(() => { res.writeHead(200, hdr); res.end(gas.ctx.doPost({ postData: { contents: body } }).text); }, 150);
  });
}).listen(8081);
console.log('app http://localhost:8080  api http://localhost:8081  setup code', code);
