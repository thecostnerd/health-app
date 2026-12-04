/* Glossy illustrations (original artwork). Each call gets unique gradient ids so the same art can appear twice on a page. */
// Original glossy SVG objects for the tiles (each tile gets its own).
const svg = (w: number, h: number, pos: string, body: string, defs = '') => `<svg class="art" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="${pos}"><defs>${defs}</defs>${body}</svg>`;
const rg = (id: string, stops: any[], cx = '35%', cy = '30%', r = '75%') => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]: any) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
const lg = (id: string, stops: any[], x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]: any) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const shine = (x: number, y: number, rx: number, ry: number, rot = -30, a = .75) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${a}" transform="rotate(${rot} ${x} ${y})"/>`;

const foot = (g?: any) => `<g>${'<ellipse cx="30" cy="52" rx="17" ry="27" fill="url(#ftG)"/>'}<circle cx="16" cy="18" r="6.5" fill="url(#ftG)"/><circle cx="27" cy="13" r="5.5" fill="url(#ftG)"/><circle cx="37" cy="14" r="4.8" fill="url(#ftG)"/><circle cx="45" cy="19" r="4.2" fill="url(#ftG)"/><circle cx="50" cy="27" r="3.6" fill="url(#ftG)"/>${shine(24, 44, 5, 12, 10, .6)}</g>`;
const steps = svg(104, 96, 'right:-6px;top:-10px',
  `<g transform="translate(52 4) rotate(20 30 45) scale(.78)">${foot()}</g><g transform="translate(14 12) rotate(-6 30 45) scale(.62)" opacity=".8">${foot()}</g>`,
  rg('ftG', [[0, '#FFFFFF'], [.35, '#FFE4E6'], [1, '#F472B6']]));

const water = svg(104, 128, 'right:-6px;top:-16px',
  `<path d="M52 8 C52 8 16 54 16 80 a36 36 0 0 0 72 0 C88 54 52 8 52 8z" fill="url(#drG)"/>${shine(38, 72, 7, 16, 20, .8)}<circle cx="64" cy="96" r="5" fill="#fff" opacity=".5"/>
   <circle cx="16" cy="30" r="9" fill="url(#bbG)"/><circle cx="92" cy="40" r="6" fill="url(#bbG)"/>`,
  rg('drG', [[0, '#FFFFFF'], [.3, '#B8F4FF'], [.75, '#22C7E0'], [1, '#0B8FA6']], '35%', '55%') + rg('bbG', [[0, '#fff'], [.5, '#CFFAFE', .8], [1, '#67E8F9', .5]]));

const weight = svg(116, 116, 'right:-20px;top:-18px',
  `<g transform="rotate(-14 58 58)"><rect x="14" y="16" width="86" height="86" rx="24" fill="url(#scG)"/><rect x="14" y="16" width="86" height="86" rx="24" fill="url(#scH)"/>
   <path d="M33 52 a24 24 0 0 1 48 0z" fill="#0F5E43" opacity=".85"/><path d="M57 52 L66 36" stroke="#FDE68A" stroke-width="3" stroke-linecap="round"/><circle cx="57" cy="52" r="3" fill="#FDE68A"/>
   ${shine(36, 30, 14, 5, -10, .7)}</g>`,
  lg('scG', [[0, '#D9FBEA'], [1, '#34C98E']], 1, 1) + rg('scH', [[0, '#fff', .9], [.4, '#fff', 0]], '25%', '20%', '60%'));

const flame = svg(132, 150, 'right:-8px;top:-30px',
  `<path d="M70 8 C78 40 112 54 106 96 C102 126 80 142 64 142 C38 142 20 122 22 96 C24 72 40 64 44 44 C54 58 56 66 60 72 C66 52 60 30 70 8z" fill="url(#flG)"/>
   <path d="M66 70 C72 90 90 98 86 116 C83 130 74 136 64 136 C52 136 42 126 44 112 C46 98 56 96 58 84 C62 92 64 96 66 70z" fill="url(#flI)"/>${shine(46, 96, 6, 16, 15, .55)}`,
  lg('flG', [[0, '#FFE066'], [.45, '#FF9A3C'], [1, '#E5432A']], 0, 1) + lg('flI', [[0, '#FFF7CC'], [1, '#FFC94D']], 0, 1));

const tape = svg(124, 120, 'right:-22px;top:-20px',
  `<path d="M60 86 L118 112" stroke="#FCD34D" stroke-width="16" stroke-linecap="round"/><path d="M60 86 L118 112" stroke="#B45309" stroke-width="16" stroke-dasharray="1.5 6" opacity=".55"/>
   <circle cx="60" cy="56" r="40" fill="url(#tpG)"/><circle cx="60" cy="56" r="33" fill="none" stroke="#B45309" stroke-width="7" stroke-dasharray="1.5 5" opacity=".45"/>
   <circle cx="60" cy="56" r="17" fill="url(#tpC)"/><circle cx="60" cy="56" r="6" fill="#BE185D" opacity=".7"/>${shine(42, 36, 12, 5, -35, .7)}`,
  rg('tpG', [[0, '#FFFBEB'], [.4, '#FDE68A'], [1, '#F59E0B']]) + rg('tpC', [[0, '#fff'], [1, '#F9A8D4']]));

// body fat: glossy sphere with a slice lifted out (27%)
const pie = (() => { const a = 2 * Math.PI * .274, cx = 60, cy = 62, r = 42; const x = cx + r * Math.sin(a), y = cy - r * Math.cos(a);
  const sl = `M${cx} ${cy} L${cx} ${cy - r} A${r} ${r} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}z`, rest = `M${cx} ${cy} L${x.toFixed(1)} ${y.toFixed(1)} A${r} ${r} 0 1 1 ${cx} ${cy - r}z`;
  return svg(126, 126, 'right:-8px;top:-4px;transform:scale(.88)', `<path d="${rest}" fill="url(#pfG)"/><g transform="translate(7 -5)"><path d="${sl}" fill="url(#pfS)"/></g>${shine(40, 46, 12, 6, -35, .65)}`,
    rg('pfG', [[0, '#FFFFFF'], [.3, '#E2D9FF'], [1, '#7350EE']]) + rg('pfS', [[0, '#FFF1F7'], [.5, '#F9A8D4'], [1, '#DB2777']], '60%', '20%'));
})();

// ---- gallery tile illustrations (small, 96px) ----
const S = (body: string, defs: string) => svg(96, 96, 'right:-14px;top:-10px;width:80px;height:80px', body, defs);
const glass = S(`<path d="M22 14 H74 L66 86 Q65 92 58 92 H38 Q31 92 30 86z" fill="url(#gwA)" opacity=".55"/><path d="M27 44 Q48 38 70 44 L66 86 Q65 92 58 92 H38 Q31 92 30 86z" fill="url(#gwB)"/>${shine(32, 50, 4, 16, 8, .8)}<circle cx="54" cy="66" r="4" fill="#fff" opacity=".6"/><circle cx="46" cy="78" r="2.6" fill="#fff" opacity=".6"/>`,
  lg('gwA', [[0, '#FFFFFF'], [1, '#BAE6FD']]) + lg('gwB', [[0, '#7DD3FC'], [1, '#0369A1']]));
const dumbbell = S(`<g transform="rotate(-30 48 48)"><rect x="26" y="43" width="44" height="10" rx="5" fill="url(#dbB)"/><rect x="10" y="26" width="18" height="44" rx="8" fill="url(#dbA)"/><rect x="68" y="26" width="18" height="44" rx="8" fill="url(#dbA)"/>${shine(16, 36, 3, 8, 0, .8)}${shine(74, 36, 3, 8, 0, .8)}</g>`,
  rg('dbA', [[0, '#FFF1F2'], [.4, '#FDA4AF'], [1, '#9F1239']]) + lg('dbB', [[0, '#F1F5F9'], [1, '#94A3B8']]));
const stopwatch = S(`<rect x="41" y="6" width="14" height="10" rx="3" fill="#ECFCCB"/><circle cx="48" cy="54" r="36" fill="url(#swA)"/><circle cx="48" cy="54" r="27" fill="#F7FEE7"/><path d="M48 54 L48 33" stroke="#3F6212" stroke-width="4" stroke-linecap="round"/><path d="M48 54 L62 60" stroke="#65A30D" stroke-width="3" stroke-linecap="round"/><circle cx="48" cy="54" r="4" fill="#3F6212"/>${shine(30, 32, 10, 4, -35, .8)}`,
  rg('swA', [[0, '#FFFFFF'], [.35, '#D9F99D'], [1, '#4D7C0F']]));
const bolt = S(`<path d="M56 4 L20 54 H44 L36 92 L78 36 H52z" fill="url(#blA)"/><path d="M56 4 L20 54 H44z" fill="#fff" opacity=".35"/>`,
  lg('blA', [[0, '#FEF3C7'], [.5, '#FDBA74'], [1, '#C2410C']], 1, 1));
const pin = S(`<path d="M10 90 Q30 70 22 60 Q14 50 34 44" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="2 8" stroke-linecap="round" opacity=".85"/><path d="M58 8 a24 24 0 0 1 24 24 c0 18 -24 44 -24 44 s-24 -26 -24 -44 a24 24 0 0 1 24 -24z" fill="url(#pnA)"/><circle cx="58" cy="32" r="9" fill="#F0FDFA"/>${shine(48, 20, 8, 4, -35, .8)}`,
  rg('pnA', [[0, '#FFFFFF'], [.35, '#99F6E4'], [1, '#0F766E']]));
const heart = S(`<path d="M48 88 C20 70 6 52 8 34 C10 18 24 10 36 12 C42 13 46 17 48 22 C50 17 54 13 60 12 C72 10 86 18 88 34 C90 52 76 70 48 88z" fill="url(#htA)"/>${shine(26, 30, 10, 5, -35, .85)}<path d="M20 52 H36 L42 40 L50 62 L56 50 H76" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`,
  rg('htA', [[0, '#FFFFFF'], [.3, '#FBCFE8'], [1, '#BE185D']]));
const dial = S(`<path d="M10 66 a38 38 0 0 1 76 0z" fill="url(#dlA)"/><path d="M18 66 a30 30 0 0 1 14 -25" stroke="#86EFAC" stroke-width="8" fill="none"/><path d="M33 40 a30 30 0 0 1 30 0" stroke="#FDE047" stroke-width="8" fill="none"/><path d="M64 40 a30 30 0 0 1 14 26" stroke="#FCA5A5" stroke-width="8" fill="none"/><path d="M48 66 L62 42" stroke="#3B0764" stroke-width="4" stroke-linecap="round"/><circle cx="48" cy="66" r="6" fill="#3B0764"/>${shine(26, 46, 8, 3, -40, .7)}`,
  rg('dlA', [[0, '#FFFFFF'], [.4, '#E9D5FF'], [1, '#7E22CE']], '40%', '60%'));
const calcheck = S(`<rect x="12" y="18" width="70" height="68" rx="16" fill="url(#ccA)"/><rect x="12" y="18" width="70" height="20" rx="10" fill="#EAB308"/><rect x="26" y="10" width="7" height="16" rx="3.5" fill="#FEF9C3"/><rect x="60" y="10" width="7" height="16" rx="3.5" fill="#FEF9C3"/><path d="M32 60 L44 71 L64 49" fill="none" stroke="#A16207" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>${shine(26, 46, 4, 10, 10, .6)}`,
  lg('ccA', [[0, '#FFFFFF'], [1, '#FDE68A']]));

// ---- calorie card: glossy bowl ----
const bowl = svg(150, 130, 'right:-26px;top:-22px',
  `<circle cx="52" cy="58" r="20" fill="url(#bwT)"/><circle cx="84" cy="50" r="22" fill="url(#bwG)"/><circle cx="108" cy="62" r="17" fill="url(#bwY)"/>
   ${shine(46, 50, 6, 3, -30, .8)}${shine(78, 40, 7, 3, -30, .8)}${shine(103, 55, 5, 2.5, -30, .8)}
   <path d="M18 66 H136 A59 52 0 0 1 18 66z" fill="url(#bwB)"/><ellipse cx="77" cy="66" rx="59" ry="8" fill="url(#bwR)"/>${shine(40, 88, 16, 5, 20, .55)}`,
  rg('bwT', [[0, '#fff'], [.3, '#FCA5A5'], [1, '#DC2626']]) + rg('bwG', [[0, '#fff'], [.3, '#BBF7D0'], [1, '#16A34A']]) + rg('bwY', [[0, '#fff'], [.3, '#FDE68A'], [1, '#EAB308']]) +
  lg('bwB', [[0, '#FFFFFF'], [1, '#C7D2FE']]) + lg('bwR', [[0, '#F8FAFC'], [1, '#E0E7FF']]));
// ---- macro food art (small) ----
const M2 = (body: string, defs: string) => svg(70, 70, 'right:-10px;top:-10px', body, defs);
const drumstick = M2(`<g transform="rotate(35 35 35)"><ellipse cx="35" cy="26" rx="19" ry="22" fill="url(#dsA)"/><rect x="31" y="44" width="8" height="18" rx="4" fill="#FFF7ED"/><circle cx="30" cy="63" r="5" fill="#FFF7ED"/><circle cx="40" cy="63" r="5" fill="#FFF7ED"/>${shine(28, 16, 6, 9, 0, .7)}</g>`,
  rg('dsA', [[0, '#FFE4D6'], [.35, '#F4A26B'], [1, '#B45309']]));
const wheat = M2(`<path d="M35 66 V18" stroke="#FEF3C7" stroke-width="3" stroke-linecap="round"/>${[14, 26, 38, 50].map((y: number) => `<ellipse cx="27" cy="${y}" rx="6" ry="10" fill="url(#whA)" transform="rotate(-30 27 ${y})"/><ellipse cx="43" cy="${y}" rx="6" ry="10" fill="url(#whA)" transform="rotate(30 43 ${y})"/>`).join('')}<ellipse cx="35" cy="8" rx="5" ry="8" fill="url(#whA)"/>`,
  rg('whA', [[0, '#FFFBEB'], [.4, '#FCD34D'], [1, '#B45309']]));
const oil = M2(`<path d="M35 6 C35 6 12 34 12 48 a23 23 0 0 0 46 0 C58 34 35 6 35 6z" fill="url(#olA)"/>${shine(26, 44, 4.5, 10, 15, .8)}`,
  rg('olA', [[0, '#FFFFFF'], [.3, '#F0F5A8'], [1, '#8A8F1E']], '40%', '55%'));
const leaf = M2(`<path d="M10 60 C10 26 30 8 62 8 C62 40 44 60 10 60z" fill="url(#lfA)"/><path d="M12 58 L50 20" stroke="#ECFDF5" stroke-width="2.5" stroke-linecap="round" opacity=".85"/>${shine(40, 22, 8, 3, -40, .7)}`,
  rg('lfA', [[0, '#FFFFFF'], [.3, '#A7F3D0'], [1, '#047857']]));

// ---- calorie card concepts ----
const plate = svg(150, 150, 'right:-30px;top:-30px',
  `<circle cx="80" cy="76" r="58" fill="url(#plA)"/><circle cx="80" cy="76" r="42" fill="url(#plB)"/>
   <circle cx="66" cy="66" r="11" fill="url(#plT)"/><circle cx="90" cy="62" r="13" fill="url(#plG)"/><circle cx="82" cy="88" r="11" fill="url(#plY)"/>
   ${shine(58, 40, 18, 6, -35, .55)}
   <g transform="rotate(20 18 80)"><rect x="12" y="34" width="5" height="70" rx="2.5" fill="url(#plS)"/><rect x="8" y="30" width="3" height="18" rx="1.5" fill="url(#plS)"/><rect x="18" y="30" width="3" height="18" rx="1.5" fill="url(#plS)"/></g>`,
  rg('plA', [[0, '#FFFFFF'], [.6, '#E0E7FF'], [1, '#A5B4FC']]) + rg('plB', [[0, '#F8FAFC'], [1, '#C7D2FE']], '50%', '40%') +
  rg('plT', [[0, '#fff'], [.3, '#FCA5A5'], [1, '#DC2626']]) + rg('plG', [[0, '#fff'], [.3, '#BBF7D0'], [1, '#16A34A']]) + rg('plY', [[0, '#fff'], [.3, '#FDE68A'], [1, '#EAB308']]) + lg('plS', [[0, '#F8FAFC'], [1, '#94A3B8']], 1, 0));
const apple = svg(130, 140, 'right:-14px;top:-2px',
  `<path d="M64 36 C50 22 18 26 16 62 C14 96 40 128 56 126 C62 125 64 122 66 122 C68 122 70 125 76 126 C92 128 118 96 116 62 C114 26 82 22 68 36z" fill="url(#apA)"/>
   <path d="M66 36 C64 24 68 14 74 8" stroke="#7C2D12" stroke-width="5" stroke-linecap="round" fill="none"/>
   <path d="M72 24 C80 8 100 6 108 12 C100 26 84 30 72 24z" fill="url(#apL)"/>${shine(40, 58, 9, 18, 20, .75)}`,
  rg('apA', [[0, '#FFFFFF'], [.25, '#FECACA'], [.75, '#EF4444'], [1, '#991B1B']], '35%', '35%') + rg('apL', [[0, '#fff'], [.3, '#BBF7D0'], [1, '#15803D']]));
const orbit = svg(150, 150, 'right:-34px;top:-34px',
  `<ellipse cx="78" cy="76" rx="66" ry="22" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3" transform="rotate(-25 78 76)"/>
   <circle cx="78" cy="76" r="38" fill="url(#obA)"/>${shine(64, 58, 12, 6, -35, .85)}
   <path d="M20 96 A66 22 -25 0 0 136 56" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3" transform="rotate(0)"/>
   <circle cx="24" cy="92" r="6" fill="url(#obB)"/><circle cx="132" cy="54" r="4" fill="#fff" opacity=".8"/>`,
  rg('obA', [[0, '#FFFFFF'], [.3, '#FEF3C7'], [.7, '#FBBF24'], [1, '#EA580C']]) + rg('obB', [[0, '#fff'], [1, '#F9A8D4']]));

const person = S(`<circle cx="48" cy="24" r="14" fill="url(#psA)"/><path d="M22 90 C22 60 32 46 48 46 C64 46 74 60 74 90z" fill="url(#psA)"/>${shine(42, 18, 5, 3, -30, .8)}${shine(36, 62, 4, 12, 10, .5)}<path d="M84 14 V90 M80 14 H88 M80 33 H86 M80 52 H88 M80 71 H86 M80 90 H88" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".85"/>`,
  rg('psA', [[0, '#FFFFFF'], [.35, '#E9D5FF'], [1, '#7E22CE']]));

const moon = svg(112, 112, 'right:-16px;top:-18px', `<circle cx="58" cy="54" r="40" fill="url(#mnA)" mask="url(#mnM)"/>${shine(36, 40, 8, 4, -40, .7)}
  <path d="M18 22 l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4z" fill="#fff"/><path d="M28 62 l1.4 3.6 3.6 1.4 -3.6 1.4 -1.4 3.6 -1.4 -3.6 -3.6 -1.4 3.6 -1.4z" fill="#fff" opacity=".85"/>`,
  rg('mnA', [[0, '#FFFFFF'], [.3, '#C7C4FF'], [1, '#6D64E8']], '34%', '30%') + '<mask id="mnM"><rect width="112" height="112" fill="#fff"/><circle cx="78" cy="38" r="32" fill="#000"/></mask>');
// ---- stress tile (v0.12): lotus on water ----
const petal = (rot: number, id: string, len = 34, wd = 13) => `<path d="M60 74 C${60 - wd} ${74 - len * .5} ${60 - wd * .6} ${74 - len} 60 ${74 - len - 4} C${60 + wd * .6} ${74 - len} ${60 + wd} ${74 - len * .5} 60 74z" fill="url(#${id})" transform="rotate(${rot} 60 74)"/>`;
const stones = svg(124, 118, 'right:-16px;top:-8px',
  `<ellipse cx="60" cy="94" rx="52" ry="12" fill="url(#ltW)"/><ellipse cx="60" cy="94" rx="34" ry="7" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/><ellipse cx="60" cy="94" rx="46" ry="10" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.2"/>
   <path d="M18 88 C26 76 44 76 54 86 C42 92 28 93 18 88z" fill="url(#ltL)"/><path d="M102 88 C94 76 76 76 66 86 C78 92 92 93 102 88z" fill="url(#ltL)"/>
   ${petal(-62, 'ltB', 30, 12)}${petal(62, 'ltB', 30, 12)}${petal(-32, 'ltA', 36, 13)}${petal(32, 'ltA', 36, 13)}${petal(0, 'ltA', 42, 14)}
   <ellipse cx="60" cy="74" rx="10" ry="5" fill="url(#ltY)"/>${shine(56, 46, 3, 8, 0, .6)}${shine(41, 56, 2.4, 6, -32, .5)}`,
  rg('ltW', [[0, '#FFFFFF', .9], [.5, '#A5F3FC', .7], [1, '#0E7490', .5]], '50%', '40%') + rg('ltA', [[0, '#FFFFFF'], [.45, '#FBCFE8'], [1, '#DB2777']], '40%', '20%') + rg('ltB', [[0, '#FFFFFF'], [.5, '#F9A8D4'], [1, '#BE185D']], '40%', '20%') + rg('ltL', [[0, '#ECFDF5'], [.5, '#6EE7B7'], [1, '#047857']]) + rg('ltY', [[0, '#FEF9C3'], [1, '#F59E0B']]));
// ---- calorie card (v0.10): silog plate — garlic rice, fried egg, tomato ----
const silog = svg(160, 140, 'right:-20px;top:4px',
  `<ellipse cx="80" cy="80" rx="72" ry="46" fill="url(#sgP)"/><ellipse cx="80" cy="78" rx="56" ry="34" fill="url(#sgQ)"/>
   <path d="M34 82 C36 58 62 50 74 54 C82 70 72 92 46 96 C38 94 34 88 34 82z" fill="url(#sgR)"/>
   ${[[46, 70], [56, 64], [64, 72], [50, 82], [60, 84], [42, 78]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="2" fill="#fff" stroke="#CBD5E1" stroke-width=".7"/>`).join('')}
   <path d="M84 60 C96 48 124 54 126 70 C130 88 110 98 94 94 C78 92 74 72 84 60z" fill="url(#sgE)" stroke="#E2C48A" stroke-width="2.5"/><circle cx="103" cy="73" r="11" fill="url(#sgY)"/>${shine(99, 69, 4, 2.4, -30, .9)}
   <circle cx="86" cy="100" r="9" fill="url(#sgT)"/><circle cx="104" cy="104" r="8" fill="url(#sgT)"/>${shine(60, 46, 16, 4, -12, .6)}`,
  rg('sgP', [[0, '#E0F2FE'], [.6, '#7DD3FC'], [1, '#0369A1']], '45%', '35%') + rg('sgQ', [[0, '#F0F9FF'], [1, '#BAE6FD']], '50%', '40%') + rg('sgR', [[0, '#FFFBEB'], [.6, '#FEF3C7'], [1, '#D6B370']], '40%', '30%') +
  rg('sgE', [[0, '#FFFFFF'], [.8, '#FFFFFF'], [1, '#CBD5E1']]) + rg('sgY', [[0, '#FEF9C3'], [.4, '#FBBF24'], [1, '#EA580C']]) + rg('sgT', [[0, '#fff'], [.3, '#FCA5A5'], [1, '#DC2626']]));
// ---- calorie card (v0.10.3): sinigang bowl — steaming soup with greens, tomato and a spoon ----
const sinigang = svg(156, 140, 'right:-18px;top:6px',
  `<path d="M60 28 C52 20 66 14 58 4" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".5"/><path d="M84 24 C76 14 92 10 84 0" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".45"/>
   <path d="M14 56 H142 C140 96 112 124 78 124 C44 124 16 96 14 56z" fill="url(#spB)"/>
   <ellipse cx="78" cy="56" rx="64" ry="13" fill="url(#spR)"/><ellipse cx="78" cy="57" rx="56" ry="9" fill="url(#spS)"/>
   <ellipse cx="56" cy="55" rx="10" ry="4" fill="#4ADE80" transform="rotate(-20 56 55)"/><ellipse cx="94" cy="58" rx="9" ry="3.6" fill="#22C55E" transform="rotate(25 94 58)"/><circle cx="76" cy="54" r="4.5" fill="#F87171"/><circle cx="110" cy="54" r="3.6" fill="#FDBA74"/>
   <g transform="rotate(-38 120 40)"><rect x="98" y="34" width="56" height="7" rx="3.5" fill="url(#spO)"/><ellipse cx="98" cy="37.5" rx="13" ry="8" fill="url(#spO)"/></g>
   ${shine(40, 86, 14, 5, 22, .5)}`,
  lg('spB', [[0, '#CCFBF1'], [.4, '#2DD4BF'], [1, '#0F766E']]) + lg('spR', [[0, '#F0FDFA'], [1, '#99F6E4']]) + rg('spS', [[0, '#FEF3C7'], [1, '#F59E0B']], '50%', '40%') + lg('spO', [[0, '#FFFFFF'], [1, '#94A3B8']], 1, 1));
const ART: Record<string, string> = { steps, water, weight, flame, tape, pie, glass, dumbbell, stopwatch, bolt, pin, heart, dial, calcheck, bowl, drumstick, wheat, oil, leaf, plate, apple, orbit, person, moon, stones, silog, sinigang };
let seq = 0;
export function artHtml(name: string): string {
  const s = ART[name]; if (!s) return ''; const u = 'a' + (++seq).toString(36);
  return s.replace(/id="([\w-]+)"/g, 'id="$1' + u + '"').replace(/url\(#([\w-]+)\)/g, 'url(#$1' + u + ')');
}
