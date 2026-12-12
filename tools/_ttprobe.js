/* 探针：打印千千两窗的几何与计算样式，定位"高亮行不对/色块露边" */
const { chromium } = require('playwright');
const path = require('path');

const T = parseFloat(process.argv[2] || '57');
const root = path.resolve(__dirname, '..');
const file = 'file:///' + path.join(root, 'index.html').replace(/\\/g, '/') + '?ep=ep01';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  await page.goto(file);
  await page.waitForTimeout(900);
  await page.evaluate(() => window.__shot && window.__shot());
  await page.evaluate(t => window.renderAt(t), T);
  await page.waitForTimeout(120);

  const info = await page.evaluate((T) => {
    const out = {};
    const pick = (sel, keys) => {
      const e = document.querySelector(sel);
      if (!e) return { missing: sel };
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      const o = { rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] };
      keys.forEach(k => { o[k] = cs[k]; });
      return o;
    };
    out.body = pick('#tl-body', ['backgroundColor', 'backgroundImage']);
    out.list = pick('#tl-list', ['overflow', 'backgroundColor']);
    out.row0 = pick('#tl-row-0', ['backgroundColor', 'backgroundImage', 'color']);
    out.row1 = pick('#tl-row-1', ['backgroundColor', 'backgroundImage', 'color']);
    out.row2 = pick('#tl-row-2', ['backgroundColor', 'backgroundImage', 'color']);
    out.row1cls = (document.querySelector('#tl-row-1') || {}).className;
    out.row2cls = (document.querySelector('#tl-row-2') || {}).className;
    out.spec = pick('#tt-spec', ['backgroundImage', 'backgroundColor']);
    out.time = pick('#tt-time', ['fontSize', 'left', 'top', 'width']);
    out.next = pick('#tt-next', ['backgroundImage', 'backgroundColor']);
    out.ttState = window.TTState ? window.TTState(T) : null;
    return out;
  }, T);
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();
