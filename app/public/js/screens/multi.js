import { h, useState, useRef, createPortal } from '../react.js';
import { useApp } from '../store.js';
import { Icon, I, Sheet, MEALS, Switch } from '../ui.js';
import * as db from '../db.js';
import * as C from '../calc.js';
export function SelHead({ n, noun = 'selected', onAll, allOn = false, onCancel }) {
    return createPortal(h("div", { className: "selhead", role: "toolbar", "aria-label": "Selection" },
        h("button", { className: "selb", onClick: onCancel }, "Cancel"),
        h("b", { "aria-live": "polite" },
            n,
            " ",
            noun),
        onAll ? h("button", { className: "selb", onClick: onAll }, allOn ? 'None' : 'Select all') : h("span", { style: { width: 64 } })), document.body);
}
export function ActBar({ items }) {
    return createPortal(h("div", { className: "actbar", role: "toolbar", "aria-label": "Actions for selected items" }, items.map(([ic, l, fn, red, off]) => h("button", { key: l, className: red ? 'red' : '', disabled: !!off, onClick: fn },
        h(Icon, { d: ic, size: 20 }),
        l))), document.body);
}
export const Tick = ({ on }) => h("span", { className: 'tick' + (on ? ' on' : ''), "aria-hidden": "true" });
export function useLongPress(onLong) {
    const t = useRef(null), fired = useRef(false);
    return {
        onPointerDown: () => { fired.current = false; clearTimeout(t.current); t.current = setTimeout(() => { fired.current = true; if (navigator.vibrate)
            try {
                navigator.vibrate(12);
            }
            catch (e) { } onLong(); }, 450); },
        onPointerUp: () => clearTimeout(t.current), onPointerLeave: () => clearTimeout(t.current), onPointerCancel: () => clearTimeout(t.current),
        onContextMenu: (e) => e.preventDefault(),
        wasLong: () => fired.current,
    };
}
const DN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
export const monday = (d) => { const [y, m, dd] = d.split('-').map(Number), w = (new Date(y, m - 1, dd).getDay() + 6) % 7; return C.addDays(d, -w); };
export function DayPicker({ value, onChange, anchor, multi = true, presets = false, min = '', max = '' }) {
    const [wk, setWk] = useState(monday(anchor || C.today()));
    const days = C.dateRange(wk, C.addDays(wk, 6)), off = (d) => (min && d < min) || (max && d > max);
    const tog = (d) => { if (off(d))
        return; if (!multi)
        return onChange([d]); onChange(value.includes(d) ? value.filter((x) => x !== d) : value.concat([d]).sort()); };
    const pick = (idx) => onChange(Array.from(new Set(value.filter((d) => !days.includes(d)).concat(idx.map((i) => days[i]).filter((d) => !off(d))))).sort());
    return h("div", { className: "dpk2" },
        h("div", { className: "row between" },
            h("button", { className: "ib2", "aria-label": "Previous week", onClick: () => setWk(C.addDays(wk, -7)) },
                h(Icon, { d: I.left, size: 18 })),
            h("span", { className: "sb sm" },
                C.fmtDate(wk),
                " \u2013 ",
                C.fmtDate(C.addDays(wk, 6))),
            h("button", { className: "ib2", "aria-label": "Next week", onClick: () => setWk(C.addDays(wk, 7)) },
                h(Icon, { d: I.right, size: 18 }))),
        h("div", { className: "dpkd" }, days.map((d, i) => h("button", { key: d, className: (value.includes(d) ? 'on' : '') + (d === C.today() ? ' td' : ''), disabled: !!off(d), "aria-pressed": value.includes(d), "aria-label": C.fmtDay(d) + ' ' + C.fmtDate(d), onClick: () => tog(d) },
            DN[i],
            h("b", null, d.slice(8).replace(/^0/, ''))))),
        multi && presets ? h("div", { className: "chipsrow" },
            [['Every day', [0, 1, 2, 3, 4, 5, 6]], ['Weekdays', [0, 1, 2, 3, 4]], ['Weekends', [5, 6]]].map(([l, idx]) => h("button", { key: l, onClick: () => pick(idx) }, l)),
            value.length ? h("button", { onClick: () => onChange([]) }, "Clear") : null) : null);
}
export function MealChips({ value, onChange, keep = false }) {
    const opts = (keep ? ['keep'] : []).concat(MEALS.filter((m) => m !== 'Other'));
    return h("div", { className: "chipsrow" }, opts.map((m) => h("button", { key: m, className: value === m ? 'on' : '', "aria-pressed": value === m, onClick: () => onChange(m) }, m === 'keep' ? 'Keep their meals' : m)));
}
const NUT = (r) => ({ food_id: r.food_id || '', name: r.name, qty: r.qty, unit: r.unit, grams: r.grams, kcal: r.kcal, p: r.p, c: r.c, f: r.f, fib: r.fib });
export async function copyRows(app, rows, days, meal, toPlan) {
    const now = new Date().toISOString(), out = [];
    for (const d of days)
        for (const r of rows) {
            const m = meal === 'keep' ? r.meal : meal;
            out.push(toPlan ? { ...NUT(r), date: d, meal: m, status: 'planned' } : { ...NUT(r), date: d, meal: m, origin: r.origin || 'manual', logged_at: now, plan_id: '' });
        }
    await db.saveMany(toPlan ? 'meal_plan' : 'diary', app.profileId, out);
    return out.length;
}
export async function removeWithUndo(app, table, rows, what) {
    await db.saveMany(table, app.profileId, rows.map((r) => ({ ...r, deleted: true })));
    app.toastAction(what + ' deleted', 'Undo', () => db.saveMany(table, app.profileId, rows.map((r) => ({ ...r, deleted: false }))));
}
export function CopySheet({ open, rows, anchor, plan0 = false, allowPlanToggle = true, onClose, onDone }) {
    const app = useApp();
    const [days, setDays] = useState([]);
    const [meal, setMeal] = useState('keep');
    const [toPlan, setToPlan] = useState(null);
    const tp = toPlan == null ? plan0 : toPlan;
    const close = () => { setDays([]); setMeal('keep'); setToPlan(null); onClose(); };
    const names = (rows || []).slice(0, 3).map((r) => r.name).join(', ') + ((rows || []).length > 3 ? ' and ' + ((rows || []).length - 3) + ' more' : '');
    return h(Sheet, { open: open, onClose: close, title: (tp ? 'Plan ' : 'Copy ') + (rows || []).length + ' item' + ((rows || []).length === 1 ? '' : 's') },
        h("div", { className: "col gap12" },
            h("div", { className: "lbl sm" }, names),
            h("div", { className: "sb sm" }, "To which days?"),
            h(DayPicker, { value: days, onChange: setDays, anchor: anchor, presets: true }),
            h("div", { className: "sb sm" }, "Into which meal?"),
            h(MealChips, { value: meal, onChange: setMeal, keep: true }),
            allowPlanToggle ? h("div", { className: "row between", style: { gap: 10 } },
                h("div", null,
                    h("div", { className: "sb sm" }, "Plan it, don\u2019t log it"),
                    h("div", { className: "lbl xs" }, "Goes into the Meal plan to tick off later")),
                h(Switch, { on: tp, label: "Plan it, don't log it", onToggle: () => setToPlan(!tp) })) : null,
            h("button", { className: "btn", disabled: !days.length, onClick: async () => { const n = await copyRows(app, rows, days, meal, tp); app.toast((tp ? 'Planned ' : 'Copied ') + n + ' item' + (n === 1 ? '' : 's') + ' to ' + days.length + ' day' + (days.length === 1 ? '' : 's')); close(); onDone && onDone(); } }, (tp ? 'Plan for ' : 'Copy to ') + (days.length || '…') + ' day' + (days.length === 1 ? '' : 's'))));
}
export function MoveSheet({ open, rows, table, anchor, onClose, onDone }) {
    const app = useApp();
    const [days, setDays] = useState([]);
    const [meal, setMeal] = useState('keep');
    const close = () => { setDays([]); setMeal('keep'); onClose(); };
    return h(Sheet, { open: open, onClose: close, title: 'Move ' + (rows || []).length + ' item' + ((rows || []).length === 1 ? '' : 's') },
        h("div", { className: "col gap12" },
            h("div", { className: "sb sm" }, "To which day?"),
            h(DayPicker, { value: days.length ? days : [anchor], onChange: setDays, anchor: anchor, multi: false }),
            h("div", { className: "sb sm" }, "Into which meal?"),
            h(MealChips, { value: meal, onChange: setMeal, keep: true }),
            h("button", { className: "btn", onClick: async () => { const d = days[0] || anchor; await db.saveMany(table, app.profileId, rows.map((r) => ({ ...r, date: d, meal: meal === 'keep' ? r.meal : meal }))); app.toast('Moved ' + rows.length + ' item' + (rows.length === 1 ? '' : 's')); close(); onDone && onDone(); } }, "Move")));
}
