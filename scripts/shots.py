"""Render pages in headless Chrome and report console errors and failed requests.
Usage: python3 scripts/shots.py <site-dir> <out-dir> [page ...]"""
import sys, os, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright

site, out = sys.argv[1], sys.argv[2]
only = sys.argv[3:]
os.makedirs(out, exist_ok=True)
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=site)
H.log_message = lambda *a, **k: None
httpd = socketserver.TCPServer(('127.0.0.1', 0), H)
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()

PAGES = {
  'home': '/', 'solutions': '/solutions/', 'sanisure': '/solutions/sanisure-usa/', 'custom': '/custom-orders/',
  'tubing': '/solutions/pharma-grade-tubing/', 'fittings': '/solutions/gaskets-fittings/',
  'synsil': '/solutions/synsil-silicone-tubing/', 'hoses': '/solutions/synsil-hoses/',
  'hose': '/solutions/hose-assemblies/', 'about': '/about/', 'quality': '/quality-support/',
  'roshni': '/roshni-foundation/', 'resources': '/resources/', 'search': '/search/?q=silicone', 'contact': '/contact/', 'privacy': '/privacy/', 'nf': '/nope-404/',
}
SIZES = {'d': (1440, 900), 't': (820, 1100), 'm': (390, 844)}
problems = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for sz, (w, h) in SIZES.items():
        ctx = b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce')
        for name, path in PAGES.items():
            if only and name not in only: continue
            pg = ctx.new_page()
            pg.on('console', lambda m, n=name, s=sz: problems.append((s, n, 'console', m.text)) if m.type in ('error', 'warning') else None)
            pg.on('requestfailed', lambda r, n=name, s=sz: problems.append((s, n, 'failed', r.url)))
            pg.on('response', lambda r, n=name, s=sz: problems.append((s, n, str(r.status), r.url)) if r.status >= 400 and not (n == 'nf' and r.url.endswith('nope-404/')) else None)
            pg.goto(f'http://127.0.0.1:{port}{path}', wait_until='networkidle')
            pg.screenshot(path=f'{out}/{name}-{sz}.png', full_page=True)
            # horizontal overflow check
            ov = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
            if ov > 0: problems.append((sz, name, 'overflow-x', str(ov)))
            pg.close()
        ctx.close()
    b.close()
print('PROBLEMS:' if problems else 'No console errors, failed requests or horizontal overflow.')
for x in problems: print(' ', x)
