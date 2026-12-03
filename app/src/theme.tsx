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
  ['peach', 'Peach', 'linear-gradient(135deg,#FDBA74 0%,#FB7185 60%,#E11D48 100%)'],
  ['mint', 'Mint', 'linear-gradient(135deg,#86EFAC 0%,#2DD4BF 50%,#0D9488 100%)'],
  ['ocean', 'Ocean', 'linear-gradient(135deg,#38BDF8 0%,#2563EB 55%,#1E3A8A 100%)'],
  ['twilight', 'Twilight', 'linear-gradient(135deg,#F472B6 0%,#7C3AED 55%,#1E3A8A 100%)'],
  ['coral', 'Coral', 'linear-gradient(135deg,#FDA4AF 0%,#FB7185 45%,#F97316 100%)'],
  ['lavender', 'Lavender', 'linear-gradient(135deg,#DDD6FE 0%,#A78BFA 50%,#6366F1 100%)'],
  ['rosegold', 'Rose gold', 'linear-gradient(135deg,#FBCFE8 0%,#E8A49C 50%,#B76E79 100%)'],
  ['midnight', 'Midnight', 'linear-gradient(135deg,#4338CA 0%,#312E81 50%,#0F172A 100%)'],
  ['candy', 'Candy', 'linear-gradient(135deg,#F9A8D4 0%,#C084FC 50%,#67E8F9 100%)'],
  ['sorbet', 'Sorbet', 'linear-gradient(135deg,#FDE68A 0%,#F9A8D4 50%,#C4B5FD 100%)'],
  ['lime', 'Lime', 'linear-gradient(135deg,#D9F99D 0%,#84CC16 50%,#15803D 100%)'],
  ['ember', 'Ember', 'linear-gradient(135deg,#FCD34D 0%,#EF4444 55%,#7F1D1D 100%)'],
  ['glacier', 'Glacier', 'linear-gradient(135deg,#E0F2FE 0%,#93C5FD 50%,#6366F1 100%)'],
  ['ube', 'Ube', 'linear-gradient(135deg,#D8B4FE 0%,#9333EA 50%,#581C87 100%)'],
  ['nebula', 'Nebula', 'linear-gradient(135deg,#1E1B4B 0%,#7C3AED 50%,#F472B6 100%)'],
  ['sky', 'Sky', 'linear-gradient(135deg,#BAE6FD 0%,#38BDF8 50%,#0284C7 100%)'],
  ['aqua', 'Aqua', 'linear-gradient(135deg,#A5F3FC 0%,#22D3EE 50%,#0891B2 100%)'],
  ['deepteal', 'Deep teal', 'linear-gradient(135deg,#5EEAD4 0%,#0F766E 50%,#134E4A 100%)'],
  ['emerald', 'Emerald', 'linear-gradient(135deg,#6EE7B7 0%,#10B981 50%,#065F46 100%)'],
  ['tropical', 'Tropical', 'linear-gradient(135deg,#FDE047 0%,#34D399 50%,#0EA5E9 100%)'],
  ['calamansi', 'Calamansi', 'linear-gradient(135deg,#ECFCCB 0%,#A3E635 50%,#F59E0B 100%)'],
  ['honey', 'Honey', 'linear-gradient(135deg,#FEF3C7 0%,#FBBF24 50%,#B45309 100%)'],
  ['sunrise', 'Sunrise', 'linear-gradient(135deg,#FEF08A 0%,#FDBA74 50%,#F472B6 100%)'],
  ['cocoa', 'Cocoa', 'linear-gradient(135deg,#E7C9A9 0%,#A47148 50%,#5B3A1E 100%)'],
  ['flamingo', 'Flamingo', 'linear-gradient(135deg,#FBCFE8 0%,#F472B6 50%,#DB2777 100%)'],
  ['cherry', 'Cherry', 'linear-gradient(135deg,#FDA4AF 0%,#E11D48 50%,#881337 100%)'],
  ['plum', 'Plum', 'linear-gradient(135deg,#F0ABFC 0%,#A21CAF 50%,#4A044E 100%)'],
  ['mauve', 'Mauve', 'linear-gradient(135deg,#F5D0FE 0%,#C084FC 50%,#9D174D 100%)'],
  ['slate', 'Slate', 'linear-gradient(135deg,#CBD5E1 0%,#64748B 50%,#334155 100%)'],
  ['graphite', 'Graphite', 'linear-gradient(135deg,#9CA3AF 0%,#4B5563 50%,#111827 100%)'],
  ['storm', 'Storm', 'linear-gradient(135deg,#94A3B8 0%,#475569 50%,#0F172A 100%)'],
  ['sand', 'Sand', 'linear-gradient(135deg,#F5E6CC 0%,#C9A87A 50%,#8B6F47 100%)'],
  ['pearl', 'Pearl', 'linear-gradient(135deg,#F1F5F9 0%,#A5B4C8 50%,#5B6B82 100%)'],
  ['navy', 'Navy', 'linear-gradient(135deg,#3B82F6 0%,#1E3A8A 50%,#0B1437 100%)'],
  ['carbon', 'Carbon', 'linear-gradient(135deg,#52525B 0%,#27272A 50%,#09090B 100%)'],
  ['steel', 'Steel', 'linear-gradient(135deg,#E2E8F0 0%,#64748B 50%,#0F172A 100%)'],
  ['cobalt', 'Cobalt', 'linear-gradient(135deg,#38BDF8 0%,#1D4ED8 50%,#1E1B4B 100%)'],
  ['denim', 'Denim', 'linear-gradient(135deg,#93C5FD 0%,#3B5B8C 50%,#1E293B 100%)'],
  ['deepsea', 'Deep sea', 'linear-gradient(135deg,#2DD4BF 0%,#0E7490 50%,#082F49 100%)'],
  ['forestnight', 'Forest night', 'linear-gradient(135deg,#4ADE80 0%,#166534 50%,#052E16 100%)'],
  ['olive', 'Olive', 'linear-gradient(135deg,#A3B18A 0%,#556B2F 50%,#283618 100%)'],
  ['volt', 'Volt', 'linear-gradient(135deg,#D9F99D 0%,#65A30D 50%,#1A2E05 100%)'],
  ['copper', 'Copper', 'linear-gradient(135deg,#FDBA74 0%,#B45309 50%,#431407 100%)'],
  ['bronze', 'Bronze', 'linear-gradient(135deg,#E7C08A 0%,#8B5E34 50%,#2A1A0E 100%)'],
  ['crimson', 'Crimson', 'linear-gradient(135deg,#F87171 0%,#991B1B 50%,#1F1F1F 100%)'],
];
/** Colour families for the Appearance picker. */
export const GRAD_GROUPS: [string, string[]][] = [['Purple & blue', ['aurora', 'berry', 'lavender', 'glacier', 'midnight', 'twilight', 'ocean', 'candy', 'ube', 'nebula', 'sky']], ['Green & teal', ['lagoon', 'forest', 'mint', 'lime', 'aqua', 'deepteal', 'emerald', 'tropical', 'calamansi']], ['Warm', ['citrus', 'peach', 'sorbet', 'ember', 'honey', 'sunrise', 'cocoa']], ['Pink & red', ['sunset', 'coral', 'rosegold', 'flamingo', 'cherry', 'plum', 'mauve']], ['Neutral & deep', ['mono', 'slate', 'graphite', 'storm', 'sand', 'pearl']], ['Bold & dark', ['navy', 'carbon', 'steel', 'cobalt', 'denim', 'deepsea', 'forestnight', 'olive', 'volt', 'copper', 'bronze', 'crimson']]];
const LEGACY: Record<string, string> = { green: 'forest', blue: 'lagoon', teal: 'lagoon', purple: 'aurora', orange: 'sunset', rose: 'berry' };
export const gradKey = (accent: string) => { const a = LEGACY[accent] || accent; return GRADS.some((g) => g[0] === a) ? a : 'aurora'; };
export const gradCss = (k: string) => (GRADS.find((g) => g[0] === gradKey(k)) || GRADS[0])[2];
export function isDark(theme: string) { return theme === 'dark' || (theme === 'auto' && typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches); }
export function themeClass(p: any) { return (isDark(p.theme) ? 't-dark' : 't-light') + ' g-' + gradKey(p.accent || ''); }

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
