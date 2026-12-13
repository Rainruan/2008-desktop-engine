/**
 * 出片管线：无头 Chrome 逐帧截图 → ffmpeg 后期裁切放大 + 降质 + 混音 → MP4
 *
 * 用法：
 *   node render.js                          渲染 ep01 整集
 *   node render.js --ep ep02                渲染另一集（＝另一台机器／另一个角色）
 *   node render.js --from 10 --to 20        只渲染某一段（改一句台词只重渲这一段）
 *   node render.js --preview                快速预览（降低后期质量，仍为 30fps）
 *   node render.js --no-keep                渲完把这一段截的帧删掉（验片用，别攒 7G）
 *   node render.js --remix                  复用已有成片换音轨，或用缓存帧重新编码
 *   node render.js --film 分镜/f01.js        按分镜表逐段渲染再拼成一条成片
 *
 * 管线顺序（顺序不能换）：
 *   1. 桌面按 1024×768 原生栅格截图——引擎不做任何缩放
 *   2. ffmpeg 先把整幅放大 SS 倍，再按 camAt(t) 裁出 (1024/s × 768/s) 的小块，缩到 1440×1080
 *      → 推近必然变糊，这正是原片的质感（实测原片全景比特写锐 9–25 倍）
 *      放大再裁是为了让裁切坐标有亚像素精度，否则推近时每帧取整会造成卡顿
 *   3. 降质层挂在放大【之后】——噪点/扫描线不随镜头放大，否则一眼假
 *
 * 帧序列缓存在 帧缓存/<集名>/<内容版本>/，按帧号命名。
 *
 * 多角色怎么来：一个角色 = 一集（自己的壁纸/图标/头像/时钟）。
 * 两集分别渲成两段，再拼成一条——引擎不需要在时间轴上换桌面。
 */
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const FPS = 30;
const DW = 1024, DH = 768;      /* 桌面逻辑栅格 */
const OW = 1440, OH = 1080;     /* 成片尺寸 */

/* 超采样倍数：crop 只能吃整数像素，直接在 1024 栅格上裁，推近时每帧
   x/y/w/h 各自取整，画面会 1px 1px 地"跳"，w/h 独立取整还会让长宽比每帧
   抖 0.3%——这就是"放大过渡不顺畅"的根。做法是先把整幅放大 SS 倍，
   在 4 倍坐标系里裁（误差 0.25 原生像素），再缩到成片尺寸。 */
const SS = 4;

/* ---------- 参数 ---------- */
const argv = process.argv.slice(2);
function arg(name, def) {
  const i = argv.indexOf('--' + name);
  return i >= 0 ? argv[i + 1] : def;
}
const EP = arg('ep', 'ep01');
const PREVIEW = argv.includes('--preview');
/* --remix：帧不动，只重做混音和编码。
   改一句环境声、加一个音效，不该等 17 分钟重新逐帧截图。 */
const REMIX = argv.includes('--remix');
/* --no-keep：渲完把这一段截下来的帧删掉。
   一集 428 秒 = 12860 张 png ≈ 7GB，出个样片就攒一份，攒几次就几十 G。
   平时验片用 --no-keep，定稿要留帧再跑一次（或干脆用 --remix 从成片换音轨）。
   已有对应成片时，--remix 可直接复用视频流，不需要 PNG 帧。 */
const KEEP = !argv.includes('--no-keep');
const FILM = arg('film', null);
const OUT_DIR = path.resolve(__dirname, '成片');
/* 帧缓存默认跟项目走；C 盘紧张时可指到别的盘：
   EP_CACHE_ROOT=/d/聊天叙事帧缓存 node render.js ... */
const CACHE_ROOT = process.env.EP_CACHE_ROOT
  ? path.resolve(process.env.EP_CACHE_ROOT) : path.resolve(__dirname, '帧缓存');

const pageURL = ep => 'file:///' + path.resolve(__dirname, 'index.html').replace(/\\/g, '/') + '?ep=' + ep;

/* 内容变动后使用另一份缓存，保留旧目录供已有任务继续使用。 */
function frameSignature() {
  const hash = crypto.createHash('sha256');
  hash.update(JSON.stringify({ FPS, DW, DH }));
  function add(relative) {
    const file = path.join(__dirname, relative);
    if (fs.statSync(file).isDirectory()) {
      fs.readdirSync(file).sort().forEach(name => add(path.join(relative, name)));
      return;
    }
    const bytes = fs.readFileSync(file);
    hash.update(relative.replace(/\\/g, '/') + '\0' + bytes.length + '\0');
    hash.update(bytes);
  }
  ['index.html', 'engine', 'episodes', 'assets', 'render.js', 'package-lock.json'].forEach(add);
  return hash.digest('hex').slice(0, 20);
}
const FRAME_SIGNATURE = frameSignature();

/* ---------- ffmpeg ---------- */
function findFfmpeg() {
  const p = path.resolve(__dirname, 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe');
  if (fs.existsSync(p)) return p;
  const r = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (r.status === 0) return 'ffmpeg';
  throw new Error('找不到 ffmpeg，请先 npm install');
}
const FFMPEG = findFfmpeg();
function run(args, label) {
  const r = spawnSync(FFMPEG, args, { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) {
    console.error(label + ' 失败：\n' + (r.stderr || '').split('\n').slice(-25).join('\n'));
    process.exit(1);
  }
  return r;
}

/* ---------- 读一集的时长 ---------- */
async function readDur(ep) {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  await p.goto(pageURL(ep));
  await p.waitForTimeout(800);
  const d = await p.evaluate(e => {
    const c = (window.EPISODES || {})[e];
    return c ? c.dur : null;
  }, ep);
  await b.close();
  if (!d) throw new Error('没有这一集或读不到 dur：' + ep);
  return d;
}

/* ---------- 第 1 步：逐帧截图 ---------- */
async function capture(ep, t0, t1, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  /* 视窗就开成桌面本身的尺寸。
     以前这里开的是成片尺寸 1440×1080，然后 page.screenshot() 截【整个视窗】——
     桌面只占左上角 1024×768，右侧和下边全是被撑开的黑底。
     后面 scale=4096:3072 再把这个"1024 桌面 + 黑边"整块放大，
     于是成片右边和下边一直挂着黑边（推近时黑边跟着放大，非常明显）。
     视窗 = 桌面尺寸，截图就是桌面本身，裁切算术才对得上。 */
  const page = await browser.newPage({ viewport: { width: DW, height: DH } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));

  await page.goto(pageURL(ep));
  await page.waitForTimeout(1000);
  await page.evaluate(() => window.__shot());

  const f0 = Math.round(t0 * FPS), f1 = Math.round(t1 * FPS);
  const total = f1 - f0 + 1;
  const fpath = f => path.join(dir, `f${String(f).padStart(6, '0')}.png`);

  /* 断点续渲：从 f0 往后找【连续】已存在的帧，从第一个缺口接着截。
     连不连续必须查——ffmpeg 从 -start_number f0 起连续读帧，
     中间缺一张，后面全部错位，比从头渲还糟。
     能这么干的前提是 renderAt(t) 真的是 t 的纯函数（手册 4.0 那条铁律），
     跳过的帧不影响后面的帧，所以不必重跑前面的。 */
  let start = f0;
  while (start <= f1 && fs.existsSync(fpath(start))) start++;
  const done = start - f0;
  if (done > 0) {
    console.log(done >= total
      ? `  帧已齐（${total} 张），跳过截图`
      : `  续渲：已有 ${done}/${total} 帧，从第 ${done + 1} 帧接着截`);
  }
  const tStart = Date.now();

  /* 截图走 CDP 直连，并开 optimizeForSpeed。
     page.screenshot() 用的是默认 PNG 压缩级别——一张 1024×768 要几百毫秒，
     而这帧只是喂给 ffmpeg 的中间产物，压缩率高一点意义都没有。
     optimizeForSpeed 让 zlib 走最快档：文件大些（约 800KB vs 300KB），但快好几倍。
     这类"全屏 20 个图标 + 壁纸"的复杂帧，实测从 770ms 掉到 200ms 上下。 */
  const cdp = await page.context().newCDPSession(page);
  const shot = async (file) => {
    /* 等两帧合成再截：renderAt 改完 DOM 到画到屏幕上之间有一小段，
       直接截会拿到上一帧（打字、闪烁这类逐帧变化的场面会看出来） */
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const r = await cdp.send('Page.captureScreenshot', {
      format: 'png', optimizeForSpeed: true, captureBeyondViewport: false
    });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  };

  for (let f = start; f <= f1; f++) {
    const t = f / FPS;
    await page.evaluate(x => window.renderAt(x), t);
    await shot(fpath(f));
    const n = f - start + 1, left = f1 - f + 1;
    if (n % 60 === 0 || n === 1) {
      const per = (Date.now() - tStart) / 1000 / n;
      console.log(`  截图 ${f - f0 + 1}/${total}  ${(per * 1000).toFixed(0)}ms/帧  剩余约 ${Math.round(per * left)}s`);
    }
  }
  /* 镜头关键帧（含 move / ease）交给 ffmpeg 去逐帧求值，比传每帧的框更省、也不丢缓动 */
  const camKeys = await page.evaluate(() => window.__debug.cam.map(c => ({
    t: c.t, s: c.s, cx: c.cx, cy: c.cy, move: c.move, ease: c.ease
  })));
  await browser.close();
  if (errs.length) { console.error('页面报错：', errs.slice(0, 5)); process.exit(1); }
  return { camKeys };
}

/* 只要镜头关键帧，不截图（--remix 用）。开一次页面取完就关。 */
async function camOnly(ep) {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: DW, height: DH } });
  await page.goto(pageURL(ep));
  await page.waitForTimeout(900);
  const camKeys = await page.evaluate(() => window.__debug.cam.map(c => ({
    t: c.t, s: c.s, cx: c.cx, cy: c.cy, move: c.move, ease: c.ease
  })));
  await browser.close();
  return { camKeys };
}

/* ---------- 第 2 步：镜头 → ffmpeg 逐帧变焦表达式 ----------
 * 一路踩过的三个坑，都写在这里，别再走一遍：
 *
 * (1) sendcmd 逐帧下发 crop 的 w/h —— ❌
 *     w/h 一变，后面的 scale 沿用旧尺寸的 sws 上下文，把缩小后的画面写在
 *     大缓冲的左上角，成片右边和下边是一片黑。
 * (2) crop 自带的逐帧表达式 —— ❌（看似可行，实测必坏）
 *     ffmpeg 的 crop 只在 filter 初始化时求值一次 out_w/out_h（那会儿 t 还是
 *     NAN），所以整段永远停在"全景"；x/y 才支持逐帧求值。
 *     症状特别有迷惑性：单帧静态表达式裁得干干净净，成片却是全景。
 * (3) zoompan —— ✅
 *     zoompan 的 z / x / y 是每帧求值的，且出画面尺寸恒定（s=...），
 *     链路里没有任何尺寸变化，就不会触发重初始化。
 *     z 就是镜头倍数 s；x/y 是"取景框左上角在放大后坐标系里的位置"，
 *     区域宽 = 输入宽 / zoom，所以 x = cx*SS - (CW/zoom)/2（再夹取边界）。
 *     注意 x/y 里能用的当前变焦变量叫 `zoom`，不是 `z`（`z` 只是选项名）。
 *
 * 时间坐标：输入帧的 t 从 0 起算，而镜头关键帧用整集绝对时间，
 * 所以用 zoompan 的输出帧号 on 换算：绝对时间 = on/FPS + t0。
 *
 * 表达式按镜头关键帧分段生成，段内用和引擎 camAt() 完全相同的缓动曲线，
 * 所以 ffmpeg 算出的框和预览里看到的框是同一个框。
 * 放大用 bicubic（不是 lanczos）——保留一点插值糊感，接近原片的"裁切放大"。
 */
function easeExpr(u, kind) {
  if (kind === 'linear') return u;
  if (kind === 'in') return `pow(${u},3)`;
  if (kind === 'out') return `1-pow(1-(${u}),3)`;
  if (kind === 'io') return `if(lt(${u},0.5),4*pow(${u},3),1-pow(-2*(${u})+2,3)/2)`;
  return `(${u})*(${u})*(3-2*(${u}))`;      /* smoothstep，与引擎默认一致 */
}
/* 一条轨（s / cx / cy）→ 一段 `t` 的分段表达式。
   T 是"时间坐标怎么写"：只渲某一段时，输入帧的 t 是从 0 开始的，
   而镜头关键帧用的是整集的绝对时间，所以这里得把它换掉。 */
function trackExpr(track, key, T) {
  const n = track.length;
  if (!n) return key === 's' ? '1' : '0';
  if (n === 1) return String(track[0][key]);
  /* 【2026-12-13 改成"平铺求和"，原来是嵌套 if】
     旧写法把每个关键帧套一层 if(lt(T,..),值,if(...))，镜头表一多就套了 80 多层，
     ffmpeg 的表达式解析直接报 "Missing ')' or too many args"——它撑不住深嵌套。
     数学上等价：分段函数可以写成
         v(T) = v0 + Σ (v[i+1] − v[i]) · E_i(T)
     其中 E_i 是第 i 段的进度（缓动段 = ease(clip(…))，硬切段 = T≥b.t 的阶跃）。
     因为这些段的跨度互不重叠，任何时刻最多只有一项在 0 和 1 之间，其余不是 0 就是 1，
     求和结果与 lerpTrack() 逐帧取值的嵌套写法完全一致，但表达式是**平的**（深度 ~5）。 */
  const terms = [];
  terms.push(String(+(track[0][key]).toFixed(4)));
  for (let i = 0; i < n - 1; i++) {
    const a = track[i], b = track[i + 1];
    const dur = b.t - a.t;
    let span = (a.move === undefined) ? 0 : a.move;
    if (span > dur) span = dur;
    const d = +(b[key] - a[key]).toFixed(4);
    if (!d) continue;                       /* 这一段这条轨没变，直接省一项 */
    if (span > 0) {
      const u = `clip((${T}-${+a.t.toFixed(6)})/${+span.toFixed(6)},0,1)`;
      terms.push(`(${d})*(${easeExpr(u, a.ease)})`);
    } else {
      terms.push(`(${d})*if(gte(${T},${+b.t.toFixed(6)}),1,0)`);
    }
  }
  return terms.length > 1 ? '(' + terms.join('+') + ')' : terms[0];
}
function buildZoomFilter(camKeys, t0, q, ss) {
  /* 全程全景（没写镜头，或者每一帧都是 s=1）就根本不变焦：
     跳过 zoompan，少一次重采样，画面更干净，也省时间。
     —— 镜头是剧本说了算：没让放大就不放大。 */
  if (!camKeys.length || camKeys.every(k => k.s === undefined || +k.s === 1)) return null;
  /* zoompan 只认输出帧号 on，不认输入的 t，所以绝对时间要自己换算 */
  const T = t0 ? `(on/${FPS}+${+t0.toFixed(6)})` : `on/${FPS}`;
  const S = trackExpr(camKeys, 's', T);
  const CX = trackExpr(camKeys, 'cx', T);
  const CY = trackExpr(camKeys, 'cy', T);
  const CW = DW * ss, CH = DH * ss;
  /* 与 engine 的 camAt() 同一套算术：取景框宽 = 全幅/s，中心落在 (cx, cy)，
     但这里是放大后的坐标系（1 逻辑像素 = SS 像素），所以中心要乘 SS。 */
  const RW = `${CW}/zoom`, RH = `${CH}/zoom`;
  const X = `min(max((${CX})*${ss}-(${RW})/2,0),${CW}-(${RW}))`;
  const Y = `min(max((${CY})*${ss}-(${RH})/2,0),${CH}-(${RH}))`;
  /* 出画面先给 q 倍（正片 2880×2160），最后再一次性 bicubic 缩到成片尺寸：
     zoompan 内部是双线性，直接让它缩到 1440 会把 4096 宽的细节缩出摩尔纹。
     预览走 q=1，一帧快两倍多，够看运镜就行。 */
  return `zoompan=z='${S}':x='${X}':y='${Y}':d=1:s=${OW * q}x${OH * q}:fps=${FPS}`;
}

/* ---------- 第 3 步：降质滤镜（挂在放大之后） ----------
 * 顺序：先结构（分辨率/帧率）→ 再信号损伤 → 最后叠加杂物
 * 噪点用 noise 滤镜（时间上随机、空间上均匀），不随镜头缩放。
 */
function degradeFilter(heavy) {
  const n = heavy ? 8 : 6;
  return [
    /* 【去掉】rgbashift（红蓝各偏 1 像素）。
       它在白箭头、黑描边这种高对比的东西上会拉出一圈红蓝双边——用户看到的"鼠标拖影"就是它，
       文字边缘也跟着发彩。年代感靠下面的噪点/隔行/暗角已经够了，不差这一层。 */
    /* 【2026-12-13 调色返工】用户原话："整个界面有点发黄、发暗、发昏"。
       旧参数五层全在压画面：扫描线 0.93（每两行压 7%，整体 −3.5%）+ noise 14（±5.5%
       亮度噪，黑电平抬起来就发昏）+ gblur 0.55（12px 宋体糊成一团）+ 饱和度 1.12
       （绿草推成橄榄、白字推成米黄）+ vignette PI/5.5（四角重压）。
       新参数只留"这台机器用了三年"的量：扫描线 0.975、噪点 8、糊 0.3、饱和度回 1.0、
       亮度抬 0.03 补回被压掉的电平、暗角从 PI/5.5 放到 PI/7。 */
    'geq=lum=\'lum(X,Y)*if(mod(Y,2),0.975,1)\':cb=\'cb(X,Y)\':cr=\'cr(X,Y)\'',
    `noise=alls=${n}:allf=t+u`,
    'gblur=sigma=0.3',
    'eq=contrast=1.03:saturation=1.0:brightness=0.03',
    'vignette=PI/7'
  ].join(',');
}

/* ---------- 第 4 步：混音 ----------
 * 用引擎的 sfxTable()（与画面同源）把真实 XP 音效混成一条音轨。
 * 注意时间基准：只渲 [t0, t1] 时，音轨从 0 开始，所以事件时间要减去 t0。
 */
function buildAudio(ep, t0, t1, wavPath) {
  const { execFileSync } = require('child_process');
  const url = pageURL(ep);
  const table = JSON.parse(execFileSync(process.execPath, ['-e', `
    const { chromium } = require('playwright');
    (async () => {
      const b = await chromium.launch({ channel: 'chrome' });
      const p = await b.newPage();
      await p.goto(${JSON.stringify(url)});
      await p.waitForTimeout(900);
      console.log(JSON.stringify(await p.evaluate(() => window.sfxTable())));
      await b.close();
    })();
  `], { encoding: 'utf8', maxBuffer: 1 << 24, cwd: __dirname }).trim());

  const sr = 44100;
  const dur = t1 - t0;
  const total = Math.ceil(dur * sr);
  const buf = Buffer.alloc(total * 2);   /* 16bit 单声道 */

  function readWav(file) {
    const b = fs.readFileSync(file);
    let p = 12, fmt = null, data = null;
    while (p + 8 <= b.length) {
      const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4);
      if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
      if (id === 'data') { data = b.slice(p + 8, p + 8 + sz); break; }
      p += 8 + sz + (sz % 2);
    }
    if (!fmt || !data || fmt.bits !== 16) return null;
    const n = Math.floor(data.length / 2 / fmt.ch);
    const out = new Float32Array(n);
    let peak = 0;
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let c = 0; c < fmt.ch; c++) s += data.readInt16LE((i * fmt.ch + c) * 2);
      out[i] = s / fmt.ch / 32768;
      if (Math.abs(out[i]) > peak) peak = Math.abs(out[i]);
    }
    return { samples: out, rate: fmt.rate, peak: peak };
  }

  const cache = {};
  /* 【2026-12-13】短音效的"前置静音"必须裁掉。
     实测 素材/声音/键盘/mouse_l.wav 起振在第 43.9ms——素材是真实微动采样，
     但前面带了 44ms 空场。一条 30fps 的片子，一帧 33ms，等于每次点击都晚 1.3 帧
     才响，738 次要全部偏。用户说"不是那种真实鼠标点击的声音"，迟滞是主因之一。
     统一裁：找第一个过 -34dB 的采样，往前留 2ms 给起振本身。 */
  function trimLead(w) {
    const n = Math.min(w.samples.length, Math.round(w.rate * 0.08));
    let i = 0;
    while (i < n && Math.abs(w.samples[i]) < 0.02) i++;
    if (i <= 0 || i >= n) return w;
    const cut = Math.max(0, i - Math.round(w.rate * 0.002));
    if (cut < w.rate * 0.002) return w;
    return { samples: w.samples.subarray(cut), rate: w.rate };
  }
  let placed = 0, looped = 0;
  table.forEach(e => {
    /* 一次性音效：只贴在 [t0, t1) 里；循环环境声例外——它要覆盖整个渲染区间，
       哪怕这次只渲中间 8 秒，风扇也得从头响到尾。 */
    if (!e.loop && (e.t < t0 || e.t >= t1)) return;
    const f = path.resolve(__dirname, '素材/声音', e.file);
    if (!fs.existsSync(f)) return;
    if (!cache[f]) cache[f] = readWav(f);
    const w0 = cache[f];
    if (!w0) return;
    /* 一次性音效裁掉前置静音；环境循环声不能裁（会改变拼接周期） */
    const w = e.loop ? w0 : (w0._trim || (w0._trim = trimLead(w0)));
    const ratio = w.rate / sr;
    const len = Math.floor(w.samples.length / ratio);
    if (len <= 0) return;

    const putAt = (start, limit) => {
      /* limit：这一次最多贴到第几个采样。环境声要精确停在 loopTo——
         否则"贴一格 20 秒"会把声音铺过终点，片尾该静的地方静不下来。 */
      const end = limit === undefined ? total : Math.min(total, limit);
      for (let i = 0; i < len && start + i < end; i++) {
        if (start + i < 0) continue;
        /* 【2026-12-13 音效电平返工】"有的都听不出来有声音"。
           根因不是 gain 写小了，是素材本身电平差 23dB：
             键盘/点击/QQ 峰值 -0.7dB，XP Ding -11.7、Balloon -18.2、Ringin -22.8、
             最小化/还原 -24.4。旧代码一律乘 0.55，于是系统音落到 -25dB 以下，
             压在 -32dB 的风扇底噪里，等于没响。
           改法：一次性音效先按自己的峰值归一到 target（0.89 ≈ -1dB），
           再乘剧本 gain × 统一 master；环境声不归一——它是底噪，有自己的 level。
           归一化上限 16 倍，避免把纯噪声素材的嘶声一起抬起来。 */
        const norm = e.loop ? 1 : Math.min(16, 0.89 / (w.peak || 1));
        const v = w.samples[Math.floor(i * ratio)] * norm * e.gain * (e.loop ? 1 : 0.55);
        const cur = buf.readInt16LE((start + i) * 2);
        const sum = Math.max(-32768, Math.min(32767, cur + Math.round(v * 32767)));
        buf.writeInt16LE(sum, (start + i) * 2);
      }
    };

    if (e.loop) {
      /* 环境底层声：按采样长度一格一格铺到 loopTo。
         风扇是噪声，拼接处听不出接缝；真要做有音调的东西得交叉淡化。 */
      const from = Math.max(e.t, t0);
      const to = Math.min(e.loopTo === undefined ? t1 : e.loopTo, t1);
      if (from >= to) return;
      const stop = Math.round((to - t0) * sr);
      let at = Math.round((from - t0) * sr);
      while (at < stop && at < total) {
        putAt(at, stop);
        at += len;
      }
      looped++;
    } else {
      putAt(Math.round((e.t - t0) * sr));
      placed++;
    }
  });

  const hdr = Buffer.alloc(44);
  hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + buf.length, 4); hdr.write('WAVE', 8);
  hdr.write('fmt ', 12); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20);
  hdr.writeUInt16LE(1, 22); hdr.writeUInt32LE(sr, 24); hdr.writeUInt32LE(sr * 2, 28);
  hdr.writeUInt16LE(2, 32); hdr.writeUInt16LE(16, 34);
  hdr.write('data', 36); hdr.writeUInt32LE(buf.length, 40);
  fs.writeFileSync(wavPath, Buffer.concat([hdr, buf]));
  console.log(`  混音：${placed} 个音效${looped ? ' + ' + looped + ' 条环境声' : ''} → ${path.basename(wavPath)}`);
}

/* ---------- 渲完清帧（--no-keep） ----------
 * 一集 428 秒是 12860 张 png，7GB 左右。验片的时候一天渲十几次样片，
 * 帧缓存能攒到二十几个 G，而这些都是"下一次重截就有"的东西。
 * 只删这一段自己的帧（f0…f1），别的段留着不动——它们是别的范围的缓存。
 */
function pruneFrames(dir, t0, t1) {
  if (!fs.existsSync(dir)) return;
  const a = Math.round(t0 * FPS), b = Math.round(t1 * FPS);
  let n = 0, bytes = 0;
  for (let i = a; i <= b; i++) {
    const f = path.join(dir, 'f' + String(i).padStart(6, '0') + '.png');
    if (!fs.existsSync(f)) continue;
    bytes += fs.statSync(f).size;
    fs.unlinkSync(f); n++;
  }
  const wav = path.join(dir, 'audio.wav');
  if (fs.existsSync(wav)) { bytes += fs.statSync(wav).size; fs.unlinkSync(wav); }
  const mb = (bytes / 1048576).toFixed(0);
  console.log(`  已清帧：${n} 张 + audio.wav（--no-keep，省 ${mb} MB）`);
}

/* ---------- 渲染一段 ---------- */
async function renderSegment(ep, t0, t1, opt) {
  opt = opt || {};
  const segmentStart = Date.now();
  const preview = opt.preview === undefined ? PREVIEW : opt.preview;
  const dir = path.join(opt.cacheDir || path.join(CACHE_ROOT, ep), FRAME_SIGNATURE);
  const outName = opt.outName || `${ep}_${t0}-${t1}${preview ? '_preview' : ''}.mp4`;
  const outFile = path.join(OUT_DIR, outName);
  /* 先写临时文件，编完了再改名。
     以前直接写 outFile，中途 Ctrl-C 或 kill 掉 ffmpeg，
     已经存在的成片会被 -y 先清空、再变成 48 字节的空壳。 */
  const partFile = outFile.replace(/\.mp4$/, '.part.mp4');

  console.log(`\n渲染 ${ep}：${t0}s → ${t1}s（${FPS}fps，${Math.round((t1 - t0) * FPS)} 帧）`);
  console.log(`  ffmpeg: ${FFMPEG}`);
  console.log(`  帧缓存版本: ${FRAME_SIGNATURE}`);

  const fastRemix = REMIX && fs.existsSync(outFile) && fs.statSync(outFile).size > 0;
  console.log('[1/3] 逐帧截图（1024×768 原生栅格）');
  if (REMIX && !fastRemix) {
    for (let frame = Math.round(t0 * FPS); frame <= Math.round(t1 * FPS); frame++) {
      const file = path.join(dir, 'f' + String(frame).padStart(6, '0') + '.png');
      if (!fs.existsSync(file)) throw new Error(`--remix 缺少对应成片及缓存帧：${file}`);
    }
    console.log('  跳过截图（--remix，所需帧已齐）');
  } else if (fastRemix) {
    console.log('  跳过截图（--remix，复用对应成片的视频流）');
  }
  /* --remix 时先不取镜头表：走快路的话根本用不上，为它多开一次浏览器不值。
     真要完整重编了，再在下面补。 */
  const cap = REMIX ? null : await capture(ep, t0, t1, dir);
  const capturedAt = Date.now();

  console.log('[2/3] 混音（真实 XP 音效）');
  fs.mkdirSync(dir, { recursive: true });
  const wav = path.join(dir, 'audio.wav');
  buildAudio(ep, t0, t1, wav);
  const mixedAt = Date.now();

  /* ---- --remix 的快路：画面已经是想要的那一版，就别再编一遍 ----
   * 以前 --remix 只是"跳过截图"，视频流仍然从 6330 张 PNG 重新走一遍
   * 4 倍超采样 × medium preset —— 改一个环境声要等 30 分钟，荒唐。
   * 同一输出文件存在时，直接封装新音轨。预览与正片使用各自的输出文件名。
   * --remix 明确复用已有画面；修改画面后应正常渲染。
   */
  if (fastRemix) {
    console.log('[3/3] 换音轨（视频流 -c:v copy，不重编码画面）');
    run([
      '-y', '-hide_banner', '-loglevel', 'warning',
      '-i', outFile, '-i', wav,
      '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'copy',
      '-c:a', 'aac', '-b:a', '96k', '-ar', '44100',
      '-shortest', '-movflags', '+faststart',
      partFile
    ], 'ffmpeg 换音轨');
    fs.renameSync(partFile, outFile);
    const mb2 = (fs.statSync(outFile).size / 1048576).toFixed(2);
    console.log(`  段完成：${path.basename(outFile)}（${mb2} MB，画面原样，只换了声音）`);
    console.log(`  耗时：混音 ${((mixedAt - capturedAt) / 1000).toFixed(1)}s，` +
      `封装 ${((Date.now() - mixedAt) / 1000).toFixed(1)}s，` +
      `合计 ${((Date.now() - segmentStart) / 1000).toFixed(1)}s`);
    if (!KEEP) pruneFrames(dir, t0, t1);
    return outFile;
  }

  console.log('[3/3] 后期：镜头裁切放大 + 降质 + 编码');
  const cam = cap || await camOnly(ep);
  const f0 = Math.round(t0 * FPS);
  /* 超采样倍数只跟「有没有推近」有关，以前是一刀切给 4 倍。
     全程全景时（ep01 就是这样：cam 只有 2 个关键帧，s=1，cx/cy 不动），
     1024×768 → 1440×1080 只是一次 1.406 倍放大——而原片那 1440×1080
     本来就是 1024×768 的桌面放大 1.40625 倍得来的，走一次 bicubic 就是同一条路。
     先放大到 4096×3072 再缩回来，等于放大 4 倍又缩 2.84 倍，中间那两趟全是白做。
     实测同一批帧：SS=4 是 116ms/帧，SS=1 是 38ms/帧。
     真有推近（s>1）时取景框要按放大后的坐标系算，那时才必须 SS。 */
  const needSS = cam.camKeys.some(k => k.s !== undefined && +k.s !== 1);
  const ss = needSS ? (preview ? 2 : SS) : 1;

  /* zoompan 出画档位：1 = 直接出 1440×1080，2 = 先出 2880×2160 再缩。
     以前正片用 2，理由是「zoompan 内部双线性，直接缩到 1440 会出摩尔纹」。
     实测 q=2 是 198ms/帧、q=1 是 47ms/帧，并排比到像素级也看不出摩尔纹：
     取景框 →2880 是放大 1.4 倍，2880→1440 再缩 0.5 倍，净倍率仍是缩小，
     多这一趟只是把画面先糊一遍再缩一遍。要锐度应该加 SS，不是加这一跳。 */
  const q = 1;
  const zoom = buildZoomFilter(cam.camKeys, t0, q, ss);   /* 全景时返回 null */
  const vf = [
    ss > 1 ? `scale=${DW * ss}:${DH * ss}:flags=bicubic` : null,
    zoom,
    (zoom && q === 1) ? null : `scale=${OW}:${OH}:flags=bicubic`,   /* q=1 时已是成片尺寸，不必再缩 */
    degradeFilter(!preview)
  ].filter(Boolean).join(',');

  /* 调裁切表达式时用：DEBUG_VF=1 node render.js ... 会把整条 -vf 落到 _vf.txt */
  if (process.env.DEBUG_VF) fs.writeFileSync('_vf.txt', vf);

  run([
    '-y', '-hide_banner', '-loglevel', 'warning',
    '-framerate', String(FPS), '-start_number', String(f0),
    '-i', path.join(dir, 'f%06d.png'),
    '-i', wav,
    '-vf', vf,
    /* 【2026-12-13 码率返工】用户反馈"网页上的字看不清、糊成一片"。
       实测原因不在缩放：1440 里 12px 宋体是 17px，笔画宽度 1~2 像素，
       再叠上 noise 8 的颗粒（每帧每像素都在变），x264 把预算全花在颗粒上，
       文字只剩横向拖影。同一批帧只换编码参数对比（176–184s，滚动+文字最费的段）：
         crf21 / 1400k  → 文字糊成一片（整片 26MB，409kb/s）
         crf20 / 3500k  → 静态段好了，滚动段还是拖影（整片 88MB，1.6Mb/s）
         crf20 / 6000k  → 干净（该段 4.4Mb/s）
       关键是 maxrate 卡住的时候正好是"整页在滚"的那几秒：一屏小字全在动，
       颗粒也必须重编，2 秒的 bufsize 借不到钱，只能把细节丢掉。
       所以 maxrate 放到 6000k、bufsize 放到 4 倍，让它该花就花。 */
    '-c:v', 'libx264', '-preset', preview ? 'veryfast' : 'medium',
    '-crf', preview ? '30' : '20',
    '-pix_fmt', 'yuv420p',
    '-maxrate', preview ? '600k' : '6000k', '-bufsize', preview ? '2800k' : '24000k',
    '-c:a', 'aac', '-b:a', '96k', '-ar', '44100',
    '-shortest',
    '-movflags', '+faststart',
    partFile
  ], 'ffmpeg 编码');

  fs.renameSync(partFile, outFile);   /* 编完了才动成片 */

  const mb = (fs.statSync(outFile).size / 1048576).toFixed(2);
  console.log(`  段完成：${path.basename(outFile)}（${mb} MB）`);
  console.log(`  耗时：截图阶段 ${((capturedAt - segmentStart) / 1000).toFixed(1)}s，` +
    `混音 ${((mixedAt - capturedAt) / 1000).toFixed(1)}s，` +
    `后期编码 ${((Date.now() - mixedAt) / 1000).toFixed(1)}s，` +
    `合计 ${((Date.now() - segmentStart) / 1000).toFixed(1)}s`);
  /* 成片已经落在 成片/ 了，帧留着只剩占地方 */
  if (!KEEP) pruneFrames(dir, t0, t1);
  return outFile;
}

/* ---------- 拼接 ----------
 * 各段参数完全一致（同尺寸/帧率/编码/采样率），所以直接 stream copy，不重编码。
 */
function concatSegments(list, outFile) {
  const txt = path.join(CACHE_ROOT, '_concat.txt');
  fs.mkdirSync(path.dirname(txt), { recursive: true });
  fs.writeFileSync(txt,
    list.map(f => "file '" + f.replace(/\\/g, '/').replace(/'/g, "'\\''") + "'").join('\n') + '\n',
    'utf8');
  /* 调裁切表达式时用：DEBUG_VF=1 node render.js ... 会把整条 -vf 落到 _vf.txt
     ——注意这行只属于 renderSegment，vf 在那里才存在，别复制到这儿来。 */
  const partFile = outFile.replace(/\.mp4$/, '.part.mp4');
  run([
    '-y', '-hide_banner', '-loglevel', 'warning',
    '-f', 'concat', '-safe', '0', '-i', txt,
    '-c', 'copy', '-movflags', '+faststart', partFile
  ], 'ffmpeg 拼接');
  fs.renameSync(partFile, outFile);
  const mb = (fs.statSync(outFile).size / 1048576).toFixed(2);
  console.log(`\n拼接完成：${path.basename(outFile)}（${mb} MB，${list.length} 段）`);
  return outFile;
}

/* ---------- 主流程 ---------- */
(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  /* 分镜模式：一张表里排好"谁的一段在前、谁的一段在后" */
  if (FILM) {
    const film = require(path.resolve(FILM));
    console.log(`分镜：${film.name}（${film.shots.length} 段）`);
    const segs = [];
    for (let i = 0; i < film.shots.length; i++) {
      const s = film.shots[i];
      const dur = await readDur(s.ep);
      const t1 = s.to === undefined ? dur : Math.min(s.to, dur);
      console.log(`\n[${i + 1}/${film.shots.length}] ${s.label || s.ep}`);
      segs.push(await renderSegment(s.ep, s.from || 0, t1, {
        preview: PREVIEW,
        cacheDir: path.join(CACHE_ROOT, `${film.name}_${i + 1}_${s.ep}`),
        outName: `${film.name}_${i + 1}_${s.label || s.ep}${PREVIEW ? '_preview' : ''}.mp4`
      }));
    }
    concatSegments(segs, path.join(OUT_DIR, `${film.name}${PREVIEW ? '_preview' : ''}.mp4`));
    return;
  }

  const dur = await readDur(EP);
  const t0 = parseFloat(arg('from', '0'));
  const t1 = parseFloat(arg('to', String(dur)));
  const tag = (t0 === 0 && t1 === dur) ? EP : `${EP}_${t0}-${t1}`;
  await renderSegment(EP, t0, t1, {
    preview: PREVIEW,
    outName: `${tag}${PREVIEW ? '_preview' : ''}.mp4`
  });
})().catch(e => { console.error('失败：', e.message); process.exit(1); });
