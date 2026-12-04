import { h, Fragment, useState, useEffect, useLayoutEffect, useRef } from '../react.js';
import { useApp, useRows, targetsOn, parseJSON, prefsOf } from '../store.js';
import { moodNow, pastMood, usualCurve, dayMood, dotClass } from '../mood.js';
import { Icon, I, Bars, Sheet, MEAL_IC, MEAL_COL, MEALS, CountUp } from '../ui.js';
import { artHtml } from '../art.js';
import * as C from '../calc.js';
import { scoreAll } from '../sleepscore.js';
import { stressBand } from '../stress.js';
import { planDay } from './plan.js';
import { NextUp, FiberNudge, WorthKnowing, NotSetUp, BadgeBanner, RecapAuto } from './today2.js';
const Art = ({ name, cls = '' }) => h("span", { className: 'artw ' + cls, "aria-hidden": "true", dangerouslySetInnerHTML: { __html: artHtml(name) } });
export function DateBar({ value = '', onPick = null, future = 0 } = {}) {
    const app = useApp(), t = C.today(), pid = app.profileId, cur = value || app.date, pick = onPick || app.setDate, last = C.addDays(t, future);
    const diary = useRows('diary', pid), targets = useRows('targets', pid);
    let end = C.addDays(cur, 3);
    if (end > last)
        end = last;
    const days = C.dateRange(C.addDays(end, -6), end);
    const state = (d) => {
        if (!diary || !targets)
            return '';
        const items = diary.filter((x) => x.date === d);
        if (!items.length)
            return '';
        return dotClass(dayMood(C.sumNut(items).kcal, targetsOn(targets, d).kcal));
    };
    const NAMES = { ok: 'on track', bit: 'a little over', over: 'over budget', lo: 'under budget' };
    return h("div", { className: "week", role: "group", "aria-label": "Pick a day" },
        days.map((d) => {
            const s = d > t ? '' : state(d), on = d === cur;
            return h("button", { key: d, className: 'wd' + (on ? ' on' : '') + (d > t ? ' fut' : ''), "aria-pressed": on, "aria-label": C.fmtDay(d) + ' ' + C.fmtDate(d) + (s ? ', ' + NAMES[s] : ''), onClick: () => pick(d) },
                h("span", null, C.fmtDay(d).slice(0, 2)),
                h("b", null, Number(d.slice(8))),
                h("em", { className: s }));
        }),
        h("label", { className: "wcal", "aria-label": "Pick a date from the calendar" },
            h(Icon, { d: I.cal, size: 18 }),
            h("input", { type: "date", value: cur, max: last, onChange: (e) => e.target.value && pick(e.target.value) })));
}
export const ARCS = [
    ['glow', 'Glow', ['#E9D5FF', '#F472B6', '#FDBA74'], ''], ['white', 'White', null, '#FFFFFF'], ['violet', 'Violet', null, '#6C5CE7'], ['coral', 'Coral', null, '#F26B3A'],
    ['lilac', 'Lilac', ['#C4B5FD', '#6C5CE7'], ''], ['sunset', 'Sunset', ['#FDBA74', '#F97316', '#EC4899'], ''], ['ocean', 'Ocean', ['#67E8F9', '#3B82F6', '#4F46E5'], ''], ['mint', 'Mint', ['#BEF264', '#34D399', '#0D9488'], ''],
    ['aurora', 'Aurora', ['#F472B6', '#A78BFA', '#38BDF8'], ''], ['berry', 'Berry', ['#FDA4AF', '#E11D48', '#7E22CE'], ''], ['peach', 'Peach', ['#FDE68A', '#FB923C', '#F43F5E'], ''], ['lagoon', 'Lagoon', ['#A7F3D0', '#22D3EE', '#0EA5E9'], ''],
    ['ube', 'Ube', ['#E9D5FF', '#A855F7', '#6B21A8'], ''], ['calamansi', 'Calamansi', ['#ECFCCB', '#A3E635', '#F59E0B'], ''], ['tropical', 'Tropical', ['#FDE047', '#34D399', '#0EA5E9'], ''], ['honey', 'Honey', ['#FEF3C7', '#FBBF24', '#D97706'], ''],
    ['cherry', 'Cherry', ['#FECDD3', '#F43F5E', '#9F1239'], ''], ['ember', 'Ember', ['#FDE68A', '#F97316', '#DC2626'], ''], ['twilight', 'Twilight', ['#F9A8D4', '#8B5CF6', '#1E3A8A'], ''], ['candy', 'Candy', ['#F9A8D4', '#C084FC', '#67E8F9'], ''],
    ['gold', 'Gold', ['#FFF7AD', '#FACC15', '#CA8A04'], ''], ['ice', 'Ice', ['#FFFFFF', '#BAE6FD', '#7DD3FC'], ''], ['emerald', 'Emerald', ['#D1FAE5', '#10B981', '#047857'], ''], ['rainbow', 'Rainbow', ['#F87171', '#FBBF24', '#34D399', '#60A5FA', '#A78BFA'], ''],
    ['flamingo', 'Flamingo', ['#FCE7F3', '#F472B6', '#DB2777'], ''], ['sky', 'Sky', ['#E0F2FE', '#38BDF8', '#2563EB'], ''], ['sand', 'Sand', ['#FEF3C7', '#E7C9A9', '#A47148'], ''], ['nebula', 'Nebula', ['#C4B5FD', '#7C3AED', '#F472B6'], ''],
    ['steel', 'Steel', ['#F1F5F9', '#94A3B8', '#475569'], ''], ['navyarc', 'Navy', ['#93C5FD', '#2563EB', '#1E3A8A'], ''], ['carbonarc', 'Carbon', ['#D4D4D8', '#71717A', '#27272A'], ''], ['volt', 'Volt', ['#ECFCCB', '#A3E635', '#4D7C0F'], ''],
    ['copper', 'Copper', ['#FED7AA', '#EA580C', '#9A3412'], ''], ['cobalt', 'Cobalt', ['#BAE6FD', '#0EA5E9', '#1D4ED8'], ''], ['crimson', 'Crimson', ['#FCA5A5', '#DC2626', '#7F1D1D'], ''], ['bronze', 'Bronze', ['#FDE68A', '#D97706', '#78350F'], ''],
    ['deepsea', 'Deep sea', ['#99F6E4', '#14B8A6', '#0E7490'], ''], ['electric', 'Electric', ['#67E8F9', '#3B82F6', '#7C3AED'], ''],
];
export const ARC_BOLD = ['steel', 'navyarc', 'carbonarc', 'volt', 'copper', 'cobalt', 'crimson', 'bronze', 'deepsea', 'electric'];
export const CARD_STYLES = [['accent', 'Match app colour'], ['midnight', 'Midnight'], ['peach', 'Peach']];
let arcSeq = 0;
export function SmileArc({ pct, w = 320, h: ah = 34, sw = 16, arcKey = 'glow', track = 'rgba(255,255,255,.25)', plan = null }) {
    const [id] = useState(() => 'arc' + (++arcSeq));
    const r = (w * w / 4 + ah * ah) / (2 * ah) - sw / 2, cx = w / 2, cy = ah + sw / 2 - r;
    const a = Math.asin((w / 2 - sw / 2) / r), x1 = cx - r * Math.sin(a), y1 = cy + r * Math.cos(a), x2 = cx + r * Math.sin(a);
    const d = `M ${x1} ${y1} A ${r} ${r} 0 0 0 ${x2} ${y1}`, p = Math.max(0, Math.min(100, pct));
    const def = ARCS.find((x) => x[0] === arcKey) || ARCS[0];
    const over = pct > 100;
    return h("svg", { width: "100%", viewBox: `0 0 ${w} ${ah + sw}`, style: { display: 'block', overflow: 'visible' }, "aria-hidden": "true" },
        def[2] ? h("defs", null,
            h("linearGradient", { id: id, gradientUnits: "userSpaceOnUse", x1: x1, y1: "0", x2: x1 + (x2 - x1) * Math.max(p, 8) / 100, y2: "0" }, def[2].map((c, i, all) => h("stop", { key: i, offset: i / (all.length - 1), stopColor: c })))) : null,
        h("path", { d: d, fill: "none", stroke: track, strokeWidth: sw, strokeLinecap: "round", pathLength: 100 }),
        plan != null ? h("path", { d: d, fill: "none", stroke: "#fff", strokeOpacity: 0.42, strokeWidth: sw, strokeLinecap: "round", pathLength: 100, strokeDasharray: Math.max(0, Math.min(100, plan)) + ' 1000' }) : null,
        h("path", { d: d, fill: "none", stroke: def[2] ? 'url(#' + id + ')' : def[3], strokeWidth: sw, strokeLinecap: "round", pathLength: 100, strokeDasharray: p + ' 1000', className: "arcfill" }),
        plan != null ? (() => { const t = Math.max(0, Math.min(100, plan)) / 100, ph = a - 2 * a * t, mx = cx - r * Math.sin(ph), my = cy + r * Math.cos(ph); return h("g", null,
            h("circle", { cx: mx, cy: my, r: sw / 2 + 3, fill: "#fff" }),
            h("circle", { cx: mx, cy: my, r: sw / 2 - 2.5, fill: "none", stroke: "#4F46E5", strokeWidth: 2.5 })); })() : null,
        over ? h("path", { d: d, fill: "none", stroke: "#F43F5E", strokeWidth: sw, strokeLinecap: "round", pathLength: 100, strokeDasharray: '0 94 6 100' }) : null);
}
export function MoodArc({ pct, mood, arcKey = 'glow', track = 'rgba(255,255,255,.25)', plan = null }) {
    const [id] = useState(() => 'marc' + (++arcSeq));
    const w = 320, sw = 16, x1 = sw / 2 + 2, x2 = w - sw / 2 - 2, cx = w / 2, hw = (x2 - x1) / 2, k = mood.k, ends = k >= 0 ? 12 : 12 - k, mid = ends + k, N = 120;
    const pts = [];
    for (let i = 0; i <= N; i++) {
        const t = i / N, x = x1 + (x2 - x1) * t, u = (x - cx) / hw;
        pts.push([x, ends + (mid - ends) * (1 - u * u) + mood.amp * Math.sin(Math.PI * 2 * mood.waves * t) * Math.sin(Math.PI * t)]);
    }
    const d = 'M ' + pts.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L '), H = Math.ceil(Math.max(...pts.map((q) => q[1])) + sw / 2 + 4);
    const p = Math.max(0, Math.min(100, pct)), over = Math.max(0, pct - 100), def = ARCS.find((x) => x[0] === arcKey) || ARCS[0];
    const at = (q) => pts[Math.round((Math.max(0, Math.min(100, q)) / 100) * N)];
    const ey = -28, eye = (x) => {
        const fl = x > cx ? -1 : 1;
        switch (mood.eyes) {
            case 'closed': return h("path", { key: x, d: `M ${x - 8} ${ey} L ${x + 8} ${ey}`, stroke: "currentColor", strokeWidth: 4.5, strokeLinecap: "round" });
            case 'happy': return h("path", { key: x, d: `M ${x - 9} ${ey + 4} Q ${x} ${ey - 10} ${x + 9} ${ey + 4}`, stroke: "currentColor", strokeWidth: 5, fill: "none", strokeLinecap: "round" });
            case 'dizzy': return h("path", { key: x, d: `M ${x - 7} ${ey - 7} L ${x + 7} ${ey + 7} M ${x + 7} ${ey - 7} L ${x - 7} ${ey + 7}`, stroke: "currentColor", strokeWidth: 4.5, strokeLinecap: "round" });
            case 'sad': return h("g", { key: x },
                h("ellipse", { cx: x, cy: ey + 3, rx: 7, ry: 9, fill: "currentColor" }),
                h("path", { d: `M ${x - 10 * fl} ${ey - 14} L ${x + 8 * fl} ${ey - 9}`, stroke: "currentColor", strokeWidth: 3.5, strokeLinecap: "round" }));
            default: return h("ellipse", { key: x, cx: x, cy: ey, rx: 7, ry: 9, fill: "currentColor" });
        }
    };
    return h("svg", { className: "moodarc", width: "100%", viewBox: `0 0 ${w} ${H}`, style: { display: 'block', overflow: 'visible' }, "aria-hidden": "true" },
        def[2] ? h("defs", null,
            h("linearGradient", { id: id, gradientUnits: "userSpaceOnUse", x1: x1, y1: "0", x2: x1 + (x2 - x1) * Math.max(p, 8) / 100, y2: "0" }, def[2].map((c, i, all) => h("stop", { key: i, offset: i / (all.length - 1), stopColor: c }))),
            h("linearGradient", { id: id + 'o', gradientUnits: "userSpaceOnUse", x1: x1, y1: "0", x2: x2, y2: "0" },
                h("stop", { offset: "0", stopColor: "#FDA4AF" }),
                h("stop", { offset: "1", stopColor: "#F43F5E" })))
            : h("defs", null,
                h("linearGradient", { id: id + 'o', gradientUnits: "userSpaceOnUse", x1: x1, y1: "0", x2: x2, y2: "0" },
                    h("stop", { offset: "0", stopColor: "#FDA4AF" }),
                    h("stop", { offset: "1", stopColor: "#F43F5E" }))),
        h("path", { d: d, fill: "none", stroke: track, strokeWidth: sw, strokeLinecap: "round", strokeLinejoin: "round", pathLength: 100 }),
        plan != null ? h("path", { d: d, fill: "none", stroke: "#fff", strokeOpacity: 0.42, strokeWidth: sw, strokeLinecap: "round", strokeLinejoin: "round", pathLength: 100, strokeDasharray: Math.max(0, Math.min(100, plan)) + ' 1000' }) : null,
        p > 0 ? h("path", { d: d, fill: "none", stroke: def[2] ? 'url(#' + id + ')' : def[3], strokeWidth: sw, strokeLinecap: "round", strokeLinejoin: "round", pathLength: 100, strokeDasharray: p + ' 1000', className: "arcfill" }) : null,
        over ? h("path", { d: d, fill: "none", stroke: 'url(#' + id + 'o)', strokeWidth: sw - 4, strokeLinecap: "round", strokeLinejoin: "round", pathLength: 100, strokeDasharray: Math.min(over, 100) + ' 1000' }) : null,
        plan != null ? (() => { const q = at(plan); return h("g", null,
            h("circle", { cx: q[0], cy: q[1], r: sw / 2 + 3, fill: "#fff" }),
            h("circle", { cx: q[0], cy: q[1], r: sw / 2 - 2.5, fill: "none", stroke: "#4F46E5", strokeWidth: 2.5 })); })() : null,
        h("g", { className: "eyes" },
            eye(62),
            eye(258)),
        mood.eyes === 'oops' ? h("path", { d: "M 278 -40 q 5 9 0 13 q -5 -4 0 -13z", fill: "#7DD3FC" }) : null,
        mood.eyes === 'closed' ? h("g", { fill: "currentColor", fontFamily: "Inter", fontWeight: "800", opacity: ".8" },
            h("text", { x: "272", y: "-38", fontSize: "13" }, "z"),
            h("text", { x: "284", y: "-48", fontSize: "9" }, "z")) : null,
        mood.sparkle ? h("g", { fill: "#FFF7AD", className: "spark" },
            h("path", { d: "M 300 -18 l 3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" }),
            h("path", { d: "M 276 -40 l 2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z" }),
            h("circle", { cx: "318", cy: "-34", r: "2.5" })) : null);
}
export function StreakArt({ state, size = 30 }) {
    const id = 'sk' + state;
    const flame = (sc, c1, c2, c3) => h("g", { transform: `translate(15 30) scale(${sc}) translate(-15 -30)` },
        h("path", { d: "M15 2 C19 9 26 13 26 21 C26 28 21 32 15 32 C9 32 4 28 4 21 C4 15 8 12 10 7 C11 11 13 12 14 12 C14 8 14 5 15 2z", fill: `url(#${id}a)` }),
        h("path", { d: "M15 15 C17 19 21 21 21 25 C21 29 18 31 15 31 C12 31 9 29 9 25 C9 22 12 20 13 17 C14 19 15 19 15 15z", fill: `url(#${id}b)` }),
        h("ellipse", { cx: "11", cy: "17", rx: "2", ry: "4", fill: "#fff", opacity: ".55", transform: "rotate(-20 11 17)" }),
        h("defs", null,
            h("linearGradient", { id: id + 'a', x1: "0", y1: "0", x2: "0", y2: "1" },
                h("stop", { offset: "0", stopColor: c1 }),
                h("stop", { offset: "1", stopColor: c2 })),
            h("linearGradient", { id: id + 'b', x1: "0", y1: "0", x2: "0", y2: "1" },
                h("stop", { offset: "0", stopColor: "#FFFBEB" }),
                h("stop", { offset: "1", stopColor: c3 }))));
    return h("svg", { width: size, height: size * 34 / 30, viewBox: "0 0 30 34", "aria-hidden": "true" },
        state === 'fire' ? h(Fragment, null,
            flame(1, '#FDE047', '#EA580C', '#FACC15'),
            h("path", { d: "M3 6 l1.2 2.4 2.4 1.2-2.4 1.2L3 13l-1.2-2.2L-.6 9.6l2.4-1.2z", fill: "#FFF7AD", transform: "translate(1 0) scale(.7)" }),
            h("circle", { cx: "27", cy: "9", r: "1.6", fill: "#FFF7AD" })) : null,
        state === 'going' ? flame(0.78, '#FDBA74', '#F97316', '#FDE68A') : null,
        state === 'saved' ? h(Fragment, null,
            flame(0.86, '#FDBA74', '#EA580C', '#FDE68A'),
            h("path", { d: "M22 18 l6 2.2 v4.4 c0 3.4-2.6 5.6-6 6.6-3.4-1-6-3.2-6-6.6v-4.4z", fill: "#38BDF8", stroke: "#fff", strokeWidth: "1.6" }),
            h("path", { d: "M19.4 24.6 l1.8 1.8 3.4-3.6", stroke: "#fff", strokeWidth: "1.6", fill: "none", strokeLinecap: "round" })) : null,
        state === 'out' ? h(Fragment, null,
            h("path", { d: "M15 12 C18 16 23 18 23 23 C23 28 19 31 15 31 C11 31 7 28 7 23 C7 19 11 17 12 14 C13 16 14 16 15 12z", fill: "#94A3B8", opacity: ".85" }),
            h("text", { x: "22", y: "10", fontSize: "8", fontWeight: "800", fill: "#CBD5E1", fontFamily: "Inter,sans-serif" }, "z"),
            h("text", { x: "26", y: "5", fontSize: "6", fontWeight: "800", fill: "#CBD5E1", fontFamily: "Inter,sans-serif" }, "z")) : null);
}
export const STREAK_TXT = { fire: 'On fire', going: 'Keep going', saved: 'Kept with a skip', out: 'Start a streak' };
export function CalorieCard({ tot, tg, burned = null, onClick, compact = false, plan = null, streak = null, diary = null, date = '', preview = null }) {
    const app = useApp(), u = app.units, p = app.profile;
    const left = tg.kcal - tot.kcal, used = tg.kcal > 0 ? tot.kcal / tg.kcal : 0;
    const moodOn = prefsOf(p).mood !== false, [, tick] = useState(0), day = date || C.today(), isToday = day === C.today();
    useEffect(() => { if (!moodOn || !isToday || preview)
        return; const t = setInterval(() => tick((x) => x + 1), 60000); return () => clearInterval(t); }, [moodOn, isToday, !!preview]);
    const fmtK = (k) => C.fmtE(k, u) + ' ' + u.en, now = new Date();
    const mood = !moodOn ? null : preview || (isToday ? moodNow(tot.kcal, tg.kcal, now.getHours() + now.getMinutes() / 60, usualCurve(diary || [], day).pts, fmtK) : pastMood(tot.kcal, tg.kcal, fmtK));
    const status = mood ? mood.tag : tg.isDefault ? 'Default targets' : used > 1 ? 'Over budget' : used >= 0.9 ? 'Near budget' : 'On track';
    const style = p.cal_card || 'accent', light = style === 'peach';
    const hasPlan = !!(plan && plan.items.length);
    const [sk, setSk] = useState(false);
    return h(Fragment, null,
        h("button", { className: 'calcard cs-' + style + (compact ? ' compact' : '') + (streak ? ' hasstk' : ''), onClick: onClick, "aria-label": 'Calories: ' + C.fmtE(Math.abs(left), u) + ' ' + u.en + (left >= 0 ? ' left' : ' over') + '. ' + status + (mood && mood.tip ? '. ' + mood.tip : '') + '. Open diary' },
            h(Art, { name: "sinigang", cls: "calart" }),
            h("span", { className: "glare" }),
            streak ? h("span", { className: 'cstreak st-' + streak.state, role: "button", tabIndex: 0, "aria-label": 'Logging streak: ' + streak.days + ' days. ' + STREAK_TXT[streak.state], onClick: (e) => { e.stopPropagation(); setSk(true); } },
                h(StreakArt, { state: streak.state, size: 18 }),
                h("b", { className: "num" }, streak.days),
                streak.days === 1 ? 'day' : 'days') : null,
            h("div", { className: "calt" },
                h("div", { className: "ct" }, "Calories"),
                h("div", { className: "cs" },
                    C.fmtE(tot.kcal, u),
                    " of ",
                    C.fmtE(tg.kcal, u),
                    " ",
                    u.en,
                    " eaten",
                    tot.partial.kcal ? ' · some items missing energy' : '')),
            h("div", { className: "calhead" },
                h("div", { className: "cs" }, left >= 0 ? 'Remaining' : 'Over budget by'),
                h("div", { className: "big num" },
                    h(CountUp, { value: Math.abs(left), format: (v) => C.fmtE(v, u) }),
                    " ",
                    h("span", null, u.en)),
                mood ? h("div", { className: 'gtag' + (mood.tone ? ' ' + mood.tone : '') }, status) : h("div", { className: 'gtag' + (used > 1 ? ' bad' : '') },
                    h(Icon, { d: used > 1 ? I.alert : I.check, size: 13 }),
                    status)),
            h("div", { className: 'arcw' + (mood ? ' moodw m-' + mood.key : '') },
                mood ? h(MoodArc, { pct: used * 100, mood: mood, plan: hasPlan ? (plan.planned / tg.kcal) * 100 : null, arcKey: p.cal_arc || 'glow', track: light ? '#FFFFFF' : 'rgba(255,255,255,.25)' }) : h(SmileArc, { pct: used * 100, plan: hasPlan ? (plan.planned / tg.kcal) * 100 : null, arcKey: p.cal_arc || 'glow', track: light ? '#FFFFFF' : 'rgba(255,255,255,.25)' }),
                h("div", { className: "arcends" },
                    h("span", null, "0"),
                    h("span", { className: "num" }, C.fmtE(tg.kcal, u)))),
            mood && mood.tip && !compact ? h("div", { className: "moodtip" }, mood.tip) : null,
            hasPlan ? h("div", { className: "calplan", onClick: (e) => { e.stopPropagation(); app.nav('plan'); } },
                h("span", { className: "cpdot" }),
                h("b", null,
                    "Plan ",
                    C.fmtE(plan.planned, u)),
                h("span", null,
                    plan.done,
                    " of ",
                    plan.items.length,
                    " eaten"),
                plan.extra ? h("span", { className: "cpx" },
                    "+",
                    C.fmtE(plan.extra, u),
                    " extra") : null,
                h(Icon, { d: I.right, size: 14 })) : null,
            h("div", { className: 'cstats' + (hasPlan ? ' c4' : '') },
                h("div", null,
                    h("b", { className: "num" }, C.fmtE(tg.kcal, u)),
                    h("span", null, "budget")),
                hasPlan ? h("div", null,
                    h("b", { className: "num" }, C.fmtE(plan.planned, u)),
                    h("span", null, "planned")) : null,
                h("div", null,
                    h("b", { className: "num" }, burned != null ? '+' + C.fmtE(burned, u) : '—'),
                    h("span", null, "active")),
                h("div", null,
                    h("b", { className: "num" }, tot.kcal ? '−' + C.fmtE(tot.kcal, u) : '0'),
                    h("span", null, "eaten")))),
        streak ? h(StreakSheet, { open: sk, onClose: () => setSk(false), streak: streak }) : null);
}
function StreakSheet({ open, onClose, streak }) {
    const app = useApp(), diary = useRows('diary', app.profileId) || [], has = new Set(diary.filter((x) => !x.deleted).map((x) => x.date));
    const days = C.dateRange(C.addDays(C.today(), -13), C.today());
    const msg = { fire: 'A week or more without a gap. Nice!', going: 'Log something every day to reach 7 and catch fire.', saved: 'You missed a day, but the streak was kept: one skip is allowed for every 7 days logged.', out: 'Log any food today to start a new streak.' };
    return h(Sheet, { open: open, onClose: onClose, title: "Logging streak" },
        h("div", { className: "col gap12", style: { alignItems: 'center', textAlign: 'center' } },
            h(StreakArt, { state: streak.state, size: 64 }),
            h("div", null,
                h("span", { className: "num", style: { fontSize: 34, fontWeight: 800 } }, streak.days),
                " ",
                h("span", { className: "lbl" },
                    streak.days === 1 ? 'day' : 'days',
                    " \u00B7 ",
                    STREAK_TXT[streak.state])),
            h("div", { className: "sm", style: { maxWidth: 300 } },
                msg[streak.state],
                !streak.today && streak.days ? ' Today isn’t logged yet.' : ''),
            h("div", { className: "skrow" }, days.map((d) => { const k = has.has(d) ? 'ok' : streak.skips.includes(d) ? 'skip' : d === C.today() ? 'tdy' : 'miss'; return h("div", { key: d, className: "skd" },
                h("i", { className: 'sk-' + k }, k === 'ok' ? '✓' : k === 'skip' ? '⛨' : ''),
                h("span", null, C.fmtDay(d).slice(0, 1))); })),
            h("div", { className: "row wrap lbl xs", style: { gap: 10, justifyContent: 'center' } },
                h("span", null,
                    h("i", { className: "skl sk-ok" }),
                    "logged"),
                h("span", null,
                    h("i", { className: "skl sk-skip" }),
                    "skip (forgiven)"),
                h("span", null,
                    h("i", { className: "skl sk-miss" }),
                    "missed"))));
}
export const Hero = CalorieCard;
export function MacroTiles({ tot, tg, onClick }) {
    const M = [['Protein', 'p', 'var(--pro)', 'drumstick'], ['Carbs', 'c', 'var(--carb)', 'wheat'], ['Fat', 'f', 'var(--fat)', 'oil'], ['Fiber', 'fib', 'var(--fib)', 'leaf']];
    return h("div", { className: "macros" }, M.map(([l, k, col, art]) => {
        const v = tot[k] || 0, t = tg[k] || 1, left = t - v;
        return h("button", { key: k, className: "mc", style: { '--c': col }, onClick: onClick, "aria-label": l + ' ' + C.fmt0(v) + ' of ' + C.fmt0(t) + ' grams' + (tot.partial[k] ? ', partial' : '') },
            h("div", { className: "mfill", style: { height: Math.min(100, (v / t) * 100) + '%' } }),
            h(Art, { name: art, cls: "mart" }),
            h("div", { className: "mtop" }, l),
            h("div", { className: "mval num" },
                C.fmt0(v),
                h("span", null,
                    "/",
                    C.fmt0(t),
                    "g")),
            h("div", { className: "mleft", style: tot.partial[k] ? { color: 'var(--amber)' } : undefined }, tot.partial[k] ? 'partial' : left > 0 ? C.fmt0(left) + 'g left' : left < -0.5 ? C.fmt0(-left) + 'g over' : 'done'));
    }));
}
export const TILES = [
    { k: 'steps', title: 'Steps', cat: 'Activity', bg: 'linear-gradient(160deg,#6E9BF5,#4C7CE8)', art: 'steps', src: 'Watch · Shortcut', nav: 'activity' },
    { k: 'sleep', title: 'Sleep', cat: 'Sleep', bg: 'linear-gradient(160deg,#4338CA,#2E2A86)', art: 'moon', src: 'Watch · Shortcut', nav: 'sleep' },
    { k: 'water', title: 'Water', cat: 'Nutrition', bg: 'linear-gradient(160deg,#2CC4D8,#0EA5B7)', art: 'water', src: 'Logged here', nav: 'water' },
    { k: 'weight', title: 'Weight', cat: 'Body', bg: 'linear-gradient(160deg,#3CCB94,#1FA97A)', art: 'weight', src: 'Weigh-ins', nav: 'weight' },
    { k: 'week', title: 'Calories, last 7 days', cat: 'Nutrition', bg: 'linear-gradient(120deg,#F9A25B,#F26B3A)', art: 'flame', src: 'From your diary', nav: 'analytics' },
    { k: 'waist', title: 'Waist', cat: 'Body', bg: 'linear-gradient(160deg,#F48FB1,#E0679A)', art: 'tape', src: 'Measurements', nav: 'body' },
    { k: 'body_fat', title: 'Body fat', cat: 'Body', bg: 'linear-gradient(160deg,#A78BFA,#7C5CF0)', art: 'pie', src: 'Smart scale', nav: 'body' },
    { k: 'body_water', title: 'Body water', cat: 'Body', bg: 'linear-gradient(160deg,#38BDF8,#0284C7)', art: 'glass', src: 'Smart scale', nav: 'body' },
    { k: 'muscle', title: 'Muscle mass', cat: 'Body', bg: 'linear-gradient(160deg,#FB7185,#E11D48)', art: 'dumbbell', src: 'Smart scale', nav: 'body' },
    { k: 'visceral', title: 'Visceral fat', cat: 'Body', bg: 'linear-gradient(160deg,#F472B6,#BE185D)', art: 'dial', src: 'Smart scale', nav: 'body' },
    { k: 'stress', title: 'Stress', cat: 'Sleep', bg: 'linear-gradient(160deg,#2DD4BF,#0F766E)', art: 'stones', src: 'Watch heart rate', nav: 'stress' },
    { k: 'exercise', title: 'Exercise minutes', cat: 'Activity', bg: 'linear-gradient(160deg,#A3E635,#4D7C0F)', art: 'stopwatch', src: 'Watch · Shortcut', nav: 'activity' },
    { k: 'active', title: 'Active energy', cat: 'Activity', bg: 'linear-gradient(160deg,#FDBA74,#EA580C)', art: 'bolt', src: 'Watch · Shortcut', nav: 'activity' },
    { k: 'distance', title: 'Distance', cat: 'Activity', bg: 'linear-gradient(160deg,#5EEAD4,#0D9488)', art: 'pin', src: 'Watch · Shortcut', nav: 'activity' },
    { k: 'bmi', title: 'BMI', cat: 'Body', bg: 'linear-gradient(160deg,#C084FC,#7E22CE)', art: 'person', src: 'From weight & height', nav: 'weight' },
    { k: 'streak', title: 'Logging streak', cat: 'Nutrition', bg: 'linear-gradient(160deg,#FACC15,#CA8A04)', art: 'calcheck', src: 'From your diary', nav: 'diary' },
];
const tdef = (k) => TILES.find((t) => t.k === k);
export const DEFAULT_LAYOUT = [{ k: 'cal', s: 'w' }, { k: 'macros', s: 'w' }, { k: 'steps', s: 's' }, { k: 'sleep', s: 's' }, { k: 'water', s: 's' }, { k: 'weight', s: 's' }, { k: 'week', s: 'w' }, { k: 'waist', s: 's' }, { k: 'body_fat', s: 's' }];
export function readLayout(dashRaw) {
    const dash = parseJSON(dashRaw, {});
    const ok = (k) => k === 'cal' || k === 'macros' || TILES.some((t) => t.k === k);
    if (dash && dash.v === 2 && Array.isArray(dash.items)) {
        const items = dash.items.filter((x) => x && ok(x.k) && ['s', 'w', 'l'].includes(x.s));
        const seen = {};
        const out = items.filter((x) => (seen[x.k] ? false : (seen[x.k] = 1)));
        ['macros', 'cal'].forEach((k) => { if (!seen[k])
            out.unshift({ k, s: 'w' }); });
        return out;
    }
    if (dash && Array.isArray(dash.order)) {
        const hidden = dash.hidden || { waist: true };
        const out = [{ k: 'cal', s: 'w' }, { k: 'macros', s: 'w' }];
        dash.order.forEach((k) => { if (!hidden[k] && TILES.some((t) => t.k === k))
            out.push({ k, s: k === 'week' ? 'w' : 's' }); });
        if (!out.some((x) => x.k === 'body_fat'))
            out.push({ k: 'body_fat', s: 's' });
        return out;
    }
    return DEFAULT_LAYOUT.map((x) => ({ ...x }));
}
function Spark({ pts, color = '#fff' }) {
    if (pts.length < 2)
        return null;
    const min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1, W = 140, H = 26;
    const xy = pts.map((v, i) => [(i / (pts.length - 1)) * W, 3 + (1 - (v - min) / span) * (H - 6)]);
    return h("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", style: { width: '100%', height: 26, marginTop: 6, display: 'block' }, "aria-hidden": "true" },
        h("path", { d: 'M' + xy.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L'), fill: "none", stroke: color, strokeWidth: "2.4", strokeLinecap: "round", strokeLinejoin: "round", vectorEffect: "non-scaling-stroke" }));
}
function useTileData() {
    const app = useApp(), u = app.units, pid = app.profileId, p = app.profile;
    const diary = useRows('diary', pid), targets = useRows('targets', pid), water = useRows('water', pid), weights = useRows('weights', pid), measures = useRows('measures', pid), steps = useRows('activity_daily', pid), sleep = useRows('sleep_daily', pid), stress = useRows('stress_daily', pid);
    if (!diary || !targets)
        return null;
    const tg = targetsOn(targets, app.date);
    const d7 = C.dateRange(C.addDays(app.date, -6), app.date);
    const actOn = (d) => (steps || []).filter((s) => s.date === d).sort((a, b) => String(b.synced_at).localeCompare(String(a.synced_at)))[0];
    const num = (v) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
    const act7 = (f) => d7.map((d) => C.dailyValue(steps, d, f));
    const sl = C.pickDaily(sleep, app.date, 'asleep_min');
    const sl7 = d7.map((d) => C.dailyValue(sleep, d, 'asleep_min'));
    const wts = (weights || []).slice().sort((a, b) => a.date.localeCompare(b.date)).filter((w) => w.date <= app.date);
    const lastW = wts[wts.length - 1];
    const weekAgo = wts.filter((w) => w.date <= C.addDays(lastW ? lastW.date : app.date, -7)).pop();
    const site = (s) => (measures || []).filter((m) => m.site === s && m.date <= app.date).sort((a, b) => a.date.localeCompare(b.date));
    const waterOn = (d) => (water || []).filter((w) => w.date === d).reduce((a, w) => a + Number(w.ml), 0);
    const kcal7 = d7.map((d) => { const items = diary.filter((x) => x.date === d); return items.length ? C.sumNut(items).kcal : null; });
    const scores = scoreAll(sleep || [], (d) => targetsOn(targets, d).sleep_min), sc = scores[app.date] || null, sc7 = d7.map((d) => (scores[d] ? scores[d].score : null));
    const stOn = (d) => C.pickDaily(stress, d, 'score'), st = stOn(app.date), st7 = d7.map((d) => { const x = stOn(d); return x && x.score !== '' && x.score != null ? Number(x.score) : null; });
    const dset = new Set(diary.filter((x) => !x.deleted).map((x) => x.date)), stk = C.logStreak((d) => dset.has(d), app.date), streak = stk.days;
    return { steps, app, u, p, tg, diary, d7, actOn, act7, sl, sl7, sc, sc7, st, st7, wts, lastW, weekAgo, site, waterOn, kcal7, streak, stk, num, sleepRows: sleep, stressRows: stress };
}
const hhmm = (iso) => { const t = Date.parse(String(iso)); return isNaN(t) ? '' : new Date(t).toTimeString().slice(0, 5); };
const avgOf = (xs) => { const v = xs.filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
function tileBody(k, D, size) {
    const { app, u, tg, d7, act7, sl, sl7, sc, sc7, st, st7, wts, lastW, weekAgo, site, waterOn, kcal7, streak } = D;
    const dayL = d7.map((d) => ({ l: C.fmtDay(d).slice(0, 2), title: C.fmtDay(d) + ' ' + C.fmtDate(d) }));
    const bars = (vals, target = 0, fmt = (v) => C.fmt0(v), unit = '') => h("div", { className: "tchart", onClick: (e) => e.stopPropagation() },
        h(Bars, { data: vals.map((v, i) => ({ v: v || 0, ...dayL[i] })), target: target, height: size === 'l' ? 110 : 56, color: "rgba(255,255,255,.85)", tipColor: "#fff", dimBelow: false, fmt: fmt, unit: unit }));
    const details = (vals, f) => { const v = vals.filter((x) => x != null); return size === 'l' && v.length ? h("div", { className: "tdet" },
        h("div", null,
            h("b", null, f(v.reduce((a, b) => a + b, 0) / v.length)),
            h("span", null, "7-day avg")),
        h("div", null,
            h("b", null, f(Math.min(...v))),
            h("span", null, "lowest")),
        h("div", null,
            h("b", null, f(Math.max(...v))),
            h("span", null, "highest"))) : null; };
    const val = (v, unit = '') => v == null ? h("div", { className: "tv dim" }, "\u2014") : h("div", { className: "tv num" },
        v,
        unit ? h("span", null, unit) : null);
    const wide = size !== 's';
    const measureTile = (s, f, unit, lowGood = true) => {
        const list = site(s), last = list[list.length - 1], first = list[0];
        const series = d7.map((d) => { const x = list.filter((m) => m.date <= d).pop(); return x ? Number(x.value) : null; });
        return h("div", { className: "tin" },
            val(last ? f(Number(last.value)) : null, unit),
            wide && list.length > 1 ? h(Spark, { pts: list.slice(-10).map((m) => Number(m.value)) }) : null,
            details(series, (v) => f(v) + (unit === '%' ? '%' : '')),
            h("div", { className: "tsub" }, last ? (list.length > 1 ? ((Number(last.value) - Number(first.value) > 0 ? '+' : '−') + f(Math.abs(Number(last.value) - Number(first.value))) + ' ' + unit + ' since ' + C.fmtDate(first.date)) : 'Logged ' + C.fmtDate(last.date)) : 'Tap to add a measurement'));
    };
    switch (k) {
        case 'steps': {
            const v = act7('steps'), today = v[6], a = avgOf(v);
            return h("div", { className: "tin" },
                val(today != null ? C.fmt0(today) : null, '/ ' + C.fmt0(tg.steps / 1000) + 'k'),
                wide ? bars(v, tg.steps, C.fmt0, 'steps') : v.some((x) => x != null) ? h("div", { className: "tspark", "aria-hidden": "true" }, v.map((x, i) => h("i", { key: i, style: { height: Math.max(10, ((x || 0) / Math.max(tg.steps, ...v.map((y) => y || 0))) * 100) + '%', opacity: i === 6 ? 1 : 0.55 } }))) : null,
                details(v, C.fmt0),
                h("div", { className: "tsub" }, a != null ? '7-day avg ' + C.fmt0(a) : 'No watch data yet'));
        }
        case 'sleep': return h("div", { className: "tin" },
            val(sl ? C.fmtHm(sl.asleep_min) : null),
            sc ? h("div", { className: "tscore" },
                h("i", { style: { background: sc.color } }),
                h("b", { className: "num" }, sc.score),
                sc.band,
                size === 'l' && avgOf(sc7) != null ? h("span", null,
                    " \u00B7 7-day ",
                    Math.round(avgOf(sc7))) : null) : null,
            wide ? bars(sl7.map((x) => (x == null ? null : x / 60)), tg.sleep_min / 60, (v) => C.fmtHm(v * 60)) : sl && (sl.deep_min || sl.rem_min || sl.light_min) ? h("div", { className: "tstage", "aria-hidden": "true" },
                h("i", { style: { flex: Number(sl.light_min) || 0, background: '#A5B4FC' } }),
                h("i", { style: { flex: Number(sl.deep_min) || 0, background: '#818CF8' } }),
                h("i", { style: { flex: Number(sl.rem_min) || 0, background: '#C7D2FE' } }),
                h("i", { style: { flex: Number(sl.awake_min) || 0, background: '#6366F1' } })) : null,
            details(sl7, (v) => C.fmtHm(v)),
            h("div", { className: "tsub" }, sl ? (sl.bed_at && hhmm(sl.bed_at) ? 'Bed ' + hhmm(sl.bed_at) + (sl.wake_at && hhmm(sl.wake_at) ? ' · up ' + hhmm(sl.wake_at) : '') : 'of ' + C.fmtHm(tg.sleep_min) + ' target') : 'No watch data yet'));
        case 'water': {
            const w = waterOn(app.date), cups = 8, per = tg.water_ml / cups, v7 = d7.map((d) => { const x = waterOn(d); return x ? C.toVol(x, u) : null; });
            return h("div", { className: "tin" },
                val(u.vol === 'ml' ? C.fmt1(w / 1000) : C.fmt0(C.toVol(w, u)), '/ ' + (u.vol === 'ml' ? C.fmt1(tg.water_ml / 1000) + ' L' : C.fmt0(C.toVol(tg.water_ml, u)) + ' ' + u.vol)),
                wide ? bars(v7, C.toVol(tg.water_ml, u), C.fmt0, u.vol) : h("div", { className: "tcups", "aria-hidden": "true" }, Array.from({ length: cups }, (_, i) => { const f = (w - i * per) / per; return h("i", { key: i, className: f >= 1 ? 'f' : f >= 0.5 ? 'h' : '' }); })),
                details(v7, C.fmt0),
                h("div", { className: "tsub" },
                    "Tap + for ",
                    C.fmt0(C.toVol(250, u)),
                    " ",
                    u.vol));
        }
        case 'weight': return h("div", { className: "tin" },
            val(lastW ? C.fmt1(C.toW(lastW.kg, u)) : null, u.w),
            wts.length > 1 ? h(Spark, { pts: wts.slice(size === 's' ? -8 : -20).map((w) => C.toW(Number(w.kg), u)) }) : null,
            details(d7.map((d) => { const x = wts.filter((w) => w.date <= d).pop(); return x ? C.toW(Number(x.kg), u) : null; }), C.fmt1),
            h("div", { className: "tsub" }, lastW ? (weekAgo ? (lastW.kg <= weekAgo.kg ? '▼ ' : '▲ ') + C.fmt1(Math.abs(C.toW(lastW.kg - weekAgo.kg, u))) + ' ' + u.w + ' this week' : 'Logged ' + C.fmtDate(lastW.date)) : 'Tap to log a weigh-in'));
        case 'week': {
            const a = avgOf(kcal7);
            return h("div", { className: "tin" },
                val(a != null ? C.fmtE(a, u) : null, 'avg ' + u.en),
                bars(kcal7.map((x) => (x == null ? null : C.toEnergy(x, u))), C.toEnergy(tg.kcal, u), C.fmt0, u.en),
                details(kcal7.map((x) => (x == null ? null : C.toEnergy(x, u))), C.fmt0),
                h("div", { className: "tsub" },
                    "Dashed line: budget ",
                    C.fmtE(tg.kcal, u)));
        }
        case 'waist': return measureTile('waist', (v) => C.fmt1(C.toLen(v, u)), u.len);
        case 'body_fat': return measureTile('body_fat', C.fmt1, '%');
        case 'body_water': return measureTile('body_water', C.fmt1, '%', false);
        case 'muscle': return measureTile('muscle', (v) => C.fmt1(C.toW(v, u)), u.w, false);
        case 'visceral': return measureTile('visceral', C.fmt0, 'level');
        case 'stress': {
            const b = st && st.score != null && st.score !== '' ? stressBand(Number(st.score)) : null, blocks = String((st && st.blocks) || '');
            return h("div", { className: "tin" },
                val(b ? String(st.score) : null, b ? b[1] : ''),
                wide ? bars(st7, 0, C.fmt0, '') : blocks ? h("div", { className: "tstrip", "aria-hidden": "true" }, Array.from({ length: 16 }, (_, hh) => { const q = blocks.slice((hh + 6) * 4, (hh + 7) * 4).split(''), lv = q.filter((c) => /[0-3]/.test(c)).map(Number); const k = lv.length ? String(Math.round(lv.reduce((a, v) => a + v, 0) / lv.length)) : q.includes('a') ? 'a' : q.includes('z') ? 'z' : '-'; return h("i", { key: hh, className: 'k' + k }); })) : null,
                details(st7, C.fmt0),
                h("div", { className: "tsub" }, st ? (st.rhr ? 'Resting HR ' + st.rhr + (st.base_rhr ? ' · usual ' + st.base_rhr : '') : 'From your heart rate') : 'Needs watch heart rate'));
        }
        case 'exercise': {
            const v = act7('exercise_min');
            return h("div", { className: "tin" },
                val(v[6] != null ? C.fmt0(v[6]) : null, 'min'),
                wide ? bars(v, 0, C.fmt0, 'min') : null,
                details(v, C.fmt0),
                h("div", { className: "tsub" }, avgOf(v) != null ? '7-day avg ' + C.fmt0(avgOf(v)) + ' min' : 'No watch data yet'));
        }
        case 'active': {
            const v = act7('active_kcal').map((x) => (x == null ? null : C.toEnergy(x, u)));
            return h("div", { className: "tin" },
                val(v[6] != null ? C.fmt0(v[6]) : null, u.en),
                wide ? bars(v, 0, C.fmt0, u.en) : null,
                details(v, C.fmt0),
                h("div", { className: "tsub" }, avgOf(v) != null ? '7-day avg ' + C.fmt0(avgOf(v)) + ' ' + u.en : 'No watch data yet'));
        }
        case 'distance': {
            const mi = u.len === 'in', v = act7('distance_m').map((x) => (x == null ? null : x / (mi ? 1609.34 : 1000))), un = mi ? 'mi' : 'km';
            return h("div", { className: "tin" },
                val(v[6] != null ? C.fmt1(v[6]) : null, un),
                wide ? bars(v, 0, C.fmt1, un) : null,
                details(v, C.fmt1),
                h("div", { className: "tsub" }, avgOf(v) != null ? '7-day avg ' + C.fmt1(avgOf(v)) + ' ' + un : 'No watch data yet'));
        }
        case 'bmi': {
            const hcm = Number(D.p.height_cm);
            const bmi = lastW && hcm > 0 ? Number(lastW.kg) / Math.pow(hcm / 100, 2) : null;
            return h("div", { className: "tin" },
                val(bmi != null ? C.fmt1(bmi) : null),
                h("div", { className: "tsub" }, bmi == null ? (hcm > 0 ? 'Needs a weigh-in' : 'Add your height in Me') : bmi < 18.5 ? 'Below the healthy range' : bmi < 25 ? 'In the healthy range' : bmi < 30 ? 'Above the healthy range' : 'Well above the healthy range'));
        }
        case 'streak': return h("div", { className: "tin" },
            val(streak ? String(streak) : '0', streak === 1 ? 'day' : 'days'),
            h("div", { className: "tsub" }, streak ? 'Logged every day in a row' : 'Log food to start a streak'));
    }
    return null;
}
function Tile({ k, size, D, edit, drag = false, sel, onSel, onRemove, onSize, onGrip }) {
    const t = tdef(k), app = D.app, u = D.u;
    const open = () => { if (edit) {
        onSel();
        return;
    } app.nav(t.nav, t.navp || {}); };
    return h("div", { "data-k": k, className: 'tile sz-' + size + (edit ? ' editing' : '') + (sel ? ' sel' : '') + (drag ? ' dragsrc' : ''), style: { background: t.bg }, role: "button", tabIndex: 0, "aria-label": t.title + (edit ? ', tap to resize' : ''), onClick: open, onKeyDown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget)
            open(); } },
        h(Art, { name: t.art, cls: "tart" }),
        h("div", { className: "tt" }, t.title),
        tileBody(k, D, size),
        k === 'water' && !edit ? h("button", { className: "tplus", "aria-label": 'Add ' + C.fmt0(C.toVol(250, u)) + ' ' + u.vol + ' of water', onClick: (e) => { e.stopPropagation(); app.save('water', { date: app.date, time: new Date().toTimeString().slice(0, 5), ml: 250 }); app.toast('Water logged'); } },
            h(Icon, { d: I.plus, size: 18 })) : null,
        edit ? h("button", { className: "thide", "aria-label": 'Remove ' + t.title, onClick: (e) => { e.stopPropagation(); onRemove(); } },
            h(Icon, { d: I.minus, size: 15 })) : null,
        edit ? h("span", { className: "tszb" }, size === 's' ? '1×1' : size === 'w' ? '2×1' : '2×2') : null,
        edit ? h("span", { className: "tgrip", "aria-label": 'Drag to move ' + t.title, onPointerDown: (e) => onGrip(e, k), onClick: (e) => e.stopPropagation() },
            h(Icon, { d: I.grip, size: 20 })) : null,
        edit && sel ? h("div", { className: "szpick", onClick: (e) => e.stopPropagation() },
            h("span", null, "Size"),
            [['s', 'Small'], ['w', 'Wide'], ['l', 'Large']].map(([s, l]) => h("button", { key: s, className: size === s ? 'on' : '', "aria-pressed": size === s, onClick: () => onSize(s) }, l))) : null);
}
function AddTiles({ open, onClose, items, onAdd, onRemove }) {
    const [q, setQ] = useState('');
    const [cat, setCat] = useState('All');
    const [size, setSize] = useState('s');
    const list = TILES.filter((t) => (cat === 'All' || t.cat === cat) && (!q || t.title.toLowerCase().includes(q.toLowerCase())));
    return h(Sheet, { open: open, onClose: onClose, title: "" },
        h("div", { className: "row between", style: { marginTop: -6 } },
            h("div", { className: "h2", style: { fontSize: 20 } }, "Add tiles"),
            h("button", { className: "donebtn", onClick: onClose }, "Done")),
        h("label", { className: "srch" },
            h(Icon, { d: I.search, size: 17 }),
            h("input", { value: q, placeholder: "Search tiles", "aria-label": "Search tiles", onChange: (e) => setQ(e.target.value) })),
        h("div", { className: "chipsrow" }, ['All', 'Activity', 'Body', 'Nutrition', 'Sleep'].map((c) => h("button", { key: c, className: cat === c ? 'on' : '', "aria-pressed": cat === c, onClick: () => setCat(c) }, c))),
        h("div", { className: "ggrid" }, list.map((t) => {
            const on = items.some((x) => x.k === t.k);
            return h("button", { key: t.k, className: "gtile", style: { background: t.bg }, "aria-pressed": on, "aria-label": (on ? 'Remove ' : 'Add ') + t.title, onClick: () => (on ? onRemove(t.k) : onAdd(t.k, size)) },
                h(Art, { name: t.art, cls: "gart" }),
                h("span", { className: "gtt" }, t.title),
                h("span", { className: "gsrc" }, t.src),
                h("span", { className: 'gadd' + (on ? ' on' : '') },
                    h(Icon, { d: on ? I.check : I.plus, size: 16 })));
        })),
        h("div", { className: "gnote" },
            h(Icon, { d: I.info, size: 14 }),
            "Tiles only show real readings. If nothing sends that data yet, the tile shows \u201C\u2014\u201D instead of guessing."),
        h("div", { className: "h2", style: { fontSize: 15, margin: '14px 0 8px' } }, "Size when added"),
        h("div", { className: "sizes" }, [['s', 'Small', '1 × 1'], ['w', 'Wide', '2 × 1 · adds a chart'], ['l', 'Large', '2 × 2 · chart + details']].map(([s, l, d]) => h("button", { key: s, className: 'szo' + (size === s ? ' on' : ''), "aria-pressed": size === s, onClick: () => setSize(s) },
            h("i", { className: 'szi-' + s }),
            h("b", null, l),
            h("span", null, d)))));
}
function neverHadData(k, D) {
    const any = (rows, f) => (rows || []).some((r) => !r.deleted && r[f] != null && r[f] !== '' && !isNaN(Number(r[f])));
    switch (k) {
        case 'steps': return !any(D.steps, 'steps');
        case 'exercise': return !any(D.steps, 'exercise_min');
        case 'active': return !any(D.steps, 'active_kcal');
        case 'distance': return !any(D.steps, 'distance_m');
        case 'sleep': return !any(D.sleepRows, 'asleep_min');
        case 'stress': return !any(D.stressRows, 'score');
        case 'waist':
        case 'body_fat':
        case 'body_water':
        case 'muscle':
        case 'visceral': return !D.site(k).length;
        default: return false;
    }
}
const L = (xs) => xs.map(([k, s]) => ({ k, s }));
export const PRESETS = [
    ['food', 'Food focus', L([['cal', 'w'], ['macros', 'w'], ['water', 's'], ['streak', 's'], ['week', 'w'], ['weight', 's'], ['waist', 's']])],
    ['fit', 'Fitness', L([['cal', 'w'], ['macros', 'w'], ['steps', 's'], ['active', 's'], ['exercise', 's'], ['distance', 's'], ['sleep', 's'], ['stress', 's'], ['weight', 'w']])],
    ['all', 'Everything', L([['cal', 'w'], ['macros', 'w']]).concat(TILES.map((t) => ({ k: t.k, s: (t.k === 'week' ? 'w' : 's') })))],
];
export function Home() {
    const app = useApp(), u = app.units;
    const D = useTileData();
    const planRows = useRows('meal_plan', app.profileId);
    const [edit, setEdit] = useState(false);
    const [sel, setSel] = useState('');
    const [gallery, setGallery] = useState(false);
    const saved = readLayout(app.profile.dash);
    const [items, setItems] = useState(saved);
    const savedKey = JSON.stringify(saved);
    const drag = useRef(null), flip = useRef(null);
    const [dragK, setDragK] = useState('');
    useEffect(() => { if (!drag.current)
        setItems(readLayout(app.profile.dash)); }, [savedKey]);
    const save = (next) => { setItems(next); app.patchProfile({ dash: JSON.stringify({ v: 2, items: next }) }); };
    const rects = () => { const m = {}; document.querySelectorAll('.today [data-k]').forEach((el) => { m[el.getAttribute('data-k')] = el.getBoundingClientRect(); }); return m; };
    useLayoutEffect(() => {
        const before = flip.current;
        flip.current = null;
        if (!before)
            return;
        const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        document.querySelectorAll('.today [data-k]').forEach((el) => {
            const k = el.getAttribute('data-k'), a = before[k];
            if (!a || reduce)
                return;
            const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
            if (!dx && !dy)
                return;
            el.style.transition = 'none';
            el.style.transform = `translate(${dx}px,${dy}px)`;
            el.getBoundingClientRect();
            el.style.transition = 'transform .28s cubic-bezier(.2,.9,.3,1)';
            el.style.transform = '';
            const done = () => { el.style.transition = ''; el.removeEventListener('transitionend', done); };
            el.addEventListener('transitionend', done);
        });
    }, [items]);
    useEffect(() => {
        const move = (e) => {
            const d = drag.current;
            if (!d)
                return;
            e.preventDefault && e.preventDefault();
            d.ghost.style.transform = `translate3d(${e.clientX - d.dx}px,${e.clientY - d.dy}px,0) scale(1.04) rotate(-1.2deg)`;
            const main = document.querySelector('.main');
            if (main) {
                if (e.clientY < 110)
                    main.scrollTop -= 14;
                else if (e.clientY > innerHeight - 120)
                    main.scrollTop += 14;
            }
            const el = document.elementFromPoint(e.clientX, e.clientY);
            const over = el && el.closest ? el.closest('.today [data-k]') : null;
            if (!over)
                return;
            const ok = over.getAttribute('data-k');
            if (ok === d.k)
                return;
            if (Date.now() - d.at < 160 && ok === d.lastOver)
                return;
            d.lastOver = ok;
            d.at = Date.now();
            setItems((cur) => { const from = cur.findIndex((x) => x.k === d.k), to = cur.findIndex((x) => x.k === ok); if (from < 0 || to < 0)
                return cur; flip.current = rects(); const n = cur.slice(); const [m] = n.splice(from, 1); n.splice(to, 0, m); d.items = n; return n; });
        };
        const up = () => {
            const d = drag.current;
            if (!d)
                return;
            drag.current = null;
            document.body.classList.remove('dragging');
            const src = document.querySelector('.today [data-k="' + d.k + '"]'), g = d.ghost;
            if (src) {
                const r = src.getBoundingClientRect();
                g.style.transition = 'transform .2s cubic-bezier(.2,.9,.3,1), box-shadow .2s';
                g.style.transform = `translate3d(${r.left}px,${r.top}px,0)`;
                g.style.boxShadow = 'none';
            }
            setTimeout(() => { g.remove(); setDragK(''); }, src ? 200 : 0);
            if (d.items)
                app.patchProfile({ dash: JSON.stringify({ v: 2, items: d.items }) });
        };
        window.addEventListener('pointermove', move, { passive: false });
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
        return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
    }, []);
    const onGrip = (e, k) => {
        e.preventDefault();
        e.stopPropagation();
        const el = document.querySelector('.today [data-k="' + k + '"]');
        if (!el)
            return;
        const r = el.getBoundingClientRect();
        const ghost = el.cloneNode(true);
        ghost.classList.add('dragghost');
        ghost.removeAttribute('data-k');
        Object.assign(ghost.style, { animation: 'none', position: 'fixed', left: '0', top: '0', width: r.width + 'px', height: r.height + 'px', margin: '0', zIndex: '90', pointerEvents: 'none', transform: `translate3d(${r.left}px,${r.top}px,0)` });
        document.body.appendChild(ghost);
        requestAnimationFrame(() => { ghost.style.transform = `translate3d(${r.left}px,${r.top}px,0) scale(1.04) rotate(-1.2deg)`; });
        drag.current = { k, items: null, ghost, dx: e.clientX - r.left, dy: e.clientY - r.top, at: 0, lastOver: '' };
        setSel('');
        setDragK(k);
        document.body.classList.add('dragging');
    };
    if (!D)
        return null;
    const { tg } = D;
    const diary = D.diary;
    const day = diary.filter((d) => d.date === app.date), tot = C.sumNut(day);
    const burned = C.dailyValue(D.steps, app.date, 'active_kcal');
    const meals = MEALS.filter((m) => m !== 'Other' || day.some((d) => d.meal === 'Other'));
    const setSize = (k, s) => save(items.map((x) => (x.k === k ? { ...x, s } : x)));
    const remove = (k) => { setSel(''); save(items.filter((x) => x.k !== k)); };
    const add = (k, s) => { if (!items.some((x) => x.k === k))
        save(items.concat([{ k, s }])); app.toast(tdef(k).title + ' added'); };
    const fixed = (k) => k === 'cal' ? h(CalorieCard, { tot: tot, tg: tg, burned: burned, streak: D.stk, plan: planDay(planRows, diary, app.date), diary: diary, date: app.date, onClick: () => !edit && app.nav('diary') }) : h(MacroTiles, { tot: tot, tg: tg, onClick: () => !edit && app.nav('diary') });
    const groups = [];
    const empty = edit ? [] : items.filter((x) => x.k !== 'cal' && x.k !== 'macros' && neverHadData(x.k, D)).map((x) => tdef(x.k));
    items.filter((x) => !empty.some((t) => t.k === x.k)).forEach((x) => { if (x.k === 'cal' || x.k === 'macros')
        groups.push({ fixed: x.k });
    else {
        const last = groups[groups.length - 1];
        if (last && last.tiles)
            last.tiles.push(x);
        else
            groups.push({ tiles: [x] });
    } });
    const available = TILES.filter((t) => !items.some((x) => x.k === t.k)).length;
    return h("div", { className: 'col gap12 today' + (edit ? ' editmode' : '') },
        !edit ? h(BadgeBanner, null) : null,
        edit ? h("div", { className: "edhead" },
            h("div", { className: "f1" },
                h("div", { className: "lbl sm" }, "Today"),
                h("div", { className: "h2", style: { fontSize: 21 } }, "Edit layout")),
            h("button", { className: "donebtn", onClick: () => { setEdit(false); setSel(''); } }, "Done")) : h(DateBar, null),
        edit ? h("div", { className: "edtip" },
            h(Icon, { d: I.grip, size: 16 }),
            "Drag \u283F to move \u00B7 tap a tile to resize \u00B7 ",
            h(Icon, { d: I.minus, size: 13 }),
            " removes it") : null,
        tg.isDefault && !edit ? h("button", { className: "quick", onClick: () => app.nav('targets') },
            h("span", { className: "qi", style: { background: 'var(--accSoft)', color: 'var(--acc)' } },
                h(Icon, { d: I.target, size: 18 })),
            h("span", { className: "f1" },
                h("b", null, "Using default targets"),
                h("span", null, "Set yours from your details and goal weight")),
            h(Icon, { d: I.right, size: 18 })) : null,
        groups.map((g, gi) => g.fixed ? (edit ? h("div", { key: g.fixed, "data-k": g.fixed, className: 'fixedbar' + (dragK === g.fixed ? ' dragsrc' : '') },
            h("div", { className: "f1" },
                h("div", { className: "b" }, g.fixed === 'cal' ? 'Calories' : 'Macros'),
                h("div", { className: "lbl sm" }, g.fixed === 'cal' ? 'Curved gauge · always shown' : 'Protein · Carbs · Fat · Fiber')),
            h("span", { className: "tgrip dark", "aria-label": 'Drag to move ' + (g.fixed === 'cal' ? 'Calories' : 'Macros'), onPointerDown: (e) => onGrip(e, g.fixed) },
                h(Icon, { d: I.grip, size: 20 }))) : h("div", { key: g.fixed, "data-k": g.fixed, className: "col gap12" },
            fixed(g.fixed),
            g.fixed === 'cal' ? h(NextUp, { diary: diary, tg: tg, tot: tot }) : h(FiberNudge, { tg: tg, tot: tot })))
            : h("div", { key: 'g' + gi, className: "tgrid" },
                g.tiles.map((x) => h(Tile, { key: x.k, k: x.k, size: x.s, D: D, edit: edit, drag: dragK === x.k, sel: sel === x.k, onSel: () => setSel(sel === x.k ? '' : x.k), onRemove: () => remove(x.k), onSize: (s) => setSize(x.k, s), onGrip: onGrip })),
                edit && gi === groups.length - 1 ? h("button", { className: "tile addt", onClick: () => setGallery(true) },
                    h(Icon, { d: I.plus, size: 26 }),
                    h("b", null, "Add tiles"),
                    h("span", null,
                        available,
                        " more available")) : null)),
        edit && !(groups.length && groups[groups.length - 1].tiles) ? h("div", { className: "tgrid" },
            h("button", { className: "tile addt", onClick: () => setGallery(true) },
                h(Icon, { d: I.plus, size: 26 }),
                h("b", null, "Add tiles"),
                h("span", null,
                    available,
                    " more available"))) : null,
        edit ? h("div", { className: "col", style: { alignItems: 'center', gap: 8 } },
            h("div", { className: "lbl sm" }, "Start from a preset"),
            h("div", { className: "chipsrow", style: { justifyContent: 'center' } }, PRESETS.map(([k, l, list]) => h("button", { key: k, onClick: () => { save(list.map((x) => ({ ...x }))); app.toast(l + ' layout'); } }, l))),
            h("button", { className: "chip", onClick: () => { save(DEFAULT_LAYOUT.map((x) => ({ ...x }))); app.toast('Layout reset'); } }, "Reset to default")) : h(Fragment, null,
            h(NotSetUp, { items: empty }),
            h(WorthKnowing, null),
            h("div", { className: "mealsc" },
                h("div", { className: "row between" },
                    h("span", { className: "h2", style: { fontSize: 17 } }, "Meals"),
                    h("button", { className: "link", onClick: () => app.nav('diary') }, "Open diary")),
                h("div", { className: meals.length > 4 ? 'grid5' : 'meals', style: { gap: 6, marginTop: 10 } }, meals.map((m) => {
                    const its = day.filter((d) => d.meal === m), k = C.sumNut(its).kcal;
                    return h("button", { key: m, className: 'ml' + (its.length ? '' : ' empty'), "aria-label": m + (its.length ? ', ' + C.fmtE(k, u) + ' ' + u.en : ', nothing logged. Add food'), onClick: () => (its.length ? app.nav('diary') : app.openLog(m)) },
                        h("span", { className: "mli", style: { color: MEAL_COL[m], background: MEAL_COL[m] + '1F' } },
                            h(Icon, { d: MEAL_IC[m], size: 18 })),
                        h("span", { className: "mlk num" }, its.length ? C.fmtE(k, u) : h(Icon, { d: I.plus, size: 16 })),
                        h("span", { className: "mln" }, m));
                }))),
            h("button", { className: "editbtn", onClick: () => setEdit(true) },
                h(Icon, { d: I.grip, size: 16 }),
                "Edit layout")),
        !edit ? h(RecapAuto, null) : null,
        h(AddTiles, { open: gallery, onClose: () => setGallery(false), items: items, onAdd: add, onRemove: remove }));
}
