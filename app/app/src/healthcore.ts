// Pure helpers for turning Apple Health / Health Connect results into one row per day.
// No browser or plugin calls here, so it can be unit-tested.

/** Local calendar day (YYYY-MM-DD) of an ISO timestamp, in the phone's time zone. */
export function localDay(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const p = (n: number) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
/** Local midnight `days` days before today, as ISO. */
export function startOfDayAgo(days: number, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 0, 0, 0, 0);
  return d.toISOString();
}

/** Daily buckets from queryAggregated → { 'YYYY-MM-DD': value }. A bucket is dated by its start (local midnight). */
export function bucketsByDay(samples: { startDate: string; value: number }[] | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  (samples || []).forEach((s) => { if (s && s.value != null && !isNaN(Number(s.value))) { const k = localDay(s.startDate); out[k] = (out[k] || 0) + Number(s.value); } });
  return out;
}

export interface Segment { start: number; end: number; stage: string; source: string }
export interface Night { date: string; source: string; asleep_min: number; deep_min: number | null; rem_min: number | null; light_min: number | null; awake_min: number | null; bed_at: string; wake_at: string; staged: boolean }

const ASLEEP = new Set(['asleep', 'deep', 'rem', 'light']);
const srcKey = (s: any) => String(s.sourceId || s.sourceName || 'unknown');

/** Break sleep samples (HealthKit segments or Health Connect sessions with stages) into plain segments. */
export function sleepSegments(samples: any[] | undefined): Segment[] {
  const out: Segment[] = [];
  (samples || []).forEach((s) => {
    const source = srcKey(s);
    if (Array.isArray(s.stages) && s.stages.length) s.stages.forEach((st: any) => out.push({ start: Date.parse(st.startDate), end: Date.parse(st.endDate), stage: st.stage || 'asleep', source }));
    else out.push({ start: Date.parse(s.startDate), end: Date.parse(s.endDate), stage: s.sleepState || 'asleep', source });
  });
  return out.filter((x) => isFinite(x.start) && isFinite(x.end) && x.end > x.start);
}

/**
 * Group segments into nights, one per wake-up day, using a single source per night so that two apps
 * writing the same night (e.g. Garmin and Samsung Health) are never added together.
 * `prefer` = substring of a source id/name to pick when present (e.g. 'garmin').
 */
export function sleepNights(samples: any[] | undefined, prefer = ''): Night[] {
  const segs = sleepSegments(samples);
  const bySource: Record<string, Segment[]> = {};
  segs.forEach((s) => (bySource[s.source] = bySource[s.source] || []).push(s));
  const candidates: Record<string, Night[]> = {};
  Object.keys(bySource).forEach((src) => {
    const list = bySource[src].sort((a, b) => a.start - b.start);
    let cluster: Segment[] = [];
    const flush = () => {
      if (!cluster.length) return;
      const start = Math.min(...cluster.map((c) => c.start)), end = Math.max(...cluster.map((c) => c.end));
      // Minutes per stage, without double counting overlaps inside one source (e.g. 'inBed' around 'asleep').
      const mins: Record<string, number> = {};
      const edges = Array.from(new Set(cluster.flatMap((c) => [c.start, c.end]))).sort((a, b) => a - b);
      const RANK: Record<string, number> = { deep: 5, rem: 4, light: 3, asleep: 2, awake: 1, inBed: 0 };
      for (let i = 0; i < edges.length - 1; i++) {
        const a = edges[i], b = edges[i + 1], mid = (a + b) / 2;
        const here = cluster.filter((c) => c.start <= mid && c.end >= mid);
        if (!here.length) continue;
        const top = here.reduce((x, y) => ((RANK[y.stage] ?? 0) > (RANK[x.stage] ?? 0) ? y : x));
        mins[top.stage] = (mins[top.stage] || 0) + (b - a) / 60000;
      }
      const asleep = ['asleep', 'deep', 'rem', 'light'].reduce((t, k) => t + (mins[k] || 0), 0);
      if (asleep >= 20) {
        const staged = !!(mins.deep || mins.rem || mins.light);
        const r = (v: number | undefined) => Math.round(v || 0);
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
      if (cluster.length && s.start - lastEnd > 3 * 3600000) flush();   // a gap of 3 h+ starts a new sleep
      cluster.push(s);
    });
    flush();
  });
  // Per day: preferred source if it has a night, else the source with the most sleep. Several sleeps from the
  // chosen source on one day (a nap) are added together.
  return Object.keys(candidates).sort().map((date) => {
    const list = candidates[date];
    const sources = Array.from(new Set(list.map((n) => n.source)));
    const total = (src: string) => list.filter((n) => n.source === src).reduce((t, n) => t + n.asleep_min, 0);
    const pick = (prefer && sources.find((s) => s.toLowerCase().includes(prefer.toLowerCase()))) || sources.sort((a, b) => total(b) - total(a))[0];
    const mine = list.filter((n) => n.source === pick).sort((a, b) => b.asleep_min - a.asleep_min);
    const main = mine[0];
    const sum = (k: keyof Night) => (mine.some((n) => n[k] != null) ? mine.reduce((t, n) => t + ((n[k] as number) || 0), 0) : null);
    return { ...main, asleep_min: sum('asleep_min') as number, deep_min: sum('deep_min'), rem_min: sum('rem_min'), light_min: sum('light_min'), awake_min: sum('awake_min') };
  });
}

/** Short label for where data came from, for the `source` column. */
export function sourceLabel(platform: string, src: string) {
  const s = String(src || '').toLowerCase();
  if (s.includes('garmin')) return 'garmin';
  if (platform === 'ios') return 'apple';
  if (s.includes('samsung') || s.includes('shealth')) return 'samsung';
  return 'health_connect';
}
export const isAsleep = (stage: string) => ASLEEP.has(stage);
