import { h, useState } from '../react.js';
import { LogSwitch } from './plan.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, MEAL_IC, MEAL_COL, MEALS, Sheet, SrcTag, Empty, NumField, Chips } from '../ui.js';
import { DateBar, MacroTiles, SmileArc } from './home.js';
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

  const SRC: any = { usda: ['Imported', I.imp], off: ['Imported', I.imp], imported: ['Imported', I.imp], recipe: ['Recipe', I.pot], ai: ['AI', I.spark], label: ['Label', I.label], quick: ['Quick', I.bolt], synced: ['Synced', I.sync], calculated: ['Calculated', I.sigma] };
  const used = tg.kcal > 0 ? tot.kcal / tg.kcal : 0;
  return <div className="col gap12">
    <LogSwitch on="diary" />
    <DateBar />
    <button className="logsum" onClick={() => app.nav('targets')} aria-label={'Eaten ' + C.fmtE(tot.kcal, u) + ' of ' + C.fmtE(tg.kcal, u) + ' ' + eu + '. Open targets'}>
      <div className="row between"><div><div className="lsk num">{C.fmtE(tot.kcal, u)} <span>of {C.fmtE(tg.kcal, u)} {eu}</span></div><div className="lss">{remain >= 0 ? C.fmtE(remain, u) + ' left' : C.fmtE(-remain, u) + ' over'} · tap for targets</div></div>
        <div style={{ width: 96 }}><SmileArc pct={used * 100} w={96} h={14} sw={9} arcKey={app.profile.cal_arc || 'glow'} track="var(--soft)" /></div></div>
    </button>
    <MacroTiles tot={tot} tg={tg} onClick={() => app.nav('targets')} />
    {Object.keys(tot.partial).some((k) => tot.partial[k]) ? <div className="warn">Some totals are partial: an item is missing {Object.keys(tot.partial).filter((k) => tot.partial[k]).map((k) => ({ kcal: 'energy', p: 'protein', c: 'carbs', f: 'fat', fib: 'fiber' } as any)[k]).join(', ')}.</div> : null}
    <div className="row" style={{ gap: 8 }}>
      <button className="actp f1" onClick={() => app.openLog()}><Icon d={I.plus} size={18} />Add food</button>
      <button className="acts" onClick={copyPrev}><Icon d={I.copy} size={17} />Copy day before</button>
    </div>
    {MEALS.map((m) => { const items = day.filter((d) => d.meal === m); const mt = C.sumNut(items); const en = (mt.p || 0) * 4 + (mt.c || 0) * 4 + (mt.f || 0) * 9 || 1;
      return <div key={m} className="meal" style={{ '--mc': MEAL_COL[m] } as any}>
      <div className="mealh"><span className="mealic"><Icon d={MEAL_IC[m]} size={18} /></span>
        <div className="f1"><div className="mealn">{m}</div>{items.length ? <div className="mbar" aria-hidden="true"><i style={{ width: ((mt.p || 0) * 4 / en) * 100 + '%', background: 'var(--pro)' }} /><i style={{ width: ((mt.c || 0) * 4 / en) * 100 + '%', background: 'var(--carb)' }} /><i style={{ width: ((mt.f || 0) * 9 / en) * 100 + '%', background: 'var(--fat)' }} /></div> : <div className="mealsub">Nothing logged yet</div>}</div>
        {items.length ? <div className="mealk"><b className="num">{C.fmtE(mt.kcal, u)}</b><span>{eu}</span></div> : null}
        <button className="mealadd" aria-label={'Add to ' + m} onClick={() => app.openLog(m)}><Icon d={I.plus} size={18} /></button></div>
      {items.map((e) => { const sr = SRC[e.origin]; return <button key={e.id} className="itm" onClick={() => setEdit(e)}>
        <div className="f1"><div className="itn">{e.name}</div>
          <div className="itm2"><span>{C.fmtX(e.qty)} {e.unit}</span><em style={{ color: 'var(--pro)' }}>P {C.fmt0(e.p)}</em><em style={{ color: 'var(--carb)' }}>C {C.fmt0(e.c)}</em><em style={{ color: 'var(--fat)' }}>F {C.fmt0(e.f)}</em>{e.fib == null || e.fib === '' ? <em className="warnt">Fib ?</em> : <em style={{ color: 'var(--fib)' }}>Fib {C.fmt1(e.fib)}</em>}{sr ? <span className="srct"><Icon d={sr[1]} size={11} />{sr[0]}</span> : null}</div></div>
        <div className="itk num">{C.fmtE(e.kcal, u)}</div></button>; })}
    </div>; })}
    <div className="lbl sm" style={{ textAlign: 'center', padding: '0 20px' }}>Tap an item to change the amount or meal, duplicate or delete it. P = protein · C = carbs · F = fat · Fib = fiber, in grams.</div>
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
