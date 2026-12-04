// Reminder alerts.
//  • Web app (iPhone Home Screen, Android Chrome): Web Push, sent by your Cloudflare Worker at the reminder time.
//  • Android app: alarms scheduled on the phone itself (Capacitor Local Notifications), no internet needed.
//  • Anywhere: a calendar file (.ics), the most dependable option for medication.
import * as db from './db.js';
import * as sync from './sync.js';
import * as HL from './health.js';
import { buildICS } from './ics.js';
import * as C from './calc.js';

export type WebPushState = { supported: boolean; reason?: string; permission?: string; subscribed?: boolean; configured?: boolean };

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && (navigator as any).maxTouchPoints > 1);
const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || (navigator as any).standalone === true;
const b64u = (s: string) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function api(body: any) { const s = await db.meta<sync.Session>('session'); return sync.call({ ...body, token: s && s.token }); }

export async function webPushState(): Promise<WebPushState> {
  if (HL.isNative()) return { supported: false, reason: 'native' };
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return { supported: false, reason: isIOS() && !standalone() ? 'homescreen' : 'browser' };
  if (isIOS() && !standalone()) return { supported: false, reason: 'homescreen' };
  let configured = false;
  try { const c = await api({ action: 'pushConfig' }); configured = !!(c.ok && c.publicKey); } catch (e) { configured = false; }
  let subscribed = false;
  try { const reg = await navigator.serviceWorker.getRegistration(); subscribed = !!(reg && (await reg.pushManager.getSubscription())); } catch (e) {}
  return { supported: true, permission: Notification.permission, subscribed, configured };
}

export async function turnOnWebPush() {
  const c = await api({ action: 'pushConfig' });
  if (!c.ok || !c.publicKey) throw new Error('Notifications aren\'t set up on your Apps Script yet (README, Phase 6).');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error(perm === 'denied' ? 'Notifications are blocked for this app. Turn them on in the phone\'s Settings → Notifications.' : 'Notifications weren\'t allowed.');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub && (sub as any).options && (sub as any).options.applicationServerKey) {
    const have = new Uint8Array((sub as any).options.applicationServerKey), want = b64u(c.publicKey);
    if (have.length !== want.length || have.some((b, i) => b !== want[i])) { await sub.unsubscribe(); sub = null; }   // keys were remade
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(c.publicKey) });
  const r = await api({ action: 'pushSubscribe', sub: sub.toJSON(), device: (isIOS() ? 'iPhone' : 'Android') + ' web app' });
  if (!r.ok) throw new Error(r.error);
}
export async function turnOffWebPush() {
  const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && (await reg.pushManager.getSubscription());
  if (sub) { await api({ action: 'pushUnsubscribe', endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
}
/** Sends a test and returns a plain-language result (or throws one). */
export async function sendTest(): Promise<string> {
  const r = await api({ action: 'pushTest' });
  return explainTest(r);
}
export function explainTest(r: any): string {
  const why: Record<string, string> = {
    not_configured: 'Notifications aren\'t set up on your Apps Script yet: VAPID_PUBLIC is missing from Script Properties.',
    no_subscription: 'This profile has no phone signed up. Tap "Turn off", then "Turn on notifications" again.',
    worker_secret: 'The Worker refused the request: PUSH_SECRET is different in Apps Script and in Cloudflare. Copy the same value into both.',
    worker_unreachable: 'Apps Script couldn\'t reach the Worker. Check WORKER_URL in Script Properties (the https://….workers.dev address).',
    worker_forbidden: 'The Worker\'s PUSH_SECRET doesn\'t match the one in Apps Script. Copy the same value into both.',
    worker_missing_setting: 'A Worker setting is missing',
    worker_bad_key: 'The Worker\'s VAPID_PRIVATE_JWK isn\'t right',
    worker_apps_script_reply: 'The Worker couldn\'t read Apps Script\'s answer. Check APPS_SCRIPT_URL on the Worker (your /exec address, deployed for "Anyone")',
  };
  if (!r.ok) {
    const base = why[r.error] || (r.error && /^worker_http_/.test(r.error) ? 'The Worker answered with an error (' + r.error.slice(12) + '). Check WORKER_URL and that the Worker is deployed.' : 'Test failed: ' + (r.error || 'unknown'));
    throw new Error(base + (r.detail ? ': ' + r.detail : r.error && why[r.error] && /missing_setting|bad_key|apps_script_reply/.test(r.error) ? '.' : ''));
  }
  if (r.queued) return 'Test queued: it arrives within 5 minutes (add WORKER_URL in Apps Script to send it straight away).';
  const res = r.result || {};
  if (res.failed && res.failed.length) {
    const f = res.failed[0], reply = String(f.reply || '');
    const hint = /BadJwtToken|VapidPkHashMismatch|UnauthorizedRegistration/i.test(reply) || f.status === 403
      ? ' The keys don\'t match: VAPID_PUBLIC in Apps Script and VAPID_PRIVATE_JWK in Cloudflare must come from the same "Make keys" click. Fix them, then Turn off and Turn on notifications again.'
      : /BadSubject|subject/i.test(reply) ? ' Set VAPID_SUBJECT on the Worker to mailto: plus your email.' : '';
    throw new Error((f.to || 'The push service') + ' refused the test (' + f.status + (reply ? ': ' + reply : '') + ').' + hint);
  }
  if (!res.due) return 'No phone was due a test. Tap "Turn off", then "Turn on notifications" again, and send another test.';
  return 'Test sent to ' + res.sent + ' phone' + (res.sent === 1 ? '' : 's') + '. If nothing appears within a minute, check iPhone Settings → Notifications → Chichay.';
}

// ---------- Android app: alarms on the phone ----------
const LN = () => { const cap = (window as any).Capacitor; return cap && (typeof cap.registerPlugin === 'function' ? cap.registerPlugin('LocalNotifications') : cap.Plugins && cap.Plugins.LocalNotifications); };
const CAT: Record<string, string> = { medication: 'Medication', supplements: 'Supplements', water: 'Water', meals: 'Meals', weight: 'Weight', waist: 'Waist', exercise: 'Exercise', walk: 'Walk', other: 'Reminder' };
function idFor(id: string, day: number) { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) | 0; return (Math.abs(h) % 100000000) * 10 + day; }
/** What gets scheduled on the Android app: one weekly alarm per reminder per chosen day. Pure, for tests.
 *  v0.11 smart meal reminders: one-off alarms for the next 7 days instead, leaving out days that meal is already logged
 *  (the schedule is refreshed whenever the food log changes). `nowMs` = current time, so today's past times are skipped. */
export function localSchedule(rows: any[], today: string, diary: any[] = [], nowMs = Date.now()) {
  const out: any[] = [];
  const logged = new Set((diary || []).filter((e) => !e.deleted).map((e) => e.date + '|' + e.meal));
  for (const r of rows) {
    if (!r || r.deleted || !r.enabled || !/^\d\d:\d\d/.test(String(r.time))) continue;
    if (r.end && String(r.end) < today) continue;
    const [hh, mm] = String(r.time).split(':').map(Number), days = String(r.days || '1111111').padStart(7, '0');
    if (r.smart && r.meal) {
      for (let k = 0; k < 7; k++) { const d = C.addDays(today, k), [y, mo, dd] = d.split('-').map(Number), at = new Date(y, mo - 1, dd, hh, mm), wd = (at.getDay() + 6) % 7;
        if (days[wd] !== '1' || at.getTime() <= nowMs || logged.has(d + '|' + r.meal) || (r.start && d < String(r.start)) || (r.end && d > String(r.end))) continue;
        out.push({ id: idFor(r.id + ':' + d, 8), title: String(r.title || r.meal), body: r.meal + ' isn’t logged yet · ' + String(r.time).slice(0, 5), schedule: { at, allowWhileIdle: true }, extra: { reminder: r.id } }); }
      continue;
    }
    for (let i = 0; i < 7; i++) if (days[i] === '1')
      out.push({ id: idFor(r.id, i), title: String(r.title || 'Reminder'), body: (CAT[r.category] || 'Reminder') + ' · ' + String(r.time).slice(0, 5), schedule: { on: { weekday: ((i + 1) % 7) + 1, hour: hh, minute: mm }, allowWhileIdle: true }, extra: { reminder: r.id } });
  }
  return out;
}
/** v0.12: reminders this phone should ring for: your own, plus ones others set for you unless you turned that off. */
export async function myReminders(pid: string) {
  const rows = await db.all('reminders', pid), me = (await db.all('profiles', pid)).find((p: any) => p.id === pid);
  let prefs: any = {}; try { prefs = JSON.parse((me && me.prefs) || '{}') || {}; } catch (e) {}
  return rows.filter((r: any) => !r.by || r.by === pid || prefs.fromOthers !== false);
}
export const localKey = (pid: string) => 'notify:local:' + pid;
export async function scheduleLocal(pid: string, ask = false) {
  const ln = LN(); if (!ln) throw new Error('not_native');
  let p = await ln.checkPermissions();
  if (p.display !== 'granted') { if (!ask) return { scheduled: 0, permission: p.display }; p = await ln.requestPermissions(); if (p.display !== 'granted') throw new Error('Notifications are blocked for this app. Allow them in Android Settings → Apps → Health → Notifications.'); }
  const pending = await ln.getPending();
  if (pending && pending.notifications && pending.notifications.length) await ln.cancel({ notifications: pending.notifications.map((n: any) => ({ id: n.id })) });
  const list = localSchedule(await myReminders(pid), C.today(), await db.all('diary', pid));
  if (list.length) await ln.schedule({ notifications: list });
  await db.setMeta(localKey(pid), true);
  return { scheduled: list.length, permission: 'granted' };
}
export async function stopLocal(pid: string) {
  const ln = LN(); if (ln) { const pending = await ln.getPending(); if (pending && pending.notifications && pending.notifications.length) await ln.cancel({ notifications: pending.notifications.map((n: any) => ({ id: n.id })) }); }
  await db.setMeta(localKey(pid), false);
}
/** Keep the phone's alarms in step with the reminders (called on open and after edits). */
export async function refreshLocal(pid: string) { if (HL.platform() === 'android' && (await db.meta(localKey(pid)))) { try { await scheduleLocal(pid, false); } catch (e) {} } }
/** v0.11: the usual time you log a meal (median over the last 14 days), for suggesting smart reminder times. */
export function usualMealTime(diary: any[], meal: string, today = C.today()): string | null {
  const hs: number[] = [];
  (diary || []).forEach((e) => { if (e.deleted || e.meal !== meal || e.date < C.addDays(today, -14) || e.date >= today) return; const t = Date.parse(String(e.logged_at || '')); if (isNaN(t)) return; const x = new Date(t); if (C.isoDate(x) === e.date) hs.push(x.getHours() * 60 + x.getMinutes()); });
  if (hs.length < 3) return null;
  hs.sort((a, b) => a - b); const m = hs[Math.floor(hs.length / 2)];
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}

// ---------- Calendar ----------
export async function downloadCalendar(pid: string) {
  const text = buildICS(await myReminders(pid), C.today());
  const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
  const file = new File([blob], 'chichay-reminders.ics', { type: 'text/calendar' });
  const nav: any = navigator;
  if (nav.canShare && nav.canShare({ files: [file] }) && isIOS()) { try { await nav.share({ files: [file], title: 'Chichay reminders' }); return 'shared'; } catch (e: any) { if (e && e.name === 'AbortError') return 'cancelled'; } }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = 'chichay-reminders.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
  return 'downloaded';
}
