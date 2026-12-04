/* v0.11 Badge medallions (SVG strings): scalloped rim in the tier's metal, category-coloured centre, white icon. */
const IC: Record<string, string> = {
  flame: '<path d="M24 6c4 8 12 12 12 21 0 7-5 13-12 13s-12-6-12-13c0-6 4-9 6-14 1 4 3 5 4 5 0-4 0-8 2-12z" fill="#fff"/><path d="M24 22c2 4 6 6 6 10 0 4-3 6-6 6s-6-2-6-6c0-3 3-5 4-8 1 2 2 2 2-2z" fill="#FDE68A"/>',
  bowl: '<path d="M9 24h30c0 9-7 15-15 15S9 33 9 24z" fill="#fff"/><path d="M18 19c-2-3 2-4 0-8M24 19c-2-3 2-4 0-8M30 19c-2-3 2-4 0-8" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/><ellipse cx="24" cy="24" rx="15" ry="2.6" fill="#FDE68A"/>',
  steps: '<ellipse cx="18" cy="20" rx="5" ry="8" fill="#fff" transform="rotate(-12 18 20)"/><ellipse cx="17" cy="33" rx="3.6" ry="3" fill="#fff"/><ellipse cx="31" cy="16" rx="5" ry="8" fill="#fff" transform="rotate(12 31 16)"/><ellipse cx="32" cy="29" rx="3.6" ry="3" fill="#fff"/>',
  moon: '<path d="M30 8a16 16 0 1 0 10 26A13 13 0 0 1 30 8z" fill="#fff"/><path d="M35 12l1.2 2.6 2.6 1.2-2.6 1.2L35 20l-1.2-3-2.6-1.2 2.6-1.2z" fill="#FDE68A"/>',
  drop: '<path d="M24 7c6 9 12 15 12 22a12 12 0 0 1-24 0c0-7 6-13 12-22z" fill="#fff"/><ellipse cx="19" cy="28" rx="2.4" ry="4.4" fill="#BAE6FD"/>',
  target: '<circle cx="24" cy="24" r="15" fill="none" stroke="#fff" stroke-width="3.4"/><circle cx="24" cy="24" r="8.5" fill="none" stroke="#fff" stroke-width="3.4"/><circle cx="24" cy="24" r="3.4" fill="#FDE68A"/>',
  leaf: '<path d="M38 9C20 9 10 18 10 30c0 3 1 6 2 8 3-9 9-15 17-19-7 5-11 11-13 20 2 1 4 1 6 1 12 0 16-12 16-31z" fill="#fff"/>',
  drum: '<g transform="rotate(40 24 24)"><ellipse cx="24" cy="15" rx="11" ry="12" fill="#fff"/><rect x="21" y="24" width="6" height="13" rx="2" fill="#FDE68A"/><circle cx="20.5" cy="39" r="3.6" fill="#FDE68A"/><circle cx="27.5" cy="39" r="3.6" fill="#FDE68A"/><ellipse cx="20" cy="11" rx="3" ry="4.5" fill="#FBCFE8"/></g>',
  scale: '<rect x="9" y="11" width="30" height="27" rx="8" fill="#fff"/><path d="M17 21a8 8 0 0 1 14 0" stroke="#7C3AED" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M24 22l3-4" stroke="#F43F5E" stroke-width="2.6" stroke-linecap="round"/>',
  cal: '<rect x="9" y="11" width="30" height="27" rx="6" fill="#fff"/><rect x="9" y="11" width="30" height="8" rx="4" fill="#FDE68A"/><path d="M17 28l5 5 9-10" stroke="#16A34A" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  barcode: '<g fill="#fff"><rect x="10" y="12" width="3" height="24" rx="1"/><rect x="15" y="12" width="1.8" height="24"/><rect x="19" y="12" width="4" height="24" rx="1"/><rect x="25" y="12" width="1.8" height="24"/><rect x="29" y="12" width="3" height="24" rx="1"/><rect x="34" y="12" width="4" height="24" rx="1"/></g>',
  hearts: '<path d="M18 38S6 30 6 21c0-5 4-8 7.5-8 2 0 3.6 1 4.5 2.6C19 14 20.6 13 22.6 13 26 13 30 16 30 21c0 9-12 17-12 17z" fill="#fff"/><path d="M31 36s-8-5.5-8-11.5c0-3.4 2.6-5.4 5-5.4 1.4 0 2.4.7 3 1.7.6-1 1.6-1.7 3-1.7 2.4 0 5 2 5 5.4 0 6-8 11.5-8 11.5z" fill="#FDE68A"/>',
  plate: '<circle cx="24" cy="24" r="15" fill="#fff"/><path d="M24 24V9a15 15 0 0 1 15 15z" fill="#C4B5FD"/><path d="M24 24h15a15 15 0 0 1-15 15z" fill="#FDE68A"/><path d="M24 24v15A15 15 0 0 1 9 24z" fill="#FBCFE8"/><path d="M24 24H9A15 15 0 0 1 24 9z" fill="#A7F3D0"/><circle cx="24" cy="24" r="5" fill="#fff"/>',
  crown: '<path d="M9 34l-2-18 9 7 8-12 8 12 9-7-2 18z" fill="#fff"/><rect x="9" y="35" width="30" height="4" rx="2" fill="#FDE68A"/>',
  book: '<path d="M8 13c6-2 11-1 16 3v22c-5-4-10-5-16-3z" fill="#fff"/><path d="M40 13c-6-2-11-1-16 3v22c5-4 10-5 16-3z" fill="#E0E7FF"/>',
  clip: '<rect x="12" y="10" width="24" height="30" rx="5" fill="#fff"/><rect x="18" y="7" width="12" height="6" rx="3" fill="#FDE68A"/><path d="M17 21h14M17 27h14M17 33h8" stroke="#7C3AED" stroke-width="2.6" stroke-linecap="round"/>',
  sun: '<circle cx="24" cy="26" r="8" fill="#fff"/><g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M24 10v3M12.7 14.7l2.1 2.1M35.3 14.7l-2.1 2.1M8 26h3M37 26h3"/></g><path d="M8 36h32" stroke="#FDE68A" stroke-width="3.4" stroke-linecap="round"/>',
  camera: '<rect x="8" y="15" width="32" height="22" rx="6" fill="#fff"/><rect x="17" y="11" width="14" height="6" rx="2" fill="#fff"/><circle cx="24" cy="26" r="7" fill="#FDE68A"/><circle cx="24" cy="26" r="3.5" fill="#fff"/>',
  smile: '<circle cx="24" cy="24" r="15" fill="#fff"/><circle cx="18.5" cy="20.5" r="2.2" fill="#312E81"/><circle cx="29.5" cy="20.5" r="2.2" fill="#312E81"/><path d="M16 27q8 8 16 0" stroke="#312E81" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="14.5" cy="26" r="2.2" fill="#F9A8D4"/><circle cx="33.5" cy="26" r="2.2" fill="#F9A8D4"/>',
  watch: '<circle cx="24" cy="27" r="13" fill="#fff"/><rect x="20" y="8" width="8" height="5" rx="2" fill="#fff"/><path d="M24 27V19" stroke="#0F766E" stroke-width="3" stroke-linecap="round"/><path d="M24 27l5 3" stroke="#F43F5E" stroke-width="3" stroke-linecap="round"/>',
  pin: '<path d="M24 40s-12-11-12-20a12 12 0 0 1 24 0c0 9-12 20-12 20z" fill="#fff"/><circle cx="24" cy="20" r="4.6" fill="#FDE68A"/>',
  bed: '<rect x="7" y="22" width="34" height="10" rx="3" fill="#fff"/><rect x="9" y="16" width="11" height="7" rx="3" fill="#FDE68A"/><path d="M8 32v5M40 32v5" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><text x="30" y="17" font-size="10" font-weight="800" fill="#fff" font-family="Inter">z</text>',
  wave: '<path d="M7 20q4.25-6 8.5 0t8.5 0 8.5 0 8.5 0" stroke="#fff" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M7 29q4.25-6 8.5 0t8.5 0 8.5 0 8.5 0" stroke="#FDE68A" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M7 38q4.25-6 8.5 0t8.5 0 8.5 0 8.5 0" stroke="#fff" stroke-width="3.6" fill="none" stroke-linecap="round" opacity=".7"/>',
  tape: '<circle cx="20" cy="22" r="12" fill="#fff"/><circle cx="20" cy="22" r="4" fill="#FDE68A"/><path d="M28 31h12v6H22" fill="#FDE68A"/><path d="M30 31v3M34 31v3M38 31v3" stroke="#B45309" stroke-width="1.4"/>',
  parol: '<path d="M24 6l4.6 11.4L41 18l-9.6 7.8L34.6 38 24 31.2 13.4 38l3.2-12.2L7 18l12.4-.6z" fill="#fff"/><circle cx="24" cy="22" r="5" fill="#FDE68A"/><path d="M19 38l-2 6M24 34v9M29 38l2 6" stroke="#FDE68A" stroke-width="2.4" stroke-linecap="round"/>',
  cake: '<rect x="10" y="22" width="28" height="16" rx="4" fill="#fff"/><path d="M10 28q3.5 3 7 0t7 0 7 0 7 0" stroke="#F9A8D4" stroke-width="3" fill="none"/><rect x="22.5" y="12" width="3" height="10" rx="1.5" fill="#FDE68A"/><path d="M24 6c2 3 2 5 0 6-2-1-2-3 0-6z" fill="#FDE68A"/>',
  loop: '<path d="M36 18a13 13 0 1 0 2 12" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M37 9v10h-10" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="24" r="4" fill="#FDE68A"/>',
  star: '<path d="M24 7l5 10.6 11.6 1.4-8.6 8 2.3 11.5L24 32.8 13.7 38.5 16 27l-8.6-8 11.6-1.4z" fill="#fff"/><circle cx="24" cy="24" r="3.6" fill="#FDE68A"/>',
  label: '<rect x="11" y="8" width="26" height="32" rx="4" fill="#fff"/><path d="M15 14h18" stroke="#334155" stroke-width="3" stroke-linecap="round"/><path d="M15 20h18M15 25h12M15 30h18M15 35h9" stroke="#94A3B8" stroke-width="2" stroke-linecap="round"/>',
  pot: '<rect x="9" y="20" width="30" height="18" rx="6" fill="#fff"/><rect x="7" y="17" width="34" height="5" rx="2.5" fill="#FDE68A"/><path d="M5 25h4M39 25h4" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><path d="M19 13c-2-3 2-4 0-7M29 13c-2-3 2-4 0-7" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
  owl: '<ellipse cx="24" cy="27" rx="13" ry="14" fill="#fff"/><path d="M12 15l5 5M36 15l-5 5" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><circle cx="19" cy="24" r="4.6" fill="#FDE68A"/><circle cx="29" cy="24" r="4.6" fill="#FDE68A"/><circle cx="19" cy="24" r="2" fill="#312E81"/><circle cx="29" cy="24" r="2" fill="#312E81"/><path d="M22 30l2 3 2-3z" fill="#F59E0B"/>',
  compass: '<circle cx="24" cy="24" r="15" fill="#fff"/><path d="M24 12l4 12-4 12-4-12z" fill="#FDE68A"/><path d="M24 12l4 12h-8z" fill="#F43F5E"/><circle cx="24" cy="24" r="2.4" fill="#fff"/>',
  fork2: '<path d="M14 8v12a4 4 0 0 0 8 0V8M18 8v32" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M32 8c-4 2-5 8-5 13 0 3 2 4 5 4v15" stroke="#FDE68A" stroke-width="3" fill="none" stroke-linecap="round"/>',
  q: '<circle cx="24" cy="24" r="15" fill="#fff" opacity=".35"/><text x="24" y="33" text-anchor="middle" font-size="26" font-weight="800" fill="#fff" font-family="Inter">?</text>',
  firework: '<g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M24 24V9M24 24l10.6-10.6M24 24h15M24 24l10.6 10.6M24 24v15M24 24l-10.6 10.6M24 24H9M24 24l-10.6-10.6"/></g><circle cx="24" cy="24" r="4" fill="#FDE68A"/>',
  clover: '<g fill="#fff"><circle cx="18" cy="18" r="7"/><circle cx="30" cy="18" r="7"/><circle cx="18" cy="30" r="7"/><circle cx="30" cy="30" r="7"/></g><circle cx="24" cy="24" r="3.4" fill="#FDE68A"/><path d="M27 31q4 6 3 10" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>',
};

const TIER: Record<string, string[]> = { bronze: ['#FCD9B0', '#C2702D', '#7C3F14'], silver: ['#F8FAFC', '#A3B1C6', '#5B6B82'], gold: ['#FFF3B0', '#F2B90F', '#A86A00'], legend: ['#F5D0FE', '#8B5CF6', '#2563EB'] };
let seq = 0;
export interface MedalOpts { icon: string; tier?: string; c?: string[]; size?: number; locked?: boolean; prog?: number | null; ribbon?: boolean; glow?: boolean; isNew?: boolean; hidden?: boolean }
export function medalSvg(o: MedalOpts): string {
  const s = o.size || 96, id = 'md' + (++seq), t = TIER[o.tier || 'gold'], c = o.c || ['#A78BFA', '#6D28D9'], L = !!o.locked;
  const pts: string[] = []; const n = 14; for (let i = 0; i < n * 2; i++) { const a = (Math.PI * i) / n - Math.PI / 2, r = i % 2 ? 41 : 46; pts.push((50 + r * Math.cos(a)).toFixed(2) + ',' + (50 + r * Math.sin(a)).toFixed(2)); }
  const ribbon = o.ribbon && !L;
  let g = `<svg width="${s}" height="${Math.round(s * (ribbon ? 1.18 : 1))}" viewBox="0 0 100 ${ribbon ? 118 : 100}" style="overflow:visible;display:block" aria-hidden="true"><defs>
  <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${L ? '#F1F5F9' : t[0]}"/><stop offset=".5" stop-color="${L ? '#CBD5E1' : t[1]}"/><stop offset="1" stop-color="${L ? '#94A3B8' : t[2]}"/></linearGradient>
  <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L ? '#E2E8F0' : c[0]}"/><stop offset="1" stop-color="${L ? '#94A3B8' : c[1]}"/></linearGradient>
  <radialGradient id="${id}h" cx=".35" cy=".25" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
  if (ribbon) g += `<path d="M30 78 L22 116 L34 108 L42 118 L48 84z" fill="${t[2]}"/><path d="M70 78 L78 116 L66 108 L58 118 L52 84z" fill="${t[1]}"/>`;
  if (o.glow && !L) g += `<circle cx="50" cy="50" r="49" fill="${t[1]}" opacity=".25"/>`;
  g += `<polygon points="${pts.join(' ')}" fill="url(#${id}r)"/>`;
  g += `<circle cx="50" cy="50" r="33.5" fill="${L ? '#fff' : t[2]}" opacity="${L ? 0.7 : 0.35}"/><circle cx="50" cy="50" r="31" fill="url(#${id}c)"/>`;
  g += `<g transform="translate(26 26)" opacity="${L ? 0.55 : 1}">${o.hidden ? IC.q : IC[o.icon] || ''}</g>`;
  g += `<ellipse cx="42" cy="34" rx="20" ry="13" fill="url(#${id}h)"/>`;
  if (L && o.prog != null && o.prog > 0) { const r = 46, C = 2 * Math.PI * r; g += `<circle cx="50" cy="50" r="${r}" fill="none" stroke="#E2E8F0" stroke-width="5"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="#6D28D9" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(C * Math.max(0, Math.min(1, o.prog))).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/>`; }
  if (L) g += `<g transform="translate(70 70)"><circle r="12" fill="#fff"/><circle r="10" fill="#475569"/><rect x="-4.5" y="-1.5" width="9" height="7" rx="1.6" fill="#fff"/><path d="M-2.6 -1.5v-2.4a2.6 2.6 0 0 1 5.2 0v2.4" stroke="#fff" stroke-width="1.6" fill="none"/></g>`;
  if (o.isNew) g += `<g transform="translate(80 14)"><rect x="-17" y="-9" width="34" height="18" rx="9" fill="#F43F5E"/><text x="0" y="4" text-anchor="middle" font-size="10.5" font-weight="800" fill="#fff" font-family="Inter,sans-serif">NEW</text></g>`;
  return g + '</svg>';
}
