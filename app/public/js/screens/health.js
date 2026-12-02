import { h, useState, useEffect } from '../react.js';
import { useApp } from '../store.js';
import { Icon, I } from '../ui.js';
import * as db from '../db.js';
import * as sync from '../sync.js';
import * as HL from '../health.js';
import * as C from '../calc.js';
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
        if (!st.on)
            await HL.connect(app.profileId);
        const s = await HL.syncHealth(app.profileId);
        app.toast(s.errors.length ? 'Synced with gaps: ' + s.errors[0] : 'Synced ' + pl(s.stepDays, 'day') + ' of activity, ' + pl(s.sleepNights, 'night') + ' of sleep');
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
export function HealthSettings() {
    const app = useApp(), pid = app.profileId;
    const [st, load] = useHealthState();
    const [busy, setBusy] = useState(false), [res, setRes] = useState(null), [tok, setTok] = useState(''), [err, setErr] = useState('');
    const plat = HL.platform();
    const doSync = async (days) => { setBusy(true); setErr(''); try {
        if (!st.on)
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
    return h("div", { className: "col gap12" },
        HL.isNative() ? h("div", { className: "card col gap12" },
            h("div", { className: "row", style: { gap: 12 } },
                h("span", { className: "av", style: { background: 'var(--accSoft)', color: 'var(--acc)' } },
                    h(Icon, { d: I.watch })),
                h("div", { className: "f1" },
                    h("div", { className: "h2", style: { fontSize: 16 } }, HL.NAME()),
                    h("div", { className: "lbl sm" }, st.avail.available ? (st.on ? 'Connected · last synced ' + ago(st.last) : 'Not connected yet') : 'Not available: ' + (st.avail.reason || 'unknown reason')))),
            st.avail.available ? h("div", { className: "grid2" },
                h("button", { className: "btn", disabled: busy, onClick: () => doSync() }, busy ? 'Reading…' : st.on ? 'Sync now' : 'Connect'),
                st.on ? h("button", { className: "btn2", disabled: busy, onClick: () => doSync(60) }, "Re-read 60 days") : h("span", null)) : null,
            res ? h("div", { className: "sm", "aria-live": "polite" },
                "Read ",
                pl(res.days, 'day'),
                ": activity on ",
                pl(res.stepDays, 'day'),
                ", sleep on ",
                pl(res.sleepNights, 'night'),
                ".",
                res.errors.length ? ' Some data couldn\'t be read: ' + res.errors.join('; ') : '') : null,
            plat === 'android' ? h("div", { className: "col gap8" },
                h("div", { className: "lbl sm", style: { lineHeight: 1.5 } },
                    h("b", null, "For Garmin:"),
                    " in the Garmin Connect app, turn on Health Connect sharing (Settings \u2192 Connected apps \u2192 Health Connect). Then, in Health Connect, put ",
                    h("b", null, "Garmin Connect first"),
                    " under Data and access \u2192 Steps (and Sleep) \u2192 Data sources and priority, so the phone's own step counter isn't counted instead."),
                h("button", { className: "btn2", onClick: () => HL.plug().openHealthConnectSettings() }, "Open Health Connect settings")) : h("div", { className: "lbl sm", style: { lineHeight: 1.5 } }, "Apple Watch data comes through the Health app. To change what this app may read: Health app \u2192 your picture \u2192 Apps \u2192 Chichay. The app reads when you open it, and again after 10 minutes in use."),
            st.on ? h("button", { className: "link", style: { alignSelf: 'flex-start' }, onClick: async () => { await HL.disconnect(pid); load(); } }, "Stop syncing on this phone") : null) : h("div", { className: "card col gap8" },
            h("div", { className: "h2", style: { fontSize: 16 } }, "Getting watch data into the web app"),
            h("div", { className: "sm", style: { lineHeight: 1.55 } },
                "A browser can't read Apple Health or Health Connect directly. Two ways in:",
                h("ul", { style: { margin: '6px 0 0', paddingLeft: 18 } },
                    h("li", null,
                        h("b", null, "iPhone + Apple Watch:"),
                        " the iPhone Shortcut below sends today's steps, active energy and sleep to your Sheet."),
                    h("li", null,
                        h("b", null, "Samsung + Garmin:"),
                        " the Android app (APK) reads Health Connect, which Garmin Connect writes to.")),
                "Either way it lands in your Sheet, and this app shows it after its next sync.")),
        plat !== 'android' ? h("div", { className: "card col gap8" },
            h("div", { className: "h2", style: { fontSize: 16 } }, "iPhone: Shortcut"),
            h("div", { className: "sm", style: { lineHeight: 1.55 } }, "An iPhone Shortcut can send today's steps, active energy and last night's sleep straight to your Sheet. It only works while the iPhone is unlocked, so run it from an automation like \"when I open the Health app\". The README (Phase 5 setup, step D) has the step-by-step recipe."),
            h("details", { className: "tipbox" },
                h("summary", null, "Numbers different from the Health app?"),
                h("div", { className: "sm", style: { lineHeight: 1.55 } }, "The Health app merges iPhone and Apple Watch records so nothing counts twice. Let Chichay do the same: send the raw records and it rebuilds each day itself (this also repairs earlier days)."),
                h("ol", { className: "sm", style: { margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.55 } },
                    h("li", null,
                        h("b", null, "Find Health Samples"),
                        ": Type ",
                        h("b", null, "Steps"),
                        ", Start Date ",
                        h("b", null, "is in the last 2 days"),
                        ". No Group By, no Source filter."),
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
                        ". It lists each day, for example \"2026-12-02: 2619 steps (Watch 2619 + iPhone-only 0)\".")),
                h("div", { className: "lbl xs", style: { marginTop: 6 } }, "If the summary says \"Watch 0\", the Source detail isn't reaching Chichay. Check step 2.")),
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
                    ". Signing out of every device, or changing the PIN, doesn't cancel it; create a new one and delete the old Shortcut if it's ever shared by mistake."))) : null,
        err ? h("div", { className: "err" }, err) : null);
}
