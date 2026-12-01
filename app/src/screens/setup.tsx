import { h, useState, useEffect } from '../react.js';
import * as db from '../db.js';
import * as sync from '../sync.js';
import { Icon, I, TextField } from '../ui.js';

const ERR: Record<string, string> = {
  setup_code: 'That setup code is not right. Find it in the Apps Script log after running setup().',
  name: 'Enter a name up to 40 characters.', name_taken: 'A profile with that name already exists.',
  pin_format: 'PIN must be 4 to 8 digits.', login: 'Wrong PIN.', locked: 'Too many wrong PINs. This profile is locked for 15 minutes.',
};

export function Setup({ onSignedIn }: any) {
  const [url, setUrl] = useState(sync.getApiUrl());
  const [profiles, setProfiles] = useState<any[] | null>(null);
  const [mode, setMode] = useState<'connect' | 'pick' | 'pin' | 'create'>(sync.getApiUrl() ? 'pick' : 'connect');
  const [sel, setSel] = useState<any>(null);
  const [pin, setPin] = useState(''); const [pin2, setPin2] = useState(''); const [name, setName] = useState(''); const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');

  const connect = async (u = url) => {
    setBusy(true); setErr('');
    try {
      await sync.setApiUrl(u);
      const s = await sync.call({ action: 'status' });
      if (!s.ok) throw new Error(s.error || 'Unexpected reply');
      setProfiles(s.profiles); setMode(s.profiles.length ? 'pick' : 'create');
    } catch (e: any) { setErr('Could not reach the backend: ' + (e.message || e) + '. Check the web app address and that it is deployed for "Anyone".'); setMode('connect'); }
    setBusy(false);
  };
  useEffect(() => { if (sync.getApiUrl()) connect(sync.getApiUrl()); }, []);

  const finish = async (res: any, nm: string) => {
    await db.setMeta('session', { profileId: res.profileId, name: nm, token: res.token });
    onSignedIn();
  };
  const login = async () => {
    setBusy(true); setErr('');
    try { const r = await sync.call({ action: 'login', profileId: sel.id, pin, device: navigator.userAgent.slice(0, 60) }); if (!r.ok) setErr(ERR[r.error] || r.error); else await finish(r, sel.name); }
    catch (e: any) { setErr('Network problem: ' + e.message); }
    setBusy(false); setPin('');
  };
  const create = async () => {
    if (pin !== pin2) { setErr('The two PINs do not match.'); return; }
    setBusy(true); setErr('');
    try { const r = await sync.call({ action: 'createProfile', setupCode: code, name, pin, device: navigator.userAgent.slice(0, 60) }); if (!r.ok) setErr(ERR[r.error] || r.error); else await finish(r, name.trim()); }
    catch (e: any) { setErr('Network problem: ' + e.message); }
    setBusy(false);
  };

  return <div className="shell"><div className="main" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 32px)' }}>
    <div className="col gap12" style={{ maxWidth: 420, margin: '0 auto' }}>
      <div className="row" style={{ gap: 10 }}><span className="av" style={{ background: 'var(--accSoft)', color: 'var(--acc)' }}><Icon d={I.fork} /></span><div className="big">Health</div></div>
      {mode === 'connect' ? <div className="card col gap12">
        <div className="sb">Connect to your backend</div>
        <div className="lbl sm">Paste the web app address from Apps Script (Deploy → Manage deployments). It ends in /exec.</div>
        <TextField label="Web app address" id="apiurl" value={url} onChange={setUrl} placeholder="https://script.google.com/macros/s/…/exec" />
        <button className="btn" disabled={busy || !/^https:\/\//.test(url) && !/^http:\/\/localhost/.test(url)} onClick={() => connect()}>{busy ? 'Connecting…' : 'Connect'}</button>
      </div> : null}
      {mode === 'pick' && profiles ? <div className="card list">
        {profiles.map((p) => <button key={p.id} className="li" onClick={() => { setSel(p); setMode('pin'); setErr(''); }}><span className="av" style={{ borderRadius: 20 }}>{String(p.name).slice(0, 1).toUpperCase()}</span><span className="f1 sb">{p.name}</span><Icon d={I.right} size={18} /></button>)}
        <button className="li" style={{ color: 'var(--acc)', fontWeight: 600 }} onClick={() => { setMode('create'); setErr(''); }}><Icon d={I.plus} />New profile</button>
      </div> : null}
      {mode === 'pin' && sel ? <div className="card col gap12">
        <div className="sb">Sign in as {sel.name}</div>
        <label className="f">PIN<input className="inp num" id="pin" type="password" inputMode="numeric" autoComplete="current-password" maxLength={8} value={pin} onChange={(e: any) => setPin(e.target.value.replace(/\D/g, ''))} onKeyDown={(e: any) => { if (e.key === 'Enter' && pin.length >= 4) login(); }} autoFocus /></label>
        <button className="btn" disabled={busy || pin.length < 4} onClick={login}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <button className="btn2" onClick={() => { setMode('pick'); setErr(''); }}>Choose another profile</button>
      </div> : null}
      {mode === 'create' ? <div className="card col gap12">
        <div className="sb">Create a profile</div>
        <TextField label="Name" id="name" value={name} onChange={setName} />
        <label className="f">PIN (4–8 digits)<input className="inp num" id="newpin" type="password" inputMode="numeric" autoComplete="new-password" maxLength={8} value={pin} onChange={(e: any) => setPin(e.target.value.replace(/\D/g, ''))} /></label>
        <label className="f">Repeat PIN<input className="inp num" id="newpin2" type="password" inputMode="numeric" autoComplete="new-password" maxLength={8} value={pin2} onChange={(e: any) => setPin2(e.target.value.replace(/\D/g, ''))} /></label>
        <TextField label="Setup code (from the Apps Script log)" id="code" value={code} onChange={setCode} />
        <button className="btn" disabled={busy || !name.trim() || pin.length < 4} onClick={create}>{busy ? 'Creating…' : 'Create profile'}</button>
        {profiles && profiles.length ? <button className="btn2" onClick={() => setMode('pick')}>Back</button> : null}
      </div> : null}
      {err ? <div className="err" role="alert">{err}</div> : null}
      {mode !== 'connect' ? <button className="btn2" onClick={() => setMode('connect')}>Change backend address</button> : null}
      <div className="lbl sm" style={{ textAlign: 'center' }}>For personal tracking and general wellness. Not for diagnosis or treatment.</div>
    </div>
  </div></div>;
}
