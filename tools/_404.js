/* 快速 404 / JS 报错探针：打开 ep01，跳到几个关键时刻，记录所有非 2xx/3xx 响应与页面异常。 */
const path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch();
  const pg = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const bad = [], errs = [];
  pg.on('response', r => {
    const s = r.status();
    if (s >= 400) bad.push(s + ' ' + r.url().split('/').slice(-2).join('/'));
  });
  pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  pg.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 200)));

  await pg.goto('file:///' + path.join(root, 'index.html').replace(/\\/g, '/'));
  await pg.waitForTimeout(1200);
  for (const t of [0, 26, 57, 60, 120, 240, 362, 400]) {
    await pg.evaluate(tt => window.renderAt && window.renderAt(tt), t);
    await pg.waitForTimeout(220);
  }
  console.log('非 2xx 响应', bad.length ? '\n  ' + bad.join('\n  ') : '无');
  console.log('页面报错', errs.length ? '\n  ' + errs.join('\n  ') : '无');
  const geo = await pg.evaluate(() => {
    const o = {};
    const tt = document.getElementById('ttp');
    const tl = document.getElementById('tl');
    const sp = document.getElementById('tt-spec');
    const rt = e => e ? (() => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })() : null;
    o.ttp = rt(tt); o.tl = rt(tl); o.spec = rt(sp);
    o.prog = rt(document.getElementById('tt-prog-fill'));
    o.name = rt(document.getElementById('tt-name'));
    return o;
  });
  console.log('几何', JSON.stringify(geo));
  await browser.close();
})();
