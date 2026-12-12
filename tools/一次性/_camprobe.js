/* 临时探针：读 __debug.cam，复算各时刻取景框。用完即删。 */
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const file = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/') + '?ep=ep_auto';
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1080 } });
  await p.goto(file);
  await p.waitForTimeout(800);
  await p.evaluate(() => window.__shot && window.__shot());
  const cam = await p.evaluate(() => window.__debug.cam);
  console.log('CAM 关键帧 ' + cam.length + ' 条：');
  cam.forEach((c, i) => console.log('  [' + i + ']', JSON.stringify(c)));

  const lerp = (tr, t, k) => {
    if (!tr.length) return k === 's' ? 1 : 0;
    if (t <= tr[0].t) return tr[0][k];
    for (let i = 0; i < tr.length - 1; i++) {
      const a = tr[i], bb = tr[i + 1];
      if (t >= a.t && t <= bb.t) {
        const span = a.move === undefined ? 0 : a.move;
        let u;
        if (span > 0) { let seg = bb.t - a.t; if (span > seg) span = seg; u = (t - a.t) / span; if (u > 1) u = 1; }
        else { u = (t >= bb.t) ? 1 : 0; }
        return a[k] + (bb[k] - a[k]) * u;
      }
    }
    return tr[tr.length - 1][k];
  };
  const DW = 1024, DH = 768;
  [10, 30, 40, 43, 44.6, 45, 46, 47, 47.5, 50, 55].forEach(t => {
    const s = lerp(cam, t, 's'), cx = lerp(cam, t, 'cx'), cy = lerp(cam, t, 'cy');
    console.log('t=' + t + 's  s=' + s.toFixed(3) + '  中心(' + Math.round(cx) + ',' + Math.round(cy) +
      ')  取景 x ' + Math.round(Math.max(0, cx - DW / s / 2)) + '..' + Math.round(Math.min(DW, cx + DW / s / 2)) +
      '  y ' + Math.round(Math.max(0, cy - DH / s / 2)) + '..' + Math.round(Math.min(DH, cy + DH / s / 2)));
  });
  await b.close();
})();
