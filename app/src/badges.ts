/* v0.11 Badges: 50 badges, 145 levels. Worked out on the phone from data Chichay already keeps; pure functions here.
   Earned levels are saved in the Sheet tab `badges` (one row per badge level, never deleted), so a badge is never taken away.
   Kind by design: nothing rewards eating very little or losing weight fast. Calorie badges reward staying *close* to budget. */
import * as C from './calc.js';
import { dayMood, happyDay } from './mood.js';

export type Tier = 'bronze' | 'silver' | 'gold' | 'legend';
export const TIERS: Tier[] = ['bronze', 'silver', 'gold', 'legend'];
export const TIER_NAMES: Record<Tier, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', legend: 'Legend' };
export type Kind = 'count' | 'yearly' | 'secret';
export interface BadgeDef { key: string; name: string; cat: string; icon: string; c: [string, string]; rule: string; kind: Kind; steps: number[]; labels: string[]; hint?: string; unit?: string }

const O: [string, string] = ['#FDBA74', '#EA580C'], V: [string, string] = ['#C4B5FD', '#6D28D9'], Y: [string, string] = ['#FDE68A', '#F59E0B'], P: [string, string] = ['#F0ABFC', '#A21CAF'], G: [string, string] = ['#6EE7B7', '#047857'], IN: [string, string] = ['#A5B4FC', '#4338CA'];
const R: [string, string] = ['#FDA4AF', '#E11D48'], S: [string, string] = ['#7DD3FC', '#0284C7'], T: [string, string] = ['#5EEAD4', '#0E7490'], B: [string, string] = ['#93C5FD', '#2563EB'], N: [string, string] = ['#A5B4FC', '#3730A3'], K: [string, string] = ['#CBD5E1', '#334155'], H: [string, string] = ['#F9A8D4', '#DB2777'], L: [string, string] = ['#99F6E4', '#0F766E'];
const d = (key: string, name: string, cat: string, icon: string, c: [string, string], rule: string, steps: number[], labels: string[], unit = '', kind: Kind = 'count', hint = ''): BadgeDef => ({ key, name, cat, icon, c, rule, kind, steps, labels, unit, hint: hint || undefined });

export const CATS = ['Streaks & logging', 'Eating well', 'Move', 'Sleep & calm', 'Body', 'Together', 'Special days', 'Secret'];
export const BADGES: BadgeDef[] = [
  d('streak', 'Streak Keeper', CATS[0], 'flame', O, 'Days in a row with food logged (the one skip per 7 days still counts)', [7, 30, 100, 365], ['7 days', '30 days', '100 days', '365 days'], 'days'),
  d('kainna', 'Kain Na!', CATS[0], 'bowl', V, 'Breakfast, lunch and dinner all logged in one day', [1, 10, 50], ['1 day', '10 days', '50 days'], 'days'),
  d('silog', 'Silog Starter', CATS[0], 'sun', Y, 'Your first food logged', [1], ['First log'], 'foods'),
  d('agahan', 'Agahan Champ', CATS[0], 'sun', O, 'Breakfast logged before 9 am', [7, 30, 100], ['7 days', '30 days', '100 days'], 'days'),
  d('perfectweek', 'Perfect Week', CATS[0], 'cal', T, 'Every day of a Monday–Sunday week logged, with all three main meals', [1, 4, 12, 52], ['1 week', '4 weeks', '12 weeks', '52 weeks'], 'weeks'),
  d('balikloob', 'Balik-Loob', CATS[0], 'loop', B, 'Back to logging after a break of 3 days or more. Coming back counts!', [1, 3, 10], ['1 time', '3 times', '10 times'], 'times'),
  d('lutong', 'Lutong Bahay', CATS[0], 'book', V, 'Home recipes saved in the library', [1, 5, 20], ['1', '5', '20'], 'recipes'),
  d('kusinero', 'Kusinero', CATS[0], 'pot', O, 'Foods you added to the shared library', [10, 50, 200], ['10', '50', '200'], 'foods'),
  d('scanner', 'Scanner', CATS[0], 'barcode', K, 'Foods logged from a scanned barcode', [10, 50, 200], ['10', '50', '200'], 'logs'),
  d('photo', 'Photo Foodie', CATS[0], 'camera', H, 'Meals logged from a photo', [5, 25, 100], ['5', '25', '100'], 'logs'),
  d('label', 'Label Reader', CATS[0], 'label', K, 'Nutrition labels typed in from a pack', [5, 25, 100], ['5', '25', '100'], 'labels'),

  d('protein', 'Protein Pro', CATS[1], 'drum', P, 'Days you reach your protein target', [3, 14, 60, 150], ['3', '14', '60', '150'], 'days'),
  d('fiber', 'Fiber Hero', CATS[1], 'leaf', G, 'Days you reach your fiber target', [3, 14, 60], ['3', '14', '60'], 'days'),
  d('balanced', 'Balanced Plate', CATS[1], 'plate', IN, 'Protein, carbs, fat and fiber all within 10% of target', [1, 7, 30], ['1 day', '7 days', '30 days'], 'days'),
  d('bullseye', 'Bullseye', CATS[1], 'target', R, 'Calories within 5% of budget, days in a row (never “under”)', [3, 7, 21], ['3', '7', '21'], 'days in a row'),
  d('ngiti', 'Ngiti', CATS[1], 'smile', ['#FBCFE8', '#DB2777'], 'Days the calorie card ends the day smiling (on track or Nailed it)', [7, 30, 100, 365], ['7', '30', '100', '365'], 'days'),
  d('sakto', 'Sakto!', CATS[1], 'star', Y, 'Days you finish within 3% of your budget (the “Nailed it” face)', [1, 10, 50], ['1', '10', '50'], 'days'),
  d('weekend', 'Weekend Steady', CATS[1], 'fork2', IN, 'Weekends with both Saturday and Sunday on track', [1, 4, 12], ['1', '4', '12'], 'weekends'),
  d('hydrated', 'Hydrated', CATS[1], 'drop', S, 'Days at your water target', [3, 14, 60], ['3', '14', '60'], 'days'),
  d('tubig', 'Tubig Streak', CATS[1], 'drop', ['#BAE6FD', '#0369A1'], 'Days in a row at your water target', [7, 30, 100], ['7', '30', '100'], 'days in a row'),
  d('planner', 'Meal Planner', CATS[1], 'clip', T, 'Days planned ahead with at least 80% of the plan eaten', [1, 7, 30], ['1', '7', '30'], 'days'),
  d('handa', 'Handa', CATS[1], 'cal', ['#99F6E4', '#0D9488'], 'Monday–Sunday weeks with every day planned in the Meal plan', [1, 4, 12], ['1', '4', '12'], 'weeks'),

  d('tenk', '10K Club', CATS[2], 'steps', B, 'Days with 10,000+ steps', [1, 10, 50, 200], ['1', '10', '50', '200'], 'days'),
  d('lakadpa', 'Lakad Pa', CATS[2], 'steps', ['#5EEAD4', '#0D9488'], 'Weeks at your step target on 5 or more days', [1, 4, 12], ['1 week', '4 weeks', '12 weeks'], 'weeks'),
  d('twentyk', '20K Day', CATS[2], 'steps', ['#C4B5FD', '#7C3AED'], 'Days with 20,000+ steps', [1, 5, 20], ['1', '5', '20'], 'days'),
  d('lakbay', 'Lakbay', CATS[2], 'pin', ['#FDBA74', '#C2410C'], 'Lifetime steps since you joined', [100000, 1000000, 5000000, 10000000], ['100,000', '1 million', '5 million', '10 million'], 'steps'),
  d('marathon', 'Marathon Month', CATS[2], 'pin', T, '42 km walked or run in a calendar month', [1, 3, 12], ['1 month', '3 months', '12 months'], 'months'),
  d('activeweek', 'Active Week', CATS[2], 'watch', ['#A3E635', '#4D7C0F'], '150+ exercise minutes in a week (the WHO guideline)', [1, 4, 12, 52], ['1 week', '4 weeks', '12 weeks', '52 weeks'], 'weeks'),

  d('sweetdreams', 'Sweet Dreams', CATS[3], 'moon', N, 'Nights with a Sleep Score of 85+', [1, 7, 30], ['1', '7', '30'], 'nights'),
  d('bodyclock', 'Body Clock', CATS[3], 'sun', O, 'Nights in a row with full Regularity marks', [5, 14, 30], ['5', '14', '30'], 'nights in a row'),
  d('tulog', 'Tulog Mantika', CATS[3], 'bed', IN, 'Nights with at least 7 h 30 m asleep', [7, 30, 100], ['7', '30', '100'], 'nights'),
  d('maaga', 'Maaga Matulog', CATS[3], 'moon', ['#C7D2FE', '#312E81'], 'Nights asleep before 11 pm', [7, 30, 100], ['7', '30', '100'], 'nights'),
  d('deepdiver', 'Deep Diver', CATS[3], 'wave', ['#93C5FD', '#1E40AF'], 'Nights with deep sleep in the healthy range (13–23%)', [5, 20, 60], ['5', '20', '60'], 'nights'),
  d('kalma', 'Kalma', CATS[3], 'leaf', L, 'Days with a Low or Rest stress score', [3, 14, 60], ['3', '14', '60'], 'days'),
  d('chill', 'Chill Week', CATS[3], 'leaf', ['#A7F3D0', '#047857'], 'Weeks whose average stress is Low or Rest', [1, 4, 12], ['1', '4', '12'], 'weeks'),

  d('weighin', 'Weigh-in Regular', CATS[4], 'scale', ['#6EE7B7', '#0F766E'], 'Weeks in a row with at least one weigh-in', [4, 12, 52], ['4', '12', '52'], 'weeks in a row'),
  d('scalepro', 'Scale Pro', CATS[4], 'scale', ['#99F6E4', '#115E59'], 'Weigh-ins with body composition (body fat) from a smart scale', [10, 50, 200], ['10', '50', '200'], 'readings'),
  d('measure', 'Measure Up', CATS[4], 'tape', ['#FBCFE8', '#BE185D'], 'Months in a row with a waist measurement', [3, 6, 12], ['3', '6', '12'], 'months in a row'),
  d('goal', 'Goal Reached', CATS[4], 'crown', ['#FDE68A', '#D97706'], 'First kilo → halfway → goal weight (it stops at your goal)', [1, 2, 3, 4], ['1 kg', 'Halfway', 'Goal', 'Kept 90 days']),

  d('tandem', 'Tandem', CATS[5], 'hearts', H, 'Days you both logged food. Only the badge is shared, never your numbers.', [7, 30, 100], ['7', '30', '100'], 'days'),
  d('team', 'Team Chichay', CATS[5], 'smile', ['#FDA4AF', '#BE123C'], 'Days you were both on track', [7, 30, 100], ['7', '30', '100'], 'days'),
  d('sabay', 'Sabay Kain', CATS[5], 'bowl', ['#FBCFE8', '#DB2777'], 'Days you both logged the same dish (eating together)', [5, 25, 100], ['5', '25', '100'], 'days'),
  d('lakadtayo', 'Lakad Tayo', CATS[5], 'steps', ['#F9A8D4', '#9D174D'], 'Days you both reached your step target', [7, 30, 100], ['7', '30', '100'], 'days'),

  d('noche', 'Noche Buena', CATS[6], 'parol', ['#FDE047', '#DC2626'], 'Log something on 24 December', [], ['Each year'], '', 'yearly'),
  d('bagongtaon', 'Bagong Taon', CATS[6], 'firework', ['#C4B5FD', '#1E1B4B'], 'Log something on 1 January', [], ['Each year'], '', 'yearly'),
  d('kaarawan', 'Maligayang Kaarawan', CATS[6], 'cake', ['#FBCFE8', '#DB2777'], 'Open Chichay on your birthday (from your date of birth)', [], ['Each year'], '', 'yearly'),
  d('anibersaryo', 'Anibersaryo', CATS[6], 'star', ['#FDE68A', '#6D28D9'], 'Years with Chichay, counted from when your profile was created', [1, 2, 3, 5], ['1 year', '2 years', '3 years', '5 years'], 'years'),

  d('merienda', 'Midnight Merienda', CATS[7], 'owl', ['#A5B4FC', '#1E1B4B'], 'Food logged between midnight and 4 am', [1], ['Secret'], '', 'secret', 'Some snacks happen very late…'),
  d('explorer', 'Explorer', CATS[7], 'compass', ['#5EEAD4', '#0F766E'], 'Used Trends, the Meal plan, the scanner, a photo estimate, water and Appearance', [6], ['Secret'], 'places', 'secret', 'Try every corner of the app'),
  d('suwerte', 'Suwerte', CATS[7], 'clover', ['#BBF7D0', '#15803D'], 'A day that adds up to exactly 777 kcal', [1], ['Secret'], '', 'secret', 'A lucky number shows up in your day…'),
];
export const badgeDef = (k: string) => BADGES.find((b) => b.key === k);
export const TOTAL_LEVELS = BADGES.reduce((a, b) => a + (b.kind === 'yearly' ? 1 : b.steps.length), 0);
export const EXPLORE = ['analytics', 'plan', 'scan', 'photo', 'water', 'appearance'];

export interface BadgeInput {
  today: string; pid: string; profile: any;
  diary: any[]; targetsOn: (d: string) => any; water: any[]; activity: any[]; sleepRows: any[]; sleepScores: Record<string, any>; stress: any[];
  weights: any[]; measures: any[]; plan: any[]; foods: any[]; explored: string[]; together?: Record<string, number> | null;
  openedOn?: string[];   // dates the app was opened (for the birthday badge)
}
export interface BadgeState { def: BadgeDef; value: number; level: number; years: number[]; next: number | null; prog: number }

const weekKey = (d: string) => { const [y, m, dd] = d.split('-').map(Number), dow = new Date(y, m - 1, dd).getDay(); return C.addDays(d, -((dow + 6) % 7)); };
const num = (v: any) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
const runOfDays = (dates: string[]) => { const s = new Set(dates); let best = 0; for (const d0 of s) { if (s.has(C.addDays(d0, -1))) continue; let n = 0, x = d0; while (s.has(x)) { n++; x = C.addDays(x, 1); } best = Math.max(best, n); } return best; };
const runOfWeeks = (weeks: string[]) => { const s = new Set(weeks); let best = 0; for (const w0 of s) { if (s.has(C.addDays(w0, -7))) continue; let n = 0, x = w0; while (s.has(x)) { n++; x = C.addDays(x, 7); } best = Math.max(best, n); } return best; };
const monthOf = (d: string) => d.slice(0, 7);
const nextMonth = (m: string) => { const [y, mm] = m.split('-').map(Number); return mm === 12 ? (y + 1) + '-01' : y + '-' + String(mm + 1).padStart(2, '0'); };
const runOfMonths = (months: string[]) => { const s = new Set(months); let best = 0; for (const m0 of s) { const [y, mm] = m0.split('-').map(Number), prev = mm === 1 ? (y - 1) + '-12' : y + '-' + String(mm - 1).padStart(2, '0'); if (s.has(prev)) continue; let n = 0, x = m0; while (s.has(x)) { n++; x = nextMonth(x); } best = Math.max(best, n); } return best; };

/** Works out every badge's value and level. */
export function computeBadges(I: BadgeInput): BadgeState[] {
  const diary = (I.diary || []).filter((e) => !e.deleted && e.date <= I.today);
  const byDay: Record<string, any[]> = {}; diary.forEach((e) => (byDay[e.date] = byDay[e.date] || []).push(e));
  const days = Object.keys(byDay).sort();
  const tot: Record<string, C.Totals> = {}; days.forEach((dd) => (tot[dd] = C.sumNut(byDay[dd])));
  const tg = (dd: string) => I.targetsOn(dd) || {};
  const moodOf = (dd: string) => dayMood(tot[dd].kcal, Number(tg(dd).kcal) || 0);
  const finished = days.filter((dd) => dd < I.today);   // today isn't over yet for "how the day ended" badges
  const has3 = (dd: string) => ['Breakfast', 'Lunch', 'Dinner'].every((m) => byDay[dd].some((e) => e.meal === m));
  const near = (v: number, t: number, pct: number) => t > 0 && Math.abs(v - t) <= pct * t;
  const foodsById: Record<string, any> = {}; (I.foods || []).forEach((f) => (foodsById[f.id] = f));
  const V: Record<string, number> = {}, YRS: Record<string, number[]> = {};

  // Streaks & logging
  const set = new Set(days);
  let bestStreak = 0; for (const dd of days) { if (set.has(C.addDays(dd, 1))) continue; bestStreak = Math.max(bestStreak, C.logStreak((x) => set.has(x), dd).days); }
  V.streak = bestStreak; V.kainna = days.filter(has3).length; V.silog = diary.length ? 1 : 0;
  V.agahan = days.filter((dd) => byDay[dd].some((e) => e.meal === 'Breakfast' && (() => { const t = Date.parse(String(e.logged_at || '')); if (isNaN(t)) return false; const x = new Date(t); return C.isoDate(x) === dd && x.getHours() < 9; })())).length;
  const weeksAll: Record<string, string[]> = {}; days.forEach((dd) => (weeksAll[weekKey(dd)] = weeksAll[weekKey(dd)] || []).push(dd));
  V.perfectweek = Object.keys(weeksAll).filter((w) => C.addDays(w, 6) < I.today && C.dateRange(w, C.addDays(w, 6)).every((dd) => set.has(dd) && has3(dd))).length;
  V.balikloob = days.filter((dd, i) => i > 0 && C.daysBetween(days[i - 1], dd) >= 4).length;   // a gap of 3+ empty days, then logging again
  const mine = (I.foods || []).filter((f) => !f.deleted && f.profile_id === I.pid);
  V.lutong = mine.filter((f) => f.origin === 'recipe').length; V.kusinero = mine.length;
  V.scanner = diary.filter((e) => e.food_id && foodsById[e.food_id] && foodsById[e.food_id].barcode).length;
  V.photo = diary.filter((e) => e.origin === 'ai').length; V.label = diary.filter((e) => e.origin === 'label').length;

  // Eating well
  V.protein = days.filter((dd) => tot[dd].p >= Number(tg(dd).p) && Number(tg(dd).p) > 0).length;
  V.fiber = days.filter((dd) => tot[dd].fib >= Number(tg(dd).fib) && Number(tg(dd).fib) > 0).length;
  V.balanced = days.filter((dd) => (['p', 'c', 'f', 'fib'] as const).every((k) => near(tot[dd][k], Number(tg(dd)[k]), 0.1))).length;
  V.bullseye = runOfDays(finished.filter((dd) => near(tot[dd].kcal, Number(tg(dd).kcal), 0.05)));
  V.ngiti = finished.filter((dd) => happyDay(moodOf(dd))).length; V.sakto = finished.filter((dd) => moodOf(dd) === 'nailed').length;
  V.weekend = Object.keys(weeksAll).filter((w) => { const sa = C.addDays(w, 5), su = C.addDays(w, 6); return su < I.today && set.has(sa) && set.has(su) && happyDay(moodOf(sa)) && happyDay(moodOf(su)); }).length;
  const waterBy: Record<string, number> = {}; (I.water || []).forEach((w) => { if (!w.deleted) waterBy[w.date] = (waterBy[w.date] || 0) + Number(w.ml || 0); });
  const wetDays = Object.keys(waterBy).filter((dd) => dd <= I.today && waterBy[dd] >= (Number(tg(dd).water_ml) || 2000));
  V.hydrated = wetDays.length; V.tubig = runOfDays(wetDays);
  const planBy: Record<string, any[]> = {}; (I.plan || []).forEach((x) => { if (!x.deleted) (planBy[x.date] = planBy[x.date] || []).push(x); });
  V.planner = Object.keys(planBy).filter((dd) => dd < I.today && planBy[dd].length && planBy[dd].filter((x) => x.status === 'eaten').length / planBy[dd].length >= 0.8).length;
  const pw: Record<string, number> = {}; Object.keys(planBy).forEach((dd) => { pw[weekKey(dd)] = (pw[weekKey(dd)] || 0) + 1; });
  V.handa = Object.keys(pw).filter((w) => C.dateRange(w, C.addDays(w, 6)).every((dd) => planBy[dd] && planBy[dd].length)).length;

  // Move
  const actDays = Array.from(new Set((I.activity || []).filter((r) => !r.deleted && r.date <= I.today).map((r) => r.date))).sort();
  const steps = (dd: string) => C.dailyValue(I.activity, dd, 'steps') || 0;
  V.tenk = actDays.filter((dd) => steps(dd) >= 10000).length; V.twentyk = actDays.filter((dd) => steps(dd) >= 20000).length;
  const created = String((I.profile && I.profile.created_at) || '').slice(0, 10);
  V.lakbay = actDays.filter((dd) => !created || dd >= created).reduce((a, dd) => a + steps(dd), 0);
  const stepWeeks: Record<string, number> = {}; actDays.forEach((dd) => { if (steps(dd) >= (Number(tg(dd).steps) || 8000)) stepWeeks[weekKey(dd)] = (stepWeeks[weekKey(dd)] || 0) + 1; });
  V.lakadpa = Object.keys(stepWeeks).filter((w) => stepWeeks[w] >= 5).length;
  const distM: Record<string, number> = {}, exW: Record<string, number> = {};
  actDays.forEach((dd) => { distM[monthOf(dd)] = (distM[monthOf(dd)] || 0) + (C.dailyValue(I.activity, dd, 'distance_m') || 0); exW[weekKey(dd)] = (exW[weekKey(dd)] || 0) + (C.dailyValue(I.activity, dd, 'exercise_min') || 0); });
  V.marathon = Object.keys(distM).filter((m) => distM[m] >= 42000).length; V.activeweek = Object.keys(exW).filter((w) => exW[w] >= 150).length;

  // Sleep & calm
  const sc = I.sleepScores || {}, scDates = Object.keys(sc).filter((dd) => dd <= I.today).sort();
  V.sweetdreams = scDates.filter((dd) => sc[dd].score >= 85).length;
  V.bodyclock = runOfDays(scDates.filter((dd) => sc[dd].parts && sc[dd].parts.reg && sc[dd].parts.reg.pts != null && sc[dd].parts.reg.pts >= sc[dd].parts.reg.max));
  const nights: Record<string, any> = {}; (I.sleepRows || []).forEach((r) => { if (!r.deleted && num(r.asleep_min) != null && r.date <= I.today) { const o = nights[r.date]; if (!o || String(r.synced_at || r.updated_at || '') > String(o.synced_at || o.updated_at || '')) nights[r.date] = r; } });
  const nl = Object.values(nights);
  V.tulog = nl.filter((r: any) => Number(r.asleep_min) >= 450).length;
  V.maaga = nl.filter((r: any) => { const t = Date.parse(String(r.bed_at || '')); if (isNaN(t)) return false; const h = new Date(t).getHours(); return h >= 18 && h < 23; }).length;
  V.deepdiver = nl.filter((r: any) => { const a = Number(r.asleep_min), dp = num(r.deep_min); return a > 0 && dp != null && dp / a >= 0.13 && dp / a <= 0.23; }).length;
  const stDays = Array.from(new Set((I.stress || []).filter((r) => !r.deleted && r.date <= I.today).map((r) => r.date)));
  const stv = (dd: string) => C.dailyValue(I.stress, dd, 'score');
  V.kalma = stDays.filter((dd) => { const v = stv(dd); return v != null && v <= 50; }).length;
  const sw: Record<string, number[]> = {}; stDays.forEach((dd) => { const v = stv(dd); if (v != null) (sw[weekKey(dd)] = sw[weekKey(dd)] || []).push(v); });
  V.chill = Object.keys(sw).filter((w) => sw[w].length >= 4 && sw[w].reduce((a, b) => a + b, 0) / sw[w].length <= 50).length;

  // Body
  const wts = (I.weights || []).filter((w) => !w.deleted && w.date <= I.today && num(w.kg) != null).sort((a, b) => a.date.localeCompare(b.date));
  V.weighin = runOfWeeks(Array.from(new Set(wts.map((w) => weekKey(w.date)))));
  const fatDates = new Set((I.measures || []).filter((m) => !m.deleted && m.site === 'body_fat').map((m) => m.date));
  V.scalepro = new Set(wts.filter((w) => fatDates.has(w.date)).map((w) => w.date)).size;
  V.measure = runOfMonths(Array.from(new Set((I.measures || []).filter((m) => !m.deleted && m.site === 'waist' && m.date <= I.today).map((m) => monthOf(m.date)))));
  const goalKg = num(tg(I.today).goal_kg);
  V.goal = 0;
  if (goalKg != null && wts.length >= 2) {
    const start = Number(wts[0].kg), dir = goalKg < start ? -1 : 1, span = Math.abs(goalKg - start);
    if (span >= 0.5) {
      const moved = (kg: number) => (kg - start) * dir;   // progress toward the goal, kg
      const best = Math.max(...wts.map((w) => moved(Number(w.kg))));
      if (best >= Math.min(1, span)) V.goal = 1;
      if (best >= span / 2) V.goal = 2;
      const hit = wts.find((w) => moved(Number(w.kg)) >= span - 0.2);
      if (hit) { V.goal = 3; const after = wts.filter((w) => w.date > hit.date && w.date <= C.addDays(hit.date, 90));
        if (C.daysBetween(hit.date, I.today) >= 90 && after.length >= 3 && after.every((w) => Math.abs(Number(w.kg) - goalKg) <= 1.5)) V.goal = 4; }
    }
  }

  // Together (counted by the backend from both profiles, only when both turned it on)
  const tog = I.together || {};
  V.tandem = tog.tandem || 0; V.team = tog.team || 0; V.sabay = tog.sabay || 0; V.lakadtayo = tog.lakadtayo || 0;

  // Special days
  YRS.noche = days.filter((dd) => dd.slice(5) === '12-24').map((dd) => Number(dd.slice(0, 4)));
  YRS.bagongtaon = days.filter((dd) => dd.slice(5) === '01-01').map((dd) => Number(dd.slice(0, 4)));
  const dob = String((I.profile && I.profile.dob) || '');
  YRS.kaarawan = /^\d{4}-\d\d-\d\d$/.test(dob) ? (I.openedOn || []).filter((dd) => dd.slice(5) === dob.slice(5)).map((dd) => Number(dd.slice(0, 4))) : [];
  V.anibersaryo = created ? Math.floor(C.daysBetween(created, I.today) / 365.25) : 0;

  // Secret
  V.merienda = diary.some((e) => { const t = Date.parse(String(e.logged_at || '')); if (isNaN(t)) return false; const h = new Date(t).getHours(); return h >= 0 && h < 4; }) ? 1 : 0;
  V.explorer = EXPLORE.filter((x) => (I.explored || []).includes(x)).length;
  V.suwerte = days.some((dd) => Math.round(tot[dd].kcal) === 777) ? 1 : 0;

  return BADGES.map((def) => {
    if (def.kind === 'yearly') { const ys = Array.from(new Set(YRS[def.key] || [])).sort(); return { def, value: ys.length, level: ys.length ? 1 : 0, years: ys, next: null, prog: ys.length ? 1 : 0 }; }
    const v = V[def.key] || 0, level = def.steps.filter((s) => v >= s).length, next = level < def.steps.length ? def.steps[level] : null;
    const prevStep = level ? def.steps[level - 1] : 0;
    return { def, value: v, level, years: [], next, prog: next == null ? 1 : Math.max(0, Math.min(1, (v - (def.key === 'goal' ? prevStep : 0)) / (next - (def.key === 'goal' ? prevStep : 0)))) };
  });
}

/** Saved rows → { key → { level → earned_at } } (yearly badges store the year as the level). */
export function earnedMap(rows: any[]): Record<string, Record<number, string>> {
  const out: Record<string, Record<number, string>> = {};
  (rows || []).forEach((r) => { if (r.deleted || !r.key) return; (out[r.key] = out[r.key] || {})[Number(r.level)] = String(r.earned_at || r.updated_at || 'saved'); });
  return out;
}
export const rowId = (pid: string, key: string, level: number) => ('bdg-' + key + '-' + level + '-' + pid.replace(/[^A-Za-z0-9]/g, '')).slice(0, 64);
/** Levels reached now but not yet saved: [{key, level}] (yearly → one per year). */
export function newlyEarned(states: BadgeState[], saved: Record<string, Record<number, string>>) {
  const out: { key: string; level: number }[] = [];
  states.forEach((s) => { const have = saved[s.def.key] || {};
    if (s.def.kind === 'yearly') s.years.forEach((y) => { if (!have[y]) out.push({ key: s.def.key, level: y }); });
    else for (let l = 1; l <= s.level; l++) if (!have[l]) out.push({ key: s.def.key, level: l }); });
  return out;
}
/** Highest saved level per badge (a badge never goes back down, even if the data changes). */
export function shownLevel(s: BadgeState, saved: Record<string, Record<number, string>>) {
  const have = Object.keys(saved[s.def.key] || {}).map(Number);
  if (s.def.kind === 'yearly') return Math.max(s.level, have.length ? 1 : 0);
  return Math.max(s.level, have.length ? Math.max(...have) : 0);
}
export const levelLabel = (def: BadgeDef, level: number) => def.kind === 'yearly' ? 'Gold · ' + level : def.steps.length === 1 ? (def.kind === 'secret' ? 'Secret' : 'Earned') : TIER_NAMES[TIERS[Math.max(0, level - 1)]];
export const tierOf = (def: BadgeDef, level: number): Tier => def.kind === 'yearly' ? 'gold' : def.steps.length === 1 ? (def.kind === 'secret' ? 'silver' : 'bronze') : TIERS[Math.max(0, Math.min(3, level - 1))];
/** Closest badges to their next level (for “Almost there”). */
export function almostThere(states: BadgeState[], n = 3) {
  return states.filter((s) => s.def.kind === 'count' && s.next != null && s.prog >= 0.3 && s.prog < 1 && !['tandem', 'team', 'sabay', 'lakadtayo', 'anibersaryo', 'lakbay'].includes(s.def.key))
    .sort((a, b) => b.prog - a.prog).slice(0, n);
}
