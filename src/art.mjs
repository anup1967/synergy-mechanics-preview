// Illustrations for the Synergy Mechanics site. All are original line art,
// clearly illustrative. They are not photographs of company products or sites.

const v = (n) => `var(--${n})`;
const st = (fill, stroke, w = 2, extra = '') =>
  `style="fill:${fill};stroke:${stroke};stroke-width:${w};${extra}"`;
const txt = (x, y, s, anchor = 'start') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" class="art-label">${s}</text>`;
const leader = (x1, y1, x2, y2) =>
  `<path d="M${x1},${y1} L${x2},${y2}" style="stroke:${v('ink')};stroke-width:1.25;fill:none"/><circle cx="${x2}" cy="${y2}" r="3" style="fill:${v('ink')}"/>`;

const open = (label, cls = '', vb = '0 0 520 330') =>
  `<svg class="art ${cls}" viewBox="${vb}" role="img" aria-label="${label}" focusable="false">`;

export function pumpArt() {
  return `${open('Illustration of a peristaltic pump. Rollers on a rotating head squeeze a flexible tube and push fluid along it, from the inlet on the left to the outlet on the right.', 'art-pump', '0 8 520 330')}
<path d="M108,150 A152,152 0 0 0 412,150 L388,150 A128,128 0 0 1 132,150 Z" ${st(v('silicone'), v('steel'), 2)}/>
<path d="M20,150 H148 A112,112 0 0 0 372,150 H500" fill="none" style="stroke:${v('steel')};stroke-width:31;stroke-linecap:butt"/>
<path d="M20,150 H148 A112,112 0 0 0 372,150 H500" fill="none" style="stroke:${v('clear')};stroke-width:28;stroke-linecap:butt"/>
<path d="M20,150 H148 A112,112 0 0 0 372,150 H500" fill="none" style="stroke:${v('media')};stroke-width:17;stroke-linecap:butt"/>
<path class="flow" d="M20,150 H148 A112,112 0 0 0 372,150 H500" fill="none" style="stroke:#fff;stroke-opacity:.6;stroke-width:5;stroke-linecap:round;stroke-dasharray:14 38"><animate attributeName="stroke-dashoffset" from="0" to="-52" dur="0.9s" repeatCount="indefinite"/></path>
<g class="particles" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<circle r="${i % 3 === 0 ? 5.5 : 4}" class="particle ${i % 2 ? 'p-mint' : 'p-sky'}"><animateMotion dur="7.2s" begin="-${(i * 0.8).toFixed(1)}s" repeatCount="indefinite" path="M20,150 H148 A112,112 0 0 0 372,150 H500"/></circle>`).join('')}</g>
<defs><radialGradient id="rotor-face" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".65" stop-color="#eef4f8"/><stop offset="1" stop-color="#c8d9e6"/></radialGradient></defs>
<g class="rotor">
  <animateTransform attributeName="transform" type="rotate" from="0 260 150" to="-360 260 150" dur="6s" repeatCount="indefinite"/>
  <circle cx="260" cy="150" r="106" style="fill:none;stroke:none"/>
  <circle cx="260" cy="150" r="93" style="fill:none;stroke:#8fb0bf;stroke-width:3;stroke-linecap:round;stroke-dasharray:1 14.5;opacity:.85"/>
  <circle cx="260" cy="150" r="76" style="fill:url(#rotor-face);stroke:#7a8d9a;stroke-width:2"/>
  <circle cx="260" cy="150" r="52" style="fill:none;stroke:#567c8d;stroke-width:1.5;stroke-opacity:.4;stroke-dasharray:4 7"/>
  <g style="stroke:#567c8d;stroke-width:4.5;stroke-linecap:round">
    <path d="M260,150 L260,240"/><path d="M260,150 L182,105"/><path d="M260,150 L338,105"/>
  </g>
  <g style="fill:#fff;stroke:#2f4156;stroke-width:3">
    <circle cx="260" cy="240" r="14"/><circle cx="182" cy="105" r="14"/><circle cx="338" cy="105" r="14"/>
  </g>
  <g style="fill:#8fb0bf"><circle cx="260" cy="240" r="5"/><circle cx="182" cy="105" r="5"/><circle cx="338" cy="105" r="5"/></g>
  <circle cx="260" cy="150" r="13" style="fill:#2f4156"/>
  <circle cx="260" cy="150" r="5" style="fill:#8fb0bf"/>
</g>
${txt(22, 128, 'Inlet')}${txt(498, 128, 'Outlet', 'end')}
</svg>`;
}

export function tubingArt() {
  return `${open('Illustration of a length of tubing in side section and cross section, with the inside diameter and wall thickness marked.', 'art-tubing')}
<g ${st(v('clear'), v('steel'), 2)}>
  <rect x="30" y="112" width="250" height="26"/><rect x="30" y="192" width="250" height="26"/>
</g>
<rect x="30" y="138" width="250" height="54" style="fill:${v('media')}"/>
<path class="flow-x" d="M30,165 H280" style="stroke:#fff;stroke-opacity:.5;stroke-width:5;stroke-dasharray:14 38;fill:none"/>
<circle cx="410" cy="150" r="76" ${st(v('clear'), v('steel'), 2)}/>
<circle cx="410" cy="150" r="52" ${st(v('media'), v('steel'), 2)}/>
<path d="M358,248 H462 M358,238 V258 M462,238 V258" style="stroke:${v('ink')};stroke-width:1.5;fill:none"/>
${txt(410, 282, 'Inside diameter', 'middle')}
${leader(448, 100, 470, 58)}${txt(506, 46, 'Wall thickness', 'end')}
${leader(120, 125, 120, 76)}${txt(120, 64, 'Tube wall', 'middle')}
${txt(155, 306, 'Side section', 'middle')}${txt(410, 306, 'Cross section', 'middle')}
</svg>`;
}

export function fittingsArt() {
  return `${open('Illustration of a sanitary connection in section: two fittings with a gasket between them, held together by a clamp.', 'art-fittings')}
<g ${st(v('silicone'), v('steel'), 2)}>
  <rect x="40" y="125" width="185" height="80"/><rect x="295" y="125" width="185" height="80"/>
  <rect x="225" y="90" width="25" height="150"/><rect x="270" y="90" width="25" height="150"/>
</g>
<rect x="250" y="100" width="20" height="130" style="fill:${v('ink')}"/>
<rect x="40" y="147" width="440" height="36" style="fill:${v('media')}"/>
<path class="flow-x" d="M40,165 H480" style="stroke:#fff;stroke-opacity:.5;stroke-width:5;stroke-dasharray:14 38;fill:none"/>
<g ${st(v('steel'), v('ink'), 2)}>
  <polygon points="214,70 306,70 306,86 292,98 228,98 214,86"/>
  <polygon points="214,260 306,260 306,244 292,232 228,232 214,244"/>
</g>
${txt(130, 108, 'Fitting', 'middle')}${leader(130, 114, 130, 126)}
${txt(344, 52, 'Clamp')}${leader(340, 48, 304, 74)}
${txt(344, 304, 'Gasket')}${leader(340, 300, 262, 214)}
</svg>`;
}

export function synsilArt() {
  const rings = [118, 98, 78, 58]
    .map(
      (r) =>
        `<circle cx="215" cy="165" r="${r}" style="fill:none;stroke:${v('steel')};stroke-width:19"/><circle cx="215" cy="165" r="${r}" style="fill:none;stroke:${v('clear')};stroke-width:16"/>`
    )
    .join('');
  return `${open('Illustration of silicone tubing wound on a reel, with the free end running to the right.', 'art-synsil')}
${rings}
<circle cx="215" cy="165" r="38" ${st(v('silicone'), v('steel'), 2)}/>
<circle cx="215" cy="165" r="9" style="fill:${v('ink')}"/>
<path d="M333,165 H500" style="stroke:${v('steel')};stroke-width:19;fill:none"/>
<path d="M333,165 H500" style="stroke:${v('clear')};stroke-width:16;fill:none"/>
<path d="M333,165 H500" style="stroke:${v('media')};stroke-width:8;fill:none"/>
${txt(215, 22, 'Tubing wound on a reel', 'middle')}
${txt(416, 210, 'Free end', 'middle')}
</svg>`;
}

export function mixingArt() {
  return `${open('Illustration of a mixing vessel with fluid inside and a magnetic drive below the base that turns the agitator.', 'art-mixing')}
<defs><clipPath id="vessel-clip"><rect x="170" y="60" width="180" height="190" rx="26"/></clipPath></defs>
<g clip-path="url(#vessel-clip)"><rect x="170" y="118" width="180" height="140" style="fill:${v('media')}"/></g>
<rect x="170" y="60" width="180" height="190" rx="26" ${st('none', v('steel'), 3)}/>
<g style="fill:none;stroke:#fff;stroke-opacity:.55;stroke-width:3;stroke-linecap:round">
  <path d="M205,160 q55,-26 110,0"/><path d="M205,196 q55,26 110,0"/>
</g>
<rect x="232" y="226" width="56" height="10" rx="5" ${st(v('paper'), v('ink'), 2)}/>
<rect x="222" y="254" width="76" height="26" rx="4" style="fill:${v('ink')}"/>
<path d="M60,58 H214 V88" style="stroke:${v('steel')};stroke-width:15;fill:none;stroke-linejoin:round"/>
<path d="M60,58 H214 V88" style="stroke:${v('clear')};stroke-width:12;fill:none;stroke-linejoin:round"/>
${txt(60, 40, 'Fluid in')}
${txt(380, 150, 'Fluid')}${leader(374, 146, 330, 146)}
${txt(380, 236, 'Agitator')}${leader(374, 232, 292, 231)}
${txt(380, 276, 'Magnetic drive')}${leader(374, 272, 302, 270)}
</svg>`;
}

export function hoseArt() {
  return `${open('Illustration of a reinforced hose assembly with an end fitting at each end.', 'art-hose')}
<defs>
  <pattern id="braid" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="14" height="14" style="fill:${v('clear')}"/>
    <path d="M0,0 H14 M0,7 H14" style="stroke:${v('steel')};stroke-width:2"/>
    <path d="M0,0 V14 M7,0 V14" style="stroke:${v('steel')};stroke-width:1;stroke-opacity:.6"/>
  </pattern>
</defs>
<rect x="110" y="128" width="300" height="74" fill="url(#braid)" style="stroke:${v('steel')};stroke-width:2"/>
<g ${st(v('steel'), v('ink'), 2)}>
  <rect x="64" y="118" width="62" height="94" rx="4"/><rect x="394" y="118" width="62" height="94" rx="4"/>
  <rect x="40" y="100" width="24" height="130" rx="3"/><rect x="456" y="100" width="24" height="130" rx="3"/>
</g>
<rect x="40" y="148" width="440" height="34" style="fill:${v('media')};fill-opacity:0"/>
${txt(52, 82, 'End fitting')}${leader(70, 88, 72, 118)}
${txt(468, 82, 'End fitting', 'end')}${leader(450, 88, 448, 118)}
${txt(260, 112, 'Reinforced hose', 'middle')}
</svg>`;
}

export const productArt = {
  pump: pumpArt,
  tubing: tubingArt,
  fittings: fittingsArt,
  synsil: synsilArt,
  mixing: mixingArt,
  hose: hoseArt
};

// Small 48px icons for the fluid-path diagram
const ico = (inner) =>
  `<svg class="ico" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round">${inner}</svg>`;

export const icons = {
  tubing: ico('<path d="M4 18h40M4 30h40"/><path d="M4 18v12M44 18v12"/>'),
  synsil: ico('<circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="11"/><circle cx="24" cy="24" r="4"/>'),
  fittings: ico('<path d="M3 19h13v10H3zM32 19h13v10H32z"/><path d="M16 12v24M32 12v24"/><path d="M16 24h16"/>'),
  pump: ico('<path d="M5 14h10a13 13 0 0 0 18 0h10"/><circle cx="24" cy="14" r="8"/><circle cx="24" cy="14" r="1.5"/>'),
  mixing: ico('<path d="M10 8h28v26a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z"/><path d="M10 20h28M18 30h12"/><path d="M18 44h12"/>'),
  hose: ico('<path d="M4 16h8v16H4zM36 16h8v16h-8z"/><path d="M12 18h24M12 30h24M16 18l4 12M24 18l4 12M32 18l-4 12M24 18l-4 12M16 30l4-12"/>')
};
