import { h, useState, useRef } from '../react.js';
import { useApp, useRows } from '../store.js';
import { Icon, I, Sheet, NumField, Delta, Chips, SrcTag, ChartTip } from '../ui.js';
import { useRange, RangeBar } from '../range.js';
import * as C from '../calc.js';
export function ProgressTabs() {
    const app = useApp();
    const T = [['analytics', I.chart, 'Overview'], ['weight', I.scale, 'Weight'], ['body', I.tape, 'Body'], ['activity', I.feet, 'Steps'], ['sleep', I.moon, 'Sleep'], ['stress', I.heart, 'Stress']];
    return h("div", { className: "grid6", style: { gap: 6 }, role: "tablist", "aria-label": "Trends sections" }, T.map(([k, d, l]) => { const on = app.screen === k; return h("button", { key: k, role: "tab", "aria-selected": on, className: "mini", style: on ? { background: 'var(--g)', color: '#fff', borderColor: 'transparent' } : undefined, onClick: () => app.nav(k) },
        h(Icon, { d: d, size: 18 }),
        l); }));
}
export function LineChart({ points, trend = null, h: H = 150, fmtY }) {
    const [sel, setSel] = useState(null);
    const tm = useRef(null);
    if (points.length < 1)
        return null;
    const xs = points.map((p) => p.x), all = points.map((p) => p.y).concat(trend ? trend.map((p) => p.y) : []);
    const lo = Math.min(...all) - 0.4, hi = Math.max(...all) + 0.4, x0 = Math.min(...xs), x1 = Math.max(...xs);
    const X = (x) => 10 + ((x - x0) / Math.max(1, x1 - x0)) * 322, Y = (y) => 8 + ((hi - y) / (hi - lo)) * (H - 18);
    const pick = (e) => { const r = e.currentTarget.getBoundingClientRect(); const vx = ((e.clientX - r.left) / r.width) * 342; let best = 0; points.forEach((p, i) => { if (Math.abs(X(p.x) - vx) < Math.abs(X(points[best].x) - vx))
        best = i; }); clearTimeout(tm.current); setSel(best); };
    const p = sel != null ? points[sel] : null;
    return h("div", { style: { position: 'relative' } },
        h("svg", { className: "scrub", width: "100%", viewBox: `0 0 342 ${H}`, role: "img", "aria-label": "Line chart. Touch and hold to read values", style: { display: 'block' }, onPointerDown: pick, onPointerMove: (e) => { if (e.pointerType === 'mouse' || e.buttons)
                pick(e); }, onPointerUp: (e) => { if (e.pointerType !== 'mouse')
                tm.current = setTimeout(() => setSel(null), 2600); }, onPointerLeave: (e) => { if (e.pointerType === 'mouse')
                setSel(null); }, onPointerCancel: () => setSel(null) },
            h("line", { x1: "0", y1: H - 6, x2: "342", y2: H - 6, style: { stroke: 'var(--line)' } }),
            p ? h("line", { x1: X(p.x), y1: 4, x2: X(p.x), y2: H - 6, style: { stroke: 'var(--ink)', strokeDasharray: '3 3', opacity: 0.6 } }) : null,
            points.map((q, i) => h("circle", { key: i, cx: X(q.x), cy: Y(q.y), r: sel === i ? 5.5 : 3, style: { fill: sel === i ? 'var(--card)' : trend ? 'var(--mut)' : 'var(--card)', opacity: trend && sel !== i ? 0.55 : 1, stroke: sel === i || !trend ? 'var(--acc)' : 'none', strokeWidth: sel === i ? 2.5 : 1.5 } },
                h("title", null, q.t))),
            h("path", { d: (trend || points).map((q, i) => (i ? 'L' : 'M') + X(q.x).toFixed(1) + ' ' + Y(q.y).toFixed(1)).join(' '), style: { fill: 'none', stroke: 'var(--acc)', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round' } })),
        p ? h(ChartTip, { x: (X(p.x) / 342) * 100, bottom: 'calc(' + ((1 - Y(p.y) / H) * 100) + '% + 30px)', title: fmtY(p.y), sub: String(p.t || '').split(':')[0] }) : null,
        h("div", { className: "row between" },
            h("span", { className: "lbl sm" },
                "low ",
                fmtY(lo + 0.4),
                " \u00B7 high ",
                fmtY(hi - 0.4)),
            trend ? h("span", { className: "row lbl sm", style: { gap: 10 } },
                h("span", { className: "row", style: { gap: 4 } },
                    h("span", { className: "dot", style: { width: 7, height: 7, background: 'var(--mut)', opacity: 0.55 } }),
                    "Weigh-in"),
                h("span", { className: "row", style: { gap: 4 } },
                    h("span", { style: { width: 14, height: 3, borderRadius: 2, background: 'var(--acc)' } }),
                    "7-day trend")) : null));
}
export function Weight() {
    const app = useApp(), u = app.units, rows = useRows('weights', app.profileId);
    const r = useRange('90d');
    const [add, setAdd] = useState(!!app.params.add);
    const [edit, setEdit] = useState(null);
    if (!rows)
        return null;
    const all = rows.slice().sort((a, b) => a.date.localeCompare(b.date) || a.updated_at.localeCompare(b.updated_at));
    const last = all[all.length - 1], prev = all[all.length - 2], first = all[0];
    const inR = all.filter((w) => w.date >= r.from && w.date <= r.to);
    const trend = C.movingAverage(all.map((w) => ({ date: w.date, v: Number(w.kg) }))).filter((p) => p.date >= r.from && p.date <= r.to);
    const day0 = inR.length ? inR[0].date : r.from;
    const fw = (kg) => C.fmt1(C.toW(kg, u)) + ' ' + u.w;
    const avg = (list) => list.length ? list.reduce((a, w) => a + Number(w.kg), 0) / list.length : null;
    const wkStart = (() => { const d = new Date(); const dow = (d.getDay() + 6) % 7; return C.addDays(C.today(), -dow); })();
    const thisWeek = avg(all.filter((w) => w.date >= wkStart)), thisMonth = avg(all.filter((w) => w.date >= C.today().slice(0, 8) + '01'));
    return h("div", { className: "col gap12" },
        h(ProgressTabs, null),
        h("div", { className: "card" },
            h("div", { className: "row between" },
                h("span", { className: "lbl" },
                    "Latest",
                    last ? ' · ' + C.fmtDate(last.date) : ''),
                h(Chips, { items: [['kg', 'kg'], ['lb', 'lb']], value: u.w, onPick: (w) => app.patchProfile({ units: JSON.stringify({ ...u, w }) }) })),
            last ? h("div", null,
                h("div", { className: "num huge", style: { marginTop: 4 } },
                    C.fmt1(C.toW(last.kg, u)),
                    " ",
                    h("span", { style: { fontSize: 16 } }, u.w)),
                h("div", { className: "grid3", style: { marginTop: 10 } },
                    h("div", null,
                        h("div", { className: "lbl sm" }, "vs previous"),
                        prev ? h(Delta, { v: C.toW(last.kg - prev.kg, u), unit: u.w }) : h("span", { className: "lbl" }, "\u2014")),
                    h("div", null,
                        h("div", { className: "lbl sm" },
                            "since ",
                            C.fmtDate(first.date)),
                        h(Delta, { v: C.toW(last.kg - first.kg, u), unit: u.w })),
                    h("div", null,
                        h("div", { className: "lbl sm" }, "change"),
                        h("span", { className: "num sb" },
                            C.fmt1(((last.kg - first.kg) / first.kg) * 100),
                            "%")))) : h("div", { className: "lbl", style: { marginTop: 8 } }, "No weigh-ins yet.")),
        h("button", { className: "btn", onClick: () => setAdd(true) },
            h(Icon, { d: I.plus, size: 20 }),
            "Record weight"),
        all.length ? h("div", { className: "card col gap12" },
            h(RangeBar, { r: r, options: ['7d', '30d', '90d', '6m', '1y', 'all'] }),
            h("div", { className: "row between" },
                h("span", { className: "lbl sm" }, r.label),
                inR.length > 1 ? h("span", { className: "row", style: { gap: 6 } },
                    h(Delta, { v: C.toW(inR[inR.length - 1].kg - inR[0].kg, u), unit: u.w }),
                    h("span", { className: "lbl sm" }, "in period")) : null),
            inR.length ? h(LineChart, { points: inR.map((w) => ({ x: C.daysBetween(day0, w.date), y: C.toW(w.kg, u), t: C.fmtDate(w.date) + ': ' + fw(w.kg) })), trend: trend.map((p) => ({ x: C.daysBetween(day0, p.date), y: C.toW(p.v, u) })), fmtY: (v) => C.fmt1(v) + ' ' + u.w }) : h("div", { className: "lbl" }, "No weigh-ins in this range."),
            h("div", { className: "grid3" },
                h("div", null,
                    h("div", { className: "lbl sm" }, "Average in range"),
                    h("div", { className: "num b" }, inR.length ? fw(avg(inR)) : '—')),
                h("div", null,
                    h("div", { className: "lbl sm" }, "This week"),
                    h("div", { className: "num b" }, thisWeek != null ? fw(thisWeek) : '—')),
                h("div", null,
                    h("div", { className: "lbl sm" }, "This month"),
                    h("div", { className: "num b" }, thisMonth != null ? fw(thisMonth) : '—')))) : null,
        inR.length ? h("div", { className: "card list" }, inR.slice().reverse().slice(0, 30).map((w) => { const i = all.indexOf(w), p = all[i - 1]; return h("button", { key: w.id, className: "li", onClick: () => setEdit(w) },
            h("span", { className: "f1 lbl" },
                C.fmtDay(w.date),
                ", ",
                C.fmtDate(w.date)),
            p ? h(Delta, { v: C.toW(w.kg - p.kg, u), unit: u.w }) : null,
            h("span", { className: "num sb", style: { width: 84, textAlign: 'right' } }, fw(w.kg))); })) : null,
        h(WeightSheet, { open: add || !!edit, row: edit, onClose: () => { setAdd(false); setEdit(null); } }));
}
function WeightSheet({ open, row, onClose }) {
    const app = useApp(), u = app.units;
    const [v, setV] = useState(null);
    const [d, setD] = useState('');
    if (!open)
        return null;
    const val = v ?? (row ? Math.round(C.toW(row.kg, u) * 10) / 10 : null), date = d || (row ? row.date : C.today());
    const kg = val == null ? null : C.fromW(val, u);
    const ok = kg != null && kg >= 20 && kg <= 400;
    const close = () => { setV(null); setD(''); onClose(); };
    return h(Sheet, { open: open, onClose: close, title: row ? 'Edit weigh-in' : 'Record weight' },
        h("div", { className: "col gap12" },
            h(NumField, { label: 'Weight (' + u.w + ')', id: "weight-value", value: val, onChange: setV, unit: u.w, min: 0 }),
            h("label", { className: "f" },
                "Date",
                h("input", { className: "inp", type: "date", value: date, max: C.today(), onChange: (e) => setD(e.target.value) })),
            val != null && !ok ? h("div", { className: "err" },
                "Enter a weight between ",
                C.fmt0(C.toW(20, u)),
                " and ",
                C.fmt0(C.toW(400, u)),
                " ",
                u.w,
                ".") : null,
            h("button", { className: "btn", disabled: !ok, onClick: async () => { await app.save('weights', { ...(row || {}), date, kg: Math.round(kg * 100) / 100 }); app.toast('Weight saved'); close(); } }, "Save"),
            row ? h("button", { className: "btn2", style: { color: 'var(--red)' }, onClick: async () => { await app.remove('weights', row); app.toast('Deleted'); close(); } },
                h(Icon, { d: I.trash, size: 18 }),
                "Delete") : null));
}
export const SITES = {
    waist: { l: 'Waist', kind: 'len', lowGood: true }, hip: { l: 'Hip', kind: 'len', lowGood: true }, chest: { l: 'Chest', kind: 'len', lowGood: true }, thigh: { l: 'Thigh', kind: 'len', lowGood: true }, arm: { l: 'Arm', kind: 'len', lowGood: false }, neck: { l: 'Neck', kind: 'len', lowGood: true },
    body_fat: { l: 'Body fat', kind: 'pct', lowGood: true }, muscle: { l: 'Muscle mass', kind: 'kg', lowGood: false }, visceral: { l: 'Visceral fat', kind: 'level', lowGood: true }, body_water: { l: 'Body water', kind: 'pct', lowGood: false }, bone: { l: 'Bone mass', kind: 'kg', lowGood: false }, lean: { l: 'Lean body mass', kind: 'kg', lowGood: false },
};
const LEN = ['waist', 'hip', 'chest', 'thigh', 'arm', 'neck'], COMP = ['body_fat', 'muscle', 'visceral', 'body_water', 'bone'];
function siteInfo(site) { return SITES[site] || { l: site.replace(/^custom:/, ''), kind: 'num', lowGood: true }; }
function show(site, v, u) { const k = siteInfo(site).kind; return k === 'len' ? C.fmt1(C.toLen(v, u)) : k === 'kg' ? C.fmt1(C.toW(v, u)) : k === 'level' ? C.fmt0(v) : C.fmt1(v); }
function unitOf(site, u) { const k = siteInfo(site).kind; return k === 'len' ? u.len : k === 'kg' ? u.w : k === 'pct' ? '%' : ''; }
export function Body() {
    const app = useApp(), u = app.units, rows = useRows('measures', app.profileId), weights = useRows('weights', app.profileId);
    const r = useRange('6m');
    const [add, setAdd] = useState(app.params.add || null);
    const [edit, setEdit] = useState(null);
    if (!rows || !weights)
        return null;
    const by = (site) => rows.filter((m) => m.site === site).sort((a, b) => a.date.localeCompare(b.date));
    const waist = by('waist'), wR = waist.filter((m) => m.date >= r.from && m.date <= r.to);
    const customs = Array.from(new Set(rows.map((m) => m.site).filter((s) => s.startsWith('custom:'))));
    const lastW = weights.slice().sort((a, b) => a.date.localeCompare(b.date)).pop();
    const p = app.profile, age = C.ageOn(p.dob, C.today());
    const canCalc = lastW && Number(p.height_cm) > 0;
    const tile = (site) => {
        const list = by(site);
        if (!list.length)
            return null;
        const a = list[0], z = list[list.length - 1], inf = siteInfo(site);
        return h("button", { key: site, className: "card", style: { padding: 12, textAlign: 'left', color: 'var(--ink)', font: 'inherit', cursor: 'pointer' }, onClick: () => setEdit(z) },
            h("div", { className: "lbl sm" }, inf.l),
            h("div", { className: "num b", style: { fontSize: 22, marginTop: 2 } },
                show(site, z.value, u),
                " ",
                h("span", { className: "lbl", style: { fontSize: 13 } }, unitOf(site, u))),
            list.length > 1 ? h("div", { style: { marginTop: 4 } },
                h(Delta, { v: inf.kind === 'len' ? C.toLen(z.value - a.value, u) : inf.kind === 'kg' ? C.toW(z.value - a.value, u) : z.value - a.value, lowGood: inf.lowGood, unit: inf.kind === 'pct' ? 'pts' : unitOf(site, u) })) : null,
            h("div", { className: "lbl xs", style: { marginTop: 4 } },
                C.fmtDate(z.date),
                list.length > 1 ? ' · since ' + C.fmtDate(a.date) : ''));
    };
    return h("div", { className: "col gap12" },
        h(ProgressTabs, null),
        h("div", { className: "card col gap12" },
            h("div", { className: "row between" },
                h("span", { className: "lbl" },
                    "Waist",
                    waist.length ? ' · ' + C.fmtDate(waist[waist.length - 1].date) : ''),
                h(Chips, { items: [['cm', 'cm'], ['in', 'in']], value: u.len, onPick: (len) => app.patchProfile({ units: JSON.stringify({ ...u, len }) }) })),
            waist.length ? h("div", { className: "row", style: { alignItems: 'flex-end', gap: 10 } },
                h("div", { className: "num huge" },
                    C.fmt1(C.toLen(waist[waist.length - 1].value, u)),
                    " ",
                    h("span", { style: { fontSize: 16 } }, u.len)),
                waist.length > 1 ? h("span", { style: { marginBottom: 8 } },
                    h(Delta, { v: C.toLen(waist[waist.length - 1].value - waist[0].value, u), unit: u.len })) : null) : h("div", { className: "lbl" }, "No waist measurements yet."),
            waist.length ? h(RangeBar, { r: r, options: ['30d', '90d', '6m', '1y', 'all'] }) : null,
            wR.length ? h(LineChart, { points: wR.map((m) => ({ x: C.daysBetween(wR[0].date, m.date), y: C.toLen(m.value, u), t: C.fmtDate(m.date) })), fmtY: (v) => C.fmt1(v) + ' ' + u.len }) : waist.length ? h("div", { className: "lbl sm" }, "No waist measurements in this range.") : null,
            h("button", { className: "btn", onClick: () => setAdd('waist') },
                h(Icon, { d: I.plus, size: 20 }),
                "Record waist")),
        h("div", { className: "row between" },
            h("span", { className: "b", style: { fontSize: 17 } }, "Measurements"),
            h("button", { className: "chip", onClick: () => setAdd('hip') }, "+ Add")),
        LEN.slice(1).concat(customs).some((s) => by(s).length) ? h("div", { className: "grid2" }, LEN.slice(1).concat(customs).map(tile)) : h("div", { className: "lbl sm" }, "Hip, chest, thigh, arm, neck or your own custom sites."),
        h("div", { className: "row between" },
            h("span", { className: "b", style: { fontSize: 17 } }, "Body composition"),
            h("button", { className: "chip", onClick: () => setAdd('body_fat') }, "+ Add reading")),
        h("div", { className: "grid2" },
            COMP.map(tile),
            canCalc ? h("div", { className: "card", style: { padding: 12 } },
                h("div", { className: "row between" },
                    h("span", { className: "lbl sm" }, "BMI"),
                    h(SrcTag, { origin: "calculated" })),
                h("div", { className: "num b", style: { fontSize: 22, marginTop: 2 } }, C.fmt1(C.bmi(lastW.kg, p.height_cm))),
                h("div", { className: "lbl xs" },
                    "From ",
                    C.fmt1(C.toW(lastW.kg, u)),
                    " ",
                    u.w,
                    " and your height")) : null,
            canCalc && age != null && p.sex ? h("div", { className: "card", style: { padding: 12 } },
                h("div", { className: "row between" },
                    h("span", { className: "lbl sm" }, "BMR"),
                    h(SrcTag, { origin: "calculated" })),
                h("div", { className: "num b", style: { fontSize: 22, marginTop: 2 } },
                    C.fmtE(C.bmr(lastW.kg, p.height_cm, age, p.sex), u),
                    " ",
                    h("span", { className: "lbl", style: { fontSize: 13 } },
                        u.en,
                        "/day")),
                h("div", { className: "lbl xs" }, "Mifflin-St Jeor")) : null),
        !canCalc ? h("div", { className: "lbl sm" }, "Add your height in Profile and a weigh-in to see BMI and BMR.") : null,
        h(MeasureSheet, { site: add, row: edit, onClose: () => { setAdd(null); setEdit(null); } }));
}
function MeasureSheet({ site, row, onClose }) {
    const app = useApp(), u = app.units;
    const [s, setS] = useState('');
    const [name, setName] = useState('');
    const [v, setV] = useState(null);
    const [d, setD] = useState('');
    const open = !!site || !!row;
    if (!open)
        return null;
    const cur = s || (row ? row.site : site);
    const isCustom = cur === 'custom' || cur.startsWith('custom:');
    const inf = siteInfo(cur);
    const shown = v ?? (row ? Number(show(row.site, row.value, u).replace(/,/g, '')) : null);
    const toStore = (x) => (inf.kind === 'len' ? C.fromLen(x, u) : inf.kind === 'kg' ? C.fromW(x, u) : x);
    const finalSite = cur === 'custom' ? 'custom:' + name.trim() : cur;
    const ok = shown != null && shown >= 0 && toStore(shown) <= 1000 && (cur !== 'custom' || name.trim());
    const close = () => { setS(''); setName(''); setV(null); setD(''); onClose(); };
    const comp = COMP.includes(cur);
    return h(Sheet, { open: open, onClose: close, title: row ? 'Edit ' + inf.l : comp ? 'Body composition reading' : 'Record measurement' },
        h("div", { className: "col gap12" },
            !row ? h(Chips, { items: (comp ? COMP : LEN).map((k) => [k, SITES[k].l]).concat([['custom', 'Custom']]), value: cur === 'custom' ? 'custom' : cur, onPick: (k) => { setS(k); setV(null); } }) : null,
            cur === 'custom' ? h("label", { className: "f" },
                "Name",
                h("input", { className: "inp", value: name, onChange: (e) => setName(e.target.value), placeholder: "e.g. Calf, Metabolic age" })) : null,
            h(NumField, { label: 'Value' + (unitOf(cur, u) ? ' (' + unitOf(cur, u) + ')' : ''), id: "measure-value", value: shown, onChange: setV, unit: unitOf(cur, u), min: 0 }),
            h("label", { className: "f" },
                "Date",
                h("input", { className: "inp", type: "date", value: d || (row ? row.date : C.today()), max: C.today(), onChange: (e) => setD(e.target.value) })),
            comp ? h("div", { className: "lbl sm" }, "From a smart scale or body scan. BMI and BMR are calculated for you.") : null,
            h("button", { className: "btn", disabled: !ok, onClick: async () => { await app.save('measures', { ...(row || {}), site: row ? row.site : finalSite, date: d || (row ? row.date : C.today()), value: Math.round(toStore(shown) * 100) / 100 }); app.toast('Saved'); close(); } }, "Save"),
            row ? h("button", { className: "btn2", style: { color: 'var(--red)' }, onClick: async () => { await app.remove('measures', row); app.toast('Deleted'); close(); } },
                h(Icon, { d: I.trash, size: 18 }),
                "Delete this reading") : null));
}
