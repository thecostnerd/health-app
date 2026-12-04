import { h, Fragment, useState, useEffect, useRef } from '../react.js';
import { useApp, useRows, useMeta, targetsOn, prefsOf, setPref } from '../store.js';
import { Icon, I, Sheet, Switch } from '../ui.js';
import * as db from '../db.js';
import * as sync from '../sync.js';
import * as C from '../calc.js';
import { scoreAll } from '../sleepscore.js';
import { BADGES, CATS, TOTAL_LEVELS, TIERS, TIER_NAMES, computeBadges, earnedMap, newlyEarned, shownLevel, levelLabel, tierOf, almostThere, rowId, badgeDef, EXPLORE } from '../badges.js';
import { medalSvg } from '../badgeart.js';
export function Medal({ s, saved, size = 64, isNew = false, ribbon = false, glow = false, level = null }) {
    const lv = level != null ? level : shownLevel(s, saved), def = s.def, locked = lv === 0;
    const hidden = def.kind === 'secret' && locked;
    const html = medalSvg({ icon: def.icon, tier: locked ? tierOf(def, 1) : tierOf(def, lv), c: def.c, size, locked, prog: locked && !hidden ? s.prog : null, ribbon: ribbon && !locked && (def.kind === 'yearly' || lv >= 3), glow, isNew, hidden });
    return h("span", { className: "medal", style: { width: size }, dangerouslySetInnerHTML: { __html: html } });
}
const fmtVal = (s) => s.def.key === 'lakbay' ? C.fmt0(s.value) : String(Math.round(s.value));
const unitFor = (u, n) => (n === 1 ? u.replace(/^(\w+)s\b/, '$1') : u);
const nextText = (s) => s.next == null ? '' : s.def.key === 'goal' ? (s.def.labels[s.def.steps.indexOf(s.next)] || '') + ' next' : fmtVal(s) + ' / ' + (s.def.key === 'lakbay' ? C.fmt0(s.next) : s.next) + (s.def.unit ? ' ' + unitFor(s.def.unit, s.next) : '');
function useBadgeData() {
    const app = useApp(), pid = app.profileId;
    const T = {};
    ['diary', 'targets', 'water', 'activity_daily', 'sleep_daily', 'stress_daily', 'weights', 'measures', 'meal_plan', 'foods', 'badges'].forEach((t) => (T[t] = useRows(t, pid)));
    const explored = useMeta('explored:' + pid), opened = useMeta('opened:' + pid), tog = useMeta('together:' + pid);
    if (Object.values(T).some((v) => v == null))
        return null;
    const today = C.today(), tgt = (d) => targetsOn(T.targets, d);
    const states = computeBadges({ today, pid, profile: app.profile, diary: T.diary, targetsOn: tgt, water: T.water, activity: T.activity_daily, sleepRows: T.sleep_daily, sleepScores: scoreAll(T.sleep_daily, (d) => tgt(d).sleep_min), stress: T.stress_daily, weights: T.weights, measures: T.measures, plan: T.meal_plan, foods: T.foods, explored: explored || [], openedOn: opened || [], together: prefsOf(app.profile).together && tog ? tog.counts : null });
    const saved = earnedMap(T.badges);
    const earned = states.reduce((a, s) => a + (s.def.kind === 'yearly' ? (shownLevel(s, saved) ? 1 : 0) : shownLevel(s, saved)), 0);
    return { states, saved, earned, rows: T.badges };
}
let baseAt = '';
const recentKeys = (saved, days = 7) => { const cut = new Date(Math.max(Date.now() - days * 864e5, baseAt ? Date.parse(baseAt) + 120000 : 0)).toISOString(); const out = []; Object.keys(saved).forEach((k) => Object.keys(saved[k]).forEach((l) => { if (saved[k][Number(l)] >= cut)
    out.push({ key: k, level: Number(l), at: saved[k][Number(l)] }); })); return out.sort((a, b) => b.at.localeCompare(a.at)); };
let latest = null;
const subs = new Set();
export function useBadges() { const [b, setB] = useState(latest); useEffect(() => { subs.add(setB); setB(latest); return () => { subs.delete(setB); }; }, []); return b; }
export function BadgeEngine({ onNew }) {
    const app = useApp(), pid = app.profileId, B = useBadgeData(), busy = useRef(false);
    useEffect(() => { db.meta('badgeBase:' + pid).then((v) => { baseAt = v || ''; }); }, [pid]);
    useEffect(() => { db.meta('opened:' + pid).then((v) => { const t = C.today(), list = v || []; if (!list.includes(t))
        db.setMeta('opened:' + pid, list.concat([t]).slice(-400)); }); }, [pid]);
    useEffect(() => {
        if (!prefsOf(app.profile).together)
            return;
        (async () => {
            const cur = await db.meta('together:' + pid);
            if (cur && Date.now() - Date.parse(cur.at) < 6 * 3600e3)
                return;
            const s = await db.meta('session');
            if (!s)
                return;
            try {
                const r = await sync.call({ action: 'together', token: s.token });
                if (r && r.ok)
                    await db.setMeta('together:' + pid, { at: new Date().toISOString(), counts: r.counts, partners: r.partners });
            }
            catch (e) { }
        })();
    }, [pid, prefsOf(app.profile).together]);
    const sig = B ? B.states.map((s) => s.def.key + s.level + ':' + s.years.join('.') + ':' + Math.round(s.prog * 100)).join('|') + '#' + B.rows.map((r) => r.id).join(',') + (prefsOf(app.profile).together ? 'T' : '') : '';
    useEffect(() => { latest = B; subs.forEach((f) => f(B)); }, [sig]);
    useEffect(() => { latest = null; return () => { latest = null; }; }, [pid]);
    useEffect(() => {
        if (!B || busy.current)
            return;
        const fresh = newlyEarned(B.states, B.saved);
        if (!fresh.length)
            return;
        busy.current = true;
        const first = !B.rows.length, now = new Date().toISOString();
        (async () => {
            if (first) {
                await db.setMeta('badgeBase:' + pid, now);
                baseAt = now;
            }
            for (const x of fresh)
                await db.save('badges', pid, { id: rowId(pid, x.key, x.level), key: x.key, level: x.level, earned_at: now });
            const q = (await db.meta('badgeUnseen:' + pid)) || [];
            await db.setMeta('badgeUnseen:' + pid, first ? [{ summary: true, items: fresh }] : q.concat(fresh));
            if (onNew)
                onNew();
            busy.current = false;
        })();
    }, [sig]);
    return null;
}
export function Celebration({ onDone }) {
    const app = useApp(), pid = app.profileId, q = useMeta('badgeUnseen:' + pid), B = useBadges();
    const [i, setI] = useState(0);
    if (!q || !q.length || !B)
        return null;
    const close = async () => { await db.setMeta('badgeUnseen:' + pid, []); onDone && onDone(); };
    const summary = q[0] && q[0].summary ? q[0].items : q.length > 3 && i >= 3 ? q.slice(3) : null;
    const conf = h("div", { className: "confetti", "aria-hidden": "true" }, Array.from({ length: 40 }, (_, k) => h("i", { key: k, style: { left: ((k * 53) % 100) + '%', animationDelay: ((k % 10) * 0.12) + 's', background: ['#F472B6', '#FDE047', '#38BDF8', '#A78BFA', '#34D399', '#FB923C'][k % 6] } })));
    if (summary) {
        const uniq = {};
        summary.forEach((x) => (uniq[x.key] = Math.max(uniq[x.key] || 0, x.level)));
        return h("div", { className: "cele", role: "dialog", "aria-modal": "true", "aria-label": "Badges earned" },
            conf,
            h("div", { className: "cele-k" }, q[0].summary ? 'WELCOME TO BADGES' : 'AND MORE'),
            h("div", { className: "cele-t" }, q[0].summary ? 'You’ve already earned ' + Object.keys(uniq).length + ' badge' + (Object.keys(uniq).length === 1 ? '' : 's') + '!' : Object.keys(uniq).length + ' more badge' + (Object.keys(uniq).length === 1 ? '' : 's')),
            h("div", { className: "cele-s" }, q[0].summary ? 'Your history counts. Here’s what you’ve done so far.' : ''),
            h("div", { className: "cele-grid" }, Object.keys(uniq).slice(0, 12).map((k) => { const s = B.states.find((x) => x.def.key === k); return h("div", { key: k },
                h(Medal, { s: s, saved: B.saved, size: 66, level: s.def.kind === 'yearly' ? 1 : uniq[k] }),
                h("span", null, s.def.name)); })),
            h("div", { className: "cele-b" },
                h("button", { className: "btn", onClick: () => { close(); app.nav('badges'); } }, "See all badges"),
                h("button", { className: "btn2 dk", onClick: close }, "Nice!")));
    }
    const x = q[i], s = B.states.find((y) => y.def.key === x.key);
    if (!s) {
        close();
        return null;
    }
    const def = s.def, lv = def.kind === 'yearly' ? 1 : x.level, nextStep = def.kind === 'count' && lv < def.steps.length ? def.steps[lv] : null;
    const more = i + 1 < Math.min(q.length, 4);
    const share = async () => { const text = 'I earned ' + def.name + (def.steps.length > 1 ? ' · ' + TIER_NAMES[TIERS[lv - 1]] : '') + ' in Chichay! ' + def.rule + '.'; try {
        if (navigator.share)
            await navigator.share({ text });
        else {
            await navigator.clipboard.writeText(text);
            app.toast('Copied, ready to paste');
        }
    }
    catch (e) { } };
    return h("div", { className: "cele", role: "dialog", "aria-modal": "true", "aria-label": 'New badge: ' + def.name },
        conf,
        h("div", { className: "cele-k" }, "NEW BADGE"),
        h("div", { className: "cele-m" },
            h(Medal, { s: s, saved: B.saved, size: 176, ribbon: true, glow: true, level: lv })),
        h("div", { className: "cele-t" }, def.name),
        h("div", { className: "cele-l" },
            def.kind === 'yearly' ? 'Gold · ' + x.level : levelLabel(def, lv),
            def.steps.length > 1 ? ' · ' + def.labels[lv - 1] : ''),
        h("div", { className: "cele-s" },
            def.rule,
            "."),
        nextStep != null ? h("div", { className: "cele-n" },
            h("div", { className: "xs" },
                "NEXT \u00B7 ",
                TIER_NAMES[TIERS[lv]].toUpperCase()),
            h("div", { className: "row between b" },
                h("span", null, def.labels[lv]),
                h("span", { className: "num" },
                    fmtVal(s),
                    " / ",
                    def.key === 'lakbay' ? C.fmt0(nextStep) : nextStep)),
            h("div", { className: "bar" },
                h("i", { style: { width: Math.min(100, (s.value / nextStep) * 100) + '%' } }))) : null,
        h("div", { className: "cele-b" },
            h("button", { className: "btn2 dk", onClick: share }, "Share"),
            h("button", { className: "btn", onClick: () => (more ? setI(i + 1) : close()) }, more ? 'Next' : 'Nice!')),
        q.length > 1 ? h("div", { className: "cele-c" },
            i + 1,
            " of ",
            q.length) : null);
}
export function BadgeSheet({ s, saved, onClose }) {
    if (!s)
        return h(Sheet, { open: false, onClose: onClose, title: "" }, null);
    const def = s.def, lv = shownLevel(s, saved), hidden = def.kind === 'secret' && !lv, have = saved[def.key] || {};
    return h(Sheet, { open: !!s, onClose: onClose, title: "" },
        h("div", { className: "bdh" },
            h(Medal, { s: s, saved: saved, size: 96, ribbon: true }),
            h("div", { className: "f1" },
                h("div", { className: "bdn" }, hidden ? 'Secret badge' : def.name),
                h("div", { className: "lbl sm b" }, lv ? (def.kind === 'yearly' ? 'Earned ' + Object.keys(have).sort().join(', ') : levelLabel(def, lv) + (have[lv] ? ' · earned ' + C.fmtDate(have[lv].slice(0, 10)) : '')) : hidden ? 'Hidden until you earn it' : 'Not earned yet'),
                h("div", { className: "sm", style: { marginTop: 6, lineHeight: 1.4 } }, hidden ? 'Hint: ' + def.hint : def.rule + '.'))),
        def.kind === 'count' && def.steps.length > 1 ? h("div", { className: "bdtiers" }, def.steps.map((st, i) => {
            const got = lv >= i + 1;
            return h("div", { key: i, className: got && lv === i + 1 ? 'on' : '' },
                h(Medal, { s: s, saved: saved, size: 44, level: got ? i + 1 : 0 }),
                h("b", null, TIER_NAMES[TIERS[i]]),
                h("span", null, def.labels[i]),
                h("span", null, got ? (have[i + 1] ? C.fmtDate(have[i + 1].slice(0, 10)) : 'earned') : s.level === i ? nextText(s) : ''));
        })) : null,
        !hidden && s.next != null && def.kind === 'count' ? h("div", { className: "card bdprog" },
            h("div", { className: "row between sm b" },
                h("span", null,
                    "Next: ",
                    def.labels[def.steps.indexOf(s.next)]),
                h("span", { className: "num" }, nextText(s))),
            h("div", { className: "bar" },
                h("i", { style: { width: s.prog * 100 + '%' } }))) : null,
        ['tandem', 'team', 'sabay', 'lakadtayo'].includes(def.key) ? h("div", { className: "lbl sm", style: { lineHeight: 1.5, marginTop: 12 } }, "Together badges need both of you to turn on \u201CShared badges\u201D in Me \u2192 Badges. Only the counts are shared, never what either of you ate or weighed.") : null,
        h("div", { className: "lbl sm", style: { lineHeight: 1.5, marginTop: 12 } }, "Badges are worked out from your own log on this phone and saved to your Sheet. They are never taken away."));
}
export function BadgesCard() {
    const app = useApp(), B = useBadges();
    const [open, setOpen] = useState(null);
    if (!B)
        return null;
    const rec = recentKeys(B.saved), recSet = new Set(rec.map((r) => r.key));
    const shown = B.states.filter((s) => shownLevel(s, B.saved) > 0).sort((a, b) => { const ra = recSet.has(a.def.key) ? 1 : 0, rb = recSet.has(b.def.key) ? 1 : 0; if (ra !== rb)
        return rb - ra; return shownLevel(b, B.saved) - shownLevel(a, B.saved); }).slice(0, 4);
    const near = almostThere(B.states, 2);
    return h(Fragment, null,
        h("button", { className: "card bcard", onClick: () => app.nav('badges'), "aria-label": 'Badges: ' + B.earned + ' of ' + TOTAL_LEVELS + ' earned. See all' },
            h("div", { className: "row between" },
                h("span", { className: "sb", style: { fontSize: 15 } }, "Badges"),
                h("span", { className: "link" }, "See all \u203A")),
            h("div", { className: "lbl sm" },
                B.earned,
                " of ",
                TOTAL_LEVELS,
                " earned",
                rec.length ? ' · ' + rec.length + ' new this week' : ''),
            shown.length ? h("div", { className: "bgrid4" }, shown.map((s) => h("div", { key: s.def.key },
                h(Medal, { s: s, saved: B.saved, size: 60, isNew: recSet.has(s.def.key) }),
                h("b", null, s.def.name),
                h("span", null, levelLabel(s.def, shownLevel(s, B.saved)))))) : h("div", { className: "lbl sm", style: { marginTop: 8 } }, "Log your first food to earn Silog Starter.")),
        near.length ? h("div", { className: "card" },
            h("div", { className: "sb", style: { fontSize: 15, marginBottom: 4 } }, "Almost there"),
            near.map((s) => h("button", { key: s.def.key, className: "nx", onClick: () => setOpen(s) },
                h(Medal, { s: s, saved: B.saved, size: 40, level: 0 }),
                h("div", { className: "f1" },
                    h("div", { className: "sm b" },
                        s.def.name,
                        " \u00B7 ",
                        TIER_NAMES[TIERS[s.level]]),
                    h("div", { className: "lbl xs" }, nextText(s))),
                h("span", { className: "npill" },
                    Math.round(s.prog * 100),
                    "%")))) : null,
        h(BadgeSheet, { s: open, saved: B.saved, onClose: () => setOpen(null) }));
}
export function TopMedals() {
    const B = useBadges();
    if (!B)
        return null;
    const top = B.states.filter((s) => shownLevel(s, B.saved) > 0).sort((a, b) => shownLevel(b, B.saved) - shownLevel(a, B.saved)).slice(0, 4);
    if (!top.length)
        return null;
    return h("div", { className: "topmed" },
        top.map((s) => h(Medal, { key: s.def.key, s: s, saved: B.saved, size: 30 })),
        h("span", null,
            B.earned,
            " badge",
            B.earned === 1 ? '' : 's'));
}
export function BadgeCount({ onClick }) {
    const B = useBadges();
    if (!B)
        return null;
    const best = B.states.filter((s) => shownLevel(s, B.saved) > 0).sort((a, b) => shownLevel(b, B.saved) - shownLevel(a, B.saved))[0];
    return h("button", { className: "pill bpill", onClick: onClick, "aria-label": B.earned + ' badges. Open badges' },
        best ? h(Medal, { s: best, saved: B.saved, size: 18 }) : h(Icon, { d: I.star, size: 14 }),
        h("span", { className: "num" }, B.earned));
}
export function Badges() {
    const app = useApp(), B = useBadges(), p = prefsOf(app.profile);
    const [f, setF] = useState('all');
    const [open, setOpen] = useState(null);
    if (!B)
        return null;
    const rec = new Set(recentKeys(B.saved).map((r) => r.key));
    const list = (cat) => B.states.filter((s) => s.def.cat === cat && (f === 'all' || (f === 'earned' ? shownLevel(s, B.saved) > 0 : s.def.kind === 'count' && s.next != null && s.prog > 0)));
    return h("div", { className: "col gap12" },
        h("div", { className: "row between" },
            h("div", { className: "chipsrow" }, [['all', 'All'], ['earned', 'Earned'], ['next', 'Next up']].map(([k, l]) => h("button", { key: k, className: f === k ? 'on' : '', "aria-pressed": f === k, onClick: () => setF(k) }, l))),
            h("span", { className: "pill num" },
                B.earned,
                " / ",
                TOTAL_LEVELS)),
        CATS.map((cat) => {
            const items = list(cat);
            if (!items.length)
                return null;
            return h("div", { key: cat },
                h("div", { className: "megl" }, cat),
                h("div", { className: "bgrid" }, items.map((s) => {
                    const lv = shownLevel(s, B.saved), hidden = s.def.kind === 'secret' && !lv;
                    return h("button", { key: s.def.key, className: "bcell", onClick: () => setOpen(s), "aria-label": (hidden ? 'Secret badge' : s.def.name) + ', ' + (lv ? levelLabel(s.def, lv) : 'not earned yet') },
                        h(Medal, { s: s, saved: B.saved, size: 66, isNew: rec.has(s.def.key) }),
                        h("b", null, hidden ? '???' : s.def.name),
                        h("span", null, lv ? (s.def.kind === 'yearly' ? s.years.join(', ') || 'Earned' : levelLabel(s.def, lv)) : hidden ? 'Secret' : s.def.kind === 'count' && s.next != null ? nextText(s) : s.def.kind === 'yearly' ? 'Once a year' : ''));
                })));
        }),
        h("div", { className: "card col gap8" },
            h("div", { className: "row between" },
                h("div", { className: "f1" },
                    h("div", { className: "sb" }, "Celebrations"),
                    h("div", { className: "lbl sm" }, "Full-screen moment when you earn a badge")),
                h(Switch, { on: p.celebrate !== false, label: "Badge celebrations", onToggle: () => setPref(app, 'celebrate', p.celebrate === false) })),
            h("div", { className: "row between" },
                h("div", { className: "f1" },
                    h("div", { className: "sb" }, "Shared badges"),
                    h("div", { className: "lbl sm" }, "Tandem, Team Chichay, Sabay Kain and Lakad Tayo. Both profiles must turn this on. Only counts are shared.")),
                h(Switch, { on: !!p.together, label: "Shared badges", onToggle: () => setPref(app, 'together', !p.together) }))),
        h("div", { className: "lbl sm", style: { textAlign: 'center', lineHeight: 1.5 } }, "Worked out from your own log on this phone. Badges are never taken away, and none rewards eating less or losing weight fast."),
        h(BadgeSheet, { s: open, saved: B.saved, onClose: () => setOpen(null) }));
}
export { BADGES, badgeDef, EXPLORE };
