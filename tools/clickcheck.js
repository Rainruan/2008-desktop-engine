/**
 * 点击命中检查：每一个点击动作，鼠标那一帧到底落在目标元素身上没有？
 *
 * 为什么要有这个：
 *   引擎点东西是"按 id 直接触发"，所以点击【永远成功】——页面照样跳转、消息照样发出，
 *   截图看着也一切正常。但观众看见的是鼠标：如果鼠标在离链接 200px 的地方点了一下，
 *   链接却跳转了，那就是一眼假的界面。
 *   之前就踩过一次：量页面元素时把几页同时摊开，它们竖着排成一列，
 *   第二页之后的元素位置全偏一个页高——鼠标一直点歪，但没人发现。
 *
 * 用法：node tools/clickcheck.js            检查所有剧集
 *       node tools/clickcheck.js ep01       只查一集
 * 有偏差就打印 id / 点 / 元素矩形 / 偏了多少像素。
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const ONLY = process.argv[2];
const EP_DIR = path.join(__dirname, '..', 'episodes');
const eps = fs.readdirSync(EP_DIR).filter(f => /^ep[\w-]*\.js$/.test(f)).map(f => f.replace(/\.js$/, ''))
  .filter(e => !ONLY || e === ONLY).sort();

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  let bad = 0;

  try {
  for (const ep of eps) {
    const file = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=' + ep;
    const errors = [];
    const onErr = e => errors.push(e.message);
    page.on('pageerror', onErr);
    await page.goto(file);
    await page.waitForFunction(() => window.__debug || document.querySelector('pre'), null, { timeout: 5000 });
    /* ep_winlab 这类是 lab.html 的零件台（挂 EP_LAB，不走 defineEpisode），跳过 */
    if (await page.evaluate(() => typeof window.__shot) !== 'function') {
      console.log(`\n[${ep}] 不是 index.html 的剧集，跳过`);
      if (ep !== 'ep_winlab') {
        console.log('  ! 未能启动剧集 ' + errors.join(' | '));
        bad++;
      }
      page.off('pageerror', onErr);
      continue;
    }
    await page.evaluate(() => window.__shot());

    const res = await page.evaluate(() => {
      const D = window.__debug;
      const out = [];
      const trackErrors = D.mouse.filter((p, i, points) =>
        !Number.isFinite(p.t) || !Number.isFinite(p.x) || !Number.isFinite(p.y) ||
        (i > 0 && p.t < points[i - 1].t)).length;
      for (const e of D.events) {
        if (e.kind !== 'click') continue;
        // 先检查点击前的界面，链接跳转和关窗之后目标可能已经消失。
        window.renderAt(Math.max(0, e.t - 0.0001));
        const n = Array.from(document.querySelectorAll('[id]')).find(node =>
          node.id === e.on && node.getClientRects().length > 0);
        if (!n) { out.push({ id: e.on, t: e.t, err: '元素不存在' }); continue; }
        const pt = window.mouseAt(e.t);
        const r = n.getBoundingClientRect();
        const inside = pt.x >= r.left - 1 && pt.x <= r.right + 1 &&
                       pt.y >= r.top - 1 && pt.y <= r.bottom + 1;
        /* 被别的窗口盖住也算"点错了"——观众看见的是鼠标点在别的窗口上 */
        let cover = null;
        if (inside) {
          const top = document.elementFromPoint(pt.x, pt.y);
          if (top && !n.contains(top) && top !== n && !n.contains(top.parentNode)) {
            cover = top.id || top.className || top.tagName;
          }
        }
        out.push({
          id: e.on, t: +e.t.toFixed(2), inside, cover,
          pt: [Math.round(pt.x), Math.round(pt.y)],
          rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
          dx: Math.round(pt.x - (r.left + r.width / 2)),
          dy: Math.round(pt.y - (r.top + r.height / 2))
        });
      }
      return { clicks: out, trackErrors };
    });

    const fails = res.clicks.filter(r => r.err || !r.inside || r.cover);
    console.log(`\n[${ep}] 点击 ${res.clicks.length} 处，异常 ${fails.length} 处，轨迹异常 ${res.trackErrors} 处`);
    fails.forEach(f => {
      if (f.err) console.log(`  ✗ t=${f.t} ${f.id} ${f.err}`);
      else console.log(`  ✗ t=${f.t} ${f.id} 点(${f.pt}) 元素(${f.rect}) 偏(${f.dx},${f.dy})` +
                       (f.cover ? ` 被 ${f.cover} 盖住` : ''));
    });
    if (errors.length) { console.log('  ! 页面报错: ' + errors.join(' | ')); bad++; }
    bad += fails.length + res.trackErrors;
    page.off('pageerror', onErr);
  }

  } finally {
    await browser.close();
  }
  console.log(bad === 0 ? '\n全部点得准。\n' : `\n共 ${bad} 处要修。\n`);
  process.exitCode = bad > 0 ? 1 : 0;
})().catch(error => { console.error(error); process.exitCode = 1; });
