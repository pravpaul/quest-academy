// Local stand-in for Supabase + Netlify: static site on :8000, /auth/v1 -> GoTrue, /rest/v1 -> PostgREST.
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.argv[2];
const TYPES = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
http.createServer((req, res) => {
  const route = [['/auth/v1', 9999], ['/rest/v1', 3000]].find(([p]) => req.url.startsWith(p + '/') || req.url === p);
  if (route) {
    if (req.method === 'OPTIONS') { res.writeHead(204, {'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}); return res.end(); }
    const p = http.request({host:'127.0.0.1', port: route[1], path: req.url.slice(route[0].length) || '/', method: req.method, headers: req.headers}, r => {
      res.writeHead(r.statusCode, Object.assign({}, r.headers, {'access-control-allow-origin':'*'})); r.pipe(res); });
    p.on('error', e => { res.writeHead(502); res.end(String(e)); });
    return req.pipe(p);
  }
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (f.endsWith('/')) f += 'index.html';
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f += '/index.html';
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(res);
}).listen(8000, () => console.log('listening'));
