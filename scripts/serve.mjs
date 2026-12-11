import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFile } from 'node:child_process';
const root = fileURLToPath(new URL('../dist/', import.meta.url));
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };
const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
  try {
    const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const target = path.resolve(root, '.' + (name.endsWith('/') ? name + 'index.html' : name));
    const relative = path.relative(root, target);
    if (relative.startsWith('..') || path.isAbsolute(relative)) { res.writeHead(403); res.end(); return; }
    const body = await readFile(target);
    res.writeHead(200, { 'Content-Type': mime[path.extname(target)] ?? 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404); res.end('Not found'); }
});
const requested = process.env.PORT === undefined ? 5178 : Number(process.env.PORT);
if (!Number.isInteger(requested) || requested < 0 || requested > 65535) throw Error('Invalid PORT');
function ready() {
  const url = `http://127.0.0.1:${server.address().port}`;
  console.log(`Local: ${url}`);
  if (process.argv.includes('--open')) {
    const command = process.platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    execFile(command[0], command[1], error => { if (error) console.log('Open the Local URL above in your browser.'); });
  }
}
let retried = false;
server.on('error', error => {
  if (error.code === 'EADDRINUSE' && !retried) { retried = true; server.listen(0, '127.0.0.1', ready); }
  else { console.error(error.message); process.exitCode = 1; }
});
server.listen(requested, '127.0.0.1', ready);
