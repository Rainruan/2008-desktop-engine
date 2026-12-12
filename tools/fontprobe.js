/**
 * 字体自检：打印页面上几处文字「实际用的是什么字体文件」。
 * 用法：node tools/fontprobe.js [集名]    默认 ep13
 *
 * 光看 CSS 里写 SimSun 不算数——机器上没装 SimSun 时浏览器会静默回退到别的字体，
 * 画面看起来"是个宋体"，但笔画粗细、字宽全不一样。这里用 CDP 直接问渲染引擎。
 */
const { chromium } = require('playwright');
const path = require('path');

const EP = process.argv[2] || 'ep13';

(async () => {
  const file = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') +
               '?ep=' + EP;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1080 } });
  await p.goto(file);
  await p.waitForTimeout(1400);
  await p.evaluate(() => window.__shot());

  const cdp = await p.context().newCDPSession(p);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const doc = await cdp.send('DOM.getDocument', { depth: -1 });

  async function probe(sel, label) {
    const n = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: sel });
    if (!n.nodeId) { console.log(label.padEnd(20), '— 元素没找到'); return; }
    const f = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: n.nodeId });
    const list = (f.fonts || []).map(x => `${x.familyName} (${x.glyphCount} 字)`);
    console.log(label.padEnd(20), list.length ? list.join('、') : '— 无文字节点');
  }

  await probe('#icons .icol span', '桌面图标名');
  await probe('#start', '开始按钮');
  await probe('#clock', '任务栏时钟');
  await probe('#icons', '桌面图标容器');

  /* 同一段字在 SimSun / FandolSong 下的宽度不同：量一下，作为"是不是真宋体"的旁证 */
  const w = await p.evaluate(() => {
    const d = document.createElement('span');
    d.textContent = '中华人民共和国2008年';
    d.style.cssText = 'position:absolute;visibility:hidden;font:12px SimSun,serif';
    document.body.appendChild(d);
    const a = d.getBoundingClientRect().width;
    d.style.font = '12px "FandolSong",serif';
    const c = d.getBoundingClientRect().width;
    d.remove();
    return { simsun: a, fandol: c };
  });
  console.log('宽度对比  SimSun:', w.simsun.toFixed(2), 'px  /  FandolSong:', w.fandol.toFixed(2), 'px');

  await b.close();
})();
