// v0.11 Today additions: Next up, Worth knowing, fiber nudge, Not set up yet, badge banner, weekly recap.
import { h, Fragment, useState, useEffect } from '../react.js';
import { useApp, useRows, useMeta, targetsOn, prefsOf, setPref } from '../store.js';
import { Icon, I, Sheet, MEAL_IC, MEAL_COL } from '../ui.js';
import * as db from '../db.js';
import * as C from '../calc.js';
import { frequentFoods, foodKey, nextUp, insights, weeklyRecap, weekStart } from '../insights.js';
import { SHAPES, type MoodKey } from '../mood.js';
import { scoreAll } from '../sleepscore.js';
import { useBadges, Medal } from './badges.js';
import { badgeDef, levelLabel } from '../badges.js';

/** Small face for a finished day (recap, legends). */
export function MiniFace({ m, size = 30 }: { m: MoodKey | null; size?: number }) {
  if (!m) return <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="13" fill="none" stroke="currentColor" strokeOpacity=".3" strokeDasharray="3 3" /></svg>;
  const sh = SHAPES[m], col = m === 'nailed' || m === 'ontrack' ? '#22C55E' : m === 'over' ? '#FDA4AF' : m === 'wayover' ? '#F43F5E' : m === 'near' ? '#86EFAC' : '#F59E0B';
  const k = Math.max(-1, Math.min(1, sh.k / 30)), wob = sh.amp ? ' q 2 -2 4 0 t 4 0 t 4 0' : '';
  const eye = (x: number) => sh.eyes === 'happy' ? <path d={`M ${x - 2.4} 13 q 2.4 -3 4.8 0`} stroke="#1E1B4B" strokeWidth="1.8" fill="none" strokeLinecap="round" /> : sh.eyes === 'dizzy' ? <path d={`M ${x - 2} 10 l 4 4 m 0 -4 l -4 4`} stroke="#1E1B4B" strokeWidth="1.6" strokeLinecap="round" /> : sh.eyes === 'closed' ? <path d={`M ${x - 2.4} 12 h 4.8`} stroke="#1E1B4B" strokeWidth="1.8" strokeLinecap="round" /> : <circle cx={x} cy="12" r="1.9" fill="#1E1B4B" />;
  return <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="13.5" fill={col} />{eye(10)}{eye(20)}
    {sh.amp ? <path d={'M 9 20' + wob} stroke="#1E1B4B" strokeWidth="1.8" fill="none" strokeLinecap="round" /> : <path d={`M 9 ${19 - k * 1.5} Q 15 ${19 + k * 5} 21 ${19 - k * 1.5}`} stroke="#1E1B4B" strokeWidth="1.9" fill="none" strokeLinecap="round" />}</svg>;
}

/** Next up: the next meal still to log, roughly how much is left for it, and one-tap Log again chips. */
export function NextUp({ diary, tg, tot }: any) {
  const app = useApp(), u = app.units, now = new Date(), hour = now.getHours() + now.getMinutes() / 60;
  const fibGone = useMeta<string>('fiberNudge:' + app.profileId);
  if (app.date !== C.today() || prefsOf(app.profile).nextup === false) return null;
  const day = diary.filter((e: any) => e.date === app.date && !e.deleted), nu = nextUp(day, hour, tg.kcal - tot.kcal, (tg.p || 0) - tot.p);
  if (!nu) return <FiberNudge tg={tg} tot={tot} />;
  const fib = fiberLow(app, tg, tot, fibGone);
  const chips = frequentFoods(diary, nu.meal, C.addDays(app.date, -1), 3);
  const relog = async (e: any) => { await app.save('diary', { ...e, id: undefined, plan_id: '', date: app.date, meal: nu.meal, logged_at: new Date().toISOString() }); app.toast(e.name + ' added to ' + nu.meal); };
  return <div className="card nextup" style={{ '--mc': MEAL_COL[nu.meal] } as any}>
    <div className="row" style={{ gap: 10 }}><span className="nuic"><Icon d={MEAL_IC[nu.meal]} size={18} /></span>
      <div className="f1"><div className="nuk">NEXT UP · {nu.meal.toUpperCase()}</div><div className="nut">{nu.kcal > 0 ? 'About ' + C.fmtE(nu.kcal, u) + ' ' + u.en + (nu.protein > 0 ? ' · ' + nu.protein + ' g protein to go' : '') : 'You’re at your budget. Something light, if you’re hungry.'}</div></div>
      <button className="ib2" aria-label={'Add to ' + nu.meal} onClick={() => app.openLog(nu.meal)}><Icon d={I.plus} size={18} /></button></div>
    {chips.length ? <div className="nuchips">{chips.map((e: any) => <button key={foodKey(e)} onClick={() => relog(e)} aria-label={'Log ' + e.name + ' again, ' + C.fmtE(e.kcal, u) + ' ' + u.en}><Icon d={I.sync} size={13} />{e.name}<b className="num">{C.fmtE(e.kcal, u)}</b></button>)}</div> : null}
    {fib ? <div className="nufib"><Icon d={I.leaf} size={14} /><span className="f1">Fiber {C.fmt0(tot.fib)}/{C.fmt0(tg.fib)} g · try saba, kamote or monggo</span><button className="ib2" aria-label="Hide fiber tip for today" onClick={() => db.setMeta('fiberNudge:' + app.profileId, C.today())}><Icon d={I.close} size={13} /></button></div> : null}
  </div>;
}
/** v0.12: the fiber tip now sits inside Next up (afternoon, under half the fiber target, not hidden today). */
function fiberLow(app: any, tg: any, tot: any, gone: any) {
  return !(app.date !== C.today() || prefsOf(app.profile).fiber === false || gone === C.today() || new Date().getHours() < 15 || !(tg.fib > 0) || tot.fib >= tg.fib * 0.5 || !tot.kcal);
}

/** Gentle fiber nudge in the afternoon when fiber is under half the target. Dismissed for the day with ×. */
export function FiberNudge({ tg, tot }: any) {
  const app = useApp(), pid = app.profileId, gone = useMeta<string>('fiberNudge:' + pid), hour = new Date().getHours();
  if (app.date !== C.today() || prefsOf(app.profile).fiber === false || gone === C.today() || hour < 15 || !(tg.fib > 0) || tot.fib >= tg.fib * 0.5 || !tot.kcal) return null;
  return <div className="fnudge"><span className="fni"><Icon d={I.leaf} size={16} /></span><div className="f1"><b>Fiber is at {C.fmt0(tot.fib)} of {C.fmt0(tg.fib)} g.</b> Easy adds: a saba (about 3 g), kamote (4 g), ½ cup monggo (7 g) or pechay.</div>
    <button className="ib2" aria-label="Hide for today" onClick={() => db.setMeta('fiberNudge:' + pid, C.today())}><Icon d={I.close} size={15} /></button></div>;
}

/** Worth knowing: patterns from your last 30 days. Hide from the card. */
export function WorthKnowing() {
  const [more, setMore] = useState(false);
  const app = useApp(), pid = app.profileId, diary = useRows('diary', pid), targets = useRows('targets', pid), sleep = useRows('sleep_daily', pid), act = useRows('activity_daily', pid), stress = useRows('stress_daily', pid);
  if (prefsOf(app.profile).insights === false || !diary || !targets || !sleep || !act || !stress) return null;
  const list = insights({ diary, targetsOn: (d) => targetsOn(targets, d), sleep, activity: act, stress, today: C.today() });
  if (!list.length) return null;
  const IC: any = { bowl: I.bowl, moon: I.moon, drum: I.target, leaf: I.leaf, clock: I.clock, heart: I.heart };
  const shown = more ? list : list.slice(0, 1);
  return <div className="card wk"><div className="row between"><span className="sb" style={{ fontSize: 16 }}>Worth knowing</span><button className="link xs" onClick={() => { setPref(app, 'insights', false); app.toast('Hidden. Turn it back on in Appearance.'); }}>Hide</button></div>
    <div className="lbl xs" style={{ marginTop: 2 }}>From your last 30 days</div>
    {shown.map((x) => { const [b, rest] = x.title.split('</b>'); return <div key={x.k} className="ins"><span className="insi" style={{ background: x.tone }}><Icon d={IC[x.icon] || I.spark} size={16} /></span><div className="f1"><b>{b}</b>{rest}{x.text}</div></div>; })}
    {list.length > 1 ? <button className="link xs" style={{ marginTop: 6 }} aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Show less' : list.length - 1 + ' more pattern' + (list.length - 1 === 1 ? '' : 's')}</button> : null}
  </div>;
}

/** Tiles that have never had any data, folded into one quiet row (they're still in Edit layout). */
export function NotSetUp({ items }: any) {
  const app = useApp();
  if (!items.length) return null;
  return <div className="nsu"><div className="f1"><div className="sb sm">Not set up yet</div><div className="lbl xs">Hidden on Today until they get data</div><div className="nsuc">{items.map((t: any) => <button key={t.k} onClick={() => app.nav(t.nav, t.navp || {})}>{t.title}</button>)}</div></div>
    <button className="chip s" onClick={() => app.openLog()}><Icon d={I.plus} size={14} />Add a reading</button></div>;
}

/** Banner for new badges when full-screen celebrations are off. */
export function BadgeBanner() {
  const app = useApp(), pid = app.profileId, q = useMeta<any[]>('badgeUnseen:' + pid), B = useBadges();
  if (prefsOf(app.profile).celebrate !== false || !q || !q.length || !B) return null;
  const items = q[0] && q[0].summary ? q[0].items : q, x = items[items.length - 1], def = badgeDef(x.key); if (!def) return null;
  const s = B.states.find((y) => y.def.key === x.key)!;
  const clear = () => db.setMeta('badgeUnseen:' + pid, []);
  return <div className="bbanner"><Medal s={s} saved={B.saved} size={34} level={def.kind === 'yearly' ? 1 : x.level} /><button className="f1 bbt" onClick={() => { clear(); app.nav('badges'); }}><b>New badge{items.length > 1 ? 's' : ''}!</b> {def.name}{def.steps.length > 1 ? ' · ' + levelLabel(def, x.level) : ''}{items.length > 1 ? <span> and {items.length - 1} more</span> : null}</button>
    <button className="ib2 dk" aria-label="Dismiss" onClick={clear}><Icon d={I.close} size={15} /></button></div>;
}

/** Weekly recap sheet (previous Monday–Sunday). */
export function WeeklyRecap({ open, onClose, start }: any) {
  const app = useApp(), pid = app.profileId, u = app.units, diary = useRows('diary', pid), targets = useRows('targets', pid), act = useRows('activity_daily', pid), sleep = useRows('sleep_daily', pid), B = useBadges();
  if (!open || !diary || !targets || !act || !sleep) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  const tgt = (d: string) => targetsOn(targets, d), r = weeklyRecap({ diary, targetsOn: tgt, activity: act, sleepScores: scoreAll(sleep, (d) => tgt(d).sleep_min), start });
  const earned: any[] = []; if (B) Object.keys(B.saved).forEach((k) => Object.keys(B.saved[k]).forEach((l) => { const at = B.saved[k][Number(l)].slice(0, 10); const s = B.states.find((x) => x.def.key === k); if (s && at >= r.start && at <= C.addDays(r.end, 1)) earned.push({ s, l: Number(l) }); }));
  const pct = (v: number | null) => (v == null ? '' : (v >= 0 ? ' ▲ ' : ' ▼ ') + Math.abs(Math.round(v * 100)) + '%');
  return <Sheet open={open} onClose={onClose} title="">
    <div className="recap"><div className="rk">YOUR WEEK · {C.fmtDate(r.start).toUpperCase()} – {C.fmtDate(r.end).toUpperCase()}</div>
      <div className="rt">{r.logged ? r.onTrack + ' of 7 days on track' : 'Nothing logged that week'}</div>
      <div className="rw">{r.moods.map((m, i) => <div key={i}><MiniFace m={m} size={30} /><span>{C.fmtDay(C.addDays(r.start, i)).slice(0, 2)}</span></div>)}</div>
      <div className="rg"><div><b className="num">{r.avgKcal != null ? C.fmtE(r.avgKcal, u) : '—'}</b><span>avg {u.en} · budget {C.fmtE(r.budget, u)}</span></div><div><b className="num">{r.avgP != null ? Math.round(r.avgP) + ' g' : '—'}</b><span>avg protein{r.dP != null && Math.abs(r.dP) >= 1 ? (r.dP >= 0 ? ' · ▲ ' : ' · ▼ ') + Math.abs(Math.round(r.dP)) + ' g' : ''}</span></div>
        <div><b className="num">{r.avgSteps != null ? C.fmt0(r.avgSteps) : '—'}</b><span>avg steps{pct(r.dSteps)}</span></div><div><b className="num">{r.avgSleep != null ? Math.round(r.avgSleep) : '—'}</b><span>avg Sleep Score</span></div></div></div>
    {earned.length ? <><div className="sb sm" style={{ margin: '14px 0 6px' }}>Earned this week</div><div className="row wrap" style={{ gap: 10 }}>{earned.slice(0, 6).map((x) => <div key={x.s.def.key + x.l} className="row" style={{ gap: 6 }}><Medal s={x.s} saved={B!.saved} size={40} level={x.s.def.kind === 'yearly' ? 1 : x.l} /><span className="lbl sm">{x.s.def.name}<br />{levelLabel(x.s.def, x.l)}</span></div>)}</div></> : null}
    {r.best ? <><div className="sb sm" style={{ margin: '14px 0 4px' }}>Best day</div><div className="lbl sm">{C.fmtDay(r.best.date)}: {C.fmtE(r.best.kcal, u)} {u.en}, {Math.round(r.best.p)} g protein{r.best.steps != null ? ', ' + C.fmt0(r.best.steps) + ' steps' : ''}.</div></> : null}
    <div className="sb sm" style={{ margin: '12px 0 4px' }}>For this week</div><div className="lbl sm">{r.tip}</div>
    <div className="row" style={{ gap: 10, marginTop: 16 }}><button className="btn2 f1" onClick={async () => { const text = 'My Chichay week: ' + r.onTrack + ' of 7 days on track' + (r.avgSteps != null ? ', ' + C.fmt0(r.avgSteps) + ' steps a day' : '') + '.'; try { if ((navigator as any).share) await (navigator as any).share({ text }); else { await navigator.clipboard.writeText(text); app.toast('Copied, ready to paste'); } } catch (e) {} }}>Share</button><button className="btn f1" onClick={onClose}>Got it</button></div>
  </Sheet>;
}
/** Opens the recap once, Monday–Wednesday, for last week (if 3+ days were logged). */
export function RecapAuto() {
  const app = useApp(), pid = app.profileId, diary = useRows('diary', pid); const [open, setOpen] = useState(false); const [seen, setSeen] = useState<string | null>(null);
  useEffect(() => { db.meta<string>('recapSeen:' + pid).then((v) => setSeen(v || '')); }, [pid]);
  const t = C.today(), last = C.addDays(weekStart(t), -7), dow = (new Date().getDay() + 6) % 7;
  const due = seen != null && seen !== last && dow <= 2 && !!diary && new Set(diary.filter((e: any) => !e.deleted && e.date >= last && e.date < weekStart(t)).map((e: any) => e.date)).size >= 3;
  useEffect(() => { if (due && !open) { const x = setTimeout(() => setOpen(true), 1200); return () => clearTimeout(x); } }, [due]);
  const close = () => { setOpen(false); setSeen(last); db.setMeta('recapSeen:' + pid, last); };
  return <WeeklyRecap open={open} onClose={close} start={last} />;
}
