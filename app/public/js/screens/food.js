import { h, Fragment, useState, useMemo } from '../react.js';
import { favList, toggleFav, useApp, useRows, parseJSON } from '../store.js';
import { Icon, I, FoodIcon, MEALS, MEAL_IC, Chips, Stepper, SrcTag, Empty, NumField, TextField, Sheet, Segs, NumInput } from '../ui.js';
import * as C from '../calc.js';
import { searchOFF, searchUSDA, toFoodRow } from '../online.js';
const UNIT_L = { g: 'g', ml: 'ml', kg: 'kg', oz: 'oz', piece: 'piece', tbsp: 'tbsp', tsp: 'tsp', cup: 'cup', custom: 'serving' };
export function Library() {
    const app = useApp(), u = app.units, foods = useRows('foods', app.profileId), diary = useRows('diary', app.profileId);
    const [q, setQ] = useState('');
    const [tab, setTab] = useState(app.params.tab || 'prepared');
    const [online, setOnline] = useState(null);
    const [pick, setPick] = useState(null);
    const meal = app.params.meal || defaultMeal();
    if (!foods)
        return null;
    const favs = favList(app, foods), isFav = (f) => favs.includes(f.id);
    const freq = {}, atMeal = {}, from = C.addDays(C.today(), -60);
    (diary || []).forEach((e) => { if (e.deleted || !e.food_id || e.date < from)
        return; freq[e.food_id] = (freq[e.food_id] || 0) + 1; if (e.meal === meal)
        atMeal[e.food_id] = (atMeal[e.food_id] || 0) + 1; });
    const rank = (a, b) => (freq[b.id] || 0) - (freq[a.id] || 0);
    const list = foods.filter((f) => (tab === 'recipe' ? f.origin === 'recipe' : tab === 'fav' ? isFav(f) : f.kind === tab && f.origin !== 'recipe') && (!q || f.name.toLowerCase().includes(q.toLowerCase())))
        .sort((a, b) => (isFav(b) ? 1 : 0) - (isFav(a) ? 1 : 0) || rank(a, b) || a.name.localeCompare(b.name));
    const all = q ? foods.filter((f) => f.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => { const ql = q.toLowerCase(), sa = a.name.toLowerCase().startsWith(ql) ? 1 : 0, sb = b.name.toLowerCase().startsWith(ql) ? 1 : 0; return rank(a, b) || sb - sa || a.name.localeCompare(b.name); }) : null;
    const usual = q ? [] : foods.filter((f) => atMeal[f.id]).sort((a, b) => (atMeal[b.id] || 0) - (atMeal[a.id] || 0)).slice(0, 4);
    const shown = all || list;
    const goOnline = async () => {
        const term = q.trim();
        if (term.length < 2)
            return;
        setOnline({ q: term, busy: true, off: [], usda: [] });
        const [o, us] = await Promise.allSettled([searchOFF(term), searchUSDA(term)]);
        setOnline({ q: term, busy: false, off: o.status === 'fulfilled' ? o.value : [], usda: us.status === 'fulfilled' ? us.value : [], offErr: o.status === 'rejected' ? String(o.reason && o.reason.message || 'error') : '', usdaErr: us.status === 'rejected' ? String(us.reason && us.reason.message || 'error') : '' });
    };
    const useOnline = async (x) => {
        const existing = foods.find((f) => f.barcode === x.id);
        const row = existing || (await app.save('foods', toFoodRow(x)));
        setPick(null);
        app.toast(existing ? 'Already in your library' : 'Added to the shared library');
        app.nav('add', { foodId: row.id, meal });
    };
    const per = (v, unit = 'g') => (v == null ? '—' : (unit === 'mg' ? C.fmt0(v) : C.fmt1(v)) + ' ' + unit);
    const onlineRows = (items) => items.map((x) => h("button", { key: x.id, className: "li", onClick: () => setPick(x), "aria-label": x.name + ', ' + C.fmtE(x.kcal, u) + ' ' + u.en + ' per 100 grams. Preview' },
        h("div", { className: "f1" },
            h("div", { style: { fontWeight: 500 } }, x.name),
            h("div", { className: "row wrap", style: { gap: 6, marginTop: 3 } },
                h("span", { className: "lbl sm" },
                    x.brand ? x.brand + ' · ' : '',
                    C.fmtE(x.kcal, u),
                    " ",
                    u.en,
                    " per 100 g"),
                x.fib == null ? h("span", { className: "tag", style: { color: 'var(--amber)' } }, "fiber unknown") : null)),
        h(Icon, { d: I.right, size: 18, style: { color: 'var(--mut)' } })));
    const usdaMsg = (e) => (e === 'no_key' ? 'USDA search isn\'t switched on yet. It needs a free key added to your Apps Script (see the README).' : 'Couldn\'t reach USDA right now.');
    return h("div", { className: "col gap12" },
        h("div", { style: { position: 'relative' } },
            h("input", { className: "inp", "aria-label": "Search foods", placeholder: "Search your library or online", value: q, onChange: (e) => { setQ(e.target.value); setOnline(null); }, onKeyDown: (e) => { if (e.key === 'Enter' && !shown.length)
                    goOnline(); }, style: { paddingLeft: 40 } }),
            h("span", { style: { position: 'absolute', left: 13, top: 13, color: 'var(--mut)' } },
                h(Icon, { d: I.search, size: 18 }))),
        !q ? h(Chips, { items: [['prepared', 'Prepared'], ['ingredient', 'Ingredients'], ['recipe', 'Recipes'], ['fav', 'Favorites']], value: tab, onPick: setTab, small: false }) : null,
        usual.length ? h(Fragment, null,
            h("div", { className: "lbl" },
                "Usual for ",
                meal.toLowerCase()),
            h("div", { className: "card list" }, usual.map((f) => h("button", { key: f.id, className: "li", onClick: () => app.nav('add', { foodId: f.id, meal }) },
                h(FoodIcon, { name: f.name, food: f, size: 34 }),
                h("span", { className: "f1", style: { fontWeight: 500 } }, f.name),
                h("span", { className: "lbl sm" },
                    atMeal[f.id],
                    "\u00D7 lately"),
                h(Icon, { d: I.right, size: 16 }))))) : null,
        h("div", { className: "lbl" },
            "Adding to ",
            meal,
            " \u00B7 ",
            C.fmtDate(app.date),
            q ? ' · Your library (shared)' : ''),
        shown.length ? h("div", { className: "card list" }, shown.map((f) => h("div", { key: f.id, className: "li", style: { cursor: 'default' } },
            h(FoodIcon, { name: f.name, food: f, size: 34 }),
            h("button", { className: "row f1", style: { border: 0, background: 'none', padding: 0, color: 'var(--ink)', font: 'inherit', textAlign: 'left', cursor: 'pointer', gap: 12 }, onClick: () => app.nav('add', { foodId: f.id, meal }) },
                h("div", { className: "f1" },
                    h("div", { style: { fontWeight: 500 } }, f.name),
                    h("div", { className: "row wrap", style: { gap: 6, marginTop: 3 } },
                        h("span", { className: "lbl sm" },
                            C.fmtE(f.kcal, u),
                            " ",
                            u.en,
                            " per ",
                            C.fmtX(f.ref_qty),
                            " ",
                            f.ref_unit),
                        f.fib == null || f.fib === '' ? h("span", { className: "tag", style: { color: 'var(--amber)' } }, "fiber unknown") : null,
                        h(SrcTag, { origin: f.origin === 'manual' ? '' : f.origin })))),
            h("button", { className: "ib", "aria-label": (isFav(f) ? 'Remove ' : 'Add ') + f.name + ' favorite', "aria-pressed": isFav(f), onClick: () => toggleFav(app, foods, f.id), style: { color: isFav(f) ? 'var(--amber)' : 'var(--mut)' } },
                h("svg", { width: "20", height: "20", viewBox: "0 0 24 24", "aria-hidden": "true" },
                    h("path", { d: I.star, fill: isFav(f) ? 'currentColor' : 'none', stroke: "currentColor", strokeWidth: "2", strokeLinejoin: "round" }))),
            h("button", { className: "ib", "aria-label": 'Edit ' + f.name, onClick: () => (f.origin === 'recipe' ? app.nav('recipe', { id: f.id }) : app.nav('food', { id: f.id })) },
                h(Icon, { d: I.edit, size: 18 }))))) : (q ? h("div", { className: "lbl sm" },
            "Nothing in your library matches \"",
            q,
            "\".") : h(Empty, { title: tab === 'recipe' ? 'No recipes yet' : tab === 'fav' ? 'No favorites yet' : 'Nothing here yet', text: "Search online, scan a nutrition label, or build a recipe from ingredients." })),
        q.trim().length >= 2 && !(online && online.q === q.trim()) ? h("button", { className: "btn2", id: "online-search", style: { background: 'var(--accSoft)', color: 'var(--acc)', borderColor: 'transparent' }, onClick: goOnline },
            h(Icon, { d: I.search, size: 18 }),
            "Search online for \"",
            q.trim(),
            "\"") : null,
        online ? h("div", { className: "col gap8" }, online.busy ? h("div", { className: "lbl sm", style: { textAlign: 'center', padding: 8 } }, "Searching Open Food Facts and USDA\u2026") : h(Fragment, null,
            h("div", { className: "sect" },
                h("span", { className: "h2", style: { fontSize: 15 } }, "Packaged products"),
                h("span", { className: "lbl xs" }, "Open Food Facts")),
            online.off.length ? h("div", { className: "card list" }, onlineRows(online.off)) : h("div", { className: "lbl sm" }, online.offErr ? 'Couldn\'t reach Open Food Facts right now.' : 'No packaged products found.'),
            h("div", { className: "sect" },
                h("span", { className: "h2", style: { fontSize: 15 } }, "Generic foods"),
                h("span", { className: "lbl xs" }, "USDA FoodData Central")),
            online.usda.length ? h("div", { className: "card list" }, onlineRows(online.usda)) : h("div", { className: "lbl sm" }, online.usdaErr ? usdaMsg(online.usdaErr) : 'No generic foods found.'),
            h("div", { className: "lbl xs" }, "Online values come from the source as listed. Check them against the pack when you can."))) : null,
        h("div", { className: "row", style: { gap: 8 } },
            h("button", { className: "btn2 f1", onClick: () => app.nav('food', { kind: tab === 'ingredient' ? 'ingredient' : 'prepared', name: q }) },
                h(Icon, { d: I.plus, size: 18 }),
                "New food"),
            h("button", { className: "btn2 f1", onClick: () => app.nav('recipe') },
                h(Icon, { d: I.pot, size: 18 }),
                "New recipe")),
        h(Sheet, { open: !!pick, onClose: () => setPick(null), title: pick ? pick.name : '' }, pick ? h("div", { className: "col gap12" },
            h("div", { className: "row wrap", style: { gap: 6 } },
                pick.brand ? h("span", { className: "tag" }, pick.brand) : null,
                h(SrcTag, { origin: pick.source }),
                pick.note ? h("span", { className: "lbl xs" }, pick.note) : null),
            h("div", { className: "nlabel" },
                h("div", { className: "lhd" },
                    h("b", null, "Per 100 g"),
                    h("span", null, pick.serving_g ? '1 serving = ' + C.fmtX(pick.serving_g) + ' g' : 'no serving size given')),
                h("div", { className: "nf kcal" },
                    h("span", null, "Calories"),
                    h("b", { className: "num" },
                        C.fmtE(pick.kcal, u),
                        " ",
                        u.en)),
                h("div", { className: "ngrid" },
                    [['Protein', pick.p], ['Carbohydrates', pick.c], ['Total fat', pick.f], ['Fiber', pick.fib], ['Sugars', pick.sugar], ['Saturated fat', pick.satfat]].map(([l, v]) => h("div", { key: l, className: "nf" },
                        h("span", null, l),
                        h("b", { className: "num" }, per(v)))),
                    h("div", { className: "nf" },
                        h("span", null, "Sodium"),
                        h("b", { className: "num" }, per(pick.sodium, 'mg'))))),
            h("div", { className: "lbl sm" }, "\"\u2014\" means the source doesn't list it. It's saved as unknown, not 0. The food goes into the shared library so both profiles can use it."),
            h("button", { className: "btn", onClick: () => useOnline(pick) }, "Add to library and log")) : null));
}
export function defaultMeal() { const hr = new Date().getHours(); return hr < 10 ? 'Breakfast' : hr < 14 ? 'Lunch' : hr < 17 ? 'Snacks' : 'Dinner'; }
export function AddFood() {
    const app = useApp(), u = app.units, foods = useRows('foods', app.profileId);
    const food = (foods || []).find((f) => f.id === app.params.foodId);
    const [meal, setMeal] = useState(app.params.meal || defaultMeal());
    const [unit, setUnit] = useState('');
    const [qty, setQty] = useState(null);
    if (!foods)
        return null;
    if (!food)
        return h(Empty, { title: "Food not found" });
    const units = C.unitsFor(food);
    const un = unit || (food.ref_unit === 'ml' ? 'ml' : u.food === 'oz' ? 'oz' : 'g');
    const per = C.gramsPerUnit(food, un) || 1;
    const q = qty ?? (un === 'g' || un === 'ml' ? Number(food.ref_qty) : un === 'oz' ? Math.round((Number(food.ref_qty) / 28.3495) * 10) / 10 : 1);
    const grams = q * per;
    const n = C.portion(food, grams);
    const step = un === 'g' || un === 'ml' ? 10 : un === 'kg' ? 0.05 : 0.5;
    const add = async () => {
        await app.save('diary', { date: app.date, meal, food_id: food.id, name: food.name, qty: q, unit: UNIT_L[un] === 'serving' ? food.custom_name || 'serving' : un, grams, ...n, origin: food.origin === 'recipe' ? 'recipe' : food.origin || 'manual', logged_at: new Date().toISOString() });
        app.toast(food.name + ' added to ' + meal);
        app.nav('diary');
    };
    return h("div", { className: "col gap12" },
        h("div", { className: "card" },
            h("div", { className: "row" },
                h("div", { className: "f1" },
                    h("div", { className: "b", style: { fontSize: 17 } }, food.name),
                    h("div", { className: "lbl sm", style: { marginTop: 2 } },
                        "Reference: ",
                        C.fmtX(food.ref_qty),
                        " ",
                        food.ref_unit,
                        " = ",
                        C.fmtE(food.kcal, u),
                        " ",
                        u.en)),
                h(SrcTag, { origin: food.origin === 'manual' ? '' : food.origin })),
            h("div", { className: "lbl", style: { marginTop: 14 } }, "Meal"),
            h("div", { className: "row wrap", style: { gap: 6, marginTop: 6 } }, MEALS.map((m) => h("button", { key: m, className: 'chip' + (meal === m ? ' on' : ''), onClick: () => setMeal(m), "aria-pressed": meal === m },
                h(Icon, { d: MEAL_IC[m], size: 15 }),
                m))),
            h("div", { style: { marginTop: 16 } },
                h(Stepper, { label: "amount", value: C.fmtX(q), sub: UNIT_L[un] === 'serving' ? food.custom_name || 'serving' : un + (un !== 'g' && un !== 'ml' ? ' = ' + C.fmtX(grams) + ' ' + food.ref_unit : ''), onMinus: () => setQty(Math.max(step, Math.round((q - step) * 100) / 100)), onPlus: () => setQty(Math.round((q + step) * 100) / 100) })),
            h("div", { className: "row", style: { marginTop: 10, gap: 8 } },
                h(NumInput, { label: "Exact amount", value: q, onChange: (n) => setQty(n == null ? 0 : n), style: { maxWidth: 120 } }),
                h("div", { className: "chips f1" }, units.map((x) => h("button", { key: x, className: 'chip s' + (un === x ? ' on' : ''), onClick: () => { setUnit(x); setQty(null); } }, UNIT_L[x] === 'serving' ? food.custom_name || 'serving' : x)))),
            units.length <= 3 ? h("div", { className: "lbl sm", style: { marginTop: 6 } },
                "Spoons, cups or pieces need a gram weight saved for this food. ",
                h("button", { className: "chip s", style: { marginLeft: 4 }, onClick: () => app.nav('food', { id: food.id }) }, "Add one")) : null),
        h("div", { className: "card" },
            h("div", { className: "row between" },
                h("span", { className: "lbl" }, "Nutrition for this amount"),
                h(SrcTag, { origin: "calculated" })),
            h("div", { className: "grid5", style: { marginTop: 12, textAlign: 'center' } }, [[C.fmtE(n.kcal, u), u.en, 'var(--ink)'], [C.fmt1(n.p), 'Protein g', 'var(--pro)'], [C.fmt1(n.c), 'Carbs g', 'var(--carb)'], [C.fmt1(n.f), 'Fat g', 'var(--fat)'], [C.fmt1(n.fib), 'Fiber g', 'var(--fib)']].map(([v, l, c]) => h("div", { key: l },
                h("div", { className: "num b", style: { fontSize: 18, color: c } }, v),
                h("div", { className: "lbl xs" }, l)))),
            h("div", { className: "num", style: { marginTop: 12, padding: '10px 12px', borderRadius: 12, background: 'var(--soft)', fontSize: 13 } },
                C.fmtX(grams),
                " \u00F7 ",
                C.fmtX(food.ref_qty),
                " \u00D7 ",
                C.fmtX(food.kcal),
                " = ",
                C.fmt1(n.kcal),
                " kcal"),
            n.fib == null ? h("div", { className: "warn", style: { marginTop: 8 } }, "No fiber value saved for this food. It shows as unknown, not 0.") : null),
        h("button", { className: "btn", disabled: !(grams > 0), onClick: add },
            "Add to ",
            meal));
}
const BLANK = { name: '', kind: 'prepared', ref_qty: 100, ref_unit: 'g', kcal: null, p: null, c: null, f: null, fib: null, sugar: null, sodium: null, piece_g: null, tbsp_g: null, tsp_g: null, cup_g: null, custom_name: '', custom_g: null, origin: 'manual', fav: false };
export function FoodEditor() {
    const app = useApp(), u = app.units, foods = useRows('foods', app.profileId);
    const existing = (foods || []).find((f) => f.id === app.params.id);
    const [f, setF] = useState(null);
    if (!foods)
        return null;
    const cur = f || (existing ? { ...existing } : { ...BLANK, kind: app.params.kind || 'prepared', name: app.params.name || '' });
    const upd = (k, v) => setF({ ...cur, [k]: v });
    const valid = cur.name.trim() && Number(cur.ref_qty) > 0 && cur.kcal != null;
    const save = async () => { const r = await app.save('foods', cur); app.toast('Saved ' + r.name); app.back(); };
    const dup = async () => { const r = await app.save('foods', { ...cur, id: undefined, name: cur.name + ' (copy)' }); app.toast('Duplicated'); app.nav('food', { id: r.id }); };
    const del = async () => { if (!confirm('Delete ' + cur.name + '? Diary entries keep their logged values.'))
        return; await app.remove('foods', cur); app.toast('Deleted'); app.back(); };
    const eIn = cur.kcal == null ? null : Math.round(C.toEnergy(cur.kcal, u) * 10) / 10;
    return h("div", { className: "col gap12" },
        h("div", { className: "card col gap12" },
            h(TextField, { label: "Name", id: "food-name", value: cur.name, onChange: (v) => upd('name', v) }),
            h(Segs, { items: [['prepared', 'Prepared food'], ['ingredient', 'Ingredient']], value: cur.kind, onPick: (v) => upd('kind', v) }),
            h("div", { className: "grid2" },
                h(NumField, { label: "Reference amount", id: "food-ref", value: cur.ref_qty, onChange: (v) => upd('ref_qty', v), min: 0 }),
                h("label", { className: "f" },
                    "Unit",
                    h("select", { className: "inp", value: cur.ref_unit, onChange: (e) => upd('ref_unit', e.target.value) },
                        h("option", { value: "g" }, "grams (g)"),
                        h("option", { value: "ml" }, "millilitres (ml)")))),
            h("div", { className: "lbl sm" }, "Enter values for the reference amount, e.g. from the package label \"per 100 g\". Leave a box empty if you don't know it \u2014 it will show as unknown, not 0.")),
        h("div", { className: "card col gap12" },
            h(NumField, { label: 'Energy (' + u.en + ')', id: "food-kcal", value: eIn, onChange: (v) => upd('kcal', v == null ? null : C.fromEnergy(v, u)), min: 0 }),
            h("div", { className: "grid2" },
                h(NumField, { label: "Protein", id: "food-p", value: cur.p, onChange: (v) => upd('p', v), unit: "g", min: 0 }),
                h(NumField, { label: "Carbohydrates", id: "food-c", value: cur.c, onChange: (v) => upd('c', v), unit: "g", min: 0 }),
                h(NumField, { label: "Fat", id: "food-f", value: cur.f, onChange: (v) => upd('f', v), unit: "g", min: 0 }),
                h(NumField, { label: "Fiber", id: "food-fib", value: cur.fib, onChange: (v) => upd('fib', v), unit: "g", min: 0 }),
                h(NumField, { label: "Sugar (optional)", value: cur.sugar, onChange: (v) => upd('sugar', v), unit: "g", min: 0 }),
                h(NumField, { label: "Sodium (optional)", value: cur.sodium, onChange: (v) => upd('sodium', v), unit: "mg", min: 0 }))),
        h("div", { className: "card col gap12" },
            h("div", { className: "sb" }, "Serving sizes for this food"),
            h("div", { className: "lbl sm" }, "A tablespoon of oil and of garlic powder weigh different amounts, so each food keeps its own."),
            h("div", { className: "grid2" },
                h(NumField, { label: "1 piece =", value: cur.piece_g, onChange: (v) => upd('piece_g', v), unit: cur.ref_unit, min: 0 }),
                h(NumField, { label: "1 tbsp =", value: cur.tbsp_g, onChange: (v) => upd('tbsp_g', v), unit: cur.ref_unit, min: 0 }),
                h(NumField, { label: "1 tsp =", value: cur.tsp_g, onChange: (v) => upd('tsp_g', v), unit: cur.ref_unit, min: 0 }),
                h(NumField, { label: "1 cup =", value: cur.cup_g, onChange: (v) => upd('cup_g', v), unit: cur.ref_unit, min: 0 })),
            h("div", { className: "grid2" },
                h(TextField, { label: "Custom serving name", value: cur.custom_name, onChange: (v) => upd('custom_name', v), placeholder: "e.g. bowl" }),
                h(NumField, { label: "weighs", value: cur.custom_g, onChange: (v) => upd('custom_g', v), unit: cur.ref_unit, min: 0 }))),
        cur.id ? h("label", { className: "row card", style: { padding: '12px 16px' } },
            h("span", { className: "f1 sb" }, "Favorite (just for you)"),
            h("input", { type: "checkbox", checked: favList(app, null).includes(cur.id), onChange: (e) => toggleFav(app, null, cur.id, e.target.checked), style: { width: 22, height: 22 } })) : null,
        h("button", { className: "btn", disabled: !valid, onClick: save }, "Save food"),
        !valid ? h("div", { className: "lbl sm" }, "Name, reference amount and energy are required.") : null,
        existing ? h("div", { className: "row", style: { gap: 8 } },
            h("button", { className: "btn2 f1", onClick: dup },
                h(Icon, { d: I.copy, size: 18 }),
                "Duplicate"),
            h("button", { className: "btn2 f1", style: { color: 'var(--red)' }, onClick: del },
                h(Icon, { d: I.trash, size: 18 }),
                "Delete")) : null);
}
export function Recipe() {
    const app = useApp(), u = app.units, foods = useRows('foods', app.profileId);
    const existing = (foods || []).find((f) => f.id === app.params.id);
    const pre = app.params.items;
    const init = useMemo(() => existing ? { name: existing.name, ...parseJSON(existing.recipe_json, { items: [], cooked: null }) } : { name: '', items: pre || [], cooked: pre ? pre.reduce((a, x) => a + Number(x.qty || 0), 0) || null : null }, [existing && existing.id, !!foods]);
    const [r, setR] = useState(null);
    const [pick, setPick] = useState(false);
    const [q, setQ] = useState('');
    if (!foods)
        return null;
    const cur = r || init;
    const set = (p) => setR({ ...cur, ...p });
    const items = cur.items.map((it) => ({ ...it, food: foods.find((f) => f.id === it.food_id) })).filter((it) => it.food);
    const missing = cur.items.length - items.length;
    const calc = C.recipePer100(items.map((it) => ({ food: it.food, grams: it.qty * (C.gramsPerUnit(it.food, it.unit) || 1) })), Number(cur.cooked) || 0);
    const updItem = (i, p) => set({ items: cur.items.map((x, j) => (j === i ? { ...x, ...p } : x)) });
    const valid = cur.name.trim() && items.length && Number(cur.cooked) > 0;
    const save = async () => {
        const recipe = { items: cur.items.map((x) => ({ food_id: x.food_id, qty: x.qty, unit: x.unit })), cooked: Number(cur.cooked) };
        const row = await app.save('foods', { ...(existing || {}), name: cur.name.trim(), kind: 'prepared', ref_qty: 100, ref_unit: 'g', ...calc.per100, origin: 'recipe', recipe_json: JSON.stringify(recipe), fav: existing ? existing.fav : true });
        app.toast('Recipe saved: per 100 g values updated');
        app.nav('library', { meal: '', keep: 1 });
        return row;
    };
    const cands = foods.filter((f) => f.id !== (existing && existing.id) && (!q || f.name.toLowerCase().includes(q.toLowerCase())));
    return h("div", { className: "col gap12" },
        h("div", { className: "card col gap12" },
            h(TextField, { label: "Recipe name", id: "recipe-name", value: cur.name, onChange: (v) => set({ name: v }), placeholder: "e.g. Pan-seared chicken breast" }),
            h("div", { className: "sb" }, "Ingredients"),
            items.length ? h("div", { className: "col" }, cur.items.map((it, i) => {
                const f = foods.find((x) => x.id === it.food_id);
                if (!f)
                    return null;
                const g = it.qty * (C.gramsPerUnit(f, it.unit) || 1);
                const n = C.portion(f, g);
                return h("div", { key: i, className: "li", style: { cursor: 'default', flexWrap: 'wrap', gap: 8 } },
                    h("div", { style: { flexBasis: '100%', minWidth: 0 } },
                        h("div", { style: { fontWeight: 600 } }, f.name),
                        h("div", { className: "lbl sm" },
                            C.fmtX(g),
                            " ",
                            f.ref_unit,
                            " \u00B7 ",
                            C.fmtE(n.kcal, u),
                            " ",
                            u.en)),
                    h(NumInput, { className: "inp num f1", label: 'Amount of ' + f.name, value: it.qty, onChange: (n) => updItem(i, { qty: n || 0 }) }),
                    h("select", { className: "inp", "aria-label": "Unit", value: it.unit, onChange: (e) => updItem(i, { unit: e.target.value }), style: { width: 110 } }, C.unitsFor(f).map((x) => h("option", { key: x, value: x }, UNIT_L[x] === 'serving' ? f.custom_name || 'serving' : x))),
                    h("button", { className: "ib", "aria-label": 'Remove ' + f.name, onClick: () => set({ items: cur.items.filter((_, j) => j !== i) }) },
                        h(Icon, { d: I.close, size: 18 })));
            })) : h("div", { className: "lbl sm" }, "No ingredients yet."),
            missing ? h("div", { className: "warn" },
                missing,
                " ingredient(s) were deleted from your library and are left out.") : null,
            h("button", { className: "btn2", onClick: () => setPick(true) },
                h(Icon, { d: I.plus, size: 18 }),
                "Add ingredient")),
        h("div", { className: "card col gap12" },
            h("div", { className: "lbl" }, "Whole batch"),
            h("div", { className: "row wrap", style: { gap: 12 } },
                h("span", { className: "num b" },
                    C.fmtE(calc.total.kcal, u),
                    " ",
                    u.en),
                h("span", { className: "num sm sb", style: { color: 'var(--pro)' } },
                    "Protein ",
                    C.fmt1(calc.total.p),
                    " g"),
                h("span", { className: "num sm sb", style: { color: 'var(--carb)' } },
                    "Carbs ",
                    C.fmt1(calc.total.c),
                    " g"),
                h("span", { className: "num sm sb", style: { color: 'var(--fat)' } },
                    "Fat ",
                    C.fmt1(calc.total.f),
                    " g"),
                h("span", { className: "num sm sb", style: { color: 'var(--fib)' } },
                    "Fiber ",
                    calc.total.partial.fib ? '—' : C.fmt1(calc.total.fib),
                    " g")),
            h("div", { className: "lbl sm" },
                "Raw weight ",
                C.fmtX(calc.rawGrams),
                " g"),
            h(NumField, { label: "Final cooked weight (weigh the whole batch after cooking)", id: "recipe-cooked", value: cur.cooked, onChange: (v) => set({ cooked: v }), unit: "g", min: 0 }),
            Number(cur.cooked) > 0 && calc.rawGrams > 0 ? h("div", { className: "lbl sm" },
                "Cooked is ",
                Math.round((Number(cur.cooked) / calc.rawGrams) * 100),
                "% of raw weight") : null),
        h("div", { className: "card", style: { background: 'var(--accSoft)', borderColor: 'transparent' } },
            h("div", { className: "row between" },
                h("span", { className: "b" }, "Per 100 g cooked"),
                h(SrcTag, { origin: "calculated" })),
            h("div", { className: "grid5", style: { marginTop: 12, textAlign: 'center' } }, [[C.fmtE(calc.per100.kcal, u), u.en, 'var(--ink)'], [C.fmt1(calc.per100.p), 'Protein g', 'var(--pro)'], [C.fmt1(calc.per100.c), 'Carbs g', 'var(--carb)'], [C.fmt1(calc.per100.f), 'Fat g', 'var(--fat)'], [C.fmt1(calc.per100.fib), 'Fiber g', 'var(--fib)']].map(([v, l, c]) => h("div", { key: l },
                h("div", { className: "num b", style: { fontSize: 17, color: c } }, v),
                h("div", { className: "lbl xs" }, l)))),
            Number(cur.cooked) > 0 ? h("div", { className: "num", style: { fontSize: 13, marginTop: 12 } },
                C.fmt0(calc.total.kcal),
                " kcal \u00F7 ",
                C.fmt0(cur.cooked),
                " g \u00D7 100 = ",
                C.fmt1(calc.per100.kcal),
                " kcal") : h("div", { className: "lbl sm", style: { marginTop: 12 } }, "Enter the cooked weight to see per-100 g values.")),
        h("button", { className: "btn", disabled: !valid, onClick: save }, "Save to Prepared Food Library"),
        existing ? h("button", { className: "btn2", style: { color: 'var(--red)' }, onClick: async () => { if (!confirm('Delete recipe ' + existing.name + '?'))
                return; await app.remove('foods', existing); app.back(); } },
            h(Icon, { d: I.trash, size: 18 }),
            "Delete recipe") : null,
        h(Sheet, { open: pick, onClose: () => setPick(false), title: "Add ingredient" },
            h("input", { className: "inp", placeholder: "Search", "aria-label": "Search ingredients", value: q, onChange: (e) => setQ(e.target.value) }),
            h("div", { className: "col", style: { marginTop: 8 } }, cands.slice(0, 40).map((f) => h("button", { key: f.id, className: "li", onClick: () => { set({ items: cur.items.concat([{ food_id: f.id, qty: f.ref_qty, unit: f.ref_unit }]) }); setPick(false); setQ(''); } },
                h(FoodIcon, { name: f.name, food: f, size: 30 }),
                h("span", { className: "f1" }, f.name),
                h("span", { className: "lbl sm" }, f.kind === 'ingredient' ? 'Ingredient' : 'Prepared')))),
            !cands.length ? h("div", { className: "lbl sm", style: { marginTop: 8 } }, "No foods found. Create the ingredient first in the library.") : null,
            h("button", { className: "btn2", style: { marginTop: 10, width: '100%' }, onClick: () => { setPick(false); app.nav('food', { kind: 'ingredient', name: q }); } },
                h(Icon, { d: I.plus, size: 18 }),
                "Create new ingredient")));
}
