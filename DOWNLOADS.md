# Brochure and documents

## The brochure (only after an enquiry)
1. Put the finished PDF at `public/private-downloads/synergy-brochure.pdf` (exact name).
2. In Cloudflare Pages > Settings > Environment variables, add `DOWNLOAD_SECRET` with a long random text (40+ characters).
3. Push. The Downloads page then shows "Get the brochure"; after a visitor sends their details they get a link valid for 15 minutes.
   Until both exist, visitors see "we will email it", and the enquiry email tells you to send it manually.

## Open documents (anyone can download)
Drop PDFs into `public/downloads/`. They appear on the Downloads page automatically.
Name them like `datasheet-synsil.pdf`, `catalogue-2026.pdf`, `quality-certificate.pdf` so they land under the right filter.
For a nicer title or type, list the file in `content/downloads.json` under `documents`.
