import { h, Fragment, useState } from '../react.js';
import { useApp, useRows, targetsOn, prefsOf, setPref } from '../store.js';
import { moodNow, DEFAULT_CURVE, MOOD_NAMES, type MoodKey } from '../mood.js';
import { APP_VERSION } from '../store.js';
import { Icon, I, Switch, Segs, TextField, NumField, Sheet } from '../ui.js';
import * as db from '../db.js';
import * as sync from '../sync.js';
import * as C from '../calc.js';

import { Avatar, GRADS, GRAD_GROUPS, GLYPHS, gradKey, parseAvatar, resizePhoto } from '../theme.js';
import { ARCS, ARC_BOLD, CARD_STYLES, CalorieCard } from './home.js';
import { BadgesCard, TopMedals } from './badges.js';

function ThemeSwatches() {
  const app = useApp(), cur = gradKey(app.profile.accent || '');
  return <div className="gthemes" role="group" aria-label="Gradient theme">{GRADS.map(([k, l, g]) => <button key={k} className={'gt' + (cur === k ? ' on' : '')} aria-pressed={cur === k} aria-label={l + ' theme'} onClick={() => app.patchProfile({ accent: k })}><span className="gsw" style={{ background: g }}>{cur === k ? <Icon d={I.check} size={18} /> : null}</span>{l}</button>)}</div>;
}

/** Profile picture: take or choose a photo (resized on the phone), or pick a gradient style. */
export function ProfilePicture() {
  const app = useApp(), p = app.profile, a: any = parseAvatar(p.avatar);
  const [busy, setBusy] = useState(false);
  const pickFile = async (e: any) => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    setBusy(true);
    try { const data = await resizePhoto(file); await app.patchProfile({ avatar: 'photo:' + data }); app.toast('Profile picture updated'); }
    catch (err) { app.toast('That file could not be used as a picture'); }
    finally { setBusy(false); }
  };
  const styles: [string, string][] = [['', 'initial'], ['sunset', 'initial'], ['forest', 'leaf'], ['berry', 'heart'], ['lagoon', 'run'], ['citrus', 'star'], ['sunset', 'apple'], ['mono', 'moon']];
  const val = (g: string, gl: string) => (g ? 'style:' + g + ':' + gl : gl === 'initial' ? '' : 'style:aurora:' + gl);
  const curVal = p.avatar || '';
  return <div className="col gap12">
    <div className="col" style={{ alignItems: 'center', padding: '4px 0 6px' }}>
      <Avatar value={p.avatar} name={app.name} size={112} ring />
      <div className="h2" style={{ fontSize: 20, marginTop: 10 }}>{app.name}</div><div className="lbl sm">Shown in the header and on this profile</div>
    </div>
    <div className="grid2">
      <label className="btn2" style={{ cursor: 'pointer' }}><Icon d={I.camera} size={18} />Take photo<input type="file" accept="image/*" capture="user" onChange={pickFile} style={{ display: 'none' }} disabled={busy} /></label>
      <label className="btn2" style={{ cursor: 'pointer' }}><Icon d={I.image} size={18} />Choose photo<input id="avatar-file" type="file" accept="image/*" onChange={pickFile} style={{ display: 'none' }} disabled={busy} /></label>
    </div>
    {busy ? <div className="lbl sm" style={{ textAlign: 'center' }}>Preparing picture…</div> : null}
    <div className="lbl sm">Photos are cropped to a square and shrunk on this phone (about 20 KB) before they're saved to your Sheet.</div>
    <div className="h2" style={{ fontSize: 15, marginTop: 4 }}>Or use a style</div>
    <div className="avgrid">{styles.map(([g, gl], i) => { const v = val(g, gl), on = curVal === v; return <button key={i} className={'avopt' + (on ? ' on' : '')} aria-pressed={on} aria-label={(gl === 'initial' ? 'Initial' : gl) + (g ? ' on ' + g : ' on your theme')} onClick={() => app.patchProfile({ avatar: v })}><Avatar value={v} name={app.name} size={56} /></button>; })}</div>
    {a.kind === 'photo' ? <button className="btn2" style={{ color: 'var(--red)' }} onClick={() => app.patchProfile({ avatar: '' })}><Icon d={I.trash} size={18} />Remove photo</button> : null}
    <div className="h2" style={{ fontSize: 15, marginTop: 4 }}>Gradient theme <span className="lbl sm" style={{ fontFamily: 'Inter' }}>cards, buttons, charts</span></div>
    <ThemeSwatches />
    <div className="h2" style={{ fontSize: 15, marginTop: 4 }}>Appearance</div>
    <Segs label="Appearance" items={[['light', 'Light'], ['auto', 'Auto'], ['dark', 'Dark']]} value={p.theme || 'light'} onPick={(v: string) => app.patchProfile({ theme: v })} />
    <div className="minihero"><span>Preview</span><b>Calories left</b></div>
  </div>;
}

/** Me (v0.10 redesign): profile card, one targets card, grouped settings rows with their current value. Appearance moved to its own screen. */
export function Profile() {
  const app = useApp(), p = app.profile, u = app.units, targets = useRows('targets', app.profileId), weights = useRows('weights', app.profileId), rem = useRows('reminders', app.profileId), plan = useRows('meal_plan', app.profileId);
  const tg = targetsOn(targets, C.today()), age = C.ageOn(p.dob, C.today());
  const ws = (weights || []).slice().sort((a, b) => a.date.localeCompare(b.date)), lastW = ws[ws.length - 1], firstW = ws[0];
  const sub = [p.dob ? age + ' yrs' : null, Number(p.height_cm) > 0 ? C.fmt1(C.toLen(p.height_cm, u)) + ' ' + u.len : null, p.sex ? (p.sex === 'male' ? 'Male' : 'Female') : null].filter(Boolean).join(' · ') || 'Add your details';
  const toGo = lastW && tg.goal_kg ? Number(lastW.kg) - Number(tg.goal_kg) : null;
  const prog = lastW && firstW && tg.goal_kg && Number(firstW.kg) !== Number(tg.goal_kg) ? Math.max(0, Math.min(1, (Number(firstW.kg) - Number(lastW.kg)) / (Number(firstW.kg) - Number(tg.goal_kg)))) : null;
  const goal = (C.GOALS.find((g) => g.id === (p.goal || 'moderate')) || C.GOALS[0]).l;
  const remOn = (rem || []).filter((r) => r.enabled && !r.deleted).length;
  const planN = (plan || []).filter((x) => x.date === C.today() && !x.deleted).length;
  const gname = (GRADS.find((g) => g[0] === gradKey(p.accent || '')) || GRADS[0])[1];
  const mode = ({ light: 'Light', auto: 'Auto', dark: 'Dark' } as any)[p.theme || 'light'];
  const M = [['Protein', tg.p, 'var(--pro)'], ['Carbs', tg.c, 'var(--carb)'], ['Fat', tg.f, 'var(--fat)'], ['Fiber', tg.fib, 'var(--fib)']];
  // v0.12: four groups; Help & tour and Sign out live in "More" instead of loose buttons.
  const G: [string, [string, string, string, string, string][]][] = [
    ['Plan & goals', [['Targets & calculator', I.target, '#F26B3A', tg.isDefault ? 'Defaults' : C.fmtE(tg.kcal, u) + ' ' + u.en + ' · ' + goal.toLowerCase(), 'targets'], ['Meal plan', I.cal, '#0EA5B7', planN ? planN + ' items today' : 'Nothing planned today', 'plan']]],
    ['Devices & alerts', [['Watch & health', I.watch, '#DB2777', 'Steps · sleep · HR', 'health'], ['Reminders', I.bell, '#EAB308', remOn ? remOn + ' on' : 'Off', 'reminders']]],
    ['You', [['Appearance', I.spark, '#4F46E5', mode + ' · ' + gname, 'appearance'], ['Profile picture', I.camera, '#0D9488', '', 'avatar'], ['Units', I.ruler, '#16A34A', u.en + ' · ' + u.w + ' · ' + u.len, 'units']]],
    ['More', [['Privacy, backup & data', I.shield, '#2563EB', 'Export · PIN', 'privacy'], ['Help & quick tour', I.info, '#64748B', '', '__tour'], ['Sign out', I.close, '#DC2626', '', '__out']]],
  ];
  const goTo = (k: string) => k === '__tour' ? (app.nav('home'), setTimeout(() => window.dispatchEvent(new Event('chichay-tour')), 300)) : k === '__out' ? app.signOut() : app.nav(k);
  return <div className="col gap12">
    <div className="mehero"><span className="glare" />
      <div className="row" style={{ gap: 12, position: 'relative' }}><Avatar value={p.avatar} name={app.name} size={60} ring onClick={() => app.nav('avatar')} label="Change profile picture" />
        <div className="f1" style={{ minWidth: 0 }}><div className="mename">{app.name}</div><div className="mesub">{sub}</div></div>
        <button className="meedit" onClick={() => app.nav('profileEdit')}><Icon d={I.edit} size={15} />Edit</button></div>
      <div className="mestats"><div><b className="num">{lastW ? <>{C.fmt1(C.toW(lastW.kg, u))}<small> {u.w}</small></> : '—'}</b><span>now</span></div><div><b className="num">{tg.goal_kg ? <>{C.fmt1(C.toW(tg.goal_kg, u))}<small> {u.w}</small></> : 'Set goal'}</b><span>goal</span></div><div><b className="num">{toGo != null ? <>{C.fmt1(Math.abs(C.toW(toGo, u)))}<small> {u.w}</small></> : '—'}</b><span>{toGo != null && toGo < 0 ? 'to gain' : 'to go'}</span></div></div>
      {prog != null ? <div className="meprog" aria-label={Math.round(prog * 100) + '% of the way to your goal'}><i style={{ width: prog * 100 + '%' }} /></div> : null}
      <TopMedals />
    </div>
    <BadgesCard />
    <button className="card metgc" onClick={() => app.nav('targets')} aria-label="Daily targets. Open targets">
      <div className="row between"><span className="sb" style={{ fontSize: 15 }}>Daily targets</span><span className="lbl sm row" style={{ gap: 2 }}>{tg.isDefault ? 'Defaults · set yours' : 'Edit'}<Icon d={I.right} size={15} /></span></div>
      <div className="row" style={{ gap: 14, alignItems: 'flex-end', marginTop: 8 }}><div><div className="num" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1 }}>{C.fmtE(tg.kcal, u)}</div><div className="lbl xs">{u.en} a day</div></div>
        <div className="f1 metgm">{M.map(([l, v, c]: any) => <div key={l}><i style={{ background: c }} /><b className="num">{C.fmt0(v)}<small>g</small></b><span>{l}</span></div>)}</div></div>
      <div className="metgx"><span><Icon d={I.feet} size={14} />{C.fmt0(tg.steps)} steps</span><span><Icon d={I.drop} size={14} />{u.vol === 'ml' ? C.fmt1(tg.water_ml / 1000) + ' L' : C.fmt0(C.toVol(tg.water_ml, u)) + ' ' + u.vol}</span><span><Icon d={I.moon} size={14} />{C.fmtHm(tg.sleep_min).replace(' 00 m', '')} sleep</span></div>
    </button>
    {G.map(([t, rows]) => <div key={t}><div className="megl">{t}</div><div className="card list megr">{rows.map(([l, ic, c, v, go]) => <button key={go} className="li" onClick={() => goTo(go)}><span className="megi" style={{ background: c }}><Icon d={ic} size={17} /></span><span className="f1 sb">{l}</span>{v ? <span className="megv">{v}</span> : null}<Icon d={I.right} size={16} /></button>)}</div></div>)}
    <div className="lbl xs" style={{ textAlign: 'center', lineHeight: 1.5 }}>Version {APP_VERSION} · For personal tracking and general wellness. Not for diagnosis or treatment.</div>
  </div>;
}

/** Appearance: light/dark, app colour, calorie card style and arc, with a live preview of the calorie card. */
export function Appearance() {
  const app = useApp(), p = app.profile, cur = gradKey(p.accent || ''), moodOn = prefsOf(p).mood !== false;
  const [pm, setPm] = useState<[number, number]>([1290, 13]);   // preview: kcal eaten, hour
  const SAMPLES: [string, number, number][] = [['On track', 1290, 13], ['Running low', 520, 19.5], ['Nailed it', 1985, 21], ['Way over', 2600, 21]];
  return <div className="col gap12">
    <div className="appv"><CalorieCard tot={{ kcal: pm[0], p: 70, c: 140, f: 40, fib: 14, partial: {} }} tg={{ kcal: 2000 }} burned={420} compact preview={moodOn ? moodNow(pm[0], 2000, pm[1], DEFAULT_CURVE) : null} onClick={() => {}} /></div>
    {moodOn ? <div className="chipsrow" style={{ justifyContent: 'center' }}>{SAMPLES.map(([l, k, hh]) => <button key={l} className={pm[0] === k ? 'on' : ''} aria-pressed={pm[0] === k} onClick={() => setPm([k, hh])}>{l}</button>)}</div> : null}
    <div className="lbl sm" style={{ textAlign: 'center', marginTop: -4 }}>Preview · changes apply straight away</div>
    <div className="card col gap12" style={{ padding: 14 }}>
      <div><div className="sb" style={{ fontSize: 14, marginBottom: 8 }}>Mode</div><Segs label="Appearance" items={[['light', 'Light'], ['auto', 'Auto'], ['dark', 'Dark']]} value={p.theme || 'light'} onPick={(v: string) => app.patchProfile({ theme: v })} /></div>
      <div><div className="sb" style={{ fontSize: 14, marginBottom: 8 }}>App colour <span className="lbl sm">buttons, charts, calorie card</span></div>
        {GRAD_GROUPS.map(([gl, keys]) => <div key={gl} className="accfam"><div className="lbl xs">{gl}</div><div className="accgrid" role="group" aria-label={'App colour: ' + gl}>{keys.map((k) => { const g = GRADS.find((x) => x[0] === k)!; return <button key={k} className={'accsw' + (cur === k ? ' on' : '')} aria-pressed={cur === k} aria-label={g[1] + ' theme'} title={g[1]} style={{ background: g[2] }} onClick={() => app.patchProfile({ accent: k })}><i />{cur === k ? <Icon d={I.check} size={14} /> : null}</button>; })}</div></div>)}
        <div className="lbl sm" style={{ marginTop: 6 }}>{(GRADS.find((g) => g[0] === cur) || GRADS[0])[1]} · {GRADS.length} colours</div></div>
    </div>
    <div className="card col gap12" style={{ padding: 14 }}>
      <div className="row between"><div><div className="sb" style={{ fontSize: 14 }}>Calorie card face</div><div className="lbl sm">The arc smiles, frowns or wobbles with your day, judged against when you usually eat</div></div><Switch on={moodOn} label="Calorie card face" onToggle={() => setPref(app, 'mood', !moodOn)} /></div>
      {([['nextup', 'Next up', 'Next meal, what’s left for it, and Log again'], ['insights', 'Worth knowing', 'Patterns from your last 30 days'], ['fiber', 'Fiber tip', 'Inside Next up in the afternoon when fiber is low']] as [string, string, string][]).map(([k, l, d]) => { const on = prefsOf(p)[k] !== false; return <div key={k} className="row between"><div><div className="sb" style={{ fontSize: 14 }}>{l} <span className="lbl xs">on Today</span></div><div className="lbl sm">{d}</div></div><Switch on={on} label={l} onToggle={() => setPref(app, k, !on)} /></div>; })}
      <div><div className="sb" style={{ fontSize: 14, marginBottom: 8 }}>Calorie card</div><div className="chipsrow">{CARD_STYLES.map(([k, l]) => <button key={k} className={(p.cal_card || 'accent') === k ? 'on' : ''} aria-pressed={(p.cal_card || 'accent') === k} onClick={() => app.patchProfile({ cal_card: k })}>{l}</button>)}</div></div>
      <div><div className="sb" style={{ fontSize: 14, marginBottom: 8 }}>Calorie arc</div>
        {[['Classic & bright', ARCS.filter((a) => !ARC_BOLD.includes(a[0]))], ['Bold & dark', ARCS.filter((a) => ARC_BOLD.includes(a[0]))]].map(([gl, list]: any) => <div key={gl} className="accfam"><div className="lbl xs">{gl}</div><div className="arcrow" role="group" aria-label={'Calorie arc colour: ' + gl}>{list.map(([k, l, stops, solid]: any) => <button key={k} className={'arcsw' + ((p.cal_arc || 'glow') === k ? ' on' : '')} aria-pressed={(p.cal_arc || 'glow') === k} aria-label={l + ' arc'} title={l} onClick={() => app.patchProfile({ cal_arc: k })}><span style={{ background: stops ? 'linear-gradient(90deg,' + stops.join(',') + ')' : solid }} /><em>{l}</em></button>)}</div></div>)}</div>
    </div>
    <div className="lbl sm">Macro and warning colours stay fixed so their meaning never changes. Profile picture is under Me → Profile picture.</div>
  </div>;
}

export function ProfileEdit() {
  const app = useApp(), u = app.units;
  const [f, setF] = useState<any>({ dob: app.profile.dob || '', sex: app.profile.sex || '', h: app.profile.height_cm ? Math.round(C.toLen(Number(app.profile.height_cm), u) * 10) / 10 : null });
  const cm = f.h == null ? null : C.fromLen(f.h, u);
  const ok = (!f.dob || /^\d{4}-\d\d-\d\d$/.test(f.dob)) && (cm == null || (cm >= 50 && cm <= 260));
  return <div className="col gap12"><div className="card col gap12">
    <TextField label="Date of birth" type="date" max={C.today()} id="dob" value={f.dob} onChange={(v: string) => setF({ ...f, dob: v })} />
    <label className="f">Sex (used only in the BMR formula)<Segs items={[['male', 'Male'], ['female', 'Female']]} value={f.sex} onPick={(v: string) => setF({ ...f, sex: v })} /></label>
    <NumField label={'Height (' + u.len + ')'} id="height" value={f.h} onChange={(v: number) => setF({ ...f, h: v })} unit={u.len} min={0} />
    {!ok ? <div className="err">Check the height ({u.len === 'cm' ? '50–260 cm' : '20–102 in'}).</div> : null}
    <button className="btn" disabled={!ok} onClick={async () => { await app.patchProfile({ dob: f.dob, sex: f.sex, height_cm: cm == null ? '' : Math.round(cm * 10) / 10 }); app.toast('Profile saved'); app.back(); }}>Save</button>
  </div><div className="lbl sm">Current weight comes from your latest weigh-in. Goal weight is under Targets.</div></div>;
}

export function Units() {
  const app = useApp(), u = app.units;
  const setU = (k: string, v: string) => app.patchProfile({ units: JSON.stringify({ ...u, [k]: v }) });
  const rows: any[] = [['en', 'Energy', 'Food, budgets, calculator', [['kcal', 'kcal'], ['kJ', 'kJ']]], ['w', 'Body weight', 'Weigh-ins, goal, muscle and bone mass', [['kg', 'kg'], ['lb', 'lb']]], ['len', 'Body measurements', 'Waist, hip, height and other sites', [['cm', 'cm'], ['in', 'in']]], ['food', 'Food portions', 'Default when adding gram-based foods', [['g', 'g'], ['oz', 'oz']]], ['vol', 'Liquids', 'Water and drinks', [['ml', 'ml'], ['fl oz', 'fl oz']]]];
  return <div className="col gap12"><div className="lbl">Data is always stored in metric. These settings change only how numbers are shown and entered.</div>
    <div className="card list">{rows.map(([k, l, d, o]) => <div key={k} className="li" style={{ cursor: 'default' }}><div className="f1"><div className="sb">{l}</div><div className="lbl sm">{d}</div></div><div style={{ width: 128 }}><Segs items={o} value={u[k]} onPick={(v: string) => setU(k, v)} /></div></div>)}</div>
    <div className="lbl sm">Spoons, cups and pieces stay food-specific: each food keeps its own gram weight for them.</div></div>;
}

function download(name: string, text: string, type = 'text/csv') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
export function toCSV(rows: any[], cols: string[]) { const esc = (v: any) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }; return '\uFEFF' + cols.join(',') + '\n' + rows.map((r) => cols.map((c) => esc(r[c])).join(',')).join('\n'); }
export const CSV_COLS: Record<string, string[]> = { diary: ['date', 'meal', 'name', 'qty', 'unit', 'grams', 'kcal', 'p', 'c', 'f', 'fib', 'origin', 'plan_id'], weights: ['date', 'kg', 'note'], measures: ['date', 'site', 'value'], water: ['date', 'time', 'ml'], foods: ['name', 'kind', 'ref_qty', 'ref_unit', 'kcal', 'p', 'c', 'f', 'fib', 'sugar', 'sodium', 'piece_g', 'tbsp_g', 'tsp_g', 'cup_g', 'origin'], activity_daily: ['date', 'source', 'steps', 'distance_m', 'active_kcal', 'exercise_min'], sleep_daily: ['date', 'source', 'asleep_min', 'deep_min', 'rem_min', 'light_min', 'awake_min'], targets: ['effective_from', 'kcal', 'p', 'c', 'f', 'fib', 'steps', 'water_ml', 'sleep_min', 'goal_kg'],
  stress_daily: ['date', 'source', 'score', 'day_score', 'night_score', 'rest_min', 'low_min', 'med_min', 'high_min', 'active_min', 'rhr', 'sleep_hr', 'base_rhr', 'base_sleep_hr'], meal_plan: ['date', 'meal', 'name', 'qty', 'unit', 'grams', 'kcal', 'p', 'c', 'f', 'fib', 'status'] };
export function exportCSV(table: string, rows: any[], name: string) { download(name + '-' + table + '-' + C.today() + '.csv', toCSV(rows.slice().sort((a, b) => String(a.date || a.effective_from || a.name).localeCompare(String(b.date || b.effective_from || b.name))), CSV_COLS[table])); }

export function Privacy() {
  const app = useApp();
  const [sheet, setSheet] = useState(''); const [pin, setPin] = useState(''); const [pin2, setPin2] = useState(''); const [err, setErr] = useState('');
  const session = async () => db.meta<any>('session');
  const doExport = async (table: string) => exportCSV(table, await db.all(table as any, app.profileId), app.name.replace(/\W+/g, '_'));
  const backup = async () => { const out: any = { app: 'health-app', version: 1, exported_at: new Date().toISOString(), profile: app.name, tables: {} }; for (const t of db.TABLES) out.tables[t] = await db.all(t, app.profileId); download('health-backup-' + app.name.replace(/\W+/g, '_') + '-' + C.today() + '.json', JSON.stringify(out, null, 1), 'application/json'); };
  const restore = async (file: File) => {
    try { const data = JSON.parse(await file.text()); if (data.app !== 'health-app') throw new Error('Not a backup from this app'); let n = 0;
      for (const t of db.TABLES) for (const r of data.tables[t] || []) { if (t === 'profiles') continue; await db.save(t, app.profileId, { ...r, profile_id: app.profileId }); n++; }
      app.toast(n + ' records restored'); } catch (e: any) { app.toast('Restore failed: ' + e.message); }
  };
  const changePin = async () => { setErr(''); if (pin2.length < 4) { setErr('New PIN must be 4–8 digits'); return; } const s = await session(); const r = await sync.call({ action: 'changePin', token: s.token, oldPin: pin, newPin: pin2 }); if (r.ok) { app.toast('PIN changed'); setSheet(''); setPin(''); setPin2(''); } else setErr(r.error === 'login' ? 'Current PIN is wrong' : r.error); };
  const delAll = async () => { setErr(''); const s = await session(); const r = await sync.call({ action: 'deleteMyData', token: s.token, pin }); if (r.ok) { await db.wipeProfile(app.profileId); await db.setMeta('session', null); location.reload(); } else setErr('PIN is wrong'); };
  return <div className="col gap12">
    <div className="card col gap8"><div className="sb">Where your data lives</div><div className="sm" style={{ lineHeight: 1.5 }}>Your records are stored in your own Google Sheet, which only the account that deployed the backend can open. This phone keeps a copy so the app works offline. Photos are never stored. Nothing is sent to anyone else.</div></div>
    <div className="lbl">Export (opens in Excel or Google Sheets)</div>
    <div className="card list">{[['diary', 'Food diary'], ['weights', 'Weight'], ['measures', 'Body measurements'], ['water', 'Water'], ['foods', 'Food library'], ['targets', 'Target history'], ['activity_daily', 'Steps & activity'], ['sleep_daily', 'Sleep'], ['stress_daily', 'Stress scores'], ['meal_plan', 'Meal plans']].map(([t, l]) => <button key={t} className="li" onClick={() => doExport(t)}><Icon d={I.exp} /><span className="f1">{l} (CSV)</span></button>)}</div>
    <div className="lbl">Backup</div>
    <div className="card list"><button className="li" onClick={backup}><Icon d={I.exp} /><span className="f1">Download full backup (JSON)</span></button>
      <label className="li"><Icon d={I.imp} /><span className="f1">Restore from a backup file</span><input type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={(e: any) => e.target.files[0] && restore(e.target.files[0])} /></label></div>
    <div className="lbl sm">The backend also copies the whole Google Sheet to a "Health App Backups" Drive folder every night and keeps the last 14 copies.</div>
    <div className="lbl">Security</div>
    <div className="card list"><button className="li" onClick={() => { setSheet('pin'); setErr(''); }}><Icon d={I.lock} /><span className="f1">Change PIN</span></button><button className="li" style={{ color: 'var(--red)' }} onClick={() => { setSheet('delete'); setErr(''); }}><Icon d={I.trash} /><span className="f1">Delete my profile and all my data</span></button></div>
    <Sheet open={sheet === 'pin'} onClose={() => setSheet('')} title="Change PIN"><div className="col gap12">
      <label className="f">Current PIN<input className="inp" type="password" inputMode="numeric" value={pin} onChange={(e: any) => setPin(e.target.value.replace(/\D/g, ''))} /></label>
      <label className="f">New PIN (4–8 digits)<input className="inp" type="password" inputMode="numeric" maxLength={8} value={pin2} onChange={(e: any) => setPin2(e.target.value.replace(/\D/g, ''))} /></label>
      {err ? <div className="err">{err}</div> : null}<button className="btn" onClick={changePin}>Change PIN</button></div></Sheet>
    <Sheet open={sheet === 'delete'} onClose={() => setSheet('')} title="Delete everything?"><div className="col gap12">
      <div className="sm" style={{ lineHeight: 1.5 }}>This permanently removes your profile and every record of yours from the Google Sheet and this phone. Nightly backup copies in Drive are not touched. Download a backup first if you might want it. This cannot be undone.</div>
      <label className="f">Enter your PIN to confirm<input className="inp" type="password" inputMode="numeric" value={pin} onChange={(e: any) => setPin(e.target.value.replace(/\D/g, ''))} /></label>
      {err ? <div className="err">{err}</div> : null}<button className="btn danger" disabled={pin.length < 4} onClick={delAll}>Delete permanently</button></div></Sheet>
  </div>;
}
