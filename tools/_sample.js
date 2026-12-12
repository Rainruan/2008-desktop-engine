/** 采样真图指定区域的颜色，判断输入框内底色。
 * node tools/_sample.js assets/ql-bg.jpg 120,98,280,112 120,146,280,162 */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const IMG = process.argv[2] || 'assets/ql-bg.jpg';
const p = path.join(path.resolve(__dirname, '..'), IMG);
const url = 'data:image/jpeg;base64,' + fs.readFileSync(p).toString('base64');
const boxes = process.argv.slice(3).map(s => s.split(',').map(Number));
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const pg = await b.newPage(); await pg.goto('about:blank');
  const out = await pg.evaluate(async ({u, boxes}) => {
    const img = new Image(); img.src = u; await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    return boxes.map(([x0, y0, x1, y1]) => {
      const d = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      let mn = [255, 255, 255], mx = [0, 0, 0], sum = [0, 0, 0], n = 0;
      for (let i = 0; i < d.length; i += 4) {
        for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], d[i + k]); mx[k] = Math.max(mx[k], d[i + k]); sum[k] += d[i + k]; }
        n++;
      }
      return { box: [x0, y0, x1, y1], min: mn, max: mx, avg: sum.map(v => Math.round(v / n)) };
    });
  }, { u: url, boxes });
  console.log(JSON.stringify(out));
  await b.close();
})();
