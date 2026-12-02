// Small decoder for the barcodes printed on food packs: EAN-13, UPC-A (returned as 13 digits with a leading 0)
// and EAN-8. It reads a few horizontal lines of a camera frame and only accepts a code whose check digit is right.
// Used where the phone's browser has no built-in BarcodeDetector (iPhone Safari).

// Widths of the 4 runs (space,bar,space,bar for L; same widths for R with colours swapped) per digit.
const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map((s) => s.split('').map(Number));
const G = L.map((w) => w.slice().reverse());
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

export function ean13Valid(code: string) {
  if (!/^\d{13}$/.test(code)) return false;
  let s = 0; for (let i = 0; i < 12; i++) s += Number(code[i]) * (i % 2 ? 3 : 1);
  return (10 - (s % 10)) % 10 === Number(code[12]);
}
export function ean8Valid(code: string) {
  if (!/^\d{8}$/.test(code)) return false;
  let s = 0; for (let i = 0; i < 7; i++) s += Number(code[i]) * (i % 2 ? 1 : 3);
  return (10 - (s % 10)) % 10 === Number(code[7]);
}

/** Best digit for 4 run widths (normalised to 7 modules). Returns [digit, set, error]. */
function matchDigit(w: number[], sets: ('L' | 'G')[]): [number, 'L' | 'G', number] {
  const tot = w[0] + w[1] + w[2] + w[3]; const n = w.map((x) => (x * 7) / tot);
  let best: [number, 'L' | 'G', number] = [-1, 'L', 99], second = 99;
  for (const set of sets) {
    const T = set === 'L' ? L : G;
    for (let d = 0; d < 10; d++) {
      const e = Math.abs(n[0] - T[d][0]) + Math.abs(n[1] - T[d][1]) + Math.abs(n[2] - T[d][2]) + Math.abs(n[3] - T[d][3]);
      if (e < best[2]) { second = best[2]; best = [d, set, e]; } else if (e < second) second = e;
    }
  }
  // reject unclear digits: too far from any pattern, or two patterns almost equally close
  if (best[2] > 1.6 || second - best[2] < 0.25) best[0] = -1;
  return best;
}

const near = (a: number, b: number, tol = 0.6) => Math.abs(a - b) <= Math.max(tol, b * 0.55);

/** Try to read an EAN-13 / EAN-8 starting at run index i (runs[i] must be a bar). */
function tryAt(runs: number[], i: number): string | null {
  // EAN-13: 3 + 24 + 5 + 24 + 3 = 59 runs, 95 modules
  if (i + 59 <= runs.length) {
    const tot = runs.slice(i, i + 59).reduce((a, b) => a + b, 0), m = tot / 95;
    const guard = (k: number, n: number) => { for (let j = 0; j < n; j++) if (!near(runs[k + j] / m, 1)) return false; return true; };
    if (guard(i, 3) && guard(i + 27, 5) && guard(i + 56, 3) && (i === 0 || runs[i - 1] >= 3 * m)) {
      let parity = '', digits = '', ok = true;
      for (let d = 0; d < 6 && ok; d++) { const [v, set] = matchDigit(runs.slice(i + 3 + d * 4, i + 7 + d * 4), ['L', 'G']); if (v < 0) ok = false; else { digits += v; parity += set; } }
      for (let d = 0; d < 6 && ok; d++) { const [v] = matchDigit(runs.slice(i + 32 + d * 4, i + 36 + d * 4), ['L']); if (v < 0) ok = false; else digits += v; }
      if (ok) { const first = PARITY.indexOf(parity); if (first >= 0 && ean13Valid(first + digits)) return first + digits; }
    }
  }
  // EAN-8: 3 + 16 + 5 + 16 + 3 = 43 runs, 67 modules
  if (i + 43 <= runs.length) {
    const tot = runs.slice(i, i + 43).reduce((a, b) => a + b, 0), m = tot / 67;
    const guard = (k: number, n: number) => { for (let j = 0; j < n; j++) if (!near(runs[k + j] / m, 1)) return false; return true; };
    if (guard(i, 3) && guard(i + 19, 5) && guard(i + 40, 3) && (i === 0 || runs[i - 1] >= 3 * m)) {
      let digits = '', ok = true;
      for (let d = 0; d < 4 && ok; d++) { const [v] = matchDigit(runs.slice(i + 3 + d * 4, i + 7 + d * 4), ['L']); if (v < 0) ok = false; else digits += v; }
      for (let d = 0; d < 4 && ok; d++) { const [v] = matchDigit(runs.slice(i + 24 + d * 4, i + 28 + d * 4), ['L']); if (v < 0) ok = false; else digits += v; }
      if (ok && ean8Valid(digits)) return digits;
    }
  }
  return null;
}

/** Decode one line of brightness values (0–255). Tries both reading directions. */
export function decodeLine(lum: ArrayLike<number>): string | null {
  const n = lum.length; if (n < 60) return null;
  let lo = 255, hi = 0; for (let i = 0; i < n; i++) { if (lum[i] < lo) lo = lum[i]; if (lum[i] > hi) hi = lum[i]; }
  if (hi - lo < 40) return null;                                   // no contrast: nothing to read
  // Threshold = middle of the local darkest and lightest values, so uneven light doesn't break the bars.
  // Where there's little local contrast (the quiet zone around the code), everything counts as light.
  const win = Math.max(10, Math.round(n / 14)), t = new Float64Array(n), strong = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let a = 255, b = 0; for (let j = Math.max(0, i - win); j <= Math.min(n - 1, i + win); j++) { const v = lum[j]; if (v < a) a = v; if (v > b) b = v; }
    t[i] = (a + b) / 2; strong[i] = b - a >= (hi - lo) * 0.35 ? 1 : 0;
  }
  const dark = (i: number) => strong[i] === 1 && lum[i] < t[i];
  // Edges at sub-pixel positions: where brightness crosses the threshold, interpolated between two pixels.
  const edges: number[] = [0], colour: number[] = [dark(0) ? 1 : 0];
  for (let i = 1; i < n; i++) {
    const c = dark(i) ? 1 : 0; if (c === colour[colour.length - 1]) continue;
    const th = (t[i - 1] + t[i]) / 2, d = lum[i - 1] - lum[i];
    let x = i - 0.5; if (strong[i - 1] && strong[i] && Math.abs(d) > 1e-6) x = Math.min(i, Math.max(i - 1, i - 1 + (lum[i - 1] - th) / d));
    edges.push(x); colour.push(c);
  }
  edges.push(n);
  const runs = colour.map((_, k) => edges[k + 1] - edges[k]);
  const scan = (r: number[], c: number[]) => { for (let i = 0; i < r.length; i++) if (c[i] === 1) { const got = tryAt(r, i); if (got) return got; } return null; };
  return scan(runs, colour) || scan(runs.slice().reverse(), colour.slice().reverse());
}

/** Decode from RGBA pixels: reads several rows around the middle of the frame. */
export function decodeImage(data: Uint8ClampedArray | number[], width: number, height: number): string | null {
  const rows = [0.5, 0.42, 0.58, 0.34, 0.66, 0.46, 0.54, 0.38, 0.62];
  const lum = new Float64Array(width);
  const votes: Record<string, number> = {};
  for (const f of rows) {
    const y = Math.min(height - 1, Math.max(0, Math.round(height * f)));
    for (let x = 0; x < width; x++) { const k = (y * width + x) * 4; lum[x] = 0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2]; }
    const code = decodeLine(lum);
    if (code) { votes[code] = (votes[code] || 0) + 1; if (votes[code] >= 2) return code; }
  }
  const only = Object.keys(votes); return only.length === 1 ? only[0] : null;
}

/** EAN/UPC digits for lookups: UPC-A (12) becomes EAN-13 with a leading 0. */
export function normaliseCode(raw: string): string | null {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 12 && ean13Valid('0' + d)) return '0' + d;
  if (d.length === 13 && ean13Valid(d)) return d;
  if (d.length === 8 && ean8Valid(d)) return d;
  return null;
}
