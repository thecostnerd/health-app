/* Chichay Stress Score (0–100, higher = more stress): one method for Apple Watch and Garmin.
   Built only from heart rate, resting heart rate, steps and sleep times — the data both watches send.
   (Garmin does not pass its own stress score or HRV to Health Connect, so neither is used.)
   - The awake day is cut into 15-minute blocks. Blocks with walking/exercise are "active" and not scored.
   - A still block's level = how far its average heart rate is above your own resting heart rate:
       +0 bpm → 0, +8 → 25, +16 → 50, +24 → 75, +32 or more → 100.
   - Daytime stress = average level of the still blocks (needs at least 2 hours of still blocks).
   - Overnight = average heart rate while asleep vs. your own usual sleeping heart rate: +0 → 0, +10 bpm or more → 100.
   - Day score = 75% daytime + 25% overnight (daytime only when there was no sleep data).
   Your baseline (resting and sleeping heart rate) is the median of the previous 30 days; 7 days are needed first. */
export const STRESS_BANDS: [number, string, string][] = [[76, 'High', '#F43F5E'], [51, 'Medium', '#F59E0B'], [26, 'Low', '#38BDF8'], [0, 'Rest', '#10B981']];
export const stressBand = (s: number) => STRESS_BANDS.find((b) => s >= b[0])!;
export const BLOCK_MIN = 15, ACTIVE_STEPS = 250, MIN_STILL_BLOCKS = 8, BASE_DAYS = 30, BASE_MIN_DAYS = 7;

export interface HrSample { t: number; bpm: number }
export interface StepSample { s: number; e: number; n: number }
export interface StressDay {
  date: string; score: number | null; day_score: number | null; night_score: number | null;
  rest_min: number; low_min: number; med_min: number; high_min: number; active_min: number;
  blocks: string;            // one character per 15 minutes from 00:00: 0–3 = rest/low/medium/high, a = active, z = asleep, - = no reading
  rhr: number | null; sleep_hr: number | null; base_rhr: number | null; base_sleep_hr: number | null; baseline_days: number;
}
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const median = (xs: number[]) => { if (!xs.length) return null; const s = xs.slice().sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
export const blockLevel = (elev: number) => clamp((elev / 32) * 100);
const lvlChar = (l: number) => (l >= 76 ? '3' : l >= 51 ? '2' : l >= 26 ? '1' : '0');

/** One day. dayStart = local midnight (ms). sleep = [bedMs, wakeMs] spans touching this day. history = earlier days' {rhr, sleep_hr}. */
export function stressForDay(date: string, dayStart: number, hr: HrSample[], steps: StepSample[], sleep: [number, number][], deviceRhr: number | null, history: { rhr: number | null; sleep_hr: number | null }[]): StressDay {
  const N = (24 * 60) / BLOCK_MIN, ms = BLOCK_MIN * 60000, blocks: string[] = [];
  const asleep = (t: number) => sleep.some(([b, w]) => t >= b && t < w);
  const sleepHr = hr.filter((x) => asleep(x.t)).map((x) => x.bpm);
  const stillLevels: number[] = []; let active = 0;
  const hist = history.slice(-BASE_DAYS), baseR = median(hist.map((h) => h.rhr).filter((x) => x != null) as number[]), baseS = median(hist.map((h) => h.sleep_hr).filter((x) => x != null) as number[]);
  const ready = hist.filter((h) => h.rhr != null).length >= BASE_MIN_DAYS;
  const ref = ready ? baseR : null;
  // Steps per block (a step record is spread evenly over its time)
  const stepIn = new Array(N).fill(0);
  steps.forEach((r) => { const len = Math.max(1, r.e - r.s); for (let i = Math.max(0, Math.floor((r.s - dayStart) / ms)); i < N && dayStart + i * ms < r.e; i++) { const a = Math.max(r.s, dayStart + i * ms), b = Math.min(r.e, dayStart + (i + 1) * ms); if (b > a) stepIn[i] += (r.n * (b - a)) / len; } });
  for (let i = 0; i < N; i++) {
    const a = dayStart + i * ms, mid = a + ms / 2;
    if (asleep(mid)) { blocks.push('z'); continue; }
    if (stepIn[i] > ACTIVE_STEPS || (i > 0 && stepIn[i - 1] > ACTIVE_STEPS * 2)) { blocks.push('a'); active++; continue; }   // moving, or just after hard movement
    const inB = hr.filter((x) => x.t >= a && x.t < a + ms).map((x) => x.bpm);
    if (!inB.length || ref == null) { blocks.push('-'); continue; }
    const lvl = blockLevel(inB.reduce((s, v) => s + v, 0) / inB.length - ref); stillLevels.push(lvl); blocks.push(lvlChar(lvl));
  }
  const sHr = sleepHr.length >= 10 ? Math.round(sleepHr.reduce((s, v) => s + v, 0) / sleepHr.length) : null;
  const dayScore = stillLevels.length >= MIN_STILL_BLOCKS ? Math.round(stillLevels.reduce((s, v) => s + v, 0) / stillLevels.length) : null;
  const nightScore = ready && sHr != null && baseS != null ? Math.round(clamp(((sHr - baseS) / 10) * 100)) : null;
  const score = dayScore == null ? null : nightScore == null ? dayScore : Math.round(dayScore * 0.75 + nightScore * 0.25);
  const cnt = (c: string) => blocks.filter((b) => b === c).length * BLOCK_MIN;
  return { date, score, day_score: dayScore, night_score: nightScore, rest_min: cnt('0'), low_min: cnt('1'), med_min: cnt('2'), high_min: cnt('3'), active_min: active * BLOCK_MIN, blocks: blocks.join(''),
    rhr: deviceRhr != null ? Math.round(deviceRhr) : null, sleep_hr: sHr, base_rhr: baseR != null ? Math.round(baseR) : null, base_sleep_hr: baseS != null ? Math.round(baseS) : null, baseline_days: hist.filter((h) => h.rhr != null).length };
}
