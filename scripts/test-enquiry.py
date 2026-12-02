"""End-to-end: enquiry list across pages, one enquiry with several products, brochure gate (queued and ready), token guard."""
import subprocess, time, os, sys, shutil, urllib.request, urllib.error
from playwright.sync_api import sync_playwright

def serve(port, extra_env):
    env = dict(os.environ, MOCK_PROVIDER='ok', RESEND_API_KEY='x', CONTACT_TO='t@example.com', CONTACT_FROM='S <s@example.com>', **extra_env)
    p = subprocess.Popen(['node', 'scripts/dev-server.mjs', 'dist', str(port)], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    time.sleep(1.2); return p

def status(url):
    try: return urllib.request.urlopen(url).status
    except urllib.error.HTTPError as e: return e.code

# 1. brochure NOT published, secret set
srv = serve(8801, {'DOWNLOAD_SECRET': 'test-secret'})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1280, 'height': 900})
    pg.goto('http://127.0.0.1:8801/', wait_until='networkidle')
    print('pill hidden at start:', pg.is_hidden('.enq-pill'))
    btns = pg.locator('.ptile [data-enq-add]')
    print('add buttons on home:', btns.count())
    btns.nth(0).click(); btns.nth(1).click()
    print('pressed:', [btns.nth(i).get_attribute('aria-pressed') for i in range(2)], 'pill count:', pg.inner_text('.enq-pill-count'))
    pg.goto('http://127.0.0.1:8801/solutions/sanisure-usa/', wait_until='networkidle')
    pg.locator('[data-enq-add="sanisure-mixed4sure"]:visible').first.click()
    print('persisted + added on product page, count:', pg.inner_text('.enq-pill-count'))
    pg.click('.enq-pill'); pg.wait_for_load_state('networkidle')
    print('on contact:', pg.url, '| box visible:', pg.is_visible('#enquiry-list'), '| items:', pg.locator('[data-enq-items] li').count())
    pg.click('[data-enq-remove]:first-of-type >> nth=0')
    print('after remove:', pg.locator('[data-enq-items] li').count())
    pg.fill('#f-name', 'Multi Buyer'); pg.fill('#f-email', 'm@example.com'); pg.fill('#f-message', 'Please quote all of these items.')
    time.sleep(1.8); pg.click('#inquiry-form button[type=submit]'); pg.wait_for_timeout(1000)
    print('sent:', pg.is_visible('#form-ok'), '| list cleared:', pg.evaluate("JSON.parse(localStorage.getItem('sm-enquiry')||'[]').length"))
    # brochure queued (file missing)
    pg.goto('http://127.0.0.1:8801/resources/', wait_until='networkidle')
    pg.fill('#b-name', 'Brochure Person'); pg.fill('#b-email', 'b@example.com'); time.sleep(1.8)
    pg.click('#brochure-form button[type=submit]'); pg.wait_for_timeout(1000)
    print('brochure queued text visible:', pg.is_visible('[data-brochure-queued]'), '| download link visible:', pg.is_visible('[data-brochure-link]'))
    b.close()
log = (srv.terminate(), srv.stdout.read())[1]
print([l for l in log.splitlines() if 'mock' in l])

# 2. brochure published + secret set
os.makedirs('dist/private-downloads', exist_ok=True)
open('dist/private-downloads/synergy-brochure.pdf', 'wb').write(b'%PDF-1.4 test')
srv = serve(8802, {'DOWNLOAD_SECRET': 'test-secret'})
print('direct file, no token ->', status('http://127.0.0.1:8802/private-downloads/synergy-brochure.pdf'))
print('direct file, bad token ->', status('http://127.0.0.1:8802/private-downloads/synergy-brochure.pdf?t=1.abc'))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 800})
    pg.goto('http://127.0.0.1:8802/resources/', wait_until='networkidle')
    pg.fill('#b-name', 'Brochure Person'); pg.fill('#b-email', 'b@example.com'); time.sleep(1.8)
    pg.click('#brochure-form button[type=submit]'); pg.wait_for_timeout(1000)
    href = pg.get_attribute('[data-brochure-link]', 'href')
    print('ready link visible:', pg.is_visible('[data-brochure-link]'), '| href:', href[:60])
    print('with real token ->', status('http://127.0.0.1:8802' + href))
    print('token for another path would fail; tampered ->', status('http://127.0.0.1:8802' + href[:-2] + 'xx'))
    b.close()
srv.terminate()
shutil.rmtree('dist/private-downloads')
