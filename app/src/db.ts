// Local-first storage in IndexedDB. Every change is written locally first, then queued in the outbox for sync.
import { uid } from './calc.js';

export const TABLES = ['profiles', 'targets', 'foods', 'diary', 'weights', 'measures', 'water', 'reminders', 'activity_daily', 'sleep_daily', 'stress_daily', 'meal_plan', 'badges'] as const;
export type Table = typeof TABLES[number];
const DB_NAME = 'healthapp', VER = 3;   // v2 adds stress_daily, v3 (0.11) adds badges
let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, VER);
    r.onupgradeneeded = () => {
      const db = r.result;
      for (const t of TABLES) if (!db.objectStoreNames.contains(t)) db.createObjectStore(t, { keyPath: 'id' }).createIndex('profile_id', 'profile_id');
      if (!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
function req<T>(r: IDBRequest<T>): Promise<T> { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function done(tx: IDBTransaction): Promise<void> { return new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); }); }

const listeners = new Set<(t: string) => void>();
export function onChange(fn: (t: string) => void) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(t: string) { listeners.forEach((f) => f(t)); }

/** Tables shared by every profile (the household food library). Must match SHARED in Code.gs. */
export const SHARED: Record<string, boolean> = { foods: true };
export const mine = (i: any, profileId: string) => SHARED[i.table] || i.row.profile_id === profileId;

/** Every row including deleted ones (deleted rows are kept as tombstones so synced data isn't brought back). */
export async function allRaw(table: Table, profileId: string): Promise<any[]> {
  const db = await open(); const store = db.transaction(table).objectStore(table);
  return await req(SHARED[table] ? store.getAll() : store.index('profile_id').getAll(profileId));
}
export async function all(table: Table, profileId: string): Promise<any[]> {
  const db = await open();
  const store = db.transaction(table).objectStore(table);
  const rows = await req(SHARED[table] ? store.getAll() : store.index('profile_id').getAll(profileId));
  return rows.filter((r: any) => !r.deleted);
}
export async function getRow(table: Table, id: string) { const db = await open(); return req(db.transaction(table).objectStore(table).get(id)); }

/** Save a row locally and queue it for sync. Stamps id and updated_at. */
export async function save(table: Table, profileId: string, row: any) {
  const db = await open();
  const r = { ...row, id: row.id || uid(), profile_id: SHARED[table] && row.profile_id ? row.profile_id : profileId, updated_at: new Date().toISOString() };
  if (r.deleted == null) r.deleted = false;
  const tx = db.transaction([table, 'outbox'], 'readwrite');
  tx.objectStore(table).put(r);
  tx.objectStore('outbox').put({ key: table + ':' + r.id, table, row: r });
  await done(tx); emit(table); return r;
}
/** Row ids the Sheet accepts: letters, digits, dashes, 8–64 characters. Fixes any waiting row whose id breaks that
 *  (v0.8.3's history import used "body_fat" in ids), so it can upload instead of waiting forever. Returns how many. */
export async function repairIds(): Promise<number> {
  const ok = /^[A-Za-z0-9-]{8,64}$/, items = (await outbox()).filter((i: any) => i.row && typeof i.row.id === 'string' && !ok.test(i.row.id));
  if (!items.length) return 0;
  const db = await open(); const tables = Array.from(new Set(items.map((i: any) => i.table)));
  const tx = db.transaction(tables.concat(['outbox']) as any, 'readwrite');
  for (const it of items) {
    let nid = it.row.id.replace(/[^A-Za-z0-9-]/g, '').slice(0, 64); if (nid.length < 8) nid = (nid + '-fixed-id').slice(0, 64);
    const r = { ...it.row, id: nid };
    tx.objectStore(it.table).delete(it.row.id); tx.objectStore('outbox').delete(it.key);
    tx.objectStore(it.table).put(r); tx.objectStore('outbox').put({ key: it.table + ':' + nid, table: it.table, row: r });
  }
  await done(tx); tables.forEach((t: any) => emit(t)); return items.length;
}
/** Saves many rows in one transaction (history import). */
export async function saveMany(table: Table, profileId: string, rows: any[]) {
  if (!rows.length) return 0;
  const db = await open(), now = new Date().toISOString();
  const tx = db.transaction([table, 'outbox'], 'readwrite');
  for (const row of rows) {
    const r = { ...row, id: row.id || uid(), profile_id: profileId, updated_at: now, deleted: row.deleted === true };
    tx.objectStore(table).put(r); tx.objectStore('outbox').put({ key: table + ':' + r.id, table, row: r });
  }
  await done(tx); emit(table); return rows.length;
}
export async function remove(table: Table, profileId: string, row: any) { return save(table, profileId, { ...row, deleted: true }); }

/** Rows arriving from the server: written locally only if newer than what we hold and not waiting to be sent. Never queued. */
export async function applyRemote(rows: Record<string, any[]>) {
  const db = await open();
  const pending = new Set((await outbox()).map((i: any) => i.key));
  const changed = new Set<string>();
  const current: Record<string, Map<string, any>> = {};
  for (const t of TABLES) {
    const list = rows[t] || []; if (!list.length) continue;
    const all: any[] = await req(db.transaction(t).objectStore(t).getAll());
    current[t] = new Map(all.map((r) => [r.id, r]));
  }
  const tx = db.transaction(TABLES as any, 'readwrite');
  for (const t of TABLES) for (const r of rows[t] || []) {
    if (pending.has(t + ':' + r.id)) continue;
    const cur = current[t].get(r.id);
    if (!cur || String(r.updated_at) >= String(cur.updated_at)) { tx.objectStore(t).put(r); changed.add(t); }
  }
  await done(tx); changed.forEach(emit);
}
export async function outbox(): Promise<any[]> { const db = await open(); return req(db.transaction('outbox').objectStore('outbox').getAll()); }
/** Remove sent items, but only if they haven't been edited again since they were sent. */
export async function clearOutbox(keys: string[], expected: Record<string, string>) {
  const db = await open();
  const now = new Map((await outbox()).map((i: any) => [i.key, i]));
  const tx = db.transaction('outbox', 'readwrite'); const st = tx.objectStore('outbox');
  for (const k of keys) { const cur: any = now.get(k); if (cur && cur.row.updated_at === expected[k]) st.delete(k); }
  await done(tx);
}
export async function meta<T = any>(key: string): Promise<T | undefined> { const db = await open(); return req(db.transaction('meta').objectStore('meta').get(key)); }
export async function setMeta(key: string, v: any) { const db = await open(); const tx = db.transaction('meta', 'readwrite'); tx.objectStore('meta').put(v, key); await done(tx); emit('meta'); }
export async function wipeProfile(profileId: string) {
  const db = await open();
  const keys: Record<string, any[]> = {};
  for (const t of TABLES) keys[t] = SHARED[t] ? [] : await req(db.transaction(t).objectStore(t).index('profile_id').getAllKeys(profileId));
  const ob = (await outbox()).filter((i: any) => i.row.profile_id === profileId && !SHARED[i.table]).map((i: any) => i.key);
  const tx = db.transaction([...TABLES, 'outbox'], 'readwrite');
  for (const t of TABLES) keys[t].forEach((k) => tx.objectStore(t).delete(k));
  ob.forEach((k) => tx.objectStore('outbox').delete(k));
  await done(tx); TABLES.forEach(emit);
}
