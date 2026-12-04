// Central calculation engine. All nutrition and body maths lives here and is unit-tested.
// Internal values are full precision; rounding happens only in the fmt* helpers.

export type Nut = { kcal: number | null; p: number | null; c: number | null; f: number | null; fib: number | null };
export const NUT_KEYS: (keyof Nut)[] = ['kcal', 'p', 'c', 'f', 'fib'];

export interface Food {
  id: string; name: string; kind: 'prepared' | 'ingredient'; ref_qty: number; ref_unit: 'g' | 'ml';
  kcal: number | null; p: number | null; c: number | null; f: number | null; fib: number | null;
  sugar?: number | null; sodium?: number | null;
  piece_g?: number | null; tbsp_g?: number | null; tsp_g?: number | null; cup_g?: number | null; custom_name?: string; custom_g?: number | null;
  origin?: string; fav?: boolean; recipe_json?: string; barcode?: string;
}

/** Grams (or ml) per one of the given unit for this food. Returns null if the food has no conversion for it. */
export function gramsPerUnit(food: Food, unit: string): number | null {
  switch (unit) {
    case 'g': case 'ml': return 1;
    case 'kg': return food.ref_unit === 'g' ? 1000 : null;
    case 'oz': return food.ref_unit === 'g' ? 28.349523125 : null;
    case 'piece': return food.piece_g || null;
    case 'tbsp': return food.tbsp_g || null;
    case 'tsp': return food.tsp_g || null;
    case 'cup': return food.cup_g || null;
    case 'custom': return food.custom_g || null;
    default: return null;
  }
}

export function unitsFor(food: Food): string[] {
  const base = food.ref_unit === 'ml' ? ['ml'] : ['g', 'kg', 'oz'];
  return base.concat(['piece', 'tbsp', 'tsp', 'cup', 'custom'].filter((u) => gramsPerUnit(food, u) != null));
}

/** Value = (actual weight / reference weight) × reference value. Missing values stay null (unknown), never 0. */
export function portion(food: Food, grams: number): Nut {
  const k = grams / food.ref_qty;
  const out = {} as Nut;
  for (const key of NUT_KEYS) { const v = food[key]; out[key] = v == null || isNaN(v as number) ? null : (v as number) * k; }
  return out;
}

export interface Totals { kcal: number; p: number; c: number; f: number; fib: number; partial: Record<keyof Nut, boolean> }
export function sumNut(items: Nut[]): Totals {
  const t: Totals = { kcal: 0, p: 0, c: 0, f: 0, fib: 0, partial: { kcal: false, p: false, c: false, f: false, fib: false } };
  for (const it of items) for (const k of NUT_KEYS) { const v = it[k]; if (v == null) t.partial[k] = true; else t[k] += v; }
  return t;
}

export interface RecipeItem { food_id: string; qty: number; unit: string; grams: number }
/** Recipe: sums ingredients, then divides by the final cooked weight. Returns per-100 g values of the cooked dish. */
export function recipePer100(items: { food: Food; grams: number }[], cookedGrams: number): { total: Totals; per100: Nut; rawGrams: number } {
  const total = sumNut(items.map((i) => portion(i.food, i.grams)));
  const rawGrams = items.reduce((a, i) => a + i.grams, 0);
  const per100 = {} as Nut;
  for (const k of NUT_KEYS) per100[k] = cookedGrams > 0 && !total.partial[k] ? (total[k] / cookedGrams) * 100 : null;
  return { total, per100, rawGrams };
}

// ---------- Body and energy ----------
export const ACTIVITY = [
  { v: 1.2, l: 'Sedentary', d: 'Desk job, little exercise' },
  { v: 1.375, l: 'Light', d: 'Exercise 1–3 days a week' },
  { v: 1.55, l: 'Moderate', d: 'Exercise 3–5 days a week' },
  { v: 1.725, l: 'Very active', d: 'Hard exercise 6–7 days a week' },
  { v: 1.9, l: 'Athlete', d: 'Physical job or twice-daily training' },
];
export const GOALS = [
  { id: 'maintain', l: 'Maintain weight', d: 0 },
  { id: 'gradual', l: 'Gradual loss', d: -250 },
  { id: 'moderate', l: 'Moderate loss', d: -500 },
  { id: 'aggressive', l: 'Faster loss', d: -750 },
  { id: 'gain', l: 'Weight gain', d: 250 },
];
export const KCAL_PER_KG = 7700;

export function ageOn(dob: string, onIso: string): number | null {
  if (!dob) return null;
  const [y, m, d] = dob.split('-').map(Number), [Y, M, D] = onIso.split('-').map(Number);
  if (!y) return null;
  let a = Y - y; if (M < m || (M === m && D < d)) a--; return a;
}
export function bmi(kg: number, cm: number) { return kg / Math.pow(cm / 100, 2); }
/** Mifflin-St Jeor */
export function bmr(kg: number, cm: number, age: number, sex: 'male' | 'female') { return 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161); }

/** v0.12 Katch-McArdle: more accurate than Mifflin-St Jeor when body fat is known (uses lean mass). */
export function katch(kg: number, bfPct: number) { return 370 + 21.6 * kg * (1 - bfPct / 100); }
/** The BMR the calculator uses: Katch-McArdle with a plausible body-fat reading, else Mifflin-St Jeor. */
export function bmrBest(o: { kg: number; cm: number; age: number; sex: 'male' | 'female'; bf?: number | null }) {
  return o.bf != null && o.bf >= 4 && o.bf <= 60 ? { v: katch(o.kg, o.bf), method: 'katch' } : { v: bmr(o.kg, o.cm, o.age, o.sex), method: 'mifflin' };
}
/** Weight that protein is based on: your weight, or the weight at BMI 25 for your height if you're above that. */
export function proteinWeight(kg: number, cm: number) { const ref = 25 * Math.pow(cm / 100, 2); return cm > 0 && kg > ref ? ref : kg; }

export interface PlanIn { kg: number; cm: number; age: number; sex: 'male' | 'female'; activity: number; goalKg: number | null; goal: string; bf?: number | null; maint?: number | null }
export interface Plan { goal: string; label: string; kcal: number; weeklyKg: number; weeks: number | null; weeksHi: number | null; towardGoal: boolean; protein: number; fat: number; carbs: number; fiber: number; warn: string; maint: number; method: string }
export function plan(o: PlanIn): Plan {
  const g = GOALS.find((x) => x.id === o.goal) || GOALS[0];
  const b = bmrBest(o), learned = o.maint != null && o.maint > 0;
  const tdee = learned ? (o.maint as number) : b.v * o.activity;
  const floor = o.sex === 'male' ? 1500 : 1200;
  let kcal = tdee + g.d, warn = '';
  if (kcal < floor) { kcal = floor; warn = `Raised to the ${floor.toLocaleString('en-US')} kcal safety minimum.`; }
  let weekly = ((kcal - tdee) * 7) / KCAL_PER_KG;
  if (weekly < -0.01 * o.kg) { weekly = -0.01 * o.kg; kcal = tdee + (weekly * KCAL_PER_KG) / 7; warn = 'Capped so you lose at most 1% of body weight a week.'; }
  kcal = Math.round(kcal / 10) * 10;
  weekly = ((kcal - tdee) * 7) / KCAL_PER_KG;
  // Time to goal as a range: the body burns a little less as weight drops, so the far end allows ~30% longer.
  let weeks: number | null = null, weeksHi: number | null = null, toward = false;
  if (o.goalKg != null && g.id !== 'maintain' && Math.abs(weekly) > 1e-6) { const diff = o.goalKg - o.kg; toward = Math.sign(diff) === Math.sign(weekly); if (toward) { const w = Math.abs(diff / weekly); weeks = Math.ceil(w); weeksHi = Math.ceil(w * 1.3); } }
  const protein = 1.6 * proteinWeight(o.kg, o.cm), fat = (kcal * 0.25) / 9, carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4), fiber = (kcal / 1000) * 14;
  return { goal: g.id, label: g.l, kcal, weeklyKg: weekly, weeks, weeksHi, towardGoal: toward, protein, fat, carbs, fiber, warn, maint: tdee, method: learned ? 'learned' : b.method };
}
export function tdee(o: { kg: number; cm: number; age: number; sex: 'male' | 'female'; activity: number; bf?: number | null }) { return bmrBest(o).v * o.activity; }

/** v0.12 Learned maintenance: what you actually ate over the last 4 weeks, corrected by how your weight moved.
 *  maintenance ≈ average intake − (weight change per day × 7,700). Needs 3+ weeks with most days logged and 4+ weigh-ins.
 *  Returns null when there isn't enough data or the result is implausible next to the formula. */
export function learnedMaintenance(diary: any[], weights: any[], formula: number, today = isoDate(new Date())) {
  const from = addDays(today, -28), to = addDays(today, -1);
  const byDay: Record<string, number> = {};
  diary.forEach((d) => { if (!d.deleted && d.date >= from && d.date <= to) byDay[d.date] = (byDay[d.date] || 0) + (Number(d.kcal) || 0); });
  const days = Object.keys(byDay).filter((d) => byDay[d] >= 600).sort();   // a day under 600 kcal is probably not fully logged
  if (days.length < 18 || daysBetween(days[0], days[days.length - 1]) < 20) return null;
  const intake = days.reduce((a, d) => a + byDay[d], 0) / days.length;
  const ws = weights.filter((w) => !w.deleted && w.date >= from && w.date <= today && Number(w.kg) > 0).map((w) => ({ x: daysBetween(from, w.date), y: Number(w.kg) }));
  if (ws.length < 4 || Math.max(...ws.map((w) => w.x)) - Math.min(...ws.map((w) => w.x)) < 14) return null;
  const mx = ws.reduce((a, w) => a + w.x, 0) / ws.length, my = ws.reduce((a, w) => a + w.y, 0) / ws.length;
  const slope = ws.reduce((a, w) => a + (w.x - mx) * (w.y - my), 0) / Math.max(1e-9, ws.reduce((a, w) => a + (w.x - mx) * (w.x - mx), 0));   // kg per day
  const kcal = intake - slope * KCAL_PER_KG;
  if (!isFinite(kcal) || kcal < formula * 0.65 || kcal > formula * 1.5) return null;
  return { kcal: Math.round(kcal / 10) * 10, intake: Math.round(intake), days: days.length, weighins: ws.length, weeklyKg: slope * 7 };
}

/** Recommended daily targets from profile + plan. Steps/water/sleep are general guidance. */
export function recommend(p: Plan, kg: number) {
  return {
    kcal: p.kcal, p: Math.round(p.protein / 5) * 5, c: Math.round(p.carbs / 5) * 5, f: Math.round(p.fat / 5) * 5, fib: Math.round(p.fiber),
    steps: p.goal === 'gain' ? 7500 : p.goal === 'maintain' ? 8000 : 10000, water_ml: Math.round((kg * 35) / 50) * 50, sleep_min: 480,
  };
}
export function healthyWeightRange(cm: number) { const m2 = Math.pow(cm / 100, 2); return [18.5 * m2, 24.9 * m2]; }

/** 7-day trailing moving average for each point (by date). */
export function movingAverage(points: { date: string; v: number }[], days = 7) {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((p) => { const from = addDays(p.date, -(days - 1)); const w = sorted.filter((q) => q.date >= from && q.date <= p.date); return { date: p.date, v: w.reduce((a, q) => a + q.v, 0) / w.length }; });
}

// ---------- Dates (local calendar dates as YYYY-MM-DD) ----------
export function isoDate(d: Date) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
export function today() { return isoDate(new Date()); }
export function addDays(iso: string, n: number) { const [y, m, d] = iso.split('-').map(Number); return isoDate(new Date(y, m - 1, d + n)); }
export function daysBetween(a: string, b: string) { const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number); return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5); }
export function dateRange(from: string, to: string) { const out: string[] = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; }
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function fmtDate(iso: string) { const [, m, d] = iso.split('-').map(Number); return d + ' ' + MN[m - 1]; }
export function fmtDay(iso: string) { const [y, m, d] = iso.split('-').map(Number); return DN[new Date(y, m - 1, d).getDay()]; }
export function monthName(iso: string) { return MN[Number(iso.split('-')[1]) - 1]; }

// ---------- Units (storage is always metric) ----------
export interface Units { en: 'kcal' | 'kJ'; w: 'kg' | 'lb'; len: 'cm' | 'in'; vol: 'ml' | 'fl oz'; food: 'g' | 'oz' }
export const DEFAULT_UNITS: Units = { en: 'kcal', w: 'kg', len: 'cm', vol: 'ml', food: 'g' };
export const KJ_PER_KCAL = 4.184, LB_PER_KG = 2.2046226218, CM_PER_IN = 2.54, ML_PER_FLOZ = 29.5735295625;
export const toEnergy = (kcal: number, u: Units) => (u.en === 'kJ' ? kcal * KJ_PER_KCAL : kcal);
export const fromEnergy = (v: number, u: Units) => (u.en === 'kJ' ? v / KJ_PER_KCAL : v);
export const toW = (kg: number, u: Units) => (u.w === 'lb' ? kg * LB_PER_KG : kg);
export const fromW = (v: number, u: Units) => (u.w === 'lb' ? v / LB_PER_KG : v);
export const toLen = (cm: number, u: Units) => (u.len === 'in' ? cm / CM_PER_IN : cm);
export const fromLen = (v: number, u: Units) => (u.len === 'in' ? v * CM_PER_IN : v);
export const toVol = (ml: number, u: Units) => (u.vol === 'fl oz' ? ml / ML_PER_FLOZ : ml);
export const fromVol = (v: number, u: Units) => (u.vol === 'fl oz' ? v * ML_PER_FLOZ : v);

export function fmt0(n: number | null | undefined) { return n == null || isNaN(n) ? '—' : Math.round(n).toLocaleString('en-US'); }
export function fmt1(n: number | null | undefined) { return n == null || isNaN(n) ? '—' : (Math.round(n * 10) / 10).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
export function fmtX(n: number | null | undefined) { if (n == null || isNaN(n)) return '—'; const v = Math.round(n * 10) / 10; return Number.isInteger(v) ? fmt0(v) : fmt1(v); }
export function fmtE(kcal: number | null | undefined, u: Units) { return kcal == null ? '—' : fmt0(toEnergy(kcal, u)); }
export function fmtHm(min: number) { return Math.floor(min / 60) + ' h ' + String(Math.round(min % 60)).padStart(2, '0') + ' m'; }

export function uid() {
  const c = (globalThis as any).crypto;
  if (c && c.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => { const r = (Math.random() * 16) | 0; return (ch === 'x' ? r : (r & 3) | 8).toString(16); });
}

/** The one row to use for a day when several sources wrote one (watch app, Shortcut, history import, manual):
 *  only rows that really have this value; a manual entry only when nothing synced it; otherwise the most recently synced. */
export function pickDaily(rows: any[] | null | undefined, date: string, field: string): any {
  let best: any = null;
  const has = (r: any) => r && !r.deleted && r.date === date && r[field] !== null && r[field] !== undefined && r[field] !== '' && !isNaN(Number(r[field]));
  const rank = (r: any) => [r.source === 'manual' ? 0 : 1, String(r.synced_at || r.updated_at || '')];
  for (const r of rows || []) { if (!has(r)) continue; if (!best) { best = r; continue; } const a = rank(r), b = rank(best); if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])) best = r; }
  return best;
}
export function dailyValue(rows: any[] | null | undefined, date: string, field: string): number | null { const r = pickDaily(rows, date, field); return r ? Number(r[field]) : null; }

/** Logging streak (v0.10.1): days in a row with at least one food entry. Today counts once logged; until then
 *  the streak from yesterday stays alive. One missed day is forgiven for every 7 logged days (min. 1), as long as the day
 *  before it was logged. state: fire (7+ days, no skip in the last 7), going (1–6), saved (a skip used in the last 7 days), out. */
export function logStreak(logged: (d: string) => boolean, today: string) {
  let d = logged(today) ? today : addDays(today, -1), days = 0, skipsUsed = 0; const skips: string[] = [];
  for (let guard = 0; guard < 3660; guard++) {
    if (logged(d)) { days++; d = addDays(d, -1); continue; }
    if (skipsUsed < 1 + Math.floor(days / 7) && logged(addDays(d, -1)) && (days > 0 || d >= addDays(today, -1))) { skipsUsed++; skips.push(d); d = addDays(d, -1); continue; }
    break;
  }
  const recentSkip = skips.some((s) => s >= addDays(today, -6));
  const state = days === 0 ? 'out' : recentSkip ? 'saved' : days >= 7 ? 'fire' : 'going';
  return { days, skips, state, today: logged(today) };
}
