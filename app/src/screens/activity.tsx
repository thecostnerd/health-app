import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, Ring, Bars, Segs, Sheet, NumField, Empty } from '../ui.js';
import { useRange, RangeBar, bucket } from '../range.js';
import { ProgressTabs } from './body.js';
import { HealthCard } from './health.js';
import * as C from '../calc.js';
import { scoreAll, SLEEP_PARTS, SLEEP_BANDS } from '../sleepscore.js';

function Tabs() { return <ProgressTabs />; }

export function Activity() {
  const app = useApp(), rows = useRows('activity_daily', app.profileId), targets = useRows('targets', app.profileId);
  const r = useRange('7d'); const [man, setMan] = useState(false);
  if (!rows || !targets) return null;
  const tg = targetsOn(targets, C.today()).steps;
  const byDay = (d: string) => C.pickDaily(rows, d, 'steps');
  const days = r.days, vals = days.map(byDay).filter(Boolean);
  const today = byDay(C.today());
  return <div className="col gap12">
    <Tabs />
    <HealthCard what="steps" />
    <RangeBar r={r} options={['1d', '7d', '30d', '90d', '1y']} />
    {r.key === '1d' ? (today ? <div className="card col" style={{ alignItems: 'center' }}>
      <Ring size={200} r={86} w={16} pct={today.steps / tg}><div className="lbl sm">Steps today</div><div className="num huge">{C.fmt0(today.steps)}</div><div className="lbl num">of {C.fmt0(tg)} target</div></Ring>
      <span className="tag" style={{ marginTop: 8 }}>{today.source === 'manual' ? 'Entered manually' : 'Synced · ' + today.source}</span>
    </div> : <Empty title="No steps recorded today" />) : vals.length ? <div className="col gap12">
      <div className="card"><div className="lbl sm">{r.label} · {days.length} days</div>
        <div className="grid2" style={{ marginTop: 10, gap: 12 }}><div><div className="lbl sm">Total steps</div><div className="num big">{C.fmt0(vals.reduce((a, v) => a + Number(v.steps), 0))}</div></div><div><div className="lbl sm">Daily average</div><div className="num big">{C.fmt0(vals.reduce((a, v) => a + Number(v.steps), 0) / vals.length)}</div></div>
          <div><div className="lbl sm">Days at target</div><div className="num b">{vals.filter((v) => v.steps >= tg).length} of {vals.length}</div></div><div><div className="lbl sm">Best day</div><div className="num b">{C.fmt0(Math.max(...vals.map((v) => Number(v.steps))))}</div></div></div></div>
      <div className="card"><Bars data={bucket(days, (d) => { const x = byDay(d); return x ? Number(x.steps) : null; })} target={tg} fmt={(v: number) => C.fmt0(v)} /></div>
    </div> : <Empty title="No step data in this range" />}
    <button className="btn2" onClick={() => setMan(true)}>Enter steps manually (labelled)</button>
    <ManualSheet open={man} onClose={() => setMan(false)} table="activity_daily" />
  </div>;
}

export function Sleep() {
  const app = useApp(), rows = useRows('sleep_daily', app.profileId), targets = useRows('targets', app.profileId);
  const r = useRange('7d'); const [night, setNight] = useState('');   // v0.10.3: one chosen night for the whole screen
  if (!rows || !targets) return null;
  const tg = targetsOn(targets, C.today()).sleep_min;
  const days = r.days, byDay = (d: string) => C.pickDaily(rows, d, 'asleep_min'), vals = days.map(byDay).filter(Boolean);
  const nights = Array.from(new Set(rows.filter((x) => byDay(x.date)).map((x) => x.date))).sort(), latestN = nights[nights.length - 1];
  const nd = night && nights.includes(night) ? night : latestN, ni = nights.indexOf(nd), last = nd ? byDay(nd) : null;
  const STG = [['deep_min', 'Deep', 'var(--pro)'], ['rem_min', 'REM', 'var(--fat)'], ['light_min', 'Light / Core', 'var(--fib)'], ['awake_min', 'Awake', 'var(--amber)']];
  return <div className="col gap12">
    <Tabs />
    <HealthCard what="sleep" />
    <SleepScoreCard rows={rows} targets={targets} pick={night} setPick={setNight} />
    {last ? <div className="card col gap12"><div className="row between"><span className="b">Sleep stages</span><span className="lbl sm">{C.fmtHm(last.asleep_min)} asleep</span></div>
      <div className="hnav"><button aria-label="Earlier night" disabled={ni <= 0} onClick={() => setNight(nights[ni - 1])}><Icon d={I.left} size={18} /></button>
        <div className="f1"><div className="sb">{nd === latestN ? 'Latest night' : 'Night ending ' + C.fmtDay(nd)}</div><div className="lbl xs">{C.fmtDate(nd)}</div></div>
        {nd !== latestN ? <button className="hnow" onClick={() => setNight('')}>Latest</button> : null}
        <button aria-label="Later night" disabled={ni >= nights.length - 1} onClick={() => setNight(nights[ni + 1])}><Icon d={I.right} size={18} /></button></div>
      <div className="row" style={{ gap: 16 }}><Ring size={110} r={46} w={12} pct={last.asleep_min / tg} color="var(--fat)"><span className="num b">{Math.round((last.asleep_min / tg) * 100)}%</span></Ring><div><div className="num big">{C.fmtHm(last.asleep_min)}</div><div className="lbl">of {C.fmtHm(tg)} target</div>{last.bed_at ? <div className="lbl sm">{String(last.bed_at).slice(11, 16)} – {String(last.wake_at).slice(11, 16)}</div> : null}</div></div>
      {last.deep_min != null && last.deep_min !== '' ? <div><div style={{ display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 }}>{STG.map(([k, , c]) => <span key={k} style={{ flex: Number(last[k]) || 0, background: c }} />)}</div>{STG.map(([k, l, c]) => <div key={k} className="li" style={{ cursor: 'default', padding: '8px 0' }}><span className="dot" style={{ background: c }} /><span className="f1">{l}</span><span className="num b">{C.fmtHm(Number(last[k]) || 0).replace(/^0 h /, '')}</span></div>)}</div> : null}
    </div> : null}
    {rows.length ? <div className="card col gap12"><RangeBar r={r} options={['7d', '30d', '90d', '1y']} />
      {vals.length ? <div className="grid2"><div><div className="lbl sm">Average asleep</div><div className="num b">{C.fmtHm(vals.reduce((a, v) => a + Number(v.asleep_min), 0) / vals.length)}</div></div><div><div className="lbl sm">Nights at target</div><div className="num b">{vals.filter((v) => v.asleep_min >= tg).length} of {vals.length}</div></div></div> : <div className="lbl">No sleep data in this range.</div>}
      {vals.length ? <Bars data={bucket(days, (d) => { const x = byDay(d); return x ? Number(x.asleep_min) / 60 : null; })} target={tg / 60} color="var(--fat)" fmt={(v: number) => v.toFixed(1)} {...(days.length <= 31 ? { hi: days.indexOf(nd), onPick: (i: number) => byDay(days[i]) && setNight(days[i]) } : {})} /> : null}
    </div> : null}
  </div>;
}

function ManualSheet({ open, onClose, table }: any) {
  const app = useApp(); const [v, setV] = useState<number | null>(null); const [d, setD] = useState(C.today());
  return <Sheet open={open} onClose={onClose} title="Enter steps manually"><div className="col gap12">
    <div className="lbl sm">Use only when watch sync is not working. Manual entries are labelled and a synced value for the same day takes priority.</div>
    <NumField label="Steps" value={v} onChange={setV} min={0} />
    <label className="f">Date<input className="inp" type="date" value={d} max={C.today()} onChange={(e: any) => setD(e.target.value)} /></label>
    <button className="btn" disabled={!(v >= 0 && v <= 200000)} onClick={async () => { await app.save(table, { id: 'manual-' + d.replace(/-/g, '') + '-' + app.profileId.slice(0, 8), date: d, source: 'manual', steps: Math.round(v), synced_at: new Date().toISOString() }); app.toast('Steps saved (manual)'); onClose(); }}>Save</button>
  </div></Sheet>;
}

/** Chichay Sleep Score: last night's score with its four parts, 7-day average and 30-night trend. */
export function SleepScoreCard({ rows, targets, pick: pickIn = null, setPick: setPickIn = null }: any) {
  const [info, setInfo] = useState(false); const [pickOwn, setPickOwn] = useState('');
  const pick = pickIn ?? pickOwn, setPick = setPickIn || setPickOwn;
  const scores = scoreAll(rows, (d: string) => targetsOn(targets, d).sleep_min), dates = Object.keys(scores).sort();
  if (!dates.length) return null;
  // v0.10.2: any past night can be shown (‹ › or tap a bar); the latest is the default
  const latest = dates[dates.length - 1], d = pick && scores[pick] ? pick : latest, s = scores[d], idx = dates.indexOf(d);
  const end = d > C.addDays(latest, -30) ? latest : d;
  const avgIn = (from: string, to: string) => { const v = dates.filter((x) => x >= from && x <= to).map((x) => scores[x].score); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const a7 = avgIn(C.addDays(d, -6), d), p7 = avgIn(C.addDays(d, -13), C.addDays(d, -7));
  const days30 = C.dateRange(C.addDays(end, -29), end), n30 = days30.map((x) => ({ v: scores[x] ? scores[x].score : 0, l: String(Number(x.slice(8))), title: C.fmtDay(x) + ' ' + C.fmtDate(x) }));
  const a30 = avgIn(C.addDays(d, -29), d), p30 = avgIn(C.addDays(d, -59), C.addDays(d, -30));
  const shared = SLEEP_PARTS.filter((p) => s.parts[p.k].pts == null);
  const tr = (v: number | null, p: number | null) => (v == null || p == null ? null : Math.round(v - p));
  const Trend = ({ v }: any) => v == null ? null : <span className={'sstr ' + (v > 0 ? 'up' : v < 0 ? 'dn' : '')}>{v > 0 ? '▲ ' : v < 0 ? '▼ ' : '± '}{Math.abs(v)}</span>;
  return <div className="card col gap12 sscard">
    <div className="row between"><div className="b">Chichay Sleep Score</div><button className="chip s" onClick={() => setInfo(true)}><Icon d={I.info} size={14} />How it’s scored</button></div>
    <div className="hnav"><button aria-label="Earlier night" disabled={idx <= 0} onClick={() => setPick(dates[idx - 1])}><Icon d={I.left} size={18} /></button>
      <div className="f1"><div className="sb">{d === C.today() ? 'Last night' : 'Night ending ' + C.fmtDay(d)}</div><div className="lbl xs">{C.fmtDate(d)}{d !== latest ? ' · ' + (dates.length - 1 - idx) + ' night' + (dates.length - 1 - idx === 1 ? '' : 's') + ' before the latest' : ''}</div></div>
      {d !== latest ? <button className="hnow" onClick={() => setPick('')}>Latest</button> : null}
      <button aria-label="Later night" disabled={idx >= dates.length - 1} onClick={() => setPick(dates[idx + 1])}><Icon d={I.right} size={18} /></button></div>
    <div className="row" style={{ gap: 16 }}>
      <Ring size={118} r={49} w={12} pct={s.score / 100} color={s.color}><div className="num" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1 }}>{s.score}</div><div className="sb" style={{ fontSize: 13, color: s.color }}>{s.band}</div></Ring>
      <div className="col gap8 f1">
        <div><div className="lbl sm">7-day average</div><div className="row" style={{ gap: 8, alignItems: 'baseline' }}><span className="num b" style={{ fontSize: 22 }}>{a7 != null ? Math.round(a7) : '—'}</span><Trend v={tr(a7, p7)} /></div><div className="lbl xs">vs the 7 nights before</div></div>
        <div><div className="lbl sm">30-day average</div><div className="row" style={{ gap: 8, alignItems: 'baseline' }}><span className="num b" style={{ fontSize: 22 }}>{a30 != null ? Math.round(a30) : '—'}</span><Trend v={tr(a30, p30)} /></div></div>
      </div></div>
    <div className="col" style={{ gap: 10 }}>{SLEEP_PARTS.map((p) => { const x = s.parts[p.k]; return <div key={p.k} className="sspart">
      <div className="row between"><span className="sb" style={{ fontSize: 14 }}>{p.l}</span><span className="num sb" style={{ fontSize: 14 }}>{x.pts == null ? '—' : Math.round(x.pts)}<span className="lbl sm"> / {x.max}</span></span></div>
      <div className="ssbar"><i style={{ width: (x.pts == null ? 0 : (x.pts / x.max) * 100) + '%', background: s.color }} /></div>
      <div className="lbl xs">{x.note}</div></div>; })}</div>
    {shared.length ? <div className="gnote"><Icon d={I.info} size={14} />{shared.map((p) => p.l.toLowerCase()).join(' and ')}: no data for this night, so {shared.length > 1 ? 'their' : 'its'} points were shared out over the other parts.</div> : null}
    <div><div className="row between"><span className="sb" style={{ fontSize: 14 }}>{end === latest ? 'Last 30 nights' : '30 nights to ' + C.fmtDate(end)}</span><span className="lbl sm">tap a night · dashed: Good (80)</span></div>
      <div style={{ marginTop: 8 }}><Bars data={n30} target={80} color="var(--indigo)" fmt={(v: number) => String(Math.round(v))} dimBelow={false} hi={days30.indexOf(d)} onPick={(i: number) => scores[days30[i]] && setPick(days30[i])} /></div></div>
    <SleepScoreInfo open={info} onClose={() => setInfo(false)} />
  </div>;
}

export function SleepScoreInfo({ open, onClose }: any) {
  const R: [string, number, string][] = [['Duration', 45, 'Time asleep vs. your sleep target (Me → Targets, 8 h unless you change it). Full points at or above target, falling to 0 at 4 h.'],
    ['Continuity', 20, 'How much of the night you spent asleep (sleep efficiency). Full points when time awake is 6% of the night or less, falling to 0 at 20%. So 25 min awake in a 9-hour night counts less than in a 5-hour one.'],
    ['Regularity', 20, 'How far the middle of your night is from your usual (median of the previous 13 nights). Full points within 15 min, 0 at 90 min.'],
    ['Sleep stages', 15, 'Half for deep sleep (13–23% of the night), half for REM (18–27%). Points fall off gradually outside those ranges.']];
  return <Sheet open={open} onClose={onClose} title="How Chichay scores sleep">
    <div className="col gap12">
      <div className="sm" style={{ lineHeight: 1.5 }}>One score for both of you, whether the night came from an Apple Watch or a Garmin. It uses only what both watches send, so the numbers can be compared.</div>
      <div className="card list">{R.map(([l, pts, t]) => <div key={l} className="li" style={{ cursor: 'default', alignItems: 'flex-start' }}><span className="ssp num">{pts}</span><div className="f1"><div className="sb">{l}</div><div className="lbl sm" style={{ lineHeight: 1.45 }}>{t}</div></div></div>)}</div>
      <div className="row wrap" style={{ gap: 6 }}>{SLEEP_BANDS.map(([min, l, c], i) => <span key={l} className="ssband" style={{ background: c + '1F', color: c }}><i style={{ background: c }} />{l} {i === 0 ? '90–100' : i === 1 ? '80–89' : i === 2 ? '60–79' : 'below 60'}</span>)}</div>
      <div className="lbl sm" style={{ lineHeight: 1.5 }}>Nights with no stage or bed-time data: those points are shared out over the other parts. Left out on purpose: heart-rate variability and “recovery” (Garmin doesn’t pass them to Health Connect), and naps. General wellness information, not a medical assessment.</div>
    </div></Sheet>;
}
