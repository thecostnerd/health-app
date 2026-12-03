import { h, useState } from './react.js';
import { Icon, I, Sheet, Segs } from './ui.js';
import * as C from './calc.js';

/** Period model: a window kind plus how many windows back from today (offset). Arrows step the window. */
const LEN: Record<string, number> = { day: 1, week: 7, '2w': 14, month: 30, '3m': 91, '6m': 182, year: 365 };
const NAME: Record<string, string> = { day: 'Day', week: '7 days', '2w': '14 days', month: '30 days', '3m': '3 months', '6m': '6 months', year: 'Year', all: 'All time', custom: 'Custom' };
const LEGACY: Record<string, string> = { '1d': 'day', '7d': 'week', '14d': '2w', '30d': 'month', '90d': '3m', '6m': '6m', '1y': 'year', all: 'all', custom: 'custom' };
const toKind = (k: string) => LEGACY[k] || k;

export function windowFor(kind: string, offset: number, custom: { from: string; to: string }) {
  const t = C.today();
  if (kind === 'custom') return { from: custom.from, to: custom.to };
  if (kind === 'all') return { from: '2000-01-01', to: t };
  const n = LEN[kind] || 30, to = C.addDays(t, -offset * n);
  return { from: C.addDays(to, -(n - 1)), to };
}
function labelFor(kind: string, from: string, to: string) {
  const t = C.today();
  if (kind === 'all') return 'All time';
  if (from === to) return to === t ? 'Today' : to === C.addDays(t, -1) ? 'Yesterday' : C.fmtDay(to) + ', ' + C.fmtDate(to);
  const sameYear = from.slice(0, 4) === to.slice(0, 4) && to.slice(0, 4) === t.slice(0, 4);
  return C.fmtDate(from) + (sameYear ? '' : ' ' + from.slice(0, 4)) + ' – ' + C.fmtDate(to) + (sameYear ? '' : ' ' + to.slice(0, 4));
}

export function useRange(initial = '30d') {
  const [kind, setKind] = useState(toKind(initial));
  const [offset, setOffset] = useState(0);
  const [custom, setCustom] = useState({ from: C.addDays(C.today(), -29), to: C.today() });
  const [group, setGroup] = useState('auto');
  const { from, to } = windowFor(kind, offset, custom);
  const days: any = C.dateRange(from, to); days.group = group;
  return {
    kind, offset, group, custom, from, to, days, key: kind === 'day' ? '1d' : kind,
    label: labelFor(kind, from, to), kindLabel: NAME[kind] || kind,
    canStep: kind !== 'all' && kind !== 'custom',
    prev: () => setOffset(offset + 1), next: () => setOffset(Math.max(0, offset - 1)),
    apply: (k: string, c: any, g: string) => { setKind(k); setOffset(0); if (c) setCustom(c); if (g) setGroup(g); },
    setKey: (k: string) => { setKind(toKind(k)); setOffset(0); }, setCustom,
  };
}

/** Period bar: ‹ [kind · dates ▾] › — tapping the middle opens the period picker. Replaces the old range chips. */
export function RangeBar({ r, options = ['7d', '30d', '90d', '1y'], grouping = true }: any) {
  const [open, setOpen] = useState(false);
  const [k, setK] = useState(r.kind), [f, setF] = useState(r.custom.from), [t, setT] = useState(r.custom.to), [g, setG] = useState(r.group);
  const kinds: string[] = options.map(toKind).filter((x: string) => x !== 'custom');
  const openSheet = () => { setK(r.kind); setF(r.custom.from); setT(r.custom.to); setG(r.group); setOpen(true); };
  const multi = k !== 'day';
  return <div>
    <div className="per">
      <button className="pa" aria-label="Previous period" disabled={!r.canStep} onClick={r.prev}><Icon d={I.left} size={18} /></button>
      <button className="pm" aria-label={'Period: ' + r.kindLabel + ', ' + r.label + '. Change period'} onClick={openSheet}><span className="pk">{r.kindLabel}</span><b>{r.label}</b><Icon d={I.chevD} size={16} /></button>
      <button className="pa" aria-label="Next period" disabled={!r.canStep || r.offset === 0} onClick={r.next}><Icon d={I.right} size={18} /></button>
    </div>
    <Sheet open={open} onClose={() => setOpen(false)} title="Choose period">
      <div className="pgrid">{kinds.map((x) => { const w = windowFor(x, 0, r.custom); return <button key={x} className={'pc' + (k === x ? ' on' : '')} aria-pressed={k === x} onClick={() => setK(x)}><b>{NAME[x]}</b><span>{labelFor(x, w.from, w.to)}</span></button>; })}</div>
      <div className="cust" style={{ flexDirection: 'column', alignItems: 'stretch', borderColor: k === 'custom' ? 'var(--acc)' : undefined }}>
        <button className="row between" style={{ border: 0, background: 'none', padding: 0, color: 'var(--ink)', font: 'inherit', cursor: 'pointer', textAlign: 'left' }} onClick={() => setK('custom')} aria-pressed={k === 'custom'}>
          <span className="row" style={{ gap: 10 }}><span className="bi" style={{ background: 'var(--accSoft)', color: 'var(--acc)' }}><Icon d={I.cal} size={16} /></span><span><b style={{ fontSize: 14 }}>Custom range</b><div className="rcs">Pick a start and end date</div></span></span>
          <Icon d={k === 'custom' ? I.check : I.right} size={18} style={{ color: k === 'custom' ? 'var(--acc)' : 'var(--mut)' }} />
        </button>
        {k === 'custom' ? <div className="col gap8" style={{ marginTop: 10 }}>
          <div className="grid2"><label className="f">From<input className="inp" type="date" value={f} max={t} onChange={(e: any) => setF(e.target.value)} /></label><label className="f">To<input className="inp" type="date" value={t} max={C.today()} onChange={(e: any) => setT(e.target.value)} /></label></div>
          <div className="chips">{[['This month', C.today().slice(0, 8) + '01', C.today()], ['Last month', lastMonth()[0], lastMonth()[1]], ['This year', C.today().slice(0, 5) + '01-01', C.today()]].map(([l, a, b]) => <button key={l} className="chip s" onClick={() => { setF(a); setT(b); }}>{l}</button>)}</div>
        </div> : null}
      </div>
      {grouping && multi ? <div className="cust"><span className="row" style={{ gap: 10 }}><span className="bi" style={{ background: 'var(--soft)', color: 'var(--mut)' }}><Icon d={I.chart} size={16} /></span><span><b style={{ fontSize: 14 }}>Group by</b><div className="rcs">Chart bars per day, week or month</div></span></span>
        <div style={{ width: 150 }}><Segs small label="Group by" items={[['auto', 'Auto'], ['day', 'D'], ['week', 'W'], ['month', 'M']]} value={g} onPick={setG} /></div></div> : null}
      <button className="btn" style={{ marginTop: 14 }} disabled={k === 'custom' && (!f || !t || f > t)} onClick={() => { r.apply(k, k === 'custom' ? { from: f, to: t } : null, g); setOpen(false); }}>Apply</button>
    </Sheet>
  </div>;
}
function lastMonth() { const t = C.today(); const first = t.slice(0, 8) + '01'; const end = C.addDays(first, -1); return [end.slice(0, 8) + '01', end]; }

/** Group daily values into days, weeks or months. `days.group` (from useRange) can force the grouping. */
export function bucket(days: string[], valueOf: (d: string) => number | null, group = (days as any).group || 'auto') {
  const n = days.length;
  const mode = group !== 'auto' ? group : n <= 31 ? 'day' : n <= 120 ? 'week' : 'month';
  const avg = (sl: (number | null)[]) => { const v = sl.filter((x) => x != null) as number[]; return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
  if (mode === 'day') return days.map((d, i) => ({ v: valueOf(d) || 0, l: n > 14 ? String(Number(d.slice(8))) : C.fmtDay(d).slice(0, 2), title: C.fmtDay(d) + ' ' + C.fmtDate(d), m: d.slice(8) === '01' || i === 0 ? C.monthName(d) : '' }));
  if (mode === 'week') { const out: any[] = []; for (let i = 0; i < n; i += 7) out.push({ v: avg(days.slice(i, i + 7).map(valueOf)), l: C.fmtDate(days[i]), title: 'Week of ' + C.fmtDate(days[i]) }); return out; }
  const months: Record<string, (number | null)[]> = {}; days.forEach((d) => { const m = d.slice(0, 7); (months[m] = months[m] || []).push(valueOf(d)); });
  return Object.keys(months).map((m) => ({ v: avg(months[m]), l: C.monthName(m + '-01'), title: m }));
}
