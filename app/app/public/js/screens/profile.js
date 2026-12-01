import { h, useState } from '../react.js';
import { useApp, useRows, targetsOn } from '../store.js';
import { APP_VERSION } from '../store.js';
import { Icon, I, Segs, TextField, NumField, Sheet } from '../ui.js';
import * as db from '../db.js';
import * as sync from '../sync.js';
import * as C from '../calc.js';
import { Avatar, GRADS, gradKey, parseAvatar, resizePhoto } from '../theme.js';
function ThemeSwatches() {
    const app = useApp(), cur = gradKey(app.profile.accent || '');
    return h("div", { className: "gthemes", role: "group", "aria-label": "Gradient theme" }, GRADS.map(([k, l, g]) => h("button", { key: k, className: 'gt' + (cur === k ? ' on' : ''), "aria-pressed": cur === k, "aria-label": l + ' theme', onClick: () => app.patchProfile({ accent: k }) },
        h("span", { className: "gsw", style: { background: g } }, cur === k ? h(Icon, { d: I.check, size: 18 }) : null),
        l)));
}
export function ProfilePicture() {
    const app = useApp(), p = app.profile, a = parseAvatar(p.avatar);
    const [busy, setBusy] = useState(false);
    const pickFile = async (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (!file)
            return;
        setBusy(true);
        try {
            const data = await resizePhoto(file);
            await app.patchProfile({ avatar: 'photo:' + data });
            app.toast('Profile picture updated');
        }
        catch (err) {
            app.toast('That file could not be used as a picture');
        }
        finally {
            setBusy(false);
        }
    };
    const styles = [['', 'initial'], ['sunset', 'initial'], ['forest', 'leaf'], ['berry', 'heart'], ['lagoon', 'run'], ['citrus', 'star'], ['sunset', 'apple'], ['mono', 'moon']];
    const val = (g, gl) => (g ? 'style:' + g + ':' + gl : gl === 'initial' ? '' : 'style:aurora:' + gl);
    const curVal = p.avatar || '';
    return h("div", { className: "col gap12" },
        h("div", { className: "col", style: { alignItems: 'center', padding: '4px 0 6px' } },
            h(Avatar, { value: p.avatar, name: app.name, size: 112, ring: true }),
            h("div", { className: "h2", style: { fontSize: 20, marginTop: 10 } }, app.name),
            h("div", { className: "lbl sm" }, "Shown in the header and on this profile")),
        h("div", { className: "grid2" },
            h("label", { className: "btn2", style: { cursor: 'pointer' } },
                h(Icon, { d: I.camera, size: 18 }),
                "Take photo",
                h("input", { type: "file", accept: "image/*", capture: "user", onChange: pickFile, style: { display: 'none' }, disabled: busy })),
            h("label", { className: "btn2", style: { cursor: 'pointer' } },
                h(Icon, { d: I.image, size: 18 }),
                "Choose photo",
                h("input", { id: "avatar-file", type: "file", accept: "image/*", onChange: pickFile, style: { display: 'none' }, disabled: busy }))),
        busy ? h("div", { className: "lbl sm", style: { textAlign: 'center' } }, "Preparing picture\u2026") : null,
        h("div", { className: "lbl sm" }, "Photos are cropped to a square and shrunk on this phone (about 20 KB) before they're saved to your Sheet."),
        h("div", { className: "h2", style: { fontSize: 15, marginTop: 4 } }, "Or use a style"),
        h("div", { className: "avgrid" }, styles.map(([g, gl], i) => { const v = val(g, gl), on = curVal === v; return h("button", { key: i, className: 'avopt' + (on ? ' on' : ''), "aria-pressed": on, "aria-label": (gl === 'initial' ? 'Initial' : gl) + (g ? ' on ' + g : ' on your theme'), onClick: () => app.patchProfile({ avatar: v }) },
            h(Avatar, { value: v, name: app.name, size: 56 })); })),
        a.kind === 'photo' ? h("button", { className: "btn2", style: { color: 'var(--red)' }, onClick: () => app.patchProfile({ avatar: '' }) },
            h(Icon, { d: I.trash, size: 18 }),
            "Remove photo") : null,
        h("div", { className: "h2", style: { fontSize: 15, marginTop: 4 } },
            "Gradient theme ",
            h("span", { className: "lbl sm", style: { fontFamily: 'Inter' } }, "cards, buttons, charts")),
        h(ThemeSwatches, null),
        h("div", { className: "h2", style: { fontSize: 15, marginTop: 4 } }, "Appearance"),
        h(Segs, { label: "Appearance", items: [['light', 'Light'], ['auto', 'Auto'], ['dark', 'Dark']], value: p.theme || 'light', onPick: (v) => app.patchProfile({ theme: v }) }),
        h("div", { className: "minihero" },
            h("span", null, "Preview"),
            h("b", null, "Calories left")));
}
export function Profile() {
    const app = useApp(), p = app.profile, u = app.units, targets = useRows('targets', app.profileId);
    const tg = targetsOn(targets, C.today()), age = C.ageOn(p.dob, C.today());
    const row = (l, d, go) => h("button", { className: "li", onClick: () => app.nav(go) },
        h(Icon, { d: d }),
        h("span", { className: "f1", style: { fontWeight: 500 } }, l),
        h(Icon, { d: I.right, size: 18, style: { color: 'var(--mut)' } }));
    return h("div", { className: "col gap12" },
        h("div", { className: "card row", style: { gap: 14 } },
            h(Avatar, { value: p.avatar, name: app.name, size: 60, ring: true, onClick: () => app.nav('avatar'), label: "Change profile picture" }),
            h("div", { className: "f1" },
                h("div", { className: "h2", style: { fontSize: 20 } }, app.name),
                h("button", { className: "link", onClick: () => app.nav('avatar') }, "Change picture and theme")),
            h("button", { className: "chip", onClick: app.signOut }, "Sign out")),
        h("div", { className: "row between" },
            h("span", { className: "lbl" }, "Personal details"),
            h("button", { className: "chip s", onClick: () => app.nav('profileEdit') }, "Edit")),
        h("div", { className: "card list" }, [['Date of birth', p.dob ? C.fmtDate(p.dob) + ' ' + p.dob.slice(0, 4) + ' · age ' + age : 'Not set'], ['Sex, for formulas', p.sex ? (p.sex === 'male' ? 'Male' : 'Female') : 'Not set'], ['Height', Number(p.height_cm) > 0 ? C.fmt1(C.toLen(p.height_cm, u)) + ' ' + u.len : 'Not set'], ['Units', [u.en, u.w, u.len, u.vol].join(' · ')]].map(([l, v]) => h("div", { key: l, className: "li", style: { cursor: 'default' } },
            h("span", { className: "f1 lbl" }, l),
            h("span", { className: "sb" }, v)))),
        h("div", { className: "row between" },
            h("span", { className: "lbl" },
                "Daily targets",
                tg.isDefault ? ' (defaults)' : ''),
            h("button", { className: "chip s", onClick: () => app.nav('targets') }, "Edit targets")),
        h("div", { className: "card", style: { padding: 12 } },
            h("div", { className: "grid2", style: { gap: '10px 14px' } }, [['Energy', C.fmtE(tg.kcal, u) + ' ' + u.en], ['Protein', C.fmt0(tg.p) + ' g'], ['Carbs', C.fmt0(tg.c) + ' g'], ['Fat', C.fmt0(tg.f) + ' g'], ['Fiber', C.fmt0(tg.fib) + ' g'], ['Steps', C.fmt0(tg.steps)], ['Water', C.fmt0(C.toVol(tg.water_ml, u)) + ' ' + u.vol], ['Sleep', C.fmtHm(tg.sleep_min)], ['Goal weight', tg.goal_kg ? C.fmt1(C.toW(tg.goal_kg, u)) + ' ' + u.w : 'Not set']].map(([l, v]) => h("div", { key: l, className: "row between" },
                h("span", { className: "lbl" }, l),
                h("span", { className: "num b" }, v))))),
        h("div", { className: "card list" },
            row('Targets and recommendations', I.target, 'targets'),
            row('Calorie calculator', I.sigma, 'calc'),
            row('Watch and health data', I.watch, 'health'),
            row('Units', I.ruler, 'units'),
            row('Reminders', I.bell, 'reminders'),
            row('Privacy, backup and export', I.shield, 'privacy')),
        h("div", { className: "lbl xs", style: { textAlign: 'center', marginTop: 4 } },
            "Version ",
            APP_VERSION),
        h("div", { className: "lbl" }, "Appearance"),
        h("div", { className: "card col gap12", style: { padding: 14 } },
            h(Segs, { label: "Appearance", items: [['light', 'Light'], ['auto', 'Auto'], ['dark', 'Dark']], value: p.theme || 'light', onPick: (v) => app.patchProfile({ theme: v }) }),
            h(ThemeSwatches, null),
            h("div", { className: "lbl sm" }, "The gradient colours cards, buttons and charts. Macro and warning colours stay fixed so their meaning never changes.")),
        h("div", { className: "lbl sm", style: { textAlign: 'center' } }, "For personal tracking and general wellness. Not for diagnosis or treatment."));
}
export function ProfileEdit() {
    const app = useApp(), u = app.units;
    const [f, setF] = useState({ dob: app.profile.dob || '', sex: app.profile.sex || '', h: app.profile.height_cm ? Math.round(C.toLen(Number(app.profile.height_cm), u) * 10) / 10 : null });
    const cm = f.h == null ? null : C.fromLen(f.h, u);
    const ok = (!f.dob || /^\d{4}-\d\d-\d\d$/.test(f.dob)) && (cm == null || (cm >= 50 && cm <= 260));
    return h("div", { className: "col gap12" },
        h("div", { className: "card col gap12" },
            h(TextField, { label: "Date of birth", type: "date", max: C.today(), id: "dob", value: f.dob, onChange: (v) => setF({ ...f, dob: v }) }),
            h("label", { className: "f" },
                "Sex (used only in the BMR formula)",
                h(Segs, { items: [['male', 'Male'], ['female', 'Female']], value: f.sex, onPick: (v) => setF({ ...f, sex: v }) })),
            h(NumField, { label: 'Height (' + u.len + ')', id: "height", value: f.h, onChange: (v) => setF({ ...f, h: v }), unit: u.len, min: 0 }),
            !ok ? h("div", { className: "err" },
                "Check the height (",
                u.len === 'cm' ? '50–260 cm' : '20–102 in',
                ").") : null,
            h("button", { className: "btn", disabled: !ok, onClick: async () => { await app.patchProfile({ dob: f.dob, sex: f.sex, height_cm: cm == null ? '' : Math.round(cm * 10) / 10 }); app.toast('Profile saved'); app.back(); } }, "Save")),
        h("div", { className: "lbl sm" }, "Current weight comes from your latest weigh-in. Goal weight is under Targets."));
}
export function Units() {
    const app = useApp(), u = app.units;
    const setU = (k, v) => app.patchProfile({ units: JSON.stringify({ ...u, [k]: v }) });
    const rows = [['en', 'Energy', 'Food, budgets, calculator', [['kcal', 'kcal'], ['kJ', 'kJ']]], ['w', 'Body weight', 'Weigh-ins, goal, muscle and bone mass', [['kg', 'kg'], ['lb', 'lb']]], ['len', 'Body measurements', 'Waist, hip, height and other sites', [['cm', 'cm'], ['in', 'in']]], ['food', 'Food portions', 'Default when adding gram-based foods', [['g', 'g'], ['oz', 'oz']]], ['vol', 'Liquids', 'Water and drinks', [['ml', 'ml'], ['fl oz', 'fl oz']]]];
    return h("div", { className: "col gap12" },
        h("div", { className: "lbl" }, "Data is always stored in metric. These settings change only how numbers are shown and entered."),
        h("div", { className: "card list" }, rows.map(([k, l, d, o]) => h("div", { key: k, className: "li", style: { cursor: 'default' } },
            h("div", { className: "f1" },
                h("div", { className: "sb" }, l),
                h("div", { className: "lbl sm" }, d)),
            h("div", { style: { width: 128 } },
                h(Segs, { items: o, value: u[k], onPick: (v) => setU(k, v) }))))),
        h("div", { className: "lbl sm" }, "Spoons, cups and pieces stay food-specific: each food keeps its own gram weight for them."));
}
function download(name, text, type = 'text/csv') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
export function toCSV(rows, cols) { const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }; return '\uFEFF' + cols.join(',') + '\n' + rows.map((r) => cols.map((c) => esc(r[c])).join(',')).join('\n'); }
export const CSV_COLS = { diary: ['date', 'meal', 'name', 'qty', 'unit', 'grams', 'kcal', 'p', 'c', 'f', 'fib', 'origin'], weights: ['date', 'kg', 'note'], measures: ['date', 'site', 'value'], water: ['date', 'time', 'ml'], foods: ['name', 'kind', 'ref_qty', 'ref_unit', 'kcal', 'p', 'c', 'f', 'fib', 'sugar', 'sodium', 'piece_g', 'tbsp_g', 'tsp_g', 'cup_g', 'origin'], activity_daily: ['date', 'source', 'steps', 'distance_m', 'active_kcal', 'exercise_min'], sleep_daily: ['date', 'source', 'asleep_min', 'deep_min', 'rem_min', 'light_min', 'awake_min'], targets: ['effective_from', 'kcal', 'p', 'c', 'f', 'fib', 'steps', 'water_ml', 'sleep_min', 'goal_kg'] };
export function exportCSV(table, rows, name) { download(name + '-' + table + '-' + C.today() + '.csv', toCSV(rows.slice().sort((a, b) => String(a.date || a.effective_from || a.name).localeCompare(String(b.date || b.effective_from || b.name))), CSV_COLS[table])); }
export function Privacy() {
    const app = useApp();
    const [sheet, setSheet] = useState('');
    const [pin, setPin] = useState('');
    const [pin2, setPin2] = useState('');
    const [err, setErr] = useState('');
    const session = async () => db.meta('session');
    const doExport = async (table) => exportCSV(table, await db.all(table, app.profileId), app.name.replace(/\W+/g, '_'));
    const backup = async () => { const out = { app: 'health-app', version: 1, exported_at: new Date().toISOString(), profile: app.name, tables: {} }; for (const t of db.TABLES)
        out.tables[t] = await db.all(t, app.profileId); download('health-backup-' + app.name.replace(/\W+/g, '_') + '-' + C.today() + '.json', JSON.stringify(out, null, 1), 'application/json'); };
    const restore = async (file) => {
        try {
            const data = JSON.parse(await file.text());
            if (data.app !== 'health-app')
                throw new Error('Not a backup from this app');
            let n = 0;
            for (const t of db.TABLES)
                for (const r of data.tables[t] || []) {
                    if (t === 'profiles')
                        continue;
                    await db.save(t, app.profileId, { ...r, profile_id: app.profileId });
                    n++;
                }
            app.toast(n + ' records restored');
        }
        catch (e) {
            app.toast('Restore failed: ' + e.message);
        }
    };
    const changePin = async () => { setErr(''); if (pin2.length < 4) {
        setErr('New PIN must be 4–8 digits');
        return;
    } const s = await session(); const r = await sync.call({ action: 'changePin', token: s.token, oldPin: pin, newPin: pin2 }); if (r.ok) {
        app.toast('PIN changed');
        setSheet('');
        setPin('');
        setPin2('');
    }
    else
        setErr(r.error === 'login' ? 'Current PIN is wrong' : r.error); };
    const delAll = async () => { setErr(''); const s = await session(); const r = await sync.call({ action: 'deleteMyData', token: s.token, pin }); if (r.ok) {
        await db.wipeProfile(app.profileId);
        await db.setMeta('session', null);
        location.reload();
    }
    else
        setErr('PIN is wrong'); };
    return h("div", { className: "col gap12" },
        h("div", { className: "card col gap8" },
            h("div", { className: "sb" }, "Where your data lives"),
            h("div", { className: "sm", style: { lineHeight: 1.5 } }, "Your records are stored in your own Google Sheet, which only the account that deployed the backend can open. This phone keeps a copy so the app works offline. Photos are never stored. Nothing is sent to anyone else.")),
        h("div", { className: "lbl" }, "Export (opens in Excel or Google Sheets)"),
        h("div", { className: "card list" }, [['diary', 'Food diary'], ['weights', 'Weight'], ['measures', 'Body measurements'], ['water', 'Water'], ['foods', 'Food library'], ['targets', 'Target history']].map(([t, l]) => h("button", { key: t, className: "li", onClick: () => doExport(t) },
            h(Icon, { d: I.exp }),
            h("span", { className: "f1" },
                l,
                " (CSV)")))),
        h("div", { className: "lbl" }, "Backup"),
        h("div", { className: "card list" },
            h("button", { className: "li", onClick: backup },
                h(Icon, { d: I.exp }),
                h("span", { className: "f1" }, "Download full backup (JSON)")),
            h("label", { className: "li" },
                h(Icon, { d: I.imp }),
                h("span", { className: "f1" }, "Restore from a backup file"),
                h("input", { type: "file", accept: "application/json,.json", style: { display: 'none' }, onChange: (e) => e.target.files[0] && restore(e.target.files[0]) }))),
        h("div", { className: "lbl sm" }, "The backend also copies the whole Google Sheet to a \"Health App Backups\" Drive folder every night and keeps the last 14 copies."),
        h("div", { className: "lbl" }, "Security"),
        h("div", { className: "card list" },
            h("button", { className: "li", onClick: () => { setSheet('pin'); setErr(''); } },
                h(Icon, { d: I.lock }),
                h("span", { className: "f1" }, "Change PIN")),
            h("button", { className: "li", style: { color: 'var(--red)' }, onClick: () => { setSheet('delete'); setErr(''); } },
                h(Icon, { d: I.trash }),
                h("span", { className: "f1" }, "Delete my profile and all my data"))),
        h(Sheet, { open: sheet === 'pin', onClose: () => setSheet(''), title: "Change PIN" },
            h("div", { className: "col gap12" },
                h("label", { className: "f" },
                    "Current PIN",
                    h("input", { className: "inp", type: "password", inputMode: "numeric", value: pin, onChange: (e) => setPin(e.target.value.replace(/\D/g, '')) })),
                h("label", { className: "f" },
                    "New PIN (4\u20138 digits)",
                    h("input", { className: "inp", type: "password", inputMode: "numeric", maxLength: 8, value: pin2, onChange: (e) => setPin2(e.target.value.replace(/\D/g, '')) })),
                err ? h("div", { className: "err" }, err) : null,
                h("button", { className: "btn", onClick: changePin }, "Change PIN"))),
        h(Sheet, { open: sheet === 'delete', onClose: () => setSheet(''), title: "Delete everything?" },
            h("div", { className: "col gap12" },
                h("div", { className: "sm", style: { lineHeight: 1.5 } }, "This permanently removes your profile and every record of yours from the Google Sheet and this phone. Nightly backup copies in Drive are not touched. Download a backup first if you might want it. This cannot be undone."),
                h("label", { className: "f" },
                    "Enter your PIN to confirm",
                    h("input", { className: "inp", type: "password", inputMode: "numeric", value: pin, onChange: (e) => setPin(e.target.value.replace(/\D/g, '')) })),
                err ? h("div", { className: "err" }, err) : null,
                h("button", { className: "btn danger", disabled: pin.length < 4, onClick: delAll }, "Delete permanently"))));
}
