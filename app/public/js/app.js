import { h, useState, useEffect, createRoot } from './react.js';
import * as db from './db.js';
import * as sync from './sync.js';
import { useApp, AppCtx, parseUnits, useRows } from './store.js';
import { Icon, I, useToast } from './ui.js';
import { Avatar, themeClass } from './theme.js';
import { LogSheet, QuickAdd, Label } from './screens/log.js';
import { HealthSettings } from './screens/health.js';
import { Scan } from './screens/scan.js';
import { Photo } from './screens/photo.js';
import * as HL from './health.js';
import * as NT from './notify.js';
import { today } from './calc.js';
import { Setup } from './screens/setup.js';
import { Home } from './screens/home.js';
import { Diary } from './screens/diary.js';
import { Library, AddFood, FoodEditor, Recipe } from './screens/food.js';
import { Weight, Body } from './screens/body.js';
import { Water } from './screens/water.js';
import { Targets, Calculator } from './screens/targets.js';
import { Profile, ProfileEdit, Units, Privacy, ProfilePicture, Appearance } from './screens/profile.js';
import { Reminders } from './screens/reminders.js';
import { Analytics } from './screens/analytics.js';
import { Activity, Sleep } from './screens/activity.js';
import { StressScreen } from './screens/stressscr.js';
import { Plan } from './screens/plan.js';
import { Tour, TOUR_KEY } from './tour.js';
import { Foods, FoodDetail } from './screens/foods.js';
import { Badges, BadgeEngine, Celebration, BadgeCount, EXPLORE } from './screens/badges.js';
import { prefsOf } from './store.js';
const SCREENS = {
    home: [Home, 'Today', 'home'], diary: [Diary, 'Food log', 'diary'], plan: [Plan, 'Meal plan', 'diary'], library: [Library, 'Food library', 'diary'], add: [AddFood, 'Add food', 'diary'], food: [FoodEditor, 'Food', 'diary'], recipe: [Recipe, 'Recipe calculator', 'diary'],
    label: [Label, 'Nutrition label', 'diary'], quick: [QuickAdd, 'Quick add', 'diary'], scan: [Scan, 'Scan barcode', 'diary'], photo: [Photo, 'Photo estimate', 'diary'],
    activity: [Activity, 'Steps', 'trends'], sleep: [Sleep, 'Sleep', 'trends'], stress: [StressScreen, 'Stress', 'trends'], weight: [Weight, 'Weight', 'trends'], body: [Body, 'Body', 'trends'], analytics: [Analytics, 'Trends', 'trends'],
    water: [Water, 'Water', 'home'], profile: [Profile, 'Me', 'profile'], profileEdit: [ProfileEdit, 'Personal details', 'profile'], targets: [Targets, 'Daily targets', 'profile'], calc: [Calculator, 'Calorie calculator', 'profile'],
    units: [Units, 'Units', 'profile'], appearance: [Appearance, 'Appearance', 'profile'], privacy: [Privacy, 'Privacy and data', 'profile'], reminders: [Reminders, 'Reminders', 'profile'], avatar: [ProfilePicture, 'Profile picture', 'profile'], health: [HealthSettings, 'Watch and health data', 'profile'], badges: [Badges, 'Badges', 'profile'], foods: [Foods, 'Foods', 'diary'], fooddetail: [FoodDetail, 'Food', 'diary'],
};
const tabOf = (screen) => { const x = SCREENS[screen]; const t = x ? x[2] : 'home'; return t === 'trends' ? 'analytics' : t; };
const ROOTS = { home: 1, diary: 1, plan: 1, foods: 1, analytics: 1, profile: 1, activity: 1, sleep: 1, stress: 1, weight: 1, body: 1 };
const TABS = [['home', I.home, 'Today'], ['diary', I.book, 'Log'], ['', '', ''], ['analytics', I.chart, 'Trends'], ['profile', I.user, 'Me']];
function SyncPill() {
    const [s, setS] = useState({ status: 'idle', pending: 0 });
    useEffect(() => sync.onSync(setS), []);
    const col = s.status === 'error' ? 'var(--red)' : s.status === 'offline' ? 'var(--amber)' : s.status === 'syncing' || s.pending ? 'var(--mut)' : 'var(--green)';
    const short = s.status === 'syncing' ? 'Syncing' : s.status === 'offline' ? 'Offline' : s.status === 'error' ? 'Retry' : s.pending ? s.pending + ' waiting' : 'Saved';
    const txt = s.status === 'syncing' ? 'Syncing…' : s.status === 'offline' ? `Offline · ${s.pending} waiting` : s.status === 'error' ? 'Sync problem: ' + (s.message || '') : s.pending ? `${s.pending} waiting to sync` : 'All changes saved';
    const app = useApp();
    const tap = async () => { await sync.syncNow(); const st = await new Promise((r) => { const off = sync.onSync((x) => { r(x); }); off(); }); const rej = (st.status === 'idle' && st.pending ? await db.meta('syncRejected') : null) || []; app.toast(st.status === 'idle' ? (st.pending ? st.pending + ' change(s) still waiting' + (rej.length ? '. Your Sheet refused ' + rej.length + ': ' + Array.from(new Set(rej.map((r) => r.table + ' (' + r.reason + ')'))).slice(0, 3).join(', ') + '. If you recently updated Code.gs, deploy it as a New version.' : '') : 'All changes saved to your Sheet') : st.status === 'offline' ? 'Can\'t reach your Sheet. Changes are kept on this phone and will sync when it can.' : 'Sync problem: ' + (st.message || 'unknown')); };
    const kind = s.status === 'error' ? 'err' : s.status === 'offline' ? 'off' : s.status === 'syncing' ? 'run' : s.pending ? 'wait' : 'ok';
    const C2 = { ok: 'var(--green)', run: 'var(--blue, #2563EB)', wait: 'var(--amber)', off: 'var(--mut)', err: 'var(--red)' };
    const mark = { ok: h("path", { d: "M9.5 13l2 2 3.5-3.5" }), run: h("path", { d: "M12 10v5M9.5 12.5L12 10l2.5 2.5" }), wait: null, off: h("path", { d: "M4 4l16 16" }), err: h("path", { d: "M12 10v3M12 15.5h.01" }) };
    void col;
    void short;
    return h("button", { className: 'syncic s-' + kind, onClick: tap, "aria-label": txt + '. Sync now', title: txt },
        h("svg", { width: "20", height: "20", viewBox: "0 0 24 24", fill: "none", stroke: C2[kind], strokeWidth: "2.2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
            h("path", { d: "M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z" }),
            mark[kind]),
        kind === 'wait' || (kind === 'off' && s.pending) ? h("span", { className: "syncn" }, s.pending) : null);
}
function Shell({ session, onSignOut }) {
    const [stack, setStack] = useState([{ screen: 'home', params: {} }]);
    const [date, setDate] = useState(today());
    const [log, setLog] = useState({ open: false });
    const [anim, setAnim] = useState('pg-in');
    const [toastEl, toast] = useToast();
    const [headX, setHeadX] = useState(null);
    const [tour, setTour] = useState(false);
    useEffect(() => { let off = false; setTimeout(() => Promise.all([db.meta(TOUR_KEY(session.profileId)), db.all('diary', session.profileId)]).then(([v, d]) => { if (!off && !v && !(d || []).length && !window.__noTour)
        setTour(true); }), 900); const h2 = () => setTour(true); window.addEventListener('chichay-tour', h2); return () => { off = true; window.removeEventListener('chichay-tour', h2); }; }, []);
    const [, setTick] = useState(0);
    const profiles = useRows('profiles', session.profileId);
    const profile = (profiles || []).find((p) => p.id === session.profileId) || { id: session.profileId, name: session.name };
    const cur = stack[stack.length - 1];
    const [Comp, title, tab] = SCREENS[cur.screen] || SCREENS.home;
    useEffect(() => { document.body.className = themeClass(profile); const m = document.querySelector('meta[name=theme-color]'); if (m)
        m.setAttribute('content', getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#F7F6F3'); }, [profile.theme, profile.accent]);
    useEffect(() => { if (profile.theme !== 'auto' || typeof matchMedia !== 'function')
        return; const mq = matchMedia('(prefers-color-scheme: dark)'); const f = () => { document.body.className = themeClass(profile); setTick((t) => t + 1); }; mq.addEventListener ? mq.addEventListener('change', f) : mq.addListener(f); return () => (mq.removeEventListener ? mq.removeEventListener('change', f) : mq.removeListener(f)); }, [profile.theme, profile.accent]);
    useEffect(() => { const m = document.querySelector('.main'); if (m)
        m.scrollTop = 0; }, [cur.screen]);
    useEffect(() => { NT.refreshLocal(session.profileId); }, [session.profileId]);
    useEffect(() => { let t = null; const off = db.onChange((tb) => { if (tb !== 'diary')
        return; clearTimeout(t); t = setTimeout(() => NT.refreshLocal(session.profileId), 3000); }); return () => { clearTimeout(t); off(); }; }, [session.profileId]);
    useEffect(() => { if (!HL.isNative())
        return; HL.autoSync(session.profileId); const f = () => { if (document.visibilityState === 'visible')
        HL.autoSync(session.profileId); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [session.profileId]);
    const app = {
        profileId: session.profileId, name: profile.name || session.name, profile, units: parseUnits(profile), date, setDate,
        screen: cur.screen, params: cur.params,
        nav: (screen, params = {}) => {
            setLog({ open: false });
            setHeadX(null);
            if (EXPLORE.includes(screen))
                db.meta('explored:' + session.profileId).then((v) => { const l = v || []; if (!l.includes(screen))
                    db.setMeta('explored:' + session.profileId, l.concat([screen])); });
            const root = ROOTS[screen] && !params.keep;
            if (root) {
                const order = ['home', 'diary', 'analytics', 'profile'];
                const a = order.indexOf(tabOf(stack[0].screen)), b = order.indexOf(tabOf(screen));
                setAnim(a < 0 || b < 0 || a === b ? 'pg-in' : b > a ? 'pg-tabR' : 'pg-tabL');
            }
            else
                setAnim('pg-fwd');
            setStack((s) => (root ? [{ screen, params }] : s.concat([{ screen, params }])));
        },
        back: () => { setHeadX(null); setAnim('pg-back'); setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)); },
        save: (t, row) => db.save(t, session.profileId, row),
        patchProfile: async (fields) => { const cur = (await db.getRow('profiles', session.profileId)) || { id: session.profileId, name: session.name }; return db.save('profiles', session.profileId, { ...cur, ...fields }); }, remove: (t, row) => db.remove(t, session.profileId, row), toast, signOut: onSignOut,
        openLog: (meal) => setLog({ open: true, meal }),
        setHead: (el) => setHeadX(() => el), toastAction: (msg, label, fn) => toast({ msg, label, fn }),
    };
    const go = (s) => app.nav(s);
    const isHome = cur.screen === 'home' && stack.length === 1;
    const hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    return h(AppCtx.Provider, { value: app },
        h("div", { className: "shell" },
            h("header", { className: "top" },
                stack.length > 1 ? h("button", { className: "ib2", "aria-label": "Back", onClick: app.back },
                    h(Icon, { d: I.left, size: 22 })) : isHome ? h(Avatar, { value: profile.avatar, name: app.name, size: 42, ring: true, onClick: () => go('profile'), label: "Me" }) : null,
                isHome ? h("div", { className: "f1", style: { minWidth: 0 } },
                    h("div", { className: "hsm" },
                        greet,
                        " \u00B7 ",
                        new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })),
                    h("h1", { style: { fontSize: 20 } },
                        "Hi, ",
                        app.name)) : h("h1", null, title),
                isHome ? h(BadgeCount, { onClick: () => go('badges') }) : null,
                headX,
                h(SyncPill, null),
                !isHome && stack.length === 1 && tab !== 'profile' ? h(Avatar, { value: profile.avatar, name: app.name, size: 36, onClick: () => go('profile'), label: "Me" }) : null),
            h("main", { className: "main" },
                h("div", { className: 'pg ' + anim, key: stack.length + ':' + cur.screen + JSON.stringify(cur.params) },
                    h(Comp, null))),
            h("nav", { className: 'tabs t' + Math.max(0, TABS.findIndex((x) => x[0] && (x[0] === 'analytics' ? 'trends' : x[0]) === tab)) + (log.open ? ' fabopen' : ''), "aria-label": "Main" },
                h("span", { className: "tabglow", "aria-hidden": "true" }),
                TABS.map(([k, d, l]) => k ? h("button", { key: k, className: 'tb' + (tab === (k === 'analytics' ? 'trends' : k) ? ' on' : ''), onClick: () => go(k), "aria-current": tab === (k === 'analytics' ? 'trends' : k) ? 'page' : undefined },
                    h(Icon, { d: d, size: 22 }),
                    l)
                    : h("button", { key: "fab", className: "tb", onClick: () => app.openLog(), "aria-label": "Log food or a measurement" },
                        h("span", { className: "fab" },
                            h(Icon, { d: I.plus, size: 26 }))))),
            h(LogSheet, { open: log.open, meal: log.meal, onClose: () => setLog({ open: false }) }),
            toastEl,
            tour && stack[stack.length - 1].screen === 'home' ? h(Tour, { pid: session.profileId, onDone: () => setTour(false) }) : null,
            h(BadgeEngine, null),
            !tour && isHome && prefsOf(profile).celebrate !== false && !window.__noCelebrate ? h(Celebration, null) : null));
}
function Root() {
    const [ready, setReady] = useState(false);
    const [session, setSession] = useState(null);
    const load = async () => { await sync.loadConfig(); const s = await db.meta('session'); setSession(s || null); setReady(true); if (s)
        sync.syncNow(); };
    useEffect(() => { document.body.className = 't-light g-aurora'; load(); sync.startAutoSync(); const off = sync.onSync((st) => { if (st.status === 'signed_out')
        db.meta('session').then((s) => { if (!s)
            setSession(null); }); }); return off; }, []);
    if (!ready)
        return h("div", { className: "empty" }, "Loading\u2026");
    if (!session)
        return h(Setup, { onSignedIn: load });
    return h(Shell, { key: session.profileId, session: session, onSignOut: async () => { try {
            await sync.call({ action: 'logout', token: session.token });
        }
        catch (e) { } await db.setMeta('session', null); setSession(null); } });
}
createRoot(document.getElementById('root')).render(h(Root, null));
if ('serviceWorker' in navigator && location.protocol === 'https:' && !HL.isNative()) {
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) {
        reloaded = true;
        location.reload();
    } });
    navigator.serviceWorker.register('./sw.js').then((r) => { document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible')
        r.update().catch(() => { }); }); }).catch(() => { });
}
