import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { Icon, I, Ring, Bars, Sheet, NumField, Empty } from '../ui.js';
import { useRange, RangeBar, bucket } from '../range.js';
import { ProgressTabs } from './body.js';
import { HealthCard } from './health.js';
import * as C from '../calc.js';
import { scoreAll, SLEEP_PARTS, SLEEP_BANDS } from '../sleepscore.js';
function Tabs() { return h(ProgressTabs, null); }
export function Activity() {
    const app = useApp(), rows = useRows('activity_daily', app.profileId), targets = useRows('targets', app.profileId);
    const r = useRange('7d');
    const [man, setMan] = useState(false);
    if (!rows || !targets)
        return null;
    const tg = targetsOn(targets, C.today()).steps;
    const byDay = (d) => C.pickDaily(rows, d, 'steps');
    const days = r.days, vals = days.map(byDay).filter(Boolean);
    const today = byDay(C.today());
    return h("div", { className: "col gap12" },
        h(Tabs, null),
        h(HealthCard, { what: "steps" }),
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
    const [night, setNight] = useState('');
    if (!rows || !targets)
        return null;
    const tg = targetsOn(targets, C.today()).sleep_min;
    const days = r.days, byDay = (d) => C.pickDaily(rows, d, 'asleep_min'), vals = days.map(byDay).filter(Boolean);
    const nights = Array.from(new Set(rows.filter((x) => byDay(x.date)).map((x) => x.date))).sort(), latestN = nights[nights.length - 1];
    const nd = night && nights.includes(night) ? night : latestN, ni = nights.indexOf(nd), last = nd ? byDay(nd) : null;
    const STG = [['deep_min', 'Deep', 'var(--pro)'], ['rem_min', 'REM', 'var(--fat)'], ['light_min', 'Light / Core', 'var(--fib)'], ['awake_min', 'Awake', 'var(--amber)']];
    return h("div", { className: "col gap12" },
        h(Tabs, null),
        h(HealthCard, { what: "sleep" }),
        h(SleepScoreCard, { rows: rows, targets: targets, pick: night, setPick: setNight }),
        last ? h("div", { className: "card col gap12" },
            h("div", { className: "row between" },
                h("span", { className: "b" }, "Sleep stages"),
                h("span", { className: "lbl sm" },
                    C.fmtHm(last.asleep_min),
                    " asleep")),
            h("div", { className: "hnav" },
                h("button", { "aria-label": "Earlier night", disabled: ni <= 0, onClick: () => setNight(nights[ni - 1]) },
                    h(Icon, { d: I.left, size: 18 })),
                h("div", { className: "f1" },
                    h("div", { className: "sb" }, nd === latestN ? 'Latest night' : 'Night ending ' + C.fmtDay(nd)),
                    h("div", { className: "lbl xs" }, C.fmtDate(nd))),
                nd !== latestN ? h("button", { className: "hnow", onClick: () => setNight('') }, "Latest") : null,
                h("button", { "aria-label": "Later night", disabled: ni >= nights.length - 1, onClick: () => setNight(nights[ni + 1]) },
                    h(Icon, { d: I.right, size: 18 }))),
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
            vals.length ? h(Bars, { data: bucket(days, (d) => { const x = byDay(d); return x ? Number(x.asleep_min) / 60 : null; }), target: tg / 60, color: "var(--fat)", fmt: (v) => v.toFixed(1), ...(days.length <= 31 ? { hi: days.indexOf(nd), onPick: (i) => byDay(days[i]) && setNight(days[i]) } : {}) }) : null) : null);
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
export function SleepScoreCard({ rows, targets, pick: pickIn = null, setPick: setPickIn = null }) {
    const [info, setInfo] = useState(false);
    const [pickOwn, setPickOwn] = useState('');
    const pick = pickIn ?? pickOwn, setPick = setPickIn || setPickOwn;
    const scores = scoreAll(rows, (d) => targetsOn(targets, d).sleep_min), dates = Object.keys(scores).sort();
    if (!dates.length)
        return null;
    const latest = dates[dates.length - 1], d = pick && scores[pick] ? pick : latest, s = scores[d], idx = dates.indexOf(d);
    const end = d > C.addDays(latest, -30) ? latest : d;
    const avgIn = (from, to) => { const v = dates.filter((x) => x >= from && x <= to).map((x) => scores[x].score); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const a7 = avgIn(C.addDays(d, -6), d), p7 = avgIn(C.addDays(d, -13), C.addDays(d, -7));
    const days30 = C.dateRange(C.addDays(end, -29), end), n30 = days30.map((x) => ({ v: scores[x] ? scores[x].score : 0, l: String(Number(x.slice(8))), title: C.fmtDay(x) + ' ' + C.fmtDate(x) }));
    const a30 = avgIn(C.addDays(d, -29), d), p30 = avgIn(C.addDays(d, -59), C.addDays(d, -30));
    const shared = SLEEP_PARTS.filter((p) => s.parts[p.k].pts == null);
    const tr = (v, p) => (v == null || p == null ? null : Math.round(v - p));
    const Trend = ({ v }) => v == null ? null : h("span", { className: 'sstr ' + (v > 0 ? 'up' : v < 0 ? 'dn' : '') },
        v > 0 ? '▲ ' : v < 0 ? '▼ ' : '± ',
        Math.abs(v));
    return h("div", { className: "card col gap12 sscard" },
        h("div", { className: "row between" },
            h("div", { className: "b" }, "Chichay Sleep Score"),
            h("button", { className: "chip s", onClick: () => setInfo(true) },
                h(Icon, { d: I.info, size: 14 }),
                "How it\u2019s scored")),
        h("div", { className: "hnav" },
            h("button", { "aria-label": "Earlier night", disabled: idx <= 0, onClick: () => setPick(dates[idx - 1]) },
                h(Icon, { d: I.left, size: 18 })),
            h("div", { className: "f1" },
                h("div", { className: "sb" }, d === C.today() ? 'Last night' : 'Night ending ' + C.fmtDay(d)),
                h("div", { className: "lbl xs" },
                    C.fmtDate(d),
                    d !== latest ? ' · ' + (dates.length - 1 - idx) + ' night' + (dates.length - 1 - idx === 1 ? '' : 's') + ' before the latest' : '')),
            d !== latest ? h("button", { className: "hnow", onClick: () => setPick('') }, "Latest") : null,
            h("button", { "aria-label": "Later night", disabled: idx >= dates.length - 1, onClick: () => setPick(dates[idx + 1]) },
                h(Icon, { d: I.right, size: 18 }))),
        h("div", { className: "row", style: { gap: 16 } },
            h(Ring, { size: 118, r: 49, w: 12, pct: s.score / 100, color: s.color },
                h("div", { className: "num", style: { fontSize: 34, fontWeight: 800, lineHeight: 1 } }, s.score),
                h("div", { className: "sb", style: { fontSize: 13, color: s.color } }, s.band)),
            h("div", { className: "col gap8 f1" },
                h("div", null,
                    h("div", { className: "lbl sm" }, "7-day average"),
                    h("div", { className: "row", style: { gap: 8, alignItems: 'baseline' } },
                        h("span", { className: "num b", style: { fontSize: 22 } }, a7 != null ? Math.round(a7) : '—'),
                        h(Trend, { v: tr(a7, p7) })),
                    h("div", { className: "lbl xs" }, "vs the 7 nights before")),
                h("div", null,
                    h("div", { className: "lbl sm" }, "30-day average"),
                    h("div", { className: "row", style: { gap: 8, alignItems: 'baseline' } },
                        h("span", { className: "num b", style: { fontSize: 22 } }, a30 != null ? Math.round(a30) : '—'),
                        h(Trend, { v: tr(a30, p30) }))))),
        h("div", { className: "col", style: { gap: 10 } }, SLEEP_PARTS.map((p) => {
            const x = s.parts[p.k];
            return h("div", { key: p.k, className: "sspart" },
                h("div", { className: "row between" },
                    h("span", { className: "sb", style: { fontSize: 14 } }, p.l),
                    h("span", { className: "num sb", style: { fontSize: 14 } },
                        x.pts == null ? '—' : Math.round(x.pts),
                        h("span", { className: "lbl sm" },
                            " / ",
                            x.max))),
                h("div", { className: "ssbar" },
                    h("i", { style: { width: (x.pts == null ? 0 : (x.pts / x.max) * 100) + '%', background: s.color } })),
                h("div", { className: "lbl xs" }, x.note));
        })),
        shared.length ? h("div", { className: "gnote" },
            h(Icon, { d: I.info, size: 14 }),
            shared.map((p) => p.l.toLowerCase()).join(' and '),
            ": no data for this night, so ",
            shared.length > 1 ? 'their' : 'its',
            " points were shared out over the other parts.") : null,
        h("div", null,
            h("div", { className: "row between" },
                h("span", { className: "sb", style: { fontSize: 14 } }, end === latest ? 'Last 30 nights' : '30 nights to ' + C.fmtDate(end)),
                h("span", { className: "lbl sm" }, "tap a night \u00B7 dashed: Good (80)")),
            h("div", { style: { marginTop: 8 } },
                h(Bars, { data: n30, target: 80, color: "var(--indigo)", fmt: (v) => String(Math.round(v)), dimBelow: false, hi: days30.indexOf(d), onPick: (i) => scores[days30[i]] && setPick(days30[i]) }))),
        h(SleepScoreInfo, { open: info, onClose: () => setInfo(false) }));
}
export function SleepScoreInfo({ open, onClose }) {
    const R = [['Duration', 45, 'Time asleep vs. your sleep target (Me → Targets, 8 h unless you change it). Full points at or above target, falling to 0 at 4 h.'],
        ['Continuity', 20, 'How much of the night you spent asleep (sleep efficiency). Full points when time awake is 6% of the night or less, falling to 0 at 20%. So 25 min awake in a 9-hour night counts less than in a 5-hour one.'],
        ['Regularity', 20, 'How far the middle of your night is from your usual (median of the previous 13 nights). Full points within 15 min, 0 at 90 min.'],
        ['Sleep stages', 15, 'Half for deep sleep (13–23% of the night), half for REM (18–27%). Points fall off gradually outside those ranges.']];
    return h(Sheet, { open: open, onClose: onClose, title: "How Chichay scores sleep" },
        h("div", { className: "col gap12" },
            h("div", { className: "sm", style: { lineHeight: 1.5 } }, "One score for both of you, whether the night came from an Apple Watch or a Garmin. It uses only what both watches send, so the numbers can be compared."),
            h("div", { className: "card list" }, R.map(([l, pts, t]) => h("div", { key: l, className: "li", style: { cursor: 'default', alignItems: 'flex-start' } },
                h("span", { className: "ssp num" }, pts),
                h("div", { className: "f1" },
                    h("div", { className: "sb" }, l),
                    h("div", { className: "lbl sm", style: { lineHeight: 1.45 } }, t))))),
            h("div", { className: "row wrap", style: { gap: 6 } }, SLEEP_BANDS.map(([min, l, c], i) => h("span", { key: l, className: "ssband", style: { background: c + '1F', color: c } },
                h("i", { style: { background: c } }),
                l,
                " ",
                i === 0 ? '90–100' : i === 1 ? '80–89' : i === 2 ? '60–79' : 'below 60'))),
            h("div", { className: "lbl sm", style: { lineHeight: 1.5 } }, "Nights with no stage or bed-time data: those points are shared out over the other parts. Left out on purpose: heart-rate variability and \u201Crecovery\u201D (Garmin doesn\u2019t pass them to Health Connect), and naps. General wellness information, not a medical assessment.")));
}
