// Talks to the Apps Script web app. Uses text/plain POST so the browser sends a "simple" request (no CORS preflight).
import * as db from './db.js';

export interface Session { profileId: string; name: string; token: string }
export type SyncState = { status: 'idle' | 'syncing' | 'offline' | 'error' | 'signed_out'; lastSync?: string; pending: number; message?: string };

let apiUrl = '';
export async function loadConfig() { apiUrl = (await db.meta<string>('apiUrl')) || ''; return apiUrl; }
export async function setApiUrl(u: string) { apiUrl = u.trim(); await db.setMeta('apiUrl', apiUrl); }
export function getApiUrl() { return apiUrl; }

export async function call(body: any, timeoutMs = 25000): Promise<any> {
  if (!apiUrl) throw new Error('No backend address set');
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(apiUrl, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl.signal, redirect: 'follow' });
    if (!r.ok) throw new Error('Server error ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

let state: SyncState = { status: 'idle', pending: 0 };
const subs = new Set<(s: SyncState) => void>();
export function onSync(f: (s: SyncState) => void) { subs.add(f); f(state); return () => subs.delete(f); }
function setState(p: Partial<SyncState>) { state = { ...state, ...p }; subs.forEach((f) => f(state)); }

let running: Promise<void> | null = null, again = false;
const dbg = (m: string) => { if ((window as any).__SYNC_DEBUG) console.debug('[sync] ' + m); };
let timer: any = null;
/** Sync shortly after the first unsent change. Later changes don't push it back, so steady use can't starve sync. */
(window as any).__syncInternals = () => ({ timer: !!timer, running: !!running, again, state });
export function syncSoon(delay = 1200) { dbg('soon ' + (timer ? 'already' : 'set')); if (timer) return; timer = setTimeout(() => { timer = null; syncNow(); }, delay); }
async function refreshPending() { const s = await db.meta<Session>('session'); if (!s) return; const n = (await db.outbox()).filter((i) => db.mine(i, s.profileId)).length; if (n !== state.pending) setState({ pending: n }); }

export async function syncNow(): Promise<void> {
  dbg('syncNow called, running=' + !!running);
  if (running) { again = true; return running; }
  running = (async () => {
    const s = await db.meta<Session>('session'); dbg('session ' + !!s + ' online ' + navigator.onLine);
    if (!s) { setState({ status: 'signed_out' }); return; }
    setState({ status: 'syncing' }); dbg('start');
    try {
      await db.repairIds();
      const items = (await db.outbox()).filter((i) => db.mine(i, s.profileId));
      for (let i = 0; i < items.length; i += 200) {
        const batch = items.slice(i, i + 200), changes: Record<string, any[]> = {}, expected: Record<string, string> = {};
        for (const it of batch) { (changes[it.table] = changes[it.table] || []).push(it.row); expected[it.key] = it.row.updated_at; }
        const res = await call({ action: 'push', token: s.token, changes });
        if (!res.ok) throw new Error(res.error === 'auth' ? 'auth' : res.error);
        const done = res.accepted.map((a: any) => a.table + ':' + a.id).concat(res.rejected.filter((r: any) => r.reason === 'stale' || r.reason === 'forbidden').map((r: any) => r.table + ':' + r.id));
        await db.clearOutbox(done, expected);
        const bad = res.rejected.filter((r: any) => r.reason !== 'stale' && r.reason !== 'forbidden');
        if (bad.length) await db.setMeta('syncRejected', bad); else if (i === 0) await db.setMeta('syncRejected', null);
      }
      dbg('pushed');
      // PULL_V bumps force one full pull (v2: the food library became shared, so other profiles' older foods must come down once).
      const PULL_V = 2, fresh = (await db.meta<number>('pullv:' + s.profileId)) !== PULL_V;
      const since = fresh ? '' : (await db.meta<string>('since:' + s.profileId)) || '';
      const pulled = await call({ action: 'pull', token: s.token, since });
      if (!pulled.ok) throw new Error(pulled.error);
      dbg('pulled'); await db.applyRemote(pulled.rows); dbg('applied');
      await db.setMeta('since:' + s.profileId, pulled.serverTime); if (fresh) await db.setMeta('pullv:' + s.profileId, PULL_V); dbg('since saved');
      const left = (await db.outbox()).filter((i) => db.mine(i, s.profileId)).length;
      dbg('counted'); setState({ status: 'idle', lastSync: new Date().toISOString(), pending: left, message: '' });
    } catch (e: any) {
      const msg = String(e && e.message || e);
      const network = e && (e.name === 'TypeError' || e.name === 'AbortError');   // fetch couldn't reach the server
      if (msg === 'auth') { await db.setMeta('session', null); setState({ status: 'signed_out', message: 'Signed out. Please sign in again.' }); }
      else setState({ status: network || !navigator.onLine ? 'offline' : 'error', message: network ? 'No connection to your Sheet' : msg, pending: (await db.outbox()).filter((i) => db.mine(i, s.profileId)).length });
    }
  })();
  try { await Promise.race([running, new Promise((_, rej) => setTimeout(() => rej(new Error('Sync took too long')), 45000))]); }
  catch (e: any) { setState({ status: 'error', message: e.message }); }
  finally { dbg('finally'); running = null; if (again) { again = false; syncSoon(500); } }
}

export function startAutoSync() {
  db.onChange((t) => { dbg('change ' + t); if (t !== 'meta') { refreshPending(); syncSoon(); } });
  window.addEventListener('online', () => syncNow());
  setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
}
