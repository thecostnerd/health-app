import { h, useState, useEffect, useRef } from '../react.js';
import { useApp } from '../store.js';
import { Icon, I, SrcTag } from '../ui.js';
import { decodeImage, normaliseCode } from '../barcode.js';
import { lookupBarcode, barcodeKeys, toFoodRow, OnlineFood } from '../online.js';
import { defaultMeal } from './food.js';
import * as C from '../calc.js';
import * as db from '../db.js';

/** Barcode scanner: camera → code → your shared library, else Open Food Facts, else type it from the label. */
export function Scan() {
  const app = useApp(), u = app.units;
  const meal = app.params.meal || defaultMeal();
  const video = useRef<any>(null), stream = useRef<any>(null), timer = useRef<any>(null), typing = useRef(false);
  const [cam, setCam] = useState<'starting' | 'on' | 'off' | 'denied' | 'none'>('starting');
  const [code, setCode] = useState(''), [typed, setTyped] = useState('');
  const [state, setState] = useState<any>(null);          // { busy } | { found: OnlineFood } | { missing: true } | { error }
  const stop = () => { clearInterval(timer.current); timer.current = null; if (stream.current) { stream.current.getTracks().forEach((t: any) => t.stop()); stream.current = null; } };
  const start = async () => {
    setCode(''); setState(null); setCam('starting');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setCam('none'); return; }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (typing.current) { stop(); setCam('off'); return; }   // you started typing the number while the camera was starting
      const v = video.current; v.srcObject = stream.current; v.setAttribute('playsinline', ''); v.muted = true; await v.play(); setCam('on');
      const W: any = window; let detector: any = null;
      if ('BarcodeDetector' in W) { try { const f = await W.BarcodeDetector.getSupportedFormats(); const want = ['ean_13', 'ean_8', 'upc_a', 'upc_e'].filter((x) => f.includes(x)); if (want.length) detector = new W.BarcodeDetector({ formats: want }); } catch (e) { detector = null; } }
      const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true } as any) as CanvasRenderingContext2D;
      let busy = false;
      timer.current = setInterval(async () => {
        if (busy || !v.videoWidth) return; busy = true;
        try {
          let got: string | null = null;
          if (detector) { const r = await detector.detect(v); for (const b of r || []) { got = normaliseCode(b.rawValue); if (got) break; } }
          if (!got) {                                                     // our own reader: the middle band of the frame
            const w = 720, scale = w / v.videoWidth, hh = Math.round(v.videoHeight * scale * 0.5);
            canvas.width = w; canvas.height = hh;
            ctx.drawImage(v, 0, v.videoHeight * 0.25, v.videoWidth, v.videoHeight * 0.5, 0, 0, w, hh);
            got = decodeImage(ctx.getImageData(0, 0, w, hh).data, w, hh);
          }
          if (got && typing.current) return;
          if (got) { stop(); setCam('off'); try { (navigator as any).vibrate && (navigator as any).vibrate(60); } catch (e) {} found(got); }
        } catch (e) { /* keep scanning */ } finally { busy = false; }
      }, 180);
    } catch (e: any) { setCam(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'denied' : 'none'); }
  };
  useEffect(() => { start(); return stop; }, []);
  const found = async (c: string) => {
    setCode(c);
    // Read the library now (not the copy from when the camera loop started), so a pack added a moment ago is found.
    const keys = barcodeKeys(c), mine = (await db.all('foods', app.profileId)).find((f) => !f.deleted && keys.includes(String(f.barcode || '')));
    if (mine) { app.toast('Found in your library'); app.nav('add', { foodId: mine.id, meal }); return; }
    setState({ busy: true });
    try { const x = await lookupBarcode(c); setState(x ? { found: x } : { missing: true }); }
    catch (e: any) { setState({ error: 'Couldn\'t reach Open Food Facts. Check the connection, or enter it from the label.' }); }
  };
  const use = async (x: OnlineFood) => { const row = await app.save('foods', { ...toFoodRow(x), barcode: 'off:' + code }); app.toast('Added to the shared library'); app.nav('add', { foodId: row.id, meal }); };
  const manual = normaliseCode(typed);
  const per = (v: any, unit = 'g') => (v == null ? '—' : (unit === 'mg' ? C.fmt0(v) : C.fmt1(v)) + ' ' + unit);
  return <div className="col gap12">
    {!code ? <div style={{ position: 'relative', borderRadius: 22, overflow: 'hidden', background: '#000', aspectRatio: '4 / 3' }}>
      <video ref={video} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', display: cam === 'on' ? 'block' : 'none' }} />
      {cam === 'on' ? <div aria-hidden="true" style={{ position: 'absolute', left: '8%', right: '8%', top: '30%', bottom: '30%', border: '3px solid rgba(255,255,255,.9)', borderRadius: 16, boxShadow: '0 0 0 999px rgba(0,0,0,.35)' }}><div style={{ position: 'absolute', left: 8, right: 8, top: '50%', height: 2, background: '#F43F5E', opacity: 0.85 }} /></div> : null}
      {cam !== 'on' ? <div className="col" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', color: '#fff', textAlign: 'center', padding: 20, gap: 8 }}>
        <Icon d={I.barcode} size={34} />
        <div className="sb">{cam === 'starting' ? 'Starting the camera…' : cam === 'denied' ? 'Camera access is off' : 'No camera available here'}</div>
        {cam === 'denied' ? <div className="sm" style={{ opacity: 0.85 }}>Allow the camera for this app in the phone's settings, or type the number below.</div> : null}
      </div> : null}
    </div> : null}
    {!code && cam === 'on' ? <div className="lbl sm" style={{ textAlign: 'center' }}>Hold the barcode flat inside the frame, about a hand's width away.</div> : null}

    {code ? <div className="card col gap8">
      <div className="row between"><span className="lbl">Barcode</span><span className="num b">{code}</span></div>
      {state && state.busy ? <div className="lbl sm">Looking it up…</div> : null}
      {state && state.found ? <div className="col gap12">
        <div><div className="h2" style={{ fontSize: 17 }}>{state.found.name}</div><div className="row wrap" style={{ gap: 6, marginTop: 4 }}>{state.found.brand ? <span className="tag">{state.found.brand}</span> : null}<SrcTag origin="off" />{state.found.note ? <span className="lbl xs">{state.found.note}</span> : null}</div></div>
        <div className="nlabel"><div className="lhd"><b>Per 100 g</b><span>{state.found.serving_g ? '1 serving = ' + C.fmtX(state.found.serving_g) + ' g' : 'no serving size given'}</span></div>
          <div className="nf kcal"><span>Calories</span><b className="num">{C.fmtE(state.found.kcal, u)} {u.en}</b></div>
          <div className="ngrid">{[['Protein', state.found.p], ['Carbohydrates', state.found.c], ['Total fat', state.found.f], ['Fiber', state.found.fib], ['Sugars', state.found.sugar], ['Saturated fat', state.found.satfat]].map(([l, v]: any) => <div key={l} className="nf"><span>{l}</span><b className="num">{per(v)}</b></div>)}<div className="nf"><span>Sodium</span><b className="num">{per(state.found.sodium, 'mg')}</b></div></div></div>
        <div className="lbl sm">"—" means Open Food Facts doesn't list it; it's saved as unknown, not 0. Check against the pack if you can.</div>
        <button className="btn" onClick={() => use(state.found)}>Add to library and log</button>
        <button className="btn2" onClick={() => app.nav('label', { meal, barcode: code })}>The pack says something different: enter from the label</button>
      </div> : null}
      {state && state.missing ? <div className="col gap8"><div className="sb">Not on Open Food Facts yet</div><div className="lbl sm">Type the values from the pack once. It's saved with this barcode, so the next scan (by either of you) finds it straight away.</div>
        <button className="btn" onClick={() => app.nav('label', { meal, barcode: code })}><Icon d={I.label} size={18} />Enter from the nutrition label</button></div> : null}
      {state && state.error ? <div className="col gap8"><div className="err">{state.error}</div><button className="btn" onClick={() => app.nav('label', { meal, barcode: code })}>Enter from the nutrition label</button></div> : null}
      <button className="link" style={{ alignSelf: 'flex-start' }} onClick={start}>Scan another</button>
    </div> : null}

    <div className="card col gap8" style={{ padding: 12 }}>
      <label className="f">Or type the barcode number<input className="inp num" id="bc-typed" inputMode="numeric" placeholder="e.g. 4800016644504" value={typed} onFocus={() => { typing.current = true; stop(); setCam('off'); }} onChange={(e: any) => setTyped(e.target.value)} /></label>
      {typed && !manual ? <div className="warn">That isn't a valid EAN-13, UPC-A or EAN-8 number yet.</div> : null}
      <button className="btn2" disabled={!manual} onClick={() => { stop(); setCam('off'); found(manual as string); }}>Look it up</button>
    </div>
  </div>;
}
