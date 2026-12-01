import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn, parseJSON } from '../store.js';
import { Icon, I, Bars, MEAL_IC, MEAL_COL, MEALS } from '../ui.js';
import * as C from '../calc.js';

const CARDS = [['steps', 'Steps'], ['sleep', 'Sleep'], ['water', 'Water'], ['weight', 'Weight'], ['waist', 'Waist'], ['week', 'Calories, last 7 days']];

/** Week strip: the 7 days around the selected date, each with a dot for how that day went. Calendar button picks any date. */
export function DateBar() {
  const app = useApp(), t = C.today(), pid = app.profileId;
  const diary = useRows('diary', pid), targets = useRows('targets', pid);
  let end = C.addDays(app.date, 3); if (end > t) end = t;
  const days = C.dateRange(C.addDays(end, -6), end);
  const state = (d: string) => {
    if (!diary || !targets) return '';
    const items = diary.filter((x) => x.date === d); if (!items.length) return '';
    const r = C.sumNut(items).kcal / targetsOn(targets, d).kcal;
    return r > 1.1 ? 'over' : r >= 0.85 ? 'ok' : 'lo';
  };
  const NAMES: any = { ok: 'on target', over: 'over budget', lo: 'under budget' };
  return <div className="week" role="group" aria-label="Pick a day">
    {days.map((d) => { const s = state(d), on = d === app.date; return <button key={d} className={'wd' + (on ? ' on' : '')} aria-pressed={on} aria-label={C.fmtDay(d) + ' ' + C.fmtDate(d) + (s ? ', ' + NAMES[s] : '')} onClick={() => app.setDate(d)}>
      <span>{C.fmtDay(d).slice(0, 1)}</span><b>{Number(d.slice(8))}</b><em className={s} /></button>; })}
    <label className="wcal" aria-label="Pick a date from the calendar"><Icon d={I.cal} size={18} /><input type="date" value={app.date} max={t} onChange={(e: any) => e.target.value && app.setDate(e.target.value)} /></label>
  </div>;
}

/** Calories hero card. */
export function Hero({ tot, tg, burned = null, onClick }: any) {
  const app = useApp(), u = app.units;
  const left = tg.kcal - tot.kcal, used = tg.kcal > 0 ? tot.kcal / tg.kcal : 0;
  const status = used > 1 ? 'Over budget' : used >= 0.9 ? 'Near budget' : 'Under budget';
  return <button className="hero" onClick={onClick} aria-label={'Calories: ' + C.fmtE(Math.abs(left), u) + ' ' + u.en + (left >= 0 ? ' left' : ' over') + '. Open diary'}>
    <div className="row between" style={{ position: 'relative' }}><span className="hlab"><Icon d={I.flame} size={15} />{left >= 0 ? 'Calories left' : 'Over budget by'}</span><span className="hpill">Budget {C.fmtE(tg.kcal, u)}</span></div>
    <div className="row between" style={{ alignItems: 'flex-end', position: 'relative' }}>
      <div className="hnum num">{C.fmtE(Math.abs(left), u)}<small>{u.en}</small></div>
      <div className="hside"><div><b className="num">{C.fmtE(tot.kcal, u)}</b><span>eaten</span></div>{burned != null ? <div><b className="num">{C.fmtE(burned, u)}</b><span>active</span></div> : null}</div>
    </div>
    <div className={'hbar' + (used > 1 ? ' over' : '')} role="img" aria-label={Math.round(used * 100) + '% of budget used'}><i style={{ width: Math.min(100, used * 100) + '%' }} /></div>
    <div className="hfoot" style={{ position: 'relative' }}><span>{Math.round(used * 100)}% of budget used{tot.partial.kcal ? ' · some items missing energy' : ''}</span><span className="sb">{tg.isDefault ? 'Default targets' : status}</span></div>
  </button>;
}

/** Macro tiles that fill from the bottom as you eat. */
export function MacroTiles({ tot, tg, onClick }: any) {
  const M = [['Protein', 'p', 'var(--pro)'], ['Carbs', 'c', 'var(--carb)'], ['Fat', 'f', 'var(--fat)'], ['Fiber', 'fib', 'var(--fib)']];
  return <div className="macros">{M.map(([l, k, col]) => { const v = tot[k] || 0, t = tg[k] || 1, left = t - v;
    return <button key={k} className="mc" style={{ '--c': col } as any} onClick={onClick} aria-label={l + ' ' + C.fmt0(v) + ' of ' + C.fmt0(t) + ' grams' + (tot.partial[k] ? ', partial' : '')}>
      <div className="mfill" style={{ height: Math.min(100, (v / t) * 100) + '%' }} />
      <div className="mtop">{l}</div>
      <div className="mval num">{C.fmt0(v)}<span>/{C.fmt0(t)}g</span></div>
      <div className="mleft" style={tot.partial[k] ? { color: 'var(--amber)' } : undefined}>{tot.partial[k] ? 'partial' : left > 0 ? C.fmt0(left) + 'g left' : left < -0.5 ? C.fmt0(-left) + 'g over' : 'done'}</div>
    </button>; })}</div>;
}

export function Home() {
  const app = useApp(), u = app.units, pid = app.profileId;
  const diary = useRows('diary', pid), targets = useRows('targets', pid), water = useRows('water', pid), weights = useRows('weights', pid), measures = useRows('measures', pid), steps = useRows('activity_daily', pid), sleep = useRows('sleep_daily', pid);
  const [edit, setEdit] = useState(false);
  const dash = parseJSON(app.profile.dash, {});
  const order: string[] = (dash.order || CARDS.map((c) => c[0])).filter((k: string) => CARDS.some((c) => c[0] === k));
  CARDS.forEach((c) => { if (!order.includes(c[0])) order.push(c[0]); });
  const hidden = dash.hidden || { waist: true };
  const saveDash = (d: any) => app.patchProfile({ dash: JSON.stringify(d) });
  const move = (k: string, dir: number) => { const o = order.slice(), i = o.indexOf(k), j = i + dir; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; saveDash({ order: o, hidden }); };
  const toggle = (k: string) => saveDash({ order, hidden: { ...hidden, [k]: !hidden[k] } });
  if (!diary || !targets) return null;

  const tg = targetsOn(targets, app.date);
  const day = diary.filter((d) => d.date === app.date);
  const tot = C.sumNut(day);
  const stepsOn = (d: string) => (steps || []).filter((s) => s.date === d).sort((a, b) => String(b.synced_at).localeCompare(String(a.synced_at)))[0];
  const st = stepsOn(app.date);
  const sl = (sleep || []).filter((s) => s.date === app.date)[0];
  const wts = (weights || []).slice().sort((a, b) => a.date.localeCompare(b.date)).filter((w) => w.date <= app.date);
  const lastW = wts[wts.length - 1];
  const weekAgo = wts.filter((w) => w.date <= C.addDays(lastW ? lastW.date : app.date, -7)).pop();
  const waist = (measures || []).filter((m) => m.site === 'waist' && m.date <= app.date).sort((a, b) => a.date.localeCompare(b.date));
  const wToday = (water || []).filter((w) => w.date === app.date).reduce((a, w) => a + Number(w.ml), 0);
  const d7 = C.dateRange(C.addDays(app.date, -6), app.date);
  const st7 = d7.map((d) => { const x = stepsOn(d); return x ? Number(x.steps) : null; });
  const st7v = st7.filter((v) => v != null) as number[];
  const last7 = d7.map((d) => ({ d, v: C.sumNut(diary.filter((x) => x.date === d)).kcal }));
  const glass = 250;

  const box = (k: string) => {
    switch (k) {
      case 'steps': return <button className="bx" onClick={() => app.nav('activity')}>
        <div className="bh"><span className="bi" style={{ background: 'color-mix(in srgb,var(--sky) 15%,transparent)', color: 'var(--sky)' }}><Icon d={I.feet} size={16} /></span>Steps</div>
        {st ? <div className="bv num">{C.fmt0(st.steps)}<span>/ {C.fmt0(tg.steps / 1000)}k</span></div> : <div className="bv" style={{ color: 'var(--mut)' }}>—</div>}
        {st7v.length ? <div className="spark" aria-hidden="true">{st7.map((v, i) => <i key={i} style={{ height: Math.max(8, ((v || 0) / Math.max(tg.steps, ...st7v)) * 100) + '%', background: i === 6 ? 'var(--sky)' : 'color-mix(in srgb,var(--sky) 30%,transparent)' }} />)}</div> : null}
        <div className="bs">{st7v.length ? '7-day avg ' + C.fmt0(st7v.reduce((a, b) => a + b, 0) / st7v.length) : 'No watch data yet'}</div>
      </button>;
      case 'sleep': return <button className="bx" onClick={() => app.nav('sleep')}>
        <div className="bh"><span className="bi" style={{ background: 'color-mix(in srgb,var(--indigo) 15%,transparent)', color: 'var(--indigo)' }}><Icon d={I.moon} size={16} /></span>Sleep</div>
        {sl ? <div className="bv num">{C.fmtHm(sl.asleep_min)}</div> : <div className="bv" style={{ color: 'var(--mut)' }}>—</div>}
        {sl && (sl.deep_min || sl.rem_min || sl.light_min) ? <div className="stage" aria-hidden="true"><i style={{ flex: Number(sl.light_min) || 0, background: '#A5B4FC' }} /><i style={{ flex: Number(sl.deep_min) || 0, background: '#4F46E5' }} /><i style={{ flex: Number(sl.rem_min) || 0, background: '#818CF8' }} /><i style={{ flex: Number(sl.awake_min) || 0, background: '#E0E7FF' }} /></div> : null}
        <div className="bs">{sl ? (sl.deep_min ? 'Deep ' + C.fmtHm(sl.deep_min) + ' · REM ' + C.fmtHm(sl.rem_min || 0) : 'of ' + C.fmtHm(tg.sleep_min) + ' target') : 'No watch data yet'}</div>
      </button>;
      case 'water': { const cups = 8, per = tg.water_ml / cups; return <div className="bx" role="button" tabIndex={0} aria-label="Water details" onKeyDown={(e: any) => { if (e.key === "Enter" && e.target === e.currentTarget) app.nav("water"); }} onClick={() => app.nav("water")}>
        <div className="bh"><span className="bi" style={{ background: 'color-mix(in srgb,var(--cyan) 15%,transparent)', color: 'var(--cyan)' }}><Icon d={I.drop} size={16} /></span>Water
          <button className="badd" style={{ background: 'var(--cyan)' }} aria-label={'Add ' + C.fmt0(C.toVol(glass, u)) + ' ' + u.vol + ' of water'} onClick={(e: any) => { e.stopPropagation(); app.save('water', { date: app.date, time: new Date().toTimeString().slice(0, 5), ml: glass }); app.toast('Water logged'); }}><Icon d={I.plus} size={15} /></button></div>
        <div className="bv num">{u.vol === 'ml' ? C.fmt1(wToday / 1000) : C.fmt0(C.toVol(wToday, u))}<span>/ {u.vol === 'ml' ? C.fmt1(tg.water_ml / 1000) + ' L' : C.fmt0(C.toVol(tg.water_ml, u)) + ' ' + u.vol}</span></div>
        <div className="cups" aria-hidden="true">{Array.from({ length: cups }, (_, i) => { const f = (wToday - i * per) / per; return <i key={i} className={f >= 1 ? 'f' : f >= 0.5 ? 'h' : ''} />; })}</div>
        <div className="bs">+{C.fmt0(C.toVol(glass, u))} {u.vol} per tap</div>
      </div>; }
      case 'weight': return <button className="bx" onClick={() => app.nav('weight')}>
        <div className="bh"><span className="bi" style={{ background: 'color-mix(in srgb,var(--green) 15%,transparent)', color: 'var(--green)' }}><Icon d={I.scale} size={16} /></span>Weight</div>
        {lastW ? <div className="bv num">{C.fmt1(C.toW(lastW.kg, u))}<span>{u.w}</span></div> : <div className="bv" style={{ color: 'var(--mut)' }}>—</div>}
        {wts.length > 1 ? <Spark pts={wts.slice(-8).map((w) => Number(w.kg))} /> : null}
        <div className="bs" style={lastW && weekAgo ? { color: lastW.kg <= weekAgo.kg ? 'var(--green)' : 'var(--amber)' } : undefined}>{lastW ? (weekAgo ? (lastW.kg <= weekAgo.kg ? '▼ ' : '▲ ') + C.fmt1(Math.abs(C.toW(lastW.kg - weekAgo.kg, u))) + ' ' + u.w + ' vs a week before' : 'Logged ' + C.fmtDate(lastW.date)) : 'Tap to log a weigh-in'}</div>
      </button>;
      case 'waist': { const lw = waist[waist.length - 1]; return <button className="bx" onClick={() => app.nav('body')}>
        <div className="bh"><span className="bi" style={{ background: 'color-mix(in srgb,var(--fat) 15%,transparent)', color: 'var(--fat)' }}><Icon d={I.tape} size={16} /></span>Waist</div>
        {lw ? <div className="bv num">{C.fmt1(C.toLen(lw.value, u))}<span>{u.len}</span></div> : <div className="bv" style={{ color: 'var(--mut)' }}>—</div>}
        <div className="bs">{lw ? (waist.length > 1 ? C.fmt1(C.toLen(lw.value - waist[0].value, u)) + ' ' + u.len + ' since ' + C.fmtDate(waist[0].date) : 'Logged ' + C.fmtDate(lw.date)) : 'Tap to add a measurement'}</div>
      </button>; }
      case 'week': return <button className="bx wide" onClick={() => app.nav('analytics')}>
        <div className="bh" style={{ justifyContent: 'space-between' }}><span>Calories, last 7 days</span><span className="num">avg {C.fmtE(last7.reduce((a, x) => a + x.v, 0) / 7, u)} {u.en}</span></div>
        <div style={{ marginTop: 10 }}><Bars data={last7.map((x) => ({ v: C.toEnergy(x.v, u), l: C.fmtDay(x.d).slice(0, 1) }))} target={C.toEnergy(tg.kcal, u)} height={70} dimBelow={false} color="var(--acc)" /></div>
      </button>;
    }
    return null;
  };
  const meals = MEALS.filter((m) => m !== 'Other' || day.some((d) => d.meal === 'Other'));
  const shown = order.filter((k) => !hidden[k]);

  return <div className="col gap12">
    <DateBar />
    <Hero tot={tot} tg={tg} burned={st && st.active_kcal != null && st.active_kcal !== '' ? Number(st.active_kcal) : null} onClick={() => app.nav('diary')} />
    {tg.isDefault ? <button className="quick" onClick={() => app.nav('targets')}><span className="qi" style={{ background: 'var(--accSoft)', color: 'var(--acc)' }}><Icon d={I.target} size={18} /></span><span className="f1"><b>Using default targets</b><span>Set yours from your details and goal weight</span></span><Icon d={I.right} size={18} /></button> : null}
    <MacroTiles tot={tot} tg={tg} onClick={() => app.nav('diary')} />
    {shown.length ? <div className="bento">{shown.map((k) => <div key={k} style={{ display: 'contents' }}>{box(k)}</div>)}</div> : null}
    <div className="sect"><span className="h2">Meals</span><button className="link" onClick={() => app.nav('diary')}>Open diary</button></div>
    <div className={meals.length > 4 ? 'grid5' : 'meals'} style={meals.length > 4 ? { gap: 6 } : undefined}>{meals.map((m) => { const items = day.filter((d) => d.meal === m), k = C.sumNut(items).kcal;
      return <button key={m} className={'ml' + (items.length ? '' : ' empty')} aria-label={m + (items.length ? ', ' + C.fmtE(k, u) + ' ' + u.en : ', nothing logged. Add food')} onClick={() => (items.length ? app.nav('diary') : app.openLog(m))}>
        <span className="mli" style={{ color: MEAL_COL[m], background: MEAL_COL[m] + '1F' }}><Icon d={MEAL_IC[m]} size={18} /></span>
        <span className="mlk num">{items.length ? C.fmtE(k, u) : <Icon d={I.plus} size={16} />}</span><span className="mln">{m}</span></button>; })}</div>
    {edit ? <div className="card list">{order.map((k) => <div key={k} className="li" style={{ cursor: 'default' }}>
      <span className="f1 sb" style={{ opacity: hidden[k] ? 0.45 : 1 }}>{CARDS.find((c) => c[0] === k)[1]}</span>
      <button className="ib2" aria-label="Move up" onClick={() => move(k, -1)}><Icon d={I.up} size={18} /></button><button className="ib2" aria-label="Move down" onClick={() => move(k, 1)}><Icon d={I.down} size={18} /></button>
      <button className="chip s" onClick={() => toggle(k)}>{hidden[k] ? 'Show' : 'Hide'}</button></div>)}</div> : null}
    <button className="link" style={{ alignSelf: 'center' }} onClick={() => setEdit(!edit)}>{edit ? 'Done' : 'Customize cards'}</button>
  </div>;
}

function Spark({ pts }: { pts: number[] }) {
  const min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1, W = 140, H = 26;
  const xy = pts.map((v, i) => [(i / (pts.length - 1)) * W, 3 + (1 - (v - min) / span) * (H - 6)]);
  return <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 26, marginTop: 4 }} aria-hidden="true"><path d={'M' + xy.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L')} fill="none" stroke="var(--green)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /><circle cx={xy[xy.length - 1][0]} cy={xy[xy.length - 1][1]} r="3" fill="var(--green)" /></svg>;
}
