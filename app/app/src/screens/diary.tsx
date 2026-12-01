import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, MEAL_IC, MEAL_COL, MEALS, Sheet, SrcTag, Empty, NumField, Chips } from '../ui.js';
import { DateBar, Hero, MacroTiles } from './home.js';
import * as C from '../calc.js';

export function Diary() {
  const app = useApp(), u = app.units, pid = app.profileId, eu = u.en;
  const diary = useRows('diary', pid), targets = useRows('targets', pid), foods = useRows('foods', pid);
  const [edit, setEdit] = useState<any>(null);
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

  return <div className="col gap12">
    <DateBar />
    <Hero tot={tot} tg={tg} onClick={() => app.nav('targets')} />
    <MacroTiles tot={tot} tg={tg} onClick={() => app.nav('targets')} />
    {Object.keys(tot.partial).some((k) => tot.partial[k]) ? <div className="warn">Some totals are partial: an item is missing {Object.keys(tot.partial).filter((k) => tot.partial[k]).map((k) => ({ kcal: 'energy', p: 'protein', c: 'carbs', f: 'fat', fib: 'fiber' } as any)[k]).join(', ')}.</div> : null}
    <div className="grid2">
      <button className="btn2" style={{ background: 'var(--accSoft)', color: 'var(--acc)', borderColor: 'transparent' }} onClick={() => app.openLog()}><Icon d={I.plus} size={18} />Add food</button>
      <button className="btn2" onClick={copyPrev}><Icon d={I.copy} size={18} />Copy day before</button>
    </div>
    {MEALS.map((m) => { const items = day.filter((d) => d.meal === m); const mt = C.sumNut(items); return <div key={m} className="card" style={{ padding: '12px 14px 4px 14px' }}>
      <div className="row between">
        <div className="row" style={{ gap: 10 }}><span className="av" style={{ width: 34, height: 34, borderRadius: 11, background: MEAL_COL[m] + '1F', color: MEAL_COL[m] }}><Icon d={MEAL_IC[m]} size={18} /></span><span className="h2" style={{ fontSize: 16 }}>{m}</span></div>
        <div className="row" style={{ gap: 8 }}><span className="num lbl sb">{C.fmtE(mt.kcal, u)} {eu}</span><button className="ib2" aria-label={'Add to ' + m} style={{ background: 'var(--accSoft)', borderColor: 'transparent', color: 'var(--acc)' }} onClick={() => app.openLog(m)}><Icon d={I.plus} size={18} /></button></div>
      </div>
      <div style={{ marginTop: 6 }}>{items.map((e) => <button key={e.id} className="li" onClick={() => setEdit(e)}>
        <div className="f1"><div className="sb" style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.name}</div>
          <div className="row wrap" style={{ gap: 8, marginTop: 3 }}><span className="lbl sm">{C.fmtX(e.qty)} {e.unit}</span><span className="sm sb" style={{ color: 'var(--pro)' }}>P {C.fmt0(e.p)}</span><span className="sm sb" style={{ color: 'var(--carb)' }}>C {C.fmt0(e.c)}</span><span className="sm sb" style={{ color: 'var(--fat)' }}>F {C.fmt0(e.f)}</span>{e.fib == null || e.fib === '' ? <span className="tag" style={{ color: 'var(--amber)' }}>fiber unknown</span> : null}<SrcTag origin={e.origin} /></div></div>
        <div className="num b">{C.fmtE(e.kcal, u)}</div></button>)}</div>
      {!items.length ? <div className="lbl sm" style={{ padding: '4px 0 10px 0' }}>Nothing logged</div> : null}
    </div>; })}
    <div className="lbl sm" style={{ textAlign: 'center' }}>P = protein · C = carbs · F = fat, in grams</div>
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
