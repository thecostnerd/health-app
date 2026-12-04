import { h, useState } from './react.js';
import { Icon, I } from './ui.js';

/** Gradient themes. `css` is used for previews; the live theme comes from the g-<key> class in app.css. */
export const GRADS: [string, string, string][] = [
  ['aurora', 'Aurora', 'linear-gradient(135deg,#6D28D9 0%,#4F46E5 45%,#0EA5E9 100%)'],
  ['sunset', 'Sunset', 'linear-gradient(135deg,#FB923C 0%,#F43F5E 55%,#BE185D 100%)'],
  ['lagoon', 'Lagoon', 'linear-gradient(135deg,#14B8A6 0%,#0EA5E9 55%,#2563EB 100%)'],
  ['citrus', 'Citrus', 'linear-gradient(135deg,#F59E0B 0%,#F97316 50%,#EA580C 100%)'],
  ['forest', 'Forest', 'linear-gradient(135deg,#22C55E 0%,#16A34A 45%,#0F766E 100%)'],
  ['berry', 'Berry', 'linear-gradient(135deg,#EC4899 0%,#A855F7 55%,#6366F1 100%)'],
  ['mono', 'Mono', 'linear-gradient(135deg,#475569 0%,#1E293B 100%)'],
  ['mint', 'Mint', 'linear-gradient(135deg,#86EFAC 0%,#2DD4BF 50%,#0D9488 100%)'],
  ['ocean', 'Ocean', 'linear-gradient(135deg,#38BDF8 0%,#2563EB 55%,#1E3A8A 100%)'],
  ['lavender', 'Lavender', 'linear-gradient(135deg,#DDD6FE 0%,#A78BFA 50%,#6366F1 100%)'],
  ['rosegold', 'Rose gold', 'linear-gradient(135deg,#FBCFE8 0%,#E8A49C 50%,#B76E79 100%)'],
  ['midnight', 'Midnight', 'linear-gradient(135deg,#4338CA 0%,#312E81 50%,#0F172A 100%)'],
  ['candy', 'Candy', 'linear-gradient(135deg,#F9A8D4 0%,#C084FC 50%,#67E8F9 100%)'],
  ['sorbet', 'Sorbet', 'linear-gradient(135deg,#FDE68A 0%,#F9A8D4 50%,#C4B5FD 100%)'],
  ['lime', 'Lime', 'linear-gradient(135deg,#D9F99D 0%,#84CC16 50%,#15803D 100%)'],
  ['ember', 'Ember', 'linear-gradient(135deg,#FCD34D 0%,#EF4444 55%,#7F1D1D 100%)'],
  ['ube', 'Ube', 'linear-gradient(135deg,#D8B4FE 0%,#9333EA 50%,#581C87 100%)'],
  ['nebula', 'Nebula', 'linear-gradient(135deg,#1E1B4B 0%,#7C3AED 50%,#F472B6 100%)'],
  ['sky', 'Sky', 'linear-gradient(135deg,#BAE6FD 0%,#38BDF8 50%,#0284C7 100%)'],
  ['deepteal', 'Deep teal', 'linear-gradient(135deg,#5EEAD4 0%,#0F766E 50%,#134E4A 100%)'],
  ['tropical', 'Tropical', 'linear-gradient(135deg,#FDE047 0%,#34D399 50%,#0EA5E9 100%)'],
  ['calamansi', 'Calamansi', 'linear-gradient(135deg,#ECFCCB 0%,#A3E635 50%,#F59E0B 100%)'],
  ['honey', 'Honey', 'linear-gradient(135deg,#FEF3C7 0%,#FBBF24 50%,#B45309 100%)'],
  ['sunrise', 'Sunrise', 'linear-gradient(135deg,#FEF08A 0%,#FDBA74 50%,#F472B6 100%)'],
  ['cocoa', 'Cocoa', 'linear-gradient(135deg,#E7C9A9 0%,#A47148 50%,#5B3A1E 100%)'],
  ['flamingo', 'Flamingo', 'linear-gradient(135deg,#FBCFE8 0%,#F472B6 50%,#DB2777 100%)'],
  ['cherry', 'Cherry', 'linear-gradient(135deg,#FDA4AF 0%,#E11D48 50%,#881337 100%)'],
  ['mauve', 'Mauve', 'linear-gradient(135deg,#F5D0FE 0%,#C084FC 50%,#9D174D 100%)'],
  ['slate', 'Slate', 'linear-gradient(135deg,#CBD5E1 0%,#64748B 50%,#334155 100%)'],
  ['graphite', 'Graphite', 'linear-gradient(135deg,#9CA3AF 0%,#4B5563 50%,#111827 100%)'],
  ['pearl', 'Pearl', 'linear-gradient(135deg,#F1F5F9 0%,#A5B4C8 50%,#5B6B82 100%)'],
  ['olive', 'Olive', 'linear-gradient(135deg,#A3B18A 0%,#556B2F 50%,#283618 100%)'],
  ['volt', 'Volt', 'linear-gradient(135deg,#D9F99D 0%,#65A30D 50%,#1A2E05 100%)'],
  ['crimson', 'Crimson', 'linear-gradient(135deg,#F87171 0%,#991B1B 50%,#1F1F1F 100%)'],
  // v0.12: 25 new mixes (each at least a clear step away from every other colour)
  ['jeepney', 'Jeepney', 'linear-gradient(135deg,#FACC15 0%,#EF4444 50%,#2563EB 100%)'],
  ['halohalo', 'Halo-halo', 'linear-gradient(135deg,#C4B5FD 0%,#F9A8D4 35%,#FDE68A 70%,#86EFAC 100%)'],
  ['mangosteen', 'Mangosteen', 'linear-gradient(135deg,#7E22CE 0%,#BE185D 55%,#FB923C 100%)'],
  ['taal', 'Taal', 'linear-gradient(135deg,#0F172A 0%,#0E7490 55%,#F59E0B 100%)'],
  ['saba', 'Saba', 'linear-gradient(135deg,#FEF08A 0%,#FACC15 45%,#65A30D 100%)'],
  ['dragonfruit', 'Dragon fruit', 'linear-gradient(135deg,#F472B6 0%,#DB2777 55%,#84CC16 100%)'],
  ['electric', 'Electric', 'linear-gradient(135deg,#22D3EE 0%,#6366F1 50%,#D946EF 100%)'],
  ['peacock', 'Peacock', 'linear-gradient(135deg,#0D9488 0%,#2563EB 55%,#7C3AED 100%)'],
  ['firefly', 'Firefly', 'linear-gradient(135deg,#1E1B4B 0%,#4338CA 55%,#A3E635 100%)'],
  ['cotton', 'Cotton candy', 'linear-gradient(135deg,#FBCFE8 0%,#E9D5FF 50%,#BFDBFE 100%)'],
  ['riptide', 'Riptide', 'linear-gradient(135deg,#4F46E5 0%,#06B6D4 55%,#10B981 100%)'],
  ['vinta', 'Vinta', 'linear-gradient(135deg,#EF4444 0%,#FACC15 35%,#22C55E 68%,#3B82F6 100%)'],
  ['ubecheese', 'Ube cheese', 'linear-gradient(135deg,#7C3AED 0%,#C4B5FD 50%,#FDE68A 100%)'],
  ['jade', 'Jade', 'linear-gradient(135deg,#A7F3D0 0%,#14B8A6 50%,#1E3A8A 100%)'],
  ['manilabay', 'Manila Bay', 'linear-gradient(135deg,#F97316 0%,#DB2777 50%,#1E3A8A 100%)'],
  ['cosmos', 'Cosmos', 'linear-gradient(135deg,#0F172A 0%,#6D28D9 55%,#22D3EE 100%)'],
  ['kape', 'Kape', 'linear-gradient(135deg,#FDE68A 0%,#B45309 50%,#1C1917 100%)'],
  ['sampaguita', 'Sampaguita', 'linear-gradient(135deg,#FFFFFF 0%,#D9F99D 45%,#16A34A 100%)'],
  ['neon', 'Neon', 'linear-gradient(135deg,#A3E635 0%,#22D3EE 50%,#E879F9 100%)'],
  ['northern', 'Northern lights', 'linear-gradient(135deg,#064E3B 0%,#10B981 50%,#A78BFA 100%)'],
  ['seafoam', 'Seafoam', 'linear-gradient(135deg,#CCFBF1 0%,#99F6E4 45%,#38BDF8 100%)'],
  ['lantern', 'Lantern', 'linear-gradient(135deg,#451A03 0%,#EA580C 55%,#FDE047 100%)'],
  ['emeraldcity', 'Emerald city', 'linear-gradient(135deg,#022C22 0%,#059669 55%,#FDE68A 100%)'],
  ['orchid', 'Orchid', 'linear-gradient(135deg,#FBCFE8 0%,#D946EF 50%,#6D28D9 100%)'],
  ['dusk', 'Dusk', 'linear-gradient(135deg,#FDBA74 0%,#A855F7 55%,#1E1B4B 100%)'],
];
/** Colour families for the Appearance picker. */
export const GRAD_GROUPS: [string, string[]][] = [['Purple & blue', ['aurora', 'berry', 'lavender', 'midnight', 'ocean', 'candy', 'ube', 'nebula', 'sky', 'electric', 'peacock', 'cosmos', 'orchid', 'riptide']], ['Green & teal', ['lagoon', 'forest', 'mint', 'lime', 'deepteal', 'tropical', 'calamansi', 'jade', 'neon', 'seafoam', 'northern', 'emeraldcity', 'sampaguita']], ['Warm', ['citrus', 'sorbet', 'ember', 'honey', 'sunrise', 'cocoa', 'saba', 'kape', 'lantern', 'taal']], ['Pink & red', ['sunset', 'rosegold', 'flamingo', 'cherry', 'mauve', 'mangosteen', 'dragonfruit', 'manilabay', 'dusk']], ['Mixes', ['jeepney', 'halohalo', 'vinta', 'ubecheese', 'cotton', 'firefly']], ['Neutral & deep', ['mono', 'slate', 'graphite', 'pearl', 'olive', 'volt', 'crimson']]];
const LEGACY: Record<string, string> = { green: 'forest', blue: 'lagoon', teal: 'lagoon', purple: 'aurora', orange: 'sunset', rose: 'berry',
  // v0.12: colours removed for looking almost the same as another → their look-alike
  copper: 'kape', sand: 'rosegold', emerald: 'forest', peach: 'sunset', twilight: 'ube', storm: 'graphite', aqua: 'sky', bronze: 'kape', steel: 'slate', deepsea: 'deepteal', cobalt: 'ocean', navy: 'midnight', denim: 'graphite', glacier: 'lavender', forestnight: 'olive', plum: 'ube', carbon: 'mono', coral: 'citrus' };
export const gradKey = (accent: string) => { const a = LEGACY[accent] || accent; return GRADS.some((g) => g[0] === a) ? a : 'aurora'; };
export const gradCss = (k: string) => (GRADS.find((g) => g[0] === gradKey(k)) || GRADS[0])[2];
export function isDark(theme: string) { return theme === 'dark' || (theme === 'auto' && typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches); }
export function themeClass(p: any) { return (isDark(p.theme) ? 't-dark' : 't-light') + ' g-' + gradKey(p.accent || ''); }
const FALLBACK_VARS = ['--g', '--acc', '--accSoft', '--glow'];
/** Puts the theme on <body>. If the stylesheet on this device has no style for the chosen colour (an older cached
 *  app.css, or an installed app built before the colour existed), the colour is set straight from GRADS instead,
 *  so picking a colour always changes the screens. */
export function applyTheme(p: any) {
  const b = document.body; b.className = themeClass(p);
  FALLBACK_VARS.forEach((v) => b.style.removeProperty(v));
  if (getComputedStyle(b).getPropertyValue('--g').trim()) return;
  const css = gradCss(p.accent || ''), stops = css.match(/#[0-9A-Fa-f]{6}/g) || ['#4F46E5'], dark = isDark(p.theme);
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a: number[], c: number[], t: number) => '#' + a.map((x, i) => Math.round(x + (c[i] - x) * t).toString(16).padStart(2, '0')).join('');
  // The most saturated stop reads best as the solid accent; lighten it in dark mode, darken it in light mode.
  const sat = (c: number[]) => Math.max(...c) - Math.min(...c), base = rgb(stops.slice().sort((x, y) => sat(rgb(y)) - sat(rgb(x)))[0]);
  b.style.setProperty('--g', css);
  b.style.setProperty('--acc', dark ? mix(base, [255, 255, 255], 0.25) : mix(base, [0, 0, 0], 0.15));
  b.style.setProperty('--accSoft', dark ? mix(base, [11, 13, 18], 0.82) : mix(base, [255, 255, 255], 0.9));
  b.style.setProperty('--glow', 'rgba(' + base.join(',') + ',.5)');
}

/** Avatar value: '' (initial on the theme gradient), 'style:<grad>:<glyph>' or 'photo:data:image/jpeg;base64,…' */
export const GLYPHS = ['initial', 'leaf', 'heart', 'run', 'star', 'apple', 'moon', 'sun'];
export function parseAvatar(v: string) {
  const s = String(v || '');
  if (s.startsWith('photo:data:image/')) return { kind: 'photo', src: s.slice(6) };
  const m = /^style:([a-z]+):([a-z0-9]+)$/.exec(s);
  if (m) return { kind: 'style', grad: m[1], glyph: m[2] };
  return { kind: 'style', grad: '', glyph: 'initial' };
}
export function Avatar({ value, name, size = 40, ring = false, onClick = undefined, label = '' }: any) {
  const a: any = parseAvatar(value);
  const bg = a.kind === 'style' && a.grad ? gradCss(a.grad) : undefined;
  const inner = a.kind === 'photo' ? <img src={a.src} alt="" /> : a.glyph && a.glyph !== 'initial' && I[a.glyph] ? <Icon d={I[a.glyph]} size={Math.round(size * 0.46)} /> : <span style={{ fontSize: Math.round(size * 0.42) }}>{String(name || '?').trim().slice(0, 1).toUpperCase()}</span>;
  const Tag: any = onClick ? 'button' : 'div';
  return <Tag className={'avt' + (ring ? ' ring' : '')} onClick={onClick} aria-label={label || (onClick ? 'Profile' : undefined)} style={{ width: size, height: size, background: bg }}>
    {ring ? (a.kind === 'photo' ? <img src={a.src} alt="" /> : <span style={{ background: bg || 'var(--g)' }}>{a.kind === 'photo' ? null : inner}</span>) : inner}
  </Tag>;
}

/** Resize a picked/taken photo to a small square JPEG so it fits in one Sheets cell (< 45,000 chars). */
export function resizePhoto(file: File, px = 192): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = px;
      const s = Math.min(img.naturalWidth, img.naturalHeight), sx = (img.naturalWidth - s) / 2, sy = (img.naturalHeight - s) / 2;
      const ctx = c.getContext('2d'); ctx.drawImage(img, sx, sy, s, s, 0, 0, px, px); URL.revokeObjectURL(url);
      let q = 0.82, out = c.toDataURL('image/jpeg', q);
      while (out.length > 40000 && q > 0.3) { q -= 0.12; out = c.toDataURL('image/jpeg', q); }
      out.length > 44000 ? reject(new Error('too_big')) : resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('not_image')); };
    img.src = url;
  });
}
