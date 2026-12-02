// Static checks over a built folder: links, titles, descriptions, headings, and unverified claims.
//   node scripts/check.mjs [folder]
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.argv[2] || 'dist');
const preview = dir.endsWith('preview');
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } })(dir);
const pages = files.filter((f) => f.endsWith('.html'));
const problems = [];
const titles = new Map(), descs = new Map();

const exists = (path) => {
  const clean = path.split('#')[0].split('?')[0];
  const p = join(dir, clean);
  return existsSync(p) && (statSync(p).isFile() || existsSync(join(p, 'index.html')));
};

for (const f of pages) {
  const html = readFileSync(f, 'utf8');
  const rel = f.slice(dir.length);
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1];
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1];
  const h1s = (html.match(/<h1[ >]/g) || []).length;
  if (!title) problems.push(`${rel}: missing title`);
  else { if (titles.has(title)) problems.push(`${rel}: duplicate title with ${titles.get(title)}`); titles.set(title, rel); }
  if (!desc) problems.push(`${rel}: missing description`);
  else { if (desc.length > 170) problems.push(`${rel}: description is ${desc.length} characters`); if (descs.has(desc)) problems.push(`${rel}: duplicate description with ${descs.get(desc)}`); descs.set(desc, rel); }
  if (h1s !== 1) problems.push(`${rel}: ${h1s} h1 elements`);
  if (!/<html lang="/.test(html)) problems.push(`${rel}: missing lang`);
  if (!/<link rel="canonical"/.test(html)) problems.push(`${rel}: missing canonical`);
  if (/<img(?![^>]*\balt=)/.test(html)) problems.push(`${rel}: image without alt`);
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const u = m[1];
    if (/^(https?:|mailto:|tel:|data:|#)/.test(u)) continue;
    if (!u.startsWith('/')) { problems.push(`${rel}: relative link ${u}`); continue; }
    if (!exists(u)) problems.push(`${rel}: broken link ${u}`);
  }
  // ids referenced by aria-controls / for / skip link exist
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((x) => x[1]));
  for (const m of html.matchAll(/(?:aria-controls|aria-describedby|for)="([^"]+)"/g)) if (!ids.has(m[1]) && !html.includes(`id="${m[1]}"`)) problems.push(`${rel}: references missing id ${m[1]}`);
  if (!preview) {
    if (/Pending confirmation|class="pending/.test(html)) problems.push(`${rel}: pending marker leaked into production`);
    // USP Class VI, ISO 10993, 21 CFR, 'cleanroom manufactured' and 'proprietary' are published on purpose: they are the original site's specification wording, restored at the client's request (Dec 2026).
    for (const bad of ['3A Sanitary', 'Founded in', 'sylvia@', '9869429115'])
      if (html.toLowerCase().includes(bad.toLowerCase())) problems.push(`${rel}: unverified claim in production: "${bad}"`);
  }
}
for (const need of ['/sitemap.xml', '/robots.txt', '/favicon.svg', '/_headers', '/404.html', '/og/home.jpg', '/site.webmanifest', '/apple-touch-icon.png', '/search-index.json', '/_redirects'])
  if (!preview || need !== '/sitemap.xml') if (!existsSync(join(dir, need))) problems.push(`missing ${need}`);

console.log(`${pages.length} pages checked in ${dir}`);
if (problems.length) { console.log('PROBLEMS:'); problems.forEach((p) => console.log('  ' + p)); process.exitCode = 1; } else console.log('No problems found.');
