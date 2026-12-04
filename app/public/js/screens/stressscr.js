import { h, useState } from '../react.js';
import { useApp, useRows } from '../store.js';
import { Icon, I, Ring, Bars, Sheet, Empty, useScrub, ChartTip } from '../ui.js';
import { ProgressTabs } from './body.js';
import { HealthCard } from './health.js';
import { STRESS_BANDS, stressBand } from '../stress.js';
import * as C from '../calc.js';
export const BLOCK_COL = { '0': ['#10B981', 'Rest'], '1': ['#38BDF8', 'Low'], '2': ['#F59E0B', 'Medium'], '3': ['#F43F5E', 'High'], a: ['#C7D2FE', 'Active'], z: ['#4338CA', 'Asleep'], '-': ['var(--soft)', 'No reading'] };
export function StressScreen() {
    const app = useApp(), rows = useRows('stress_daily', app.profileId);
    const [info, setInfo] = useState(false);
    const [pick, setPick] = useState('');
    if (!rows)
        return null;
    const by = (d) => C.pickDaily(rows, d, 'score');
    const dates = Array.from(new Set(rows.filter((r) => !r.deleted && r.score != null && r.score !== '').map((r) => r.date))).sort(), latest = dates[dates.length - 1];
    const d = pick && dates.includes(pick) ? pick : latest, idx = dates.indexOf(d), end = d && d > C.addDays(latest, -30) ? latest : d;
    const x = d ? by(d) : null;
    const avgIn = (from, to) => { const v = dates.filter((q) => q >= from && q <= to).map((q) => Number(by(q).score)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    return h("div", { className: "col gap12" },
        h(ProgressTabs, null),
        h(HealthCard, { what: "heart rate" }),
        !x ? h(Empty, { title: "No stress score yet", text: "It needs heart rate from your watch (Me \u2192 Watch & health \u2192 Sync now; allow heart rate when asked) and 7 days to learn your usual resting heart rate. iPhone Shortcut syncs don\u2019t include heart rate." }) : (() => {
            const b = stressBand(Number(x.score)), blocks = String(x.blocks || '');
            const a7 = avgIn(C.addDays(d, -6), d), p7 = avgIn(C.addDays(d, -13), C.addDays(d, -7));
            const days30 = C.dateRange(C.addDays(end, -29), end), n30 = days30.map((q) => { const r = by(q); return { v: r && r.score !== '' && r.score != null ? Number(r.score) : 0, l: String(Number(q.slice(8))), title: C.fmtDay(q) + ' ' + C.fmtDate(q) }; });
            const mins = [['Rest', x.rest_min, '0'], ['Low', x.low_min, '1'], ['Medium', x.med_min, '2'], ['High', x.high_min, '3']];
            const tot = mins.reduce((a, m) => a + Number(m[1]), 0) || 1;
            return h("div", { className: "col gap12" },
                h("div", { className: "card col gap12" },
                    h("div", { className: "row between" },
                        h("div", { className: "b" }, "Chichay Stress"),
                        h("button", { className: "chip s", onClick: () => setInfo(true) },
                            h(Icon, { d: I.info, size: 14 }),
                            "How it\u2019s scored")),
                    h("div", { className: "hnav" },
                        h("button", { "aria-label": "Earlier day", disabled: idx <= 0, onClick: () => setPick(dates[idx - 1]) },
                            h(Icon, { d: I.left, size: 18 })),
                        h("div", { className: "f1" },
                            h("div", { className: "sb" }, d === C.today() ? 'Today so far' : C.fmtDay(d)),
                            h("div", { className: "lbl xs" }, C.fmtDate(d))),
                        d !== latest ? h("button", { className: "hnow", onClick: () => setPick('') }, "Latest") : null,
                        h("button", { "aria-label": "Later day", disabled: idx >= dates.length - 1, onClick: () => setPick(dates[idx + 1]) },
                            h(Icon, { d: I.right, size: 18 }))),
                    h("div", { className: "row", style: { gap: 16 } },
                        h(Ring, { size: 118, r: 49, w: 12, pct: Number(x.score) / 100, color: b[2] },
                            h("div", { className: "num", style: { fontSize: 34, fontWeight: 800, lineHeight: 1 } }, x.score),
                            h("div", { className: "sb", style: { fontSize: 13, color: b[2] } }, b[1])),
                        h("div", { className: "col gap8 f1" },
                            h("div", null,
                                h("div", { className: "lbl sm" }, "Daytime"),
                                h("div", { className: "num b", style: { fontSize: 18 } },
                                    x.day_score ?? '—',
                                    " ",
                                    h("span", { className: "lbl sm" }, "\u00B7 75% of score"))),
                            h("div", null,
                                h("div", { className: "lbl sm" }, "Overnight"),
                                h("div", { className: "num b", style: { fontSize: 18 } },
                                    x.night_score ?? '—',
                                    " ",
                                    h("span", { className: "lbl sm" }, "\u00B7 25%"))),
                            h("div", null,
                                h("div", { className: "lbl sm" }, "7-day average"),
                                h("div", { className: "num b", style: { fontSize: 18 } },
                                    a7 != null ? Math.round(a7) : '—',
                                    " ",
                                    a7 != null && p7 != null ? h("span", { className: 'sstr ' + (a7 - p7 < 0 ? 'up' : a7 - p7 > 0 ? 'dn' : '') },
                                        a7 - p7 > 0 ? '▲ ' : a7 - p7 < 0 ? '▼ ' : '± ',
                                        Math.abs(Math.round(a7 - p7))) : null)))),
                    h("div", null,
                        h("div", { className: "row between" },
                            h("span", { className: "sb", style: { fontSize: 14 } }, "Through the day"),
                            h("span", { className: "lbl sm" }, "15-minute blocks")),
                        h(DayStrip, { blocks: blocks }),
                        h("div", { className: "row between lbl xs", style: { marginTop: 4 } },
                            h("span", null, "12 am"),
                            h("span", null, "6 am"),
                            h("span", null, "12 pm"),
                            h("span", null, "6 pm"),
                            h("span", null, "12 am")),
                        h("div", { className: "row wrap", style: { gap: '4px 10px', marginTop: 8 } }, ['0', '1', '2', '3', 'a', 'z'].map((k) => h("span", { key: k, className: "lbl xs row", style: { gap: 4 } },
                            h("i", { className: "lgd", style: { background: BLOCK_COL[k][0] } }),
                            BLOCK_COL[k][1])))),
                    h("div", null,
                        h("div", { className: "sb", style: { fontSize: 14, marginBottom: 6 } }, "Time in each level (still, awake)"),
                        h("div", { className: "ssmix" }, mins.map(([l, m, k]) => h("i", { key: l, style: { flex: Number(m), background: BLOCK_COL[k][0] } }))),
                        h("div", { className: "grid4", style: { marginTop: 8 } }, mins.map(([l, m, k]) => h("div", { key: l },
                            h("div", { className: "lbl xs row", style: { gap: 4 } },
                                h("i", { className: "lgd", style: { background: BLOCK_COL[k][0] } }),
                                l),
                            h("div", { className: "num sb", style: { fontSize: 14 } }, C.fmtHm(Number(m)).replace(/^0 h /, '').replace(/ 00 m$/, ' h')),
                            h("div", { className: "lbl xs" },
                                Math.round((Number(m) / tot) * 100),
                                "%"))))),
                    h("div", { className: "grid2" },
                        h("div", { className: "sshr" },
                            h(Icon, { d: I.heart, size: 16 }),
                            h("div", null,
                                h("div", { className: "lbl xs" }, "Resting heart rate"),
                                h("div", { className: "num sb" },
                                    x.rhr ?? '—',
                                    " bpm ",
                                    h("span", { className: "lbl xs" },
                                        "usual ",
                                        x.base_rhr ?? '—')))),
                        h("div", { className: "sshr" },
                            h(Icon, { d: I.moon, size: 16 }),
                            h("div", null,
                                h("div", { className: "lbl xs" }, "Heart rate asleep"),
                                h("div", { className: "num sb" },
                                    x.sleep_hr ?? '—',
                                    " bpm ",
                                    h("span", { className: "lbl xs" },
                                        "usual ",
                                        x.base_sleep_hr ?? '—')))))),
                h("div", { className: "card col gap8" },
                    h("div", { className: "row between" },
                        h("span", { className: "b" }, end === latest ? 'Last 30 days' : '30 days to ' + C.fmtDate(end)),
                        h("span", { className: "lbl sm" }, "tap a day \u00B7 dashed: Medium (51)")),
                    h(Bars, { data: n30, target: 51, color: "#0F766E", fmt: (v) => String(Math.round(v)), dimBelow: false, hi: days30.indexOf(d), onPick: (i) => dates.includes(days30[i]) && setPick(days30[i]) })));
        })(),
        h(StressInfo, { open: info, onClose: () => setInfo(false) }));
}
export function StressInfo({ open, onClose }) {
    return h(Sheet, { open: open, onClose: onClose, title: "How Chichay scores stress" },
        h("div", { className: "col gap12" },
            h("div", { className: "sm", style: { lineHeight: 1.5 } },
                "Apple doesn\u2019t make a stress score, and Garmin keeps its own score (and heart-rate variability) out of Health Connect. So Chichay builds one score from what ",
                h("b", null, "both"),
                " watches send: heart rate, resting heart rate, steps and sleep times. 0 is calm, 100 is very stressed."),
            h("div", { className: "card list" },
                h("div", { className: "li", style: { cursor: 'default', alignItems: 'flex-start' } },
                    h("span", { className: "ssp num" }, "75%"),
                    h("div", { className: "f1" },
                        h("div", { className: "sb" }, "Daytime"),
                        h("div", { className: "lbl sm", style: { lineHeight: 1.45 } },
                            "Your awake day is cut into 15-minute blocks. Blocks where you were walking or exercising are left out. For each still block: average heart rate minus your usual ",
                            h("b", null, "calm awake"),
                            " heart rate (how low you usually sit while relaxed and awake). +6 bpm = 25, +12 = 50, +18 = 75, +24 or more = 100. Exercise without steps (cycling, gym) and the few minutes of recovery after it count as activity, not stress. Needs at least 2 hours of still blocks."))),
                h("div", { className: "li", style: { cursor: 'default', alignItems: 'flex-start' } },
                    h("span", { className: "ssp num" }, "25%"),
                    h("div", { className: "f1" },
                        h("div", { className: "sb" }, "Overnight"),
                        h("div", { className: "lbl sm", style: { lineHeight: 1.45 } }, "Average heart rate while asleep vs. your usual. Same as usual = 0; 10 bpm or more above = 100. A raised sleeping heart rate often follows a stressful day, alcohol, a late meal or illness.")))),
            h("div", { className: "row wrap", style: { gap: 6 } }, STRESS_BANDS.slice().reverse().map(([min, l, c], i) => h("span", { key: l, className: "ssband", style: { background: c + '1F', color: c } },
                h("i", { style: { background: c } }),
                l,
                " ",
                ['0–25', '26–50', '51–75', '76–100'][i]))),
            h("div", { className: "lbl sm", style: { lineHeight: 1.5 } }, "\u201CUsual\u201D is the middle value of your previous 30 days, so each of you is compared with yourself. It needs 7 days before the first score. Since v0.11 the daytime part compares with your calm awake heart rate instead of resting heart rate (measured lying still), so ordinary sitting no longer reads as stress; recent days are re-scored on the next sync. Coffee, heat, standing for long or getting sick can also raise heart rate. General wellness information, not a medical assessment.")));
}
const BLOCK_TXT = { '0': 'heart rate close to your usual', '1': 'heart rate a little above your usual', '2': 'heart rate well above your usual', '3': 'heart rate far above your usual', a: 'walking or exercising (not scored)', z: 'asleep (counts in Overnight)', '-': 'no heart-rate reading' };
const hm = (min) => { const h = Math.floor(min / 60) % 24, m = String(min % 60).padStart(2, '0'); return (h % 12 || 12) + ':' + m + (h < 12 ? ' am' : ' pm'); };
export function DayStrip({ blocks }) {
    const { sel, handlers } = useScrub(blocks.length || 96);
    const c = sel != null ? blocks[sel] || '-' : null;
    return h("div", { style: { position: 'relative' } },
        h("div", { className: "sstrip scrub", role: "img", "aria-label": "Stress level through the day. Tap or hold a block for its time", ...handlers }, blocks.split('').map((k, i) => h("i", { key: i, style: { background: (BLOCK_COL[k] || BLOCK_COL['-'])[0], opacity: sel != null && sel !== i ? 0.45 : 1, transform: sel === i ? 'scaleY(1.25)' : 'none' } }))),
        c != null ? h(ChartTip, { x: ((sel + 0.5) / blocks.length) * 100, bottom: 46, title: hm(sel * 15) + ' – ' + hm(sel * 15 + 15) + ' · ' + (BLOCK_COL[c] || BLOCK_COL['-'])[1], sub: BLOCK_TXT[c] || '' }) : null);
}
