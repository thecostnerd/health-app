import { h } from './react.js';
import { Icon, I } from './ui.js';
export const GRADS = [
    ['aurora', 'Aurora', 'linear-gradient(135deg,#6D28D9 0%,#4F46E5 45%,#0EA5E9 100%)'],
    ['sunset', 'Sunset', 'linear-gradient(135deg,#FB923C 0%,#F43F5E 55%,#BE185D 100%)'],
    ['lagoon', 'Lagoon', 'linear-gradient(135deg,#14B8A6 0%,#0EA5E9 55%,#2563EB 100%)'],
    ['citrus', 'Citrus', 'linear-gradient(135deg,#F59E0B 0%,#F97316 50%,#EA580C 100%)'],
    ['forest', 'Forest', 'linear-gradient(135deg,#22C55E 0%,#16A34A 45%,#0F766E 100%)'],
    ['berry', 'Berry', 'linear-gradient(135deg,#EC4899 0%,#A855F7 55%,#6366F1 100%)'],
    ['mono', 'Mono', 'linear-gradient(135deg,#475569 0%,#1E293B 100%)'],
];
const LEGACY = { green: 'forest', blue: 'lagoon', teal: 'lagoon', purple: 'aurora', orange: 'sunset', rose: 'berry' };
export const gradKey = (accent) => { const a = LEGACY[accent] || accent; return GRADS.some((g) => g[0] === a) ? a : 'aurora'; };
export const gradCss = (k) => (GRADS.find((g) => g[0] === gradKey(k)) || GRADS[0])[2];
export function isDark(theme) { return theme === 'dark' || (theme === 'auto' && typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches); }
export function themeClass(p) { return (isDark(p.theme) ? 't-dark' : 't-light') + ' g-' + gradKey(p.accent || ''); }
export const GLYPHS = ['initial', 'leaf', 'heart', 'run', 'star', 'apple', 'moon', 'sun'];
export function parseAvatar(v) {
    const s = String(v || '');
    if (s.startsWith('photo:data:image/'))
        return { kind: 'photo', src: s.slice(6) };
    const m = /^style:([a-z]+):([a-z0-9]+)$/.exec(s);
    if (m)
        return { kind: 'style', grad: m[1], glyph: m[2] };
    return { kind: 'style', grad: '', glyph: 'initial' };
}
export function Avatar({ value, name, size = 40, ring = false, onClick = undefined, label = '' }) {
    const a = parseAvatar(value);
    const bg = a.kind === 'style' && a.grad ? gradCss(a.grad) : undefined;
    const inner = a.kind === 'photo' ? h("img", { src: a.src, alt: "" }) : a.glyph && a.glyph !== 'initial' && I[a.glyph] ? h(Icon, { d: I[a.glyph], size: Math.round(size * 0.46) }) : h("span", { style: { fontSize: Math.round(size * 0.42) } }, String(name || '?').trim().slice(0, 1).toUpperCase());
    const Tag = onClick ? 'button' : 'div';
    return h(Tag, { className: 'avt' + (ring ? ' ring' : ''), onClick: onClick, "aria-label": label || (onClick ? 'Profile' : undefined), style: { width: size, height: size, background: bg } }, ring ? (a.kind === 'photo' ? h("img", { src: a.src, alt: "" }) : h("span", { style: { background: bg || 'var(--g)' } }, a.kind === 'photo' ? null : inner)) : inner);
}
export function resizePhoto(file, px = 192) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file), img = new Image();
        img.onload = () => {
            const c = document.createElement('canvas');
            c.width = c.height = px;
            const s = Math.min(img.naturalWidth, img.naturalHeight), sx = (img.naturalWidth - s) / 2, sy = (img.naturalHeight - s) / 2;
            const ctx = c.getContext('2d');
            ctx.drawImage(img, sx, sy, s, s, 0, 0, px, px);
            URL.revokeObjectURL(url);
            let q = 0.82, out = c.toDataURL('image/jpeg', q);
            while (out.length > 40000 && q > 0.3) {
                q -= 0.12;
                out = c.toDataURL('image/jpeg', q);
            }
            out.length > 44000 ? reject(new Error('too_big')) : resolve(out);
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('not_image')); };
        img.src = url;
    });
}
