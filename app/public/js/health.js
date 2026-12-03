import * as db from './db.js';
import * as C from './calc.js';
import { startOfDayAgo, bucketsByDay, sleepNights, sourceLabel } from './healthcore.js';
import { saveReadings } from './bodyreadings.js';
const cap = () => window.Capacitor;
export const isNative = () => !!(cap() && typeof cap().isNativePlatform === 'function' && cap().isNativePlatform());
export const platform = () => (isNative() ? cap().getPlatform() : 'web');
let plugin = null;
export function plug() {
    if (!plugin && isNative())
        plugin = typeof cap().registerPlugin === 'function' ? cap().registerPlugin('Health') : cap().Plugins && cap().Plugins.Health;
    return plugin;
}
export const READ_TYPES = () => (platform() === 'ios' ? ['steps', 'distance', 'calories', 'exerciseTime', 'sleep', 'weight', 'bodyFat'] : ['steps', 'distance', 'calories', 'sleep', 'weight', 'bodyFat']);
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
    return r;
}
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
        for (const n of sleepNights(sleepSamples, plat === 'android' ? 'garmin' : '')) {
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
        await db.setMeta(lastKey(pid), now);
        return { days, stepDays, sleepNights: nights, scale, errors, at: now };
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
