"""End-to-end form test against scripts/dev-server.mjs with the email provider mocked.
Checks: validation messages, a real success, an honest failure, and that success is never shown on failure."""
import subprocess, time, os, sys
from playwright.sync_api import sync_playwright

def run(mode, port):
    env = dict(os.environ, MOCK_PROVIDER=mode, RESEND_API_KEY='x', CONTACT_TO='test@example.com', CONTACT_FROM='Site <site@example.com>')
    srv = subprocess.Popen(['node', 'scripts/dev-server.mjs', 'dist', str(port)], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    time.sleep(1.2)
    result = {}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = b.new_page(viewport={'width': 1280, 'height': 900})
        pg.goto(f'http://127.0.0.1:{port}/contact/?product=mixing', wait_until='networkidle')
        result['preselected'] = pg.input_value('#f-interest')
        # empty submit -> validation
        pg.click('button[type=submit]')
        result['errors'] = [pg.inner_text(f'#{i}') for i in ('f-name-error', 'f-email-error', 'f-message-error')]
        result['focus_on_first_error'] = pg.evaluate('document.activeElement.id')
        pg.fill('#f-name', 'Test Person'); pg.fill('#f-email', 'not-an-email'); pg.fill('#f-message', 'short')
        pg.click('button[type=submit]')
        result['bad_email'] = pg.inner_text('#f-email-error')
        pg.fill('#f-email', 'person@example.com'); pg.fill('#f-message', 'We need 200 m of 8 mm ID tubing for a filling line.')
        time.sleep(1.8)  # the function rejects instant submissions as bots
        pg.click('button[type=submit]')
        pg.wait_for_timeout(1200)
        result['ok_visible'] = pg.is_visible('#form-ok')
        result['err_visible'] = pg.is_visible('#form-error')
        result['err_text'] = pg.inner_text('#form-error p') if result['err_visible'] else ''
        result['form_hidden'] = not pg.is_visible('#inquiry-form')
        b.close()
    srv.terminate(); log = srv.stdout.read()
    return result, log

for mode, port in (('ok', 8791), ('fail', 8792)):
    r, log = run(mode, port)
    print(f'--- provider {mode} ---')
    for k, v in r.items(): print(f'  {k}: {v}')
    print('  server log:', [l for l in log.splitlines() if 'mock' in l])
