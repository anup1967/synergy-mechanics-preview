"""Keyboard and reduced-motion checks. Usage: python3 scripts/a11y.py dist"""
import sys, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=sys.argv[1]); H.log_message = lambda *a, **k: None
httpd = socketserver.TCPServer(('127.0.0.1', 0), H); port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{port}'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1280, 'height': 800})
    pg.goto(base + '/', wait_until='networkidle')
    pg.keyboard.press('Tab')
    print('first tab stop:', pg.evaluate('document.activeElement.textContent.trim().slice(0,40)'))
    stops = []
    for _ in range(14):
        pg.keyboard.press('Tab')
        stops.append(pg.evaluate("(()=>{const e=document.activeElement;const s=getComputedStyle(e);return [e.tagName,(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,28),s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0||s.boxShadow!=='none']})()"))
    print('tab stops (tag, label, visible focus style):'); [print('  ', s) for s in stops]
    print('stops without visible focus:', [s for s in stops if not s[2]])
    # fluid-path buttons operable by keyboard
    btns = pg.locator('[aria-controls]').count(); print('aria-controls widgets on home:', btns)
    # mobile menu
    m = b.new_page(viewport={'width': 390, 'height': 844}); m.goto(base + '/', wait_until='networkidle')
    m.click('button:has-text("Menu")'); print('menu expanded:', m.evaluate("document.querySelector('button[aria-expanded]').getAttribute('aria-expanded')"))
    m.keyboard.press('Escape'); print('after Escape:', m.evaluate("document.querySelector('button[aria-expanded]').getAttribute('aria-expanded')"))
    # reduced motion: no running animations
    r = b.new_context(reduced_motion='reduce').new_page(); r.goto(base + '/', wait_until='networkidle'); r.wait_for_timeout(800)
    print('running animations with reduced motion:', r.evaluate("document.getAnimations().filter(a=>a.playState==='running').length"))
    n = b.new_context().new_page(); n.goto(base + '/', wait_until='networkidle'); n.wait_for_timeout(800)
    print('running animations without preference:', n.evaluate("document.getAnimations().filter(a=>a.playState==='running').length"))
    print('pause control present:', n.locator('button:has-text("Pause")').count())
    b.close()
