import { uid } from './calc.js';
export const TABLES = ['profiles', 'targets', 'foods', 'diary', 'weights', 'measures', 'water', 'reminders', 'activity_daily', 'sleep_daily', 'stress_daily', 'meal_plan', 'badges'];
const DB_NAME = 'healthapp', VER = 3;
let dbp = null;
function open() {
    if (dbp)
        return dbp;
    dbp = new Promise((res, rej) => {
        const r = indexedDB.open(DB_NAME, VER);
        r.onupgradeneeded = () => {
            const db = r.result;
            for (const t of TABLES)
                if (!db.objectStoreNames.contains(t))
                    db.createObjectStore(t, { keyPath: 'id' }).createIndex('profile_id', 'profile_id');
            if (!db.objectStoreNames.contains('outbox'))
                db.createObjectStore('outbox', { keyPath: 'key' });
            if (!db.objectStoreNames.contains('meta'))
                db.createObjectStore('meta');
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
    });
    return dbp;
}
function req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function done(tx) { return new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); }); }
const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(t) { listeners.forEach((f) => f(t)); }
export const SHARED = { foods: true };
export const mine = (i, profileId) => SHARED[i.table] || i.row.profile_id === profileId;
export async function allRaw(table, profileId) {
    const db = await open();
    const store = db.transaction(table).objectStore(table);
    return await req(SHARED[table] ? store.getAll() : store.index('profile_id').getAll(profileId));
}
export async function all(table, profileId) {
    const db = await open();
    const store = db.transaction(table).objectStore(table);
    const rows = await req(SHARED[table] ? store.getAll() : store.index('profile_id').getAll(profileId));
    return rows.filter((r) => !r.deleted);
}
export async function getRow(table, id) { const db = await open(); return req(db.transaction(table).objectStore(table).get(id)); }
export async function save(table, profileId, row) {
    const db = await open();
    const r = { ...row, id: row.id || uid(), profile_id: SHARED[table] && row.profile_id ? row.profile_id : profileId, updated_at: new Date().toISOString() };
    if (r.deleted == null)
        r.deleted = false;
    const tx = db.transaction([table, 'outbox'], 'readwrite');
    tx.objectStore(table).put(r);
    tx.objectStore('outbox').put({ key: table + ':' + r.id, table, row: r });
    await done(tx);
    emit(table);
    return r;
}
export async function repairIds() {
    const ok = /^[A-Za-z0-9-]{8,64}$/, items = (await outbox()).filter((i) => i.row && typeof i.row.id === 'string' && !ok.test(i.row.id));
    if (!items.length)
        return 0;
    const db = await open();
    const tables = Array.from(new Set(items.map((i) => i.table)));
    const tx = db.transaction(tables.concat(['outbox']), 'readwrite');
    for (const it of items) {
        let nid = it.row.id.replace(/[^A-Za-z0-9-]/g, '').slice(0, 64);
        if (nid.length < 8)
            nid = (nid + '-fixed-id').slice(0, 64);
        const r = { ...it.row, id: nid };
        tx.objectStore(it.table).delete(it.row.id);
        tx.objectStore('outbox').delete(it.key);
        tx.objectStore(it.table).put(r);
        tx.objectStore('outbox').put({ key: it.table + ':' + nid, table: it.table, row: r });
    }
    await done(tx);
    tables.forEach((t) => emit(t));
    return items.length;
}
export async function saveMany(table, profileId, rows) {
    if (!rows.length)
        return 0;
    const db = await open(), now = new Date().toISOString();
    const tx = db.transaction([table, 'outbox'], 'readwrite');
    for (const row of rows) {
        const r = { ...row, id: row.id || uid(), profile_id: profileId, updated_at: now, deleted: row.deleted === true };
        tx.objectStore(table).put(r);
        tx.objectStore('outbox').put({ key: table + ':' + r.id, table, row: r });
    }
    await done(tx);
    emit(table);
    return rows.length;
}
export async function remove(table, profileId, row) { return save(table, profileId, { ...row, deleted: true }); }
export async function applyRemote(rows) {
    const db = await open();
    const pending = new Set((await outbox()).map((i) => i.key));
    const changed = new Set();
    const current = {};
    for (const t of TABLES) {
        const list = rows[t] || [];
        if (!list.length)
            continue;
        const all = await req(db.transaction(t).objectStore(t).getAll());
        current[t] = new Map(all.map((r) => [r.id, r]));
    }
    const tx = db.transaction(TABLES, 'readwrite');
    for (const t of TABLES)
        for (const r of rows[t] || []) {
            if (pending.has(t + ':' + r.id))
                continue;
            const cur = current[t].get(r.id);
            if (!cur || String(r.updated_at) >= String(cur.updated_at)) {
                tx.objectStore(t).put(r);
                changed.add(t);
            }
        }
    await done(tx);
    changed.forEach(emit);
}
export async function outbox() { const db = await open(); return req(db.transaction('outbox').objectStore('outbox').getAll()); }
export async function clearOutbox(keys, expected) {
    const db = await open();
    const now = new Map((await outbox()).map((i) => [i.key, i]));
    const tx = db.transaction('outbox', 'readwrite');
    const st = tx.objectStore('outbox');
    for (const k of keys) {
        const cur = now.get(k);
        if (cur && cur.row.updated_at === expected[k])
            st.delete(k);
    }
    await done(tx);
}
export async function meta(key) { const db = await open(); return req(db.transaction('meta').objectStore('meta').get(key)); }
export async function setMeta(key, v) { const db = await open(); const tx = db.transaction('meta', 'readwrite'); tx.objectStore('meta').put(v, key); await done(tx); emit('meta'); }
export async function wipeProfile(profileId) {
    const db = await open();
    const keys = {};
    for (const t of TABLES)
        keys[t] = SHARED[t] ? [] : await req(db.transaction(t).objectStore(t).index('profile_id').getAllKeys(profileId));
    const ob = (await outbox()).filter((i) => i.row.profile_id === profileId && !SHARED[i.table]).map((i) => i.key);
    const tx = db.transaction([...TABLES, 'outbox'], 'readwrite');
    for (const t of TABLES)
        keys[t].forEach((k) => tx.objectStore(t).delete(k));
    ob.forEach((k) => tx.objectStore('outbox').delete(k));
    await done(tx);
    TABLES.forEach(emit);
}
