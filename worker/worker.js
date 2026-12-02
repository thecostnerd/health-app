// Reminder notifications for Chichay — a free Cloudflare Worker.
//
// Every few minutes (Cron Trigger) it asks your Apps Script which reminders are due, then sends each one as a
// Web Push message to the phones that turned notifications on. Messages are encrypted for each phone
// (RFC 8291, aes128gcm) and signed with your VAPID key (RFC 8292). Nothing is stored here.
//
// Settings (Worker → Settings → Variables and Secrets):
//   APPS_SCRIPT_URL    your Apps Script /exec address
//   PUSH_SECRET        the same random text as PUSH_SECRET in Apps Script
//   VAPID_PRIVATE_JWK  the private key from push-setup.html (JSON text)
//   VAPID_SUBJECT      mailto:your@email (push services use it to contact you if something goes wrong)

export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(run(env)); },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'POST' && url.pathname === '/run') {
      if (!env.PUSH_SECRET || req.headers.get('x-push-secret') !== env.PUSH_SECRET) return new Response('forbidden', { status: 403 });
      return Response.json(await run(env));
    }
    return new Response('Chichay notifications: running.', { headers: { 'content-type': 'text/plain' } });
  },
};

export async function run(env, fetcher = fetch) {
  for (const k of ['APPS_SCRIPT_URL', 'PUSH_SECRET', 'VAPID_PRIVATE_JWK']) if (!env[k]) return { ok: false, error: 'missing_setting', detail: k + ' is not set on the Worker' };
  try { const j = JSON.parse(env.VAPID_PRIVATE_JWK); if (!j.d || !j.x || !j.y) throw new Error(); } catch (e) { return { ok: false, error: 'bad_key', detail: 'VAPID_PRIVATE_JWK is not the {"kty":"EC",...} text from push-setup.html' }; }
  const due = await callScript(env, { action: 'pushDue', secret: env.PUSH_SECRET }, fetcher);
  if (!due || !due.ok) return { ok: false, error: (due && due.error) || 'apps_script', detail: due && due.detail };
  const gone = [], failed = []; let sent = 0;
  for (const it of due.items || []) {
    try {
      const r = await sendPush(it, JSON.stringify(it.payload), env, fetcher);
      if (r.status === 404 || r.status === 410) gone.push(it.endpoint);
      else if (r.status >= 200 && r.status < 300) sent++;
      else failed.push({ to: new URL(it.endpoint).host, status: r.status, reply: (await r.text().catch(() => '')).slice(0, 160) });
    } catch (e) { failed.push({ to: '', status: 0, reply: String(e && e.message || e).slice(0, 160) }); }
  }
  if (gone.length) await callScript(env, { action: 'pushResult', secret: env.PUSH_SECRET, gone }, fetcher);
  return { ok: true, due: (due.items || []).length, sent, gone: gone.length, failed };
}

async function callScript(env, body, fetcher) {
  const r = await fetcher(env.APPS_SCRIPT_URL, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' });
  const text = await r.text();
  try { return JSON.parse(text); } catch (e) { return { ok: false, error: 'apps_script_reply', detail: 'HTTP ' + r.status + ': ' + text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 160) }; }
}

// ---------- Web Push ----------
export async function sendPush(sub, text, env, fetcher = fetch) {
  const jwk = JSON.parse(env.VAPID_PRIVATE_JWK);
  const body = await encrypt(new TextEncoder().encode(text), b64d(sub.p256dh), b64d(sub.auth));
  const auth = await vapidHeader(sub.endpoint, jwk, env.VAPID_SUBJECT || 'mailto:admin@example.com');
  return fetcher(sub.endpoint, { method: 'POST', headers: { Authorization: auth, TTL: '3600', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream' }, body });
}

/** VAPID: a short-lived ES256 token for the push service's origin, plus our public key. */
export async function vapidHeader(endpoint, jwk, subject, nowSec = Math.floor(Date.now() / 1000)) {
  const enc = (o) => b64e(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: new URL(endpoint).origin, exp: nowSec + 12 * 3600, sub: subject });
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned)));
  return 'vapid t=' + unsigned + '.' + b64e(sig) + ', k=' + b64e(publicRaw(jwk));
}

/** RFC 8291 message encryption (aes128gcm, one record). `fixed` is only for checking against the RFC example. */
export async function encrypt(plaintext, uaPublic, authSecret, fixed = null) {
  const asKeys = fixed ? { privateKey: await crypto.subtle.importKey('jwk', fixed.asJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']), raw: publicRaw(fixed.asJwk) }
    : await (async () => { const k = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']); return { privateKey: k.privateKey, raw: new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)) }; })();
  const salt = fixed ? fixed.salt : crypto.getRandomValues(new Uint8Array(16));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asKeys.privateKey, 256));
  const keyInfo = concat(new TextEncoder().encode('WebPush: info\0'), uaPublic, asKeys.raw);
  const ikm = await hkdf(authSecret, ecdh, keyInfo, 32);
  const cek = await hkdf(salt, ikm, new TextEncoder().encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, new TextEncoder().encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(plaintext, new Uint8Array([2]))));
  const header = concat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asKeys.raw);   // record size 4096
  return concat(header, ct);
}
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
function publicRaw(jwk) { return concat(new Uint8Array([4]), b64d(jwk.x), b64d(jwk.y)); }
function concat(...a) { const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of a) { out.set(x, o); o += x.length; } return out; }
export function b64e(u8) { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export function b64d(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
