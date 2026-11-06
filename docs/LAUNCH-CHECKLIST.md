# Launch checklist

Tick each item and note who checked it and when.

## Before accounts
- [ ] Company supplies the items in `CONFIRMATIONS.md` section A (logo, legal name, phones, address, legal text, inbox).
- [ ] Decide which held-back claims are confirmed. Remove their `pending` notes. Rebuild and read `dist-preview` to be sure nothing is left outlined by mistake.

## Accounts and setup
- [ ] GitHub repository created under a company account; code pushed.
- [ ] Cloudflare Pages project connected to the repository (build `node build.mjs`, output `dist`).
- [ ] Resend account created; sending domain verified (SPF and DKIM records added at the domain's DNS).
- [ ] Environment variables set: `RESEND_API_KEY`, `CONTACT_TO`, `CONTACT_FROM`. Turnstile optional.
- [ ] Two named people hold admin access to each account.

## Form
- [ ] Submit a real inquiry from the preview address. It arrives in the intended inbox with the right subject and reply-to.
- [ ] Submit with a wrong provider key (temporary). The page shows the error, never the success note.
- [ ] Empty form and bad email show the expected messages.

## Pages and links (on the preview address)
- [ ] Every item in the header, footer and mobile menu opens the right page.
- [ ] Every "Discuss a project" button opens Contact; product buttons arrive with the product preselected.
- [ ] Each email link opens a new message; each phone link offers to call the right number.
- [ ] Privacy and Terms open and are marked for review, or carry approved text.
- [ ] A made-up address shows the not-found page.
- [ ] Reload and open each page address directly.
- [ ] `node scripts/check.mjs dist` reports no problems.

## Domain
- [ ] Domain points to Cloudflare Pages as instructed by the Pages custom-domain screen.
- [ ] https works and the certificate is valid.
- [ ] One host is canonical: `www` and the bare domain redirect to it. The pages declare `https://www.synergymechanics.com`.
- [ ] `/sitemap.xml` and `/robots.txt` load on the live domain.
- [ ] Old page addresses people may have shared still end somewhere sensible (the old site was one page with `#` sections).

## After launch
- [ ] Share the link on one phone and one computer: the preview card shows the right title and image.
- [ ] Add the site to Google Search Console and submit the sitemap.
- [ ] Put the renewal dates for the domain and any paid plans in the company calendar.
- [ ] Re-run the checks after the first real content edit.
