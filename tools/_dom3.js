const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const ep = process.argv[2], t = parseFloat(process.argv[3]);
  const f = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  await p.goto(f); await p.waitForTimeout(1500);
  await p.evaluate(() => window.__shot && window.__shot());
  await p.evaluate((tt) => window.renderAt(tt), t);
  await p.waitForTimeout(300);
  const info = await p.evaluate(() => {
    const out = { np: document.querySelectorAll('#np').length,
                  npl: document.querySelectorAll('.np-l').length,
                  wins: [] };
    document.querySelectorAll('.qwin').forEach(w => {
      const b = w.getBoundingClientRect();
      if (w.style.display !== 'none')
        out.wins.push({ cls: w.className, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) });
    });
    const all = Array.from(document.querySelectorAll('.np-l')).map(e => Math.round(e.getBoundingClientRect().x));
    out.npLindX = all;
    return out;
  });
  console.log(JSON.stringify(info, null, 1));
  await b.close();
})();
