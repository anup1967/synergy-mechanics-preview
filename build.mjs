#!/usr/bin/env node
// Static site build. No dependencies. Node 18+.
//   node build.mjs             production build  -> dist/
//   node build.mjs --preview   preview build     -> dist-preview/  (shows items pending company confirmation)
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { icons, heroPumpArt } from './src/art.mjs';
import { logoSvg } from './src/logo.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PREVIEW = process.argv.includes('--preview');
const OUT = join(ROOT, PREVIEW ? 'dist-preview' : 'dist');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

const site = read('content/site.json');
const home = read('content/home.json');
const guide = read('content/guide.json');
const media = read('content/media.json');
const pages = read('content/pages.json');
const products = readdirSync(join(ROOT, 'content/products'))
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => read(`content/products/${f}`));

const brandData = read('content/brands.json');
const sections = brandData.sections;
const sani = read('content/sanisure.json');
const arai = read('content/arai.json');
const roshni = read('content/roshni.json');
const roshniOn = roshni.items.filter((i) => i.enabled);
const roshniItem = (id) => roshniOn.find((i) => i.id === id);
import { createHash } from 'node:crypto';
const assetVer = createHash('md5').update(readFileSync(join(ROOT, 'src/main.css'))).update(readFileSync(join(ROOT, 'src/main.js'))).update(readFileSync(join(ROOT, 'src/flag.js'))).digest('hex').slice(0, 8);
const faq = read('content/faq.json');
const dl = read('content/downloads.json');
const brochureReady = existsSync(join(ROOT, 'public/private-downloads/synergy-brochure.pdf'));
const year = new Date().getFullYear();
const today = new Date().toISOString().slice(0, 10);

/* ---------- helpers ---------- */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const extLink = (w, cls = '') => `<a class="ext-link ${cls}" href="${esc(w.url)}" target="_blank" rel="noopener noreferrer">${esc(w.label)} <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></a>`;
const paras = (arr) => arr.map((p) => `<p>${esc(p)}</p>`).join('\n');
const isPending = (i) => typeof i === 'object' && i && i.pending;
const textOf = (i) => (typeof i === 'string' ? i : i.text);

/** Render list items. Pending claims are left out of the production build and marked in the preview build. */
function items(list, cls = '') {
  const out = [];
  for (const i of list || []) {
    if (isPending(i)) {
      if (PREVIEW) out.push(`<li class="pending">${esc(textOf(i))}<span class="pending-note">Pending confirmation: ${esc(i.pending)}</span></li>`);
    } else {
      out.push(`<li>${esc(textOf(i))}</li>`);
    }
  }
  return out.length ? `<ul class="plain-list ${cls}">${out.join('')}</ul>` : '';
}

/** Preview only: a block listing pending items that are not inside a list. */
function pendingBlock(list) {
  if (!PREVIEW) return '';
  const ps = (list || []).filter(isPending);
  if (!ps.length) return '';
  return `<section class="wrap section"><h2>Awaiting confirmation (not published)</h2><ul class="plain-list one">${ps
    .map((i) => `<li class="pending">${esc(textOf(i))}<span class="pending-note">Pending confirmation: ${esc(i.pending)}</span></li>`)
    .join('')}</ul></section>`;
}

const clean = (arr) => (arr || []).filter((i) => !isPending(i)).map(textOf);
const pendingIn = (sections) => sections.flatMap((s) => (s.items || []).filter(isPending));

const url = (path) => `${site.domain}${path}`;
const phonesText = site.contact.phones.map((p) => p.name ? `${p.label} (${p.name})` : p.label).join(' or ');
/* A phone link with the person's name in front: "Joachim Fernandez: +91 …" */
const liIcon = '<svg class="li-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.07 2.07 0 1 1 0-4.13 2.07 2.07 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>';
const liLink = (label = 'LinkedIn') => `<a class="li-link" href="${site.social.linkedin}" target="_blank" rel="noopener noreferrer">${liIcon}<span>${label}</span><span class="sr-only"> (opens in a new tab)</span></a>`;
const phoneLink = (p) => `${p.name ? `<span class="ph-name">${esc(p.name)}</span> ` : ''}<a href="tel:${p.tel}">${esc(p.label)}</a>`;
const fallbackText = `email ${site.contact.email} or call ${phonesText}.`;

/* ---------- layout ---------- */
function layout({ path, title, description, body, noindex = false, ogTitle, extraHead = '', current = '' }) {
  const fullTitle = path === '/' ? `${site.name} | ${site.tagline}` : `${title} | ${site.name}`;
  const robots = PREVIEW || noindex ? '<meta name="robots" content="noindex,nofollow">' : '';
  // Solutions mega-menu: sections (left) · products of the active section (middle) · preview (right)
  const mmItem = (c) => `<li><a class="mm-item" href="${c.url}" data-pv-img="${ver(c.image.replace(/\.webp$/, '-480.webp'))}" data-pv-line="${esc(c.lead)}"><b>${esc(c.menu)}</b></a></li>`;
  const mmPanel = (sec, i) => {
    const its = sectionItems(sec);
    return `<div class="mm-panel${i === 0 ? ' is-active' : ''}" id="mm-p-${sec.id}" data-panel="${sec.id}" role="region" aria-label="${esc(sec.name)}"${i === 0 ? '' : ' hidden'}>
          <p class="mm-title">Section ${sec.letter} · ${esc(sec.name)}</p>
          ${its.length ? `<ul class="mm-items">${its.map(mmItem).join('')}</ul>` : `<p class="mm-only">${esc(sec.short || `${sec.name}: ask us about models, sizes and availability.`)}</p>`}
          <div class="mm-foot"><a class="mm-all" href="/solutions/#${sec.id}">Open Section ${sec.letter} <span aria-hidden="true">→</span></a>${sec.website ? extLink(sec.website, 'mm-ext') : ''}</div>
        </div>`;
  };
  const menu = `<div class="mm" id="mm-solutions" data-mm>
        <div class="mm-inner">
          <ul class="mm-secs">${sections.map((sec, i) => `<li><a class="mm-sec${i === 0 ? ' is-active' : ''}" href="/solutions/#${sec.id}" data-sec="${sec.id}" aria-controls="mm-p-${sec.id}"${i === 0 ? ' aria-current="true"' : ''}><span class="mm-letter">Section ${sec.letter}</span><b>${esc(sec.name)}</b><small>${esc(sec.kicker || '')}</small></a><button class="mm-acc" type="button" aria-expanded="false" aria-controls="mm-p-${sec.id}" aria-label="Show ${esc(sec.name)} products"><span aria-hidden="true"></span></button></li>`).join('')}<li class="mm-allsol"><a href="/solutions/">All solutions <span aria-hidden="true">→</span></a></li></ul>
          <div class="mm-panels">${sections.map(mmPanel).join('')}</div>
          <div class="mm-preview" aria-hidden="true"><div class="mm-pv-frame pframe"><img alt="" src="${ver(synsilItems[0].image.replace(/\.webp$/, '-480.webp'))}" width="480" height="360" decoding="async"></div><p class="mm-pv-title">${esc(synsilItems[0].menu)}</p><p class="mm-pv-line">${esc(synsilItems[0].lead)}</p></div>
        </div>
      </div>`;
  const nav = site.nav
    .map((n) => n.href === '/solutions/'
      ? `<li class="has-sub" data-has-sub><a href="${n.href}"${current === n.href ? ' aria-current="page"' : ''}>${esc(n.label)}</a><button class="sub-toggle" type="button" aria-expanded="false" aria-controls="mm-solutions" aria-label="Show ${esc(n.label)} menu"><span aria-hidden="true"></span></button>${menu}</li>`
      : `<li><a href="${n.href}"${current === n.href ? ' aria-current="page"' : ''}>${esc(n.label)}</a></li>`)
    .join('');
  const solLinks = products.map((p) => `<li><a href="/solutions/${p.slug}/">${esc(p.title)}</a></li>`).join('') + `<li><a href="/solutions/sanisure-usa/">SaniSure single-use technologies</a></li><li><a href="/solutions/arai-pumps/">ARAI pumps</a></li>`;
  const turnstile = site.turnstileSiteKey && path === '/contact/' ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : '';

  return `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
${robots}
<link rel="canonical" href="${url(path)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(ogTitle || fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url(path)}">
<meta property="og:image" content="${url(ogFor(path))}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(ogTitle || fullTitle)}">
<meta property="og:locale" content="en_IN">
<meta name="twitter:title" content="${esc(ogTitle || fullTitle)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${url(ogFor(path))}">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0e2740">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon-96.png" sizes="96x96" type="image/png">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/Inter-Medium.woff" as="font" type="font/woff" crossorigin>
<link rel="preload" href="/fonts/Lora-Variable.woff" as="font" type="font/woff" crossorigin>
<script src="/js/flag.js?v=${assetVer}"></script>
<script type="speculationrules">{"prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":["/private-downloads/*","/api/*"]}},{"not":{"selector_matches":"[download], [target=_blank]"}}]},"eagerness":"moderate"}]}</script>
<link rel="stylesheet" href="/css/main.css?v=${assetVer}">
${path === '/' ? '<link rel="preload" href="/media/facility-p-poster.jpg" as="image" media="(max-width: 760px) and (orientation: portrait)" fetchpriority="high"><link rel="preload" href="/media/facility-poster.jpg" as="image" media="not all and (max-width: 760px) and (orientation: portrait)" fetchpriority="high">' : ''}
<meta name="sm-products" content="${esc(JSON.stringify(enqTitles))}">
${extraHead}
</head>
<body>
<a class="skip-link" href="#main">Skip to main content</a>
${PREVIEW ? '<div class="preview-bar">Preview build. Dashed items are waiting for company confirmation and are not in the public site.</div>' : ''}
<header class="site-header">
  <div class="wrap header-row">
    <a class="brand" href="/" aria-label="Synergy Mechanics home">${logoSvg()}</a>
    <div class="hsearch" data-search>
      <a class="hsearch-toggle hsearch-bar" href="/search/" aria-label="Search the site" aria-expanded="false" aria-controls="hsearch-panel" data-search-toggle><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg><span class="hsb-text hsb-long" aria-hidden="true">Search products</span><span class="hsb-text hsb-short" aria-hidden="true">Search</span></a>
      <form class="hsearch-panel" id="hsearch-panel" role="search" action="/search/" method="get" hidden>
        <label class="sr-only" for="hsearch-q">Search products and pages</label>
        <input id="hsearch-q" name="q" type="search" placeholder="Search products and pages" autocomplete="off" data-search-q>
        <button class="btn btn-small" type="submit">Search</button>
        <p class="sr-only" aria-live="polite" data-search-status></p>
        <ul class="hsearch-results" data-search-results></ul>
      </form>
    </div>
    <button class="nav-toggle" type="button" data-nav-toggle aria-expanded="false" aria-controls="site-nav">Menu</button>
    <nav class="nav" id="site-nav" aria-label="Main">
      <ul class="nav-list">${nav}</ul>
      <a class="btn btn-small" href="/contact/"${current === '/contact/' ? ' aria-current="page"' : ''}>${esc(site.ctaLabel)}</a>
    </nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <a class="footer-logo" href="/" aria-label="Synergy Mechanics home">${logoSvg('logo-svg footer-logo-svg', 'lgf')}</a>
        <p class="footer-slogan">${esc(site.slogan)}</p>
        <p>${esc(site.tagline)}. India partner for SaniSure USA.</p>
        <p class="footer-cert"><a href="/quality-support/#certifications">ISO 9001:2015 certified · GMP compliant</a></p>
      </div>
      <div>
        <h2>Solutions</h2>
        <ul>${solLinks}</ul>
      </div>
      <div>
        <h2>Company</h2>
        <ul>
          <li><a href="/about/">About</a></li>
          <li><a href="/quality-support/">Quality and support</a></li>
          <li><a href="/resources/">Resources</a></li>
          <li><a href="/roshini-foundation/">Roshini Foundation</a></li>
          <li><a href="/contact/">Contact</a></li>
          <li>${extLink({ url: sani.website.url, label: 'SaniSure website' })}</li>
        </ul>
      </div>
      <div>
        <h2>Get in touch</h2>
        <address>
          <span class="f-addr-k">Registered office</span><br>${site.contact.head.lines.map(esc).join('<br>')}
        </address>
        <address class="f-addr2">
          <span class="f-addr-k">Factory</span><br>${site.contact.factory.lines.map(esc).join('<br>')}
        </address>
        <ul style="margin-top:.75rem">
          ${site.contact.phones.map((p) => `<li>${phoneLink(p)}</li>`).join('')}
          <li><a href="mailto:${site.contact.email}">${esc(site.contact.email).replace("@", "@<wbr>")}</a></li>
          <li>${liLink('Follow us on LinkedIn')}</li>
        </ul>
      </div>
    </div>
    <div class="footer-base">
      <span>&copy; ${year} ${esc(site.legalName.text)}. All rights reserved.<span class="f-ids"> CIN: ${esc(site.cin)} · GSTIN: ${esc(site.gstin)}</span></span>
      <ul>
        <li><a href="/privacy/">Privacy policy</a></li>
        <li><a href="/terms/">Terms and conditions</a></li>
        <li><button type="button" class="motion-toggle" data-motion-toggle aria-pressed="false">Pause animation</button></li>
      </ul>
    </div>
  </div>
</footer>
${path === '/contact/' ? '' : `<div class="mbar" role="region" aria-label="Quick contact"><a class="mbar-call" href="tel:${site.contact.phones[0].tel}">Call</a><a class="mbar-mail" href="mailto:${site.contact.email}">Email</a><a class="mbar-enq" href="/contact/">${esc(site.ctaLabel)}</a></div>`}
${turnstile}
<script src="/js/main.js?v=${assetVer}" defer></script>
</body>
</html>
`;
}

const cta = (c, href = '/contact/', bg = '') => `
<section class="cta section">
  ${bgVideo(bg || 'coil', 'bg-cta')}
  <div class="wrap">
    <h2>${esc(c.heading)}</h2>
    <p>${esc(c.text)}</p>
    <div class="actions"><a class="btn" href="${href}">${esc(c.button)}</a></div>
  </div>
</section>`;

const figure = (svg, caption) => `
<figure class="panel">
  ${svg}
  <figcaption>${esc(caption)}</figcaption>
</figure>`;


// Share card per page: /og/<slug>.jpg when one was rendered (scripts/make-og.py), else the home card
const ogFor = (path) => {
  const seg = path.split('/').filter(Boolean);
  const key = seg.length ? seg[seg.length - 1] : 'home';
  return existsSync(join(ROOT, 'public/og', `${key}.jpg`)) ? `/og/${key}.jpg` : '/og/home.jpg';
};
// Responsive images: when a smaller variant (-480 or -800) exists next to an image, offer both
const diskPath = (src) => (src.startsWith('/images/roshni/') ? join(ROOT, 'media-private/roshni', src.slice('/images/roshni/'.length)) : join(ROOT, 'public', src));
const webpWidth = (src) => {
  try {
    const b = readFileSync(diskPath(src)); const t = b.toString('ascii', 12, 16);
    if (t === 'VP8X') return 1 + b.readUIntLE(24, 3);
    if (t === 'VP8 ') return b.readUInt16LE(26) & 0x3fff;
    if (t === 'VP8L') return 1 + (b.readUInt32LE(21) & 0x3fff);
  } catch (e) { /* not a webp on disk */ }
  return 1200;
};
// Content hash in the URL, so a replaced picture is never served from a stale browser cache
const verCache = new Map();
const ver = (src) => {
  if (!src || !src.startsWith('/images/')) return src;
  if (!verCache.has(src)) {
    let h = '';
    try { h = createHash('md5').update(readFileSync(diskPath(src))).digest('hex').slice(0, 8); } catch (e) { /* missing file */ }
    verCache.set(src, h ? `${src}?v=${h}` : src);
  }
  return verCache.get(src);
};
const imgAttrs = (src, sizes) => {
  const m = /^(.*)\.webp$/.exec(src || '');
  if (m) {
    for (const w of [480, 800]) {
      const small = `${m[1]}-${w}.webp`;
      if (existsSync(diskPath(small))) {
        const full = webpWidth(src);
        return `src="${esc(ver(src))}" srcset="${esc(ver(small))} ${w}w, ${esc(ver(src))} ${full}w" sizes="${sizes}"`;
      }
    }
  }
  return `src="${esc(ver(src))}"`;
};
const productPhoto = (p) => `
<figure class="pframe pframe-hero"><img ${imgAttrs(p.card, '(max-width: 1000px) 92vw, 560px')} alt="${esc(p.title)}" loading="eager" decoding="async" fetchpriority="high"><figcaption class="sr-only">Photograph of ${esc(p.title)}</figcaption></figure>`;
const mv = (f) => { const fp = join(ROOT, 'public/media', f); if (!existsSync(fp)) return `/media/${f}`; return `/media/${f}?v=${createHash('md5').update(readFileSync(fp)).digest('hex').slice(0, 8)}`; };
const bgVideo = (name, cls = '') => `<div class="bg-video ${cls}" aria-hidden="true" style="--poster:url(${mv(name + '-poster.jpg')});--poster-p:url(${mv(name + '-p-poster.jpg')})"><video muted loop playsinline preload="none" tabindex="-1" disablepictureinpicture disableremoteplayback data-bg-video data-src="${mv(name + '.mp4')}" data-src-sm="${mv(name + '-sm.mp4')}" data-src-p="${mv(name + '-p.mp4')}" data-src-lite="${mv(name + '-lite.mp4')}" data-src-lite-l="${mv(name + '-lite-l.mp4')}"></video></div>`;
const bgPhoto = (key, cls = '') => `<div class="bg-photo ${cls}" aria-hidden="true"><img ${imgAttrs(media.backgrounds[key], '100vw')} alt="" loading="lazy" decoding="async"></div>`;
const photoBand = (key, kicker, text) => `<section class="photo-band" aria-label="${esc(kicker)}">${bgPhoto(key)}<div class="wrap"><p class="kicker">${esc(kicker)}</p><p class="pb-text">${esc(text)}</p></div></section>`;

/* ---------- catalogue: SynSil product pages (Section A) and SaniSure items (Section B) ---------- */
const bySlug = Object.fromEntries(products.map((p) => [p.slug, p]));
const synsilSec = sections.find((x) => x.slug === 'synsil');
const synsilItems = synsilSec.products.map((slug) => bySlug[slug]).map((p) => ({
  enq: p.slug, url: `/solutions/${p.slug}/`, title: p.title, menu: p.menuLabel, lead: p.lead, image: p.card, concept: false,
  brand: 'SynSil', range: 'synsil', kw: [p.title, p.lead, ...clean(p.materials), ...clean(p.options), ...clean(p.applications)].join(' ')
}));
const saniItems = sani.items.map((i) => ({
  enq: i.enq, id: i.id, url: `/solutions/sanisure-usa/#${i.id}`, title: i.full || i.name, menu: i.name, lead: i.tagline, image: i.card, concept: !!i.concept,
  brand: 'SaniSure', range: 'sanisure', kw: [i.name, i.full || '', i.tagline, i.text, ...(i.spec ? i.spec.list : [])].join(' ')
}));
const araiItems = arai.items.map((i) => ({
  enq: `arai-${i.id}`, id: i.id, url: `/solutions/arai-pumps/#${i.id}`, title: `ARAI ${i.name.charAt(0).toLowerCase()}${i.name.slice(1)}`, menu: i.name, lead: i.tagline, image: i.card, concept: false,
  brand: 'ARAI', range: 'arai', kw: [i.name, i.tagline, 'pump pumps api 610 arai', arai.short].join(' ')
}));
const catalog = [...synsilItems, ...saniItems, ...araiItems];
const sectionItems = (sec) => (sec.slug === 'synsil' ? synsilItems : sec.slug === 'sanisure-usa' ? saniItems : sec.slug === 'arai-pumps' ? araiItems : []);

function pathDiagram() {
  const steps = home.path.steps;
  const nodes = steps.map((st, i) => `<li class="fp-step" data-art="${st.art}"><a class="fp-link" href="${st.href}" data-fp-i="${i}"><span class="fp-node"><span class="fp-ring" aria-hidden="true"></span><span class="fp-ring fp-ring-2" aria-hidden="true"></span>${icons[st.art] || ''}</span><span class="fp-label"><span class="fp-num" aria-hidden="true">0${i + 1}</span>${esc(st.label)}</span></a></li>`).join('');
  const items = steps.map((st, i) => {
    return `<div class="fp-item${i === 0 ? ' is-on' : ''}" data-fp-item="${i}" id="fp-item-${i}"${i === 0 ? '' : ' aria-hidden="true"'}>
      <figure class="fp-fig fp-photo"><img ${imgAttrs(st.image, '(max-width: 720px) 80vw, 272px')} alt="" loading="lazy" decoding="async"></figure>
      <div class="fp-body"><p class="fp-kick"><span class="fp-kick-n">0${i + 1}</span>${esc(st.label)}</p><h3>${esc(st.title)}</h3>${st.title.includes(st.brand.replace(/[™®]/g, '')) ? '' : `<p class="fp-brand">${esc(st.brand)}</p>`}<p class="fp-text">${esc(st.text)}</p><a class="btn fp-cta" href="${st.href}"${i === 0 ? '' : ' tabindex="-1"'}>${esc(st.cta)}<span class="sr-only">: ${esc(st.title)}</span> <span aria-hidden="true">→</span></a></div>
      <div class="fp-side">
        <p class="fp-count">Step <b>0${i + 1}</b> of 0${steps.length}</p>
        <div class="fp-dots" aria-hidden="true">${steps.map((_, k) => `<span${k === i ? ' class="on"' : ''}></span>`).join('')}</div>
        <div class="fp-nav">
          <button type="button" class="fp-prev" data-fp-go="${i - 1}"${i === 0 ? ' disabled' : ''}${i === 0 ? '' : ` aria-label="Previous step: ${esc(steps[i - 1].label)}"`}${i === 0 ? '' : ' tabindex="-1"'}><span aria-hidden="true">←</span></button>
          <button type="button" class="fp-next" data-fp-go="${(i + 1) % steps.length}"${i === 0 ? '' : ' tabindex="-1"'}>${i + 1 < steps.length ? `<span class="fp-next-k">Next</span> ${esc(steps[i + 1].label)}` : '<span class="fp-next-k">Back to</span> the start'} <span aria-hidden="true">→</span></button>
        </div>
      </div>
    </div>`;
  }).join('');
  return `<div class="fp" data-fp>
    <div class="fp-track"><canvas class="fp-canvas" aria-hidden="true"></canvas>
      <ol class="fp-steps" aria-label="Solution families, shown in the order they appear along a typical fluid path">${nodes}</ol>
    </div>
    <div class="fp-pop" role="region" aria-label="Selected step" aria-live="polite"><span class="fp-stem" aria-hidden="true"></span><div class="fp-glass">${items}</div></div>
  </div>`;
}

function applicationRibbon(p) {
  const applications = (p.applications || []).filter((item) => !isPending(item)).slice(0, 4);
  if (!applications.length) return '';
  return `<section class="product-applications" aria-labelledby="applications-heading">
    <div class="product-applications-heading"><span>At a glance</span><h2 id="applications-heading">Listed applications</h2></div>
    <ol>${applications.map((item, index) => `<li><span class="application-index">0${index + 1}</span><span>${esc(textOf(item))}</span></li>`).join('')}</ol>
  </section>`;
}


const whyCard = (c, i) => {
  const stat = '';
  return `<li class="why-card" data-reveal style="--i:${i}"><span class="why-num" aria-hidden="true">0${i + 1}</span><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p>${stat}</li>`;
};
const whySection = () => `<section class="why section" aria-labelledby="why-h">
  <div class="wrap">
    <div class="why-head" data-reveal><p class="kicker">Why choose us</p><h2 id="why-h">${esc(home.why.heading)}</h2><p class="lead">${esc(home.why.intro)}</p></div>
    <ul class="why-grid">${home.why.cards.map(whyCard).join('')}</ul>
  </div>
</section>`;
const customSection = (compact = false) => { const c = home.custom; return `<section ${compact ? '' : 'id="custom-orders" '}class="custom ${compact ? 'custom-compact' : 'section'}" aria-labelledby="custom-h${compact ? '2' : ''}">
  ${compact ? '' : bgPhoto('hydraulic-press', 'bg-faint')}
  <div class="wrap custom-grid">
    <div data-reveal>
      <p class="kicker">${esc(c.kicker)}</p>
      <h2 id="custom-h${compact ? '2' : ''}">${esc(c.heading)}</h2>
      <p class="lead">${esc(c.text)}</p>
      <ul class="chips">${c.chips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="actions"><a class="btn" href="/solutions/custom-assemblies/">${esc(c.button)}</a></div>
      ${compact ? `<p class="custom-note">${esc(c.note)}</p>` : ''}
    </div>
    <ol class="steps" data-reveal>${c.steps.map((x, i) => `<li><span>${i + 1}</span>${esc(x)}</li>`).join('')}</ol>
  </div>
</section>`; };

const productTile = (c, i) => `<li class="ptile" data-cat="${c.range}" data-kw="${esc(c.kw.toLowerCase())}" style="--i:${i}">
    <a class="pframe" href="${c.url}" tabindex="-1" aria-hidden="true"><img ${imgAttrs(c.image, '(max-width: 600px) 92vw, (max-width: 1000px) 45vw, 320px')} alt="" loading="lazy" decoding="async"></a>
    <div class="ptile-body">
      <p class="ptile-brand">${esc(c.brand)}</p>
      <h3><a href="${c.url}">${esc(c.title)}</a></h3>
      <p>${esc(c.lead)}</p>
      <div class="ptile-actions"><a class="ptile-link" href="${c.url}">View details<span class="sr-only"> of ${esc(c.title)}</span> <span aria-hidden="true">→</span></a><a class="ptile-enq nojs-only" href="/contact/?product=${esc(c.enq)}">Enquire</a>${enqBtn(c.enq, 'ptile-enq')}</div>
    </div></li>`;
const guideCard = (c) => `<li class="gcard" data-slug="${esc(c.enq)}" hidden>
    <a class="pframe gcard-media" href="${c.url}" tabindex="-1" aria-hidden="true"><img ${imgAttrs(c.image, '(max-width: 600px) 40vw, 300px')} alt="" loading="lazy" decoding="async"></a>
    <div class="gcard-body"><p class="gcard-brand">${esc(c.brand)}</p><h5><a href="${c.url}">${esc(c.title)}</a></h5><p class="gcard-why" data-why></p><ul class="gcard-extra" data-extra></ul>
    <div class="gcard-actions"><a class="ptile-link" href="${c.url}">View details<span class="sr-only"> of ${esc(c.title)}</span> <span aria-hidden="true">→</span></a>${enqBtn(c.enq, 'ptile-enq')}</div></div></li>`;
const guideBlock = () => `<div class="guide" data-guide hidden aria-labelledby="guide-h">
    <div class="guide-head"><p class="kicker">${esc(guide.kicker)}</p><h3 id="guide-h">${esc(guide.heading)}</h3><p>${esc(guide.text)}</p></div>
    <ol class="guide-dots" aria-hidden="true">${guide.questions.map((q, i) => `<li${i === 0 ? ' class="is-on"' : ''}></li>`).join('')}</ol>
    <form class="guide-form" novalidate>${guide.questions.map((q, i) => `<fieldset class="guide-step" data-step="${i}"${i ? ' hidden' : ''}><legend tabindex="-1">${esc(q.q)}</legend><div class="guide-options">${q.options.map((o) => `<label class="guide-opt"><input type="radio" name="${esc(q.id)}" value="${esc(o.v)}"><span class="guide-opt-l">${esc(o.l)}</span>${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</label>`).join('')}</div></fieldset>`).join('')}</form>
    <div class="guide-nav"><button type="button" class="guide-link" data-guide-back hidden>← Back</button><span class="guide-count" data-guide-count>Question 1 of ${guide.questions.length}</span></div>
    <div class="guide-result" data-guide-result hidden tabindex="-1" aria-live="polite"><h4>Our suggestion</h4><ul class="gcards">${catalog.filter((c) => c.range !== 'arai').map(guideCard).join('')}</ul>
      <p class="guide-foot"><button type="button" class="guide-link" data-guide-restart>Start again</button><a class="guide-link" href="/contact/">Talk to our team</a></p></div>
    <script type="application/json" data-guide-data>${JSON.stringify({ questions: guide.questions.map((q) => q.id), weights: guide.weights, why: guide.why, extra: guide.extra || {} }).replace(/</g, '\\u003c')}</script>
  </div>`;
const synComply = (cls = '') => `<div class="syn-comply ${cls}"><span class="sc-badge"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z"/><path d="m9 12 2 2 4-4"/></svg>SynSil™ made in our ISO Class 7 cleanroom</span><p class="sc-line"><b>Compliance:</b> USP Class VI | FDA 21 CFR 177.2600 | Phthalate-free | Nitrosamine-free | BSE/TSE-free</p></div>`;
const productFinder = () => { const f = home.finder; return `<section class="finder section" id="products" aria-labelledby="finder-h">
  <div class="wrap">
    <div class="why-head" data-reveal><p class="kicker">${esc(f.kicker)}</p><h2 id="finder-h">${esc(f.heading)}</h2><p class="lead">${esc(f.text)}</p>${synComply('sc-home')}</div>
    ${guideBlock()}
    <div class="finder-tools" data-finder-tools hidden>
      <label class="sr-only" for="finder-q">Search products</label>
      <input id="finder-q" type="search" placeholder="Search: silicone, PFA, hose, gasket, filling…" autocomplete="off" data-finder-q>
      <div class="finder-chips" role="group" aria-label="Product categories">${f.cats.map(([v, l], i) => `<button type="button" class="chip${i === 0 ? ' is-on' : ''}" data-cat="${v}" aria-pressed="${i === 0}">${esc(l)}</button>`).join('')}<a class="chip chip-custom" href="/solutions/custom-assemblies/">Custom assemblies</a></div>
    </div>
    <div class="ranges" data-ptiles>
      <div class="range" data-range="synsil"><div class="range-head"><h3>SynSil™ range</h3><p>Made in our own cleanroom plant. <a href="/solutions/#section-a">Section A</a></p></div><ul class="ptiles">${synsilItems.map(productTile).join('')}</ul></div>
      <div class="range" data-range="sanisure"><div class="range-head"><h3>SaniSure® range</h3><p>Single-use technologies from SaniSure USA. <a href="/solutions/#section-b">Section B</a></p></div><ul class="ptiles">${saniItems.map(productTile).join('')}</ul></div>
    </div>
    <p class="finder-empty" data-finder-empty hidden>No match yet. <a href="/contact/?product=custom">Tell us what you need</a>. We also take custom orders.</p>
  </div>
</section>`; };
const statsBand = () => `<section class="stats" aria-label="Synergy Mechanics at a glance"><div class="wrap"><ul class="stats-grid">${home.stats.map((s) => `<li><span class="stat-num"><b data-count="${s.value}">${s.value}</b>${esc(s.suffix)}</span><span class="stat-label">${esc(s.label)}</span></li>`).join('')}</ul><p class="stats-certs"><a href="/quality-support/#certifications"><span>ISO 9001:2015 certified</span><span aria-hidden="true">·</span><span>GMP certificate of compliance</span></a></p></div></section>`;
const clientLogo = (c) => { for (const ext of ['svg', 'png', 'webp', 'jpg']) if (existsSync(join(ROOT, `public/images/clients/${c.file}.${ext}`))) return `/images/clients/${c.file}.${ext}`; return ''; };
const trustedSection = () => { const t = home.trusted; const list = t.names.map((c) => ({ name: c.name, src: clientLogo(c) }));
  return `<section class="trusted section" aria-labelledby="trusted-h"><div class="wrap"><div class="sec-head"><p class="kicker">Our customers</p><h2 id="trusted-h">${esc(t.heading)}</h2></div>
  ${(() => { const tile = (c, dup) => { const d = c.src && c.src.endsWith('.png') ? pngSize(join(ROOT, 'public', c.src)) : null; return `<li class="${c.src ? 'has-logo' : 'logo-text'}"${dup ? ' aria-hidden="true"' : ''}>${c.src ? `<img src="${ver(c.src)}" alt="${dup ? '' : esc(c.name)}"${d ? ` width="${d[0]}" height="${d[1]}" style="--lh:${Math.round(Math.min(56, Math.max(30, 44 * Math.pow(2.2 / (d[0] / d[1]), 0.4))))}px"` : ''} decoding="async">` : `<span>${esc(c.name)}</span>`}</li>`; };
    const arrow = (dir) => `<button type="button" class="ls-arrow ls-${dir} js-only" data-ls-${dir} aria-label="${dir === 'prev' ? 'Previous' : 'Next'} customer logos"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${dir === 'prev' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg></button>`;
    return `<div class="logo-slider" data-logo-slider>${arrow('prev')}<div class="logo-marquee"><ul class="logos logos-track" aria-label="Our customers">${list.map((c) => tile(c, false)).join('')}${list.map((c) => tile(c, true)).join('')}</ul></div>${arrow('next')}</div>`; })()}</div></section>`; };
function pngSize(f) { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; }
const missionVision = () => `<div class="mv"><article><h3>${esc(home.mission.title)}</h3><p>${esc(home.mission.text)}</p></article><article><h3>${esc(home.vision.title)}</h3><p>${esc(home.vision.text)}</p></article></div>`;

const enqTitles = Object.fromEntries(catalog.filter((c) => c.range !== 'arai').map((c) => [c.enq, c.title.replace(/[™®]/g, '')]));
const enqBtn = (slug, cls = '') => `<button type="button" class="enq-btn js-only ${cls}" data-enq-add="${esc(slug)}" aria-pressed="false"><span class="enq-plus" aria-hidden="true">+</span><span class="enq-label">Add to enquiry</span></button>`;
const faqSection = () => `<section class="faq section" id="faq" aria-labelledby="faq-h"><div class="wrap faq-grid">
  <div class="why-head" data-reveal><p class="kicker">FAQ</p><h2 id="faq-h">Questions, answered</h2><p class="lead">${esc(faq.intro)}</p></div>
  <div class="faq-list" data-reveal>${faq.items.map((f, i) => `<details class="faq-item"><summary><span>${esc(f.q)}</span><span class="faq-mark" aria-hidden="true"></span></summary><div class="faq-a"><p>${esc(f.a)}</p></div></details>`).join('')}</div>
</div></section>`;
const addr = (lines, locality, postal) => ({ '@type': 'PostalAddress', streetAddress: lines.slice(0, -1).join(', '), addressLocality: locality, addressRegion: 'Maharashtra', postalCode: postal, addressCountry: 'IN' });
const orgLd = () => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${site.domain}/#organization`,
      name: `${site.name}`,
      legalName: site.legalName.text,
      foundingDate: String(site.founded),
      url: site.domain,
      logo: `${site.domain}/icon-512.png`,
      image: `${site.domain}/og/home.jpg`,
      slogan: site.slogan,
      description: site.tagline,
      email: site.contact.email,
      telephone: site.contact.phones[0].tel,
      address: addr(site.contact.head.lines, 'Thane (West)', '400610'),
      location: [
        { '@type': 'Place', name: 'Head office', address: addr(site.contact.head.lines, 'Thane (West)', '400610') },
        { '@type': 'Place', name: 'Factory', address: addr(site.contact.factory.lines, 'Dombivli (East)', '421203') },
      ],
      areaServed: 'IN',
      sameAs: [site.social.linkedin],
      contactPoint: [{ '@type': 'ContactPoint', contactType: 'sales', email: site.contact.email, telephone: site.contact.phones[0].tel, areaServed: 'IN' }],
    },
    { '@type': 'WebSite', '@id': `${site.domain}/#website`, url: site.domain, name: site.name, publisher: { '@id': `${site.domain}/#organization` }, inLanguage: 'en-IN' },
  ],
});
const faqLd = () => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) })}</script>`;

/* ---------- pages ---------- */
const out = [];
const add = (path, html) => out.push({ path, html });

const incIcons = {
  heart: '<path d="M12 21s-7-4.6-9.3-9A5.3 5.3 0 0 1 12 6a5.3 5.3 0 0 1 9.3 6c-2.3 4.4-9.3 9-9.3 9z"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.2c2.6.2 4.5 2 4.5 5.3"/>',
  spark: '<path d="M12 2l2.2 6.3L21 10l-6.8 1.7L12 18l-2.2-6.3L3 10l6.8-1.7z"/>'
};
/* A captioned photograph. Use for content photos (each photo appears once on the site). */
const photoFig = (ph, cls = '', sizes = '(max-width: 760px) 92vw, 560px', eager = false) => ph ? `<figure class="pfig ${cls}"><img ${imgAttrs(ph.src, sizes)} alt="${esc(ph.alt)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">${ph.caption ? `<figcaption>${esc(ph.caption)}</figcaption>` : ''}</figure>` : '';
/* A dimmed background photograph (machines may appear only like this). */
const bgImg = (src, cls = '') => `<div class="bg-photo ${cls}" aria-hidden="true"><img ${imgAttrs(src, '100vw')} alt="" loading="lazy" decoding="async"></div>`;
/* Specification card in the style of the original site. */
const specCard = (sp) => sp ? `<article class="spec-card"><h3>${esc(sp.title)}</h3><p>${esc(sp.intro)}</p><p class="spec-h">Specifications:</p><ul>${sp.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${sp.applications ? `<p class="spec-h">Applications:</p><p>${esc(sp.applications)}</p>` : ''}</article>` : '';
const roshniSrc = (it, key = 'file') => `/images/roshni/${it[key]}`;

const homeInclusion = () => {
  const c = home.inclusion.home;
  const ph = roshniItem('home-garba') || roshniItem('roshni-03');
  return `<section class="glimpse on-dark" id="inclusion" aria-labelledby="inc-h">
  <div class="wrap glimpse-grid${ph ? ' has-photo' : ''}">
    ${ph ? `<figure class="glimpse-photo" data-reveal><img ${imgAttrs(roshniSrc(ph), '(max-width: 900px) 92vw, 600px')} alt="${esc(ph.alt)}" loading="lazy" decoding="async"></figure>` : ''}
    <div class="glimpse-copy" data-reveal>
      <p class="kicker">${esc(c.kicker)}</p>
      <h2 id="inc-h">${esc(c.heading)}</h2>
      <p class="glimpse-text">${esc(c.text)}</p>
      <div class="actions"><a class="btn" href="/roshini-foundation/">${esc(c.link)} <span aria-hidden="true">→</span></a></div>
    </div>
  </div>
</section>`;
};
const habIcons = {
  Mission: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></svg>',
  Vision: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  Values: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8-4.3-4.1 5.9-.8z"/></svg>'
};
const aboutCompact = () => { const cards = [home.mission, home.vision, { title: pages.about.values[2].heading, text: pages.about.values[2].text }];
  return `<section class="about-compact section hab" aria-labelledby="about-h"><div class="wrap">
  <div class="hab-top">
    <div class="hab-head" data-reveal><p class="kicker">About us</p><h2 id="about-h">${esc(home.about.heading)}</h2></div>
    <div class="hab-intro" data-reveal><p>${esc(home.about.text)}</p>
      <ul class="hab-facts"><li><b>${esc(String(site.founded))}</b><span>Founded</span></li><li><b>ISO 9001:2015</b><span>Certified</span></li><li><b>GMP</b><span>Certificate of compliance</span></li><li><b>ISO Class 7</b><span>Cleanroom</span></li></ul>
      <a class="btn btn-ghost" href="/about/">${esc(home.about.link)} <span aria-hidden="true">→</span></a></div>
  </div>
  <ul class="hab-cards">${cards.map((c, i) => `<li data-reveal style="--i:${i}"><span class="hab-ico" aria-hidden="true">${habIcons[c.title] || ''}</span><span class="hab-n" aria-hidden="true">0${i + 1}</span><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></li>`).join('')}</ul>
</div></section>`; };

// Home
add('/', layout({
  path: '/',
  title: home.title,
  description: home.metaDescription,
  current: '/',
  extraHead: `<script type="application/ld+json">${JSON.stringify(orgLd())}</script>${faqLd()}`,
  body: `
<div class="dark-stage">
<section class="hero">
  ${bgVideo('facility', 'bg-hero')}
  <div class="wrap hero-grid hero-solo">
    <div class="hero-copy">
      <p class="hero-slogan">${esc(site.slogan)}</p>
      <h1>${home.hero.heading.split(' ').map((w) => /^BioPharma/.test(w) ? `<span class="hw-em">${esc(w)}</span>` : esc(w)).join(' ')}</h1>
      <p class="lead">${esc(home.hero.lead)}</p>
      <div class="actions">
        <a class="btn" href="/contact/">${esc(home.hero.primary)}</a>
        <a class="btn btn-ghost" href="#products">Find your product</a>
      </div>
      <ul class="quick" aria-label="Quick links"><li><a href="#products" data-quick="synsil">SynSil™ range</a></li><li><a href="#products" data-quick="sanisure">SaniSure® range</a></li><li><a class="quick-custom" href="/solutions/custom-assemblies/">Custom assemblies</a></li></ul>
    </div>
  </div>
</section>
${statsBand()}
</div>
${trustedSection()}
${productFinder()}
<section class="on-dark path-section section">
  ${bgVideo('fluid', 'bg-path')}
  <div class="wrap">
    <div class="path-head">
      <h2>${esc(home.path.heading)}</h2>
      <p class="lead">${esc(home.path.intro)}</p>
    </div>
    ${pathDiagram()}
  </div>
</section>
${customSection()}
${whySection()}
${aboutCompact()}
${faqSection()}
${homeInclusion()}
<section class="cta section">${bgVideo('coil', 'bg-cta')}<div class="wrap cta-row"><div><h2>${esc(home.cta.heading)}</h2><p>${esc(home.cta.text)}</p></div><div class="actions"><a class="btn" href="/contact/">${esc(home.cta.button)}</a></div></div></section>`
}));

// Solutions: Sections A, B and C
const sol = pages.solutions;
const secCard = (c) => `<li class="sec-item"><a class="pframe" href="${c.url}" tabindex="-1" aria-hidden="true"><img ${imgAttrs(c.image, '(max-width: 600px) 92vw, (max-width: 1000px) 45vw, 280px')} alt="" loading="lazy" decoding="async"></a><div class="sec-item-body"><h3 class="card-title"><a href="${c.url}">${esc(c.menu)}</a></h3><p>${esc(c.lead)}</p></div></li>`;
const synsilSpecs = synsilSec.products.map((slug) => bySlug[slug].spec).filter(Boolean);
const saniTubing = sani.items.find((i) => i.spec);
const pumpPanel = (pp) => `<aside class="pump-panel" aria-labelledby="pump-h">
      <div class="pump-art">${heroPumpArt()}</div>
      <div class="pump-copy"><p class="kicker">SynSil™ tubing</p><h3 id="pump-h">${esc(pp.heading)}</h3><p>${esc(pp.text)}</p><a class="text-link" href="${pp.link}">SynSil™ silicone tubing <span aria-hidden="true">→</span></a></div>
    </aside>`;
// ===== Solutions page: editorial hero, three division chapters, interactive tubing and flow-path views,
// custom-spec builder and enquiry form. All content comes from the existing content files.
const s2Ct = pages.contact;
const s2Interest = (sel = '') => s2Ct.interestOptions.map((o) => `<option value="${o.value}"${o.value === sel ? ' selected' : ''}>${esc(o.label)}</option>`).join('');
const s2Map = (lines) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lines.join(', '))}`;
const s2Docs = (p) => clean(p.documentation).filter((t) => !/^Ask us/.test(t));
const s2Img = (src, alt, sizes, cls = '', eager = false) => `<img class="${cls}" ${imgAttrs(src, sizes)} alt="${esc(alt)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`;
const s2Actions = (url, enq, label) => `<div class="s2-actions"><a class="s2-link" href="${url}">View ${esc(label)} <span aria-hidden="true">→</span></a><a class="s2-enq nojs-only" href="/contact/?product=${esc(enq)}">Enquire</a>${enqBtn(enq, 's2-enq')}</div>`;

/* The enquiry form used on the Solutions page and the Contact page. One per page (id="inquiry-form"). */
const enquiryForm = (opts = {}) => `
      <div id="form-ok" class="status status-ok" role="status" tabindex="-1" hidden>
        <h2>Enquiry sent</h2>
        <p>Thank you. Your message has been delivered to our team, and we will reply to the email address you gave.</p>
      </div>
      <div id="form-error" class="status status-error" role="alert" tabindex="-1" hidden>
        <h2>Enquiry not sent</h2>
        <p></p>
      </div>
      <form id="inquiry-form" class="form${opts.cls ? ' ' + opts.cls : ''}" method="post" action="${site.formEndpoint}" enctype="multipart/form-data" novalidate data-fallback="${esc(fallbackText)}">
        <div class="form-row">
          <div class="field"><label for="f-name">Full name <span class="hint">(required)</span></label><input id="f-name" name="name" type="text" autocomplete="name" required maxlength="120"><p class="error" id="f-name-error" hidden></p></div>
          <div class="field"><label for="f-company">Company</label><input id="f-company" name="company" type="text" autocomplete="organization" maxlength="160"></div>
        </div>
        <div class="form-row">
          <div class="field"><label for="f-email">Email <span class="hint">(required)</span></label><input id="f-email" name="email" type="email" autocomplete="email" required maxlength="200"><p class="error" id="f-email-error" hidden></p></div>
          <div class="field"><label for="f-phone">Phone</label><input id="f-phone" name="phone" type="tel" autocomplete="tel" maxlength="40"></div>
        </div>
        <fieldset id="enquiry-list" class="enq-box" data-titles="${esc(JSON.stringify(enqTitles))}" hidden>
          <legend>Products in your enquiry</legend>
          <ul data-enq-items></ul>
          <p class="enq-box-foot"><a href="/solutions/">Add more products</a> <button type="button" class="linklike" data-enq-clear>Clear list</button></p>
        </fieldset>
        <div class="field"><label for="f-interest">Product category</label><select id="f-interest" name="interest"><option value="">Choose one (optional)</option>${s2Interest()}</select></div>
        <div class="form-row form-row-3">
          <div class="field"><label for="f-application">Application</label><input id="f-application" name="application" type="text" maxlength="160" placeholder="e.g. buffer transfer"></div>
          <div class="field"><label for="f-fluid">Fluid or material</label><input id="f-fluid" name="fluid" type="text" maxlength="160" placeholder="e.g. WFI at 80 °C"></div>
          <div class="field"><label for="f-quantity">Quantity</label><input id="f-quantity" name="quantity" type="text" maxlength="80" placeholder="e.g. 200 m"></div>
        </div>
        <div class="field"><label for="f-message">Your message <span class="hint">(required). Sizes, pressures, standards or anything else we should know.</span></label><textarea id="f-message" name="message" required maxlength="5000"></textarea><p class="error" id="f-message-error" hidden></p></div>
        <div class="field field-file"><label for="f-file">Drawing <span class="hint">(optional). An image of your drawing or specification: JPG, PNG or WebP, up to 10 MB.</span></label><input id="f-file" name="attachment" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"><p class="error" id="f-file-error" hidden></p></div>
        <div class="hp" aria-hidden="true"><label>Leave this field empty<input type="text" name="hp_field" tabindex="-1" autocomplete="off"></label></div>
        ${site.turnstileSiteKey ? `<div class="cf-turnstile" data-sitekey="${esc(site.turnstileSiteKey)}"></div>` : ''}
        <div><button class="btn" type="submit">Send enquiry</button></div>
        <p class="form-fine">Only our sales team reads your enquiry. We never send marketing or share your details. <a href="/privacy/">Privacy policy</a></p>
      </form>`;

/* Tubing cross-section: one fixed camera on a dark stage; states 1-5 are set from the steps beside it. */
const tubeStage = () => `<svg class="tube-svg" viewBox="0 0 800 600" role="img" aria-labelledby="tube-svg-t">
  <title id="tube-svg-t">A silicone tube turns end-on to show its bore and surfaces, carries fluid, then extends into smaller sizes</title>
  <defs>
    <linearGradient id="tbBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6f3f7" stop-opacity=".85"/><stop offset=".18" stop-color="#cfe5ec" stop-opacity=".55"/><stop offset=".5" stop-color="#9fc2cf" stop-opacity=".28"/><stop offset=".82" stop-color="#cfe5ec" stop-opacity=".5"/><stop offset="1" stop-color="#e6f3f7" stop-opacity=".8"/></linearGradient>
    <radialGradient id="tbRing" cx=".5" cy=".5" r=".5"><stop offset=".62" stop-color="#a9cbd6"/><stop offset=".76" stop-color="#f4fafb"/><stop offset=".9" stop-color="#d7e9ee"/><stop offset="1" stop-color="#a6c5cf"/></radialGradient>
    <radialGradient id="tbBore" cx=".42" cy=".38" r=".75"><stop offset="0" stop-color="#2a6286"/><stop offset=".65" stop-color="#0f2c44"/><stop offset="1" stop-color="#071624"/></radialGradient>
    <linearGradient id="tbWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfeaf5" stop-opacity=".1"/><stop offset=".5" stop-color="#8fd8ea" stop-opacity=".55"/><stop offset="1" stop-color="#bfeaf5" stop-opacity=".15"/></linearGradient>
    <clipPath id="tbBoreClip"><rect x="100" y="251" width="600" height="98"/></clipPath>
    <filter id="tbGlow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="9"/></filter>
  </defs>
  <ellipse class="tb-shadow" cx="400" cy="420" rx="300" ry="16" fill="#000" opacity=".45" filter="url(#tbGlow)"/>
  <g class="tb-rig">
    <g class="tb-small">
      <g class="tb-s tb-s3"><rect x="820" y="280" width="140" height="40" fill="url(#tbBody)"/><path d="M820 288H960M820 312H960" stroke="#e9f6fa" stroke-opacity=".28" stroke-width="2"/><rect x="820" y="283" width="140" height="3" fill="#fff" opacity=".35"/><g class="tb-cap"><circle cx="400" cy="300" r="12" fill="url(#tbBore)"/><path d="M380 300a20 20 0 1 0 40 0a20 20 0 1 0 -40 0ZM388 300a12 12 0 1 0 24 0a12 12 0 1 0 -24 0Z" fill-rule="evenodd" fill="url(#tbRing)" stroke="#f4fbfd" stroke-opacity=".7" stroke-width="1.5"/></g></g>
      <g class="tb-s tb-s2"><rect x="700" y="266" width="200" height="68" fill="url(#tbBody)"/><path d="M700 278H900M700 322H900" stroke="#e9f6fa" stroke-opacity=".28" stroke-width="2"/><rect x="700" y="270" width="200" height="4" fill="#fff" opacity=".35"/><g class="tb-cap"><circle cx="400" cy="300" r="22" fill="url(#tbBore)"/><path d="M366 300a34 34 0 1 0 68 0a34 34 0 1 0 -68 0ZM378 300a22 22 0 1 0 44 0a22 22 0 1 0 -44 0Z" fill-rule="evenodd" fill="url(#tbRing)" stroke="#f4fbfd" stroke-opacity=".7" stroke-width="1.5"/></g></g>
      <g class="tb-s tb-s1"><rect x="560" y="248" width="260" height="104" fill="url(#tbBody)"/><path d="M560 266H820M560 334H820" stroke="#e9f6fa" stroke-opacity=".28" stroke-width="2"/><rect x="560" y="254" width="260" height="6" fill="#fff" opacity=".35"/><g class="tb-cap"><circle cx="400" cy="300" r="34" fill="url(#tbBore)"/><path d="M348 300a52 52 0 1 0 104 0a52 52 0 1 0 -104 0ZM366 300a34 34 0 1 0 68 0a34 34 0 1 0 -68 0Z" fill-rule="evenodd" fill="url(#tbRing)" stroke="#f4fbfd" stroke-opacity=".7" stroke-width="1.5"/></g></g>
    </g>
    <g class="tb-main">
      <g class="tb-backcap"><path d="M320 300a80 80 0 1 0 160 0a80 80 0 1 0 -160 0ZM348 300a52 52 0 1 0 104 0a52 52 0 1 0 -104 0Z" fill-rule="evenodd" fill="#9fc2cf" fill-opacity=".45"/></g>
      <rect class="tb-body" x="100" y="220" width="600" height="160" fill="url(#tbBody)"/>
      <g class="tb-water" clip-path="url(#tbBoreClip)">
        <rect x="100" y="251" width="600" height="98" fill="url(#tbWater)"/>
        <path class="tb-wave" d="M-200 300 q30 -14 60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0" stroke="#e8fbff" stroke-opacity=".7" stroke-width="2.5" fill="none"/>
        <g class="tb-bubbles" fill="#e8fbff" fill-opacity=".75"><circle cx="180" cy="285" r="4"/><circle cx="260" cy="318" r="3"/><circle cx="360" cy="292" r="5"/><circle cx="450" cy="322" r="3"/><circle cx="540" cy="282" r="4"/><circle cx="630" cy="310" r="3"/></g>
      </g>
      <g class="tb-bodylines"><path d="M100 248H700M100 352H700" stroke="#e9f6fa" stroke-opacity=".3" stroke-width="2"/><rect x="100" y="230" width="600" height="10" fill="#fff" opacity=".35"/></g>
      <g class="tb-cap tb-maincap"><circle cx="400" cy="300" r="52" fill="url(#tbBore)"/><path d="M320 300a80 80 0 1 0 160 0a80 80 0 1 0 -160 0ZM348 300a52 52 0 1 0 104 0a52 52 0 1 0 -104 0Z" fill-rule="evenodd" fill="url(#tbRing)" stroke="#f4fbfd" stroke-opacity=".7" stroke-width="1.5"/></g>
    </g>
  </g>
  <g class="tb-hi">
    <circle cx="400" cy="300" r="140" fill="none" stroke="#e0c58f" stroke-width="3" filter="url(#tbGlow)" opacity=".7"/>
    <circle cx="400" cy="300" r="139" fill="none" stroke="#e0c58f" stroke-width="2.5"/>
    <circle cx="400" cy="300" r="88" fill="none" stroke="#22c1c4" stroke-width="6" filter="url(#tbGlow)"/>
    <circle cx="400" cy="300" r="88" fill="none" stroke="#5fe3e6" stroke-width="3"/>
    <g class="tb-lab"><path d="M462 238 L560 140 H700" stroke="#22c1c4" stroke-width="1.5" fill="none"/><circle cx="462" cy="238" r="5" fill="#5fe3e6"/><text x="566" y="128">Ultra-smooth</text><text x="566" y="166" class="tb-sub">inner surface</text></g>
    <g class="tb-lab"><path d="M302 398 L240 480 H90" stroke="#e0c58f" stroke-width="1.5" fill="none"/><circle cx="302" cy="398" r="5" fill="#e0c58f"/><text x="90" y="468" class="tb-gold">Clean outer</text><text x="90" y="506" class="tb-sub">surface</text></g>
  </g>
</svg>`;
const tubeSteps = (p) => {
  const opt = clean(p.options);
  const steps = [
    { k: 'Platinum-cured silicone tubing', h: 'Made for what flows through it.', t: p.lead },
    { k: 'Cross-section', h: 'One clean bore, end to end.', t: 'Every length is extruded from platinum-cured silicone in a facility that processes nothing else, so there is no cross-contamination between materials.' },
    { k: 'Surfaces', h: 'Smooth inside. Clean outside.', t: 'An ultra-smooth inner surface for the fluid path, made and packed in our cleanroom, with every batch traceable.' },
    { k: 'Bio-pharma purity', h: 'Certified pure, batch to batch.', t: 'USP Class VI compliant, fully traceable, and made in our ISO Class 7 cleanroom.' },
    { k: 'Ready to run', h: 'Standard sizes, or yours.', t: opt.slice(1).join('. ') + '.' }
  ];
  return steps.map((s, i) => `<li class="tube-step" data-tube-step="${i + 1}"><p class="s2-kicker"><span>0${i + 1}</span> ${esc(s.k)}</p><h4>${esc(s.h)}</h4><p>${esc(s.t)}</p></li>`).join('');
};

/* SaniSure closed-system schematic. Stage positions are illustrative, not a specific SaniSure assembly. */
const flowStops = [
  { id: 'rc-40', x: 12, y: 54, label: 'Cell culture' },
  { id: 'mixed4sure', x: 33, y: 78, label: 'Single-use mixing' },
  { id: 'tubing', x: 50, y: 50, label: 'Fluid transfer' },
  { id: 'one2sample', x: 66, y: 33, label: 'Sampling' },
  { id: 'one2fill', x: 76, y: 80, label: 'Simultaneous filling' },
  { id: 'fill4sure', x: 88, y: 55, label: 'Aseptic filling' }
];
const flowDiagram = () => {
  const by = Object.fromEntries(sani.items.map((i) => [i.id, i]));
  const svg = `<svg class="flow-svg" viewBox="0 0 1000 500" aria-hidden="true" focusable="false">
    <defs><linearGradient id="fl-line" x1="0" x2="1"><stop offset="0" stop-color="#2463e9"/><stop offset="1" stop-color="#22c1c4"/></linearGradient></defs>
    <path class="fl-base" d="M120 200 C 210 200, 240 320, 330 320 S 430 210, 500 210 S 590 100, 660 100 M500 210 C 600 210, 640 330, 760 330 S 840 210, 910 210"/>
    <path class="fl-flow" d="M120 200 C 210 200, 240 320, 330 320 S 430 210, 500 210 S 590 100, 660 100 M500 210 C 600 210, 640 330, 760 330 S 840 210, 910 210"/>
    <g class="fl-ico">
      <rect x="70" y="150" width="100" height="100" rx="18"/><path d="M90 200 h60 M95 180 h50 M95 220 h50"/>
      <rect x="280" y="270" width="100" height="100" rx="50"/><path d="M330 290 v60 M310 320 h40"/>
      <circle cx="500" cy="210" r="22"/>
      <rect x="612" y="52" width="96" height="96" rx="16"/><path d="M632 82 v36 M660 82 v36 M688 82 v36"/>
      <rect x="712" y="282" width="96" height="96" rx="16"/><path d="M732 312 v40 M760 312 v40 M788 312 v40"/>
      <rect x="862" y="162" width="96" height="96" rx="16"/><path d="M890 190 h40 v40 h-40 z"/>
    </g>
    <g class="fl-nums">${[[70, 150], [290, 280], [470, 176], [612, 52], [712, 282], [862, 162]].map(([x, y], i) => `<g data-fl-num="${flowStops[i].id}"><circle cx="${x}" cy="${y}" r="27"/><text x="${x}" y="${y + 9}" text-anchor="middle">${i + 1}</text></g>`).join('')}</g>
  </svg>`;
  const dots = flowStops.map((s, i) => {
    const it = by[s.id];
    if (!it) return '';
    return `<li class="flow-stop" style="--x:${s.x}%;--y:${s.y}%"><button type="button" class="flow-dot" aria-pressed="${i === 0 ? 'true' : 'false'}" aria-controls="flow-panel" data-flow="${s.id}"><span class="flow-dot-n" aria-hidden="true">${i + 1}</span><span class="flow-dot-l">${esc(s.label)}</span><span class="sr-only">: ${esc(it.name)}</span></button></li>`;
  }).join('');
  const panels = flowStops.map((s, i) => {
    const it = by[s.id];
    if (!it) return '';
    return `<div class="flow-info" data-flow-panel="${s.id}"${i === 0 ? '' : ' hidden'}>
      <div class="flow-info-img">${s2Img(it.card || it.image, '', '(max-width: 760px) 40vw, 220px')}</div>
      <div><p class="s2-kicker">${esc(s.label)}</p><h4>${esc(it.full || it.name)}</h4><p>${esc(it.text)}</p>
      <div class="s2-actions"><a class="s2-link" href="/solutions/sanisure-usa/#${it.id}">See ${esc(it.name)} <span aria-hidden="true">→</span></a>${enqBtn(it.enq, 's2-enq')}</div></div>
    </div>`;
  }).join('');
  return `<div class="flow" data-flow-root>
    <div class="flow-stage"><div class="flow-canvas">${svg}<ul class="flow-stops" aria-label="Stages of a closed single-use process">${dots}</ul></div></div>
    <div class="flow-panel" id="flow-panel" aria-live="polite">${panels}</div>
    <p class="flow-note">Illustrative flow path. SaniSure products are used on their own or together; your process will differ.</p>
  </div>`;
};

/* ARAI operating envelope for each application (from the Arai presentation) */
const araiEnvelope = { 'molten-sulphur': 'Jacketed · SRU', 'molten-salt': 'Up to 900 °C', 'coke-slurry': 'Delayed coker units', cryogenic: 'Down to −154 °C', 'high-temperature': 'Above 350 °C', 'rotary-gear': 'Positive displacement' };

const solHero = () => {
  const counts = { A: synsilItems.length, B: saniItems.length, C: araiItems.length };
  const doorImg = { A: '/images/cards/synsil-hoses.webp', B: '/images/cards/sanisure-one2fill.webp', C: '/images/arai/molten-sulphur.webp' };
  const doorKick = { A: 'Our own range', B: 'Partner range', C: 'Specialised pumps' };
  return `<section class="s2-hero on-dark" aria-labelledby="s2-h">${bgVideo('silk', 'bg-s2')}
  <svg class="s2-lines" viewBox="0 0 1440 760" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path d="M-40 520 C 260 420, 420 640, 720 520 S 1180 360, 1500 460"/><path d="M-40 600 C 300 520, 460 700, 760 600 S 1200 470, 1500 560"/><path d="M-40 440 C 220 360, 420 540, 700 440 S 1160 280, 1500 360"/>
  </svg>
  <div class="wrap s2-hero-grid">
    <div class="s2-hero-copy">
      <p class="s2-eyebrow">Solutions</p>
      <h1 id="s2-h"><span class="s2-nb">Engineered for</span><br>what flows.</h1>
      <p class="s2-lead">Advanced fluid-handling technologies, precision silicone products and engineered pumping solutions for demanding industrial and biopharmaceutical applications.</p>
      <div class="actions"><a class="btn" href="#enquire">Discuss a project</a><a class="btn btn-ghost" href="#section-a">Explore the range</a></div>
    </div>
    <div class="s2-hero-art">
      <div class="s2-art s2-art-glass"><img ${imgAttrs('/images/solutions/hero-plate.webp', '(max-width: 900px) 92vw, 780px')} class="hero-glass" alt="SynSil reinforced hoses, braided hose assembly, molded silicone parts, gaskets and SS316L fittings laid out on a glass plate" fetchpriority="high" decoding="async"></div>
    </div>
  </div>
  <div class="wrap">
    <ul class="s2-doors" aria-label="Product sections">${sections.map((x) => `<li><a class="s2-door" href="#${x.id}">
      <span class="s2-door-img">${s2Img(doorImg[x.letter], '', '(max-width: 760px) 30vw, 200px')}</span>
      <span class="s2-door-txt"><span class="s2-door-k">Section ${x.letter} · ${esc(doorKick[x.letter])}</span><b>${esc(x.name)}</b><span class="s2-door-s">${esc(x.short)}</span><span class="s2-door-n">${counts[x.letter]} product lines <span aria-hidden="true">→</span></span></span>
    </a></li>`).join('')}</ul>
  </div>
</section>
<nav class="s2-nav" aria-label="On this page" data-s2-nav>
  <div class="wrap s2-nav-in">${[['section-a', 'A', 'SynSil'], ['section-b', 'B', 'SaniSure'], ['section-c', 'C', 'ARAI Pumps'], ['sizing-tool', '', 'Sizing tool'], ['enquire', '', 'Enquire']].map(([id, l, n]) => `<a href="#${id}" data-s2-link="${id}">${l ? `<span class="s2-nav-l" aria-hidden="true">${l}</span>` : ''}<span class="s2-nav-t">${esc(n)}</span></a>`).join('')}</div>
  <span class="s2-progress" aria-hidden="true"><span data-s2-bar></span></span>
</nav>`;
};

const synsilChapter = () => {
  const P = Object.fromEntries(synsilSec.products.map((s) => [s, bySlug[s]]));
  const tub = P['synsil-silicone-tubing'], hos = P['synsil-hoses'], gsk = P['gaskets-fittings'], cus = P['custom-assemblies'];
  const chips = (arr, n = 3) => `<ul class="s2-chips">${clean(arr).slice(0, n).map((a) => `<li>${esc(a)}</li>`).join('')}</ul>`;
  const docs = (p) => { const d = s2Docs(p); return d.length ? `<p class="s2-doc"><span>Documentation</span>${esc(d.join(' · '))}</p>` : ''; };
  const card = (p, cls, inner, img) => `<article class="s2-card ${cls}" id="p-${p.slug}">
      <a class="s2-card-img pframe" href="/solutions/${p.slug}/" tabindex="-1" aria-hidden="true">${s2Img(img || p.card, '', '(max-width: 760px) 92vw, 560px')}</a>
      <div class="s2-card-body"><p class="s2-kicker">${esc(p.menuLabel || p.title)}</p><h3><a href="/solutions/${p.slug}/">${esc(p.title)}</a></h3><p class="s2-card-lead">${esc(p.lead)}</p>${inner}${s2Actions(`/solutions/${p.slug}/`, p.slug, 'product')}</div>
    </article>`;
  const tubeOpt = clean(tub.options);
  const hoseTable = `<div class="s2-scroll"><table class="s2-table"><caption class="sr-only">Compare SynSil hose types</caption><thead><tr><th scope="col">Type</th><th scope="col">Reinforcement</th><th scope="col">Inside diameter</th><th scope="col">Working pressure</th><th scope="col">Temperature</th></tr></thead><tbody>${hos.types.map((t) => `<tr><th scope="row">${esc(t.code)}</th><td>${esc(t.reinforcement)}</td>${t.list.map((x) => `<td>${esc(x.replace(' inside diameter', '').replace(' working pressure', ''))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const hoseNote = clean(hos.options).filter((o) => !/^Three types/.test(o));
  return `<section class="s2-ch s2-synsil" id="${synsilSec.id}" aria-labelledby="${synsilSec.id}-h">
  <div class="wrap">
    <header class="s2-ch-head" data-reveal>
      <p class="s2-letter" aria-hidden="true">A</p>
      <div><p class="s2-kicker">Section A · ${esc(synsilSec.kicker)}</p><h2 id="${synsilSec.id}-h">${esc(synsilSec.name)}<span class="s2-h-sub">Precision silicone solutions</span></h2></div>
      <div class="s2-ch-intro"><p class="s2-lead-dark">${esc(synsilSec.short)}</p>${paras(synsilSec.about)}${synComply('sc-sol')}</div>
    </header>
  </div>
  <div class="wrap">
    <div class="s2-cards">
      ${card(tub, 's2-card-wide', `<dl class="s2-spec"><div><dt>Sizes</dt><dd>${esc(tubeOpt[0] || '')}</dd></div><div><dt>Pump tubing</dt><dd>${esc(tubeOpt[1] || '')}</dd></div><div><dt>Supply</dt><dd>${esc([tubeOpt[2], tubeOpt[3]].filter(Boolean).join('. '))}</dd></div><div><dt>Material</dt><dd>${esc(clean(tub.materials).join('; '))}</dd></div></dl>${chips(tub.applications, 4)}${docs(tub)}`)}
      ${card(hos, 's2-card-wide s2-card-flip', `${hoseTable}<p class="s2-fine">${esc(hoseNote.join('. '))}.</p>${chips(hos.applications, 4)}${docs(hos)}`, '/images/cards/synsil-hoses.webp')}
      ${card(gsk, '', `<dl class="s2-spec"><div><dt>Types</dt><dd>${esc((gsk.items || []).join(' · '))}</dd></div><div><dt>Working range</dt><dd>${esc((clean(gsk.options).find((o) => /°C/.test(o)) || '').replace('Working range ', ''))}</dd></div><div><dt>Material</dt><dd>${esc(clean(gsk.materials).join(' ').replace('silicone Other', 'silicone. Other'))}</dd></div></dl>${chips(gsk.applications, 3)}${docs(gsk)}`, '/images/cards/gaskets-set.webp')}
      ${card(cus, '', `<dl class="s2-spec"><div><dt>Hose assemblies</dt><dd>${esc(cus.hose.list.slice(1, 5).join('. '))}.</dd></div><div><dt>Molded products</dt><dd>${esc(cus.molded.text.split('. ')[0])}.</dd></div></dl>${chips(cus.applications, 3)}${docs(cus)}`)}
    </div>
    <div class="s2-made" data-reveal>
      <div class="s2-made-head"><p class="s2-kicker">Made and packed in our cleanroom</p><h3>Where SynSil™ is made</h3></div>
      <ul class="team-strip" aria-label="SynSil™ production">${(synsilSec.photos || []).map((ph) => `<li>${photoFig(ph, 'pfig-team', '(max-width: 600px) 92vw, (max-width: 1000px) 45vw, 320px')}</li>`).join('')}</ul>
    </div>
    <details class="s2-more"><summary><span>Specification sheets</span><span class="s2-more-i" aria-hidden="true"></span></summary><div class="spec-cards">${synsilSpecs.map(specCard).join('')}</div></details>
    <details class="s2-more"><summary><span>Documentation and compliance</span><span class="s2-more-i" aria-hidden="true"></span></summary>
      <div class="s2-docs">${[tub, hos, gsk, cus].map((p) => `<div><h4>${esc(p.title)}</h4><ul>${clean(p.documentation).map((d) => `<li>${esc(d)}</li>`).join('')}</ul></div>`).join('')}</div>
      <p class="s2-fine">Compliance statements apply to specific materials and products. Ask us which documents cover the product you are considering.</p>
    </details>
  </div>
</section>`;
};

const tubeInterlude = () => {
  const tub = bySlug['synsil-silicone-tubing'];
  return `<section class="s2-interlude" aria-label="SynSil tubing, step by step">
  <div class="tube" data-tube>
    <div class="wrap tube-grid">
      <div class="tube-stage" data-tube-stage data-step="1"><canvas class="tube-3d" role="img" aria-label="A silicone tube turns end-on to show its bore and surfaces, fills with fluid, then is shown beside smaller sizes"></canvas>${tubeStage()}<ul class="tube-tags" aria-hidden="true"><li data-on="5">Sizes #15 to #88</li><li data-on="5">10 m &amp; 30 m packs</li></ul></div>
      <ol class="tube-steps">${tubeSteps(tub)}</ol>
    </div>
  </div>
</section>`;
};
const saniChapter = () => `<section class="s2-ch s2-sani" id="section-b" aria-labelledby="section-b-h">
  <div class="wrap">
    <header class="s2-ch-head" data-reveal>
      <p class="s2-letter" aria-hidden="true">B</p>
      <div><p class="s2-kicker">Section B · ${esc(sections[1].kicker)}</p><h2 id="section-b-h">${esc(sani.name)}<span class="s2-h-sub">Single-use bioprocessing technologies</span></h2></div>
      <div class="s2-ch-intro"><p class="s2-partner"><span class="s2-partner-k">Partner range</span><span class="s2-partner-t">Made by SaniSure, USA. Distributed and supported in India by Synergy Mechanics.</span></p><p class="s2-lead-dark">${esc(sections[1].short)}</p>${paras(sani.about)}<div class="actions"><a class="btn" href="/solutions/sanisure-usa/">See the SaniSure range</a>${extLink(sani.website, 'btn btn-ghost')}</div></div>
    </header>
    ${flowDiagram()}
    <ul class="s2-sani-grid">${saniItems.map((c) => `<li class="s2-mini"><a class="pframe" href="${c.url}" tabindex="-1" aria-hidden="true">${s2Img(c.image, '', '(max-width: 600px) 46vw, 300px')}</a><div class="s2-mini-body"><h3><a href="${c.url}">${esc(c.menu)}</a></h3><p>${esc(c.lead)}</p><div class="s2-actions"><a class="s2-enq nojs-only" href="/contact/?product=${esc(c.enq)}">Enquire</a>${enqBtn(c.enq, 's2-enq')}</div></div></li>`).join('')}</ul>
    <details class="s2-more"><summary><span>${esc(saniTubing.spec.title)}: specifications</span><span class="s2-more-i" aria-hidden="true"></span></summary><div class="spec-cards">${specCard(saniTubing.spec)}</div></details>
  </div>
</section>`;

const araiChapter = () => {
  const facts = [['2004', 'Representing Arai in India'], ['90–95%', 'Of pump parts made in India'], ['API 610', 'Design standard'], ['Dombivli', 'Our factory, near Mumbai']];
  return `<section class="s2-ch s2-arai on-dark" id="section-c" aria-labelledby="section-c-h">
  <div class="wrap">
    <header class="s2-ch-head" data-reveal>
      <p class="s2-letter" aria-hidden="true">C</p>
      <div><p class="s2-kicker">Section C · Specialised pumping</p><h2 id="section-c-h">${esc(sections[2].name)}<span class="s2-h-sub">Engineered with Arai, Japan</span></h2></div>
      <div class="s2-ch-intro"><p class="s2-lead-dark">${esc(arai.short)}</p>${paras([arai.about.text[0], arai.partnership.text[0]])}<div class="actions"><a class="btn" href="/solutions/arai-pumps/">See the ARAI range</a><a class="btn btn-ghost" href="/contact/?product=arai-pumps">Ask about ARAI pumps</a></div></div>
    </header>
    <ul class="s2-facts">${facts.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('')}</ul>
    <div class="s2-arai-grid">
      <figure class="s2-arai-fig">${s2Img(arai.about.image.src, arai.about.image.alt, '(max-width: 900px) 92vw, 520px')}<figcaption>${esc(arai.range.heading)} under API 610</figcaption>
        <table class="s2-table s2-table-dark"><caption class="sr-only">ARAI product range by API 610 category</caption><tbody>${arai.range.rows.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table>
      </figure>
      <ul class="s2-pumps">${araiItems.map((c) => `<li class="s2-pump"><a class="s2-pump-img" href="${c.url}" tabindex="-1" aria-hidden="true">${s2Img(c.image, '', '(max-width: 600px) 30vw, 160px')}</a><div><p class="s2-env">${esc(araiEnvelope[c.id] || '')}</p><h3><a href="${c.url}">${esc(c.menu)}</a></h3><p>${esc(c.lead)}</p></div></li>`).join('')}</ul>
    </div>
  </div>
</section>`;
};

const sizingLink = () => `<section class="s2-sizing" id="sizing-tool" aria-labelledby="sizing-h"><div class="wrap s2-sizing-in">
  <div><p class="s2-kicker">Sizing tool</p><h2 id="sizing-h">Choose your tubing size using the tool</h2><p>Set the inside diameter, wall thickness and cut length, see the tubing drawn to scale, and send it to us with your enquiry.</p></div>
  <a class="btn" href="/sizing-tool/">Open the sizing tool <span aria-hidden="true">→</span></a>
</div></section>`;
const customSpec = () => {
  const c = home.custom;
  return `<section class="s2-custom" id="custom-spec" aria-labelledby="custom-spec-h">
  <div class="wrap s2-custom-grid">
    <div data-reveal>
      <p class="s2-kicker">${esc(c.kicker)}</p>
      <h2 id="custom-spec-h">${esc(c.heading)}</h2>
      <p class="s2-lead-dark">${esc(c.text)}</p>
      <ol class="s2-steps">${c.steps.map((x, i) => `<li><span>0${i + 1}</span><b>${esc(x)}</b></li>`).join('')}</ol>
      <ul class="s2-chips s2-chips-lg">${c.chips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <p class="s2-fine">${esc(c.note)}</p>
    </div>
    <div class="s2-builder" data-builder>
      <p class="s2-kicker">Sketch your tubing</p>
      <svg class="bld-svg" viewBox="0 0 520 260" role="img" aria-label="Drawing of the tubing size you set"><g data-bld-draw></g></svg>
      <div class="bld-fields">
        <label>Inside diameter <output data-bld-out="id">8 mm</output><input type="range" min="3" max="25" step="0.5" value="8" data-bld="id"></label>
        <label>Wall thickness <output data-bld-out="wall">2 mm</output><input type="range" min="1" max="6" step="0.5" value="2" data-bld="wall"></label>
        <label>Cut length <output data-bld-out="len">1 m</output><input type="range" min="0.1" max="30" step="0.1" value="1" data-bld="len"></label>
      </div>
      <p class="bld-sum" data-bld-sum aria-live="polite"></p>
      <div class="s2-cta"><p><b>Have a specific requirement?</b> Let's engineer the right solution.</p><a class="btn" href="#enquire" data-bld-use>Discuss your project</a></div>
    </div>
  </div>
</section>`;
};

const enquireSection = () => `<section class="s2-enquire on-dark" id="enquire" aria-labelledby="enquire-h">
  <div class="wrap s2-enq-grid">
    <div class="s2-enq-copy">
      <p class="s2-kicker">Enquiry</p>
      <h2 id="enquire-h">${esc(home.cta.heading)}</h2>
      <p class="s2-lead">${esc(home.cta.text)}</p>
      <dl class="s2-contact">
        <div><dt>Email</dt><dd><a href="mailto:${site.contact.email}">${esc(site.contact.email).replace("@", "@<wbr>")}</a></dd></div>
        <div><dt>Phone</dt><dd>${site.contact.phones.map(phoneLink).join('<br>')}</dd></div>
        <div><dt>${esc(site.contact.head.short)}</dt><dd>${site.contact.head.lines.map(esc).join(', ')}</dd></div>
        <div><dt>${esc(site.contact.factory.short)}</dt><dd>${site.contact.factory.lines.map(esc).join(', ')}</dd></div>
      </dl>
    </div>
    <div class="s2-enq-form">${enquiryForm({ cls: 'form-dark' })}</div>
  </div>
</section>`;

add('/solutions/', layout({
  path: '/solutions/',
  title: sol.title,
  description: sol.metaDescription,
  current: '/solutions/',
  body: `
${solHero()}
<div class="s2">
${synsilChapter()}
${tubeInterlude()}
${sizingLink()}
${saniChapter()}
${araiChapter()}
<div class="wrap"><p class="brand-note">Looking for something that is not listed? <a href="#enquire">Ask us</a>. The portfolio is wider than any one page.</p></div>
</div>
${pendingBlock(brandData.pending)}
${enquireSection()}`
}));
add('/sizing-tool/', layout({
  path: '/sizing-tool/',
  title: 'Tubing sizing tool',
  description: 'Choose your SynSil silicone tubing size: set the inside diameter, wall thickness and cut length, see it drawn to scale, and send it with your enquiry.',
  current: '/solutions/',
  body: `
<section class="page-head"><div class="wrap"><p class="kicker">SynSil™ silicone tubing</p><h1>Choose your tubing size using the tool</h1><p class="lead">Set the inside diameter, wall thickness and cut length. The drawing updates as you go, and one click adds the size to your enquiry.</p></div></section>
<div class="s2">${customSpec()}</div>
${enquireSection()}`
}));


// ARAI: one page for Section C
add('/solutions/arai-pumps/', layout({
  path: '/solutions/arai-pumps/',
  title: arai.title,
  description: arai.metaDescription,
  current: '/solutions/',
  body: `
<section class="page-head photo-head arai-head">${bgImg(arai.hero)}
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/solutions/">Solutions</a> / <a href="/solutions/#section-c">Section C</a> / <span aria-current="page">${esc(arai.name)}</span></nav>
    <h1>${esc(arai.name)}</h1>
    <p class="lead">${esc(arai.lead)}</p>
    <div class="actions"><a class="btn" href="/contact/">${esc(site.ctaLabel)}</a><a class="btn btn-ghost" href="#applications">Special applications</a></div>
  </div>
</section>
<section class="section arai-intro">
  <div class="wrap arai-split">
    <div><p class="kicker">${esc(arai.about.kicker)}</p><h2>${esc(arai.about.heading)}</h2>${paras(arai.about.text)}</div>
    <div class="arai-range"><figure class="pfig arai-detail"><img ${imgAttrs(arai.about.image.src, '(max-width: 900px) 92vw, 520px')} alt="${esc(arai.about.image.alt)}" loading="eager" decoding="async"></figure>
      <table class="arai-table"><caption>${esc(arai.range.heading)} (API 610 categories)</caption><thead><tr><th scope="col">Category</th><th scope="col">API 610 type</th></tr></thead><tbody>${arai.range.rows.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table></div>
  </div>
</section>
<section class="section arai-apps" id="applications" aria-labelledby="apps-h">
  <div class="wrap">
    <div class="sec-head"><p class="kicker">Special applications</p><h2 id="apps-h">Pumps for demanding service</h2></div>
    <ul class="arai-grid">${arai.items.map((i) => `<li class="arai-card" id="${i.id}"><div class="pframe"><img ${imgAttrs(i.card, '(max-width: 600px) 92vw, (max-width: 1000px) 45vw, 380px')} alt="${esc(i.alt)}" loading="lazy" decoding="async"></div><div class="arai-card-body"><h3>${esc(i.name)}</h3><p>${esc(i.tagline)}</p></div></li>`).join('')}</ul>
  </div>
</section>
<section class="section on-dark arai-made" aria-labelledby="made-h">
  <div class="wrap">
    <div class="arai-split">
      <div><p class="kicker">${esc(arai.partnership.kicker)}</p><h2 id="made-h">${esc(arai.partnership.heading)}</h2>${paras(arai.partnership.text)}</div>
      <ol class="arai-timeline" aria-label="Timeline">${arai.timeline.map((t) => `<li><b>${esc(t.year)}</b><span>${esc(t.text)}</span></li>`).join('')}</ol>
    </div>
    <ul class="arai-photos">${arai.partnership.photos.map((ph) => `<li>${photoFig(ph, 'pfig-arai', '(max-width: 760px) 92vw, 380px')}</li>`).join('')}</ul>
  </div>
</section>
<section class="section arai-customers" aria-labelledby="cust-h">
  <div class="wrap"><div class="sec-head"><p class="kicker">Customers</p><h2 id="cust-h">${esc(arai.customers.heading)}</h2></div>
  <ul class="arai-names">${arai.customers.names.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>
</section>
${pendingBlock(arai.pending)}
${cta(home.cta)}`
}));

// SaniSure: one page, one section per product
add('/solutions/sanisure-usa/', layout({
  path: '/solutions/sanisure-usa/',
  title: sani.title,
  description: sani.metaDescription,
  current: '/solutions/',
  body: `
<section class="page-head brand-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/solutions/">Solutions</a> / <a href="/solutions/#section-b">Section B</a> / <span aria-current="page">${esc(sani.name)}</span></nav>
    <h1>${esc(sani.name)}</h1>
    <p class="lead">${esc(sani.lead)}</p>
    <div class="actions"><a class="btn" href="/contact/?product=sanisure-systems">${esc(site.ctaLabel)}</a>${extLink(sani.website, 'btn btn-ghost')}</div>
    <nav class="sani-jump" aria-label="SaniSure products">${sani.items.map((i) => `<a href="#${i.id}">${esc(i.name)}</a>`).join('')}</nav>
  </div>
</section>
<section class="wrap sani-about">${paras(sani.about)}</section>
<div class="wrap sani-list">
${sani.items.map((i, k) => `<article class="sani-item${k % 2 ? ' is-flip' : ''}" id="${i.id}" aria-labelledby="${i.id}-h">
  <figure class="sani-img"><div class="pframe"><img ${imgAttrs(i.card, '(max-width: 900px) 92vw, 560px')} alt="${esc(i.alt || '')}" loading="${k < 2 ? 'eager' : 'lazy'}" decoding="async"></div><figcaption>${i.concept ? 'Illustration' : 'Image: SaniSure'}</figcaption></figure>
  <div class="sani-copy">
    <p class="kicker">SaniSure®</p>
    <h2 id="${i.id}-h">${esc(i.name)}</h2>
    <p class="sani-tag">${esc(i.tagline)}</p>
    <p>${esc(i.text)}</p>
    ${specCard(i.spec)}
    <div class="actions"><a class="btn nojs-only" href="/contact/?product=${esc(i.enq)}">Enquire</a>${enqBtn(i.enq, 'enq-solid')}${extLink({ url: i.url, label: `${i.name} on sanisure.com` }, 'sani-ext')}</div>
  </div>
</article>`).join('\n')}
</div>
${pendingBlock(sani.pending)}
${cta(home.cta)}`
}));

// SynSil product pages
/* A photo in the shared product frame (fixed 4:3, light studio background). */
const frameFig = (ph, cls = '', sizes = '(max-width: 760px) 92vw, 560px') => ph ? `<figure class="pfig pfig-frame ${cls}"><div class="pframe"><img ${imgAttrs(ph.src, sizes)} alt="${esc(ph.alt)}" loading="lazy" decoding="async"></div>${ph.caption ? `<figcaption>${esc(ph.caption)}</figcaption>` : ''}</figure>` : '';
const productExtras = (p) => {
  if (p.types) return `<section class="section types" aria-labelledby="types-h"><div class="wrap">
  <div class="sec-head"><p class="kicker">SynSil™ hoses</p><h2 id="types-h">Three hose types</h2><p class="lead">All three are platinum-cured silicone. They differ in how the wall is reinforced.</p></div>
  <ul class="type-cards">${p.types.map((t) => `<li class="type-card" id="hose-${t.code.toLowerCase()}"><div class="pframe"><img ${imgAttrs(t.card, '(max-width: 600px) 92vw, (max-width: 1000px) 45vw, 380px')} alt="${esc(t.alt)}" loading="lazy" decoding="async"></div><div class="type-body"><p class="ptile-brand">SynSil™</p><h3 class="card-title">${esc(t.code)}</h3><p class="type-reinf">${esc(t.reinforcement)}</p><ul class="plain-list one">${t.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><a class="text-link" href="/contact/?product=synsil-hoses">Ask about ${esc(t.code)} <span aria-hidden="true">→</span></a></div></li>`).join('')}</ul>
</div></section>`;
  if (p.hose) { const h = p.hose; const m = p.molded; return `<section class="section ca-hose" id="hose-assemblies" aria-labelledby="ca-hose-h"><div class="wrap">
  <div class="sec-head"><p class="kicker">SynSil™ custom assemblies</p><h2 id="ca-hose-h">${esc(h.heading)}</h2><p class="lead">${esc(h.text)}</p></div>
  <div class="split">
    <div class="split-copy"><p>${esc(h.crimp)}</p><ul class="plain-list one check">${h.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><div class="actions"><a class="btn" href="/contact/?product=custom-assemblies">Ask about a hose assembly</a></div></div>
    ${frameFig(h.fittings, 'split-media')}
  </div>
  <ul class="photo-row">${h.photos.map((ph) => `<li>${photoFig(ph, 'pfig-row', '(max-width: 600px) 92vw, (max-width: 1000px) 45vw, 380px')}</li>`).join('')}</ul>
</div></section>
<section class="section ca-molded" id="molded-products" aria-labelledby="ca-mold-h"><div class="wrap">
  <div class="split is-flip">
    <div class="split-copy"><p class="kicker">SynSil™ custom assemblies</p><h2 id="ca-mold-h">${esc(m.heading)}</h2><p class="lead">${esc(m.text)}</p><div class="actions"><a class="btn" href="/contact/?product=custom-assemblies">Ask about a molded part</a></div></div>
    ${frameFig(m.photo, 'split-media')}
  </div>
</div></section>`; }
  return '';
};
for (const p of products) {
  const others = synsilItems.filter((o) => o.enq !== p.slug);
  const sections = [
    ['What it is', paras(p.what)],
    ['Types', p.items ? items(p.items, 'check') + [].concat(p.extraCard || []).map((c) => frameFig(c, 'rail-photo')).join('') : ''],
    ['Specifications', specCard(p.spec)],
    [p.custom ? p.custom.heading : '', p.custom ? items(p.custom.list, 'check') : ''],
    ['Applications', items(p.applications)],
    ['Materials', items(p.materials)],
    ['Options and sizes', items(p.options)],
    ['Documentation and compliance', items(p.documentation, 'one')],
    ['What to include in your enquiry', items(p.inquire, 'check')]
  ]
    .filter(([, content]) => content)
    .map(([h, content]) => `<section><div class="rail"><h2>${h}</h2><div class="rail-body">${content}</div></div></section>`)
    .join('\n');
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: url('/') },
    { '@type': 'ListItem', position: 2, name: 'Solutions', item: url('/solutions/') },
    { '@type': 'ListItem', position: 3, name: p.title.replace('™', ''), item: url(`/solutions/${p.slug}/`) }
  ] };
  add(`/solutions/${p.slug}/`, layout({
    path: `/solutions/${p.slug}/`,
    title: p.title,
    description: p.metaDescription,
    current: '/solutions/',
    extraHead: `<script type="application/ld+json">${JSON.stringify(crumbs)}</script>`,
    body: `
<section class="page-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/solutions/">Solutions</a> / <a href="/solutions/#section-a">SynSil</a> / <span aria-current="page">${esc(p.title)}</span></nav>
    <div class="product-head">
      <div>
        <h1>${esc(p.title).replace(/(\S+-\S+)/g, '<span class="nb">$1</span>')}</h1>
        <p class="lead">${esc(p.lead)}</p>
        ${p.slug === 'synsil-silicone-tubing' ? synComply('sc-prod') : ''}
        <div class="actions"><a class="btn" href="/contact/?product=${p.slug}">Ask about this product</a>${enqBtn(p.slug, 'enq-ghost')}<a class="btn btn-ghost" href="/contact/?product=${p.slug}&amp;topic=documents">Request documents</a></div>
      </div>
      ${productPhoto(p)}
    </div>
  </div>
</section>
<div class="wrap spec">
${sections}
</div>
${productExtras(p)}
<div class="wrap related">
  <h2>More from the SynSil™ range</h2>
  <ul>${others.map((o) => `<li><a href="${o.url}">${esc(o.title)}</a></li>`).join('')}<li><a href="/solutions/sanisure-usa/">SaniSure single-use technologies</a></li></ul>
</div>
<div style="height:var(--section)"></div>
${cta(home.cta, '/contact/', ({ 'gaskets-fittings': 'material', 'custom-assemblies': 'facility' })[p.slug] || '')}`
  }));
}

// About: who we are → what we make → cleanroom and people → quality → inclusion
const ab = pages.about;
const st = Object.fromEntries(ab.story.map((x) => [x.id, x]));
const storySplit = (x, flip, fig) => `<section class="section story" id="${x.id}" aria-labelledby="${x.id}-h"><div class="wrap split${flip ? ' is-flip' : ''}">
  <div class="split-copy" data-reveal><p class="kicker">${esc(x.kicker)}</p><h2 id="${x.id}-h">${esc(x.heading)}</h2>${paras(x.paragraphs)}${x.links ? `<div class="actions">${x.links.map((l, i) => `<a class="btn${i ? ' btn-ghost' : ''}" href="${l.href}">${esc(l.label)}</a>`).join('')}</div>` : ''}</div>
  ${fig}
</div></section>`;
const storyBand = (x) => `<section class="photo-band story-band" id="${x.id}" aria-labelledby="${x.id}-h">${bgImg(x.bg)}<div class="wrap" data-reveal><p class="kicker">${esc(x.kicker)}</p><h2 id="${x.id}-h">${esc(x.heading)}</h2><p class="pb-text">${esc(x.text)}</p>${x.link ? `<div class="actions"><a class="btn btn-ghost" href="${x.link.href}">${esc(x.link.label)}</a></div>` : ''}</div></section>`;
add('/about/', layout({
  path: '/about/',
  title: ab.title,
  description: ab.metaDescription,
  current: '/about/',
  body: `
<section class="page-head photo-head">${bgImg('/images/team/about-head.webp')}<div class="wrap"><h1>${esc(ab.title)}</h1><p class="lead">${esc(ab.lead)}</p></div></section>
<section class="ab-facts" aria-label="Company at a glance"><div class="wrap"><ul class="ab-facts-list">
  <li><strong>${esc(String(site.founded))}</strong><span>Founded</span></li>
  <li><strong>ISO 9001:2015</strong><span>Certified management system</span></li>
  <li><strong>GMP</strong><span>Certificate of compliance for our factory</span></li>
  <li><strong>ISO Class 7</strong><span>Cleanroom plant in Dombivli</span></li>
</ul></div></section>
${storySplit(st['who-we-are'], false, photoFig(st['who-we-are'].photo, 'split-media', '(max-width: 900px) 92vw, 560px'))}
${storySplit(st['what-we-make'], true, frameFig(st['what-we-make'].photo, 'split-media', '(max-width: 900px) 92vw, 560px'))}
<section class="section ab-plant" aria-labelledby="plant-h"><div class="wrap ab-plant-grid">
  <div class="ab-plant-copy" data-reveal>
    <p class="kicker">Inside our plant</p>
    <h2 id="plant-h">Made, inspected and packed by one team</h2>
    <p>Every SynSil™ length is made, checked and packed in our cleanroom plant in Dombivli, by people who work in cleanroom clothing throughout.</p>
    <ol class="ab-steps">
      <li><span>01</span><div><h3>Extrusion and curing</h3><p>Extruded and infrared-cured on an automated, PLC-controlled line.</p></div></li>
      <li><span>02</span><div><h3>Inspection</h3><p>Tubing is checked on a lit inspection table.</p></div></li>
      <li><span>03</span><div><h3>Cleanroom packing</h3><p>Packed in the cleanroom, with every batch traceable.</p></div></li>
    </ol>
  </div>
  <figure class="ab-plant-ph ab-plant-ph-1" data-reveal><img ${imgAttrs('/images/team/team-10-inspection-light-table.webp', '(max-width: 900px) 46vw, 300px')} alt="Team member in cleanroom clothing checking a coil of silicone tubing on a lit inspection table" loading="lazy" decoding="async"><figcaption>Inspection on a lit table.</figcaption></figure>
  <figure class="ab-plant-ph ab-plant-ph-2" data-reveal><img ${imgAttrs('/images/team/team-12-team-discussion.webp', '(max-width: 900px) 46vw, 300px')} alt="Two team members in cleanroom clothing talking beside the production line" loading="lazy" decoding="async"><figcaption>On the production floor.</figcaption></figure>
</div></section>
<section class="ab-duo on-dark" aria-label="Cleanroom and quality">${bgImg('/images/team/about-duo.webp', 'ab-duo-bg')}<div class="wrap ab-duo-grid"><div class="ab-duo-b ab-duo-cleanroom" id="${st.cleanroom.id}" data-reveal><p class="kicker">${esc(st.cleanroom.kicker)}</p><h2 id="${st.cleanroom.id}-h">${esc(st.cleanroom.heading)}</h2><p class="pb-text">${esc(st.cleanroom.text)}</p>${st.cleanroom.link ? `<div class="actions"><a class="btn btn-ghost" href="${st.cleanroom.link.href}">${esc(st.cleanroom.link.label)}</a></div>` : ''}</div><div class="ab-duo-b ab-duo-quality" id="${st.quality.id}" data-reveal><p class="kicker">${esc(st.quality.kicker)}</p><h2 id="${st.quality.id}-h">${esc(st.quality.heading)}</h2><p class="pb-text">${esc(st.quality.text)}</p>${st.quality.link ? `<div class="actions"><a class="btn btn-ghost" href="${st.quality.link.href}">${esc(st.quality.link.label)}</a></div>` : ''}</div></div></section>
<section class="section story story-inclusion" id="inclusion" aria-labelledby="inclusion-h"><div class="wrap"><div class="inc-band" data-reveal>
  <div class="inc-band-copy"><p class="kicker">${esc(st.inclusion.kicker)}</p><h2 id="inclusion-h">${esc(st.inclusion.heading)}</h2><p>${esc(st.inclusion.text)}</p></div>
  <a class="btn" href="${st.inclusion.link.href}">${esc(st.inclusion.link.label)} <span aria-hidden="true">→</span></a>
</div></div></section>
<section class="section ab-values-sec" aria-labelledby="values-h"><div class="wrap">
  <div class="sec-head"><p class="kicker">What guides us</p><h2 id="values-h">Mission, vision and values</h2></div>
  <ul class="ab-values">${ab.values.map((v, i) => `<li data-reveal style="--i:${i}"><span class="ab-v-n" aria-hidden="true">0${i + 1}</span><h3>${esc(v.heading)}</h3><p>${esc(v.text)}</p></li>`).join('')}</ul>
</div></section>
<section class="section ab-company" aria-labelledby="company-h"><div class="wrap ab-company-grid">
  <div class="ab-company-facts" data-reveal>
    <p class="kicker">Company details</p><h2 id="company-h">${esc(site.legalName.text)}</h2>
    <dl class="ab-dl">
      <div><dt>Legal name</dt><dd>${esc(site.legalName.text)}</dd></div>
      <div><dt>CIN</dt><dd class="ab-id">${esc(site.cin)}</dd></div>
      <div><dt>GSTIN</dt><dd class="ab-id">${esc(site.gstin)}</dd></div>
      <div><dt>Registered office</dt><dd>${site.contact.head.lines.map(esc).join(', ')}</dd></div>
      <div><dt>Factory</dt><dd>${site.contact.factory.lines.map(esc).join(', ')}</dd></div>
      <div><dt>Directors</dt><dd>${site.directors.map(esc).join('<br>')}</dd></div>
      <div><dt>Founded</dt><dd>${esc(String(site.founded))}</dd></div>
      <div><dt>Certifications</dt><dd><a href="/quality-support/#certifications">ISO 9001:2015 and GMP</a></dd></div>
    </dl>
  </div>
  <div class="ab-company-where" data-reveal>
    <p class="kicker">Where we work</p><h2 id="where-h">Office in Thane, factory in Dombivli</h2>
    <ul class="ab-locs">
      ${[site.contact.head, site.contact.factory].map((l) => `<li><span class="ab-pin" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.6"/></svg></span><div><h3>${esc(l.name)}</h3><p>${l.lines.map(esc).join(', ')}.</p><p class="ab-map-links"><a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(l.lines.join(', '))}" target="_blank" rel="noopener">Open in Google Maps<span class="sr-only"> (${esc(l.short)}, opens in a new tab)</span></a><a href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent(l.lines.join(', '))}" target="_blank" rel="noopener">Get directions<span class="sr-only"> to the ${esc(l.short.toLowerCase())} (opens in a new tab)</span></a></p></div><div class="ab-map"><iframe title="Map: ${esc(l.short)}" src="https://maps.google.com/maps?q=${encodeURIComponent(l.lines.join(', '))}&amp;output=embed" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div></li>`).join('')}
    </ul>
    <p><a class="text-link" href="/contact/">Send an enquiry <span aria-hidden="true">→</span></a></p>
  </div>
</div></section>
${pendingBlock((st['who-we-are'].items || []).concat([site.legalName]))}
${cta(home.cta)}`
}));

// Quality and support
const q = pages.quality;
add('/quality-support/', layout({
  path: '/quality-support/',
  title: q.title,
  description: q.metaDescription,
  current: '/quality-support/',
  body: `
<section class="page-head photo-head video-head">${bgVideo('fluid', 'bg-head')}<div class="wrap"><h1>${esc(q.title)}</h1><p class="lead">${esc(q.lead)}</p></div></section>
<section class="wrap" style="padding-bottom:var(--section)">
  <h2 class="sr-only">How we support you</h2>
  <div class="pairs">${q.services.map((s) => `<div><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></div>`).join('')}</div>
  <section class="q-certs" id="certifications" aria-labelledby="certs-h">
    <div class="sec-head"><p class="kicker">${esc(q.certifications.kicker)}</p><h2 id="certs-h">${esc(q.certifications.heading)}</h2><p class="lead">${esc(q.certifications.lead)}</p></div>
    <ul class="cert-cards">${q.certifications.list.map((c) => `<li class="cert-card" id="cert-${c.id}">
      <p class="cert-seal" aria-hidden="true"><span>${esc(c.seal)}</span><small>Certified</small></p>
      <div class="cert-body">
        <p class="cert-kind">${esc(c.kind)}</p>
        <h3 class="card-title">${esc(c.name)} <span>${esc(c.subtitle)}</span></h3>
        <p class="cert-scope">${esc(c.scope)}</p>
        <dl class="cert-facts">
          <div><dt>Certificate no.</dt><dd>${esc(c.number)}</dd></div>
          <div><dt>Issued by</dt><dd>${esc(c.issuer)}</dd></div>
          <div><dt>Issued</dt><dd>${esc(c.issued)}</dd></div>
          <div><dt>Valid until</dt><dd>${esc(c.expires)}${c.note ? `<br><small>${esc(c.note)}</small>` : ''}</dd></div>
        </dl>
        <div class="cert-actions"><a class="btn btn-ghost btn-small" href="/contact/?topic=documents">Request a copy</a>${extLink({ url: c.verify.url, label: `Verify at ${c.verify.label}` })}</div>
      </div>
    </li>`).join('')}</ul>
  </section>
  <div class="q-trace" id="traceability">
    <div><h2>${esc(q.traceability.heading)}</h2><p class="lead">${esc(q.traceability.text)}</p><ul class="plain-list one check">${q.traceability.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><div class="actions"><a class="btn" href="/contact/?topic=documents">Request documents</a></div></div>
    ${photoFig(q.traceability.photo, 'portrait', '(max-width: 760px) 70vw, 340px')}
  </div>
  <div class="q-handling">${photoFig(q.handling.photo, '', '(max-width: 900px) 92vw, 620px')}<div><h2>${esc(q.handling.heading)}</h2><p>${esc(q.handling.text)}</p></div></div>
  <div class="spec" style="margin-top:clamp(2rem,5vw,4rem)">
    <section><div class="rail"><h2>${esc(q.needHeading)}</h2><div class="rail-body"><ul class="plain-list one check">${q.need.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div></div></section>
  </div>
</section>
${pendingBlock(q.items)}
${cta(home.cta)}`
}));

// Roshini Foundation (photos and video come from content/roshni.json; each has its own on/off switch)
const rp = pages.roshni;
const rLead = roshniItem('roshni-03');
const rSecond = roshniItem('roshni-02');
const rVideo = roshniItem('garba');
const rThird = roshniItem('roshni-01');
add('/roshini-foundation/', layout({
  path: '/roshini-foundation/',
  title: rp.title,
  description: rp.metaDescription,
  current: '/roshini-foundation/',
  body: `
<section class="rp-hero on-dark">
  <div class="wrap rp-hero-grid${rLead ? '' : ' no-photo'}">
    <div class="rp-hero-copy">
      <p class="kicker">Community</p>
      <h1>${esc(rp.title)}</h1>
      <p class="lead">${esc(rp.lead)}</p>
      <div class="actions"><a class="btn" href="#about-roshini">About the foundation</a>${rVideo ? '<a class="btn btn-ghost" href="#garba">Watch the Garba celebration</a>' : ''}</div>
    </div>
    ${rLead ? `<figure class="rp-lead"><img ${imgAttrs(roshniSrc(rLead), '(max-width: 900px) 92vw, 640px')} alt="${esc(rLead.alt)}" loading="eager" decoding="async">${rLead.caption ? `<figcaption>${esc(rLead.caption)}</figcaption>` : ''}</figure>` : ''}
  </div>
</section>
<section class="rp-about on-dark section" id="about-roshini" aria-labelledby="roshini-h">
  <div class="wrap rp-about-grid${rSecond ? ' has-photo' : ''}">
    <div class="rp-about-copy">
      <p class="roshini-badge">${esc(roshni.founded)}</p>
      <h2 id="roshini-h">${esc(roshni.name)}</h2>
      <p class="roshini-sub">${esc(roshni.place)} · ${esc(roshni.meaning)}</p>
      <p>${esc(rp.about)}</p>
      <h3>${esc(rp.partnership.heading)}</h3>
      <p>${esc(rp.partnership.text)}</p>
      ${roshni.contact ? `<div class="rp-contact"><p class="rp-contact-label">${esc(roshni.contact.label)}</p><p class="rp-contact-name">${esc(roshni.contact.name)}</p><a class="rp-contact-tel" href="tel:${esc(roshni.contact.tel)}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>${esc(roshni.contact.phone)}</a></div>` : ''}
    </div>
    ${rSecond ? `<figure class="rp-second"><img ${imgAttrs(roshniSrc(rSecond), '(max-width: 900px) 92vw, 460px')} alt="${esc(rSecond.alt)}" loading="lazy" decoding="async">${rSecond.caption ? `<figcaption>${esc(rSecond.caption)}</figcaption>` : ''}</figure>` : ''}
  </div>
</section>
${rThird ? `<section class="rp-wide on-dark" aria-label="Celebrating together"><div class="wrap"><figure class="rp-third"><img ${imgAttrs(roshniSrc(rThird), '(max-width: 1100px) 92vw, 1100px')} alt="${esc(rThird.alt)}" loading="lazy" decoding="async">${rThird.caption ? `<figcaption>${esc(rThird.caption)}</figcaption>` : ''}</figure></div></section>` : ''}
${rVideo ? `<section class="rp-video section on-dark" id="garba" aria-labelledby="garba-h">
  <div class="wrap">
    <h2 id="garba-h">${esc(rVideo.heading)}</h2>
    <div class="vposter">
      <img ${imgAttrs(roshniSrc(rVideo, 'poster'), '(max-width: 900px) 92vw, 960px')} alt="${esc(rVideo.alt)}" loading="lazy" decoding="async">
      <button type="button" class="vplay" aria-label="Play Garba celebration video" data-video-open="/images/roshni/${esc(rVideo.file)}" data-video-720="/images/roshni/${esc(rVideo.file.replace(/\.mp4$/, '-720.mp4'))}" data-video-480="/images/roshni/${esc(rVideo.file.replace(/\.mp4$/, '-480.mp4'))}" aria-haspopup="dialog"><span aria-hidden="true"></span></button>
    </div>
    <p class="vcaption">${esc(rVideo.caption)}</p>
  </div>
  <dialog class="vmodal" aria-label="${esc(rVideo.heading)}" data-video-modal>
    <div class="vmodal-box">
      <button type="button" class="vmodal-close" aria-label="Close video" data-video-close><span aria-hidden="true">×</span></button>
      <div class="vmodal-frame"><video preload="none" playsinline controls></video><div class="vmodal-status" aria-live="polite"><span class="vspin" aria-hidden="true"></span><span class="vmsg"></span></div></div>
      <p class="vcaption">${esc(rVideo.caption)}</p>
    </div>
  </dialog>
</section>` : ''}
<section class="rp-engage section" id="engage">
  <div class="wrap">
    <div class="why-head"><p class="kicker">In practice</p><h2>How we spend time together</h2></div>
    <ul class="rp-cards">${rp.engage.map((x) => `<li><span class="inc-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${incIcons[x.icon]}</svg></span><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></li>`).join('')}</ul>
    <p class="rp-close">${esc(rp.closing)}</p>
  </div>
</section>
${pendingBlock(rp.contactPending)}
${cta(home.cta)}`
}));

// Contact
const ct = pages.contact;
const interestOptions = ct.interestOptions.map((o) => `<option value="${o.value}">${esc(o.label)}</option>`).join('');
const mapQ = (lines) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lines.join(', '))}`;
const mapEmbed = (name, lines) => `<div class="contact-map"><iframe title="Map to ${esc(name)}" src="https://maps.google.com/maps?q=${encodeURIComponent(lines.join(', '))}&amp;output=embed" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`;
add('/contact/', layout({
  path: '/contact/',
  title: ct.title,
  description: ct.metaDescription,
  current: '/contact/',
  body: `
<section class="page-head"><div class="wrap"><h1>${esc(ct.title)}</h1><p class="lead">${esc(ct.lead)}</p></div></section>
<section class="wrap" style="padding-bottom:var(--section)">
  <div class="contact-grid">
    <div>
${enquiryForm()}
    </div>
    <aside class="details" aria-label="Contact details">
      <h2>Email</h2>
      <p><a href="mailto:${site.contact.email}">${esc(site.contact.email).replace("@", "@<wbr>")}</a></p>
      <h2>Phone</h2>
      <p>${site.contact.phones.map(phoneLink).join('<br>')}</p>
      <h2>LinkedIn</h2>
      <p>${liLink('Synergy Mechanics Private Limited')}</p>
      <h2>Quotations</h2>
      <p>Valid for 30 days. Freight and packaging extra. <a href="/terms/#quotations">Quotation terms</a></p>
      <h2>${esc(site.contact.head.name)}</h2>
      <address>${site.contact.head.lines.map(esc).join('<br>')}</address>
      <h2>${esc(site.contact.factory.name)}</h2>
      <address>${site.contact.factory.lines.map(esc).join('<br>')}</address>
    </aside>
  </div>
</section>`
}));


// Resources (brochures and documents)
const dlDir = join(ROOT, 'public/downloads');
const prettyName = (f) => f.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase());
const guessType = (f) => (/data[- _]?sheet/i.test(f) ? 'Datasheets' : /cata?logue?/i.test(f) ? 'Catalogues' : /(quality|certificate|iso|gmp|validation)/i.test(f) ? 'Quality' : /form/i.test(f) ? 'Forms' : 'Documents');
const fmtSize = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const listed = dl.documents.filter((d) => d.file && existsSync(join(ROOT, 'public', d.file.replace(/^\//, ''))));
const listedFiles = new Set(listed.map((d) => d.file.replace(/^\/downloads\//, '')));
const dropped = existsSync(dlDir)
  ? readdirSync(dlDir).filter((f) => /\.(pdf|docx?|xlsx?|zip)$/i.test(f) && !listedFiles.has(f)).map((f) => ({ title: prettyName(f), type: guessType(f), file: `/downloads/${f}` }))
  : [];
const docs = [...listed, ...dropped].map((d) => ({ ...d, size: fmtSize(statSync(join(ROOT, 'public', d.file.replace(/^\//, ''))).size), ext: d.file.split('.').pop().toUpperCase() }));
const docTypes = [...new Set(docs.map((d) => d.type))];
const requestLinks = catalog.map((c) => `<li><a href="/contact/?product=${esc(c.enq)}&amp;topic=documents">${esc(c.title)}</a></li>`).join('');
add('/resources/', layout({
  path: '/resources/',
  title: dl.title,
  description: dl.metaDescription,
  current: '/resources/',
  body: `
<section class="page-head"><div class="wrap"><h1>${esc(dl.title)}</h1><p class="lead">${esc(dl.lead)}</p></div></section>
<section class="wrap dl-section" id="brochure" aria-labelledby="brochure-h">
  <div class="dl-brochure">
    <div class="dl-brochure-copy">
      <p class="kicker">Brochure</p>
      <h2 id="brochure-h">${esc(dl.brochure.title)}</h2>
      <p>${esc(brochureReady ? dl.brochure.text : dl.brochure.soon)}</p>
      ${brochureReady ? '' : '<p class="dl-note">Your details go to our team, and we will email the brochure as soon as it is published.</p>'}
    </div>
    <div class="dl-brochure-form">
      <div id="brochure-ok" class="status status-ok" role="status" tabindex="-1" hidden>
        <h2>Thank you</h2>
        <div data-brochure-ready hidden><p>Your brochure is ready. The link works for the next 15 minutes; request it again if it expires.</p><p><a class="btn" data-brochure-link href="#" download>Download the brochure (PDF)</a></p></div>
        <p data-brochure-queued hidden>We received your details. We will email the brochure to the address you gave as soon as it is ready.</p>
      </div>
      <div id="brochure-error" class="status status-error" role="alert" tabindex="-1" hidden><h2>Request not sent</h2><p></p></div>
      <form id="brochure-form" class="form" method="post" action="${site.formEndpoint}" novalidate data-fallback="${esc(fallbackText)}">
        <input type="hidden" name="interest" value="brochure"><input type="hidden" name="brochure" value="true"><input type="hidden" name="message" value="Brochure request from the Resources page.">
        <div class="form-row">
          <div class="field"><label for="b-name">Full name <span class="hint">(required)</span></label><input id="b-name" name="name" type="text" autocomplete="name" required maxlength="120"><p class="error" id="b-name-error" hidden></p></div>
          <div class="field"><label for="b-email">Email <span class="hint">(required)</span></label><input id="b-email" name="email" type="email" autocomplete="email" required maxlength="200"><p class="error" id="b-email-error" hidden></p></div>
        </div>
        <div class="form-row">
          <div class="field"><label for="b-company">Company</label><input id="b-company" name="company" type="text" autocomplete="organization" maxlength="160"></div>
          <div class="field"><label for="b-phone">Phone</label><input id="b-phone" name="phone" type="tel" autocomplete="tel" maxlength="40"></div>
        </div>
        <div class="hp" aria-hidden="true"><label>Leave this field empty<input type="text" name="hp_field" tabindex="-1" autocomplete="off"></label></div>
        <div><button class="btn" type="submit">${brochureReady ? 'Get the brochure' : 'Request the brochure'}</button></div>
        <p class="dl-fine">We use your details only to answer this request. <a href="/privacy/">Privacy policy</a></p>
      </form>
    </div>
  </div>
</section>
<section class="wrap dl-section" aria-labelledby="docs-h">
  <h2 id="docs-h">Product documents</h2>
  ${docs.length ? `
  <div class="dl-tools js-only">${['All', ...docTypes].map((t, i) => `<button type="button" class="chip${i === 0 ? ' is-on' : ''}" data-doc-cat="${esc(t)}" aria-pressed="${i === 0}">${esc(t)}</button>`).join('')}</div>
  <ul class="dl-grid">${docs.map((d) => `<li class="dl-card" data-doc-type="${esc(d.type)}"><span class="dl-ext">${esc(d.ext)}</span><div><h3>${esc(d.title)}</h3><p>${esc(d.type)} · ${esc(d.size)}</p></div><a class="btn btn-ghost" href="${esc(d.file)}" download>Download</a></li>`).join('')}</ul>`
  : `<div class="dl-empty"><p><strong>No documents are published here yet.</strong> Datasheets and quality documents are issued per product, so ask for the ones you need and we will send them.</p></div>`}
  <h3 class="dl-req-h">Request a product document</h3>
  <p class="dl-req-t">${esc(dl.requestText)}</p>
  <ul class="dl-req">${requestLinks}</ul>
</section>`
}));

// Search (results are filled in by the script from /search-index.json)
const sp = pages.search;
add('/search/', layout({
  path: '/search/',
  title: sp.title,
  description: sp.metaDescription,
  noindex: true,
  body: `
<section class="page-head"><div class="wrap"><h1>${esc(sp.title)}</h1><p class="lead">${esc(sp.lead)}</p>
<form class="search-page-form" role="search" action="/search/" method="get" data-search-page><label class="sr-only" for="sp-q">Search products and pages</label><input id="sp-q" name="q" type="search" placeholder="For example: silicone, hose, gasket, filling" autocomplete="off"><button class="btn" type="submit">Search</button></form></div></section>
<section class="wrap" style="padding-bottom:var(--section)"><p class="search-count" aria-live="polite" data-search-count></p><ul class="search-list" data-search-list></ul>
<noscript><p>Search needs JavaScript. Browse <a href="/solutions/">all solutions</a> instead.</p></noscript></section>`
}));

// Legal pages (content/pages.json: privacy and terms; facts from the company's requirements, Dec 2026)
const pc = site.privacyContact;
const legalSection = (sec) => `<section class="legal-sec"${sec.id ? ` id="${sec.id}"` : ''}><h2>${esc(sec.heading)}</h2>${(sec.paragraphs || []).map((x) => `<p>${esc(x)}</p>`).join('')}${sec.list ? `<${sec.ordered ? 'ol' : 'ul'}>${sec.list.map((x) => `<li>${esc(x)}</li>`).join('')}</${sec.ordered ? 'ol' : 'ul'}>` : ''}${(sec.after || []).map((x) => `<p>${esc(x)}</p>`).join('')}${sec.contact ? `<address class="legal-contact"><strong>${esc(pc.name)}</strong>, ${esc(pc.role)}<br>${esc(site.legalName.text)}<br>${site.contact.head.lines.map(esc).join('<br>')}<br>Email: <a href="mailto:${pc.email}">${esc(pc.email)}</a></address>` : ''}${sec.email ? `<p><a href="mailto:${site.contact.email}">${esc(site.contact.email).replace("@", "@<wbr>")}</a></p>` : ''}</section>`;
for (const key of ['privacy', 'terms']) {
  const l = pages[key];
  const other = key === 'privacy' ? { href: '/terms/', label: 'Terms and conditions' } : { href: '/privacy/', label: 'Privacy policy' };
  add(`/${key}/`, layout({
    path: `/${key}/`,
    title: l.title,
    description: l.metaDescription,
    body: `
<section class="page-head"><div class="wrap"><h1>${esc(l.title)}</h1><p class="legal-meta">${esc(site.legalName.text)} · Last updated ${esc(l.updated)}</p></div></section>
<section class="wrap legal" style="padding-bottom:var(--section)">
  <p class="lead">${esc(l.intro)}</p>
  ${l.sections.map(legalSection).join('')}
  <p class="legal-also">See also: <a href="${other.href}">${other.label}</a></p>
</section>`
  }));
}

// 404
const nf = pages.notFound;
const notFoundHtml = layout({
  path: '/404.html',
  title: nf.title,
  description: nf.text,
  noindex: true,
  body: `
<section class="page-head"><div class="wrap"><h1>${esc(nf.title)}</h1><p class="lead">${esc(nf.text)}</p>
<div class="actions"><a class="btn" href="/">Go to the home page</a><a class="btn btn-ghost" href="/solutions/">See solutions</a><a class="btn btn-ghost" href="/contact/">Contact us</a></div></div></section>
<div style="height:var(--section)"></div>`
});

/* ---------- write ---------- */
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
/* Trademark mark after every SynSil and Synergy Mechanics, and the registered mark after every SaniSure in visible text, alt text and labels.
   Tags, URLs, scripts and styles are left alone. Already-marked names are skipped. */
const TM = /\b(SynSil)(?!™)/g;
const REG = /\bSaniSure(?![®™])/g;
const ATTR = /\b(alt|aria-label|title|content|placeholder|data-titles)="([^"]*)"/g;
function withTm(html) {
  let skip = false, plain = false;
  return html
    .split(/(<[^>]+>)/)
    .map((chunk) => {
      if (chunk.startsWith('<')) {
        const t = /^<\/?\s*([a-zA-Z0-9]+)/.exec(chunk);
        const name = t ? t[1].toLowerCase() : '';
        if (name === 'script' || name === 'style') skip = !chunk.startsWith('</');
        if (name === 'title' || name === 'textarea' || name === 'option') plain = !chunk.startsWith('</');
        return chunk.replace(ATTR, (m, k, v) => `${k}="${v.replace(TM, '$1™').replace(REG, 'SaniSure®').replace(/synergy mechanics/gi, 'SYNERGY Mechanics')}"`);
      }
      if (skip) return chunk;
      const t2 = chunk.replace(TM, '$1™').replace(REG, 'SaniSure®').replace(/synergy mechanics/gi, 'SYNERGY Mechanics');
      const SMN = '<span class="sm-syn">SYNERGY</span> Mechanics';
      return plain ? t2 : t2
        .replace(/SYNERGY Mechanics™?( Private Limited| Pvt\.? Ltd\.?)?/g, (m, legal) => legal ? `<span class="sm-name sm-legal"><span class="sm-nw">${SMN}</span>${legal}</span>` : `<span class="sm-name">${SMN}</span>`)
        .replace(/SynSil™/g, '<span class="ss">SynSil™</span>')
        .replace(/SaniSure®/g, '<span class="sn">SaniSure®</span>');
    })
    .join('');
}
for (const pg of out) {
  const dir = pg.path === '/' ? OUT : join(OUT, pg.path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), withTm(pg.html));
}
writeFileSync(join(OUT, '404.html'), withTm(notFoundHtml));

mkdirSync(join(OUT, 'css'), { recursive: true });
mkdirSync(join(OUT, 'js'), { recursive: true });
// Minify CSS: strip comments and redundant whitespace (strings and calc() spacing are preserved)
const minifyCss = (css) => css
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, ' ')
  .replace(/\s*([{};,>])\s*/g, '$1')
  .replace(/;}/g, '}')
  .replace(/\s*!important/g, '!important')
  .trim();
writeFileSync(join(OUT, 'css/main.css'), minifyCss(readFileSync(join(ROOT, 'src/main.css'), 'utf8')));
cpSync(join(ROOT, 'src/main.js'), join(OUT, 'js/main.js'));
cpSync(join(ROOT, 'src/flag.js'), join(OUT, 'js/flag.js'));
if (existsSync(join(ROOT, 'public'))) cpSync(join(ROOT, 'public'), OUT, { recursive: true });
// Roshini media: only items switched on in content/roshni.json are published, so a switched-off photo cannot be reached by URL either
mkdirSync(join(OUT, 'images/roshni'), { recursive: true });
for (const it of roshniOn) {
  for (const f of [it.file, it.poster].filter(Boolean)) {
    const variants = [f, f.replace(/\.webp$/, '-800.webp'), f.replace(/\.mp4$/, '-720.mp4'), f.replace(/\.mp4$/, '-480.mp4')];
    for (const v of variants) if (existsSync(join(ROOT, 'media-private/roshni', v))) cpSync(join(ROOT, 'media-private/roshni', v), join(OUT, 'images/roshni', v));
  }
}
// Site search index
const tmText = (t) => String(t).replace(TM, '$1™').replace(REG, 'SaniSure®');
const stripTags = (h) => h.replace(/<(script|style|svg|nav|header|footer)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const index = [
  ...catalog.map((c) => ({ t: tmText(c.title), u: c.url, d: tmText(c.lead), k: (c.brand + ' ' + c.kw).toLowerCase(), g: 'Product' })),
  ...out.filter((pg) => !['/search/', '/privacy/', '/terms/'].includes(pg.path) && !catalog.some((c) => c.url === pg.path)).map((pg) => {
    const title = (pg.html.match(/<title>([^<|]*)/) || [, pg.path])[1].trim();
    const desc = (pg.html.match(/<meta name="description" content="([^"]*)"/) || [, ''])[1];
    const main = (pg.html.match(/<main[^>]*>([\s\S]*?)<\/main>/) || [, ''])[1];
    return { t: tmText(title), u: pg.path, d: tmText(desc), k: stripTags(main).toLowerCase().slice(0, 2500), g: 'Page' };
  })
];
writeFileSync(join(OUT, 'search-index.json'), JSON.stringify(index));
// Old addresses keep working
writeFileSync(join(OUT, '_redirects'), [
  '/downloads /resources/ 301', '/downloads/ /resources/ 301',
  '/inclusion /roshini-foundation/ 301', '/inclusion/ /roshini-foundation/ 301',
  '/solutions/synsil /solutions/#section-a 301', '/solutions/synsil/ /solutions/#section-a 301',
  '/solutions/pumps-pump-tubing /solutions/arai-pumps/ 301', '/solutions/pumps-pump-tubing/ /solutions/arai-pumps/ 301',
  '/solutions/pharma-grade-tubing /solutions/sanisure-usa/#tubing 301', '/solutions/pharma-grade-tubing/ /solutions/sanisure-usa/#tubing 301',
  '/solutions/mixing /solutions/sanisure-usa/#mixed4sure 301', '/solutions/mixing/ /solutions/sanisure-usa/#mixed4sure 301',
  '/custom-orders /solutions/custom-assemblies/ 301', '/custom-orders/ /solutions/custom-assemblies/ 301',
  '/solutions/hose-assemblies /solutions/custom-assemblies/#hose-assemblies 301', '/solutions/hose-assemblies/ /solutions/custom-assemblies/#hose-assemblies 301'
].join('\n') + '\n');

const indexable = out.filter((p) => !['/search/'].includes(p.path));
if (PREVIEW) {
  writeFileSync(join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
} else {
  writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /private-downloads/\n\nSitemap: ${site.domain}/sitemap.xml\n`);
  writeFileSync(
    join(OUT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable
      .map((p) => `  <url><loc>${url(p.path)}</loc><lastmod>${today}</lastmod></url>`)
      .join('\n')}\n</urlset>\n`
  );
}

console.log(`${PREVIEW ? 'Preview' : 'Production'} build: ${out.length + 1} pages -> ${OUT}`);
