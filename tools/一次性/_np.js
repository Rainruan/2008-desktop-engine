const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const f = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=ep_desk';
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  await p.goto(f);
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.renderAt(15.2));
  const d = await p.evaluate(() => {
    const box = document.getElementById('np-doc');
    const s = box.querySelector('.txt-sel');
    const cs = s ? getComputedStyle(s) : null;
    const r = s ? s.getBoundingClientRect() : null;
    return {
      html: box.innerHTML.slice(-260),
      rows: box.children.length,
      selText: s ? s.textContent : null,
      color: cs && cs.color, bg: cs && cs.backgroundColor,
      rect: r && { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      rowH: box.children[0] ? getComputedStyle(box.children[0]).height : null,
      lh: getComputedStyle(box).lineHeight
    };
  });
  console.log(JSON.stringify(d, null, 1));
  await b.close();
})();
