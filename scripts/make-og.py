"""Render public/og.png (1200x630) from the site's own type and colours. Run: python3 scripts/make-og.py"""
import re
from playwright.sync_api import sync_playwright
css = open('src/main.css').read()
bg = re.search(r'--(?:ink|deep|forest)[^:]*:\s*(#[0-9a-fA-F]{6})', css)
html = """<html><body style="margin:0;width:1200px;height:630px;background:#103b3d;color:#fff;font-family:'Inter',system-ui,sans-serif;display:flex;flex-direction:column;justify-content:center;padding:0 90px;box-sizing:border-box">
<div style="font-size:34px;font-weight:700;letter-spacing:-.5px">Synergy Mechanics</div>
<div style="font-size:76px;font-weight:800;letter-spacing:-2px;line-height:1.05;margin-top:28px;max-width:960px">Fluid handling for BioPharma, built around your process.</div>
<div style="height:10px;width:220px;background:#c8205f;margin-top:44px;border-radius:5px"></div></body></html>"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width':1200,'height':630}); pg.set_content(html); pg.screenshot(path='public/og.png'); b.close()
print('wrote public/og.png')
