const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const ep = process.argv[2] || 'ep03', t = parseFloat(process.argv[3] || '7.2'), out = process.argv[4] || 'one';
  const file = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1080 } });
  await p.goto(file); await p.waitForTimeout(900);
  await p.evaluate(() => window.__shot());
  await p.evaluate(x => window.renderAt(x), t);
  await p.waitForTimeout(120);
  await (await p.$('#desk')).screenshot({ path: path.resolve(__dirname, '..', '截图输出', out + '.png') });
  console.log('ok', ep, t);
  await b.close();
})();
