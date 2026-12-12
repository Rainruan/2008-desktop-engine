const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const ep = process.argv[2], t = parseFloat(process.argv[3]);
  const f = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  await p.goto(f); await p.waitForTimeout(1200);
  await p.evaluate(() => window.__shot && window.__shot());
  await p.evaluate((tt) => window.renderAt(tt), t);
  await p.waitForTimeout(200);
  const info = await p.evaluate(() => {
    const r = e => { if (!e) return null; const b = e.getBoundingClientRect(); return { y: Math.round(b.y), h: Math.round(b.height) }; };
    return {
      box: r(document.querySelector('.aw-filebox')),
      files: r(document.getElementById('ex-files')),
      body: r(document.querySelector('.qwin.awin .window-body')),
      awbody: r(document.querySelector('.aw-body')),
      st: r(document.querySelector('.aw-st'))
    };
  });
  console.log(JSON.stringify(info));
  await b.close();
})();
