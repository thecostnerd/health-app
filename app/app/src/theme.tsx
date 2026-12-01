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
];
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
