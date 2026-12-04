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
    const all = (rows || []).slice().sort((a, b) => (String(a.effective_from) + a.updated_at).localeCompare(String(b.effective_from) + b.updated_at));
    const list = all.filter((r) => String(r.effective_from) <= date);
    const r = list[list.length - 1] || all[0];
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
export function prefsOf(p) { return parseJSON(p && p.prefs, {}) || {}; }
export function setPref(app, k, v) { return app.patchProfile({ prefs: JSON.stringify({ ...prefsOf(app.profile), [k]: v }) }); }
export const APP_VERSION = '0.11.0';
export function favList(app, foods) {
    const saved = parseJSON(app.profile.favs, null);
    if (Array.isArray(saved))
        return saved;
    return (foods || []).filter((f) => f.fav && f.profile_id === app.profileId).map((f) => f.id);
}
export function toggleFav(app, foods, id, on) {
    const cur = favList(app, foods), has = cur.includes(id), want = on == null ? !has : on;
    if (want === has)
        return;
    return app.patchProfile({ favs: JSON.stringify(want ? cur.concat([id]) : cur.filter((x) => x !== id)) });
}
