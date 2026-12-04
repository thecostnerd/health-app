export const SLEEP_PARTS = [
    { k: 'dur', l: 'Duration', max: 45 },
    { k: 'cont', l: 'Continuity', max: 20 },
    { k: 'reg', l: 'Regularity', max: 20 },
    { k: 'stg', l: 'Sleep stages', max: 15 },
];
export const SLEEP_BANDS = [[90, 'Excellent', '#10B981'], [80, 'Good', '#6366F1'], [60, 'Fair', '#F59E0B'], [0, 'Poor', '#F43F5E']];
export const bandOf = (s) => SLEEP_BANDS.find((b) => s >= b[0]);
const n = (v) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
const plateau = (v, zlo, lo, hi, zhi) => (v < lo ? Math.max(0, (v - zlo) / (lo - zlo)) : v > hi ? Math.max(0, (zhi - v) / (zhi - hi)) : 1);
const ramp = (v, full, zero) => Math.max(0, Math.min(1, (zero - v) / (zero - full)));
export function midMinutes(night) {
    const b = Date.parse(String(night.bed_at)), w = Date.parse(String(night.wake_at));
    if (isNaN(b) || isNaN(w) || w <= b || !windowOk(night))
        return null;
    const m = new Date((b + w) / 2);
    return (((m.getHours() * 60 + m.getMinutes()) - 18 * 60) + 1440) % 1440;
}
const hm = (m) => Math.floor(m / 60) + ' h ' + String(Math.round(m % 60)).padStart(2, '0') + ' m';
export function windowOk(night) {
    const b = Date.parse(String(night.bed_at)), w = Date.parse(String(night.wake_at)), a = Number(night.asleep_min), aw = Number(night.awake_min) || 0;
    if (isNaN(b) || isNaN(w) || !(a > 0))
        return false;
    return (w - b) / 60000 <= a + aw + 180;
}
export function clock(minFrom6pm) { const m = Math.round(minFrom6pm + 18 * 60) % 1440, h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0'); return (h % 12 || 12) + ':' + mm + (h < 12 ? ' am' : ' pm'); }
const median = (xs) => { const s = xs.slice().sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
export function scoreNight(night, before, targetMin = 480) {
    const asleep = n(night.asleep_min);
    if (asleep == null || asleep <= 0)
        return null;
    const tg = Math.max(300, targetMin || 480);
    const raw = {}, note = {};
    raw.dur = ramp(-asleep, -tg, -240);
    note.dur = hm(asleep) + ' of your ' + hm(tg).replace(' 00 m', '') + ' target';
    const awake = n(night.awake_min);
    const share = awake == null ? null : awake / (asleep + awake);
    raw.cont = share == null ? null : ramp(share, 0.06, 0.2);
    note.cont = share == null ? 'No awake data' : Math.round(awake) + ' min awake · asleep ' + Math.round((1 - share) * 100) + '% of the night';
    const deep = n(night.deep_min), rem = n(night.rem_min), staged = deep != null && rem != null && (deep > 0 || rem > 0);
    if (staged) {
        const dp = (deep / asleep) * 100, rp = (rem / asleep) * 100;
        raw.stg = (plateau(dp, 5, 13, 23, 35) + plateau(rp, 8, 18, 27, 40)) / 2;
        note.stg = 'Deep ' + Math.round(dp) + '% · REM ' + Math.round(rp) + '%';
    }
    else {
        raw.stg = null;
        note.stg = 'No stage data';
    }
    const mid = midMinutes(night);
    const prev = before.filter((x) => x.date < night.date).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 13).map(midMinutes).filter((x) => x != null);
    if (mid != null && prev.length >= 3) {
        const usual = median(prev), off = Math.abs(mid - usual);
        raw.reg = ramp(off, 15, 90);
        note.reg = 'Middle of the night ' + clock(mid) + ' · usual ' + clock(usual) + (off >= 1 ? ' (' + Math.round(off) + ' min off)' : '');
    }
    else {
        raw.reg = null;
        note.reg = mid == null ? (night.bed_at && !windowOk(night) ? 'Bed/wake times include a nap or a gap, so this part is left out' : 'No bed/wake times') : 'Needs 3 earlier nights';
    }
    const have = SLEEP_PARTS.filter((p) => raw[p.k] != null), haveMax = have.reduce((a, p) => a + p.max, 0);
    const scale = haveMax ? 100 / haveMax : 0;
    const lr = (vals, total) => { const fl = vals.map(Math.floor); let left = total - fl.reduce((a, v) => a + v, 0); vals.map((v, i) => [v - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) {
        fl[i]++;
        left--;
    } }); return fl; };
    const sc = SLEEP_PARTS.map((p) => (raw[p.k] == null ? 0 : raw[p.k] * p.max * scale)), mx = SLEEP_PARTS.map((p) => (raw[p.k] == null ? 0 : p.max * scale));
    const score = Math.round(sc.reduce((a, v) => a + v, 0)), ptsR = lr(sc, score), maxR = lr(mx, 100);
    const parts = {};
    SLEEP_PARTS.forEach((p, i) => { parts[p.k] = { pts: raw[p.k] == null ? null : ptsR[i], max: raw[p.k] == null ? p.max : maxR[i], note: note[p.k] }; });
    const b = bandOf(score);
    return { score, band: b[1], color: b[2], parts, staged, regular: raw.reg != null };
}
export function scoreAll(rows, targetFor) {
    const byDate = {};
    rows.forEach((r) => { if (!r.deleted && r.asleep_min != null && r.asleep_min !== '' && !isNaN(Number(r.asleep_min))) {
        const o = byDate[r.date];
        if (!o || (o.source === 'manual' && r.source !== 'manual') || String(r.synced_at || r.updated_at || '') > String(o.synced_at || o.updated_at || ''))
            byDate[r.date] = r;
    } });
    const sorted = Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date)), out = {};
    sorted.forEach((r, i) => { const s = scoreNight(r, sorted.slice(Math.max(0, i - 13), i), targetFor(r.date)); if (s)
        out[r.date] = s; });
    return out;
}
