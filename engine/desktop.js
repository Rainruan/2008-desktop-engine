/* ============================================================
 * 桌面引擎 · 核心
 *
 * 框架 = 一套"鼠标动作 → 画面"的状态机。剧本只是动作数据。
 *
 * 剧本可用的动作（episodes/*.js 里的 script 数组）：
 *   { t, act:'open',   win, x, y }            窗口出现（不写 x/y = 居中）
 *   { t, act:'close',  win }                  窗口关闭
 *   { t, act:'focus',  win }                  把窗口提到最前（不拖动）
 *   { t, act:'dbl',    on }                   双击某元素（通常用来打开窗口/聊天）
 *   { t, act:'click',  on }                   单击某元素（若是链接则跳转；若是发送键则发出消息）
 *   { t, act:'drag',   win, dur, to:{x,y} }   按住标题栏拖动窗口
 *   { t, act:'type',   on, segs:[...] }       在输入框里打字（自动走输入法）
 *   { t, act:'key',    key:'enter' }          按键（回车 = 地址栏跳转）
 *   { t, act:'scroll', win, by, dur }         滚动页面
 *   { t, act:'back'|'forward', win }          浏览器后退/前进
 *   { t, act:'msg',    who, text, clock }     聊天窗口收到一条消息
 *   { t, act:'garble', win, dur, on:'p1' }    页面文字烂成 ◆█░■（可 items:[{id,ratio}] 多处）
 *   { t, act:'rep',    on:'m3', char:'█' }    整段文字被同一个字吃掉（char 可换成任意字）
 *   { t, act:'drop',   on:'m3', dur }         一段字逐个消失
 *   { t, act:'flash',  on, mode, dur }        闪一帧：0.1 秒里那几个字变成乱码/空白，然后恢复
 *                                             mode:'moji'（默认）| 'garble' | 'blank'
 *   { t, act:'shift',  on, dx, dy, dur }      条目自己挪位几像素，dur 过了回原位
 *   { t, act:'enc',    win, to:'utf8' }      切网页编码：带 data-enc 的元素按真实字节错位翻转
 *                                             （'gbk' | 'utf8'；"那边"的元素写 data-enc="rev"）
 *   { t, act:'skin',   win, mode, dur, spread }  整窗级烂：标题栏/菜单/工具栏/状态栏一个字一个字跟着烂
 *                                             mode:'moji' 是"按 GBK 读 UTF-8"的错字（跟 enc 同一套字节），
 *                                             'garble' 是 ◆█░■。win:'desk' 烂桌面图标名和时钟，
 *                                             'all' 烂所有开着的窗口。to:false 是复原。
 *   { t, act:'ss',     on, seed, preroll }    屏保：三维管道盖住整块屏幕；on:false 是有人动了鼠标
 *   { t, act:'clock',  text:'03:47' }         任务栏时钟跳走
 *   { t, act:'sfx',    type, gain }           放一个内置提示音：cough 咳嗽 / knock 敲门 / msg 滴滴
 *   { t, act:'sfx',    file, gain }           放素材里的任意一个音效文件
 *
 * 打字（act:'type'）的 segs 写法：
 *   { py:'wu', ch:'雾' }   只给拼音和目标字 —— 引擎自己查候选、自己按数字键/翻页
 *   { raw:'1234' }         原样逐字符敲，不出候选条
 *   { py:'nihao', ch:'你好' }  词组也行（引擎会用词组候选）
 *
 * 窗口位置不写死：全部由 open / drag 动作算出。
 *
 * 确定性铁律：禁用 Date.now() / Math.random()
 *   renderAt(t) 是 t 的纯函数——每一帧都从初始状态重放剧本算出来，
 *   所以可以只重渲某一段。
 *
 * 镜头模型（重要）：
 *   桌面永远按 1024×768 逻辑栅格原生渲染，引擎【不做】任何缩放变换。
 *   镜头只输出一个裁切矩形 camAt(t) → {x,y,w,h}，由后期把位图裁出来再放大到 1440×1080。
 *   这样推近必然变糊——这正是原片的质感（实测原片全景比特写锐 9–25 倍）。
 *   反过来做（在 DOM 上 scale）会让浏览器按新尺寸重新栅格化文字，特写反而更锐，一眼假。
 *
 * 不含任何剧本内容。换一集只改 episodes/*.js，引擎不动。
 * ============================================================ */
(function () {
"use strict";

function rng(seed) {
  var s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function el(id) { return document.getElementById(id); }
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

/* 异常动作的"作用对象"统一成 { id, ratio, seed } 数组。
   允许两种写法：
     { act:'rep', on:'msg-3', char:'█' }                  单个元素
     { act:'garble', items:[{id:'p1'},{id:'p2',ratio:0.6}] }  多个元素各自强度 */
function normItems(a) {
  var src = a.items || (a.on ? [{ id: a.on, ratio: a.ratio, seed: a.seed }] : []);
  return src.map(function (it, i) {
    if (typeof it === 'string') it = { id: it };
    return {
      id: it.id,
      ratio: it.ratio === undefined ? (a.ratio === undefined ? 1 : a.ratio) : it.ratio,
      seed: (it.seed === undefined ? (a.seed === undefined ? 1 : a.seed) : it.seed) + i * 37
    };
  });
}

/* 桌面逻辑栅格：原片就是这个尺寸，成片 1440×1080 = 1024×768 × 1.40625 */
var DW = 1024, DH = 768;

var cfg = null;
var WINS  = {};   /* 窗口 key -> {el, title, icon, w, h} */
var OWNER = {};   /* 可操作元素 id -> 所属窗口 key 或 'desk' */
var OFF   = {};   /* 元素 id -> 相对所属窗口左上角的 {x,y,w,h,inPage} */
var MOUSE = [], EV = [], DRAGS = [], CAM = [], SFX = [], ORIG = {}, CLICKS = [];
var TYPES = [], NAVS = [], SCROLLS = [], MSGS = [], CLEARS = [];
var CHATS = [];   /* 聊天窗实例（私聊 / 群聊可同时存在，各自一套 msgs/input/send） */
var ENCN = [];    /* 页面里的文字节点：{ n, o, rev, win } —— 编码一翻它们就换字 */
var MENUEV = [];  /* IE 菜单开合：{ t, win, open, sub } */
var ENC0 = {};    /* 窗口 -> 初始编码 */
var SKIN = [];    /* 整窗级烂：{ t, win, mode, dur, spread, seed, to } —— 连外壳一起烂 */
var SSEV = [];    /* 屏保开关：{ t, on, seed, n, yaw, pitch, dist } —— "人离开了" */
var BOOTEV = [];  /* 开机：{ t, t0, dur, user, skip } —— "这台机器刚被按下电源键" */
var TTEV = [];    /* 千千静听：{ t, kind:'play'|'pause'|'stop'|'sel', idx, seek } */
var DIALEV = [];  /* 拨号：{ t, t0, dur } —— "正在连接 宽带连接"那个窗走多久 */
var NETEV = [];   /* 托盘网络图标：{ t, state:'off'|'dialing'|'on' } */
var BALEV = [];   /* 托盘气泡：{ t, dur, title, text, icon } */
var CTXEV = [];   /* 右键菜单：{ t, x, y, kind, until } */
var REFEV = [];   /* 桌面刷新：{ t } —— 图标消失一瞬再重画 */
/* 右键菜单。默认就是 XP 桌面那四项；剧本可以在 rclick 上写 items 自定义
   （见 00-先读我.md 5.6c）——每集菜单不一样是常态，不该改引擎。 */
var CTX_DEF_ITEMS = ['arrange', 'refresh', 'sep', 'new', 'sep', 'props'];
var CTX_DEF_LABEL = { arrange: '排列图标(I)', refresh: '刷新(E)', new: '新建(W)', props: '属性(R)' };
var CTX_ITEMS = { desk: CTX_DEF_ITEMS.slice() };
var CTX_LABEL = {};             /* key -> 显示的字 */
var CTX_SUB   = {};             /* key -> 右边带不带小三角 */
var CTX_OFF   = {};             /* kind -> { key:true } 灰掉不可点（剪贴板空时的"粘贴"） */
var CTX_SEQ   = 0;
function ctxReset() {
  CTX_ITEMS = { desk: CTX_DEF_ITEMS.slice() };
  CTX_LABEL = {}; for (var k in CTX_DEF_LABEL) CTX_LABEL[k] = CTX_DEF_LABEL[k];
  CTX_SUB   = { arrange: true, new: true };
  CTX_OFF   = {}; CTX_SEQ = 0;
}
ctxReset();
var CTX_W = 172, CTX_ITEM_H = 21, CTX_SEP_H = 7, CTX_PAD = 3;
function ctxHeight(kind) {
  var h = CTX_PAD * 2;
  CTX_ITEMS[kind].forEach(function (it) { h += (it === 'sep') ? CTX_SEP_H : CTX_ITEM_H; });
  return h;
}
function ctxItemPoint(m, idx) {
  var y = m.y + CTX_PAD;
  for (var i = 0; i < idx; i++) y += (CTX_ITEMS[m.kind][i] === 'sep') ? CTX_SEP_H : CTX_ITEM_H;
  return { x: m.x + 46, y: y + CTX_ITEM_H / 2 };
}
var $desk, $stage, $cursor, $ime, $imepy, $imecand, $tbtns, $ss, $ssc, $boot, $bootc;

/* ============================================================
 * 1. 搭 DOM：外壳 + 图标 + 窗口 + 任务栏 + 指针 + 播放器
 * ============================================================ */
function buildDOM() {
  document.body.innerHTML =
    '<div id="stage"><div id="desk">' +
      /* 壁纸：给文件路径就用图；给 #rrggbb 就是纯色桌面（XP 里选"无"壁纸的样子） */
      '<div id="wall" style="' + (/^[#r]|^(rgb|hsl)/.test(String(cfg.wallpaper || ''))
        ? 'background:' + cfg.wallpaper
        : 'background-image:url(' + cfg.wallpaper + ')') + '"></div>' +
      '<div id="icons"></div>' +
      '<div id="wins"></div>' +
      '<div id="ime"><div class="cand" id="imecand"></div></div>' +
      '<div id="taskbar">' +
        '<div id="start"><img src="' + cfg.startIcon + '">开始</div>' +
        '<div id="quick"></div>' +
        '<div id="tbtns"></div>' +
        '<div id="tray"></div>' +
      '</div>' +
      /* 托盘气泡：右下角那块淡黄的提示。XP 里"已连接""360 体检""你有新邮件"都走它 */
      '<div id="balloon"></div>' +
      /* 右键菜单：内容每帧按事件表重画，平时 display:none */
      '<div id="ctx"></div>' +
      /* 光标：从系统 .cur 解出的 32×32 原始位图（tools/cur2png.js 导出），
         hotspot 在 (0,0)，1:1 投放，不缩放不偏移。 */
      '<div id="cursor"><img src="assets/icons/cursor.png"></div>' +
      /* 屏保：盖住整块桌面（含任务栏），在 #desk 里面所以预览的镜头缩放一样吃 */
      '<div id="ss"><canvas id="ssc" width="' + DW + '" height="' + DH + '"></canvas></div>' +
      /* 开机：压在屏保上面。开机时连桌面都不该存在，何况屏保 */
      '<div id="boot"><canvas id="bootc" width="' + DW + '" height="' + DH + '"></canvas></div>' +
    '</div></div>' +
    '<div id="gate"><div style="font-size:18px">' + esc(cfg.title || '试片') + '</div>' +
      '<div>窗口位置由鼠标动作算出 · 点击任意处播放</div>' +
      '<div style="font-size:12px;color:#888">预览里的镜头是清晰版；成片的镜头是后期裁切放大，会变糊（与原片一致）</div></div>' +
    '<div id="bar"><button id="play">播放</button>' +
      '<input type="range" id="seek" min="0" max="' + cfg.dur + '" step="0.02" value="0">' +
      '<span id="tt"></span><button id="fx">降质：关</button></div>';

  $desk = el('desk'); $stage = el('stage'); $cursor = el('cursor');
  $ss = el('ss'); $ssc = el('ssc');
  $boot = el('boot'); $bootc = el('bootc');
  $ime = el('ime'); $imepy = el('imepy'); $imecand = el('imecand'); $tbtns = el('tbtns');

  var ic = '';
  cfg.icons.forEach(function (o) {
    ic += '<div class="icol" id="' + o.id + '" style="left:' + o.x + 'px;top:' + o.y + 'px">' +
          '<img src="' + o.img + '"><span>' + esc(o.label) + '</span></div>';
    OWNER[o.id] = 'desk';
  });
  el('icons').innerHTML = ic;

  /* 窗口：标题栏由引擎生成，内容由皮肤（apps.js）或窗口工厂（windows.js）提供 */
  for (var k in cfg.windows) {
    var w = cfg.windows[k];
    var d = document.createElement('div');
    d.className = 'window qwin' + (w.cls ? ' ' + w.cls : '');
    d.id = k + '-win';
    if (w.w) d.style.width = w.w + 'px';
    if (w.h) d.style.height = w.h + 'px';
    d.innerHTML =
      '<div class="title-bar" id="' + k + '-title">' +
        '<div class="title-bar-text" id="' + k + '-titletext">' +
          (w.titleIcon ? '<img src="' + w.titleIcon + '">' : '') +
          /* 标题文字单独一个 span：换网页要改的是这几个字，不是整个标题栏。
             以前浏览器皮肤把 titleSlot 写成 '<k>-title'（整个标题栏），
             textContent 一写就把最小化/最大化/关闭三个按钮连图标一起抹掉——
             ep01 / ep_enc 的 IE 窗口一直是没有标题栏按钮的。 */
          '<span class="ttext" id="' + k + '-ttext">' + esc(w.title) + '</span></div>' +
        '<div class="title-bar-controls">' +
          '<button aria-label="Minimize"></button><button aria-label="Maximize"></button>' +
          /* 标题栏的 × 也认 data-close：剧本可以点它关窗 */
          '<button aria-label="Close" id="' + k + '-x" data-close="' + k + '"></button>' +
        '</div></div>' +
      '<div class="window-body">' + w.html + '</div>';
    el('wins').appendChild(d);
    WINS[k] = { el: d, title: w.title, icon: w.icon, modal: !!w.modal, frame: w.frame || null,
                enc: w.enc || 'gbk',
                menus: (function () {
                  var a = [], ps = d.querySelectorAll('.iem');
                  for (var pi = 0; pi < ps.length; pi++) a.push({ el: ps[pi], name: ps[pi].getAttribute('data-name') });
                  return a;
                })() };
    OWNER[k + '-title'] = k;
    /* 窗口内所有带 id 的元素自动归属本窗口——这样剧本在页面里写的链接
       （a[data-href]）不用在皮肤里逐个声明也能被鼠标点到 */
    var inner = d.querySelectorAll('[id]');
    for (var ii = 0; ii < inner.length; ii++) {
      if (OWNER[inner[ii].id] === undefined) OWNER[inner[ii].id] = k;
    }
    /* handles: { 元素id: true } 表示属于本窗口；也可写成别的窗口 key */
    for (var hid in (w.handles || {})) OWNER[hid] = (w.handles[hid] === true) ? k : w.handles[hid];
  }

  var q = '';
  (cfg.quick || []).forEach(function (src) { q += '<img src="' + src + '">'; });
  q += '<span class="sep"></span>';
  el('quick').innerHTML = q;

  var tr = '';
  (cfg.tray || []).forEach(function (src) { tr += '<img src="' + src + '">'; });
  /* 托盘里那个"本地连接"图标：拨号前是灰的带红叉，拨号中一闪一闪，通了以后亮着。
     2008 年判断"网通了没有"就是看它——比任何文字都直接。cfg.net:false 可以不要它。 */
  if (cfg.net !== false) tr += '<span id="traynet" class="off"><img src="assets/icons/broadband.png"><i></i></span>';
  tr += '<span id="clock">' + esc(cfg.clock || '') + '</span>';
  el('tray').innerHTML = tr;
}

/* ============================================================
 * 2. 量元素偏移
 *    先把所有窗口、所有页面摊开、不加变换，量一次相对位置；
 *    之后全部用逻辑坐标计算，与镜头无关。
 * ============================================================ */
function measure() {
  $desk.style.transform = 'none';
  var k;
  for (k in WINS) {
    var w = WINS[k].el;
    w.style.display = 'block'; w.style.left = '0px'; w.style.top = '0px';
    w.style.opacity = '1'; w.style.transform = 'none';
  }
  /* 页面默认是叠在一起的（display:none，靠切换显示）。量的时候必须【一页一页】摊开：
     如果几页同时 display:block，它们会在 #brpage 里竖着排成一列，
     第二页之后的元素全都偏一个页高——鼠标看着点得对，其实一直点歪。 */
  var pgs = document.querySelectorAll('.pg');
  for (var i = 0; i < pgs.length; i++) { pgs[i].style.display = 'none'; pgs[i].style.transform = 'none'; }
  /* 菜单面板平时是收起的（display:none），量不到位置鼠标就点不进去。
     菜单项都是绝对定位，摊开不会挤动别的元素。 */
  var mps = document.querySelectorAll('.iem');
  for (var q1 = 0; q1 < mps.length; q1++) mps[q1].style.display = 'block';

  function offOf(id) {
    var root = OWNER[id] === 'desk' ? $desk : WINS[OWNER[id]].el;
    var rd = root.getBoundingClientRect(), r = el(id).getBoundingClientRect();
    return {
      x: r.left - rd.left, y: r.top - rd.top, w: r.width, h: r.height,
      inPage: !!el(id).closest('.pg')
    };
  }

  /* 先量不在页面里的元素（窗口外壳、菜单、聊天框…） */
  var inPageId = {};
  for (var id in OWNER) {
    var n = el(id);
    if (!n) continue;
    if (n.closest && n.closest('.pg')) { inPageId[id] = 1; continue; }
    OFF[id] = offOf(id);
  }
  /* 再逐页量：摊开一页 → 量这一页里的元素 → 收起 → 下一页 */
  for (var pi = 0; pi < pgs.length; pi++) {
    pgs[pi].style.display = 'block';
    var inner = pgs[pi].querySelectorAll('[id]');
    for (var ii = 0; ii < inner.length; ii++) {
      if (OWNER[inner[ii].id] === undefined || !inPageId[inner[ii].id]) continue;
      OFF[inner[ii].id] = offOf(inner[ii].id);
    }
    pgs[pi].style.display = 'none';
  }

  for (k in WINS) { WINS[k].w = WINS[k].el.offsetWidth; WINS[k].h = WINS[k].el.offsetHeight; }

  for (k in WINS) WINS[k].el.style.display = 'none';
  for (var q2 = 0; q2 < mps.length; q2++) mps[q2].style.display = '';
}

/* 元素上的点。页面内元素要加上当前滚动量。 */
function pointOf(id, st, fx, fy) {
  if (fx === undefined) fx = 0.5;
  if (fy === undefined) fy = 0.5;
  var o = OFF[id], bx = 0, by = 0;
  if (OWNER[id] !== 'desk') { bx = st[OWNER[id]].x; by = st[OWNER[id]].y; }
  if (o.inPage && cfg.browser) by -= scrollAt(cfg.browser.win, st.__t);
  return { x: bx + o.x + o.w * fx, y: by + o.y + o.h * fy };
}

/* 元素在桌面逻辑坐标里的矩形。
   走 offsetParent 链逐层累加，不受窗口开合那一小段 scale 动画影响，
   也不需要提前测量——菜单项这类"展开才露出来"的元素靠它定位鼠标高亮。 */
function rectIn(win, n, st) {
  var w = WINS[win].el, left = 0, top = 0, cur = n;
  while (cur && cur !== w) { left += cur.offsetLeft; top += cur.offsetTop; cur = cur.offsetParent; }
  if (cur !== w) return null;
  return { x: st[win].x + left, y: st[win].y + top, w: n.offsetWidth, h: n.offsetHeight };
}

/* ============================================================
 * 3. 鼠标轨迹：像人，不像机器
 *    - 带弧度的二次贝塞尔（短距离几乎直线，越长弧度越明显）
 *    - 加减速不对称：起步快、收尾慢
 *    - 长距离轻微过冲，再回修到位
 *    全部由种子决定，同一份剧本永远画出同一条轨迹。
 * ============================================================ */
function bez(p0, c, p1, v) {
  var m = 1 - v;
  return { x: m*m*p0.x + 2*m*v*c.x + v*v*p1.x, y: m*m*p0.y + 2*m*v*c.y + v*v*p1.y };
}
function easeOutSkew(u) {
  /* 先把时间轴前移一点再走 smoothstep：起步更快、收尾更慢 */
  var w = Math.pow(u, 0.78);
  return w * w * (3 - 2 * w);
}
function pushPath(p0, p1, t0, t1, seed, opts) {
  opts = opts || {};
  var r = rng(seed);
  var dx = p1.x - p0.x, dy = p1.y - p0.y, dist = Math.sqrt(dx*dx + dy*dy);
  var n = Math.max(2, Math.round((t1 - t0) * 60));
  var arcK = opts.arc === 0 ? 0 : (dist < 40 ? 0 : (r() - 0.5) * 0.36 * Math.min(1, dist / 260));
  var nx = dist ? -dy / dist : 0, ny = dist ? dx / dist : 0;
  var c = { x: (p0.x + p1.x) / 2 + nx * dist * arcK, y: (p0.y + p1.y) / 2 + ny * dist * arcK };
  var over = (opts.over === 0 || dist < 110) ? 0 : dist * (0.012 + r() * 0.03);
  var po = { x: p1.x + (dist ? dx / dist : 0) * over, y: p1.y + (dist ? dy / dist : 0) * over };
  var split = over ? 0.8 : 1;
  for (var i = 1; i <= n; i++) {
    var u = i / n, pt;
    if (u <= split) pt = bez(p0, c, po, easeOutSkew(u / split));
    else {
      var v = (u - split) / (1 - split);
      v = v * v * (3 - 2 * v);
      pt = { x: po.x + (p1.x - po.x) * v, y: po.y + (p1.y - po.y) * v };
    }
    MOUSE.push({ t: t0 + (t1 - t0) * u, x: pt.x, y: pt.y });
  }
}

/* ============================================================
 * 4. 打字：把"拼音段 / 原文段"展开成逐键时间表
 *    节奏有起伏（连续敲几下会顿一下），偶尔敲错再退格。
 * ============================================================ */
function genKeys(a, t0) {
  var r = rng(a.seed || 20080607), t = t0, keys = [];
  /* 默认打很快：真人聊 QQ 是一串字一閃而過，不是逐字顿。
     单键 45ms 左右，一句打完后停一下想想再说。剧本可显式给 gap 覆盖。 */
  var gap = a.gap || [0.042, 0.026], cgap = a.commitGap || [0.09, 0.06];
  var burst = 0, nextPause = 6 + Math.floor(r() * 5);
  var typoRate = a.typo === undefined ? 0.035 : a.typo;
  var useIME = !!(window.IME && window.IME.ready());

  function tick(extra) {
    t += gap[0] + r() * gap[1] + (extra || 0);
    burst++;
    if (burst >= nextPause) {           /* 想一下 */
      t += 0.13 + r() * 0.16; burst = 0; nextPause = 6 + Math.floor(r() * 6);
    }
  }
  function candPage(py, n) {
    if (useIME) return window.IME.pageOf(py, n || 0);
    return (a.dict || {})[py] || [];
  }

  (a.segs || []).forEach(function (s) {
    if (s.raw !== undefined) {                       /* 原文：逐字符敲，不出候选条 */
      for (var i = 0; i < s.raw.length; i++) {
        keys.push({ t: t, kind: 'raw', ch: s.raw.charAt(i) });
        tick();
      }
    } else {                                         /* 拼音：敲字母出候选条，数字/空格上屏 */
      var pl = useIME ? window.IME.plan(s) : null;
      var letters;
      if (pl) letters = pl.letters;
      else {                                           /* 没有词典时的旧路径 */
        letters = [];
        for (var q = 1; q <= s.py.length; q++) letters.push(s.py.slice(0, q));
      }
      if (pl && !pl.found) {
        console.warn('[ime] 候选里找不到「' + s.ch + '」(' + s.py + ')，只能空格上屏');
      }

      for (var j = 1; j <= letters.length; j++) {
        var p = letters[j - 1];
        /* 偶尔敲错一个字母，停顿后退格 */
        if (j > 1 && j < letters.length && r() < typoRate) {
          var wrong = (p.charAt(p.length - 1) === 'n' ? 'm' : 'n');
          var wp = p + wrong;
          if (candPage(wp).length) {                   /* 错的字母也得有候选，否则候选条会空一帧 */
            keys.push({ t: t, kind: 'key', py: wp, cand: candPage(wp), page: 0 });
            t += 0.13 + r() * 0.07;
            keys.push({ t: t, kind: 'bs', py: p, cand: candPage(p), page: 0 });
            t += 0.1 + r() * 0.06;
          }
        }
        keys.push({ t: t, kind: 'key', py: p, cand: candPage(p), page: 0 });
        tick();
      }

      /* 目标字不在第一页 → 按 '=' 翻页（智能ABC/微软拼音的习惯） */
      var pg = pl ? pl.page : 0;
      for (var k = 1; k <= pg; k++) {
        t += 0.09 + r() * 0.05;
        keys.push({ t: t, kind: 'page', py: letters[letters.length - 1],
                    cand: candPage(s.py, k), page: k });
      }

      /* 选词：第 1 个用空格，其余按数字键 */
      if (pl && pl.sel > 0) {
        t += 0.07 + r() * 0.04;
        keys.push({ t: t, kind: 'num', py: s.py, sel: pl.sel, page: pg,
                    cand: candPage(s.py, pg), commit: s.ch });
      } else {
        keys.push({ t: t, kind: 'space', commit: s.ch, page: 0,
                    cand: candPage(s.py, 0) });
      }
      t += cgap[0] + r() * cgap[1];
      burst = 0;
    }
  });
  return { keys: keys, tEnd: t };
}

/* 某输入框在 t 时刻已上屏的文字。
   发送后输入框会清空——所以只看最近一次清空之后的击键。 */
function fieldTextAt(field, t) {
  var out = '', from = -1e9;
  CLEARS.forEach(function (c) { if (c.field === field && c.t <= t && c.t > from) from = c.t; });
  TYPES.forEach(function (ty) {
    if (ty.on !== field || ty.t > t) return;
    ty.keys.forEach(function (k) {
      if (k.t > t || k.t < from) return;
      if (k.kind === 'raw') out += k.ch;
      else if (k.commit) out += k.commit;
    });
  });
  return out;
}

/* ============================================================
 * 5. 把剧本动作展开成：鼠标轨迹 + 事件 + 导航 + 滚动 + 消息
 * ============================================================ */
function build() {
  var st = {}, k;
  for (k in WINS) st[k] = { open: false, x: 0, y: 0, z: 0, tOpen: -1 };
  var z = 10;
  var cur = { x: 640, y: 660 }, lastT = 0, seq = 0;
  /* 普通窗口 z 在 10..180 之间循环；弹窗固定在 200 以上，永远压住普通窗口。 */
  var zn = 0, mz = 0;
  function nextZ(isModal) {
    if (isModal) return 200 + (++mz);
    zn = (zn % 170) + 1;
    return 10 + zn;
  }

  MOUSE = [{ t: 0, x: cur.x, y: cur.y }];
  EV = []; DRAGS = []; CLICKS = []; TYPES = []; NAVS = []; SCROLLS = []; MSGS = []; SFX = []; CLEARS = [];
  MENUEV = []; ENCN = []; SKIN = []; SSEV = []; BOOTEV = []; TTEV = [];
  DIALEV = []; NETEV = []; BALEV = []; CTXEV = []; REFEV = [];
  ENC0 = {}; for (k in WINS) ENC0[k] = WINS[k].enc;

  /* 聊天窗可以是多个：私聊一个、群聊一个，同时开着。
     老的 cfg.chat（单实例）继续认，内部统一成 CHATS 数组，渲染按 chat.key 分流。
     每个实例自己声明 msgs / input / send 的 id——群聊窗是另一套结构（gc-*）。 */
  CHATS = [];
  if (cfg.chats && cfg.chats.length) {
    cfg.chats.forEach(function (c, i) {
      CHATS.push({
        key: c.key || ('c' + i), win: c.win,
        msgs: c.msgs, input: c.input, send: c.send,
        names: c.names || { me: '我', peer: '对方' },
        systemNote: c.systemNote, hist: c.hist, group: !!c.group, history: c.history
      });
    });
  } else if (cfg.chat) {
    CHATS.push({
      key: 'chat', win: cfg.chat.win, msgs: cfg.chat.msgs, input: cfg.chat.input,
      send: cfg.chat.send, names: cfg.chat.names || { me: '我', peer: '对方' },
      systemNote: cfg.chat.systemNote, hist: 'chat-hist', group: false,
      history: cfg.chat.history
    });
  }
  function chatOfField(fid) {
    for (var i = 0; i < CHATS.length; i++) if (CHATS[i].input === fid) return CHATS[i];
    return null;
  }
  function chatOfSend(sid) {
    for (var i = 0; i < CHATS.length; i++) if (CHATS[i].send === sid) return CHATS[i];
    return null;
  }
  /* 消息默认归第一个聊天窗（老剧本不写 win 也能跑） */
  function ownerKey(a) { return a.win || (CHATS[0] && CHATS[0].key) || 'chat'; }

  /* 真人挪鼠标要多久——跟距离走，不是固定值。
     原来不管多远都是 0.26 秒飞过去：那不是人在用电脑，是在做演示。
     现在按 0.30 + 距离/820 估，夹在 0.34~1.15 秒之间；
     cfg.mouseSpeed 可以整体调快调慢（1 = 正常，1.4 = 急，0.75 = 慢）。 */
  function humanDur(dist, speed) {
    var d = 0.30 + dist / 820;
    if (d < 0.34) d = 0.34;
    if (d > 1.15) d = 1.15;
    return d * (speed || 1);
  }
  /* 速度旋钮：数字倍率，或手感名。剧本里【每一条】动作都能带 speed，
     整集默认手感是 cfg.mouseSpeed（不写 = 1）。
     —— 同一套动作，慢手和熟手都能演：这就是"框架可复用"的意思。 */
  var SPEED = { slow: 1.7, normal: 1, fast: 0.62, snap: 0.35 };
  function speedOf(a) {
    var v = (a && a.speed !== undefined) ? a.speed : (cfg.mouseSpeed === undefined ? 1 : cfg.mouseSpeed);
    return (typeof v === 'string') ? (SPEED[v] || 1) : (+v || 1);
  }
  /* 走一段路：到点之后停一下再动手（人不会边滑边按）。 */
  function travel(pt, tArrive, dur, opts) {
    opts = opts || {};
    var dist = Math.sqrt((pt.x - cur.x) * (pt.x - cur.x) + (pt.y - cur.y) * (pt.y - cur.y));
    var want = dur || humanDur(dist, opts.speed);
    /* 上一件事之后只剩这么点时间，就只走这么点——宁可走快一点，也不让两段路叠在一起 */
    var gap = tArrive - lastT;
    if (gap < 0.12) gap = 0.12;
    if (want > gap) want = gap;
    var t0 = Math.max(lastT, tArrive - want);
    MOUSE.push({ t: t0, x: cur.x, y: cur.y });
    pushPath(cur, pt, t0, tArrive, 7000 + (seq++) * 131, opts);
    cur = { x: pt.x, y: pt.y }; lastT = tArrive;
  }
  function clickAt(on, t, fx, fy, dur, speed, dwell) {
    /* fx / fy：点元素里的哪个位置（0~1）。进度条、音量条这类"点哪儿跳哪儿"的控件，
       剧本要能让鼠标落在 0.62 而不是正中，否则跳转位置对不上。不写就是正中。
       dur  ：不写就按距离估（humanDur × speed）；写死就是"这段路固定走多久"。
       dwell：到了以后停多久才按下去。默认 0.10 秒；熟手 0.04，犹豫 0.6。 */
    travel(pointOf(on, st, fx === undefined ? 0.5 : fx, fy === undefined ? 0.5 : fy),
           t - (dwell === undefined ? 0.10 : dwell), dur, { speed: speed });
    EV.push({ t: t, kind: 'click', on: on });
    CLICKS.push({ t: t, on: on });
  }
  function sfx(t, type, extra) {
    var e = { t: t, type: type };
    if (extra) for (var p in extra) e[p] = extra[p];
    SFX.push(e);
  }

  /* 口述剧本用：不写 t 的动作接在上一条之后；act:'wait' 只是一个"停 dur 秒"的占位。
     写绝对时间的老剧本不受影响（每条都有 t）。 */
  var _cursor = 0;
  (cfg.script || []).forEach(function (a) {
    if (a.t === undefined) a.t = _cursor;
    /* 这条动作占多久：写了 dur 就是 dur；boot/ss 这种 from（提前切入）要扣掉——
       开机 dur:7.4 from:0.6，画面其实 6.8 秒就进桌面了，
       游标不扣掉的话，后面"等两三秒"就变成"等了三四秒"。 */
    var _take = (a.dur !== undefined) ? (a.dur - (a.from || 0)) : 0.4;
    _cursor = a.t + _take;
  });

  (cfg.script || []).forEach(function (a) {
    var t = a.t;
    /* after:'<输入框id>' → 等这个框打完最后一个键再动手（剧本不用手算时刻） */
    if (a.after) {
      var te = t;
      TYPES.forEach(function (ty) { if (ty.on === a.after) te = Math.max(te, ty.tEnd); });
      t = te + (a.delay === undefined ? 0.25 : a.delay);
    }
    if (a.act === 'dbl' || a.act === 'click') {
      var _sp = speedOf(a);
      clickAt(a.on, t, a.fx, a.fy, a.dur, _sp, a.dwell);
      if (a.act === 'dbl') clickAt(a.on, t + 0.13, a.fx, a.fy, a.dur, _sp, a.dwell);

      /* 单击链接 → 跳转 */
      var e = el(a.on);
      /* 元素写了 data-close="窗口key" → 点一下就关窗（弹窗按钮、标题栏 ×） */
      var dc = e && e.getAttribute && e.getAttribute('data-close');
      if (dc && st[dc]) {
        st[dc].open = false;
        EV.push({ t: t + 0.14, kind: 'close', win: dc });
      }
      var href = a.href || (e && e.getAttribute && e.getAttribute('data-href'));
      /* 菜单项：皮肤会在菜单条 / 下拉项上写 data-do，引擎照着做。
           menu:view  展开"查看"这一栏          sub:enc   展开"编码"子菜单
           close      收起所有菜单              enc:utf8  切编码（'gbk' | 'utf8'）
         剧本只写 act:'click', on:'ie-mi-utf8'，不用关心菜单怎么翻。 */
      var dodo = e && e.getAttribute && e.getAttribute('data-do');
      if (dodo) {
        var wm = OWNER[a.on];
        var p = dodo.split(':'), verb = p[0], arg = p[1] || '';
        if (verb === 'menu') {
          /* 再点一次同一栏就收起来（真实菜单是这样的开关） */
          var cm = menuAt(wm, t);
          var same = !!(cm && cm.open === arg && !cm.sub);
          MENUEV.push({ t: t + 0.06, win: wm, open: same ? null : arg, sub: null });
        } else if (verb === 'sub') {
          var curm = menuAt(wm, t);
          MENUEV.push({ t: t + 0.06, win: wm, open: (curm && curm.open) || arg, sub: arg });
        } else if (verb === 'enc') {
          EV.push({ t: t + 0.06, kind: 'enc', win: wm, to: arg });
          MENUEV.push({ t: t + 0.06, win: wm, open: null });
        } else if (verb === 'close') {
          MENUEV.push({ t: t + 0.06, win: wm, open: null });
        }
      }
      if (href && cfg.browser && OWNER[a.on] === cfg.browser.win) {
        NAVS.push({ t: t + 0.05, kind: 'link', url: href });
        sfx(t + 0.05, 'nav');
      }
      /* 单击浏览器工具栏的后退 / 前进按钮 → 走历史栈
         （这两个按钮没有 href，必须单独认，否则点了没反应） */
      if (cfg.browser && OWNER[a.on] === cfg.browser.win) {
        if (a.on === cfg.browser.backSlot) { NAVS.push({ t: t + 0.05, kind: 'back' }); sfx(t + 0.05, 'nav'); }
        if (a.on === cfg.browser.fwdSlot)  { NAVS.push({ t: t + 0.05, kind: 'forward' }); sfx(t + 0.05, 'nav'); }
      }
      /* 单击发送键 → 把输入框里的字发出去，然后清空输入框 */
      var cs = chatOfSend(a.on);
      if (cs) {
        MSGS.push({ t: t + 0.06, who: 'me', text: fieldTextAt(cs.input, t), clock: a.clock || '', win: cs.key });
        CLEARS.push({ t: t + 0.06, field: cs.input });
      }
    } else if (a.act === 'open') {
      var W = WINS[a.win];
      /* 不写 x / y 就居中——弹窗一般都居中，剧本不用手算 */
      var ox = a.x === undefined ? Math.round((DW - W.w) / 2) : a.x;
      var oy = a.y === undefined ? Math.round((DH - 30 - W.h) / 2) : a.y;
      z = nextZ(W.modal);
      st[a.win].open = true; st[a.win].x = ox; st[a.win].y = oy;
      st[a.win].z = z; st[a.win].tOpen = t;
      EV.push({ t: t, kind: 'open', win: a.win, x: ox, y: oy, z: z });
      /* 开窗默认安静。真实 XP 打开普通窗口是完全没有声音的，
         只有气泡提示 / 出错才会响——以前这里每次开窗都播 Balloon.wav，
         密起来像每开一个窗口都"叮"一下，是假的。
         真要一声（比如某次开窗是个"事件"）就写 sound:true，或 sound:'xxx.wav' 指定文件。 */
      if (a.sound) {
        sfx(t, 'file', {
          file: a.sound === true ? 'Windows XP Balloon.wav' : a.sound,
          gain: a.gain === undefined ? 0.6 : a.gain
        });
      }
      /* also：一个软件同时开出几个窗（千千静听 = 播放器 + 播放列表）。
         原来分两条 open、中间隔 0.2 秒——那看着像两个软件先后启动，是假的。
         写法：{ act:'open', win:'tt', x:352, y:210, also:[{ win:'tl', x:352, y:377 }] }
         只响一声：一次启动就是一个声音。 */
      (a.also || []).forEach(function (o) {
        var W2 = WINS[o.win];
        var ox2 = o.x !== undefined ? o.x : (o.dx !== undefined ? ox + o.dx : Math.round((DW - W2.w) / 2));
        var oy2 = o.y !== undefined ? o.y : (o.dy !== undefined ? oy + o.dy : Math.round((DH - 30 - W2.h) / 2));
        var z2 = nextZ(W2.modal);
        st[o.win].open = true; st[o.win].x = ox2; st[o.win].y = oy2; st[o.win].z = z2; st[o.win].tOpen = t;
        EV.push({ t: t, kind: 'open', win: o.win, x: ox2, y: oy2, z: z2 });
      });
    } else if (a.act === 'focus') {
      z = nextZ(!!WINS[a.win].modal);
      st[a.win].z = z;
      EV.push({ t: t, kind: 'focus', win: a.win, z: z });
    } else if (a.act === 'close') {
      st[a.win].open = false;
      EV.push({ t: t, kind: 'close', win: a.win });
    } else if (a.act === 'drag') {
      var grab = pointOf(a.win + '-title', st);
      travel(grab, t - 0.06, a.dur === undefined ? 0.5 : a.dur, { speed: speedOf(a) });
      var p0 = { x: st[a.win].x, y: st[a.win].y };
      var dest = { x: grab.x + (a.to.x - p0.x), y: grab.y + (a.to.y - p0.y) };
      var t1 = t + a.dur;
      MOUSE.push({ t: t, x: grab.x, y: grab.y });
      /* 拖动是"按住走"，没有过冲，弧度也小 */
      pushPath(grab, dest, t, t1, 9000 + (seq++) * 137, { over: 0, arc: 0.4 });
      cur = { x: dest.x, y: dest.y }; lastT = t1;
      z = nextZ(!!WINS[a.win].modal);
      DRAGS.push({ win: a.win, t0: t, t1: t1, p0: p0, grab: grab, end: { x: a.to.x, y: a.to.y } });
      /* 拖窗口：只有"按下"这一声。真按住拖着走的时候手指是压着的，中途不会响；
         到 t1 松手那下是鼠标键弹起，声音很小，这里不补，否则会像点了两下。 */
      sfx(t, 'click', { gain: 0.45, seed: Math.round(t * 1000) });
      EV.push({ t: t, kind: 'focus', win: a.win, z: z });
      st[a.win].x = a.to.x; st[a.win].y = a.to.y; st[a.win].z = z;
    } else if (a.act === 'type') {
      clickAt(a.on, t - 0.08);                       /* 先点进输入框 */
      var g = genKeys(a, t);
      TYPES.push({ t: t, on: a.on, keys: g.keys, tEnd: g.tEnd });
      lastT = Math.max(lastT, g.tEnd);
      /* 打完就发：真人聊 QQ 是敲完直接回车，不会把鼠标挪到"发送"上点一下。
         所以聊天输入框默认自动发送，鼠标全程留在原地。send:false 可关掉。 */
      var chatHere = chatOfField(a.on);
      if (chatHere && a.send !== false) {
        /* sendAt：指定按回车的绝对时刻（想留一段"打完了还在犹豫"就用它）；
           不写就 tEnd + sendDelay，即打完立刻发。 */
        var ts = a.sendAt !== undefined ? a.sendAt
               : g.tEnd + (a.sendDelay === undefined ? 0.12 : a.sendDelay);
        var lastClock = MSGS.length ? MSGS[MSGS.length - 1].clock : '';
        MSGS.push({ t: ts, who: 'me', text: fieldTextAt(a.on, ts), clock: a.clock || lastClock, win: chatHere.key });
        CLEARS.push({ t: ts, field: a.on });
        sfx(ts, 'enter', { seed: 700 + MSGS.length });
        lastT = Math.max(lastT, ts);
      }
    } else if (a.act === 'key') {
      if (a.key === 'enter' && cfg.browser) {
        var url = fieldTextAt(cfg.browser.urlField, t);
        if (url) {
          /* 手打网址时补全协议头，除非剧本显式给了完整 url */
          var full = /^https?:\/\//i.test(url) ? url : (a.prefix === false ? url : 'http://' + url);
          NAVS.push({ t: t, kind: 'go', url: full });
          sfx(t, 'nav');
        }
      }
      sfx(t, 'enter', { seed: 900 + NAVS.length });
    } else if (a.act === 'go') {
      NAVS.push({ t: t, kind: 'go', url: a.url });
      sfx(t, 'nav');
    } else if (a.act === 'back' || a.act === 'forward') {
      NAVS.push({ t: t, kind: a.act });
      sfx(t, 'nav');
    } else if (a.act === 'scroll') {
      SCROLLS.push({ t: t, win: a.win, by: a.by, dur: a.dur || 0.6 });
    } else if (a.act === 'msg') {
      /* mem:18 → 直接生成 18 字左右的内存垃圾（烫/屯/锟斤拷/野指针混排）
         moji:true → 把这句真话按真实字节错位再显示（她说的还是人话，只是读不出来） */
      var mtext = a.text;
      if (a.mem) mtext = memText(a.mem, (a.seed === undefined ? Math.round(t * 100) + 7 : a.seed));
      else if (a.moji) mtext = moji(a.text);
      MSGS.push({ t: t, who: a.who, text: mtext, clock: a.clock || '', sound: a.sound,
                  win: ownerKey(a), from: a.from });
    } else if (a.act === 'garble') {
      EV.push({ t: t, kind: 'garble', win: a.win, dur: a.dur, items: normItems(a) });
      if (a.sound !== false) sfx(t, 'error');
    } else if (a.act === 'rep') {
      /* 整段字被同一个字吃掉：「我在。」→「████」 */
      EV.push({ t: t, kind: 'rep', win: a.win, dur: a.dur || 1.6, char: a.char || '█',
                from: a.from || 'left', items: normItems(a) });
      if (a.sound === 'error') sfx(t, 'error');
    } else if (a.act === 'drop') {
      /* 字一个个消失（比替换更冷） */
      EV.push({ t: t, kind: 'drop', win: a.win, dur: a.dur || 1.2, from: a.from || 'right',
                items: normItems(a) });
      if (a.sound === 'error') sfx(t, 'error');
    } else if (a.act === 'enc') {
      /* 不用点菜单也能直接切（试片用）；正式剧本走点菜单，观众才看得懂发生了什么 */
      EV.push({ t: t, kind: 'enc', win: a.win || (cfg.browser && cfg.browser.win), to: a.to || 'utf8' });
      MENUEV.push({ t: t, win: a.win || (cfg.browser && cfg.browser.win), open: null });
      if (a.sound !== false) sfx(t, 'nav');
    } else if (a.act === 'skin') {
      /* 整窗级烂：连标题栏、菜单、工具栏、状态栏一起烂。
         不是"网页里的字烂了"，是"这个窗口本身开始坏了"——比换编码更狠的那一层。 */
      SKIN.push({
        t: t, win: a.win || (cfg.browser && cfg.browser.win) || 'all',
        mode: a.mode || 'moji',
        dur: a.dur === undefined ? 0.45 : a.dur,
        spread: a.spread === undefined ? 1.6 : a.spread,
        seed: a.seed === undefined ? 4177 : a.seed,
        to: a.to === false ? false : true
      });
    } else if (a.act === 'flash') {
      /* 闪一帧：只在 [t, t+dur] 这段时间里换成乱码/空白，然后恢复。
         0.08~0.15 秒人眼只觉得"刚才好像不对"，回看才抓得住——铺垫全靠它。
         mode: 'moji' | 'garble' | 'blank' */
      EV.push({ t: t, kind: 'flash', dur: a.dur === undefined ? 0.1 : a.dur,
                mode: a.mode || 'moji', items: normItems(a) });
    } else if (a.act === 'shift') {
      /* 条目自己挪位：那一段时间里整块元素偏开几像素（不写 dur 就是永久偏着） */
      EV.push({ t: t, kind: 'shift', dur: a.dur === undefined ? 0.12 : a.dur,
                dx: a.dx || 0, dy: a.dy || 0, items: normItems(a) });
    } else if (a.act === 'boot') {
      /* 开机。这一段是整集的第一句话：这台机器刚才还是关着的。
         它不是"过场动画"——四色旗滑完、欢迎屏亮完，观众才默认
         后面所有事都发生在"某个人自己的机器"上。
         dur 是这段开机一共演多久；from 是"从第几秒切进来"（录屏很少从电源键拍起）。 */
      var bdur = a.dur === undefined ? 7.4 : a.dur;
      var bt0  = t - (a.from || 0);
      BOOTEV.push({
        t: t, t0: bt0, dur: bdur,
        /* 三段节奏的旋钮（不写就用 boot.js 里的默认 3.6 / 4.2）。
           用户要的是"能调"：同一段开机，可以旗子转久一点、欢迎屏多停一会儿。 */
        logoT: a.logo, blankT: a.blank,
        user: a.user || (cfg.user || 'Administrator'),
        skip: !!a.skip
      });
      /* 开机铃声：真机是【登录成功、桌面长出来那一刻】响的，不是旗子出来那一刻。
         但它不能正好卡在切点上——这段音乐的起音是"涌上来"的和弦，不是"咔"一下，
         耳朵听到第一声比波形起点晚 0.3~0.4 秒；卡在切点上，主观上就是"声音慢了半拍"。
         所以让它【提前】lead 秒起，等和弦涌起来的时候画面正好切到桌面。 */
      if (a.sound !== false) {
        var lead = a.lead === undefined ? 0.42 : a.lead;
        /* 响在哪：默认跟【欢迎使用】一起出来。原先卡在进桌面那一刻，
           欢迎屏都放完了才响——主观上就是慢半拍（用户原话）。
           soundAt:'desktop' 可以退回老口径（登录成功、桌面长出来那一刻）。 */
        var sAt = (a.soundAt === 'desktop') ? (bt0 + bdur)
                : (bt0 + (a.blank === undefined ? Boot.BLANK_END : a.blank));
        sfx(sAt - lead, 'file', {
          file: a.sound || Boot.SONG,
          gain: a.gain === undefined ? 0.62 : a.gain
        });
      }
    } else if (a.act === 'ss') {
      /* 屏保开关。"这台机器没人了"这件事，靠嘴说没人信，屏保一出来观众自己就懂了。
         on:false 就是"有人动了鼠标"——画面【立刻】切回桌面，不做淡出（真实屏保就是这样）。
         想表达"过去了两小时"，紧接着写 { act:'clock', text:'03:47' } 就行。 */
      var sd = a.seed === undefined ? 20081117 : a.seed;
      var r0 = rng(sd ^ 0x5f3c);
      SSEV.push({
        /* preroll：切进来时"屏保已经跑了几秒"。真实场景里你回屋看到的屏保
           从来不是空白的——它早就长出一整片管道了。不写就是从头长。 */
        t: t, t0: t - (a.preroll || 0), on: a.on !== false, seed: sd, n: a.n || 150,
        /* 屏幕保的样式：默认 'marquee'（字幕，我们自己的语言）；
           'pipe' 是 3D 管道，只有要表现"网吧公用机"时才用。 */
        style: a.style || 'marquee', text: a.text, size: a.size, speed: a.speed,
        yaw:   a.yaw   === undefined ? r0() * 6.2832 : a.yaw,
        pitch: a.pitch === undefined ? (r0() - 0.5) * 0.55 : a.pitch,
        dist:  a.dist  === undefined ? 13 : a.dist
      });
    } else if (a.act === 'wait') {
      /* 什么都不干，就是停一会儿（口述剧本里的"等两三秒"）。
         时间已经在上面的游标里累加过了，这里不用做事。 */
    } else if (a.act === 'rclick') {
      /* 右键。on:'desk'（或不写）就是桌面空白处；也可以 on 某个图标 / 窗口里的元素。
         菜单从鼠标当前位置弹出来。 */
      var rp = (a.on && a.on !== 'desk')
        ? pointOf(a.on, st, a.fx === undefined ? 0.5 : a.fx, a.fy === undefined ? 0.5 : a.fy)
        : { x: a.x !== undefined ? a.x : cur.x, y: a.y !== undefined ? a.y : cur.y };
      travel(rp, t - 0.08, a.dur, { speed: speedOf(a) });
      /* kind 记 rclick：右键是另一颗微动，音色不一样（mouse_r.wav）。
         以前这里写死 'click'，所以右键一直在响左键声。 */
      EV.push({ t: t, kind: 'rclick', on: a.on || 'desk' });
      CLICKS.push({ t: t, on: a.on || 'desk' });
      var ck = a.kind || 'desk';
      /* items：这一下右键弹什么菜单，剧本自己说了算。
         写法：items: ['排列图标(I)', '刷新(R)', 'sep', { label:'粘贴(P)', off:true }, ...]
           · 字符串      → 显示的字就是它，key 自动 i0 / i1 / i2…
           · 'sep'       → 分隔线
           · { label, k?, off?, sub? } → k 是给 ctx {item:'k'} 用的名字；
                             off 灰掉不可点；sub 右边带小三角 */
      if (a.items) {
        ck = 'custom' + (CTX_SEQ++);
        var ckeys = [], coff = {};
        a.items.forEach(function (it, i) {
          if (it === 'sep' || it === '—') { ckeys.push('sep'); return; }
          var o = (typeof it === 'string') ? { label: it } : it;
          var key = o.k || ('i' + i);
          ckeys.push(key);
          CTX_LABEL[key] = o.label;
          if (o.off) coff[key] = true;
          if (o.sub) CTX_SUB[key] = true;
        });
        CTX_ITEMS[ck] = ckeys;
        CTX_OFF[ck] = coff;
      }
      CTXEV.push({
        t: t, kind: ck,
        x: Math.max(2, Math.min(rp.x, DW - CTX_W - 2)),
        y: Math.max(2, Math.min(rp.y, DH - 34 - ctxHeight(ck))),
        until: 1e9
      });
    } else if (a.act === 'ctx') {
      /* 在右键菜单里点一项，或者把菜单收起来。
           { act:'ctx', item:'refresh' }  鼠标自己挪到那一项上点下去，菜单随后收起
           { act:'ctx', on:false }        只是收起（点了别处 / 按了 Esc） */
      if (a.on === false) {
        for (var ci = CTXEV.length - 1; ci >= 0; ci--) {
          if (CTXEV[ci].until > t) CTXEV[ci].until = Math.min(CTXEV[ci].until, t);
        }
      } else {
        var cm = null;
        for (var cj = CTXEV.length - 1; cj >= 0; cj--) {
          if (CTXEV[cj].t <= t && CTXEV[cj].until > t) { cm = CTXEV[cj]; break; }
        }
        if (cm) {
          var cidx = CTX_ITEMS[cm.kind].indexOf(a.item);
          /* 灰项点了没反应，菜单也不收——真机就是这样 */
          var coff2 = CTX_OFF[cm.kind] || {};
          if (cidx >= 0 && !coff2[a.item]) {
            travel(ctxItemPoint(cm, cidx), t - 0.10, a.dur, { speed: speedOf(a) });
            EV.push({ t: t, kind: 'click', on: 'ctx-' + a.item });
            CLICKS.push({ t: t, on: 'ctx-' + a.item });
            cm.until = Math.min(cm.until, t + 0.06);   /* 点下去菜单就收，别拖 */
            /* 刷新：XP 刷新时桌面图标会消失一瞬再重画出来（约 0.09 秒），没有别的动静 */
            if (a.item === 'refresh') REFEV.push({ t: t + 0.02 });
          }
        }
      }
    } else if (a.act === 'move') {
      /* 只挪鼠标，不点。用来把光标从按钮上挪开——
         真录屏里点完播放键，手不会一直压在那个三角上。
         写法：{ act:'move', x:640, y:560 } 或 { act:'move', on:'tt-play', fx:.5, fy:2.2 } */
      var mp = a.on ? pointOf(a.on, st, a.fx === undefined ? 0.5 : a.fx, a.fy === undefined ? 0.5 : a.fy)
                    : { x: a.x, y: a.y };
      travel(mp, t - 0.05, a.dur, { speed: speedOf(a) });   /* 不写 dur 就按距离估 */
    } else if (a.act === 'dial') {
      /* 拨号。"正在连接 宽带连接"那个窗按 dur 走完三步：
         连接 PPPoE → 核对用户名和密码 → 注册计算机。走完由剧本自己 close。
         默认在开始那一刻放拨号音（Windows XP Ringin.wav）。 */
      DIALEV.push({ t: t, t0: t, dur: a.dur === undefined ? 4.2 : a.dur });
      if (a.sound !== false) sfx(t, 'file', { file: a.sound || 'Windows XP Ringin.wav', gain: a.gain === undefined ? 0.5 : a.gain });
      NETEV.push({ t: t, state: 'dialing' });
    } else if (a.act === 'net') {
      /* 托盘网络图标：off 灰+红叉 / dialing 闪 / on 亮 */
      NETEV.push({ t: t, state: a.state || 'on' });
    } else if (a.act === 'balloon') {
      /* 右下角气泡。title 是粗体那行，text 是正文；dur 默认 6 秒。 */
      BALEV.push({ t: t, dur: a.dur === undefined ? 6 : a.dur, title: a.title || '', text: a.text || '', icon: a.icon });
      if (a.sound !== false) sfx(t, 'file', { file: a.sound || 'Windows XP Balloon.wav', gain: a.gain === undefined ? 0.45 : a.gain });
    } else if (a.act === 'tt') {
      /* 千千静听播放状态。只记事件，不记"当前进度"——
         进度由 TTState(t) 每次从事件表重算，所以跳帧 / 倒着渲 / 分段渲都对得上。
         kind: play 开始（或从 seek 处开始）· pause 停在原处 · stop 归零 · sel 只是选中。
         剧本写法：
           { act:'tt', kind:'play', idx:2 }          从第 3 首开头放
           { act:'tt', kind:'pause' }                暂停（进度条停住，频谱冻住）
           { act:'tt', kind:'play', idx:2, seek:60 } 从 01:00 接着放 */
      TTEV.push({ t: t, kind: a.kind || 'play',
                  idx: a.idx === undefined ? null : a.idx,
                  seek: a.seek });
      /* 播放键本身不发声明——那声"咔哒"是鼠标点出来的，由 click 事件负责。
         以前这里无条件再排一声，和真鼠标撞在同一帧，听起来重了一下。
         现在默认静音；只有"不用鼠标、直接开播"（比如键盘空格）才写 sound:true 补一声。 */
      if (a.kind === 'play' && a.sound === true) sfx(t, 'click', { gain: 0.5 });
    } else if (a.act === 'clock') {
      /* 任务栏时间自己跳走 */
      EV.push({ t: t, kind: 'clock', text: a.text });
    } else if (a.act === 'sfx') {
      /* type 优先：'cough' / 'knock' / 'msg' 等内置提示音；否则按 file 放任意素材 */
      if (a.type) sfx(t, a.type, { gain: a.gain });
      else sfx(t, 'file', { file: a.file, gain: a.gain });
    }
  });

  /* 初始聊天记录（每个聊天窗各自一段历史） */
  CHATS.forEach(function (c) {
    (c.history || []).forEach(function (m) {
      MSGS.push({ t: -1, who: m.who, text: m.text, clock: m.clock || '', win: c.key });
    });
  });
  MSGS.sort(function (a, b) { return a.t - b.t; });

  /* 窗口工厂的插槽内容是按 t 生成的。先按"最终状态"铺一遍 DOM，
     这样下面记原文（ORIG）时能读到完整文字，异常动作才有原文可改。 */
  for (k in WINS) if (WINS[k].frame) WINS[k].frame(1e9);

  /* 异常：记下原文（乱码 / 替换 / 消失都从原文算，才能在时间轴上任意跳帧） */
  ORIG = {};
  EV.forEach(function (e) {
    if (e.kind !== 'garble' && e.kind !== 'rep' && e.kind !== 'drop' && e.kind !== 'flash') return;
    e.items.forEach(function (it) {
      /* 消息 id：第一个聊天窗是 m3，其它（群聊）是 gc-m3 */
      var m = /^(?:[a-z0-9]+-)?m(\d+)$/i.exec(it.id);
      if (m) {                                   /* 聊天消息：原文来自 MSGS，不读 DOM */
        var msg = MSGS[+m[1]];
        ORIG[it.id] = msg ? msg.text : '';
      } else {
        var n = el(it.id);
        ORIG[it.id] = n ? n.textContent : '';
      }
    });
  });

  /* 编码开关的作用对象：页面里的每一个文字节点。
     不用给每个元素手写 data-enc——真实 IE 换编码是整页重排，一个字都跑不掉。
     只有"那边"发的那几段要单独标出来：在它的任意祖先上写 data-enc="rev"，
     这一段就反过来（GB2312 下是乱码，切 UTF-8 才读得出字）。
     原文按"读得出来的那一版"存，两种状态都由它算，所以来回切、跳帧都不会漂。 */
  ENCN = [];
  for (k in WINS) {
    (function (win, root) {
      var pgs = root.querySelectorAll('.pg');
      for (var i = 0; i < pgs.length; i++) {
        var tw = document.createTreeWalker(pgs[i], NodeFilter.SHOW_TEXT, null, false), nd;
        while ((nd = tw.nextNode())) {
          var s = nd.nodeValue;
          if (!s || !/\S/.test(s)) continue;
          var rev = false, p = nd.parentNode;
          while (p && p !== window.document) {
            if (p.getAttribute && p.getAttribute('data-enc') === 'rev') { rev = true; break; }
            p = p.parentNode;
          }
          ENCN.push({ n: nd, o: s, rev: rev, win: win });
        }
      }
    })(k, WINS[k].el);
  }

  /* 镜头关键帧：可写死坐标，也可让引擎按窗口落点 / 某个元素算
     on:'p5' 就是"把镜头对准这个元素"，比手算 dx/dy 靠谱得多 */
  CAM = (cfg.camera || []).map(function (c) {
    var p = { x: DW / 2, y: DH / 2 };
    if (c.cx !== undefined) p = { x: c.cx, y: c.cy };
    else if (c.on) {
      p = pointOf(c.on, stateAt(c.t), c.fx === undefined ? 0.5 : c.fx,
                                    c.fy === undefined ? 0.5 : c.fy);
      p.x += c.dx || 0; p.y += c.dy || 0;
    } else if (c.follow) {
      var w = st[c.follow];
      p = { x: w.x + WINS[c.follow].w / 2, y: w.y + WINS[c.follow].h / 2 };
      p.x += c.dx || 0; p.y += c.dy || 0;
    } else if (c.between) {
      var A = c.between[0], B = c.between[1];
      var ax = st[A].x + WINS[A].w / 2, ay = st[A].y + WINS[A].h / 2;
      var bx = st[B].x + WINS[B].w / 2, by = st[B].y + WINS[B].h / 2;
      p = { x: (ax + bx) / 2 + (c.dx || 0), y: (ay + by) / 2 + (c.dy || 0) };
    }
    return { t: c.t, s: c.s, cx: p.x, cy: p.y, move: c.move, ease: c.ease };
  });
  if (!CAM.length) CAM = [{ t: 0, s: 1, cx: DW / 2, cy: DH / 2 }, { t: cfg.dur, s: 1, cx: DW / 2, cy: DH / 2 }];

  /* 音效时间表：与画面同源，保证音画同步 */
  MSGS.forEach(function (m) { if (m.t > 0 && m.who !== 'me' && m.sound !== false) sfx(m.t, 'msg'); });
  TYPES.forEach(function (ty) {
    ty.keys.forEach(function (kk, i) {
      /* 空格 / 退格用大键音色；其余字母键走 9 种变体轮换 */
      var type = (kk.kind === 'space' || kk.kind === 'bs') ? 'space' : 'key';
      sfx(kk.t, type, { seed: Math.round(kk.t * 1000) + i });
    });
  });
  EV.forEach(function (e, i) {
    if (e.kind === 'click')  sfx(e.t, 'click',  { seed: 200 + i });
    if (e.kind === 'rclick') sfx(e.t, 'rclick', { seed: 200 + i });
  });
  SFX.sort(function (a, b) { return a.t - b.t; });
}

function mouseAt(t) {
  for (var i = 0; i < MOUSE.length - 1; i++) {
    var a = MOUSE[i], b = MOUSE[i+1];
    if (t >= a.t && t <= b.t) {
      var u = (b.t === a.t) ? 1 : (t - a.t) / (b.t - a.t);
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    }
  }
  var l = MOUSE[MOUSE.length - 1]; return { x: l.x, y: l.y };
}

/* 页面滚动量 */
function scrollAt(win, t) {
  var y = 0;
  for (var i = 0; i < SCROLLS.length; i++) {
    var s = SCROLLS[i];
    if (s.win !== win || t < s.t) continue;
    var u = Math.min(1, (t - s.t) / s.dur);
    u = u * u * (3 - 2 * u);
    y += s.by * u;
  }
  return y;
}

/* ============================================================
 * 6. stateAt(t)：从初始状态重放剧本
 * ============================================================ */
function stateAt(t) {
  var st = { __t: t }, k;
  for (k in WINS) st[k] = { open: false, x: 0, y: 0, z: 0, tOpen: -1 };
  for (var i = 0; i < EV.length; i++) {
    var e = EV[i];
    if (e.t > t) continue;
    if (e.kind === 'open') {
      st[e.win].open = true; st[e.win].x = e.x; st[e.win].y = e.y;
      st[e.win].z = e.z; st[e.win].tOpen = e.t;
    } else if (e.kind === 'close') { st[e.win].open = false; }
    else if (e.kind === 'focus') { st[e.win].z = e.z; }
  }
  for (var j = 0; j < DRAGS.length; j++) {
    var d = DRAGS[j];
    if (t >= d.t1) { st[d.win].x = d.end.x; st[d.win].y = d.end.y; }
    else if (t >= d.t0) {
      var m = mouseAt(t);
      st[d.win].x = d.p0.x + (m.x - d.grab.x);
      st[d.win].y = d.p0.y + (m.y - d.grab.y);
    }
  }
  return st;
}

/* 浏览器导航状态：重放历史栈 */
function navAt(t) {
  var b = cfg.browser;
  var hist = [b.home || 'about:blank'], idx = 0, tLoad = -1;
  for (var i = 0; i < NAVS.length; i++) {
    var n = NAVS[i];
    if (n.t > t) break;
    if (n.kind === 'go' || n.kind === 'link') {
      hist = hist.slice(0, idx + 1); hist.push(n.url); idx = hist.length - 1; tLoad = n.t;
    } else if (n.kind === 'back' && idx > 0) { idx--; tLoad = n.t; }
    else if (n.kind === 'forward' && idx < hist.length - 1) { idx++; tLoad = n.t; }
  }
  return { url: hist[idx], tLoad: tLoad, canBack: idx > 0, canForward: idx < hist.length - 1 };
}

/* ============================================================
 * 编码错位 · 真实乱码
 *
 * 这一套片子的核心手法是「IE → 查看 → 编码 → Unicode(UTF-8)」：
 * 同一个开关，让正常世界全变乱码，让"那边"的字变回可读。
 *
 * 所以这里的乱码【不是随机符号】，是字节级的真实错位：
 * 把 UTF-8 的字节流按 GBK 读一遍。浏览器自带的 TextDecoder 就干这个，
 * 不需要码表、不需要联网，且同一段字永远得到同一串结果（确定性）。
 *
 *   有人见过这个女孩吗？急
 *     → 鏈変汉瑙佽繃杩欎釜濂冲鍚楋紵鎬�          ← 真实乱码就长这样
 *   2008-06-07 20:14
 *     → 2008-06-07 20:14                      ← 数字 / 英文 / 标点原样不动
 *
 * 最后一条很关键：原片里乱码中间夹着「2008-11-17」「574120983」这种
 * 一清二楚的数字，就是这个原因。也是观众信"这是真乱码"的凭据。
 *
 * 两个方向都用同一个变换（而不是严格做 U2M / M2U 两套）：
 * 真实世界里 GBK 字节流按 UTF-8 读会烂成一片方框（U+FFFD），
 * 画面上看不清、也不像原片那种"能认出是中文但全是错字"。
 * 导演要的是"字坏了 / 字好了"这两种状态，所以两个方向共用一套错位。
 * ============================================================ */
var _decGbk = null, _mojiCache = Object.create(null);
function moji(str) {
  if (!str) return str;
  var hit = _mojiCache[str];
  if (hit !== undefined) return hit;
  var out;
  try {
    if (!_decGbk) _decGbk = new TextDecoder('gbk');
    out = _decGbk.decode(new TextEncoder().encode(str));
  } catch (e) { out = str; }
  _mojiCache[str] = out;
  return out;
}

/* ---------- 内存垃圾（mem）：原片结尾那几行字的真实来源 ----------
 * 第一集 06:38 起，小雨发来的是「锟斤拷锟斤拷」「烫烫烫烫」「屯屯屯屯」
 * 「鎢賊灤」。这不是随便编的符号，是中文 Windows 上四种确定的坏数据：
 *
 *   0xCC 重复  → 烫   未初始化的栈（VC++ Debug 填 0xCC，int3 断点指令）
 *   0xCD 重复  → 屯   未初始化的堆（Debug CRT 填 0xCD）
 *   EF BF BD   → 锟斤拷  U+FFFD 的 UTF-8 字节被按 GBK 再读一遍
 *   随机高字节 → 鎢賊灤  野指针里随便一段字节被当 GBK 读
 *
 * 所以这四样东西凑在一行里，行内人一眼就能看出"这不是编码错了，
 * 是一段没人写过的内存被当成字符串打印出来了"。这层比任何自造符号都狠。
 * 长度、比例全由 seed 定，同一个 seed 永远是同一行。
 */
function memText(n, seed) {
  if (_decGbk === null) { try { _decGbk = new TextDecoder('gbk'); } catch (e) { _decGbk = false; } }
  if (!_decGbk) return '烫烫烫烫';
  var r = rng(seed | 0 || 1), bytes = [];
  var put = function (b, k) { while (k--) bytes.push(b); };
  while (bytes.length < n * 3) {
    var k = r();
    if (k < 0.34)       put(r() < 0.62 ? 0xCC : 0xCD, 2 + Math.floor(r() * 7));  /* 烫 / 屯 */
    else if (k < 0.62)  put(0xEF, 1), put(0xBF, 1), put(0xBD, 1);                /* 锟斤拷 */
    else if (k < 0.90)  { bytes.push(0x81 + Math.floor(r() * 0x7D), 0x40 + Math.floor(r() * 0xBF)); } /* 野指针 */
    else                bytes.push(0x20);                                        /* 偶尔一个空格 */
  }
  return _decGbk.decode(Uint8Array.from(bytes));
}

/* 某窗口此刻的网页编码（只认最近一次 enc 动作） */
function encAt(win, t) {
  var v = ENC0[win] || 'gbk';
  for (var i = 0; i < EV.length; i++) {
    var e = EV[i];
    if (e.kind === 'enc' && e.win === win && e.t <= t) v = e.to;
  }
  return v;
}

/* 某窗口此刻开着的 IE 菜单：{ open:'view', sub:'enc' } / null */
function menuAt(win, t) {
  var m = null;
  for (var i = 0; i < MENUEV.length; i++) {
    var e = MENUEV[i];
    if (e.win !== win || e.t > t) continue;
    if (!e.open) { m = null; continue; }
    m = { open: e.open, sub: e.sub || null };
  }
  return m;
}

function garble(str, ratio, seed, charset) {
  var r = rng(seed), out = '';
  for (var i = 0; i < str.length; i++) {
    var ch = str[i];
    out += (ch !== ' ' && r() < ratio) ? charset.charAt(Math.floor(r() * charset.length)) : ch;
  }
  return out;
}

/* ---------- 整窗级烂（skin）：外壳也跟着坏 ----------
 * 网页里的字烂，是"这个页面有问题"；标题栏、菜单栏、工具栏一起烂，
 * 才是"这台机器有问题"。后者才是怪谈要的那一层。
 *
 * 原文不缓存：标题 / 地址 / 状态栏每帧都被前面的逻辑重写过，
 * 直接拿"当帧读到的值"当原文就行——换了网页，烂掉的也是新标题。
 * 页面正文（.pg）归编码那套管，聊天消息（.msg）归 garble/rep/drop 管，
 * 这里必须跳过，否则两边抢同一个文字节点，画面会闪。
 */
var SKIN_SKIP = ['pg', 'msg', 'mtext', 'mname', 'mtime', 'cand'];
function skinRoots(win) {
  if (win === 'desk') return [el('icons'), el('tray'), el('start')];
  return WINS[win] ? [WINS[win].el] : [];
}
function skinBlocked(p, root) {
  while (p && p !== root) {
    if (p.nodeType === 1) {
      var tag = p.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      var cl = p.classList;
      if (cl) for (var i = 0; i < SKIN_SKIP.length; i++) if (cl.contains(SKIN_SKIP[i])) return true;
    }
    p = p.parentNode;
  }
  return false;
}
function skinNodes(win) {
  var out = [];
  var roots = skinRoots(win);
  for (var r = 0; r < roots.length; r++) {
    var root = roots[r];
    if (!root) continue;
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false), n;
    while ((n = tw.nextNode())) {
      if (!n.nodeValue || !n.nodeValue.trim()) continue;
      if (skinBlocked(n.parentNode, root)) continue;
      out.push(n);
    }
  }
  return out;
}
/* 扩散顺序：确定性散列（不是 Math.random），同一个节点每一帧都是同一个延迟 */
function skinDelay(i, seed) {
  var x = Math.sin((i + 1) * 12.9898 + seed * 0.7351) * 43758.5453;
  return x - Math.floor(x);
}
/* p=0 原样，p=1 全烂，中间一段一段吃掉。
   moji 不能"一个字一个字"地换：一个汉字的 UTF-8 是 3 字节，GBK 一个码位 2 字节，
   逐字解码必然每次剩半个字节，屏幕上就是一串 �。
   真实的一次错码是"整段按 GBK 重读"，所以这里按"吃掉一截"做：
   一截整段拿去重读、剩下的原样，分界逐帧移动——看起来就是字被从一头啃过去。
   方向按节点序号交替，免得整窗像被同一把尺子量过。 */
function skinPart(str, p, mode, seed, charset, i) {
  if (p <= 0) return str;
  if (mode !== 'moji') return garble(str, p, seed, charset);
  var n = str.length, k = Math.round(n * p);
  if (k >= n) return moji(str);
  if (k <= 0) return str;
  if (i % 2 === 1) return str.slice(0, n - k) + moji(str.slice(n - k));
  return moji(str.slice(0, k)) + str.slice(k);
}
/* 每个文字节点记一份 { o:原文, w:我们上一帧写进去的值 }。
   下一帧如果读到的东西和我们写的不一样，说明是前面的逻辑重写过它了，
   拿新值当原文；一样就还是老原文。
   没有这份记录，静态文字会被"帧帧再烂一次"，几帧之后烂成一团乱码——这是最先踩的坑。 */
var _skinRec = new WeakMap();
function applySkin(win, e, t) {
  if (!e.to && t > e.t + e.spread + e.dur) return;   /* 已经复原干净，别再走一遍 */
  var ns = skinNodes(win);
  for (var i = 0; i < ns.length; i++) {
    var n = ns[i], cur = n.nodeValue;
    var rec = _skinRec.get(n);
    if (!rec || cur !== rec.w) { rec = { o: cur, w: cur }; _skinRec.set(n, rec); }
    var start = e.t + skinDelay(i, e.seed) * e.spread;
    var u = (t - start) / e.dur;
    u = u < 0 ? 0 : (u > 1 ? 1 : u);
    var p = e.to ? u : 1 - u;
    var v = skinPart(rec.o, p, e.mode, e.seed + i * 131, cfg.garbleCharset, i);
    rec.w = v;
    if (cur !== v) n.nodeValue = v;
  }
}
/* 缓动曲线：镜头不是匀速的，起手和收尾都得减速。
   linear 用于"跟拍"（匀速平移）；out 快起慢收，适合"一下推到位"；
   io 两端加减速明显，适合长距离大倍率推拉。默认 smoothstep。 */
function easeCurve(u, kind) {
  if (kind === 'linear') return u;
  if (kind === 'in') return u * u * u;
  if (kind === 'out') { var k = 1 - u; return 1 - k * k * k; }
  if (kind === 'io') return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  return u * u * (3 - 2 * u);
}

/* 关键帧插值。
   a.move：这一段的"运动时长"——写 1.0 就是 1 秒内推到位，剩下时间静止凝视，
   比全程匀速缓推更像真实运镜（推 → 定 → 看）。
   a.ease：这一段用哪条曲线。 */
function lerpTrack(track, t, key) {
  if (!track.length) return key === 's' ? 1 : 0;
  if (t <= track[0].t) return track[0][key];
  for (var i = 0; i < track.length - 1; i++) {
    var a = track[i], b = track[i+1];
    if (t >= a.t && t <= b.t) {
      /* 【默认硬切】这一行前后改过一次，记下来：
       * 原来没写 move 就用 "b.t - a.t" 当过渡时长，于是两个相隔 4 秒的关键帧
       * 会缓慢推 4 秒——那是电影的做法。2008 年的录屏/监控没有摄影机缓推，
       * 要放大就是数码变焦"啪"一下跳过去（后期剪辑也是这个语法）。
       * 缓推反而假，而且把时间吃掉了。
       *
       * 现在：不写 move = 在 b.t 那一帧瞬间到位；要慢推/慢拉才显式写 move（秒）。
       * 切点在 b.t，所以 { t:21.2, s:1.42 } 的意思是"21.2 秒那一下切到 1.42"。 */
      var span = (a.move === undefined) ? 0 : a.move;
      var u;
      if (span > 0) {
        var seg = b.t - a.t;
        if (span > seg) span = seg;
        u = (t - a.t) / span;
        if (u > 1) u = 1;
        u = easeCurve(u, a.ease);
      } else {
        u = (t >= b.t) ? 1 : 0;
      }
      return a[key] + (b[key] - a[key]) * u;
    }
  }
  return track[track.length - 1][key];
}

/* ============================================================
 * 7. 镜头：只算裁切矩形，不碰 DOM
 *    s=1 → 整块 1024×768；s>1 → 裁出 1024/s × 768/s 的小块，后期放大
 * ============================================================ */
function camAt(t) {
  var s  = lerpTrack(CAM, t, 's');
  var cx = lerpTrack(CAM, t, 'cx'), cy = lerpTrack(CAM, t, 'cy');
  var w = DW / s, h = DH / s;
  var x = clamp(cx - w / 2, 0, DW - w);
  var y = clamp(cy - h / 2, 0, DH - h);
  return { s: s, cx: cx, cy: cy, x: x, y: y, w: w, h: h };
}

/* ============================================================
 * 8. renderAt(t)：把 t 时刻的状态画出来（桌面恒为 1024×768 原生栅格）
 * ============================================================ */
var previewCam = true;   /* 预览时用 CSS 模拟镜头；出片时关掉，改由后期裁切 */

function renderAt(t) {
  var st = stateAt(t), k, top = null, zmax = -1, mtop = null;
  for (k in st) {
    if (k === '__t') continue;
    if (!st[k].open) continue;
    if (WINS[k].modal) { if (mtop === null || st[k].z > st[mtop].z) mtop = k; }
    if (st[k].z > zmax) { zmax = st[k].z; top = k; }
  }
  /* 有弹窗时，弹窗才是"激活"的那个；其它窗口一律显示为未激活（XP 真实行为） */
  if (mtop) top = mtop;

  /* 窗口：位置 / 层级 / 开关动画 / 激活态 / 插槽内容 */
  for (k in WINS) {
    var w = st[k], e = WINS[k].el;
    if (!w.open) { e.style.display = 'none'; continue; }
    e.style.display = 'block';
    e.style.left = w.x + 'px'; e.style.top = w.y + 'px';
    e.style.zIndex = 100 + w.z;
    var u = Math.min(1, (t - w.tOpen) / 0.14);
    e.style.opacity = u;
    e.style.transform = 'scale(' + (0.94 + 0.06 * u) + ')';
    e.classList.toggle('inactive', k !== top);
    /* 窗口工厂的逐帧刷新（进度条、逐字吐字、控制台输出等），必须早于异常层 */
    if (WINS[k].frame) WINS[k].frame(t);
  }

  /* 任务栏按钮：随打开的窗口生成（弹窗不占任务栏，和 XP 一致） */
  var tb = '', order = [];
  for (k in WINS) if (st[k].open && !WINS[k].modal) order.push(k);
  order.sort(function (a, b) { return st[a].tOpen - st[b].tOpen; });
  order.forEach(function (key, i) {
    tb += '<div class="tbtn' + (key === top ? ' on' : '') + '" style="left:' + (i * 150) + 'px">' +
          '<img src="' + WINS[key].icon + '">' + esc(WINS[key].title) + '</div>';
  });
  $tbtns.innerHTML = tb;

  /* 输入框：已上屏文字 + 正在敲的拼音 + 光标；敲拼音时下方弹候选条 */
  var activeField = null, activeKey = null;
  TYPES.forEach(function (ty) { if (ty.t <= t) activeField = ty.on; });
  TYPES.forEach(function (ty) {
    if (ty.on !== activeField) return;
    ty.keys.forEach(function (kk) { if (kk.t <= t) activeKey = kk; });
  });
  /* 拼音还没上屏时，字母直接出现在输入框里（真实输入法就是这样），
     候选条只负责给字，不重复显示拼音串。 */
  var composing = (activeKey && (activeKey.kind === 'key' || activeKey.kind === 'bs' || activeKey.kind === 'page')) ? activeKey.py : '';
  var fields = {};
  TYPES.forEach(function (ty) { fields[ty.on] = 1; });
  for (var f in fields) {
    var txt = fieldTextAt(f, t) + (f === activeField ? composing : ''), n = el(f);
    if (!n) continue;
    var caret = (f === activeField) ? '<span class="caret"></span>' : '';
    n.innerHTML = esc(txt) + caret;
  }
  if (composing && activeField && OWNER[activeField] && st[OWNER[activeField]] && st[OWNER[activeField]].open) {
    $ime.style.display = 'block';
    var c = '';
    /* 高亮：正在敲字母时高亮第 1 个（真实输入法的样子）；
       按数字键那一瞬间高亮被选中的那个。 */
    var hi = (activeKey.kind === 'num') ? activeKey.sel : 0;
    activeKey.cand.forEach(function (wd, i) {
      c += '<span class="c' + (i === hi ? ' sel' : '') + '"><span class="n">' + (i + 1) + '</span>' + esc(wd) + '</span>';
    });
    c += '<span class="pg"><i>◀</i><i>▶</i></span>';
    $imecand.innerHTML = c;
    /* 候选条跟光标走：Windows 输入法的候选窗是弹在插入符正下方，
       不是挂在输入框底边上（挂底边会压住窗口底栏按钮）。 */
    var cn = document.querySelector('#' + activeField + ' .caret');
    var dr = $desk.getBoundingClientRect();
    if (cn) {
      var cr = cn.getBoundingClientRect();
      $ime.style.left = Math.round(cr.left - dr.left) + 'px';
      $ime.style.top  = Math.round(cr.bottom - dr.top + 1) + 'px';
    } else {
      var o0 = OFF[activeField], ow0 = st[OWNER[activeField]];
      $ime.style.left = (ow0.x + o0.x + 6) + 'px';
      $ime.style.top  = (ow0.y + o0.y + 24) + 'px';
    }
    var iw = $ime.offsetWidth, dw = $desk.clientWidth;
    if (parseFloat($ime.style.left) + iw > dw - 4) {
      $ime.style.left = Math.max(2, dw - 4 - iw) + 'px';
    }
  } else {
    $ime.style.display = 'none';
  }

  /* 聊天记录：每个聊天窗只画属于自己的消息（共用一个 MSGS，靠 win 分流） */
  CHATS.forEach(function (c, ci) {
    if (!c.win || !st[c.win] || !st[c.win].open) return;
    var html = '';
    /* 系统提示（如"以上是打招呼的内容"）恒在最顶部，所以先拼它 */
    if (c.systemNote) html += '<div class="sysmsg">' + esc(c.systemNote) + '</div>';
    var cnt = 0;
    MSGS.forEach(function (m, mi) {
      if (m.t > t) return;
      if ((m.win || CHATS[0].key) !== c.key) return;
      cnt++;
      /* 群系统消息（"某某 加入本群"）：居中灰字一行，没有昵称时间 */
      if (m.who === 'sys') {
        html += '<div class="sysmsg line">' + esc(m.text) + '</div>';
        return;
      }
      /* 群聊里一条消息的说话人来自 m.from（群名片），私聊就是 me/peer 两态 */
      var name = m.from || c.names[m.who] || '';
      /* id="m<序号>" 让异常动作能点名单条消息：{act:'rep', on:'m3'}
         第二个聊天窗起加前缀（gc-m3），否则两个窗的 m3 会撞车 */
      var mid = (ci === 0 ? 'm' : c.key + '-m') + mi;
      html += '<div class="msg' + (m.who === 'me' ? ' me' : '') + '">' +
                '<div><span class="mname">' + esc(name) + '</span>' +
                '<span class="mtime">' + esc(m.clock) + '</span></div>' +
                '<div class="mtext" id="' + mid + '">' + esc(m.text) + '</div></div>';
    });
    var box = el(c.msgs);
    if (box) box.innerHTML = html;
    /* 底栏「聊天记录(n)」的 n 是当前条数（真实版就是这样显示） */
    var hb = c.hist ? el(c.hist) : null;
    if (hb) hb.textContent = '聊天记录(' + cnt + ')';
  });

  /* 浏览器：地址栏 / 加载中 / 页面内容 / 滚动 / 标题 */
  var b = cfg.browser;
  if (b && st[b.win] && st[b.win].open) {
    var nav = navAt(t);
    var page = (cfg.pages || {})[nav.url];
    /* 正在地址栏打字时，页面保持上一状态（还没回车，不该提前加载） */
    var typingUrl = (activeField === b.urlField);
    var loaded = nav.tLoad < 0 ? !!page : (t >= nav.tLoad + b.loadDelay && !!page);
    if (typingUrl && nav.tLoad < 0) loaded = false;
    var urlEl = el(b.urlField);
    if (urlEl && !typingUrl) urlEl.textContent = nav.url;
    var pgs = document.querySelectorAll('.pg');
    for (var i = 0; i < pgs.length; i++) {
      var pg = pgs[i], isCur = pg.getAttribute('data-url') === nav.url && loaded;
      pg.style.display = isCur ? 'block' : 'none';
      if (isCur) pg.style.transform = 'translateY(' + (-scrollAt(b.win, t)) + 'px)';
    }
    /* 标题只写自己那个 span（<k>-ttext），别碰整个标题栏。
       老剧本写的是 titleSlot:'<k>-title'（整个标题栏），这里兼容一下：
       优先用 -ttext，没有才退回 titleSlot。 */
    var tt = el(b.win + '-ttext') || el(b.titleSlot);
    if (tt) tt.textContent = loaded ? (page.title || WINS[b.win].title) : WINS[b.win].title;
    var sbar = el(b.statusSlot);
    if (sbar) sbar.textContent = loaded ? (page.status || '完毕') : '正在打开网页 ' + nav.url + ' ...';
    if (b.backSlot) el(b.backSlot).classList.toggle('off', !nav.canBack);
    if (b.fwdSlot) el(b.fwdSlot).classList.toggle('off', !nav.canForward);
  }

  /* 乱码 / 替换 / 消失：都只在 ORIG 基础上按 (t - t0)/dur 求值，
     所以任意跳帧、任意重渲都得到同一画面。 */
  EV.forEach(function (e) {
    if (e.t > t) return;
    if (e.kind === 'garble') {
      var g = Math.min(1, (t - e.t) / e.dur);
      e.items.forEach(function (it) {
        var n = el(it.id);
        if (n) n.textContent = garble(ORIG[it.id], g * it.ratio, it.seed, cfg.garbleCharset);
      });
    } else if (e.kind === 'rep') {
      var u = Math.min(1, (t - e.t) / e.dur);
      e.items.forEach(function (it) {
        var n = el(it.id), s = ORIG[it.id] || '';
        var k = Math.floor(s.length * u * it.ratio);
        if (!n) return;
        if (e.from === 'right') n.textContent = s.slice(0, s.length - k) + e.char.repeat(Math.min(k, s.length));
        else n.textContent = e.char.repeat(Math.min(k, s.length)) + s.slice(k);
      });
    } else if (e.kind === 'drop') {
      var v = Math.min(1, (t - e.t) / e.dur);
      e.items.forEach(function (it) {
        var n = el(it.id), s = ORIG[it.id] || '';
        var k = Math.floor(s.length * v * it.ratio);
        if (!n) return;
        n.textContent = (e.from === 'right') ? s.slice(0, s.length - Math.min(k, s.length))
                                             : s.slice(Math.min(k, s.length));
      });
    } else if (e.kind === 'flash') {
      /* 只在那一瞬间是真的，出了窗口就恢复——每帧重算，所以跳帧也不会漏 */
      var inWin = (t >= e.t && t < e.t + e.dur);
      e.items.forEach(function (it) {
        var n = el(it.id), o = ORIG[it.id];
        if (!n || o === undefined) return;
        var v = o;
        if (inWin) v = e.mode === 'blank' ? ''
          : (e.mode === 'garble' ? garble(o, it.ratio, it.seed, cfg.garbleCharset) : moji(o));
        if (n.textContent !== v) n.textContent = v;
      });
    } else if (e.kind === 'shift') {
      /* 条目挪位：只动自己写进去的那次 transform，别把页面的滚动位移抹掉 */
      var shOn = (t >= e.t && t < e.t + e.dur);
      e.items.forEach(function (it) {
        var n = el(it.id);
        if (!n) return;
        if (shOn) { n.style.transform = 'translate(' + e.dx + 'px,' + e.dy + 'px)'; n.__sh = 1; }
        else if (n.__sh) { n.style.transform = ''; n.__sh = 0; }
      });
    }
  });

  /* 编码：页面里每个文字节点跟着当前编码换字。
     瞬时生效，没有过渡——真实 IE 换编码是整页重画。
     "那边"的文字（标了 data-enc="rev"）反过来：只有切到 UTF-8 才读得出字。 */
  var encCache = {};
  ENCN.forEach(function (it) {
    if (encCache[it.win] === undefined) encCache[it.win] = encAt(it.win, t);
    var cur = encCache[it.win];
    var readable = it.rev ? (cur === 'utf8') : (cur === WINS[it.win].enc);
    var v = readable ? it.o : moji(it.o);
    if (it.n.nodeValue !== v) it.n.nodeValue = v;
  });

  /* 整窗级烂：外壳（标题栏 / 菜单 / 工具栏 / 状态栏）跟着一起坏。
     一个窗口同时只有一条 skin 在生效，后开始的盖住先开始的（像真实事件那样）。
     每条 skin 有自己的扩散速度：节点按确定性散列各差 0~spread 秒，
     所以烂是"一点一点爬满"的，不是"啪一下全变"。 */
  if (SKIN.length) {
    /* 每个作用对象找出"最近开始"的那一条：同窗多条时后来的盖住先来的 */
    var per = {}, se, si;
    for (si = 0; si < SKIN.length; si++) {
      se = SKIN[si];
      if (se.t > t) continue;
      if (se.win === 'all') { for (k in WINS) if (!per[k] || se.t >= per[k].t) per[k] = se; }
      else if (!per[se.win] || se.t >= per[se.win].t) per[se.win] = se;
    }
    for (var wk in per) applySkin(wk, per[wk], t);
  }

  /* IE 菜单：展开的栏 / 子菜单高亮，鼠标停在哪项就亮哪项。
     真实 Win32 菜单是这个行为，少了它一眼就假。 */
  var mp0 = mouseAt(t);
  for (k in WINS) {
    var mps = WINS[k].menus;
    if (!mps || !mps.length || !st[k].open) continue;
    var ms = menuAt(k, t);
    for (var mi = 0; mi < mps.length; mi++) {
      var pe = mps[mi].el, nm = mps[mi].name;
      var vis = !!(ms && (nm === ms.open || nm === ms.sub));
      pe.classList.toggle('on', vis);
      /* 菜单栏上那一格（查看(V)）展开时是按下态 */
      var host = pe.parentNode;
      if (host && host.classList && host.classList.contains('m')) host.classList.toggle('act', vis && nm === ms.open);
      if (!vis) continue;
      var items = pe.children;
      for (var ii = 0; ii < items.length; ii++) {
        var it2 = items[ii];
        if (!it2.classList || !it2.classList.contains('iem-i')) continue;
        var rr = rectIn(k, it2, st);
        var hot = rr && mp0.x >= rr.x && mp0.x <= rr.x + rr.w && mp0.y >= rr.y && mp0.y <= rr.y + rr.h;
        it2.classList.toggle('hot', !!hot);
      }
    }
  }
  /* 菜单里的勾：写 data-ck 的是"当前编码"的 radio（七个编码项只亮一个）；
     常亮项（状态栏）没有 data-ck，不动它 */
  var cks = document.querySelectorAll('[data-ck]');
  for (var ci = 0; ci < cks.length; ci++) {
    var ckval = cks[ci].getAttribute('data-ck');
    cks[ci].classList.toggle('on', ckval === encAt(OWNER[cks[ci].id], t));
  }

  /* 任务栏时钟：可以被剧本改到任意时刻（时间戳跳变是最省钱的异常） */
  var ck = el('clock');
  if (ck) {
    var ctext = cfg.clock || '';
    EV.forEach(function (e) { if (e.kind === 'clock' && e.t <= t) ctext = e.text; });
    ck.textContent = ctext;
  }

  /* 托盘网络图标 + 右下角气泡（都是 t 的纯函数：只扫事件表，不记上一帧） */
  var nst = 'off';
  for (var ni = 0; ni < NETEV.length; ni++) if (NETEV[ni].t <= t) nst = NETEV[ni].state;
  var tn = el('traynet');
  if (tn) {
    var blink = (nst === 'dialing') && (Math.floor(t * 4) % 2 === 0);
    var cls = nst === 'on' ? 'on' : (nst === 'dialing' ? (blink ? 'on' : 'off') : 'off');
    if (tn.className !== cls) tn.className = cls;
  }
  var bal = null;
  for (var bi2 = 0; bi2 < BALEV.length; bi2++) {
    var be = BALEV[bi2];
    if (t >= be.t && t < be.t + be.dur) bal = be;
  }
  var $bal = el('balloon');
  if ($bal) {
    if (bal) {
      var bhtml = '<div class="bl-head"><img src="' + esc(bal.icon || 'assets/icons/broadband.png') + '">' +
                  '<b>' + esc(bal.title) + '</b><i class="bl-x"></i></div>' +
                  '<div class="bl-body">' + esc(bal.text) + '</div>';
      if ($bal.dataset.k !== bal.t + '|' + bal.title) { $bal.innerHTML = bhtml; $bal.dataset.k = bal.t + '|' + bal.title; }
      /* 气泡是"弹"出来的：前 0.18 秒从右下角长出来，最后 0.3 秒收回去。
         真实 XP 的气泡也是这么出来的，不是硬切。 */
      var bu = Math.min(1, (t - bal.t) / 0.18), bo = Math.min(1, (bal.t + bal.dur - t) / 0.3);
      var bs = Math.min(bu, bo);
      $bal.style.display = 'block';
      $bal.style.opacity = bs;
      $bal.style.transform = 'translateY(' + ((1 - bs) * 14).toFixed(1) + 'px) scale(' + (0.86 + 0.14 * bs).toFixed(3) + ')';
    } else if ($bal.style.display !== 'none') {
      $bal.style.display = 'none';
    }
  }

  /* 右键菜单 + 桌面刷新（都是 t 的纯函数：只扫事件表，不记上一帧） */
  var ctxOn = null;
  for (var ci2 = 0; ci2 < CTXEV.length; ci2++) {
    var ce = CTXEV[ci2];
    if (t >= ce.t && t < ce.until) ctxOn = ce;
  }
  var $ctx = el('ctx');
  if ($ctx) {
    if (ctxOn) {
      var ckey = ctxOn.kind + '|' + ctxOn.x + '|' + ctxOn.y;
      if ($ctx.dataset.k !== ckey) {
        $ctx.dataset.k = ckey;
        var coffR = CTX_OFF[ctxOn.kind] || {};
        $ctx.innerHTML = CTX_ITEMS[ctxOn.kind].map(function (it) {
          if (it === 'sep') return '<div class="cx-sep"></div>';
          return '<div class="cx-i' + (coffR[it] ? ' off' : '') + '" id="ctx-' + it + '"><span>' +
                 CTX_LABEL[it] + '</span>' + (CTX_SUB[it] ? '<i></i>' : '') + '</div>';
        }).join('');
        $ctx.style.left = ctxOn.x + 'px'; $ctx.style.top = ctxOn.y + 'px';
      }
      $ctx.style.display = 'block';
      /* 鼠标压在哪一项上，那一项就高亮（真实 XP 就是这样）；灰项不高亮 */
      var mpp = mouseAt(t), hot = -1, yy = ctxOn.y + CTX_PAD;
      for (var hi = 0; hi < CTX_ITEMS[ctxOn.kind].length; hi++) {
        var hh = (CTX_ITEMS[ctxOn.kind][hi] === 'sep') ? CTX_SEP_H : CTX_ITEM_H;
        if (CTX_ITEMS[ctxOn.kind][hi] !== 'sep' && !(CTX_OFF[ctxOn.kind] || {})[CTX_ITEMS[ctxOn.kind][hi]] &&
            mpp.x >= ctxOn.x && mpp.x <= ctxOn.x + CTX_W && mpp.y >= yy && mpp.y < yy + hh) hot = hi;
        yy += hh;
      }
      var rows = $ctx.children;
      for (var hj = 0; hj < rows.length; hj++) {
        if (!rows[hj].className || rows[hj].className.indexOf('cx-i') !== 0) continue;
        var base = (rows[hj].className.indexOf('off') >= 0) ? 'cx-i off' : 'cx-i';
        var want = (hj === hot) ? base + ' hot' : base;
        if (rows[hj].className !== want) rows[hj].className = want;
      }
    } else if ($ctx.style.display !== 'none') {
      $ctx.style.display = 'none';
    }
  }
  var refreshing = false;
  for (var rfi = 0; rfi < REFEV.length; rfi++) {
    if (t >= REFEV[rfi].t && t < REFEV[rfi].t + 0.09) refreshing = true;
  }
  var $icons = el('icons');
  if ($icons) {
    var vis = refreshing ? 'hidden' : 'visible';
    if ($icons.style.visibility !== vis) $icons.style.visibility = vis;
  }

  /* 开机：整块屏幕（含任务栏）被 logo / 欢迎屏盖住。
     优先于屏保——还没进桌面，谈不上屏保。 */
  var bt = null;
  for (var bi = 0; bi < BOOTEV.length; bi++) {
    var b = BOOTEV[bi];
    /* 可见区间是 [t0, t0+dur)：t0 已经把 from 减掉了，所以"从第 2.6 秒切进来"
       意味着画面一开始就已经在 logo 中段，而不是先黑 2.6 秒。 */
    if (t >= b.t0 && t < b.t0 + b.dur) bt = b;
  }
  if ($boot) {
    if (bt) {
      if ($boot.style.display !== 'block') $boot.style.display = 'block';
      Boot.draw($bootc, bt, t - bt.t0);
    } else if ($boot.style.display !== 'none') {
      $boot.style.display = 'none';
    }
  }

  /* 屏保：整块屏幕被黑底+管道盖住，鼠标指针同时消失（真实屏保不画光标）。
     每帧重画，画面只跟 (seed, t) 有关，所以跳帧/重渲都一样。 */
  var sson = null;
  for (var ssi = 0; ssi < SSEV.length; ssi++) if (SSEV[ssi].t <= t) sson = SSEV[ssi];
  if ($ss) {
    if (sson && sson.on && !bt) {
      if ($ss.style.display !== 'block') $ss.style.display = 'block';
      ScreenSaver.draw($ssc, sson, t);
    } else if ($ss.style.display !== 'none') {
      $ss.style.display = 'none';
    }
  }

  /* 被点击的元素短暂高亮 */
  var seen = {};
  CLICKS.forEach(function (c) {
    if (seen[c.on]) return;
    seen[c.on] = 1;
    var hit = false;
    CLICKS.forEach(function (c2) { if (c2.on === c.on && t >= c2.t && t < c2.t + 0.16) hit = true; });
    var n = el(c.on);
    if (n) n.classList.toggle('sel', hit);
  });

  /* 鼠标
     光标是系统绘制的，不随画面缩放：出片时后期会把画面裁切放大 s 倍，
     所以这里先按 1/s 缩小，抵消掉放大——否则推近时光标会跟着变大，一眼假。
     位图 64×74 里箭头只占 (0,17)-(35,73)，用 margin 把透明边抵消掉，
     让 transform-origin 落在箭头尖端（图片左上角）上。 */
  var mp = mouseAt(t);
  var cam = camAt(t), cs = 1 / cam.s;
  $cursor.style.transform = 'translate(' + mp.x + 'px,' + mp.y + 'px) scale(' + cs + ')';
  /* 屏保期间不画光标：真实屏保里连指针都是没有的（系统把它藏了）。
     开机期间更没有——那时候系统还没把光标交给用户。 */
  $cursor.style.display = (bt || (sson && sson.on)) ? 'none' : 'block';

  /* 镜头：出片时什么都不做（交给后期裁切）；预览时用 CSS 模拟一下 */
  if (previewCam) {
    var c = cam, kk = 1.40625 * c.s;
    $desk.style.transform = 'translate(' + (720 - kk * (c.x + c.w / 2)) + 'px,' +
                                         (540 - kk * (c.y + c.h / 2)) + 'px) scale(' + kk + ')';
  } else {
    $desk.style.transform = 'none';
  }
}

/* ============================================================
 * 9. 声音：全部用素材里的真实录音（不用合成噪声）
 *
 *   键盘   —— 机械键盘 clicky 包（mechvibes，MIT）切出的 9 种字母键变体，
 *             每次按键按 seed 选一个变体 + 轻微音量起伏，听起来不会像复读机。
 *             空格/回车/退格用大键切片，音调更低更闷，和字母键区分开。
 *   鼠标   —— clicky mouse 包（mechvibes）左右键。
 *   消息   —— 腾讯 QQ 原版 msg.wav（2005 年，六连"嘀"，3.8kHz）。
 *   咳嗽   —— QQ 原版 system.wav（好友上线"咳咳"）。
 *   敲门   —— QQ 原版 Global.wav（三声"咚咚咚"）。
 *   系统   —— Windows XP 原版音效。
 *
 * 剧本可用 { t, act:'sfx', type:'cough' } 单独放咳嗽/敲门等提示音。
 * ============================================================ */
var SOUND = {
  key:   ['键盘/key_a.wav', '键盘/key_b.wav', '键盘/key_c.wav', '键盘/key_d.wav', '键盘/key_e.wav',
          '键盘/key_f.wav', '键盘/key_g.wav', '键盘/key_h.wav', '键盘/key_i.wav'],
  space: '键盘/key_space.wav',
  enter: '键盘/key_enter.wav',
  click: '键盘/mouse_l.wav',
  rclick:'键盘/mouse_r.wav',
  msg:   'QQ/qq_msg.wav',
  cough: 'QQ/qq_cough.wav',
  knock: 'QQ/qq_knock.wav',
  folder:'QQ/qq_folder.wav',
  /* 开窗音色。注意：open 动作已经**不再自动用它**了（真实 XP 开窗无声），
     只有剧本显式写 sound:true 才播。留着是给"这次开窗要响一下"的场合用。 */
  open:  'Windows XP Balloon.wav',
  nav:   'Windows XP Information Bar.wav',
  error: 'Windows XP Error.wav'
};
var GAIN = {
  key: 0.8, space: 0.85, enter: 0.9,
  click: 0.6, rclick: 0.6,
  msg: 0.85, cough: 0.8, knock: 0.75, folder: 0.5,
  open: 0.6, nav: 0.5, error: 0.8
};
var AC = null, pool = {};
function initAudio() { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); }
function sfxFile(e) {
  if (e.type === 'file') return e.file;
  var s = SOUND[e.type];
  if (!s) return null;
  if (typeof s === 'string') return s;
  /* 多变体：按 seed 确定性挑一个，同一帧重渲结果不变 */
  return s[Math.floor(rng((e.seed === undefined ? 1 : e.seed) * 7919 + 13)() * s.length) % s.length];
}
function sfxGain(e) {
  if (e.type === 'file') return e.gain === undefined ? 0.8 : e.gain;
  var g = GAIN[e.type] || 0.6;
  if (e.gain !== undefined) g *= e.gain;                                  /* 剧本可再叠一层增益 */
  if (e.type === 'key' && e.seed !== undefined) g *= 0.82 + rng(e.seed)() * 0.3;   /* 每一下轻重不同 */
  return g;
}
function playSfx(e) {
  var f = sfxFile(e); if (!f) return;
  var a = pool[f];
  if (!a) { a = pool[f] = new Audio((cfg.soundBase || '素材/声音/') + f); a.preload = 'auto'; }
  try {
    var n = a.cloneNode();
    n.volume = clamp(sfxGain(e), 0, 1);
    n.play().catch(function () {});
  } catch (err) {}
}

/* 给导出器用：完整的音效时间表（文件名 + 增益） */
function sfxTable() {
  return SFX.map(function (e) {
    return { t: +e.t.toFixed(4), file: sfxFile(e), gain: +sfxGain(e).toFixed(3) };
  }).filter(function (e) { return !!e.file; });
}

/* ============================================================
 * 10. 播放器
 * ============================================================ */
var degrade = false, cur = 0, playing = false, lastT = -1;
function applyDegrade() {
  $stage.style.filter = degrade ? 'contrast(1.08) saturate(1.15) blur(0.6px)' : 'none';
  el('fx').textContent = '降质：' + (degrade ? '开' : '关');
}
function frame(t) {
  cur = t;
  renderAt(t);
  el('seek').value = t;
  el('tt').textContent = t.toFixed(2) + ' / ' + cfg.dur.toFixed(2);
}
function tick() {
  if (!playing) return;
  var t = cur + 1 / 60;
  if (t >= cfg.dur) { t = cfg.dur; playing = false; el('play').textContent = '播放'; }
  SFX.forEach(function (e) { if (e.t > lastT && e.t <= t) playSfx(e); });
  lastT = t; frame(t);
  if (playing) requestAnimationFrame(tick);
}
function play()  { initAudio(); playing = true; lastT = cur - 0.001; el('play').textContent = '暂停'; tick(); }
function pause() { playing = false; el('play').textContent = '播放'; }

function fit() {
  var W = document.documentElement.clientWidth || window.innerWidth;
  var H = document.documentElement.clientHeight || window.innerHeight;
  var barH = (el('bar').style.display === 'none') ? 0 : 44;
  var k = Math.min(W / 1440, (H - barH) / 1080);
  $stage.style.transform = 'translate(' + ((W - 1440 * k) / 2) + 'px,' + ((H - barH - 1080 * k) / 2) + 'px) scale(' + k + ')';
}

/* ============================================================
 * 11. 启动
 * ============================================================ */
window.DesktopEngine = {
  start: function (episode) {
    cfg = episode;
    WINS = {}; OWNER = {}; OFF = {};
    ctxReset();
    buildDOM();
    measure();
    build();

    el('gate').addEventListener('click', function () { el('gate').style.display = 'none'; play(); });
    el('play').addEventListener('click', function () { playing ? pause() : play(); });
    el('seek').addEventListener('input', function () { pause(); frame(parseFloat(this.value)); });
    el('fx').addEventListener('click', function () { degrade = !degrade; applyDegrade(); frame(cur); });
    window.addEventListener('resize', fit);

    /* 千千静听此刻的状态：第几首 / 播到第几秒 / 在不在放。
       每次都从事件表从头累加，不存"上一帧的进度"——确定性铁律：
       画面只能由 (剧本, t) 决定，所以直接跳到第 40 秒和逐帧走到第 40 秒必须一样。 */
    window.TTState = function (t) {
      var pos = 0, since = 0, on = false, idx = 0;
      for (var i = 0; i < TTEV.length; i++) {
        var e = TTEV[i];
        if (e.t > t) break;
        if (on) pos += (e.t - since);
        since = e.t;
        if (e.idx !== null) idx = e.idx;
        if (e.kind === 'play') {
          on = true;
          if (e.seek !== undefined) pos = e.seek;
        } else if (e.kind === 'pause') {
          on = false;
        } else if (e.kind === 'stop') {
          on = false; pos = 0;
        }
      }
      if (on) pos += (t - since);
      return { idx: idx, pos: Math.max(0, pos), playing: on };
    };

    /* 拨号进度：u 从 0 到 1，三步各占一段。 */
    window.DIALState = function (t) {
      for (var i = DIALEV.length - 1; i >= 0; i--) {
        var e = DIALEV[i];
        if (e.t <= t) return { u: Math.min(1, (t - e.t0) / e.dur), dur: e.dur, started: true };
      }
      return { u: 0, dur: 0, started: false };
    };

    window.renderAt = renderAt;
    window.camAt = camAt;
    window.mouseAt = mouseAt;   /* 工具用：查某一时刻鼠标在哪 */
    window.sfxTable = sfxTable;
    window.__keys = function () {              /* 打字时间表，给截图脚本挑帧用 */
      var out = [];
      TYPES.forEach(function (ty) { ty.keys.forEach(function (k) { out.push({ t: k.t, on: ty.on, kind: k.kind, py: k.py }); }); });
      return out;
    };
    /* 出片模式：隐藏控件、桌面按 1024×768 原生栅格、不做任何镜头变换 */
    window.__shot = function () {
      el('gate').style.display = 'none';
      el('bar').style.display = 'none';
      $stage.style.transform = 'none';
      previewCam = false;
      $desk.style.transform = 'none';
    };
    window.__debug = { types: TYPES, drags: DRAGS, events: EV, cam: CAM, mouse: MOUSE,
                       navs: NAVS, scrolls: SCROLLS, msgs: MSGS, sfx: SFX, orig: ORIG,
                       point: pointOf, state: stateAt, off: OFF, owner: OWNER, chats: CHATS,
                       menus: MENUEV, encs: ENCN, skins: SKIN, sss: SSEV, boots: BOOTEV,
                       tt: TTEV, dial: DIALEV, net: NETEV, balloons: BALEV,
                       ctx: CTXEV, refresh: REFEV,
                       mem: memText, moji: moji };

    fit();
    frame(0);
  }
};
})();
