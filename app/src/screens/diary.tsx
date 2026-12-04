import { h, Fragment, useState, useEffect } from '../react.js';
import { LogSwitch } from './plan.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, FoodIcon, MEAL_IC, MEAL_COL, MEALS, Sheet, SrcTag, Empty, NumField, Chips } from '../ui.js';
import { DateBar, SmileArc } from './home.js';
import * as C from '../calc.js';
import { SelHead, ActBar, Tick, useLongPress, CopySheet, MoveSheet, removeWithUndo } from './multi.js';
import { frequentFoods, foodKey } from '../insights.js';

export function Diary() {
  const app = useApp(), u = app.units, pid = app.profileId, eu = u.en;
  const diary = useRows('diary', pid), targets = useRows('targets', pid), foods = useRows('foods', pid);
  const [edit, setEdit] = useState<any>(null);
  // v0.12 multi-select: Select in the header, or long-press an item
  const [sel, setSel] = useState<string[] | null>(null); const [sheet, setSheet] = useState('');
  useEffect(() => { app.setHead(sel ? null : <button className="hdl" onClick={() => setSel([])}>Select</button>); }, [sel == null]);
  const lp = useLongPress(() => {});
  if (!diary || !targets) return null;
  const tg = targetsOn(targets, app.date);
  const day = diary.filter((d) => d.date === app.date).sort((a, b) => String(a.logged_at).localeCompare(String(b.logged_at)));
  const tot = C.sumNut(day), remain = tg.kcal - tot.kcal;
  
  const copyPrev = async () => {
    const prev = C.addDays(app.date, -1);
    const src = diary.filter((d) => d.date === prev);
    if (!src.length) { app.toast('Nothing logged on ' + C.fmtDate(prev)); return; }
    for (const d of src) await app.save('diary', { ...d, id: undefined, date: app.date, logged_at: new Date().toISOString() });
    app.toast(src.length + ' items copied from ' + C.fmtDate(prev));
  };

  const sameAsYesterday = async (m: string, src: any[]) => { for (const d of src) await app.save('diary', { ...d, id: undefined, plan_id: '', date: app.date, logged_at: new Date().toISOString() }); app.toast(m + ' copied from yesterday'); };
  const relog = async (e: any, m: string) => { await app.save('diary', { ...e, id: undefined, plan_id: '', date: app.date, meal: m, logged_at: new Date().toISOString() }); app.toast(e.name + ' added to ' + m); };
  const SRC: any = { usda: ['Imported', I.imp], off: ['Imported', I.imp], imported: ['Imported', I.imp], recipe: ['Recipe', I.pot], ai: ['AI', I.spark], label: ['Label', I.label], quick: ['Quick', I.bolt], synced: ['Synced', I.sync], calculated: ['Calculated', I.sigma] };
  const used = tg.kcal > 0 ? tot.kcal / tg.kcal : 0;
  const fById: Record<string, any> = {}; (foods || []).forEach((f) => (fById[f.id] = f));
  const picked = sel ? day.filter((d) => sel.includes(d.id)) : [];
  const tog = (id: string) => setSel((s) => (s || []).includes(id) ? (s || []).filter((x) => x !== id) : (s || []).concat([id]));
  const toRecipe = () => { const withFood = picked.filter((d) => d.food_id && fById[d.food_id]); if (!withFood.length) { app.toast('These items have no library food to build a recipe from'); return; }
    const left = picked.length - withFood.length; if (left) app.toast(left + ' quick-add item' + (left === 1 ? '' : 's') + ' left out');
    setSel(null); app.nav('recipe', { items: withFood.map((d) => ({ food_id: d.food_id, qty: Math.round(Number(d.grams) || Number(d.qty) || 0), unit: 'g' })) }); };
  return <div className="col gap12">
    <LogSwitch on="diary" />
    <DateBar />
    {/* v0.11: one compact summary instead of the calorie card + macro tiles, so the meals start higher */}
    <button className="logsum ls2" onClick={() => app.nav('targets')} aria-label={'Eaten ' + C.fmtE(tot.kcal, u) + ' of ' + C.fmtE(tg.kcal, u) + ' ' + eu + '. Protein ' + C.fmt0(tot.p) + ' of ' + C.fmt0(tg.p) + ' g, carbs ' + C.fmt0(tot.c) + ' of ' + C.fmt0(tg.c) + ', fat ' + C.fmt0(tot.f) + ' of ' + C.fmt0(tg.f) + ', fiber ' + C.fmt0(tot.fib) + ' of ' + C.fmt0(tg.fib) + '. Open targets'}>
      <div><div className="lsk num">{C.fmtE(tot.kcal, u)}<span> / {C.fmtE(tg.kcal, u)}</span></div><div className="lss">{remain >= 0 ? C.fmtE(remain, u) + ' ' + eu + ' left' : C.fmtE(-remain, u) + ' ' + eu + ' over'}</div>
        <div style={{ width: 96, marginTop: 6 }}><SmileArc pct={used * 100} w={96} h={12} sw={8} arcKey={app.profile.cal_arc || 'glow'} track="var(--soft)" /></div></div>
      <div className="lsm">{([['P', 'p', 'var(--pro)'], ['C', 'c', 'var(--carb)'], ['F', 'f', 'var(--fat)'], ['Fib', 'fib', 'var(--fib)']] as [string, string, string][]).map(([l, k, col]) => { const v = (tot as any)[k] || 0, t = (tg as any)[k] || 1; return <div key={k}><div className="lsml"><b style={{ color: col }}>{l}</b><span className="num">{C.fmt0(v)}/{C.fmt0(t)}</span></div><div className="lsmb"><i style={{ width: Math.min(100, (v / t) * 100) + '%', background: col }} /></div></div>; })}</div>
    </button>
    {Object.keys(tot.partial).some((k) => tot.partial[k]) ? <div className="warn">Some totals are partial: an item is missing {Object.keys(tot.partial).filter((k) => tot.partial[k]).map((k) => ({ kcal: 'energy', p: 'protein', c: 'carbs', f: 'fat', fib: 'fiber' } as any)[k]).join(', ')}.</div> : null}
    {MEALS.map((m) => { const items = day.filter((d) => d.meal === m); const mt = C.sumNut(items); const en = (mt.p || 0) * 4 + (mt.c || 0) * 4 + (mt.f || 0) * 9 || 1;
      const first = items.map((e) => Date.parse(String(e.logged_at || ''))).filter((t) => !isNaN(t) && C.isoDate(new Date(t)) === app.date).sort()[0];
      const yday = diary.filter((d) => d.date === C.addDays(app.date, -1) && d.meal === m), freq = !items.length && m !== 'Other' ? frequentFoods(diary, m, C.addDays(app.date, -1), 2, 30, yday.length === 1 ? [foodKey(yday[0])] : []) : [];
      return <div key={m} className="meal" style={{ '--mc': MEAL_COL[m] } as any}>
      <div className="mealh"><span className="mealic"><Icon d={MEAL_IC[m]} size={18} /></span>
        <div className="f1"><div className="mealn" onClick={sel ? () => { const ids = items.map((x) => x.id), all = ids.every((x) => sel.includes(x)); setSel(all ? sel.filter((x) => !ids.includes(x)) : Array.from(new Set(sel.concat(ids)))); } : undefined}>{m}{first ? <span className="mealt">{new Date(first).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span> : null}</div>{items.length ? <div className="mbar" aria-hidden="true"><i style={{ width: ((mt.p || 0) * 4 / en) * 100 + '%', background: 'var(--pro)' }} /><i style={{ width: ((mt.c || 0) * 4 / en) * 100 + '%', background: 'var(--carb)' }} /><i style={{ width: ((mt.f || 0) * 9 / en) * 100 + '%', background: 'var(--fat)' }} /></div> : <div className="mealsub">Nothing logged yet</div>}</div>
        {items.length ? <div className="mealk"><b className="num">{C.fmtE(mt.kcal, u)}</b><span>{eu}</span></div> : null}
        <button className="mealadd" aria-label={'Add to ' + m} onClick={() => app.openLog(m)}><Icon d={I.plus} size={18} /></button></div>
      {!items.length && (yday.length || freq.length) ? <div className="mquick">{yday.length ? <button onClick={() => sameAsYesterday(m, yday)}><Icon d={I.copy} size={13} />Same as yesterday<b className="num">{C.fmtE(C.sumNut(yday).kcal, u)}</b></button> : null}
        {freq.map((e: any) => <button key={foodKey(e)} onClick={() => relog(e, m)}><Icon d={I.sync} size={13} />{e.name}<b className="num">{C.fmtE(e.kcal, u)}</b></button>)}</div> : null}
      {items.map((e) => { const sr = SRC[e.origin], on = !!sel && sel.includes(e.id); return <button key={e.id} className={'itm' + (on ? ' selon' : '')} aria-pressed={sel ? on : undefined}
        onPointerDown={lp.onPointerDown} onPointerUp={lp.onPointerUp} onPointerLeave={lp.onPointerLeave} onPointerCancel={lp.onPointerCancel} onContextMenu={lp.onContextMenu} onClick={() => { if (lp.wasLong()) { setSel((s) => Array.from(new Set((s || []).concat([e.id])))); return; } sel ? tog(e.id) : setEdit(e); }}>
        {sel ? <Tick on={on} /> : null}<FoodIcon name={e.name} food={fById[e.food_id]} size={38} />
        <div className="f1"><div className="itn">{e.name}</div>
          <div className="itm2"><span>{C.fmtX(e.qty)} {e.unit}</span><em style={{ color: 'var(--pro)' }}>P {C.fmt0(e.p)}</em><em style={{ color: 'var(--carb)' }}>C {C.fmt0(e.c)}</em><em style={{ color: 'var(--fat)' }}>F {C.fmt0(e.f)}</em>{e.fib == null || e.fib === '' ? <em className="warnt">Fib ?</em> : <em style={{ color: 'var(--fib)' }}>Fib {C.fmt1(e.fib)}</em>}{sr ? <span className="srct"><Icon d={sr[1]} size={11} />{sr[0]}</span> : null}</div></div>
        <div className="itk num">{C.fmtE(e.kcal, u)}</div></button>; })}
    </div>; })}
    <button className="link" style={{ alignSelf: 'center' }} onClick={copyPrev}><Icon d={I.copy} size={15} /> Copy everything from the day before</button>
    {sel ? <><SelHead n={picked.length} onAll={() => setSel(picked.length === day.length ? [] : day.map((d) => d.id))} allOn={!!day.length && picked.length === day.length} onCancel={() => setSel(null)} />
      <ActBar items={[[I.move, 'Move', () => setSheet('move'), false, !picked.length], [I.copy, 'Copy', () => setSheet('copy'), false, !picked.length], [I.cal, 'To plan', () => setSheet('plan'), false, !picked.length], [I.pot, 'Recipe', toRecipe, false, !picked.length], [I.trash, 'Delete', async () => { await removeWithUndo(app, 'diary', picked, picked.length + ' item' + (picked.length === 1 ? '' : 's')); setSel(null); }, true, !picked.length]]} /></> : null}
    <CopySheet open={sheet === 'copy' || sheet === 'plan'} rows={picked} anchor={app.date} plan0={sheet === 'plan'} onClose={() => setSheet('')} onDone={() => setSel(null)} />
    <MoveSheet open={sheet === 'move'} rows={picked} table="diary" anchor={app.date} onClose={() => setSheet('')} onDone={() => setSel(null)} />
    <EntrySheet entry={edit} foods={foods || []} onClose={() => setEdit(null)} />
  </div>;
}

function EntrySheet({ entry, foods, onClose }: any) {
  const app = useApp();
  const [grams, setGrams] = useState<number | null>(null);
  const [meal, setMeal] = useState('');
  if (!entry) return null;
  const g = grams ?? Number(entry.grams), m = meal || entry.meal;
  const food = foods.find((f: any) => f.id === entry.food_id);
  const scaled = (): any => {
    if (food) return C.portion(food, g);
    const k = Number(entry.grams) ? g / Number(entry.grams) : 1, o: any = {};
    for (const key of C.NUT_KEYS) o[key] = entry[key] == null || entry[key] === '' ? null : Number(entry[key]) * k; return o;
  };
  const save = async () => { const n = scaled(); await app.save('diary', { ...entry, ...n, grams: g, qty: entry.unit === 'g' || entry.unit === 'ml' ? g : Number(entry.qty) * (g / Number(entry.grams)), meal: m }); app.toast('Entry updated'); setGrams(null); setMeal(''); onClose(); };
  const del = async () => { await app.remove('diary', entry); app.toast('Entry deleted'); onClose(); };
  const dup = async () => { await app.save('diary', { ...entry, id: undefined, logged_at: new Date().toISOString() }); app.toast('Entry duplicated'); onClose(); };
  const n = scaled();
  return <Sheet open={!!entry} onClose={() => { setGrams(null); setMeal(''); onClose(); }} title={entry.name}>
    <div className="col gap12">
      <NumField label="Amount" id="entry-grams" value={Math.round(g * 10) / 10} onChange={(v: number) => setGrams(v || 0)} unit={entry.unit === 'ml' ? 'ml' : 'g'} min={0} />
      <div className="lbl sm">{C.fmtE(n.kcal, app.units)} {app.units.en} · P {C.fmt1(n.p)} · C {C.fmt1(n.c)} · F {C.fmt1(n.f)} · Fiber {C.fmt1(n.fib)}</div>
      <Chips items={MEALS} value={m} onPick={setMeal} />
      <button className="btn" onClick={save}>Save changes</button>
      <div className="row" style={{ gap: 8 }}><button className="btn2 f1" onClick={dup}><Icon d={I.copy} size={18} />Duplicate</button><button className="btn2 f1" style={{ color: 'var(--red)' }} onClick={del}><Icon d={I.trash} size={18} />Delete</button></div>
    </div>
  </Sheet>;
}
