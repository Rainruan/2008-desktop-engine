const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const ep = process.argv[2], t = parseFloat(process.argv[3]);
  const f = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  await p.goto(f); await p.waitForTimeout(1400);
  await p.evaluate(() => window.__shot && window.__shot());
  await p.evaluate((tt) => window.renderAt(tt), t);
  await p.waitForTimeout(200);
  const r = await p.evaluate(() => {
    const e = document.getElementById('chat-input');
    const s = e.querySelector('.txt-sel');
    const cs = e && getComputedStyle(e);
    const ss = s && getComputedStyle(s);
    return {
      html: e.innerHTML,
      text: e.textContent,
      len: e.textContent.length,
      boxW: e.clientWidth,
      font: cs && cs.font,
      ls: cs && cs.letterSpacing,
      ws: cs && cs.whiteSpace,
      display: cs && cs.display,
      selFont: ss && ss.font,
      selLS: ss && ss.letterSpacing,
      selW: s ? Math.round(s.getBoundingClientRect().width) : null
    };
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
