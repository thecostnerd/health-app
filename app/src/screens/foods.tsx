// v0.12 Foods page (Log → Foods): browse, search, filter, sort and manage the shared food library, with multi-select.
// Food details: icon (changeable), nutrition per serving, how often you use it, Log / Plan / Edit.
import { h, Fragment, useState, useEffect } from '../react.js';
import { useApp, useRows, favList, toggleFav } from '../store.js';
import { Icon, I, Sheet, FoodIcon, MEALS } from '../ui.js';
import * as db from '../db.js';
import * as C from '../calc.js';
import { LogSwitch } from './plan.js';
import { defaultMeal } from './food.js';
import { SelHead, ActBar, Tick, useLongPress, DayPicker, MealChips, removeWithUndo } from './multi.js';
import { ICON_KEYS, foodIconSvg, guessIcon } from '../foodicons.js';

export const servingG = (f: any) => Number(f.piece_g || f.custom_g || f.serving_g || f.ref_qty || 100);
export const servingLabel = (f: any) => f.piece_g ? '1 piece' : f.custom_g && f.custom_name ? '1 ' + f.custom_name : C.fmt0(servingG(f)) + ' ' + (f.ref_unit || 'g');
const diaryRow = (f: any, date: string, meal: string, grams = servingG(f)) => { const piece = !!f.piece_g; return { date, meal, food_id: f.id, name: f.name, qty: piece ? Math.round((grams / f.piece_g) * 100) / 100 : grams, unit: piece ? 'piece' : (f.ref_unit || 'g'), grams, ...C.portion(f, grams) }; };

/** Log or plan foods (one serving each) on one or several days. */
export function LogFoodsSheet({ open, foods, plan = false, onClose, onDone }: any) {
  const app = useApp(), u = app.units; const [days, setDays] = useState<string[]>([]); const [meal, setMeal] = useState('');
  const m = meal || defaultMeal(), ds = days.length ? days : [plan ? C.addDays(C.today(), 1) : app.date];
  const tot = (foods || []).reduce((a: number, f: any) => a + (C.portion(f, servingG(f)).kcal || 0), 0);
  const close = () => { setDays([]); setMeal(''); onClose(); };
  const go = async () => { const now = new Date().toISOString(), rows: any[] = [];
    for (const d of ds) for (const f of foods) { const r = diaryRow(f, d, m); rows.push(plan ? { ...r, status: 'planned' } : { ...r, origin: f.origin === 'recipe' ? 'recipe' : f.origin || 'manual', logged_at: now }); }
    await db.saveMany(plan ? 'meal_plan' : 'diary', app.profileId, rows);
    app.toast((plan ? 'Planned ' : 'Logged ') + foods.length + ' food' + (foods.length === 1 ? '' : 's') + (ds.length > 1 ? ' on ' + ds.length + ' days' : '') + ' · ' + m); close(); onDone && onDone(); };
  return <Sheet open={open} onClose={close} title={(plan ? 'Plan ' : 'Log ') + (foods || []).length + ' food' + ((foods || []).length === 1 ? '' : 's')}>
    <div className="col gap12">
      <div className="lbl sm">{(foods || []).slice(0, 3).map((f: any) => f.name).join(', ')}{(foods || []).length > 3 ? ' and ' + ((foods || []).length - 3) + ' more' : ''} · 1 serving each</div>
      <DayPicker value={ds} onChange={setDays} anchor={ds[0]} multi={plan} presets={plan} max={plan ? '' : C.today()} />
      <MealChips value={m} onChange={setMeal} />
      <button className="btn" onClick={go}>{plan ? 'Plan for ' + ds.length + ' day' + (ds.length === 1 ? '' : 's') : 'Log to ' + m} · {C.fmtE(tot * (plan ? ds.length : 1), u)} {u.en}</button>
    </div></Sheet>;
}

export function Foods() {
  const app = useApp(), u = app.units, pid = app.profileId, foods = useRows('foods', pid), diary = useRows('diary', pid);
  const [q, setQ] = useState(''); const [flt, setFlt] = useState('all'); const [sort, setSort] = useState('used');
  const [sel, setSel] = useState<string[] | null>(null); const [sheet, setSheet] = useState(''); const [add, setAdd] = useState(false);
  useEffect(() => { app.setHead(sel ? null : <><button className="hdl" onClick={() => setSel([])}>Select</button><button className="hdplus" aria-label="New food" onClick={() => setAdd(true)}><Icon d={I.plus} size={20} /></button></>); }, [sel == null]);
  const lp = useLongPress(() => {});
  if (!foods || !diary) return null;
  const favs = favList(app, foods), used: Record<string, number> = {}, last: Record<string, string> = {};
  diary.forEach((d) => { if (d.deleted || !d.food_id) return; used[d.food_id] = (used[d.food_id] || 0) + 1; if (!last[d.food_id] || d.date > last[d.food_id]) last[d.food_id] = d.date; });
  const all = foods.filter((f) => !f.deleted);
  const F: Record<string, (f: any) => boolean> = { all: () => true, fav: (f) => favs.includes(f.id), recipe: (f) => f.origin === 'recipe', scanned: (f) => !!f.barcode, mine: (f) => f.profile_id === pid };
  const list = all.filter((f) => F[flt](f) && (!q || String(f.name).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => sort === 'az' ? String(a.name).localeCompare(String(b.name)) : sort === 'new' ? String(b.updated_at || '').localeCompare(String(a.updated_at || '')) : sort === 'kcal' ? (C.portion(b, servingG(b)).kcal || 0) - (C.portion(a, servingG(a)).kcal || 0) : (used[b.id] || 0) - (used[a.id] || 0) || String(a.name).localeCompare(String(b.name)));
  const picked = sel ? all.filter((f) => sel.includes(f.id)) : [];
  const tog = (id: string) => setSel((s) => (s || []).includes(id) ? (s || []).filter((x) => x !== id) : (s || []).concat([id]));
  const SORTS: [string, string][] = [['used', 'Most used'], ['az', 'A–Z'], ['new', 'Recently added'], ['kcal', 'Calories']];
  return <div className="col gap12">
    <LogSwitch on="foods" />
    <label className="srch"><Icon d={I.search} size={17} /><input value={q} placeholder={'Search your ' + all.length + ' foods'} aria-label="Search your foods" onChange={(e: any) => setQ(e.target.value)} /></label>
    <div className="chipsrow">{([['all', 'All'], ['fav', '★ Favourites'], ['recipe', 'Recipes'], ['scanned', 'Scanned'], ['mine', 'Mine']] as [string, string][]).map(([k, l]) => <button key={k} className={flt === k ? 'on' : ''} aria-pressed={flt === k} onClick={() => setFlt(k)}>{l}</button>)}</div>
    <div className="row between"><span className="lbl sm">{list.length} food{list.length === 1 ? '' : 's'}</span>
      <label className="sortsel"><Icon d={I.sort} size={14} /><select value={sort} aria-label="Sort" onChange={(e: any) => setSort(e.target.value)}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label></div>
    {list.length ? <div className="card flist">{list.map((f) => { const on = !!sel && sel.includes(f.id), n = C.portion(f, servingG(f));
      return <button key={f.id} className={'frow' + (on ? ' selon' : '')} aria-pressed={sel ? on : undefined}
        onPointerDown={lp.onPointerDown} onPointerUp={lp.onPointerUp} onPointerLeave={lp.onPointerLeave} onPointerCancel={lp.onPointerCancel} onContextMenu={lp.onContextMenu}
        onClick={() => { if (lp.wasLong()) { setSel((s) => Array.from(new Set((s || []).concat([f.id])))); return; } sel ? tog(f.id) : app.nav('fooddetail', { id: f.id }); }}>
        {sel ? <Tick on={on} /> : null}<FoodIcon name={f.name} food={f} size={42} />
        <div className="f1"><div className="frn">{f.name}{favs.includes(f.id) ? <span className="fstar"> ★</span> : null}</div>
          <div className="lbl xs">{f.origin === 'recipe' ? 'Recipe · ' : f.barcode ? 'Scanned · ' : ''}{servingLabel(f)}{used[f.id] ? ' · used ' + used[f.id] + '×' : ''}</div></div>
        <div className="frk num">{C.fmtE(n.kcal, u)}<span>{u.en}</span></div></button>; })}</div>
      : <div className="card empty"><div className="sb">No foods here yet</div><div className="sm" style={{ marginTop: 6 }}>{q ? 'Nothing matches “' + q + '”.' : 'Foods you add, scan or save as recipes appear here.'}</div></div>}
    {sel ? <><SelHead n={picked.length} onAll={() => setSel(picked.length === list.length ? [] : list.map((f) => f.id))} allOn={!!list.length && picked.length === list.length} onCancel={() => setSel(null)} />
      <ActBar items={[[I.plus, 'Log', () => setSheet('log'), false, !picked.length], [I.cal, 'Plan', () => setSheet('plan'), false, !picked.length],
        [I.star, 'Favourite', async () => { const cur = favList(app, foods), allOn = picked.every((f) => cur.includes(f.id)); await app.patchProfile({ favs: JSON.stringify(allOn ? cur.filter((x) => !picked.some((f) => f.id === x)) : Array.from(new Set(cur.concat(picked.map((f) => f.id))))) }); app.toast(allOn ? 'Removed from favourites' : 'Added to favourites'); setSel(null); }, false, !picked.length],
        [I.pot, 'Recipe', () => { setSel(null); app.nav('recipe', { items: picked.map((f) => ({ food_id: f.id, qty: servingG(f), unit: 'g' })) }); }, false, !picked.length],
        [I.trash, 'Delete', async () => { await removeWithUndo(app, 'foods', picked, picked.length + ' food' + (picked.length === 1 ? '' : 's')); setSel(null); }, true, !picked.length]]} /></> : null}
    <LogFoodsSheet open={sheet === 'log' || sheet === 'plan'} plan={sheet === 'plan'} foods={picked} onClose={() => setSheet('')} onDone={() => setSel(null)} />
    <Sheet open={add} onClose={() => setAdd(false)} title="New food">
      <div className="col gap8">{([[I.edit, 'Type it in', 'Name, serving and nutrition', () => app.nav('food', { kind: 'prepared' })], [I.pot, 'Recipe', 'Build from ingredients', () => app.nav('recipe')], [I.barcode, 'Scan a barcode', 'Packaged food', () => app.nav('scan')], [I.label, 'Nutrition label', 'Type it from the pack', () => app.nav('label')]] as [string, string, string, () => void][]).map(([ic, t, d, fn]) =>
        <button key={t} className="li" onClick={() => { setAdd(false); fn(); }}><span className="nfi"><Icon d={ic} size={18} /></span><span className="f1"><b>{t}</b><span className="lbl xs" style={{ display: 'block' }}>{d}</span></span><Icon d={I.right} size={16} /></button>)}</div>
    </Sheet>
  </div>;
}

/** Choose an icon for a food (saved on the food, shared). */
export function IconPicker({ open, food, onClose }: any) {
  const app = useApp();
  if (!food) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  const cur = guessIcon(food.name, food);
  return <Sheet open={open} onClose={onClose} title="Choose an icon">
    <div className="lbl sm" style={{ marginBottom: 10 }}>Picked from the name automatically. Change it any time.</div>
    <div className="icgrid">{ICON_KEYS.map((k) => <button key={k} className={k === cur ? 'on' : ''} aria-label={k} aria-pressed={k === cur} onClick={async () => { await app.save('foods', { ...food, icon: k }); onClose(); }} dangerouslySetInnerHTML={{ __html: foodIconSvg(k, 46) }} />)}</div>
    {food.icon ? <button className="btn2" style={{ width: '100%', marginTop: 12 }} onClick={async () => { await app.save('foods', { ...food, icon: '' }); onClose(); }}>Pick automatically again</button> : null}
  </Sheet>;
}

export function FoodDetail() {
  const app = useApp(), u = app.units, pid = app.profileId, foods = useRows('foods', pid), diary = useRows('diary', pid);
  const [ic, setIc] = useState(false); const [sheet, setSheet] = useState('');
  const f = (foods || []).find((x) => x.id === app.params.id);
  useEffect(() => { app.setHead(f ? <button className="hdl" onClick={() => app.nav(f.origin === 'recipe' ? 'recipe' : 'food', { id: f.id })}>Edit</button> : null); }, [f && f.id]);
  if (!foods || !diary) return null;
  if (!f) return <div className="card empty"><div className="sb">This food was deleted</div></div>;
  const g = servingG(f), n = C.portion(f, g), favs = favList(app, foods), fav = favs.includes(f.id);
  const uses = diary.filter((d) => !d.deleted && d.food_id === f.id), last = uses.map((d) => d.date).sort().pop();
  return <div className="col gap12">
    <div className="fdh"><button className="fdic" aria-label="Change icon" onClick={() => setIc(true)}><FoodIcon name={f.name} food={f} size={96} /></button>
      <button className="link sm" onClick={() => setIc(true)}>Change icon</button>
      <div className="fdn">{f.name}</div>
      <div className="lbl sm">{f.origin === 'recipe' ? 'Recipe' : f.kind === 'ingredient' ? 'Ingredient' : f.barcode ? 'Packaged (scanned)' : 'Prepared food'} · {servingLabel(f)}{f.piece_g || f.custom_g ? ' (' + C.fmt0(g) + ' ' + (f.ref_unit || 'g') + ')' : ''}</div>
      <div className="chipsrow" style={{ justifyContent: 'center' }}><button className={fav ? 'on' : ''} aria-pressed={fav} onClick={() => toggleFav(app, foods, f.id)}>★ {fav ? 'Favourite' : 'Add to favourites'}</button>{uses.length ? <span className="chipi">Used {uses.length}× · last {C.fmtDate(last!)}</span> : null}</div></div>
    <div className="fdg"><div><b className="num">{C.fmtE(n.kcal, u)}</b><span>{u.en}</span></div><div><b className="num" style={{ color: 'var(--pro)' }}>{C.fmt0(n.p)} g</b><span>protein</span></div><div><b className="num" style={{ color: 'var(--carb)' }}>{C.fmt0(n.c)} g</b><span>carbs</span></div><div><b className="num" style={{ color: 'var(--fat)' }}>{C.fmt0(n.f)} g</b><span>fat · fiber {n.fib == null ? '?' : C.fmt1(n.fib)} g</span></div></div>
    <div className="row" style={{ gap: 8 }}><button className="btn f1" onClick={() => app.nav('add', { foodId: f.id, meal: defaultMeal() })}><Icon d={I.plus} size={18} />Log</button><button className="btn2 f1" onClick={() => setSheet('plan')}><Icon d={I.cal} size={18} />Plan</button></div>
    <div className="lbl sm" style={{ textAlign: 'center' }}>Per {C.fmt0(f.ref_qty)} {f.ref_unit || 'g'}: {C.fmtE(f.kcal, u)} {u.en} · in your shared library</div>
    <IconPicker open={ic} food={f} onClose={() => setIc(false)} />
    <LogFoodsSheet open={sheet === 'plan'} plan foods={[f]} onClose={() => setSheet('')} />
  </div>;
}
export { MEALS };
