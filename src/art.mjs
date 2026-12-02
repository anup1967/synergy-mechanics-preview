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
  const PATH = 'M20,150 H148 A112,112 0 0 0 372,150 H500';
  const roller = (x, y) => `<g><circle cx="${x}" cy="${y}" r="17" style="fill:#0d1d21;opacity:.35"/><circle cx="${x}" cy="${y}" r="15" style="fill:url(#pm-roller);stroke:#4f605e;stroke-width:1.6"/><circle cx="${x}" cy="${y}" r="9.5" style="fill:none;stroke:#fff;stroke-opacity:.55;stroke-width:1"/><circle cx="${x}" cy="${y}" r="5" style="fill:#25373a;stroke:#0d1d21;stroke-width:1"/><circle cx="${x - 1.4}" cy="${y - 1.6}" r="1.6" style="fill:#fff;opacity:.7"/></g>`;
  const screw = (x, y) => `<g><circle cx="${x}" cy="${y}" r="8" style="fill:url(#pm-screw);stroke:#5d6e6c;stroke-width:1.2"/><path d="M${x - 5},${y - 1} L${x + 5},${y + 1}" style="stroke:#3b4b4d;stroke-width:1.8;stroke-linecap:round"/></g>`;
  return `${open('Illustration of a peristaltic pump. Rollers on a rotating head squeeze a flexible tube inside the pump housing and push fluid along it, from the inlet on the left to the outlet on the right.', 'art-pump', '0 8 520 330')}
<defs>
  <linearGradient id="pm-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f8f7"/><stop offset=".45" stop-color="#d3dcda"/><stop offset="1" stop-color="#a9b8b5"/></linearGradient>
  <linearGradient id="pm-motor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a5358"/><stop offset="1" stop-color="#14262b"/></linearGradient>
  <radialGradient id="pm-cavity" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#1b3b42"/><stop offset=".7" stop-color="#0f2429"/><stop offset="1" stop-color="#071317"/></radialGradient>
  <radialGradient id="pm-disc" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#4b676c"/><stop offset=".6" stop-color="#2a4147"/><stop offset="1" stop-color="#162a2f"/></radialGradient>
  <radialGradient id="pm-roller" cx="38%" cy="32%" r="80%"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#c5d0ce"/><stop offset="1" stop-color="#7d8e8b"/></radialGradient>
  <radialGradient id="pm-screw" cx="38%" cy="32%" r="80%"><stop offset="0" stop-color="#fbfcfc"/><stop offset="1" stop-color="#97a7a4"/></radialGradient>
  <radialGradient id="pm-shadow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <linearGradient id="pm-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient>
</defs>
<ellipse cx="260" cy="333" rx="200" ry="8" style="fill:url(#pm-shadow)"/>
<rect x="146" y="282" width="228" height="50" rx="9" style="fill:url(#pm-motor);stroke:#0b171a;stroke-width:1.5"/>
<g style="stroke:#0b171a;stroke-width:2;stroke-linecap:round;opacity:.7"><path d="M170,300 H232"/><path d="M170,310 H232"/><path d="M170,320 H232"/></g>
<circle cx="300" cy="306" r="4" style="fill:#6ff0d3"/><circle cx="338" cy="306" r="12" style="fill:url(#pm-roller);stroke:#4f605e;stroke-width:1.5"/><path d="M338,306 V297" style="stroke:#25373a;stroke-width:2.5;stroke-linecap:round"/>
<rect x="92" y="12" width="336" height="280" rx="28" style="fill:url(#pm-body);stroke:#6d7f7c;stroke-width:2"/>
<rect x="97" y="17" width="326" height="270" rx="24" style="fill:none;stroke:#fff;stroke-opacity:.7;stroke-width:1.3"/>
<circle cx="260" cy="150" r="136" style="fill:#8fa09d;stroke:#5d6e6c;stroke-width:1.5"/>
<circle cx="260" cy="150" r="131" style="fill:url(#pm-cavity);stroke:#050d10;stroke-width:3"/>
<path d="${PATH}" fill="none" style="stroke:#6f8582;stroke-width:34;stroke-linecap:butt"/>
<path d="${PATH}" fill="none" style="stroke:#e3efed;stroke-width:30;stroke-linecap:butt"/>
<path d="${PATH}" fill="none" style="stroke:#7fdcc8;stroke-width:19;stroke-linecap:butt"/>
<path d="M20,142 H148 M372,142 H500" fill="none" style="stroke:#fff;stroke-opacity:.75;stroke-width:3;stroke-linecap:round"/>
<path class="flow" d="${PATH}" fill="none" style="stroke:#fff;stroke-opacity:.6;stroke-width:5;stroke-linecap:round;stroke-dasharray:14 38"><animate attributeName="stroke-dashoffset" from="0" to="-52" dur="0.9s" repeatCount="indefinite"/></path>
<g class="particles" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<circle r="${i % 3 === 0 ? 5.5 : 4}" class="particle ${i % 2 ? 'p-mint' : 'p-sky'}"><animateMotion dur="7.2s" begin="-${(i * 0.8).toFixed(1)}s" repeatCount="indefinite" path="${PATH}"/></circle>`).join('')}</g>
<g class="rotor">
  <animateTransform attributeName="transform" type="rotate" from="0 260 150" to="-360 260 150" dur="6s" repeatCount="indefinite"/>
  <g style="stroke:#0b171a;stroke-width:21;stroke-linecap:round"><path d="M260,150 L260,240"/><path d="M260,150 L182,105"/><path d="M260,150 L338,105"/></g>
  <g style="stroke:#3e5a60;stroke-width:17;stroke-linecap:round"><path d="M260,150 L260,240"/><path d="M260,150 L182,105"/><path d="M260,150 L338,105"/></g>
  <g style="stroke:#6c8b90;stroke-width:3;stroke-linecap:round;opacity:.8"><path d="M256,156 L256,236"/><path d="M254,146 L182,102"/><path d="M262,142 L336,100"/></g>
  <circle cx="260" cy="150" r="52" style="fill:url(#pm-disc);stroke:#0b171a;stroke-width:2"/>
  <circle cx="260" cy="150" r="40" style="fill:none;stroke:#8fb0b4;stroke-opacity:.35;stroke-width:1.2"/>
  <circle cx="260" cy="150" r="19" style="fill:url(#pm-roller);stroke:#4f605e;stroke-width:1.6"/>
  <path d="M252,150 L256,143 H264 L268,150 L264,157 H256 Z" style="fill:#25373a;stroke:#0b171a;stroke-width:1"/>
  ${roller(260, 240)}${roller(182, 105)}${roller(338, 105)}
</g>
<circle cx="260" cy="150" r="131" style="fill:url(#pm-glass);stroke:none"/>
<path d="M156,88 A122,122 0 0 1 222,34" fill="none" style="stroke:#fff;stroke-opacity:.5;stroke-width:3.5;stroke-linecap:round"/>
<path d="M382,224 A122,122 0 0 1 332,262" fill="none" style="stroke:#fff;stroke-opacity:.22;stroke-width:3;stroke-linecap:round"/>
<g><rect x="80" y="133" width="36" height="34" rx="6" style="fill:#25393d;stroke:#0b171a;stroke-width:1.5"/><rect x="84" y="137" width="28" height="4" rx="2" style="fill:#fff;opacity:.2"/><rect x="404" y="133" width="36" height="34" rx="6" style="fill:#25393d;stroke:#0b171a;stroke-width:1.5"/><rect x="408" y="137" width="28" height="4" rx="2" style="fill:#fff;opacity:.2"/></g>
<path d="M20,150 H80 M440,150 H500" fill="none" style="stroke:#e3efed;stroke-width:30;stroke-opacity:0"/>
${screw(116, 38)}${screw(404, 38)}${screw(116, 266)}${screw(404, 266)}
${txt(22, 128, 'Inlet')}${txt(498, 128, 'Outlet', 'end')}
</svg>`;
}

// Realistic, animated hero pump: stainless housing, clear pump head, ivory rollers,
// silicone tube with tri-clamp ends. Still an illustration, not a product photo.
export function heroPumpArt() {
  const PATH = 'M62,420 V352 Q62,285 130,285 H192 A68,68 0 0 0 328,285 H390 Q478,285 478,352 V420';
  const CX = 260, CY = 285;
  const roller = (a) => {
    const r = 45, x = (CX + r * Math.cos(a)).toFixed(1), y = (CY + r * Math.sin(a)).toFixed(1);
    return `<g><circle cx="${x}" cy="${y}" r="17" style="fill:#0a1a1d;opacity:.28"/><circle cx="${x}" cy="${y}" r="15.5" style="fill:url(#hp-roller);stroke:#8d9a93;stroke-width:1"/><circle cx="${x}" cy="${y}" r="10" style="fill:none;stroke:#fff;stroke-opacity:.55;stroke-width:.9"/><circle cx="${x}" cy="${y}" r="5.2" style="fill:url(#hp-steel-r);stroke:#5e6d6a;stroke-width:.8"/><path d="M${(+x - 3).toFixed(1)},${y} H${(+x + 3).toFixed(1)}" style="stroke:#3c4a48;stroke-width:1.3;stroke-linecap:round"/></g>`;
  };
  const screw = (x, y) => `<g><circle cx="${x}" cy="${y}" r="7" style="fill:url(#hp-steel-r);stroke:#6b7a77;stroke-width:1"/><path d="M${x - 4},${y - 1} L${x + 4},${y + 1}" style="stroke:#46544f;stroke-width:1.6;stroke-linecap:round"/></g>`;
  const ferrule = (x) => `<g>
    <rect x="${x - 10}" y="412" width="20" height="24" rx="3" style="fill:url(#hp-steel-h);stroke:#6f7e7b;stroke-width:1"/>
    <rect x="${x - 21}" y="434" width="42" height="10" rx="3.5" style="fill:url(#hp-steel-h);stroke:#6f7e7b;stroke-width:1"/>
    <rect x="${x - 25}" y="429" width="50" height="9" rx="4.5" style="fill:url(#hp-clamp);stroke:#46544f;stroke-width:1"/>
    <circle cx="${x + 25}" cy="433.5" r="4.6" style="fill:url(#hp-steel-r);stroke:#46544f;stroke-width:1"/>
    <ellipse cx="${x}" cy="445" rx="16" ry="4.2" style="fill:#16282c;stroke:#8d9a93;stroke-width:1"/>
    <ellipse cx="${x}" cy="444.5" rx="11" ry="2.6" style="fill:#050d10"/>
  </g>`;
  const handle = (w, c, o = 1) => `<path d="M228,104 V74 Q228,58 244,58 H284 Q300,58 300,74 V104" fill="none" style="stroke:${c};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round;opacity:${o}"/>`;
  return `<svg class="art art-pump hero-pump" viewBox="20 36 500 450" role="img" aria-label="Animated illustration of a peristaltic pump. Rollers on a rotating head squeeze a clear silicone tube and push fluid from the inlet on the left to the outlet on the right." focusable="false">
<defs>
  <linearGradient id="hp-front" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1a454b"/><stop offset=".06" stop-color="#3c8287"/><stop offset=".2" stop-color="#21535a"/><stop offset=".46" stop-color="#2f6c72"/><stop offset=".7" stop-color="#1a474d"/><stop offset=".92" stop-color="#28626a"/><stop offset="1" stop-color="#143a40"/></linearGradient>
  <linearGradient id="hp-front-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0b1c20" stop-opacity=".28"/></linearGradient>
  <linearGradient id="hp-top" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#4a9198"/><stop offset="1" stop-color="#2a636a"/></linearGradient>
  <linearGradient id="hp-side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#164046"/><stop offset=".6" stop-color="#0f2f34"/><stop offset="1" stop-color="#0b2226"/></linearGradient>
  <linearGradient id="hp-steel-h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5f9690"/><stop offset=".3" stop-color="#e9fbf6"/><stop offset=".55" stop-color="#a7d4cc"/><stop offset="1" stop-color="#4f8680"/></linearGradient>
  <linearGradient id="hp-clamp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2f7f2"/><stop offset=".5" stop-color="#93c6bd"/><stop offset="1" stop-color="#4c827c"/></linearGradient>
  <radialGradient id="hp-steel-r" cx="38%" cy="32%" r="80%"><stop offset="0" stop-color="#f4fffc"/><stop offset=".55" stop-color="#a3d6ce"/><stop offset="1" stop-color="#4f8a84"/></radialGradient>
  <radialGradient id="hp-roller" cx="36%" cy="30%" r="85%"><stop offset="0" stop-color="#f6fffc"/><stop offset=".55" stop-color="#cdf3ea"/><stop offset="1" stop-color="#7fc2b5"/></radialGradient>
  <radialGradient id="hp-cavity" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#1d4c52"/><stop offset=".65" stop-color="#143b41"/><stop offset="1" stop-color="#0a2328"/></radialGradient>
  <radialGradient id="hp-shadow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <linearGradient id="hp-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".42" stop-color="#dff7f2" stop-opacity=".06"/><stop offset=".7" stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#fff" stop-opacity=".22"/></linearGradient>
  <pattern id="hp-brush" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#bff5e8" fill-opacity=".06"/><rect y="1.5" width="4" height=".7" fill="#0b1c20" fill-opacity=".07"/></pattern>
</defs>
<ellipse cx="270" cy="458" rx="232" ry="13" style="fill:url(#hp-shadow)"/>
<rect x="128" y="436" width="46" height="18" rx="7" style="fill:#0b1417"/><rect x="346" y="436" width="46" height="18" rx="7" style="fill:#0b1417"/>
<path d="M420,130 L460,96 V406 L420,440 Z" style="fill:url(#hp-side);stroke:#081b1f;stroke-width:1.4;stroke-linejoin:round"/>
<path d="M100,130 L140,96 H460 L420,130 Z" style="fill:url(#hp-top);stroke:#174248;stroke-width:1.4;stroke-linejoin:round"/>
<path d="M100,130 L140,96 H460 L420,130 Z" style="fill:url(#hp-brush);opacity:.6"/>
${handle(17, '#0a2125')}${handle(13, '#2b666b')}${handle(9, '#5fa9a1')}${handle(2.4, '#c9f7ec', .85)}
<rect x="100" y="130" width="320" height="310" rx="20" style="fill:url(#hp-front);stroke:#0a2529;stroke-width:1.6"/>
<rect x="100" y="130" width="320" height="310" rx="20" style="fill:url(#hp-brush)"/>
<rect x="100" y="130" width="320" height="310" rx="20" style="fill:url(#hp-front-v)"/>
<rect x="104" y="134" width="312" height="302" rx="17" style="fill:none;stroke:#9af5e0;stroke-opacity:.32;stroke-width:1.2"/>
<circle cx="${CX}" cy="${CY}" r="96" style="fill:#33403f;opacity:.35"/>
<rect x="162" y="190" width="208" height="208" rx="38" style="fill:#0b1c20;opacity:.28"/><rect x="156" y="181" width="208" height="208" rx="38" style="fill:#0f3338;stroke:#06181b;stroke-width:1.6"/><rect x="158" y="183" width="204" height="204" rx="36" style="fill:none;stroke:#fff;stroke-opacity:.35;stroke-width:1"/>
<circle cx="${CX}" cy="${CY}" r="84" style="fill:url(#hp-cavity);stroke:#071c20;stroke-width:2.4"/>
<path d="${PATH}" fill="none" style="stroke:#3f8a83;stroke-width:20;stroke-linecap:butt"/>
<path d="${PATH}" fill="none" style="stroke:#d9f6ef;stroke-width:17;stroke-linecap:butt"/>
<path d="${PATH}" fill="none" style="stroke:#7fe9d2;stroke-width:9.5;stroke-linecap:butt;opacity:.8"/>
<path class="flow" d="${PATH}" fill="none" style="stroke:#1f9e86;stroke-opacity:.7;stroke-width:4;stroke-linecap:round;stroke-dasharray:12 34"><animate attributeName="stroke-dashoffset" from="0" to="-46" dur="0.85s" repeatCount="indefinite"/></path>
<path d="M62,352 V420 M478,352 V420" fill="none" style="stroke:#fff;stroke-opacity:.7;stroke-width:2.2;stroke-linecap:round" transform="translate(-3,0)"/>
<g class="rotor">
  <animateTransform attributeName="transform" type="rotate" from="0 ${CX} ${CY}" to="-360 ${CX} ${CY}" dur="6s" repeatCount="indefinite"/>
  <g style="stroke:#26302f;stroke-width:15;stroke-linecap:round"><path d="M${CX},${CY} L${CX},${CY + 45}"/><path d="M${CX},${CY} L${(CX - 39).toFixed(1)},${(CY - 22.5).toFixed(1)}"/><path d="M${CX},${CY} L${(CX + 39).toFixed(1)},${(CY - 22.5).toFixed(1)}"/></g>
  <g style="stroke:url(#hp-steel-h);stroke-width:11;stroke-linecap:round"><path d="M${CX},${CY} L${CX},${CY + 45}"/><path d="M${CX},${CY} L${(CX - 39).toFixed(1)},${(CY - 22.5).toFixed(1)}"/><path d="M${CX},${CY} L${(CX + 39).toFixed(1)},${(CY - 22.5).toFixed(1)}"/></g>
  <circle cx="${CX}" cy="${CY}" r="23" style="fill:url(#hp-steel-r);stroke:#4f5e5b;stroke-width:1.4"/>
  <circle cx="${CX}" cy="${CY}" r="15" style="fill:none;stroke:#fff;stroke-opacity:.6;stroke-width:1"/>
  <circle cx="${CX}" cy="${CY}" r="7" style="fill:#5a6866;stroke:#2f3b3a;stroke-width:1"/>
  ${roller(Math.PI / 2)}${roller(Math.PI / 2 + 2 * Math.PI / 3)}${roller(Math.PI / 2 + 4 * Math.PI / 3)}
</g>
<rect x="160" y="185" width="200" height="200" rx="34" style="fill:url(#hp-glass);stroke:#f2fbf9;stroke-opacity:.85;stroke-width:2.2"/>
<rect x="165" y="190" width="190" height="190" rx="30" style="fill:none;stroke:#fff;stroke-opacity:.3;stroke-width:1"/>
<path d="M178,222 Q182,200 206,196 H236" fill="none" style="stroke:#fff;stroke-opacity:.75;stroke-width:3.4;stroke-linecap:round"/>
<path d="M342,350 Q338,372 316,376" fill="none" style="stroke:#fff;stroke-opacity:.3;stroke-width:2.6;stroke-linecap:round"/>
${screw(176, 201)}${screw(344, 201)}${screw(176, 369)}${screw(344, 369)}
<g><rect x="144" y="271" width="22" height="28" rx="5" style="fill:url(#hp-steel-h);stroke:#5d6c69;stroke-width:1.2"/><rect x="354" y="271" width="22" height="28" rx="5" style="fill:url(#hp-steel-h);stroke:#5d6c69;stroke-width:1.2"/></g>
<g><rect x="128" y="406" width="84" height="20" rx="5" style="fill:#1d2c30;stroke:#0b1417;stroke-width:1"/><circle cx="146" cy="416" r="4" style="fill:#6ff0d3"/><path d="M160,416 H200" style="stroke:#8aa09d;stroke-width:2;stroke-linecap:round;stroke-dasharray:3 4"/><circle cx="360" cy="416" r="13" style="fill:url(#hp-steel-r);stroke:#4f5e5b;stroke-width:1.2"/><path d="M360,416 V406" style="stroke:#26302f;stroke-width:2.6;stroke-linecap:round"/></g>
${ferrule(62)}${ferrule(478)}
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
