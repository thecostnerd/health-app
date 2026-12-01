export function localDay(iso) {
    const d = typeof iso === 'string' ? new Date(iso) : iso;
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
export function startOfDayAgo(days, now = new Date()) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 0, 0, 0, 0);
    return d.toISOString();
}
export function bucketsByDay(samples) {
    const out = {};
    (samples || []).forEach((s) => { if (s && s.value != null && !isNaN(Number(s.value))) {
        const k = localDay(s.startDate);
        out[k] = (out[k] || 0) + Number(s.value);
    } });
    return out;
}
const ASLEEP = new Set(['asleep', 'deep', 'rem', 'light']);
const srcKey = (s) => String(s.sourceId || s.sourceName || 'unknown');
export function sleepSegments(samples) {
    const out = [];
    (samples || []).forEach((s) => {
        const source = srcKey(s);
        if (Array.isArray(s.stages) && s.stages.length)
            s.stages.forEach((st) => out.push({ start: Date.parse(st.startDate), end: Date.parse(st.endDate), stage: st.stage || 'asleep', source }));
        else
            out.push({ start: Date.parse(s.startDate), end: Date.parse(s.endDate), stage: s.sleepState || 'asleep', source });
    });
    return out.filter((x) => isFinite(x.start) && isFinite(x.end) && x.end > x.start);
}
export function sleepNights(samples, prefer = '') {
    const segs = sleepSegments(samples);
    const bySource = {};
    segs.forEach((s) => (bySource[s.source] = bySource[s.source] || []).push(s));
    const candidates = {};
    Object.keys(bySource).forEach((src) => {
        const list = bySource[src].sort((a, b) => a.start - b.start);
        let cluster = [];
        const flush = () => {
            if (!cluster.length)
                return;
            const start = Math.min(...cluster.map((c) => c.start)), end = Math.max(...cluster.map((c) => c.end));
            const mins = {};
            const edges = Array.from(new Set(cluster.flatMap((c) => [c.start, c.end]))).sort((a, b) => a - b);
            const RANK = { deep: 5, rem: 4, light: 3, asleep: 2, awake: 1, inBed: 0 };
            for (let i = 0; i < edges.length - 1; i++) {
                const a = edges[i], b = edges[i + 1], mid = (a + b) / 2;
                const here = cluster.filter((c) => c.start <= mid && c.end >= mid);
                if (!here.length)
                    continue;
                const top = here.reduce((x, y) => ((RANK[y.stage] ?? 0) > (RANK[x.stage] ?? 0) ? y : x));
                mins[top.stage] = (mins[top.stage] || 0) + (b - a) / 60000;
            }
            const asleep = ['asleep', 'deep', 'rem', 'light'].reduce((t, k) => t + (mins[k] || 0), 0);
            if (asleep >= 20) {
                const staged = !!(mins.deep || mins.rem || mins.light);
                const r = (v) => Math.round(v || 0);
                (candidates[localDay(new Date(end))] = candidates[localDay(new Date(end))] || []).push({
                    date: localDay(new Date(end)), source: src, asleep_min: r(asleep),
                    deep_min: staged ? r(mins.deep) : null, rem_min: staged ? r(mins.rem) : null, light_min: staged ? r((mins.light || 0) + (mins.asleep || 0)) : null,
                    awake_min: mins.awake != null ? r(mins.awake) : null, bed_at: new Date(start).toISOString(), wake_at: new Date(end).toISOString(), staged,
                });
            }
            cluster = [];
        };
        list.forEach((s) => {
            const lastEnd = cluster.length ? Math.max(...cluster.map((c) => c.end)) : 0;
            if (cluster.length && s.start - lastEnd > 3 * 3600000)
                flush();
            cluster.push(s);
        });
        flush();
    });
    return Object.keys(candidates).sort().map((date) => {
        const list = candidates[date];
        const sources = Array.from(new Set(list.map((n) => n.source)));
        const total = (src) => list.filter((n) => n.source === src).reduce((t, n) => t + n.asleep_min, 0);
        const pick = (prefer && sources.find((s) => s.toLowerCase().includes(prefer.toLowerCase()))) || sources.sort((a, b) => total(b) - total(a))[0];
        const mine = list.filter((n) => n.source === pick).sort((a, b) => b.asleep_min - a.asleep_min);
        const main = mine[0];
        const sum = (k) => (mine.some((n) => n[k] != null) ? mine.reduce((t, n) => t + (n[k] || 0), 0) : null);
        return { ...main, asleep_min: sum('asleep_min'), deep_min: sum('deep_min'), rem_min: sum('rem_min'), light_min: sum('light_min'), awake_min: sum('awake_min') };
    });
}
export function sourceLabel(platform, src) {
    const s = String(src || '').toLowerCase();
    if (s.includes('garmin'))
        return 'garmin';
    if (platform === 'ios')
        return 'apple';
    if (s.includes('samsung') || s.includes('shealth'))
        return 'samsung';
    return 'health_connect';
}
export const isAsleep = (stage) => ASLEEP.has(stage);
