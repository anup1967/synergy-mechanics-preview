# Synergy Mechanics website: handover

## What this is

A static website with 15 pages, built without any framework. A small build script turns the text files in `content/` into plain HTML in `dist/`. Nothing runs in the visitor's browser except a little script for the menu, the fluid-path diagram and the form. The only server-side piece is one function that receives the contact form.

Pages: Home, Solutions, six product pages, About, Quality and support, Inclusion, Contact, Privacy, Terms, and a not-found page.

## Design and technical decisions

- **Look.** Deep green and magenta on a pale grey-green ground, set in Inter Display (headlines) and Lora (body). The memorable element is the fluid path: a line that carries product from mixing, through pumps and tubing, to hose assemblies, with every solution sitting on it. The home page and product pages use it. Everything else is deliberately quiet.
- **Imagery.** The solution cards and product pages use AI-generated concept renderings, labelled as illustrative rather than photographs of Synergy Mechanics or SaniSure products or facilities. Replace these with approved company-owned or licensed product photographs when available. The pump and fluid-path drawings remain as technical diagrams.
- **Motion.** The pump animation has a visible Pause button. Solution cards open into a split view when the product cutout is hovered or keyboard-focused; the isolated concept render follows a restrained pointer tilt and gains a silhouette glow. This is a 2.5D effect, not a rotatable 3D model. True 3D product rotation requires approved GLB/GLTF or CAD-derived models. Motion stops for visitors who request reduced motion. There is no video, so there is nothing to caption or compress.
- **Logo.** No approved logo was available. The header uses a plain typographic name. Replace it when the company supplies logo files.
- **Claims.** Anything the company has not confirmed is held back. See `CONFIRMATIONS.md`.
- **Why no framework or CMS package.** The build environment could not reach the npm registry, so the site has no dependencies to install, update or secure. The trade-off is that staff edit text files, not a visual editor (see below).

## Routine edits

All wording lives in `content/`:

| To change | Edit |
|---|---|
| Phone, email, addresses, navigation, button label | `content/site.json` |
| Home page text | `content/home.json` |
| About, Quality, Inclusion, Contact, Privacy, Terms, 404 | `content/pages.json` |
| A product page | `content/products/<number>-<name>.json` |

Each file is plain text with labelled fields. Change the words between the quotation marks and leave the punctuation alone. A missing comma or quote will stop the build, and the host will say so and keep the previous version live.

To publish a held-back claim, find it in the file (it has a `pending` note beside it), delete the `pending` line and the braces around it so only the text remains, and save.

Editing without installing anything: put the project in a GitHub repository owned by the company, open a file on github.com, press the pencil icon, edit, and save. The host rebuilds automatically within a minute or two.

A visual editor (for example Decap CMS) can be added later on top of these same files. It was not added because it needs the company's GitHub and login setup and could not be tested here.

## Previewing and publishing

1. Save a change on a branch (GitHub offers this when you save).
2. The host builds a private preview address for that branch. Open it and check the change.
3. Merge the branch to `main`. The host publishes it to the live domain.

To preview on a computer: `node build.mjs && node scripts/dev-server.mjs dist 8788`, then open http://127.0.0.1:8788. Use `node build.mjs --preview` to see held-back items outlined.

## Hosting plan (not yet set up)

Nothing has been deployed. The code is written for Cloudflare Pages, which serves the site and runs `functions/api/contact.js` for the form.

| Service | Purpose | Account owner | Cost |
|---|---|---|---|
| GitHub | Stores the site and its history | Company | Free tier is enough; check current terms |
| Cloudflare Pages | Hosting, SSL, form function | Company | Free tier is likely enough; check current limits |
| Resend (or another email API) | Delivers form submissions | Company | Free tier is likely enough for modest volume; check current limits |
| Cloudflare Turnstile (optional) | Spam check | Company | Free |
| Domain registration | Existing domain | Company | Existing renewal, unchanged |

Create each account under a company email address, not a personal one, and record who holds the logins. Pricing and limits change, so confirm them before launch.

### Environment variables (set in Cloudflare Pages, never in the code)

- `RESEND_API_KEY`: key from the company's Resend account.
- `CONTACT_TO`: inbox that receives inquiries. Comma-separate several.
- `CONTACT_FROM`: a sender on a domain verified in Resend, such as `Synergy Mechanics Website <website@synergymechanics.com>`.
- `TURNSTILE_SECRET` (optional): then also put the public key in `turnstileSiteKey` in `content/site.json`.

Build settings: build command `node build.mjs`, output directory `dist`. No install step.

## Verification results

Run on 5 November 2026 against the local build:

- **Static checks (`scripts/check.mjs`)**: 15 pages, no broken internal links, every page has one h1, a unique title and description, a canonical address, a language, and alt text on images. The production build contains none of the held-back claims.
- **Browser checks (`scripts/shots.py`)**: all pages at desktop, tablet and phone widths with no console errors, no failed requests and no sideways scrolling. The only 404 is the deliberate not-found test URL.
- **Keyboard (`scripts/a11y.py`)**: skip link first; every stop on the home page has a visible focus style; the phone menu opens and closes with Escape.
- **Motion**: no animations run when reduced motion is requested; the Pause button is present otherwise.
- **Form (`scripts/test-form.py`, email provider replaced by a stand-in)**: empty and invalid entries show specific messages and focus the first error; an accepted message shows the success note; a rejected message shows an error with the direct phone and email, and the form stays visible.

## Known limits

- **The form has not sent a real email.** It was tested against a stand-in provider only. Send a real test after the accounts exist.
- **No colour-contrast tool pass beyond the helper in `scripts/contrast.py`**, no screen-reader test, and no test in Safari or Firefox. Chromium only.
- **Not deployed.** Domain routing, SSL, redirects (apex to www, or the reverse) and the live headers have not been checked, because they depend on the company's accounts.
- **Spam protection.** The hidden field and timing check catch simple bots and quietly pretend to succeed for them. Add Turnstile if real spam arrives.
- **Fonts** are bundled files. Check their licences are acceptable to the company (see `public/fonts/`).
- Nothing here guarantees uptime. Backups are the GitHub history plus the host's own deployment history.
