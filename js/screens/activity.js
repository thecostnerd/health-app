import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, Ring, Bars, Sheet, NumField, Empty } from '../ui.js';
import { useRange, RangeBar, bucket } from '../range.js';
import { ProgressTabs } from './body.js';
import * as C from '../calc.js';
function Tabs() { return h(ProgressTabs, null); }
function NotConnected({ what }) {
    return h("div", { className: "card col gap8" },
        h("div", { className: "row", style: { gap: 10 } },
            h("span", { className: "av", style: { background: 'var(--accSoft)', color: 'var(--acc)' } },
                h(Icon, { d: I.watch })),
            h("div", { className: "f1 sb" }, "Watch sync arrives in Phase 5")),
        h("div", { className: "sm", style: { lineHeight: 1.5 } },
            what,
            " will come automatically from Apple Health (Apple Watch) on the iPhone app and from Health Connect (Garmin) on the Android app. This screen never shows made-up numbers."));
}
export function Activity() {
    const app = useApp(), rows = useRows('activity_daily', app.profileId), targets = useRows('targets', app.profileId);
    const r = useRange('7d');
    const [man, setMan] = useState(false);
    if (!rows || !targets)
        return null;
    const tg = targetsOn(targets, C.today()).steps;
    const byDay = (d) => { const x = rows.filter((s) => s.date === d).sort((a, b) => (a.source === 'manual' ? 1 : 0) - (b.source === 'manual' ? 1 : 0))[0]; return x || null; };
    const days = r.days, vals = days.map(byDay).filter(Boolean);
    const today = byDay(C.today());
    return h("div", { className: "col gap12" },
        h(Tabs, null),
        !rows.length ? h(NotConnected, { what: "Steps, distance and active energy" }) : null,
        h(RangeBar, { r: r, options: ['1d', '7d', '30d', '90d', '1y'] }),
        r.key === '1d' ? (today ? h("div", { className: "card col", style: { alignItems: 'center' } },
            h(Ring, { size: 200, r: 86, w: 16, pct: today.steps / tg },
                h("div", { className: "lbl sm" }, "Steps today"),
                h("div", { className: "num huge" }, C.fmt0(today.steps)),
                h("div", { className: "lbl num" },
                    "of ",
                    C.fmt0(tg),
                    " target")),
            h("span", { className: "tag", style: { marginTop: 8 } }, today.source === 'manual' ? 'Entered manually' : 'Synced · ' + today.source)) : h(Empty, { title: "No steps recorded today" })) : vals.length ? h("div", { className: "col gap12" },
            h("div", { className: "card" },
                h("div", { className: "lbl sm" },
                    r.label,
                    " \u00B7 ",
                    days.length,
                    " days"),
                h("div", { className: "grid2", style: { marginTop: 10, gap: 12 } },
                    h("div", null,
                        h("div", { className: "lbl sm" }, "Total steps"),
                        h("div", { className: "num big" }, C.fmt0(vals.reduce((a, v) => a + Number(v.steps), 0)))),
                    h("div", null,
                        h("div", { className: "lbl sm" }, "Daily average"),
                        h("div", { className: "num big" }, C.fmt0(vals.reduce((a, v) => a + Number(v.steps), 0) / vals.length))),
                    h("div", null,
                        h("div", { className: "lbl sm" }, "Days at target"),
                        h("div", { className: "num b" },
                            vals.filter((v) => v.steps >= tg).length,
                            " of ",
                            vals.length)),
                    h("div", null,
                        h("div", { className: "lbl sm" }, "Best day"),
                        h("div", { className: "num b" }, C.fmt0(Math.max(...vals.map((v) => Number(v.steps)))))))),
            h("div", { className: "card" },
                h(Bars, { data: bucket(days, (d) => { const x = byDay(d); return x ? Number(x.steps) : null; }), target: tg, fmt: (v) => C.fmt0(v) }))) : h(Empty, { title: "No step data in this range" }),
        h("button", { className: "btn2", onClick: () => setMan(true) }, "Enter steps manually (labelled)"),
        h(ManualSheet, { open: man, onClose: () => setMan(false), table: "activity_daily" }));
}
export function Sleep() {
    const app = useApp(), rows = useRows('sleep_daily', app.profileId), targets = useRows('targets', app.profileId);
    const r = useRange('7d');
    if (!rows || !targets)
        return null;
    const tg = targetsOn(targets, C.today()).sleep_min;
    const days = r.days, byDay = (d) => rows.filter((s) => s.date === d)[0] || null, vals = days.map(byDay).filter(Boolean);
    const last = rows.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
    const STG = [['deep_min', 'Deep', 'var(--pro)'], ['rem_min', 'REM', 'var(--fat)'], ['light_min', 'Light / Core', 'var(--fib)'], ['awake_min', 'Awake', 'var(--amber)']];
    return h("div", { className: "col gap12" },
        h(Tabs, null),
        !rows.length ? h(NotConnected, { what: "Sleep duration, stages, bedtime and wake time" }) : null,
        last ? h("div", { className: "card col gap12" },
            h("div", { className: "lbl sm" },
                "Latest night \u00B7 ",
                C.fmtDate(last.date)),
            h("div", { className: "row", style: { gap: 16 } },
                h(Ring, { size: 110, r: 46, w: 12, pct: last.asleep_min / tg, color: "var(--fat)" },
                    h("span", { className: "num b" },
                        Math.round((last.asleep_min / tg) * 100),
                        "%")),
                h("div", null,
                    h("div", { className: "num big" }, C.fmtHm(last.asleep_min)),
                    h("div", { className: "lbl" },
                        "of ",
                        C.fmtHm(tg),
                        " target"),
                    last.bed_at ? h("div", { className: "lbl sm" },
                        String(last.bed_at).slice(11, 16),
                        " \u2013 ",
                        String(last.wake_at).slice(11, 16)) : null)),
            last.deep_min != null && last.deep_min !== '' ? h("div", null,
                h("div", { style: { display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 } }, STG.map(([k, , c]) => h("span", { key: k, style: { flex: Number(last[k]) || 0, background: c } }))),
                STG.map(([k, l, c]) => h("div", { key: k, className: "li", style: { cursor: 'default', padding: '8px 0' } },
                    h("span", { className: "dot", style: { background: c } }),
                    h("span", { className: "f1" }, l),
                    h("span", { className: "num b" }, C.fmtHm(Number(last[k]) || 0).replace(/^0 h /, ''))))) : null) : null,
        rows.length ? h("div", { className: "card col gap12" },
            h(RangeBar, { r: r, options: ['7d', '30d', '90d', '1y'] }),
            vals.length ? h("div", { className: "grid2" },
                h("div", null,
                    h("div", { className: "lbl sm" }, "Average asleep"),
                    h("div", { className: "num b" }, C.fmtHm(vals.reduce((a, v) => a + Number(v.asleep_min), 0) / vals.length))),
                h("div", null,
                    h("div", { className: "lbl sm" }, "Nights at target"),
                    h("div", { className: "num b" },
                        vals.filter((v) => v.asleep_min >= tg).length,
                        " of ",
                        vals.length))) : h("div", { className: "lbl" }, "No sleep data in this range."),
            vals.length ? h(Bars, { data: bucket(days, (d) => { const x = byDay(d); return x ? Number(x.asleep_min) / 60 : null; }), target: tg / 60, color: "var(--fat)", fmt: (v) => v.toFixed(1) }) : null) : null);
}
function ManualSheet({ open, onClose, table }) {
    const app = useApp();
    const [v, setV] = useState(null);
    const [d, setD] = useState(C.today());
    return h(Sheet, { open: open, onClose: onClose, title: "Enter steps manually" },
        h("div", { className: "col gap12" },
            h("div", { className: "lbl sm" }, "Use only when watch sync is not working. Manual entries are labelled and a synced value for the same day takes priority."),
            h(NumField, { label: "Steps", value: v, onChange: setV, min: 0 }),
            h("label", { className: "f" },
                "Date",
                h("input", { className: "inp", type: "date", value: d, max: C.today(), onChange: (e) => setD(e.target.value) })),
            h("button", { className: "btn", disabled: !(v >= 0 && v <= 200000), onClick: async () => { await app.save(table, { id: 'manual-' + d.replace(/-/g, '') + '-' + app.profileId.slice(0, 8), date: d, source: 'manual', steps: Math.round(v), synced_at: new Date().toISOString() }); app.toast('Steps saved (manual)'); onClose(); } }, "Save")));
}
