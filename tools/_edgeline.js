/**
 * 边框线检测：找出近灰的水平/垂直长线，用来量输入框矩形。
 * node tools/_edgeline.js assets/ql-bg.jpg
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const IMG = process.argv[2] || 'assets/ql-bg.jpg';
const root = path.resolve(__dirname, '..');
const p = path.join(root, IMG);
const url = 'data:image/jpeg;base64,' + fs.readFileSync(p).toString('base64');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.goto('about:blank');
  const res = await page.evaluate(async (u) => {
    const img = new Image(); img.src = u; await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const W = c.width, H = c.height;
    const d = g.getImageData(0, 0, W, H).data;
    const lum = (x, y) => { const i = (y * W + x) * 4; return (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000; };
    const grayish = v => v > 90 && v < 225;
    const HZ = [], VT = [];
    for (let y = 0; y < H; y++) {
      let run = 0, s = 0;
      for (let x = 0; x < W; x++) {
        if (grayish(lum(x, y))) { if (!run) s = x; run++; }
        else { if (run > 90) HZ.push([y, s, x - 1]); run = 0; }
      }
      if (run > 90) HZ.push([y, s, W - 1]);
    }
    for (let x = 0; x < W; x++) {
      let run = 0, s = 0;
      for (let y = 0; y < H; y++) {
        if (grayish(lum(x, y))) { if (!run) s = y; run++; }
        else { if (run > 8 && run < 40) VT.push([x, s, y - 1]); run = 0; }
      }
      if (run > 8 && run < 40) VT.push([x, s, H - 1]);
    }
    return { W, H, HZ, VT };
  }, url);
  console.log('size', res.W, res.H);
  console.log('水平线 y:[x0-x1]');
  res.HZ.forEach(([y, a, b]) => console.log('  y=' + y, 'x', a, '-', b, 'len', b - a + 1));
  console.log('垂直线 x:[y0-y1]');
  res.VT.forEach(([x, a, b]) => console.log('  x=' + x, 'y', a, '-', b));
  await browser.close();
})();
