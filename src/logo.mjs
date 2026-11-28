// Synergy Mechanics logo: three orbit rings (animated) plus a crisp, resolution-independent wordmark set in the site's own fonts.
const ring = (cls, rot, rx, ry, w, grad) => `<g transform="rotate(${rot} 135 180)"><g class="orbit ${cls}"><ellipse cx="135" cy="180" rx="${rx}" ry="${ry}" fill="none" stroke="url(#${grad})" stroke-width="${w}" stroke-linecap="round"/></g></g>`;
export const logoSvg = (cls = 'logo-svg') => `<svg class="${cls} atom" viewBox="0 0 710 360" role="img" aria-label="Synergy Mechanics" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="lg-a" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#0a2bd6"/><stop offset="1" stop-color="#2b6bff"/></linearGradient>
<linearGradient id="lg-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd6ff"/><stop offset="1" stop-color="#1fa6ef"/></linearGradient>
<linearGradient id="lg-c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5ff0cc"/><stop offset="1" stop-color="#18b9d6"/></linearGradient>
<radialGradient id="lg-n"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#2b9cff"/></radialGradient>
</defs>
<g class="rings">${ring('o2', 0, 38, 160, 11, 'lg-b')}${ring('o3', 35, 124, 46, 10, 'lg-c')}${ring('o1', -35, 124, 46, 11, 'lg-a')}</g>
<g class="wordmark" transform="translate(166 0)" fill="currentColor"><text transform="skewX(-12)" x="103.9" y="203" font-family="Inter Display, Inter, sans-serif" font-weight="600" font-size="78" textLength="384" lengthAdjust="spacingAndGlyphs">SYNERGY</text><text transform="skewX(-12)" x="207.4" y="257" font-family="Inter, sans-serif" font-weight="500" font-size="47" textLength="258" lengthAdjust="spacingAndGlyphs">Mechanics</text></g>
</svg>`;
