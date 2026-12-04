import { planRows, type Reading } from './bodyreadings.js';
import { stressForDay } from './stress.js';
/**
 * Apple Health history import. Reads the export.zip (or export.xml) that the Health app makes with
 * "Export All Health Data", entirely on the phone, streaming so a large file never sits in memory at once.
 * Daily totals are rebuilt with the same rules as the Shortcut (see Code.gs healthSamples_):
 *  - each source is ranked (Apple Watch, then iPhones, then other apps; ties by name); a record that overlaps
 *    any higher-ranked source's record is dropped whole, so the same walk never counts twice;
 *  - records crossing midnight are split between the days in the phone's own time zone;
 *  - sleep: In Bed is ignored, Watch records win for a night the Watch tracked, overlaps are merged,
 *    and a night belongs to the day you woke up (records ending after 6 pm belong to the next day).
 */

export type Rec = { a: number; b: number; n: number; src: string; off: number };
export type SleepRec = { a: number; b: number; v: string; src: string; off: number };
export type Parsed = { steps: Rec[]; active: Rec[]; dist: Rec[]; exercise: Rec[]; sleep: SleepRec[]; weight: Rec[]; fat: Rec[]; lean: Rec[]; waist: Rec[]; hr: Rec[]; rhr: Rec[]; first: string; last: string; records: number };
/** Heart rate is only kept for the last HR_DAYS days (it's the bulkiest record type); enough for stress scores and their 30-day baseline. */
export const HR_DAYS = 60;

const T: Record<string, keyof Parsed> = {
  HKQuantityTypeIdentifierStepCount: 'steps',
  HKQuantityTypeIdentifierActiveEnergyBurned: 'active',
  HKQuantityTypeIdentifierDistanceWalkingRunning: 'dist',
  HKQuantityTypeIdentifierAppleExerciseTime: 'exercise',
  HKCategoryTypeIdentifierSleepAnalysis: 'sleep',
  HKQuantityTypeIdentifierBodyMass: 'weight',
  HKQuantityTypeIdentifierBodyFatPercentage: 'fat',
  HKQuantityTypeIdentifierLeanBodyMass: 'lean',
  HKQuantityTypeIdentifierWaistCircumference: 'waist',
  HKQuantityTypeIdentifierHeartRate: 'hr',
  HKQuantityTypeIdentifierRestingHeartRate: 'rhr',
};

/** "2024-03-05 07:15:00 +0800" → ms and the offset in minutes. */
export function parseHkDate(s: string): { ms: number; off: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})\s*([+-])(\d{2}):?(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const off = (m[7] === '-' ? -1 : 1) * (Number(m[8]) * 60 + Number(m[9]));
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - off * 60000;
  return { ms, off };
}
export const localDay = (ms: number, off: number) => new Date(ms + off * 60000).toISOString().slice(0, 10);
const localHour = (ms: number, off: number) => new Date(ms + off * 60000).getUTCHours();
const nextDay = (d: string) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
const attr = (line: string, name: string) => { const i = line.indexOf(' ' + name + '="'); if (i < 0) return ''; const j = line.indexOf('"', i + name.length + 3); return line.slice(i + name.length + 3, j); };
const unesc = (s: string) => s.replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export function emptyParsed(): Parsed { return { steps: [], active: [], dist: [], exercise: [], sleep: [], weight: [], fat: [], lean: [], waist: [], hr: [], rhr: [], first: '', last: '', records: 0 }; }

/** Adds one <Record …> line to the parsed set. Values are converted to: steps, kcal, metres, minutes, kg, %, cm. */
export function addLine(p: Parsed, line: string, from = '', now = Date.now()) {
  if (line.indexOf('<Record ') < 0) return;
  const type = attr(line, 'type'), k = T[type];
  if (!k) return;
  const a = parseHkDate(attr(line, 'startDate')), b = parseHkDate(attr(line, 'endDate'));
  if (!a || !b) return;
  if (from && localDay(b.ms, b.off) < from) return;
  if ((k === 'hr' || k === 'rhr') && a.ms < now - (HR_DAYS + 1) * 864e5) return;
  const src = unesc(attr(line, 'sourceName')), raw = attr(line, 'value'), unit = attr(line, 'unit');
  p.records++;
  const d = localDay(a.ms, a.off); if (!p.first || d < p.first) p.first = d; if (!p.last || d > p.last) p.last = d;
  if (k === 'sleep') { p.sleep.push({ a: a.ms, b: Math.max(a.ms, b.ms), v: raw, src, off: b.off }); return; }
  let n = Number(raw); if (!isFinite(n)) return;
  if (k === 'active' && /kj/i.test(unit)) n = n / 4.184;
  if (k === 'dist') n = /mi/i.test(unit) ? n * 1609.344 : /^m$/i.test(unit) ? n : /cm/i.test(unit) ? n / 100 : n * 1000;
  if (k === 'exercise' && /^s/i.test(unit)) n = n / 60;
  if (k === 'weight' || k === 'lean') n = /lb/i.test(unit) ? n * 0.45359237 : /^g$/i.test(unit) ? n / 1000 : n;
  if (k === 'fat' && n <= 1) n = n * 100;
  if (k === 'waist') n = /in/i.test(unit) ? n * 2.54 : /^m$/i.test(unit) ? n * 100 : n;
  (p[k] as Rec[]).push({ a: a.ms, b: Math.max(a.ms, b.ms), n, src, off: a.off });
}

const tier = (src: string) => (/watch/i.test(src) ? 0 : /iphone|\bip ?\d|ipad/i.test(src) ? 1 : 2);
/** Daily totals for a quantity (steps, energy, distance, minutes), counting each moment from one source only. */
export function dailyTotals(recs: Rec[]): Record<string, number> {
  const names = Array.from(new Set(recs.map((r) => r.src || '(no source)'))).sort((x, y) => tier(x) - tier(y) || (x < y ? -1 : x > y ? 1 : 0));
  const bySrc: Record<string, Rec[]> = {}; recs.forEach((r) => { (bySrc[r.src || '(no source)'] = bySrc[r.src || '(no source)'] || []).push(r); });
  let union: [number, number][] = []; const out: Record<string, number> = {};
  const overlaps = (a: number, b: number) => {           // any higher-ranked interval with start < b and end > a (instants: contains a)
    let lo = 0, hi = union.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (union[mid][1] < a || (union[mid][1] === a && b > a)) lo = mid + 1; else hi = mid; }
    return lo < union.length && (b > a ? union[lo][0] < b : union[lo][0] <= a);
  };
  const add = (d: string, v: number) => { out[d] = (out[d] || 0) + v; };
  for (const name of names) {
    const list = bySrc[name];
    for (const r of list) {
      if (union.length && overlaps(r.a, r.b)) continue;
      if (r.b <= r.a) { add(localDay(r.a, r.off), r.n); continue; }
      let t = r.a;                                        // split across local midnights
      while (t < r.b) {
        const d = localDay(t, r.off), mid = Date.parse(d + 'T00:00:00Z') + 864e5 - r.off * 60000, e = Math.min(r.b, mid);
        add(d, (r.n * (e - t)) / (r.b - r.a)); t = e;
      }
    }
    const iv = union.concat(list.filter((r) => r.b > r.a).map((r) => [r.a, r.b] as [number, number])).sort((x, y) => x[0] - y[0]);
    const m: [number, number][] = [];
    for (const x of iv) { if (m.length && x[0] <= m[m.length - 1][1]) m[m.length - 1][1] = Math.max(m[m.length - 1][1], x[1]); else m.push([x[0], x[1]]); }
    union = m;
  }
  return out;
}

const mergedMin = (list: { a: number; b: number }[]) => {
  const iv = list.map((r) => [r.a, r.b]).sort((x, y) => x[0] - y[0]); let tot = 0, cur: number[] | null = null;
  for (const x of iv) { if (cur && x[0] <= cur[1]) cur[1] = Math.max(cur[1], x[1]); else { if (cur) tot += cur[1] - cur[0]; cur = x.slice(); } }
  if (cur) tot += cur[1] - cur[0]; return Math.round(tot / 60000);
};
/** v0.10.2: the night's main sleep block (periods < 2 h apart joined; the block with most sleep wins), so naps don't stretch bed/wake. Same as Code.gs mainBlock_. */
export function mainBlock(iv: [number, number][]): [number, number] {
  const sorted = iv.slice().sort((x, y) => x[0] - y[0]), blocks: { s: number; e: number; list: [number, number][] }[] = [];
  for (const x of sorted) { const cur = blocks[blocks.length - 1]; if (cur && x[0] - cur.e <= 2 * 3600e3) { cur.e = Math.max(cur.e, x[1]); cur.list.push(x); } else blocks.push({ s: x[0], e: x[1], list: [x] }); }
  const minsOf = (l: [number, number][]) => { let t = 0, c: number[] | null = null; for (const x of l) { if (c && x[0] <= c[1]) c[1] = Math.max(c[1], x[1]); else { if (c) t += c[1] - c[0]; c = x.slice(); } } return c ? t + c[1] - c[0] : 0; };
  let best = blocks[0]; blocks.forEach((b) => { if (minsOf(b.list) > minsOf(best.list)) best = b; });
  return [best.s, best.e];
}
export type Night = { asleep: number; deep: number | null; rem: number | null; core: number | null; awake: number | null; bed: string; wake: string };
/** Nightly sleep, keyed by the day you woke up. */
export function nightlySleep(recs: SleepRec[]): Record<string, Night> {
  const nights: Record<string, (SleepRec & { awake?: boolean })[]> = {};
  for (const r of recs) {
    const v = r.v.toLowerCase();
    if (/inbed/.test(v)) continue;
    const awake = /awake/.test(v);
    const end = localDay(r.b, r.off), key = localHour(r.b, r.off) >= 18 ? nextDay(end) : end;
    (nights[key] = nights[key] || []).push({ ...r, awake });
  }
  const out: Record<string, Night> = {};
  Object.keys(nights).forEach((d) => {
    const all = nights[d], hasWatch = all.some((r) => !r.awake && /watch/i.test(r.src));
    const use = all.filter((r) => !hasWatch || /watch/i.test(r.src)), asleep = use.filter((r) => !r.awake);
    if (!asleep.length) return;
    const st = (re: RegExp) => { const l = asleep.filter((r) => re.test(r.v.toLowerCase())); return l.length ? mergedMin(l) : null; };
    const n: Night = { asleep: mergedMin(asleep), deep: st(/deep/), rem: st(/rem/), core: st(/core/), awake: use.some((r) => r.awake) ? mergedMin(use.filter((r) => r.awake)) : null,
      bed: '', wake: '' };
    const blk = mainBlock(asleep.map((r) => [r.a, r.b] as [number, number])); n.bed = new Date(blk[0]).toISOString(); n.wake = new Date(blk[1]).toISOString();
    if (n.asleep > 0 && n.asleep <= 1200) out[d] = n;
  });
  return out;
}
/** Last reading of each day (weight, body fat, waist). */
export function lastOfDay(recs: Rec[]): Record<string, number> {
  const out: Record<string, { t: number; v: number }> = {};
  recs.forEach((r) => { const d = localDay(r.a, r.off); if (!out[d] || r.a >= out[d].t) out[d] = { t: r.a, v: r.n }; });
  const o: Record<string, number> = {}; Object.keys(out).forEach((d) => (o[d] = out[d].v)); return o;
}

/* ---------- reading the file ---------- */
const u16 = (v: DataView, o: number) => v.getUint16(o, true), u32 = (v: DataView, o: number) => v.getUint32(o, true);
const u64 = (v: DataView, o: number) => v.getUint32(o, true) + v.getUint32(o + 4, true) * 4294967296;
/** Finds export.xml inside the zip and returns a stream of its (decompressed) bytes plus its size. */
export async function xmlStream(file: Blob & { name?: string }): Promise<{ stream: ReadableStream<Uint8Array>; size: number }> {
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.xml')) return { stream: file.stream() as any, size: file.size };
  const tailLen = Math.min(file.size, 70000), tail = new DataView(await file.slice(file.size - tailLen).arrayBuffer());
  let e = -1; for (let i = tailLen - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('not_zip');
  let cdOff = u32(tail, e + 16), cdSize = u32(tail, e + 12);
  if ((cdOff === 0xffffffff || cdSize === 0xffffffff) && e >= 20 && u32(tail, e - 20) === 0x07064b50) {
    const z64 = u64(tail, e - 20 + 8), zv = new DataView(await file.slice(z64, z64 + 56).arrayBuffer());
    cdSize = u64(zv, 40); cdOff = u64(zv, 48);
  }
  const cd = new DataView(await file.slice(cdOff, cdOff + cdSize).arrayBuffer()), dec = new TextDecoder();
  let p = 0, found: { method: number; csize: number; usize: number; off: number } | null = null;
  while (p + 46 <= cd.byteLength && u32(cd, p) === 0x02014b50) {
    const method = u16(cd, p + 10), nl = u16(cd, p + 28), el = u16(cd, p + 30), cl = u16(cd, p + 32);
    let csize = u32(cd, p + 20), usize = u32(cd, p + 24), off = u32(cd, p + 42);
    const fname = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nl));
    let q = p + 46 + nl; const qe = q + el;
    while (q + 4 <= qe) { const id = u16(cd, q), sz = u16(cd, q + 2); if (id === 1) { let r = q + 4; if (usize === 0xffffffff) { usize = u64(cd, r); r += 8; } if (csize === 0xffffffff) { csize = u64(cd, r); r += 8; } if (off === 0xffffffff) off = u64(cd, r); } q += 4 + sz; }
    if (/(^|\/)export\.xml$/i.test(fname)) { found = { method, csize, usize, off }; break; }
    p += 46 + nl + el + cl;
  }
  if (!found) throw new Error('no_export_xml');
  const lh = new DataView(await file.slice(found.off, found.off + 30).arrayBuffer());
  if (u32(lh, 0) !== 0x04034b50) throw new Error('bad_zip');
  const start = found.off + 30 + u16(lh, 26) + u16(lh, 28);
  const raw = file.slice(start, start + found.csize).stream() as any as ReadableStream<Uint8Array>;
  if (found.method === 0) return { stream: raw, size: found.usize || found.csize };
  if (found.method !== 8) throw new Error('zip_method');
  if (typeof (globalThis as any).DecompressionStream === 'undefined') throw new Error('no_decompress');
  return { stream: raw.pipeThrough(new (globalThis as any).DecompressionStream('deflate-raw')), size: found.usize || found.csize * 8 };
}

/** Streams the export and collects the records Chichay uses. onProgress gets a 0..1 fraction. */
export async function readExport(file: Blob & { name?: string }, from = '', onProgress: (f: number, records: number) => void = () => {}): Promise<Parsed> {
  const { stream, size } = await xmlStream(file);
  const reader = stream.getReader(), dec = new TextDecoder(), p = emptyParsed();
  let buf = '', read = 0, lastTick = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (value) { read += value.length; buf += dec.decode(value, { stream: true }); }
    if (done) buf += dec.decode();
    let i = 0, j: number;
    while ((j = buf.indexOf('\n', i)) >= 0) { addLine(p, buf.slice(i, j), from); i = j + 1; }
    buf = buf.slice(i);
    if (done) { if (buf) addLine(p, buf, from); break; }
    const now = Date.now(); if (now - lastTick > 250) { lastTick = now; onProgress(Math.min(0.99, read / Math.max(1, size)), p.records); await new Promise((r) => setTimeout(r, 0)); }
  }
  onProgress(1, p.records);
  return p;
}

/** Turns parsed records into rows for Chichay's tables. Scale readings become one row per weigh-in (same ids as the
 *  Shortcut sends), deleted readings stay deleted, and the one-per-day rows made by v0.8.3's import are retired. */
export function buildRows(p: Parsed, pid: string, raw: { weights: any[]; measures: any[]; stress?: any[] }, pick: { activity: boolean; sleep: boolean; body: boolean; heart?: boolean }) {
  const t = new Date().toISOString(), rows: Record<string, any[]> = { activity_daily: [], sleep_daily: [], weights: [], measures: [], stress_daily: [] };
  if (pick.heart) rows.stress_daily = stressRows(p, pid, raw.stress || [], t);
  if (pick.activity) {
    const st = dailyTotals(p.steps), ac = dailyTotals(p.active), di = dailyTotals(p.dist), ex = dailyTotals(p.exercise);
    const days = new Set([...Object.keys(st), ...Object.keys(ac), ...Object.keys(di), ...Object.keys(ex)]);
    days.forEach((d) => rows.activity_daily.push({ id: 'act-shortcut-' + pid + '-' + d, date: d, source: 'apple_health', steps: st[d] != null ? Math.round(st[d]) : null, active_kcal: ac[d] != null ? Math.round(ac[d]) : null, distance_m: di[d] != null ? Math.round(di[d]) : null, exercise_min: ex[d] != null ? Math.round(ex[d]) : null, synced_at: t }));
  }
  if (pick.sleep) {
    const ns = nightlySleep(p.sleep);
    Object.keys(ns).forEach((d) => { const n = ns[d]; rows.sleep_daily.push({ id: 'slp-shortcut-' + pid + '-' + d, date: d, source: 'apple_health', asleep_min: n.asleep, deep_min: n.deep, rem_min: n.rem, light_min: n.core, awake_min: n.awake, bed_at: n.bed, wake_at: n.wake, synced_at: t }); });
  }
  let skippedDeleted = 0, skippedManual = 0;
  if (pick.body) {
    // group by exact time so one weigh-in's weight, body fat and lean mass share an id stamp
    const by: Record<string, Reading> = {};
    const put = (list: Rec[], f: 'kg' | 'fat' | 'lean') => list.forEach((r) => { const k = r.a + ':' + r.off; by[k] = by[k] || { ms: r.a, off: r.off, src: r.src }; (by[k] as any)[f] = r.n; });
    put(p.weight, 'kg'); put(p.fat, 'fat'); put(p.lean, 'lean');
    const plan = planRows(pid, 'hk', Object.values(by), raw.weights, raw.measures);
    rows.weights = plan.weights; rows.measures = plan.measures; skippedDeleted = plan.skippedDeleted; skippedManual = plan.skippedManual;
    // retire v0.8.3's one-per-day imported rows (w-ahk / m-ahk) now that each weigh-in has its own row
    raw.weights.filter((w) => !w.deleted && String(w.id).startsWith('w-ahk-')).forEach((w) => rows.weights.push({ ...w, deleted: true }));
    raw.measures.filter((m) => !m.deleted && /^m-ahk-.*-(bodyfat|body_fat)-/.test(String(m.id))).forEach((m) => rows.measures.push({ ...m, deleted: true }));
    const wa = lastOfDay(p.waist), byId: Record<string, any> = {}; raw.measures.forEach((m) => (byId[m.id] = m));
    const manualWaist = new Set(raw.measures.filter((m) => !m.deleted && m.site === 'waist' && !/^m-(ahk|hk|hc)-/.test(String(m.id))).map((m) => m.date));
    Object.keys(wa).forEach((d) => { const id = 'm-ahk-' + pid + '-waist-' + d; if (manualWaist.has(d) || (byId[id] && byId[id].deleted)) return; rows.measures.push({ id, date: d, site: 'waist', value: Math.round(wa[d] * 10) / 10 }); });
  }
  return Object.assign(rows, { skippedDeleted, skippedManual }) as any;
}


/** Chichay Stress Score for each imported day with heart rate (last HR_DAYS days), same method as the installed apps.
 *  Earlier stress rows (any source) seed the 30-day baseline, so the first imported days can be scored too. */
export function stressRows(p: Parsed, pid: string, existing: any[], t: string) {
  if (!p.hr.length) return [];
  const byDay: Record<string, { t: number; bpm: number }[]> = {}, offOf: Record<string, number> = {};
  p.hr.forEach((r) => { const d = localDay(r.a, r.off); (byDay[d] = byDay[d] || []).push({ t: r.a, bpm: r.n }); offOf[d] = r.off; });
  const rhr = lastOfDay(p.rhr), nights = nightlySleep(p.sleep);
  const spans: [number, number][] = Object.values(nights).map((n) => [Date.parse(n.bed), Date.parse(n.wake)] as [number, number]);
  const hist: Record<string, { rhr: number | null; sleep_hr: number | null; still_hr: number | null }> = {};
  existing.filter((r) => !r.deleted).forEach((r) => { const v = (x: any) => (x == null || x === '' || isNaN(Number(x)) ? null : Number(x)); hist[r.date] = { rhr: v(r.rhr), sleep_hr: v(r.sleep_hr), still_hr: v(r.still_hr) }; });
  const out: any[] = [];
  Object.keys(byDay).sort().forEach((d) => {
    const off = offOf[d], t0 = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - off * 60000, t1 = t0 + 864e5;
    const steps = p.steps.filter((r) => r.b > t0 && r.a < t1).map((r) => ({ s: r.a, e: r.b, n: r.n }));
    const history = Object.keys(hist).filter((k) => k < d).sort().slice(-30).map((k) => hist[k]);
    const row = stressForDay(d, t0, byDay[d].filter((x) => x.bpm > 25 && x.bpm < 230), steps, spans.filter(([b, w]) => w > t0 - 864e5 && b < t1), rhr[d] != null ? rhr[d] : null, history);
    hist[d] = { rhr: row.rhr, sleep_hr: row.sleep_hr, still_hr: row.still_hr };
    out.push({ id: 'str-ahk-' + pid + '-' + d, source: 'apple_health', ...row, synced_at: t });
  });
  return out;
}
