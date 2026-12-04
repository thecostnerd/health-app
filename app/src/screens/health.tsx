import { h, Fragment, useState, useEffect } from '../react.js';
import { useApp, useRows } from '../store.js';
import { Icon, I, Sheet } from '../ui.js';
import * as db from '../db.js';
import * as sync from '../sync.js';
import * as HL from '../health.js';
import * as C from '../calc.js';
import * as HI from '../healthimport.js';
import * as HB from '../bodyreadings.js';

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
  const run = async () => { setBusy(true); try { if (!st.on || await HL.needsReauth(app.profileId)) await HL.connect(app.profileId); const s = await HL.syncHealth(app.profileId); app.toast(s.errors.length ? 'Synced with gaps: ' + s.errors[0] : 'Synced ' + pl(s.stepDays, 'day') + ' of activity, ' + pl(s.sleepNights, 'night') + ' of sleep' + (s.stressDays ? ', ' + pl(s.stressDays, 'stress day') : '')); } catch (e: any) { app.toast('Couldn\'t read ' + HL.NAME() + ': ' + String(e && e.message || e)); } finally { setBusy(false); load(); } };
  if (!HL.isNative()) return <button className="quick" onClick={() => app.nav('health')}><span className="qi" style={{ background: 'var(--accSoft)', color: 'var(--acc)' }}><Icon d={I.watch} size={18} /></span><span className="f1"><b>Get {what} from your watch</b><span>iPhone: an iPhone Shortcut sends it here. Android: the installed app. Tap to set up.</span></span><Icon d={I.right} size={18} /></button>;
  if (!st.avail || !st.avail.available) return <button className="quick" onClick={() => app.nav('health')}><span className="qi" style={{ background: '#FEF3C7', color: '#D97706' }}><Icon d={I.watch} size={18} /></span><span className="f1"><b>{HL.NAME()} isn't available</b><span>{st.avail && st.avail.reason ? st.avail.reason : 'Tap for details'}</span></span><Icon d={I.right} size={18} /></button>;
  return <div className="quick" style={{ cursor: 'default' }}><span className="qi" style={{ background: 'var(--accSoft)', color: 'var(--acc)' }}><Icon d={I.watch} size={18} /></span>
    <span className="f1"><b>{st.on ? HL.NAME() + ' connected' : 'Connect ' + HL.NAME()}</b><span>{st.on ? 'Last synced ' + ago(st.last) : what + ' from your watch, read once you allow it'}</span></span>
    <button className="chip s" disabled={busy} onClick={run}>{busy ? 'Syncing…' : st.on ? 'Sync now' : 'Connect'}</button></div>;
}

/** Me → Watch and health data */
/** v0.10.1: where the stress score's heart rate comes from, with the steps for each phone. */
function HeartRateCard({ native, plat }: any) {
  const app = useApp(), rows = useRows('stress_daily', app.profileId) || [], scored = rows.filter((r: any) => !r.deleted && r.score !== '' && r.score != null).length;
  return <div className="card col gap12 hrcard">
    <div className="row" style={{ gap: 12 }}><span className="av" style={{ background: '#CCFBF1', color: '#0F766E' }}><Icon d={I.heart} /></span><div className="f1"><div className="h2" style={{ fontSize: 16 }}>Heart rate for the stress score</div><div className="lbl sm">{scored ? scored + ' days scored so far' : 'No heart rate yet'} · needs 7 days to learn your usual</div></div></div>
    {native ? <div className="sm" style={{ lineHeight: 1.55 }}>This phone reads heart rate when you tap <b>Sync now</b> below (allow heart rate when asked). The first sync reads the last 30 days; <b>Re-read 60 days</b> fills in older days.</div> : <>
      <div className="hrstep"><b>iPhone + Apple Watch</b><ol><li>On the iPhone, open <b>Health</b> → your picture → <b>Export All Health Data</b> → save <i>export.zip</i> to Files.</li><li>Here: <b>Import Apple Health history</b> (below) → pick the file → tick <b>Heart rate → stress scores</b> → Import.</li><li>This fills in up to 60 past days. To keep it current, use the installed iPhone app (<b>Me → Watch & health → Sync now</b>) or import again every week or two. The Shortcut can’t send heart rate.</li></ol></div>
      <div className="hrstep"><b>Samsung + Garmin</b><ol><li>Garmin Connect → Settings → Connected apps → <b>Health Connect</b> → allow <b>Heart rate</b>.</li><li>Open the installed <b>Chichay Android app</b> (not this browser) → <b>Me → Watch & health → Sync now</b> → allow heart rate.</li><li>The first sync reads the last 30 days of heart rate. If you had synced before, tap <b>Re-read 60 days</b> once.</li></ol></div>
      <div className="lbl xs" style={{ lineHeight: 1.5 }}>There’s no Sync now button here because a browser can’t read Apple Health or Health Connect; only the installed apps (or the import) can.</div></>}
  </div>;
}

export function HealthSettings() {
  const app = useApp(), pid = app.profileId; const [st, load] = useHealthState();
  const [busy, setBusy] = useState(false), [res, setRes] = useState<any>(null), [tok, setTok] = useState(''), [err, setErr] = useState(''), [open, setOpen] = useState('');
  const plat = HL.platform();
  const act = useRows('activity_daily', pid) || [], slp = useRows('sleep_daily', pid) || [], str = useRows('stress_daily', pid) || [], wts = useRows('weights', pid) || [], meas = useRows('measures', pid) || [];
  const doSync = async (days?: number) => { setBusy(true); setErr(''); try { if (!st.on || await HL.needsReauth(pid)) await HL.connect(pid); setRes(await HL.syncHealth(pid, days ? { days } : {})); } catch (e: any) { setErr(String(e && e.message || e)); } finally { setBusy(false); load(); } };
  const makeToken = async () => { setErr(''); try { const s = await db.meta<sync.Session>('session'); const r = await sync.call({ action: 'shortcutToken', token: s && s.token }); if (!r.ok) throw new Error(r.error); setTok(r.token); } catch (e: any) { setErr('Couldn\'t create the code: ' + String(e && e.message || e)); } };
  const copy = (t: string) => { try { navigator.clipboard.writeText(t); app.toast('Copied'); } catch (e) { app.toast('Select and copy it by hand'); } };
  if (!st.ready) return null;
  // v0.12: one status card (what data has arrived, and how recently), then a short list of ways to connect, each opening its own steps.
  const live = (xs: any[]) => xs.filter((r: any) => !r.deleted);
  const lastOf = (xs: any[], ok: (r: any) => boolean) => live(xs).filter(ok).map((r: any) => String(r.date)).sort().pop() || '';
  const since = (d: string) => { if (!d) return 'none yet'; const n = C.daysBetween(d, C.today()); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 7 ? n + ' days ago' : C.fmtDate(d); };
  const fresh = (d: string) => !!d && C.daysBetween(d, C.today()) <= 2;
  const dSteps = lastOf(act, (r) => Number(r.steps) > 0), dSleep = lastOf(slp, (r) => Number(r.asleep_min) > 0), dHr = lastOf(str, (r) => r.score !== '' && r.score != null), dW = lastOf(wts, () => true), dBf = lastOf(meas, (r) => r.site === 'body_fat');
  const srcs = new Set(live(act).concat(live(slp)).map((r: any) => String(r.source || '')));
  const usesShortcut = srcs.has('shortcut'), usesImport = srcs.has('apple_health'), usesScale = !!dBf;
  const chips: [string, string, string][] = [['Steps', dSteps, I.walk || I.bolt], ['Sleep', dSleep, I.moon], ['Heart rate', dHr, I.heart], ['Weight', dW, I.scale]];
  const ways: [string, string, string, string, boolean, boolean][] = [];   // key, title, sub, icon, in use, show
  ways.push(['app', HL.isNative() ? HL.NAME() : 'Chichay phone app', HL.isNative() ? (st.on ? 'Reads steps, sleep, heart rate and scale readings' : 'Allow it once to read your watch data') : 'Android: reads Health Connect (Garmin, Samsung). iPhone: Apple Health.', I.watch, !!(HL.isNative() && st.on), true]);
  ways.push(['shortcut', 'iPhone Shortcut', 'Sends today’s steps and sleep from the web app', I.bolt, usesShortcut, plat !== 'android']);
  ways.push(['import', 'Apple Health history', 'Fill in past months from an export file', I.down || I.cal, usesImport, plat !== 'android']);
  ways.push(['scale', 'Smart scale', 'Weight and body fat from Eufy and others', I.scale, usesScale, true]);
  const helpRows: [string, string][] = [['hr', 'Heart rate for the stress score'], ...(plat !== 'android' ? [['numbers', 'Numbers different from the Health app?'] as [string, string]] : []), ...(plat !== 'ios' ? [['garmin', 'Garmin steps counted twice or missing?'] as [string, string]] : [])];
  const anyFresh = [dSteps, dSleep, dHr, dW].some(fresh);
  return <div className="col gap12">
    <div className="card col gap12 hstat">
      <div className="row" style={{ gap: 12 }}><span className="av" style={{ background: anyFresh ? 'color-mix(in srgb,var(--green) 16%,transparent)' : 'var(--soft)', color: anyFresh ? 'var(--green)' : 'var(--mut)' }}><Icon d={I.watch} /></span>
        <div className="f1"><div className="h2" style={{ fontSize: 16 }}>{anyFresh ? 'Data is coming in' : dSteps || dSleep || dW ? 'Nothing new lately' : 'No watch data yet'}</div>
          <div className="lbl sm">{HL.isNative() ? (st.avail.available ? (st.on ? 'Last synced ' + ago(st.last) : 'Not connected on this phone') : HL.NAME() + ' isn’t available: ' + (st.avail.reason || 'unknown reason')) : 'Arrives through the phone app, Shortcut or import below'}</div></div></div>
      <div className="hchips">{chips.map(([l, d, ic]) => <div key={l} className={'hchip' + (fresh(d) ? ' ok' : d ? '' : ' none')}><Icon d={ic} size={15} /><b>{l}</b><span>{since(d)}</span></div>)}</div>
      {HL.isNative() && st.avail.available ? <div className="grid2">
        <button className="btn" disabled={busy} onClick={() => doSync()}>{busy ? 'Reading…' : st.on ? 'Sync now' : 'Connect'}</button>
        {st.on ? <button className="btn2" disabled={busy} onClick={() => doSync(60)}>Re-read 60 days</button> : <span />}
      </div> : null}
      {res ? <div className="sm" aria-live="polite">Read {pl(res.days, 'day')}: activity on {pl(res.stepDays, 'day')}, sleep on {pl(res.sleepNights, 'night')}{res.scale ? ', ' + pl(res.scale, 'new scale reading') : ''}{res.stressDays ? ', stress score on ' + pl(res.stressDays, 'day') : ''}.{res.errors.length ? ' Some data couldn\'t be read: ' + res.errors.join('; ') : ''}</div> : null}
      {err ? <div className="err">{err}</div> : null}
    </div>
    <div className="lbl sm sb" style={{ margin: '4px 4px -4px' }}>Ways to connect</div>
    <div className="card list">{ways.filter((w) => w[5]).map(([k, t, sub, ic, on]) => <button key={k} className="li" onClick={() => setOpen(k)}>
      <span className="av" style={{ background: on ? 'var(--accSoft)' : 'var(--soft)', color: on ? 'var(--acc)' : 'var(--mut)' }}><Icon d={ic} /></span>
      <span className="f1" style={{ textAlign: 'left' }}><span className="row" style={{ gap: 6 }}><b style={{ fontWeight: 600 }}>{t}</b><span className={'htag' + (on ? ' on' : '')}>{on ? 'In use' : 'Set up'}</span></span><span className="lbl xs" style={{ display: 'block', marginTop: 2 }}>{sub}</span></span>
      <Icon d={I.right} size={18} /></button>)}</div>
    <div className="lbl sm sb" style={{ margin: '4px 4px -4px' }}>Help</div>
    <div className="card list">{helpRows.map(([k, t]) => <button key={k} className="li" onClick={() => setOpen(k)}><span className="f1" style={{ textAlign: 'left' }}>{t}</span><Icon d={I.right} size={18} /></button>)}</div>

    <Sheet open={open === 'app'} onClose={() => setOpen('')} title={HL.isNative() ? HL.NAME() : 'Phone app'}>
      {HL.isNative() ? <div className="col gap12">
      {plat === 'android' ? <div className="col gap8">
        <div className="lbl sm" style={{ lineHeight: 1.5 }}><b>For Garmin:</b> in the Garmin Connect app, turn on Health Connect sharing (Settings → Connected apps → Health Connect). Then, in Health Connect, put <b>Garmin Connect first</b> under Data and access → Steps (and Sleep) → Data sources and priority, so the phone's own step counter isn't counted instead.</div>
        <button className="btn2" onClick={() => HL.plug().openHealthConnectSettings()}>Open Health Connect settings</button>
      </div> : <div className="lbl sm" style={{ lineHeight: 1.5 }}>Apple Watch data comes through the Health app. To change what this app may read: Health app → your picture → Apps → Chichay. The app reads when you open it, and again after 10 minutes in use.</div>}
      {st.on ? <button className="link" style={{ alignSelf: 'flex-start' }} onClick={async () => { await HL.disconnect(pid); load(); }}>Stop syncing on this phone</button> : null}
    </div> : <div className="col gap8">
      
      <div className="sm" style={{ lineHeight: 1.55 }}>A browser can't read Apple Health or Health Connect directly. Two ways in:
        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}><li><b>iPhone + Apple Watch:</b> the iPhone Shortcut (in Ways to connect) sends today's steps, active energy and sleep to your Sheet.</li><li><b>Samsung + Garmin:</b> the Android app (APK) reads Health Connect, which Garmin Connect writes to.</li></ul>
        Either way it lands in your Sheet, and this app shows it after its next sync.</div>
    </div>}
    </Sheet>
    <Sheet open={open === 'shortcut'} onClose={() => setOpen('')} title="iPhone Shortcut"><div className="col gap8">
      
      <div className="sm" style={{ lineHeight: 1.55 }}>An iPhone Shortcut can send today's steps, active energy and last night's sleep straight to your Sheet. It only works while the iPhone is unlocked, so run it from an automation like "when I open the Health app". The README (Phase 5 setup, step D) has the step-by-step recipe.</div>
      
      {!tok ? <button className="btn2" onClick={makeToken}><Icon d={I.bolt} size={18} />Create a Shortcut code</button> : <div className="col gap8">
        <label className="f">Address (paste into the Shortcut)<input className="inp" readOnly value={sync.getApiUrl()} onFocus={(e: any) => e.target.select()} /></label>
        <button className="chip s" style={{ alignSelf: 'flex-start' }} onClick={() => copy(sync.getApiUrl())}>Copy address</button>
        <label className="f">Shortcut code (keep it private, valid 180 days)<input className="inp" readOnly value={tok} onFocus={(e: any) => e.target.select()} /></label>
        <button className="chip s" style={{ alignSelf: 'flex-start' }} onClick={() => copy(tok)}>Copy code</button>
        <div className="lbl xs">This code can only add steps and sleep for {app.name}. Signing out of every device, or changing the PIN, doesn't cancel it; create a new one and delete the old Shortcut if it's ever shared by mistake.</div>
      </div>}
    </div></Sheet>
    <Sheet open={open === 'import'} onClose={() => setOpen('')} title="Apple Health history"><HistoryImport /></Sheet>
    <Sheet open={open === 'scale'} onClose={() => setOpen('')} title="Smart scale"><ScaleCard expanded /></Sheet>
    <Sheet open={open === 'hr'} onClose={() => setOpen('')} title="Heart rate"><HeartRateCard native={HL.isNative()} plat={plat} /></Sheet>
    <Sheet open={open === 'numbers'} onClose={() => setOpen('')} title="Numbers different?"><div className="col gap8">
        <div className="sm" style={{ lineHeight: 1.55 }}>The Health app merges iPhone and Apple Watch records so nothing counts twice. Let Chichay do the same: send the raw records and it rebuilds each day itself (this also repairs earlier days).</div>
        <ol className="sm" style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.55 }}>
          <li><b>Find Health Samples</b>: Type <b>Steps</b>, Start Date <b>is in the last 2 days</b>. Group By <b>None</b>, no Source filter.</li>
          <li><b>Repeat with Each</b> sample → <b>Text</b>: <code>Start Date|End Date|Value|Source</code> using the Repeat Item's details, with both dates set to <b>ISO 8601</b> and <b>Include ISO 8601 Time</b> on → <b>Add to Variable</b> <i>StepLines</i>.</li>
          <li>Do the same for <b>Sleep</b> (last 7 days) into <i>SleepLines</i>.</li>
          <li>In <b>Get Contents of URL</b>, add <code>steps_samples</code> = StepLines and <code>sleep_samples</code> = SleepLines (remove the old <code>steps</code> and <code>asleep_min</code> fields), and <code>date</code> = Current Date in format <code>yyyy-MM-dd</code>.</li>
          <li>Add <b>Get Dictionary Value</b> <code>summary</code> → <b>Show Result</b>. It lists each day and night that was saved.</li>
        </ol>
        <div className="lbl xs" style={{ marginTop: 6 }}>If iPhone says it can't share that many Health items: Settings → Apps → Shortcuts → Advanced → turn on <b>Allow Sharing Large Amounts of Data</b>. Phone steps count only when the Watch recorded nothing at that time, like the Health app. If the summary says "Watch 0", the Source detail is missing from step 2.</div>
      </div></Sheet>
    <Sheet open={open === 'garmin'} onClose={() => setOpen('')} title="Garmin and Health Connect">
      <div className="col gap12"><div className="sm" style={{ lineHeight: 1.55 }}>In the <b>Garmin Connect</b> app, turn on Health Connect sharing (Settings → Connected apps → Health Connect). Then, in Health Connect, put <b>Garmin Connect first</b> under Data and access → Steps (and Sleep) → Data sources and priority, so the phone's own step counter isn't counted instead.</div>
        {HL.isNative() && plat === 'android' ? <button className="btn2" onClick={() => HL.plug().openHealthConnectSettings()}>Open Health Connect settings</button> : null}</div>
    </Sheet>
  </div>;
}

/** One-time import of past data from the Health app's "Export All Health Data" file, read on the phone. */
function HistoryImport() {
  const app = useApp(), pid = app.profileId;
  const [open, setOpen] = useState(false), [file, setFile] = useState<any>(null), [from, setFrom] = useState('');
  const [pick, setPick] = useState({ activity: true, sleep: true, body: true, heart: true });
  const [phase, setPhase] = useState(''), [frac, setFrac] = useState(0), [recs, setRecs] = useState(0), [done, setDone] = useState<any>(null), [err, setErr] = useState('');
  const ERRS: any = { not_zip: "That file isn't the Health export. Pick export.zip (or export.xml).", no_export_xml: "export.xml wasn't found inside that zip.", bad_zip: 'The zip file looks damaged. Export it again.', zip_method: 'This zip uses a format Chichay can\'t open. Unzip it in Files and pick export.xml instead.', no_decompress: 'This browser can\'t unzip files. Unzip it in the Files app and pick export.xml instead.' };
  const run = async () => {
    setErr(''); setDone(null); setPhase('read'); setFrac(0);
    try {
      const p = await HI.readExport(file, from, (f, n) => { setFrac(f); setRecs(n); });
      setPhase('save');
      const [ws, ms] = await Promise.all([db.allRaw('weights', pid), db.allRaw('measures', pid)]);
      const st = pick.heart ? await db.all('stress_daily', pid) : [];
      const rows = HI.buildRows(p, pid, { weights: ws, measures: ms, stress: st }, pick);
      let n = 0; for (const t of ['activity_daily', 'sleep_daily', 'weights', 'measures', 'stress_daily']) n += await db.saveMany(t as any, pid, rows[t]);
      sync.syncSoon(300);
      setDone({ days: rows.activity_daily.length, nights: rows.sleep_daily.length, weights: rows.weights.filter((w: any) => !w.deleted).length, measures: rows.measures.filter((m: any) => !m.deleted).length, stress: rows.stress_daily.filter((x: any) => x.score !== null && x.score !== '').length, hrDays: rows.stress_daily.length, skipped: rows.skippedDeleted, first: p.first, last: p.last, n, records: p.records });
      setPhase('');
    } catch (e: any) { setPhase(''); const m = String((e && e.message) || e); setErr(ERRS[m] || 'Import stopped: ' + m); }
  };
  return <div className="card col gap12">
    <div className="row" style={{ gap: 12 }}><span className="av" style={{ background: 'var(--accSoft)', color: 'var(--acc)' }}><Icon d={I.imp} /></span>
      <div className="f1"><div className="h2" style={{ fontSize: 16 }}>Import Apple Health history</div><div className="lbl sm">Past steps, activity, sleep, weight, body fat and waist from the Health app's export file.</div></div></div>
    {!open ? <button className="btn2" onClick={() => setOpen(true)}>Set up import</button> : <>
      <ol className="sm" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
        <li>Open the <b>Health</b> app → tap your picture (top right) → <b>Export All Health Data</b> → <b>Export</b>. It can take a few minutes.</li>
        <li>Choose <b>Save to Files</b>, and save <code>export.zip</code>.</li>
        <li>Pick that file below. It is read on this phone; only the daily totals are saved to your Sheet.</li>
      </ol>
      <label className="btn2" style={{ textAlign: 'center' }}>{file ? 'File: ' + file.name + ' (' + Math.round(file.size / 1048576) + ' MB)' : 'Choose export.zip'}<input type="file" accept=".zip,.xml,application/zip,text/xml" style={{ display: 'none' }} onChange={(e: any) => { setFile(e.target.files && e.target.files[0]); setDone(null); setErr(''); }} /></label>
      <label className="f">Import from (leave empty for everything)<input className="inp" type="date" value={from} max={C.today()} onChange={(e: any) => setFrom(e.target.value)} /></label>
      <div className="col" style={{ gap: 8 }}>{([['activity', 'Steps, active energy, distance, exercise minutes'], ['sleep', 'Sleep'], ['body', 'Smart scale: every weigh-in with body fat and lean mass, plus waist'], ['heart', 'Heart rate → stress scores (last 60 days)']] as [keyof typeof pick, string][]).map(([k, l]) =>
        <label key={k} className="row" style={{ gap: 10 }}><input type="checkbox" checked={pick[k]} onChange={(e: any) => setPick({ ...pick, [k]: e.target.checked })} /><span className="sm">{l}</span></label>)}</div>
      <button className="btn" disabled={!file || !!phase || !(pick.activity || pick.sleep || pick.body || pick.heart)} onClick={run}>{phase === 'read' ? 'Reading… ' + Math.round(frac * 100) + '%' : phase === 'save' ? 'Saving…' : 'Import'}</button>
      {phase === 'read' ? <div className="col" style={{ gap: 6 }}><div className="pbar"><i style={{ width: Math.round(frac * 100) + '%' }} /></div><div className="lbl xs">{C.fmt0(recs)} records found. Keep Chichay open until it finishes.</div></div> : null}
      {err ? <div className="warn">{err}</div> : null}
      {done ? <div className="okbox">Imported {done.first ? C.fmtDate(done.first) + ' – ' + C.fmtDate(done.last) : ''}: {C.fmt0(done.days)} days of activity, {C.fmt0(done.nights)} nights of sleep, {C.fmt0(done.weights)} weigh-ins, {C.fmt0(done.measures)} body readings{done.hrDays ? ', heart rate on ' + C.fmt0(done.hrDays) + ' days (' + C.fmt0(done.stress) + ' stress scores; the first days build your baseline)' : ''}{done.skipped ? ' (' + done.skipped + ' you deleted were left out)' : ''}. They upload to your Sheet over the next few syncs. Days the Shortcut also sends are simply updated, never doubled.</div> : null}
      <div className="lbl xs">Same rules as the Shortcut: the Watch counts first and the iPhone only fills gaps, so totals match the Health app. Importing again just updates the same days.</div>
    </>}
  </div>;
}

/** How to bring smart-scale readings (Eufy and others) in, on both phones. */
function ScaleCard({ expanded = false }: any) {
  const [open, setOpen] = useState(expanded); const [shot, setShot] = useState('');
  return <div className="card col gap12">
    <div className="row" style={{ gap: 12 }}><span className="av" style={{ background: 'color-mix(in srgb,var(--green) 16%,transparent)', color: 'var(--green)' }}><Icon d={I.scale} /></span>
      <div className="f1"><div className="h2" style={{ fontSize: 16 }}>Smart scale (Eufy and others)</div><div className="lbl sm">Every weigh-in with body fat and lean mass, no typing. Delete any reading in Weight or Body; it won't come back.</div></div></div>
    {!open ? <button className="btn2" onClick={() => setOpen(true)}>Show setup</button> : <>
      <div className="b sm">1. Let the scale app share</div>
      <div className="sm" style={{ lineHeight: 1.55 }}>In <b>EufyLife</b> → <b>Me</b> → <b>Third-party service</b>: on iPhone turn on <b>Apple Health</b>; on Android connect <b>Google Fit</b> (it syncs through <b>Health Connect</b>). After each weigh-in Eufy writes weight, body fat %, BMI and lean body mass there.</div>
      <div className="b sm">2a. Android app</div>
      <div className="sm" style={{ lineHeight: 1.55 }}>Nothing else to do: Chichay reads weight and body fat from Health Connect when it opens (allow <b>Weight</b> and <b>Body fat</b> when asked; if you connected before, tap Connect again).</div>
      <div className="b sm">2b. iPhone (Shortcut)</div>
      <ol className="sm" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
        <li>In your Shortcut add <b>Find Health Samples</b>: Type <b>Weight</b>, Start Date <b>is in the last 7 days</b>, Unit <b>kg</b>.</li>
        <li><b>Repeat with Each</b> → <b>Text</b> <code>Start Date|End Date|Value|Source</code> (dates ISO 8601 with time, like steps) → <b>Add to Variable</b> <i>WeightLines</i>.</li>
        <li>Same for <b>Body Fat Percentage</b> (Unit <b>%</b>) into <i>FatLines</i>, and optionally <b>Lean Body Mass</b> (Unit <b>kg</b>) into <i>LeanLines</i>.</li>
        <li>In <b>Get Contents of URL</b> add <code>weight_samples</code>, <code>fat_samples</code>, <code>lean_samples</code>.</li>
      </ol>
      <div className="lbl xs">The summary then says e.g. "Scale: 3 weigh-ins received, 2 new". For older readings use <b>Import Apple Health history</b> below; both use the same reading ids, so nothing doubles. A reading matching one you typed in by hand that day is skipped.</div>
    </>}
  <div className="sharebox"><div className="b sm">Sharing one scale with someone?</div>
      <div className="sm" style={{ lineHeight: 1.5 }}>Eufy only sends the <b>main user’s</b> weigh-ins to Apple Health or Google Fit. Everyone else can add theirs from a screenshot of their result in the Eufy app (the scale owner can send it to you).</div>
      <div className="row" style={{ gap: 8 }}><button className="btn2 f1" onClick={() => setShot('shot')}><Icon d={I.image} size={16} />Read a Eufy screenshot</button><button className="btn2 f1" onClick={() => setShot('type')}><Icon d={I.edit} size={16} />Type it in</button></div></div>
    <ScaleShot open={!!shot} mode={shot} onClose={() => setShot('')} />
  </div>;
}

/** v0.10.3: a weigh-in for someone sharing a scale: read from a screenshot of their result (Gemini, via Code.gs) or typed in, checked, saved. */
function ScaleShot({ open, mode, onClose }: any) {
  const app = useApp(), pid = app.profileId;
  const blank = () => ({ when: C.today() + 'T' + new Date().toTimeString().slice(0, 5), kg: null, body_fat: null, muscle: null, body_water: null, visceral: null, bone: null, lean: null });
  const [v, setV] = useState<any>(blank()); const [pic, setPic] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [who, setWho] = useState('');
  const hcm = Number(app.profile.height_cm) || 0, bmi = hcm && v.kg ? v.kg / Math.pow(hcm / 100, 2) : null;
  const close = () => { setV(blank()); setPic(''); setErr(''); setWho(''); onClose(); };
  const read = async (file: File) => {
    setErr(''); setBusy(true);
    try {
      const { shrinkPhoto } = await import('./photo.js'); const img = await shrinkPhoto(file, 1400); setPic(img);
      const s = await db.meta('session'); const r = await sync.call({ action: 'scaleRead', token: s && s.token, image: img.split(',')[1] }, 120000);
      if (!r || !r.ok) { const E: any = { no_key: 'Photo reading isn’t switched on yet: add the free Gemini key (README, Phase 6 step 2).', quota: 'Gemini’s free limit is used up for now. Try again later, or type it in.', no_weight: 'No weight found in that picture. Pick the result screen that shows your weight.', unreadable: 'Couldn’t read that picture. Try a clearer screenshot, or type it in.', bad_key: 'The Gemini key was refused. Check it in Script Properties.' }; setErr(E[r && r.error] || 'Couldn’t read the picture (' + ((r && r.error) || 'error') + '). You can type the numbers in.'); return; }
      const x = r.reading; setWho(x.name || '');
      setV({ when: (x.date || C.today()) + 'T' + (x.time ? x.time.padStart(5, '0') : '07:00'), kg: x.weight_kg, body_fat: x.body_fat_pct, muscle: x.muscle_kg, body_water: x.body_water_pct, visceral: x.visceral_fat, bone: x.bone_kg, lean: x.lean_kg });
    } catch (e: any) { setErr('Couldn’t read the picture: ' + String((e && e.message) || e)); } finally { setBusy(false); }
  };
  const save = async () => { const rows = HB.shotRows(pid, v.when, v, who); for (const w of rows.weights) await app.save('weights', w); for (const m of rows.measures) await app.save('measures', m); app.toast('Weigh-in saved: ' + C.fmt1(v.kg) + ' kg' + (rows.measures.length ? ' + ' + rows.measures.length + ' body readings' : '')); close(); };
  const num = (k: string) => <input className="inp num" inputMode="decimal" style={{ width: 90, textAlign: 'right' }} value={v[k] == null ? '' : String(v[k])} aria-label={k} onChange={(e: any) => { const t = String(e.target.value).replace(',', '.'); setV({ ...v, [k]: t === '' ? null : isNaN(Number(t)) ? v[k] : Number(t) }); }} />;
  return <Sheet open={open} onClose={close} title={mode === 'type' ? 'Type in a weigh-in' : 'Weigh-in from a screenshot'}>
    <div className="col gap12">
      {mode !== 'type' ? <>
        <div className="shotrow">{pic ? <img className="shotimg" src={pic} alt="Your screenshot" style={{ objectFit: 'cover' }} /> : <div className="shotimg"><Icon d={I.image} size={28} /></div>}
          <div className="f1"><div className="sb">{busy ? 'Reading the numbers…' : pic ? 'Check the numbers below' : 'Pick the screenshot'}</div><div className="lbl sm">A screenshot of the result screen in the Eufy app (the scale owner can send it to you).</div>
            <label className="link sm" style={{ cursor: 'pointer' }}>{pic ? 'Choose another picture' : 'Choose a picture'}<input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e: any) => e.target.files && e.target.files[0] && read(e.target.files[0])} /></label></div></div>
        <div className="lbl xs" style={{ lineHeight: 1.5 }}>The picture goes to Google Gemini through your own Apps Script, only to read the numbers. On Gemini’s free tier Google may use it to improve its products.</div>
      </> : null}
      {err ? <div className="warnbox">{err}</div> : null}
      <label className="f">Date and time<input className="inp" type="datetime-local" value={v.when} max={C.today() + 'T23:59'} onChange={(e: any) => e.target.value && setV({ ...v, when: e.target.value })} /></label>
      <div className="card list"><div className="li" style={{ cursor: 'default' }}><span className="f1">Weight</span>{num('kg')}<span className="lbl" style={{ width: 40 }}>kg</span></div>
        {HB.SHOT_KINDS.map(([k, l, unit]) => <div key={k} className="li" style={{ cursor: 'default' }}><span className="f1">{l}</span>{num(k)}<span className="lbl" style={{ width: 40 }}>{unit}</span></div>)}
        <div className="li" style={{ cursor: 'default' }}><span className="f1">BMI <span className="lbl xs">{hcm ? 'from your height' : 'add your height in Me → Edit'}</span></span><b className="num">{bmi ? C.fmt1(bmi) : '—'}</b><span style={{ width: 40 }} /></div></div>
      {who ? <div className="lbl xs">Name on the screenshot: {who}. Make sure it’s your result.</div> : null}
      <button className="btn" disabled={busy || !(v.kg >= 20 && v.kg <= 300)} onClick={save}>Save weigh-in</button>
      <div className="lbl xs" style={{ lineHeight: 1.5 }}>Saved like a scale reading: weight in Weight, the rest in Body. Leave a box empty if it isn’t on your screen. Delete it there if something was read wrong.</div>
    </div></Sheet>;
}
