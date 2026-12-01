import { h, useState } from '../react.js';
import { useApp, useRows } from '../store.js';
import { Icon, I, Switch, Sheet, Chips, TextField, Empty } from '../ui.js';
import * as C from '../calc.js';

const CATS: [string, string, string][] = [['medication', 'Medication', I.pill], ['supplements', 'Supplements', I.capsule], ['water', 'Water', I.drop], ['meals', 'Meals', I.fork], ['weight', 'Weight', I.scale], ['waist', 'Waist', I.tape], ['exercise', 'Exercise', I.dumbbell], ['walk', 'Walk', I.walk], ['other', 'Other', I.bell]];
const DL = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export function Reminders() {
  const app = useApp(), rows = useRows('reminders', app.profileId);
  const [edit, setEdit] = useState<any>(null);
  if (!rows) return null;
  return <div className="col gap12">
    <div className="card" style={{ background: 'var(--soft)', borderColor: 'transparent' }}><div className="sb sm">Notifications arrive in Phase 6</div><div className="sm" style={{ lineHeight: 1.5, marginTop: 4 }}>You can set up reminders now. Alerts that fire on time are added with the phone apps in Phase 6 (on-device alarms on both phones). Until then, nothing will ring.</div></div>
    {rows.length ? <div className="card list">{rows.sort((a, b) => String(a.time).localeCompare(String(b.time))).map((r) => { const cat = CATS.find((c) => c[0] === r.category) || CATS[8]; const days = String(r.days || '1111111'); return <div key={r.id} className="li" style={{ cursor: 'default' }}>
      <span className="av" style={{ background: r.enabled ? 'var(--accSoft)' : 'var(--soft)', color: r.enabled ? 'var(--acc)' : 'var(--mut)' }}><Icon d={cat[2]} /></span>
      <button className="f1" style={{ border: 0, background: 'none', padding: 0, textAlign: 'left', color: 'var(--ink)', font: 'inherit', cursor: 'pointer' }} onClick={() => setEdit(r)}>
        <div className="row between" style={{ gap: 6 }}><span style={{ fontWeight: 500 }}>{r.title}</span><span className="num sb sm">{r.time}</span></div>
        <div className="row" style={{ gap: 3, marginTop: 5 }}>{DL.map((l, i) => <span key={i} style={{ width: 18, height: 18, borderRadius: 9, fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', background: days[i] === '1' ? 'var(--ink)' : 'transparent', color: days[i] === '1' ? 'var(--bg)' : 'var(--mut)' }}>{l}</span>)}</div>
      </button>
      <Switch on={!!r.enabled} label={r.title} onToggle={() => app.save('reminders', { ...r, enabled: !r.enabled })} />
    </div>; })}</div> : <Empty title="No reminders yet" text="Medication, supplements, water, meals, weigh-ins, waist, exercise or anything else." />}
    <button className="btn" onClick={() => setEdit({})}><Icon d={I.plus} size={20} />New reminder</button>
    <RemSheet r={edit} onClose={() => setEdit(null)} />
  </div>;
}
function RemSheet({ r, onClose }: any) {
  const app = useApp();
  const [f, setF] = useState<any>(null);
  if (!r) return null;
  const cur = f || { title: r.title || '', category: r.category || 'medication', time: r.time || '08:00', days: r.days || '1111111', start: r.start || C.today(), end: r.end || '', enabled: r.id ? !!r.enabled : true };
  const set = (p: any) => setF({ ...cur, ...p });
  const close = () => { setF(null); onClose(); };
  const ok = cur.title.trim() && /^\d\d:\d\d$/.test(cur.time) && cur.days.includes('1') && (!cur.end || cur.end >= cur.start);
  return <Sheet open={!!r} onClose={close} title={r.id ? 'Edit reminder' : 'New reminder'}><div className="col gap12">
    <TextField label="Title" id="rem-title" value={cur.title} onChange={(v: string) => set({ title: v })} placeholder="e.g. Take vitamin D" />
    <div className="chips">{CATS.map(([k, l, d]) => <button key={k} className={'chip' + (cur.category === k ? ' on' : '')} onClick={() => set({ category: k })}><Icon d={d} size={15} />{l}</button>)}</div>
    <div className="grid2"><label className="f">Time<input className="inp" type="time" value={cur.time} onChange={(e: any) => set({ time: e.target.value })} /></label><label className="f">Starts<input className="inp" type="date" value={cur.start} onChange={(e: any) => set({ start: e.target.value })} /></label></div>
    <label className="f">Ends (optional)<input className="inp" type="date" value={cur.end} min={cur.start} onChange={(e: any) => set({ end: e.target.value })} /></label>
    <div className="lbl">Days</div>
    <div className="row between">{DL.map((l, i) => <button key={i} className={'chip' + (cur.days[i] === '1' ? ' on' : '')} style={{ padding: 0, width: 42, justifyContent: 'center' }} aria-pressed={cur.days[i] === '1'} onClick={() => set({ days: cur.days.slice(0, i) + (cur.days[i] === '1' ? '0' : '1') + cur.days.slice(i + 1) })}>{l}</button>)}</div>
    <button className="btn" disabled={!ok} onClick={async () => { await app.save('reminders', { ...r, ...cur }); app.toast('Reminder saved'); close(); }}>Save reminder</button>
    {r.id ? <button className="btn2" style={{ color: 'var(--red)' }} onClick={async () => { await app.remove('reminders', r); close(); }}><Icon d={I.trash} size={18} />Delete</button> : null}
  </div></Sheet>;
}
