/* 临时诊断：为什么剧本没生效 */
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const ep = process.argv[2] || 'ep_desk';
  const file = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('ERR: ' + m.text()); });
  await p.goto(file);
  await p.waitForTimeout(2000);
  const d = await p.evaluate(() => ({
    eps: (window.EPISODES ? Object.keys(window.EPISODES) : 'no EPISODES'),
    hasActs: typeof window.__acts,
    n: (window.__acts ? window.__acts().length : -1),
    body: document.body.innerText.slice(0, 240)
  }));
  console.log(JSON.stringify(d, null, 1));
  console.log('--- errs ---\n' + (errs.join('\n') || '(none)'));
  await b.close();
})();
