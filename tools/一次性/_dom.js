const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const ep = process.argv[2], t = parseFloat(process.argv[3]);
  const f = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  await p.goto(f);
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.__shot && window.__shot());
  await p.evaluate((tt) => window.renderAt(tt), t);
  await p.waitForTimeout(300);
  const info = await p.evaluate(() => {
    const np = document.getElementById('np');
    if (!np) return 'no #np';
    const body = np.parentElement;
    const win = document.querySelector('.qwin.chrome-np');
    const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
    const cs = getComputedStyle(body);
    return {
      np: r(np), body: r(body), win: r(win),
      bodyTag: body.className, bodyPos: cs.position, bodyH: cs.height,
      offsetParent: np.offsetParent ? np.offsetParent.className : null,
      menu: r(document.getElementById('np-menu')),
      doc: r(document.getElementById('np-doc')),
      docScroll: document.getElementById('np-doc').scrollLeft,
      docSW: document.getElementById('np-doc').scrollWidth
    };
  });
  console.log(JSON.stringify(info, null, 1));
  await b.close();
})();
