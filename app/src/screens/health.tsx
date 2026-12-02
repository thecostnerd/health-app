import { h, useState, useEffect } from '../react.js';
import { useApp } from '../store.js';
import { Icon, I } from '../ui.js';
import * as db from '../db.js';
import * as sync from '../sync.js';
import * as HL from '../health.js';
import * as C from '../calc.js';

const pl = (n: number, w: string) => n + ' ' + w + (n === 1 ? '' : 's');
function ago(iso: string) {
  if (!iso) return 'never';
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : C.fmtDate(iso.slice(0, 10));
}
function useHealthState() {
  const app = useApp(), pid = app.profileId;
  const [st, setSt] = useState<any>({ ready: false });
  const load = async () => setSt({ ready: true, avail: await HL.availability(), on: !!(await db.meta(HL.enabledKey(pid))), last: (await db.meta<string>(HL.lastKey(pid))) || '' });
  useEffect(() => { load(); }, [pid]);
  return [st, load] as const;
}

/** Small card on the Steps and Sleep screens: connect, or when it last synced. */
export function HealthCard({ what }: any) {
  const app = useApp(); const [st, load] = useHealthState(); const [busy, setBusy] = useState(false);
  if (!st.ready) return null;
  const run = async () => { setBusy(true); try { if (!st.on) await HL.connect(app.profileId); const s = await HL.syncHealth(app.profileId); app.toast(s.errors.length ? 'Synced with gaps: ' + s.errors[0] : 'Synced ' + pl(s.stepDays, 'day') + ' of activity, ' + pl(s.sleepNights, 'night') + ' of sleep'); } catch (e: any) { app.toast('Couldn\'t read ' + HL.NAME() + ': ' + String(e && e.message || e)); } finally { setBusy(false); load(); } };
  if (!HL.isNative()) return <button className="quick" onClick={() => app.nav('health')}><span className="qi" style={{ background: 'var(--accSoft)', color: 'var(--acc)' }}><Icon d={I.watch} size={18} /></span><span className="f1"><b>Get {what} from your watch</b><span>iPhone: an iPhone Shortcut sends it here. Android: the installed app. Tap to set up.</span></span><Icon d={I.right} size={18} /></button>;
  if (!st.avail || !st.avail.available) return <button className="quick" onClick={() => app.nav('health')}><span className="qi" style={{ background: '#FEF3C7', color: '#D97706' }}><Icon d={I.watch} size={18} /></span><span className="f1"><b>{HL.NAME()} isn't available</b><span>{st.avail && st.avail.reason ? st.avail.reason : 'Tap for details'}</span></span><Icon d={I.right} size={18} /></button>;
  return <div className="quick" style={{ cursor: 'default' }}><span className="qi" style={{ background: 'var(--accSoft)', color: 'var(--acc)' }}><Icon d={I.watch} size={18} /></span>
    <span className="f1"><b>{st.on ? HL.NAME() + ' connected' : 'Connect ' + HL.NAME()}</b><span>{st.on ? 'Last synced ' + ago(st.last) : what + ' from your watch, read once you allow it'}</span></span>
    <button className="chip s" disabled={busy} onClick={run}>{busy ? 'Syncing…' : st.on ? 'Sync now' : 'Connect'}</button></div>;
}

/** Me → Watch and health data */
export function HealthSettings() {
  const app = useApp(), pid = app.profileId; const [st, load] = useHealthState();
  const [busy, setBusy] = useState(false), [res, setRes] = useState<any>(null), [tok, setTok] = useState(''), [err, setErr] = useState('');
  const plat = HL.platform();
  const doSync = async (days?: number) => { setBusy(true); setErr(''); try { if (!st.on) await HL.connect(pid); setRes(await HL.syncHealth(pid, days ? { days } : {})); } catch (e: any) { setErr(String(e && e.message || e)); } finally { setBusy(false); load(); } };
  const makeToken = async () => { setErr(''); try { const s = await db.meta<sync.Session>('session'); const r = await sync.call({ action: 'shortcutToken', token: s && s.token }); if (!r.ok) throw new Error(r.error); setTok(r.token); } catch (e: any) { setErr('Couldn\'t create the code: ' + String(e && e.message || e)); } };
  const copy = (t: string) => { try { navigator.clipboard.writeText(t); app.toast('Copied'); } catch (e) { app.toast('Select and copy it by hand'); } };
  if (!st.ready) return null;
  return <div className="col gap12">
    {HL.isNative() ? <div className="card col gap12">
      <div className="row" style={{ gap: 12 }}><span className="av" style={{ background: 'var(--accSoft)', color: 'var(--acc)' }}><Icon d={I.watch} /></span><div className="f1"><div className="h2" style={{ fontSize: 16 }}>{HL.NAME()}</div><div className="lbl sm">{st.avail.available ? (st.on ? 'Connected · last synced ' + ago(st.last) : 'Not connected yet') : 'Not available: ' + (st.avail.reason || 'unknown reason')}</div></div></div>
      {st.avail.available ? <div className="grid2">
        <button className="btn" disabled={busy} onClick={() => doSync()}>{busy ? 'Reading…' : st.on ? 'Sync now' : 'Connect'}</button>
        {st.on ? <button className="btn2" disabled={busy} onClick={() => doSync(60)}>Re-read 60 days</button> : <span />}
      </div> : null}
      {res ? <div className="sm" aria-live="polite">Read {pl(res.days, 'day')}: activity on {pl(res.stepDays, 'day')}, sleep on {pl(res.sleepNights, 'night')}.{res.errors.length ? ' Some data couldn\'t be read: ' + res.errors.join('; ') : ''}</div> : null}
      {plat === 'android' ? <div className="col gap8">
        <div className="lbl sm" style={{ lineHeight: 1.5 }}><b>For Garmin:</b> in the Garmin Connect app, turn on Health Connect sharing (Settings → Connected apps → Health Connect). Then, in Health Connect, put <b>Garmin Connect first</b> under Data and access → Steps (and Sleep) → Data sources and priority, so the phone's own step counter isn't counted instead.</div>
        <button className="btn2" onClick={() => HL.plug().openHealthConnectSettings()}>Open Health Connect settings</button>
      </div> : <div className="lbl sm" style={{ lineHeight: 1.5 }}>Apple Watch data comes through the Health app. To change what this app may read: Health app → your picture → Apps → Chichay. The app reads when you open it, and again after 10 minutes in use.</div>}
      {st.on ? <button className="link" style={{ alignSelf: 'flex-start' }} onClick={async () => { await HL.disconnect(pid); load(); }}>Stop syncing on this phone</button> : null}
    </div> : <div className="card col gap8">
      <div className="h2" style={{ fontSize: 16 }}>Getting watch data into the web app</div>
      <div className="sm" style={{ lineHeight: 1.55 }}>A browser can't read Apple Health or Health Connect directly. Two ways in:
        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}><li><b>iPhone + Apple Watch:</b> the iPhone Shortcut below sends today's steps, active energy and sleep to your Sheet.</li><li><b>Samsung + Garmin:</b> the Android app (APK) reads Health Connect, which Garmin Connect writes to.</li></ul>
        Either way it lands in your Sheet, and this app shows it after its next sync.</div>
    </div>}

    {plat !== 'android' ? <div className="card col gap8">
      <div className="h2" style={{ fontSize: 16 }}>iPhone: Shortcut</div>
      <div className="sm" style={{ lineHeight: 1.55 }}>An iPhone Shortcut can send today's steps, active energy and last night's sleep straight to your Sheet. It only works while the iPhone is unlocked, so run it from an automation like "when I open the Health app". The README (Phase 5 setup, step D) has the step-by-step recipe.</div>
      <details className="tipbox"><summary>Numbers different from the Health app?</summary>
        <div className="sm" style={{ lineHeight: 1.55 }}>The Health app merges iPhone and Apple Watch records so nothing counts twice. Let Chichay do the same: send the raw records and it rebuilds each day itself (this also repairs earlier days).</div>
        <ol className="sm" style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.55 }}>
          <li><b>Find Health Samples</b>: Type <b>Steps</b>, Start Date <b>is in the last 2 days</b>. No Group By, no Source filter.</li>
          <li><b>Repeat with Each</b> sample → <b>Text</b>: <code>Start Date|End Date|Value|Source</code> using the Repeat Item's details, with both dates set to <b>ISO 8601</b> and <b>Include ISO 8601 Time</b> on → <b>Add to Variable</b> <i>StepLines</i>.</li>
          <li>Do the same for <b>Sleep</b> (last 7 days) into <i>SleepLines</i>.</li>
          <li>In <b>Get Contents of URL</b>, add <code>steps_samples</code> = StepLines and <code>sleep_samples</code> = SleepLines (remove the old <code>steps</code> and <code>asleep_min</code> fields), and <code>date</code> = Current Date in format <code>yyyy-MM-dd</code>.</li>
          <li>Add <b>Get Dictionary Value</b> <code>summary</code> → <b>Show Result</b>. It lists each day, for example "2026-12-02: 2619 steps (Watch 2619 + iPhone-only 0)".</li>
        </ol>
        <div className="lbl xs" style={{ marginTop: 6 }}>If the summary says "Watch 0", the Source detail isn't reaching Chichay. Check step 2.</div>
      </details>
      {!tok ? <button className="btn2" onClick={makeToken}><Icon d={I.bolt} size={18} />Create a Shortcut code</button> : <div className="col gap8">
        <label className="f">Address (paste into the Shortcut)<input className="inp" readOnly value={sync.getApiUrl()} onFocus={(e: any) => e.target.select()} /></label>
        <button className="chip s" style={{ alignSelf: 'flex-start' }} onClick={() => copy(sync.getApiUrl())}>Copy address</button>
        <label className="f">Shortcut code (keep it private, valid 180 days)<input className="inp" readOnly value={tok} onFocus={(e: any) => e.target.select()} /></label>
        <button className="chip s" style={{ alignSelf: 'flex-start' }} onClick={() => copy(tok)}>Copy code</button>
        <div className="lbl xs">This code can only add steps and sleep for {app.name}. Signing out of every device, or changing the PIN, doesn't cancel it; create a new one and delete the old Shortcut if it's ever shared by mistake.</div>
      </div>}
    </div> : null}
    {err ? <div className="err">{err}</div> : null}
  </div>;
}
