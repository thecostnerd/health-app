// v0.12 multi-select pieces shared by the Food log, Meal plan and Foods page:
// select header, action bar, multi-day picker, copy / move sheets, long-press, delete with Undo.
import { h, Fragment, useState, useRef, createPortal } from '../react.js';
import { useApp } from '../store.js';
import { Icon, I, Sheet, MEALS, Switch } from '../ui.js';
import * as db from '../db.js';
import * as C from '../calc.js';

/** Header that replaces the page title while selecting (fixed over the app header). */
export function SelHead({ n, noun = 'selected', onAll, allOn = false, onCancel }: any) {
  return createPortal(<div className="selhead" role="toolbar" aria-label="Selection">
    <button className="selb" onClick={onCancel}>Cancel</button>
    <b aria-live="polite">{n} {noun}</b>
    {onAll ? <button className="selb" onClick={onAll}>{allOn ? 'None' : 'Select all'}</button> : <span style={{ width: 64 }} />}
  </div>, document.body);
}
/** Action bar that covers the tab bar while selecting. items: [icon, label, onClick, danger?, disabled?] */
export function ActBar({ items }: { items: [string, string, () => void, boolean?, boolean?][] }) {
  return createPortal(<div className="actbar" role="toolbar" aria-label="Actions for selected items">{items.map(([ic, l, fn, red, off]) =>
    <button key={l} className={red ? 'red' : ''} disabled={!!off} onClick={fn}><Icon d={ic} size={20} />{l}</button>)}</div>, document.body);
}
/** Round tick used on selectable rows. */
export const Tick = ({ on }: { on: boolean }) => <span className={'tick' + (on ? ' on' : '')} aria-hidden="true" />;

/** Long press (450 ms) to start selecting; a normal tap still works. */
export function useLongPress(onLong: () => void) {
  const t = useRef<any>(null), fired = useRef(false);
  return {
    onPointerDown: () => { fired.current = false; clearTimeout(t.current); t.current = setTimeout(() => { fired.current = true; if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {} onLong(); }, 450); },
    onPointerUp: () => clearTimeout(t.current), onPointerLeave: () => clearTimeout(t.current), onPointerCancel: () => clearTimeout(t.current),
    onContextMenu: (e: any) => e.preventDefault(),
    wasLong: () => fired.current,
  };
}

const DN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
export const monday = (d: string) => { const [y, m, dd] = d.split('-').map(Number), w = (new Date(y, m - 1, dd).getDay() + 6) % 7; return C.addDays(d, -w); };
/** Pick one or several days, a week at a time (‹ ›). Presets for several: Every day, Weekdays, Weekends. */
export function DayPicker({ value, onChange, anchor, multi = true, presets = false, min = '', max = '' }: any) {
  const [wk, setWk] = useState(monday(anchor || C.today()));
  const days = C.dateRange(wk, C.addDays(wk, 6)), off = (d: string) => (min && d < min) || (max && d > max);
  const tog = (d: string) => { if (off(d)) return; if (!multi) return onChange([d]); onChange(value.includes(d) ? value.filter((x: string) => x !== d) : value.concat([d]).sort()); };
  const pick = (idx: number[]) => onChange(Array.from(new Set(value.filter((d: string) => !days.includes(d)).concat(idx.map((i) => days[i]).filter((d) => !off(d))))).sort());
  return <div className="dpk2">
    <div className="row between"><button className="ib2" aria-label="Previous week" onClick={() => setWk(C.addDays(wk, -7))}><Icon d={I.left} size={18} /></button>
      <span className="sb sm">{C.fmtDate(wk)} – {C.fmtDate(C.addDays(wk, 6))}</span>
      <button className="ib2" aria-label="Next week" onClick={() => setWk(C.addDays(wk, 7))}><Icon d={I.right} size={18} /></button></div>
    <div className="dpkd">{days.map((d, i) => <button key={d} className={(value.includes(d) ? 'on' : '') + (d === C.today() ? ' td' : '')} disabled={!!off(d)} aria-pressed={value.includes(d)} aria-label={C.fmtDay(d) + ' ' + C.fmtDate(d)} onClick={() => tog(d)}>{DN[i]}<b>{d.slice(8).replace(/^0/, '')}</b></button>)}</div>
    {multi && presets ? <div className="chipsrow">{([['Every day', [0, 1, 2, 3, 4, 5, 6]], ['Weekdays', [0, 1, 2, 3, 4]], ['Weekends', [5, 6]]] as [string, number[]][]).map(([l, idx]) => <button key={l} onClick={() => pick(idx)}>{l}</button>)}{value.length ? <button onClick={() => onChange([])}>Clear</button> : null}</div> : null}
  </div>;
}
export function MealChips({ value, onChange, keep = false }: any) {
  const opts = (keep ? ['keep'] : []).concat(MEALS.filter((m) => m !== 'Other'));
  return <div className="chipsrow">{opts.map((m) => <button key={m} className={value === m ? 'on' : ''} aria-pressed={value === m} onClick={() => onChange(m)}>{m === 'keep' ? 'Keep their meals' : m}</button>)}</div>;
}

const NUT = (r: any) => ({ food_id: r.food_id || '', name: r.name, qty: r.qty, unit: r.unit, grams: r.grams, kcal: r.kcal, p: r.p, c: r.c, f: r.f, fib: r.fib });
/** Copies rows (from the food log or the plan) to one or more days, into the log or the plan. */
export async function copyRows(app: any, rows: any[], days: string[], meal: string, toPlan: boolean) {
  const now = new Date().toISOString(), out: any[] = [];
  for (const d of days) for (const r of rows) {
    const m = meal === 'keep' ? r.meal : meal;
    out.push(toPlan ? { ...NUT(r), date: d, meal: m, status: 'planned' } : { ...NUT(r), date: d, meal: m, origin: r.origin || 'manual', logged_at: now, plan_id: '' });
  }
  await db.saveMany(toPlan ? 'meal_plan' : 'diary', app.profileId, out);
  return out.length;
}
/** Soft-deletes rows and offers Undo. */
export async function removeWithUndo(app: any, table: db.Table, rows: any[], what: string) {
  await db.saveMany(table, app.profileId, rows.map((r) => ({ ...r, deleted: true })));
  app.toastAction(what + ' deleted', 'Undo', () => db.saveMany(table, app.profileId, rows.map((r) => ({ ...r, deleted: false }))));
}

/** Copy sheet: several days, keep meals or pick one, into the log or the plan. */
export function CopySheet({ open, rows, anchor, plan0 = false, allowPlanToggle = true, onClose, onDone }: any) {
  const app = useApp(); const [days, setDays] = useState<string[]>([]); const [meal, setMeal] = useState('keep'); const [toPlan, setToPlan] = useState<boolean | null>(null);
  const tp = toPlan == null ? plan0 : toPlan;
  const close = () => { setDays([]); setMeal('keep'); setToPlan(null); onClose(); };
  const names = (rows || []).slice(0, 3).map((r: any) => r.name).join(', ') + ((rows || []).length > 3 ? ' and ' + ((rows || []).length - 3) + ' more' : '');
  return <Sheet open={open} onClose={close} title={(tp ? 'Plan ' : 'Copy ') + (rows || []).length + ' item' + ((rows || []).length === 1 ? '' : 's')}>
    <div className="col gap12">
      <div className="lbl sm">{names}</div>
      <div className="sb sm">To which days?</div>
      <DayPicker value={days} onChange={setDays} anchor={anchor} presets />
      <div className="sb sm">Into which meal?</div>
      <MealChips value={meal} onChange={setMeal} keep />
      {allowPlanToggle ? <div className="row between" style={{ gap: 10 }}><div><div className="sb sm">Plan it, don’t log it</div><div className="lbl xs">Goes into the Meal plan to tick off later</div></div><Switch on={tp} label="Plan it, don't log it" onToggle={() => setToPlan(!tp)} /></div> : null}
      <button className="btn" disabled={!days.length} onClick={async () => { const n = await copyRows(app, rows, days, meal, tp); app.toast((tp ? 'Planned ' : 'Copied ') + n + ' item' + (n === 1 ? '' : 's') + ' to ' + days.length + ' day' + (days.length === 1 ? '' : 's')); close(); onDone && onDone(); }}>
        {(tp ? 'Plan for ' : 'Copy to ') + (days.length || '…') + ' day' + (days.length === 1 ? '' : 's')}</button>
    </div></Sheet>;
}
/** Move sheet: one day and a meal (keep the meal if not changed). */
export function MoveSheet({ open, rows, table, anchor, onClose, onDone }: any) {
  const app = useApp(); const [days, setDays] = useState<string[]>([]); const [meal, setMeal] = useState('keep');
  const close = () => { setDays([]); setMeal('keep'); onClose(); };
  return <Sheet open={open} onClose={close} title={'Move ' + (rows || []).length + ' item' + ((rows || []).length === 1 ? '' : 's')}>
    <div className="col gap12">
      <div className="sb sm">To which day?</div>
      <DayPicker value={days.length ? days : [anchor]} onChange={setDays} anchor={anchor} multi={false} />
      <div className="sb sm">Into which meal?</div>
      <MealChips value={meal} onChange={setMeal} keep />
      <button className="btn" onClick={async () => { const d = days[0] || anchor; await db.saveMany(table, app.profileId, rows.map((r: any) => ({ ...r, date: d, meal: meal === 'keep' ? r.meal : meal }))); app.toast('Moved ' + rows.length + ' item' + (rows.length === 1 ? '' : 's')); close(); onDone && onDone(); }}>Move</button>
    </div></Sheet>;
}
