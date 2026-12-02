import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, Ring, Bars, NumInput } from '../ui.js';
import { useRange, RangeBar, bucket } from '../range.js';
import * as C from '../calc.js';

export function Water() {
  const app = useApp(), u = app.units, rows = useRows('water', app.profileId), targets = useRows('targets', app.profileId);
  const r = useRange('1d'); const [custom, setCustom] = useState<number | null>(null);
  if (!rows || !targets) return null;
  const tg = targetsOn(targets, app.date);
  const day = rows.filter((w) => w.date === app.date).sort((a, b) => String(a.time).localeCompare(String(b.time)));
  const tot = day.reduce((a, w) => a + Number(w.ml), 0);
  const fv = (ml: number) => C.fmt0(C.toVol(ml, u)) + ' ' + u.vol;
  const add = async (ml: number) => { if (!(ml > 0 && ml <= 10000)) { app.toast('Enter an amount up to ' + fv(10000)); return; } await app.save('water', { date: app.date, time: new Date().toTimeString().slice(0, 5), ml: Math.round(ml) }); app.toast('+' + fv(ml) + ' water'); };
  const days = r.days, sumOf = (d: string) => rows.filter((w) => w.date === d).reduce((a, w) => a + Number(w.ml), 0);
  const vals = days.map(sumOf), logged = vals.filter((v) => v > 0);
  return <div className="col gap12">
    <RangeBar r={r} options={['1d', '7d', '30d', '90d']} />
    {r.key === '1d' ? <div className="col gap12">
      <div className="card col" style={{ alignItems: 'center' }}>
        <Ring size={180} r={78} w={16} pct={tot / tg.water_ml} color="var(--fib)"><div className="num huge">{C.fmt0(C.toVol(tot, u))}</div><div className="lbl num">of {fv(tg.water_ml)}</div></Ring>
        <div className="lbl" style={{ marginTop: 6 }}>{tot >= tg.water_ml ? 'Goal reached' : fv(tg.water_ml - tot) + ' to go'} · {C.fmtDate(app.date)}</div>
      </div>
      <div className="grid4">{[250, 350, 500, 750].map((ml, i) => <button key={ml} className="btn2" style={{ minHeight: 72, flexDirection: 'column', justifyContent: 'flex-end', gap: 4, paddingBottom: 8 }} onClick={() => add(ml)}><svg className="ic" viewBox="0 0 24 24" width={16 + i * 4} height={16 + i * 4} aria-hidden="true" style={{ color: 'var(--fib)' }}><path d={I.glass} /></svg><span className="num sm">+{C.fmt0(C.toVol(ml, u))}</span></button>)}</div>
      <div className="row" style={{ gap: 8 }}><NumInput className="inp num f1" label={'Custom amount in ' + u.vol} placeholder={'Custom amount (' + u.vol + ')'} value={custom} onChange={(n: any) => setCustom(n)} /><button className="btn2" disabled={custom == null} onClick={() => { add(C.fromVol(Number(custom), u)); setCustom(null); }}>Add</button></div>
      <div className="card list">{day.length ? day.slice().reverse().map((w) => <div key={w.id} className="li" style={{ cursor: 'default' }}><Icon d={I.drop} size={18} style={{ color: 'var(--fib)' }} /><span className="f1 num lbl">{w.time}</span><span className="num sb">{fv(w.ml)}</span><button className="ib" aria-label="Delete entry" onClick={() => app.remove('water', w)} style={{ width: 36, height: 36, color: 'var(--mut)' }}><Icon d={I.close} size={18} /></button></div>) : <div className="lbl sm" style={{ padding: '12px 0' }}>No water logged on this day.</div>}</div>
    </div> : <div className="card col gap12">
      <div className="lbl sm">{r.label} · {days.length} days</div>
      <div className="grid3"><div><div className="lbl sm">Daily average</div><div className="num b">{logged.length ? fv(logged.reduce((a, b) => a + b, 0) / logged.length) : '—'}</div></div><div><div className="lbl sm">Days logged</div><div className="num b">{logged.length} of {days.length}</div></div><div><div className="lbl sm">Goal met</div><div className="num b">{vals.filter((v) => v >= tg.water_ml).length} days</div></div></div>
      <Bars data={bucket(days, (d) => C.toVol(sumOf(d), u))} target={C.toVol(tg.water_ml, u)} color="var(--fib)" />
      <div className="lbl sm">Average counts only days with entries. Dashed line = goal.</div>
    </div>}
    <button className="btn2" onClick={() => app.nav('reminders')}><Icon d={I.bell} size={18} />Hydration reminders</button>
  </div>;
}
