/* Chichay Sleep Score (0–100): one method for Apple Watch and Garmin, using only data both send.
   Duration 45 · Continuity 20 · Regularity 20 · Sleep stages 15. Missing parts are shared out over the others.
   v0.11: Continuity uses sleep efficiency (share of the night spent asleep) instead of raw awake minutes, so a long
   night isn't punished for the same number of brief wakes; REM's full-points range is 18–27 % (wearables differ). */
export const SLEEP_PARTS = [
  { k: 'dur', l: 'Duration', max: 45 },
  { k: 'cont', l: 'Continuity', max: 20 },
  { k: 'reg', l: 'Regularity', max: 20 },
  { k: 'stg', l: 'Sleep stages', max: 15 },
] as const;
export const SLEEP_BANDS: [number, string, string][] = [[90, 'Excellent', '#10B981'], [80, 'Good', '#6366F1'], [60, 'Fair', '#F59E0B'], [0, 'Poor', '#F43F5E']];
export const bandOf = (s: number) => SLEEP_BANDS.find((b) => s >= b[0])!;

const n = (v: any) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
/** 1 inside [lo, hi], falling in a straight line to 0 at zlo (below) or zhi (above). */
const plateau = (v: number, zlo: number, lo: number, hi: number, zhi: number) => (v < lo ? Math.max(0, (v - zlo) / (lo - zlo)) : v > hi ? Math.max(0, (zhi - v) / (zhi - hi)) : 1);
const ramp = (v: number, full: number, zero: number) => Math.max(0, Math.min(1, (zero - v) / (zero - full)));   // full points at ≤ full, 0 at ≥ zero

/** Minutes after midnight of the night's middle, local time, shifted so 18:00 → 0 (keeps nights continuous). */
export function midMinutes(night: any): number | null {
  const b = Date.parse(String(night.bed_at)), w = Date.parse(String(night.wake_at));
  if (isNaN(b) || isNaN(w) || w <= b || !windowOk(night)) return null;
  const m = new Date((b + w) / 2); return (((m.getHours() * 60 + m.getMinutes()) - 18 * 60) + 1440) % 1440;
}
const hm = (m: number) => Math.floor(m / 60) + ' h ' + String(Math.round(m % 60)).padStart(2, '0') + ' m';
/** v0.10.2: bed → wake should roughly match the time asleep (+ awake). A window more than 3 h longer than that
 *  means a nap or another sleep record was joined to the night, so its middle can't be trusted for Regularity. */
export function windowOk(night: any): boolean {
  const b = Date.parse(String(night.bed_at)), w = Date.parse(String(night.wake_at)), a = Number(night.asleep_min), aw = Number(night.awake_min) || 0;
  if (isNaN(b) || isNaN(w) || !(a > 0)) return false;
  return (w - b) / 60000 <= a + aw + 180;
}
/** Clock time of a night's middle in the phone's time zone, e.g. "3:05 am". */
export function clock(minFrom6pm: number) { const m = Math.round(minFrom6pm + 18 * 60) % 1440, h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0'); return (h % 12 || 12) + ':' + mm + (h < 12 ? ' am' : ' pm'); }
const median = (xs: number[]) => { const s = xs.slice().sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

export interface SleepScore { score: number; band: string; color: string; parts: Record<string, { pts: number | null; max: number; note: string }>; staged: boolean; regular: boolean }

/** Score one night. `before` = earlier nights (any order); the 13 most recent before this night are used for regularity. */
export function scoreNight(night: any, before: any[], targetMin = 480): SleepScore | null {
  const asleep = n(night.asleep_min); if (asleep == null || asleep <= 0) return null;
  const tg = Math.max(300, targetMin || 480);
  const raw: Record<string, number | null> = {}, note: Record<string, string> = {};
  raw.dur = ramp(-asleep, -tg, -240); note.dur = hm(asleep) + ' of your ' + hm(tg).replace(' 00 m', '') + ' target';
  const awake = n(night.awake_min);
  // Sleep efficiency: asleep ÷ (asleep + awake). Full points when awake time is ≤ 6 % of the night, 0 at ≥ 20 %.
  const share = awake == null ? null : awake / (asleep + awake);
  raw.cont = share == null ? null : ramp(share, 0.06, 0.2); note.cont = share == null ? 'No awake data' : Math.round(awake!) + ' min awake · asleep ' + Math.round((1 - share) * 100) + '% of the night';
  const deep = n(night.deep_min), rem = n(night.rem_min), staged = deep != null && rem != null && (deep > 0 || rem > 0);
  if (staged) { const dp = (deep! / asleep) * 100, rp = (rem! / asleep) * 100;
    raw.stg = (plateau(dp, 5, 13, 23, 35) + plateau(rp, 8, 18, 27, 40)) / 2; note.stg = 'Deep ' + Math.round(dp) + '% · REM ' + Math.round(rp) + '%';
  } else { raw.stg = null; note.stg = 'No stage data'; }
  const mid = midMinutes(night);
  const prev = before.filter((x) => x.date < night.date).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 13).map(midMinutes).filter((x) => x != null) as number[];
  if (mid != null && prev.length >= 3) { const usual = median(prev), off = Math.abs(mid - usual); raw.reg = ramp(off, 15, 90); note.reg = 'Middle of the night ' + clock(mid) + ' · usual ' + clock(usual) + (off >= 1 ? ' (' + Math.round(off) + ' min off)' : ''); }
  else { raw.reg = null; note.reg = mid == null ? (night.bed_at && !windowOk(night) ? 'Bed/wake times include a nap or a gap, so this part is left out' : 'No bed/wake times') : 'Needs 3 earlier nights'; }
  // Share missing parts' points out over the parts we have.
  const have = SLEEP_PARTS.filter((p) => raw[p.k] != null), haveMax = have.reduce((a, p) => a + p.max, 0);
  const scale = haveMax ? 100 / haveMax : 0;
  // Round so the shown parts add up exactly to the score (largest remainder), and show each part's share of 100.
  const lr = (vals: number[], total: number) => { const fl = vals.map(Math.floor); let left = total - fl.reduce((a, v) => a + v, 0); vals.map((v, i) => [v - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { fl[i]++; left--; } }); return fl; };
  const sc = SLEEP_PARTS.map((p) => (raw[p.k] == null ? 0 : (raw[p.k] as number) * p.max * scale)), mx = SLEEP_PARTS.map((p) => (raw[p.k] == null ? 0 : p.max * scale));
  const score = Math.round(sc.reduce((a, v) => a + v, 0)), ptsR = lr(sc, score), maxR = lr(mx, 100);
  const parts: SleepScore['parts'] = {};
  SLEEP_PARTS.forEach((p, i) => { parts[p.k] = { pts: raw[p.k] == null ? null : ptsR[i], max: raw[p.k] == null ? p.max : maxR[i], note: note[p.k] }; });
  const b = bandOf(score);
  return { score, band: b[1], color: b[2], parts, staged, regular: raw.reg != null };
}

/** Scores for many nights at once (each night compared with the nights before it). */
export function scoreAll(rows: any[], targetFor: (date: string) => number): Record<string, SleepScore> {
  const byDate: Record<string, any> = {}; rows.forEach((r) => { if (!r.deleted && r.asleep_min != null && r.asleep_min !== '' && !isNaN(Number(r.asleep_min))) { const o = byDate[r.date]; if (!o || (o.source === 'manual' && r.source !== 'manual') || String(r.synced_at || r.updated_at || '') > String(o.synced_at || o.updated_at || '')) byDate[r.date] = r; } });
  const sorted = Object.values(byDate).sort((a: any, b: any) => a.date.localeCompare(b.date)), out: Record<string, SleepScore> = {};
  sorted.forEach((r, i) => { const s = scoreNight(r, sorted.slice(Math.max(0, i - 13), i), targetFor(r.date)); if (s) out[r.date] = s; });
  return out;
}
