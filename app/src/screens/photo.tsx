import { h, useState } from '../react.js';
import { useApp, useRows } from '../store.js';
import { Icon, I, MEALS, MEAL_IC, MEAL_COL, NumInput } from '../ui.js';
import { defaultMeal } from './food.js';
import * as db from '../db.js';
import * as sync from '../sync.js';
import * as C from '../calc.js';

/** Shrink a photo to at most 896 px on its long side, as JPEG, before it leaves the phone. */
export function shrinkPhoto(file: File, max = 896): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), hh = Math.round(img.naturalHeight * k);
      const c = document.createElement('canvas'); c.width = w; c.height = hh; c.getContext('2d')!.drawImage(img, 0, 0, w, hh); URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('not_image')); };
    img.src = url;
  });
}

const words = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && !['with', 'and', 'the', 'fried', 'cooked', 'plain'].includes(w));
/** Closest library food by shared words (at least half of the shorter name), or null. */
export function matchFood(name: string, foods: any[]) {
  const a = words(name); if (!a.length) return null;
  let best: any = null, score = 0;
  for (const f of foods) {
    if (f.deleted || !(Number(f.ref_qty) > 0) || f.kcal == null || f.kcal === '') continue;
    const b = words(f.name); if (!b.length) continue;
    const shared = a.filter((w) => b.includes(w)).length, s = shared / Math.min(a.length, b.length);
    if (s > score || (s === score && best && b.length < words(best.name).length)) { score = s; best = f; }
  }
  return score >= 0.5 ? best : null;
}

const ERR: Record<string, string> = {
  no_key: 'Photo estimates aren\'t switched on yet: a free Gemini key needs adding to your Apps Script (README, Phase 6).',
  bad_key: 'The Gemini key in Apps Script was refused. Check GEMINI_API_KEY in Script Properties.',
  quota: 'Today\'s free Gemini allowance is used up. Try again later, or log it by hand.',
  blocked: 'Gemini declined to describe this photo. Try another photo, or log it by hand.',
  unreadable: 'Gemini\'s answer couldn\'t be read. Try again, or log it by hand.',
  image: 'That photo couldn\'t be used. Try another.', image_too_big: 'That photo is too large. Try another.',
};

export function Photo() {
  const app = useApp(), u = app.units, foods = useRows('foods', app.profileId);
  const [ack, setAck] = useState<boolean | null>(null);
  const [img, setImg] = useState(''), [hint, setHint] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [items, setItems] = useState<any[] | null>(null), [notes, setNotes] = useState(''), [model, setModel] = useState('');
  const [meal, setMeal] = useState(app.params.meal || defaultMeal());
  if (ack === null) { db.meta('gemini:ack').then((v) => setAck(!!v)); return null; }
  const pick = async (e: any) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; setErr(''); setItems(null); try { setImg(await shrinkPhoto(f)); } catch (x) { setErr(ERR.image); } };
  const send = async () => {
    setBusy(true); setErr('');
    try {
      const s = await db.meta<sync.Session>('session');
      const r = await sync.call({ action: 'photoEstimate', token: s && s.token, image: img.split(',')[1], hint: hint.trim() }, 120000);
      if (!r.ok) { setErr(ERR[r.error] || 'Couldn\'t get an estimate (' + r.error + '). Try again, or log it by hand.'); return; }
      setModel(r.model || ''); setNotes(r.notes || '');
      setItems(r.items.map((it: any) => { const m = matchFood(it.name, foods || []); return { ...it, on: true, g0: it.grams, match: m, useLib: !!m }; }));
    } catch (e: any) {
      const m = String((e && e.message) || e);
      setErr(/abort/i.test(m) || (e && e.name === 'AbortError') ? 'Gemini took more than 2 minutes to answer. Try again; it\'s usually faster the second time. If it keeps happening, set GEMINI_MODEL to gemini-2.5-flash in Apps Script.' : navigator.onLine === false ? 'You\'re offline. Connect to the internet and try again.' : 'Couldn\'t reach your Sheet: ' + m);
    }
    finally { setBusy(false); }
  };
  const valuesOf = (it: any) => {                     // for the grams now shown
    if (it.useLib && it.match) { const n = C.portion(it.match, it.grams); return { kcal: n.kcal, p: n.p, c: n.c, f: n.f, fib: n.fib }; }
    const k = it.g0 > 0 ? it.grams / it.g0 : 0, sc = (v: any) => (v == null ? null : v * k);
    return { kcal: sc(it.kcal), p: sc(it.p), c: sc(it.c), f: sc(it.f), fib: sc(it.fib) };
  };
  const upd = (i: number, p: any) => setItems(items!.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const chosen = (items || []).filter((x) => x.on && x.grams > 0);
  const total = chosen.reduce((t, x) => t + (valuesOf(x).kcal || 0), 0);
  const log = async () => {
    const r1 = (v: any) => (v == null ? null : Math.round(v * 10) / 10);
    for (const it of chosen) {
      const v = valuesOf(it);
      await app.save('diary', { date: app.date, meal, food_id: it.useLib && it.match ? it.match.id : '', name: it.useLib && it.match ? it.match.name : it.name, qty: it.grams, unit: 'g', grams: it.grams, kcal: r1(v.kcal), p: r1(v.p), c: r1(v.c), f: r1(v.f), fib: r1(v.fib), origin: 'ai', logged_at: new Date().toISOString() });
    }
    app.toast(chosen.length + ' item' + (chosen.length === 1 ? '' : 's') + ' added to ' + meal); app.nav('diary');
  };

  if (!ack) return <div className="col gap12">
    <div className="card col gap8">
      <div className="row" style={{ gap: 12 }}><span className="av" style={{ background: 'linear-gradient(135deg,#EC4899,#A855F7 55%,#6366F1)', color: '#fff' }}><Icon d={I.camera} /></span><div className="h2" style={{ fontSize: 17 }}>Before you use photo estimates</div></div>
      <ul className="sm" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
        <li>Each photo you choose to send goes to <b>Google Gemini</b> through your own Apps Script. You confirm every photo before it's sent.</li>
        <li>On Gemini's <b>free tier, Google may use what you send to improve its products</b>, and people at Google may review it. Don't include faces, documents or anything private.</li>
        <li>This app doesn't keep the photo. Only the foods you confirm are saved, marked "AI estimate".</li>
        <li>Portions and calories are estimates. You can correct every item before logging.</li>
      </ul>
    </div>
    <button className="btn" onClick={async () => { await db.setMeta('gemini:ack', true); setAck(true); }}>I understand</button>
    <button className="btn2" onClick={() => app.nav('quick', { meal })}>Log by hand instead</button>
  </div>;

  return <div className="col gap12">
    {!img ? <div className="grid2">
      <label className="btn2" style={{ cursor: 'pointer', minHeight: 96, flexDirection: 'column' }}><Icon d={I.camera} size={24} />Take photo<input type="file" accept="image/*" capture="environment" onChange={pick} style={{ display: 'none' }} /></label>
      <label className="btn2" style={{ cursor: 'pointer', minHeight: 96, flexDirection: 'column' }}><Icon d={I.image} size={24} />Choose photo<input id="photo-file" type="file" accept="image/*" onChange={pick} style={{ display: 'none' }} /></label>
    </div> : <div style={{ position: 'relative' }}><img src={img} alt="Your meal" style={{ width: '100%', borderRadius: 20, display: 'block', maxHeight: 320, objectFit: 'cover' }} />
      <button className="chip s" style={{ position: 'absolute', right: 10, top: 10 }} onClick={() => { setImg(''); setItems(null); setErr(''); }}>Change photo</button></div>}
    {img && !items ? <div className="col gap8">
      <label className="f">Anything Gemini can't see? (optional)<input className="inp" id="photo-hint" value={hint} onChange={(e: any) => setHint(e.target.value)} placeholder="e.g. 1 cup rice, cooked in coconut milk" /></label>
      <button className="btn" id="photo-send" disabled={busy} onClick={send}>{busy ? 'Asking Gemini…' : 'Send this photo to Google Gemini'}</button>
      <div className="lbl xs">Free tier: Google may use this photo to improve its products.</div>
    </div> : null}
    {err ? <div className="col gap8"><div className="err">{err}</div><button className="btn2" onClick={() => app.nav('quick', { meal })}>Log by hand</button></div> : null}
    {items ? <div className="col gap12">
      {items.length ? <div className="card list">{items.map((it, i) => { const v = valuesOf(it); return <div key={i} className="li" style={{ cursor: 'default', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
        <input type="checkbox" checked={it.on} aria-label={'Include ' + it.name} onChange={(e: any) => upd(i, { on: e.target.checked })} style={{ width: 22, height: 22, marginTop: 2 }} />
        <div className="f1" style={{ minWidth: 160 }}>
          <div className="row wrap" style={{ gap: 6 }}><span className="sb">{it.useLib && it.match ? it.match.name : it.name}</span><span className="tag" style={{ color: it.confidence === 'high' ? 'var(--green)' : it.confidence === 'medium' ? 'var(--amber)' : 'var(--red)' }}>{it.confidence} confidence</span></div>
          <div className="lbl sm num">{C.fmtE(v.kcal, u)} {u.en} · P {C.fmt1(v.p)} · C {C.fmt1(v.c)} · F {C.fmt1(v.f)}{v.fib == null ? ' · fiber unknown' : ''}</div>
          {it.match ? <label className="row" style={{ gap: 8, marginTop: 6, fontSize: 13 }}><input type="checkbox" checked={it.useLib} onChange={(e: any) => upd(i, { useLib: e.target.checked })} />Use values from your library: {it.match.name}</label> : null}
        </div>
        <label className="f" style={{ width: 96 }}>Grams<NumInput label={'Grams of ' + it.name} value={it.grams} onChange={(n: any) => upd(i, { grams: Math.max(0, n || 0) })} /></label>
      </div>; })}</div> : <div className="card sm">Gemini didn't find any food in this photo.</div>}
      {notes ? <div className="lbl sm">Gemini's note: {notes}</div> : null}
      <div className="grid5" style={{ gap: 6 }}>{MEALS.map((m) => <button key={m} className="mini" aria-pressed={m === meal} style={m === meal ? { borderColor: MEAL_COL[m], color: MEAL_COL[m], background: MEAL_COL[m] + '14' } : undefined} onClick={() => setMeal(m)}><Icon d={MEAL_IC[m]} size={18} />{m}</button>)}</div>
      <button className="btn" id="photo-log" disabled={!chosen.length} onClick={log}>Log {chosen.length} item{chosen.length === 1 ? '' : 's'} · {C.fmtE(total, u)} {u.en}</button>
      <div className="lbl xs" style={{ textAlign: 'center' }}>Saved as "AI estimate"{model ? ' · ' + model : ''}. Edit or delete them in the diary any time.</div>
    </div> : null}
  </div>;
}
