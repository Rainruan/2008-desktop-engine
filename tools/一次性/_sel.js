const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const ep = process.argv[2], ts = process.argv.slice(3).map(Number);
  const f = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  await p.goto(f); await p.waitForTimeout(1200);
  await p.evaluate(() => window.__shot && window.__shot());
  for (const t of ts) {
    await p.evaluate((tt) => window.renderAt(tt), t);
    await p.waitForTimeout(120);
    const info = await p.evaluate(() => {
      const e = document.getElementById('chat-input');
      if (!e) return 'no input';
      const sp = e.querySelector('.txt-sel');
      const cs = sp ? getComputedStyle(sp) : null;
      return {
        html: e.innerHTML.slice(0, 120),
        text: e.textContent,
        selRect: sp ? (() => { const b = sp.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; })() : null,
        bg: cs ? cs.backgroundColor : null, col: cs ? cs.color : null
      };
    });
    console.log(t, JSON.stringify(info));
  }
  await b.close();
})();
