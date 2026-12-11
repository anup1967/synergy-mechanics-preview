// Cloudflare Pages Function: POST /api/contact
// Receives the inquiry form, checks it, and sends it by email through Resend.
// It returns { ok: true } ONLY after the email provider accepted the message.
//
// Environment variables (set in the Cloudflare Pages project, never in code):
//   RESEND_API_KEY   API key from the company's Resend account
//   CONTACT_TO       inbox that receives inquiries (comma-separate for several)
//   CONTACT_FROM     a sender on a domain verified in Resend, e.g. "Synergy Mechanics Website <website@synergymechanics.com>"
//   TURNSTILE_SECRET (optional) secret for Cloudflare Turnstile spam protection
//   DOWNLOAD_SECRET  (optional) long random text; lets a brochure request return a short-lived download link

import { makeToken } from '../../lib/token.js';

const BROCHURE_PATH = '/private-downloads/synergy-brochure.pdf';

const LIMITS = { name: 120, company: 160, email: 200, phone: 40, message: 5000, detail: 160 };
// Optional drawing or specification sent with the enquiry (forwarded as an email attachment)
const MAX_ATTACHMENT = 10 * 1024 * 1024;
const ATTACH_EXT = /\.(png|jpe?g|webp)$/i;
const INTERESTS = {
  'synsil-silicone-tubing': 'SynSil silicone tubing',
  'synsil-hoses': 'SynSil silicone hoses',
  'gaskets-fittings': 'Gaskets and fittings',
  'custom-assemblies': 'Custom assemblies and molded products',
  'hose-assemblies': 'Hose assemblies',
  'sanisure-tubing': 'SaniSure tubing',
  'sanisure-mixed4sure': 'SaniSure Mixed4Sure',
  'sanisure-one2fill': 'SaniSure One2Fill',
  'sanisure-one2sample': 'SaniSure One2Sample',
  'sanisure-fill4sure': 'SaniSure Fill4Sure',
  'sanisure-rc40': 'SaniSure RC-40',
  'sanisure-systems': 'SaniSure single-use systems',
  'arai-pumps': 'ARAI pumps',
  'arai-molten-sulphur': 'ARAI molten sulphur pumps',
  'arai-molten-salt': 'ARAI molten salt circulation pumps',
  'arai-coke-slurry': 'ARAI coke slurry, maze sump and sparger pumps',
  'arai-cryogenic': 'ARAI cryogenic service pumps',
  'arai-high-temperature': 'ARAI high-temperature pumps',
  'arai-rotary-gear': 'ARAI rotary gear pumps',
  // older names, so enquiry lists saved before the December 2026 restructure still arrive with a label
  'pharma-grade-tubing': 'SaniSure tubing',
  mixing: 'SaniSure Mixed4Sure',
  custom: 'Custom order',
  brochure: 'Brochure request',
  other: 'Something else'
};
const PRODUCT_SLUGS = ['synsil-silicone-tubing', 'synsil-hoses', 'gaskets-fittings', 'custom-assemblies', 'hose-assemblies', 'sanisure-tubing', 'sanisure-mixed4sure', 'sanisure-one2fill', 'sanisure-one2sample', 'sanisure-fill4sure', 'sanisure-rc40', 'pharma-grade-tubing', 'mixing', 'arai-molten-sulphur', 'arai-molten-salt', 'arai-coke-slurry', 'arai-cryogenic', 'arai-high-temperature', 'arai-rotary-gear'];

const clean = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').slice(0, max).trim();
const oneLine = (v, max) => clean(v, max).replace(/[\r\n\t]+/g, ' ');
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && !/[\r\n,;<>]/.test(v);

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

function page(status, title, text) {
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return new Response(
    `<!doctype html><html lang="en-IN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><body style="font:18px/1.6 Georgia,serif;max-width:34rem;margin:4rem auto;padding:0 1rem"><h1 style="font:700 1.8rem system-ui">${esc(title)}</h1><p>${esc(text)}</p><p><a href="/contact/">Back to the contact page</a></p></body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  );
}

export async function onRequestPost({ request, env }) {
  const wantsJson = (request.headers.get('Accept') || '').includes('application/json');
  const reply = (status, ok, message, extra) =>
    wantsJson
      ? json(status, ok ? { ok: true, ...(extra || {}) } : { ok: false, error: message })
      : page(status, ok ? 'Enquiry sent' : 'Enquiry not sent', ok ? 'Thank you. We received your message.' : message);

  // Only accept posts from this site
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return reply(403, false, 'This request was not accepted.');

  let input;
  try {
    const type = request.headers.get('Content-Type') || '';
    input = type.includes('application/json') ? await request.json() : Object.fromEntries(await request.formData());
  } catch {
    return reply(400, false, 'We could not read the form. Please try again.');
  }

  const data = {
    name: oneLine(input.name, LIMITS.name),
    company: oneLine(input.company, LIMITS.company),
    email: oneLine(input.email, LIMITS.email),
    phone: oneLine(input.phone, LIMITS.phone),
    interest: INTERESTS[input.interest] ? input.interest : '',
    message: clean(input.message, LIMITS.message),
    products: [...new Set(Array.isArray(input.products) ? input.products.map(String) : [])].filter((s) => PRODUCT_SLUGS.includes(s)).slice(0, 12),
    application: oneLine(input.application, LIMITS.detail),
    fluid: oneLine(input.fluid, LIMITS.detail),
    quantity: oneLine(input.quantity, LIMITS.detail)
  };

  let attachment = null;
  const att = input.attachment;
  if (att && typeof att === 'object' && att.data) {
    const filename = oneLine(att.name, 120).replace(/[^\w.\- ()]+/g, '_') || 'attachment';
    const content = String(att.data).replace(/\s+/g, '');
    const bytes = Math.floor(content.length * 3 / 4);
    if (!ATTACH_EXT.test(filename)) return reply(400, false, 'Attach an image: JPG, PNG or WebP.');
    if (!/^[A-Za-z0-9+/]+=*$/.test(content) || bytes > MAX_ATTACHMENT) return reply(400, false, 'The attached image is larger than 10 MB or could not be read.');
    attachment = { filename, content };
  }
  const brochure = input.brochure === true || input.brochure === 'true' || data.interest === 'brochure';
  if (brochure) data.interest = 'brochure';

  if (!data.name) return reply(400, false, 'Enter your name.');
  if (!emailOk(data.email)) return reply(400, false, 'Enter a valid email address.');
  if (!brochure && data.message.length < 10) return reply(400, false, 'Tell us a little about what you need.');

  // Bots fill the hidden field or submit instantly. People never do either, so nothing is lost here.
  const hp = String(input.hp ?? input.hp_field ?? '');
  const elapsed = Number(input.elapsed);
  if (hp || (Number.isFinite(elapsed) && elapsed < 1500)) return reply(200, true);

  if (env.TURNSTILE_SECRET) {
    const token = String(input.turnstile ?? input['cf-turnstile-response'] ?? '');
    if (!token) return reply(400, false, 'Please complete the spam check and send again.');
    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
    const ip = request.headers.get('CF-Connecting-IP');
    if (ip) body.set('remoteip', ip);
    try {
      const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
      const result = await check.json();
      if (!result.success) return reply(400, false, 'The spam check did not pass. Please try again.');
    } catch {
      return reply(502, false, 'The spam check could not be completed. Please try again.');
    }
  }

  /* every enquiry goes to office@synergymechanics.com unless CONTACT_TO is set */
  const CONTACT_TO = env.CONTACT_TO || 'office@synergymechanics.com';
  const CONTACT_FROM = env.CONTACT_FROM || 'SYNERGY Mechanics Website <website@synergymechanics.com>';
  if (!env.RESEND_API_KEY) {
    console.error('contact: missing RESEND_API_KEY');
    return reply(503, false, 'Enquiries cannot be sent from the website right now.');
  }

  // The brochure link is only handed out when it is configured and the file really exists.
  let downloadPath = '';
  if (brochure && env.DOWNLOAD_SECRET && env.ASSETS) {
    try {
      const head = await env.ASSETS.fetch(new Request(new URL(BROCHURE_PATH, request.url), { method: 'HEAD' }));
      const type = head.headers.get('Content-Type') || '';
      if (head.ok && !type.includes('text/html')) downloadPath = BROCHURE_PATH;
    } catch { /* treated as not available */ }
  }

  const interestLabel = data.interest ? INTERESTS[data.interest] : 'Not specified';
  const productLines = data.products.length ? ['', 'Products in this enquiry:', ...data.products.map((s) => `- ${INTERESTS[s]}`)] : [];
  const lines = [
    `Name: ${data.name}`,
    `Company: ${data.company || '-'}`,
    `Email: ${data.email}`,
    `Phone: ${data.phone || '-'}`,
    `Interested in: ${interestLabel}`,
    ...(data.application ? [`Application: ${data.application}`] : []),
    ...(data.fluid ? [`Fluid or material: ${data.fluid}`] : []),
    ...(data.quantity ? [`Quantity: ${data.quantity}`] : []),
    ...(attachment ? [`Attachment: ${attachment.filename}`] : []),
    ...productLines,
    '',
    brochure ? (downloadPath ? 'Brochure: download link shown to the visitor.' : 'Brochure: NOT available on the website yet. Please send it to this person by email.') : '',
    data.message
  ].filter((l, i, a) => !(l === '' && a[i - 1] === ''));

  let res;
  try {
    res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: CONTACT_FROM,
        to: CONTACT_TO.split(',').map((s) => s.trim()).filter(Boolean),
        reply_to: data.email,
        subject: `${brochure ? 'Brochure request' : data.products.length > 1 ? `Website enquiry: ${data.products.length} products` : `Website enquiry: ${interestLabel}`} (${data.name})`.slice(0, 200),
        text: lines.join('\n'),
        ...(attachment ? { attachments: [attachment] } : {})
      })
    });
  } catch (err) {
    console.error('contact: provider unreachable', err);
    return reply(502, false, 'The message could not be delivered.');
  }

  if (!res.ok) {
    console.error('contact: provider rejected the message', res.status, await res.text().catch(() => ''));
    return reply(502, false, 'The message could not be delivered.');
  }
  if (brochure) {
    const t = downloadPath ? await makeToken(env.DOWNLOAD_SECRET, downloadPath) : '';
    return reply(200, true, '', { brochure: downloadPath ? 'ready' : 'queued', downloadUrl: downloadPath ? `${downloadPath}?t=${t}` : '' });
  }
  return reply(200, true);
}

export async function onRequest({ request }) {
  // Anything other than POST (the POST handler above takes precedence)
  return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
}
