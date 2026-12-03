import * as db from './db.js';
export const stamp = (ms, off) => new Date(ms + off * 60000).toISOString().replace(/[-:T]/g, '').slice(0, 14);
export const localDate = (ms, off) => new Date(ms + off * 60000).toISOString().slice(0, 10);
export const weightId = (pid, tag, ts) => 'w-' + tag + '-' + pid + '-' + ts;
export const measureId = (pid, tag, kind, ts) => 'm-' + tag + '-' + pid + '-' + kind + '-' + ts;
const isSynced = (id) => /^[wm]-(hk|hc|ahk)-/.test(String(id));
export function planRows(pid, tag, readings, weightsRaw, measuresRaw) {
    const byId = {};
    weightsRaw.concat(measuresRaw).forEach((r) => (byId[r.id] = r));
    const manualW = weightsRaw.filter((w) => !w.deleted && !isSynced(w.id)), manualM = measuresRaw.filter((m) => !m.deleted && !isSynced(m.id));
    const out = { weights: [], measures: [], skippedDeleted: 0, skippedManual: 0, unchanged: 0 };
    const consider = (table, row, field, near) => {
        const old = byId[row.id];
        if (old && old.deleted) {
            out.skippedDeleted++;
            return;
        }
        if (!old && near(row)) {
            out.skippedManual++;
            return;
        }
        if (old && Math.abs(Number(old[field]) - Number(row[field])) < 1e-6 && old.date === row.date) {
            out.unchanged++;
            return;
        }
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
            if (v > 0 && v < 80)
                consider('measures', { id: measureId(pid, tag, 'bf', ts), date, site: 'body_fat', value: v }, 'value', (x) => manualM.some((m) => m.site === 'body_fat' && m.date === x.date && Math.abs(Number(m.value) - x.value) < 0.3));
        }
        if (r.lean != null && isFinite(r.lean) && r.lean > 5 && r.lean < 300) {
            consider('measures', { id: measureId(pid, tag, 'lean', ts), date, site: 'lean', value: Math.round(r.lean * 10) / 10 }, 'value', () => false);
        }
    }
    return out;
}
export async function saveReadings(pid, tag, readings) {
    const [w, m] = await Promise.all([db.allRaw('weights', pid), db.allRaw('measures', pid)]);
    const plan = planRows(pid, tag, readings, w, m);
    await db.saveMany('weights', pid, plan.weights);
    await db.saveMany('measures', pid, plan.measures);
    return { added: plan.weights.length + plan.measures.length, skippedDeleted: plan.skippedDeleted, skippedManual: plan.skippedManual };
}
