/* 量千千 HiFi 皮肤位图里各块的真实边界。
   用法: node tools/_ttbox.js assets/tt-hifi-player.png [列 x] [行 y]
   不给坐标时打印三条剖面（中间列、左 1/4 列、中间行）的颜色突变点。 */
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const IMG = process.argv[2] || 'assets/tt-hifi-player.png';
const buf = fs.readFileSync(path.join(root, IMG));
const url = 'data:image/png;base64,' + buf.toString('base64');

(async () => {
  const browser = await chromium.launch();
  const pg = await browser.newPage();
  await pg.goto('about:blank');
  const out = await pg.evaluate(async (u) => {
    const img = new Image();
    img.src = u;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    const at = (px, py) => {
      const i = (py * c.width + px) * 4;
      return [d[i], d[i + 1], d[i + 2], d[i + 3]];
    };
    const diff = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

    function col(px) {
      const res = []; let prev = at(px, 0);
      res.push('y0 ' + prev.slice(0, 3).join(','));
      for (let y = 1; y < c.height; y++) {
        const cur = at(px, y);
        if (diff(prev, cur) > 26) res.push('y' + y + ' ' + cur.slice(0, 3).join(','));
        prev = cur;
      }
      return res.join(' | ');
    }
    function row(py) {
      const res = []; let prev = at(0, py);
      res.push('x0 ' + prev.slice(0, 3).join(','));
      for (let xx = 1; xx < c.width; xx++) {
        const cur = at(xx, py);
        if (diff(prev, cur) > 26) res.push('x' + xx + ' ' + cur.slice(0, 3).join(','));
        prev = cur;
      }
      return res.join(' | ');
    }
    return {
      size: c.width + 'x' + c.height,
      colMid: col(Math.round(c.width / 2)),
      colQ: col(Math.round(c.width / 4)),
      colFar: col(c.width - 20),
      rowMid: row(Math.round(c.height / 2)),
      rowUp: row(Math.round(c.height * 0.18)),
      rowDown: row(Math.round(c.height * 0.85)),
      corner: at(0, 0).join(','),
      corner2: at(c.width - 1, c.height - 1).join(',')
    };
  }, url);
  console.log('size', out.size, 'corner', out.corner, 'br', out.corner2);
  console.log('--- 中间列 ---\n' + out.colMid);
  console.log('--- 1/4 列 ---\n' + out.colQ);
  console.log('--- 右侧列 ---\n' + out.colFar);
  console.log('--- 中间行 ---\n' + out.rowMid);
  console.log('--- 18% 行 ---\n' + out.rowUp);
  console.log('--- 85% 行 ---\n' + out.rowDown);
  await browser.close();
})();
