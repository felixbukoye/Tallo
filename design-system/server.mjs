// Tallo prototype server — zero-dependency Node.js static server.
// Usage: npm start   (then open http://localhost:8080)
// Env: PORT (default 8080), HOST (default 0.0.0.0)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

// Friendly routes
const REDIRECTS = {
  '/': '/screens/welcome/index.html',
  '/play': '/screens/welcome/index.html',
  '/welcome': '/screens/welcome/index.html',
  '/docs': '/index.html',
};

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'Cache-Control': 'no-cache', ...headers });
  res.end(body);
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === '/healthz') return send(res, 200, 'ok', { 'Content-Type': 'text/plain' });

    if (REDIRECTS[pathname]) {
      res.writeHead(302, { Location: REDIRECTS[pathname] + url.search });
      return res.end();
    }

    // Resolve inside ROOT only (blocks path traversal)
    let filePath = normalize(join(ROOT, pathname));
    if (filePath !== ROOT && !filePath.startsWith(ROOT + sep)) {
      return send(res, 403, 'Forbidden', { 'Content-Type': 'text/plain' });
    }

    let info = await stat(filePath).catch(() => null);
    if (info && info.isDirectory()) {
      filePath = join(filePath, 'index.html');
      info = await stat(filePath).catch(() => null);
    }
    if (!info || !info.isFile()) {
      return send(res, 404, '404 — not found. Go to /play', { 'Content-Type': 'text/plain; charset=utf-8' });
    }

    const data = await readFile(filePath);
    const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length, 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') return res.end();
    res.end(data);
  } catch (err) {
    console.error(err);
    send(res, 500, 'Internal server error', { 'Content-Type': 'text/plain' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Tallo prototype running at http://localhost:${PORT}`);
  console.log(`  Play (welcome screen): http://localhost:${PORT}/play`);
  console.log(`  Design system docs:    http://localhost:${PORT}/docs`);
});
