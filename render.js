/**
 * 出片管线：无头 Chrome 逐帧截图 → ffmpeg 后期裁切放大 + 降质 + 混音 → MP4
 *
 * 用法：
 *   node render.js                    渲染整集
 *   node render.js --from 10 --to 20  只渲染某一段（改一句台词只重渲这一段）
 *   node render.js --preview          快速预览（低帧率、低质量）
 *
 * 管线顺序（顺序不能换）：
 *   1. 桌面按 1024×768 原生栅格截图——引擎不做任何缩放
 *   2. ffmpeg 按 camAt(t) 裁出 1024/s × 768/s 的小块，放大到 1440×1080
 *      → 推近必然变糊，这正是原片的质感（实测原片全景比特写锐 9–25 倍）
 *   3. 降质层挂在放大【之后】——噪点/扫描线不随镜头放大，否则一眼假
 *
 * 帧序列缓存在 帧缓存/<集名>/，按帧号命名；重渲某段只覆盖那一段的文件。
 */
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const EP = 'ep01';
const FPS = 30;
const DW = 1024, DH = 768;      /* 桌面逻辑栅格 */
const OW = 1440, OH = 1080;     /* 成片尺寸 */

/* ---------- 参数 ---------- */
const argv = process.argv.slice(2);
function arg(name, def) {
  const i = argv.indexOf('--' + name);
  return i >= 0 ? argv[i + 1] : def;
}
const PREVIEW = argv.includes('--preview');
const FRAME_DIR = path.resolve(__dirname, '帧缓存', EP);
const OUT_DIR = path.resolve(__dirname, '成片');

/* ---------- ffmpeg ---------- */
function findFfmpeg() {
  const p = path.resolve(__dirname, 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe');
  if (fs.existsSync(p)) return p;
  const r = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (r.status === 0) return 'ffmpeg';
  throw new Error('找不到 ffmpeg，请先 npm install');
}
const FFMPEG = findFfmpeg();
function run(args, label) {
  const r = spawnSync(FFMPEG, args, { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) {
    console.error(label + ' 失败：\n' + (r.stderr || '').split('\n').slice(-25).join('\n'));
    process.exit(1);
  }
  return r;
}

/* ---------- 第 1 步：逐帧截图 ---------- */
async function capture(t0, t1) {
  fs.mkdirSync(FRAME_DIR, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: OW, height: OH } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));

  await page.goto('file:///' + path.resolve(__dirname, 'index.html').replace(/\\/g, '/'));
  await page.waitForTimeout(1000);
  await page.evaluate(() => window.__shot());

  const desk = await page.$('#desk');
  const f0 = Math.round(t0 * FPS), f1 = Math.round(t1 * FPS);
  const total = f1 - f0 + 1;
  const tStart = Date.now();

  /* 镜头关键帧也一并取出，交给 ffmpeg 做裁切 */
  const cams = [];
  for (let f = f0; f <= f1; f++) {
    const t = f / FPS;
    await page.evaluate(x => window.renderAt(x), t);
    await page.screenshot({ path: path.join(FRAME_DIR, `f${String(f).padStart(6, '0')}.png`) });
    const cam = await page.evaluate(x => window.camAt(x), t);
    cams.push({ f, t, ...cam });
    if ((f - f0) % 60 === 0) {
      const el = (Date.now() - tStart) / 1000;
      const per = el / (f - f0 + 1);
      console.log(`  截图 ${f - f0 + 1}/${total}  ${(per * 1000).toFixed(0)}ms/帧  剩余约 ${Math.round(per * (total - (f - f0 + 1)))}s`);
    }
  }
  await browser.close();
  if (errs.length) { console.error('页面报错：', errs.slice(0, 5)); process.exit(1); }
  return cams;
}

/* ---------- 第 2 步：镜头 → ffmpeg 裁切表达式 ----------
 * 每帧的裁切矩形随时间变化，用 sendcmd 逐帧下发 x/y/w/h。
 * 放大用 bicubic（不是 lanczos）——保留一点插值糊感，接近原片的"裁切放大"。
 */
function buildCropScript(cams) {
  const cmds = [];
  cams.forEach((c, i) => {
    const w = Math.round(c.w), h = Math.round(c.h);
    const x = Math.max(0, Math.min(DW - w, Math.round(c.x)));
    const y = Math.max(0, Math.min(DH - h, Math.round(c.y)));
    const ts = (i / FPS).toFixed(5);
    cmds.push(`${ts} crop w ${w};`);
    cmds.push(`${ts} crop h ${h};`);
    cmds.push(`${ts} crop x ${x};`);
    cmds.push(`${ts} crop y ${y};`);
  });
  return cmds.join('\n');
}

/* ---------- 第 3 步：降质滤镜（挂在放大之后） ----------
 * 顺序：先结构（分辨率/帧率）→ 再信号损伤 → 最后叠加杂物
 * 噪点用 noise 滤镜（时间上随机、空间上均匀），不随镜头缩放。
 */
function degradeFilter(heavy) {
  const n = heavy ? 14 : 9;
  return [
    /* 轻微色度偏移：老显示器的色差 */
    'rgbashift=rh=-1:bh=1',
    /* 扫描线：每 2 行压暗一点 */
    'geq=lum=\'lum(X,Y)*if(mod(Y,2),0.93,1)\':cb=\'cb(X,Y)\':cr=\'cr(X,Y)\'',
    /* 噪点（亮度+色度） */
    `noise=alls=${n}:allf=t+u`,
    /* 轻微模糊：低码率压缩的糊 */
    'gblur=sigma=0.55',
    /* 对比度/饱和度：老 CRT 偏灰、偏艳 */
    'eq=contrast=1.06:saturation=1.12:brightness=0.01',
    /* 暗角 */
    'vignette=PI/5.5'
  ].join(',');
}

/* ---------- 第 4 步：混音 ----------
 * 用引擎的 sfxTable()（与画面同源）把真实 XP 音效混成一条音轨。
 */
function buildAudio(dur, wavPath) {
  const { execFileSync } = require('child_process');
  const table = JSON.parse(execFileSync(process.execPath, ['-e', `
    const { chromium } = require('playwright');
    const path = require('path');
    (async () => {
      const b = await chromium.launch({ channel: 'chrome' });
      const p = await b.newPage();
      await p.goto('file:///' + path.resolve('index.html').replace(/\\\\/g, '/'));
      await p.waitForTimeout(900);
      console.log(JSON.stringify(await p.evaluate(() => window.sfxTable())));
      await b.close();
    })();
  `], { encoding: 'utf8', maxBuffer: 1 << 24 }).trim());

  const sr = 44100;
  const total = Math.ceil(dur * sr);
  const buf = Buffer.alloc(total * 2);   /* 16bit 单声道 */

  /* 读 wav（只支持 16bit PCM，素材都是这个格式） */
  function readWav(file) {
    const b = fs.readFileSync(file);
    let p = 12, fmt = null, data = null;
    while (p + 8 <= b.length) {
      const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4);
      if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
      if (id === 'data') { data = b.slice(p + 8, p + 8 + sz); break; }
      p += 8 + sz + (sz % 2);
    }
    if (!fmt || !data || fmt.bits !== 16) return null;
    const n = Math.floor(data.length / 2 / fmt.ch);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let c = 0; c < fmt.ch; c++) s += data.readInt16LE((i * fmt.ch + c) * 2);
      out[i] = s / fmt.ch / 32768;
    }
    return { samples: out, rate: fmt.rate };
  }

  const cache = {};
  let placed = 0;
  table.forEach(e => {
    if (e.t < 0 || e.t >= dur) return;
    const f = path.resolve(__dirname, '素材/声音', e.file);
    if (!fs.existsSync(f)) return;
    if (!cache[f]) cache[f] = readWav(f);
    const w = cache[f];
    if (!w) return;
    const start = Math.round(e.t * sr);
    const ratio = w.rate / sr;
    const len = Math.floor(w.samples.length / ratio);
    for (let i = 0; i < len && start + i < total; i++) {
      const v = w.samples[Math.floor(i * ratio)] * e.gain;
      const cur = buf.readInt16LE((start + i) * 2);
      const sum = Math.max(-32768, Math.min(32767, cur + Math.round(v * 32767)));
      buf.writeInt16LE(sum, (start + i) * 2);
    }
    placed++;
  });

  /* 写 wav 头 */
  const hdr = Buffer.alloc(44);
  hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + buf.length, 4); hdr.write('WAVE', 8);
  hdr.write('fmt ', 12); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20);
  hdr.writeUInt16LE(1, 22); hdr.writeUInt32LE(sr, 24); hdr.writeUInt32LE(sr * 2, 28);
  hdr.writeUInt16LE(2, 32); hdr.writeUInt16LE(16, 34);
  hdr.write('data', 36); hdr.writeUInt32LE(buf.length, 40);
  fs.writeFileSync(wavPath, Buffer.concat([hdr, buf]));
  console.log(`  混音：${placed} 个音效 → ${path.basename(wavPath)}`);
}

/* ---------- 主流程 ---------- */
(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const page = await chromium.launch({ channel: 'chrome' });
  const pg = await page.newPage();
  await pg.goto('file:///' + path.resolve(__dirname, 'index.html').replace(/\\/g, '/'));
  await pg.waitForTimeout(800);
  const dur = await pg.evaluate(() => window.EP01.dur);
  await page.close();

  const t0 = parseFloat(arg('from', '0'));
  const t1 = parseFloat(arg('to', String(dur)));
  console.log(`渲染 ${EP}：${t0}s → ${t1}s（${FPS}fps，${Math.round((t1 - t0) * FPS)} 帧）`);
  console.log(`  ffmpeg: ${FFMPEG}`);

  console.log('\n[1/3] 逐帧截图（1024×768 原生栅格）');
  const cams = await capture(t0, t1);

  console.log('\n[2/3] 混音（真实 XP 音效）');
  const wav = path.join(FRAME_DIR, 'audio.wav');
  buildAudio(t1, wav);

  console.log('\n[3/3] 后期：镜头裁切放大 + 降质 + 编码');
  const cmdFile = path.join(FRAME_DIR, 'crop.txt');
  fs.writeFileSync(cmdFile, buildCropScript(cams));

  const tag = (t0 === 0 && t1 === dur) ? EP : `${EP}_${t0}-${t1}`;
  const outFile = path.join(OUT_DIR, `${tag}${PREVIEW ? '_preview' : ''}.mp4`);
  const f0 = Math.round(t0 * FPS);

  const vf = [
    `crop=${DW}:${DH}:0:0`,
    'sendcmd=f=' + cmdFile.replace(/\\/g, '/'),
    `scale=${OW}:${OH}:flags=bicubic`,
    degradeFilter(!PREVIEW)
  ].join(',');

  run([
    '-y', '-hide_banner', '-loglevel', 'warning',
    '-framerate', String(FPS), '-start_number', String(f0),
    '-i', path.join(FRAME_DIR, 'f%06d.png'),
    '-i', wav,
    '-vf', vf,
    '-c:v', 'libx264', '-preset', PREVIEW ? 'veryfast' : 'medium',
    '-crf', PREVIEW ? '30' : '21',
    '-pix_fmt', 'yuv420p',
    /* 成片码率压低：原片只有 399kb/s，这是"平台二次压缩"质感的一部分 */
    '-maxrate', PREVIEW ? '600k' : '1400k', '-bufsize', '2800k',
    '-c:a', 'aac', '-b:a', '96k', '-ar', '44100',
    '-shortest',
    '-movflags', '+faststart',
    outFile
  ], 'ffmpeg 编码');

  const mb = (fs.statSync(outFile).size / 1048576).toFixed(2);
  console.log(`\n完成：${outFile}（${mb} MB）`);
})().catch(e => { console.error('失败：', e.message); process.exit(1); });
