import { h, useState, useEffect, useRef } from '../react.js';
import { useApp } from '../store.js';
import { Icon, I, SrcTag } from '../ui.js';
import { decodeImage, normaliseCode } from '../barcode.js';
import { lookupBarcode, barcodeKeys, toFoodRow } from '../online.js';
import { defaultMeal } from './food.js';
import * as C from '../calc.js';
import * as db from '../db.js';
export function Scan() {
    const app = useApp(), u = app.units;
    const meal = app.params.meal || defaultMeal();
    const video = useRef(null), stream = useRef(null), timer = useRef(null), typing = useRef(false);
    const [cam, setCam] = useState('starting');
    const [code, setCode] = useState(''), [typed, setTyped] = useState('');
    const [state, setState] = useState(null);
    const stop = () => { clearInterval(timer.current); timer.current = null; if (stream.current) {
        stream.current.getTracks().forEach((t) => t.stop());
        stream.current = null;
    } };
    const start = async () => {
        setCode('');
        setState(null);
        setCam('starting');
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setCam('none');
            return;
        }
        try {
            stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
            if (typing.current) {
                stop();
                setCam('off');
                return;
            }
            const v = video.current;
            v.srcObject = stream.current;
            v.setAttribute('playsinline', '');
            v.muted = true;
            await v.play();
            setCam('on');
            const W = window;
            let detector = null;
            if ('BarcodeDetector' in W) {
                try {
                    const f = await W.BarcodeDetector.getSupportedFormats();
                    const want = ['ean_13', 'ean_8', 'upc_a', 'upc_e'].filter((x) => f.includes(x));
                    if (want.length)
                        detector = new W.BarcodeDetector({ formats: want });
                }
                catch (e) {
                    detector = null;
                }
            }
            const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
            let busy = false;
            timer.current = setInterval(async () => {
                if (busy || !v.videoWidth)
                    return;
                busy = true;
                try {
                    let got = null;
                    if (detector) {
                        const r = await detector.detect(v);
                        for (const b of r || []) {
                            got = normaliseCode(b.rawValue);
                            if (got)
                                break;
                        }
                    }
                    if (!got) {
                        const w = 720, scale = w / v.videoWidth, hh = Math.round(v.videoHeight * scale * 0.5);
                        canvas.width = w;
                        canvas.height = hh;
                        ctx.drawImage(v, 0, v.videoHeight * 0.25, v.videoWidth, v.videoHeight * 0.5, 0, 0, w, hh);
                        got = decodeImage(ctx.getImageData(0, 0, w, hh).data, w, hh);
                    }
                    if (got && typing.current)
                        return;
                    if (got) {
                        stop();
                        setCam('off');
                        try {
                            navigator.vibrate && navigator.vibrate(60);
                        }
                        catch (e) { }
                        found(got);
                    }
                }
                catch (e) { }
                finally {
                    busy = false;
                }
            }, 180);
        }
        catch (e) {
            setCam(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'denied' : 'none');
        }
    };
    useEffect(() => { start(); return stop; }, []);
    const found = async (c) => {
        setCode(c);
        const keys = barcodeKeys(c), mine = (await db.all('foods', app.profileId)).find((f) => !f.deleted && keys.includes(String(f.barcode || '')));
        if (mine) {
            app.toast('Found in your library');
            app.nav('add', { foodId: mine.id, meal });
            return;
        }
        setState({ busy: true });
        try {
            const x = await lookupBarcode(c);
            setState(x ? { found: x } : { missing: true });
        }
        catch (e) {
            setState({ error: 'Couldn\'t reach Open Food Facts. Check the connection, or enter it from the label.' });
        }
    };
    const use = async (x) => { const row = await app.save('foods', { ...toFoodRow(x), barcode: 'off:' + code }); app.toast('Added to the shared library'); app.nav('add', { foodId: row.id, meal }); };
    const manual = normaliseCode(typed);
    const per = (v, unit = 'g') => (v == null ? '—' : (unit === 'mg' ? C.fmt0(v) : C.fmt1(v)) + ' ' + unit);
    return h("div", { className: "col gap12" },
        !code ? h("div", { style: { position: 'relative', borderRadius: 22, overflow: 'hidden', background: '#000', aspectRatio: '4 / 3' } },
            h("video", { ref: video, playsInline: true, muted: true, style: { width: '100%', height: '100%', objectFit: 'cover', display: cam === 'on' ? 'block' : 'none' } }),
            cam === 'on' ? h("div", { "aria-hidden": "true", style: { position: 'absolute', left: '8%', right: '8%', top: '30%', bottom: '30%', border: '3px solid rgba(255,255,255,.9)', borderRadius: 16, boxShadow: '0 0 0 999px rgba(0,0,0,.35)' } },
                h("div", { style: { position: 'absolute', left: 8, right: 8, top: '50%', height: 2, background: '#F43F5E', opacity: 0.85 } })) : null,
            cam !== 'on' ? h("div", { className: "col", style: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', color: '#fff', textAlign: 'center', padding: 20, gap: 8 } },
                h(Icon, { d: I.barcode, size: 34 }),
                h("div", { className: "sb" }, cam === 'starting' ? 'Starting the camera…' : cam === 'denied' ? 'Camera access is off' : 'No camera available here'),
                cam === 'denied' ? h("div", { className: "sm", style: { opacity: 0.85 } }, "Allow the camera for this app in the phone's settings, or type the number below.") : null) : null) : null,
        !code && cam === 'on' ? h("div", { className: "lbl sm", style: { textAlign: 'center' } }, "Hold the barcode flat inside the frame, about a hand's width away.") : null,
        code ? h("div", { className: "card col gap8" },
            h("div", { className: "row between" },
                h("span", { className: "lbl" }, "Barcode"),
                h("span", { className: "num b" }, code)),
            state && state.busy ? h("div", { className: "lbl sm" }, "Looking it up\u2026") : null,
            state && state.found ? h("div", { className: "col gap12" },
                h("div", null,
                    h("div", { className: "h2", style: { fontSize: 17 } }, state.found.name),
                    h("div", { className: "row wrap", style: { gap: 6, marginTop: 4 } },
                        state.found.brand ? h("span", { className: "tag" }, state.found.brand) : null,
                        h(SrcTag, { origin: "off" }),
                        state.found.note ? h("span", { className: "lbl xs" }, state.found.note) : null)),
                h("div", { className: "nlabel" },
                    h("div", { className: "lhd" },
                        h("b", null, "Per 100 g"),
                        h("span", null, state.found.serving_g ? '1 serving = ' + C.fmtX(state.found.serving_g) + ' g' : 'no serving size given')),
                    h("div", { className: "nf kcal" },
                        h("span", null, "Calories"),
                        h("b", { className: "num" },
                            C.fmtE(state.found.kcal, u),
                            " ",
                            u.en)),
                    h("div", { className: "ngrid" },
                        [['Protein', state.found.p], ['Carbohydrates', state.found.c], ['Total fat', state.found.f], ['Fiber', state.found.fib], ['Sugars', state.found.sugar], ['Saturated fat', state.found.satfat]].map(([l, v]) => h("div", { key: l, className: "nf" },
                            h("span", null, l),
                            h("b", { className: "num" }, per(v)))),
                        h("div", { className: "nf" },
                            h("span", null, "Sodium"),
                            h("b", { className: "num" }, per(state.found.sodium, 'mg'))))),
                h("div", { className: "lbl sm" }, "\"\u2014\" means Open Food Facts doesn't list it; it's saved as unknown, not 0. Check against the pack if you can."),
                h("button", { className: "btn", onClick: () => use(state.found) }, "Add to library and log"),
                h("button", { className: "btn2", onClick: () => app.nav('label', { meal, barcode: code }) }, "The pack says something different: enter from the label")) : null,
            state && state.missing ? h("div", { className: "col gap8" },
                h("div", { className: "sb" }, "Not on Open Food Facts yet"),
                h("div", { className: "lbl sm" }, "Type the values from the pack once. It's saved with this barcode, so the next scan (by either of you) finds it straight away."),
                h("button", { className: "btn", onClick: () => app.nav('label', { meal, barcode: code }) },
                    h(Icon, { d: I.label, size: 18 }),
                    "Enter from the nutrition label")) : null,
            state && state.error ? h("div", { className: "col gap8" },
                h("div", { className: "err" }, state.error),
                h("button", { className: "btn", onClick: () => app.nav('label', { meal, barcode: code }) }, "Enter from the nutrition label")) : null,
            h("button", { className: "link", style: { alignSelf: 'flex-start' }, onClick: start }, "Scan another")) : null,
        h("div", { className: "card col gap8", style: { padding: 12 } },
            h("label", { className: "f" },
                "Or type the barcode number",
                h("input", { className: "inp num", id: "bc-typed", inputMode: "numeric", placeholder: "e.g. 4800016644504", value: typed, onFocus: () => { typing.current = true; stop(); setCam('off'); }, onChange: (e) => setTyped(e.target.value) })),
            typed && !manual ? h("div", { className: "warn" }, "That isn't a valid EAN-13, UPC-A or EAN-8 number yet.") : null,
            h("button", { className: "btn2", disabled: !manual, onClick: () => { stop(); setCam('off'); found(manual); } }, "Look it up")));
}
