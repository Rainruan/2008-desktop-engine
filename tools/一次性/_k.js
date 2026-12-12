const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const ep = process.argv[2] || 'ep_desk';
  const f = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  p.on('pageerror', e => console.log('PAGEERROR:', e.message));
  await p.goto(f);
  await p.waitForTimeout(1500);
  const d = await p.evaluate(() => {
    const c = window.EPISODES[Object.keys(window.EPISODES)[0]];
    return { keys: Object.keys(c), sType: typeof c.script, sLen: c.script ? c.script.length : -1,
             s0: c.script && c.script[0] };
  });
  console.log(JSON.stringify(d, null, 1));
  await b.close();
})();
