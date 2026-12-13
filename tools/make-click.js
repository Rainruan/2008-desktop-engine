/* 合成"真实鼠标微动点击"，输出到 素材/声音/键盘/。
   真实微动（欧姆龙 D2FC 之类）的声音结构：
     1. 按下瞬间：极短宽带瞬态（2–3ms），主能量 2–6kHz，听起来是"咔"
     2. 松开瞬间：稍晚（6–10ms）、稍闷、更短，听起来是"嗒"
     3. 塑料外壳共振：1.5–2kHz 的一个短尾
     4. 房间反射：很轻，20ms 内衰减干净
   总长 < 45ms，超过就"空"了。

   另外生成 试听/ 下的重复版：单个 45ms 的音在播放器里几乎点不到，
   重复 10 次（间隔 0.5 秒）才听得出是什么音色。

   用法：node tools/make-click.js
*/
const fs = require('fs');
const SR = 44100;

function biquadBP(x, f0, Q) {
  const w0 = 2 * Math.PI * f0 / SR;
  const alpha = Math.sin(w0) / (2 * Q);
  const b0 = alpha, b1 = 0, b2 = -alpha;
  const a0 = 1 + alpha, a1 = -2 * Math.cos(w0), a2 = 1 - alpha;
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

/* 一个瞬态：白噪声 × 指数包络，再过两级带通 */
function transient(len, atkMs, tauMs, f1, q1, f2, q2, amp) {
  const n0 = Math.round(atkMs / 1000 * SR);
  const raw = new Float64Array(len);
  const tau = tauMs / 1000 * SR;
  for (let i = 0; i < len; i++) {
    const env = Math.exp(-i / tau);
    raw[i] = (Math.random() * 2 - 1) * env;
  }
  let y = biquadBP(raw, f1, q1);
  y = biquadBP(y, f2, q2);
  let pk = 0;
  for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(y[i]));
  if (pk > 0) for (let i = 0; i < len; i++) y[i] = y[i] / pk * amp;
  return { y, n0 };
}

/* 合成一下：返回 Float64Array（不带 wav 头），供拼接 */
function clickBuf(opts) {
  const total = Math.round((opts.ms || 45) / 1000 * SR);
  const buf = new Float64Array(total);

  /* 按下：脆 */
  const press = transient(total, 0, opts.tauP || 2.6, opts.f1 || 3800, 0.9, opts.f2 || 6200, 0.8, 1.0);
  /* 松开：闷一点、晚一点、轻 */
  const release = transient(total, opts.gapMs, opts.tauR || 2.0, 2100, 1.1, 3400, 0.9, opts.relAmp);
  /* 外壳共振：1.7kHz 短尾 */
  const body = transient(total, 0.4, opts.tauB || 5.5, opts.bodyF || 1700, 3.0, opts.bodyF || 1700, 3.0, opts.bodyAmp);

  [press, release, body].forEach(({ y, n0 }) => {
    for (let i = 0; i < y.length && n0 + i < total; i++) buf[n0 + i] += y[i];
  });

  /* 轻微软削波，模拟微动撞击的非线性（"啪"的那一下） */
  for (let i = 0; i < total; i++) {
    const v = buf[i];
    buf[i] = Math.tanh(v * opts.drive) / Math.tanh(opts.drive);
  }

  /* 尾部淡出，别留台阶 */
  const fadeStart = Math.round(0.032 / 0.045 * total);
  for (let i = fadeStart; i < total; i++) {
    buf[i] *= Math.max(0, 1 - (i - fadeStart) / (total - fadeStart));
  }

  /* 归一 */
  let pk = 0;
  for (let i = 0; i < total; i++) pk = Math.max(pk, Math.abs(buf[i]));
  const g = pk > 0 ? (opts.peak || 0.9) / pk : 1;
  for (let i = 0; i < total; i++) buf[i] *= g;
  return buf;
}

function wav(bufs, gaps) {
  /* bufs: 若干段 Float64Array；gaps: 每段之间的静音秒数（长度 = bufs.length） */
  let n = 0;
  bufs.forEach((b, i) => { n += b.length + Math.round((gaps[i] || 0) * SR); });
  const pcm = Buffer.alloc(n * 2);
  let o = 0;
  bufs.forEach((b, i) => {
    for (let k = 0; k < b.length; k++) {
      pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(b[k] * 32767))), o * 2);
      o++;
    }
    o += Math.round((gaps[i] || 0) * SR);
  });
  const hdr = Buffer.alloc(44);
  hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + pcm.length, 4); hdr.write('WAVE', 8);
  hdr.write('fmt ', 12); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20);
  hdr.writeUInt16LE(1, 22); hdr.writeUInt32LE(SR, 24); hdr.writeUInt32LE(SR * 2, 28);
  hdr.writeUInt16LE(2, 32); hdr.writeUInt16LE(16, 34);
  hdr.write('data', 36); hdr.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([hdr, pcm]);
}

/* ---------- 四个变体 ---------- */
const V = {
  /* 左键：标准"咔" */
  'click_l': { gapMs: 7.5, relAmp: 0.55, bodyAmp: 0.35, drive: 1.8, peak: 0.92 },
  /* 右键：更闷更重（另一颗微动，外壳更厚） */
  'click_r': { gapMs: 9.0, relAmp: 0.68, bodyAmp: 0.55, drive: 1.45,
               f1: 3100, f2: 5200, bodyF: 1500, tauB: 6.5, peak: 0.92 },
  /* 菜单项：轻一点，点选项不像点按钮 */
  'click_m': { gapMs: 7.0, relAmp: 0.42, bodyAmp: 0.24, drive: 1.7, peak: 0.72 },
  /* 双击：两下 90ms */
  'click_d': { gapMs: 7.5, relAmp: 0.55, bodyAmp: 0.35, drive: 1.8, peak: 0.92, dbl: 0.09 }
};

const OUT = '素材/声音/键盘/';
const DEMO = '临时查看/点击音对比/试听/';
fs.mkdirSync(DEMO, { recursive: true });

Object.keys(V).forEach(name => {
  const o = V[name];
  const one = clickBuf(o);
  let bufs, gaps, file;
  if (o.dbl) {
    bufs = [one, one]; gaps = [o.dbl, 0]; file = name + '.wav';
  } else {
    bufs = [one]; gaps = [0]; file = name + '.wav';
  }
  const data = wav(bufs, gaps);
  fs.writeFileSync(OUT + file, data);
  const ms = (data.length - 44) / 2 / SR * 1000;
  console.log('写入', OUT + file, ms.toFixed(1) + 'ms');

  /* 试听：重复 10 次，间隔 0.5 秒 */
  const rep = [], rg = [];
  for (let i = 0; i < 10; i++) { rep.push(one); rg.push(i === 9 ? 0 : 0.5); }
  fs.writeFileSync(DEMO + name + '_试听x10.wav', wav(rep, rg));
  console.log('  试听', DEMO + name + '_试听x10.wav', '5.0s');
});
