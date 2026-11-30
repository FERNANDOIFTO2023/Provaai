/* Prévia local do build: oferece apenas a demonstração, sem conexão ao banco ou às IAs. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const publicDir = resolve(root, 'public');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path.startsWith('/api/')) {
      res.setHeader('Content-Type', 'application/json');
      if (path === '/api/auth/session') return res.end(JSON.stringify({ session: null }));
      if (path === '/api/config') return res.end(JSON.stringify({ aiConfigured: false }));
      res.writeHead(501);
      return res.end(JSON.stringify({ message: 'Use Explorar demonstração nesta prévia local.' }));
    }
    if (path === '/') {
      const entry = JSON.parse(await readFile(resolve(publicDir, 'build/manifest.json'), 'utf8'))['resources/js/app.tsx'];
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.end(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Provaai · Prévia local</title>${entry.css.map(css => `<link rel="stylesheet" href="/build/${css}">`).join('')}</head><body><div id="app"></div><script type="module" src="/build/${entry.file}"></script></body></html>`);
    }
    const file = resolve(publicDir, `.${decodeURIComponent(path)}`);
    if (!file.startsWith(publicDir + sep)) { res.writeHead(403); return res.end(); }
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
}).listen(8871, '127.0.0.1', () => console.log('Prévia local: http://127.0.0.1:8871 — clique em Explorar demonstração.'));
