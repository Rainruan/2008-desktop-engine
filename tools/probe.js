/**
 * 单帧探针：把某一时刻的"窗口盒子 / 层级 / 元素位置"直接问浏览器，
 * 不靠肉眼看截图。用法：node tools/probe.js <集名> <t> [选择器]
 * 输出：每个开着的窗口的 rect + z-index；再输出指定选择器的 rect / z。
 */
const { chromium } = require('playwright');
const path = require('path');

const EP = process.argv[2] || 'ep01';
const T = parseFloat(process.argv[3] || '20');
const SEL = process.argv[4] || '';

(async () => {
  const file = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + EP;
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1080 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('requestfailed', r => errs.push('404 ' + r.url().split('/').slice(-2).join('/')));
  await page.goto(file);
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__shot && window.__shot());
  await page.evaluate(t => window.renderAt(t), T);
  await page.waitForTimeout(120);

  const out = await page.evaluate(({ t, sel }) => {
    const r = {};
    const desk = document.querySelector('#desk').getBoundingClientRect();
    const box = el => {
      const b = el.getBoundingClientRect();
      return {
        x: Math.round(b.x - desk.x), y: Math.round(b.y - desk.y),
        w: Math.round(b.width), h: Math.round(b.height),
        z: getComputedStyle(el).zIndex, disp: getComputedStyle(el).display
      };
    };
    r.wins = [];
    document.querySelectorAll('#wins > .window').forEach(el => {
      const b = box(el);
      if (b.disp === 'none') return;
      r.wins.push({ id: el.id, ...b });
    });
    if (sel) {
      r.sel = [...document.querySelectorAll(sel)].slice(0, 12).map(el => ({ cls: el.className, txt: (el.textContent || '').slice(0, 18), ...box(el) }));
    }
    r.msgs = [...document.querySelectorAll('.msg')].map(el => null).length;
    return r;
  }, { t: T, sel: SEL });

  console.log('窗口：');
  out.wins.sort((a, b) => (+a.z || 0) - (+b.z || 0)).forEach(w => console.log('  ', JSON.stringify(w)));
  if (out.sel) {
    console.log('选择器 ' + SEL + '：');
    out.sel.forEach(s => console.log('  ', JSON.stringify(s)));
  }
  if (errs.length) { console.log('报错：'); errs.forEach(e => console.log('  -', e)); }
  await browser.close();
})();
