"""Render social share cards (1200x630 JPG) into public/og/.
Needs a built site served at http://localhost:8099 (cd dist && python3 -m http.server 8099).
Run: python3 scripts/make-og.py"""
import json, re, glob, os
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(os.path.join(ROOT, 'public/og'), exist_ok=True)
home = open(os.path.join(ROOT, 'dist/index.html'), encoding='utf-8').read()
logo = re.search(r'<a class="brand"[^>]*>(<svg.*?</svg>)</a>', home, re.S).group(1)

def tm(s):
    s = re.sub(r'\b(SynSil|Synergy Mechanics)(?!™)', r'\1™', s)
    return re.sub(r'\bSaniSure(?![®™])', 'SaniSure®', s)

OG_CUTOUTS = {
    'synsil-silicone-tubing': '/images/photos/synsil-tubing-coil.webp',
    'synsil-hoses': '/images/photos/hose-braided-2.webp',
    'gaskets-fittings': '/images/photos/gaskets-clear.webp',
    'custom-assemblies': '/images/photos/hose-braided-triclamp.webp',
}
def img_for(slug):
    return OG_CUTOUTS.get(slug, f'/images/products/{slug}-complete.webp')

cards = [('home', 'Driven by Passion, Powered by Innovation', 'Fluid handling for BioPharma, built around your process.', '', '/images/products/pumps-pump-tubing-complete.webp')]
for f in sorted(glob.glob(os.path.join(ROOT, 'content/products/*.json'))):
    d = json.load(open(f, encoding='utf-8'))
    cards.append((d['slug'], 'SynSil range', d['title'], d.get('lead', ''), img_for(d['slug'])))
sani = json.load(open(os.path.join(ROOT, 'content/sanisure.json'), encoding='utf-8'))
cards.append(('sanisure-usa', 'Section B', 'SaniSure single-use technologies', sani['lead'], '/images/sanisure/one2fill.webp'))
cards.append(('arai-pumps', 'Section C', 'ARAI pumps', 'API 610 centrifugal pumps for special applications from Arai Japan, with pump parts made at our Dombivli factory.', '/images/arai/vs6-high-temp.webp'))
for slug, kicker, title in [('about', 'About us', 'SynSil products and the SaniSure partnership'),
                            ('roshini-foundation', 'Community', 'Roshini Foundation'),
                            ('quality-support', 'Quality and support', 'Advice, trials, documentation and service'),
                            ('contact', 'Contact', 'Tell us about your fluid path'),
                            ('resources', 'Resources', 'Brochures and product documents'),
                            ('solutions', 'Solutions', 'SynSil, SaniSure and ARAI Pumps')]:
    cards.append((slug, kicker, title, '', None))

TPL = """<!doctype html><html><head><style>
@font-face{font-family:Lora;src:url(/fonts/Lora-Variable.woff) format('woff');font-weight:400 700}
@font-face{font-family:'Inter Display';src:url(/fonts/InterDisplay-SemiBold.woff) format('woff');font-weight:600}
@font-face{font-family:Inter;src:url(/fonts/Inter-Medium.woff) format('woff');font-weight:500}
html,body{margin:0}
body{width:1200px;height:630px;overflow:hidden;position:relative;color:#fff;font-family:Lora,serif;
 background:radial-gradient(ellipse 55% 75% at 78% 52%,rgba(111,240,211,.22),transparent 70%),radial-gradient(ellipse 60% 60% at 0% 100%,rgba(76,203,254,.12),transparent 70%),linear-gradient(125deg,#071f24,#092b31 45%,#0e3a40)}
.rings{position:absolute;right:-140px;top:-120px;width:760px;height:760px;border-radius:50%;border:1px solid rgba(154,245,224,.12);box-shadow:inset 0 0 120px rgba(111,240,211,.06)}
.rings:after{content:"";position:absolute;inset:90px;border-radius:50%;border:1px solid rgba(154,245,224,.08)}
.logo{position:absolute;left:72px;top:54px;width:210px;color:#fff}.logo svg{width:100%;height:auto;overflow:visible}.logo .wordmark,.logo .wordmark use,.logo .wordmark text,.logo #lg-wm text{fill:#fff;color:#fff}
.copy{position:absolute;left:76px;top:200px;width:%W%px}
.kicker{font:600 19px Inter,sans-serif;letter-spacing:.14em;white-space:nowrap;text-transform:uppercase;color:#9af5e0;display:flex;align-items:center;gap:16px;margin-bottom:22px}
.kicker:before{content:"";width:44px;height:2px;background:#6ff0d3}
h1{margin:0;font-weight:600;font-size:%FS%px;line-height:1.08;letter-spacing:-.02em}
p{margin:22px 0 0;font-size:25px;line-height:1.45;color:rgba(236,240,234,.82)}
.pic{position:absolute;right:40px;top:50%;transform:translateY(-50%);width:470px;height:470px;object-fit:contain;filter:drop-shadow(0 30px 40px rgba(0,0,0,.45))}
.bar{position:absolute;left:0;right:0;bottom:0;height:8px;background:linear-gradient(90deg,#4ccbfe,#6ff0d3)}
.url{position:absolute;left:76px;bottom:40px;font:500 20px Inter,sans-serif;color:rgba(236,240,234,.65)}
</style></head><body><div class="rings"></div><div class="logo">%LOGO%</div>
<div class="copy"><div class="kicker">%K%</div><h1>%T%</h1>%P%</div>%IMG%<div class="url">synergymechanics.com</div><div class="bar"></div></body></html>"""

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1200, 'height': 630})
    for slug, kicker, title, lead, img in cards:
        title, lead = tm(title), tm(lead)
        width = 600 if img else 1000
        fs = 64 if len(title) < 26 else (54 if len(title) < 44 else 46)
        if slug == 'home': fs = 58
        if not img and len(title) < 50: fs = 66
        lead_html = f'<p>{lead}</p>' if lead and len(lead) < 150 else ''
        html = (TPL.replace('%LOGO%', logo).replace('%K%', tm(kicker)).replace('%T%', title).replace('%P%', lead_html)
                .replace('%W%', str(width)).replace('%FS%', str(fs))
                .replace('%IMG%', f'<img class="pic" src="{img}">' if img else ''))
        pg.goto('http://localhost:8099/404.html')
        pg.set_content(html, wait_until='networkidle')
        pg.wait_for_timeout(300)
        out = os.path.join(ROOT, f'public/og/{slug}.jpg')
        pg.screenshot(path=out, type='jpeg', quality=86)
        print('wrote', os.path.relpath(out, ROOT))
    b.close()
