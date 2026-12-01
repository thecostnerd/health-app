import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, Chips, Bars, Segs } from '../ui.js';
import { useRange, RangeBar, bucket } from '../range.js';
import { ProgressTabs } from './body.js';
import { exportCSV } from './profile.js';
import * as C from '../calc.js';
export function Analytics() {
    const app = useApp(), u = app.units, pid = app.profileId;
    const diary = useRows('diary', pid), targets = useRows('targets', pid), water = useRows('water', pid), weights = useRows('weights', pid), steps = useRows('activity_daily', pid), sleep = useRows('sleep_daily', pid), measures = useRows('measures', pid);
    const [tab, setTab] = useState('nutrition');
    const [macro, setMacro] = useState('kcal');
    const r = useRange('30d');
    if (!diary || !targets || !water || !weights || !steps || !sleep || !measures)
        return null;
    const days = r.days;
    const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
    let chart = null, tiles = [], title = '', exportT = '';
    if (tab === 'nutrition') {
        const per = (d) => { const items = diary.filter((x) => x.date === d); return items.length ? C.sumNut(items) : null; };
        const logged = days.map((d) => ({ d, t: per(d) })).filter((x) => x.t);
        const M = { kcal: ['Energy', u.en, 'var(--acc)'], p: ['Protein', 'g', 'var(--pro)'], c: ['Carbs', 'g', 'var(--carb)'], f: ['Fat', 'g', 'var(--fat)'], fib: ['Fiber', 'g', 'var(--fib)'] };
        const conv = (v) => (macro === 'kcal' ? C.toEnergy(v, u) : v);
        const tgAvg = avg(days.map((d) => targetsOn(targets, d)[macro])) || 0;
        title = 'Average daily ' + M[macro][0].toLowerCase();
        const within = logged.filter((x) => Math.abs(x.t.kcal - targetsOn(targets, x.d).kcal) <= 0.1 * targetsOn(targets, x.d).kcal).length;
        tiles = [['Average ' + M[macro][0].toLowerCase(), logged.length ? C.fmt0(conv(avg(logged.map((x) => x.t[macro])))) + ' ' + M[macro][1] : '—'], ['Days logged', logged.length + ' of ' + days.length], ['Days within ±10% of energy budget', logged.length ? Math.round((within / logged.length) * 100) + '%' : '—'], ['Average protein', logged.length ? C.fmt0(avg(logged.map((x) => x.t.p))) + ' g' : '—']];
        chart = h("div", null,
            h(Chips, { items: Object.keys(M).map((k) => [k, M[k][0]]), value: macro, onPick: setMacro }),
            h("div", { style: { marginTop: 12 } },
                h(Bars, { data: bucket(days, (d) => { const t = per(d); return t ? conv(t[macro]) : null; }), target: conv(tgAvg), color: M[macro][2], dimBelow: false })),
            h("div", { className: "lbl xs", style: { marginTop: 6 } },
                "Dashed line: your average ",
                M[macro][0].toLowerCase(),
                " target, ",
                h("span", { className: "num", id: "tg-avg" }, macro === 'kcal' ? C.fmtE(tgAvg, u) + ' ' + u.en : C.fmt0(tgAvg) + ' g')));
        exportT = 'diary';
    }
    else if (tab === 'steps') {
        const by = (d) => { const x = steps.filter((s) => s.date === d)[0]; return x ? Number(x.steps) : null; };
        const vals = days.map(by).filter((v) => v != null);
        const tg = targetsOn(targets, r.to).steps;
        title = 'Steps';
        tiles = [['Total steps', C.fmt0(vals.reduce((a, b) => a + b, 0))], ['Daily average', vals.length ? C.fmt0(avg(vals)) : '—'], ['Days at target', vals.filter((v) => v >= tg).length + ' of ' + vals.length], ['Days with data', vals.length + ' of ' + days.length]];
        chart = vals.length ? h(Bars, { data: bucket(days, by), target: tg }) : h("div", { className: "lbl" }, "No step data yet. Watch sync arrives in Phase 5.");
        exportT = 'activity_daily';
    }
    else if (tab === 'sleep') {
        const by = (d) => { const x = sleep.filter((s) => s.date === d)[0]; return x ? Number(x.asleep_min) / 60 : null; };
        const vals = days.map(by).filter((v) => v != null);
        const tg = targetsOn(targets, r.to).sleep_min / 60;
        title = 'Hours asleep';
        tiles = [['Average sleep', vals.length ? C.fmtHm(avg(vals) * 60) : '—'], ['Nights at target', vals.filter((v) => v >= tg).length + ' of ' + vals.length], ['Shortest night', vals.length ? C.fmtHm(Math.min(...vals) * 60) : '—'], ['Nights with data', vals.length + ' of ' + days.length]];
        chart = vals.length ? h(Bars, { data: bucket(days, by), target: tg, color: "var(--fat)", fmt: (v) => v.toFixed(1) }) : h("div", { className: "lbl" }, "No sleep data yet. Watch sync arrives in Phase 5.");
        exportT = 'sleep_daily';
    }
    else if (tab === 'body') {
        const w = weights.filter((x) => x.date >= r.from && x.date <= r.to).sort((a, b) => a.date.localeCompare(b.date));
        const wa = measures.filter((x) => x.site === 'waist' && x.date >= r.from && x.date <= r.to).sort((a, b) => a.date.localeCompare(b.date));
        const by = (d) => { const x = w.filter((q) => q.date === d); return x.length ? C.toW(Number(x[x.length - 1].kg), u) : null; };
        title = 'Weight (' + u.w + ')';
        tiles = [['Weight change', w.length > 1 ? (w[w.length - 1].kg - w[0].kg > 0 ? '+' : '−') + C.fmt1(Math.abs(C.toW(w[w.length - 1].kg - w[0].kg, u))) + ' ' + u.w : '—'], ['Average weight', w.length ? C.fmt1(C.toW(avg(w.map((x) => Number(x.kg))), u)) + ' ' + u.w : '—'], ['Waist change', wa.length > 1 ? (wa[wa.length - 1].value - wa[0].value > 0 ? '+' : '−') + C.fmt1(Math.abs(C.toLen(wa[wa.length - 1].value - wa[0].value, u))) + ' ' + u.len : '—'], ['Weigh-ins', String(w.length)]];
        chart = w.length ? h(Bars, { data: bucket(days, by).map((b) => ({ ...b, v: b.v })), color: "var(--pro)", fmt: (v) => v.toFixed(1) }) : h("div", { className: "lbl" }, "No weigh-ins in this range.");
        exportT = 'weights';
    }
    else {
        const by = (d) => { const x = water.filter((q) => q.date === d); return x.length ? C.toVol(x.reduce((a, q) => a + Number(q.ml), 0), u) : null; };
        const vals = days.map(by).filter((v) => v != null);
        const tg = C.toVol(targetsOn(targets, r.to).water_ml, u);
        title = 'Water (' + u.vol + ')';
        tiles = [['Daily average', vals.length ? C.fmt0(avg(vals)) + ' ' + u.vol : '—'], ['Days goal met', vals.filter((v) => v >= tg).length + ' of ' + vals.length], ['Total', C.fmt0(vals.reduce((a, b) => a + b, 0)) + ' ' + u.vol], ['Days logged', vals.length + ' of ' + days.length]];
        chart = vals.length ? h(Bars, { data: bucket(days, by), target: tg, color: "var(--fib)" }) : h("div", { className: "lbl" }, "No water logged in this range.");
        exportT = 'water';
    }
    const rowsFor = { diary, activity_daily: steps, sleep_daily: sleep, weights, water };
    return h("div", { className: "col gap12" },
        h(ProgressTabs, null),
        h(Segs, { label: "Metric", items: [['nutrition', 'Food'], ['steps', 'Steps'], ['sleep', 'Sleep'], ['body', 'Weight'], ['water', 'Water']], value: tab, onPick: setTab }),
        h(RangeBar, { r: r, options: ['7d', '14d', '30d', '90d', '6m', '1y'] }),
        h("div", { className: "card col gap8" },
            h("div", { className: "row between" },
                h("span", { className: "sb" }, title),
                h("span", { className: "lbl sm" }, r.label)),
            chart,
            h("div", { className: "lbl sm" },
                ({ day: 'Daily', week: 'Weekly averages', month: 'Monthly averages' })[r.group !== 'auto' ? r.group : days.length <= 31 ? 'day' : days.length <= 120 ? 'week' : 'month'],
                " \u00B7 days without entries are left out of averages")),
        h("div", { className: "grid2" }, tiles.map(([l, v]) => h("div", { key: l, className: "card", style: { padding: 12 } },
            h("div", { className: "lbl sm" }, l),
            h("div", { className: "num b", style: { fontSize: 18, marginTop: 4 } }, v)))),
        h("button", { className: "btn2", onClick: () => exportCSV(exportT, rowsFor[exportT].filter((x) => x.date >= r.from && x.date <= r.to), app.name.replace(/\W+/g, '_')) },
            h(Icon, { d: I.exp, size: 18 }),
            "Export this range as CSV"));
}
