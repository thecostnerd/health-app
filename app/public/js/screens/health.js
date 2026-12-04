import { h, Fragment, useState, useEffect } from '../react.js';
import { useApp, useRows } from '../store.js';
import { Icon, I, Sheet } from '../ui.js';
import * as db from '../db.js';
import * as sync from '../sync.js';
import * as HL from '../health.js';
import * as C from '../calc.js';
import * as HI from '../healthimport.js';
import * as HB from '../bodyreadings.js';
const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
function ago(iso) {
    if (!iso)
        return 'never';
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
    return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : C.fmtDate(iso.slice(0, 10));
}
function useHealthState() {
    const app = useApp(), pid = app.profileId;
    const [st, setSt] = useState({ ready: false });
    const load = async () => setSt({ ready: true, avail: await HL.availability(), on: !!(await db.meta(HL.enabledKey(pid))), last: (await db.meta(HL.lastKey(pid))) || '' });
    useEffect(() => { load(); }, [pid]);
    return [st, load];
}
export function HealthCard({ what }) {
    const app = useApp();
    const [st, load] = useHealthState();
    const [busy, setBusy] = useState(false);
    if (!st.ready)
        return null;
    const run = async () => { setBusy(true); try {
        if (!st.on || await HL.needsReauth(app.profileId))
            await HL.connect(app.profileId);
        const s = await HL.syncHealth(app.profileId);
        app.toast(s.errors.length ? 'Synced with gaps: ' + s.errors[0] : 'Synced ' + pl(s.stepDays, 'day') + ' of activity, ' + pl(s.sleepNights, 'night') + ' of sleep' + (s.stressDays ? ', ' + pl(s.stressDays, 'stress day') : ''));
    }
    catch (e) {
        app.toast('Couldn\'t read ' + HL.NAME() + ': ' + String(e && e.message || e));
    }
    finally {
        setBusy(false);
        load();
    } };
    if (!HL.isNative())
        return h("button", { className: "quick", onClick: () => app.nav('health') },
            h("span", { className: "qi", style: { background: 'var(--accSoft)', color: 'var(--acc)' } },
                h(Icon, { d: I.watch, size: 18 })),
            h("span", { className: "f1" },
                h("b", null,
                    "Get ",
                    what,
                    " from your watch"),
                h("span", null, "iPhone: an iPhone Shortcut sends it here. Android: the installed app. Tap to set up.")),
            h(Icon, { d: I.right, size: 18 }));
    if (!st.avail || !st.avail.available)
        return h("button", { className: "quick", onClick: () => app.nav('health') },
            h("span", { className: "qi", style: { background: '#FEF3C7', color: '#D97706' } },
                h(Icon, { d: I.watch, size: 18 })),
            h("span", { className: "f1" },
                h("b", null,
                    HL.NAME(),
                    " isn't available"),
                h("span", null, st.avail && st.avail.reason ? st.avail.reason : 'Tap for details')),
            h(Icon, { d: I.right, size: 18 }));
    return h("div", { className: "quick", style: { cursor: 'default' } },
        h("span", { className: "qi", style: { background: 'var(--accSoft)', color: 'var(--acc)' } },
            h(Icon, { d: I.watch, size: 18 })),
        h("span", { className: "f1" },
            h("b", null, st.on ? HL.NAME() + ' connected' : 'Connect ' + HL.NAME()),
            h("span", null, st.on ? 'Last synced ' + ago(st.last) : what + ' from your watch, read once you allow it')),
        h("button", { className: "chip s", disabled: busy, onClick: run }, busy ? 'Syncing…' : st.on ? 'Sync now' : 'Connect'));
}
function HeartRateCard({ native, plat }) {
    const app = useApp(), rows = useRows('stress_daily', app.profileId) || [], scored = rows.filter((r) => !r.deleted && r.score !== '' && r.score != null).length;
    return h("div", { className: "card col gap12 hrcard" },
        h("div", { className: "row", style: { gap: 12 } },
            h("span", { className: "av", style: { background: '#CCFBF1', color: '#0F766E' } },
                h(Icon, { d: I.heart })),
            h("div", { className: "f1" },
                h("div", { className: "h2", style: { fontSize: 16 } }, "Heart rate for the stress score"),
                h("div", { className: "lbl sm" },
                    scored ? scored + ' days scored so far' : 'No heart rate yet',
                    " \u00B7 needs 7 days to learn your usual"))),
        native ? h("div", { className: "sm", style: { lineHeight: 1.55 } },
            "This phone reads heart rate when you tap ",
            h("b", null, "Sync now"),
            " below (allow heart rate when asked). The first sync reads the last 30 days; ",
            h("b", null, "Re-read 60 days"),
            " fills in older days.") : h(Fragment, null,
            h("div", { className: "hrstep" },
                h("b", null, "iPhone + Apple Watch"),
                h("ol", null,
                    h("li", null,
                        "On the iPhone, open ",
                        h("b", null, "Health"),
                        " \u2192 your picture \u2192 ",
                        h("b", null, "Export All Health Data"),
                        " \u2192 save ",
                        h("i", null, "export.zip"),
                        " to Files."),
                    h("li", null,
                        "Here: ",
                        h("b", null, "Import Apple Health history"),
                        " (below) \u2192 pick the file \u2192 tick ",
                        h("b", null, "Heart rate \u2192 stress scores"),
                        " \u2192 Import."),
                    h("li", null,
                        "This fills in up to 60 past days. To keep it current, use the installed iPhone app (",
                        h("b", null, "Me \u2192 Watch & health \u2192 Sync now"),
                        ") or import again every week or two. The Shortcut can\u2019t send heart rate."))),
            h("div", { className: "hrstep" },
                h("b", null, "Samsung + Garmin"),
                h("ol", null,
                    h("li", null,
                        "Garmin Connect \u2192 Settings \u2192 Connected apps \u2192 ",
                        h("b", null, "Health Connect"),
                        " \u2192 allow ",
                        h("b", null, "Heart rate"),
                        "."),
                    h("li", null,
                        "Open the installed ",
                        h("b", null, "Chichay Android app"),
                        " (not this browser) \u2192 ",
                        h("b", null, "Me \u2192 Watch & health \u2192 Sync now"),
                        " \u2192 allow heart rate."),
                    h("li", null,
                        "The first sync reads the last 30 days of heart rate. If you had synced before, tap ",
                        h("b", null, "Re-read 60 days"),
                        " once."))),
            h("div", { className: "lbl xs", style: { lineHeight: 1.5 } }, "There\u2019s no Sync now button here because a browser can\u2019t read Apple Health or Health Connect; only the installed apps (or the import) can.")));
}
export function HealthSettings() {
    const app = useApp(), pid = app.profileId;
    const [st, load] = useHealthState();
    const [busy, setBusy] = useState(false), [res, setRes] = useState(null), [tok, setTok] = useState(''), [err, setErr] = useState(''), [open, setOpen] = useState('');
    const plat = HL.platform();
    const act = useRows('activity_daily', pid) || [], slp = useRows('sleep_daily', pid) || [], str = useRows('stress_daily', pid) || [], wts = useRows('weights', pid) || [], meas = useRows('measures', pid) || [];
    const doSync = async (days) => { setBusy(true); setErr(''); try {
        if (!st.on || await HL.needsReauth(pid))
            await HL.connect(pid);
        setRes(await HL.syncHealth(pid, days ? { days } : {}));
    }
    catch (e) {
        setErr(String(e && e.message || e));
    }
    finally {
        setBusy(false);
        load();
    } };
    const makeToken = async () => { setErr(''); try {
        const s = await db.meta('session');
        const r = await sync.call({ action: 'shortcutToken', token: s && s.token });
        if (!r.ok)
            throw new Error(r.error);
        setTok(r.token);
    }
    catch (e) {
        setErr('Couldn\'t create the code: ' + String(e && e.message || e));
    } };
    const copy = (t) => { try {
        navigator.clipboard.writeText(t);
        app.toast('Copied');
    }
    catch (e) {
        app.toast('Select and copy it by hand');
    } };
    if (!st.ready)
        return null;
    const live = (xs) => xs.filter((r) => !r.deleted);
    const lastOf = (xs, ok) => live(xs).filter(ok).map((r) => String(r.date)).sort().pop() || '';
    const since = (d) => { if (!d)
        return 'none yet'; const n = C.daysBetween(d, C.today()); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 7 ? n + ' days ago' : C.fmtDate(d); };
    const fresh = (d) => !!d && C.daysBetween(d, C.today()) <= 2;
    const dSteps = lastOf(act, (r) => Number(r.steps) > 0), dSleep = lastOf(slp, (r) => Number(r.asleep_min) > 0), dHr = lastOf(str, (r) => r.score !== '' && r.score != null), dW = lastOf(wts, () => true), dBf = lastOf(meas, (r) => r.site === 'body_fat');
    const srcs = new Set(live(act).concat(live(slp)).map((r) => String(r.source || '')));
    const usesShortcut = srcs.has('shortcut'), usesImport = srcs.has('apple_health'), usesScale = !!dBf;
    const chips = [['Steps', dSteps, I.walk || I.bolt], ['Sleep', dSleep, I.moon], ['Heart rate', dHr, I.heart], ['Weight', dW, I.scale]];
    const ways = [];
    ways.push(['app', HL.isNative() ? HL.NAME() : 'Chichay phone app', HL.isNative() ? (st.on ? 'Reads steps, sleep, heart rate and scale readings' : 'Allow it once to read your watch data') : 'Android: reads Health Connect (Garmin, Samsung). iPhone: Apple Health.', I.watch, !!(HL.isNative() && st.on), true]);
    ways.push(['shortcut', 'iPhone Shortcut', 'Sends today’s steps and sleep from the web app', I.bolt, usesShortcut, plat !== 'android']);
    ways.push(['import', 'Apple Health history', 'Fill in past months from an export file', I.down || I.cal, usesImport, plat !== 'android']);
    ways.push(['scale', 'Smart scale', 'Weight and body fat from Eufy and others', I.scale, usesScale, true]);
    const helpRows = [['hr', 'Heart rate for the stress score'], ...(plat !== 'android' ? [['numbers', 'Numbers different from the Health app?']] : []), ...(plat !== 'ios' ? [['garmin', 'Garmin steps counted twice or missing?']] : [])];
    const anyFresh = [dSteps, dSleep, dHr, dW].some(fresh);
    return h("div", { className: "col gap12" },
        h("div", { className: "card col gap12 hstat" },
            h("div", { className: "row", style: { gap: 12 } },
                h("span", { className: "av", style: { background: anyFresh ? 'color-mix(in srgb,var(--green) 16%,transparent)' : 'var(--soft)', color: anyFresh ? 'var(--green)' : 'var(--mut)' } },
                    h(Icon, { d: I.watch })),
                h("div", { className: "f1" },
                    h("div", { className: "h2", style: { fontSize: 16 } }, anyFresh ? 'Data is coming in' : dSteps || dSleep || dW ? 'Nothing new lately' : 'No watch data yet'),
                    h("div", { className: "lbl sm" }, HL.isNative() ? (st.avail.available ? (st.on ? 'Last synced ' + ago(st.last) : 'Not connected on this phone') : HL.NAME() + ' isn’t available: ' + (st.avail.reason || 'unknown reason')) : 'Arrives through the phone app, Shortcut or import below'))),
            h("div", { className: "hchips" }, chips.map(([l, d, ic]) => h("div", { key: l, className: 'hchip' + (fresh(d) ? ' ok' : d ? '' : ' none') },
                h(Icon, { d: ic, size: 15 }),
                h("b", null, l),
                h("span", null, since(d))))),
            HL.isNative() && st.avail.available ? h("div", { className: "grid2" },
                h("button", { className: "btn", disabled: busy, onClick: () => doSync() }, busy ? 'Reading…' : st.on ? 'Sync now' : 'Connect'),
                st.on ? h("button", { className: "btn2", disabled: busy, onClick: () => doSync(60) }, "Re-read 60 days") : h("span", null)) : null,
            res ? h("div", { className: "sm", "aria-live": "polite" },
                "Read ",
                pl(res.days, 'day'),
                ": activity on ",
                pl(res.stepDays, 'day'),
                ", sleep on ",
                pl(res.sleepNights, 'night'),
                res.scale ? ', ' + pl(res.scale, 'new scale reading') : '',
                res.stressDays ? ', stress score on ' + pl(res.stressDays, 'day') : '',
                ".",
                res.errors.length ? ' Some data couldn\'t be read: ' + res.errors.join('; ') : '') : null,
            err ? h("div", { className: "err" }, err) : null),
        h("div", { className: "lbl sm sb", style: { margin: '4px 4px -4px' } }, "Ways to connect"),
        h("div", { className: "card list" }, ways.filter((w) => w[5]).map(([k, t, sub, ic, on]) => h("button", { key: k, className: "li", onClick: () => setOpen(k) },
            h("span", { className: "av", style: { background: on ? 'var(--accSoft)' : 'var(--soft)', color: on ? 'var(--acc)' : 'var(--mut)' } },
                h(Icon, { d: ic })),
            h("span", { className: "f1", style: { textAlign: 'left' } },
                h("span", { className: "row", style: { gap: 6 } },
                    h("b", { style: { fontWeight: 600 } }, t),
                    h("span", { className: 'htag' + (on ? ' on' : '') }, on ? 'In use' : 'Set up')),
                h("span", { className: "lbl xs", style: { display: 'block', marginTop: 2 } }, sub)),
            h(Icon, { d: I.right, size: 18 })))),
        h("div", { className: "lbl sm sb", style: { margin: '4px 4px -4px' } }, "Help"),
        h("div", { className: "card list" }, helpRows.map(([k, t]) => h("button", { key: k, className: "li", onClick: () => setOpen(k) },
            h("span", { className: "f1", style: { textAlign: 'left' } }, t),
            h(Icon, { d: I.right, size: 18 })))),
        h(Sheet, { open: open === 'app', onClose: () => setOpen(''), title: HL.isNative() ? HL.NAME() : 'Phone app' }, HL.isNative() ? h("div", { className: "col gap12" },
            plat === 'android' ? h("div", { className: "col gap8" },
                h("div", { className: "lbl sm", style: { lineHeight: 1.5 } },
                    h("b", null, "For Garmin:"),
                    " in the Garmin Connect app, turn on Health Connect sharing (Settings \u2192 Connected apps \u2192 Health Connect). Then, in Health Connect, put ",
                    h("b", null, "Garmin Connect first"),
                    " under Data and access \u2192 Steps (and Sleep) \u2192 Data sources and priority, so the phone's own step counter isn't counted instead."),
                h("button", { className: "btn2", onClick: () => HL.plug().openHealthConnectSettings() }, "Open Health Connect settings")) : h("div", { className: "lbl sm", style: { lineHeight: 1.5 } }, "Apple Watch data comes through the Health app. To change what this app may read: Health app \u2192 your picture \u2192 Apps \u2192 Chichay. The app reads when you open it, and again after 10 minutes in use."),
            st.on ? h("button", { className: "link", style: { alignSelf: 'flex-start' }, onClick: async () => { await HL.disconnect(pid); load(); } }, "Stop syncing on this phone") : null) : h("div", { className: "col gap8" },
            h("div", { className: "sm", style: { lineHeight: 1.55 } },
                "A browser can't read Apple Health or Health Connect directly. Two ways in:",
                h("ul", { style: { margin: '6px 0 0', paddingLeft: 18 } },
                    h("li", null,
                        h("b", null, "iPhone + Apple Watch:"),
                        " the iPhone Shortcut (in Ways to connect) sends today's steps, active energy and sleep to your Sheet."),
                    h("li", null,
                        h("b", null, "Samsung + Garmin:"),
                        " the Android app (APK) reads Health Connect, which Garmin Connect writes to.")),
                "Either way it lands in your Sheet, and this app shows it after its next sync."))),
        h(Sheet, { open: open === 'shortcut', onClose: () => setOpen(''), title: "iPhone Shortcut" },
            h("div", { className: "col gap8" },
                h("div", { className: "sm", style: { lineHeight: 1.55 } }, "An iPhone Shortcut can send today's steps, active energy and last night's sleep straight to your Sheet. It only works while the iPhone is unlocked, so run it from an automation like \"when I open the Health app\". The README (Phase 5 setup, step D) has the step-by-step recipe."),
                !tok ? h("button", { className: "btn2", onClick: makeToken },
                    h(Icon, { d: I.bolt, size: 18 }),
                    "Create a Shortcut code") : h("div", { className: "col gap8" },
                    h("label", { className: "f" },
                        "Address (paste into the Shortcut)",
                        h("input", { className: "inp", readOnly: true, value: sync.getApiUrl(), onFocus: (e) => e.target.select() })),
                    h("button", { className: "chip s", style: { alignSelf: 'flex-start' }, onClick: () => copy(sync.getApiUrl()) }, "Copy address"),
                    h("label", { className: "f" },
                        "Shortcut code (keep it private, valid 180 days)",
                        h("input", { className: "inp", readOnly: true, value: tok, onFocus: (e) => e.target.select() })),
                    h("button", { className: "chip s", style: { alignSelf: 'flex-start' }, onClick: () => copy(tok) }, "Copy code"),
                    h("div", { className: "lbl xs" },
                        "This code can only add steps and sleep for ",
                        app.name,
                        ". Signing out of every device, or changing the PIN, doesn't cancel it; create a new one and delete the old Shortcut if it's ever shared by mistake.")))),
        h(Sheet, { open: open === 'import', onClose: () => setOpen(''), title: "Apple Health history" },
            h(HistoryImport, null)),
        h(Sheet, { open: open === 'scale', onClose: () => setOpen(''), title: "Smart scale" },
            h(ScaleCard, { expanded: true })),
        h(Sheet, { open: open === 'hr', onClose: () => setOpen(''), title: "Heart rate" },
            h(HeartRateCard, { native: HL.isNative(), plat: plat })),
        h(Sheet, { open: open === 'numbers', onClose: () => setOpen(''), title: "Numbers different?" },
            h("div", { className: "col gap8" },
                h("div", { className: "sm", style: { lineHeight: 1.55 } }, "The Health app merges iPhone and Apple Watch records so nothing counts twice. Let Chichay do the same: send the raw records and it rebuilds each day itself (this also repairs earlier days)."),
                h("ol", { className: "sm", style: { margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.55 } },
                    h("li", null,
                        h("b", null, "Find Health Samples"),
                        ": Type ",
                        h("b", null, "Steps"),
                        ", Start Date ",
                        h("b", null, "is in the last 2 days"),
                        ". Group By ",
                        h("b", null, "None"),
                        ", no Source filter."),
                    h("li", null,
                        h("b", null, "Repeat with Each"),
                        " sample \u2192 ",
                        h("b", null, "Text"),
                        ": ",
                        h("code", null, "Start Date|End Date|Value|Source"),
                        " using the Repeat Item's details, with both dates set to ",
                        h("b", null, "ISO 8601"),
                        " and ",
                        h("b", null, "Include ISO 8601 Time"),
                        " on \u2192 ",
                        h("b", null, "Add to Variable"),
                        " ",
                        h("i", null, "StepLines"),
                        "."),
                    h("li", null,
                        "Do the same for ",
                        h("b", null, "Sleep"),
                        " (last 7 days) into ",
                        h("i", null, "SleepLines"),
                        "."),
                    h("li", null,
                        "In ",
                        h("b", null, "Get Contents of URL"),
                        ", add ",
                        h("code", null, "steps_samples"),
                        " = StepLines and ",
                        h("code", null, "sleep_samples"),
                        " = SleepLines (remove the old ",
                        h("code", null, "steps"),
                        " and ",
                        h("code", null, "asleep_min"),
                        " fields), and ",
                        h("code", null, "date"),
                        " = Current Date in format ",
                        h("code", null, "yyyy-MM-dd"),
                        "."),
                    h("li", null,
                        "Add ",
                        h("b", null, "Get Dictionary Value"),
                        " ",
                        h("code", null, "summary"),
                        " \u2192 ",
                        h("b", null, "Show Result"),
                        ". It lists each day and night that was saved.")),
                h("div", { className: "lbl xs", style: { marginTop: 6 } },
                    "If iPhone says it can't share that many Health items: Settings \u2192 Apps \u2192 Shortcuts \u2192 Advanced \u2192 turn on ",
                    h("b", null, "Allow Sharing Large Amounts of Data"),
                    ". Phone steps count only when the Watch recorded nothing at that time, like the Health app. If the summary says \"Watch 0\", the Source detail is missing from step 2."))),
        h(Sheet, { open: open === 'garmin', onClose: () => setOpen(''), title: "Garmin and Health Connect" },
            h("div", { className: "col gap12" },
                h("div", { className: "sm", style: { lineHeight: 1.55 } },
                    "In the ",
                    h("b", null, "Garmin Connect"),
                    " app, turn on Health Connect sharing (Settings \u2192 Connected apps \u2192 Health Connect). Then, in Health Connect, put ",
                    h("b", null, "Garmin Connect first"),
                    " under Data and access \u2192 Steps (and Sleep) \u2192 Data sources and priority, so the phone's own step counter isn't counted instead."),
                HL.isNative() && plat === 'android' ? h("button", { className: "btn2", onClick: () => HL.plug().openHealthConnectSettings() }, "Open Health Connect settings") : null)));
}
function HistoryImport() {
    const app = useApp(), pid = app.profileId;
    const [open, setOpen] = useState(false), [file, setFile] = useState(null), [from, setFrom] = useState('');
    const [pick, setPick] = useState({ activity: true, sleep: true, body: true, heart: true });
    const [phase, setPhase] = useState(''), [frac, setFrac] = useState(0), [recs, setRecs] = useState(0), [done, setDone] = useState(null), [err, setErr] = useState('');
    const ERRS = { not_zip: "That file isn't the Health export. Pick export.zip (or export.xml).", no_export_xml: "export.xml wasn't found inside that zip.", bad_zip: 'The zip file looks damaged. Export it again.', zip_method: 'This zip uses a format Chichay can\'t open. Unzip it in Files and pick export.xml instead.', no_decompress: 'This browser can\'t unzip files. Unzip it in the Files app and pick export.xml instead.' };
    const run = async () => {
        setErr('');
        setDone(null);
        setPhase('read');
        setFrac(0);
        try {
            const p = await HI.readExport(file, from, (f, n) => { setFrac(f); setRecs(n); });
            setPhase('save');
            const [ws, ms] = await Promise.all([db.allRaw('weights', pid), db.allRaw('measures', pid)]);
            const st = pick.heart ? await db.all('stress_daily', pid) : [];
            const rows = HI.buildRows(p, pid, { weights: ws, measures: ms, stress: st }, pick);
            let n = 0;
            for (const t of ['activity_daily', 'sleep_daily', 'weights', 'measures', 'stress_daily'])
                n += await db.saveMany(t, pid, rows[t]);
            sync.syncSoon(300);
            setDone({ days: rows.activity_daily.length, nights: rows.sleep_daily.length, weights: rows.weights.filter((w) => !w.deleted).length, measures: rows.measures.filter((m) => !m.deleted).length, stress: rows.stress_daily.filter((x) => x.score !== null && x.score !== '').length, hrDays: rows.stress_daily.length, skipped: rows.skippedDeleted, first: p.first, last: p.last, n, records: p.records });
            setPhase('');
        }
        catch (e) {
            setPhase('');
            const m = String((e && e.message) || e);
            setErr(ERRS[m] || 'Import stopped: ' + m);
        }
    };
    return h("div", { className: "card col gap12" },
        h("div", { className: "row", style: { gap: 12 } },
            h("span", { className: "av", style: { background: 'var(--accSoft)', color: 'var(--acc)' } },
                h(Icon, { d: I.imp })),
            h("div", { className: "f1" },
                h("div", { className: "h2", style: { fontSize: 16 } }, "Import Apple Health history"),
                h("div", { className: "lbl sm" }, "Past steps, activity, sleep, weight, body fat and waist from the Health app's export file."))),
        !open ? h("button", { className: "btn2", onClick: () => setOpen(true) }, "Set up import") : h(Fragment, null,
            h("ol", { className: "sm", style: { margin: 0, paddingLeft: 18, lineHeight: 1.6 } },
                h("li", null,
                    "Open the ",
                    h("b", null, "Health"),
                    " app \u2192 tap your picture (top right) \u2192 ",
                    h("b", null, "Export All Health Data"),
                    " \u2192 ",
                    h("b", null, "Export"),
                    ". It can take a few minutes."),
                h("li", null,
                    "Choose ",
                    h("b", null, "Save to Files"),
                    ", and save ",
                    h("code", null, "export.zip"),
                    "."),
                h("li", null, "Pick that file below. It is read on this phone; only the daily totals are saved to your Sheet.")),
            h("label", { className: "btn2", style: { textAlign: 'center' } },
                file ? 'File: ' + file.name + ' (' + Math.round(file.size / 1048576) + ' MB)' : 'Choose export.zip',
                h("input", { type: "file", accept: ".zip,.xml,application/zip,text/xml", style: { display: 'none' }, onChange: (e) => { setFile(e.target.files && e.target.files[0]); setDone(null); setErr(''); } })),
            h("label", { className: "f" },
                "Import from (leave empty for everything)",
                h("input", { className: "inp", type: "date", value: from, max: C.today(), onChange: (e) => setFrom(e.target.value) })),
            h("div", { className: "col", style: { gap: 8 } }, [['activity', 'Steps, active energy, distance, exercise minutes'], ['sleep', 'Sleep'], ['body', 'Smart scale: every weigh-in with body fat and lean mass, plus waist'], ['heart', 'Heart rate → stress scores (last 60 days)']].map(([k, l]) => h("label", { key: k, className: "row", style: { gap: 10 } },
                h("input", { type: "checkbox", checked: pick[k], onChange: (e) => setPick({ ...pick, [k]: e.target.checked }) }),
                h("span", { className: "sm" }, l)))),
            h("button", { className: "btn", disabled: !file || !!phase || !(pick.activity || pick.sleep || pick.body || pick.heart), onClick: run }, phase === 'read' ? 'Reading… ' + Math.round(frac * 100) + '%' : phase === 'save' ? 'Saving…' : 'Import'),
            phase === 'read' ? h("div", { className: "col", style: { gap: 6 } },
                h("div", { className: "pbar" },
                    h("i", { style: { width: Math.round(frac * 100) + '%' } })),
                h("div", { className: "lbl xs" },
                    C.fmt0(recs),
                    " records found. Keep Chichay open until it finishes.")) : null,
            err ? h("div", { className: "warn" }, err) : null,
            done ? h("div", { className: "okbox" },
                "Imported ",
                done.first ? C.fmtDate(done.first) + ' – ' + C.fmtDate(done.last) : '',
                ": ",
                C.fmt0(done.days),
                " days of activity, ",
                C.fmt0(done.nights),
                " nights of sleep, ",
                C.fmt0(done.weights),
                " weigh-ins, ",
                C.fmt0(done.measures),
                " body readings",
                done.hrDays ? ', heart rate on ' + C.fmt0(done.hrDays) + ' days (' + C.fmt0(done.stress) + ' stress scores; the first days build your baseline)' : '',
                done.skipped ? ' (' + done.skipped + ' you deleted were left out)' : '',
                ". They upload to your Sheet over the next few syncs. Days the Shortcut also sends are simply updated, never doubled.") : null,
            h("div", { className: "lbl xs" }, "Same rules as the Shortcut: the Watch counts first and the iPhone only fills gaps, so totals match the Health app. Importing again just updates the same days.")));
}
function ScaleCard({ expanded = false }) {
    const [open, setOpen] = useState(expanded);
    const [shot, setShot] = useState('');
    return h("div", { className: "card col gap12" },
        h("div", { className: "row", style: { gap: 12 } },
            h("span", { className: "av", style: { background: 'color-mix(in srgb,var(--green) 16%,transparent)', color: 'var(--green)' } },
                h(Icon, { d: I.scale })),
            h("div", { className: "f1" },
                h("div", { className: "h2", style: { fontSize: 16 } }, "Smart scale (Eufy and others)"),
                h("div", { className: "lbl sm" }, "Every weigh-in with body fat and lean mass, no typing. Delete any reading in Weight or Body; it won't come back."))),
        !open ? h("button", { className: "btn2", onClick: () => setOpen(true) }, "Show setup") : h(Fragment, null,
            h("div", { className: "b sm" }, "1. Let the scale app share"),
            h("div", { className: "sm", style: { lineHeight: 1.55 } },
                "In ",
                h("b", null, "EufyLife"),
                " \u2192 ",
                h("b", null, "Me"),
                " \u2192 ",
                h("b", null, "Third-party service"),
                ": on iPhone turn on ",
                h("b", null, "Apple Health"),
                "; on Android connect ",
                h("b", null, "Google Fit"),
                " (it syncs through ",
                h("b", null, "Health Connect"),
                "). After each weigh-in Eufy writes weight, body fat %, BMI and lean body mass there."),
            h("div", { className: "b sm" }, "2a. Android app"),
            h("div", { className: "sm", style: { lineHeight: 1.55 } },
                "Nothing else to do: Chichay reads weight and body fat from Health Connect when it opens (allow ",
                h("b", null, "Weight"),
                " and ",
                h("b", null, "Body fat"),
                " when asked; if you connected before, tap Connect again)."),
            h("div", { className: "b sm" }, "2b. iPhone (Shortcut)"),
            h("ol", { className: "sm", style: { margin: 0, paddingLeft: 18, lineHeight: 1.6 } },
                h("li", null,
                    "In your Shortcut add ",
                    h("b", null, "Find Health Samples"),
                    ": Type ",
                    h("b", null, "Weight"),
                    ", Start Date ",
                    h("b", null, "is in the last 7 days"),
                    ", Unit ",
                    h("b", null, "kg"),
                    "."),
                h("li", null,
                    h("b", null, "Repeat with Each"),
                    " \u2192 ",
                    h("b", null, "Text"),
                    " ",
                    h("code", null, "Start Date|End Date|Value|Source"),
                    " (dates ISO 8601 with time, like steps) \u2192 ",
                    h("b", null, "Add to Variable"),
                    " ",
                    h("i", null, "WeightLines"),
                    "."),
                h("li", null,
                    "Same for ",
                    h("b", null, "Body Fat Percentage"),
                    " (Unit ",
                    h("b", null, "%"),
                    ") into ",
                    h("i", null, "FatLines"),
                    ", and optionally ",
                    h("b", null, "Lean Body Mass"),
                    " (Unit ",
                    h("b", null, "kg"),
                    ") into ",
                    h("i", null, "LeanLines"),
                    "."),
                h("li", null,
                    "In ",
                    h("b", null, "Get Contents of URL"),
                    " add ",
                    h("code", null, "weight_samples"),
                    ", ",
                    h("code", null, "fat_samples"),
                    ", ",
                    h("code", null, "lean_samples"),
                    ".")),
            h("div", { className: "lbl xs" },
                "The summary then says e.g. \"Scale: 3 weigh-ins received, 2 new\". For older readings use ",
                h("b", null, "Import Apple Health history"),
                " below; both use the same reading ids, so nothing doubles. A reading matching one you typed in by hand that day is skipped.")),
        h("div", { className: "sharebox" },
            h("div", { className: "b sm" }, "Sharing one scale with someone?"),
            h("div", { className: "sm", style: { lineHeight: 1.5 } },
                "Eufy only sends the ",
                h("b", null, "main user\u2019s"),
                " weigh-ins to Apple Health or Google Fit. Everyone else can add theirs from a screenshot of their result in the Eufy app (the scale owner can send it to you)."),
            h("div", { className: "row", style: { gap: 8 } },
                h("button", { className: "btn2 f1", onClick: () => setShot('shot') },
                    h(Icon, { d: I.image, size: 16 }),
                    "Read a Eufy screenshot"),
                h("button", { className: "btn2 f1", onClick: () => setShot('type') },
                    h(Icon, { d: I.edit, size: 16 }),
                    "Type it in"))),
        h(ScaleShot, { open: !!shot, mode: shot, onClose: () => setShot('') }));
}
function ScaleShot({ open, mode, onClose }) {
    const app = useApp(), pid = app.profileId;
    const blank = () => ({ when: C.today() + 'T' + new Date().toTimeString().slice(0, 5), kg: null, body_fat: null, muscle: null, body_water: null, visceral: null, bone: null, lean: null });
    const [v, setV] = useState(blank());
    const [pic, setPic] = useState('');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [who, setWho] = useState('');
    const hcm = Number(app.profile.height_cm) || 0, bmi = hcm && v.kg ? v.kg / Math.pow(hcm / 100, 2) : null;
    const close = () => { setV(blank()); setPic(''); setErr(''); setWho(''); onClose(); };
    const read = async (file) => {
        setErr('');
        setBusy(true);
        try {
            const { shrinkPhoto } = await import('./photo.js');
            const img = await shrinkPhoto(file, 1400);
            setPic(img);
            const s = await db.meta('session');
            const r = await sync.call({ action: 'scaleRead', token: s && s.token, image: img.split(',')[1] }, 120000);
            if (!r || !r.ok) {
                const E = { no_key: 'Photo reading isn’t switched on yet: add the free Gemini key (README, Phase 6 step 2).', quota: 'Gemini’s free limit is used up for now. Try again later, or type it in.', no_weight: 'No weight found in that picture. Pick the result screen that shows your weight.', unreadable: 'Couldn’t read that picture. Try a clearer screenshot, or type it in.', bad_key: 'The Gemini key was refused. Check it in Script Properties.' };
                setErr(E[r && r.error] || 'Couldn’t read the picture (' + ((r && r.error) || 'error') + '). You can type the numbers in.');
                return;
            }
            const x = r.reading;
            setWho(x.name || '');
            setV({ when: (x.date || C.today()) + 'T' + (x.time ? x.time.padStart(5, '0') : '07:00'), kg: x.weight_kg, body_fat: x.body_fat_pct, muscle: x.muscle_kg, body_water: x.body_water_pct, visceral: x.visceral_fat, bone: x.bone_kg, lean: x.lean_kg });
        }
        catch (e) {
            setErr('Couldn’t read the picture: ' + String((e && e.message) || e));
        }
        finally {
            setBusy(false);
        }
    };
    const save = async () => { const rows = HB.shotRows(pid, v.when, v, who); for (const w of rows.weights)
        await app.save('weights', w); for (const m of rows.measures)
        await app.save('measures', m); app.toast('Weigh-in saved: ' + C.fmt1(v.kg) + ' kg' + (rows.measures.length ? ' + ' + rows.measures.length + ' body readings' : '')); close(); };
    const num = (k) => h("input", { className: "inp num", inputMode: "decimal", style: { width: 90, textAlign: 'right' }, value: v[k] == null ? '' : String(v[k]), "aria-label": k, onChange: (e) => { const t = String(e.target.value).replace(',', '.'); setV({ ...v, [k]: t === '' ? null : isNaN(Number(t)) ? v[k] : Number(t) }); } });
    return h(Sheet, { open: open, onClose: close, title: mode === 'type' ? 'Type in a weigh-in' : 'Weigh-in from a screenshot' },
        h("div", { className: "col gap12" },
            mode !== 'type' ? h(Fragment, null,
                h("div", { className: "shotrow" },
                    pic ? h("img", { className: "shotimg", src: pic, alt: "Your screenshot", style: { objectFit: 'cover' } }) : h("div", { className: "shotimg" },
                        h(Icon, { d: I.image, size: 28 })),
                    h("div", { className: "f1" },
                        h("div", { className: "sb" }, busy ? 'Reading the numbers…' : pic ? 'Check the numbers below' : 'Pick the screenshot'),
                        h("div", { className: "lbl sm" }, "A screenshot of the result screen in the Eufy app (the scale owner can send it to you)."),
                        h("label", { className: "link sm", style: { cursor: 'pointer' } },
                            pic ? 'Choose another picture' : 'Choose a picture',
                            h("input", { type: "file", accept: "image/*", style: { display: 'none' }, onChange: (e) => e.target.files && e.target.files[0] && read(e.target.files[0]) })))),
                h("div", { className: "lbl xs", style: { lineHeight: 1.5 } }, "The picture goes to Google Gemini through your own Apps Script, only to read the numbers. On Gemini\u2019s free tier Google may use it to improve its products.")) : null,
            err ? h("div", { className: "warnbox" }, err) : null,
            h("label", { className: "f" },
                "Date and time",
                h("input", { className: "inp", type: "datetime-local", value: v.when, max: C.today() + 'T23:59', onChange: (e) => e.target.value && setV({ ...v, when: e.target.value }) })),
            h("div", { className: "card list" },
                h("div", { className: "li", style: { cursor: 'default' } },
                    h("span", { className: "f1" }, "Weight"),
                    num('kg'),
                    h("span", { className: "lbl", style: { width: 40 } }, "kg")),
                HB.SHOT_KINDS.map(([k, l, unit]) => h("div", { key: k, className: "li", style: { cursor: 'default' } },
                    h("span", { className: "f1" }, l),
                    num(k),
                    h("span", { className: "lbl", style: { width: 40 } }, unit))),
                h("div", { className: "li", style: { cursor: 'default' } },
                    h("span", { className: "f1" },
                        "BMI ",
                        h("span", { className: "lbl xs" }, hcm ? 'from your height' : 'add your height in Me → Edit')),
                    h("b", { className: "num" }, bmi ? C.fmt1(bmi) : '—'),
                    h("span", { style: { width: 40 } }))),
            who ? h("div", { className: "lbl xs" },
                "Name on the screenshot: ",
                who,
                ". Make sure it\u2019s your result.") : null,
            h("button", { className: "btn", disabled: busy || !(v.kg >= 20 && v.kg <= 300), onClick: save }, "Save weigh-in"),
            h("div", { className: "lbl xs", style: { lineHeight: 1.5 } }, "Saved like a scale reading: weight in Weight, the rest in Body. Leave a box empty if it isn\u2019t on your screen. Delete it there if something was read wrong.")));
}
