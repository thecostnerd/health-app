// Online food search. Two free sources:
//  • Open Food Facts — packaged products, no key. The phone calls it directly; if that fails it goes through your Apps Script.
//  • USDA FoodData Central — generic foods (rice, chicken, fruit). Needs a free key that lives only in your Apps Script.
// Values are normalised to "per 100 g". Nothing is invented: a nutrient the source doesn't give stays null (unknown).
import * as sync from './sync.js';
import * as db from './db.js';

export interface OnlineFood { id: string; source: 'off' | 'usda'; name: string; brand: string; kcal: number | null; p: number | null; c: number | null; f: number | null; fib: number | null; sugar: number | null; satfat: number | null; sodium: number | null; serving_g: number | null; note?: string }

const num = (v: any) => (v === undefined || v === null || v === '' || isNaN(Number(v)) ? null : Number(v));
const r1 = (v: number | null) => (v == null ? null : Math.round(v * 10) / 10);

/** One Open Food Facts product → per-100 g food, or null if it has no usable energy value. */
export function offItem(p: any): OnlineFood | null {
  if (!p) return null;
  const n = p.nutriments || {};
  let kcal = num(n['energy-kcal_100g']);
  if (kcal == null) { const kj = num(n['energy-kj_100g']) ?? num(n['energy_100g']); if (kj != null) kcal = kj / 4.184; }
  const name = String(p.product_name || p.product_name_en || '').trim();
  if (kcal == null || !name) return null;
  const brand = Array.isArray(p.brands) ? p.brands.join(', ') : String(p.brands || '');
  const sod = num(n.sodium_100g) ?? (num(n.salt_100g) != null ? num(n.salt_100g)! / 2.5 : null);   // grams → mg below
  const sq = num(p.serving_quantity);
  return { id: 'off:' + p.code, source: 'off', name, brand: brand.split(',')[0].trim(), kcal: r1(kcal), p: r1(num(n.proteins_100g)), c: r1(num(n.carbohydrates_100g)), f: r1(num(n.fat_100g)), fib: r1(num(n.fiber_100g)), sugar: r1(num(n.sugars_100g)), satfat: r1(num(n['saturated-fat_100g'])), sodium: sod == null ? null : Math.round(sod * 1000), serving_g: sq && sq > 0 && sq < 5000 ? sq : null, note: p.serving_size ? 'Serving on pack: ' + p.serving_size : '' };
}

async function getJSON(url: string, ms = 12000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); }
}
const FIELDS = 'code,product_name,product_name_en,brands,nutriments,serving_quantity,serving_size';

export async function searchOFF(q: string): Promise<OnlineFood[]> {
  const tries: (() => Promise<any[]>)[] = [
    async () => (await getJSON('https://search.openfoodfacts.org/search?page_size=20&langs=en&fields=' + FIELDS + '&q=' + encodeURIComponent(q))).hits || [],
    async () => (await getJSON('https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=20&fields=' + FIELDS + '&search_terms=' + encodeURIComponent(q))).products || [],
    async () => { const s = await db.meta<sync.Session>('session'); const r = await sync.call({ action: 'foodSearch', token: s && s.token, q, source: 'off' }); if (!r.ok) throw new Error(r.error); return r.raw || []; },
  ];
  let last: any = null;
  for (const t of tries) {
    try { const seen: Record<string, 1> = {}; return (await t()).map(offItem).filter((x): x is OnlineFood => !!x && !seen[x.id] && (seen[x.id] = 1) === 1).slice(0, 15); }
    catch (e) { last = e; }
  }
  throw last || new Error('off');
}

export async function searchUSDA(q: string): Promise<OnlineFood[]> {
  const s = await db.meta<sync.Session>('session');
  const r = await sync.call({ action: 'foodSearch', token: s && s.token, q, source: 'usda' });
  if (!r.ok) throw new Error(r.error);
  return (r.items || []).filter((x: any) => x.kcal != null).map((x: any) => ({ ...x, source: 'usda', kcal: r1(x.kcal), p: r1(x.p), c: r1(x.c), f: r1(x.f), fib: r1(x.fib), sugar: r1(x.sugar), satfat: r1(x.satfat), sodium: x.sodium == null ? null : Math.round(x.sodium), note: x.kind ? 'USDA ' + x.kind : '' }));
}

/** Turn an online result into a library row (per 100 g, serving size kept as a "serving" unit). */
export function toFoodRow(x: OnlineFood) {
  return { name: (x.brand && !x.name.toLowerCase().includes(x.brand.toLowerCase()) ? x.brand + ' ' : '') + x.name, kind: 'prepared', ref_qty: 100, ref_unit: 'g', kcal: x.kcal, p: x.p, c: x.c, f: x.f, fib: x.fib, sugar: x.sugar, satfat: x.satfat, sodium: x.sodium, custom_name: x.serving_g ? 'serving' : '', custom_g: x.serving_g || null, origin: x.source, barcode: x.id, fav: false };
}

/** Look a barcode up on Open Food Facts (phone first, then through your Apps Script). null = not in the database. */
export async function lookupBarcode(code: string): Promise<OnlineFood | null> {
  try {
    const r = await getJSON('https://world.openfoodfacts.org/api/v2/product/' + code + '.json?fields=' + FIELDS);
    return r && r.status === 1 && r.product ? offItem({ ...r.product, code }) : null;
  } catch (e: any) {
    if (e && /HTTP 404/.test(e.message)) return null;               // Open Food Facts answers 404 for unknown codes
    const s = await db.meta<sync.Session>('session');
    const r = await sync.call({ action: 'foodSearch', token: s && s.token, q: code, source: 'off_product' });
    if (!r.ok) throw new Error(r.error);
    return r.product ? offItem({ ...r.product, code }) : null;
  }
}
/** Library foods that carry this barcode (from a scan, a label entry or an online result). */
export function barcodeKeys(code: string) { const k = [code, 'off:' + code, 'ean:' + code]; if (code.length === 13 && code[0] === '0') k.push(code.slice(1), 'off:' + code.slice(1), 'ean:' + code.slice(1)); return k; }
