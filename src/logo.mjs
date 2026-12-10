// Synergy Mechanics logo, redrawn as vector from the supplied logo image.
// Geometry was measured from that image: three identical thin ellipses (rx 14.7, ry 54) turned 0, +45 and -45 degrees
// around one centre, each fading out toward its lower-right; the wordmark overlaps the rings with a clear gap around the letters.
// The rings turn like orbits (CSS, see main.css). The wordmark uses the site's own Inter fonts.
const CX = 67.4, CY = 61.2, RX = 14.7, RY = 54, W = 2.35, HALO = 5.4;
const COLORS = { v: '#4ccbfe', b: '#1013f0', m: '#65f7d5' };
const ROT = { v: 0, b: 45, m: -45 };

export const logoSvg = (cls = 'logo-svg', id = 'lg') => {
  const fade = (k) => `<linearGradient id="${id}-f${k}" gradientUnits="userSpaceOnUse" x1="0" y1="${RY}" x2="${RX}" y2="0"><stop offset="0" stop-color="${COLORS[k]}"/><stop offset="1" stop-color="${COLORS[k]}" stop-opacity=".04"/></linearGradient>`;
  const g = (k, inner) => `<g transform="translate(${CX} ${CY}) rotate(${ROT[k]})">${inner}</g>`;
  const e = (k, extra) => `<ellipse class="rg rg-${k}" cx="0" cy="0" rx="${RX}" ry="${RY}" fill="none" pathLength="360" ${extra}/>`;
  const ring = (k) => g(k, e(k, `stroke="${COLORS[k]}" stroke-width="${W}" stroke-dasharray="270 90" stroke-dashoffset="-90"`) + e(k, `stroke="url(#${id}-f${k})" stroke-width="${W}" stroke-dasharray="90 270"`));
  const halo = (k) => g(k, `<ellipse class="rg rg-${k}" cx="0" cy="0" rx="${RX}" ry="${RY}" fill="none" stroke="#000" stroke-width="${HALO}"/>`);
  const mask = (n, ringsAbove) => `<mask id="${id}-m${n}" maskUnits="userSpaceOnUse" x="20" y="0" width="180" height="122"><rect x="20" y="0" width="180" height="122" fill="#fff"/>${ringsAbove.map(halo).join('')}<use href="#${id}-wm" fill="#000" stroke="#000" stroke-width="2.6" stroke-linejoin="round"/></mask>`;
  return `<svg class="${cls} atom" viewBox="24 3 192 116" role="img" aria-label="Synergy Mechanics" xmlns="http://www.w3.org/2000/svg">
<defs>${fade('v')}${fade('b')}${fade('m')}
<g id="${id}-wm"><text transform="skewX(-12)" x="87.9" y="69.6" font-family="Inter Display, Inter, sans-serif" font-weight="600" font-size="24.8" textLength="121" lengthAdjust="spacingAndGlyphs">SYNERGY</text><text transform="skewX(-12)" x="128.6" y="84" font-family="Inter, sans-serif" font-weight="500" font-size="13.8" textLength="78" lengthAdjust="spacingAndGlyphs">Mechanics</text></g>
${mask(1, ['b', 'v'])}${mask(2, ['v'])}${mask(3, [])}</defs>
<g class="rings"><g mask="url(#${id}-m1)">${ring('m')}</g><g mask="url(#${id}-m2)">${ring('b')}</g><g mask="url(#${id}-m3)">${ring('v')}</g></g>
<g class="wordmark"><use href="#${id}-wm" stroke="currentColor" stroke-width=".18" stroke-linejoin="round"/><g class="tm" aria-hidden="true"><circle cx="205" cy="47.5" r="7.4" fill="none" stroke="currentColor" stroke-width="1.5"/><text x="205" y="51.4" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="10.6" fill="currentColor" stroke="none">R</text></g></g>
</svg>`;
};
