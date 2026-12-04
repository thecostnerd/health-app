import * as db from './db.js';
import * as C from './calc.js';
import { startOfDayAgo, bucketsByDay, sleepNights, sourceLabel } from './healthcore.js';
import { saveReadings } from './bodyreadings.js';
import { stressForDay } from './stress.js';
const cap = () => window.Capacitor;
export const isNative = () => !!(cap() && typeof cap().isNativePlatform === 'function' && cap().isNativePlatform());
export const platform = () => (isNative() ? cap().getPlatform() : 'web');
let plugin = null;
export function plug() {
    if (!plugin && isNative())
        plugin = typeof cap().registerPlugin === 'function' ? cap().registerPlugin('Health') : cap().Plugins && cap().Plugins.Health;
    return plugin;
}
export const READ_TYPES = () => (platform() === 'ios' ? ['steps', 'distance', 'calories', 'exerciseTime', 'sleep', 'weight', 'bodyFat', 'heartRate', 'restingHeartRate'] : ['steps', 'distance', 'calories', 'sleep', 'weight', 'bodyFat', 'heartRate', 'restingHeartRate']);
export const NAME = () => (platform() === 'ios' ? 'Apple Health' : 'Health Connect');
export async function availability() {
    if (!isNative())
        return { available: false, reason: 'web' };
    try {
        return await plug().isAvailable();
    }
    catch (e) {
        return { available: false, reason: String(e && e.message || e) };
    }
}
export const enabledKey = (pid) => 'health:on:' + pid;
export const lastKey = (pid) => 'health:last:' + pid;
export async function connect(pid) {
    const r = await plug().requestAuthorization({ read: READ_TYPES(), write: [] });
    await db.setMeta(enabledKey(pid), true);
    await db.setMeta(permKey(pid), PERM_V);
    return r;
}
const PERM_V = 2, permKey = (pid) => 'health:perm:' + pid;
export async function needsReauth(pid) { return !!(await db.meta(enabledKey(pid))) && (await db.meta(permKey(pid))) !== PERM_V; }
export async function disconnect(pid) { await db.setMeta(enabledKey(pid), false); }
let running = null;
export function syncHealth(pid, opts = {}) {
    if (running)
        return running;
    running = (async () => {
        const H = plug();
        if (!H)
            throw new Error('not_native');
        const last = await db.meta(lastKey(pid));
        const since = last ? Math.ceil((Date.now() - Date.parse(last)) / 864e5) : 0;
        const days = opts.days || (last ? Math.min(60, Math.max(3, since + 2)) : 30);
        const start = startOfDayAgo(days - 1), end = new Date().toISOString(), errors = [];
        const agg = async (dataType) => {
            try {
                const r = await H.queryAggregated({ dataType, startDate: start, endDate: end, bucket: 'day', aggregation: 'sum' });
                return bucketsByDay(r && r.samples);
            }
            catch (e) {
                errors.push(dataType + ': ' + String(e && e.message || e));
                return {};
            }
        };
        const steps = await agg('steps'), dist = await agg('distance'), kcal = await agg('calories');
        const ex = platform() === 'ios' ? await agg('exerciseTime') : {};
        let sleepSamples = [];
        try {
            const r = await H.readSamples({ dataType: 'sleep', startDate: startOfDayAgo(days), endDate: end, limit: 3000, ascending: true });
            sleepSamples = (r && r.samples) || [];
        }
        catch (e) {
            errors.push('sleep: ' + String(e && e.message || e));
        }
        const plat = platform(), tag = plat === 'ios' ? 'apple' : 'hc', now = new Date().toISOString();
        const existing = {};
        (await db.all('activity_daily', pid)).concat(await db.all('sleep_daily', pid)).forEach((r) => (existing[r.id] = r));
        const same = (a, b, keys) => a && keys.every((k) => (a[k] == null || a[k] === '' ? null : Number(a[k])) === (b[k] == null ? null : Number(b[k])));
        const r0 = (v) => (v == null ? null : Math.round(v));
        let stepDays = 0, nights = 0;
        const nightList = sleepNights(sleepSamples, plat === 'android' ? 'garmin' : '');
        for (const d of C.dateRange(C.addDays(C.today(), -(days - 1)), C.today())) {
            const row = { id: 'act-' + tag + '-' + pid + '-' + d, date: d, source: plat === 'ios' ? 'apple' : 'health_connect', steps: r0(steps[d]), distance_m: r0(dist[d]), active_kcal: r0(kcal[d]), exercise_min: r0(ex[d]) };
            if (row.steps == null && row.distance_m == null && row.active_kcal == null)
                continue;
            if (!row.steps && !row.distance_m && !row.active_kcal && !row.exercise_min)
                continue;
            stepDays++;
            const old = existing[row.id];
            if (same(old, row, ['steps', 'distance_m', 'active_kcal', 'exercise_min']) && !(old && old.deleted))
                continue;
            await db.save('activity_daily', pid, { ...(old || {}), ...row, synced_at: now, deleted: false });
        }
        for (const n of nightList) {
            if (n.date < C.addDays(C.today(), -(days - 1)))
                continue;
            const row = { id: 'slp-' + tag + '-' + pid + '-' + n.date, date: n.date, source: sourceLabel(plat, n.source), asleep_min: n.asleep_min, deep_min: n.deep_min, rem_min: n.rem_min, light_min: n.light_min, awake_min: n.awake_min, bed_at: n.bed_at, wake_at: n.wake_at };
            nights++;
            const old = existing[row.id];
            if (same(old, row, ['asleep_min', 'deep_min', 'rem_min', 'light_min', 'awake_min']) && old.bed_at === row.bed_at)
                continue;
            await db.save('sleep_daily', pid, { ...(old || {}), ...row, synced_at: now, deleted: false });
        }
        let scale = 0;
        try {
            const readS = async (dataType) => { try {
                const r = await H.readSamples({ dataType, startDate: startOfDayAgo(Math.max(days, 14)), endDate: end, limit: 2000, ascending: true });
                return (r && r.samples) || [];
            }
            catch (e) {
                errors.push(dataType + ': ' + String((e && e.message) || e));
                return [];
            } };
            const ws = await readS('weight'), fs = await readS('bodyFat'), by = {};
            const put = (list, f) => list.forEach((x) => { const ms = Date.parse(x.startDate || x.endDate); const v = Number(x.value); if (isNaN(ms) || !isFinite(v))
                return; const k = String(ms); by[k] = by[k] || { ms, off: -new Date(ms).getTimezoneOffset(), src: x.sourceName || '' }; by[k][f] = v; });
            put(ws, 'kg');
            put(fs, 'fat');
            scale = (await saveReadings(pid, plat === 'ios' ? 'hk' : 'hc', Object.values(by))).added;
        }
        catch (e) {
            errors.push('scale: ' + String((e && e.message) || e));
        }
        let stressDays = 0;
        try {
            stressDays = await syncStress(H, pid, tag, plat, Math.min(days, 30), nightList, errors, now);
        }
        catch (e) {
            errors.push('stress: ' + String((e && e.message) || e));
        }
        await db.setMeta(lastKey(pid), now);
        return { days, stepDays, sleepNights: nights, scale, stressDays, errors, at: now };
    })();
    return running.finally(() => { running = null; });
}
export async function autoSync(pid, force = false) {
    if (!isNative() || !(await db.meta(enabledKey(pid))))
        return null;
    const last = await db.meta(lastKey(pid));
    if (!force && last && Date.now() - Date.parse(last) < 10 * 60000)
        return null;
    try {
        return await syncHealth(pid);
    }
    catch (e) {
        return null;
    }
}
async function syncStress(H, pid, tag, plat, days, nights, errors, now) {
    const rows = (await db.all('stress_daily', pid)).filter((r) => !r.deleted);
    const byDate = {};
    rows.forEach((r) => { if (!byDate[r.date] || String(r.synced_at || '') > String(byDate[r.date].synced_at || ''))
        byDate[r.date] = r; });
    const spans = nights.map((n) => [Date.parse(n.bed_at), Date.parse(n.wake_at)]).filter(([b, w]) => !isNaN(b) && !isNaN(w) && w > b);
    (await db.all('sleep_daily', pid)).forEach((n) => { const b = Date.parse(n.bed_at), w = Date.parse(n.wake_at); if (!n.deleted && !isNaN(b) && !isNaN(w) && w > b && !spans.some((x) => Math.abs(x[0] - b) < 60000))
        spans.push([b, w]); });
    const read = async (dataType, a, b, limit) => { try {
        const r = await H.readSamples({ dataType, startDate: new Date(a).toISOString(), endDate: new Date(b).toISOString(), limit, ascending: true });
        return (r && r.samples) || [];
    }
    catch (e) {
        if (!errors.some((x) => x.startsWith(dataType)))
            errors.push(dataType + ': ' + String((e && e.message) || e));
        return [];
    } };
    let saved = 0;
    for (const d of C.dateRange(C.addDays(C.today(), -(days - 1)), C.today())) {
        const [y, m, dd] = d.split('-').map(Number), t0 = new Date(y, m - 1, dd).getTime(), t1 = new Date(y, m - 1, dd + 1).getTime();
        const hrRaw = await read('heartRate', t0, t1, 5000);
        if (!hrRaw.length)
            continue;
        const hr = hrRaw.map((x) => ({ t: Date.parse(x.startDate || x.endDate), bpm: Number(x.value) })).filter((x) => !isNaN(x.t) && x.bpm > 25 && x.bpm < 230);
        const steps = (await read('steps', t0, t1, 5000)).map((x) => ({ s: Date.parse(x.startDate), e: Date.parse(x.endDate || x.startDate), n: Number(x.value) })).filter((x) => !isNaN(x.s) && isFinite(x.n));
        const rh = (await read('restingHeartRate', t0, t1, 50)).map((x) => Number(x.value)).filter((v) => v > 25 && v < 150);
        const history = Object.keys(byDate).filter((k) => k < d).sort().slice(-30).map((k) => ({ rhr: num(byDate[k].rhr), sleep_hr: num(byDate[k].sleep_hr), still_hr: num(byDate[k].still_hr) }));
        const out = stressForDay(d, t0, hr, steps, spans.filter(([b, w]) => w > t0 - 864e5 && b < t1), rh.length ? rh[rh.length - 1] : null, history);
        const old = byDate[d], row = { ...(old || {}), id: 'str-' + tag + '-' + pid + '-' + d, source: plat === 'ios' ? 'apple' : 'health_connect', ...out, synced_at: now, deleted: false };
        byDate[d] = row;
        if (old && old.blocks === row.blocks && num(old.score) === num(row.score) && num(old.rhr) === num(row.rhr))
            continue;
        await db.save('stress_daily', pid, row);
        saved++;
    }
    return saved;
}
const num = (v) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
