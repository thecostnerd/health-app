import { h, useState } from '../react.js';
import { useApp, useRows, favList } from '../store.js';
import { Icon, I, MEALS, MEAL_IC, MEAL_COL, Sheet, Segs, NumField, TextField, NumInput } from '../ui.js';
import { defaultMeal } from './food.js';
import * as C from '../calc.js';

/** The + sheet: pick the meal, find the food (search first), or re-add something recent. Body logging sits at the bottom. */
export function LogSheet({ open, meal: m0, onClose }: any) {
  const app = useApp(), u = app.units, diary = useRows('diary', app.profileId), foods = useRows('foods', app.profileId);
  const [meal, setMeal] = useState('');
  const [tab, setTab] = useState('recent');
  const meal1 = meal || m0 || defaultMeal();
  const close = () => { setMeal(''); setTab('recent'); onClose(); };
  const go = (s: string, p: any = {}) => { setMeal(''); setTab('recent'); onClose(); app.nav(s, { meal: meal1, ...p }); };
  const recents: any[] = []; const seen: Record<string, 1> = {};
  (diary || []).slice().sort((a, b) => String(b.logged_at).localeCompare(String(a.logged_at))).forEach((d) => { const k = d.food_id || 'q:' + d.name; if (seen[k] || recents.length >= 3) return; seen[k] = 1; recents.push(d); });
  const favIds = favList(app, foods), favs = (foods || []).filter((f) => favIds.includes(f.id)).slice(0, 3);
  const relog = async (d: any) => {
    await app.save('diary', { ...d, id: undefined, date: app.date, meal: meal1, logged_at: new Date().toISOString() });
    app.toast(d.name + ' added to ' + meal1);
  };
  const WAYS: [string, string, string, string, () => void][] = [
    ['Scan', 'barcode', I.barcode, 'linear-gradient(145deg,#5EEAD4,#0EA5E9 60%,#2563EB)', () => go('scan')],
    ['Snap', 'AI photo', I.camera, 'linear-gradient(145deg,#F9A8D4,#A855F7 60%,#6366F1)', () => go('photo')],
    ['Label', 'pack values', I.label, 'linear-gradient(145deg,#FDBA74,#F43F5E 60%,#BE185D)', () => go('label')],
    ['Quick', 'kcal only', I.bolt, 'linear-gradient(145deg,#FDE68A,#F59E0B 60%,#EA580C)', () => go('quick')],
    ['Recipe', 'build one', I.pot, 'linear-gradient(145deg,#BBF7D0,#22C55E 60%,#0F766E)', () => go('recipe')],
  ];
  return <Sheet open={open} onClose={close} title="">
    <div className="row between" style={{ marginTop: -6 }}>
      <div><div className="lbl sm">Add to · {app.date === C.today() ? 'Today' : C.fmtDate(app.date)}</div><div className="h2" style={{ fontSize: 21 }}>What did you eat?</div></div>
      <button className="ib2" aria-label="Close" onClick={close}><Icon d={I.close} size={18} /></button>
    </div>
    <div className="mseg" role="radiogroup" aria-label="Meal">{MEALS.map((m) => <button key={m} role="radio" aria-checked={m === meal1} className={'ms' + (m === meal1 ? ' on' : '')} style={{ '--mc': MEAL_COL[m] } as any} onClick={() => setMeal(m)}><Icon d={MEAL_IC[m]} size={18} /><span>{m}</span></button>)}</div>
    <button className="sbar" onClick={() => go('library')}><Icon d={I.search} size={20} /><span>Search foods &amp; recipes</span></button>
    <div className="ways">{WAYS.map(([t, sub, icon, grad, f]) => <button key={t} className="way" onClick={f} aria-label={t + ': ' + sub}><span className="wayi" style={{ background: grad }}><i /><Icon d={icon} size={24} /></span><b>{t}</b><span>{sub}</span></button>)}</div>
    <div className="seg2"><button className={tab === 'recent' ? 'on' : ''} aria-pressed={tab === 'recent'} onClick={() => setTab('recent')}>Recent</button><button className={tab === 'fav' ? 'on' : ''} aria-pressed={tab === 'fav'} onClick={() => setTab('fav')}>Favourites</button><button className="see" onClick={() => go('library', tab === 'fav' ? { tab: 'fav' } : {})}>See all</button></div>
    {tab === 'recent' ? (recents.length ? <div className="reclist">{recents.map((d) => <div key={d.id} className="rc">
        <span className="rci" style={{ background: MEAL_COL[d.meal] + '1F', color: MEAL_COL[d.meal] }}><Icon d={MEAL_IC[d.meal] || I.apple} size={16} /></span>
        <div className="f1"><div className="rcn">{d.name}</div><div className="rcs">{C.fmtX(d.qty)} {d.unit} · {C.fmtE(d.kcal, u)} {u.en}</div></div>
        <button className="rca" aria-label={'Add ' + d.name + ' again to ' + meal1} onClick={() => relog(d)}><Icon d={I.plus} size={18} /></button>
      </div>)}</div> : <div className="lbl sm recempty">Foods you log show up here for one-tap re-adding.</div>)
      : (favs.length ? <div className="reclist">{favs.map((f) => <div key={f.id} className="rc">
        <span className="rci" style={{ background: 'var(--accSoft)', color: 'var(--acc)' }}><Icon d={I.star} size={16} /></span>
        <div className="f1"><div className="rcn">{f.name}</div><div className="rcs">{C.fmtE(f.kcal, u)} {u.en} per {f.ref_qty} {f.ref_unit}</div></div>
        <button className="rca" aria-label={'Choose an amount of ' + f.name} onClick={() => go('add', { foodId: f.id })}><Icon d={I.plus} size={18} /></button>
      </div>)}</div> : <div className="lbl sm recempty">Star foods in your library to keep them here.</div>)}
    <div className="trk"><span>Also track</span>{[['Water', I.drop, '#0EA5B7', () => go('water')], ['Weight', I.scale, '#1FA97A', () => go('weight', { add: 1 })], ['Waist', I.tape, '#E0679A', () => go('body', { add: 'waist' })]].map(([l, d, c, f]: any) => <button key={l} className="tp" onClick={f}><span style={{ color: c, display: 'grid' }}><Icon d={d} size={17} /></span>{l}</button>)}</div>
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
  const field = (key: string, l: string, unit: string, sub: boolean) => <label key={key} className={'nf' + (sub ? ' sub' : '')}><span>{l}</span><span className="nfin"><NumInput className="" label={l + ' in ' + unit} placeholder="—" value={v[key]} onChange={(n: any) => set(key, n == null ? null : Math.max(0, n))} /><em>{unit}</em></span></label>;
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
      <label className="nf kcal"><span>Calories</span><span className="nfin" style={{ borderColor: 'var(--acc)' }}><NumInput className="" id="lb-kcal" label={'Energy in ' + u.en} placeholder="—" value={v.e} onChange={(n: any) => set('e', n == null ? null : Math.max(0, n))} /><em>{u.en}</em></span></label>
      <div className="ngrid">{LF.map(([key, l, unit, sub]) => field(key, l, unit, sub))}</div>
      <div className="lbl xs" style={{ marginTop: 6 }}>Leave a value blank if it isn't on the label. It's saved as unknown, not 0.</div>
    </div>
    {v.basis === 'serving' && !(v.serving > 0) ? <div className="warn">Enter the serving size in grams so the values can be scaled.</div> : null}
    <div className="card col gap12" style={{ padding: 13 }}>
      <div className="row between"><span className="sb" style={{ fontSize: 14 }}>How much did you eat?</span><div style={{ width: 150 }}><Segs small label="Amount in" items={[['servings', 'Servings'], ['grams', 'Grams']]} value={mode} onPick={(x: string) => { setMode(x); setAmt(x === 'servings' ? 1 : v.serving || 100); }} /></div></div>
      <div className="row between">
        <div className="stp"><button aria-label="Less" onClick={() => setAmt(Math.max(0, Math.round(((amt || 0) - step) * 100) / 100))}><Icon d={I.minus} size={18} /></button><NumInput className="" id="lb-amt" label={mode === 'servings' ? 'Servings eaten' : 'Grams eaten'} value={amt} onChange={(n: any) => setAmt(n == null ? null : Math.max(0, n))} /><button aria-label="More" onClick={() => setAmt(Math.round(((amt || 0) + step) * 100) / 100)}><Icon d={I.plus} size={18} /></button></div>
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
