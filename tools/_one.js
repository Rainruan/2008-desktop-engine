const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const ep = process.argv[2], t = parseFloat(process.argv[3]), out = process.argv[4] || '临时查看/one.png';
  const f = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  await p.goto(f);
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.__shot && window.__shot());
  await p.evaluate((tt) => window.renderAt(tt), t);
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.resolve(__dirname, '..', out) });
  await b.close();
  console.log('shot', ep, t, out);
})();
