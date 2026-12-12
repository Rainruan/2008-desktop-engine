/**
 * 带镜头的帧：预览模式（previewCam = true）下截整个 1440×1080 视口，
 * 看到的就是"成片里镜头推近之后"的样子（预览是清晰版，成片是后期裁切，会糊）。
 *
 * 用法：node tools/shotcam.js <集名> <t> [输出名]
 * 与 shot.js 的区别：shot.js 是出片模式（不做镜头变换），这个专看推近对不对。
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const EP = process.argv[2] || 'ep01';
const T = parseFloat(process.argv[3] || '42');
const NAME = process.argv[4] || ('cam_' + T.toFixed(1) + 's');
const OUT = path.resolve(__dirname, '..', '截图输出');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const file = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + EP;
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1080 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(file);
  await page.waitForTimeout(800);
  // 留着镜头，只把播放控件藏掉
  await page.evaluate(() => {
    document.querySelector('#gate').style.display = 'none';
    document.querySelector('#bar').style.display = 'none';
  });
  const cam = await page.evaluate(t => { window.renderAt(t); return window.camAt(t); }, T);
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(OUT, `${EP}_${NAME}.png`) });
  console.log('镜头', JSON.stringify(cam), '→', `${EP}_${NAME}.png`);
  if (errs.length) { console.log('报错：'); errs.forEach(e => console.log('  -', e)); }
  await browser.close();
})();
