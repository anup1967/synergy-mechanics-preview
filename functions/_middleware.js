// Guards /private-downloads/*: a file there is served only with a valid, unexpired token
// that /api/contact hands out after an enquiry was accepted. Everything else passes through.
// (public/_routes.json limits this function to /private-downloads/* so other pages stay static.)
import { checkToken } from '../lib/token.js';

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/private-downloads/')) return next();
  const ok = await checkToken(env.DOWNLOAD_SECRET, url.pathname, url.searchParams.get('t'));
  if (!ok) {
    return new Response('This download link has expired. Please request the document again from the Downloads page.', {
      status: 403,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
    });
  }
  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'private, no-store');
  out.headers.set('X-Robots-Tag', 'noindex');
  out.headers.set('Content-Disposition', 'attachment');
  return out;
}
