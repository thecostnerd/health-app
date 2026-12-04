import { h, Fragment, useState, useEffect } from '../react.js';
import { SelHead, ActBar, Tick, useLongPress, CopySheet, MoveSheet, removeWithUndo, DayPicker, monday } from './multi.js';
import * as db from '../db.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, Sheet, MEALS, MEAL_IC, MEAL_COL, Chips, FoodIcon } from '../ui.js';
import { DateBar } from './home.js';
import * as C from '../calc.js';
export function LogSwitch({ on }) {
    const app = useApp();
    return h("div", { className: "lsw l3", role: "tablist", "aria-label": "Food log, meal plan or foods" }, [['diary', 'Food log', I.book], ['plan', 'Meal plan', I.cal], ['foods', 'Foods', I.bowl]].map(([k, l, ic]) => h("button", { key: k, role: "tab", "aria-selected": on === k, className: on === k ? 'on' : '', onClick: () => on !== k && app.nav(k) },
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
export async function eatPlanned(app, x, grams) {
    const k = grams ? grams / Number(x.grams) : 1;
    await app.save('diary', { date: x.date, meal: x.meal, name: x.name, food_id: x.food_id, qty: grams ? unitQty(x, grams) : x.qty, unit: x.unit, grams: grams || x.grams, kcal: x.kcal * k, p: x.p * k, c: x.c * k, f: x.f * k, fib: x.fib == null || x.fib === '' ? null : x.fib * k, origin: 'plan', plan_id: x.id, logged_at: new Date().toISOString() });
    await app.save('meal_plan', { ...x, status: 'eaten' });
}
const sumP = (xs) => xs.reduce((a, x) => ({ kcal: a.kcal + Number(x.kcal || 0), p: a.p + Number(x.p || 0), c: a.c + Number(x.c || 0), f: a.f + Number(x.f || 0), fib: a.fib + Number(x.fib || 0) }), { kcal: 0, p: 0, c: 0, f: 0, fib: 0 });
export function MacroLine({ t, tg, compact = false }) {
    return h("div", { className: 'pmacro' + (compact ? ' cmp' : '') }, [['P', 'p', 'var(--pro)'], ['C', 'c', 'var(--carb)'], ['F', 'f', 'var(--fat)'], ['Fib', 'fib', 'var(--fib)']].map(([l, k, col]) => h("div", { key: k },
        h("div", { className: "pml" },
            h("b", { style: { color: col } }, l),
            h("span", { className: "num" },
                C.fmt0(t[k]),
                tg ? '/' + C.fmt0(tg[k]) : ' g')),
        tg ? h("div", { className: "pmb" },
            h("i", { style: { width: Math.min(100, (t[k] / Math.max(1, tg[k])) * 100) + '%', background: col } })) : null)));
}
export function Plan() {
    const app = useApp(), u = app.units, pid = app.profileId;
    const plan = useRows('meal_plan', pid), diary = useRows('diary', pid), targets = useRows('targets', pid), foods = useRows('foods', pid);
    const [add, setAdd] = useState('');
    const [opt, setOpt] = useState(null);
    const [view, setView0] = useState(() => { try {
        return sessionStorage.getItem('planView') || 'day';
    }
    catch (e) {
        return 'day';
    } });
    const setView = (v) => { setView0(v); setSel(null); try {
        sessionStorage.setItem('planView', v);
    }
    catch (e) { } };
    const [sel, setSel] = useState(null);
    const [sheet, setSheet] = useState('');
    useEffect(() => { app.setHead(sel ? null : h("button", { className: "hdl", onClick: () => setSel([]) }, "Select")); }, [sel == null]);
    const lp = useLongPress(() => { });
    const [pd, setPd] = useState(app.date > C.today() ? C.today() : app.date), future = pd > C.today();
    if (!plan || !diary || !targets)
        return null;
    const tg = targetsOn(targets, pd), P = planDay(plan, diary, pd), en = (v) => C.fmtE(v, u), PT = sumP(P.items);
    const fById = {};
    (foods || []).forEach((f) => (fById[f.id] = f));
    if (view === 'week')
        return h(PlanWeek, { plan: plan, diary: diary, targets: targets, foods: foods || [], anchor: pd, sel: sel, setSel: setSel, onOpenDay: (d) => { setPd(d); setView('day'); }, setView: setView });
    const picked = sel ? P.items.filter((x) => sel.includes(x.id)) : [];
    const tog = (id) => setSel((s0) => (s0 || []).includes(id) ? (s0 || []).filter((x) => x !== id) : (s0 || []).concat([id]));
    const eat = async (x, grams) => { await eatPlanned(app, x, grams); app.toast('Logged ' + x.name); };
    const eaten = P.fromPlan + P.extra;
    const copyYesterday = async () => {
        const prev = (plan || []).filter((x) => x.date === C.addDays(pd, -1) && !x.deleted);
        if (!prev.length) {
            app.toast('Nothing was planned the day before');
            return;
        }
        const have = new Set(P.items.map((x) => x.meal + '|' + (x.food_id || x.name)));
        const add = prev.filter((x) => !have.has(x.meal + '|' + (x.food_id || x.name)));
        for (const x of add) {
            const { id, updated_at, server_at, profile_id, ...rest } = x;
            await app.save('meal_plan', { ...rest, date: pd, status: 'planned' });
        }
        app.toast(add.length ? 'Copied ' + add.length + ' item' + (add.length === 1 ? '' : 's') + ' from the day before' : 'Those items are already planned');
    };
    return h("div", { className: "col gap12" },
        h(LogSwitch, { on: "plan" }),
        h(ViewSeg, { view: view, setView: setView }),
        h(DateBar, { value: pd, onPick: setPd, future: 60 }),
        future ? h("div", { className: "plfut" },
            h(Icon, { d: I.cal, size: 15 }),
            "Planning ahead for ",
            C.fmtDay(pd),
            ", ",
            C.fmtDate(pd),
            ". Tick items off on the day.") : null,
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
                    " ",
                    u.en,
                    " eaten so far")),
            h("div", { className: "plbar2" },
                h("i", { style: { width: Math.min(100, (P.done / Math.max(1, P.items.length)) * 100) + '%' } })),
            h("div", { className: "row between" },
                h("span", { className: "lbl xs" }, "Planned for the day"),
                h("span", { className: "lbl xs num" },
                    en(PT.kcal),
                    " / ",
                    en(tg.kcal),
                    " ",
                    u.en)),
            h(MacroLine, { t: PT, tg: tg }),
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
                    h("div", { className: "f1" },
                        h("b", null, m),
                        its.length ? (() => { const t = sumP(its); return h("div", { className: "lbl xs num" },
                            "P ",
                            C.fmt0(t.p),
                            " \u00B7 C ",
                            C.fmt0(t.c),
                            " \u00B7 F ",
                            C.fmt0(t.f),
                            " \u00B7 Fib ",
                            C.fmt0(t.fib)); })() : null),
                    its.length ? h("span", { className: "lbl sm num" },
                        en(its.reduce((a, x) => a + Number(x.kcal), 0)),
                        " ",
                        u.en) : null,
                    h("button", { className: "pmadd", "aria-label": 'Plan food for ' + m, onClick: () => setAdd(m) },
                        h(Icon, { d: I.plus, size: 16 }))),
                its.length ? its.map((x) => {
                    const d = P.ate(x), sk = x.status === 'skipped', diff = d && Math.abs(Number(d.grams) - Number(x.grams)) > 1, on = !!sel && sel.includes(x.id);
                    if (sel)
                        return h("button", { key: x.id, className: 'prow psel' + (on ? ' selon' : ''), "aria-pressed": on, onClick: () => tog(x.id) },
                            h(Tick, { on: on }),
                            h(FoodIcon, { name: x.name, food: fById[x.food_id], size: 32 }),
                            h("span", { className: "pbody" },
                                h("span", { className: "pn" }, x.name),
                                h("span", { className: "pq" },
                                    qty(x.qty, x.unit),
                                    " \u00B7 P ",
                                    C.fmt0(x.p),
                                    " C ",
                                    C.fmt0(x.c),
                                    " F ",
                                    C.fmt0(x.f))),
                            h("span", { className: "pkc num" }, en(x.kcal)));
                    return h("div", { key: x.id, className: 'prow' + (d ? ' ok' : '') + (sk ? ' sk' : ''), onPointerDown: lp.onPointerDown, onPointerUp: lp.onPointerUp, onPointerLeave: lp.onPointerLeave, onPointerCancel: lp.onPointerCancel, onClickCapture: (e) => { if (lp.wasLong()) {
                            e.stopPropagation();
                            setSel([x.id]);
                        } } },
                        future ? h("span", { className: "pchk fut", "aria-hidden": "true" }) : h("button", { className: "pchk", "aria-label": d ? x.name + ' eaten' : 'I ate ' + x.name, "aria-pressed": !!d, onClick: () => (!d && !sk ? eat(x) : setOpt(x)) }, d ? h(Icon, { d: I.check, size: 16 }) : sk ? h(Icon, { d: I.minus, size: 14 }) : null),
                        h(FoodIcon, { name: x.name, food: fById[x.food_id], size: 32 }),
                        h("button", { className: "pbody", onClick: () => setOpt(x) },
                            h("span", { className: "pn" }, x.name),
                            h("span", { className: "pq" },
                                d && diff ? 'ate ' + qty(d.qty, d.unit) : qty(x.qty, x.unit),
                                sk ? ' · skipped' : '',
                                " \u00B7 P ",
                                C.fmt0(x.p),
                                " C ",
                                C.fmt0(x.c),
                                " F ",
                                C.fmt0(x.f))),
                        h("span", { className: "pkc num" }, en(d ? d.kcal : x.kcal)),
                        d || future ? h("span", { className: "pskip0" }) : h("button", { className: 'pskip' + (sk ? ' undo' : ''), "aria-label": sk ? 'Undo skip ' + x.name : 'Skip ' + x.name, onClick: () => app.save('meal_plan', { ...x, status: sk ? 'planned' : 'skipped' }) }, sk ? 'Undo' : 'Skip'));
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
        h(PlanAdd, { meal: add, date: pd, foods: foods || [], onClose: () => setAdd('') }),
        sel ? h(Fragment, null,
            h(SelHead, { n: picked.length, onAll: () => setSel(picked.length === P.items.length ? [] : P.items.map((x) => x.id)), allOn: !!P.items.length && picked.length === P.items.length, onCancel: () => setSel(null) }),
            h(ActBar, { items: [[I.check, 'Mark eaten', async () => { if (future) {
                            app.toast('You can tick these off on the day');
                            return;
                        } const todo = picked.filter((x) => !P.ate(x)); for (const x of todo)
                            await eatPlanned(app, x); app.toast('Logged ' + todo.length + ' item' + (todo.length === 1 ? '' : 's')); setSel(null); }, false, !picked.length || future],
                    [I.copy, 'Copy', () => setSheet('copy'), false, !picked.length], [I.move, 'Move', () => setSheet('move'), false, !picked.length],
                    [I.trash, 'Delete', async () => { await removeWithUndo(app, 'meal_plan', picked, picked.length + ' planned item' + (picked.length === 1 ? '' : 's')); setSel(null); }, true, !picked.length]] })) : null,
        h(CopySheet, { open: sheet === 'copy', rows: picked, anchor: pd, plan0: true, onClose: () => setSheet(''), onDone: () => setSel(null) }),
        h(MoveSheet, { open: sheet === 'move', rows: picked, table: "meal_plan", anchor: pd, onClose: () => setSheet(''), onDone: () => setSel(null) }),
        h(ItemSheet, { x: opt, P: P, future: future, onClose: () => setOpt(null), eat: eat }));
}
export function AmountEdit({ grams, perUnit, unit, onChange, label = '' }) {
    const own = unit && unit !== 'g' && unit !== 'ml' && perUnit > 0, base = unit === 'ml' ? 'ml' : 'g';
    const [mode, setMode] = useState(own ? 'u' : 'g');
    const shown = mode === 'u' ? Math.round((grams / perUnit) * 100) / 100 : Math.round(grams);
    const step = mode === 'u' ? 0.5 : grams >= 200 ? 25 : 10;
    const set = (v) => { if (!isFinite(v) || v <= 0)
        return; onChange(mode === 'u' ? v * perUnit : v); };
    return h("div", { className: "amted" },
        label ? h("div", { className: "sb", style: { fontSize: 14 } }, label) : null,
        h("div", { className: "row", style: { gap: 8 } },
            h("button", { className: "amb", "aria-label": "Less", onClick: () => set(Math.max(step, shown - step)) },
                h(Icon, { d: I.minus, size: 18 })),
            h("input", { className: "amin num", inputMode: "decimal", value: String(shown), "aria-label": 'Amount in ' + (mode === 'u' ? unit : base), onChange: (e) => set(Number(String(e.target.value).replace(',', '.'))) }),
            h("button", { className: "amb", "aria-label": "More", onClick: () => set(shown + step) },
                h(Icon, { d: I.plus, size: 18 })),
            own ? h("div", { className: "amu" }, [['g', base], ['u', unit + 's']].map(([k, l]) => h("button", { key: k, className: mode === k ? 'on' : '', onClick: () => setMode(k) }, l))) : h("span", { className: "lbl" }, base)),
        mode === 'u' ? h("div", { className: "lbl xs" },
            "= ",
            Math.round(grams),
            " ",
            base) : null);
}
const scaleTo = (x, grams) => { const k = grams / Number(x.grams || 1); const r = (v) => (v == null || v === '' ? null : Number(v) * k); return { grams, kcal: r(x.kcal), p: r(x.p), c: r(x.c), f: r(x.f), fib: r(x.fib) }; };
const unitQty = (x, grams) => (x.unit === 'g' || x.unit === 'ml' ? grams : Math.round((grams / (Number(x.grams) / Number(x.qty || 1))) * 100) / 100);
function ItemSheet({ x, P, future = false, onClose, eat }) {
    const app = useApp(), u = app.units;
    const [pg, setPg] = useState(null);
    const [ag, setAg] = useState(null);
    if (!x)
        return null;
    const d = P.ate(x), sk = x.status === 'skipped', per = Number(x.grams) / Number(x.qty || 1);
    const planG = pg ?? Number(x.grams), ateG = ag ?? (d ? Number(d.grams) : Number(x.grams));
    const close = () => { setPg(null); setAg(null); onClose(); };
    return h(Sheet, { open: !!x, onClose: close, title: x.name },
        h("div", { className: "col gap12" },
            h("div", { className: "card col gap8", style: { padding: 12 } },
                h(AmountEdit, { label: "Planned amount", grams: planG, perUnit: per, unit: x.unit, onChange: setPg }),
                h("button", { className: "btn2", disabled: Math.abs(planG - Number(x.grams)) < 0.5, onClick: async () => { await app.save('meal_plan', { ...x, ...scaleTo(x, planG), qty: unitQty(x, planG) }); app.toast('Plan updated: ' + C.fmt0(planG) + ' g'); close(); } },
                    "Save plan \u00B7 ",
                    C.fmtE(scaleTo(x, planG).kcal || 0, u),
                    " ",
                    u.en)),
            future ? null : !d ? h("button", { className: "btn", onClick: async () => { await eat(x); close(); } },
                h(Icon, { d: I.check, size: 18 }),
                "I ate it as planned") : h("div", { className: "pdone" },
                h(Icon, { d: I.check, size: 16 }),
                "Logged ",
                qty(d.qty, d.unit),
                " \u00B7 ",
                C.fmtE(d.kcal, u),
                " ",
                u.en),
            future ? null : h("div", { className: "card col gap8", style: { padding: 12 } },
                h(AmountEdit, { label: d ? 'Change how much I ate' : 'I ate a different amount', grams: ateG, perUnit: per, unit: x.unit, onChange: setAg }),
                h("button", { className: "btn2", onClick: async () => { const n = scaleTo(x, ateG); if (d) {
                        await app.save('diary', { ...d, ...n, qty: unitQty(x, ateG) });
                        app.toast('Updated ' + x.name);
                    }
                    else
                        await eat(x, ateG); close(); } },
                    "Log ",
                    C.fmt0(ateG),
                    " g \u00B7 ",
                    C.fmtE(scaleTo(x, ateG).kcal || 0, u),
                    " ",
                    u.en)),
            d ? h("button", { className: "btn2", onClick: async () => { await app.remove('diary', d); await app.save('meal_plan', { ...x, status: 'planned' }); app.toast('Removed from your food log'); close(); } }, "I didn\u2019t eat it after all") : null,
            h("div", { className: "row", style: { gap: 8 } },
                !d && !future ? h("button", { className: "btn2 f1", onClick: async () => { await app.save('meal_plan', { ...x, status: sk ? 'planned' : 'skipped' }); close(); } }, sk ? 'Undo skip' : 'I skipped it') : null,
                h("button", { className: "btn2 f1", style: { color: 'var(--red)' }, onClick: async () => { await app.remove('meal_plan', x); close(); } }, "Remove from plan"))));
}
function PlanAdd({ meal, date, foods, onClose }) {
    const app = useApp(), u = app.units;
    const [m, setM] = useState('');
    const [q, setQ] = useState('');
    const [sel, setSel] = useState('');
    const [g, setG] = useState(0);
    const [days, setDays] = useState([]);
    const ds = days.length ? days : [date];
    const cur = m || meal || 'Breakfast';
    const list = foods.filter((f) => !f.deleted && (!q || String(f.name).toLowerCase().includes(q.toLowerCase()))).sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || String(a.name).localeCompare(String(b.name))).slice(0, 8);
    const def = (f) => Number(f.piece_g || f.serving_g || f.ref_qty || 100);
    const add = async (f, grams) => { const n = C.portion(f, grams), piece = !!f.piece_g; await db.saveMany('meal_plan', app.profileId, ds.map((d) => ({ date: d, meal: cur, food_id: f.id, name: f.name, qty: piece ? Math.round((grams / f.piece_g) * 100) / 100 : grams, unit: piece ? 'piece' : (f.ref_unit || 'g'), grams, ...n, status: 'planned' }))); app.toast(f.name + ' added to ' + cur + (ds.length > 1 ? ' on ' + ds.length + ' days' : '')); setSel(''); };
    return h(Sheet, { open: !!meal, onClose: () => { setM(''); setQ(''); setSel(''); setDays([]); onClose(); }, title: "Add to plan" },
        h("div", { className: "col gap12" },
            h("div", { className: "sb sm" },
                "Plan it for ",
                ds.length > 1 ? ds.length + ' days' : C.fmtDay(ds[0]) + ' ' + C.fmtDate(ds[0])),
            h(DayPicker, { value: ds, onChange: setDays, anchor: date, presets: true, min: C.today() }),
            h(Chips, { items: MEALS.filter((x) => x !== 'Other'), value: cur, onPick: setM }),
            h("label", { className: "srch" },
                h(Icon, { d: I.search, size: 17 }),
                h("input", { value: q, placeholder: "Search your food library", "aria-label": "Search your food library", onChange: (e) => setQ(e.target.value) })),
            h("div", { className: "lbl sm" }, "Favourites and recent \u00B7 tap a food to choose the amount"),
            h("div", { className: "card list" }, list.map((f) => {
                const dg = def(f), n = C.portion(f, dg), open = sel === f.id;
                return h("div", { key: f.id, className: 'paf' + (open ? ' on' : '') },
                    h("div", { className: "li", style: { cursor: 'pointer' }, onClick: () => { setSel(open ? '' : f.id); setG(dg); } },
                        h("div", { className: "f1" },
                            h("div", { className: "sb" },
                                f.name,
                                f.fav ? h("span", { style: { color: '#F59E0B' } }, " \u2605") : null),
                            h("div", { className: "lbl sm" },
                                f.piece_g ? '1 piece · ' : '',
                                C.fmt0(dg),
                                " ",
                                f.ref_unit || 'g',
                                " \u00B7 ",
                                C.fmtE(n.kcal, u),
                                " ",
                                u.en)),
                        !open ? h("button", { className: "chip s", style: { color: 'var(--acc)' }, onClick: (e) => { e.stopPropagation(); add(f, dg); } },
                            h(Icon, { d: I.plus, size: 14 }),
                            "Add") : null),
                    open ? h("div", { className: "pafx" },
                        h(AmountEdit, { grams: g, perUnit: f.piece_g || 0, unit: f.piece_g ? 'piece' : (f.ref_unit || 'g'), onChange: setG }),
                        h("button", { className: "btn", onClick: () => add(f, g) },
                            "Add ",
                            C.fmt0(g),
                            " ",
                            f.ref_unit || 'g',
                            " to ",
                            cur,
                            " \u00B7 ",
                            C.fmtE(C.portion(f, g).kcal, u),
                            " ",
                            u.en)) : null);
            })),
            h("div", { className: "lbl sm" }, "You can change a planned amount later by tapping it. Nothing goes in your food log until you tick it.")));
}
function ViewSeg({ view, setView }) {
    return h("div", { className: "vseg", role: "tablist", "aria-label": "Plan view" }, [['day', 'Day'], ['week', 'Week']].map(([k, l]) => h("button", { key: k, role: "tab", "aria-selected": view === k, className: view === k ? 'on' : '', onClick: () => setView(k) }, l)));
}
const clean = (x) => ({ date: x.date, meal: x.meal, food_id: x.food_id || '', name: x.name, qty: x.qty, unit: x.unit, grams: x.grams, kcal: x.kcal, p: x.p, c: x.c, f: x.f, fib: x.fib, status: 'planned' });
function PlanWeek({ plan, diary, targets, foods, anchor, sel, setSel, onOpenDay, setView }) {
    const app = useApp(), u = app.units;
    const [wk, setWk] = useState(monday(anchor));
    const [sheet, setSheet] = useState('');
    const [src, setSrc] = useState([]);
    const [tgt, setTgt] = useState([]);
    const days = C.dateRange(wk, C.addDays(wk, 6)), live = plan.filter((x) => !x.deleted);
    const fById = {};
    foods.forEach((f) => (fById[f.id] = f));
    const items = (d) => live.filter((x) => x.date === d);
    const planned = days.filter((d) => items(d).length), totK = days.reduce((a, d) => a + sumP(items(d)).kcal, 0);
    const copyDays = async (pairs) => { const rows = []; pairs.forEach(([from, to]) => { const have = new Set(items(to).map((x) => x.meal + '|' + (x.food_id || x.name))); items(from).forEach((x) => { if (!have.has(x.meal + '|' + (x.food_id || x.name)))
        rows.push({ ...clean(x), date: to }); }); }); await db.saveMany('meal_plan', app.profileId, rows); return rows.length; };
    const picked = sel || [];
    const togD = (d) => setSel((s0) => (s0 || []).includes(d) ? (s0 || []).filter((x) => x !== d) : (s0 || []).concat([d]).sort());
    const close = () => { setSheet(''); setSrc([]); setTgt([]); };
    return h("div", { className: "col gap12" },
        h(LogSwitch, { on: "plan" }),
        h(ViewSeg, { view: "week", setView: setView }),
        h("div", { className: "row between" },
            h("button", { className: "ib2", "aria-label": "Previous week", onClick: () => setWk(C.addDays(wk, -7)) },
                h(Icon, { d: I.left, size: 20 })),
            h("div", { style: { textAlign: 'center' } },
                h("div", { className: "sb" },
                    C.fmtDate(wk),
                    " \u2013 ",
                    C.fmtDate(C.addDays(wk, 6))),
                h("div", { className: "lbl xs" },
                    planned.length,
                    " of 7 days planned \u00B7 ",
                    C.fmtE(totK, u),
                    " ",
                    u.en)),
            h("button", { className: "ib2", "aria-label": "Next week", onClick: () => setWk(C.addDays(wk, 7)) },
                h(Icon, { d: I.right, size: 20 }))),
        !sel ? h("div", { className: "chipsrow" },
            h("button", { onClick: async () => { const n = await copyDays(days.map((d) => [C.addDays(d, -7), d])); app.toast(n ? 'Copied ' + n + ' item' + (n === 1 ? '' : 's') + ' from last week' : 'Nothing new to copy from last week'); } },
                h(Icon, { d: I.copy, size: 13 }),
                " Copy last week"),
            h("button", { onClick: () => setSheet('repeat') },
                h(Icon, { d: I.cal, size: 13 }),
                " Repeat a day"),
            planned.length ? h("button", { onClick: async () => { const rows = days.flatMap((d) => items(d)); await removeWithUndo(app, 'meal_plan', rows, 'Week plan (' + rows.length + ' item' + (rows.length === 1 ? '' : 's') + ')'); } }, "Clear week") : null) : null,
        h("div", { className: "pweek" }, days.map((d) => {
            const its = items(d), t = sumP(its), tg = targetsOn(targets, d), on = picked.includes(d), today = d === C.today();
            return h("div", { key: d, className: 'pwd' + (today ? ' today' : '') + (on ? ' selon' : ''), role: "button", tabIndex: 0, "aria-label": C.fmtDay(d) + ' ' + C.fmtDate(d) + ': ' + its.length + ' items planned, ' + C.fmtE(t.kcal, u) + ' ' + u.en, onClick: () => (sel ? togD(d) : onOpenDay(d)) },
                h("div", { className: "pwh" },
                    sel ? h(Tick, { on: on }) : null,
                    h("b", null, C.fmtDay(d)),
                    h("span", { className: "lbl xs" }, C.fmtDate(d)),
                    h("span", { className: "pwbar" },
                        h("i", { style: { width: Math.min(100, (t.kcal / Math.max(1, tg.kcal)) * 100) + '%' } })),
                    h("span", { className: "num sm b" }, t.kcal ? C.fmtE(t.kcal, u) : '—'),
                    h("span", { className: "lbl xs" },
                        "/ ",
                        C.fmtE(tg.kcal, u))),
                its.length ? h(MacroLine, { t: t, tg: tg, compact: true }) : null,
                h("div", { className: "pwi" },
                    its.slice(0, 4).map((x) => h("span", { key: x.id },
                        h(FoodIcon, { name: x.name, food: fById[x.food_id], size: 22 }),
                        x.name)),
                    its.length > 4 ? h("span", { className: "more" },
                        "+",
                        its.length - 4) : null,
                    !its.length ? h("span", { className: "add" }, "+ Plan this day") : null));
        })),
        sel ? h(Fragment, null,
            h(SelHead, { n: picked.length, noun: picked.length === 1 ? 'day selected' : 'days selected', onAll: () => setSel(picked.length === 7 ? [] : days), allOn: picked.length === 7, onCancel: () => setSel(null) }),
            h(ActBar, { items: [[I.check, 'Mark eaten', async () => { const ok = picked.filter((d) => d <= C.today()), todo = ok.flatMap((d) => items(d)).filter((x) => x.status !== 'eaten' && !diary.some((y) => !y.deleted && y.plan_id === x.id)); for (const x of todo)
                            await eatPlanned(app, x); app.toast(todo.length ? 'Logged ' + todo.length + ' item' + (todo.length === 1 ? '' : 's') + (ok.length < picked.length ? ' (future days are ticked off on the day)' : '') : 'Nothing to log for those days'); setSel(null); }, false, !picked.some((d) => d <= C.today())],
                    [I.copy, 'Copy', () => setSheet('copy'), false, !picked.length], [I.move, 'Move', () => setSheet('move'), false, picked.length !== 1],
                    [I.trash, 'Clear', async () => { const rows = picked.flatMap((d) => items(d)); await removeWithUndo(app, 'meal_plan', rows, rows.length + ' planned item' + (rows.length === 1 ? '' : 's')); setSel(null); }, true, !picked.length]] })) : null,
        h(Sheet, { open: sheet === 'repeat', onClose: close, title: "Repeat a day" },
            h("div", { className: "col gap12" },
                h("div", { className: "sb sm" }, "Copy this day\u2026"),
                h(DayPicker, { value: src, onChange: setSrc, anchor: wk, multi: false }),
                h("div", { className: "sb sm" }, "\u2026to these days"),
                h(DayPicker, { value: tgt, onChange: setTgt, anchor: wk, presets: true }),
                h("button", { className: "btn", disabled: !src.length || !tgt.length, onClick: async () => { const n = await copyDays(tgt.filter((d) => d !== src[0]).map((d) => [src[0], d])); app.toast('Planned ' + n + ' item' + (n === 1 ? '' : 's')); close(); } },
                    "Repeat on ",
                    tgt.length || '…',
                    " day",
                    tgt.length === 1 ? '' : 's'))),
        h(Sheet, { open: sheet === 'copy', onClose: close, title: 'Copy ' + picked.length + ' day' + (picked.length === 1 ? '' : 's') }, picked.length === 1 ? h("div", { className: "col gap12" },
            h("div", { className: "sb sm" }, "To which days?"),
            h(DayPicker, { value: tgt, onChange: setTgt, anchor: picked[0], presets: true }),
            h("button", { className: "btn", disabled: !tgt.length, onClick: async () => { const n = await copyDays(tgt.filter((d) => d !== picked[0]).map((d) => [picked[0], d])); app.toast('Planned ' + n + ' item' + (n === 1 ? '' : 's')); close(); setSel(null); } },
                "Copy to ",
                tgt.length || '…',
                " day",
                tgt.length === 1 ? '' : 's'))
            : h("div", { className: "col gap8" },
                h("div", { className: "lbl sm" }, "The same weekdays in a later week:"),
                [1, 2, 3].map((w) => h("button", { key: w, className: "btn2", onClick: async () => { const n = await copyDays(picked.map((d) => [d, C.addDays(d, 7 * w)])); app.toast('Planned ' + n + ' item' + (n === 1 ? '' : 's')); close(); setSel(null); } },
                    w === 1 ? 'Next week' : 'In ' + w + ' weeks',
                    " ",
                    picked[0] ? ' (' + C.fmtDate(C.addDays(picked[0], 7 * w)) + ' …)' : '')))),
        h(Sheet, { open: sheet === 'move', onClose: close, title: "Move a day" },
            h("div", { className: "col gap12" },
                h("div", { className: "sb sm" },
                    "Move ",
                    picked[0] ? C.fmtDay(picked[0]) + ' ' + C.fmtDate(picked[0]) : '',
                    " to"),
                h(DayPicker, { value: tgt, onChange: setTgt, anchor: picked[0] || wk, multi: false, min: C.today() }),
                h("button", { className: "btn", disabled: !tgt.length, onClick: async () => { const rows = items(picked[0]).map((x) => ({ ...x, date: tgt[0] })); await db.saveMany('meal_plan', app.profileId, rows); app.toast('Moved ' + rows.length + ' item' + (rows.length === 1 ? '' : 's')); close(); setSel(null); } }, "Move"))));
}
