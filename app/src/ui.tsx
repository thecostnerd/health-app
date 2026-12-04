import { h, Fragment, useState, useEffect, useRef, createPortal } from './react.js';
import { foodIconSvg, guessIcon } from './foodicons.js';

export const I: Record<string, string> = {
  sort: 'M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4',
  move: 'M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  grip: 'M9 5.5h.01M15 5.5h.01M9 12h.01M15 12h.01M9 18.5h.01M15 18.5h.01',
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z', diary: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11', activity: 'M3 12h4l3-8 4 16 3-8h4', progress: 'M4 19h16M6 15l4-4 3 3 5-6', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8zM4 21a8 8 0 0 1 16 0',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12l5 5 9-10', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6',
  sunrise: 'M3 19h18M6.5 19a5.5 5.5 0 0 1 11 0M12 7v3M5 11.5l1.8 1.3M19 11.5l-1.8 1.3', sun: 'M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4', moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z', apple: 'M12 7.5c-1.6-1.3-5-1.5-6.5 1S4.8 15 7 18.5c1.3 2 3 2.5 5 1.5 2 1 3.7.5 5-1.5 2.2-3.5 2-8-.5-10.5S13.6 6.2 12 7.5zM12 7.5c0-2 1-3.5 3-4.5', dots: 'M6 12h.01M12 12h.01M18 12h.01',
  fork: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1-3 4-3 7h3v11', feet: 'M7 3c1.7 0 2.5 2 2.5 4.5S8.5 12 7 12 4.5 10 4.5 7.5 5.3 3 7 3zM5 15h4v1.5a2 2 0 0 1-4 0zM17 7c1.7 0 2.5 2 2.5 4.5S18.5 16 17 16s-2.5-2-2.5-4.5S15.3 7 17 7zM15 19h4v.5a2 2 0 0 1-4 0z',
  watch: 'M8 7h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM9 7l1-4h4l1 4M9 17l1 4h4l1-4', scale: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 10a4 4 0 0 1 6 0l-3 3', tape: 'M10 6a6 6 0 1 0 0 12h11v-4M10 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4', drop: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z', cal: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
  search: 'M11 17a6 6 0 1 0 0-12 6 6 0 1 0 0 12zM20 20l-4-4', camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 1 0 0 7', barcode: 'M4 6v12M8 6v12M11 6v12M15 6v12M18 6v12M20 6v12', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  sigma: 'M17 5H7l6 7-6 7h10', pot: 'M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 10h2M20 10h2M9 6.5c0-1 1-1.5 1-2.5M14 6.5c0-1 1-1.5 1-2.5', imp: 'M12 4v11M7 10l5 5 5-5M5 20h14', spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z', chef: 'M7 13a4 4 0 1 1 2-7.5 4 4 0 0 1 6 0A4 4 0 1 1 17 13v6H7zM7 16h10', carrot: 'M14 6L4 20l14-10a3 3 0 0 0-4-4zM15 3c0 1-1 2-1 3M21 9c-1 0-2 1-3 1',
  sync: 'M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18zM12 11v5M12 8h.01', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', alert: 'M12 3l10 18H2zM12 10v4M12 17h.01', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', target: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M11 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0', ruler: 'M7 3h10v18H7zM7 7h4M7 11h3M7 15h4M7 19h3', shield: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z', exp: 'M12 15V3M7 8l5-5 5 5M5 21h14', star: 'M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z', cloudoff: 'M3 3l18 18M7 18a4 4 0 0 1-.5-8M10 6.5A6 6 0 0 1 18 11.5 3.5 3.5 0 0 1 20 17',
  pill: 'M10.5 20.5l10-10a5 5 0 0 0-7-7l-10 10a5 5 0 0 0 7 7zM8.5 8.5l7 7', capsule: 'M9 3h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM6 12h12', walk: 'M13 5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 1 0 0 3zM10 21l2-6 3 3v3M7 12l3-4 4 1 2 3 3 1M10 8l-2 6', dumbbell: 'M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12', glass: 'M6 3h12l-1.5 17a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1zM6.6 9h10.8',
};
Object.assign(I, {
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 0 2 1 3 2 3 0-3-1-5 1-8z', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  label: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 7h8M8 11h8M8 15h5', leaf: 'M5 19C5 9 11 5 20 4c0 9-5 15-15 15zM5 19l7-7',
  heart: 'M12 20s-8-5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z', run: 'M14 6.3a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 1 0 0 3.6zM8 21l3-6 3 2v5M6 11l3-3h4l2 4 3 1',
  coffee: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 4h-2', bowl: 'M3 11h18a9 9 0 0 1-18 0zM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4',
  image: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM9 10.6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 1 0 0 3.2zM20 15l-5-5-9 9', chevD: 'M6 9l6 6 6-6',
  chart: 'M5 20V10M12 20V4M19 20v-7', book: 'M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4zM9 8h6',
});
export const MEAL_IC: Record<string, string> = { Breakfast: I.coffee, Lunch: I.bowl, Dinner: I.moon, Snacks: I.apple, Other: I.dots };
export const MEAL_COL: Record<string, string> = { Breakfast: '#F59E0B', Lunch: '#EF4444', Dinner: '#6366F1', Snacks: '#10B981', Other: '#64748B' };
export const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Other'];

export function Icon({ d, size = 20, style = null, label = '' }: any) {
  return h('svg', { className: 'ic', width: size, height: size, viewBox: '0 0 24 24', style, role: label ? 'img' : undefined, 'aria-label': label || undefined, 'aria-hidden': label ? undefined : 'true' }, h('path', { d }));
}
export function Ring({ size = 72, r = 30, w = 8, pct = 0, color = 'var(--acc)', children = null }: any) {
  const len = 2 * Math.PI * r, c = size / 2;
  return h('div', { style: { position: 'relative', width: size, height: size, flex: 'none' } },
    h('svg', { width: size, height: size, viewBox: `0 0 ${size} ${size}`, 'aria-hidden': 'true' },
      h('circle', { cx: c, cy: c, r, className: 'trk', style: { strokeWidth: w } }),
      h('circle', { cx: c, cy: c, r, className: 'prg', style: { strokeWidth: w, stroke: color, strokeDasharray: `${Math.max(0, Math.min(1, pct || 0)) * len} 9999` } })),
    h('div', { style: { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' } }, children));
}
export function Chips({ items, value, onPick, small = true }: any) {
  return <div className="chips">{items.map((it: any) => { const v = Array.isArray(it) ? it[0] : it, l = Array.isArray(it) ? it[1] : it; return <button key={v} className={'chip' + (small ? ' s' : '') + (value === v ? ' on' : '')} onClick={() => onPick(v)} aria-pressed={value === v}>{l}</button>; })}</div>;
}
export function Segs({ items, value, onPick, small = false, label = '' }: any) {
  return <div className={'segs' + (small ? ' sm' : '')} role="group" aria-label={label || undefined}>{items.map(([v, l]: any) => <button key={v} className={'seg' + (value === v ? ' on' : '')} onClick={() => onPick(v)} aria-pressed={value === v}>{l}</button>)}</div>;
}
export function Switch({ on, onToggle, label }: any) { return <button className={'sw' + (on ? ' on' : '')} role="switch" aria-checked={!!on} aria-label={label} onClick={onToggle}><span /></button>; }
export function Stepper({ value, onMinus, onPlus, label, sub = '' }: any) {
  return <div className="row between">
    <button className="ib2" style={{ width: 52, height: 52 }} aria-label={'Less ' + label} onClick={onMinus}><Icon d={I.minus} size={22} /></button>
    <div className="col" style={{ alignItems: 'center' }}><div className="num huge" style={{ lineHeight: 1.1 }}>{value}</div><div className="lbl">{sub}</div></div>
    <button className="ib2" style={{ width: 52, height: 52 }} aria-label={'More ' + label} onClick={onPlus}><Icon d={I.plus} size={22} /></button>
  </div>;
}
export function Sheet({ open, onClose, title, children }: any) {
  // Stays on screen for a moment after closing so it can slide away instead of vanishing.
  const [shown, setShown] = useState(open); const [closing, setClosing] = useState(false); const last = useRef<any>(children);
  if (open) last.current = children;
  useEffect(() => { if (open) { setShown(true); setClosing(false); return; } if (!shown) return; setClosing(true); const t = setTimeout(() => { setShown(false); setClosing(false); }, 260); return () => clearTimeout(t); }, [open]);
  useEffect(() => { if (!open) return; const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [open]);
  if (!open && !shown) return null;
  // Rendered into <body> so no scrolling area or the floating menu can sit on top of it (iOS stacks those differently).
  return createPortal(<div className={'scrim' + (closing ? ' closing' : '')} onClick={(e: any) => { if (e.target === e.currentTarget && open) onClose(); }} role="dialog" aria-modal="true" aria-label={title}>
    <div className="sheet"><div className="grab" />{title ? <div className="b" style={{ fontSize: 18, marginBottom: 12 }}>{title}</div> : null}{open ? children : last.current}</div>
  </div>, document.body);
}
/** A number that counts up (or down) to its new value: from 0 on first show, then from the old value. */
export function CountUp({ value, format = (v: number) => String(Math.round(v)), ms = 900 }: any) {
  const [shown, setShown] = useState(0); const from = useRef(0);
  useEffect(() => {
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const a = from.current, b = Number(value) || 0; if (reduce || a === b) { setShown(b); from.current = b; return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(2, -10 * k); setShown(a + (b - a) * (k >= 1 ? 1 : e)); if (k < 1) raf = requestAnimationFrame(step); else from.current = b; };
    raf = requestAnimationFrame(step); return () => { cancelAnimationFrame(raf); from.current = b; };
  }, [value]);
  return <>{format(shown)}</>;
}
/** Touch-and-hold (or hover with a mouse) to read a value; slide sideways to move between bars/points. */
export function useScrub(n: number) {
  const [sel, setSel] = useState<number | null>(null);
  const timer = useRef<any>(null);
  const pick = (e: any) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n))); setSel(i); };
  const clear = (ms = 0) => { clearTimeout(timer.current); if (ms) timer.current = setTimeout(() => setSel(null), ms); else setSel(null); };
  const handlers = {
    onPointerDown: (e: any) => { clearTimeout(timer.current); pick(e); try { localStorage.setItem('chichay:holdUsed', '1'); } catch (er) {} },
    onPointerMove: (e: any) => { if (e.pointerType === 'mouse' || e.buttons || e.pressure > 0) pick(e); },
    onPointerUp: (e: any) => { if (e.pointerType !== 'mouse') clear(2600); },
    onPointerLeave: (e: any) => { if (e.pointerType === 'mouse') clear(); },
    onPointerCancel: () => clear(),
  };
  return { sel, handlers, setSel };
}
export function ChartTip({ x, bottom, title, sub }: any) {
  const left = Math.max(14, Math.min(86, x));
  return <div className="ctip" role="status" style={{ left: left + '%', bottom }}><b>{title}</b>{sub ? <span>{sub}</span> : null}</div>;
}
/** Bar chart. Up to 31 bars: rounded bars with gaps. 32–62: thin bars. More (e.g. a year by day): a dense column
 *  chart drawn as SVG so every day stays visible, with a 7-day average line and month labels. */
export const DENSE = 62;
export function Bars({ data, target = 0, height = 110, color = 'var(--acc)', fmt = (v: number) => String(Math.round(v)), dimBelow = true, unit = '', tipColor = '', onPick = null, hi = null }: any) {
  const n = data.length, dense = n > DENSE;
  const max = Math.max(1, ...data.map((d: any) => d.v), target) * 1.12;
  const every = Math.ceil(n / 7);
  const { sel, handlers } = useScrub(n);
  // v0.10.2: tap a bar to choose it (onPick), and keep the chosen bar highlighted (hi)
  const tap = onPick ? { onClick: (e: any) => { const r = e.currentTarget.getBoundingClientRect(); onPick(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))); } } : {};
  const d = sel != null ? data[sel] : null;
  const gap = n <= 31 ? 3 : 1, rad = n <= 31 ? 5 : 2;
  let avgPath = '';
  if (dense) { const pts: string[] = []; for (let i = 0; i < n; i++) { const w = data.slice(Math.max(0, i - 6), i + 1).filter((x: any) => x.v); if (w.length >= 3) pts.push((pts.length ? 'L' : 'M') + (i + 0.5).toFixed(1) + ' ' + (height - (w.reduce((a: number, x: any) => a + x.v, 0) / w.length / max) * height).toFixed(1)); } avgPath = pts.join(' '); }
  return <div style={{ position: 'relative' }}>
    {dense ? <div className="bars dense scrub" style={{ height }} role="img" aria-label={'Bar chart of ' + n + ' days with a 7-day average line. Touch and hold to read values'} {...handlers}>
      {target ? <div className="tline" style={{ bottom: (target / max) * height }} /> : null}
      <svg width="100%" height={height} viewBox={`0 0 ${n} ${height}`} preserveAspectRatio="none" style={{ display: 'block' }} aria-hidden="true">
        {data.map((x: any, i: number) => x.v ? <rect key={i} x={i + 0.08} width={0.84} y={height - Math.max(2, (x.v / max) * height)} height={Math.max(2, (x.v / max) * height)} fill={sel === i && tipColor ? tipColor : color} opacity={sel != null ? (sel === i ? 1 : 0.35) : 0.55} /> : null)}
        {avgPath ? <path d={avgPath} fill="none" stroke={tipColor || color} strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" /> : null}
        {sel != null ? <rect x={sel} width={1} y={0} height={height} fill={tipColor || color} opacity={0.18} /> : null}
      </svg></div>
    : <div className="bars scrub" style={{ height, gap }} role="img" aria-label={onPick ? 'Bar chart. Tap a bar to show that day' : 'Bar chart. Touch and hold to read values'} {...handlers} {...tap}>
      {target ? <div className="tline" style={{ bottom: (target / max) * height }} /> : null}
      {data.map((x: any, i: number) => <div key={i} className={'b' + (sel === i ? ' on' : '')} title={x.title || fmt(x.v)} style={{ height: x.v ? Math.max(3, (x.v / max) * height) : 0, borderRadius: rad, background: sel === i && tipColor ? tipColor : color, opacity: sel != null ? (sel === i ? 1 : 0.35) : hi != null ? (hi === i ? 1 : 0.4) : dimBelow && target ? (x.v >= target ? 1 : 0.45) : 1, outline: hi === i ? '2px solid ' + (tipColor || color) : 'none', outlineOffset: 2 }} />)}
    </div>}
    {d ? <ChartTip x={((sel! + 0.5) / n) * 100} bottom={Math.min(height, (d.v / max) * height) + 28} title={d.v ? fmt(d.v) + (unit ? ' ' + unit : '') : 'No data'} sub={(d.title || d.l) + (target && d.v ? ' · ' + Math.round((d.v / target) * 100) + '% of target' : '')} /> : null}
    {dense ? <div className="dlbl">{data.map((x: any, i: number) => x.m ? <span key={i} className="lbl xs" style={{ left: ((i + 0.5) / n) * 100 + '%' }}>{x.m}</span> : null)}</div>
      : <div className="row" style={{ gap, marginTop: 6 }}>{data.map((x: any, i: number) => <div key={i} className="lbl xs" style={{ flex: 1, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'visible' }}>{i % every === 0 || i === n - 1 ? x.l : ''}</div>)}</div>}
    {dense ? <div className="lbl xs" style={{ marginTop: 2 }}>Each column is a day · line: 7-day average</div> : null}
  </div>;
}
/** Parses what the user typed: accepts "1,5" or "1.5", spaces and thousands separators like "2,150". */
export function parseNum(raw: any): number | null {
  if (raw == null) return null; let t = String(raw).trim().replace(/\s+/g, '');
  if (!t) return null;
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  else t = t.replace(',', '.');
  if (!/^-?\d*\.?\d*$/.test(t) || t === '.' || t === '-') return null;
  const n = Number(t); return isFinite(n) ? n : null;
}
/** Number input that never fights the keyboard: text field + decimal keypad, keeps what you type until you leave it. */
export function NumInput({ value, onChange, onCommit, id = '', placeholder = '', className = 'inp num', label = '', style = undefined, autoFocus = false }: any) {
  const [raw, setRaw] = useState<string | null>(null);
  const shown = raw != null ? raw : value == null || value === '' || isNaN(value) ? '' : String(value);
  return <input className={className} id={id || undefined} type="text" inputMode="decimal" autoComplete="off" enterKeyHint="done" aria-label={label || undefined} placeholder={placeholder} style={style} autoFocus={autoFocus} value={shown}
    onChange={(e: any) => { const t = e.target.value.replace(/[^0-9.,\-\s]/g, ''); setRaw(t); const n = parseNum(t); if (onChange && (n != null || t === '')) onChange(n); }}
    onBlur={() => { const n = parseNum(raw); setRaw(null); if (onCommit) onCommit(n); }}
    onFocus={(e: any) => { const el = e.target, v0 = el.value; try { el.setSelectionRange(0, v0.length); } catch (x) {} setTimeout(() => { if (el.value === v0) try { el.setSelectionRange(0, v0.length); } catch (x) {} }, 0); }}
    onKeyDown={(e: any) => { if (e.key === 'Enter') e.target.blur(); }} />;
}
export function NumField({ label, value, onChange, unit = '', step = 'any', min = undefined, max = undefined, placeholder = '', id = '' }: any) {
  return <label className="f">{label}<div className="row" style={{ gap: 8 }}><NumInput id={id} value={value} placeholder={placeholder} onChange={onChange} />{unit ? <span className="lbl" style={{ minWidth: 28 }}>{unit}</span> : null}</div></label>;
}
export function TextField({ label, value, onChange, placeholder = '', type = 'text', id = '', max = undefined }: any) {
  return <label className="f">{label}<input className="inp" id={id || undefined} type={type} max={max} placeholder={placeholder} value={value || ''} onChange={(e: any) => onChange(e.target.value)} /></label>;
}
export function SrcTag({ origin }: any) {
  const m: any = { usda: ['Imported · USDA', I.imp], off: ['Imported · Open Food Facts', I.imp], imported: ['Imported', I.imp], recipe: ['Recipe', I.pot], ai: ['AI estimate', I.spark], label: ['From pack label', I.label], quick: ['Quick add', I.bolt], synced: ['Synced', I.sync], calculated: ['Calculated', I.sigma] };
  const x = m[origin]; if (!x) return null;
  return <span className="tag" style={{ color: origin === 'ai' ? 'var(--amber)' : origin === 'recipe' ? 'var(--acc)' : undefined }}><Icon d={x[1]} size={11} />{x[0]}</span>;
}
export function Empty({ title, text = '', action = null }: any) { return <div className="card empty"><div className="sb" style={{ color: 'var(--ink)' }}>{title}</div>{text ? <div className="sm" style={{ marginTop: 6 }}>{text}</div> : null}{action ? <div style={{ marginTop: 14 }}>{action}</div> : null}</div>; }
export function Delta({ v, unit = '', lowGood = true, fmt = (x: number) => (Math.round(x * 10) / 10).toFixed(1) }: any) {
  if (v == null || isNaN(v)) return <span className="lbl">—</span>;
  const good = Math.abs(v) < 1e-9 ? null : lowGood ? v < 0 : v > 0;
  return <span className="pill" style={{ color: good == null ? 'var(--mut)' : good ? 'var(--acc)' : 'var(--amber)' }}><Icon d={v < 0 ? 'M12 7v10M7 12l5 5 5-5' : v > 0 ? 'M12 17V7M7 12l5-5 5 5' : 'M5 9h14M5 15h14'} size={13} />{fmt(Math.abs(v))}{unit ? ' ' + unit : ''}</span>;
}
export function useToast() {
  const [msg, setMsg] = useState<any>('');   // a string, or { msg, label, fn } for a toast with an action (v0.12: Undo)
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), msg.fn ? 6000 : 2600); return () => clearTimeout(t); }, [msg]);
  const el = !msg ? null : typeof msg === 'string' ? <div className="toast" role="status">{msg}</div>
    : <div className="toast tact" role="status">{msg.msg}<button onClick={() => { const f = msg.fn; setMsg(''); f(); }}>{msg.label}</button></div>;
  return [el, setMsg] as const;
}
/** v0.12 food icon: the food's chosen icon or one picked from the name. */
export function FoodIcon({ name, food = null, size = 38 }: any) {
  return <span className="ficon" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: foodIconSvg(guessIcon(name, food), size) }} />;
}
export { Fragment };
