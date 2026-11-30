#!/usr/bin/env node
// Minimal static file server for the production build (dist/). No framework,
// no telemetry, no third-party service — serves files and falls back to
// index.html for client-side routing.

import http from 'http';
import { readFile } from 'fs/promises';
import { extname, join, normalize } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const distDir = join(__dirname, '..', 'dist');
const port = parseInt(process.env.PORT || '4173', 10);
const host = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const server = http.createServer(async (req, res) => {
  const urlPath = normalize(decodeURIComponent((req.url || '/').split('?')[0]));
  const safePath = urlPath.includes('..') ? '/' : urlPath;
  const filePath = join(distDir, safePath === '/' ? 'index.html' : safePath);

  try {
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    // SPA fallback
    const index = await readFile(join(distDir, 'index.html')).catch(() => null);
    if (index) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(index);
    } else {
      res.writeHead(404);
      res.end('Not found');
    }
  }
});

server.listen(port, host, () => {
  console.log(`[static-server] serving dist/ at http://${host}:${port}`);
});
