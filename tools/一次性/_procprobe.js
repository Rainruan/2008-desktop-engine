/* 临时探针：验证过程轨道 procAt() 与 sfxTable 的 loop 事件。用完即删。 */
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const file = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=ep_dl';
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(file);
  await p.waitForTimeout(900);
  await p.evaluate(() => window.__shot && window.__shot());

  const acts = await p.evaluate(() => window.__acts());
  console.log('=== 动作时刻表 ===');
  acts.forEach(a => console.log(
    String(a.i).padStart(2) + '  t=' + a.t.toFixed(2).padStart(6) +
    '  dur=' + String(a.dur === undefined ? '-' : a.dur).padStart(5) + '  ' + a.act));

  console.log('\n=== procAt("dl1", t) ===');
  const pts = [0, 5.5, 5.9, 6.5, 8.4, 10.3, 10.4, 12, 16, 22.3, 22.4, 22.8, 23.2, 25, 30, 1e6];
  for (const t of pts) {
    const s = await p.evaluate(x => window.procAt('dl1', x), t);
    console.log('t=' + String(t).padStart(8) + '  ' + (s
      ? 'p=' + s.p.toFixed(5) + '  sp=' + (s.sp === null ? '-' : s.sp.toFixed(1)).padStart(5) +
        '  st=' + (s.st || '-') + '  seg' + s.seg + '  done=' + s.done
      : '(轨道尚未开始)'));
  }

  console.log('\n=== 纯函数性检查（同一 t 连问两次，必须完全一致）===');
  const a1 = await p.evaluate(() => JSON.stringify(window.procAt('dl1', 15.0)));
  const a2 = await p.evaluate(() => JSON.stringify(window.procAt('dl1', 15.0)));
  console.log('t=15.0 两次结果相同：' + (a1 === a2));

  console.log('\n=== sfxTable 里的环境声 ===');
  const tbl = await p.evaluate(() => window.sfxTable());
  tbl.filter(e => e.loop).forEach(e => console.log(
    '  loop   t=' + e.t + '  → ' + e.loopTo + '  ' + e.file + '  gain=' + e.gain));
  console.log('  一次性音效 ' + tbl.filter(e => !e.loop).length + ' 条，环境声 ' + tbl.filter(e => e.loop).length + ' 条');

  console.log('\n报错 ' + errs.length + ' 条' + (errs.length ? '\n  ' + errs.join('\n  ') : ''));
  await b.close();
})();
