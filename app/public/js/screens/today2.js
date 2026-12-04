import { h, Fragment, useState, useEffect } from '../react.js';
import { useApp, useRows, useMeta, targetsOn, prefsOf, setPref } from '../store.js';
import { Icon, I, Sheet, MEAL_IC, MEAL_COL } from '../ui.js';
import * as db from '../db.js';
import * as C from '../calc.js';
import { frequentFoods, foodKey, nextUp, insights, weeklyRecap, weekStart } from '../insights.js';
import { SHAPES } from '../mood.js';
import { scoreAll } from '../sleepscore.js';
import { useBadges, Medal } from './badges.js';
import { badgeDef, levelLabel } from '../badges.js';
export function MiniFace({ m, size = 30 }) {
    if (!m)
        return h("svg", { width: size, height: size, viewBox: "0 0 30 30", "aria-hidden": "true" },
            h("circle", { cx: "15", cy: "15", r: "13", fill: "none", stroke: "currentColor", strokeOpacity: ".3", strokeDasharray: "3 3" }));
    const sh = SHAPES[m], col = m === 'nailed' || m === 'ontrack' ? '#22C55E' : m === 'over' ? '#FDA4AF' : m === 'wayover' ? '#F43F5E' : m === 'near' ? '#86EFAC' : '#F59E0B';
    const k = Math.max(-1, Math.min(1, sh.k / 30)), wob = sh.amp ? ' q 2 -2 4 0 t 4 0 t 4 0' : '';
    const eye = (x) => sh.eyes === 'happy' ? h("path", { d: `M ${x - 2.4} 13 q 2.4 -3 4.8 0`, stroke: "#1E1B4B", strokeWidth: "1.8", fill: "none", strokeLinecap: "round" }) : sh.eyes === 'dizzy' ? h("path", { d: `M ${x - 2} 10 l 4 4 m 0 -4 l -4 4`, stroke: "#1E1B4B", strokeWidth: "1.6", strokeLinecap: "round" }) : sh.eyes === 'closed' ? h("path", { d: `M ${x - 2.4} 12 h 4.8`, stroke: "#1E1B4B", strokeWidth: "1.8", strokeLinecap: "round" }) : h("circle", { cx: x, cy: "12", r: "1.9", fill: "#1E1B4B" });
    return h("svg", { width: size, height: size, viewBox: "0 0 30 30", "aria-hidden": "true" },
        h("circle", { cx: "15", cy: "15", r: "13.5", fill: col }),
        eye(10),
        eye(20),
        sh.amp ? h("path", { d: 'M 9 20' + wob, stroke: "#1E1B4B", strokeWidth: "1.8", fill: "none", strokeLinecap: "round" }) : h("path", { d: `M 9 ${19 - k * 1.5} Q 15 ${19 + k * 5} 21 ${19 - k * 1.5}`, stroke: "#1E1B4B", strokeWidth: "1.9", fill: "none", strokeLinecap: "round" }));
}
export function NextUp({ diary, tg, tot }) {
    const app = useApp(), u = app.units, now = new Date(), hour = now.getHours() + now.getMinutes() / 60;
    const fibGone = useMeta('fiberNudge:' + app.profileId);
    if (app.date !== C.today() || prefsOf(app.profile).nextup === false)
        return null;
    const day = diary.filter((e) => e.date === app.date && !e.deleted), nu = nextUp(day, hour, tg.kcal - tot.kcal, (tg.p || 0) - tot.p);
    if (!nu)
        return h(FiberNudge, { tg: tg, tot: tot });
    const fib = fiberLow(app, tg, tot, fibGone);
    const chips = frequentFoods(diary, nu.meal, C.addDays(app.date, -1), 3);
    const relog = async (e) => { await app.save('diary', { ...e, id: undefined, plan_id: '', date: app.date, meal: nu.meal, logged_at: new Date().toISOString() }); app.toast(e.name + ' added to ' + nu.meal); };
    return h("div", { className: "card nextup", style: { '--mc': MEAL_COL[nu.meal] } },
        h("div", { className: "row", style: { gap: 10 } },
            h("span", { className: "nuic" },
                h(Icon, { d: MEAL_IC[nu.meal], size: 18 })),
            h("div", { className: "f1" },
                h("div", { className: "nuk" },
                    "NEXT UP \u00B7 ",
                    nu.meal.toUpperCase()),
                h("div", { className: "nut" }, nu.kcal > 0 ? 'About ' + C.fmtE(nu.kcal, u) + ' ' + u.en + (nu.protein > 0 ? ' · ' + nu.protein + ' g protein to go' : '') : 'You’re at your budget. Something light, if you’re hungry.')),
            h("button", { className: "ib2", "aria-label": 'Add to ' + nu.meal, onClick: () => app.openLog(nu.meal) },
                h(Icon, { d: I.plus, size: 18 }))),
        chips.length ? h("div", { className: "nuchips" }, chips.map((e) => h("button", { key: foodKey(e), onClick: () => relog(e), "aria-label": 'Log ' + e.name + ' again, ' + C.fmtE(e.kcal, u) + ' ' + u.en },
            h(Icon, { d: I.sync, size: 13 }),
            e.name,
            h("b", { className: "num" }, C.fmtE(e.kcal, u))))) : null,
        fib ? h("div", { className: "nufib" },
            h(Icon, { d: I.leaf, size: 14 }),
            h("span", { className: "f1" },
                "Fiber ",
                C.fmt0(tot.fib),
                "/",
                C.fmt0(tg.fib),
                " g \u00B7 try saba, kamote or monggo"),
            h("button", { className: "ib2", "aria-label": "Hide fiber tip for today", onClick: () => db.setMeta('fiberNudge:' + app.profileId, C.today()) },
                h(Icon, { d: I.close, size: 13 }))) : null);
}
function fiberLow(app, tg, tot, gone) {
    return !(app.date !== C.today() || prefsOf(app.profile).fiber === false || gone === C.today() || new Date().getHours() < 15 || !(tg.fib > 0) || tot.fib >= tg.fib * 0.5 || !tot.kcal);
}
export function FiberNudge({ tg, tot }) {
    const app = useApp(), pid = app.profileId, gone = useMeta('fiberNudge:' + pid), hour = new Date().getHours();
    if (app.date !== C.today() || prefsOf(app.profile).fiber === false || gone === C.today() || hour < 15 || !(tg.fib > 0) || tot.fib >= tg.fib * 0.5 || !tot.kcal)
        return null;
    return h("div", { className: "fnudge" },
        h("span", { className: "fni" },
            h(Icon, { d: I.leaf, size: 16 })),
        h("div", { className: "f1" },
            h("b", null,
                "Fiber is at ",
                C.fmt0(tot.fib),
                " of ",
                C.fmt0(tg.fib),
                " g."),
            " Easy adds: a saba (about 3 g), kamote (4 g), \u00BD cup monggo (7 g) or pechay."),
        h("button", { className: "ib2", "aria-label": "Hide for today", onClick: () => db.setMeta('fiberNudge:' + pid, C.today()) },
            h(Icon, { d: I.close, size: 15 })));
}
export function WorthKnowing() {
    const [more, setMore] = useState(false);
    const app = useApp(), pid = app.profileId, diary = useRows('diary', pid), targets = useRows('targets', pid), sleep = useRows('sleep_daily', pid), act = useRows('activity_daily', pid), stress = useRows('stress_daily', pid);
    if (prefsOf(app.profile).insights === false || !diary || !targets || !sleep || !act || !stress)
        return null;
    const list = insights({ diary, targetsOn: (d) => targetsOn(targets, d), sleep, activity: act, stress, today: C.today() });
    if (!list.length)
        return null;
    const IC = { bowl: I.bowl, moon: I.moon, drum: I.target, leaf: I.leaf, clock: I.clock, heart: I.heart };
    const shown = more ? list : list.slice(0, 1);
    return h("div", { className: "card wk" },
        h("div", { className: "row between" },
            h("span", { className: "sb", style: { fontSize: 16 } }, "Worth knowing"),
            h("button", { className: "link xs", onClick: () => { setPref(app, 'insights', false); app.toast('Hidden. Turn it back on in Appearance.'); } }, "Hide")),
        h("div", { className: "lbl xs", style: { marginTop: 2 } }, "From your last 30 days"),
        shown.map((x) => { const [b, rest] = x.title.split('</b>'); return h("div", { key: x.k, className: "ins" },
            h("span", { className: "insi", style: { background: x.tone } },
                h(Icon, { d: IC[x.icon] || I.spark, size: 16 })),
            h("div", { className: "f1" },
                h("b", null, b),
                rest,
                x.text)); }),
        list.length > 1 ? h("button", { className: "link xs", style: { marginTop: 6 }, "aria-expanded": more, onClick: () => setMore(!more) }, more ? 'Show less' : list.length - 1 + ' more pattern' + (list.length - 1 === 1 ? '' : 's')) : null);
}
export function NotSetUp({ items }) {
    const app = useApp();
    if (!items.length)
        return null;
    return h("div", { className: "nsu" },
        h("div", { className: "f1" },
            h("div", { className: "sb sm" }, "Not set up yet"),
            h("div", { className: "lbl xs" }, "Hidden on Today until they get data"),
            h("div", { className: "nsuc" }, items.map((t) => h("button", { key: t.k, onClick: () => app.nav(t.nav, t.navp || {}) }, t.title)))),
        h("button", { className: "chip s", onClick: () => app.openLog() },
            h(Icon, { d: I.plus, size: 14 }),
            "Add a reading"));
}
export function BadgeBanner() {
    const app = useApp(), pid = app.profileId, q = useMeta('badgeUnseen:' + pid), B = useBadges();
    if (prefsOf(app.profile).celebrate !== false || !q || !q.length || !B)
        return null;
    const items = q[0] && q[0].summary ? q[0].items : q, x = items[items.length - 1], def = badgeDef(x.key);
    if (!def)
        return null;
    const s = B.states.find((y) => y.def.key === x.key);
    const clear = () => db.setMeta('badgeUnseen:' + pid, []);
    return h("div", { className: "bbanner" },
        h(Medal, { s: s, saved: B.saved, size: 34, level: def.kind === 'yearly' ? 1 : x.level }),
        h("button", { className: "f1 bbt", onClick: () => { clear(); app.nav('badges'); } },
            h("b", null,
                "New badge",
                items.length > 1 ? 's' : '',
                "!"),
            " ",
            def.name,
            def.steps.length > 1 ? ' · ' + levelLabel(def, x.level) : '',
            items.length > 1 ? h("span", null,
                " and ",
                items.length - 1,
                " more") : null),
        h("button", { className: "ib2 dk", "aria-label": "Dismiss", onClick: clear },
            h(Icon, { d: I.close, size: 15 })));
}
export function WeeklyRecap({ open, onClose, start }) {
    const app = useApp(), pid = app.profileId, u = app.units, diary = useRows('diary', pid), targets = useRows('targets', pid), act = useRows('activity_daily', pid), sleep = useRows('sleep_daily', pid), B = useBadges();
    if (!open || !diary || !targets || !act || !sleep)
        return h(Sheet, { open: false, onClose: onClose, title: "" }, null);
    const tgt = (d) => targetsOn(targets, d), r = weeklyRecap({ diary, targetsOn: tgt, activity: act, sleepScores: scoreAll(sleep, (d) => tgt(d).sleep_min), start });
    const earned = [];
    if (B)
        Object.keys(B.saved).forEach((k) => Object.keys(B.saved[k]).forEach((l) => { const at = B.saved[k][Number(l)].slice(0, 10); const s = B.states.find((x) => x.def.key === k); if (s && at >= r.start && at <= C.addDays(r.end, 1))
            earned.push({ s, l: Number(l) }); }));
    const pct = (v) => (v == null ? '' : (v >= 0 ? ' ▲ ' : ' ▼ ') + Math.abs(Math.round(v * 100)) + '%');
    return h(Sheet, { open: open, onClose: onClose, title: "" },
        h("div", { className: "recap" },
            h("div", { className: "rk" },
                "YOUR WEEK \u00B7 ",
                C.fmtDate(r.start).toUpperCase(),
                " \u2013 ",
                C.fmtDate(r.end).toUpperCase()),
            h("div", { className: "rt" }, r.logged ? r.onTrack + ' of 7 days on track' : 'Nothing logged that week'),
            h("div", { className: "rw" }, r.moods.map((m, i) => h("div", { key: i },
                h(MiniFace, { m: m, size: 30 }),
                h("span", null, C.fmtDay(C.addDays(r.start, i)).slice(0, 2))))),
            h("div", { className: "rg" },
                h("div", null,
                    h("b", { className: "num" }, r.avgKcal != null ? C.fmtE(r.avgKcal, u) : '—'),
                    h("span", null,
                        "avg ",
                        u.en,
                        " \u00B7 budget ",
                        C.fmtE(r.budget, u))),
                h("div", null,
                    h("b", { className: "num" }, r.avgP != null ? Math.round(r.avgP) + ' g' : '—'),
                    h("span", null,
                        "avg protein",
                        r.dP != null && Math.abs(r.dP) >= 1 ? (r.dP >= 0 ? ' · ▲ ' : ' · ▼ ') + Math.abs(Math.round(r.dP)) + ' g' : '')),
                h("div", null,
                    h("b", { className: "num" }, r.avgSteps != null ? C.fmt0(r.avgSteps) : '—'),
                    h("span", null,
                        "avg steps",
                        pct(r.dSteps))),
                h("div", null,
                    h("b", { className: "num" }, r.avgSleep != null ? Math.round(r.avgSleep) : '—'),
                    h("span", null, "avg Sleep Score")))),
        earned.length ? h(Fragment, null,
            h("div", { className: "sb sm", style: { margin: '14px 0 6px' } }, "Earned this week"),
            h("div", { className: "row wrap", style: { gap: 10 } }, earned.slice(0, 6).map((x) => h("div", { key: x.s.def.key + x.l, className: "row", style: { gap: 6 } },
                h(Medal, { s: x.s, saved: B.saved, size: 40, level: x.s.def.kind === 'yearly' ? 1 : x.l }),
                h("span", { className: "lbl sm" },
                    x.s.def.name,
                    h("br", null),
                    levelLabel(x.s.def, x.l)))))) : null,
        r.best ? h(Fragment, null,
            h("div", { className: "sb sm", style: { margin: '14px 0 4px' } }, "Best day"),
            h("div", { className: "lbl sm" },
                C.fmtDay(r.best.date),
                ": ",
                C.fmtE(r.best.kcal, u),
                " ",
                u.en,
                ", ",
                Math.round(r.best.p),
                " g protein",
                r.best.steps != null ? ', ' + C.fmt0(r.best.steps) + ' steps' : '',
                ".")) : null,
        h("div", { className: "sb sm", style: { margin: '12px 0 4px' } }, "For this week"),
        h("div", { className: "lbl sm" }, r.tip),
        h("div", { className: "row", style: { gap: 10, marginTop: 16 } },
            h("button", { className: "btn2 f1", onClick: async () => { const text = 'My Chichay week: ' + r.onTrack + ' of 7 days on track' + (r.avgSteps != null ? ', ' + C.fmt0(r.avgSteps) + ' steps a day' : '') + '.'; try {
                    if (navigator.share)
                        await navigator.share({ text });
                    else {
                        await navigator.clipboard.writeText(text);
                        app.toast('Copied, ready to paste');
                    }
                }
                catch (e) { } } }, "Share"),
            h("button", { className: "btn f1", onClick: onClose }, "Got it")));
}
export function RecapAuto() {
    const app = useApp(), pid = app.profileId, diary = useRows('diary', pid);
    const [open, setOpen] = useState(false);
    const [seen, setSeen] = useState(null);
    useEffect(() => { db.meta('recapSeen:' + pid).then((v) => setSeen(v || '')); }, [pid]);
    const t = C.today(), last = C.addDays(weekStart(t), -7), dow = (new Date().getDay() + 6) % 7;
    const due = seen != null && seen !== last && dow <= 2 && !!diary && new Set(diary.filter((e) => !e.deleted && e.date >= last && e.date < weekStart(t)).map((e) => e.date)).size >= 3;
    useEffect(() => { if (due && !open) {
        const x = setTimeout(() => setOpen(true), 1200);
        return () => clearTimeout(x);
    } }, [due]);
    const close = () => { setOpen(false); setSeen(last); db.setMeta('recapSeen:' + pid, last); };
    return h(WeeklyRecap, { open: open, onClose: close, start: last });
}
