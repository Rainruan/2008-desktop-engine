/**
 * 关键帧截图：驱动本机 Chrome（channel: 'chrome'）渲染 index.html 的若干时刻。
 * 用法：node shot.js [集名]     默认 ep01
 *
 * 桌面恒为 1024×768 原生栅格（引擎不做任何缩放），所以直接截 #desk 这块区域。
 * 镜头推近在成片里是后期裁切放大，这里截的是"未推近的原始桌面"。
 * 产物：截图输出/<集名>_<标签>.png
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const EP = process.argv[2] || 'ep01';
const OUTDIR = '截图输出';

/* 默认帧表（ep01 用）。某一集在自己的配置里写了 shots，就用它自己的。 */
const DEFAULT_SHOTS = [
  { t: 0.5,  name: 'a_desktop' },
  { t: 6.6,  name: 'b_typing' },
  { t: 10.0, name: 'c_chat' },
  { t: 16.2, name: 'd_search_typing' },   /* 白度首页，搜索框正在打拼音 */
  { t: 19.6, name: 'e_result' },           /* 搜索结果页 */
  { t: 22.6, name: 'f_board' },            /* 贴吧列表 */
  { t: 26.4, name: 'g_post' },             /* 帖子详情（已滚动） */
  { t: 32.5, name: 'h_garble' },           /* 乱码 */
  { t: 41.5, name: 'i_end' }
];

(async () => {
  fs.mkdirSync(OUTDIR, { recursive: true });

  const file = 'file:///' + path.resolve(__dirname, 'index.html').replace(/\\/g, '/') + '?ep=' + EP;
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1080 } });

  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(file);
  await page.waitForTimeout(1000);

  // 出片模式：隐藏播放控件、桌面按原生栅格、不做镜头变换
  await page.evaluate(() => { window.__shot(); });
  await page.waitForTimeout(200);

  const SHOTS = await page.evaluate(e => {
    const c = (window.EPISODES || {})[e];
    return (c && c.shots && c.shots.length) ? c.shots : null;
  }, EP) || DEFAULT_SHOTS;

  // 打字帧要落在"拼音已敲出、候选条还在"的那一刻：取一个真正敲了拼音的击键之后
  const tType = await page.evaluate(() => {
    const ks = window.__keys().filter(k => k.kind === 'key' && k.py && k.py.length >= 2);
    return ks.length ? ks[0].t + 0.04 : 6.6;
  });

  const desk = await page.$('#desk');
  for (const s of SHOTS) {
    const t = s.name === 'b_typing' ? tType : s.t;
    await page.evaluate(x => window.renderAt(x), t);
    await page.waitForTimeout(60);
    const out = path.resolve(__dirname, OUTDIR, `${EP}_${s.name}.png`);
    await desk.screenshot({ path: out });
    console.log('已截图', `${EP}_${s.name}.png`, '(t=' + t.toFixed(2) + ')');
  }

  await browser.close();

  if (errors.length) {
    console.log('\n页面报错:');
    errors.forEach(e => console.log('  -', e));
    process.exit(1);
  }
  console.log('\n完成，无报错');
})();
