import { h, useState } from '../react.js';
import { useApp, useRows, favList } from '../store.js';
import { Icon, I, MEALS, MEAL_IC, MEAL_COL, Sheet, Segs, NumField, TextField } from '../ui.js';
import { defaultMeal } from './food.js';
import * as C from '../calc.js';
export function LogSheet({ open, meal: m0, onClose }) {
    const app = useApp(), u = app.units, diary = useRows('diary', app.profileId), foods = useRows('foods', app.profileId);
    const [meal, setMeal] = useState('');
    const [pick, setPick] = useState(false);
    const meal1 = meal || m0 || defaultMeal();
    const go = (s, p = {}) => { setMeal(''); setPick(false); onClose(); app.nav(s, { meal: meal1, ...p }); };
    const recents = [];
    const seen = {};
    (diary || []).slice().sort((a, b) => String(b.logged_at).localeCompare(String(a.logged_at))).forEach((d) => { const k = d.food_id || 'q:' + d.name; if (seen[k] || recents.length >= 5)
        return; seen[k] = 1; recents.push(d); });
    const relog = async (d) => {
        await app.save('diary', { ...d, id: undefined, date: app.date, meal: meal1, logged_at: new Date().toISOString() });
        app.toast(d.name + ' added to ' + meal1);
    };
    const tile = (icon, t, s, grad, onClick, tag = '', tagNew = false) => h("button", { className: "lt", onClick: onClick, disabled: !onClick, "aria-label": t + (tag && !tagNew ? ' (' + tag + ')' : '') },
        h("span", { className: "lti", style: { background: grad } },
            h(Icon, { d: icon, size: 22 })),
        h("span", { className: "ltt" }, t),
        h("span", { className: "lts" }, s),
        tag ? h("span", { className: 'ltag' + (tagNew ? ' new' : '') }, tag) : null);
    return h(Sheet, { open: open, onClose: () => { setPick(false); setMeal(''); onClose(); }, title: "" },
        h("div", { className: "row between", style: { marginTop: -6 } },
            h("button", { onClick: () => setPick(!pick), style: { border: 0, background: 'none', padding: 0, textAlign: 'left', color: 'var(--ink)', cursor: 'pointer', fontFamily: 'inherit' }, "aria-expanded": pick, "aria-label": 'Adding to ' + meal1 + '. Change meal' },
                h("div", { className: "lbl sm" },
                    "Add to \u00B7 ",
                    app.date === C.today() ? 'Today' : C.fmtDate(app.date)),
                h("div", { className: "row h2", style: { gap: 4, fontSize: 21 } },
                    meal1,
                    h(Icon, { d: I.chevD, size: 16 }))),
            h("button", { className: "ib2", "aria-label": "Close", onClick: () => { setPick(false); onClose(); } },
                h(Icon, { d: I.close, size: 18 }))),
        pick ? h("div", { className: "grid5", style: { marginTop: 10, gap: 6 } }, MEALS.map((m) => h("button", { key: m, className: "mini", "aria-pressed": m === meal1, style: m === meal1 ? { borderColor: MEAL_COL[m], color: MEAL_COL[m] } : undefined, onClick: () => { setMeal(m); setPick(false); } },
            h(Icon, { d: MEAL_IC[m], size: 18 }),
            m))) : null,
        h("div", { className: "tiles", style: { marginTop: 14 } },
            tile(I.search, 'Search foods', 'Your library and recipes', 'linear-gradient(135deg,#6D28D9,#4F46E5 45%,#0EA5E9)', () => go('library')),
            tile(I.label, 'Nutrition label', 'Type values from the pack', 'linear-gradient(135deg,#FB923C,#F43F5E 55%,#BE185D)', () => go('label'), 'New', true),
            tile(I.barcode, 'Scan barcode', 'Your library, then Open Food Facts', 'linear-gradient(135deg,#14B8A6,#0EA5E9 55%,#2563EB)', () => go('scan')),
            tile(I.camera, 'Snap a meal', 'AI estimate, you confirm', 'linear-gradient(135deg,#EC4899,#A855F7 55%,#6366F1)', () => go('photo'))),
        h("button", { className: "quick", style: { marginTop: 10 }, onClick: () => go('quick') },
            h("span", { className: "qi", style: { background: '#FEF3C7', color: '#D97706' } },
                h(Icon, { d: I.bolt, size: 18 })),
            h("span", { className: "f1" },
                h("b", null, "Quick add"),
                h("span", null, "Just calories and macros, no food item")),
            h(Icon, { d: I.right, size: 18 })),
        h("div", { className: "minis", style: { marginTop: 10 } }, [['Water', I.drop, () => go('water')], ['Weight', I.scale, () => go('weight', { add: 1 })], ['Waist', I.tape, () => go('body', { add: 'waist' })], ['Recipe', I.pot, () => go('recipe')]].map(([l, d, f]) => h("button", { key: l, className: "mini", onClick: f },
            h(Icon, { d: d, size: 18 }),
            l))),
        recents.length ? h("div", { style: { marginTop: 12 } },
            h("div", { className: "row between", style: { padding: '2px 2px 6px' } },
                h("span", { className: "h2", style: { fontSize: 15 } }, "Recent"),
                favList(app, foods).length ? h("button", { className: "link", onClick: () => go('library', { tab: 'fav' }) }, "Favourites") : null),
            recents.map((d) => h("div", { key: d.id, className: "rc" },
                h("span", { className: "rci", style: { background: MEAL_COL[d.meal] + '1F', color: MEAL_COL[d.meal] } },
                    h(Icon, { d: MEAL_IC[d.meal] || I.apple, size: 16 })),
                h("div", { className: "f1" },
                    h("div", { className: "rcn" }, d.name),
                    h("div", { className: "rcs" },
                        C.fmtX(d.qty),
                        " ",
                        d.unit)),
                h("span", { className: "num b" }, C.fmtE(d.kcal, u)),
                h("button", { className: "rca", "aria-label": 'Add ' + d.name + ' again to ' + meal1, onClick: () => relog(d) },
                    h(Icon, { d: I.plus, size: 16 }))))) : null);
}
function MealPick({ meal, setMeal }) {
    return h("div", { className: "grid5", style: { gap: 6 } }, MEALS.map((m) => h("button", { key: m, className: "mini", "aria-pressed": m === meal, style: m === meal ? { borderColor: MEAL_COL[m], color: MEAL_COL[m], background: MEAL_COL[m] + '14' } : undefined, onClick: () => setMeal(m) },
        h(Icon, { d: MEAL_IC[m], size: 18 }),
        m)));
}
export function QuickAdd() {
    const app = useApp(), u = app.units;
    const [meal, setMeal] = useState(app.params.meal || defaultMeal());
    const [f, setF] = useState({ name: '', e: null, p: null, c: null, f: null, fib: null });
    const ok = f.e != null && f.e >= 0 && f.e <= C.toEnergy(20000, u);
    const save = async () => {
        await app.save('diary', { date: app.date, meal, food_id: '', name: f.name.trim() || 'Quick add', qty: 1, unit: 'entry', grams: '', kcal: Math.round(C.fromEnergy(f.e, u) * 10) / 10, p: f.p, c: f.c, f: f.f, fib: f.fib, origin: 'quick', logged_at: new Date().toISOString() });
        app.toast('Added to ' + meal);
        app.nav('diary');
    };
    return h("div", { className: "col gap12" },
        h(MealPick, { meal: meal, setMeal: setMeal }),
        h("div", { className: "card col gap12" },
            h(TextField, { label: "Label (optional)", id: "qa-name", value: f.name, onChange: (v) => setF({ ...f, name: v }), placeholder: "e.g. Office merienda" }),
            h(NumField, { label: 'Energy (' + u.en + ')', id: "qa-kcal", value: f.e, onChange: (v) => setF({ ...f, e: v }), unit: u.en, min: 0 }),
            h("div", { className: "grid2" }, [['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat'], ['fib', 'Fiber']].map(([k, l]) => h(NumField, { key: k, label: l, id: 'qa-' + k, value: f[k], onChange: (v) => setF({ ...f, [k]: v }), unit: "g", min: 0 }))),
            h("div", { className: "lbl sm" }, "Leave a macro blank if you don't know it. It's saved as unknown, not 0.")),
        h("button", { className: "btn", disabled: !ok, onClick: save },
            "Log to ",
            meal));
}
const LF = [['p', 'Protein', 'g', false], ['c', 'Carbohydrates', 'g', false], ['f', 'Total fat', 'g', false], ['fib', 'Fiber', 'g', false], ['sugar', 'Sugars', 'g', true], ['satfat', 'Saturated fat', 'g', true], ['sodium', 'Sodium', 'mg', false]];
export function Label() {
    const app = useApp(), u = app.units;
    const [meal, setMeal] = useState(app.params.meal || defaultMeal());
    const [v, setV] = useState({ name: '', brand: '', serving: null, perPack: null, basis: 'serving', e: null, p: null, c: null, f: null, fib: null, sugar: null, satfat: null, sodium: null });
    const [mode, setMode] = useState('servings');
    const [amt, setAmt] = useState(1);
    const [keep, setKeep] = useState(true);
    const [busy, setBusy] = useState(false);
    const set = (k, x) => setV({ ...v, [k]: x });
    const perG = v.basis === 'serving' ? v.serving : 100;
    const eaten = mode === 'servings' ? (amt || 0) * (v.serving || 0) : amt || 0;
    const valid = v.name.trim() && v.e != null && perG > 0 && eaten > 0 && (v.basis === '100g' || v.serving > 0) && (mode === 'grams' || v.serving > 0);
    const k = perG > 0 ? eaten / perG : 0;
    const nut = (key) => (v[key] == null ? null : v[key] * k);
    const kcalEaten = v.e == null ? null : C.fromEnergy(v.e, u) * k;
    const per100 = (key) => (v[key] == null || !(perG > 0) ? null : Math.round((v[key] / perG) * 100 * 1000) / 1000);
    const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);
    const step = mode === 'servings' ? 0.5 : 10;
    const save = async () => {
        setBusy(true);
        try {
            const name = (v.brand.trim() ? v.brand.trim() + ' ' : '') + v.name.trim();
            let food_id = '';
            if (keep) {
                const food = await app.save('foods', { name, kind: 'prepared', ref_qty: 100, ref_unit: 'g', kcal: v.e == null ? null : Math.round((C.fromEnergy(v.e, u) / perG) * 100 * 10) / 10, p: per100('p'), c: per100('c'), f: per100('f'), fib: per100('fib'), sugar: per100('sugar'), satfat: per100('satfat'), sodium: per100('sodium'), custom_name: v.serving > 0 ? 'serving' : '', custom_g: v.serving > 0 ? v.serving : null, origin: 'label', barcode: app.params.barcode ? 'ean:' + app.params.barcode : '', fav: false });
                food_id = food && food.id ? food.id : '';
            }
            await app.save('diary', { date: app.date, meal, food_id, name, qty: mode === 'servings' ? amt : eaten, unit: mode === 'servings' ? 'serving' : 'g', grams: r1(eaten), kcal: r1(kcalEaten), p: r1(nut('p')), c: r1(nut('c')), f: r1(nut('f')), fib: r1(nut('fib')), origin: 'label', logged_at: new Date().toISOString() });
            app.toast(name + ' added to ' + meal);
            app.nav('diary');
        }
        finally {
            setBusy(false);
        }
    };
    const field = (key, l, unit, sub) => h("label", { key: key, className: 'nf' + (sub ? ' sub' : '') },
        h("span", null, l),
        h("span", { className: "nfin" },
            h("input", { type: "number", inputMode: "decimal", min: "0", "aria-label": l + ' in ' + unit, placeholder: "\u2014", value: v[key] == null ? '' : v[key], onChange: (e) => set(key, e.target.value === '' ? null : Math.max(0, Number(e.target.value))) }),
            h("em", null, unit)));
    return h("div", { className: "col gap12" },
        app.params.barcode ? h("div", { className: "lbl sm" },
            "Barcode ",
            h("span", { className: "num b" }, app.params.barcode),
            " will be saved with this food, so the next scan finds it.") : null,
        h("div", { className: "card col gap8", style: { padding: 12 } },
            h(TextField, { label: "Product name", id: "lb-name", value: v.name, onChange: (x) => set('name', x), placeholder: "e.g. Crackers, original" }),
            h(TextField, { label: "Brand (optional)", id: "lb-brand", value: v.brand, onChange: (x) => set('brand', x), placeholder: "e.g. Rebisco" }),
            h("div", { className: "grid2" },
                h(NumField, { label: "Serving size", id: "lb-serving", value: v.serving, onChange: (x) => set('serving', x), unit: "g", min: 0 }),
                h(NumField, { label: "Servings per pack", id: "lb-perpack", value: v.perPack, onChange: (x) => set('perPack', x), min: 0 }))),
        h(Segs, { label: "The label values are", items: [['serving', 'Values per serving'], ['100g', 'Per 100 g']], value: v.basis, onPick: (x) => set('basis', x) }),
        h("div", { className: "nlabel" },
            h("div", { className: "lhd" },
                h("b", null, "Nutrition Facts"),
                h("span", null, v.basis === 'serving' ? (v.serving ? 'per ' + C.fmtX(v.serving) + ' g serving' : 'per serving') : 'per 100 g')),
            h("label", { className: "nf kcal" },
                h("span", null, "Calories"),
                h("span", { className: "nfin", style: { borderColor: 'var(--acc)' } },
                    h("input", { id: "lb-kcal", type: "number", inputMode: "decimal", min: "0", "aria-label": 'Energy in ' + u.en, placeholder: "\u2014", value: v.e == null ? '' : v.e, onChange: (e) => set('e', e.target.value === '' ? null : Math.max(0, Number(e.target.value))) }),
                    h("em", null, u.en))),
            h("div", { className: "ngrid" }, LF.map(([key, l, unit, sub]) => field(key, l, unit, sub))),
            h("div", { className: "lbl xs", style: { marginTop: 6 } }, "Leave a value blank if it isn't on the label. It's saved as unknown, not 0.")),
        v.basis === 'serving' && !(v.serving > 0) ? h("div", { className: "warn" }, "Enter the serving size in grams so the values can be scaled.") : null,
        h("div", { className: "card col gap12", style: { padding: 13 } },
            h("div", { className: "row between" },
                h("span", { className: "sb", style: { fontSize: 14 } }, "How much did you eat?"),
                h("div", { style: { width: 150 } },
                    h(Segs, { small: true, label: "Amount in", items: [['servings', 'Servings'], ['grams', 'Grams']], value: mode, onPick: (x) => { setMode(x); setAmt(x === 'servings' ? 1 : v.serving || 100); } }))),
            h("div", { className: "row between" },
                h("div", { className: "stp" },
                    h("button", { "aria-label": "Less", onClick: () => setAmt(Math.max(0, Math.round(((amt || 0) - step) * 100) / 100)) },
                        h(Icon, { d: I.minus, size: 18 })),
                    h("input", { id: "lb-amt", type: "number", inputMode: "decimal", "aria-label": mode === 'servings' ? 'Servings eaten' : 'Grams eaten', value: amt == null ? '' : amt, onChange: (e) => setAmt(e.target.value === '' ? null : Math.max(0, Number(e.target.value))) }),
                    h("button", { "aria-label": "More", onClick: () => setAmt(Math.round(((amt || 0) + step) * 100) / 100) },
                        h(Icon, { d: I.plus, size: 18 }))),
                h("span", { className: "h2", style: { color: 'var(--mut)' } }, mode === 'servings' ? (v.serving > 0 ? '= ' + C.fmtX(eaten) + ' g' : '') : v.serving > 0 ? '= ' + C.fmtX(eaten / v.serving) + ' servings' : '')),
            v.perPack > 0 && v.serving > 0 ? h("div", { className: "chips" }, [['1 serving', v.serving], ['Half pack', (v.perPack * v.serving) / 2], ['Whole pack', v.perPack * v.serving]].map(([l, g]) => h("button", { key: l, className: "chip s", onClick: () => { setMode('grams'); setAmt(Math.round(g * 10) / 10); } }, l))) : null,
            h("div", { className: "res", "aria-live": "polite" }, [[kcalEaten == null ? '—' : C.fmtE(kcalEaten, u), u.en], [nut('p') == null ? '—' : C.fmt1(nut('p')), 'protein'], [nut('c') == null ? '—' : C.fmt1(nut('c')), 'carbs'], [nut('f') == null ? '—' : C.fmt1(nut('f')), 'fat']].map(([x, l]) => h("div", { key: l },
                h("b", { className: "num" }, x),
                h("span", null, l))))),
        h(MealPick, { meal: meal, setMeal: setMeal }),
        h("button", { className: "chk", role: "checkbox", "aria-checked": keep, onClick: () => setKeep(!keep) },
            h("span", { className: 'cb' + (keep ? ' on' : '') }, keep ? h(Icon, { d: I.check, size: 14 }) : null),
            "Save to my foods for next time"),
        h("button", { className: "btn", id: "lb-log", disabled: !valid || busy, onClick: save },
            "Log to ",
            meal));
}
