/**
 * 量真图里的输入框像素矩形。
 * node tools/_pxbox.js assets/ql-bg.jpg
 * 思路：输入框内部是近白（>240），外框是灰蓝渐变。按行扫近白连续段，输出候选矩形。
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const IMG = process.argv[2] || 'assets/ql-bg.jpg';
const root = path.resolve(__dirname, '..');
const p = path.join(root, IMG);
const ext = path.extname(p).toLowerCase();
const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
const url = 'data:' + mime + ';base64,' + fs.readFileSync(p).toString('base64');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.goto('about:blank');
  const res = await page.evaluate(async (u) => {
    const img = new Image(); img.src = u;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const W = c.width, H = c.height;
    const white = (x, y) => { const i = (y * W + x) * 4; return d[i] > 238 && d[i + 1] > 238 && d[i + 2] > 238; };
    // 找出所有 “长白段” 行
    const rows = [];
    for (let y = 0; y < H; y++) {
      let best = null, cur = null;
      for (let x = 0; x < W; x++) {
        if (white(x, y)) { if (!cur) cur = { x0: x, x1: x }; else cur.x1 = x; }
        else { if (cur) { if (!best || (cur.x1 - cur.x0) > (best.x1 - best.x0)) best = cur; cur = null; } }
      }
      if (cur && (!best || (cur.x1 - cur.x0) > (best.x1 - best.x0))) best = cur;
      if (best && best.x1 - best.x0 > 80) rows.push({ y, x0: best.x0, x1: best.x1 });
    }
    // 把连续行合成块
    const blocks = [];
    let b = null;
    for (const r of rows) {
      if (b && r.y === b.y1 + 1 && Math.abs(r.x0 - b.x0) < 6 && Math.abs(r.x1 - b.x1) < 6) {
        b.y1 = r.y; b.x0 = Math.min(b.x0, r.x0); b.x1 = Math.max(b.x1, r.x1);
      } else { if (b) blocks.push(b); b = { y0: r.y, y1: r.y, x0: r.x0, x1: r.x1 }; }
    }
    if (b) blocks.push(b);
    return { W, H, blocks: blocks.filter(z => z.y1 - z.y0 >= 6) };
  }, url);
  console.log(JSON.stringify(res, null, 1).replace(/\n\s+(-?\d+),?/g, ' $1'));
  await browser.close();
})();
