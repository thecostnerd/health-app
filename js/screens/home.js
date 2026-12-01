import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn, parseJSON } from '../store.js';
import { Icon, I, Bars, MEAL_IC, MEAL_COL, MEALS } from '../ui.js';
import * as C from '../calc.js';
const CARDS = [['steps', 'Steps'], ['sleep', 'Sleep'], ['water', 'Water'], ['weight', 'Weight'], ['waist', 'Waist'], ['week', 'Calories, last 7 days']];
export function DateBar() {
    const app = useApp(), t = C.today(), pid = app.profileId;
    const diary = useRows('diary', pid), targets = useRows('targets', pid);
    let end = C.addDays(app.date, 3);
    if (end > t)
        end = t;
    const days = C.dateRange(C.addDays(end, -6), end);
    const state = (d) => {
        if (!diary || !targets)
            return '';
        const items = diary.filter((x) => x.date === d);
        if (!items.length)
            return '';
        const r = C.sumNut(items).kcal / targetsOn(targets, d).kcal;
        return r > 1.1 ? 'over' : r >= 0.85 ? 'ok' : 'lo';
    };
    const NAMES = { ok: 'on target', over: 'over budget', lo: 'under budget' };
    return h("div", { className: "week", role: "group", "aria-label": "Pick a day" },
        days.map((d) => {
            const s = state(d), on = d === app.date;
            return h("button", { key: d, className: 'wd' + (on ? ' on' : ''), "aria-pressed": on, "aria-label": C.fmtDay(d) + ' ' + C.fmtDate(d) + (s ? ', ' + NAMES[s] : ''), onClick: () => app.setDate(d) },
                h("span", null, C.fmtDay(d).slice(0, 1)),
                h("b", null, Number(d.slice(8))),
                h("em", { className: s }));
        }),
        h("label", { className: "wcal", "aria-label": "Pick a date from the calendar" },
            h(Icon, { d: I.cal, size: 18 }),
            h("input", { type: "date", value: app.date, max: t, onChange: (e) => e.target.value && app.setDate(e.target.value) })));
}
export function Hero({ tot, tg, burned = null, onClick }) {
    const app = useApp(), u = app.units;
    const left = tg.kcal - tot.kcal, used = tg.kcal > 0 ? tot.kcal / tg.kcal : 0;
    const status = used > 1 ? 'Over budget' : used >= 0.9 ? 'Near budget' : 'Under budget';
    return h("button", { className: "hero", onClick: onClick, "aria-label": 'Calories: ' + C.fmtE(Math.abs(left), u) + ' ' + u.en + (left >= 0 ? ' left' : ' over') + '. Open diary' },
        h("div", { className: "row between", style: { position: 'relative' } },
            h("span", { className: "hlab" },
                h(Icon, { d: I.flame, size: 15 }),
                left >= 0 ? 'Calories left' : 'Over budget by'),
            h("span", { className: "hpill" },
                "Budget ",
                C.fmtE(tg.kcal, u))),
        h("div", { className: "row between", style: { alignItems: 'flex-end', position: 'relative' } },
            h("div", { className: "hnum num" },
                C.fmtE(Math.abs(left), u),
                h("small", null, u.en)),
            h("div", { className: "hside" },
                h("div", null,
                    h("b", { className: "num" }, C.fmtE(tot.kcal, u)),
                    h("span", null, "eaten")),
                burned != null ? h("div", null,
                    h("b", { className: "num" }, C.fmtE(burned, u)),
                    h("span", null, "active")) : null)),
        h("div", { className: 'hbar' + (used > 1 ? ' over' : ''), role: "img", "aria-label": Math.round(used * 100) + '% of budget used' },
            h("i", { style: { width: Math.min(100, used * 100) + '%' } })),
        h("div", { className: "hfoot", style: { position: 'relative' } },
            h("span", null,
                Math.round(used * 100),
                "% of budget used",
                tot.partial.kcal ? ' · some items missing energy' : ''),
            h("span", { className: "sb" }, tg.isDefault ? 'Default targets' : status)));
}
export function MacroTiles({ tot, tg, onClick }) {
    const M = [['Protein', 'p', 'var(--pro)'], ['Carbs', 'c', 'var(--carb)'], ['Fat', 'f', 'var(--fat)'], ['Fiber', 'fib', 'var(--fib)']];
    return h("div", { className: "macros" }, M.map(([l, k, col]) => {
        const v = tot[k] || 0, t = tg[k] || 1, left = t - v;
        return h("button", { key: k, className: "mc", style: { '--c': col }, onClick: onClick, "aria-label": l + ' ' + C.fmt0(v) + ' of ' + C.fmt0(t) + ' grams' + (tot.partial[k] ? ', partial' : '') },
            h("div", { className: "mfill", style: { height: Math.min(100, (v / t) * 100) + '%' } }),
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
export function Home() {
    const app = useApp(), u = app.units, pid = app.profileId;
    const diary = useRows('diary', pid), targets = useRows('targets', pid), water = useRows('water', pid), weights = useRows('weights', pid), measures = useRows('measures', pid), steps = useRows('activity_daily', pid), sleep = useRows('sleep_daily', pid);
    const [edit, setEdit] = useState(false);
    const dash = parseJSON(app.profile.dash, {});
    const order = (dash.order || CARDS.map((c) => c[0])).filter((k) => CARDS.some((c) => c[0] === k));
    CARDS.forEach((c) => { if (!order.includes(c[0]))
        order.push(c[0]); });
    const hidden = dash.hidden || { waist: true };
    const saveDash = (d) => app.patchProfile({ dash: JSON.stringify(d) });
    const move = (k, dir) => { const o = order.slice(), i = o.indexOf(k), j = i + dir; if (j < 0 || j >= o.length)
        return; [o[i], o[j]] = [o[j], o[i]]; saveDash({ order: o, hidden }); };
    const toggle = (k) => saveDash({ order, hidden: { ...hidden, [k]: !hidden[k] } });
    if (!diary || !targets)
        return null;
    const tg = targetsOn(targets, app.date);
    const day = diary.filter((d) => d.date === app.date);
    const tot = C.sumNut(day);
    const stepsOn = (d) => (steps || []).filter((s) => s.date === d).sort((a, b) => String(b.synced_at).localeCompare(String(a.synced_at)))[0];
    const st = stepsOn(app.date);
    const sl = (sleep || []).filter((s) => s.date === app.date)[0];
    const wts = (weights || []).slice().sort((a, b) => a.date.localeCompare(b.date)).filter((w) => w.date <= app.date);
    const lastW = wts[wts.length - 1];
    const weekAgo = wts.filter((w) => w.date <= C.addDays(lastW ? lastW.date : app.date, -7)).pop();
    const waist = (measures || []).filter((m) => m.site === 'waist' && m.date <= app.date).sort((a, b) => a.date.localeCompare(b.date));
    const wToday = (water || []).filter((w) => w.date === app.date).reduce((a, w) => a + Number(w.ml), 0);
    const d7 = C.dateRange(C.addDays(app.date, -6), app.date);
    const st7 = d7.map((d) => { const x = stepsOn(d); return x ? Number(x.steps) : null; });
    const st7v = st7.filter((v) => v != null);
    const last7 = d7.map((d) => ({ d, v: C.sumNut(diary.filter((x) => x.date === d)).kcal }));
    const glass = 250;
    const box = (k) => {
        switch (k) {
            case 'steps': return h("button", { className: "bx", onClick: () => app.nav('activity') },
                h("div", { className: "bh" },
                    h("span", { className: "bi", style: { background: 'color-mix(in srgb,var(--sky) 15%,transparent)', color: 'var(--sky)' } },
                        h(Icon, { d: I.feet, size: 16 })),
                    "Steps"),
                st ? h("div", { className: "bv num" },
                    C.fmt0(st.steps),
                    h("span", null,
                        "/ ",
                        C.fmt0(tg.steps / 1000),
                        "k")) : h("div", { className: "bv", style: { color: 'var(--mut)' } }, "\u2014"),
                st7v.length ? h("div", { className: "spark", "aria-hidden": "true" }, st7.map((v, i) => h("i", { key: i, style: { height: Math.max(8, ((v || 0) / Math.max(tg.steps, ...st7v)) * 100) + '%', background: i === 6 ? 'var(--sky)' : 'color-mix(in srgb,var(--sky) 30%,transparent)' } }))) : null,
                h("div", { className: "bs" }, st7v.length ? '7-day avg ' + C.fmt0(st7v.reduce((a, b) => a + b, 0) / st7v.length) : 'No watch data yet'));
            case 'sleep': return h("button", { className: "bx", onClick: () => app.nav('sleep') },
                h("div", { className: "bh" },
                    h("span", { className: "bi", style: { background: 'color-mix(in srgb,var(--indigo) 15%,transparent)', color: 'var(--indigo)' } },
                        h(Icon, { d: I.moon, size: 16 })),
                    "Sleep"),
                sl ? h("div", { className: "bv num" }, C.fmtHm(sl.asleep_min)) : h("div", { className: "bv", style: { color: 'var(--mut)' } }, "\u2014"),
                sl && (sl.deep_min || sl.rem_min || sl.light_min) ? h("div", { className: "stage", "aria-hidden": "true" },
                    h("i", { style: { flex: Number(sl.light_min) || 0, background: '#A5B4FC' } }),
                    h("i", { style: { flex: Number(sl.deep_min) || 0, background: '#4F46E5' } }),
                    h("i", { style: { flex: Number(sl.rem_min) || 0, background: '#818CF8' } }),
                    h("i", { style: { flex: Number(sl.awake_min) || 0, background: '#E0E7FF' } })) : null,
                h("div", { className: "bs" }, sl ? (sl.deep_min ? 'Deep ' + C.fmtHm(sl.deep_min) + ' · REM ' + C.fmtHm(sl.rem_min || 0) : 'of ' + C.fmtHm(tg.sleep_min) + ' target') : 'No watch data yet'));
            case 'water': {
                const cups = 8, per = tg.water_ml / cups;
                return h("div", { className: "bx", role: "button", tabIndex: 0, "aria-label": "Water details", onKeyDown: (e) => { if (e.key === "Enter" && e.target === e.currentTarget)
                        app.nav("water"); }, onClick: () => app.nav("water") },
                    h("div", { className: "bh" },
                        h("span", { className: "bi", style: { background: 'color-mix(in srgb,var(--cyan) 15%,transparent)', color: 'var(--cyan)' } },
                            h(Icon, { d: I.drop, size: 16 })),
                        "Water",
                        h("button", { className: "badd", style: { background: 'var(--cyan)' }, "aria-label": 'Add ' + C.fmt0(C.toVol(glass, u)) + ' ' + u.vol + ' of water', onClick: (e) => { e.stopPropagation(); app.save('water', { date: app.date, time: new Date().toTimeString().slice(0, 5), ml: glass }); app.toast('Water logged'); } },
                            h(Icon, { d: I.plus, size: 15 }))),
                    h("div", { className: "bv num" },
                        u.vol === 'ml' ? C.fmt1(wToday / 1000) : C.fmt0(C.toVol(wToday, u)),
                        h("span", null,
                            "/ ",
                            u.vol === 'ml' ? C.fmt1(tg.water_ml / 1000) + ' L' : C.fmt0(C.toVol(tg.water_ml, u)) + ' ' + u.vol)),
                    h("div", { className: "cups", "aria-hidden": "true" }, Array.from({ length: cups }, (_, i) => { const f = (wToday - i * per) / per; return h("i", { key: i, className: f >= 1 ? 'f' : f >= 0.5 ? 'h' : '' }); })),
                    h("div", { className: "bs" },
                        "+",
                        C.fmt0(C.toVol(glass, u)),
                        " ",
                        u.vol,
                        " per tap"));
            }
            case 'weight': return h("button", { className: "bx", onClick: () => app.nav('weight') },
                h("div", { className: "bh" },
                    h("span", { className: "bi", style: { background: 'color-mix(in srgb,var(--green) 15%,transparent)', color: 'var(--green)' } },
                        h(Icon, { d: I.scale, size: 16 })),
                    "Weight"),
                lastW ? h("div", { className: "bv num" },
                    C.fmt1(C.toW(lastW.kg, u)),
                    h("span", null, u.w)) : h("div", { className: "bv", style: { color: 'var(--mut)' } }, "\u2014"),
                wts.length > 1 ? h(Spark, { pts: wts.slice(-8).map((w) => Number(w.kg)) }) : null,
                h("div", { className: "bs", style: lastW && weekAgo ? { color: lastW.kg <= weekAgo.kg ? 'var(--green)' : 'var(--amber)' } : undefined }, lastW ? (weekAgo ? (lastW.kg <= weekAgo.kg ? '▼ ' : '▲ ') + C.fmt1(Math.abs(C.toW(lastW.kg - weekAgo.kg, u))) + ' ' + u.w + ' vs a week before' : 'Logged ' + C.fmtDate(lastW.date)) : 'Tap to log a weigh-in'));
            case 'waist': {
                const lw = waist[waist.length - 1];
                return h("button", { className: "bx", onClick: () => app.nav('body') },
                    h("div", { className: "bh" },
                        h("span", { className: "bi", style: { background: 'color-mix(in srgb,var(--fat) 15%,transparent)', color: 'var(--fat)' } },
                            h(Icon, { d: I.tape, size: 16 })),
                        "Waist"),
                    lw ? h("div", { className: "bv num" },
                        C.fmt1(C.toLen(lw.value, u)),
                        h("span", null, u.len)) : h("div", { className: "bv", style: { color: 'var(--mut)' } }, "\u2014"),
                    h("div", { className: "bs" }, lw ? (waist.length > 1 ? C.fmt1(C.toLen(lw.value - waist[0].value, u)) + ' ' + u.len + ' since ' + C.fmtDate(waist[0].date) : 'Logged ' + C.fmtDate(lw.date)) : 'Tap to add a measurement'));
            }
            case 'week': return h("button", { className: "bx wide", onClick: () => app.nav('analytics') },
                h("div", { className: "bh", style: { justifyContent: 'space-between' } },
                    h("span", null, "Calories, last 7 days"),
                    h("span", { className: "num" },
                        "avg ",
                        C.fmtE(last7.reduce((a, x) => a + x.v, 0) / 7, u),
                        " ",
                        u.en)),
                h("div", { style: { marginTop: 10 } },
                    h(Bars, { data: last7.map((x) => ({ v: C.toEnergy(x.v, u), l: C.fmtDay(x.d).slice(0, 1) })), target: C.toEnergy(tg.kcal, u), height: 70, dimBelow: false, color: "var(--acc)" })));
        }
        return null;
    };
    const meals = MEALS.filter((m) => m !== 'Other' || day.some((d) => d.meal === 'Other'));
    const shown = order.filter((k) => !hidden[k]);
    return h("div", { className: "col gap12" },
        h(DateBar, null),
        h(Hero, { tot: tot, tg: tg, burned: st && st.active_kcal != null && st.active_kcal !== '' ? Number(st.active_kcal) : null, onClick: () => app.nav('diary') }),
        tg.isDefault ? h("button", { className: "quick", onClick: () => app.nav('targets') },
            h("span", { className: "qi", style: { background: 'var(--accSoft)', color: 'var(--acc)' } },
                h(Icon, { d: I.target, size: 18 })),
            h("span", { className: "f1" },
                h("b", null, "Using default targets"),
                h("span", null, "Set yours from your details and goal weight")),
            h(Icon, { d: I.right, size: 18 })) : null,
        h(MacroTiles, { tot: tot, tg: tg, onClick: () => app.nav('diary') }),
        shown.length ? h("div", { className: "bento" }, shown.map((k) => h("div", { key: k, style: { display: 'contents' } }, box(k)))) : null,
        h("div", { className: "sect" },
            h("span", { className: "h2" }, "Meals"),
            h("button", { className: "link", onClick: () => app.nav('diary') }, "Open diary")),
        h("div", { className: meals.length > 4 ? 'grid5' : 'meals', style: meals.length > 4 ? { gap: 6 } : undefined }, meals.map((m) => {
            const items = day.filter((d) => d.meal === m), k = C.sumNut(items).kcal;
            return h("button", { key: m, className: 'ml' + (items.length ? '' : ' empty'), "aria-label": m + (items.length ? ', ' + C.fmtE(k, u) + ' ' + u.en : ', nothing logged. Add food'), onClick: () => (items.length ? app.nav('diary') : app.openLog(m)) },
                h("span", { className: "mli", style: { color: MEAL_COL[m], background: MEAL_COL[m] + '1F' } },
                    h(Icon, { d: MEAL_IC[m], size: 18 })),
                h("span", { className: "mlk num" }, items.length ? C.fmtE(k, u) : h(Icon, { d: I.plus, size: 16 })),
                h("span", { className: "mln" }, m));
        })),
        edit ? h("div", { className: "card list" }, order.map((k) => h("div", { key: k, className: "li", style: { cursor: 'default' } },
            h("span", { className: "f1 sb", style: { opacity: hidden[k] ? 0.45 : 1 } }, CARDS.find((c) => c[0] === k)[1]),
            h("button", { className: "ib2", "aria-label": "Move up", onClick: () => move(k, -1) },
                h(Icon, { d: I.up, size: 18 })),
            h("button", { className: "ib2", "aria-label": "Move down", onClick: () => move(k, 1) },
                h(Icon, { d: I.down, size: 18 })),
            h("button", { className: "chip s", onClick: () => toggle(k) }, hidden[k] ? 'Show' : 'Hide')))) : null,
        h("button", { className: "link", style: { alignSelf: 'center' }, onClick: () => setEdit(!edit) }, edit ? 'Done' : 'Customize cards'));
}
function Spark({ pts }) {
    const min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1, W = 140, H = 26;
    const xy = pts.map((v, i) => [(i / (pts.length - 1)) * W, 3 + (1 - (v - min) / span) * (H - 6)]);
    return h("svg", { viewBox: `0 0 ${W} ${H}`, style: { width: '100%', height: 26, marginTop: 4 }, "aria-hidden": "true" },
        h("path", { d: 'M' + xy.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L'), fill: "none", stroke: "var(--green)", strokeWidth: "2.2", strokeLinecap: "round", strokeLinejoin: "round" }),
        h("circle", { cx: xy[xy.length - 1][0], cy: xy[xy.length - 1][1], r: "3", fill: "var(--green)" }));
}
