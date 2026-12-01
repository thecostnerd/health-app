import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, MEAL_IC, MEAL_COL, MEALS, Sheet, SrcTag, NumField, Chips } from '../ui.js';
import { DateBar, Hero, MacroTiles } from './home.js';
import * as C from '../calc.js';
export function Diary() {
    const app = useApp(), u = app.units, pid = app.profileId, eu = u.en;
    const diary = useRows('diary', pid), targets = useRows('targets', pid), foods = useRows('foods', pid);
    const [edit, setEdit] = useState(null);
    if (!diary || !targets)
        return null;
    const tg = targetsOn(targets, app.date);
    const day = diary.filter((d) => d.date === app.date).sort((a, b) => String(a.logged_at).localeCompare(String(b.logged_at)));
    const tot = C.sumNut(day), remain = tg.kcal - tot.kcal;
    const copyPrev = async () => {
        const prev = C.addDays(app.date, -1);
        const src = diary.filter((d) => d.date === prev);
        if (!src.length) {
            app.toast('Nothing logged on ' + C.fmtDate(prev));
            return;
        }
        for (const d of src)
            await app.save('diary', { ...d, id: undefined, date: app.date, logged_at: new Date().toISOString() });
        app.toast(src.length + ' items copied from ' + C.fmtDate(prev));
    };
    return h("div", { className: "col gap12" },
        h(DateBar, null),
        h(Hero, { tot: tot, tg: tg, onClick: () => app.nav('targets') }),
        h(MacroTiles, { tot: tot, tg: tg, onClick: () => app.nav('targets') }),
        Object.keys(tot.partial).some((k) => tot.partial[k]) ? h("div", { className: "warn" },
            "Some totals are partial: an item is missing ",
            Object.keys(tot.partial).filter((k) => tot.partial[k]).map((k) => ({ kcal: 'energy', p: 'protein', c: 'carbs', f: 'fat', fib: 'fiber' }[k])).join(', '),
            ".") : null,
        h("div", { className: "grid2" },
            h("button", { className: "btn2", style: { background: 'var(--accSoft)', color: 'var(--acc)', borderColor: 'transparent' }, onClick: () => app.openLog() },
                h(Icon, { d: I.plus, size: 18 }),
                "Add food"),
            h("button", { className: "btn2", onClick: copyPrev },
                h(Icon, { d: I.copy, size: 18 }),
                "Copy day before")),
        MEALS.map((m) => {
            const items = day.filter((d) => d.meal === m);
            const mt = C.sumNut(items);
            return h("div", { key: m, className: "card", style: { padding: '12px 14px 4px 14px' } },
                h("div", { className: "row between" },
                    h("div", { className: "row", style: { gap: 10 } },
                        h("span", { className: "av", style: { width: 34, height: 34, borderRadius: 11, background: MEAL_COL[m] + '1F', color: MEAL_COL[m] } },
                            h(Icon, { d: MEAL_IC[m], size: 18 })),
                        h("span", { className: "h2", style: { fontSize: 16 } }, m)),
                    h("div", { className: "row", style: { gap: 8 } },
                        h("span", { className: "num lbl sb" },
                            C.fmtE(mt.kcal, u),
                            " ",
                            eu),
                        h("button", { className: "ib2", "aria-label": 'Add to ' + m, style: { background: 'var(--accSoft)', borderColor: 'transparent', color: 'var(--acc)' }, onClick: () => app.openLog(m) },
                            h(Icon, { d: I.plus, size: 18 })))),
                h("div", { style: { marginTop: 6 } }, items.map((e) => h("button", { key: e.id, className: "li", onClick: () => setEdit(e) },
                    h("div", { className: "f1" },
                        h("div", { className: "sb", style: { fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, e.name),
                        h("div", { className: "row wrap", style: { gap: 8, marginTop: 3 } },
                            h("span", { className: "lbl sm" },
                                C.fmtX(e.qty),
                                " ",
                                e.unit),
                            h("span", { className: "sm sb", style: { color: 'var(--pro)' } },
                                "P ",
                                C.fmt0(e.p)),
                            h("span", { className: "sm sb", style: { color: 'var(--carb)' } },
                                "C ",
                                C.fmt0(e.c)),
                            h("span", { className: "sm sb", style: { color: 'var(--fat)' } },
                                "F ",
                                C.fmt0(e.f)),
                            e.fib == null || e.fib === '' ? h("span", { className: "tag", style: { color: 'var(--amber)' } }, "fiber unknown") : null,
                            h(SrcTag, { origin: e.origin }))),
                    h("div", { className: "num b" }, C.fmtE(e.kcal, u))))),
                !items.length ? h("div", { className: "lbl sm", style: { padding: '4px 0 10px 0' } }, "Nothing logged") : null);
        }),
        h("div", { className: "lbl sm", style: { textAlign: 'center' } }, "P = protein \u00B7 C = carbs \u00B7 F = fat, in grams"),
        h(EntrySheet, { entry: edit, foods: foods || [], onClose: () => setEdit(null) }));
}
function EntrySheet({ entry, foods, onClose }) {
    const app = useApp();
    const [grams, setGrams] = useState(null);
    const [meal, setMeal] = useState('');
    if (!entry)
        return null;
    const g = grams ?? Number(entry.grams), m = meal || entry.meal;
    const food = foods.find((f) => f.id === entry.food_id);
    const scaled = () => {
        if (food)
            return C.portion(food, g);
        const k = Number(entry.grams) ? g / Number(entry.grams) : 1, o = {};
        for (const key of C.NUT_KEYS)
            o[key] = entry[key] == null || entry[key] === '' ? null : Number(entry[key]) * k;
        return o;
    };
    const save = async () => { const n = scaled(); await app.save('diary', { ...entry, ...n, grams: g, qty: entry.unit === 'g' || entry.unit === 'ml' ? g : Number(entry.qty) * (g / Number(entry.grams)), meal: m }); app.toast('Entry updated'); setGrams(null); setMeal(''); onClose(); };
    const del = async () => { await app.remove('diary', entry); app.toast('Entry deleted'); onClose(); };
    const dup = async () => { await app.save('diary', { ...entry, id: undefined, logged_at: new Date().toISOString() }); app.toast('Entry duplicated'); onClose(); };
    const n = scaled();
    return h(Sheet, { open: !!entry, onClose: () => { setGrams(null); setMeal(''); onClose(); }, title: entry.name },
        h("div", { className: "col gap12" },
            h(NumField, { label: "Amount", id: "entry-grams", value: Math.round(g * 10) / 10, onChange: (v) => setGrams(v || 0), unit: entry.unit === 'ml' ? 'ml' : 'g', min: 0 }),
            h("div", { className: "lbl sm" },
                C.fmtE(n.kcal, app.units),
                " ",
                app.units.en,
                " \u00B7 P ",
                C.fmt1(n.p),
                " \u00B7 C ",
                C.fmt1(n.c),
                " \u00B7 F ",
                C.fmt1(n.f),
                " \u00B7 Fiber ",
                C.fmt1(n.fib)),
            h(Chips, { items: MEALS, value: m, onPick: setMeal }),
            h("button", { className: "btn", onClick: save }, "Save changes"),
            h("div", { className: "row", style: { gap: 8 } },
                h("button", { className: "btn2 f1", onClick: dup },
                    h(Icon, { d: I.copy, size: 18 }),
                    "Duplicate"),
                h("button", { className: "btn2 f1", style: { color: 'var(--red)' }, onClick: del },
                    h(Icon, { d: I.trash, size: 18 }),
                    "Delete"))));
}
