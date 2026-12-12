/**
 * 量窗口尺寸：打印某一集里每个窗口的实际宽高（逻辑像素）。
 * 用法：node tools/winsize.js ep01
 *
 * 摆三个窗（好友列表 + 聊天窗 + 播放器）时不能靠猜——
 * 差 6 个像素就会压住输入框，或者把任务栏盖掉。
 */
const { chromium } = require('playwright');
const path = require('path');

const EP = process.argv[2] || 'ep01';

(async () => {
  const file = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') +
               '?ep=' + EP;
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1080 } });
  await p.goto(file);
  await p.waitForTimeout(1200);
  const out = await p.evaluate(() => {
    const d = window.__debug;
    const r = {};
    for (const k in window.__epWins()) r[k] = window.__epWins()[k];
    return r;
  }).catch(() => null);

  const sizes = await p.evaluate(() => {
    const cfg = window.EPISODES[location.search.split('ep=')[1] || 'ep01'];
    const out = {};
    for (const k in cfg.windows) {
      const el = document.getElementById(k + '-win');
      if (!el) continue;
      /* 窗口平时是 display:none，直接量是 0 —— 临时摊开量完再收回去 */
      const old = el.style.display;
      el.style.display = 'block';
      el.style.left = '0px'; el.style.top = '0px';
      el.style.transform = 'none'; el.style.opacity = '1';
      out[k] = { w: el.offsetWidth, h: el.offsetHeight };
      el.style.display = old || 'none';
    }
    return out;
  });
  console.log(EP, JSON.stringify(sizes, null, 2));
  await b.close();
})();
