/** 读任意时刻 #ql 的 DOM 与几何，核对文字/输入框是否与底图框线对齐。
 * node tools/_qlcheck.js 28.4 */
const { chromium } = require('playwright');
const path = require('path');
const T = parseFloat(process.argv[2] || '28.4');
const root = path.resolve(__dirname, '..');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const pg = await b.newPage({ viewport: { width: 1024, height: 768 } });
  await pg.goto('file:///' + path.join(root, 'index.html').replace(/\\/g, '/') + '?ep=ep01');
  await pg.waitForTimeout(900);
  await pg.evaluate(() => window.__shot && window.__shot());
  await pg.evaluate(t => window.renderAt(t), T);
  await pg.waitForTimeout(100);
  const r = await pg.evaluate(() => {
    const q = document.getElementById('ql');
    const box = e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    const acct = document.getElementById('ql-acct'), pwd = document.getElementById('ql-pwd');
    const cs = getComputedStyle(pwd);
    return {
      ql: box(q),
      bg: getComputedStyle(q).backgroundImage.slice(0, 60),
      acct: { geo: box(acct), html: acct.innerHTML, font: getComputedStyle(acct).font },
      pwd: { geo: box(pwd), html: pwd.innerHTML, font: cs.font, ls: cs.letterSpacing, lh: cs.lineHeight },
      go: box(document.getElementById('ql-go'))
    };
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
