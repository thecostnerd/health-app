// Writes a short Y4M video of a food barcode for Chromium's fake camera (--use-file-for-fake-video-capture).
import fs from 'node:fs';
const [, , code, out] = process.argv;
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const R = L.map((p) => p.split('').map((b) => (b === '1' ? '0' : '1')).join('')), G = R.map((p) => p.split('').reverse().join(''));
const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
let m = '101'; const p = PAR[+code[0]]; for (let i = 1; i <= 6; i++) m += (p[i - 1] === 'L' ? L : G)[+code[i]]; m += '01010'; for (let i = 7; i <= 12; i++) m += R[+code[i]]; m += '101';
const W = 640, H = 480, mod = 4.2, x0 = Math.round((W - m.length * mod) / 2);
const frames = [];
for (let f = 0; f < 30; f++) {
  const y = Buffer.alloc(W * H), shift = Math.round(Math.sin(f / 5) * 6);
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const k = Math.floor((c - x0 - shift) / mod); const bar = r > 150 && r < 330 && k >= 0 && k < m.length && m[k] === '1';
    y[r * W + c] = Math.max(0, Math.min(255, (bar ? 35 : 215) - (c / W) * 40 + ((c * 7 + r * 13 + f * 31) % 17) - 8));
  }
  frames.push(Buffer.from('FRAME\n'), y, Buffer.alloc(W * H / 2, 128));
}
fs.writeFileSync(out, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F15:1 Ip A1:1 C420jpeg\n`), ...frames]));
