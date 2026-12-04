export const STRESS_BANDS = [[76, 'High', '#F43F5E'], [51, 'Medium', '#F59E0B'], [26, 'Low', '#38BDF8'], [0, 'Rest', '#10B981']];
export const stressBand = (s) => STRESS_BANDS.find((b) => s >= b[0]);
export const BLOCK_MIN = 15, ACTIVE_STEPS = 250, MIN_STILL_BLOCKS = 8, BASE_DAYS = 30, BASE_MIN_DAYS = 7, CALM_MIN_DAYS = 5, FULL_BPM = 24, EXERT_BPM = 40, RECOVER_BPM = 12, MIN_SAMPLES = 2, CALM_FALLBACK = 6;
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const median = (xs) => { if (!xs.length)
    return null; const s = xs.slice().sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
export const blockLevel = (elev) => clamp((elev / FULL_BPM) * 100);
const pct = (xs, p) => { if (!xs.length)
    return null; const s = xs.slice().sort((a, b) => a - b), i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
const lvlChar = (l) => (l >= 76 ? '3' : l >= 51 ? '2' : l >= 26 ? '1' : '0');
export function stressForDay(date, dayStart, hr, steps, sleep, deviceRhr, history) {
    const N = (24 * 60) / BLOCK_MIN, ms = BLOCK_MIN * 60000, blocks = [];
    const asleep = (t) => sleep.some(([b, w]) => t >= b && t < w);
    const sleepHr = hr.filter((x) => asleep(x.t)).map((x) => x.bpm);
    const stillLevels = [];
    let active = 0;
    const hist = history.slice(-BASE_DAYS), baseR = median(hist.map((h) => h.rhr).filter((x) => x != null)), baseS = median(hist.map((h) => h.sleep_hr).filter((x) => x != null));
    const ready = hist.filter((h) => h.rhr != null).length >= BASE_MIN_DAYS;
    const calms = hist.map((h) => h.still_hr).filter((x) => x != null && !isNaN(Number(x)));
    const ref = !ready ? null : calms.length >= CALM_MIN_DAYS ? median(calms) : baseR != null ? baseR + CALM_FALLBACK : null;
    const stepIn = new Array(N).fill(0);
    steps.forEach((r) => { const len = Math.max(1, r.e - r.s); for (let i = Math.max(0, Math.floor((r.s - dayStart) / ms)); i < N && dayStart + i * ms < r.e; i++) {
        const a = Math.max(r.s, dayStart + i * ms), b = Math.min(r.e, dayStart + (i + 1) * ms);
        if (b > a)
            stepIn[i] += (r.n * (b - a)) / len;
    } });
    const stillMeans = [];
    let realActive = false;
    for (let i = 0; i < N; i++) {
        const wasReal = realActive;
        realActive = false;
        const a = dayStart + i * ms, mid = a + ms / 2;
        if (asleep(mid)) {
            blocks.push('z');
            continue;
        }
        if (stepIn[i] > ACTIVE_STEPS || (i > 0 && stepIn[i - 1] > ACTIVE_STEPS * 2)) {
            blocks.push('a');
            active++;
            realActive = stepIn[i] > ACTIVE_STEPS;
            continue;
        }
        const inB = hr.filter((x) => x.t >= a && x.t < a + ms).map((x) => x.bpm);
        if (inB.length < MIN_SAMPLES) {
            blocks.push('-');
            continue;
        }
        const avg = inB.reduce((s, v) => s + v, 0) / inB.length;
        const calmGuess = ref != null ? ref : baseR != null ? baseR + CALM_FALLBACK : null;
        if (calmGuess != null && avg >= calmGuess + EXERT_BPM) {
            blocks.push('a');
            active++;
            realActive = true;
            continue;
        }
        if (calmGuess != null && wasReal && avg >= calmGuess + RECOVER_BPM) {
            blocks.push('a');
            active++;
            continue;
        }
        stillMeans.push(avg);
        if (ref == null) {
            blocks.push('-');
            continue;
        }
        const lvl = blockLevel(avg - ref);
        stillLevels.push(lvl);
        blocks.push(lvlChar(lvl));
    }
    const stillHr = stillMeans.length >= MIN_STILL_BLOCKS ? Math.round(pct(stillMeans, 0.25)) : null;
    const sHr = sleepHr.length >= 10 ? Math.round(sleepHr.reduce((s, v) => s + v, 0) / sleepHr.length) : null;
    const dayScore = stillLevels.length >= MIN_STILL_BLOCKS ? Math.round(stillLevels.reduce((s, v) => s + v, 0) / stillLevels.length) : null;
    const nightScore = ready && sHr != null && baseS != null ? Math.round(clamp(((sHr - baseS) / 10) * 100)) : null;
    const score = dayScore == null ? null : nightScore == null ? dayScore : Math.round(dayScore * 0.75 + nightScore * 0.25);
    const cnt = (c) => blocks.filter((b) => b === c).length * BLOCK_MIN;
    return { date, score, day_score: dayScore, night_score: nightScore, rest_min: cnt('0'), low_min: cnt('1'), med_min: cnt('2'), high_min: cnt('3'), active_min: active * BLOCK_MIN, blocks: blocks.join(''),
        rhr: deviceRhr != null ? Math.round(deviceRhr) : null, sleep_hr: sHr, base_rhr: baseR != null ? Math.round(baseR) : null, base_sleep_hr: baseS != null ? Math.round(baseS) : null, baseline_days: hist.filter((h) => h.rhr != null).length, still_hr: stillHr };
}
