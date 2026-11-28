// Local preview server: serves a built folder and runs the real contact function.
//   node scripts/dev-server.mjs [folder] [port]
// Environment: MOCK_PROVIDER=ok|fail replaces the email provider with a stub so the form
// can be tested without sending real email. Without it, the real Resend call is made
// using RESEND_API_KEY, CONTACT_TO and CONTACT_FROM.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = resolve(process.argv[2] || 'dist');
const port = Number(process.argv[3] || 8788);
const { onRequestPost } = await import(pathToFileURL(resolve('functions/api/contact.js')).href);
const { onRequest: guard } = await import(pathToFileURL(resolve('functions/_middleware.js')).href);

// Stand-in for Cloudflare's env.ASSETS: serves files straight from the built folder.
const ASSETS = {
  async fetch(req) {
    try {
      const body = await readFile(join(dir, new URL(req.url).pathname));
      return new Response(req.method === 'HEAD' ? null : body, { status: 200, headers: { 'Content-Type': 'application/pdf' } });
    } catch { return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/html' } }); }
  }
};

if (process.env.MOCK_PROVIDER) {
  const real = globalThis.fetch;
  globalThis.fetch = async (u, init) => {
    if (String(u).startsWith('https://api.resend.com/')) {
      console.log('[mock provider]', process.env.MOCK_PROVIDER, JSON.parse(init.body).subject);
      return process.env.MOCK_PROVIDER === 'ok'
        ? new Response('{"id":"mock"}', { status: 200 })
        : new Response('{"message":"mock failure"}', { status: 500 });
    }
    return real(u, init);
  };
}

const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff': 'font/woff', '.txt': 'text/plain', '.xml': 'application/xml', '.pdf': 'application/pdf', '.webp': 'image/webp', '.json': 'application/json' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/api/contact') {
    if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }); return res.end('Method not allowed'); }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const request = new Request(url, { method: 'POST', headers: req.headers, body: Buffer.concat(chunks) });
    const r = await onRequestPost({ request, env: { ...process.env, ASSETS } });
    res.writeHead(r.status, Object.fromEntries(r.headers));
    return res.end(Buffer.from(await r.arrayBuffer()));
  }
  if (url.pathname.startsWith('/private-downloads/')) {
    const r = await guard({
      request: new Request(url), env: process.env,
      next: async () => ASSETS.fetch(new Request(url)).then(async (a) => a.ok ? new Response(await readFile(join(dir, url.pathname)), { status: 200, headers: { 'Content-Type': 'application/pdf' } }) : a)
    });
    res.writeHead(r.status, Object.fromEntries(r.headers));
    return res.end(Buffer.from(await r.arrayBuffer()));
  }
  let p = join(dir, decodeURIComponent(url.pathname));
  try {
    if ((await stat(p)).isDirectory()) p = join(p, 'index.html');
  } catch { /* fall through to 404 */ }
  try {
    const body = await readFile(p);
    res.writeHead(200, { 'Content-Type': types[extname(p)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    const nf = await readFile(join(dir, '404.html')).catch(() => 'Not found');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(nf);
  }
}).listen(port, '127.0.0.1', () => console.log(`Serving ${dir} at http://127.0.0.1:${port}`));
