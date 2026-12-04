import { h, Fragment, useState, useEffect, useLayoutEffect, useRef } from '../react.js';
import { useApp, useRows, targetsOn, parseJSON, prefsOf } from '../store.js';
import { moodNow, pastMood, usualCurve, dayMood, dotClass, type Mood } from '../mood.js';
import { Icon, I, Bars, Sheet, MEAL_IC, MEAL_COL, MEALS, CountUp } from '../ui.js';
import { artHtml } from '../art.js';
import * as C from '../calc.js';
import { scoreAll } from '../sleepscore.js';
import { stressBand } from '../stress.js';
import { planDay } from './plan.js';
import { NextUp, FiberNudge, WorthKnowing, NotSetUp, BadgeBanner, RecapAuto } from './today2.js';

const Art = ({ name, cls = '' }: any) => <span className={'artw ' + cls} aria-hidden="true" dangerouslySetInnerHTML={{ __html: artHtml(name) }} />;

/** Week strip: the 7 days around the selected date, each with a dot for how that day went. Calendar button picks any date. */
/** Week strip. Logging screens stop at today; the meal plan passes value/onPick and future (days ahead allowed). */
export function DateBar({ value = '', onPick = null, future = 0 }: any = {}) {
  const app = useApp(), t = C.today(), pid = app.profileId, cur = value || app.date, pick = onPick || app.setDate, last = C.addDays(t, future);
  const diary = useRows('diary', pid), targets = useRows('targets', pid);
  let end = C.addDays(cur, 3); if (end > last) end = last;
  const days = C.dateRange(C.addDays(end, -6), end);
  const state = (d: string) => {
    if (!diary || !targets) return '';
    const items = diary.filter((x) => x.date === d); if (!items.length) return '';
    return dotClass(dayMood(C.sumNut(items).kcal, targetsOn(targets, d).kcal));
  };
  const NAMES: any = { ok: 'on track', bit: 'a little over', over: 'over budget', lo: 'under budget' };
  return <div className="week" role="group" aria-label="Pick a day">
    {days.map((d) => { const s = d > t ? '' : state(d), on = d === cur; return <button key={d} className={'wd' + (on ? ' on' : '') + (d > t ? ' fut' : '')} aria-pressed={on} aria-label={C.fmtDay(d) + ' ' + C.fmtDate(d) + (s ? ', ' + NAMES[s] : '')} onClick={() => pick(d)}>
      <span>{C.fmtDay(d).slice(0, 2)}</span><b>{Number(d.slice(8))}</b><em className={s} /></button>; })}
    <label className="wcal" aria-label="Pick a date from the calendar"><Icon d={I.cal} size={18} /><input type="date" value={cur} max={last} onChange={(e: any) => e.target.value && pick(e.target.value)} /></label>
  </div>;
}

/** Calorie arc colours. 'glow' is the default (lilac → pink → peach). */
export const ARCS: [string, string, string[] | null, string][] = [
  ['glow', 'Glow', ['#E9D5FF', '#F472B6', '#FDBA74'], ''], ['white', 'White', null, '#FFFFFF'], ['violet', 'Violet', null, '#6C5CE7'], ['coral', 'Coral', null, '#F26B3A'],
  ['lilac', 'Lilac', ['#C4B5FD', '#6C5CE7'], ''], ['sunset', 'Sunset', ['#FDBA74', '#F97316', '#EC4899'], ''], ['ocean', 'Ocean', ['#67E8F9', '#3B82F6', '#4F46E5'], ''], ['mint', 'Mint', ['#BEF264', '#34D399', '#0D9488'], ''],
  ['aurora', 'Aurora', ['#F472B6', '#A78BFA', '#38BDF8'], ''], ['berry', 'Berry', ['#FDA4AF', '#E11D48', '#7E22CE'], ''], ['peach', 'Peach', ['#FDE68A', '#FB923C', '#F43F5E'], ''], ['lagoon', 'Lagoon', ['#A7F3D0', '#22D3EE', '#0EA5E9'], ''],
  ['ube', 'Ube', ['#E9D5FF', '#A855F7', '#6B21A8'], ''], ['calamansi', 'Calamansi', ['#ECFCCB', '#A3E635', '#F59E0B'], ''], ['tropical', 'Tropical', ['#FDE047', '#34D399', '#0EA5E9'], ''], ['honey', 'Honey', ['#FEF3C7', '#FBBF24', '#D97706'], ''],
  ['cherry', 'Cherry', ['#FECDD3', '#F43F5E', '#9F1239'], ''], ['ember', 'Ember', ['#FDE68A', '#F97316', '#DC2626'], ''], ['twilight', 'Twilight', ['#F9A8D4', '#8B5CF6', '#1E3A8A'], ''], ['candy', 'Candy', ['#F9A8D4', '#C084FC', '#67E8F9'], ''],
  ['gold', 'Gold', ['#FFF7AD', '#FACC15', '#CA8A04'], ''], ['ice', 'Ice', ['#FFFFFF', '#BAE6FD', '#7DD3FC'], ''], ['emerald', 'Emerald', ['#D1FAE5', '#10B981', '#047857'], ''], ['rainbow', 'Rainbow', ['#F87171', '#FBBF24', '#34D399', '#60A5FA', '#A78BFA'], ''],
  ['flamingo', 'Flamingo', ['#FCE7F3', '#F472B6', '#DB2777'], ''], ['sky', 'Sky', ['#E0F2FE', '#38BDF8', '#2563EB'], ''], ['sand', 'Sand', ['#FEF3C7', '#E7C9A9', '#A47148'], ''], ['nebula', 'Nebula', ['#C4B5FD', '#7C3AED', '#F472B6'], ''],
  // v0.10.3: Bold & dark arcs
  ['steel', 'Steel', ['#F1F5F9', '#94A3B8', '#475569'], ''], ['navyarc', 'Navy', ['#93C5FD', '#2563EB', '#1E3A8A'], ''], ['carbonarc', 'Carbon', ['#D4D4D8', '#71717A', '#27272A'], ''], ['volt', 'Volt', ['#ECFCCB', '#A3E635', '#4D7C0F'], ''],
  ['copper', 'Copper', ['#FED7AA', '#EA580C', '#9A3412'], ''], ['cobalt', 'Cobalt', ['#BAE6FD', '#0EA5E9', '#1D4ED8'], ''], ['crimson', 'Crimson', ['#FCA5A5', '#DC2626', '#7F1D1D'], ''], ['bronze', 'Bronze', ['#FDE68A', '#D97706', '#78350F'], ''],
  ['deepsea', 'Deep sea', ['#99F6E4', '#14B8A6', '#0E7490'], ''], ['electric', 'Electric', ['#67E8F9', '#3B82F6', '#7C3AED'], ''],
];
export const ARC_BOLD = ['steel', 'navyarc', 'carbonarc', 'volt', 'copper', 'cobalt', 'crimson', 'bronze', 'deepsea', 'electric'];
export const CARD_STYLES: [string, string][] = [['accent', 'Match app colour'], ['midnight', 'Midnight'], ['peach', 'Peach']];
let arcSeq = 0;
/** Shallow "smile" gauge: ends high, middle low; the filled part carries the whole gradient. */
export function SmileArc({ pct, w = 320, h: ah = 34, sw = 16, arcKey = 'glow', track = 'rgba(255,255,255,.25)', plan = null }: any) {
  const [id] = useState(() => 'arc' + (++arcSeq));
  const r = (w * w / 4 + ah * ah) / (2 * ah) - sw / 2, cx = w / 2, cy = ah + sw / 2 - r;
  const a = Math.asin((w / 2 - sw / 2) / r), x1 = cx - r * Math.sin(a), y1 = cy + r * Math.cos(a), x2 = cx + r * Math.sin(a);
  const d = `M ${x1} ${y1} A ${r} ${r} 0 0 0 ${x2} ${y1}`, p = Math.max(0, Math.min(100, pct));
  const def = ARCS.find((x) => x[0] === arcKey) || ARCS[0];
  const over = pct > 100;
  return <svg width="100%" viewBox={`0 0 ${w} ${ah + sw}`} style={{ display: 'block', overflow: 'visible' }} aria-hidden="true">
    {def[2] ? <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x1} y1="0" x2={x1 + (x2 - x1) * Math.max(p, 8) / 100} y2="0">{def[2].map((c, i, all) => <stop key={i} offset={i / (all.length - 1)} stopColor={c} />)}</linearGradient></defs> : null}
    <path d={d} fill="none" stroke={track} strokeWidth={sw} strokeLinecap="round" pathLength={100} />
    {plan != null ? <path d={d} fill="none" stroke="#fff" strokeOpacity={0.42} strokeWidth={sw} strokeLinecap="round" pathLength={100} strokeDasharray={Math.max(0, Math.min(100, plan)) + ' 1000'} /> : null}
    <path d={d} fill="none" stroke={def[2] ? 'url(#' + id + ')' : def[3]} strokeWidth={sw} strokeLinecap="round" pathLength={100} strokeDasharray={p + ' 1000'} className="arcfill" />
    {plan != null ? (() => { const t = Math.max(0, Math.min(100, plan)) / 100, ph = a - 2 * a * t, mx = cx - r * Math.sin(ph), my = cy + r * Math.cos(ph); return <g><circle cx={mx} cy={my} r={sw / 2 + 3} fill="#fff" /><circle cx={mx} cy={my} r={sw / 2 - 2.5} fill="none" stroke="#4F46E5" strokeWidth={2.5} /></g>; })() : null}
    {over ? <path d={d} fill="none" stroke="#F43F5E" strokeWidth={sw} strokeLinecap="round" pathLength={100} strokeDasharray={'0 94 6 100'} /> : null}
  </svg>;
}

/** v0.11 Option B: the whole card is a face. The arc is the mouth (bends with the mood), eyes sit beside the status pill.
 *  Eyes and sparkles use currentColor so they follow the card's text colour (white, or dark on the Peach card). */
export function MoodArc({ pct, mood, arcKey = 'glow', track = 'rgba(255,255,255,.25)', plan = null }: { pct: number; mood: Mood; arcKey?: string; track?: string; plan?: number | null }) {
  const [id] = useState(() => 'marc' + (++arcSeq));
  const w = 320, sw = 16, x1 = sw / 2 + 2, x2 = w - sw / 2 - 2, cx = w / 2, hw = (x2 - x1) / 2, k = mood.k, ends = k >= 0 ? 12 : 12 - k, mid = ends + k, N = 120;
  const pts: number[][] = []; for (let i = 0; i <= N; i++) { const t = i / N, x = x1 + (x2 - x1) * t, u = (x - cx) / hw; pts.push([x, ends + (mid - ends) * (1 - u * u) + mood.amp * Math.sin(Math.PI * 2 * mood.waves * t) * Math.sin(Math.PI * t)]); }
  const d = 'M ' + pts.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L '), H = Math.ceil(Math.max(...pts.map((q) => q[1])) + sw / 2 + 4);
  const p = Math.max(0, Math.min(100, pct)), over = Math.max(0, pct - 100), def = ARCS.find((x) => x[0] === arcKey) || ARCS[0];
  const at = (q: number) => pts[Math.round((Math.max(0, Math.min(100, q)) / 100) * N)];
  const ey = -28, eye = (x: number) => { const fl = x > cx ? -1 : 1;
    switch (mood.eyes) {
      case 'closed': return <path key={x} d={`M ${x - 8} ${ey} L ${x + 8} ${ey}`} stroke="currentColor" strokeWidth={4.5} strokeLinecap="round" />;
      case 'happy': return <path key={x} d={`M ${x - 9} ${ey + 4} Q ${x} ${ey - 10} ${x + 9} ${ey + 4}`} stroke="currentColor" strokeWidth={5} fill="none" strokeLinecap="round" />;
      case 'dizzy': return <path key={x} d={`M ${x - 7} ${ey - 7} L ${x + 7} ${ey + 7} M ${x + 7} ${ey - 7} L ${x - 7} ${ey + 7}`} stroke="currentColor" strokeWidth={4.5} strokeLinecap="round" />;
      case 'sad': return <g key={x}><ellipse cx={x} cy={ey + 3} rx={7} ry={9} fill="currentColor" /><path d={`M ${x - 10 * fl} ${ey - 14} L ${x + 8 * fl} ${ey - 9}`} stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" /></g>;
      default: return <ellipse key={x} cx={x} cy={ey} rx={7} ry={9} fill="currentColor" />;
    } };
  return <svg className="moodarc" width="100%" viewBox={`0 0 ${w} ${H}`} style={{ display: 'block', overflow: 'visible' }} aria-hidden="true">
    {def[2] ? <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x1} y1="0" x2={x1 + (x2 - x1) * Math.max(p, 8) / 100} y2="0">{def[2].map((c, i, all) => <stop key={i} offset={i / (all.length - 1)} stopColor={c} />)}</linearGradient>
      <linearGradient id={id + 'o'} gradientUnits="userSpaceOnUse" x1={x1} y1="0" x2={x2} y2="0"><stop offset="0" stopColor="#FDA4AF" /><stop offset="1" stopColor="#F43F5E" /></linearGradient></defs>
      : <defs><linearGradient id={id + 'o'} gradientUnits="userSpaceOnUse" x1={x1} y1="0" x2={x2} y2="0"><stop offset="0" stopColor="#FDA4AF" /><stop offset="1" stopColor="#F43F5E" /></linearGradient></defs>}
    <path d={d} fill="none" stroke={track} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" pathLength={100} />
    {plan != null ? <path d={d} fill="none" stroke="#fff" strokeOpacity={0.42} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" pathLength={100} strokeDasharray={Math.max(0, Math.min(100, plan)) + ' 1000'} /> : null}
    {p > 0 ? <path d={d} fill="none" stroke={def[2] ? 'url(#' + id + ')' : def[3]} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" pathLength={100} strokeDasharray={p + ' 1000'} className="arcfill" /> : null}
    {over ? <path d={d} fill="none" stroke={'url(#' + id + 'o)'} strokeWidth={sw - 4} strokeLinecap="round" strokeLinejoin="round" pathLength={100} strokeDasharray={Math.min(over, 100) + ' 1000'} /> : null}
    {plan != null ? (() => { const q = at(plan); return <g><circle cx={q[0]} cy={q[1]} r={sw / 2 + 3} fill="#fff" /><circle cx={q[0]} cy={q[1]} r={sw / 2 - 2.5} fill="none" stroke="#4F46E5" strokeWidth={2.5} /></g>; })() : null}
    <g className="eyes">{eye(62)}{eye(258)}</g>
    {mood.eyes === 'oops' ? <path d="M 278 -40 q 5 9 0 13 q -5 -4 0 -13z" fill="#7DD3FC" /> : null}
    {mood.eyes === 'closed' ? <g fill="currentColor" fontFamily="Inter" fontWeight="800" opacity=".8"><text x="272" y="-38" fontSize="13">z</text><text x="284" y="-48" fontSize="9">z</text></g> : null}
    {mood.sparkle ? <g fill="#FFF7AD" className="spark"><path d="M 300 -18 l 3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" /><path d="M 276 -40 l 2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z" /><circle cx="318" cy="-34" r="2.5" /></g> : null}
  </svg>;
}

/** Small streak illustrations: a big flame (7+ days), a small flame (1–6), a flame with a shield (kept with a skip), a grey ember (none). */
export function StreakArt({ state, size = 30 }: any) {
  const id = 'sk' + state;
  const flame = (sc: number, c1: string, c2: string, c3: string) => <g transform={`translate(15 30) scale(${sc}) translate(-15 -30)`}><path d="M15 2 C19 9 26 13 26 21 C26 28 21 32 15 32 C9 32 4 28 4 21 C4 15 8 12 10 7 C11 11 13 12 14 12 C14 8 14 5 15 2z" fill={`url(#${id}a)`} /><path d="M15 15 C17 19 21 21 21 25 C21 29 18 31 15 31 C12 31 9 29 9 25 C9 22 12 20 13 17 C14 19 15 19 15 15z" fill={`url(#${id}b)`} /><ellipse cx="11" cy="17" rx="2" ry="4" fill="#fff" opacity=".55" transform="rotate(-20 11 17)" /><defs><linearGradient id={id + 'a'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c1} /><stop offset="1" stopColor={c2} /></linearGradient><linearGradient id={id + 'b'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFBEB" /><stop offset="1" stopColor={c3} /></linearGradient></defs></g>;
  return <svg width={size} height={size * 34 / 30} viewBox="0 0 30 34" aria-hidden="true">
    {state === 'fire' ? <>{flame(1, '#FDE047', '#EA580C', '#FACC15')}<path d="M3 6 l1.2 2.4 2.4 1.2-2.4 1.2L3 13l-1.2-2.2L-.6 9.6l2.4-1.2z" fill="#FFF7AD" transform="translate(1 0) scale(.7)" /><circle cx="27" cy="9" r="1.6" fill="#FFF7AD" /></> : null}
    {state === 'going' ? flame(0.78, '#FDBA74', '#F97316', '#FDE68A') : null}
    {state === 'saved' ? <>{flame(0.86, '#FDBA74', '#EA580C', '#FDE68A')}<path d="M22 18 l6 2.2 v4.4 c0 3.4-2.6 5.6-6 6.6-3.4-1-6-3.2-6-6.6v-4.4z" fill="#38BDF8" stroke="#fff" strokeWidth="1.6" /><path d="M19.4 24.6 l1.8 1.8 3.4-3.6" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" /></> : null}
    {state === 'out' ? <><path d="M15 12 C18 16 23 18 23 23 C23 28 19 31 15 31 C11 31 7 28 7 23 C7 19 11 17 12 14 C13 16 14 16 15 12z" fill="#94A3B8" opacity=".85" /><text x="22" y="10" fontSize="8" fontWeight="800" fill="#CBD5E1" fontFamily="Inter,sans-serif">z</text><text x="26" y="5" fontSize="6" fontWeight="800" fill="#CBD5E1" fontFamily="Inter,sans-serif">z</text></> : null}
  </svg>;
}
export const STREAK_TXT: Record<string, string> = { fire: 'On fire', going: 'Keep going', saved: 'Kept with a skip', out: 'Start a streak' };

/** Calories card: glossy gradient (follows the app colour by default), sinigang bowl illustration, smile arc. */
export function CalorieCard({ tot, tg, burned = null, onClick, compact = false, plan = null, streak = null, diary = null, date = '', preview = null }: any) {
  const app = useApp(), u = app.units, p = app.profile;
  const left = tg.kcal - tot.kcal, used = tg.kcal > 0 ? tot.kcal / tg.kcal : 0;
  // v0.11 moods: today = judged against your usual pace at this time; past days = how the day ended. Off in Appearance.
  const moodOn = prefsOf(p).mood !== false, [, tick] = useState(0), day = date || C.today(), isToday = day === C.today();
  useEffect(() => { if (!moodOn || !isToday || preview) return; const t = setInterval(() => tick((x: number) => x + 1), 60000); return () => clearInterval(t); }, [moodOn, isToday, !!preview]);
  const fmtK = (k: number) => C.fmtE(k, u) + ' ' + u.en, now = new Date();
  const mood: Mood | null = !moodOn ? null : preview || (isToday ? moodNow(tot.kcal, tg.kcal, now.getHours() + now.getMinutes() / 60, usualCurve(diary || [], day).pts, fmtK) : pastMood(tot.kcal, tg.kcal, fmtK));
  const status = mood ? mood.tag : tg.isDefault ? 'Default targets' : used > 1 ? 'Over budget' : used >= 0.9 ? 'Near budget' : 'On track';
  const style = p.cal_card || 'accent', light = style === 'peach';
  const hasPlan = !!(plan && plan.items.length);
  const [sk, setSk] = useState(false);
  return <><button className={'calcard cs-' + style + (compact ? ' compact' : '') + (streak ? ' hasstk' : '')} onClick={onClick} aria-label={'Calories: ' + C.fmtE(Math.abs(left), u) + ' ' + u.en + (left >= 0 ? ' left' : ' over') + '. ' + status + (mood && mood.tip ? '. ' + mood.tip : '') + '. Open diary'}>
    <Art name="sinigang" cls="calart" /><span className="glare" />
    {streak ? <span className={'cstreak st-' + streak.state} role="button" tabIndex={0} aria-label={'Logging streak: ' + streak.days + ' days. ' + STREAK_TXT[streak.state]} onClick={(e: any) => { e.stopPropagation(); setSk(true); }}><StreakArt state={streak.state} size={18} /><b className="num">{streak.days}</b>{streak.days === 1 ? 'day' : 'days'}</span> : null}
    <div className="calt"><div className="ct">Calories</div><div className="cs">{C.fmtE(tot.kcal, u)} of {C.fmtE(tg.kcal, u)} {u.en} eaten{tot.partial.kcal ? ' · some items missing energy' : ''}</div></div>
    <div className="calhead"><div className="cs">{left >= 0 ? 'Remaining' : 'Over budget by'}</div><div className="big num"><CountUp value={Math.abs(left)} format={(v: number) => C.fmtE(v, u)} /> <span>{u.en}</span></div>
      {mood ? <div className={'gtag' + (mood.tone ? ' ' + mood.tone : '')}>{status}</div> : <div className={'gtag' + (used > 1 ? ' bad' : '')}><Icon d={used > 1 ? I.alert : I.check} size={13} />{status}</div>}</div>
    <div className={'arcw' + (mood ? ' moodw m-' + mood.key : '')}>{mood ? <MoodArc pct={used * 100} mood={mood} plan={hasPlan ? (plan.planned / tg.kcal) * 100 : null} arcKey={p.cal_arc || 'glow'} track={light ? '#FFFFFF' : 'rgba(255,255,255,.25)'} /> : <SmileArc pct={used * 100} plan={hasPlan ? (plan.planned / tg.kcal) * 100 : null} arcKey={p.cal_arc || 'glow'} track={light ? '#FFFFFF' : 'rgba(255,255,255,.25)'} />}<div className="arcends"><span>0</span><span className="num">{C.fmtE(tg.kcal, u)}</span></div></div>
    {mood && mood.tip && !compact ? <div className="moodtip">{mood.tip}</div> : null}
    {hasPlan ? <div className="calplan" onClick={(e: any) => { e.stopPropagation(); app.nav('plan'); }}><span className="cpdot" /><b>Plan {C.fmtE(plan.planned, u)}</b><span>{plan.done} of {plan.items.length} eaten</span>{plan.extra ? <span className="cpx">+{C.fmtE(plan.extra, u)} extra</span> : null}<Icon d={I.right} size={14} /></div> : null}
    <div className={'cstats' + (hasPlan ? ' c4' : '')}><div><b className="num">{C.fmtE(tg.kcal, u)}</b><span>budget</span></div>{hasPlan ? <div><b className="num">{C.fmtE(plan.planned, u)}</b><span>planned</span></div> : null}<div><b className="num">{burned != null ? '+' + C.fmtE(burned, u) : '—'}</b><span>active</span></div><div><b className="num">{tot.kcal ? '−' + C.fmtE(tot.kcal, u) : '0'}</b><span>eaten</span></div></div>
  </button>{streak ? <StreakSheet open={sk} onClose={() => setSk(false)} streak={streak} /> : null}</>;
}

/** Streak details: the last 14 days and the rule. */
function StreakSheet({ open, onClose, streak }: any) {
  const app = useApp(), diary = useRows('diary', app.profileId) || [], has = new Set(diary.filter((x: any) => !x.deleted).map((x: any) => x.date));
  const days = C.dateRange(C.addDays(C.today(), -13), C.today());
  const msg: Record<string, string> = { fire: 'A week or more without a gap. Nice!', going: 'Log something every day to reach 7 and catch fire.', saved: 'You missed a day, but the streak was kept: one skip is allowed for every 7 days logged.', out: 'Log any food today to start a new streak.' };
  return <Sheet open={open} onClose={onClose} title="Logging streak">
    <div className="col gap12" style={{ alignItems: 'center', textAlign: 'center' }}>
      <StreakArt state={streak.state} size={64} />
      <div><span className="num" style={{ fontSize: 34, fontWeight: 800 }}>{streak.days}</span> <span className="lbl">{streak.days === 1 ? 'day' : 'days'} · {STREAK_TXT[streak.state]}</span></div>
      <div className="sm" style={{ maxWidth: 300 }}>{msg[streak.state]}{!streak.today && streak.days ? ' Today isn’t logged yet.' : ''}</div>
      <div className="skrow">{days.map((d) => { const k = has.has(d) ? 'ok' : streak.skips.includes(d) ? 'skip' : d === C.today() ? 'tdy' : 'miss'; return <div key={d} className="skd"><i className={'sk-' + k}>{k === 'ok' ? '✓' : k === 'skip' ? '⛨' : ''}</i><span>{C.fmtDay(d).slice(0, 1)}</span></div>; })}</div>
      <div className="row wrap lbl xs" style={{ gap: 10, justifyContent: 'center' }}><span><i className="skl sk-ok" />logged</span><span><i className="skl sk-skip" />skip (forgiven)</span><span><i className="skl sk-miss" />missed</span></div>
    </div></Sheet>;
}
/** Kept for screens that still use the classic hero. */
export const Hero = CalorieCard;

/** Macro cards that fill from the bottom as you eat, each with a small glossy food. */
export function MacroTiles({ tot, tg, onClick }: any) {
  const M = [['Protein', 'p', 'var(--pro)', 'drumstick'], ['Carbs', 'c', 'var(--carb)', 'wheat'], ['Fat', 'f', 'var(--fat)', 'oil'], ['Fiber', 'fib', 'var(--fib)', 'leaf']];
  return <div className="macros">{M.map(([l, k, col, art]) => { const v = tot[k] || 0, t = tg[k] || 1, left = t - v;
    return <button key={k} className="mc" style={{ '--c': col } as any} onClick={onClick} aria-label={l + ' ' + C.fmt0(v) + ' of ' + C.fmt0(t) + ' grams' + (tot.partial[k] ? ', partial' : '')}>
      <div className="mfill" style={{ height: Math.min(100, (v / t) * 100) + '%' }} />
      <Art name={art} cls="mart" />
      <div className="mtop">{l}</div>
      <div className="mval num">{C.fmt0(v)}<span>/{C.fmt0(t)}g</span></div>
      <div className="mleft" style={tot.partial[k] ? { color: 'var(--amber)' } : undefined}>{tot.partial[k] ? 'partial' : left > 0 ? C.fmt0(left) + 'g left' : left < -0.5 ? C.fmt0(-left) + 'g over' : 'done'}</div>
    </button>; })}</div>;
}

/* ---------------- tiles ---------------- */
type Size = 's' | 'w' | 'l';
type TileDef = { k: string; title: string; cat: string; bg: string; art: string; src: string; nav: string; navp?: any };
export const TILES: TileDef[] = [
  { k: 'steps', title: 'Steps', cat: 'Activity', bg: 'linear-gradient(160deg,#6E9BF5,#4C7CE8)', art: 'steps', src: 'Watch · Shortcut', nav: 'activity' },
  { k: 'sleep', title: 'Sleep', cat: 'Sleep', bg: 'linear-gradient(160deg,#4338CA,#2E2A86)', art: 'moon', src: 'Watch · Shortcut', nav: 'sleep' },
  { k: 'water', title: 'Water', cat: 'Nutrition', bg: 'linear-gradient(160deg,#2CC4D8,#0EA5B7)', art: 'water', src: 'Logged here', nav: 'water' },
  { k: 'weight', title: 'Weight', cat: 'Body', bg: 'linear-gradient(160deg,#3CCB94,#1FA97A)', art: 'weight', src: 'Weigh-ins', nav: 'weight' },
  { k: 'week', title: 'Calories, last 7 days', cat: 'Nutrition', bg: 'linear-gradient(120deg,#F9A25B,#F26B3A)', art: 'flame', src: 'From your diary', nav: 'analytics' },
  { k: 'waist', title: 'Waist', cat: 'Body', bg: 'linear-gradient(160deg,#F48FB1,#E0679A)', art: 'tape', src: 'Measurements', nav: 'body' },
  { k: 'body_fat', title: 'Body fat', cat: 'Body', bg: 'linear-gradient(160deg,#A78BFA,#7C5CF0)', art: 'pie', src: 'Smart scale', nav: 'body' },
  { k: 'body_water', title: 'Body water', cat: 'Body', bg: 'linear-gradient(160deg,#38BDF8,#0284C7)', art: 'glass', src: 'Smart scale', nav: 'body' },
  { k: 'muscle', title: 'Muscle mass', cat: 'Body', bg: 'linear-gradient(160deg,#FB7185,#E11D48)', art: 'dumbbell', src: 'Smart scale', nav: 'body' },
  { k: 'visceral', title: 'Visceral fat', cat: 'Body', bg: 'linear-gradient(160deg,#F472B6,#BE185D)', art: 'dial', src: 'Smart scale', nav: 'body' },
  { k: 'stress', title: 'Stress', cat: 'Sleep', bg: 'linear-gradient(160deg,#2DD4BF,#0F766E)', art: 'stones', src: 'Watch heart rate', nav: 'stress' },
  { k: 'exercise', title: 'Exercise minutes', cat: 'Activity', bg: 'linear-gradient(160deg,#A3E635,#4D7C0F)', art: 'stopwatch', src: 'Watch · Shortcut', nav: 'activity' },
  { k: 'active', title: 'Active energy', cat: 'Activity', bg: 'linear-gradient(160deg,#FDBA74,#EA580C)', art: 'bolt', src: 'Watch · Shortcut', nav: 'activity' },
  { k: 'distance', title: 'Distance', cat: 'Activity', bg: 'linear-gradient(160deg,#5EEAD4,#0D9488)', art: 'pin', src: 'Watch · Shortcut', nav: 'activity' },
  { k: 'bmi', title: 'BMI', cat: 'Body', bg: 'linear-gradient(160deg,#C084FC,#7E22CE)', art: 'person', src: 'From weight & height', nav: 'weight' },
  { k: 'streak', title: 'Logging streak', cat: 'Nutrition', bg: 'linear-gradient(160deg,#FACC15,#CA8A04)', art: 'calcheck', src: 'From your diary', nav: 'diary' },
];
const tdef = (k: string) => TILES.find((t) => t.k === k)!;
export const DEFAULT_LAYOUT: { k: string; s: Size }[] = [{ k: 'cal', s: 'w' }, { k: 'macros', s: 'w' }, { k: 'steps', s: 's' }, { k: 'sleep', s: 's' }, { k: 'water', s: 's' }, { k: 'weight', s: 's' }, { k: 'week', s: 'w' }, { k: 'waist', s: 's' }, { k: 'body_fat', s: 's' }];
/** Reads the saved layout; older saves ({order, hidden}) are converted. */
export function readLayout(dashRaw: any): { k: string; s: Size }[] {
  const dash = parseJSON(dashRaw, {});
  const ok = (k: string) => k === 'cal' || k === 'macros' || TILES.some((t) => t.k === k);
  if (dash && dash.v === 2 && Array.isArray(dash.items)) {
    const items = dash.items.filter((x: any) => x && ok(x.k) && ['s', 'w', 'l'].includes(x.s));
    const seen: any = {}; const out = items.filter((x: any) => (seen[x.k] ? false : (seen[x.k] = 1)));
    ['macros', 'cal'].forEach((k) => { if (!seen[k]) out.unshift({ k, s: 'w' }); });
    return out;
  }
  if (dash && Array.isArray(dash.order)) {
    const hidden = dash.hidden || { waist: true };
    const out: any[] = [{ k: 'cal', s: 'w' }, { k: 'macros', s: 'w' }];
    dash.order.forEach((k: string) => { if (!hidden[k] && TILES.some((t) => t.k === k)) out.push({ k, s: k === 'week' ? 'w' : 's' }); });
    if (!out.some((x) => x.k === 'body_fat')) out.push({ k: 'body_fat', s: 's' });
    return out;
  }
  return DEFAULT_LAYOUT.map((x) => ({ ...x }));
}

function Spark({ pts, color = '#fff' }: { pts: number[]; color?: string }) {
  if (pts.length < 2) return null;
  const min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1, W = 140, H = 26;
  const xy = pts.map((v, i) => [(i / (pts.length - 1)) * W, 3 + (1 - (v - min) / span) * (H - 6)]);
  return <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: '100%', height: 26, marginTop: 6, display: 'block' }} aria-hidden="true"><path d={'M' + xy.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L')} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>;
}

/** Everything the tiles need, computed once. Values are only ever real readings; missing data shows "—". */
function useTileData() {
  const app = useApp(), u = app.units, pid = app.profileId, p = app.profile;
  const diary = useRows('diary', pid), targets = useRows('targets', pid), water = useRows('water', pid), weights = useRows('weights', pid), measures = useRows('measures', pid), steps = useRows('activity_daily', pid), sleep = useRows('sleep_daily', pid), stress = useRows('stress_daily', pid);
  if (!diary || !targets) return null;
  const tg = targetsOn(targets, app.date);
  const d7 = C.dateRange(C.addDays(app.date, -6), app.date);
  const actOn = (d: string) => (steps || []).filter((s) => s.date === d).sort((a, b) => String(b.synced_at).localeCompare(String(a.synced_at)))[0];
  const num = (v: any) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
  const act7 = (f: string) => d7.map((d) => C.dailyValue(steps, d, f));
  const sl = C.pickDaily(sleep, app.date, 'asleep_min');
  const sl7 = d7.map((d) => C.dailyValue(sleep, d, 'asleep_min'));
  const wts = (weights || []).slice().sort((a, b) => a.date.localeCompare(b.date)).filter((w) => w.date <= app.date);
  const lastW = wts[wts.length - 1];
  const weekAgo = wts.filter((w) => w.date <= C.addDays(lastW ? lastW.date : app.date, -7)).pop();
  const site = (s: string) => (measures || []).filter((m) => m.site === s && m.date <= app.date).sort((a, b) => a.date.localeCompare(b.date));
  const waterOn = (d: string) => (water || []).filter((w) => w.date === d).reduce((a, w) => a + Number(w.ml), 0);
  const kcal7 = d7.map((d) => { const items = diary.filter((x) => x.date === d); return items.length ? C.sumNut(items).kcal : null; });
  const scores = scoreAll(sleep || [], (d: string) => targetsOn(targets, d).sleep_min), sc = scores[app.date] || null, sc7 = d7.map((d) => (scores[d] ? scores[d].score : null));
  const stOn = (d: string) => C.pickDaily(stress, d, 'score'), st = stOn(app.date), st7 = d7.map((d) => { const x = stOn(d); return x && x.score !== '' && x.score != null ? Number(x.score) : null; });
  const dset = new Set(diary.filter((x) => !x.deleted).map((x) => x.date)), stk = C.logStreak((d) => dset.has(d), app.date), streak = stk.days;
  return { steps, app, u, p, tg, diary, d7, actOn, act7, sl, sl7, sc, sc7, st, st7, wts, lastW, weekAgo, site, waterOn, kcal7, streak, stk, num, sleepRows: sleep, stressRows: stress };
}

/** Local clock time from an ISO timestamp (stored in UTC by the backend). */
const hhmm = (iso: any) => { const t = Date.parse(String(iso)); return isNaN(t) ? '' : new Date(t).toTimeString().slice(0, 5); };
const avgOf = (xs: (number | null)[]) => { const v = xs.filter((x) => x != null) as number[]; return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

/** One tile's content. size: s = small, w = wide (adds a 7-day chart), l = large (taller chart + details). */
function tileBody(k: string, D: any, size: Size) {
  const { app, u, tg, d7, act7, sl, sl7, sc, sc7, st, st7, wts, lastW, weekAgo, site, waterOn, kcal7, streak } = D;
  const dayL = d7.map((d: string) => ({ l: C.fmtDay(d).slice(0, 2), title: C.fmtDay(d) + ' ' + C.fmtDate(d) }));
  const bars = (vals: (number | null)[], target = 0, fmt = (v: number) => C.fmt0(v), unit = '') => <div className="tchart" onClick={(e: any) => e.stopPropagation()}><Bars data={vals.map((v, i) => ({ v: v || 0, ...dayL[i] }))} target={target} height={size === 'l' ? 110 : 56} color="rgba(255,255,255,.85)" tipColor="#fff" dimBelow={false} fmt={fmt} unit={unit} /></div>;
  const details = (vals: (number | null)[], f: (v: number) => string) => { const v = vals.filter((x) => x != null) as number[]; return size === 'l' && v.length ? <div className="tdet"><div><b>{f(v.reduce((a, b) => a + b, 0) / v.length)}</b><span>7-day avg</span></div><div><b>{f(Math.min(...v))}</b><span>lowest</span></div><div><b>{f(Math.max(...v))}</b><span>highest</span></div></div> : null; };
  const val = (v: any, unit = '') => v == null ? <div className="tv dim">—</div> : <div className="tv num">{v}{unit ? <span>{unit}</span> : null}</div>;
  const wide = size !== 's';
  const measureTile = (s: string, f: (v: number) => string, unit: string, lowGood = true) => { const list = site(s), last = list[list.length - 1], first = list[0];
    const series = d7.map((d: string) => { const x = list.filter((m: any) => m.date <= d).pop(); return x ? Number(x.value) : null; });
    return <div className="tin">{val(last ? f(Number(last.value)) : null, unit)}{wide && list.length > 1 ? <Spark pts={list.slice(-10).map((m: any) => Number(m.value))} /> : null}{details(series, (v) => f(v) + (unit === '%' ? '%' : ''))}
      <div className="tsub">{last ? (list.length > 1 ? ((Number(last.value) - Number(first.value) > 0 ? '+' : '−') + f(Math.abs(Number(last.value) - Number(first.value))) + ' ' + unit + ' since ' + C.fmtDate(first.date)) : 'Logged ' + C.fmtDate(last.date)) : 'Tap to add a measurement'}</div></div>; };
  switch (k) {
    case 'steps': { const v = act7('steps'), today = v[6], a = avgOf(v); return <div className="tin">{val(today != null ? C.fmt0(today) : null, '/ ' + C.fmt0(tg.steps / 1000) + 'k')}
      {wide ? bars(v, tg.steps, C.fmt0, 'steps') : v.some((x: any) => x != null) ? <div className="tspark" aria-hidden="true">{v.map((x: any, i: number) => <i key={i} style={{ height: Math.max(10, ((x || 0) / Math.max(tg.steps, ...v.map((y: any) => y || 0))) * 100) + '%', opacity: i === 6 ? 1 : 0.55 }} />)}</div> : null}
      {details(v, C.fmt0)}<div className="tsub">{a != null ? '7-day avg ' + C.fmt0(a) : 'No watch data yet'}</div></div>; }
    case 'sleep': return <div className="tin">{val(sl ? C.fmtHm(sl.asleep_min) : null)}
      {sc ? <div className="tscore"><i style={{ background: sc.color }} /><b className="num">{sc.score}</b>{sc.band}{size === 'l' && avgOf(sc7) != null ? <span> · 7-day {Math.round(avgOf(sc7)!)}</span> : null}</div> : null}
      {wide ? bars(sl7.map((x: any) => (x == null ? null : x / 60)), tg.sleep_min / 60, (v) => C.fmtHm(v * 60)) : sl && (sl.deep_min || sl.rem_min || sl.light_min) ? <div className="tstage" aria-hidden="true"><i style={{ flex: Number(sl.light_min) || 0, background: '#A5B4FC' }} /><i style={{ flex: Number(sl.deep_min) || 0, background: '#818CF8' }} /><i style={{ flex: Number(sl.rem_min) || 0, background: '#C7D2FE' }} /><i style={{ flex: Number(sl.awake_min) || 0, background: '#6366F1' }} /></div> : null}
      {details(sl7, (v) => C.fmtHm(v))}<div className="tsub">{sl ? (sl.bed_at && hhmm(sl.bed_at) ? 'Bed ' + hhmm(sl.bed_at) + (sl.wake_at && hhmm(sl.wake_at) ? ' · up ' + hhmm(sl.wake_at) : '') : 'of ' + C.fmtHm(tg.sleep_min) + ' target') : 'No watch data yet'}</div></div>;
    case 'water': { const w = waterOn(app.date), cups = 8, per = tg.water_ml / cups, v7 = d7.map((d: string) => { const x = waterOn(d); return x ? C.toVol(x, u) : null; });
      return <div className="tin">{val(u.vol === 'ml' ? C.fmt1(w / 1000) : C.fmt0(C.toVol(w, u)), '/ ' + (u.vol === 'ml' ? C.fmt1(tg.water_ml / 1000) + ' L' : C.fmt0(C.toVol(tg.water_ml, u)) + ' ' + u.vol))}
        {wide ? bars(v7, C.toVol(tg.water_ml, u), C.fmt0, u.vol) : <div className="tcups" aria-hidden="true">{Array.from({ length: cups }, (_, i) => { const f = (w - i * per) / per; return <i key={i} className={f >= 1 ? 'f' : f >= 0.5 ? 'h' : ''} />; })}</div>}
        {details(v7, C.fmt0)}<div className="tsub">Tap + for {C.fmt0(C.toVol(250, u))} {u.vol}</div></div>; }
    case 'weight': return <div className="tin">{val(lastW ? C.fmt1(C.toW(lastW.kg, u)) : null, u.w)}{wts.length > 1 ? <Spark pts={wts.slice(size === 's' ? -8 : -20).map((w: any) => C.toW(Number(w.kg), u))} /> : null}
      {details(d7.map((d: string) => { const x = wts.filter((w: any) => w.date <= d).pop(); return x ? C.toW(Number(x.kg), u) : null; }), C.fmt1)}
      <div className="tsub">{lastW ? (weekAgo ? (lastW.kg <= weekAgo.kg ? '▼ ' : '▲ ') + C.fmt1(Math.abs(C.toW(lastW.kg - weekAgo.kg, u))) + ' ' + u.w + ' this week' : 'Logged ' + C.fmtDate(lastW.date)) : 'Tap to log a weigh-in'}</div></div>;
    case 'week': { const a = avgOf(kcal7); return <div className="tin">{val(a != null ? C.fmtE(a, u) : null, 'avg ' + u.en)}{bars(kcal7.map((x: any) => (x == null ? null : C.toEnergy(x, u))), C.toEnergy(tg.kcal, u), C.fmt0, u.en)}{details(kcal7.map((x: any) => (x == null ? null : C.toEnergy(x, u))), C.fmt0)}<div className="tsub">Dashed line: budget {C.fmtE(tg.kcal, u)}</div></div>; }
    case 'waist': return measureTile('waist', (v) => C.fmt1(C.toLen(v, u)), u.len);
    case 'body_fat': return measureTile('body_fat', C.fmt1, '%');
    case 'body_water': return measureTile('body_water', C.fmt1, '%', false);
    case 'muscle': return measureTile('muscle', (v) => C.fmt1(C.toW(v, u)), u.w, false);
    case 'visceral': return measureTile('visceral', C.fmt0, 'level');
    case 'stress': { const b = st && st.score != null && st.score !== '' ? stressBand(Number(st.score)) : null, blocks = String((st && st.blocks) || '');
      return <div className="tin">{val(b ? String(st.score) : null, b ? b[1] : '')}
        {wide ? bars(st7, 0, C.fmt0, '') : blocks ? <div className="tstrip" aria-hidden="true">{Array.from({ length: 16 }, (_, hh) => { const q = blocks.slice((hh + 6) * 4, (hh + 7) * 4).split(''), lv = q.filter((c) => /[0-3]/.test(c)).map(Number); const k = lv.length ? String(Math.round(lv.reduce((a, v) => a + v, 0) / lv.length)) : q.includes('a') ? 'a' : q.includes('z') ? 'z' : '-'; return <i key={hh} className={'k' + k} />; })}</div> : null}
        {details(st7, C.fmt0)}<div className="tsub">{st ? (st.rhr ? 'Resting HR ' + st.rhr + (st.base_rhr ? ' · usual ' + st.base_rhr : '') : 'From your heart rate') : 'Needs watch heart rate'}</div></div>; }
    case 'exercise': { const v = act7('exercise_min'); return <div className="tin">{val(v[6] != null ? C.fmt0(v[6]) : null, 'min')}{wide ? bars(v, 0, C.fmt0, 'min') : null}{details(v, C.fmt0)}<div className="tsub">{avgOf(v) != null ? '7-day avg ' + C.fmt0(avgOf(v)!) + ' min' : 'No watch data yet'}</div></div>; }
    case 'active': { const v = act7('active_kcal').map((x: any) => (x == null ? null : C.toEnergy(x, u))); return <div className="tin">{val(v[6] != null ? C.fmt0(v[6]) : null, u.en)}{wide ? bars(v, 0, C.fmt0, u.en) : null}{details(v, C.fmt0)}<div className="tsub">{avgOf(v) != null ? '7-day avg ' + C.fmt0(avgOf(v)!) + ' ' + u.en : 'No watch data yet'}</div></div>; }
    case 'distance': { const mi = u.len === 'in', v = act7('distance_m').map((x: any) => (x == null ? null : x / (mi ? 1609.34 : 1000))), un = mi ? 'mi' : 'km'; return <div className="tin">{val(v[6] != null ? C.fmt1(v[6]) : null, un)}{wide ? bars(v, 0, C.fmt1, un) : null}{details(v, C.fmt1)}<div className="tsub">{avgOf(v) != null ? '7-day avg ' + C.fmt1(avgOf(v)!) + ' ' + un : 'No watch data yet'}</div></div>; }
    case 'bmi': { const hcm = Number(D.p.height_cm); const bmi = lastW && hcm > 0 ? Number(lastW.kg) / Math.pow(hcm / 100, 2) : null; return <div className="tin">{val(bmi != null ? C.fmt1(bmi) : null)}<div className="tsub">{bmi == null ? (hcm > 0 ? 'Needs a weigh-in' : 'Add your height in Me') : bmi < 18.5 ? 'Below the healthy range' : bmi < 25 ? 'In the healthy range' : bmi < 30 ? 'Above the healthy range' : 'Well above the healthy range'}</div></div>; }
    case 'streak': return <div className="tin">{val(streak ? String(streak) : '0', streak === 1 ? 'day' : 'days')}<div className="tsub">{streak ? 'Logged every day in a row' : 'Log food to start a streak'}</div></div>;
  }
  return null;
}

function Tile({ k, size, D, edit, drag = false, sel, onSel, onRemove, onSize, onGrip }: any) {
  const t = tdef(k), app = D.app, u = D.u;
  const open = () => { if (edit) { onSel(); return; } app.nav(t.nav, t.navp || {}); };
  return <div data-k={k} className={'tile sz-' + size + (edit ? ' editing' : '') + (sel ? ' sel' : '') + (drag ? ' dragsrc' : '')} style={{ background: t.bg }} role="button" tabIndex={0} aria-label={t.title + (edit ? ', tap to resize' : '')} onClick={open} onKeyDown={(e: any) => { if (e.key === 'Enter' && e.target === e.currentTarget) open(); }}>
    <Art name={t.art} cls="tart" />
    <div className="tt">{t.title}</div>
    {tileBody(k, D, size)}
    {k === 'water' && !edit ? <button className="tplus" aria-label={'Add ' + C.fmt0(C.toVol(250, u)) + ' ' + u.vol + ' of water'} onClick={(e: any) => { e.stopPropagation(); app.save('water', { date: app.date, time: new Date().toTimeString().slice(0, 5), ml: 250 }); app.toast('Water logged'); }}><Icon d={I.plus} size={18} /></button> : null}
    {edit ? <button className="thide" aria-label={'Remove ' + t.title} onClick={(e: any) => { e.stopPropagation(); onRemove(); }}><Icon d={I.minus} size={15} /></button> : null}
    {edit ? <span className="tszb">{size === 's' ? '1×1' : size === 'w' ? '2×1' : '2×2'}</span> : null}
    {edit ? <span className="tgrip" aria-label={'Drag to move ' + t.title} onPointerDown={(e: any) => onGrip(e, k)} onClick={(e: any) => e.stopPropagation()}><Icon d={I.grip} size={20} /></span> : null}
    {edit && sel ? <div className="szpick" onClick={(e: any) => e.stopPropagation()}><span>Size</span>{([['s', 'Small'], ['w', 'Wide'], ['l', 'Large']] as [Size, string][]).map(([s, l]) => <button key={s} className={size === s ? 'on' : ''} aria-pressed={size === s} onClick={() => onSize(s)}>{l}</button>)}</div> : null}
  </div>;
}

/** Gallery of tiles to add, each with its own illustration and a sample of what it shows. */
function AddTiles({ open, onClose, items, onAdd, onRemove }: any) {
  const [q, setQ] = useState(''); const [cat, setCat] = useState('All'); const [size, setSize] = useState<Size>('s');
  const list = TILES.filter((t) => (cat === 'All' || t.cat === cat) && (!q || t.title.toLowerCase().includes(q.toLowerCase())));
  return <Sheet open={open} onClose={onClose} title="">
    <div className="row between" style={{ marginTop: -6 }}><div className="h2" style={{ fontSize: 20 }}>Add tiles</div><button className="donebtn" onClick={onClose}>Done</button></div>
    <label className="srch"><Icon d={I.search} size={17} /><input value={q} placeholder="Search tiles" aria-label="Search tiles" onChange={(e: any) => setQ(e.target.value)} /></label>
    <div className="chipsrow">{['All', 'Activity', 'Body', 'Nutrition', 'Sleep'].map((c) => <button key={c} className={cat === c ? 'on' : ''} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}</div>
    <div className="ggrid">{list.map((t) => { const on = items.some((x: any) => x.k === t.k); return <button key={t.k} className="gtile" style={{ background: t.bg }} aria-pressed={on} aria-label={(on ? 'Remove ' : 'Add ') + t.title} onClick={() => (on ? onRemove(t.k) : onAdd(t.k, size))}>
      <Art name={t.art} cls="gart" /><span className="gtt">{t.title}</span><span className="gsrc">{t.src}</span><span className={'gadd' + (on ? ' on' : '')}><Icon d={on ? I.check : I.plus} size={16} /></span></button>; })}</div>
    <div className="gnote"><Icon d={I.info} size={14} />Tiles only show real readings. If nothing sends that data yet, the tile shows “—” instead of guessing.</div>
    <div className="h2" style={{ fontSize: 15, margin: '14px 0 8px' }}>Size when added</div>
    <div className="sizes">{([['s', 'Small', '1 × 1'], ['w', 'Wide', '2 × 1 · adds a chart'], ['l', 'Large', '2 × 2 · chart + details']] as [Size, string, string][]).map(([s, l, d]) => <button key={s} className={'szo' + (size === s ? ' on' : '')} aria-pressed={size === s} onClick={() => setSize(s)}><i className={'szi-' + s} /><b>{l}</b><span>{d}</span></button>)}</div>
  </Sheet>;
}

/** v0.11: a tile that has never had any data (folded into "Not set up yet"; water, weight, streak and the 7-day chart always stay). */
function neverHadData(k: string, D: any) {
  const any = (rows: any[] | null, f: string) => (rows || []).some((r: any) => !r.deleted && r[f] != null && r[f] !== '' && !isNaN(Number(r[f])));
  switch (k) {
    case 'steps': return !any(D.steps, 'steps'); case 'exercise': return !any(D.steps, 'exercise_min'); case 'active': return !any(D.steps, 'active_kcal'); case 'distance': return !any(D.steps, 'distance_m');
    case 'sleep': return !any(D.sleepRows, 'asleep_min'); case 'stress': return !any(D.stressRows, 'score');
    case 'waist': case 'body_fat': case 'body_water': case 'muscle': case 'visceral': return !D.site(k).length;
    default: return false;
  }
}
const L = (xs: [string, Size][]) => xs.map(([k, s]) => ({ k, s }));
export const PRESETS: [string, string, { k: string; s: Size }[]][] = [
  ['food', 'Food focus', L([['cal', 'w'], ['macros', 'w'], ['water', 's'], ['streak', 's'], ['week', 'w'], ['weight', 's'], ['waist', 's']])],
  ['fit', 'Fitness', L([['cal', 'w'], ['macros', 'w'], ['steps', 's'], ['active', 's'], ['exercise', 's'], ['distance', 's'], ['sleep', 's'], ['stress', 's'], ['weight', 'w']])],
  ['all', 'Everything', L([['cal', 'w'], ['macros', 'w']]).concat(TILES.map((t) => ({ k: t.k, s: (t.k === 'week' ? 'w' : 's') as Size })))],
];

export function Home() {
  const app = useApp(), u = app.units;
  const D = useTileData(); const planRows = useRows('meal_plan', app.profileId);
  const [edit, setEdit] = useState(false); const [sel, setSel] = useState(''); const [gallery, setGallery] = useState(false);
  const saved = readLayout(app.profile.dash);
  const [items, setItems] = useState(saved);
  const savedKey = JSON.stringify(saved);
  const drag = useRef<any>(null), flip = useRef<Record<string, DOMRect> | null>(null);
  const [dragK, setDragK] = useState('');
  useEffect(() => { if (!drag.current) setItems(readLayout(app.profile.dash)); }, [savedKey]);
  const save = (next: any[]) => { setItems(next); app.patchProfile({ dash: JSON.stringify({ v: 2, items: next }) }); };
  // v0.11 drag: the tile follows your finger (a floating copy), its old place shows a dashed slot, and the other
  // tiles slide to their new places (FLIP: measure before the swap, animate from the old spot after it).
  const rects = () => { const m: Record<string, DOMRect> = {}; document.querySelectorAll('.today [data-k]').forEach((el: any) => { m[el.getAttribute('data-k')] = el.getBoundingClientRect(); }); return m; };
  useLayoutEffect(() => {
    const before = flip.current; flip.current = null; if (!before) return;
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelectorAll('.today [data-k]').forEach((el: any) => { const k = el.getAttribute('data-k'), a = before[k]; if (!a || reduce) return; const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top; if (!dx && !dy) return;
      el.style.transition = 'none'; el.style.transform = `translate(${dx}px,${dy}px)`; el.getBoundingClientRect();
      el.style.transition = 'transform .28s cubic-bezier(.2,.9,.3,1)'; el.style.transform = ''; const done = () => { el.style.transition = ''; el.removeEventListener('transitionend', done); }; el.addEventListener('transitionend', done); });
  }, [items]);
  useEffect(() => {
    const move = (e: any) => { const d = drag.current; if (!d) return; e.preventDefault && e.preventDefault();
      d.ghost.style.transform = `translate3d(${e.clientX - d.dx}px,${e.clientY - d.dy}px,0) scale(1.04) rotate(-1.2deg)`;
      const main: any = document.querySelector('.main'); if (main) { if (e.clientY < 110) main.scrollTop -= 14; else if (e.clientY > innerHeight - 120) main.scrollTop += 14; }
      const el: any = document.elementFromPoint(e.clientX, e.clientY); const over = el && el.closest ? el.closest('.today [data-k]') : null; if (!over) return; const ok = over.getAttribute('data-k'); if (ok === d.k) return;
      if (Date.now() - d.at < 160 && ok === d.lastOver) return;   // the tile that just slid away is still under the finger: don't swap back
      d.lastOver = ok; d.at = Date.now();
      setItems((cur: any[]) => { const from = cur.findIndex((x) => x.k === d.k), to = cur.findIndex((x) => x.k === ok); if (from < 0 || to < 0) return cur; flip.current = rects(); const n = cur.slice(); const [m] = n.splice(from, 1); n.splice(to, 0, m); d.items = n; return n; }); };
    const up = () => { const d = drag.current; if (!d) return; drag.current = null; document.body.classList.remove('dragging');
      const src: any = document.querySelector('.today [data-k="' + d.k + '"]'), g = d.ghost;
      if (src) { const r = src.getBoundingClientRect(); g.style.transition = 'transform .2s cubic-bezier(.2,.9,.3,1), box-shadow .2s'; g.style.transform = `translate3d(${r.left}px,${r.top}px,0)`; g.style.boxShadow = 'none'; }
      setTimeout(() => { g.remove(); setDragK(''); }, src ? 200 : 0);
      if (d.items) app.patchProfile({ dash: JSON.stringify({ v: 2, items: d.items }) }); };
    window.addEventListener('pointermove', move, { passive: false } as any); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, []);
  const onGrip = (e: any, k: string) => { e.preventDefault(); e.stopPropagation();
    const el: any = document.querySelector('.today [data-k="' + k + '"]'); if (!el) return; const r = el.getBoundingClientRect();
    const ghost = el.cloneNode(true) as HTMLElement; ghost.classList.add('dragghost'); ghost.removeAttribute('data-k');
    Object.assign(ghost.style, { animation: 'none', position: 'fixed', left: '0', top: '0', width: r.width + 'px', height: r.height + 'px', margin: '0', zIndex: '90', pointerEvents: 'none', transform: `translate3d(${r.left}px,${r.top}px,0)` });
    document.body.appendChild(ghost); requestAnimationFrame(() => { ghost.style.transform = `translate3d(${r.left}px,${r.top}px,0) scale(1.04) rotate(-1.2deg)`; });
    drag.current = { k, items: null, ghost, dx: e.clientX - r.left, dy: e.clientY - r.top, at: 0, lastOver: '' }; setSel(''); setDragK(k); document.body.classList.add('dragging'); };
  if (!D) return null;
  const { tg } = D;
  const diary = D.diary;
  const day = diary.filter((d: any) => d.date === app.date), tot = C.sumNut(day);
  const burned = C.dailyValue(D.steps, app.date, 'active_kcal');
  const meals = MEALS.filter((m) => m !== 'Other' || day.some((d: any) => d.meal === 'Other'));
  const setSize = (k: string, s: Size) => save(items.map((x) => (x.k === k ? { ...x, s } : x)));
  const remove = (k: string) => { setSel(''); save(items.filter((x) => x.k !== k)); };
  const add = (k: string, s: Size) => { if (!items.some((x) => x.k === k)) save(items.concat([{ k, s }])); app.toast(tdef(k).title + ' added'); };
  const fixed = (k: string) => k === 'cal' ? <CalorieCard tot={tot} tg={tg} burned={burned} streak={D.stk} plan={planDay(planRows, diary, app.date)} diary={diary} date={app.date} onClick={() => !edit && app.nav('diary')} /> : <MacroTiles tot={tot} tg={tg} onClick={() => !edit && app.nav('diary')} />;
  const groups: any[] = []; // full-width cards and runs of tiles, in saved order
  const empty = edit ? [] : items.filter((x) => x.k !== 'cal' && x.k !== 'macros' && neverHadData(x.k, D)).map((x) => tdef(x.k));
  items.filter((x) => !empty.some((t) => t.k === x.k)).forEach((x) => { if (x.k === 'cal' || x.k === 'macros') groups.push({ fixed: x.k }); else { const last = groups[groups.length - 1]; if (last && last.tiles) last.tiles.push(x); else groups.push({ tiles: [x] }); } });
  const available = TILES.filter((t) => !items.some((x) => x.k === t.k)).length;

  return <div className={'col gap12 today' + (edit ? ' editmode' : '')}>
    {!edit ? <BadgeBanner /> : null}
    {edit ? <div className="edhead"><div className="f1"><div className="lbl sm">Today</div><div className="h2" style={{ fontSize: 21 }}>Edit layout</div></div><button className="donebtn" onClick={() => { setEdit(false); setSel(''); }}>Done</button></div> : <DateBar />}
    {edit ? <div className="edtip"><Icon d={I.grip} size={16} />Drag ⠿ to move · tap a tile to resize · <Icon d={I.minus} size={13} /> removes it</div> : null}
    {tg.isDefault && !edit ? <button className="quick" onClick={() => app.nav('targets')}><span className="qi" style={{ background: 'var(--accSoft)', color: 'var(--acc)' }}><Icon d={I.target} size={18} /></span><span className="f1"><b>Using default targets</b><span>Set yours from your details and goal weight</span></span><Icon d={I.right} size={18} /></button> : null}
    {groups.map((g, gi) => g.fixed ? (edit ? <div key={g.fixed} data-k={g.fixed} className={'fixedbar' + (dragK === g.fixed ? ' dragsrc' : '')}><div className="f1"><div className="b">{g.fixed === 'cal' ? 'Calories' : 'Macros'}</div><div className="lbl sm">{g.fixed === 'cal' ? 'Curved gauge · always shown' : 'Protein · Carbs · Fat · Fiber'}</div></div><span className="tgrip dark" aria-label={'Drag to move ' + (g.fixed === 'cal' ? 'Calories' : 'Macros')} onPointerDown={(e: any) => onGrip(e, g.fixed)}><Icon d={I.grip} size={20} /></span></div> : <div key={g.fixed} data-k={g.fixed} className="col gap12">{fixed(g.fixed)}{g.fixed === 'cal' ? <NextUp diary={diary} tg={tg} tot={tot} /> : <FiberNudge tg={tg} tot={tot} />}</div>)
      : <div key={'g' + gi} className="tgrid">{g.tiles.map((x: any) => <Tile key={x.k} k={x.k} size={x.s} D={D} edit={edit} drag={dragK === x.k} sel={sel === x.k} onSel={() => setSel(sel === x.k ? '' : x.k)} onRemove={() => remove(x.k)} onSize={(s: Size) => setSize(x.k, s)} onGrip={onGrip} />)}
        {edit && gi === groups.length - 1 ? <button className="tile addt" onClick={() => setGallery(true)}><Icon d={I.plus} size={26} /><b>Add tiles</b><span>{available} more available</span></button> : null}</div>)}
    {edit && !(groups.length && groups[groups.length - 1].tiles) ? <div className="tgrid"><button className="tile addt" onClick={() => setGallery(true)}><Icon d={I.plus} size={26} /><b>Add tiles</b><span>{available} more available</span></button></div> : null}
    {edit ? <div className="col" style={{ alignItems: 'center', gap: 8 }}><div className="lbl sm">Start from a preset</div><div className="chipsrow" style={{ justifyContent: 'center' }}>{PRESETS.map(([k, l, list]) => <button key={k} onClick={() => { save(list.map((x) => ({ ...x }))); app.toast(l + ' layout'); }}>{l}</button>)}</div>
      <button className="chip" onClick={() => { save(DEFAULT_LAYOUT.map((x) => ({ ...x }))); app.toast('Layout reset'); }}>Reset to default</button></div> : <>
      <NotSetUp items={empty} />
      <WorthKnowing />
      <div className="mealsc"><div className="row between"><span className="h2" style={{ fontSize: 17 }}>Meals</span><button className="link" onClick={() => app.nav('diary')}>Open diary</button></div>
        <div className={meals.length > 4 ? 'grid5' : 'meals'} style={{ gap: 6, marginTop: 10 }}>{meals.map((m) => { const its = day.filter((d: any) => d.meal === m), k = C.sumNut(its).kcal;
          return <button key={m} className={'ml' + (its.length ? '' : ' empty')} aria-label={m + (its.length ? ', ' + C.fmtE(k, u) + ' ' + u.en : ', nothing logged. Add food')} onClick={() => (its.length ? app.nav('diary') : app.openLog(m))}>
            <span className="mli" style={{ color: MEAL_COL[m], background: MEAL_COL[m] + '1F' }}><Icon d={MEAL_IC[m]} size={18} /></span>
            <span className="mlk num">{its.length ? C.fmtE(k, u) : <Icon d={I.plus} size={16} />}</span><span className="mln">{m}</span></button>; })}</div></div>
      <button className="editbtn" onClick={() => setEdit(true)}><Icon d={I.grip} size={16} />Edit layout</button></>}
    {!edit ? <RecapAuto /> : null}
    <AddTiles open={gallery} onClose={() => setGallery(false)} items={items} onAdd={add} onRemove={remove} />
  </div>;
}
