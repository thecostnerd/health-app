export const NUT_KEYS = ['kcal', 'p', 'c', 'f', 'fib'];
export function gramsPerUnit(food, unit) {
    switch (unit) {
        case 'g':
        case 'ml': return 1;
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
export function unitsFor(food) {
    const base = food.ref_unit === 'ml' ? ['ml'] : ['g', 'kg', 'oz'];
    return base.concat(['piece', 'tbsp', 'tsp', 'cup', 'custom'].filter((u) => gramsPerUnit(food, u) != null));
}
export function portion(food, grams) {
    const k = grams / food.ref_qty;
    const out = {};
    for (const key of NUT_KEYS) {
        const v = food[key];
        out[key] = v == null || isNaN(v) ? null : v * k;
    }
    return out;
}
export function sumNut(items) {
    const t = { kcal: 0, p: 0, c: 0, f: 0, fib: 0, partial: { kcal: false, p: false, c: false, f: false, fib: false } };
    for (const it of items)
        for (const k of NUT_KEYS) {
            const v = it[k];
            if (v == null)
                t.partial[k] = true;
            else
                t[k] += v;
        }
    return t;
}
export function recipePer100(items, cookedGrams) {
    const total = sumNut(items.map((i) => portion(i.food, i.grams)));
    const rawGrams = items.reduce((a, i) => a + i.grams, 0);
    const per100 = {};
    for (const k of NUT_KEYS)
        per100[k] = cookedGrams > 0 && !total.partial[k] ? (total[k] / cookedGrams) * 100 : null;
    return { total, per100, rawGrams };
}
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
export function ageOn(dob, onIso) {
    if (!dob)
        return null;
    const [y, m, d] = dob.split('-').map(Number), [Y, M, D] = onIso.split('-').map(Number);
    if (!y)
        return null;
    let a = Y - y;
    if (M < m || (M === m && D < d))
        a--;
    return a;
}
export function bmi(kg, cm) { return kg / Math.pow(cm / 100, 2); }
export function bmr(kg, cm, age, sex) { return 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161); }
export function katch(kg, bfPct) { return 370 + 21.6 * kg * (1 - bfPct / 100); }
export function bmrBest(o) {
    return o.bf != null && o.bf >= 4 && o.bf <= 60 ? { v: katch(o.kg, o.bf), method: 'katch' } : { v: bmr(o.kg, o.cm, o.age, o.sex), method: 'mifflin' };
}
export function proteinWeight(kg, cm) { const ref = 25 * Math.pow(cm / 100, 2); return cm > 0 && kg > ref ? ref : kg; }
export function plan(o) {
    const g = GOALS.find((x) => x.id === o.goal) || GOALS[0];
    const b = bmrBest(o), learned = o.maint != null && o.maint > 0;
    const tdee = learned ? o.maint : b.v * o.activity;
    const floor = o.sex === 'male' ? 1500 : 1200;
    let kcal = tdee + g.d, warn = '';
    if (kcal < floor) {
        kcal = floor;
        warn = `Raised to the ${floor.toLocaleString('en-US')} kcal safety minimum.`;
    }
    let weekly = ((kcal - tdee) * 7) / KCAL_PER_KG;
    if (weekly < -0.01 * o.kg) {
        weekly = -0.01 * o.kg;
        kcal = tdee + (weekly * KCAL_PER_KG) / 7;
        warn = 'Capped so you lose at most 1% of body weight a week.';
    }
    kcal = Math.round(kcal / 10) * 10;
    weekly = ((kcal - tdee) * 7) / KCAL_PER_KG;
    let weeks = null, weeksHi = null, toward = false;
    if (o.goalKg != null && g.id !== 'maintain' && Math.abs(weekly) > 1e-6) {
        const diff = o.goalKg - o.kg;
        toward = Math.sign(diff) === Math.sign(weekly);
        if (toward) {
            const w = Math.abs(diff / weekly);
            weeks = Math.ceil(w);
            weeksHi = Math.ceil(w * 1.3);
        }
    }
    const protein = 1.6 * proteinWeight(o.kg, o.cm), fat = (kcal * 0.25) / 9, carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4), fiber = (kcal / 1000) * 14;
    return { goal: g.id, label: g.l, kcal, weeklyKg: weekly, weeks, weeksHi, towardGoal: toward, protein, fat, carbs, fiber, warn, maint: tdee, method: learned ? 'learned' : b.method };
}
export function tdee(o) { return bmrBest(o).v * o.activity; }
export function learnedMaintenance(diary, weights, formula, today = isoDate(new Date())) {
    const from = addDays(today, -28), to = addDays(today, -1);
    const byDay = {};
    diary.forEach((d) => { if (!d.deleted && d.date >= from && d.date <= to)
        byDay[d.date] = (byDay[d.date] || 0) + (Number(d.kcal) || 0); });
    const days = Object.keys(byDay).filter((d) => byDay[d] >= 600).sort();
    if (days.length < 18 || daysBetween(days[0], days[days.length - 1]) < 20)
        return null;
    const intake = days.reduce((a, d) => a + byDay[d], 0) / days.length;
    const ws = weights.filter((w) => !w.deleted && w.date >= from && w.date <= today && Number(w.kg) > 0).map((w) => ({ x: daysBetween(from, w.date), y: Number(w.kg) }));
    if (ws.length < 4 || Math.max(...ws.map((w) => w.x)) - Math.min(...ws.map((w) => w.x)) < 14)
        return null;
    const mx = ws.reduce((a, w) => a + w.x, 0) / ws.length, my = ws.reduce((a, w) => a + w.y, 0) / ws.length;
    const slope = ws.reduce((a, w) => a + (w.x - mx) * (w.y - my), 0) / Math.max(1e-9, ws.reduce((a, w) => a + (w.x - mx) * (w.x - mx), 0));
    const kcal = intake - slope * KCAL_PER_KG;
    if (!isFinite(kcal) || kcal < formula * 0.65 || kcal > formula * 1.5)
        return null;
    return { kcal: Math.round(kcal / 10) * 10, intake: Math.round(intake), days: days.length, weighins: ws.length, weeklyKg: slope * 7 };
}
export function recommend(p, kg) {
    return {
        kcal: p.kcal, p: Math.round(p.protein / 5) * 5, c: Math.round(p.carbs / 5) * 5, f: Math.round(p.fat / 5) * 5, fib: Math.round(p.fiber),
        steps: p.goal === 'gain' ? 7500 : p.goal === 'maintain' ? 8000 : 10000, water_ml: Math.round((kg * 35) / 50) * 50, sleep_min: 480,
    };
}
export function healthyWeightRange(cm) { const m2 = Math.pow(cm / 100, 2); return [18.5 * m2, 24.9 * m2]; }
export function movingAverage(points, days = 7) {
    const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
    return sorted.map((p) => { const from = addDays(p.date, -(days - 1)); const w = sorted.filter((q) => q.date >= from && q.date <= p.date); return { date: p.date, v: w.reduce((a, q) => a + q.v, 0) / w.length }; });
}
export function isoDate(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
export function today() { return isoDate(new Date()); }
export function addDays(iso, n) { const [y, m, d] = iso.split('-').map(Number); return isoDate(new Date(y, m - 1, d + n)); }
export function daysBetween(a, b) { const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number); return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5); }
export function dateRange(from, to) { const out = []; for (let d = from; d <= to; d = addDays(d, 1))
    out.push(d); return out; }
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function fmtDate(iso) { const [, m, d] = iso.split('-').map(Number); return d + ' ' + MN[m - 1]; }
export function fmtDay(iso) { const [y, m, d] = iso.split('-').map(Number); return DN[new Date(y, m - 1, d).getDay()]; }
export function monthName(iso) { return MN[Number(iso.split('-')[1]) - 1]; }
export const DEFAULT_UNITS = { en: 'kcal', w: 'kg', len: 'cm', vol: 'ml', food: 'g' };
export const KJ_PER_KCAL = 4.184, LB_PER_KG = 2.2046226218, CM_PER_IN = 2.54, ML_PER_FLOZ = 29.5735295625;
export const toEnergy = (kcal, u) => (u.en === 'kJ' ? kcal * KJ_PER_KCAL : kcal);
export const fromEnergy = (v, u) => (u.en === 'kJ' ? v / KJ_PER_KCAL : v);
export const toW = (kg, u) => (u.w === 'lb' ? kg * LB_PER_KG : kg);
export const fromW = (v, u) => (u.w === 'lb' ? v / LB_PER_KG : v);
export const toLen = (cm, u) => (u.len === 'in' ? cm / CM_PER_IN : cm);
export const fromLen = (v, u) => (u.len === 'in' ? v * CM_PER_IN : v);
export const toVol = (ml, u) => (u.vol === 'fl oz' ? ml / ML_PER_FLOZ : ml);
export const fromVol = (v, u) => (u.vol === 'fl oz' ? v * ML_PER_FLOZ : v);
export function fmt0(n) { return n == null || isNaN(n) ? '—' : Math.round(n).toLocaleString('en-US'); }
export function fmt1(n) { return n == null || isNaN(n) ? '—' : (Math.round(n * 10) / 10).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
export function fmtX(n) { if (n == null || isNaN(n))
    return '—'; const v = Math.round(n * 10) / 10; return Number.isInteger(v) ? fmt0(v) : fmt1(v); }
export function fmtE(kcal, u) { return kcal == null ? '—' : fmt0(toEnergy(kcal, u)); }
export function fmtHm(min) { return Math.floor(min / 60) + ' h ' + String(Math.round(min % 60)).padStart(2, '0') + ' m'; }
export function uid() {
    const c = globalThis.crypto;
    if (c && c.randomUUID)
        return c.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => { const r = (Math.random() * 16) | 0; return (ch === 'x' ? r : (r & 3) | 8).toString(16); });
}
export function pickDaily(rows, date, field) {
    let best = null;
    const has = (r) => r && !r.deleted && r.date === date && r[field] !== null && r[field] !== undefined && r[field] !== '' && !isNaN(Number(r[field]));
    const rank = (r) => [r.source === 'manual' ? 0 : 1, String(r.synced_at || r.updated_at || '')];
    for (const r of rows || []) {
        if (!has(r))
            continue;
        if (!best) {
            best = r;
            continue;
        }
        const a = rank(r), b = rank(best);
        if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]))
            best = r;
    }
    return best;
}
export function dailyValue(rows, date, field) { const r = pickDaily(rows, date, field); return r ? Number(r[field]) : null; }
export function logStreak(logged, today) {
    let d = logged(today) ? today : addDays(today, -1), days = 0, skipsUsed = 0;
    const skips = [];
    for (let guard = 0; guard < 3660; guard++) {
        if (logged(d)) {
            days++;
            d = addDays(d, -1);
            continue;
        }
        if (skipsUsed < 1 + Math.floor(days / 7) && logged(addDays(d, -1)) && (days > 0 || d >= addDays(today, -1))) {
            skipsUsed++;
            skips.push(d);
            d = addDays(d, -1);
            continue;
        }
        break;
    }
    const recentSkip = skips.some((s) => s >= addDays(today, -6));
    const state = days === 0 ? 'out' : recentSkip ? 'saved' : days >= 7 ? 'fire' : 'going';
    return { days, skips, state, today: logged(today) };
}
