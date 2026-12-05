// Local dev server (Node 18+):  node server.js
// On Vercel this file is not used — see api/[...path].js and vercel.json.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { handle } = require('./lib/santa');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://x').pathname;
  if (pathname.startsWith('/api/')) return handle(req, res);
  // static files, with SPA fallback for /h/... and /s/... links
  let file = path.join(PUBLIC, path.normalize(pathname).replace(/^(\.\.[\\/])+/, ''));
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PUBLIC, 'index.html');
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, '0.0.0.0', () => console.log(`🎅 Secret Santa on http://localhost:${PORT}  (AI ${process.env.ANTHROPIC_API_KEY ? 'on' : 'off — set ANTHROPIC_API_KEY'})`));
