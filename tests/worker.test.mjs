import { test } from 'node:test';
import assert from 'node:assert/strict';
const W = await import('../worker/worker.js');

// RFC 8291 Appendix A — values copied from the RFC (line breaks removed).
const V = {
  plaintext: 'V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24',
  as_public: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  as_private: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  ua_public: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  ua_private: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  header: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  ciphertext: '8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ',
};
const jwkFrom = (pub, d) => { const p = W.b64d(pub); return { kty: 'EC', crv: 'P-256', x: W.b64e(p.slice(1, 33)), y: W.b64e(p.slice(33, 65)), d, ext: true }; };

test('encryption matches RFC 8291 Appendix A byte for byte', async () => {
  const body = await W.encrypt(W.b64d(V.plaintext), W.b64d(V.ua_public), W.b64d(V.auth), { asJwk: jwkFrom(V.as_public, V.as_private), salt: W.b64d(V.salt) });
  assert.equal(W.b64e(body.slice(0, 86)), V.header);
  assert.equal(W.b64e(body.slice(86)), V.ciphertext);
});

test('a phone can decrypt what the Worker sends (fresh keys and salt)', async () => {
  // play the phone: make its keys, encrypt to it, then decrypt with the RFC steps from the receiving side
  const ua = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const uaRaw = new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  const msg = JSON.stringify({ title: 'Vitamin D', body: 'Supplements · 08:00' });
  const body = await W.encrypt(new TextEncoder().encode(msg), uaRaw, auth);
  const salt = body.slice(0, 16), asRaw = body.slice(21, 86), ct = body.slice(86);
  const asKey = await crypto.subtle.importKey('raw', asRaw, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, ua.privateKey, 256));
  const H = async (s, k, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info }, await crypto.subtle.importKey('raw', k, 'HKDF', false, ['deriveBits']), n * 8));
  const te = new TextEncoder(), cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const ikm = await H(auth, ecdh, cat(te.encode('WebPush: info\0'), uaRaw, asRaw), 32);
  const cek = await H(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await H(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), ct));
  assert.equal(pt[pt.length - 1], 2);
  assert.equal(new TextDecoder().decode(pt.slice(0, -1)), msg);
});

test('VAPID header: ES256 token for the push service origin that verifies with our public key', async () => {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', k.privateKey);
  const h = await W.vapidHeader('https://web.push.apple.com/QAbc123', jwk, 'mailto:me@example.com', 1_800_000_000);
  const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(h); assert.ok(m);
  const claims = JSON.parse(new TextDecoder().decode(W.b64d(m[2])));
  assert.deepEqual(claims, { aud: 'https://web.push.apple.com', exp: 1_800_000_000 + 43200, sub: 'mailto:me@example.com' });
  const pub = await crypto.subtle.importKey('raw', W.b64d(m[4]), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, W.b64d(m[3]), new TextEncoder().encode(m[1] + '.' + m[2])));
});

test('run(): sends what Apps Script says is due and reports subscriptions that are gone', async () => {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  const ua = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const p256dh = W.b64e(new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey))), auth = W.b64e(crypto.getRandomValues(new Uint8Array(16)));
  const env = { APPS_SCRIPT_URL: 'https://script.google.com/macros/s/X/exec', PUSH_SECRET: 'sec', VAPID_PRIVATE_JWK: JSON.stringify(await crypto.subtle.exportKey('jwk', k.privateKey)), VAPID_SUBJECT: 'mailto:me@example.com' };
  const calls = [];
  const fetcher = async (url, opt) => {
    calls.push([url, opt.headers && (opt.headers['Content-Encoding'] || ''), opt.body && opt.body.length, typeof opt.body === 'string' ? JSON.parse(opt.body).action : '']);
    if (url === env.APPS_SCRIPT_URL) { const b = JSON.parse(opt.body); return new Response(JSON.stringify(b.action === 'pushDue' ? { ok: true, items: [
      { endpoint: 'https://web.push.apple.com/ok', p256dh, auth, payload: { title: 'Vitamin D' } }, { endpoint: 'https://fcm.googleapis.com/fcm/send/gone', p256dh, auth, payload: { title: 'x' } }] } : { ok: true, removed: 1 })); }
    return new Response('', { status: url.endsWith('/gone') ? 410 : 201 });
  };
  const r = await W.run(env, fetcher);
  assert.deepEqual([r.due, r.sent, r.gone, r.failed.length], [2, 1, 1, 0]);
  assert.equal(calls[1][1], 'aes128gcm'); assert.ok(calls[1][2] > 86);
  assert.equal(calls[3][3], 'pushResult');
});
