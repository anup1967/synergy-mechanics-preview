# Synergy Mechanics website

Static site, no dependencies. Needs Node 18 or later.

    node build.mjs              build the public site into dist/
    node build.mjs --preview    build dist-preview/ with held-back claims outlined
    node scripts/check.mjs dist links, titles, descriptions, headings, unverified claims
    node scripts/dev-server.mjs dist 8788    serve locally, form function included
    python3 scripts/shots.py dist out/       screenshots, console errors, overflow
    python3 scripts/a11y.py dist             keyboard and reduced-motion checks
    python3 scripts/test-form.py             form tests with a stand-in email provider

Where things live:

- `content/` all wording, as text files
- `src/` styles, script, illustrations
- `public/` fonts, favicon, social image, response headers
- `functions/api/contact.js` the contact form receiver (Cloudflare Pages Function)
- `docs/` HANDOVER.md, CONFIRMATIONS.md, LAUNCH-CHECKLIST.md

Start with `docs/HANDOVER.md`.
