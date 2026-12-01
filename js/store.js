import { useState, useEffect } from './react.js';
import * as db from './db.js';
import { DEFAULT_UNITS, today } from './calc.js';
const R = window.React;
export const AppCtx = R.createContext(null);
export function useApp() { return R.useContext(AppCtx); }
export function useRows(table, profileId) {
    const [rows, setRows] = useState(null);
    useEffect(() => {
        let alive = true;
        const load = () => db.all(table, profileId).then((r) => { if (alive)
            setRows(r); });
        load();
        const off = db.onChange((t) => { if (t === table)
            load(); });
        return () => { alive = false; off(); };
    }, [table, profileId]);
    return rows;
}
export function useMeta(key) {
    const [v, setV] = useState(undefined);
    useEffect(() => { let alive = true; const load = () => db.meta(key).then((x) => { if (alive)
        setV(x); }); load(); const off = db.onChange((t) => { if (t === 'meta')
        load(); }); return () => { alive = false; off(); }; }, [key]);
    return v;
}
export const DEFAULT_TARGETS = { kcal: 2000, p: 100, c: 250, f: 65, fib: 30, steps: 8000, water_ml: 2000, sleep_min: 480, goal_kg: null };
export function targetsOn(rows, date) {
    const list = (rows || []).filter((r) => r.effective_from <= date).sort((a, b) => (a.effective_from + a.updated_at).localeCompare(b.effective_from + b.updated_at));
    const r = list[list.length - 1];
    if (!r)
        return { ...DEFAULT_TARGETS, isDefault: true, src: {} };
    const out = { ...DEFAULT_TARGETS };
    for (const k of Object.keys(DEFAULT_TARGETS))
        if (r[k] != null && r[k] !== '')
            out[k] = Number(r[k]);
    let src = {};
    try {
        src = JSON.parse(r.src || '{}');
    }
    catch (e) { }
    return { ...out, src, row: r };
}
export function parseUnits(p) { try {
    return { ...DEFAULT_UNITS, ...(p && p.units ? JSON.parse(p.units) : {}) };
}
catch (e) {
    return DEFAULT_UNITS;
} }
export function parseJSON(s, d) { try {
    return s ? JSON.parse(s) : d;
}
catch (e) {
    return d;
} }
export { today };
