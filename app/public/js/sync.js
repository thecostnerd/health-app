import * as db from './db.js';
let apiUrl = '';
export async function loadConfig() { apiUrl = (await db.meta('apiUrl')) || ''; return apiUrl; }
export async function setApiUrl(u) { apiUrl = u.trim(); await db.setMeta('apiUrl', apiUrl); }
export function getApiUrl() { return apiUrl; }
export async function call(body, timeoutMs = 25000) {
    if (!apiUrl)
        throw new Error('No backend address set');
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
        const r = await fetch(apiUrl, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl.signal, redirect: 'follow' });
        if (!r.ok)
            throw new Error('Server error ' + r.status);
        return await r.json();
    }
    finally {
        clearTimeout(t);
    }
}
let state = { status: 'idle', pending: 0 };
const subs = new Set();
export function onSync(f) { subs.add(f); f(state); return () => subs.delete(f); }
function setState(p) { state = { ...state, ...p }; subs.forEach((f) => f(state)); }
let running = null, again = false;
const dbg = (m) => { if (window.__SYNC_DEBUG)
    console.debug('[sync] ' + m); };
let timer = null;
window.__syncInternals = () => ({ timer: !!timer, running: !!running, again, state });
export function syncSoon(delay = 1200) { dbg('soon ' + (timer ? 'already' : 'set')); if (timer)
    return; timer = setTimeout(() => { timer = null; syncNow(); }, delay); }
async function refreshPending() { const s = await db.meta('session'); if (!s)
    return; const n = (await db.outbox()).filter((i) => db.mine(i, s.profileId)).length; if (n !== state.pending)
    setState({ pending: n }); }
export async function syncNow() {
    dbg('syncNow called, running=' + !!running);
    if (running) {
        again = true;
        return running;
    }
    running = (async () => {
        const s = await db.meta('session');
        dbg('session ' + !!s + ' online ' + navigator.onLine);
        if (!s) {
            setState({ status: 'signed_out' });
            return;
        }
        setState({ status: 'syncing' });
        dbg('start');
        try {
            await db.repairIds();
            const items = (await db.outbox()).filter((i) => db.mine(i, s.profileId));
            for (let i = 0; i < items.length; i += 200) {
                const batch = items.slice(i, i + 200), changes = {}, expected = {};
                for (const it of batch) {
                    (changes[it.table] = changes[it.table] || []).push(it.row);
                    expected[it.key] = it.row.updated_at;
                }
                const res = await call({ action: 'push', token: s.token, changes });
                if (!res.ok)
                    throw new Error(res.error === 'auth' ? 'auth' : res.error);
                const done = res.accepted.map((a) => a.table + ':' + a.id).concat(res.rejected.filter((r) => r.reason === 'stale' || r.reason === 'forbidden').map((r) => r.table + ':' + r.id));
                await db.clearOutbox(done, expected);
                const bad = res.rejected.filter((r) => r.reason !== 'stale' && r.reason !== 'forbidden');
                if (bad.length)
                    await db.setMeta('syncRejected', bad);
                else if (i === 0)
                    await db.setMeta('syncRejected', null);
            }
            dbg('pushed');
            const PULL_V = 2, fresh = (await db.meta('pullv:' + s.profileId)) !== PULL_V;
            const since = fresh ? '' : (await db.meta('since:' + s.profileId)) || '';
            const pulled = await call({ action: 'pull', token: s.token, since });
            if (!pulled.ok)
                throw new Error(pulled.error);
            dbg('pulled');
            await db.applyRemote(pulled.rows);
            dbg('applied');
            await db.setMeta('since:' + s.profileId, pulled.serverTime);
            if (fresh)
                await db.setMeta('pullv:' + s.profileId, PULL_V);
            dbg('since saved');
            const left = (await db.outbox()).filter((i) => db.mine(i, s.profileId)).length;
            dbg('counted');
            setState({ status: 'idle', lastSync: new Date().toISOString(), pending: left, message: '' });
        }
        catch (e) {
            const msg = String(e && e.message || e);
            const network = e && (e.name === 'TypeError' || e.name === 'AbortError');
            if (msg === 'auth') {
                await db.setMeta('session', null);
                setState({ status: 'signed_out', message: 'Signed out. Please sign in again.' });
            }
            else
                setState({ status: network || !navigator.onLine ? 'offline' : 'error', message: network ? 'No connection to your Sheet' : msg, pending: (await db.outbox()).filter((i) => db.mine(i, s.profileId)).length });
        }
    })();
    try {
        await Promise.race([running, new Promise((_, rej) => setTimeout(() => rej(new Error('Sync took too long')), 45000))]);
    }
    catch (e) {
        setState({ status: 'error', message: e.message });
    }
    finally {
        dbg('finally');
        running = null;
        if (again) {
            again = false;
            syncSoon(500);
        }
    }
}
export function startAutoSync() {
    db.onChange((t) => { dbg('change ' + t); if (t !== 'meta') {
        refreshPending();
        syncSoon();
    } });
    window.addEventListener('online', () => syncNow());
    setInterval(() => { if (document.visibilityState === 'visible')
        syncNow(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible')
        syncNow(); });
}
