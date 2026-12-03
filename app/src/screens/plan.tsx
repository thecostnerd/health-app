import { h, Fragment, useState } from '../react.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, Sheet, MEALS, MEAL_IC, MEAL_COL, Chips } from '../ui.js';
import { DateBar } from './home.js';
import * as C from '../calc.js';

/** Log tab switch: Food log ↔ Meal plan. */
export function LogSwitch({ on }: any) {
  const app = useApp();
  return <div className="lsw" role="tablist" aria-label="Log or plan">{[['diary', 'Food log', I.book], ['plan', 'Meal plan', I.cal]].map(([k, l, ic]) => <button key={k} role="tab" aria-selected={on === k} className={on === k ? 'on' : ''} onClick={() => on !== k && app.nav(k)}><Icon d={ic} size={16} />{l}</button>)}</div>;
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

/** Meal plan (simplified): tick what you ate; tap an item for other choices; unplanned food is listed once at the bottom. */
export function Plan() {
  const app = useApp(), u = app.units, pid = app.profileId;
  const plan = useRows('meal_plan', pid), diary = useRows('diary', pid), targets = useRows('targets', pid), foods = useRows('foods', pid);
  const [add, setAdd] = useState(''); const [opt, setOpt] = useState<any>(null);
  if (!plan || !diary || !targets) return null;
  const tg = targetsOn(targets, app.date), P = planDay(plan, diary, app.date), en = (v: number) => C.fmtE(v, u);
  const eat = async (x: any, grams?: number) => { const k = grams ? grams / Number(x.grams) : 1; await app.save('diary', { date: x.date, meal: x.meal, name: x.name, food_id: x.food_id, qty: grams ? (x.unit === 'g' || x.unit === 'ml' ? grams : Number(x.qty) * k) : x.qty, unit: x.unit, grams: grams || x.grams, kcal: x.kcal * k, p: x.p * k, c: x.c * k, f: x.f * k, fib: x.fib == null || x.fib === '' ? null : x.fib * k, origin: 'plan', plan_id: x.id, logged_at: new Date().toISOString() }); await app.save('meal_plan', { ...x, status: 'eaten' }); app.toast('Logged ' + x.name); };
  const eaten = P.fromPlan + P.extra;
  const copyYesterday = async () => {
    const prev = (plan || []).filter((x) => x.date === C.addDays(app.date, -1) && !x.deleted);
    if (!prev.length) { app.toast('Nothing was planned the day before'); return; }
    const have = new Set(P.items.map((x) => x.meal + '|' + (x.food_id || x.name)));
    const add = prev.filter((x) => !have.has(x.meal + '|' + (x.food_id || x.name)));
    for (const x of add) { const { id, updated_at, server_at, profile_id, ...rest } = x; await app.save('meal_plan', { ...rest, date: app.date, status: 'planned' }); }
    app.toast(add.length ? 'Copied ' + add.length + ' item' + (add.length === 1 ? '' : 's') + ' from the day before' : 'Those items are already planned');
  };
  return <div className="col gap12">
    <LogSwitch on="plan" />
    <DateBar />
    {P.items.length ? <div className="card col gap8 plsum2">
      <div className="row between"><div><span className="num" style={{ fontSize: 22, fontWeight: 800 }}>{P.done} of {P.items.length}</span> <span className="lbl">eaten</span></div><span className="lbl sm num">{en(eaten)} / {en(P.planned)} {u.en}</span></div>
      <div className="plbar2"><i style={{ width: Math.min(100, (P.done / Math.max(1, P.items.length)) * 100) + '%' }} /></div>
      {P.planned > tg.kcal ? <div className="lbl xs" style={{ color: 'var(--amber)' }}>Plan is {en(P.planned - tg.kcal)} {u.en} over your budget</div> : null}
    </div> : <div className="card empty"><div className="sb" style={{ color: 'var(--ink)' }}>Nothing planned for this day</div><div className="sm" style={{ marginTop: 6 }}>Tap + on a meal to plan it from your food library.</div></div>}
    {MEALS.filter((m) => m !== 'Other').map((m) => { const its = P.items.filter((x) => x.meal === m);
      return <div key={m} className="pmeal">
        <div className="pmh"><span className="pmi" style={{ color: MEAL_COL[m], background: MEAL_COL[m] + '1F' }}><Icon d={MEAL_IC[m]} size={16} /></span><b className="f1">{m}</b>{its.length ? <span className="lbl sm num">{en(its.reduce((a, x) => a + Number(x.kcal), 0))} {u.en}</span> : null}
          <button className="pmadd" aria-label={'Plan food for ' + m} onClick={() => setAdd(m)}><Icon d={I.plus} size={16} /></button></div>
        {its.length ? its.map((x) => { const d = P.ate(x), sk = x.status === 'skipped', diff = d && Math.abs(Number(d.grams) - Number(x.grams)) > 1;
          return <div key={x.id} className={'prow' + (d ? ' ok' : '') + (sk ? ' sk' : '')}>
            <button className="pchk" aria-label={d ? x.name + ' eaten' : 'I ate ' + x.name} aria-pressed={!!d} onClick={() => (!d && !sk ? eat(x) : setOpt(x))}>{d ? <Icon d={I.check} size={16} /> : sk ? <Icon d={I.minus} size={14} /> : null}</button>
            <button className="pbody" onClick={() => setOpt(x)}><span className="pn">{x.name}</span><span className="pq">{d && diff ? 'ate ' + qty(d.qty, d.unit) : qty(x.qty, x.unit)}{sk ? ' · skipped' : ''}</span></button>
            <span className="pkc num">{en(d ? d.kcal : x.kcal)}</span>
            {d ? <span className="pskip0" /> : <button className={'pskip' + (sk ? ' undo' : '')} aria-label={sk ? 'Undo skip ' + x.name : 'Skip ' + x.name} onClick={() => app.save('meal_plan', { ...x, status: sk ? 'planned' : 'skipped' })}>{sk ? 'Undo' : 'Skip'}</button>}</div>; }) : <div className="pnone">Nothing planned</div>}
      </div>; })}
    <div className="pmeal pextra">
      <div className="pmh"><span className="pmi" style={{ color: '#B45309', background: '#FEF3C7' }}><Icon d={I.plus} size={16} /></span><b className="f1">Also eaten</b><span className="lbl sm">not in the plan</span>{P.extra ? <span className="lbl sm num" style={{ marginLeft: 8 }}>{en(P.extra)} {u.en}</span> : null}</div>
      {P.extras.length ? P.extras.map((d) => <div key={d.id} className="prow"><span className="pdot" /><span className="pbody"><span className="pn">{d.name}</span><span className="pq">{d.meal} · {qty(d.qty, d.unit)}</span></span><span className="pkc num">{en(d.kcal)}</span><span className="pskip0" /></div>) : <div className="pnone">Nothing else so far</div>}
      <button className="plink" onClick={() => app.openLog()}><Icon d={I.plus} size={14} />Log something else</button>
    </div>
    <div className="col" style={{ alignItems: 'center', gap: 4 }}><span className="lbl sm">Tick what you ate · Skip what you didn’t · tap an item for more</span><button className="link sm" onClick={copyYesterday}>Copy the day before’s plan</button></div>
    <PlanAdd meal={add} foods={foods || []} onClose={() => setAdd('')} />
    <ItemSheet x={opt} P={P} onClose={() => setOpt(null)} eat={eat} />
  </div>;
}

/** Tap a planned item: ate it, ate a different amount, skip, or remove. */
function ItemSheet({ x, P, onClose, eat }: any) {
  const app = useApp(), u = app.units; const [g, setG] = useState<number | null>(null);
  if (!x) return null;
  const d = P.ate(x), sk = x.status === 'skipped', grams = g ?? Number(x.grams), k = grams / Number(x.grams);
  return <Sheet open={!!x} onClose={() => { setG(null); onClose(); }} title={x.name}>
    <div className="col gap12">
      <div className="lbl sm">{x.meal} · planned {qty(x.qty, x.unit)} · {C.fmtE(x.kcal, u)} {u.en}</div>
      {!d ? <button className="btn" onClick={async () => { await eat(x); onClose(); }}><Icon d={I.check} size={18} />I ate it as planned</button> : <div className="pdone"><Icon d={I.check} size={16} />Logged {qty(d.qty, d.unit)} · {C.fmtE(d.kcal, u)} {u.en}</div>}
      <div className="card col gap8" style={{ padding: 12 }}><div className="sb" style={{ fontSize: 14 }}>{d ? 'Change how much I ate' : 'I ate a different amount'}</div>
        <div className="row" style={{ gap: 8 }}>{[0.5, 1.5, 2].map((m) => <button key={m} className={'chip s' + (Math.abs(k - m) < 0.01 ? ' on' : '')} onClick={() => setG(Number(x.grams) * m)}>{m === 0.5 ? 'Half' : m === 1.5 ? '1½×' : 'Double'}</button>)}<span className="f1" /><span className="num sb">{C.fmt0(grams)} {x.unit === 'ml' ? 'ml' : 'g'}</span></div>
        <button className="btn2" onClick={async () => { if (d) { const unitQty = x.unit === 'g' || x.unit === 'ml' ? grams : Number(x.qty) * k; await app.save('diary', { ...d, qty: unitQty, grams, kcal: x.kcal * k, p: x.p * k, c: x.c * k, f: x.f * k, fib: x.fib == null || x.fib === '' ? null : x.fib * k }); app.toast('Updated ' + x.name); } else await eat(x, grams); setG(null); onClose(); }}>Save {C.fmtE(x.kcal * k, u)} {u.en}</button></div>
      {d ? <button className="btn2" onClick={async () => { await app.remove('diary', d); await app.save('meal_plan', { ...x, status: 'planned' }); app.toast('Removed from your food log'); onClose(); }}>I didn’t eat it after all</button> : null}
      <div className="row" style={{ gap: 8 }}>{!d ? <button className="btn2 f1" onClick={async () => { await app.save('meal_plan', { ...x, status: sk ? 'planned' : 'skipped' }); onClose(); }}>{sk ? 'Undo skip' : 'I skipped it'}</button> : null}<button className="btn2 f1" style={{ color: 'var(--red)' }} onClick={async () => { await app.remove('meal_plan', x); onClose(); }}>Remove from plan</button></div>
    </div></Sheet>;
}

/** Add to plan: pick from the shared food library (favourites and recent first). */
function PlanAdd({ meal, foods, onClose }: any) {
  const app = useApp(), u = app.units; const [m, setM] = useState(''); const [q, setQ] = useState('');
  const cur = m || meal || 'Breakfast';
  const list = foods.filter((f: any) => !f.deleted && (!q || String(f.name).toLowerCase().includes(q.toLowerCase()))).sort((a: any, b: any) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || String(a.name).localeCompare(String(b.name))).slice(0, 8);
  const por = (f: any) => { const g = Number(f.piece_g || f.serving_g || f.ref_qty || 100), n = C.portion(f, g); return { g, n, lab: f.piece_g ? '1 piece · ' + C.fmt0(g) + ' g' : C.fmt0(g) + ' ' + (f.ref_unit || 'g') }; };
  return <Sheet open={!!meal} onClose={() => { setM(''); setQ(''); onClose(); }} title="Add to plan">
    <div className="col gap12">
      <Chips items={MEALS.filter((x) => x !== 'Other')} value={cur} onPick={setM} />
      <label className="srch"><Icon d={I.search} size={17} /><input value={q} placeholder="Search your food library" aria-label="Search your food library" onChange={(e: any) => setQ(e.target.value)} /></label>
      <div className="lbl sm">Favourites and recent</div>
      <div className="card list">{list.map((f: any) => { const p = por(f); return <div key={f.id} className="li" style={{ cursor: 'default' }}><div className="f1"><div className="sb">{f.name}{f.fav ? <span style={{ color: '#F59E0B' }}> ★</span> : null}</div><div className="lbl sm">{p.lab} · {C.fmtE(p.n.kcal, u)} {u.en}</div></div>
        <button className="chip s" style={{ color: 'var(--acc)' }} onClick={async () => { await app.save('meal_plan', { date: app.date, meal: cur, food_id: f.id, name: f.name, qty: f.piece_g ? 1 : p.g, unit: f.piece_g ? 'piece' : (f.ref_unit || 'g'), grams: p.g, ...p.n, status: 'planned' }); app.toast(f.name + ' added to ' + cur); }}><Icon d={I.plus} size={14} />Add</button></div>; })}</div>
      <div className="lbl sm">Tap Add again for a second portion. You can change amounts later; nothing goes in your food log until you confirm you ate it.</div>
    </div></Sheet>;
}

