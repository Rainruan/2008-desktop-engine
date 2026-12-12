/* 临时探针：读 __acts 时刻表，算总时长、标关键动作。用完即删。 */
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const ep = process.argv[2] || 'ep_auto';
  const file = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1080 } });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(file);
  await p.waitForTimeout(900);
  await p.evaluate(() => window.__shot && window.__shot());

  const info = await p.evaluate(() => {
    const acts = window.__acts();
    const cfg = window.__epCfg || null;
    return { acts: acts };
  });
  const acts = info.acts;
  console.log('动作 ' + acts.length + ' 条');
  let end = 0;
  acts.forEach(a => {
    const e = a.t + (a.dur === undefined ? 0.4 : a.dur);
    if (e > end) end = e;
    console.log(String(a.i).padStart(2) + '  t=' + a.t.toFixed(2).padStart(6) +
      '  dur=' + String(a.dur === undefined ? '-' : a.dur).padStart(5) +
      '  ' + a.act.padEnd(13) + ' ' + String(a.arg || '').slice(0, 34));
  });
  console.log('\n最后动作结束 t=' + end.toFixed(2) + 's');
  console.log('报错 ' + errs.length + ' 条' + (errs.length ? '\n  ' + errs.slice(0, 6).join('\n  ') : ''));
  await b.close();
})();
