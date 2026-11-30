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

const pendingIn = (sections) => sections.flatMap((s) => (s.items || []).filter(isPending));

const url = (path) => `${site.domain}${path}`;
const phonesText = site.contact.phones.map((p) => p.label).join(' or ');
const fallbackText = `email ${site.contact.email} or call ${phonesText}.`;

/* ---------- layout ---------- */
function layout({ path, title, description, body, noindex = false, ogTitle, extraHead = '', current = '' }) {
  const fullTitle = path === '/' ? `${site.name} | ${site.tagline}` : `${title} | ${site.name}`;
  const robots = PREVIEW || noindex ? '<meta name="robots" content="noindex,nofollow">' : '';
  const snList = (p) => (['pharma-grade-tubing', 'hose-assemblies'].includes(p.slug) ? clean(p.materials) : clean(p.options)).filter((t) => t.length <= 36).slice(0, 6);
  const snFam = (p) => `<li><a class="sn-fam" href="/solutions/${p.slug}/"><span class="sn-thumb"><img ${imgAttrs(productImage(p.slug), '96px')} alt="" width="96" height="72" loading="lazy" decoding="async"></span><span class="sn-ft"><b>${esc(p.title)}</b><em>${esc(p.lead)}</em></span></a><ul class="sn-mats">${snList(p).map((t) => `<li><a href="/solutions/${p.slug}/">${esc(t)}</a></li>`).join('')}</ul></li>`;
  const snItem = (name, kicker, href, fams, allLabel, web) => `<li class="sn-item"><a class="sn-link" href="${href}"><b>${esc(name)}</b><small>${esc(kicker)}</small></a><button class="sn-toggle" type="button" aria-expanded="false" aria-label="Show ${esc(name)} products"><span aria-hidden="true"></span></button><div class="sn-panel"><p class="sn-title">${esc(name)} products</p><ul class="sn-fams">${fams.map(snFam).join('')}</ul><a class="sn-all" href="${href}">${esc(allLabel)} <span aria-hidden="true">→</span></a>${web ? extLink(web, 'sn-ext') : ''}</div></li>`;
  const menu = `<div class="subnav" id="subnav-solutions" data-subnav>
        <div class="sn-col"><ul class="sn-list">${brandData.brands.map((b) => snItem(b.name, b.kicker, `/solutions/${b.slug}/`, b.families.map((x) => bySlug[x]), `See all ${b.name}`, b.website)).join('')}</ul><a class="sn-allsol" href="/solutions/">All solutions <span aria-hidden="true">→</span></a></div>
      </div>`;
  const nav = site.nav
    .map((n) => n.href === '/solutions/'
      ? `<li class="has-sub" data-has-sub><a href="${n.href}"${current === n.href ? ' aria-current="page"' : ''}>${esc(n.label)}</a><button class="sub-toggle" type="button" aria-expanded="false" aria-controls="subnav-solutions" aria-label="Show ${esc(n.label)} menu"><span aria-hidden="true"></span></button>${menu}</li>`
      : `<li><a href="${n.href}"${current === n.href ? ' aria-current="page"' : ''}>${esc(n.label)}</a></li>`)
    .join('');
  const solLinks = brandData.brands.map((b) => `<li><a href="/solutions/${b.slug}/">${esc(b.name)}</a></li>`).join('') + products.map((p) => `<li><a href="/solutions/${p.slug}/">${esc(p.title)}</a></li>`).join('');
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
<meta name="theme-color" content="#092b31">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/Inter-Medium.woff" as="font" type="font/woff" crossorigin>
<link rel="preload" href="/fonts/Lora-Variable.woff" as="font" type="font/woff" crossorigin>
<script src="/js/flag.js?v=${assetVer}"></script>
<script type="speculationrules">{"prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":["/private-downloads/*","/api/*"]}},{"not":{"selector_matches":"[download], [target=_blank]"}}]},"eagerness":"moderate"}]}</script>
<link rel="stylesheet" href="/css/main.css?v=${assetVer}">
${path === '/' ? '<link rel="preload" href="/media/coil-p-poster.jpg" as="image" media="(max-width: 760px) and (orientation: portrait)" fetchpriority="high"><link rel="preload" href="/media/coil-poster.jpg" as="image" media="not all and (max-width: 760px) and (orientation: portrait)" fetchpriority="high">' : ''}
<meta name="sm-products" content="${esc(JSON.stringify(enqTitles))}">
${extraHead}
</head>
<body>
<a class="skip-link" href="#main">Skip to main content</a>
${PREVIEW ? '<div class="preview-bar">Preview build. Dashed items are waiting for company confirmation and are not in the public site.</div>' : ''}
<header class="site-header">
  <div class="wrap header-row">
    <a class="brand" href="/" aria-label="Synergy Mechanics home">${logoSvg()}</a>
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
          <li><a href="/downloads/">Downloads</a></li>
          <li><a href="/inclusion/">Inclusion and community</a></li>
          <li><a href="/contact/">Contact</a></li>
          <li>${extLink({ url: brandData.brands.find((x) => x.website).website.url, label: 'SaniSure website' })}</li>
        </ul>
      </div>
      <div>
        <h2>Get in touch</h2>
        <address>
          ${site.contact.head.lines.map(esc).join('<br>')}
        </address>
        <ul style="margin-top:.75rem">
          ${site.contact.phones.map((p) => `<li><a href="tel:${p.tel}">${esc(p.label)}</a></li>`).join('')}
          <li><a href="mailto:${site.contact.email}">${esc(site.contact.email)}</a></li>
        </ul>
      </div>
    </div>
    <div class="footer-base">
      <span>&copy; ${year} ${esc(site.name)}. All rights reserved.</span>
      <ul>
        <li><a href="/privacy/">Privacy policy</a></li>
        <li><a href="/terms/">Terms of service</a></li>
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
  ${bg ? bgPhoto(bg, 'bg-cta-photo') : bgVideo('hall', 'bg-cta')}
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

const completeProductImages = {
  'pharma-grade-tubing': '/images/products/pharma-grade-tubing-complete.webp',
  'synsil-silicone-tubing': '/images/products/synsil-silicone-tubing-complete.webp',
  'mixing': '/images/products/mixing-complete.webp',
  'pumps-pump-tubing': '/images/products/pumps-pump-tubing-complete.webp',
  'hose-assemblies': '/images/products/hose-assemblies-complete.webp'
};
const productImage = (slug) => (media.main[slug] && media.main[slug].src) || completeProductImages[slug] || `/images/products/${slug}-cutout.webp`;
const isPhoto = (slug) => !!media.main[slug];


// Share card per page: /og/<slug>.jpg when one was rendered (scripts/make-og.py), else the home card
const ogFor = (path) => {
  const seg = path.split('/').filter(Boolean);
  const key = seg.length ? seg[seg.length - 1] : 'home';
  return existsSync(join(ROOT, 'public/og', `${key}.jpg`)) ? `/og/${key}.jpg` : '/og/home.jpg';
};
// Responsive images: when a smaller variant (-480 or -800) exists next to an image, offer both
const imgAttrs = (src, sizes) => {
  const m = /^(.*)\.webp$/.exec(src || '');
  if (m) {
    for (const w of [480, 800]) {
      const small = `${m[1]}-${w}.webp`;
      if (existsSync(join(ROOT, 'public', small))) {
        const full = src.includes('/factory/') ? 1600 : (src.includes('/solutions/') ? 1536 : 1200);
        return `src="${esc(src)}" srcset="${esc(small)} ${w}w, ${esc(src)} ${full}w" sizes="${sizes}"`;
      }
    }
  }
  return `src="${esc(src)}"`;
};
const productPhoto = (slug, caption) => `
<figure class="product-photo${isPhoto(slug) ? " is-real" : ""}">
  <div class="product-photo-stage" data-tilt-view><img ${imgAttrs(productImage(slug), '(max-width: 1000px) 90vw, 560px')} alt="${isPhoto(slug) ? esc(media.main[slug].alt) : ''}" loading="eager" decoding="async"></div>
  <figcaption>${esc(caption || (isPhoto(slug) ? 'Photograph of a Synergy Mechanics product.' : 'Illustrative concept image, not a photograph of an actual Synergy Mechanics product.'))}</figcaption>
</figure>`;
const bgVideo = (name, cls = '') => `<div class="bg-video ${cls}" aria-hidden="true" style="--poster:url(/media/${name}-poster.jpg);--poster-p:url(/media/${name}-p-poster.jpg)"><video muted loop playsinline preload="none" tabindex="-1" disablepictureinpicture disableremoteplayback data-bg-video data-src="/media/${name}.mp4" data-src-sm="/media/${name}-sm.mp4" data-src-p="/media/${name}-p.mp4"></video></div>`;
const photoGallery = (slug) => { const g = media.gallery[slug]; return g && g.length > 1 ? `<section class="wrap photos" aria-labelledby="photos-${slug}"><h2 id="photos-${slug}">Photographs</h2><ul class="photo-grid">${g.map((p) => `<li><figure><img ${imgAttrs(p.src, '(max-width: 600px) 90vw, (max-width: 1000px) 45vw, 300px')} alt="${esc(p.alt)}" loading="lazy" decoding="async"><figcaption>${esc(p.caption)}</figcaption></figure></li>`).join('')}</ul></section>` : ''; };
const bgPhoto = (key, cls = '') => `<div class="bg-photo ${cls}" aria-hidden="true"><img ${imgAttrs(media.backgrounds[key], '100vw')} alt="" loading="lazy" decoding="async"></div>`;
const photoBand = (key, kicker, text) => `<section class="photo-band" aria-label="${esc(kicker)}">${bgPhoto(key)}<div class="wrap"><p class="kicker">${esc(kicker)}</p><p class="pb-text">${esc(text)}</p></div></section>`;

/* ---------- fluid path (order: prepare, move, carry, join, connect) ---------- */
const pathOrder = ['mixing', 'pumps-pump-tubing', 'pharma-grade-tubing', 'synsil-silicone-tubing', 'gaskets-fittings', 'hose-assemblies'];
const bySlug = Object.fromEntries(products.map((p) => [p.slug, p]));
const iconFor = (p) => icons[p.art] || '';

function pathDiagram() {
  const nodes = pathOrder
    .map((slug) => bySlug[slug])
    .map((p) => `<li><a href="/solutions/${p.slug}/"><span class="node">${iconFor(p)}</span><span class="label">${esc(p.short)}</span></a></li>`)
    .join('');
  return `<ol class="path" aria-label="Solution families, shown in the order they appear along a typical fluid path">
    <svg class="path-ribbon path-ribbon-wide" viewBox="0 0 1200 92" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs><linearGradient id="ribbon-surface" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1f1ec"/><stop offset=".2" stop-color="#c4cbbf"/><stop offset=".5" stop-color="#8aa39d"/><stop offset=".8" stop-color="#47686a"/><stop offset="1" stop-color="#6f8f8a"/></linearGradient><linearGradient id="ribbon-glint"><stop stop-color="#eeeee8"/><stop offset=".45" stop-color="#ffffff"/><stop offset="1" stop-color="#f1f1ec"/></linearGradient></defs>
      <path class="ribbon-shadow" d="M25 39 C80 39 95 18 155 18 S230 50 265 39 S340 20 395 29 S470 51 505 39 S580 18 635 29 S710 51 745 39 S820 18 875 29 S950 51 985 39 S1060 18 1175 39"/>
      <path class="ribbon-body" d="M25 35 C80 35 95 14 155 14 S230 46 265 35 S340 16 395 25 S470 47 505 35 S580 14 635 25 S710 47 745 35 S820 14 875 25 S950 47 985 35 S1060 14 1175 35"/>
      <path class="ribbon-edge" d="M25 31 C80 31 95 10 155 10 S230 42 265 31 S340 12 395 21 S470 43 505 31 S580 10 635 21 S710 43 745 31 S820 10 875 21 S950 43 985 31 S1060 10 1175 31"/>
      <path class="ribbon-runner" d="M25 35 C80 35 95 14 155 14 S230 46 265 35 S340 16 395 25 S470 47 505 35 S580 14 635 25 S710 47 745 35 S820 14 875 25 S950 47 985 35 S1060 14 1175 35"/>
      <path class="ribbon-current" d="M25 35 C80 35 95 14 155 14 S230 46 265 35 S340 16 395 25 S470 47 505 35 S580 14 635 25 S710 47 745 35 S820 14 875 25 S950 47 985 35 S1060 14 1175 35"/>
      <path class="ribbon-current ribbon-current-2" d="M25 35 C80 35 95 14 155 14 S230 46 265 35 S340 16 395 25 S470 47 505 35 S580 14 635 25 S710 47 745 35 S820 14 875 25 S950 47 985 35 S1060 14 1175 35"/>
      <path class="ribbon-bubbles" d="M25 35 C80 35 95 14 155 14 S230 46 265 35 S340 16 395 25 S470 47 505 35 S580 14 635 25 S710 47 745 35 S820 14 875 25 S950 47 985 35 S1060 14 1175 35"/>
    </svg>
    <svg class="path-ribbon path-ribbon-tall" viewBox="0 0 124 600" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs><linearGradient id="ribbon-surface-tall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f1f1ec"/><stop offset=".2" stop-color="#c4cbbf"/><stop offset=".5" stop-color="#8aa39d"/><stop offset=".8" stop-color="#47686a"/><stop offset="1" stop-color="#6f8f8a"/></linearGradient><linearGradient id="ribbon-glint-tall"><stop stop-color="#eeeee8"/><stop offset=".45" stop-color="#ffffff"/><stop offset="1" stop-color="#f1f1ec"/></linearGradient></defs>
      <path class="ribbon-shadow" d="M32.0 0 L33.5 10 L37.7 20 L44.4 30 L52.7 40 L62.0 50 L71.3 60 L79.6 70 L86.3 80 L90.5 90 L92.0 100 L90.5 110 L86.3 120 L79.6 130 L71.3 140 L62.0 150 L52.7 160 L44.4 170 L37.7 180 L33.5 190 L32.0 200 L33.5 210 L37.7 220 L44.4 230 L52.7 240 L62.0 250 L71.3 260 L79.6 270 L86.3 280 L90.5 290 L92.0 300 L90.5 310 L86.3 320 L79.6 330 L71.3 340 L62.0 350 L52.7 360 L44.4 370 L37.7 380 L33.5 390 L32.0 400 L33.5 410 L37.7 420 L44.4 430 L52.7 440 L62.0 450 L71.3 460 L79.6 470 L86.3 480 L90.5 490 L92.0 500 L90.5 510 L86.3 520 L79.6 530 L71.3 540 L62.0 550 L52.7 560 L44.4 570 L37.7 580 L33.5 590 L32.0 600"/>
      <path class="ribbon-body" d="M32.0 0 L33.5 10 L37.7 20 L44.4 30 L52.7 40 L62.0 50 L71.3 60 L79.6 70 L86.3 80 L90.5 90 L92.0 100 L90.5 110 L86.3 120 L79.6 130 L71.3 140 L62.0 150 L52.7 160 L44.4 170 L37.7 180 L33.5 190 L32.0 200 L33.5 210 L37.7 220 L44.4 230 L52.7 240 L62.0 250 L71.3 260 L79.6 270 L86.3 280 L90.5 290 L92.0 300 L90.5 310 L86.3 320 L79.6 330 L71.3 340 L62.0 350 L52.7 360 L44.4 370 L37.7 380 L33.5 390 L32.0 400 L33.5 410 L37.7 420 L44.4 430 L52.7 440 L62.0 450 L71.3 460 L79.6 470 L86.3 480 L90.5 490 L92.0 500 L90.5 510 L86.3 520 L79.6 530 L71.3 540 L62.0 550 L52.7 560 L44.4 570 L37.7 580 L33.5 590 L32.0 600"/>
      <path class="ribbon-edge" d="M32.0 0 L33.5 10 L37.7 20 L44.4 30 L52.7 40 L62.0 50 L71.3 60 L79.6 70 L86.3 80 L90.5 90 L92.0 100 L90.5 110 L86.3 120 L79.6 130 L71.3 140 L62.0 150 L52.7 160 L44.4 170 L37.7 180 L33.5 190 L32.0 200 L33.5 210 L37.7 220 L44.4 230 L52.7 240 L62.0 250 L71.3 260 L79.6 270 L86.3 280 L90.5 290 L92.0 300 L90.5 310 L86.3 320 L79.6 330 L71.3 340 L62.0 350 L52.7 360 L44.4 370 L37.7 380 L33.5 390 L32.0 400 L33.5 410 L37.7 420 L44.4 430 L52.7 440 L62.0 450 L71.3 460 L79.6 470 L86.3 480 L90.5 490 L92.0 500 L90.5 510 L86.3 520 L79.6 530 L71.3 540 L62.0 550 L52.7 560 L44.4 570 L37.7 580 L33.5 590 L32.0 600"/>
      <path class="ribbon-runner" d="M32.0 0 L33.5 10 L37.7 20 L44.4 30 L52.7 40 L62.0 50 L71.3 60 L79.6 70 L86.3 80 L90.5 90 L92.0 100 L90.5 110 L86.3 120 L79.6 130 L71.3 140 L62.0 150 L52.7 160 L44.4 170 L37.7 180 L33.5 190 L32.0 200 L33.5 210 L37.7 220 L44.4 230 L52.7 240 L62.0 250 L71.3 260 L79.6 270 L86.3 280 L90.5 290 L92.0 300 L90.5 310 L86.3 320 L79.6 330 L71.3 340 L62.0 350 L52.7 360 L44.4 370 L37.7 380 L33.5 390 L32.0 400 L33.5 410 L37.7 420 L44.4 430 L52.7 440 L62.0 450 L71.3 460 L79.6 470 L86.3 480 L90.5 490 L92.0 500 L90.5 510 L86.3 520 L79.6 530 L71.3 540 L62.0 550 L52.7 560 L44.4 570 L37.7 580 L33.5 590 L32.0 600"/>
      <path class="ribbon-current" d="M32.0 0 L33.5 10 L37.7 20 L44.4 30 L52.7 40 L62.0 50 L71.3 60 L79.6 70 L86.3 80 L90.5 90 L92.0 100 L90.5 110 L86.3 120 L79.6 130 L71.3 140 L62.0 150 L52.7 160 L44.4 170 L37.7 180 L33.5 190 L32.0 200 L33.5 210 L37.7 220 L44.4 230 L52.7 240 L62.0 250 L71.3 260 L79.6 270 L86.3 280 L90.5 290 L92.0 300 L90.5 310 L86.3 320 L79.6 330 L71.3 340 L62.0 350 L52.7 360 L44.4 370 L37.7 380 L33.5 390 L32.0 400 L33.5 410 L37.7 420 L44.4 430 L52.7 440 L62.0 450 L71.3 460 L79.6 470 L86.3 480 L90.5 490 L92.0 500 L90.5 510 L86.3 520 L79.6 530 L71.3 540 L62.0 550 L52.7 560 L44.4 570 L37.7 580 L33.5 590 L32.0 600"/>
      <path class="ribbon-current ribbon-current-2" d="M32.0 0 L33.5 10 L37.7 20 L44.4 30 L52.7 40 L62.0 50 L71.3 60 L79.6 70 L86.3 80 L90.5 90 L92.0 100 L90.5 110 L86.3 120 L79.6 130 L71.3 140 L62.0 150 L52.7 160 L44.4 170 L37.7 180 L33.5 190 L32.0 200 L33.5 210 L37.7 220 L44.4 230 L52.7 240 L62.0 250 L71.3 260 L79.6 270 L86.3 280 L90.5 290 L92.0 300 L90.5 310 L86.3 320 L79.6 330 L71.3 340 L62.0 350 L52.7 360 L44.4 370 L37.7 380 L33.5 390 L32.0 400 L33.5 410 L37.7 420 L44.4 430 L52.7 440 L62.0 450 L71.3 460 L79.6 470 L86.3 480 L90.5 490 L92.0 500 L90.5 510 L86.3 520 L79.6 530 L71.3 540 L62.0 550 L52.7 560 L44.4 570 L37.7 580 L33.5 590 L32.0 600"/>
      <path class="ribbon-bubbles" d="M32.0 0 L33.5 10 L37.7 20 L44.4 30 L52.7 40 L62.0 50 L71.3 60 L79.6 70 L86.3 80 L90.5 90 L92.0 100 L90.5 110 L86.3 120 L79.6 130 L71.3 140 L62.0 150 L52.7 160 L44.4 170 L37.7 180 L33.5 190 L32.0 200 L33.5 210 L37.7 220 L44.4 230 L52.7 240 L62.0 250 L71.3 260 L79.6 270 L86.3 280 L90.5 290 L92.0 300 L90.5 310 L86.3 320 L79.6 330 L71.3 340 L62.0 350 L52.7 360 L44.4 370 L37.7 380 L33.5 390 L32.0 400 L33.5 410 L37.7 420 L44.4 430 L52.7 440 L62.0 450 L71.3 460 L79.6 470 L86.3 480 L90.5 490 L92.0 500 L90.5 510 L86.3 520 L79.6 530 L71.3 540 L62.0 550 L52.7 560 L44.4 570 L37.7 580 L33.5 590 L32.0 600"/>
    </svg>${nodes}</ol>`;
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
      <div class="actions"><a class="btn" href="/contact/?product=custom">${esc(c.button)}</a></div>
      ${compact ? `<p class="custom-note">${esc(c.note)}</p>` : ''}
    </div>
    <ol class="steps" data-reveal>${c.steps.map((x, i) => `<li><span>${i + 1}</span>${esc(x)}</li>`).join('')}</ol>
  </div>
</section>`; };

const catOf = { 'pharma-grade-tubing': 'tubing', 'synsil-silicone-tubing': 'tubing', 'mixing': 'mixing', 'pumps-pump-tubing': 'pumps', 'gaskets-fittings': 'fittings', 'hose-assemblies': 'fittings' };
const brandOf = (slug) => (brandData.brands.find((b) => b.families.includes(slug)) || { name: 'Synergy Mechanics' }).name;
const clean = (arr) => (arr || []).filter((i) => !isPending(i)).map(textOf);
const productTile = (p, i) => {
  const tags = clean(p.materials).filter((t) => t.length <= 26).slice(0, 3);
  const kw = [p.title, p.lead, brandOf(p.slug), ...clean(p.materials), ...clean(p.options), ...clean(p.applications)].join(' ').toLowerCase();
  return `<li class="ptile" data-cat="${catOf[p.slug] || 'other'}" data-kw="${esc(kw)}" style="--i:${i}">
    <a class="ptile-media" href="/solutions/${p.slug}/" tabindex="-1" aria-hidden="true"><img ${imgAttrs(productImage(p.slug), '(max-width: 600px) 36vw, (max-width: 1000px) 45vw, 380px')} alt="" loading="lazy" decoding="async"></a>
    <div class="ptile-body">
      <p class="ptile-brand">${esc(brandOf(p.slug))}</p>
      <h3><a href="/solutions/${p.slug}/">${esc(p.title)}</a></h3>
      <p>${esc(p.lead)}</p>
      ${tags.length ? `<ul class="ptile-tags">${tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <div class="ptile-actions"><a class="ptile-link" href="/solutions/${p.slug}/">View details <span aria-hidden="true">→</span></a><a class="ptile-enq nojs-only" href="/contact/?product=${esc(p.slug)}">Enquire</a>${enqBtn(p.slug, 'ptile-enq')}</div>
    </div></li>`;
};

const brochureCard = () => `<div class="brochure-card" data-reveal>
  <svg class="bc-doc" viewBox="0 0 120 150" aria-hidden="true" focusable="false"><defs><linearGradient id="bc-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6f8f8a"/><stop offset="1" stop-color="#d1ddd7"/></linearGradient></defs><g class="bc-back"><rect x="26" y="14" width="78" height="108" rx="8" fill="#e4eae7"/></g><g class="bc-front"><rect x="14" y="22" width="78" height="108" rx="8" fill="url(#bc-g)"/><circle cx="53" cy="62" r="17" fill="none" stroke="#fff" stroke-width="3" opacity=".9"/><ellipse cx="53" cy="62" rx="7" ry="17" fill="none" stroke="#d1ddd7" stroke-width="3"/><rect x="28" y="96" width="50" height="5" rx="2.5" fill="#fff" opacity=".9"/><rect x="28" y="108" width="34" height="5" rx="2.5" fill="#fff" opacity=".6"/></g></svg>
  <div class="bc-copy"><p class="kicker">Brochure</p><h3>${esc(dl.brochure.title)}</h3><p>${esc(brochureReady ? dl.brochure.text : dl.brochure.soon)}</p></div>
  <a class="btn" href="/downloads/#brochure">${brochureReady ? 'Get the brochure' : 'Request the brochure'}</a>
</div>`;
const guideCard = (p) => `<li class="gcard" data-slug="${esc(p.slug)}" hidden>
    <a class="gcard-media" href="/solutions/${p.slug}/" tabindex="-1" aria-hidden="true"><img ${imgAttrs(productImage(p.slug), '(max-width: 600px) 40vw, 300px')} alt="" loading="lazy" decoding="async"></a>
    <div class="gcard-body"><p class="gcard-brand">${esc(brandOf(p.slug))}</p><h5><a href="/solutions/${p.slug}/">${esc(p.title)}</a></h5><p class="gcard-why" data-why></p><ul class="gcard-extra" data-extra></ul>
    <div class="gcard-actions"><a class="ptile-link" href="/solutions/${p.slug}/">View details <span aria-hidden="true">→</span></a>${enqBtn(p.slug, 'ptile-enq')}</div></div></li>`;
const guideBlock = () => `<div class="guide" data-guide hidden aria-labelledby="guide-h">
    <div class="guide-head"><p class="kicker">${esc(guide.kicker)}</p><h3 id="guide-h">${esc(guide.heading)}</h3><p>${esc(guide.text)}</p></div>
    <ol class="guide-dots" aria-hidden="true">${guide.questions.map((q, i) => `<li${i === 0 ? ' class="is-on"' : ''}></li>`).join('')}</ol>
    <form class="guide-form" novalidate>${guide.questions.map((q, i) => `<fieldset class="guide-step" data-step="${i}"${i ? ' hidden' : ''}><legend tabindex="-1">${esc(q.q)}</legend><div class="guide-options">${q.options.map((o) => `<label class="guide-opt"><input type="radio" name="${esc(q.id)}" value="${esc(o.v)}"><span class="guide-opt-l">${esc(o.l)}</span>${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</label>`).join('')}</div></fieldset>`).join('')}</form>
    <div class="guide-nav"><button type="button" class="guide-link" data-guide-back hidden>← Back</button><span class="guide-count" data-guide-count>Question 1 of ${guide.questions.length}</span></div>
    <div class="guide-result" data-guide-result hidden tabindex="-1" aria-live="polite"><h4>Our suggestion</h4><ul class="gcards">${products.map(guideCard).join('')}</ul>
      <p class="guide-foot"><button type="button" class="guide-link" data-guide-restart>Start again</button><a class="guide-link" href="/contact/">Talk to our team</a></p></div>
    <script type="application/json" data-guide-data>${JSON.stringify({ questions: guide.questions.map((q) => q.id), weights: guide.weights, why: guide.why, extra: guide.extra }).replace(/</g, '\\u003c')}</script>
  </div>`;
const productFinder = () => { const f = home.finder; return `<section class="finder section" id="products" aria-labelledby="finder-h">
  <div class="wrap">
    <div class="why-head" data-reveal><p class="kicker">${esc(f.kicker)}</p><h2 id="finder-h">${esc(f.heading)}</h2><p class="lead">${esc(f.text)}</p></div>
    ${guideBlock()}
    <div class="finder-tools" data-finder-tools hidden>
      <label class="sr-only" for="finder-q">Search products</label>
      <input id="finder-q" type="search" placeholder="Search: silicone, PFA, peristaltic, hose, clamp…" autocomplete="off" data-finder-q>
      <div class="finder-chips" role="group" aria-label="Product categories">${f.cats.map(([v, l], i) => `<button type="button" class="chip${i === 0 ? ' is-on' : ''}" data-cat="${v}" aria-pressed="${i === 0}">${esc(l)}</button>`).join('')}<a class="chip chip-custom" href="#custom-orders">Custom order</a></div>
    </div>
    <ul class="ptiles" data-ptiles>${products.map(productTile).join('')}</ul>
    <p class="finder-empty" data-finder-empty hidden>No match yet. <a href="/contact/?product=custom">Tell us what you need</a>, we also take custom orders.</p>
    ${brochureCard()}
  </div>
</section>`; };
const statsBand = () => `<section class="stats" aria-label="Synergy Mechanics at a glance"><div class="wrap"><ul class="stats-grid">${home.stats.map((s) => `<li><span class="stat-num"><b data-count="${s.value}">${s.value}</b>${esc(s.suffix)}</span><span class="stat-label">${esc(s.label)}</span></li>`).join('')}</ul></div></section>`;
const clientLogo = (c) => { for (const ext of ['svg', 'png', 'webp', 'jpg']) if (existsSync(join(ROOT, `public/images/clients/${c.file}.${ext}`))) return `/images/clients/${c.file}.${ext}`; return ''; };
const trustedSection = () => { const t = home.trusted; const list = t.names.map((c) => ({ name: c.name, src: clientLogo(c) }));
  const item = (c, hidden) => `<li class="${c.src ? 'has-logo' : 'logo-slot'}"${hidden ? ' aria-hidden="true"' : ''}>${c.src ? `<img src="${c.src}" alt="${hidden ? '' : esc(c.name)}" loading="lazy" decoding="async">` : `<span class="slot-name">${esc(c.name)}</span>`}</li>`;
  return `<section class="trusted section" aria-labelledby="trusted-h"><div class="wrap"><div class="why-head" data-reveal><p class="kicker">Our customers</p><h2 id="trusted-h">${esc(t.heading)}</h2></div></div>
  <div class="marquee" aria-label="${esc(list.map((c) => c.name).join(', '))}"><ul class="marquee-track">${list.map((c) => item(c, false)).join('')}${list.map((c) => item(c, true)).join('')}</ul></div></section>`; };
const missionVision = () => `<div class="mv"><article><h3>${esc(home.mission.title)}</h3><p>${esc(home.mission.text)}</p></article><article><h3>${esc(home.vision.title)}</h3><p>${esc(home.vision.text)}</p></article></div>`;

const enqTitles = Object.fromEntries(products.map((p) => [p.slug, p.title.replace('™', '')]));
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
      contactPoint: [{ '@type': 'ContactPoint', contactType: 'sales', email: site.contact.email, telephone: site.contact.phones[0].tel, areaServed: 'IN' }],
    },
    { '@type': 'WebSite', '@id': `${site.domain}/#website`, url: site.domain, name: site.name, publisher: { '@id': `${site.domain}/#organization` }, inLanguage: 'en-IN' },
  ],
});
const faqLd = () => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) })}</script>`;

/* ---------- pages ---------- */
const out = [];
const add = (path, html) => out.push({ path, html });

const famList = (b) => b.families.map((slug) => bySlug[slug]);
const brandColumn = (b) => {
  const fams = famList(b);
  return `<li class="brand-col brand-${b.slug}">
    <a class="brand-col-media" href="/solutions/${b.slug}/" tabindex="-1" aria-hidden="true"><span class="brand-imgs">${fams.map((p) => `<img ${imgAttrs(productImage(p.slug), '(max-width: 760px) 45vw, 200px')} alt="" loading="eager" decoding="async">`).join('')}</span></a>
    <div class="brand-col-body">
      <p class="brand-kicker">${esc(b.kicker)}</p>
      <h2><a href="/solutions/${b.slug}/">${esc(b.name)}</a></h2>
      <p>${esc(b.short)}</p>
      <ul class="brand-fams">${fams.map((p) => `<li><a href="/solutions/${p.slug}/">${esc(p.title)}</a></li>`).join('')}</ul>
      <a class="btn brand-more" href="/solutions/${b.slug}/">See ${esc(b.name)} <span aria-hidden="true">→</span></a>${b.website ? extLink(b.website, 'brand-ext') : ''}
    </div>
  </li>`;
};
const alsoBlock = () => {
  const a = brandData.also;
  return `<section class="brand-also" aria-labelledby="also-h"><div><h2 id="also-h">${esc(a.heading)}</h2><p>${esc(a.text)}</p></div><ul>${a.families.map((slug) => `<li><a href="/solutions/${slug}/">${esc(bySlug[slug].title)} <span aria-hidden="true">→</span></a></li>`).join('')}</ul></section>`;
};

const brandStrip = () => `<section class="brandstrip section" aria-labelledby="brands-h"><div class="wrap">
  <div class="why-head" data-reveal><p class="kicker">Solutions</p><h2 id="brands-h">Three brands, one fluid path</h2></div>
  <ul class="bs-grid">${brandData.brands.map((b, i) => `<li class="bs-card" data-reveal style="--i:${i}"><p class="brand-kicker">${esc(b.kicker)}</p><h3><a href="/solutions/${b.slug}/">${esc(b.name)}</a></h3><p>${esc(b.short)}</p><ul class="bs-fams">${famList(b).map((p) => `<li><a href="/solutions/${p.slug}/">${esc(p.title)}</a></li>`).join('')}</ul><a class="bs-go" href="/solutions/${b.slug}/">See ${esc(b.name)} <span aria-hidden="true">→</span></a></li>`).join('')}</ul>
</div></section>`;

const incIcons = {
  heart: '<path d="M12 21s-7-4.6-9.3-9A5.3 5.3 0 0 1 12 6a5.3 5.3 0 0 1 9.3 6c-2.3 4.4-9.3 9-9.3 9z"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.2c2.6.2 4.5 2 4.5 5.3"/>',
  spark: '<path d="M12 2l2.2 6.3L21 10l-6.8 1.7L12 18l-2.2-6.3L3 10l6.8-1.7z"/>'
};
const lightEmblem = (id = 'lt') => `<svg class="light" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><defs><radialGradient id="${id}-glow"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".35" stop-color="#e2e1da" stop-opacity=".55"/><stop offset="1" stop-color="#9db3ac" stop-opacity="0"/></radialGradient><radialGradient id="${id}-core" cx=".4" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#9db3ac"/></radialGradient></defs>
<circle class="light-glow" cx="100" cy="100" r="96" fill="url(#${id}-glow)"/><circle class="light-wave lw1" cx="100" cy="100" r="40"/><circle class="light-wave lw2" cx="100" cy="100" r="40"/>
<g class="light-rays">${Array.from({ length: 16 }, (_, i) => `<line x1="100" y1="${i % 2 ? 40 : 34}" x2="100" y2="${i % 2 ? 26 : 12}" transform="rotate(${i * 22.5} 100 100)"/>`).join('')}</g><circle cx="100" cy="100" r="26" fill="url(#${id}-core)"/></svg>`;
const roshiniGlimpse = () => { const c = home.inclusion; const r = c.roshini; return `<section class="glimpse on-dark" id="inclusion" aria-labelledby="inc-h">
  <div class="wrap glimpse-grid">
    <div class="glimpse-light" aria-hidden="true">${lightEmblem('lg1')}</div>
    <div class="glimpse-copy" data-reveal>
      <p class="kicker">${esc(c.kicker)}</p>
      <h2 id="inc-h">${esc(c.heading)} <em>${esc(c.headingEm)}</em></h2>
      <p class="glimpse-text">Our team volunteers with <b>${esc(r.name)}</b> in ${esc(r.place)}. Roshini means “light”, and its work is rooted in patience, dignity and belief in every individual's potential.</p>
      <div class="glimpse-meta"><span class="roshini-badge">${esc(r.founded)}</span><span class="glimpse-note">${esc(c.engage.closing)}</span></div>
      <div class="actions"><a class="btn" href="/inclusion/">Meet Roshini Foundation <span aria-hidden="true">→</span></a></div>
    </div>
  </div>
</section>`; };
const aboutCompact = () => `<section class="about-compact section" aria-labelledby="about-h"><div class="wrap ac-grid">
  <div data-reveal><p class="kicker">About us</p><h2 id="about-h">${esc(home.about.heading)}</h2><div class="actions"><a class="btn btn-ghost" href="/about/">${esc(home.about.link)}</a></div></div>
  ${missionVision()}
</div></section>`;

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
  ${bgVideo('coil', 'bg-hero')}
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <p class="hero-slogan">${esc(site.slogan)}</p>
      <h1>${home.hero.heading.split(' ').map((w, i) => `<span class="hw${/^BioPharma/.test(w) ? ' hw-em' : ''}" style="--w:${i}"><span>${esc(w)}</span></span>`).join(' ')}</h1>
      <p class="lead">${esc(home.hero.lead)}</p>
      <div class="actions">
        <a class="btn" href="/contact/">${esc(home.hero.primary)}</a>
        <a class="btn btn-ghost" href="#products">Find your product</a>
      </div>
      <ul class="quick" aria-label="Quick links"><li><a href="#products" data-quick="tubing">Tubing</a></li><li><a href="#products" data-quick="mixing">Mixing</a></li><li><a href="#products" data-quick="pumps">Pumps</a></li><li><a href="#products" data-quick="fittings">Fittings and hose</a></li><li><a class="quick-custom" href="#custom-orders">✦ Custom orders</a></li></ul>
    </div>
    <figure class="panel hero-photo">
      <div class="hero-photo-stage">${heroPumpArt()}</div>
      <figcaption>${esc(home.hero.artCaption)}</figcaption>
    </figure>
  </div>
</section>
${statsBand()}
</div>
<div class="fade-to-light" aria-hidden="true"></div>
${productFinder()}
<section class="on-dark path-section section">
  ${bgVideo('hall', 'bg-path')}
  <div class="wrap">
    <div class="path-head">
      <h2>${esc(home.path.heading)}</h2>
      <p class="lead">${esc(home.path.intro)}</p>
    </div>
    ${pathDiagram()}
  </div>
</section>
${brandStrip()}
${photoBand('puller-cutter', 'Made in India', 'Our products are made in our own plant in Dombivli, Maharashtra.')}
${customSection()}
${whySection()}
${trustedSection()}
${roshiniGlimpse()}
${aboutCompact()}
${faqSection()}
<section class="cta section">${bgVideo('hall', 'bg-cta')}<div class="wrap cta-row"><div><h2>${esc(home.cta.heading)}</h2><p>${esc(home.cta.text)}</p></div><div class="actions"><a class="btn" href="/contact/">${esc(home.cta.button)}</a></div></div></section>`
}));

// Solutions overview: three brand columns
const sol = pages.solutions;
add('/solutions/', layout({
  path: '/solutions/',
  title: sol.title,
  description: sol.metaDescription,
  current: '/solutions/',
  body: `
<section class="page-head">
  <div class="wrap">
    <h1>${esc(sol.title)}</h1>
    <p class="lead">${esc(brandData.intro)}</p>
  </div>
</section>
<section class="wrap solutions-overview" style="padding-bottom:var(--section)">
  <ul class="brand-cols">${brandData.brands.map(brandColumn).join('')}</ul>
  ${alsoBlock()}
  <p class="brand-note">${esc(sol.note)} <a href="/contact/">Contact us</a>.</p>
  <p class="brand-note"><small>Images captioned as photographs show Synergy Mechanics products. The others are illustrative concept images.</small></p>
</section>
${customSection(true)}
${cta(home.cta)}`
}));

// Brand pages
for (const b of brandData.brands) {
  const fams = famList(b);
  const famSection = (p) => `<article class="brand-family" id="${esc(p.slug)}">
    <figure class="brand-family-img"><img ${imgAttrs(productImage(p.slug), '(max-width: 760px) 90vw, 360px')} alt="${isPhoto(p.slug) ? esc(media.main[p.slug].alt) : ''}" loading="lazy" decoding="async"><figcaption>${isPhoto(p.slug) ? 'Photograph' : 'Illustrative concept image'}</figcaption></figure>
    <div>
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.lead)}</p>
      ${p.materials ? `<h4>Materials</h4>${items(p.materials)}` : ''}
      ${p.options ? `<h4>Options and sizes</h4>${items(p.options)}` : ''}
      <div class="actions"><a class="btn btn-ghost" href="/solutions/${p.slug}/">Full details</a> <a class="btn nojs-only" href="/contact/?product=${esc(p.slug)}">Enquire about this</a>${enqBtn(p.slug, 'enq-solid')}</div>
    </div></article>`;
  const specs = items(b.specs);
  const sizes = items(b.sizes, 'one');
  add(`/solutions/${b.slug}/`, layout({
    path: `/solutions/${b.slug}/`,
    title: b.title,
    description: b.metaDescription,
    current: '/solutions/',
    body: `
<section class="page-head brand-head">
  <div class="wrap brand-head-grid">
    <div>
      <p class="brand-kicker"><a href="/solutions/">Solutions</a> / ${esc(b.kicker)}</p>
      <h1>${esc(b.name)}</h1>
      <p class="lead">${esc(b.lead)}</p>
      <div class="actions"><a class="btn" href="/contact/?product=${esc(fams[0].slug)}">${esc(site.ctaLabel)}</a>${b.website ? extLink(b.website, 'btn btn-ghost') : ''}</div>
    </div>
    <div class="brand-head-imgs">${fams.map((p) => `<img ${imgAttrs(productImage(p.slug), '(max-width: 760px) 45vw, 280px')} alt="" decoding="async">`).join('')}</div>
  </div>
</section>
<section class="wrap section">
  ${paras(b.about)}
  <h2>Products</h2>
  <div class="brand-families">${fams.map(famSection).join('')}</div>
</section>
${specs ? `<section class="wrap"><div class="rail"><h2>Key specifications</h2><div class="rail-body">${specs}</div></div></section>` : ''}
${sizes ? `<section class="wrap"><div class="rail"><h2>Sizes</h2><div class="rail-body">${sizes}</div></div></section>` : ''}
<section class="wrap" style="padding-block:var(--section)"><p><small>Images captioned as photographs show Synergy Mechanics products. The others are illustrative concept images. Other brands: ${brandData.brands.filter((o) => o.slug !== b.slug).map((o) => `<a href="/solutions/${o.slug}/">${esc(o.name)}</a>`).join(' · ')}.</small></p></section>
${customSection(true)}
${cta(home.cta)}`
  }));
}

// Product pages
for (const p of products) {
  const others = products.filter((o) => o.slug !== p.slug);
  const sections = [
    ['What it is', paras(p.what)],
    ['Applications', items(p.applications)],
    ['Materials', items(p.materials)],
    ['Options', items(p.options)],
    ['Documentation and compliance', items(p.documentation, 'one')],
    ['What to include in your inquiry', items(p.inquire, 'check')]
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
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/solutions/">Solutions</a> / <span aria-current="page">${esc(p.title)}</span></nav>
    <div class="product-head">
      <div>
        <h1>${esc(p.title).replace(/(\S+-\S+)/g, '<span class="nb">$1</span>')}</h1>
        <p class="lead">${esc(p.lead)}</p>
        <div class="actions"><a class="btn" href="/contact/?product=${p.slug === 'mixing' ? 'mixing' : p.slug}">Ask about this solution</a>${enqBtn(p.slug, 'enq-ghost')}<a class="btn btn-ghost" href="/contact/?product=${p.slug}&topic=datasheet">Request datasheet</a></div>
      </div>
      ${productPhoto(p.slug)}
    </div>
    ${applicationRibbon(p)}
  </div>
</section>
<div class="wrap spec">
${sections}
</div>
${photoGallery(p.slug)}
<div class="wrap related">
  <h2>Other solutions</h2>
  <ul>${others.map((o) => `<li><a href="/solutions/${o.slug}/">${esc(o.title)}</a></li>`).join('')}</ul>
</div>
<div style="height:var(--section)"></div>
${cta(home.cta, '/contact/', ({ 'synsil-silicone-tubing': 'extruder', 'gaskets-fittings': 'hydraulic-press', 'hose-assemblies': 'hose-crimper-front' })[p.slug] || '')}`
  }));
}

// About
const ab = pages.about;
add('/about/', layout({
  path: '/about/',
  title: ab.title,
  description: ab.metaDescription,
  current: '/about/',
  body: `
<section class="page-head photo-head">${bgPhoto('horizontal-curing-zones')}<div class="wrap"><h1>${esc(ab.title)}</h1><p class="lead">${esc(ab.lead)}</p></div></section>
<section class="wrap" style="padding-bottom:var(--section)">
  <div class="spec">
    ${ab.sections.map((s) => `<section><div class="rail"><h2>${esc(s.heading)}</h2><div class="rail-body prose">${paras(s.paragraphs)}</div></div></section>`).join('')}
    <section><div class="rail"><h2>Where we work</h2><div class="rail-body prose">
      <p><strong>${esc(site.contact.head.name)}.</strong> ${site.contact.head.lines.map(esc).join(', ')}.</p>
      <p><strong>${esc(site.contact.factory.name)}.</strong> ${site.contact.factory.lines.map(esc).join(', ')}.</p>
      <p><a href="/contact/">See contact details</a></p>
    </div></div></section>
  </div>
</section>
${pendingBlock(pendingIn(ab.sections).concat([site.legalName]))}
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
<section class="page-head photo-head">${bgPhoto('infrared-curing-tower')}<div class="wrap"><h1>${esc(q.title)}</h1><p class="lead">${esc(q.lead)}</p></div></section>
<section class="wrap" style="padding-bottom:var(--section)">
  <div class="pairs">${q.services.map((s) => `<div><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></div>`).join('')}</div>
  <div class="spec" style="margin-top:clamp(2rem,5vw,4rem)">
    <section><div class="rail"><h2>${esc(q.needHeading)}</h2><div class="rail-body"><ul class="plain-list one check">${q.need.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div></div></section>
  </div>
</section>
${pendingBlock(q.items)}
${cta(home.cta)}`
}));

// Inclusion and Roshini Foundation (full page)
const inc = pages.inclusion;
const incHome = home.inclusion;
add('/inclusion/', layout({
  path: '/inclusion/',
  title: inc.title,
  description: inc.metaDescription,
  current: '/inclusion/',
  body: `
<section class="rp-hero on-dark">
  <div class="wrap rp-hero-grid">
    <div class="rp-hero-copy">
      <p class="kicker">${esc(incHome.kicker)}</p>
      <h1>${esc(incHome.heading)} <em>${esc(incHome.headingEm)}</em></h1>
      <p class="lead">${esc(incHome.lead)}</p>
      <div class="actions"><a class="btn" href="#roshini">About Roshini Foundation</a><a class="btn btn-ghost" href="#engage">How we engage</a></div>
    </div>
    <div class="rp-hero-light" aria-hidden="true">${lightEmblem('lg2')}</div>
  </div>
</section>
<section class="rp-why section">
  <div class="wrap rp-two">
    <article data-reveal><h2>${esc(incHome.why.title)}</h2><p>${esc(incHome.why.text)}</p></article>
    <article data-reveal style="--i:1"><h2>${esc(incHome.commitment.title)}</h2><p>${esc(incHome.commitment.text)}</p></article>
  </div>
</section>
<section class="rp-engage section" id="engage">
  <div class="wrap">
    <div class="why-head" data-reveal><p class="kicker">In practice</p><h2>${esc(incHome.engage.title)}</h2></div>
    <ul class="rp-cards">${incHome.engage.items.map((x, i) => `<li data-reveal style="--i:${i}"><span class="inc-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${incIcons[x.icon]}</svg></span><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></li>`).join('')}</ul>
    <p class="rp-close" data-reveal>${esc(incHome.engage.closing)}</p>
  </div>
</section>
<section class="rp-about on-dark section" id="roshini" aria-labelledby="roshini-h">
  <div class="wrap rp-about-grid">
    <div class="rp-about-copy" data-reveal>
      <p class="roshini-badge">${esc(incHome.roshini.founded)}</p>
      <h2 id="roshini-h">${esc(incHome.roshini.name)}</h2>
      <p class="roshini-sub">${esc(incHome.roshini.place)} · ${esc(incHome.roshini.meaning)}</p>
      <p>${esc(incHome.roshini.text)}</p>
      <ul class="roshini-tags">${incHome.roshini.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    </div>
    <blockquote class="rp-quote" data-reveal style="--i:1"><span aria-hidden="true">“</span>${esc(incHome.roshini.stands)}</blockquote>
  </div>
</section>
<section class="rp-learn section">
  <div class="wrap rp-learn-grid">
    <div data-reveal><p class="kicker">Learn more</p><h2>Contact and learn more</h2><p>To learn more about disability, inclusion, or how to support Roshini's work, we encourage exploring credible global and community-led resources.</p></div>
    <div data-reveal style="--i:1">${items(inc.sections.flatMap((s) => s.items || []).filter(isPending), 'one')}<p class="rp-final">${esc(inc.closing)}</p></div>
  </div>
</section>
${pendingBlock([inc.pendingImages])}
${cta(home.cta)}`
}));

// Contact
const ct = pages.contact;
const interestOptions = ct.interestOptions.map((o) => `<option value="${o.value}">${esc(o.label)}</option>`).join('');
const mapQ = (lines) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lines.join(', '))}`;
const mapEmbed = (name, lines) => `<div class="contact-map"><iframe title="Map to ${esc(name)}" src="https://www.google.com/maps?q=${encodeURIComponent(lines.join(', '))}&amp;output=embed" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`;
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
      <div id="form-ok" class="status status-ok" role="status" tabindex="-1" hidden>
        <h2>Inquiry sent</h2>
        <p>Thank you. Your message has been delivered to our team, and we will reply to the email address you gave.</p>
      </div>
      <div id="form-error" class="status status-error" role="alert" tabindex="-1" hidden>
        <h2>Inquiry not sent</h2>
        <p></p>
      </div>
      <form id="inquiry-form" class="form" method="post" action="${site.formEndpoint}" novalidate data-fallback="${esc(fallbackText)}">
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
        <div class="field"><label for="f-interest">What are you interested in?</label><select id="f-interest" name="interest"><option value="">Choose one (optional)</option>${interestOptions}</select></div>
        <div class="field"><label for="f-message">Your message <span class="hint">(required). Include the application, fluid and quantities if you can.</span></label><textarea id="f-message" name="message" required maxlength="5000"></textarea><p class="error" id="f-message-error" hidden></p></div>
        <div class="hp" aria-hidden="true"><label>Leave this field empty<input type="text" name="hp_field" tabindex="-1" autocomplete="off"></label></div>
        ${site.turnstileSiteKey ? `<div class="cf-turnstile" data-sitekey="${esc(site.turnstileSiteKey)}"></div>` : ''}
        <div><button class="btn" type="submit">Send inquiry</button></div>
      </form>
    </div>
    <aside class="details" aria-label="Contact details">
      <h2>Email</h2>
      <p><a href="mailto:${site.contact.email}">${esc(site.contact.email)}</a></p>
      <h2>Phone</h2>
      <p>${site.contact.phones.map((p) => `<a href="tel:${p.tel}">${esc(p.label)}</a>`).join('<br>')}</p>
      <h2>${esc(site.contact.head.name)}</h2>
      <address>${site.contact.head.lines.map(esc).join('<br>')}</address>
      <p><a href="${mapQ(site.contact.head.lines)}" rel="noopener">Open head office in Google Maps</a></p>
      ${mapEmbed(site.contact.head.name, site.contact.head.lines)}
      <h2>${esc(site.contact.factory.name)}</h2>
      <address>${site.contact.factory.lines.map(esc).join('<br>')}</address>
      <p><a href="${mapQ(site.contact.factory.lines)}" rel="noopener">Open factory in Google Maps</a></p>
      ${mapEmbed(site.contact.factory.name, site.contact.factory.lines)}
    </aside>
  </div>
</section>`
}));


// Downloads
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
const requestLinks = products.map((p) => `<li><a href="/contact/?product=${esc(p.slug)}&amp;topic=datasheet">${esc(enqTitles[p.slug])}</a></li>`).join('');
add('/downloads/', layout({
  path: '/downloads/',
  title: dl.title,
  description: dl.metaDescription,
  current: '/downloads/',
  body: `
<section class="page-head"><div class="wrap"><h1>${esc(dl.title)}</h1><p class="lead">${esc(dl.lead)}</p></div></section>
<section class="wrap dl-section" id="brochure" aria-labelledby="brochure-h">
  <div class="dl-brochure">
    <div class="dl-brochure-copy">
      <p class="kicker">Brochure</p>
      <h2 id="brochure-h">${esc(dl.brochure.title)}</h2>
      <p>${esc(brochureReady ? dl.brochure.text : dl.brochure.soon)}</p>
      ${brochureReady ? '' : '<p class="dl-note">The brochure is not published yet. Your details are still sent to our team so nobody has to chase you.</p>'}
    </div>
    <div class="dl-brochure-form">
      <div id="brochure-ok" class="status status-ok" role="status" tabindex="-1" hidden>
        <h2>Thank you</h2>
        <div data-brochure-ready hidden><p>Your brochure is ready. The link works for the next 15 minutes; request it again if it expires.</p><p><a class="btn" data-brochure-link href="#" download>Download the brochure (PDF)</a></p></div>
        <p data-brochure-queued hidden>We received your details. We will email the brochure to the address you gave as soon as it is ready.</p>
      </div>
      <div id="brochure-error" class="status status-error" role="alert" tabindex="-1" hidden><h2>Request not sent</h2><p></p></div>
      <form id="brochure-form" class="form" method="post" action="${site.formEndpoint}" novalidate data-fallback="${esc(fallbackText)}">
        <input type="hidden" name="interest" value="brochure"><input type="hidden" name="brochure" value="true"><input type="hidden" name="message" value="Brochure request from the Downloads page.">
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
        <p class="dl-fine">We use your details only to answer this request.</p>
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
  <h3 class="dl-req-h">Request a datasheet or document</h3>
  <p class="dl-req-t">${esc(dl.requestText)}</p>
  <ul class="dl-req">${requestLinks}</ul>
</section>`
}));

// Legal placeholders
for (const key of ['privacy', 'terms']) {
  const l = pages[key];
  add(`/${key}/`, layout({
    path: `/${key}/`,
    title: l.title,
    description: l.metaDescription,
    noindex: true,
    body: `
<section class="page-head"><div class="wrap"><h1>${esc(l.title)}</h1></div></section>
<section class="wrap prose" style="padding-bottom:var(--section)"><p class="lead">${esc(l.pendingBody)}</p><p>For questions in the meantime, email <a href="mailto:${site.contact.email}">${esc(site.contact.email)}</a>.</p></section>`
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
const TM = /\b(SynSil|Synergy Mechanics)(?!™)/g;
const REG = /\bSaniSure(?![®™])/g;
const ATTR = /\b(alt|aria-label|title|content|placeholder|data-titles)="([^"]*)"/g;
function withTm(html) {
  let skip = false;
  return html
    .split(/(<[^>]+>)/)
    .map((chunk) => {
      if (chunk.startsWith('<')) {
        const t = /^<\/?\s*([a-zA-Z0-9]+)/.exec(chunk);
        const name = t ? t[1].toLowerCase() : '';
        if (name === 'script' || name === 'style') skip = !chunk.startsWith('</');
        return chunk.replace(ATTR, (m, k, v) => `${k}="${v.replace(TM, '$1™').replace(REG, 'SaniSure®')}"`);
      }
      return skip ? chunk : chunk.replace(TM, '$1™').replace(REG, 'SaniSure®');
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

const indexable = out.filter((p) => !['/privacy/', '/terms/'].includes(p.path));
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
