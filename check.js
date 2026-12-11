/**
 * 环境自检：node check.js
 * 一条条打印 ✓/✗，最后给出该补什么。不改任何文件。
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

let bad = 0;
function ok(msg) { console.log('  ✓ ' + msg); }
function no(msg, fix) { bad++; console.log('  ✗ ' + msg + (fix ? '\n      → ' + fix : '')); }

console.log('\n[1] Node / npm');
const major = parseInt(process.versions.node.split('.')[0], 10);
major >= 18 ? ok('Node ' + process.versions.node) : no('Node 版本太低（' + process.versions.node + '）', '装 Node 18+（项目在 22 上开发）');

console.log('\n[2] 依赖');
let playwright = null;
try { playwright = require('playwright'); ok('playwright 已安装'); }
catch (e) { no('缺 playwright', 'npm install'); }

console.log('\n[3] 浏览器（截图用）');
if (playwright) {
  /* 同步没法 await，用子进程跑一小段真的启动一次 */
  const probe = spawnSync(process.execPath, ['-e', `
    const { chromium } = require('playwright');
    (async () => {
      let b;
      try { b = await chromium.launch({ channel: 'chrome' }); console.log('chrome'); }
      catch (e1) {
        try { b = await chromium.launch(); console.log('bundled'); }
        catch (e2) { console.log('none'); return; }
      }
      await b.close();
    })();
  `], { encoding: 'utf8', cwd: __dirname });
  const r = (probe.stdout || '').trim();
  if (r === 'chrome') ok('系统 Chrome 可用（代码用 channel:\'chrome\'）');
  else if (r === 'bundled') ok('Playwright 自带 chromium 可用（建议把 render.js/shot.js 里的 channel 去掉）');
  else no('没有可用浏览器', '装 Chrome，或 npx playwright install chromium 后删掉代码里的 channel 选项');
}

console.log('\n[4] ffmpeg（出片用）');
const roots = [path.join(__dirname, 'node_modules')]
  .concat((process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean));
const cand = [];
roots.forEach(r => {
  cand.push(path.join(r, '@ffmpeg-installer/win32-x64/ffmpeg.exe'));
  cand.push(path.join(r, 'ffmpeg-static/ffmpeg.exe'));
});
let ff = cand.find(p => fs.existsSync(p));
if (!ff) {
  const r = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (r.status === 0) { ff = 'ffmpeg(PATH)'; }
}
ff ? ok('ffmpeg: ' + ff) : no('找不到 ffmpeg', 'npm install（@ffmpeg-installer 会装）或把 ffmpeg 放进 PATH');

console.log('\n[5] 关键文件');
['index.html', 'engine/desktop.js', 'engine/desktop.css', 'engine/apps.js',
 'engine/episode.js', 'assets/wall.webp', 'assets/avatars/NEWFACE-094.png',
 '素材/声音/QQ/qq_msg.wav', '素材/声音/键盘/key_a.wav'].forEach(f => {
  fs.existsSync(path.join(__dirname, f)) ? ok(f) : no('缺 ' + f, '压缩包不完整，重新解压');
});

console.log('\n[6] 剧集');
const epDir = path.join(__dirname, 'episodes');
fs.readdirSync(epDir).filter(f => /^ep[\w-]*\.js$/.test(f)).sort().forEach(f => {
  try {
    const s = fs.readFileSync(path.join(epDir, f), 'utf8');
    const m = s.match(/^\s{2}dur:\s*([\d.]+)/m);
    ok(f.padEnd(16) + ' dur = ' + (m ? m[1] + 's' : '?') + '，' +
       ((s.match(/act:\s*'/g) || []).length) + ' 个动作');
  } catch (e) { no(f + ' 读不出来', e.message); }
});

console.log(bad === 0
  ? '\n全部通过。下一步：node shot.js 出关键帧，node render.js 出片。\n'
  : '\n有 ' + bad + ' 项没过，按上面提示补齐再跑。\n');
process.exit(bad ? 1 : 0);
