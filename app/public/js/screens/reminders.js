import { h, useState, useEffect } from '../react.js';
import * as NT from '../notify.js';
import * as HL from '../health.js';
import * as db from '../db.js';
import { useApp, useRows } from '../store.js';
import { Icon, I, Switch, Sheet, TextField, Empty } from '../ui.js';
import * as C from '../calc.js';
const CATS = [['medication', 'Medication', I.pill], ['supplements', 'Supplements', I.capsule], ['water', 'Water', I.drop], ['meals', 'Meals', I.fork], ['weight', 'Weight', I.scale], ['waist', 'Waist', I.tape], ['exercise', 'Exercise', I.dumbbell], ['walk', 'Walk', I.walk], ['other', 'Other', I.bell]];
const DL = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export function Reminders() {
    const app = useApp(), rows = useRows('reminders', app.profileId);
    const [edit, setEdit] = useState(null);
    if (!rows)
        return null;
    return h("div", { className: "col gap12" },
        h(Alerts, { count: rows.filter((r) => r.enabled).length }),
        rows.length ? h("div", { className: "card list" }, rows.sort((a, b) => String(a.time).localeCompare(String(b.time))).map((r) => {
            const cat = CATS.find((c) => c[0] === r.category) || CATS[8];
            const days = String(r.days || '1111111');
            return h("div", { key: r.id, className: "li", style: { cursor: 'default' } },
                h("span", { className: "av", style: { background: r.enabled ? 'var(--accSoft)' : 'var(--soft)', color: r.enabled ? 'var(--acc)' : 'var(--mut)' } },
                    h(Icon, { d: cat[2] })),
                h("button", { className: "f1", style: { border: 0, background: 'none', padding: 0, textAlign: 'left', color: 'var(--ink)', font: 'inherit', cursor: 'pointer' }, onClick: () => setEdit(r) },
                    h("div", { className: "row between", style: { gap: 6 } },
                        h("span", { style: { fontWeight: 500 } }, r.title),
                        h("span", { className: "num sb sm" }, r.time)),
                    h("div", { className: "row", style: { gap: 3, marginTop: 5 } }, DL.map((l, i) => h("span", { key: i, style: { width: 18, height: 18, borderRadius: 9, fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', background: days[i] === '1' ? 'var(--ink)' : 'transparent', color: days[i] === '1' ? 'var(--bg)' : 'var(--mut)' } }, l)))),
                h(Switch, { on: !!r.enabled, label: r.title, onToggle: async () => { await app.save('reminders', { ...r, enabled: !r.enabled }); NT.refreshLocal(app.profileId); } }));
        })) : h(Empty, { title: "No reminders yet", text: "Medication, supplements, water, meals, weigh-ins, waist, exercise or anything else." }),
        h("button", { className: "btn", onClick: () => setEdit({}) },
            h(Icon, { d: I.plus, size: 20 }),
            "New reminder"),
        h(RemSheet, { r: edit, onClose: () => setEdit(null) }));
}
function RemSheet({ r, onClose }) {
    const app = useApp();
    const [f, setF] = useState(null);
    const diary = useRows('diary', app.profileId);
    if (!r)
        return null;
    const cur = f || { title: r.title || '', category: r.category || 'medication', time: r.time || '08:00', days: r.days || '1111111', start: r.start || C.today(), end: r.end || '', enabled: r.id ? !!r.enabled : true, meal: r.meal || '', smart: !!r.smart };
    const usual = cur.meal ? NT.usualMealTime(diary || [], cur.meal) : null;
    const plusHour = (t) => { const [h, m] = t.split(':').map(Number), x = Math.min(23 * 60 + 45, h * 60 + m + 60), q = Math.round(x / 15) * 15; return String(Math.floor(q / 60)).padStart(2, '0') + ':' + String(q % 60).padStart(2, '0'); };
    const set = (p) => setF({ ...cur, ...p });
    const close = () => { setF(null); onClose(); };
    const ok = cur.title.trim() && /^\d\d:\d\d$/.test(cur.time) && cur.days.includes('1') && (!cur.end || cur.end >= cur.start);
    return h(Sheet, { open: !!r, onClose: close, title: r.id ? 'Edit reminder' : 'New reminder' },
        h("div", { className: "col gap12" },
            h(TextField, { label: "Title", id: "rem-title", value: cur.title, onChange: (v) => set({ title: v }), placeholder: "e.g. Take vitamin D" }),
            h("div", { className: "chips" }, CATS.map(([k, l, d]) => h("button", { key: k, className: 'chip' + (cur.category === k ? ' on' : ''), onClick: () => set({ category: k }) },
                h(Icon, { d: d, size: 15 }),
                l))),
            cur.category === 'meals' ? h("div", { className: "card col gap8", style: { boxShadow: 'inset 0 0 0 1px var(--line)' } },
                h("div", { className: "lbl sm" }, "Which meal?"),
                h("div", { className: "chips" }, ['Breakfast', 'Lunch', 'Dinner', 'Snacks'].map((m) => h("button", { key: m, className: 'chip' + (cur.meal === m ? ' on' : ''), "aria-pressed": cur.meal === m, onClick: () => set({ meal: cur.meal === m ? '' : m, smart: cur.meal === m ? false : cur.smart || !r.id, title: cur.title || m }) }, m))),
                cur.meal ? h("div", { className: "row between", style: { gap: 10 } },
                    h("div", { className: "f1" },
                        h("div", { className: "sb sm" },
                            "Only if ",
                            cur.meal.toLowerCase(),
                            " isn\u2019t logged yet"),
                        h("div", { className: "lbl xs" }, "Smart reminder: stays quiet on days you\u2019ve already logged it")),
                    h(Switch, { on: !!cur.smart, label: "Only if this meal isn't logged yet", onToggle: () => set({ smart: !cur.smart }) })) : null,
                cur.meal && usual ? h("button", { className: "chip s", style: { alignSelf: 'flex-start' }, onClick: () => set({ time: plusHour(usual) }) },
                    "Use my usual time: ",
                    usual,
                    " + 1 h \u2192 ",
                    plusHour(usual)) : null) : null,
            h("div", { className: "grid2" },
                h("label", { className: "f" },
                    "Time",
                    h("input", { className: "inp", type: "time", value: cur.time, onChange: (e) => set({ time: e.target.value }) })),
                h("label", { className: "f" },
                    "Starts",
                    h("input", { className: "inp", type: "date", value: cur.start, onChange: (e) => set({ start: e.target.value }) }))),
            h("label", { className: "f" },
                "Ends (optional)",
                h("input", { className: "inp", type: "date", value: cur.end, min: cur.start, onChange: (e) => set({ end: e.target.value }) })),
            h("div", { className: "lbl" }, "Days"),
            h("div", { className: "row between" }, DL.map((l, i) => h("button", { key: i, className: 'chip' + (cur.days[i] === '1' ? ' on' : ''), style: { padding: 0, width: 42, justifyContent: 'center' }, "aria-pressed": cur.days[i] === '1', onClick: () => set({ days: cur.days.slice(0, i) + (cur.days[i] === '1' ? '0' : '1') + cur.days.slice(i + 1) }) }, l))),
            h("button", { className: "btn", disabled: !ok, onClick: async () => { await app.save('reminders', { ...r, ...cur, meal: cur.category === 'meals' ? cur.meal : '', smart: cur.category === 'meals' && !!cur.meal && !!cur.smart }); NT.refreshLocal(app.profileId); app.toast('Reminder saved'); close(); } }, "Save reminder"),
            r.id ? h("button", { className: "btn2", style: { color: 'var(--red)' }, onClick: async () => { await app.remove('reminders', r); NT.refreshLocal(app.profileId); close(); } },
                h(Icon, { d: I.trash, size: 18 }),
                "Delete") : null));
}
function Alerts({ count }) {
    const app = useApp(), pid = app.profileId, android = HL.platform() === 'android';
    const [st, setSt] = useState(null), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [msg, setMsg] = useState('');
    const load = async () => setSt(android ? { local: !!(await db.meta(NT.localKey(pid))) } : await NT.webPushState());
    useEffect(() => { load(); }, [pid]);
    const run = async (what, f) => { setBusy(what); setErr(''); setMsg(''); try {
        const r = await f();
        return r;
    }
    catch (e) {
        setErr(String(e && e.message || e));
    }
    finally {
        setBusy('');
        load();
    } };
    if (!st)
        return null;
    let body = null;
    if (android)
        body = st.local ? h("div", { className: "col gap8" },
            h("div", { className: "sm" },
                h("b", null, "Alerts are on"),
                " for this phone. They ring even without internet."),
            h("div", { className: "lbl xs", style: { lineHeight: 1.5 } },
                "On Samsung, set Settings \u2192 Apps \u2192 Chichay \u2192 Battery \u2192 ",
                h("b", null, "Unrestricted"),
                ", or Android may hold alerts back."),
            h("div", { className: "row", style: { gap: 8 } },
                h("button", { className: "chip s", disabled: !!busy, onClick: () => run('re', async () => { const r = await NT.scheduleLocal(pid, true); app.toast(r.scheduled + ' alarm' + (r.scheduled === 1 ? '' : 's') + ' set'); }) }, "Re-set alarms"),
                h("button", { className: "chip s", disabled: !!busy, onClick: () => run('off', () => NT.stopLocal(pid)) }, "Turn off")))
            : h("button", { className: "btn2", disabled: !!busy, onClick: () => run('on', async () => { const r = await NT.scheduleLocal(pid, true); app.toast(r.scheduled + ' alarm' + (r.scheduled === 1 ? '' : 's') + ' set on this phone'); }) },
                h(Icon, { d: I.bell, size: 18 }),
                busy ? 'Setting alarms…' : 'Turn on alerts on this phone');
    else if (!st.supported)
        body = h("div", { className: "sm", style: { lineHeight: 1.5 } }, st.reason === 'homescreen' ? 'On iPhone, notifications only work in the Home Screen app: in Safari tap Share → Add to Home Screen, then open it from there (iOS 16.4 or later).' : 'This browser can\'t receive notifications. Use the calendar option below.');
    else if (!st.configured)
        body = h("div", { className: "sm", style: { lineHeight: 1.5 } }, "Phone notifications need a one-time setup: keys in your Apps Script and a free Cloudflare Worker that sends them (README, Phase 6). Until then, use the calendar option below.");
    else if (st.subscribed && st.permission === 'granted')
        body = h("div", { className: "col gap8" },
            h("div", { className: "sm" },
                h("b", null, "Notifications are on"),
                " for this phone. They arrive within about 5 minutes of the reminder time, when the phone has internet."),
            h("div", { className: "row", style: { gap: 8 } },
                h("button", { className: "chip s", disabled: !!busy, onClick: () => run('test', async () => { setMsg(await NT.sendTest()); }) }, busy === 'test' ? 'Sending…' : 'Send a test'),
                h("button", { className: "chip s", disabled: !!busy, onClick: () => run('off', () => NT.turnOffWebPush()) }, "Turn off")));
    else
        body = h("button", { className: "btn2", id: "push-on", disabled: !!busy, onClick: () => run('on', async () => { await NT.turnOnWebPush(); app.toast('Notifications are on'); }) },
            h(Icon, { d: I.bell, size: 18 }),
            busy ? 'Turning on…' : 'Turn on notifications');
    return h("div", { className: "card col gap12" },
        h("div", { className: "row between" },
            h("span", { className: "h2", style: { fontSize: 16 } }, "Alerts"),
            h("span", { className: "lbl sm" },
                count,
                " active reminder",
                count === 1 ? '' : 's')),
        body,
        h("div", { style: { borderTop: '1px solid var(--line)', paddingTop: 12 }, className: "col gap8" },
            h("button", { className: "btn2", id: "ics", disabled: !count || !!busy, onClick: () => run('ics', async () => { const how = await NT.downloadCalendar(pid); if (how !== 'cancelled')
                    app.toast(how === 'shared' ? 'Choose Calendar to add them' : 'Calendar file saved: open it to add the reminders'); }) },
                h(Icon, { d: I.cal, size: 18 }),
                "Add reminders to Calendar"),
            h("div", { className: "lbl xs", style: { lineHeight: 1.5 } }, "Most dependable for medication: the phone's own calendar rings even offline. Add them again after you change reminders (remove the old ones first).")),
        msg ? h("div", { className: "sm", style: { lineHeight: 1.5 }, "aria-live": "polite" }, msg) : null,
        err ? h("div", { className: "err", style: { lineHeight: 1.5 } }, err) : null);
}
