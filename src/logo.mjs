// Synergy Mechanics logo, redrawn as vector from the company's original logo image.
// Ring geometry was fitted to that image (least-squares ellipses on each ring's pixels) and scaled to the wordmark:
//   sky ring    upright,        teal ring tilted -52 deg,   indigo ring tilted +52 deg, all on one centre.
// Stacking as in the original: teal at the back, sky over teal, indigo over both, with no gaps where rings cross.
// Each ring fades the way the original does: the sky ring's right side fades out, the teal ring's upper side ends under
// the sky ring and its lower-right tip fades away, and the indigo ring's lower arc stops just past the sky ring.
// The rings turn like orbits (CSS animates rx, see main.css). The wordmark and the (R) mark are unchanged.
const CX = 71.3, CY = 61.4;
const RINGS = {
  m: { color: '#84cdbf', rx: 14.9, ry: 58.0, rot: -51.8, w: 2.8 }, // teal
  v: { color: '#5ac6ef', rx: 16.7, ry: 51.5, rot: 0.3, w: 3.0 },   // sky
  b: { color: '#3d4fa3', rx: 15.4, ry: 57.2, rot: 51.7, w: 3.2 },  // indigo
};

// Arc-length position (0..360) of ellipse angle phi, so dash gaps land where the original's gaps are.
const arcPos = (rx, ry, deg) => {
  const n = 2000, f = (t) => Math.hypot(rx * Math.sin(t), ry * Math.cos(t));
  let total = 0, upto = 0; const lim = (deg * Math.PI) / 180;
  for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * 2 * Math.PI, d = f(t) * (2 * Math.PI / n); total += d; if (t < lim) upto += d; }
  return +((upto / total) * 360).toFixed(2);
};

export const logoSvg = (cls = 'logo-svg', id = 'lg') => {
  const r = RINGS;
  const tA = arcPos(r.m.rx, r.m.ry, 332), tB = arcPos(r.m.rx, r.m.ry, 82); // gap from phi 332 round to 82 (through 0)
  const iA = arcPos(r.b.rx, r.b.ry, 12), iB = arcPos(r.b.rx, r.b.ry, 332);   // indigo visible from phi 12 to 332
  const dash = {
    m: `0 ${tB} ${(tA - tB).toFixed(2)} ${(360 - tA).toFixed(2)}`,
    v: '',
    b: `0 ${iA} ${(iB - iA).toFixed(2)} ${(360 - iB).toFixed(2)}`,
  };
  const grads = `
<linearGradient id="${id}-gv" x1=".5" y1=".5" x2=".98" y2=".596"><stop offset="0" stop-color="${r.v.color}"/><stop offset=".3" stop-color="${r.v.color}" stop-opacity=".82"/><stop offset=".55" stop-color="${r.v.color}" stop-opacity=".6"/><stop offset=".7" stop-color="${r.v.color}" stop-opacity=".42"/><stop offset=".85" stop-color="${r.v.color}" stop-opacity=".24"/><stop offset=".97" stop-color="${r.v.color}" stop-opacity=".04"/></linearGradient>
<linearGradient id="${id}-gm" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${r.m.color}" stop-opacity=".12"/><stop offset=".015" stop-color="${r.m.color}" stop-opacity=".45"/><stop offset=".065" stop-color="${r.m.color}" stop-opacity=".7"/><stop offset=".145" stop-color="${r.m.color}" stop-opacity=".86"/><stop offset=".37" stop-color="${r.m.color}"/></linearGradient>`;
  const ring = (k, stroke) => `<g transform="translate(${CX} ${CY}) rotate(${r[k].rot})"><ellipse class="rg rg-${k}" cx="0" cy="0" rx="${r[k].rx}" ry="${r[k].ry}" fill="none" stroke="${stroke}" stroke-width="${r[k].w}"${dash[k] ? ` pathLength="360" stroke-dasharray="${dash[k]}"` : ''}/></g>`;
  return `<svg class="${cls} atom" viewBox="24 3 192 116" role="img" aria-label="Synergy Mechanics" xmlns="http://www.w3.org/2000/svg">
<defs>${grads}
<g id="${id}-wm"><text transform="skewX(-12)" x="87.9" y="69.6" font-family="Inter Display, Inter, sans-serif" font-weight="600" font-size="24.8" textLength="121" lengthAdjust="spacingAndGlyphs">SYNERGY</text><text transform="skewX(-12)" x="128.6" y="84" font-family="Inter, sans-serif" font-weight="500" font-size="13.8" textLength="78" lengthAdjust="spacingAndGlyphs">Mechanics</text></g>
<mask id="${id}-m" maskUnits="userSpaceOnUse" x="0" y="-10" width="220" height="140"><rect x="0" y="-10" width="220" height="140" fill="#fff"/><use href="#${id}-wm" fill="#000" stroke="#000" stroke-width="2.6" stroke-linejoin="round"/></mask></defs>
<g class="rings" mask="url(#${id}-m)">${ring('m', `url(#${id}-gm)`)}${ring('v', `url(#${id}-gv)`)}${ring('b', r.b.color)}</g>
<g class="wordmark"><use href="#${id}-wm" stroke="currentColor" stroke-width=".18" stroke-linejoin="round"/><g class="tm" aria-hidden="true"><circle cx="205" cy="47.5" r="7.4" fill="none" stroke="currentColor" stroke-width="1.5"/><text x="205" y="51.4" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="10.6" fill="currentColor" stroke="none">R</text></g></g>
</svg>`;
};
