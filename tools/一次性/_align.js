/* 用灰度 SAD 互相关，算两帧里同一块内容的位移。
   用法：node tools/_align.js 视频 帧A 帧B [补丁x 补丁y 补丁w 补丁h] */
const { execFileSync } = require('child_process');
const FF = require('ffmpeg-static');

const W = 480, H = 360;
const [file, tA, tB, px, py, pw, ph] = process.argv.slice(2);
const PX = +(px || 60), PY = +(py || 150), PW = +(pw || 60), PH = +(ph || 30);

function frame(t) {
  const buf = execFileSync(FF, ['-hide_banner', '-loglevel', 'error', '-ss', t,
    '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { maxBuffer: 1 << 26 });
  return buf;
}

const A = frame(tA), B = frame(tB);
if (A.length < W * H * 3 || B.length < W * H * 3) { console.log('帧数据不足', A.length, B.length); process.exit(1); }

const gray = (b, i) => (b[i] * 299 + b[i + 1] * 587 + b[i + 2] * 114) / 1000;

let best = { sad: Infinity, x: 0, y: 0 };
for (let dy = -120; dy <= 120; dy++) {
  for (let dx = -250; dx <= 250; dx++) {
    const bx = PX + dx, by = PY + dy;
    if (bx < 0 || by < 0 || bx + PW > W || by + PH > H) continue;
    let sad = 0;
    for (let y = 0; y < PH; y++) {
      const ia = ((PY + y) * W + PX) * 3;
      const ib = ((by + y) * W + bx) * 3;
      for (let x = 0; x < PW; x++) {
        sad += Math.abs(gray(A, ia + x * 3) - gray(B, ib + x * 3));
      }
    }
    sad /= PW * PH;
    if (sad < best.sad) best = { sad, x: dx, y: dy };
  }
}
console.log(`补丁 ${PX},${PY} ${PW}x${PH}  →  位移 dx=${best.x} dy=${best.y}  平均差=${best.sad.toFixed(2)}`);
