import { h, useState } from '../react.js';
import { LogSwitch } from './plan.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, MEAL_IC, MEAL_COL, MEALS, Sheet, NumField, Chips } from '../ui.js';
import { DateBar, MacroTiles, SmileArc } from './home.js';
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
    const SRC = { usda: ['Imported', I.imp], off: ['Imported', I.imp], imported: ['Imported', I.imp], recipe: ['Recipe', I.pot], ai: ['AI', I.spark], label: ['Label', I.label], quick: ['Quick', I.bolt], synced: ['Synced', I.sync], calculated: ['Calculated', I.sigma] };
    const used = tg.kcal > 0 ? tot.kcal / tg.kcal : 0;
    return h("div", { className: "col gap12" },
        h(LogSwitch, { on: "diary" }),
        h(DateBar, null),
        h("button", { className: "logsum", onClick: () => app.nav('targets'), "aria-label": 'Eaten ' + C.fmtE(tot.kcal, u) + ' of ' + C.fmtE(tg.kcal, u) + ' ' + eu + '. Open targets' },
            h("div", { className: "row between" },
                h("div", null,
                    h("div", { className: "lsk num" },
                        C.fmtE(tot.kcal, u),
                        " ",
                        h("span", null,
                            "of ",
                            C.fmtE(tg.kcal, u),
                            " ",
                            eu)),
                    h("div", { className: "lss" },
                        remain >= 0 ? C.fmtE(remain, u) + ' left' : C.fmtE(-remain, u) + ' over',
                        " \u00B7 tap for targets")),
                h("div", { style: { width: 96 } },
                    h(SmileArc, { pct: used * 100, w: 96, h: 14, sw: 9, arcKey: app.profile.cal_arc || 'glow', track: "var(--soft)" })))),
        h(MacroTiles, { tot: tot, tg: tg, onClick: () => app.nav('targets') }),
        Object.keys(tot.partial).some((k) => tot.partial[k]) ? h("div", { className: "warn" },
            "Some totals are partial: an item is missing ",
            Object.keys(tot.partial).filter((k) => tot.partial[k]).map((k) => ({ kcal: 'energy', p: 'protein', c: 'carbs', f: 'fat', fib: 'fiber' }[k])).join(', '),
            ".") : null,
        h("div", { className: "row", style: { gap: 8 } },
            h("button", { className: "actp f1", onClick: () => app.openLog() },
                h(Icon, { d: I.plus, size: 18 }),
                "Add food"),
            h("button", { className: "acts", onClick: copyPrev },
                h(Icon, { d: I.copy, size: 17 }),
                "Copy day before")),
        MEALS.map((m) => {
            const items = day.filter((d) => d.meal === m);
            const mt = C.sumNut(items);
            const en = (mt.p || 0) * 4 + (mt.c || 0) * 4 + (mt.f || 0) * 9 || 1;
            return h("div", { key: m, className: "meal", style: { '--mc': MEAL_COL[m] } },
                h("div", { className: "mealh" },
                    h("span", { className: "mealic" },
                        h(Icon, { d: MEAL_IC[m], size: 18 })),
                    h("div", { className: "f1" },
                        h("div", { className: "mealn" }, m),
                        items.length ? h("div", { className: "mbar", "aria-hidden": "true" },
                            h("i", { style: { width: ((mt.p || 0) * 4 / en) * 100 + '%', background: 'var(--pro)' } }),
                            h("i", { style: { width: ((mt.c || 0) * 4 / en) * 100 + '%', background: 'var(--carb)' } }),
                            h("i", { style: { width: ((mt.f || 0) * 9 / en) * 100 + '%', background: 'var(--fat)' } })) : h("div", { className: "mealsub" }, "Nothing logged yet")),
                    items.length ? h("div", { className: "mealk" },
                        h("b", { className: "num" }, C.fmtE(mt.kcal, u)),
                        h("span", null, eu)) : null,
                    h("button", { className: "mealadd", "aria-label": 'Add to ' + m, onClick: () => app.openLog(m) },
                        h(Icon, { d: I.plus, size: 18 }))),
                items.map((e) => {
                    const sr = SRC[e.origin];
                    return h("button", { key: e.id, className: "itm", onClick: () => setEdit(e) },
                        h("div", { className: "f1" },
                            h("div", { className: "itn" }, e.name),
                            h("div", { className: "itm2" },
                                h("span", null,
                                    C.fmtX(e.qty),
                                    " ",
                                    e.unit),
                                h("em", { style: { color: 'var(--pro)' } },
                                    "P ",
                                    C.fmt0(e.p)),
                                h("em", { style: { color: 'var(--carb)' } },
                                    "C ",
                                    C.fmt0(e.c)),
                                h("em", { style: { color: 'var(--fat)' } },
                                    "F ",
                                    C.fmt0(e.f)),
                                e.fib == null || e.fib === '' ? h("em", { className: "warnt" }, "Fib ?") : h("em", { style: { color: 'var(--fib)' } },
                                    "Fib ",
                                    C.fmt1(e.fib)),
                                sr ? h("span", { className: "srct" },
                                    h(Icon, { d: sr[1], size: 11 }),
                                    sr[0]) : null)),
                        h("div", { className: "itk num" }, C.fmtE(e.kcal, u)));
                }));
        }),
        h("div", { className: "lbl sm", style: { textAlign: 'center', padding: '0 20px' } }, "Tap an item to change the amount or meal, duplicate or delete it. P = protein \u00B7 C = carbs \u00B7 F = fat \u00B7 Fib = fiber, in grams."),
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
