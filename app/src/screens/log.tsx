import { h, useState } from '../react.js';
import { useApp, useRows, favList } from '../store.js';
import { Icon, I, MEALS, MEAL_IC, MEAL_COL, Sheet, Segs, NumField, TextField } from '../ui.js';
import { defaultMeal } from './food.js';
import * as C from '../calc.js';

/** The log sheet opened by the + button: four large actions instead of a sideways-scrolling chip row. */
export function LogSheet({ open, meal: m0, onClose }: any) {
  const app = useApp(), u = app.units, diary = useRows('diary', app.profileId), foods = useRows('foods', app.profileId);
  const [meal, setMeal] = useState('');
  const [pick, setPick] = useState(false);
  const meal1 = meal || m0 || defaultMeal();
  const go = (s: string, p: any = {}) => { setMeal(''); setPick(false); onClose(); app.nav(s, { meal: meal1, ...p }); };
  const recents: any[] = []; const seen: Record<string, 1> = {};
  (diary || []).slice().sort((a, b) => String(b.logged_at).localeCompare(String(a.logged_at))).forEach((d) => { const k = d.food_id || 'q:' + d.name; if (seen[k] || recents.length >= 5) return; seen[k] = 1; recents.push(d); });
  const relog = async (d: any) => {
    await app.save('diary', { ...d, id: undefined, date: app.date, meal: meal1, logged_at: new Date().toISOString() });
    app.toast(d.name + ' added to ' + meal1);
  };
  const tile = (icon: string, t: string, s: string, grad: string, onClick: any, tag = '', tagNew = false) =>
    <button className="lt" onClick={onClick} disabled={!onClick} aria-label={t + (tag && !tagNew ? ' (' + tag + ')' : '')}><span className="lti" style={{ background: grad }}><Icon d={icon} size={22} /></span><span className="ltt">{t}</span><span className="lts">{s}</span>{tag ? <span className={'ltag' + (tagNew ? ' new' : '')}>{tag}</span> : null}</button>;
  return <Sheet open={open} onClose={() => { setPick(false); setMeal(''); onClose(); }} title="">
    <div className="row between" style={{ marginTop: -6 }}>
      <button onClick={() => setPick(!pick)} style={{ border: 0, background: 'none', padding: 0, textAlign: 'left', color: 'var(--ink)', cursor: 'pointer', fontFamily: 'inherit' }} aria-expanded={pick} aria-label={'Adding to ' + meal1 + '. Change meal'}>
        <div className="lbl sm">Add to · {app.date === C.today() ? 'Today' : C.fmtDate(app.date)}</div><div className="row h2" style={{ gap: 4, fontSize: 21 }}>{meal1}<Icon d={I.chevD} size={16} /></div></button>
      <button className="ib2" aria-label="Close" onClick={() => { setPick(false); onClose(); }}><Icon d={I.close} size={18} /></button>
    </div>
    {pick ? <div className="grid5" style={{ marginTop: 10, gap: 6 }}>{MEALS.map((m) => <button key={m} className="mini" aria-pressed={m === meal1} style={m === meal1 ? { borderColor: MEAL_COL[m], color: MEAL_COL[m] } : undefined} onClick={() => { setMeal(m); setPick(false); }}><Icon d={MEAL_IC[m]} size={18} />{m}</button>)}</div> : null}
    <div className="tiles" style={{ marginTop: 14 }}>
      {tile(I.search, 'Search foods', 'Your library and recipes', 'linear-gradient(135deg,#6D28D9,#4F46E5 45%,#0EA5E9)', () => go('library'))}
      {tile(I.label, 'Nutrition label', 'Type values from the pack', 'linear-gradient(135deg,#FB923C,#F43F5E 55%,#BE185D)', () => go('label'), 'New', true)}
      {tile(I.barcode, 'Scan barcode', 'Your library, then Open Food Facts', 'linear-gradient(135deg,#14B8A6,#0EA5E9 55%,#2563EB)', () => go('scan'))}
      {tile(I.camera, 'Snap a meal', 'AI estimate, you confirm', 'linear-gradient(135deg,#EC4899,#A855F7 55%,#6366F1)', () => go('photo'))}
    </div>
    <button className="quick" style={{ marginTop: 10 }} onClick={() => go('quick')}><span className="qi" style={{ background: '#FEF3C7', color: '#D97706' }}><Icon d={I.bolt} size={18} /></span><span className="f1"><b>Quick add</b><span>Just calories and macros, no food item</span></span><Icon d={I.right} size={18} /></button>
    <div className="minis" style={{ marginTop: 10 }}>
      {[['Water', I.drop, () => go('water')], ['Weight', I.scale, () => go('weight', { add: 1 })], ['Waist', I.tape, () => go('body', { add: 'waist' })], ['Recipe', I.pot, () => go('recipe')]].map(([l, d, f]: any) => <button key={l} className="mini" onClick={f}><Icon d={d} size={18} />{l}</button>)}
    </div>
    {recents.length ? <div style={{ marginTop: 12 }}>
      <div className="row between" style={{ padding: '2px 2px 6px' }}><span className="h2" style={{ fontSize: 15 }}>Recent</span>{favList(app, foods).length ? <button className="link" onClick={() => go('library', { tab: 'fav' })}>Favourites</button> : null}</div>
      {recents.map((d) => <div key={d.id} className="rc">
        <span className="rci" style={{ background: MEAL_COL[d.meal] + '1F', color: MEAL_COL[d.meal] }}><Icon d={MEAL_IC[d.meal] || I.apple} size={16} /></span>
        <div className="f1"><div className="rcn">{d.name}</div><div className="rcs">{C.fmtX(d.qty)} {d.unit}</div></div>
        <span className="num b">{C.fmtE(d.kcal, u)}</span>
        <button className="rca" aria-label={'Add ' + d.name + ' again to ' + meal1} onClick={() => relog(d)}><Icon d={I.plus} size={16} /></button>
      </div>)}
    </div> : null}
  </Sheet>;
}

function MealPick({ meal, setMeal }: any) {
  return <div className="grid5" style={{ gap: 6 }}>{MEALS.map((m) => <button key={m} className="mini" aria-pressed={m === meal} style={m === meal ? { borderColor: MEAL_COL[m], color: MEAL_COL[m], background: MEAL_COL[m] + '14' } : undefined} onClick={() => setMeal(m)}><Icon d={MEAL_IC[m]} size={18} />{m}</button>)}</div>;
}

/** Quick add: calories (and optional macros) with no food item. */
export function QuickAdd() {
  const app = useApp(), u = app.units;
  const [meal, setMeal] = useState(app.params.meal || defaultMeal());
  const [f, setF] = useState<any>({ name: '', e: null, p: null, c: null, f: null, fib: null });
  const ok = f.e != null && f.e >= 0 && f.e <= C.toEnergy(20000, u);
  const save = async () => {
    await app.save('diary', { date: app.date, meal, food_id: '', name: f.name.trim() || 'Quick add', qty: 1, unit: 'entry', grams: '', kcal: Math.round(C.fromEnergy(f.e, u) * 10) / 10, p: f.p, c: f.c, f: f.f, fib: f.fib, origin: 'quick', logged_at: new Date().toISOString() });
    app.toast('Added to ' + meal); app.nav('diary');
  };
  return <div className="col gap12">
    <MealPick meal={meal} setMeal={setMeal} />
    <div className="card col gap12">
      <TextField label="Label (optional)" id="qa-name" value={f.name} onChange={(v: string) => setF({ ...f, name: v })} placeholder="e.g. Office merienda" />
      <NumField label={'Energy (' + u.en + ')'} id="qa-kcal" value={f.e} onChange={(v: number) => setF({ ...f, e: v })} unit={u.en} min={0} />
      <div className="grid2">{[['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat'], ['fib', 'Fiber']].map(([k, l]) => <NumField key={k} label={l} id={'qa-' + k} value={f[k]} onChange={(v: number) => setF({ ...f, [k]: v })} unit="g" min={0} />)}</div>
      <div className="lbl sm">Leave a macro blank if you don't know it. It's saved as unknown, not 0.</div>
    </div>
    <button className="btn" disabled={!ok} onClick={save}>Log to {meal}</button>
  </div>;
}

const LF: [string, string, string, boolean][] = [['p', 'Protein', 'g', false], ['c', 'Carbohydrates', 'g', false], ['f', 'Total fat', 'g', false], ['fib', 'Fiber', 'g', false], ['sugar', 'Sugars', 'g', true], ['satfat', 'Saturated fat', 'g', true], ['sodium', 'Sodium', 'mg', false]];

/** Nutrition label: type the values from the pack, choose how much you ate, log it (and optionally save the food). */
export function Label() {
  const app = useApp(), u = app.units;
  const [meal, setMeal] = useState(app.params.meal || defaultMeal());
  const [v, setV] = useState<any>({ name: '', brand: '', serving: null, perPack: null, basis: 'serving', e: null, p: null, c: null, f: null, fib: null, sugar: null, satfat: null, sodium: null });
  const [mode, setMode] = useState('servings');
  const [amt, setAmt] = useState<number | null>(1);
  const [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState(false);
  const set = (k: string, x: any) => setV({ ...v, [k]: x });
  const perG = v.basis === 'serving' ? v.serving : 100;               // grams the typed values refer to
  const eaten = mode === 'servings' ? (amt || 0) * (v.serving || 0) : amt || 0;
  const valid = v.name.trim() && v.e != null && perG > 0 && eaten > 0 && (v.basis === '100g' || v.serving > 0) && (mode === 'grams' || v.serving > 0);
  const k = perG > 0 ? eaten / perG : 0;
  const nut = (key: string) => (v[key] == null ? null : v[key] * k);
  const kcalEaten = v.e == null ? null : C.fromEnergy(v.e, u) * k;
  const per100 = (key: string) => (v[key] == null || !(perG > 0) ? null : Math.round((v[key] / perG) * 100 * 1000) / 1000);
  const r1 = (x: number | null) => (x == null ? null : Math.round(x * 10) / 10);
  const step = mode === 'servings' ? 0.5 : 10;
  const save = async () => {
    setBusy(true);
    try {
      const name = (v.brand.trim() ? v.brand.trim() + ' ' : '') + v.name.trim();
      let food_id = '';
      if (keep) {
        const food = await app.save('foods', { name, kind: 'prepared', ref_qty: 100, ref_unit: 'g', kcal: v.e == null ? null : Math.round((C.fromEnergy(v.e, u) / perG) * 100 * 10) / 10, p: per100('p'), c: per100('c'), f: per100('f'), fib: per100('fib'), sugar: per100('sugar'), satfat: per100('satfat'), sodium: per100('sodium'), custom_name: v.serving > 0 ? 'serving' : '', custom_g: v.serving > 0 ? v.serving : null, origin: 'label', barcode: app.params.barcode ? 'ean:' + app.params.barcode : '', fav: false });
        food_id = food && food.id ? food.id : '';
      }
      await app.save('diary', { date: app.date, meal, food_id, name, qty: mode === 'servings' ? amt : eaten, unit: mode === 'servings' ? 'serving' : 'g', grams: r1(eaten), kcal: r1(kcalEaten), p: r1(nut('p')), c: r1(nut('c')), f: r1(nut('f')), fib: r1(nut('fib')), origin: 'label', logged_at: new Date().toISOString() });
      app.toast(name + ' added to ' + meal); app.nav('diary');
    } finally { setBusy(false); }
  };
  const field = (key: string, l: string, unit: string, sub: boolean) => <label key={key} className={'nf' + (sub ? ' sub' : '')}><span>{l}</span><span className="nfin"><input type="number" inputMode="decimal" min="0" aria-label={l + ' in ' + unit} placeholder="—" value={v[key] == null ? '' : v[key]} onChange={(e: any) => set(key, e.target.value === '' ? null : Math.max(0, Number(e.target.value)))} /><em>{unit}</em></span></label>;
  return <div className="col gap12">
    {app.params.barcode ? <div className="lbl sm">Barcode <span className="num b">{app.params.barcode}</span> will be saved with this food, so the next scan finds it.</div> : null}
    <div className="card col gap8" style={{ padding: 12 }}>
      <TextField label="Product name" id="lb-name" value={v.name} onChange={(x: string) => set('name', x)} placeholder="e.g. Crackers, original" />
      <TextField label="Brand (optional)" id="lb-brand" value={v.brand} onChange={(x: string) => set('brand', x)} placeholder="e.g. Rebisco" />
      <div className="grid2"><NumField label="Serving size" id="lb-serving" value={v.serving} onChange={(x: number) => set('serving', x)} unit="g" min={0} /><NumField label="Servings per pack" id="lb-perpack" value={v.perPack} onChange={(x: number) => set('perPack', x)} min={0} /></div>
    </div>
    <Segs label="The label values are" items={[['serving', 'Values per serving'], ['100g', 'Per 100 g']]} value={v.basis} onPick={(x: string) => set('basis', x)} />
    <div className="nlabel">
      <div className="lhd"><b>Nutrition Facts</b><span>{v.basis === 'serving' ? (v.serving ? 'per ' + C.fmtX(v.serving) + ' g serving' : 'per serving') : 'per 100 g'}</span></div>
      <label className="nf kcal"><span>Calories</span><span className="nfin" style={{ borderColor: 'var(--acc)' }}><input id="lb-kcal" type="number" inputMode="decimal" min="0" aria-label={'Energy in ' + u.en} placeholder="—" value={v.e == null ? '' : v.e} onChange={(e: any) => set('e', e.target.value === '' ? null : Math.max(0, Number(e.target.value)))} /><em>{u.en}</em></span></label>
      <div className="ngrid">{LF.map(([key, l, unit, sub]) => field(key, l, unit, sub))}</div>
      <div className="lbl xs" style={{ marginTop: 6 }}>Leave a value blank if it isn't on the label. It's saved as unknown, not 0.</div>
    </div>
    {v.basis === 'serving' && !(v.serving > 0) ? <div className="warn">Enter the serving size in grams so the values can be scaled.</div> : null}
    <div className="card col gap12" style={{ padding: 13 }}>
      <div className="row between"><span className="sb" style={{ fontSize: 14 }}>How much did you eat?</span><div style={{ width: 150 }}><Segs small label="Amount in" items={[['servings', 'Servings'], ['grams', 'Grams']]} value={mode} onPick={(x: string) => { setMode(x); setAmt(x === 'servings' ? 1 : v.serving || 100); }} /></div></div>
      <div className="row between">
        <div className="stp"><button aria-label="Less" onClick={() => setAmt(Math.max(0, Math.round(((amt || 0) - step) * 100) / 100))}><Icon d={I.minus} size={18} /></button><input id="lb-amt" type="number" inputMode="decimal" aria-label={mode === 'servings' ? 'Servings eaten' : 'Grams eaten'} value={amt == null ? '' : amt} onChange={(e: any) => setAmt(e.target.value === '' ? null : Math.max(0, Number(e.target.value)))} /><button aria-label="More" onClick={() => setAmt(Math.round(((amt || 0) + step) * 100) / 100)}><Icon d={I.plus} size={18} /></button></div>
        <span className="h2" style={{ color: 'var(--mut)' }}>{mode === 'servings' ? (v.serving > 0 ? '= ' + C.fmtX(eaten) + ' g' : '') : v.serving > 0 ? '= ' + C.fmtX(eaten / v.serving) + ' servings' : ''}</span>
      </div>
      {v.perPack > 0 && v.serving > 0 ? <div className="chips">{[['1 serving', v.serving], ['Half pack', (v.perPack * v.serving) / 2], ['Whole pack', v.perPack * v.serving]].map(([l, g]: any) => <button key={l} className="chip s" onClick={() => { setMode('grams'); setAmt(Math.round(g * 10) / 10); }}>{l}</button>)}</div> : null}
      <div className="res" aria-live="polite">{[[kcalEaten == null ? '—' : C.fmtE(kcalEaten, u), u.en], [nut('p') == null ? '—' : C.fmt1(nut('p')), 'protein'], [nut('c') == null ? '—' : C.fmt1(nut('c')), 'carbs'], [nut('f') == null ? '—' : C.fmt1(nut('f')), 'fat']].map(([x, l]) => <div key={l}><b className="num">{x}</b><span>{l}</span></div>)}</div>
    </div>
    <MealPick meal={meal} setMeal={setMeal} />
    <button className="chk" role="checkbox" aria-checked={keep} onClick={() => setKeep(!keep)}><span className={'cb' + (keep ? ' on' : '')}>{keep ? <Icon d={I.check} size={14} /> : null}</span>Save to my foods for next time</button>
    <button className="btn" id="lb-log" disabled={!valid || busy} onClick={save}>Log to {meal}</button>
  </div>;
}
