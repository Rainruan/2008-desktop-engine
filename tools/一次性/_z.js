const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
(async () => {
  const src = path.resolve(process.argv[2]).replace(/\\/g, '/');
  const out = process.argv[3];
  const [x, y, w, h] = process.argv.slice(4).map(Number);
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: w * 3, height: h * 3 } });
  const b64 = fs.readFileSync(src).toString('base64');
  await p.setContent(`<body style="margin:0;overflow:hidden;background:#000">
    <img src="data:image/png;base64,${b64}" style="position:absolute;left:${-x*3}px;top:${-y*3}px;width:${1024*3}px;image-rendering:pixelated">
  </body>`);
  await p.waitForTimeout(500);
  await p.screenshot({ path: out });
  await b.close(); console.log('zoom ok', out);
})();
