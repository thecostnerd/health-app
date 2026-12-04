import { h, useState, useEffect } from './react.js';
import * as db from './db.js';
import { DEFAULT_UNITS, Units, today } from './calc.js';

const R = (window as any).React;
export const AppCtx = R.createContext(null);
export function useApp(): App { return R.useContext(AppCtx); }

export interface App {
  profileId: string; name: string; profile: any; units: Units; date: string; setDate: (d: string) => void;
  nav: (screen: string, params?: any) => void; back: () => void; params: any; screen: string;
  save: (t: db.Table, row: any) => Promise<any>; patchProfile: (fields: any) => Promise<any>; remove: (t: db.Table, row: any) => Promise<any>; toast: (m: string) => void;
  signOut: () => void; openLog: (meal?: string) => void;
  /** v0.12: extra buttons in the page header (e.g. Select), set by the page; cleared on navigation. */
  setHead: (el: any) => void;
  /** v0.12: toast with one action, e.g. Undo. */
  toastAction: (msg: string, label: string, fn: () => void) => void;
}

export function useRows(table: db.Table, profileId: string) {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => db.all(table, profileId).then((r) => { if (alive) setRows(r); });
    load();
    const off = db.onChange((t) => { if (t === table) load(); });
    return () => { alive = false; off(); };
  }, [table, profileId]);
  return rows;
}
export function useMeta<T = any>(key: string) {
  const [v, setV] = useState<T | undefined>(undefined);
  useEffect(() => { let alive = true; const load = () => db.meta<T>(key).then((x) => { if (alive) setV(x); }); load(); const off = db.onChange((t) => { if (t === 'meta') load(); }); return () => { alive = false; off(); }; }, [key]);
  return v;
}

export const DEFAULT_TARGETS = { kcal: 2000, p: 100, c: 250, f: 65, fib: 30, steps: 8000, water_ml: 2000, sleep_min: 480, goal_kg: null as number | null };
export type Targets = typeof DEFAULT_TARGETS & { isDefault?: boolean; src?: Record<string, string>; row?: any };

/** Targets that applied on a given date: the latest row whose effective_from is on or before it. */
export function targetsOn(rows: any[] | null, date: string): Targets {
  const all = (rows || []).slice().sort((a, b) => (String(a.effective_from) + a.updated_at).localeCompare(String(b.effective_from) + b.updated_at));
  const list = all.filter((r) => String(r.effective_from) <= date);
  // Days before your first saved targets use that first set, not the app defaults, so charts and averages
  // over a range match what you set. Later changes still apply only from the day they were made.
  const r = list[list.length - 1] || all[0];
  if (!r) return { ...DEFAULT_TARGETS, isDefault: true, src: {} };
  const out: any = { ...DEFAULT_TARGETS };
  for (const k of Object.keys(DEFAULT_TARGETS)) if (r[k] != null && r[k] !== '') out[k] = Number(r[k]);
  let src = {}; try { src = JSON.parse(r.src || '{}'); } catch (e) {}
  return { ...out, src, row: r };
}

export function parseUnits(p: any): Units { try { return { ...DEFAULT_UNITS, ...(p && p.units ? JSON.parse(p.units) : {}) }; } catch (e) { return DEFAULT_UNITS; } }
export function parseJSON(s: any, d: any) { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } }
export { today };
/** v0.11 per-profile preferences (one JSON column): mood (calorie card face), celebrate (badge moments), together (shared badges), insights, nextup, fiber. */
export function prefsOf(p: any): any { return parseJSON(p && p.prefs, {}) || {}; }
export function setPref(app: App, k: string, v: any) { return app.patchProfile({ prefs: JSON.stringify({ ...prefsOf(app.profile), [k]: v }) }); }
export const APP_VERSION = '0.12.2';

/** Favourites are per profile (stored on the profile row) because the food library itself is shared. */
export function favList(app: App, foods: any[] | null): string[] {
  const saved = parseJSON(app.profile.favs, null);
  if (Array.isArray(saved)) return saved;
  return (foods || []).filter((f) => f.fav && f.profile_id === app.profileId).map((f) => f.id);   // from before v0.5
}
export function toggleFav(app: App, foods: any[] | null, id: string, on?: boolean) {
  const cur = favList(app, foods), has = cur.includes(id), want = on == null ? !has : on;
  if (want === has) return;
  return app.patchProfile({ favs: JSON.stringify(want ? cur.concat([id]) : cur.filter((x) => x !== id)) });
}
