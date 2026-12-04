import { h, Fragment, useState, useEffect } from '../react.js';
import { SelHead, ActBar, Tick, useLongPress, CopySheet, MoveSheet, removeWithUndo, DayPicker, monday } from './multi.js';
import * as db from '../db.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, Sheet, MEALS, MEAL_IC, MEAL_COL, Chips, FoodIcon } from '../ui.js';
import { DateBar } from './home.js';
import * as C from '../calc.js';

/** Log tab switch: Food log ↔ Meal plan. */
export function LogSwitch({ on }: any) {
  const app = useApp();
  return <div className="lsw l3" role="tablist" aria-label="Food log, meal plan or foods">{[['diary', 'Food log', I.book], ['plan', 'Meal plan', I.cal], ['foods', 'Foods', I.bowl]].map(([k, l, ic]) => <button key={k} role="tab" aria-selected={on === k} className={on === k ? 'on' : ''} onClick={() => on !== k && app.nav(k)}><Icon d={ic} size={16} />{l}</button>)}</div>;
}

/** Plan summary for a day: planned items, what was eaten from them, and diary items outside the plan. */
export const qty = (q: any, unit: string) => C.fmtX(q) + ' ' + (unit === 'piece' || unit === 'cup' || unit === 'bowl' ? unit + (Number(q) === 1 ? '' : unit === 'piece' ? 's' : 's') : unit);
export function planDay(plan: any[] | null, diary: any[] | null, date: string) {
  const items = (plan || []).filter((x) => x.date === date && !x.deleted);
  const day = (diary || []).filter((x) => x.date === date && !x.deleted);
  const ate = (x: any) => day.find((d) => d.plan_id === x.id) || null;
  const extras = day.filter((d) => !d.plan_id || !items.some((x) => x.id === d.plan_id));
  const planned = items.reduce((a, x) => a + Number(x.kcal || 0), 0);
  const fromPlan = items.reduce((a, x) => { const d = ate(x); return a + (d ? Number(d.kcal || 0) : 0); }, 0);
  const extra = extras.reduce((a, d) => a + Number(d.kcal || 0), 0);
  const done = items.filter((x) => ate(x)).length, skipped = items.filter((x) => x.status === 'skipped').length;
  return { items, ate, extras, planned, fromPlan, extra, done, skipped, open: items.length - done - skipped };
}

/** Logs a planned item as eaten (optionally a different amount) and marks it eaten in the plan. */
export async function eatPlanned(app: any, x: any, grams?: number) {
  const k = grams ? grams / Number(x.grams) : 1;
  await app.save('diary', { date: x.date, meal: x.meal, name: x.name, food_id: x.food_id, qty: grams ? unitQty(x, grams) : x.qty, unit: x.unit, grams: grams || x.grams, kcal: x.kcal * k, p: x.p * k, c: x.c * k, f: x.f * k, fib: x.fib == null || x.fib === '' ? null : x.fib * k, origin: 'plan', plan_id: x.id, logged_at: new Date().toISOString() });
  await app.save('meal_plan', { ...x, status: 'eaten' });
}
const sumP = (xs: any[]) => xs.reduce((a, x) => ({ kcal: a.kcal + Number(x.kcal || 0), p: a.p + Number(x.p || 0), c: a.c + Number(x.c || 0), f: a.f + Number(x.f || 0), fib: a.fib + Number(x.fib || 0) }), { kcal: 0, p: 0, c: 0, f: 0, fib: 0 });
/** v0.12: protein / carbs / fat / fiber planned vs target, as four small bars. */
export function MacroLine({ t, tg, compact = false }: any) {
  return <div className={'pmacro' + (compact ? ' cmp' : '')}>{([['P', 'p', 'var(--pro)'], ['C', 'c', 'var(--carb)'], ['F', 'f', 'var(--fat)'], ['Fib', 'fib', 'var(--fib)']] as [string, string, string][]).map(([l, k, col]) =>
    <div key={k}><div className="pml"><b style={{ color: col }}>{l}</b><span className="num">{C.fmt0(t[k])}{tg ? '/' + C.fmt0(tg[k]) : ' g'}</span></div>{tg ? <div className="pmb"><i style={{ width: Math.min(100, (t[k] / Math.max(1, tg[k])) * 100) + '%', background: col }} /></div> : null}</div>)}</div>;
}

/** Meal plan (simplified): tick what you ate; tap an item for other choices; unplanned food is listed once at the bottom. */
export function Plan() {
  const app = useApp(), u = app.units, pid = app.profileId;
  const plan = useRows('meal_plan', pid), diary = useRows('diary', pid), targets = useRows('targets', pid), foods = useRows('foods', pid);
  const [add, setAdd] = useState(''); const [opt, setOpt] = useState<any>(null);
  // v0.12: Day | Week, multi-select (items in Day view, days in Week view)
  const [view, setView0] = useState<string>(() => { try { return sessionStorage.getItem('planView') || 'day'; } catch (e) { return 'day'; } });
  const setView = (v: string) => { setView0(v); setSel(null); try { sessionStorage.setItem('planView', v); } catch (e) {} };
  const [sel, setSel] = useState<string[] | null>(null); const [sheet, setSheet] = useState('');
  useEffect(() => { app.setHead(sel ? null : <button className="hdl" onClick={() => setSel([])}>Select</button>); }, [sel == null]);
  const lp = useLongPress(() => {});
  // v0.10.3: the plan has its own date so future days can be planned (up to 60 days ahead) without moving the food log
  const [pd, setPd] = useState(app.date > C.today() ? C.today() : app.date), future = pd > C.today();
  if (!plan || !diary || !targets) return null;
  const tg = targetsOn(targets, pd), P = planDay(plan, diary, pd), en = (v: number) => C.fmtE(v, u), PT = sumP(P.items);
  const fById: Record<string, any> = {}; (foods || []).forEach((f) => (fById[f.id] = f));
  if (view === 'week') return <PlanWeek plan={plan} diary={diary} targets={targets} foods={foods || []} anchor={pd} sel={sel} setSel={setSel} onOpenDay={(d: string) => { setPd(d); setView('day'); }} setView={setView} />;
  const picked = sel ? P.items.filter((x) => sel.includes(x.id)) : [];
  const tog = (id: string) => setSel((s0) => (s0 || []).includes(id) ? (s0 || []).filter((x) => x !== id) : (s0 || []).concat([id]));
  const eat = async (x: any, grams?: number) => { await eatPlanned(app, x, grams); app.toast('Logged ' + x.name); };
  const eaten = P.fromPlan + P.extra;
  const copyYesterday = async () => {
    const prev = (plan || []).filter((x) => x.date === C.addDays(pd, -1) && !x.deleted);
    if (!prev.length) { app.toast('Nothing was planned the day before'); return; }
    const have = new Set(P.items.map((x) => x.meal + '|' + (x.food_id || x.name)));
    const add = prev.filter((x) => !have.has(x.meal + '|' + (x.food_id || x.name)));
    for (const x of add) { const { id, updated_at, server_at, profile_id, ...rest } = x; await app.save('meal_plan', { ...rest, date: pd, status: 'planned' }); }
    app.toast(add.length ? 'Copied ' + add.length + ' item' + (add.length === 1 ? '' : 's') + ' from the day before' : 'Those items are already planned');
  };
  return <div className="col gap12">
    <LogSwitch on="plan" />
    <ViewSeg view={view} setView={setView} />
    <DateBar value={pd} onPick={setPd} future={60} />
    {future ? <div className="plfut"><Icon d={I.cal} size={15} />Planning ahead for {C.fmtDay(pd)}, {C.fmtDate(pd)}. Tick items off on the day.</div> : null}
    {P.items.length ? <div className="card col gap8 plsum2">
      <div className="row between"><div><span className="num" style={{ fontSize: 22, fontWeight: 800 }}>{P.done} of {P.items.length}</span> <span className="lbl">eaten</span></div><span className="lbl sm num">{en(eaten)} {u.en} eaten so far</span></div>
      <div className="plbar2"><i style={{ width: Math.min(100, (P.done / Math.max(1, P.items.length)) * 100) + '%' }} /></div>
      <div className="row between"><span className="lbl xs">Planned for the day</span><span className="lbl xs num">{en(PT.kcal)} / {en(tg.kcal)} {u.en}</span></div>
      <MacroLine t={PT} tg={tg} />
      {P.planned > tg.kcal ? <div className="lbl xs" style={{ color: 'var(--amber)' }}>Plan is {en(P.planned - tg.kcal)} {u.en} over your budget</div> : null}
    </div> : <div className="card empty"><div className="sb" style={{ color: 'var(--ink)' }}>Nothing planned for this day</div><div className="sm" style={{ marginTop: 6 }}>Tap + on a meal to plan it from your food library.</div></div>}
    {MEALS.filter((m) => m !== 'Other').map((m) => { const its = P.items.filter((x) => x.meal === m);
      return <div key={m} className="pmeal">
        <div className="pmh"><span className="pmi" style={{ color: MEAL_COL[m], background: MEAL_COL[m] + '1F' }}><Icon d={MEAL_IC[m]} size={16} /></span><div className="f1"><b>{m}</b>{its.length ? (() => { const t = sumP(its); return <div className="lbl xs num">P {C.fmt0(t.p)} · C {C.fmt0(t.c)} · F {C.fmt0(t.f)} · Fib {C.fmt0(t.fib)}</div>; })() : null}</div>{its.length ? <span className="lbl sm num">{en(its.reduce((a, x) => a + Number(x.kcal), 0))} {u.en}</span> : null}
          <button className="pmadd" aria-label={'Plan food for ' + m} onClick={() => setAdd(m)}><Icon d={I.plus} size={16} /></button></div>
        {its.length ? its.map((x) => { const d = P.ate(x), sk = x.status === 'skipped', diff = d && Math.abs(Number(d.grams) - Number(x.grams)) > 1, on = !!sel && sel.includes(x.id);
          if (sel) return <button key={x.id} className={'prow psel' + (on ? ' selon' : '')} aria-pressed={on} onClick={() => tog(x.id)}><Tick on={on} /><FoodIcon name={x.name} food={fById[x.food_id]} size={32} /><span className="pbody"><span className="pn">{x.name}</span><span className="pq">{qty(x.qty, x.unit)} · P {C.fmt0(x.p)} C {C.fmt0(x.c)} F {C.fmt0(x.f)}</span></span><span className="pkc num">{en(x.kcal)}</span></button>;
          return <div key={x.id} className={'prow' + (d ? ' ok' : '') + (sk ? ' sk' : '')} onPointerDown={lp.onPointerDown} onPointerUp={lp.onPointerUp} onPointerLeave={lp.onPointerLeave} onPointerCancel={lp.onPointerCancel} onClickCapture={(e: any) => { if (lp.wasLong()) { e.stopPropagation(); setSel([x.id]); } }}>
            {future ? <span className="pchk fut" aria-hidden="true" /> : <button className="pchk" aria-label={d ? x.name + ' eaten' : 'I ate ' + x.name} aria-pressed={!!d} onClick={() => (!d && !sk ? eat(x) : setOpt(x))}>{d ? <Icon d={I.check} size={16} /> : sk ? <Icon d={I.minus} size={14} /> : null}</button>}
            <FoodIcon name={x.name} food={fById[x.food_id]} size={32} /><button className="pbody" onClick={() => setOpt(x)}><span className="pn">{x.name}</span><span className="pq">{d && diff ? 'ate ' + qty(d.qty, d.unit) : qty(x.qty, x.unit)}{sk ? ' · skipped' : ''} · P {C.fmt0(x.p)} C {C.fmt0(x.c)} F {C.fmt0(x.f)}</span></button>
            <span className="pkc num">{en(d ? d.kcal : x.kcal)}</span>
            {d || future ? <span className="pskip0" /> : <button className={'pskip' + (sk ? ' undo' : '')} aria-label={sk ? 'Undo skip ' + x.name : 'Skip ' + x.name} onClick={() => app.save('meal_plan', { ...x, status: sk ? 'planned' : 'skipped' })}>{sk ? 'Undo' : 'Skip'}</button>}</div>; }) : <div className="pnone">Nothing planned</div>}
      </div>; })}
    <div className="pmeal pextra">
      <div className="pmh"><span className="pmi" style={{ color: '#B45309', background: '#FEF3C7' }}><Icon d={I.plus} size={16} /></span><b className="f1">Also eaten</b><span className="lbl sm">not in the plan</span>{P.extra ? <span className="lbl sm num" style={{ marginLeft: 8 }}>{en(P.extra)} {u.en}</span> : null}</div>
      {P.extras.length ? P.extras.map((d) => <div key={d.id} className="prow"><span className="pdot" /><span className="pbody"><span className="pn">{d.name}</span><span className="pq">{d.meal} · {qty(d.qty, d.unit)}</span></span><span className="pkc num">{en(d.kcal)}</span><span className="pskip0" /></div>) : <div className="pnone">Nothing else so far</div>}
      <button className="plink" onClick={() => app.openLog()}><Icon d={I.plus} size={14} />Log something else</button>
    </div>
    <div className="col" style={{ alignItems: 'center', gap: 4 }}><span className="lbl sm">Tick what you ate · Skip what you didn’t · tap an item for more</span><button className="link sm" onClick={copyYesterday}>Copy the day before’s plan</button></div>
    <PlanAdd meal={add} date={pd} foods={foods || []} onClose={() => setAdd('')} />
    {sel ? <><SelHead n={picked.length} onAll={() => setSel(picked.length === P.items.length ? [] : P.items.map((x) => x.id))} allOn={!!P.items.length && picked.length === P.items.length} onCancel={() => setSel(null)} />
      <ActBar items={[[I.check, 'Mark eaten', async () => { if (future) { app.toast('You can tick these off on the day'); return; } const todo = picked.filter((x) => !P.ate(x)); for (const x of todo) await eatPlanned(app, x); app.toast('Logged ' + todo.length + ' item' + (todo.length === 1 ? '' : 's')); setSel(null); }, false, !picked.length || future],
        [I.copy, 'Copy', () => setSheet('copy'), false, !picked.length], [I.move, 'Move', () => setSheet('move'), false, !picked.length],
        [I.trash, 'Delete', async () => { await removeWithUndo(app, 'meal_plan', picked, picked.length + ' planned item' + (picked.length === 1 ? '' : 's')); setSel(null); }, true, !picked.length]]} /></> : null}
    <CopySheet open={sheet === 'copy'} rows={picked} anchor={pd} plan0 onClose={() => setSheet('')} onDone={() => setSel(null)} />
    <MoveSheet open={sheet === 'move'} rows={picked} table="meal_plan" anchor={pd} onClose={() => setSheet('')} onDone={() => setSel(null)} />
    <ItemSheet x={opt} P={P} future={future} onClose={() => setOpt(null)} eat={eat} />
  </div>;
}


/** Amount control: type an exact amount or use − / +; switch between grams and the food's own unit (piece, cup…). */
export function AmountEdit({ grams, perUnit, unit, onChange, label = '' }: any) {
  const own = unit && unit !== 'g' && unit !== 'ml' && perUnit > 0, base = unit === 'ml' ? 'ml' : 'g';
  const [mode, setMode] = useState(own ? 'u' : 'g');
  const shown = mode === 'u' ? Math.round((grams / perUnit) * 100) / 100 : Math.round(grams);
  const step = mode === 'u' ? 0.5 : grams >= 200 ? 25 : 10;
  const set = (v: number) => { if (!isFinite(v) || v <= 0) return; onChange(mode === 'u' ? v * perUnit : v); };
  return <div className="amted">
    {label ? <div className="sb" style={{ fontSize: 14 }}>{label}</div> : null}
    <div className="row" style={{ gap: 8 }}>
      <button className="amb" aria-label="Less" onClick={() => set(Math.max(step, shown - step))}><Icon d={I.minus} size={18} /></button>
      <input className="amin num" inputMode="decimal" value={String(shown)} aria-label={'Amount in ' + (mode === 'u' ? unit : base)} onChange={(e: any) => set(Number(String(e.target.value).replace(',', '.')))} />
      <button className="amb" aria-label="More" onClick={() => set(shown + step)}><Icon d={I.plus} size={18} /></button>
      {own ? <div className="amu">{[['g', base], ['u', unit + 's']].map(([k, l]) => <button key={k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{l}</button>)}</div> : <span className="lbl">{base}</span>}
    </div>
    {mode === 'u' ? <div className="lbl xs">= {Math.round(grams)} {base}</div> : null}
  </div>;
}
const scaleTo = (x: any, grams: number) => { const k = grams / Number(x.grams || 1); const r = (v: any) => (v == null || v === '' ? null : Number(v) * k); return { grams, kcal: r(x.kcal), p: r(x.p), c: r(x.c), f: r(x.f), fib: r(x.fib) }; };
const unitQty = (x: any, grams: number) => (x.unit === 'g' || x.unit === 'ml' ? grams : Math.round((grams / (Number(x.grams) / Number(x.qty || 1))) * 100) / 100);

/** Tap a planned item: ate it, ate a different amount, skip, or remove. */
function ItemSheet({ x, P, future = false, onClose, eat }: any) {
  const app = useApp(), u = app.units; const [pg, setPg] = useState<number | null>(null); const [ag, setAg] = useState<number | null>(null);
  if (!x) return null;
  const d = P.ate(x), sk = x.status === 'skipped', per = Number(x.grams) / Number(x.qty || 1);
  const planG = pg ?? Number(x.grams), ateG = ag ?? (d ? Number(d.grams) : Number(x.grams));
  const close = () => { setPg(null); setAg(null); onClose(); };
  return <Sheet open={!!x} onClose={close} title={x.name}>
    <div className="col gap12">
      <div className="card col gap8" style={{ padding: 12 }}>
        <AmountEdit label="Planned amount" grams={planG} perUnit={per} unit={x.unit} onChange={setPg} />
        <button className="btn2" disabled={Math.abs(planG - Number(x.grams)) < 0.5} onClick={async () => { await app.save('meal_plan', { ...x, ...scaleTo(x, planG), qty: unitQty(x, planG) }); app.toast('Plan updated: ' + C.fmt0(planG) + ' g'); close(); }}>Save plan · {C.fmtE(scaleTo(x, planG).kcal || 0, u)} {u.en}</button>
      </div>
      {future ? null : !d ? <button className="btn" onClick={async () => { await eat(x); close(); }}><Icon d={I.check} size={18} />I ate it as planned</button> : <div className="pdone"><Icon d={I.check} size={16} />Logged {qty(d.qty, d.unit)} · {C.fmtE(d.kcal, u)} {u.en}</div>}
      {future ? null : <div className="card col gap8" style={{ padding: 12 }}>
        <AmountEdit label={d ? 'Change how much I ate' : 'I ate a different amount'} grams={ateG} perUnit={per} unit={x.unit} onChange={setAg} />
        <button className="btn2" onClick={async () => { const n = scaleTo(x, ateG); if (d) { await app.save('diary', { ...d, ...n, qty: unitQty(x, ateG) }); app.toast('Updated ' + x.name); } else await eat(x, ateG); close(); }}>Log {C.fmt0(ateG)} g · {C.fmtE(scaleTo(x, ateG).kcal || 0, u)} {u.en}</button>
      </div>}
      {d ? <button className="btn2" onClick={async () => { await app.remove('diary', d); await app.save('meal_plan', { ...x, status: 'planned' }); app.toast('Removed from your food log'); close(); }}>I didn’t eat it after all</button> : null}
      <div className="row" style={{ gap: 8 }}>{!d && !future ? <button className="btn2 f1" onClick={async () => { await app.save('meal_plan', { ...x, status: sk ? 'planned' : 'skipped' }); close(); }}>{sk ? 'Undo skip' : 'I skipped it'}</button> : null}<button className="btn2 f1" style={{ color: 'var(--red)' }} onClick={async () => { await app.remove('meal_plan', x); close(); }}>Remove from plan</button></div>
    </div></Sheet>;
}

/** Add to plan: pick from the shared food library (favourites and recent first). */
function PlanAdd({ meal, date, foods, onClose }: any) {
  const app = useApp(), u = app.units; const [m, setM] = useState(''); const [q, setQ] = useState(''); const [sel, setSel] = useState(''); const [g, setG] = useState(0);
  const [days, setDays] = useState<string[]>([]); const ds = days.length ? days : [date];   // v0.12: plan for several days at once
  const cur = m || meal || 'Breakfast';
  const list = foods.filter((f: any) => !f.deleted && (!q || String(f.name).toLowerCase().includes(q.toLowerCase()))).sort((a: any, b: any) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || String(a.name).localeCompare(String(b.name))).slice(0, 8);
  const def = (f: any) => Number(f.piece_g || f.serving_g || f.ref_qty || 100);
  const add = async (f: any, grams: number) => { const n = C.portion(f, grams), piece = !!f.piece_g; await db.saveMany('meal_plan', app.profileId, ds.map((d) => ({ date: d, meal: cur, food_id: f.id, name: f.name, qty: piece ? Math.round((grams / f.piece_g) * 100) / 100 : grams, unit: piece ? 'piece' : (f.ref_unit || 'g'), grams, ...n, status: 'planned' }))); app.toast(f.name + ' added to ' + cur + (ds.length > 1 ? ' on ' + ds.length + ' days' : '')); setSel(''); };
  return <Sheet open={!!meal} onClose={() => { setM(''); setQ(''); setSel(''); setDays([]); onClose(); }} title="Add to plan">
    <div className="col gap12">
      <div className="sb sm">Plan it for {ds.length > 1 ? ds.length + ' days' : C.fmtDay(ds[0]) + ' ' + C.fmtDate(ds[0])}</div>
      <DayPicker value={ds} onChange={setDays} anchor={date} presets min={C.today()} />
      <Chips items={MEALS.filter((x) => x !== 'Other')} value={cur} onPick={setM} />
      <label className="srch"><Icon d={I.search} size={17} /><input value={q} placeholder="Search your food library" aria-label="Search your food library" onChange={(e: any) => setQ(e.target.value)} /></label>
      <div className="lbl sm">Favourites and recent · tap a food to choose the amount</div>
      <div className="card list">{list.map((f: any) => { const dg = def(f), n = C.portion(f, dg), open = sel === f.id;
        return <div key={f.id} className={'paf' + (open ? ' on' : '')}>
          <div className="li" style={{ cursor: 'pointer' }} onClick={() => { setSel(open ? '' : f.id); setG(dg); }}><div className="f1"><div className="sb">{f.name}{f.fav ? <span style={{ color: '#F59E0B' }}> ★</span> : null}</div><div className="lbl sm">{f.piece_g ? '1 piece · ' : ''}{C.fmt0(dg)} {f.ref_unit || 'g'} · {C.fmtE(n.kcal, u)} {u.en}</div></div>
            {!open ? <button className="chip s" style={{ color: 'var(--acc)' }} onClick={(e: any) => { e.stopPropagation(); add(f, dg); }}><Icon d={I.plus} size={14} />Add</button> : null}</div>
          {open ? <div className="pafx"><AmountEdit grams={g} perUnit={f.piece_g || 0} unit={f.piece_g ? 'piece' : (f.ref_unit || 'g')} onChange={setG} />
            <button className="btn" onClick={() => add(f, g)}>Add {C.fmt0(g)} {f.ref_unit || 'g'} to {cur} · {C.fmtE(C.portion(f, g).kcal, u)} {u.en}</button></div> : null}
        </div>; })}</div>
      <div className="lbl sm">You can change a planned amount later by tapping it. Nothing goes in your food log until you tick it.</div>
    </div></Sheet>;
}


/** v0.12 Day | Week switch for the plan. */
function ViewSeg({ view, setView }: any) {
  return <div className="vseg" role="tablist" aria-label="Plan view">{[['day', 'Day'], ['week', 'Week']].map(([k, l]) => <button key={k} role="tab" aria-selected={view === k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{l}</button>)}</div>;
}
const clean = (x: any) => ({ date: x.date, meal: x.meal, food_id: x.food_id || '', name: x.name, qty: x.qty, unit: x.unit, grams: x.grams, kcal: x.kcal, p: x.p, c: x.c, f: x.f, fib: x.fib, status: 'planned' });

/** v0.12 Week view: 7 days with what's planned, calories and macros against your targets; week shortcuts; select days. */
function PlanWeek({ plan, diary, targets, foods, anchor, sel, setSel, onOpenDay, setView }: any) {
  const app = useApp(), u = app.units; const [wk, setWk] = useState(monday(anchor)); const [sheet, setSheet] = useState(''); const [src, setSrc] = useState<string[]>([]); const [tgt, setTgt] = useState<string[]>([]);
  const days = C.dateRange(wk, C.addDays(wk, 6)), live = plan.filter((x: any) => !x.deleted);
  const fById: Record<string, any> = {}; foods.forEach((f: any) => (fById[f.id] = f));
  const items = (d: string) => live.filter((x: any) => x.date === d);
  const planned = days.filter((d) => items(d).length), totK = days.reduce((a, d) => a + sumP(items(d)).kcal, 0);
  const copyDays = async (pairs: [string, string][]) => { const rows: any[] = []; pairs.forEach(([from, to]) => { const have = new Set(items(to).map((x: any) => x.meal + '|' + (x.food_id || x.name))); items(from).forEach((x: any) => { if (!have.has(x.meal + '|' + (x.food_id || x.name))) rows.push({ ...clean(x), date: to }); }); }); await db.saveMany('meal_plan', app.profileId, rows); return rows.length; };
  const picked = sel || [];
  const togD = (d: string) => setSel((s0: string[] | null) => (s0 || []).includes(d) ? (s0 || []).filter((x) => x !== d) : (s0 || []).concat([d]).sort());
  const close = () => { setSheet(''); setSrc([]); setTgt([]); };
  return <div className="col gap12">
    <LogSwitch on="plan" />
    <ViewSeg view="week" setView={setView} />
    <div className="row between"><button className="ib2" aria-label="Previous week" onClick={() => setWk(C.addDays(wk, -7))}><Icon d={I.left} size={20} /></button>
      <div style={{ textAlign: 'center' }}><div className="sb">{C.fmtDate(wk)} – {C.fmtDate(C.addDays(wk, 6))}</div><div className="lbl xs">{planned.length} of 7 days planned · {C.fmtE(totK, u)} {u.en}</div></div>
      <button className="ib2" aria-label="Next week" onClick={() => setWk(C.addDays(wk, 7))}><Icon d={I.right} size={20} /></button></div>
    {!sel ? <div className="chipsrow"><button onClick={async () => { const n = await copyDays(days.map((d) => [C.addDays(d, -7), d])); app.toast(n ? 'Copied ' + n + ' item' + (n === 1 ? '' : 's') + ' from last week' : 'Nothing new to copy from last week'); }}><Icon d={I.copy} size={13} /> Copy last week</button>
      <button onClick={() => setSheet('repeat')}><Icon d={I.cal} size={13} /> Repeat a day</button>
      {planned.length ? <button onClick={async () => { const rows = days.flatMap((d) => items(d)); await removeWithUndo(app, 'meal_plan', rows, 'Week plan (' + rows.length + ' item' + (rows.length === 1 ? '' : 's') + ')'); }}>Clear week</button> : null}</div> : null}
    <div className="pweek">{days.map((d) => { const its = items(d), t = sumP(its), tg = targetsOn(targets, d), on = picked.includes(d), today = d === C.today();
      return <div key={d} className={'pwd' + (today ? ' today' : '') + (on ? ' selon' : '')} role="button" tabIndex={0} aria-label={C.fmtDay(d) + ' ' + C.fmtDate(d) + ': ' + its.length + ' items planned, ' + C.fmtE(t.kcal, u) + ' ' + u.en} onClick={() => (sel ? togD(d) : onOpenDay(d))}>
        <div className="pwh">{sel ? <Tick on={on} /> : null}<b>{C.fmtDay(d)}</b><span className="lbl xs">{C.fmtDate(d)}</span><span className="pwbar"><i style={{ width: Math.min(100, (t.kcal / Math.max(1, tg.kcal)) * 100) + '%' }} /></span><span className="num sm b">{t.kcal ? C.fmtE(t.kcal, u) : '—'}</span><span className="lbl xs">/ {C.fmtE(tg.kcal, u)}</span></div>
        {its.length ? <MacroLine t={t} tg={tg} compact /> : null}
        <div className="pwi">{its.slice(0, 4).map((x: any) => <span key={x.id}><FoodIcon name={x.name} food={fById[x.food_id]} size={22} />{x.name}</span>)}{its.length > 4 ? <span className="more">+{its.length - 4}</span> : null}{!its.length ? <span className="add">+ Plan this day</span> : null}</div>
      </div>; })}</div>
    {sel ? <><SelHead n={picked.length} noun={picked.length === 1 ? 'day selected' : 'days selected'} onAll={() => setSel(picked.length === 7 ? [] : days)} allOn={picked.length === 7} onCancel={() => setSel(null)} />
      <ActBar items={[[I.check, 'Mark eaten', async () => { const ok = picked.filter((d) => d <= C.today()), todo = ok.flatMap((d) => items(d)).filter((x: any) => x.status !== 'eaten' && !diary.some((y: any) => !y.deleted && y.plan_id === x.id)); for (const x of todo) await eatPlanned(app, x); app.toast(todo.length ? 'Logged ' + todo.length + ' item' + (todo.length === 1 ? '' : 's') + (ok.length < picked.length ? ' (future days are ticked off on the day)' : '') : 'Nothing to log for those days'); setSel(null); }, false, !picked.some((d) => d <= C.today())],
        [I.copy, 'Copy', () => setSheet('copy'), false, !picked.length], [I.move, 'Move', () => setSheet('move'), false, picked.length !== 1],
        [I.trash, 'Clear', async () => { const rows = picked.flatMap((d) => items(d)); await removeWithUndo(app, 'meal_plan', rows, rows.length + ' planned item' + (rows.length === 1 ? '' : 's')); setSel(null); }, true, !picked.length]]} /></> : null}
    <Sheet open={sheet === 'repeat'} onClose={close} title="Repeat a day">
      <div className="col gap12"><div className="sb sm">Copy this day…</div><DayPicker value={src} onChange={setSrc} anchor={wk} multi={false} />
        <div className="sb sm">…to these days</div><DayPicker value={tgt} onChange={setTgt} anchor={wk} presets />
        <button className="btn" disabled={!src.length || !tgt.length} onClick={async () => { const n = await copyDays(tgt.filter((d) => d !== src[0]).map((d) => [src[0], d])); app.toast('Planned ' + n + ' item' + (n === 1 ? '' : 's')); close(); }}>Repeat on {tgt.length || '…'} day{tgt.length === 1 ? '' : 's'}</button></div></Sheet>
    <Sheet open={sheet === 'copy'} onClose={close} title={'Copy ' + picked.length + ' day' + (picked.length === 1 ? '' : 's')}>
      {picked.length === 1 ? <div className="col gap12"><div className="sb sm">To which days?</div><DayPicker value={tgt} onChange={setTgt} anchor={picked[0]} presets />
        <button className="btn" disabled={!tgt.length} onClick={async () => { const n = await copyDays(tgt.filter((d) => d !== picked[0]).map((d) => [picked[0], d])); app.toast('Planned ' + n + ' item' + (n === 1 ? '' : 's')); close(); setSel(null); }}>Copy to {tgt.length || '…'} day{tgt.length === 1 ? '' : 's'}</button></div>
        : <div className="col gap8"><div className="lbl sm">The same weekdays in a later week:</div>{[1, 2, 3].map((w) => <button key={w} className="btn2" onClick={async () => { const n = await copyDays(picked.map((d) => [d, C.addDays(d, 7 * w)])); app.toast('Planned ' + n + ' item' + (n === 1 ? '' : 's')); close(); setSel(null); }}>{w === 1 ? 'Next week' : 'In ' + w + ' weeks'} {picked[0] ? ' (' + C.fmtDate(C.addDays(picked[0], 7 * w)) + ' …)' : ''}</button>)}</div>}
    </Sheet>
    <Sheet open={sheet === 'move'} onClose={close} title="Move a day">
      <div className="col gap12"><div className="sb sm">Move {picked[0] ? C.fmtDay(picked[0]) + ' ' + C.fmtDate(picked[0]) : ''} to</div><DayPicker value={tgt} onChange={setTgt} anchor={picked[0] || wk} multi={false} min={C.today()} />
        <button className="btn" disabled={!tgt.length} onClick={async () => { const rows = items(picked[0]).map((x: any) => ({ ...x, date: tgt[0] })); await db.saveMany('meal_plan', app.profileId, rows); app.toast('Moved ' + rows.length + ' item' + (rows.length === 1 ? '' : 's')); close(); setSel(null); }}>Move</button></div></Sheet>
  </div>;
}
