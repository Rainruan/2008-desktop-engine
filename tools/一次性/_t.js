const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const ep = process.argv[2] || 'ep_addr';
  const f = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  const logs = [];
  p.on('pageerror', e => logs.push('ERR ' + e.message));
  p.on('console', m => { if (m.type() === 'error') logs.push('CON ' + m.text()); });
  await p.goto(f);
  await p.waitForTimeout(1200);
  console.log(await p.evaluate(() => ({
    shot: typeof window.__shot, acts: typeof window.__acts,
    ep: !!(window.EPISODES || {})[new URLSearchParams(location.search).get('ep')]
  })));
  console.log(logs.slice(0, 5));
  await b.close();
})();
