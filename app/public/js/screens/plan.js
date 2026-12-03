import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, Sheet, MEALS, MEAL_IC, MEAL_COL, Chips } from '../ui.js';
import { DateBar } from './home.js';
import * as C from '../calc.js';
export function LogSwitch({ on }) {
    const app = useApp();
    return h("div", { className: "lsw", role: "tablist", "aria-label": "Log or plan" }, [['diary', 'Food log', I.book], ['plan', 'Meal plan', I.cal]].map(([k, l, ic]) => h("button", { key: k, role: "tab", "aria-selected": on === k, className: on === k ? 'on' : '', onClick: () => on !== k && app.nav(k) },
        h(Icon, { d: ic, size: 16 }),
        l)));
}
export const qty = (q, unit) => C.fmtX(q) + ' ' + (unit === 'piece' || unit === 'cup' || unit === 'bowl' ? unit + (Number(q) === 1 ? '' : unit === 'piece' ? 's' : 's') : unit);
export function planDay(plan, diary, date) {
    const items = (plan || []).filter((x) => x.date === date && !x.deleted);
    const day = (diary || []).filter((x) => x.date === date && !x.deleted);
    const ate = (x) => day.find((d) => d.plan_id === x.id) || null;
    const extras = day.filter((d) => !d.plan_id || !items.some((x) => x.id === d.plan_id));
    const planned = items.reduce((a, x) => a + Number(x.kcal || 0), 0);
    const fromPlan = items.reduce((a, x) => { const d = ate(x); return a + (d ? Number(d.kcal || 0) : 0); }, 0);
    const extra = extras.reduce((a, d) => a + Number(d.kcal || 0), 0);
    const done = items.filter((x) => ate(x)).length, skipped = items.filter((x) => x.status === 'skipped').length;
    return { items, ate, extras, planned, fromPlan, extra, done, skipped, open: items.length - done - skipped };
}
export function Plan() {
    const app = useApp(), u = app.units, pid = app.profileId;
    const plan = useRows('meal_plan', pid), diary = useRows('diary', pid), targets = useRows('targets', pid), foods = useRows('foods', pid);
    const [add, setAdd] = useState('');
    const [opt, setOpt] = useState(null);
    if (!plan || !diary || !targets)
        return null;
    const tg = targetsOn(targets, app.date), P = planDay(plan, diary, app.date), en = (v) => C.fmtE(v, u);
    const eat = async (x, grams) => { const k = grams ? grams / Number(x.grams) : 1; await app.save('diary', { date: x.date, meal: x.meal, name: x.name, food_id: x.food_id, qty: grams ? (x.unit === 'g' || x.unit === 'ml' ? grams : Number(x.qty) * k) : x.qty, unit: x.unit, grams: grams || x.grams, kcal: x.kcal * k, p: x.p * k, c: x.c * k, f: x.f * k, fib: x.fib == null || x.fib === '' ? null : x.fib * k, origin: 'plan', plan_id: x.id, logged_at: new Date().toISOString() }); await app.save('meal_plan', { ...x, status: 'eaten' }); app.toast('Logged ' + x.name); };
    const eaten = P.fromPlan + P.extra;
    const copyYesterday = async () => {
        const prev = (plan || []).filter((x) => x.date === C.addDays(app.date, -1) && !x.deleted);
        if (!prev.length) {
            app.toast('Nothing was planned the day before');
            return;
        }
        const have = new Set(P.items.map((x) => x.meal + '|' + (x.food_id || x.name)));
        const add = prev.filter((x) => !have.has(x.meal + '|' + (x.food_id || x.name)));
        for (const x of add) {
            const { id, updated_at, server_at, profile_id, ...rest } = x;
            await app.save('meal_plan', { ...rest, date: app.date, status: 'planned' });
        }
        app.toast(add.length ? 'Copied ' + add.length + ' item' + (add.length === 1 ? '' : 's') + ' from the day before' : 'Those items are already planned');
    };
    return h("div", { className: "col gap12" },
        h(LogSwitch, { on: "plan" }),
        h(DateBar, null),
        P.items.length ? h("div", { className: "card col gap8 plsum2" },
            h("div", { className: "row between" },
                h("div", null,
                    h("span", { className: "num", style: { fontSize: 22, fontWeight: 800 } },
                        P.done,
                        " of ",
                        P.items.length),
                    " ",
                    h("span", { className: "lbl" }, "eaten")),
                h("span", { className: "lbl sm num" },
                    en(eaten),
                    " / ",
                    en(P.planned),
                    " ",
                    u.en)),
            h("div", { className: "plbar2" },
                h("i", { style: { width: Math.min(100, (P.done / Math.max(1, P.items.length)) * 100) + '%' } })),
            P.planned > tg.kcal ? h("div", { className: "lbl xs", style: { color: 'var(--amber)' } },
                "Plan is ",
                en(P.planned - tg.kcal),
                " ",
                u.en,
                " over your budget") : null) : h("div", { className: "card empty" },
            h("div", { className: "sb", style: { color: 'var(--ink)' } }, "Nothing planned for this day"),
            h("div", { className: "sm", style: { marginTop: 6 } }, "Tap + on a meal to plan it from your food library.")),
        MEALS.filter((m) => m !== 'Other').map((m) => {
            const its = P.items.filter((x) => x.meal === m);
            return h("div", { key: m, className: "pmeal" },
                h("div", { className: "pmh" },
                    h("span", { className: "pmi", style: { color: MEAL_COL[m], background: MEAL_COL[m] + '1F' } },
                        h(Icon, { d: MEAL_IC[m], size: 16 })),
                    h("b", { className: "f1" }, m),
                    its.length ? h("span", { className: "lbl sm num" },
                        en(its.reduce((a, x) => a + Number(x.kcal), 0)),
                        " ",
                        u.en) : null,
                    h("button", { className: "pmadd", "aria-label": 'Plan food for ' + m, onClick: () => setAdd(m) },
                        h(Icon, { d: I.plus, size: 16 }))),
                its.length ? its.map((x) => {
                    const d = P.ate(x), sk = x.status === 'skipped', diff = d && Math.abs(Number(d.grams) - Number(x.grams)) > 1;
                    return h("div", { key: x.id, className: 'prow' + (d ? ' ok' : '') + (sk ? ' sk' : '') },
                        h("button", { className: "pchk", "aria-label": d ? x.name + ' eaten' : 'I ate ' + x.name, "aria-pressed": !!d, onClick: () => (!d && !sk ? eat(x) : setOpt(x)) }, d ? h(Icon, { d: I.check, size: 16 }) : sk ? h(Icon, { d: I.minus, size: 14 }) : null),
                        h("button", { className: "pbody", onClick: () => setOpt(x) },
                            h("span", { className: "pn" }, x.name),
                            h("span", { className: "pq" },
                                d && diff ? 'ate ' + qty(d.qty, d.unit) : qty(x.qty, x.unit),
                                sk ? ' · skipped' : '')),
                        h("span", { className: "pkc num" }, en(d ? d.kcal : x.kcal)),
                        d ? h("span", { className: "pskip0" }) : h("button", { className: 'pskip' + (sk ? ' undo' : ''), "aria-label": sk ? 'Undo skip ' + x.name : 'Skip ' + x.name, onClick: () => app.save('meal_plan', { ...x, status: sk ? 'planned' : 'skipped' }) }, sk ? 'Undo' : 'Skip'));
                }) : h("div", { className: "pnone" }, "Nothing planned"));
        }),
        h("div", { className: "pmeal pextra" },
            h("div", { className: "pmh" },
                h("span", { className: "pmi", style: { color: '#B45309', background: '#FEF3C7' } },
                    h(Icon, { d: I.plus, size: 16 })),
                h("b", { className: "f1" }, "Also eaten"),
                h("span", { className: "lbl sm" }, "not in the plan"),
                P.extra ? h("span", { className: "lbl sm num", style: { marginLeft: 8 } },
                    en(P.extra),
                    " ",
                    u.en) : null),
            P.extras.length ? P.extras.map((d) => h("div", { key: d.id, className: "prow" },
                h("span", { className: "pdot" }),
                h("span", { className: "pbody" },
                    h("span", { className: "pn" }, d.name),
                    h("span", { className: "pq" },
                        d.meal,
                        " \u00B7 ",
                        qty(d.qty, d.unit))),
                h("span", { className: "pkc num" }, en(d.kcal)),
                h("span", { className: "pskip0" }))) : h("div", { className: "pnone" }, "Nothing else so far"),
            h("button", { className: "plink", onClick: () => app.openLog() },
                h(Icon, { d: I.plus, size: 14 }),
                "Log something else")),
        h("div", { className: "col", style: { alignItems: 'center', gap: 4 } },
            h("span", { className: "lbl sm" }, "Tick what you ate \u00B7 Skip what you didn\u2019t \u00B7 tap an item for more"),
            h("button", { className: "link sm", onClick: copyYesterday }, "Copy the day before\u2019s plan")),
        h(PlanAdd, { meal: add, foods: foods || [], onClose: () => setAdd('') }),
        h(ItemSheet, { x: opt, P: P, onClose: () => setOpt(null), eat: eat }));
}
function ItemSheet({ x, P, onClose, eat }) {
    const app = useApp(), u = app.units;
    const [g, setG] = useState(null);
    if (!x)
        return null;
    const d = P.ate(x), sk = x.status === 'skipped', grams = g ?? Number(x.grams), k = grams / Number(x.grams);
    return h(Sheet, { open: !!x, onClose: () => { setG(null); onClose(); }, title: x.name },
        h("div", { className: "col gap12" },
            h("div", { className: "lbl sm" },
                x.meal,
                " \u00B7 planned ",
                qty(x.qty, x.unit),
                " \u00B7 ",
                C.fmtE(x.kcal, u),
                " ",
                u.en),
            !d ? h("button", { className: "btn", onClick: async () => { await eat(x); onClose(); } },
                h(Icon, { d: I.check, size: 18 }),
                "I ate it as planned") : h("div", { className: "pdone" },
                h(Icon, { d: I.check, size: 16 }),
                "Logged ",
                qty(d.qty, d.unit),
                " \u00B7 ",
                C.fmtE(d.kcal, u),
                " ",
                u.en),
            h("div", { className: "card col gap8", style: { padding: 12 } },
                h("div", { className: "sb", style: { fontSize: 14 } }, d ? 'Change how much I ate' : 'I ate a different amount'),
                h("div", { className: "row", style: { gap: 8 } },
                    [0.5, 1.5, 2].map((m) => h("button", { key: m, className: 'chip s' + (Math.abs(k - m) < 0.01 ? ' on' : ''), onClick: () => setG(Number(x.grams) * m) }, m === 0.5 ? 'Half' : m === 1.5 ? '1½×' : 'Double')),
                    h("span", { className: "f1" }),
                    h("span", { className: "num sb" },
                        C.fmt0(grams),
                        " ",
                        x.unit === 'ml' ? 'ml' : 'g')),
                h("button", { className: "btn2", onClick: async () => { if (d) {
                        const unitQty = x.unit === 'g' || x.unit === 'ml' ? grams : Number(x.qty) * k;
                        await app.save('diary', { ...d, qty: unitQty, grams, kcal: x.kcal * k, p: x.p * k, c: x.c * k, f: x.f * k, fib: x.fib == null || x.fib === '' ? null : x.fib * k });
                        app.toast('Updated ' + x.name);
                    }
                    else
                        await eat(x, grams); setG(null); onClose(); } },
                    "Save ",
                    C.fmtE(x.kcal * k, u),
                    " ",
                    u.en)),
            d ? h("button", { className: "btn2", onClick: async () => { await app.remove('diary', d); await app.save('meal_plan', { ...x, status: 'planned' }); app.toast('Removed from your food log'); onClose(); } }, "I didn\u2019t eat it after all") : null,
            h("div", { className: "row", style: { gap: 8 } },
                !d ? h("button", { className: "btn2 f1", onClick: async () => { await app.save('meal_plan', { ...x, status: sk ? 'planned' : 'skipped' }); onClose(); } }, sk ? 'Undo skip' : 'I skipped it') : null,
                h("button", { className: "btn2 f1", style: { color: 'var(--red)' }, onClick: async () => { await app.remove('meal_plan', x); onClose(); } }, "Remove from plan"))));
}
function PlanAdd({ meal, foods, onClose }) {
    const app = useApp(), u = app.units;
    const [m, setM] = useState('');
    const [q, setQ] = useState('');
    const cur = m || meal || 'Breakfast';
    const list = foods.filter((f) => !f.deleted && (!q || String(f.name).toLowerCase().includes(q.toLowerCase()))).sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || String(a.name).localeCompare(String(b.name))).slice(0, 8);
    const por = (f) => { const g = Number(f.piece_g || f.serving_g || f.ref_qty || 100), n = C.portion(f, g); return { g, n, lab: f.piece_g ? '1 piece · ' + C.fmt0(g) + ' g' : C.fmt0(g) + ' ' + (f.ref_unit || 'g') }; };
    return h(Sheet, { open: !!meal, onClose: () => { setM(''); setQ(''); onClose(); }, title: "Add to plan" },
        h("div", { className: "col gap12" },
            h(Chips, { items: MEALS.filter((x) => x !== 'Other'), value: cur, onPick: setM }),
            h("label", { className: "srch" },
                h(Icon, { d: I.search, size: 17 }),
                h("input", { value: q, placeholder: "Search your food library", "aria-label": "Search your food library", onChange: (e) => setQ(e.target.value) })),
            h("div", { className: "lbl sm" }, "Favourites and recent"),
            h("div", { className: "card list" }, list.map((f) => {
                const p = por(f);
                return h("div", { key: f.id, className: "li", style: { cursor: 'default' } },
                    h("div", { className: "f1" },
                        h("div", { className: "sb" },
                            f.name,
                            f.fav ? h("span", { style: { color: '#F59E0B' } }, " \u2605") : null),
                        h("div", { className: "lbl sm" },
                            p.lab,
                            " \u00B7 ",
                            C.fmtE(p.n.kcal, u),
                            " ",
                            u.en)),
                    h("button", { className: "chip s", style: { color: 'var(--acc)' }, onClick: async () => { await app.save('meal_plan', { date: app.date, meal: cur, food_id: f.id, name: f.name, qty: f.piece_g ? 1 : p.g, unit: f.piece_g ? 'piece' : (f.ref_unit || 'g'), grams: p.g, ...p.n, status: 'planned' }); app.toast(f.name + ' added to ' + cur); } },
                        h(Icon, { d: I.plus, size: 14 }),
                        "Add"));
            })),
            h("div", { className: "lbl sm" }, "Tap Add again for a second portion. You can change amounts later; nothing goes in your food log until you confirm you ate it.")));
}
