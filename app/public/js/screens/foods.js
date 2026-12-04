import { h, Fragment, useState, useEffect } from '../react.js';
import { useApp, useRows, favList, toggleFav } from '../store.js';
import { Icon, I, Sheet, FoodIcon, MEALS } from '../ui.js';
import * as db from '../db.js';
import * as C from '../calc.js';
import { LogSwitch } from './plan.js';
import { defaultMeal } from './food.js';
import { SelHead, ActBar, Tick, useLongPress, DayPicker, MealChips, removeWithUndo } from './multi.js';
import { ICON_KEYS, foodIconSvg, guessIcon } from '../foodicons.js';
export const servingG = (f) => Number(f.piece_g || f.custom_g || f.serving_g || f.ref_qty || 100);
export const servingLabel = (f) => f.piece_g ? '1 piece' : f.custom_g && f.custom_name ? '1 ' + f.custom_name : C.fmt0(servingG(f)) + ' ' + (f.ref_unit || 'g');
const diaryRow = (f, date, meal, grams = servingG(f)) => { const piece = !!f.piece_g; return { date, meal, food_id: f.id, name: f.name, qty: piece ? Math.round((grams / f.piece_g) * 100) / 100 : grams, unit: piece ? 'piece' : (f.ref_unit || 'g'), grams, ...C.portion(f, grams) }; };
export function LogFoodsSheet({ open, foods, plan = false, onClose, onDone }) {
    const app = useApp(), u = app.units;
    const [days, setDays] = useState([]);
    const [meal, setMeal] = useState('');
    const m = meal || defaultMeal(), ds = days.length ? days : [plan ? C.addDays(C.today(), 1) : app.date];
    const tot = (foods || []).reduce((a, f) => a + (C.portion(f, servingG(f)).kcal || 0), 0);
    const close = () => { setDays([]); setMeal(''); onClose(); };
    const go = async () => {
        const now = new Date().toISOString(), rows = [];
        for (const d of ds)
            for (const f of foods) {
                const r = diaryRow(f, d, m);
                rows.push(plan ? { ...r, status: 'planned' } : { ...r, origin: f.origin === 'recipe' ? 'recipe' : f.origin || 'manual', logged_at: now });
            }
        await db.saveMany(plan ? 'meal_plan' : 'diary', app.profileId, rows);
        app.toast((plan ? 'Planned ' : 'Logged ') + foods.length + ' food' + (foods.length === 1 ? '' : 's') + (ds.length > 1 ? ' on ' + ds.length + ' days' : '') + ' · ' + m);
        close();
        onDone && onDone();
    };
    return h(Sheet, { open: open, onClose: close, title: (plan ? 'Plan ' : 'Log ') + (foods || []).length + ' food' + ((foods || []).length === 1 ? '' : 's') },
        h("div", { className: "col gap12" },
            h("div", { className: "lbl sm" },
                (foods || []).slice(0, 3).map((f) => f.name).join(', '),
                (foods || []).length > 3 ? ' and ' + ((foods || []).length - 3) + ' more' : '',
                " \u00B7 1 serving each"),
            h(DayPicker, { value: ds, onChange: setDays, anchor: ds[0], multi: plan, presets: plan, max: plan ? '' : C.today() }),
            h(MealChips, { value: m, onChange: setMeal }),
            h("button", { className: "btn", onClick: go },
                plan ? 'Plan for ' + ds.length + ' day' + (ds.length === 1 ? '' : 's') : 'Log to ' + m,
                " \u00B7 ",
                C.fmtE(tot * (plan ? ds.length : 1), u),
                " ",
                u.en)));
}
export function Foods() {
    const app = useApp(), u = app.units, pid = app.profileId, foods = useRows('foods', pid), diary = useRows('diary', pid);
    const [q, setQ] = useState('');
    const [flt, setFlt] = useState('all');
    const [sort, setSort] = useState('used');
    const [sel, setSel] = useState(null);
    const [sheet, setSheet] = useState('');
    const [add, setAdd] = useState(false);
    useEffect(() => { app.setHead(sel ? null : h(Fragment, null,
        h("button", { className: "hdl", onClick: () => setSel([]) }, "Select"),
        h("button", { className: "hdplus", "aria-label": "New food", onClick: () => setAdd(true) },
            h(Icon, { d: I.plus, size: 20 })))); }, [sel == null]);
    const lp = useLongPress(() => { });
    if (!foods || !diary)
        return null;
    const favs = favList(app, foods), used = {}, last = {};
    diary.forEach((d) => { if (d.deleted || !d.food_id)
        return; used[d.food_id] = (used[d.food_id] || 0) + 1; if (!last[d.food_id] || d.date > last[d.food_id])
        last[d.food_id] = d.date; });
    const all = foods.filter((f) => !f.deleted);
    const F = { all: () => true, fav: (f) => favs.includes(f.id), recipe: (f) => f.origin === 'recipe', scanned: (f) => !!f.barcode, mine: (f) => f.profile_id === pid };
    const list = all.filter((f) => F[flt](f) && (!q || String(f.name).toLowerCase().includes(q.toLowerCase())))
        .sort((a, b) => sort === 'az' ? String(a.name).localeCompare(String(b.name)) : sort === 'new' ? String(b.updated_at || '').localeCompare(String(a.updated_at || '')) : sort === 'kcal' ? (C.portion(b, servingG(b)).kcal || 0) - (C.portion(a, servingG(a)).kcal || 0) : (used[b.id] || 0) - (used[a.id] || 0) || String(a.name).localeCompare(String(b.name)));
    const picked = sel ? all.filter((f) => sel.includes(f.id)) : [];
    const tog = (id) => setSel((s) => (s || []).includes(id) ? (s || []).filter((x) => x !== id) : (s || []).concat([id]));
    const SORTS = [['used', 'Most used'], ['az', 'A–Z'], ['new', 'Recently added'], ['kcal', 'Calories']];
    return h("div", { className: "col gap12" },
        h(LogSwitch, { on: "foods" }),
        h("label", { className: "srch" },
            h(Icon, { d: I.search, size: 17 }),
            h("input", { value: q, placeholder: 'Search your ' + all.length + ' foods', "aria-label": "Search your foods", onChange: (e) => setQ(e.target.value) })),
        h("div", { className: "chipsrow" }, [['all', 'All'], ['fav', '★ Favourites'], ['recipe', 'Recipes'], ['scanned', 'Scanned'], ['mine', 'Mine']].map(([k, l]) => h("button", { key: k, className: flt === k ? 'on' : '', "aria-pressed": flt === k, onClick: () => setFlt(k) }, l))),
        h("div", { className: "row between" },
            h("span", { className: "lbl sm" },
                list.length,
                " food",
                list.length === 1 ? '' : 's'),
            h("label", { className: "sortsel" },
                h(Icon, { d: I.sort, size: 14 }),
                h("select", { value: sort, "aria-label": "Sort", onChange: (e) => setSort(e.target.value) }, SORTS.map(([k, l]) => h("option", { key: k, value: k }, l))))),
        list.length ? h("div", { className: "card flist" }, list.map((f) => {
            const on = !!sel && sel.includes(f.id), n = C.portion(f, servingG(f));
            return h("button", { key: f.id, className: 'frow' + (on ? ' selon' : ''), "aria-pressed": sel ? on : undefined, onPointerDown: lp.onPointerDown, onPointerUp: lp.onPointerUp, onPointerLeave: lp.onPointerLeave, onPointerCancel: lp.onPointerCancel, onContextMenu: lp.onContextMenu, onClick: () => { if (lp.wasLong()) {
                    setSel((s) => Array.from(new Set((s || []).concat([f.id]))));
                    return;
                } sel ? tog(f.id) : app.nav('fooddetail', { id: f.id }); } },
                sel ? h(Tick, { on: on }) : null,
                h(FoodIcon, { name: f.name, food: f, size: 42 }),
                h("div", { className: "f1" },
                    h("div", { className: "frn" },
                        f.name,
                        favs.includes(f.id) ? h("span", { className: "fstar" }, " \u2605") : null),
                    h("div", { className: "lbl xs" },
                        f.origin === 'recipe' ? 'Recipe · ' : f.barcode ? 'Scanned · ' : '',
                        servingLabel(f),
                        used[f.id] ? ' · used ' + used[f.id] + '×' : '')),
                h("div", { className: "frk num" },
                    C.fmtE(n.kcal, u),
                    h("span", null, u.en)));
        }))
            : h("div", { className: "card empty" },
                h("div", { className: "sb" }, "No foods here yet"),
                h("div", { className: "sm", style: { marginTop: 6 } }, q ? 'Nothing matches “' + q + '”.' : 'Foods you add, scan or save as recipes appear here.')),
        sel ? h(Fragment, null,
            h(SelHead, { n: picked.length, onAll: () => setSel(picked.length === list.length ? [] : list.map((f) => f.id)), allOn: !!list.length && picked.length === list.length, onCancel: () => setSel(null) }),
            h(ActBar, { items: [[I.plus, 'Log', () => setSheet('log'), false, !picked.length], [I.cal, 'Plan', () => setSheet('plan'), false, !picked.length],
                    [I.star, 'Favourite', async () => { const cur = favList(app, foods), allOn = picked.every((f) => cur.includes(f.id)); await app.patchProfile({ favs: JSON.stringify(allOn ? cur.filter((x) => !picked.some((f) => f.id === x)) : Array.from(new Set(cur.concat(picked.map((f) => f.id))))) }); app.toast(allOn ? 'Removed from favourites' : 'Added to favourites'); setSel(null); }, false, !picked.length],
                    [I.pot, 'Recipe', () => { setSel(null); app.nav('recipe', { items: picked.map((f) => ({ food_id: f.id, qty: servingG(f), unit: 'g' })) }); }, false, !picked.length],
                    [I.trash, 'Delete', async () => { await removeWithUndo(app, 'foods', picked, picked.length + ' food' + (picked.length === 1 ? '' : 's')); setSel(null); }, true, !picked.length]] })) : null,
        h(LogFoodsSheet, { open: sheet === 'log' || sheet === 'plan', plan: sheet === 'plan', foods: picked, onClose: () => setSheet(''), onDone: () => setSel(null) }),
        h(Sheet, { open: add, onClose: () => setAdd(false), title: "New food" },
            h("div", { className: "col gap8" }, [[I.edit, 'Type it in', 'Name, serving and nutrition', () => app.nav('food', { kind: 'prepared' })], [I.pot, 'Recipe', 'Build from ingredients', () => app.nav('recipe')], [I.barcode, 'Scan a barcode', 'Packaged food', () => app.nav('scan')], [I.label, 'Nutrition label', 'Type it from the pack', () => app.nav('label')]].map(([ic, t, d, fn]) => h("button", { key: t, className: "li", onClick: () => { setAdd(false); fn(); } },
                h("span", { className: "nfi" },
                    h(Icon, { d: ic, size: 18 })),
                h("span", { className: "f1" },
                    h("b", null, t),
                    h("span", { className: "lbl xs", style: { display: 'block' } }, d)),
                h(Icon, { d: I.right, size: 16 }))))));
}
export function IconPicker({ open, food, onClose }) {
    const app = useApp();
    if (!food)
        return h(Sheet, { open: false, onClose: onClose, title: "" }, null);
    const cur = guessIcon(food.name, food);
    return h(Sheet, { open: open, onClose: onClose, title: "Choose an icon" },
        h("div", { className: "lbl sm", style: { marginBottom: 10 } }, "Picked from the name automatically. Change it any time."),
        h("div", { className: "icgrid" }, ICON_KEYS.map((k) => h("button", { key: k, className: k === cur ? 'on' : '', "aria-label": k, "aria-pressed": k === cur, onClick: async () => { await app.save('foods', { ...food, icon: k }); onClose(); }, dangerouslySetInnerHTML: { __html: foodIconSvg(k, 46) } }))),
        food.icon ? h("button", { className: "btn2", style: { width: '100%', marginTop: 12 }, onClick: async () => { await app.save('foods', { ...food, icon: '' }); onClose(); } }, "Pick automatically again") : null);
}
export function FoodDetail() {
    const app = useApp(), u = app.units, pid = app.profileId, foods = useRows('foods', pid), diary = useRows('diary', pid);
    const [ic, setIc] = useState(false);
    const [sheet, setSheet] = useState('');
    const f = (foods || []).find((x) => x.id === app.params.id);
    useEffect(() => { app.setHead(f ? h("button", { className: "hdl", onClick: () => app.nav(f.origin === 'recipe' ? 'recipe' : 'food', { id: f.id }) }, "Edit") : null); }, [f && f.id]);
    if (!foods || !diary)
        return null;
    if (!f)
        return h("div", { className: "card empty" },
            h("div", { className: "sb" }, "This food was deleted"));
    const g = servingG(f), n = C.portion(f, g), favs = favList(app, foods), fav = favs.includes(f.id);
    const uses = diary.filter((d) => !d.deleted && d.food_id === f.id), last = uses.map((d) => d.date).sort().pop();
    return h("div", { className: "col gap12" },
        h("div", { className: "fdh" },
            h("button", { className: "fdic", "aria-label": "Change icon", onClick: () => setIc(true) },
                h(FoodIcon, { name: f.name, food: f, size: 96 })),
            h("button", { className: "link sm", onClick: () => setIc(true) }, "Change icon"),
            h("div", { className: "fdn" }, f.name),
            h("div", { className: "lbl sm" },
                f.origin === 'recipe' ? 'Recipe' : f.kind === 'ingredient' ? 'Ingredient' : f.barcode ? 'Packaged (scanned)' : 'Prepared food',
                " \u00B7 ",
                servingLabel(f),
                f.piece_g || f.custom_g ? ' (' + C.fmt0(g) + ' ' + (f.ref_unit || 'g') + ')' : ''),
            h("div", { className: "chipsrow", style: { justifyContent: 'center' } },
                h("button", { className: fav ? 'on' : '', "aria-pressed": fav, onClick: () => toggleFav(app, foods, f.id) },
                    "\u2605 ",
                    fav ? 'Favourite' : 'Add to favourites'),
                uses.length ? h("span", { className: "chipi" },
                    "Used ",
                    uses.length,
                    "\u00D7 \u00B7 last ",
                    C.fmtDate(last)) : null)),
        h("div", { className: "fdg" },
            h("div", null,
                h("b", { className: "num" }, C.fmtE(n.kcal, u)),
                h("span", null, u.en)),
            h("div", null,
                h("b", { className: "num", style: { color: 'var(--pro)' } },
                    C.fmt0(n.p),
                    " g"),
                h("span", null, "protein")),
            h("div", null,
                h("b", { className: "num", style: { color: 'var(--carb)' } },
                    C.fmt0(n.c),
                    " g"),
                h("span", null, "carbs")),
            h("div", null,
                h("b", { className: "num", style: { color: 'var(--fat)' } },
                    C.fmt0(n.f),
                    " g"),
                h("span", null,
                    "fat \u00B7 fiber ",
                    n.fib == null ? '?' : C.fmt1(n.fib),
                    " g"))),
        h("div", { className: "row", style: { gap: 8 } },
            h("button", { className: "btn f1", onClick: () => app.nav('add', { foodId: f.id, meal: defaultMeal() }) },
                h(Icon, { d: I.plus, size: 18 }),
                "Log"),
            h("button", { className: "btn2 f1", onClick: () => setSheet('plan') },
                h(Icon, { d: I.cal, size: 18 }),
                "Plan")),
        h("div", { className: "lbl sm", style: { textAlign: 'center' } },
            "Per ",
            C.fmt0(f.ref_qty),
            " ",
            f.ref_unit || 'g',
            ": ",
            C.fmtE(f.kcal, u),
            " ",
            u.en,
            " \u00B7 in your shared library"),
        h(IconPicker, { open: ic, food: f, onClose: () => setIc(false) }),
        h(LogFoodsSheet, { open: sheet === 'plan', plan: true, foods: [f], onClose: () => setSheet('') }));
}
export { MEALS };
