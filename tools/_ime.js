const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const ep = process.argv[2], t0 = parseFloat(process.argv[3]), t1 = parseFloat(process.argv[4]), step = parseFloat(process.argv[5] || '0.2');
  const f = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  await p.goto(f); await p.waitForTimeout(1400);
  await p.evaluate(() => window.__shot && window.__shot());
  for (let t = t0; t <= t1 + 1e-9; t += step) {
    await p.evaluate((tt) => window.renderAt(tt), +t.toFixed(2));
    await p.waitForTimeout(60);
    const r = await p.evaluate(() => {
      const q = document.getElementById('bd-q');
      const ime = document.getElementById('ime');
      const cand = document.getElementById('imecand');
      const visible = ime && getComputedStyle(ime).display !== 'none';
      return {
        q: q ? q.textContent : null,
        ime: visible,
        cand: cand ? cand.textContent.trim().slice(0, 40) : null
      };
    });
    console.log(t.toFixed(2), JSON.stringify(r));
  }
  await b.close();
})();
