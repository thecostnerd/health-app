/**
 * Smart-scale readings (Eufy and others) that arrive through Apple Health or Health Connect.
 * Every weigh-in becomes its own row whose id is built from the reading's exact local time, so the same reading
 * coming in again (Shortcut, history import, Health Connect) updates one row instead of adding a copy.
 * A reading you deleted stays deleted: its id is remembered as a tombstone and skipped on every later sync.
 * A reading that matches something you typed in by hand that day (within 0.2 kg / 0.3 %) is skipped too.
 */
import * as db from './db.js';

export type Reading = { ms: number; off: number; kg?: number | null; fat?: number | null; lean?: number | null; src?: string };
/** "20261203071512" from a time in the reading's own time zone (offset in minutes). */
export const stamp = (ms: number, off: number) => new Date(ms + off * 60000).toISOString().replace(/[-:T]/g, '').slice(0, 14);
export const localDate = (ms: number, off: number) => new Date(ms + off * 60000).toISOString().slice(0, 10);
export const weightId = (pid: string, tag: string, ts: string) => 'w-' + tag + '-' + pid + '-' + ts;
export const measureId = (pid: string, tag: string, kind: string, ts: string) => 'm-' + tag + '-' + pid + '-' + kind + '-' + ts;
const isSynced = (id: string) => /^[wm]-(hk|hc|ahk)-/.test(String(id));

/** Rows to save for these readings, given every existing row (deleted included). */
export function planRows(pid: string, tag: string, readings: Reading[], weightsRaw: any[], measuresRaw: any[]) {
  const byId: Record<string, any> = {}; weightsRaw.concat(measuresRaw).forEach((r) => (byId[r.id] = r));
  const manualW = weightsRaw.filter((w) => !w.deleted && !isSynced(w.id)), manualM = measuresRaw.filter((m) => !m.deleted && !isSynced(m.id));
  const out = { weights: [] as any[], measures: [] as any[], skippedDeleted: 0, skippedManual: 0, unchanged: 0 };
  const consider = (table: 'weights' | 'measures', row: any, field: string, near: (r: any) => boolean) => {
    const old = byId[row.id];
    if (old && old.deleted) { out.skippedDeleted++; return; }
    if (!old && near(row)) { out.skippedManual++; return; }
    if (old && Math.abs(Number(old[field]) - Number(row[field])) < 1e-6 && old.date === row.date) { out.unchanged++; return; }
    out[table].push(old ? { ...old, ...row } : row);
  };
  for (const r of readings) {
    const ts = stamp(r.ms, r.off), date = localDate(r.ms, r.off), note = r.src ? 'Scale · ' + r.src : 'Scale';
    if (r.kg != null && isFinite(r.kg) && r.kg >= 20 && r.kg <= 400) {
      const kg = Math.round(r.kg * 100) / 100;
      consider('weights', { id: weightId(pid, tag, ts), date, kg, note: note.slice(0, 120) }, 'kg', (x) => manualW.some((w) => w.date === x.date && Math.abs(Number(w.kg) - x.kg) < 0.2));
    }
    if (r.fat != null && isFinite(r.fat)) {
      const v = Math.round((r.fat <= 1 ? r.fat * 100 : r.fat) * 10) / 10;
      if (v > 0 && v < 80) consider('measures', { id: measureId(pid, tag, 'bf', ts), date, site: 'body_fat', value: v }, 'value', (x) => manualM.some((m) => m.site === 'body_fat' && m.date === x.date && Math.abs(Number(m.value) - x.value) < 0.3));
    }
    if (r.lean != null && isFinite(r.lean) && r.lean > 5 && r.lean < 300) {
      consider('measures', { id: measureId(pid, tag, 'lean', ts), date, site: 'lean', value: Math.round(r.lean * 10) / 10 }, 'value', () => false);
    }
  }
  return out;
}

/** Saves the readings for this profile; returns counts for the summary. */
export async function saveReadings(pid: string, tag: string, readings: Reading[]) {
  const [w, m] = await Promise.all([db.allRaw('weights', pid), db.allRaw('measures', pid)]);
  const plan = planRows(pid, tag, readings, w, m);
  await db.saveMany('weights', pid, plan.weights); await db.saveMany('measures', pid, plan.measures);
  return { added: plan.weights.length + plan.measures.length, skippedDeleted: plan.skippedDeleted, skippedManual: plan.skippedManual };
}

/** v0.10.3: rows for one weigh-in read from a scale-app screenshot (or typed in). `when` = local "YYYY-MM-DDTHH:MM".
 *  Same ids for the same time, so saving the same screenshot twice updates instead of doubling. */
export const SHOT_KINDS: [string, string, string, number, number][] = [['body_fat', 'Body fat', '%', 2, 75], ['muscle', 'Muscle mass', 'kg', 5, 200], ['body_water', 'Body water', '%', 20, 85], ['visceral', 'Visceral fat', 'level', 1, 60], ['bone', 'Bone mass', 'kg', 0.5, 10], ['lean', 'Lean body mass', 'kg', 10, 250]];
export function shotRows(pid: string, when: string, v: Record<string, number | null>, who = '') {
  const date = when.slice(0, 10), ts = when.replace(/[-:T]/g, '').slice(0, 12) + '00', note = 'Scale screenshot' + (who ? ' · ' + who : '');
  const weights = v.kg != null && v.kg >= 20 && v.kg <= 300 ? [{ id: weightId(pid, 'eufy', ts), date, kg: Math.round(v.kg * 100) / 100, note }] : [];
  const measures = SHOT_KINDS.filter(([k, , , lo, hi]) => v[k] != null && (v[k] as number) >= lo && (v[k] as number) <= hi).map(([k]) => ({ id: measureId(pid, 'eufy', k, ts), date, site: k, value: Math.round((v[k] as number) * 10) / 10 }));
  return { weights, measures };
}
