// Reads Apple Health (iPhone, Apple Watch) or Health Connect (Android, Garmin) through the native app's
// Health plugin (@capgo/capacitor-health, registered as "Health") and stores one row per day.
// In the browser/PWA there is no plugin, so nothing is read and nothing is ever made up.
import * as db from './db.js';
import * as C from './calc.js';
import { startOfDayAgo, bucketsByDay, sleepNights, sourceLabel } from './healthcore.js';

const cap = () => (window as any).Capacitor;
export const isNative = () => !!(cap() && typeof cap().isNativePlatform === 'function' && cap().isNativePlatform());
export const platform = (): 'ios' | 'android' | 'web' => (isNative() ? cap().getPlatform() : 'web');
let plugin: any = null;
export function plug() {
  if (!plugin && isNative()) plugin = typeof cap().registerPlugin === 'function' ? cap().registerPlugin('Health') : cap().Plugins && cap().Plugins.Health;
  return plugin;
}
export const READ_TYPES = () => (platform() === 'ios' ? ['steps', 'distance', 'calories', 'exerciseTime', 'sleep'] : ['steps', 'distance', 'calories', 'sleep']);
export const NAME = () => (platform() === 'ios' ? 'Apple Health' : 'Health Connect');

export async function availability(): Promise<{ available: boolean; reason?: string }> {
  if (!isNative()) return { available: false, reason: 'web' };
  try { return await plug().isAvailable(); } catch (e: any) { return { available: false, reason: String(e && e.message || e) }; }
}
export const enabledKey = (pid: string) => 'health:on:' + pid;
export const lastKey = (pid: string) => 'health:last:' + pid;

export async function connect(pid: string) {
  const r = await plug().requestAuthorization({ read: READ_TYPES(), write: [] });
  await db.setMeta(enabledKey(pid), true);
  return r;
}
export async function disconnect(pid: string) { await db.setMeta(enabledKey(pid), false); }

export interface SyncSummary { days: number; stepDays: number; sleepNights: number; errors: string[]; at: string }
let running: Promise<SyncSummary> | null = null;

/** Read the last few days (30 on the first run) and upsert activity_daily / sleep_daily rows that changed. */
export function syncHealth(pid: string, opts: { days?: number } = {}): Promise<SyncSummary> {
  if (running) return running;
  running = (async () => {
    const H = plug(); if (!H) throw new Error('not_native');
    const last = await db.meta<string>(lastKey(pid));
    const since = last ? Math.ceil((Date.now() - Date.parse(last)) / 864e5) : 0;
    const days = opts.days || (last ? Math.min(60, Math.max(3, since + 2)) : 30);
    const start = startOfDayAgo(days - 1), end = new Date().toISOString(), errors: string[] = [];
    const agg = async (dataType: string) => {
      try { const r = await H.queryAggregated({ dataType, startDate: start, endDate: end, bucket: 'day', aggregation: 'sum' }); return bucketsByDay(r && r.samples); }
      catch (e: any) { errors.push(dataType + ': ' + String(e && e.message || e)); return {} as Record<string, number>; }
    };
    const steps = await agg('steps'), dist = await agg('distance'), kcal = await agg('calories');
    const ex = platform() === 'ios' ? await agg('exerciseTime') : {};
    let sleepSamples: any[] = [];
    try { const r = await H.readSamples({ dataType: 'sleep', startDate: startOfDayAgo(days), endDate: end, limit: 3000, ascending: true }); sleepSamples = (r && r.samples) || []; }
    catch (e: any) { errors.push('sleep: ' + String(e && e.message || e)); }

    const plat = platform(), tag = plat === 'ios' ? 'apple' : 'hc', now = new Date().toISOString();
    const existing: Record<string, any> = {};
    (await db.all('activity_daily', pid)).concat(await db.all('sleep_daily', pid)).forEach((r) => (existing[r.id] = r));
    const same = (a: any, b: any, keys: string[]) => a && keys.every((k) => (a[k] == null || a[k] === '' ? null : Number(a[k])) === (b[k] == null ? null : Number(b[k])));
    const r0 = (v: number | undefined) => (v == null ? null : Math.round(v));
    let stepDays = 0, nights = 0;
    for (const d of C.dateRange(C.addDays(C.today(), -(days - 1)), C.today())) {
      const row: any = { id: 'act-' + tag + '-' + pid + '-' + d, date: d, source: plat === 'ios' ? 'apple' : 'health_connect', steps: r0(steps[d]), distance_m: r0(dist[d]), active_kcal: r0(kcal[d]), exercise_min: r0(ex[d]) };
      if (row.steps == null && row.distance_m == null && row.active_kcal == null) continue;
      if (!row.steps && !row.distance_m && !row.active_kcal && !row.exercise_min) continue;   // nothing recorded that day
      stepDays++;
      const old = existing[row.id];
      if (same(old, row, ['steps', 'distance_m', 'active_kcal', 'exercise_min']) && !(old && old.deleted)) continue;
      await db.save('activity_daily', pid, { ...(old || {}), ...row, synced_at: now, deleted: false });
    }
    for (const n of sleepNights(sleepSamples, plat === 'android' ? 'garmin' : '')) {
      if (n.date < C.addDays(C.today(), -(days - 1))) continue;
      const row: any = { id: 'slp-' + tag + '-' + pid + '-' + n.date, date: n.date, source: sourceLabel(plat, n.source), asleep_min: n.asleep_min, deep_min: n.deep_min, rem_min: n.rem_min, light_min: n.light_min, awake_min: n.awake_min, bed_at: n.bed_at, wake_at: n.wake_at };
      nights++;
      const old = existing[row.id];
      if (same(old, row, ['asleep_min', 'deep_min', 'rem_min', 'light_min', 'awake_min']) && old.bed_at === row.bed_at) continue;
      await db.save('sleep_daily', pid, { ...(old || {}), ...row, synced_at: now, deleted: false });
    }
    await db.setMeta(lastKey(pid), now);
    return { days, stepDays, sleepNights: nights, errors, at: now };
  })();
  return running.finally(() => { running = null; });
}

/** Sync when the app opens or comes back to the front, at most every 10 minutes. */
export async function autoSync(pid: string, force = false) {
  if (!isNative() || !(await db.meta(enabledKey(pid)))) return null;
  const last = await db.meta<string>(lastKey(pid));
  if (!force && last && Date.now() - Date.parse(last) < 10 * 60000) return null;
  try { return await syncHealth(pid); } catch (e) { return null; }
}
