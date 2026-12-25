import { createServer } from 'node:http';
import { existsSync, readFile } from 'node:fs';
import { extname } from 'node:path';
import { spawn } from 'node:child_process';
const bundle = new URL('./web/', import.meta.url);
const root = existsSync(bundle) ? bundle : new URL('../dist/web/', import.meta.url);
if (!existsSync(new URL('index.html', root))) throw Error('Build the web app first: npm run build:web');
const port = Number(process.env.HELLOOFFER_PORT || 4173);
const address = 'http://127.0.0.1:' + port;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
};
const server = createServer((req, res) => {
  const send = (code) => {
    res.writeHead(code);
    res.end();
  };
  if (
    !['GET', 'HEAD'].includes(req.method) ||
    !['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)
  )
    return send(403);
  const path = req.url.split('?')[0];
  if (!/^\/(?:(?:assets\/|cmaps\/)?[a-zA-Z0-9_.-]+)?$/.test(path) || path.includes('..'))
    return send(404);
  const file = path === '/' ? 'index.html' : path.slice(1);
  readFile(new URL(file, root), (error, body) => {
    if (error) return send(404);
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    });
    res.end(body);
  });
});
server.on('error', (err) => {
  console.error(err.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log('HelloOffer   ' + address + '   (Ctrl+C to stop)');
  if (process.argv.includes('--open') && process.platform === 'win32')
    spawn('explorer.exe', [address], { windowsHide: true }).on('error', () => console.log(address));
});
