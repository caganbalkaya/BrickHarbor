import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

let child, base;
before(async () => {
  child = spawn(process.execPath, ['scripts/serve.mjs'], { cwd: fileURLToPath(new URL('../', import.meta.url)), env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Local test server did not start')), 10000);
    let output = '';
    child.stdout.on('data', bytes => {
      output += bytes.toString();
      const match = output.match(/Local: (http:\/\/127\.0\.0\.1:\d+)/);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    });
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.once('exit', code => { clearTimeout(timer); if (!output.includes('Local:')) reject(Error(`Server exited ${code}`)); });
  });
});
after(() => { child?.kill(); });
const request = (suffix, options = {}) => fetch(base + suffix, { ...options, signal: AbortSignal.timeout(5000) });

test('server returns the actual app and correct module MIME', async () => {
  const html = await request('/'); assert.equal(html.status, 200); assert.match(await html.text(), /Brick Harbor/);
  const js = await request('/main.js'); assert.equal(js.status, 200); assert.match(js.headers.get('content-type'), /javascript/); assert.equal(js.headers.get('x-content-type-options'), 'nosniff');
});
test('HEAD does not send the file body', async () => { const r = await request('/', { method: 'HEAD' }); assert.equal(r.status, 200); assert.equal(await r.text(), ''); });
test('server refuses write methods', async () => { const r = await request('/', { method: 'POST', body: 'ignored' }); assert.equal(r.status, 405); });
test('server confines reads to dist and rejects traversal', async () => {
  assert.equal((await request('/package.json')).status, 404);
  assert.equal((await request('/..%2fpackage.json')).status, 403);
});
