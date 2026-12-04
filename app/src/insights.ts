/* v0.11 helpers for Today and the Food log: Next up, Log again, Worth knowing, Weekly recap. Pure functions, worked out on the phone. */
import * as C from './calc.js';
import { dayMood, happyDay, type MoodKey } from './mood.js';

const W: Record<string, number> = { Breakfast: 0.25, Lunch: 0.35, Snacks: 0.1, Dinner: 0.3 };
const ENDS: [string, number][] = [['Breakfast', 10.5], ['Lunch', 14.5], ['Snacks', 17.5], ['Dinner', 21.5]];
const live = (rows: any[]) => (rows || []).filter((r) => !r.deleted);

/** Most-logged foods for a meal over the last `days` days (newest entry kept as the template). Skips ones already in `exclude`. */
export function frequentFoods(diary: any[], meal: string, today: string, n = 3, days = 30, exclude: string[] = []) {
  const from = C.addDays(today, -days), by: Record<string, { e: any; n: number }> = {};
  live(diary).forEach((e) => { if (e.meal !== meal || e.date < from || e.date > today) return; const k = e.food_id || 'q:' + String(e.name).toLowerCase(); const cur = by[k];
    if (!cur) by[k] = { e, n: 1 }; else { cur.n++; if (String(e.logged_at) > String(cur.e.logged_at)) cur.e = e; } });
  return Object.keys(by).filter((k) => !exclude.includes(k)).map((k) => by[k]).sort((a, b) => b.n - a.n || String(b.e.logged_at).localeCompare(String(a.e.logged_at))).slice(0, n).map((x) => x.e);
}
export const foodKey = (e: any) => e.food_id || 'q:' + String(e.name).toLowerCase();

/** The next meal still to log today, with a rough share of what's left. null when there's nothing sensible to suggest. */
export function nextUp(day: any[], hour: number, kcalLeft: number, proteinLeft: number) {
  const done = new Set(day.map((e) => e.meal));
  const ahead = ENDS.filter(([m, end]) => !done.has(m) && hour < end && !(m === 'Snacks' && hour < 12));
  const main = ahead.find(([m]) => m !== 'Snacks') || ahead[0];
  if (!main) return null;
  const meal = main[0], share = W[meal] / ahead.reduce((a, [m]) => a + W[m], 0);
  return { meal, kcal: kcalLeft > 0 ? Math.max(0, Math.round((kcalLeft * share) / 10) * 10) : 0, protein: Math.max(0, Math.round(proteinLeft)) };
}

export interface Insight { k: string; icon: string; tone: string; title: string; text: string; score: number }
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dowOf = (d: string) => { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).getDay(); };

/** 2–3 plain-language patterns from the last 30 days, strongest first. */
export function insights(I: { diary: any[]; targetsOn: (d: string) => any; sleep: any[]; activity: any[]; stress: any[]; today: string }, n = 3): Insight[] {
  const from = C.addDays(I.today, -30), out: Insight[] = [];
  const diary = live(I.diary).filter((e) => e.date >= from && e.date < I.today);
  const by: Record<string, any[]> = {}; diary.forEach((e) => (by[e.date] = by[e.date] || []).push(e));
  const days = Object.keys(by).sort(), tot = (d: string) => C.sumNut(by[d]);
  // Weekends vs weekdays
  const we = days.filter((d) => [0, 6].includes(dowOf(d))), wd = days.filter((d) => ![0, 6].includes(dowOf(d)));
  if (we.length >= 3 && wd.length >= 6) { const diff = avg(we.map((d) => tot(d).kcal)) - avg(wd.map((d) => tot(d).kcal));
    if (Math.abs(diff) >= 150) { let big = '', bigD = 0; [6, 0].forEach((dw) => ['Breakfast', 'Lunch', 'Dinner', 'Snacks'].forEach((m) => { const a = avg(days.filter((d) => dowOf(d) === dw).map((d) => C.sumNut(by[d].filter((e) => e.meal === m)).kcal)), b = avg(wd.map((d) => C.sumNut(by[d].filter((e) => e.meal === m)).kcal)); if (a - b > bigD) { bigD = a - b; big = DOW[dw] + ' ' + m.toLowerCase(); } }));
      out.push({ k: 'weekend', icon: 'bowl', tone: '#FFEDD5', title: 'Weekends run ' + C.fmt0(Math.abs(diff)) + ' kcal ' + (diff > 0 ? 'higher' : 'lower') + '.', text: diff > 0 && big ? ' ' + big.charAt(0).toUpperCase() + big.slice(1) + ' is usually the big one.' : '', score: Math.abs(diff) / 50 }); } }
  // Sleep after active days (a night is dated by the morning you wake up)
  const sleepOn = (d: string) => C.dailyValue(I.sleep, d, 'asleep_min'), stepsOn = (d: string) => C.dailyValue(I.activity, d, 'steps');
  const pairs = C.dateRange(from, C.addDays(I.today, -1)).map((d) => [stepsOn(d), sleepOn(C.addDays(d, 1))]).filter(([s, z]) => s != null && z != null) as number[][];
  const hi = pairs.filter(([s]) => s >= 8000).map((p) => p[1]), lo = pairs.filter(([s]) => s < 8000).map((p) => p[1]);
  if (hi.length >= 4 && lo.length >= 4) { const diff = avg(hi) - avg(lo); if (Math.abs(diff) >= 20) out.push({ k: 'sleepsteps', icon: 'moon', tone: '#E0E7FF', title: 'You sleep ' + Math.round(Math.abs(diff)) + ' min ' + (diff > 0 ? 'longer' : 'less') + '</b> after days with 8,000+ steps.', text: '', score: Math.abs(diff) / 8 }); }
  // Protein by meal
  const pm = ['Breakfast', 'Lunch', 'Dinner'].map((m) => { const ds = days.filter((d) => by[d].some((e) => e.meal === m)); return { m, n: ds.length, p: avg(ds.map((d) => C.sumNut(by[d].filter((e) => e.meal === m)).p)) }; }).filter((x) => x.n >= 5);
  if (pm.length >= 2) { const low = pm.slice().sort((a, b) => a.p - b.p)[0], tg = Number(I.targetsOn(I.today).p) || 0;
    if (low.p < 15 && tg > 0) out.push({ k: 'protein', icon: 'drum', tone: '#FCE7F3', title: 'Protein is lowest at ' + low.m.toLowerCase() + '</b> (' + Math.round(low.p) + ' g on average).', text: ' An egg adds about 6 g, a glass of milk about 8 g.', score: (15 - low.p) / 2 + 3 }); }
  // Fiber
  const fibDays = days.filter((d) => Number(I.targetsOn(d).fib) > 0);
  if (fibDays.length >= 7) { const hit = fibDays.filter((d) => tot(d).fib >= Number(I.targetsOn(d).fib)).length;
    if (hit / fibDays.length < 0.3) out.push({ k: 'fiber', icon: 'leaf', tone: '#DCFCE7', title: 'Fiber reached your target on ' + hit + ' of ' + fibDays.length + ' days.', text: ' Saba, kamote, monggo and pechay are easy ways to add some.', score: 4 + (1 - hit / fibDays.length) * 3 }); }
  // Late eating
  const timed = diary.filter((e) => { const t = Date.parse(String(e.logged_at || '')); return !isNaN(t) && C.isoDate(new Date(t)) === e.date; });
  if (timed.length >= 20) { const all = timed.reduce((a, e) => a + (Number(e.kcal) || 0), 0), late = timed.filter((e) => new Date(Date.parse(e.logged_at)).getHours() >= 20).reduce((a, e) => a + (Number(e.kcal) || 0), 0);
    if (all > 0 && late / all >= 0.3) out.push({ k: 'late', icon: 'clock', tone: '#EDE9FE', title: 'About ' + Math.round((late / all) * 100) + '% of your calories are logged after 8 pm.', text: ' An earlier dinner often helps sleep, too.', score: (late / all) * 10 }); }
  // Stress after short nights
  const sp = C.dateRange(from, C.addDays(I.today, -1)).map((d) => [sleepOn(d), C.dailyValue(I.stress, d, 'score')]).filter(([z, s]) => z != null && s != null) as number[][];
  const short = sp.filter(([z]) => z < 360).map((p) => p[1]), good = sp.filter(([z]) => z >= 420).map((p) => p[1]);
  if (short.length >= 3 && good.length >= 3) { const diff = avg(short) - avg(good); if (diff >= 8) out.push({ k: 'stresssleep', icon: 'heart', tone: '#CCFBF1', title: 'Stress runs ' + Math.round(diff) + ' points higher</b> after nights under 6 hours.', text: '', score: diff / 3 }); }
  return out.sort((a, b) => b.score - a.score).slice(0, n).map((x) => ({ ...x, title: x.title.includes('</b>') ? x.title : x.title + '</b>' }));
}

export interface Recap { start: string; end: string; logged: number; moods: (MoodKey | null)[]; onTrack: number; avgKcal: number | null; budget: number; avgP: number | null; dP: number | null; avgSteps: number | null; dSteps: number | null; avgSleep: number | null; best: { date: string; kcal: number; p: number; steps: number | null } | null; tip: string }
/** Monday-start week: weekStart(d) gives the Monday on or before d. */
export const weekStart = (d: string) => C.addDays(d, -((dowOf(d) + 6) % 7));
export function weeklyRecap(I: { diary: any[]; targetsOn: (d: string) => any; activity: any[]; sleepScores: Record<string, any>; start: string }): Recap {
  const days = C.dateRange(I.start, C.addDays(I.start, 6)), prev = C.dateRange(C.addDays(I.start, -7), C.addDays(I.start, -1));
  const by: Record<string, any[]> = {}; live(I.diary).forEach((e) => (by[e.date] = by[e.date] || []).push(e));
  const t = (d: string) => (by[d] ? C.sumNut(by[d]) : null);
  const moods = days.map((d) => { const x = t(d); return x ? dayMood(x.kcal, Number(I.targetsOn(d).kcal) || 0) : null; });
  const logged = days.filter((d) => by[d]), plog = prev.filter((d) => by[d]);
  const avgOf = (ds: string[], f: (d: string) => number | null) => { const v = ds.map(f).filter((x) => x != null) as number[]; return v.length ? avg(v) : null; };
  const avgP = avgOf(logged, (d) => t(d)!.p), pP = avgOf(plog, (d) => t(d)!.p);
  const st = (d: string) => C.dailyValue(I.activity, d, 'steps'), avgSteps = avgOf(days, st), pSteps = avgOf(prev, st);
  const avgSleep = avgOf(days, (d) => (I.sleepScores[d] ? I.sleepScores[d].score : null));
  const happy = logged.filter((d, i) => happyDay(moods[days.indexOf(d)]));
  const pick = (happy.length ? happy : logged).slice().sort((a, b) => (happy.length ? t(b)!.p - t(a)!.p : Math.abs(t(a)!.kcal - Number(I.targetsOn(a).kcal)) - Math.abs(t(b)!.kcal - Number(I.targetsOn(b).kcal))))[0];
  const overs = days.map((d, i) => ({ d, over: moods[i] === 'over' || moods[i] === 'wayover' ? t(d)!.kcal - Number(I.targetsOn(d).kcal) : 0 })).filter((x) => x.over > 0).sort((a, b) => b.over - a.over);
  const lows = days.filter((d, i) => moods[i] === 'low');
  const tip = overs.length ? DOW[dowOf(overs[0].d)] + ' was your toughest day. Planning it ahead in the Meal plan could help.' : lows.length >= 2 ? 'A few days ended well under budget. Regular meals keep energy steady.' : happy.length >= 5 ? 'A great week. Keep doing what you’re doing.' : 'Logging every day gives you the clearest picture.';
  return { start: I.start, end: days[6], logged: logged.length, moods, onTrack: happy.length, avgKcal: avgOf(logged, (d) => t(d)!.kcal), budget: Number(I.targetsOn(days[6]).kcal) || 0, avgP, dP: avgP != null && pP != null ? avgP - pP : null, avgSteps, dSteps: avgSteps != null && pSteps ? (avgSteps - pSteps) / pSteps : null, avgSleep,
    best: pick ? { date: pick, kcal: t(pick)!.kcal, p: t(pick)!.p, steps: st(pick) } : null, tip };
}
