import * as C from './calc.js';
export const SHAPES = {
    sleepy: { k: 8, amp: 0, waves: 0, eyes: 'closed' }, ontrack: { k: 30, amp: 0, waves: 0, eyes: 'open' }, behind: { k: 3, amp: 0, waves: 0, eyes: 'open' },
    low: { k: -18, amp: 0, waves: 0, eyes: 'sad' }, near: { k: 22, amp: 0, waves: 0, eyes: 'happy' }, nailed: { k: 34, amp: 0, waves: 0, eyes: 'happy', sparkle: true },
    over: { k: 10, amp: 4, waves: 3, eyes: 'oops' }, wayover: { k: 4, amp: 8, waves: 4, eyes: 'dizzy' },
};
export const MOOD_NAMES = { sleepy: 'Not started', ontrack: 'On track', behind: 'A bit behind', low: 'Running low', near: 'Almost there', nailed: 'Nailed it', over: 'A little over', wayover: 'Way over' };
export const DEFAULT_CURVE = [[0, 0], [7, 0], [9, 0.25], [11, 0.3], [12, 0.32], [13.5, 0.6], [15, 0.66], [17, 0.7], [18, 0.72], [20, 0.95], [23, 1], [24, 1]];
const MEAL_HOUR = { Breakfast: 8, Lunch: 12.5, Snacks: 15.5, Dinner: 19, Other: 15 };
export function entryHour(e) {
    const t = Date.parse(String(e.logged_at || ''));
    if (!isNaN(t)) {
        const d = new Date(t);
        if (C.isoDate(d) === e.date)
            return d.getHours() + d.getMinutes() / 60;
    }
    return MEAL_HOUR[e.meal] != null ? MEAL_HOUR[e.meal] : 15;
}
export function usualCurve(diary, today, days = 14) {
    const from = C.addDays(today, -days), by = {};
    (diary || []).forEach((e) => { if (!e.deleted && e.date >= from && e.date < today && Number(e.kcal) > 0)
        (by[e.date] = by[e.date] || []).push(e); });
    const good = Object.keys(by).filter((d) => by[d].length >= 2);
    if (good.length < 5)
        return { pts: DEFAULT_CURVE, learned: false, n: good.length };
    const acc = new Array(25).fill(0);
    good.forEach((d) => { const tot = by[d].reduce((a, e) => a + Number(e.kcal), 0); for (let h = 0; h <= 24; h++)
        acc[h] += by[d].filter((e) => entryHour(e) <= h).reduce((a, e) => a + Number(e.kcal), 0) / tot; });
    const pts = acc.map((v, h) => [h, v / good.length]);
    for (let i = 1; i < pts.length; i++)
        pts[i][1] = Math.max(pts[i][1], pts[i - 1][1]);
    return { pts, learned: true, n: good.length };
}
export function shareAt(pts, hour) {
    if (hour <= pts[0][0])
        return pts[0][1];
    for (let i = 1; i < pts.length; i++)
        if (hour <= pts[i][0]) {
            const [a, b] = [pts[i - 1], pts[i]];
            return a[1] + ((b[1] - a[1]) * (hour - a[0])) / (b[0] - a[0] || 1);
        }
    return pts[pts.length - 1][1];
}
export const clockLabel = (hour) => { const h = Math.floor(hour), m = Math.round((hour - h) * 60) >= 30 ? 30 : 0, hh = h % 12 || 12; return hh + (m ? ':30' : '') + (h < 12 ? ' am' : ' pm'); };
export function moodNow(eaten, budget, hour, pts, fmt = (k) => C.fmt0(k) + ' kcal') {
    const r = budget > 0 ? eaten / budget : 0, left = budget - eaten, t = clockLabel(hour);
    const mk = (key, tag, tip = '', tone = '') => ({ key, ...SHAPES[key], sparkle: !!SHAPES[key].sparkle, tag, tip, tone });
    if (r > 1.1)
        return mk('wayover', 'Over by ' + fmt(-left), 'Big day! Tomorrow starts fresh at ' + fmt(budget) + '.', 'bad');
    if (r > 1.03)
        return mk('over', 'A little over', 'No stress. One day doesn’t undo your week.', 'bad');
    if (hour >= 18 && r >= 0.97)
        return mk('nailed', 'Nailed it!');
    if (r >= 1)
        return mk('near', 'At your budget');
    if (r >= 0.9)
        return mk('near', 'Almost there');
    const exp = shareAt(pts, hour);
    if (exp < 0.05)
        return r > 0 ? mk('ontrack', 'Good start') : mk('sleepy', 'Good morning · ' + (hour < 11 ? 'breakfast time' : 'nothing logged yet'));
    const pace = r / exp;
    if ((hour >= 20 && r < 0.6 && exp >= 0.85) || (hour >= 14 && pace < 0.5))
        return mk('low', 'Running low for ' + t, 'You still have ' + fmt(left) + '. Have a proper meal. Eating too little backfires.', 'low');
    if (pace < 0.75)
        return mk('behind', 'A bit behind for ' + t, hour < 12 ? 'Breakfast looks light. A snack keeps you steady.' : 'Looks light so far. A snack keeps you steady.');
    return mk('ontrack', 'On track for ' + t);
}
export function dayMood(eaten, budget, logged = true) {
    if (!logged || !(budget > 0))
        return null;
    const r = eaten / budget;
    return r > 1.1 ? 'wayover' : r > 1.03 ? 'over' : r >= 0.97 ? 'nailed' : r >= 0.85 ? 'ontrack' : r >= 0.6 ? 'behind' : 'low';
}
export const dotClass = (m) => (m == null ? '' : m === 'nailed' || m === 'ontrack' || m === 'near' ? 'ok' : m === 'over' ? 'bit' : m === 'wayover' ? 'over' : 'lo');
export const happyDay = (m) => m === 'nailed' || m === 'ontrack';
export function pastMood(eaten, budget, fmt = (k) => C.fmt0(k) + ' kcal') {
    const key = dayMood(eaten, budget, eaten > 0) || 'sleepy';
    const tag = { sleepy: 'Nothing logged', ontrack: 'On track', behind: 'Ended a bit low', low: 'Ended low', near: 'Almost there', nailed: 'Nailed it', over: 'A little over', wayover: 'Over by ' + fmt(eaten - budget) };
    return { key, ...SHAPES[key], sparkle: !!SHAPES[key].sparkle, tag: tag[key], tip: '', tone: key === 'over' || key === 'wayover' ? 'bad' : key === 'low' ? 'low' : '' };
}
