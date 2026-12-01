import { h, useState, useEffect } from '../react.js';
import * as db from '../db.js';
import * as sync from '../sync.js';
import { Icon, I, TextField } from '../ui.js';
const ERR = {
    setup_code: 'That setup code is not right. Find it in the Apps Script log after running setup().',
    name: 'Enter a name up to 40 characters.', name_taken: 'A profile with that name already exists.',
    pin_format: 'PIN must be 4 to 8 digits.', login: 'Wrong PIN.', locked: 'Too many wrong PINs. This profile is locked for 15 minutes.',
};
export function Setup({ onSignedIn }) {
    const [url, setUrl] = useState(sync.getApiUrl());
    const [profiles, setProfiles] = useState(null);
    const [mode, setMode] = useState(sync.getApiUrl() ? 'pick' : 'connect');
    const [sel, setSel] = useState(null);
    const [pin, setPin] = useState('');
    const [pin2, setPin2] = useState('');
    const [name, setName] = useState('');
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const connect = async (u = url) => {
        setBusy(true);
        setErr('');
        try {
            await sync.setApiUrl(u);
            const s = await sync.call({ action: 'status' });
            if (!s.ok)
                throw new Error(s.error || 'Unexpected reply');
            setProfiles(s.profiles);
            setMode(s.profiles.length ? 'pick' : 'create');
        }
        catch (e) {
            setErr('Could not reach the backend: ' + (e.message || e) + '. Check the web app address and that it is deployed for "Anyone".');
            setMode('connect');
        }
        setBusy(false);
    };
    useEffect(() => { if (sync.getApiUrl())
        connect(sync.getApiUrl()); }, []);
    const finish = async (res, nm) => {
        await db.setMeta('session', { profileId: res.profileId, name: nm, token: res.token });
        onSignedIn();
    };
    const login = async () => {
        setBusy(true);
        setErr('');
        try {
            const r = await sync.call({ action: 'login', profileId: sel.id, pin, device: navigator.userAgent.slice(0, 60) });
            if (!r.ok)
                setErr(ERR[r.error] || r.error);
            else
                await finish(r, sel.name);
        }
        catch (e) {
            setErr('Network problem: ' + e.message);
        }
        setBusy(false);
        setPin('');
    };
    const create = async () => {
        if (pin !== pin2) {
            setErr('The two PINs do not match.');
            return;
        }
        setBusy(true);
        setErr('');
        try {
            const r = await sync.call({ action: 'createProfile', setupCode: code, name, pin, device: navigator.userAgent.slice(0, 60) });
            if (!r.ok)
                setErr(ERR[r.error] || r.error);
            else
                await finish(r, name.trim());
        }
        catch (e) {
            setErr('Network problem: ' + e.message);
        }
        setBusy(false);
    };
    return h("div", { className: "shell" },
        h("div", { className: "main", style: { paddingTop: 'calc(env(safe-area-inset-top) + 32px)' } },
            h("div", { className: "col gap12", style: { maxWidth: 420, margin: '0 auto' } },
                h("div", { className: "row", style: { gap: 10 } },
                    h("span", { className: "av", style: { background: 'var(--accSoft)', color: 'var(--acc)' } },
                        h(Icon, { d: I.fork })),
                    h("div", { className: "big" }, "Health")),
                mode === 'connect' ? h("div", { className: "card col gap12" },
                    h("div", { className: "sb" }, "Connect to your backend"),
                    h("div", { className: "lbl sm" }, "Paste the web app address from Apps Script (Deploy \u2192 Manage deployments). It ends in /exec."),
                    h(TextField, { label: "Web app address", id: "apiurl", value: url, onChange: setUrl, placeholder: "https://script.google.com/macros/s/\u2026/exec" }),
                    h("button", { className: "btn", disabled: busy || !/^https:\/\//.test(url) && !/^http:\/\/localhost/.test(url), onClick: () => connect() }, busy ? 'Connecting…' : 'Connect')) : null,
                mode === 'pick' && profiles ? h("div", { className: "card list" },
                    profiles.map((p) => h("button", { key: p.id, className: "li", onClick: () => { setSel(p); setMode('pin'); setErr(''); } },
                        h("span", { className: "av", style: { borderRadius: 20 } }, String(p.name).slice(0, 1).toUpperCase()),
                        h("span", { className: "f1 sb" }, p.name),
                        h(Icon, { d: I.right, size: 18 }))),
                    h("button", { className: "li", style: { color: 'var(--acc)', fontWeight: 600 }, onClick: () => { setMode('create'); setErr(''); } },
                        h(Icon, { d: I.plus }),
                        "New profile")) : null,
                mode === 'pin' && sel ? h("div", { className: "card col gap12" },
                    h("div", { className: "sb" },
                        "Sign in as ",
                        sel.name),
                    h("label", { className: "f" },
                        "PIN",
                        h("input", { className: "inp num", id: "pin", type: "password", inputMode: "numeric", autoComplete: "current-password", maxLength: 8, value: pin, onChange: (e) => setPin(e.target.value.replace(/\D/g, '')), onKeyDown: (e) => { if (e.key === 'Enter' && pin.length >= 4)
                                login(); }, autoFocus: true })),
                    h("button", { className: "btn", disabled: busy || pin.length < 4, onClick: login }, busy ? 'Signing in…' : 'Sign in'),
                    h("button", { className: "btn2", onClick: () => { setMode('pick'); setErr(''); } }, "Choose another profile")) : null,
                mode === 'create' ? h("div", { className: "card col gap12" },
                    h("div", { className: "sb" }, "Create a profile"),
                    h(TextField, { label: "Name", id: "name", value: name, onChange: setName }),
                    h("label", { className: "f" },
                        "PIN (4\u20138 digits)",
                        h("input", { className: "inp num", id: "newpin", type: "password", inputMode: "numeric", autoComplete: "new-password", maxLength: 8, value: pin, onChange: (e) => setPin(e.target.value.replace(/\D/g, '')) })),
                    h("label", { className: "f" },
                        "Repeat PIN",
                        h("input", { className: "inp num", id: "newpin2", type: "password", inputMode: "numeric", autoComplete: "new-password", maxLength: 8, value: pin2, onChange: (e) => setPin2(e.target.value.replace(/\D/g, '')) })),
                    h(TextField, { label: "Setup code (from the Apps Script log)", id: "code", value: code, onChange: setCode }),
                    h("button", { className: "btn", disabled: busy || !name.trim() || pin.length < 4, onClick: create }, busy ? 'Creating…' : 'Create profile'),
                    profiles && profiles.length ? h("button", { className: "btn2", onClick: () => setMode('pick') }, "Back") : null) : null,
                err ? h("div", { className: "err", role: "alert" }, err) : null,
                mode !== 'connect' ? h("button", { className: "btn2", onClick: () => setMode('connect') }, "Change backend address") : null,
                h("div", { className: "lbl sm", style: { textAlign: 'center' } }, "For personal tracking and general wellness. Not for diagnosis or treatment."))));
}
