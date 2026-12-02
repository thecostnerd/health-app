import { test } from 'node:test';
import assert from 'node:assert/strict';
const B = await import('../app/public/js/barcode.js');

// Draw an EAN-13/EAN-8 as module widths, then render it to pixels with scale, blur, noise and uneven light.
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const R = L.map((p) => p.split('').map((b) => (b === '1' ? '0' : '1')).join(''));
const Gc = R.map((p) => p.split('').reverse().join(''));
const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
function modules(code) {
  if (code.length === 13) { const p = PAR[+code[0]]; let m = '101'; for (let i = 1; i <= 6; i++) m += (p[i - 1] === 'L' ? L : Gc)[+code[i]]; m += '01010'; for (let i = 7; i <= 12; i++) m += R[+code[i]]; return m + '101'; }
  let m = '101'; for (let i = 0; i < 4; i++) m += L[+code[i]]; m += '01010'; for (let i = 4; i < 8; i++) m += R[+code[i]]; return m + '101';
}
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
function render(code, { width = 640, module = 3.3, offset = 60, blur = 1, noise = 18, gradient = 60, flip = false, height = 120 } = {}) {
  const m = modules(code), line = new Float64Array(width);
  for (let x = 0; x < width; x++) { const k = Math.floor((x - offset) / module); line[x] = k >= 0 && k < m.length && m[k] === '1' ? 30 : 225; }
  const out = new Float64Array(width);
  for (let x = 0; x < width; x++) { let s = 0, c = 0; for (let j = -blur; j <= blur; j++) { const q = x + j; if (q >= 0 && q < width) { s += line[q]; c++; } } out[x] = s / c; }
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const xx = flip ? width - 1 - x : x; const v = out[xx] - gradient * (x / width) + (rnd() - 0.5) * noise; const k = (y * width + x) * 4;
    data[k] = data[k + 1] = data[k + 2] = v; data[k + 3] = 255;
  }
  return data;
}
export { render };
test('check digits', () => {
  assert.ok(B.ean13Valid('4800016644504')); assert.ok(!B.ean13Valid('4800016644505'));
  assert.ok(B.ean8Valid('96385074')); assert.equal(B.normaliseCode('036000291452'), '0036000291452'); assert.equal(B.normaliseCode('1234'), null);
});
test('reads EAN-13, UPC-A and EAN-8 from noisy, blurred, unevenly lit frames, in both directions', () => {
  const codes = ['4800016644504', '0036000291452', '4806502181201', '9771234567003', '96385074'];
  for (const c of codes) for (const opt of [{}, { module: 2.4, blur: 1 }, { module: 4.7, blur: 2, noise: 30 }, { flip: true }, { gradient: 110, offset: 140, module: 2.9 }]) {
    assert.equal(B.decodeImage(render(c, opt), 640, 120), c, c + ' ' + JSON.stringify(opt));
  }
});
test('never invents a code from noise or a damaged barcode', () => {
  const W = 640, H = 120, noise = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < noise.length; i++) noise[i] = i % 4 === 3 ? 255 : rnd() * 255;
  assert.equal(B.decodeImage(noise, W, H), null);
  const bad = render('4800016644504'); for (let y = 0; y < 120; y++) for (let x = 300; x < 330; x++) { const k = (y * 640 + x) * 4; bad[k] = bad[k + 1] = bad[k + 2] = 225; }
  assert.equal(B.decodeImage(bad, 640, 120), null);
});
