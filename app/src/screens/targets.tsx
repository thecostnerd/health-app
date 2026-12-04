import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn, DEFAULT_TARGETS, prefsOf, setPref } from '../store.js';
import { Switch } from '../ui.js';
import { Icon, I, Chips, SrcTag, NumInput } from '../ui.js';
import * as C from '../calc.js';

export function useProfileMath() {
  const app = useApp(), p = app.profile, weights = useRows('weights', app.profileId), targets = useRows('targets', app.profileId), meas = useRows('measures', app.profileId), diary = useRows('diary', app.profileId);
  const lastW = (weights || []).slice().sort((a, b) => a.date.localeCompare(b.date)).pop();
  const age = C.ageOn(p.dob, C.today());
  const missing = [!p.dob && 'date of birth', !p.sex && 'sex', !(Number(p.height_cm) > 0) && 'height', !lastW && 'a weigh-in'].filter(Boolean) as string[];
  const tg = targetsOn(targets, C.today());
  // v0.12: a body-fat reading from the last 60 days switches BMR to Katch-McArdle; learned maintenance replaces BMR × activity when you choose it.
  const bfRow = (meas || []).filter((m: any) => !m.deleted && m.site === 'body_fat' && m.date >= C.addDays(C.today(), -60)).sort((a: any, b: any) => a.date.localeCompare(b.date)).pop();
  const pr = prefsOf(p);
  const base: any = missing.length ? null : { kg: Number(lastW.kg), cm: Number(p.height_cm), age, sex: p.sex, activity: Number(p.activity) || 1.375, goalKg: tg.goal_kg, goal: p.goal || 'moderate', bf: bfRow ? Number(bfRow.value) : null };
  const learned = base && diary && weights ? C.learnedMaintenance(diary, weights, C.tdee(base)) : null;
  const input = base ? { ...base, maint: pr.useLearned && learned ? learned.kcal : null } : null;
  return { app, p, input, base, learned, missing, tg, targets, lastW, ready: !!weights && !!targets && !!meas && !!diary };
}

async function writeTargets(app: any, targets: any[], cur: any, changes: any, src: Record<string, string>) {
  const t = C.today();
  const todayRow = (targets || []).find((r) => r.effective_from === t);
  const base: any = {}; for (const k of Object.keys(DEFAULT_TARGETS)) base[k] = cur[k];
  const mergedSrc = { ...(cur.src || {}), ...src };
  await app.save('targets', { ...(todayRow || {}), ...base, ...changes, effective_from: t, src: JSON.stringify(mergedSrc) });
}

export function Targets() {
  const { app, p, input, missing, tg, targets, ready } = useProfileMath();
  if (!ready) return null;
  const u = app.units;
  const pl = input ? C.plan(input) : null, rec: any = pl ? C.recommend(pl, input.kg) : null;
  const ROWS: any[] = [
    ['kcal', 'Energy', 50, (v: number) => C.fmtE(v, u) + ' ' + u.en, 'var(--ink)', 'From the calculator: ' + (pl ? pl.label.toLowerCase() : '')],
    ['p', 'Protein', 5, (v: number) => C.fmt0(v) + ' g', 'var(--pro)', input && C.proteinWeight(input.kg, input.cm) < input.kg ? '1.6 g per kg of a BMI-25 weight' : '1.6 g per kg of body weight'], ['c', 'Carbs', 5, (v: number) => C.fmt0(v) + ' g', 'var(--carb)', 'Energy left after protein and fat'], ['f', 'Fat', 5, (v: number) => C.fmt0(v) + ' g', 'var(--fat)', '25% of energy'], ['fib', 'Fiber', 1, (v: number) => C.fmt0(v) + ' g', 'var(--fib)', '14 g per 1,000 kcal'],
    ['steps', 'Steps', 500, (v: number) => C.fmt0(v), 'var(--acc)', 'General guidance for your goal'], ['water_ml', 'Water', 250, (v: number) => C.fmt0(C.toVol(v, u)) + ' ' + u.vol, 'var(--fib)', '35 ml per kg of body weight'], ['sleep_min', 'Sleep', 15, (v: number) => C.fmtHm(v), 'var(--fat)', 'Adults: 7–9 hours a night'],
  ];
  const set = (k: string, v: number, s: string) => writeTargets(app, targets, tg, { [k]: Math.max(0, v) }, { [k]: s });
  const useAll = async () => { const ch: any = {}, s: any = {}; for (const [k] of ROWS) { ch[k] = rec[k]; s[k] = 'rec'; } await writeTargets(app, targets, tg, ch, s); app.toast('All targets set to recommended'); };
  const hw = Number(p.height_cm) > 0 ? C.healthyWeightRange(Number(p.height_cm)) : null;
  return <div className="col gap12">
    {pl ? <div className="card" style={{ background: 'var(--accSoft)', borderColor: 'transparent' }}>
      <div className="b">Recommendations are based on</div>
      <div className="sm" style={{ marginTop: 4, lineHeight: 1.5 }}>Age {input.age} · {input.sex} · {C.fmt0(C.toLen(input.cm, u))} {u.len} · {C.fmt1(C.toW(input.kg, u))} {u.w} · {(C.ACTIVITY.find((a) => a.v === input.activity) || C.ACTIVITY[1]).l.toLowerCase()} activity · {pl.label.toLowerCase()}</div>
      <div className="row" style={{ gap: 8, marginTop: 12 }}><button className="btn f1" style={{ minHeight: 44, fontSize: 15 }} onClick={useAll}>Use all recommended</button><button className="btn2" style={{ background: 'var(--card)' }} onClick={() => app.nav('calc')}>Change goal</button></div>
    </div> : <div className="card"><div className="b">Recommendations need your {missing.join(', ')}</div><div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn2 f1" onClick={() => app.nav('profileEdit')}>Edit profile</button>{missing.includes('a weigh-in') ? <button className="btn2 f1" onClick={() => app.nav('weight', { add: 1, keep: 1 })}>Add weigh-in</button> : null}</div></div>}
    <div className="lbl sm">Every target can be set by hand. The app never changes them without you, and past days keep the targets that applied then.</div>
    <div className="card list">
      {ROWS.map(([k, l, step, fmt, col, why]) => { const cur = tg[k], r = rec ? rec[k] : null, src = (tg.src || {})[k]; return <div key={k} className="li" style={{ cursor: 'default', flexWrap: 'wrap', gap: 8 }}>
        <div className="f1"><div className="sb" style={{ color: col }}>{l}</div><div className="xs sb" style={{ color: src === 'rec' ? 'var(--acc)' : 'var(--mut)' }}>{tg.isDefault ? 'Default' : src === 'rec' ? 'Recommended' : 'Manual'}</div></div>
        <div className="row" style={{ gap: 8 }}><button className="ib2" aria-label={'Lower ' + l} onClick={() => set(k, cur - step, 'manual')}><Icon d={I.minus} size={16} /></button><TgEdit k={k} l={l} cur={cur} fmt={fmt} u={u} onSet={(v: number) => set(k, v, 'manual')} /><button className="ib2" aria-label={'Raise ' + l} onClick={() => set(k, cur + step, 'manual')}><Icon d={I.plus} size={16} /></button></div>
        {r != null ? <div className="row between" style={{ width: '100%', gap: 8 }}><div className="lbl sm f1">Recommended {fmt(r)} · {why}</div>{Math.round(r) !== Math.round(cur) ? <button className="chip s" style={{ color: 'var(--acc)' }} onClick={() => set(k, r, 'rec')}>Use</button> : <span className="row sm sb ok" style={{ gap: 3 }}><Icon d={I.check} size={13} />Matches</span>}</div> : null}
      </div>; })}
      <div className="li" style={{ cursor: 'default', flexWrap: 'wrap', gap: 8 }}>
        <div className="f1"><div className="sb">Goal weight</div><div className="xs sb" style={{ color: 'var(--mut)' }}>Manual</div></div>
        <div className="row" style={{ gap: 8 }}><button className="ib2" aria-label="Lower goal weight" onClick={() => set('goal_kg', (tg.goal_kg || Number(input ? input.kg : 70)) - 0.5, 'manual')}><Icon d={I.minus} size={16} /></button><TgEdit k="goal_kg" l="Goal weight" cur={tg.goal_kg} fmt={(v: number) => (v ? C.fmt1(C.toW(v, u)) + ' ' + u.w : 'Not set')} u={u} onSet={(v: number) => set('goal_kg', v, 'manual')} /><button className="ib2" aria-label="Raise goal weight" onClick={() => set('goal_kg', (tg.goal_kg || Number(input ? input.kg : 70)) + 0.5, 'manual')}><Icon d={I.plus} size={16} /></button></div>
        {hw ? <div className="lbl sm" style={{ width: '100%' }}>Healthy-BMI range for your height: {C.fmt1(C.toW(hw[0], u))}–{C.fmt1(C.toW(hw[1], u))} {u.w}</div> : null}
      </div>
    </div>
    <div className="lbl sm" style={{ lineHeight: 1.5 }}>Step, water and sleep suggestions are general guidance, not medical advice.</div>
  </div>;
}

export function Calculator() {
  const { app, p, input, base, learned, missing, tg, targets, ready } = useProfileMath();
  const [info, setInfo] = useState(false);
  if (!ready) return null;
  const u = app.units;
  if (!input) return <div className="card"><div className="b">The calculator needs your {missing.join(', ')}</div><div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn2 f1" onClick={() => app.nav('profileEdit')}>Edit profile</button>{missing.includes('a weigh-in') ? <button className="btn2 f1" onClick={() => app.nav('weight', { add: 1, keep: 1 })}>Add weigh-in</button> : null}</div></div>;
  const pl = C.plan(input), td = pl.maint, pr = prefsOf(p), formula = C.tdee(base);
  const switchLearned = async (on: boolean) => { await setPref(app, 'useLearned', on); if (on && learned) { const r = C.recommend(C.plan({ ...base, maint: learned.kcal }), base.kg); await writeTargets(app, targets, tg, { kcal: r.kcal, p: r.p, c: r.c, f: r.f, fib: r.fib }, { kcal: 'rec', p: 'rec', c: 'rec', f: 'rec', fib: 'rec' }); app.toast('Target now uses your learned maintenance · previous kept in history'); } };
  const addAct = !!pr.addActive;
  const setP = (k: string, v: any) => app.patchProfile({ [k]: v });
  const apply = async () => { const r = C.recommend(pl, input.kg); await writeTargets(app, targets, tg, { kcal: r.kcal, p: r.p, c: r.c, f: r.f, fib: r.fib }, { kcal: 'rec', p: 'rec', c: 'rec', f: 'rec', fib: 'rec' }); app.toast('Energy and macro targets updated · previous kept in history'); app.nav('targets', { keep: 1 }); };
  return <div className="col gap12">
    <div className="card" style={{ padding: '12px 14px' }}>
      <div className="row between"><span className="lbl">From your profile</span><button className="chip s" onClick={() => app.nav('profileEdit')}>Edit</button></div>
      <div className="grid5" style={{ marginTop: 8 }}>{[['Age', String(input.age)], ['Sex', input.sex === 'male' ? 'Male' : 'Female'], ['Height', C.fmt0(C.toLen(input.cm, u)) + ' ' + u.len], ['Weight', C.fmt1(C.toW(input.kg, u)) + ' ' + u.w], ['Goal', tg.goal_kg ? C.fmt1(C.toW(tg.goal_kg, u)) + ' ' + u.w : '—']].map(([l, v]) => <div key={l}><div className="lbl xs">{l}</div><div className="num b" style={{ fontSize: 14 }}>{v}</div></div>)}</div>
    </div>
    <div className="lbl">Activity level</div>
    <Chips items={C.ACTIVITY.map((a) => [a.v, a.l])} value={input.activity} onPick={(v: number) => setP('activity', v)} small={false} />
    <div className="lbl sm">{(C.ACTIVITY.find((a) => a.v === input.activity) || C.ACTIVITY[1]).d} · ×{input.activity}</div>
    <div className="grid3">{[['BMI', C.fmt1(C.bmi(input.kg, input.cm))], [pl.method === 'katch' ? 'BMR · lean mass' : 'BMR (' + u.en + ')', C.fmtE(C.bmrBest(input).v, u)], [pl.method === 'learned' ? 'Maintenance · learned' : 'Maintenance', C.fmtE(td, u)]].map(([l, v]) => <div key={l} className="card" style={{ padding: 12 }}><div className="lbl sm">{l}</div><div className="num b" style={{ fontSize: 19, marginTop: 4 }}>{v}</div></div>)}</div>
    {learned ? <div className={'card col gap8 learned' + (pl.method === 'learned' ? ' on' : '')}>
      <div className="row" style={{ gap: 10 }}><span className="av" style={{ background: 'var(--accSoft)', color: 'var(--acc)' }}><Icon d={I.bolt} /></span><div className="f1"><div className="sb">Learned from your log: {C.fmtE(learned.kcal, u)} {u.en}</div><div className="lbl xs">You ate about {C.fmtE(learned.intake, u)} {u.en} a day on {learned.days} logged days, and your weight trend moved {(learned.weeklyKg >= 0 ? '+' : '−') + Math.abs(C.toW(learned.weeklyKg, u)).toFixed(2)} {u.w}/week ({learned.weighins} weigh-ins). The formula says {C.fmtE(formula, u)}.</div></div></div>
      {pl.method === 'learned' ? <div className="row between"><span className="lbl sm">Your targets use this now</span><button className="chip s" onClick={() => switchLearned(false)}>Use the formula</button></div>
        : <button className="btn2" onClick={() => switchLearned(true)}>Switch my target to learned maintenance</button>}
    </div> : <div className="lbl xs" style={{ lineHeight: 1.5 }}>After 3 weeks of logging most days with a few weigh-ins, Chichay learns your real maintenance from what you ate and how your weight moved.</div>}
    <div className="card row between" style={{ gap: 10 }}><div className="f1"><div className="sb sm">Add exercise to my daily budget</div><div className="lbl xs">{addAct ? 'Active energy from your watch is added to each day’s budget. Activity is set to Sedentary so it isn’t counted twice.' : 'Off: the activity level above already includes your usual exercise, so watch calories are shown but not added.'}</div></div>
      <Switch on={addAct} label="Add exercise to my daily budget" onToggle={async () => { await setPref(app, 'addActive', !addAct); if (!addAct && input.activity !== 1.2) { await setP('activity', 1.2); app.toast('Activity set to Sedentary; exercise is now added each day'); } }} /></div>
    <div className="lbl">Goal</div>
    <div className="col" style={{ gap: 6 }}>{C.GOALS.map((g) => { const x = C.plan({ ...input, goal: g.id }), on = pl.goal === g.id; return <button key={g.id} onClick={() => setP('goal', g.id)} aria-pressed={on} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 14, border: '1.5px solid ' + (on ? 'var(--acc)' : 'var(--line)'), background: on ? 'var(--accSoft)' : 'var(--card)', color: 'var(--ink)', cursor: 'pointer', font: 'inherit', textAlign: 'left' }}>
      <div className="f1"><div style={{ fontWeight: 500 }}>{g.l}</div><div className="lbl sm num">{(x.weeklyKg > 0.004 ? '+' : x.weeklyKg < -0.004 ? '−' : '±') + Math.abs(C.toW(x.weeklyKg, u)).toFixed(2)} {u.w} / week</div></div><span className="num b">{C.fmtE(x.kcal, u)} <span className="lbl sm">{u.en}</span></span></button>; })}</div>
    <div className="card" style={{ background: 'var(--accSoft)', borderColor: 'transparent' }}>
      <div className="lbl">Recommended daily energy</div>
      <div className="num" style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-.03em' }}>{C.fmtE(pl.kcal, u)} <span style={{ fontSize: 15, fontWeight: 600 }}>{u.en}</span></div>
      <div className="grid2" style={{ marginTop: 8 }}><div><div className="lbl sm">Estimated change</div><div className="num sb">{(pl.weeklyKg > 0.004 ? '+' : pl.weeklyKg < -0.004 ? '−' : '±') + Math.abs(C.toW(pl.weeklyKg, u)).toFixed(2)} {u.w} / week</div></div><div><div className="lbl sm">Time to goal</div><div className="num sb">{!tg.goal_kg ? 'Set a goal weight' : pl.goal === 'maintain' ? 'Holds weight' : pl.towardGoal ? (pl.weeksHi && pl.weeksHi > (pl.weeks || 0) ? pl.weeks + '–' + pl.weeksHi + ' weeks' : '~' + pl.weeks + ' weeks') : 'Moves away from goal'}</div></div></div>
      <div style={{ display: 'flex', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2, marginTop: 12 }} role="img" aria-label="Macro split"><span style={{ flex: pl.protein * 4, background: 'var(--pro)' }} /><span style={{ flex: pl.carbs * 4, background: 'var(--carb)' }} /><span style={{ flex: pl.fat * 9, background: 'var(--fat)' }} /></div>
      <div className="row wrap sm sb" style={{ gap: 12, marginTop: 6 }}><span style={{ color: 'var(--pro)' }}>Protein {C.fmt0(pl.protein)} g</span><span style={{ color: 'var(--carb)' }}>Carbs {C.fmt0(pl.carbs)} g</span><span style={{ color: 'var(--fat)' }}>Fat {C.fmt0(pl.fat)} g</span></div>
      {pl.warn ? <div className="warn" style={{ fontSize: 13, marginTop: 10 }}>{pl.warn}</div> : null}
      <div className="lbl sm" style={{ marginTop: 10 }}>Your current budget is {C.fmtE(tg.kcal, u)} {u.en}. It changes only if you apply this.</div>
    </div>
    <button className="btn" onClick={apply}>Use as my targets</button>
    <button className="btn2" onClick={() => setInfo(!info)} aria-expanded={info}><Icon d={I.info} size={18} />How this is calculated</button>
    {info ? <div className="card lbl sm" style={{ lineHeight: 1.5 }}>BMR: Mifflin-St Jeor, or Katch-McArdle (from lean mass) when you have a body-fat reading from the last 60 days, which is closer for people with more or less muscle than average. Maintenance = BMR × activity factor, or — if you switch to it — your learned maintenance: average intake over the last 4 weeks minus your weight trend × 7,700 kcal per kg. Never below 1,500 kcal (men) or 1,200 kcal (women), and never more than 1% of body weight lost a week. Time to goal is a range because the body burns a little less as weight drops. Protein 1.6 g per kg (of a BMI-25 weight if you're above it); fat 25% of energy; carbs the rest. Estimates only, not medical advice.</div> : null}
  </div>;
}

/** Tap a target value to type it. Shown and typed in your units; stored in metric. */
const TG_UNIT: Record<string, [(v: number, u: any) => number, (v: number, u: any) => number, (u: any) => string]> = {
  kcal: [(v, u) => Math.round(C.toEnergy(v, u)), (v, u) => C.fromEnergy(v, u), (u) => u.en],
  p: [(v) => Math.round(v), (v) => v, () => 'g'], c: [(v) => Math.round(v), (v) => v, () => 'g'], f: [(v) => Math.round(v), (v) => v, () => 'g'], fib: [(v) => Math.round(v), (v) => v, () => 'g'],
  steps: [(v) => Math.round(v), (v) => Math.round(v), () => 'steps'],
  water_ml: [(v, u) => Math.round(C.toVol(v, u)), (v, u) => (u.vol === 'ml' && v > 0 && v < 20 ? v * 1000 : C.fromVol(v, u)), (u) => (u.vol === 'ml' ? 'ml (or L)' : u.vol)],
  sleep_min: [(v) => Math.round((v / 60) * 100) / 100, (v) => Math.round(v * 60), () => 'hours'],
  goal_kg: [(v, u) => Math.round(C.toW(v, u) * 10) / 10, (v, u) => C.fromW(v, u), (u) => u.w],
};
export function TgEdit({ k, l, cur, fmt, u, onSet }: any) {
  const [ed, setEd] = useState(false); const [v, setV] = useState<number | null>(null);
  const cv = TG_UNIT[k];
  if (!ed) return <button className="tgv num b" aria-label={'Edit ' + l + ', now ' + fmt(cur)} onClick={() => { setV(cur ? cv[0](Number(cur), u) : null); setEd(true); }}>{fmt(cur)}</button>;
  const done = (n: number | null) => { setEd(false); if (n != null && n >= 0) onSet(cv[1](n, u)); };
  return <span className="tgin"><NumInput className="inp num" label={l + ' in ' + cv[2](u)} value={v} autoFocus onChange={setV} onCommit={done} style={{ width: 92, textAlign: 'center', minHeight: 40, padding: '6px 8px' }} /><em>{cv[2](u)}</em></span>;
}
