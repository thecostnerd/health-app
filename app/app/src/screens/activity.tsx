import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, Ring, Bars, Segs, Sheet, NumField, Empty } from '../ui.js';
import { useRange, RangeBar, bucket } from '../range.js';
import { ProgressTabs } from './body.js';
import { HealthCard } from './health.js';
import * as C from '../calc.js';

function Tabs() { return <ProgressTabs />; }

export function Activity() {
  const app = useApp(), rows = useRows('activity_daily', app.profileId), targets = useRows('targets', app.profileId);
  const r = useRange('7d'); const [man, setMan] = useState(false);
  if (!rows || !targets) return null;
  const tg = targetsOn(targets, C.today()).steps;
  const byDay = (d: string) => { const x = rows.filter((s) => s.date === d).sort((a, b) => (a.source === 'manual' ? 1 : 0) - (b.source === 'manual' ? 1 : 0))[0]; return x || null; };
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
  const r = useRange('7d');
  if (!rows || !targets) return null;
  const tg = targetsOn(targets, C.today()).sleep_min;
  const days = r.days, byDay = (d: string) => rows.filter((s) => s.date === d).sort((a, b) => String(b.synced_at || b.updated_at).localeCompare(String(a.synced_at || a.updated_at)))[0] || null, vals = days.map(byDay).filter(Boolean);
  const last = rows.length ? byDay(rows.slice().sort((a, b) => b.date.localeCompare(a.date))[0].date) : null;
  const STG = [['deep_min', 'Deep', 'var(--pro)'], ['rem_min', 'REM', 'var(--fat)'], ['light_min', 'Light / Core', 'var(--fib)'], ['awake_min', 'Awake', 'var(--amber)']];
  return <div className="col gap12">
    <Tabs />
    <HealthCard what="sleep" />
    {last ? <div className="card col gap12"><div className="lbl sm">Latest night · {C.fmtDate(last.date)}</div>
      <div className="row" style={{ gap: 16 }}><Ring size={110} r={46} w={12} pct={last.asleep_min / tg} color="var(--fat)"><span className="num b">{Math.round((last.asleep_min / tg) * 100)}%</span></Ring><div><div className="num big">{C.fmtHm(last.asleep_min)}</div><div className="lbl">of {C.fmtHm(tg)} target</div>{last.bed_at ? <div className="lbl sm">{String(last.bed_at).slice(11, 16)} – {String(last.wake_at).slice(11, 16)}</div> : null}</div></div>
      {last.deep_min != null && last.deep_min !== '' ? <div><div style={{ display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 }}>{STG.map(([k, , c]) => <span key={k} style={{ flex: Number(last[k]) || 0, background: c }} />)}</div>{STG.map(([k, l, c]) => <div key={k} className="li" style={{ cursor: 'default', padding: '8px 0' }}><span className="dot" style={{ background: c }} /><span className="f1">{l}</span><span className="num b">{C.fmtHm(Number(last[k]) || 0).replace(/^0 h /, '')}</span></div>)}</div> : null}
    </div> : null}
    {rows.length ? <div className="card col gap12"><RangeBar r={r} options={['7d', '30d', '90d', '1y']} />
      {vals.length ? <div className="grid2"><div><div className="lbl sm">Average asleep</div><div className="num b">{C.fmtHm(vals.reduce((a, v) => a + Number(v.asleep_min), 0) / vals.length)}</div></div><div><div className="lbl sm">Nights at target</div><div className="num b">{vals.filter((v) => v.asleep_min >= tg).length} of {vals.length}</div></div></div> : <div className="lbl">No sleep data in this range.</div>}
      {vals.length ? <Bars data={bucket(days, (d) => { const x = byDay(d); return x ? Number(x.asleep_min) / 60 : null; })} target={tg / 60} color="var(--fat)" fmt={(v: number) => v.toFixed(1)} /> : null}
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
