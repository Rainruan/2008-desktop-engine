// 临时：生成键盘音 A/B 对比 wav（原版 mechvibes 机械轴 vs 薄膜化处理版）
// 用法：node tools/_abkey.js
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

function readWav(p) {
  const buf = fs.readFileSync(p);
  if (buf.toString('ascii', 0, 4) !== 'RIFF') throw new Error('not wav: ' + p);
  let off = 12, fmt = null, data = null;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    const body = off + 8;
    if (id === 'fmt ') {
      fmt = {
        channels: buf.readUInt16LE(body + 2),
        rate: buf.readUInt32LE(body + 4),
        bits: buf.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      data = buf.subarray(body, body + size);
    }
    off = body + size + (size & 1);
  }
  if (!fmt || !data) throw new Error('bad wav: ' + p);
  return { ...fmt, data };
}

const SR = 44100;
const orig = readWav(path.join(ROOT, '素材/声音/键盘/key_a.wav'));
const film = readWav(path.join(ROOT, '临时查看/key_film.wav'));

// 把 16bit PCM 采样序列化到 Float32 缓冲
function toFloat(w) {
  const n = w.data.length / 2;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = w.data.readInt16LE(i * 2) / 32768;
  return out;
}
const sOrig = toFloat(orig);
const sFilm = toFloat(film);

// 击键序列：samples 各一声，间隔 gap 秒，gain 轻微随机（模拟真手劲）
function strike(buf, startSec, times, sample, gap) {
  times.forEach((g, i) => {
    const at = Math.round((startSec + i * gap + (i % 3) * 0.007) * SR);
    for (let j = 0; j < sample.length; j++) {
      const k = at + j;
      if (k < 0 || k >= buf.length) continue;
      buf[k] += sample[j] * g;
    }
  });
}

const TOTAL = 9.0;
const buf = new Float32Array(Math.round(TOTAL * SR));

// 第 1 段（0.3s 起）：原版 6 连击 —— 听起来就是现在成片里的声音
strike(buf, 0.3, [1, 1, 1, 1, 1, 1], sOrig, 0.17);
// 第 2 段（2.3s 起）：薄膜版 6 连击
strike(buf, 2.3, [1, 1, 1, 1, 1, 1], sFilm, 0.17);
// 第 3 段（4.4s 起）：原版整句节奏（19 键，快慢不均）
const sentence = [1, .9, 1, .95, .85, 1, 1, .9, 1, 1, .95, .8, 1, 1, 1, .9, .95, 1, 1];
strike(buf, 4.4, sentence, sOrig, 0.115);
// 第 4 段（6.7s 起）：薄膜版同样节奏
strike(buf, 6.7, sentence, sFilm, 0.115);

// 归一化防削顶
let peak = 0;
for (const v of buf) peak = Math.max(peak, Math.abs(v));
const k = peak > 0.98 ? 0.95 / peak : 1;

const out = Buffer.alloc(44 + buf.length * 2);
out.write('RIFF', 0, 'ascii');
out.writeUInt32LE(36 + buf.length * 2, 4);
out.write('WAVE', 8, 'ascii');
out.write('fmt ', 12, 'ascii');
out.writeUInt32LE(16, 16);
out.writeUInt16LE(1, 20);
out.writeUInt16LE(1, 22);
out.writeUInt32LE(SR, 24);
out.writeUInt32LE(SR * 2, 28);
out.writeUInt16LE(2, 32);
out.writeUInt16LE(16, 34);
out.write('data', 36, 'ascii');
out.writeUInt32LE(buf.length * 2, 40);
for (let i = 0; i < buf.length; i++) {
  out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(buf[i] * k * 32767))), 44 + i * 2);
}
const dst = path.join(ROOT, '临时查看/AB键盘音对比.wav');
fs.writeFileSync(dst, out);
console.log('done →', dst, (out.length / 1024).toFixed(1) + ' KB');
