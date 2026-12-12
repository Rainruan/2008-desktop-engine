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
    const d = document.getElementById('np-doc');
    const kids = Array.from(d.children).slice(0, 4).map(e => {
      const b = e.getBoundingClientRect();
      return { cls: e.className, txt: e.textContent.slice(0, 22), x: b.x, y: b.y, w: b.width };
    });
    const cs = getComputedStyle(d);
    return { html: d.innerHTML.slice(0, 160), kids,
             pad: cs.paddingLeft, ws: cs.whiteSpace, dir: cs.direction,
             docRect: d.getBoundingClientRect().x };
  });
  console.log(JSON.stringify(info, null, 1));
  await b.close();
})();
