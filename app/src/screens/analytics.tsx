import { h, Fragment, useState } from '../react.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, Chips, Bars, Segs } from '../ui.js';
import { useRange, RangeBar, bucket } from '../range.js';
import { exportCSV } from './profile.js';
import { LineChart } from './body.js';
import * as C from '../calc.js';
import { ProgressTabs } from './body.js';
import { scoreAll } from '../sleepscore.js';
import { WeeklyRecap } from './today2.js';
import { weekStart } from '../insights.js';

export function Analytics() {
  const app = useApp(), u = app.units, pid = app.profileId;
  const diary = useRows('diary', pid), targets = useRows('targets', pid), water = useRows('water', pid), weights = useRows('weights', pid), steps = useRows('activity_daily', pid), sleep = useRows('sleep_daily', pid), measures = useRows('measures', pid);
  const [recap, setRecap] = useState(false);
  const holdUsed = (() => { try { return !!localStorage.getItem('chichay:holdUsed'); } catch (e) { return false; } })();
  const [tab, setTab] = useState('nutrition'); const [macro, setMacro] = useState('kcal'); const [bm, setBm] = useState(''); const [sv, setSv] = useState('h');
  const r = useRange('30d');
  if (!diary || !targets || !water || !weights || !steps || !sleep || !measures) return null;
  const days = r.days;
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  let chart: any = null, tiles: [string, string][] = [], title = '', exportT = '';
  if (tab === 'nutrition') {
    const per = (d: string) => { const items = diary.filter((x) => x.date === d); return items.length ? C.sumNut(items) : null; };
    const logged = days.map((d) => ({ d, t: per(d) })).filter((x) => x.t);
    const M: any = { kcal: ['Energy', u.en, '#F26B3A'], p: ['Protein', 'g', 'var(--pro)'], c: ['Carbs', 'g', 'var(--carb)'], f: ['Fat', 'g', 'var(--fat)'], fib: ['Fiber', 'g', 'var(--fib)'] };
    const conv = (v: number) => (macro === 'kcal' ? C.toEnergy(v, u) : v);
    const tgAvg = avg(days.map((d) => targetsOn(targets, d)[macro])) || 0;
    title = 'Average daily ' + M[macro][0].toLowerCase();
    const within = logged.filter((x) => Math.abs(x.t.kcal - targetsOn(targets, x.d).kcal) <= 0.1 * targetsOn(targets, x.d).kcal).length;
    tiles = [['Average ' + M[macro][0].toLowerCase(), logged.length ? C.fmt0(conv(avg(logged.map((x) => x.t[macro])))) + ' ' + M[macro][1] : '—'], ['Days logged', logged.length + ' of ' + days.length], ['Days within ±10% of energy budget', logged.length ? Math.round((within / logged.length) * 100) + '%' : '—'], macro === 'p' ? ['Average energy', logged.length ? C.fmtE(avg(logged.map((x) => x.t.kcal)), u) + ' ' + u.en : '—'] : ['Average protein', logged.length ? C.fmt0(avg(logged.map((x) => x.t.p))) + ' g' : '—']];
    chart = <div><Chips items={Object.keys(M).map((k) => [k, M[k][0]])} value={macro} onPick={setMacro} /><div style={{ marginTop: 12 }}><Bars data={bucket(days, (d) => { const t = per(d); return t ? conv(t[macro]) : null; })} target={conv(tgAvg)} color={M[macro][2]} dimBelow={false} fmt={(v: number) => C.fmt0(v)} unit={M[macro][1]} /></div><div className="lbl xs" style={{ marginTop: 6 }}>Dashed line: your average {M[macro][0].toLowerCase()} target, <span className="num" id="tg-avg">{macro === 'kcal' ? C.fmtE(tgAvg, u) + ' ' + u.en : C.fmt0(tgAvg) + ' g'}</span></div></div>;
    exportT = 'diary';
  } else if (tab === 'steps') {
    const by = (d: string) => C.dailyValue(steps, d, 'steps');
    const vals = days.map(by).filter((v) => v != null) as number[]; const tg = targetsOn(targets, r.to).steps;
    title = 'Steps'; tiles = [['Total steps', C.fmt0(vals.reduce((a, b) => a + b, 0))], ['Daily average' + (vals.length && vals.length < days.length ? ' (' + vals.length + ' days with data)' : ''), vals.length ? C.fmt0(avg(vals)) : '—'], ['Days at target', vals.filter((v) => v >= tg).length + ' of ' + vals.length], ['Days with data', vals.length + ' of ' + days.length]];
    chart = vals.length ? <Bars data={bucket(days, by)} target={tg} unit="steps" fmt={(v: number) => C.fmt0(v)} /> : <div className="lbl">No step data yet. Watch sync arrives in Phase 5.</div>; exportT = 'activity_daily';
  } else if (tab === 'sleep') {
    const by = (d: string) => { const v = C.dailyValue(sleep, d, 'asleep_min'); return v == null ? null : v / 60; };
    const scores = scoreAll(sleep, (d: string) => targetsOn(targets, d).sleep_min), sOf = (d: string) => (scores[d] ? scores[d].score : null);
    const vals = days.map(by).filter((v) => v != null) as number[]; const tg = targetsOn(targets, r.to).sleep_min / 60;
    const sv2 = days.map(sOf).filter((v) => v != null) as number[];
    title = sv === 's' ? 'Chichay Sleep Score' : 'Hours asleep';
    tiles = sv === 's' ? [['Average score', sv2.length ? String(Math.round(avg(sv2))) : '—'], ['Good or better (80+)', sv2.filter((v) => v >= 80).length + ' of ' + sv2.length], ['Lowest', sv2.length ? String(Math.min(...sv2)) : '—'], ['Highest', sv2.length ? String(Math.max(...sv2)) : '—']]
      : [['Average sleep', vals.length ? C.fmtHm(avg(vals) * 60) : '—'], ['Nights at target', vals.filter((v) => v >= tg).length + ' of ' + vals.length], ['Shortest night', vals.length ? C.fmtHm(Math.min(...vals) * 60) : '—'], ['Nights with data', vals.length + ' of ' + days.length]];
    chart = vals.length ? <div><Chips items={[['h', 'Hours'], ['s', 'Score']]} value={sv} onPick={setSv} /><div style={{ marginTop: 12 }}>{sv === 's' ? <Bars data={bucket(days, sOf)} target={80} color="var(--indigo)" dimBelow={false} fmt={(v: number) => String(Math.round(v))} /> : <Bars data={bucket(days, by)} target={tg} color="var(--indigo)" fmt={(v: number) => C.fmtHm(v * 60)} />}</div></div> : <div className="lbl">No sleep data yet.</div>; exportT = 'sleep_daily';
  } else if (tab === 'body') {
    const w = weights.filter((x) => x.date >= r.from && x.date <= r.to).sort((a, b) => a.date.localeCompare(b.date));
    const wa = measures.filter((x) => x.site === 'waist' && x.date >= r.from && x.date <= r.to).sort((a, b) => a.date.localeCompare(b.date));
    const by = (d: string) => { const x = w.filter((q) => q.date === d); return x.length ? C.toW(Number(x[x.length - 1].kg), u) : null; };
    title = 'Weight (' + u.w + ')'; tiles = [['Weight change', w.length > 1 ? (w[w.length - 1].kg - w[0].kg > 0 ? '+' : '−') + C.fmt1(Math.abs(C.toW(w[w.length - 1].kg - w[0].kg, u))) + ' ' + u.w : '—'], ['Average weight', w.length ? C.fmt1(C.toW(avg(w.map((x) => Number(x.kg))), u)) + ' ' + u.w : '—'], ['Waist change', wa.length > 1 ? (wa[wa.length - 1].value - wa[0].value > 0 ? '+' : '−') + C.fmt1(Math.abs(C.toLen(wa[wa.length - 1].value - wa[0].value, u))) + ' ' + u.len : '—'], ['Weigh-ins', String(w.length)]];
    // v0.10.2: weight as a line (each weigh-in a dot) with the 7-weigh-in trend, like Weight details
    const allW = weights.filter((x) => !x.deleted).slice().sort((a, b) => a.date.localeCompare(b.date) || String(a.updated_at).localeCompare(String(b.updated_at)));
    const wTrend = C.movingAverage(allW.map((x) => ({ date: x.date, v: Number(x.kg) }))).filter((q) => q.date >= r.from && q.date <= r.to);
    const fw = (v: number) => C.fmt1(v) + ' ' + u.w;
    chart = w.length ? <LineChart points={w.map((x) => ({ x: C.daysBetween(r.from, x.date), y: C.toW(x.kg, u), t: C.fmtDate(x.date) + ': ' + fw(C.toW(x.kg, u)) }))} trend={w.length > 2 ? wTrend.map((q) => ({ x: C.daysBetween(r.from, q.date), y: C.toW(q.v, u) })) : null} fmtY={fw} /> : <div className="lbl">No weigh-ins in this range.</div>; exportT = 'weights';
  } else if (tab === 'waist') {
    // Body: body fat, lean body mass, BMI (from each weigh-in and your height) and waist, one reading per point
    const hcm = Number(app.profile.height_cm) || 0;
    const series = (k: string) => {
      if (k === 'bmi') return hcm > 0 ? weights.map((w) => ({ date: w.date, v: Number(w.kg) / Math.pow(hcm / 100, 2), id: w.id })) : [];
      return measures.filter((x) => x.site === k).map((x) => ({ date: x.date, v: k === 'lean' ? C.toW(Number(x.value), u) : k === 'waist' ? C.toLen(Number(x.value), u) : Number(x.value), id: x.id }));
    };
    const BM: any = { body_fat: ['Body fat', '%', 1], lean: ['Lean body mass', u.w, 1], bmi: ['BMI', '', 1], waist: ['Waist', u.len, 1] };
    const pickK = bm || (series('body_fat').length ? 'body_fat' : series('waist').length ? 'waist' : 'body_fat');
    const all = series(pickK).sort((x, y) => x.date.localeCompare(y.date) || String(x.id).localeCompare(String(y.id))), inR = all.filter((x) => x.date >= r.from && x.date <= r.to);
    const [lbl, unit] = BM[pickK], f = (v: number) => C.fmt1(v) + (unit ? (unit === '%' ? '%' : ' ' + unit) : '');
    const vals = inR.map((x) => x.v);
    title = lbl + (unit ? ' (' + unit + ')' : '');
    tiles = [[lbl + ' change', inR.length > 1 ? (vals[vals.length - 1] - vals[0] > 0 ? '+' : '−') + f(Math.abs(vals[vals.length - 1] - vals[0])) : '—'], ['Latest', all.length ? f(all[all.length - 1].v) : '—'], ['Lowest in range', vals.length ? f(Math.min(...vals)) : '—'], ['Readings', String(inR.length)]];
    const pts = inR.map((x) => ({ x: Date.parse(x.date + 'T12:00:00Z') / 864e5, y: x.v, t: C.fmtDay(x.date) + ' ' + C.fmtDate(x.date) }));
    chart = <div className="col gap8">
      <Chips items={Object.keys(BM).map((k) => [k, BM[k][0]])} value={pickK} onPick={setBm} />
      {pickK === 'bmi' && !hcm ? <div className="lbl">Add your height in Me → Edit to see BMI.</div> : inR.length ? <LineChart points={pts} fmtY={f} /> : <div className="lbl">No {lbl.toLowerCase()} readings in this range.{pickK !== 'waist' ? ' They come from your smart scale through Apple Health or Health Connect (Me → Watch & health).' : ''}</div>}
      {pickK === 'bmi' && hcm ? <div className="lbl xs">Worked out from each weigh-in and your height ({C.fmt1(C.toLen(hcm, u))} {u.len}).</div> : null}
    </div>;
    exportT = pickK === 'bmi' ? 'weights' : 'measures';
  } else {
    const by = (d: string) => { const x = water.filter((q) => q.date === d); return x.length ? C.toVol(x.reduce((a, q) => a + Number(q.ml), 0), u) : null; };
    const vals = days.map(by).filter((v) => v != null) as number[]; const tg = C.toVol(targetsOn(targets, r.to).water_ml, u);
    title = 'Water (' + u.vol + ')'; tiles = [['Daily average', vals.length ? C.fmt0(avg(vals)) + ' ' + u.vol : '—'], ['Days goal met', vals.filter((v) => v >= tg).length + ' of ' + vals.length], ['Total', C.fmt0(vals.reduce((a, b) => a + b, 0)) + ' ' + u.vol], ['Days logged', vals.length + ' of ' + days.length]];
    chart = vals.length ? <Bars data={bucket(days, by)} target={tg} color="var(--cyan)" fmt={(v: number) => C.fmt0(v)} unit={u.vol} /> : <div className="lbl">No water logged in this range.</div>; exportT = 'water';
  }
  const rowsFor: any = { diary, activity_daily: steps, sleep_daily: sleep, weights, water, measures };
  // Metric tiles: each shows a real summary for the chosen period and a small trend; tapping one picks it.
  const sparkOf = (f: (d: string) => number | null) => { const b = bucket(days, f, days.length <= 14 ? 'day' : days.length <= 120 ? 'week' : 'month').slice(-10); const mx = Math.max(1e-9, ...b.map((x: any) => x.v)); return b.map((x: any) => (x.v ? Math.max(8, (x.v / mx) * 100) : 4)); };
  const kOf = (d: string) => { const it = diary.filter((x) => x.date === d); return it.length ? C.sumNut(it).kcal : null; };
  const sOf = (d: string) => C.dailyValue(steps, d, 'steps');
  const slOf = (d: string) => C.dailyValue(sleep, d, 'asleep_min');
  const wOf = (d: string) => { const x = weights.filter((q) => q.date === d); return x.length ? Number(x[x.length - 1].kg) : null; };
  const waOf = (d: string) => { const x = water.filter((q) => q.date === d); return x.length ? x.reduce((a, q) => a + Number(q.ml), 0) : null; };
  const msOf = (d: string) => { const x = measures.filter((q) => q.site === 'waist' && q.date === d); return x.length ? Number(x[x.length - 1].value) : null; };
  const bfOf = (d: string) => { const x = measures.filter((q) => q.site === 'body_fat' && q.date === d); return x.length ? Number(x[x.length - 1].value) : null; };
  const hasFat = measures.some((q) => q.site === 'body_fat' && q.date >= r.from && q.date <= r.to);
  const avgD = (f: (d: string) => number | null) => avg(days.map(f).filter((v) => v != null) as number[]);
  const chg = (f: (d: string) => number | null) => { const v = days.map(f).filter((x) => x != null) as number[]; return v.length > 1 ? v[v.length - 1] - v[0] : null; };
  const sg = (v: number) => (v > 0 ? '+' : '−');
  const MET: [string, string, string, string, string, string, (d: string) => number | null][] = [
    ['nutrition', 'Food', I.flame, (() => { const a = avgD(kOf); return a != null ? C.fmtE(a, u) : '—'; })(), 'avg ' + u.en, 'linear-gradient(150deg,#FDBA74,#F26B3A)', kOf],
    ['steps', 'Steps', I.feet, (() => { const a = avgD(sOf); return a != null ? C.fmt0(a) : '—'; })(), 'avg / day', 'linear-gradient(150deg,#FDBA74,#EC4899)', sOf],
    ['sleep', 'Sleep', I.moon, (() => { const a = avgD(slOf); return a != null ? C.fmtHm(a) : '—'; })(), 'avg / night', 'linear-gradient(150deg,#5B52D6,#2E2A86)', slOf],
    ['body', 'Weight', I.scale, (() => { const c = chg(wOf); return c != null ? sg(c) + C.fmt1(Math.abs(C.toW(c, u))) : '—'; })(), u.w + ' in period', 'linear-gradient(150deg,#4AD29E,#1FA97A)', wOf],
    ['water', 'Water', I.drop, (() => { const a = avgD(waOf); return a != null ? (u.vol === 'ml' ? C.fmt1(a / 1000) + ' L' : C.fmt0(C.toVol(a, u))) : '—'; })(), u.vol === 'ml' ? 'avg / day' : u.vol + ' / day', 'linear-gradient(150deg,#3ED0E2,#0EA5B7)', waOf],
    hasFat ? ['waist', 'Body', I.tape, (() => { const c = chg(bfOf); return c != null ? sg(c) + C.fmt1(Math.abs(c)) : '—'; })(), '% body fat', 'linear-gradient(150deg,#F7A1C0,#E0679A)', bfOf]
      : ['waist', 'Body', I.tape, (() => { const c = chg(msOf); return c != null ? sg(c) + C.fmt1(Math.abs(C.toLen(c, u))) : '—'; })(), u.len + ' waist', 'linear-gradient(150deg,#F7A1C0,#E0679A)', msOf],
  ];
  const detail: any = { nutrition: ['diary', 'Food log'], steps: ['activity', 'Steps details'], sleep: ['sleep', 'Sleep details'], body: ['weight', 'Weight details'], water: ['water', 'Water details'], waist: ['body', 'Body readings'] };
  const SC = ['#F26B3A', '#4C7CE8', '#1FA97A', '#7C3AED'];
  return <div className="col gap12">
    <ProgressTabs />
    <div className="row" style={{ justifyContent: 'flex-end', marginBottom: -4 }}><button className="recapchip" onClick={() => setRecap(true)} aria-label={'Last week’s recap, ' + C.fmtDate(C.addDays(weekStart(C.today()), -7)) + ' to ' + C.fmtDate(C.addDays(weekStart(C.today()), -1))}><Icon d={I.cal} size={14} />Last week’s recap</button></div>
    <WeeklyRecap open={recap} onClose={() => setRecap(false)} start={C.addDays(weekStart(C.today()), -7)} />
    <RangeBar r={r} options={['7d', '14d', '30d', '90d', '6m', '1y']} />
    <div className="metg" role="tablist" aria-label="Metric">{MET.map(([k, l, ic, v, sub, bg, f]) => <button key={k} role="tab" aria-selected={tab === k} className={'met' + (tab === k ? ' on' : '')} style={{ background: bg }} onClick={() => setTab(k)}>
      <span className="metic"><Icon d={ic} size={15} /></span><span className="metn">{l}</span><span className="metv num">{v}</span><span className="mets">{sub}</span>
      <span className="metsp" aria-hidden="true">{sparkOf(f).map((x: number, i: number) => <i key={i} style={{ height: x + '%' }} />)}</span></button>)}</div>
    <div className="card col gap8"><div className="row between"><span className="b">{title}</span><span className="lbl sm">{r.label}</span></div>{chart}
      <div className="lbl sm row" style={{ gap: 6 }}><Icon d={I.bolt} size={13} />{tab === 'waist' ? 'Hold the line to read any reading · one dot per weigh-in' : tab === 'body' ? 'Hold the line to read a weigh-in · one dot per weigh-in, line = 7-weigh-in trend' : <>{holdUsed ? '' : 'Hold a bar to read it · '}{(({ day: 'daily', week: 'weekly averages', month: 'monthly averages' }) as any)[r.group !== 'auto' ? r.group : days.length <= 31 ? 'day' : days.length <= 120 ? 'week' : 'month']} · empty days are left out of averages</>}</div></div>
    <div className="stg">{tiles.map(([l, v], i) => <div key={tab + i} className="st" style={{ '--sc': SC[i % 4] } as any}><i /><span>{l}</span><b className="num">{v}</b></div>)}</div>
    <div className="row" style={{ gap: 8 }}><button className="acts f1" onClick={() => app.nav(detail[tab][0])}><Icon d={I.chart} size={17} />{detail[tab][1]}</button>
      <button className="acts f1" onClick={() => exportCSV(exportT, rowsFor[exportT].filter((x: any) => x.date >= r.from && x.date <= r.to), app.name.replace(/\W+/g, '_'))}><Icon d={I.exp} size={17} />Export CSV</button></div>
  </div>;
}
