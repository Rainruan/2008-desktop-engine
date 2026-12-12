/* 生成《雾散之前》的可循环伴奏（钢琴 + 弦垫）。
 *
 * 为什么是"生成"而不是找素材：素材库里一首歌都没有（只有 XP 系统音效
 * 和风扇），而第 1 集的声音总纲里千千静听要从 00:30 响到片尾。
 *
 * 目标不是"好听的歌"，是"2008 年一台廉价笔记本从两个小喇叭里放出来的歌"：
 *   · 钢琴音色做加法合成（基频 + 五次谐波，高次衰减更快）
 *   · 3.5 kHz 低通 —— 笔记本喇叭放不出高频
 *   · 轻微饱和 + 极小噪声底 —— 128kbps mp3 的毛边
 *   · 单声道（千千静听默认输出就是单声道）
 *
 * 8 小节 / 60 BPM / 32 秒，首尾同和弦，能无缝循环接下去。
 *
 * 用法：node tools/_song.js
 */
const fs = require('fs');
const path = require('path');

const SR = 44100;
const BPM = 60, BEAT = 60 / BPM;      /* 1 拍 = 1 秒 */
const BARS = 8;
const PASS_LEN = BARS * 4 * BEAT;     /* 32 秒一遍 */
const PASSES = 2;                     /* 两遍，第二遍旋律变奏 */
const DUR = PASS_LEN * PASSES;        /* 64 秒 */
const N = Math.round(DUR * SR);
const buf = new Float32Array(N);

const f = m => 440 * Math.pow(2, (m - 69) / 12);   /* MIDI → Hz */

/* ---------- 钢琴 ---------- */
function piano(t0, dur, midi, amp) {
  const hz = f(midi);
  const start = Math.round(t0 * SR);
  const len = Math.round((dur + 1.4) * SR);        /* 留踏板尾音 */
  const HA = [1, 0.40, 0.20, 0.10, 0.05];          /* 五次谐波 */
  const ATK = 0.006;
  for (let i = 0; i < len; i++) {
    const idx = start + i;
    if (idx >= N) break;
    const t = i / SR;
    const gate = Math.min(1, t / ATK);
    if (gate <= 0) continue;
    let s = 0;
    for (let h = 0; h < HA.length; h++) {
      s += HA[h] * Math.sin(2 * Math.PI * hz * (h + 1) * t) * Math.exp(-t * 2.0 * (1 + h * 0.55));
    }
    /* 一根弦的双重失谐：让音头有"木头"味，不像正弦 */
    s += 0.14 * Math.sin(2 * Math.PI * hz * 1.0017 * t) * Math.exp(-t * 2.0);
    buf[idx] += s * amp * gate;
  }
}

/* ---------- 弦垫 ---------- */
function pad(t0, dur, midis, amp) {
  const start = Math.round(t0 * SR);
  const len = Math.round(dur * SR);
  const ATK = 1.2, REL = 1.4;
  for (let i = 0; i < len; i++) {
    const idx = start + i;
    if (idx >= N) break;
    const t = i / SR;
    const e = Math.min(1, t / ATK) * Math.min(1, (dur - t) / REL);
    if (e <= 0) continue;
    let s = 0;
    for (const m of midis) {
      const hz = f(m);
      s += 0.5 * Math.sin(2 * Math.PI * hz * t)
         + 0.3 * Math.sin(2 * Math.PI * hz * 1.005 * t)    /* 合唱式失谐 */
         + 0.2 * Math.sin(2 * Math.PI * hz * 0.996 * t);
    }
    buf[idx] += s * amp * e * 0.33;
  }
}

/* ---------- 谱 ----------
 *  小节 0 Cm · 1 Ab · 2 Eb · 3 Bb · 4 Cm · 5 Ab · 6 Fm · 7 G
 *  和弦走进行抒情歌最稳的那条，第 8 小节转 G 属和弦把循环推回第 1 小节。 */
const CH = [
  { root: 48, pad: [60, 63, 67] },   /* Cm  */
  { root: 44, pad: [56, 60, 63] },   /* Ab  */
  { root: 51, pad: [58, 63, 67] },   /* Eb  */
  { root: 46, pad: [58, 62, 65] },   /* Bb  */
  { root: 48, pad: [60, 63, 67] },   /* Cm  */
  { root: 44, pad: [56, 60, 63] },   /* Ab  */
  { root: 41, pad: [56, 60, 65] },   /* Fm  */
  { root: 43, pad: [55, 59, 62] }    /* G   */
];

/* 旋律：[起拍, 时值(拍), MIDI] —— 每小节 4 拍
 * 第一遍：主歌，长音多，留白多。
 * 第二遍：同样的和弦，旋律拆碎、往高走——人唱第二段时会这样。 */
const MEL = [
  [[0, 2, 72], [1.5, 1, 75], [2.5, 1.5, 79]],
  [[0, 2, 68], [1.5, 1.5, 72], [3, 1, 75]],
  [[0, 2, 67], [1.5, 1, 70], [2.5, 2, 75]],
  [[0, 2, 65], [2, 2, 74]],
  [[0, 2, 72], [1.5, 1, 75], [2.5, 1.5, 79]],
  [[0, 2, 68], [1.5, 1.5, 72], [3, 1, 75]],
  [[0, 2, 65], [2, 2, 68]],
  [[0, 3, 67], [3, 1, 71]]
];
const MEL2 = [
  [[0, 1, 79], [1, 1, 75], [2, 1, 72], [3, 1, 75]],
  [[0, 1, 75], [1, 1, 72], [2, 2, 68]],
  [[0, 1, 75], [1, 2, 70], [3, 1, 75]],
  [[0, 2, 74], [2, 1, 72], [3, 1, 70]],
  [[0, 3, 79], [3, 1, 75]],
  [[0, 1, 72], [1, 1, 75], [2, 2, 79]],
  [[0, 1, 68], [1, 1, 65], [2, 2, 72]],
  [[0, 2, 71], [2, 2, 67]]
];

for (let pass = 0; pass < PASSES; pass++) {
  const mel = pass === 0 ? MEL : MEL2;
  for (let b = 0; b < BARS; b++) {
    const t0 = pass * PASS_LEN + b * 4 * BEAT;
    const c = CH[b];
    /* 低音：全音符，比中音区再低一点，撑住 */
    piano(t0, 4 * BEAT, c.root, pass === 0 ? 0.30 : 0.26);
    piano(t0, 4 * BEAT, c.root + 12, 0.10);        /* 八度叠一层 */
    /* 弦垫：整小节铺着，很轻 */
    pad(t0, 4 * BEAT, c.pad, 0.075);
    /* 旋律 */
    for (const [beat, len, m] of mel[b]) {
      piano(t0 + beat * BEAT, len * BEAT, m, 0.34);
    }
  }
}

/* ---------- 后期：往"笔记本喇叭"那个方向拉 ---------- */
/* 1) 一阶低通 3.5 kHz */
const fc = 3500, rc = 1 / (2 * Math.PI * fc), dt = 1 / SR, a = dt / (rc + dt);
let prev = 0;
for (let i = 0; i < N; i++) { prev = prev + a * (buf[i] - prev); buf[i] = prev; }

/* 2) 峰值归一化到 −14 dBFS */
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(buf[i]));
const g = peak > 0 ? Math.pow(10, -14 / 20) / peak : 1;
for (let i = 0; i < N; i++) buf[i] *= g;

/* 3) 软饱和（tanh）+ 噪声底，做出"码率不够"的毛边 */
let seed = 20081114;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
for (let i = 0; i < N; i++) {
  buf[i] = Math.tanh(buf[i] * 1.6) / 1.6 + rnd() * 0.0012;
}

/* 4) 首尾各 8ms 交叉淡化，循环点不留"咔" */
const fadeN = Math.round(0.008 * SR);
for (let i = 0; i < fadeN; i++) {
  const w = i / fadeN;
  buf[i] *= w;
  buf[N - 1 - i] *= w;
}

/* ---------- 写 16bit 单声道 WAV ---------- */
const data = Buffer.alloc(N * 2);
for (let i = 0; i < N; i++) {
  data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(buf[i] * 32767))), i * 2);
}
const hdr = Buffer.alloc(44);
hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + data.length, 4); hdr.write('WAVE', 8);
hdr.write('fmt ', 12); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20);
hdr.writeUInt16LE(1, 22); hdr.writeUInt32LE(SR, 24);
hdr.writeUInt32LE(SR * 2, 28); hdr.writeUInt16LE(2, 32); hdr.writeUInt16LE(16, 34);
hdr.write('data', 36); hdr.writeUInt32LE(data.length, 40);

const out = path.join(__dirname, '..', '素材', '声音', 'song-wu-san.wav');
fs.writeFileSync(out, Buffer.concat([hdr, data]));
console.log('写好了：' + out);
console.log('时长 ' + DUR + 's · 峰值 −14 dBFS · 可无缝循环');
