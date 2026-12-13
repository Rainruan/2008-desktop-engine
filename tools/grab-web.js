/* 抓 Internet Archive 的整页快照。
   用法：node tools/grab-web.js <输出名> <archive地址> [视口宽] [额外等待毫秒]
   要点（踩过的坑都在这）：
   1. 绝不能用 waitUntil:'networkidle'——archive 有轮询请求，永不静默，必超时。
   2. 必须滚一遍全页再回顶，否则懒加载的图片是空白。
   3. 必须等 document.images 全部 complete，只等固定秒数会截到一半裂图。
   4. 必须注入 CSS 干掉顶部那条 archive 工具栏，否则画面顶上永远压一条黑带。
*/
const { chromium } = require('playwright');

const HIDE = `
  #wm-ipp-base, #wm-ipp, #wm-ipp-print, #donato, #wm-ipp-shadow { display:none !important; }
  html, body { margin-top:0 !important; }
`;

(async () => {
  const [name, url, wArg, waitArg] = process.argv.slice(2);
  if (!name || !url) {
    console.log('用法: node tools/grab-web.js <输出名> <archive地址> [视口宽] [额外等待毫秒]');
    process.exit(1);
  }
  const vw = +(wArg || 1280);
  const extra = +(waitArg || 2500);

  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: vw, height: 900 } });
  let ok = 0, bad = 0;
  p.on('response', r => {
    if (/\.(png|jpe?g|gif|swf)(\?|$)/i.test(r.url())) (r.status() >= 400 ? bad++ : ok++);
  });

  try {
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(5000);
    /* 先滚一遍触发懒加载 */
    const h = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < h; y += 600) {
      await p.evaluate(v => window.scrollTo(0, v), y);
      await p.waitForTimeout(140);
    }
    await p.evaluate(() => window.scrollTo(0, 0));
    /* 等所有图 complete，超时也继续（不能因为几张统计图卡死） */
    try {
      await p.waitForFunction(
        () => [...document.images].filter(i => !i.complete).length === 0,
        { timeout: 45000 }
      );
    } catch (e) { console.log('  (部分图未完成，继续)'); }
    await p.addStyleTag({ content: HIDE });
    await p.waitForTimeout(extra);

    const stat = await p.evaluate(() => {
      const imgs = [...document.images];
      const bd = imgs.filter(i => !i.complete || i.naturalWidth < 3);
      return {
        title: document.title,
        n: imgs.length,
        bad: bd.length,
        w: document.documentElement.scrollWidth,
        h: document.documentElement.scrollHeight
      };
    });
    await p.screenshot({ path: `assets/web/${name}.png`, fullPage: true });
    console.log(`${name}  |  ${stat.title.slice(0, 40)}`);
    console.log(`  页面 ${stat.w}x${stat.h}  图片 ${stat.n} 张，坏 ${stat.bad} 张  （请求成功 ${ok} 失败 ${bad}）`);
  } catch (e) {
    console.log(`${name}  失败: ${e.message.slice(0, 90)}`);
  }
  await b.close();
})();
