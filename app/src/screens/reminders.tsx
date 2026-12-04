import { h, useState, useEffect } from '../react.js';
import * as NT from '../notify.js';
import * as HL from '../health.js';
import * as db from '../db.js';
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
    <Alerts count={rows.filter((r) => r.enabled).length} />
    {rows.length ? <div className="card list">{rows.sort((a, b) => String(a.time).localeCompare(String(b.time))).map((r) => { const cat = CATS.find((c) => c[0] === r.category) || CATS[8]; const days = String(r.days || '1111111'); return <div key={r.id} className="li" style={{ cursor: 'default' }}>
      <span className="av" style={{ background: r.enabled ? 'var(--accSoft)' : 'var(--soft)', color: r.enabled ? 'var(--acc)' : 'var(--mut)' }}><Icon d={cat[2]} /></span>
      <button className="f1" style={{ border: 0, background: 'none', padding: 0, textAlign: 'left', color: 'var(--ink)', font: 'inherit', cursor: 'pointer' }} onClick={() => setEdit(r)}>
        <div className="row between" style={{ gap: 6 }}><span style={{ fontWeight: 500 }}>{r.title}</span><span className="num sb sm">{r.time}</span></div>
        <div className="row" style={{ gap: 3, marginTop: 5 }}>{DL.map((l, i) => <span key={i} style={{ width: 18, height: 18, borderRadius: 9, fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', background: days[i] === '1' ? 'var(--ink)' : 'transparent', color: days[i] === '1' ? 'var(--bg)' : 'var(--mut)' }}>{l}</span>)}</div>
      </button>
      <Switch on={!!r.enabled} label={r.title} onToggle={async () => { await app.save('reminders', { ...r, enabled: !r.enabled }); NT.refreshLocal(app.profileId); }} />
    </div>; })}</div> : <Empty title="No reminders yet" text="Medication, supplements, water, meals, weigh-ins, waist, exercise or anything else." />}
    <button className="btn" onClick={() => setEdit({})}><Icon d={I.plus} size={20} />New reminder</button>
    <RemSheet r={edit} onClose={() => setEdit(null)} />
  </div>;
}
function RemSheet({ r, onClose }: any) {
  const app = useApp();
  const [f, setF] = useState<any>(null);
  const diary = useRows('diary', app.profileId);
  if (!r) return null;
  const cur = f || { title: r.title || '', category: r.category || 'medication', time: r.time || '08:00', days: r.days || '1111111', start: r.start || C.today(), end: r.end || '', enabled: r.id ? !!r.enabled : true, meal: r.meal || '', smart: !!r.smart };
  const usual = cur.meal ? NT.usualMealTime(diary || [], cur.meal) : null;
  const plusHour = (t: string) => { const [h, m] = t.split(':').map(Number), x = Math.min(23 * 60 + 45, h * 60 + m + 60), q = Math.round(x / 15) * 15; return String(Math.floor(q / 60)).padStart(2, '0') + ':' + String(q % 60).padStart(2, '0'); };
  const set = (p: any) => setF({ ...cur, ...p });
  const close = () => { setF(null); onClose(); };
  const ok = cur.title.trim() && /^\d\d:\d\d$/.test(cur.time) && cur.days.includes('1') && (!cur.end || cur.end >= cur.start);
  return <Sheet open={!!r} onClose={close} title={r.id ? 'Edit reminder' : 'New reminder'}><div className="col gap12">
    <TextField label="Title" id="rem-title" value={cur.title} onChange={(v: string) => set({ title: v })} placeholder="e.g. Take vitamin D" />
    <div className="chips">{CATS.map(([k, l, d]) => <button key={k} className={'chip' + (cur.category === k ? ' on' : '')} onClick={() => set({ category: k })}><Icon d={d} size={15} />{l}</button>)}</div>
    {cur.category === 'meals' ? <div className="card col gap8" style={{ boxShadow: 'inset 0 0 0 1px var(--line)' }}>
      <div className="lbl sm">Which meal?</div>
      <div className="chips">{['Breakfast', 'Lunch', 'Dinner', 'Snacks'].map((m) => <button key={m} className={'chip' + (cur.meal === m ? ' on' : '')} aria-pressed={cur.meal === m} onClick={() => set({ meal: cur.meal === m ? '' : m, smart: cur.meal === m ? false : cur.smart || !r.id, title: cur.title || m })}>{m}</button>)}</div>
      {cur.meal ? <div className="row between" style={{ gap: 10 }}><div className="f1"><div className="sb sm">Only if {cur.meal.toLowerCase()} isn’t logged yet</div><div className="lbl xs">Smart reminder: stays quiet on days you’ve already logged it</div></div><Switch on={!!cur.smart} label="Only if this meal isn't logged yet" onToggle={() => set({ smart: !cur.smart })} /></div> : null}
      {cur.meal && usual ? <button className="chip s" style={{ alignSelf: 'flex-start' }} onClick={() => set({ time: plusHour(usual) })}>Use my usual time: {usual} + 1 h → {plusHour(usual)}</button> : null}
    </div> : null}
    <div className="grid2"><label className="f">Time<input className="inp" type="time" value={cur.time} onChange={(e: any) => set({ time: e.target.value })} /></label><label className="f">Starts<input className="inp" type="date" value={cur.start} onChange={(e: any) => set({ start: e.target.value })} /></label></div>
    <label className="f">Ends (optional)<input className="inp" type="date" value={cur.end} min={cur.start} onChange={(e: any) => set({ end: e.target.value })} /></label>
    <div className="lbl">Days</div>
    <div className="row between">{DL.map((l, i) => <button key={i} className={'chip' + (cur.days[i] === '1' ? ' on' : '')} style={{ padding: 0, width: 42, justifyContent: 'center' }} aria-pressed={cur.days[i] === '1'} onClick={() => set({ days: cur.days.slice(0, i) + (cur.days[i] === '1' ? '0' : '1') + cur.days.slice(i + 1) })}>{l}</button>)}</div>
    <button className="btn" disabled={!ok} onClick={async () => { await app.save('reminders', { ...r, ...cur, meal: cur.category === 'meals' ? cur.meal : '', smart: cur.category === 'meals' && !!cur.meal && !!cur.smart }); NT.refreshLocal(app.profileId); app.toast('Reminder saved'); close(); }}>Save reminder</button>
    {r.id ? <button className="btn2" style={{ color: 'var(--red)' }} onClick={async () => { await app.remove('reminders', r); NT.refreshLocal(app.profileId); close(); }}><Icon d={I.trash} size={18} />Delete</button> : null}
  </div></Sheet>;
}

/** How reminders reach you on this phone. */
function Alerts({ count }: any) {
  const app = useApp(), pid = app.profileId, android = HL.platform() === 'android';
  const [st, setSt] = useState<any>(null), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [msg, setMsg] = useState('');
  const load = async () => setSt(android ? { local: !!(await db.meta(NT.localKey(pid))) } : await NT.webPushState());
  useEffect(() => { load(); }, [pid]);
  const run = async (what: string, f: () => Promise<any>) => { setBusy(what); setErr(''); setMsg(''); try { const r = await f(); return r; } catch (e: any) { setErr(String(e && e.message || e)); } finally { setBusy(''); load(); } };
  if (!st) return null;
  let body: any = null;
  if (android) body = st.local ? <div className="col gap8"><div className="sm"><b>Alerts are on</b> for this phone. They ring even without internet.</div>
      <div className="lbl xs" style={{ lineHeight: 1.5 }}>On Samsung, set Settings → Apps → Chichay → Battery → <b>Unrestricted</b>, or Android may hold alerts back.</div>
      <div className="row" style={{ gap: 8 }}><button className="chip s" disabled={!!busy} onClick={() => run('re', async () => { const r = await NT.scheduleLocal(pid, true); app.toast(r.scheduled + ' alarm' + (r.scheduled === 1 ? '' : 's') + ' set'); })}>Re-set alarms</button><button className="chip s" disabled={!!busy} onClick={() => run('off', () => NT.stopLocal(pid))}>Turn off</button></div></div>
    : <button className="btn2" disabled={!!busy} onClick={() => run('on', async () => { const r = await NT.scheduleLocal(pid, true); app.toast(r.scheduled + ' alarm' + (r.scheduled === 1 ? '' : 's') + ' set on this phone'); })}><Icon d={I.bell} size={18} />{busy ? 'Setting alarms…' : 'Turn on alerts on this phone'}</button>;
  else if (!st.supported) body = <div className="sm" style={{ lineHeight: 1.5 }}>{st.reason === 'homescreen' ? 'On iPhone, notifications only work in the Home Screen app: in Safari tap Share → Add to Home Screen, then open it from there (iOS 16.4 or later).' : 'This browser can\'t receive notifications. Use the calendar option below.'}</div>;
  else if (!st.configured) body = <div className="sm" style={{ lineHeight: 1.5 }}>Phone notifications need a one-time setup: keys in your Apps Script and a free Cloudflare Worker that sends them (README, Phase 6). Until then, use the calendar option below.</div>;
  else if (st.subscribed && st.permission === 'granted') body = <div className="col gap8"><div className="sm"><b>Notifications are on</b> for this phone. They arrive within about 5 minutes of the reminder time, when the phone has internet.</div>
      <div className="row" style={{ gap: 8 }}><button className="chip s" disabled={!!busy} onClick={() => run('test', async () => { setMsg(await NT.sendTest()); })}>{busy === 'test' ? 'Sending…' : 'Send a test'}</button><button className="chip s" disabled={!!busy} onClick={() => run('off', () => NT.turnOffWebPush())}>Turn off</button></div></div>;
  else body = <button className="btn2" id="push-on" disabled={!!busy} onClick={() => run('on', async () => { await NT.turnOnWebPush(); app.toast('Notifications are on'); })}><Icon d={I.bell} size={18} />{busy ? 'Turning on…' : 'Turn on notifications'}</button>;
  return <div className="card col gap12">
    <div className="row between"><span className="h2" style={{ fontSize: 16 }}>Alerts</span><span className="lbl sm">{count} active reminder{count === 1 ? '' : 's'}</span></div>
    {body}
    <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }} className="col gap8">
      <button className="btn2" id="ics" disabled={!count || !!busy} onClick={() => run('ics', async () => { const how = await NT.downloadCalendar(pid); if (how !== 'cancelled') app.toast(how === 'shared' ? 'Choose Calendar to add them' : 'Calendar file saved: open it to add the reminders'); })}><Icon d={I.cal} size={18} />Add reminders to Calendar</button>
      <div className="lbl xs" style={{ lineHeight: 1.5 }}>Most dependable for medication: the phone's own calendar rings even offline. Add them again after you change reminders (remove the old ones first).</div>
    </div>
    {msg ? <div className="sm" style={{ lineHeight: 1.5 }} aria-live="polite">{msg}</div> : null}
    {err ? <div className="err" style={{ lineHeight: 1.5 }}>{err}</div> : null}
  </div>;
}
