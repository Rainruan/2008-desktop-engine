/**
 * 任意时刻取帧：node tools/frames.js ep_ss 6 14 19
 * 用途：改完引擎后快速核对某个瞬间长什么样，不跑整段渲染。
 * 产物：截图输出/<集名>_t<秒>s.png
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const [ep, ...rest] = process.argv.slice(2);
if (!ep || !rest.length) {
  console.error('用法：node tools/frames.js <集名> <秒> [秒 ...]');
  process.exit(1);
}
const OUTDIR = '截图输出';
const W = 1024, H = 768;

(async () => {
  fs.mkdirSync(OUTDIR, { recursive: true });
  const file = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(file);
  await page.waitForFunction(() => typeof window.renderAt === 'function', { timeout: 15000 });
  /* 必须走 __shot()：它把启动卡(#gate)和播放条(#bar)摘掉，画面才是真桌面。
     忘了这一步，截出来的永远是"点击任意处播放"那张标题卡。 */
  await page.evaluate(() => window.__shot());

  for (const s of rest) {
    const t = parseFloat(s);
    if (!isFinite(t)) continue;
    await page.evaluate(x => window.renderAt(x), t);
    await page.waitForTimeout(120);
    const out = path.join(OUTDIR, `${ep}_t${t}s.png`);
    await page.locator('#desk').screenshot({ path: out });
    console.log('ok', out);
  }
  if (errors.length) console.log('页面报错：\n' + errors.join('\n'));
  await browser.close();
})();
