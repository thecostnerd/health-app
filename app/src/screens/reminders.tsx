import { h, Fragment, useState, useEffect } from '../react.js';
import * as NT from '../notify.js';
import * as HL from '../health.js';
import * as db from '../db.js';
import { useApp, useRows, prefsOf, setPref } from '../store.js';
import * as sync from '../sync.js';
import { Icon, I, Switch, Sheet, Chips, TextField, Empty } from '../ui.js';
import * as C from '../calc.js';

const CATS: [string, string, string][] = [['medication', 'Medication', I.pill], ['supplements', 'Supplements', I.capsule], ['water', 'Water', I.drop], ['meals', 'Meals', I.fork], ['weight', 'Weight', I.scale], ['waist', 'Waist', I.tape], ['exercise', 'Exercise', I.dumbbell], ['walk', 'Walk', I.walk], ['other', 'Other', I.bell]];
const DL = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
/** v0.12: people in the household and the reminders you set for them (fetched from the backend, cached for offline). */
function useOthers() {
  const app = useApp(), pid = app.profileId; const [o, setO] = useState<any>(null); const [n, setN] = useState(0);
  useEffect(() => { let alive = true; db.meta<any>('remOut:' + pid).then((v) => { if (alive && v) setO(v); });
    (async () => { const s = await db.meta<any>('session'); if (!s) return; try { const r = await sync.call({ action: 'remindList', token: s.token }); if (r && r.ok && alive) { const v = { people: r.people, sent: r.sent }; setO(v); db.setMeta('remOut:' + pid, v); } } catch (e) {} })();
    return () => { alive = false; }; }, [pid, n]);
  return { people: (o && o.people) || [], sent: (o && o.sent) || [], reload: () => setN(n + 1) };
}
export async function saveForOther(app: any, to: string, r: any) {
  const s = await db.meta<any>('session'); if (!s) throw new Error('Sign in again to send reminders to others');
  const row = { ...r, id: r.id || C.uid(), updated_at: new Date().toISOString(), deleted: !!r.deleted };
  const res = await sync.call({ action: 'remindSave', token: s.token, to, reminder: row });
  if (!res || !res.ok) throw new Error(res && res.error === 'not_allowed' ? 'They turned off reminders from others' : res && res.error === 'run_setup' ? 'The backend needs its Setup run first' : 'Couldn’t send it. Check your internet and try again.');
}
function RemRow({ r, onEdit, onToggle, from }: any) {
  const cat = CATS.find((c) => c[0] === r.category) || CATS[8]; const days = String(r.days || '1111111');
  return <div className="row" style={{ gap: 12, padding: '12px 14px', alignItems: 'center' }}>
    <span className="av" style={{ background: r.enabled ? 'var(--accSoft)' : 'var(--soft)', color: r.enabled ? 'var(--acc)' : 'var(--mut)' }}><Icon d={cat[2]} /></span>
    <button className="f1" style={{ border: 0, background: 'none', padding: 0, textAlign: 'left', color: 'var(--ink)', font: 'inherit', cursor: onEdit ? 'pointer' : 'default' }} onClick={onEdit || undefined}>
      <div className="row between" style={{ gap: 6 }}><span style={{ fontWeight: 500 }}>{r.title}</span><span className="num sb sm">{String(r.time).slice(0, 5)}</span></div>
      <div className="row" style={{ gap: 3, marginTop: 5, alignItems: 'center' }}>{DL.map((l, i) => <span key={i} style={{ width: 18, height: 18, borderRadius: 9, fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', background: days[i] === '1' ? 'var(--accSoft)' : 'transparent', color: days[i] === '1' ? 'var(--acc)' : 'var(--mut)' }}>{l}</span>)}{from ? <span className="lbl xs" style={{ marginLeft: 6 }}>from {from}</span> : null}</div>
    </button>
    <Switch on={!!r.enabled} label={r.title} onToggle={onToggle} />
  </div>;
}
export function Reminders() {
  const app = useApp(), pid = app.profileId, rows = useRows('reminders', pid), O = useOthers();
  const [edit, setEdit] = useState<any>(null);
  if (!rows) return null;
  const mine = rows.filter((r) => !r.by || r.by === pid), got = rows.filter((r) => r.by && r.by !== pid), allow = prefsOf(app.profile).fromOthers !== false;
  const nameOf = (id: string) => (O.people.find((p: any) => p.id === id) || {}).name || 'someone';
  const byTime = (a: any, b: any) => String(a.time).localeCompare(String(b.time));
  const sentBy: Record<string, any[]> = {}; O.sent.forEach((r: any) => (sentBy[r.profile_id] = sentBy[r.profile_id] || []).push(r));
  const tog = async (r: any) => { await app.save('reminders', { ...r, enabled: !r.enabled }); NT.refreshLocal(pid); };
  return <div className="col gap12">
    <Alerts count={mine.filter((r) => r.enabled).length + (allow ? got.filter((r) => r.enabled).length : 0)} />
    <div className="lbl sm sb" style={{ margin: '4px 4px -4px' }}>Mine</div>
    {mine.length ? <div className="card list">{mine.sort(byTime).map((r) => <RemRow key={r.id} r={r} onEdit={() => setEdit(r)} onToggle={() => tog(r)} />)}</div> : <Empty title="No reminders yet" text="Medication, supplements, water, meals, weigh-ins, waist, exercise or anything else." />}
    {got.length ? <><div className="lbl sm sb" style={{ margin: '4px 4px -4px' }}>Set for you by others</div>
      <div className={'card list' + (allow ? '' : ' dim')}>{got.sort(byTime).map((r) => <RemRow key={r.id} r={r} from={nameOf(r.by)} onToggle={() => tog(r)} />)}</div>
      {!allow ? <div className="lbl xs" style={{ margin: '-4px 4px 0' }}>Paused: you turned off reminders from others.</div> : null}</> : null}
    {Object.keys(sentBy).map((to) => <div key={to} className="col gap8"><div className="lbl sm sb" style={{ margin: '4px 4px 0' }}>For {nameOf(to)}</div>
      <div className="card list">{sentBy[to].sort(byTime).map((r: any) => <RemRow key={r.id} r={r} onEdit={() => setEdit({ ...r, _to: to })} onToggle={async () => { try { await saveForOther(app, to, { ...r, enabled: !r.enabled }); O.reload(); } catch (e: any) { app.toast(e.message); } }} />)}</div></div>)}
    <button className="btn" onClick={() => setEdit({})}><Icon d={I.plus} size={20} />New reminder</button>
    {O.people.length ? <div className="card row between" style={{ gap: 10 }}><div className="f1"><div className="sb sm">Allow reminders from others</div><div className="lbl xs">Others in your household can set reminders that ring on your phone. You can switch each one off.</div></div><Switch on={allow} label="Allow reminders from others" onToggle={async () => { await setPref(app, 'fromOthers', !allow); NT.refreshLocal(pid); }} /></div> : null}
    <RemSheet r={edit} people={O.people} onSent={O.reload} onClose={() => setEdit(null)} />
  </div>;
}
function RemSheet({ r, people, onSent, onClose }: any) {
  const app = useApp();
  const [f, setF] = useState<any>(null); const [who, setWho] = useState<string[] | null>(null); const [busy, setBusy] = useState(false);
  const diary = useRows('diary', app.profileId);
  if (!r) return null;
  const cur = f || { title: r.title || '', category: r.category || 'medication', time: r.time || '08:00', days: r.days || '1111111', start: r.start || C.today(), end: r.end || '', enabled: r.id ? !!r.enabled : true, meal: r.meal || '', smart: !!r.smart };
  const usual = cur.meal ? NT.usualMealTime(diary || [], cur.meal) : null;
  const plusHour = (t: string) => { const [h, m] = t.split(':').map(Number), x = Math.min(23 * 60 + 45, h * 60 + m + 60), q = Math.round(x / 15) * 15; return String(Math.floor(q / 60)).padStart(2, '0') + ':' + String(q % 60).padStart(2, '0'); };
  const set = (p: any) => setF({ ...cur, ...p });
  const close = () => { setF(null); setWho(null); onClose(); };
  const fixedTo = r._to || '', isNew = !r.id, can = (people || []).filter((p: any) => p.allows), sel = who || ['me'];
  const togWho = (k: string) => { const n = sel.includes(k) ? sel.filter((x) => x !== k) : sel.concat([k]); setWho(n.length ? n : sel); };
  const row = () => ({ ...cur, meal: cur.category === 'meals' ? cur.meal : '', smart: cur.category === 'meals' && !!cur.meal && !!cur.smart });
  const nameOf = (id: string) => ((people || []).find((p: any) => p.id === id) || {}).name || 'them';
  const ok = cur.title.trim() && /^\d\d:\d\d$/.test(cur.time) && cur.days.includes('1') && (!cur.end || cur.end >= cur.start);
  return <Sheet open={!!r} onClose={close} title={r.id ? 'Edit reminder' : 'New reminder'}><div className="col gap12">
    {isNew && can.length ? <div className="col gap8"><div className="lbl sm">Who is it for?</div><div className="chips">{[['me', 'Me'] as [string, string]].concat(can.map((p: any) => [p.id, p.name] as [string, string])).map(([k, l]) => <button key={k} className={'chip' + (sel.includes(k) ? ' on' : '')} aria-pressed={sel.includes(k)} onClick={() => togWho(k)}>{l}</button>)}</div>
      {sel.some((k) => k !== 'me') ? <div className="lbl xs">It rings on their phone. They can switch it off, and you can change or delete it here.</div> : null}</div> : null}
    {fixedTo ? <div className="lbl sm">For {nameOf(fixedTo)} · rings on their phone</div> : null}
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
    <button className="btn" disabled={!ok || busy} onClick={async () => { setBusy(true); try {
      if (fixedTo) { const { _to, ...base } = r; await saveForOther(app, fixedTo, { ...base, ...row() }); app.toast('Reminder for ' + nameOf(fixedTo) + ' saved'); onSent && onSent(); }
      else if (!isNew) { await app.save('reminders', { ...r, ...row() }); NT.refreshLocal(app.profileId); app.toast('Reminder saved'); }
      else { const others = sel.filter((k) => k !== 'me'); if (sel.includes('me')) { await app.save('reminders', { ...row() }); NT.refreshLocal(app.profileId); }
        for (const to of others) await saveForOther(app, to, { ...row() });
        if (others.length) onSent && onSent();
        app.toast(others.length ? 'Reminder set for ' + sel.map((k) => (k === 'me' ? 'you' : nameOf(k))).join(' and ') : 'Reminder saved'); }
      close(); } catch (e: any) { app.toast(e.message || String(e)); } finally { setBusy(false); } }}>{busy ? 'Saving…' : 'Save reminder'}</button>
    {r.id ? <button className="btn2" style={{ color: 'var(--red)' }} onClick={async () => { if (fixedTo) { const { _to, ...base } = r; try { await saveForOther(app, fixedTo, { ...base, deleted: true }); onSent && onSent(); } catch (e: any) { app.toast(e.message); return; } } else { await app.remove('reminders', r); NT.refreshLocal(app.profileId); } close(); }}><Icon d={I.trash} size={18} />Delete</button> : null}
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
