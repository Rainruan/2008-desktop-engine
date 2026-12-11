/**
 * 镜头构图预览：把 camAt(t) 的裁切块真的裁出来，出成 1440×1080 的图。
 *
 * 为什么需要它：
 *   shot.js 截的是【未推近】的整块桌面——因为镜头是后期裁切放大的，预览截图里看不出来。
 *   但运镜是要调的（推到哪里、留多少边），总得看见成片画面。
 *   这个工具走的就是 render.js 同一套裁切算术（含 SS 超采样），只是不出视频、不加降质。
 *
 * 用法：
 *   node tools/camera.js ep_enc 6.4 12.6 20 26 38.5
 *   node tools/camera.js ep01 2.6 5.2 19
 *
 * 产物：截图输出/镜头/<集名>_<t>.png
 */
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const DW = 1024, DH = 768, OW = 1440, OH = 1080, SS = 4;
const EP = process.argv[2] || 'ep01';
const TS = process.argv.slice(3).map(Number).filter(n => !isNaN(n));
const OUT = path.join('截图输出', '镜头');

function ffmpegBin() {
  const c = [path.join(__dirname, '..', 'node_modules', '@ffmpeg-installer', 'win32-x64', 'ffmpeg.exe'),
             path.join(__dirname, '..', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')];
  for (const p of c) if (fs.existsSync(p)) return p;
  return 'ffmpeg';
}

(async () => {
  if (!TS.length) { console.log('用法：node tools/camera.js <集名> <t1> <t2> ...'); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  const tmp = path.join(OUT, '_raw.png');

  const file = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + EP;
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: OW, height: OH } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(file);
  await page.waitForTimeout(900);
  await page.evaluate(() => window.__shot());
  await page.waitForTimeout(150);

  const desk = await page.$('#desk');
  const ff = ffmpegBin();

  for (const t of TS) {
    const cam = await page.evaluate(x => { window.renderAt(x); return window.camAt(x); }, t);
    await page.waitForTimeout(60);
    await desk.screenshot({ path: tmp });

    /* 与 render.js 完全一致的取整：搬到 SS 倍坐标系，宽高取偶，坐标夹紧取偶 */
    const cw = DW * SS, ch = DH * SS;
    let w = Math.round(cam.w * SS), h = Math.round(cam.h * SS);
    w -= w % 2; h -= h % 2;
    let x = Math.max(0, Math.min(cw - w, Math.round(cam.x * SS)));
    let y = Math.max(0, Math.min(ch - h, Math.round(cam.y * SS)));
    x -= x % 2; y -= y % 2;

    const out = path.join(OUT, `${EP}_${String(t).replace('.', '_')}.png`);
    const r = spawnSync(ff, ['-y', '-loglevel', 'error', '-i', tmp, '-vf',
      `scale=${cw}:${ch}:flags=bicubic,crop=${w}:${h}:${x}:${y},scale=${OW}:${OH}:flags=bicubic`,
      out], { encoding: 'utf8' });
    if (r.status !== 0) console.log('  ✗ ffmpeg', r.stderr.slice(0, 300));
    else console.log(`  ✓ ${path.basename(out)}   s=${cam.s.toFixed(2)}  裁切 ${w / SS}×${h / SS} @ (${x / SS},${y / SS})`);
  }

  try { fs.unlinkSync(tmp); } catch (e) {}
  await browser.close();
  if (errs.length) { console.log('\n页面报错：'); errs.forEach(e => console.log('  -', e)); }
})();
