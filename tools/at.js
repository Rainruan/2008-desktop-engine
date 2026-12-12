/**
 * 单帧验片：node tools/at.js <t> [集名] [输出名]
 * 渲染任意时刻的桌面（1024×768 原生栅格），用来核对时间点与版式。
 * 产物：截图输出/at_<集名>_<t>.png
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const T = parseFloat(process.argv[2]);
const EP = process.argv[3] || 'ep01';
const NAME = process.argv[4] || ('t' + T);
const root = path.resolve(__dirname, '..');
const OUTDIR = path.join(root, '截图输出');

(async () => {
  fs.mkdirSync(OUTDIR, { recursive: true });
  const file = 'file:///' + path.join(root, 'index.html').replace(/\\/g, '/') + '?ep=' + EP;
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(file);
  await page.waitForTimeout(900);
  await page.evaluate(() => window.__shot && window.__shot());
  await page.evaluate(t => window.renderAt(t), T);
  await page.waitForTimeout(120);
  const out = path.join(OUTDIR, `at_${EP}_${NAME}.png`);
  await (await page.$('#desk')).screenshot({ path: out });
  await browser.close();
  console.log('已截图', out);
  if (errs.length) errs.forEach(e => console.log('  ! ' + e));
})();
