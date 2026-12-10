/* ============================================================
 * 桌面引擎 · 核心
 *
 * 框架 = 一套"鼠标动作 → 画面"的状态机。剧本只是动作数据。
 *
 * 剧本可用的动作（episodes/*.js 里的 script 数组）：
 *   { t, act:'open',   win, x, y }            窗口出现
 *   { t, act:'close',  win }                  窗口关闭
 *   { t, act:'dbl',    on }                   双击某元素（通常用来打开窗口/聊天）
 *   { t, act:'click',  on }                   单击某元素（若是链接则跳转；若是发送键则发出消息）
 *   { t, act:'drag',   win, dur, to:{x,y} }   按住标题栏拖动窗口
 *   { t, act:'type',   on, segs:[...] }       在输入框里打字（自动走输入法）
 *   { t, act:'key',    key:'enter' }          按键（回车 = 地址栏跳转）
 *   { t, act:'scroll', win, by, dur }         滚动页面
 *   { t, act:'back'|'forward', win }          浏览器后退/前进
 *   { t, act:'msg',    who, text, clock }     聊天窗口收到一条消息
 *   { t, act:'garble', win, dur, items }      页面文字"坏掉"
 *   { t, act:'sfx',    type, gain }           放一个内置提示音：cough 咳嗽 / knock 敲门 / msg 滴滴
 *   { t, act:'sfx',    file, gain }           放素材里的任意一个音效文件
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

/* 桌面逻辑栅格：原片就是这个尺寸，成片 1440×1080 = 1024×768 × 1.40625 */
var DW = 1024, DH = 768;

var cfg = null;
var WINS  = {};   /* 窗口 key -> {el, title, icon, w, h} */
var OWNER = {};   /* 可操作元素 id -> 所属窗口 key 或 'desk' */
var OFF   = {};   /* 元素 id -> 相对所属窗口左上角的 {x,y,w,h,inPage} */
var MOUSE = [], EV = [], DRAGS = [], CAM = [], SFX = [], ORIG = {}, CLICKS = [];
var TYPES = [], NAVS = [], SCROLLS = [], MSGS = [], CLEARS = [];
var $desk, $stage, $cursor, $ime, $imepy, $imecand, $tbtns;

/* ============================================================
 * 1. 搭 DOM：外壳 + 图标 + 窗口 + 任务栏 + 指针 + 播放器
 * ============================================================ */
function buildDOM() {
  document.body.innerHTML =
    '<div id="stage"><div id="desk">' +
      '<div id="wall" style="background-image:url(' + cfg.wallpaper + ')"></div>' +
      '<div id="icons"></div>' +
      '<div id="wins"></div>' +
      '<div id="ime"><div class="cand" id="imecand"></div></div>' +
      '<div id="taskbar">' +
        '<div id="start"><img src="' + cfg.startIcon + '">开始</div>' +
        '<div id="quick"></div>' +
        '<div id="tbtns"></div>' +
        '<div id="tray"></div>' +
      '</div>' +
      /* 光标：用真实 XP 箭头位图（assets/icons/cursor.png）。
         原图 64×74，箭头实际只占 (0,17)-(35,73)，即 36×57（2 倍放大版）。
         这里按 1/2 缩回标准尺寸，transform-origin 定在箭头尖端。 */
      '<div id="cursor"><img src="assets/icons/cursor.png"></div>' +
    '</div></div>' +
    '<div id="gate"><div style="font-size:18px">' + esc(cfg.title || '试片') + '</div>' +
      '<div>窗口位置由鼠标动作算出 · 点击任意处播放</div>' +
      '<div style="font-size:12px;color:#888">预览里的镜头是清晰版；成片的镜头是后期裁切放大，会变糊（与原片一致）</div></div>' +
    '<div id="bar"><button id="play">播放</button>' +
      '<input type="range" id="seek" min="0" max="' + cfg.dur + '" step="0.02" value="0">' +
      '<span id="tt"></span><button id="fx">降质：关</button></div>';

  $desk = el('desk'); $stage = el('stage'); $cursor = el('cursor');
  $ime = el('ime'); $imepy = el('imepy'); $imecand = el('imecand'); $tbtns = el('tbtns');

  var ic = '';
  cfg.icons.forEach(function (o) {
    ic += '<div class="icol" id="' + o.id + '" style="left:' + o.x + 'px;top:' + o.y + 'px">' +
          '<img src="' + o.img + '"><span>' + esc(o.label) + '</span></div>';
    OWNER[o.id] = 'desk';
  });
  el('icons').innerHTML = ic;

  /* 窗口：标题栏由引擎生成，内容由皮肤（apps.js）提供 */
  for (var k in cfg.windows) {
    var w = cfg.windows[k];
    var d = document.createElement('div');
    d.className = 'window qwin';
    d.id = k + '-win';
    if (w.w) d.style.width = w.w + 'px';
    if (w.h) d.style.height = w.h + 'px';
    d.innerHTML =
      '<div class="title-bar" id="' + k + '-title">' +
        '<div class="title-bar-text" id="' + k + '-titletext">' + esc(w.title) + '</div>' +
        '<div class="title-bar-controls">' +
          '<button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button>' +
        '</div></div>' +
      '<div class="window-body">' + w.html + '</div>';
    el('wins').appendChild(d);
    WINS[k] = { el: d, title: w.title, icon: w.icon };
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
  /* 浏览器里的所有页面都要摊开，否则量不到页面里的链接 */
  var pgs = document.querySelectorAll('.pg');
  for (var i = 0; i < pgs.length; i++) { pgs[i].style.display = 'block'; pgs[i].style.transform = 'none'; }

  for (var id in OWNER) {
    var root = OWNER[id] === 'desk' ? $desk : WINS[OWNER[id]].el;
    var rd = root.getBoundingClientRect(), r = el(id).getBoundingClientRect();
    OFF[id] = {
      x: r.left - rd.left, y: r.top - rd.top, w: r.width, h: r.height,
      inPage: !!el(id).closest('.pg')
    };
  }
  for (k in WINS) { WINS[k].w = WINS[k].el.offsetWidth; WINS[k].h = WINS[k].el.offsetHeight; }

  for (k in WINS) WINS[k].el.style.display = 'none';
  for (var j = 0; j < pgs.length; j++) pgs[j].style.display = 'none';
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
  var gap = a.gap || [0.11, 0.09], cgap = a.commitGap || [0.17, 0.08];
  var burst = 0, nextPause = 4 + Math.floor(r() * 4);
  var typoRate = a.typo === undefined ? 0.07 : a.typo;

  function tick(extra) {
    t += gap[0] + r() * gap[1] + (extra || 0);
    burst++;
    if (burst >= nextPause) {           /* 想一下 */
      t += 0.22 + r() * 0.3; burst = 0; nextPause = 4 + Math.floor(r() * 5);
    }
  }

  (a.segs || []).forEach(function (s) {
    if (s.raw !== undefined) {                       /* 原文：逐字符敲，不出候选条 */
      for (var i = 0; i < s.raw.length; i++) {
        keys.push({ t: t, kind: 'raw', ch: s.raw.charAt(i) });
        tick();
      }
    } else {                                         /* 拼音：敲字母出候选条，空格上屏 */
      for (var j = 1; j <= s.py.length; j++) {
        var p = s.py.slice(0, j);
        /* 偶尔敲错一个字母，停顿后退格 */
        if (j > 1 && j < s.py.length && r() < typoRate) {
          var wrong = s.py.charAt(j - 1) === 'n' ? 'm' : 'n';
          keys.push({ t: t, kind: 'key', py: p + wrong, cand: (a.dict || {})[p + wrong] || [] });
          t += 0.2 + r() * 0.12;
          keys.push({ t: t, kind: 'bs', py: p, cand: (a.dict || {})[p] || [] });
          t += 0.1 + r() * 0.06;
        }
        keys.push({ t: t, kind: 'key', py: p, cand: (a.dict || {})[p] || [] });
        tick();
      }
      keys.push({ t: t, kind: 'space', commit: s.ch });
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

  MOUSE = [{ t: 0, x: cur.x, y: cur.y }];
  EV = []; DRAGS = []; CLICKS = []; TYPES = []; NAVS = []; SCROLLS = []; MSGS = []; SFX = []; CLEARS = [];

  /* 走一段路：到达后留一点"犹豫"再动手 */
  function travel(pt, tArrive, dur, opts) {
    dur = dur || 0.45;
    var t0 = Math.max(lastT, tArrive - dur);
    MOUSE.push({ t: t0, x: cur.x, y: cur.y });
    pushPath(cur, pt, t0, tArrive, 7000 + (seq++) * 131, opts);
    cur = { x: pt.x, y: pt.y }; lastT = tArrive;
  }
  function clickAt(on, t) {
    travel(pointOf(on, st, 0.5, 0.5), t - 0.09, 0.5);
    EV.push({ t: t, kind: 'click', on: on });
    CLICKS.push({ t: t, on: on });
  }
  function sfx(t, type, extra) {
    var e = { t: t, type: type };
    if (extra) for (var p in extra) e[p] = extra[p];
    SFX.push(e);
  }

  (cfg.script || []).forEach(function (a) {
    var t = a.t;
    /* after:'<输入框id>' → 等这个框打完最后一个键再动手（剧本不用手算时刻） */
    if (a.after) {
      var te = t;
      TYPES.forEach(function (ty) { if (ty.on === a.after) te = Math.max(te, ty.tEnd); });
      t = te + (a.delay === undefined ? 0.25 : a.delay);
    }
    if (a.act === 'dbl' || a.act === 'click') {
      clickAt(a.on, t);
      if (a.act === 'dbl') clickAt(a.on, t + 0.13);

      /* 单击链接 → 跳转 */
      var e = el(a.on);
      var href = a.href || (e && e.getAttribute && e.getAttribute('data-href'));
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
      if (cfg.chat && a.on === cfg.chat.send) {
        MSGS.push({ t: t + 0.06, who: 'me', text: fieldTextAt(cfg.chat.input, t), clock: a.clock || '' });
        CLEARS.push({ t: t + 0.06, field: cfg.chat.input });
      }
    } else if (a.act === 'open') {
      z++;
      st[a.win].open = true; st[a.win].x = a.x; st[a.win].y = a.y;
      st[a.win].z = z; st[a.win].tOpen = t;
      EV.push({ t: t, kind: 'open', win: a.win, x: a.x, y: a.y, z: z });
      sfx(t, 'open');
    } else if (a.act === 'close') {
      st[a.win].open = false;
      EV.push({ t: t, kind: 'close', win: a.win });
    } else if (a.act === 'drag') {
      var grab = pointOf(a.win + '-title', st);
      travel(grab, t - 0.06, 0.5);
      var p0 = { x: st[a.win].x, y: st[a.win].y };
      var dest = { x: grab.x + (a.to.x - p0.x), y: grab.y + (a.to.y - p0.y) };
      var t1 = t + a.dur;
      MOUSE.push({ t: t, x: grab.x, y: grab.y });
      /* 拖动是"按住走"，没有过冲，弧度也小 */
      pushPath(grab, dest, t, t1, 9000 + (seq++) * 137, { over: 0, arc: 0.4 });
      cur = { x: dest.x, y: dest.y }; lastT = t1;
      z++;
      DRAGS.push({ win: a.win, t0: t, t1: t1, p0: p0, grab: grab, end: { x: a.to.x, y: a.to.y } });
      EV.push({ t: t, kind: 'focus', win: a.win, z: z });
      st[a.win].x = a.to.x; st[a.win].y = a.to.y; st[a.win].z = z;
    } else if (a.act === 'type') {
      clickAt(a.on, t - 0.08);                       /* 先点进输入框 */
      var g = genKeys(a, t);
      TYPES.push({ t: t, on: a.on, keys: g.keys, tEnd: g.tEnd });
      lastT = Math.max(lastT, g.tEnd);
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
      MSGS.push({ t: t, who: a.who, text: a.text, clock: a.clock || '', sound: a.sound });
    } else if (a.act === 'garble') {
      EV.push({ t: t, kind: 'garble', win: a.win, dur: a.dur, items: a.items });
      if (a.sound !== false) sfx(t, 'error');
    } else if (a.act === 'sfx') {
      /* type 优先：'cough' / 'knock' / 'msg' 等内置提示音；否则按 file 放任意素材 */
      if (a.type) sfx(t, a.type, { gain: a.gain });
      else sfx(t, 'file', { file: a.file, gain: a.gain });
    }
  });

  /* 初始聊天记录 */
  (cfg.chat ? (cfg.chat.history || []) : []).forEach(function (m) {
    MSGS.push({ t: -1, who: m.who, text: m.text, clock: m.clock || '' });
  });
  MSGS.sort(function (a, b) { return a.t - b.t; });

  /* 乱码：记下原文 */
  ORIG = {};
  EV.forEach(function (e) {
    if (e.kind !== 'garble') return;
    e.items.forEach(function (it) { var n = el(it.id); ORIG[it.id] = n ? n.textContent : ''; });
  });

  /* 镜头关键帧：可写死坐标，也可让引擎按窗口落点算 */
  CAM = (cfg.camera || []).map(function (c) {
    var p = { x: DW / 2, y: DH / 2 };
    if (c.cx !== undefined) p = { x: c.cx, y: c.cy };
    else if (c.follow) {
      var w = st[c.follow];
      p = { x: w.x + WINS[c.follow].w / 2, y: w.y + WINS[c.follow].h / 2 };
    } else if (c.between) {
      var A = c.between[0], B = c.between[1];
      var ax = st[A].x + WINS[A].w / 2, ay = st[A].y + WINS[A].h / 2;
      var bx = st[B].x + WINS[B].w / 2, by = st[B].y + WINS[B].h / 2;
      p = { x: (ax + bx) / 2 + (c.dx || 0), y: (ay + by) / 2 + (c.dy || 0) };
    }
    return { t: c.t, s: c.s, cx: p.x, cy: p.y };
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
  EV.forEach(function (e, i) { if (e.kind === 'click') sfx(e.t, 'click', { seed: 200 + i }); });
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

function garble(str, ratio, seed, charset) {
  var r = rng(seed), out = '';
  for (var i = 0; i < str.length; i++) {
    var ch = str[i];
    out += (ch !== ' ' && r() < ratio) ? charset.charAt(Math.floor(r() * charset.length)) : ch;
  }
  return out;
}
function lerpTrack(track, t, key) {
  for (var i = 0; i < track.length - 1; i++) {
    var a = track[i], b = track[i+1];
    if (t >= a.t && t <= b.t) {
      var u = (b.t === a.t) ? 1 : (t - a.t) / (b.t - a.t);
      u = u * u * (3 - 2 * u);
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
  var st = stateAt(t), k, top = null, zmax = -1;
  for (k in st) if (k !== '__t' && st[k].open && st[k].z > zmax) { zmax = st[k].z; top = k; }

  /* 窗口：位置 / 层级 / 开关动画 / 激活态 */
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
  }

  /* 任务栏按钮：随打开的窗口生成 */
  var tb = '', order = [];
  for (k in WINS) if (st[k].open) order.push(k);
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
  var composing = (activeKey && (activeKey.kind === 'key' || activeKey.kind === 'bs')) ? activeKey.py : '';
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
    activeKey.cand.forEach(function (wd, i) {
      c += '<span class="c' + (i === 0 ? ' sel' : '') + '"><span class="n">' + (i + 1) + '</span>' + esc(wd) + '</span>';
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

  /* 聊天记录 */
  if (cfg.chat && st[cfg.chat.win] && st[cfg.chat.win].open) {
    var html = '';
    /* 系统提示（如"以上是打招呼的内容"）恒在最顶部，所以先拼它 */
    if (cfg.chat.systemNote) html += '<div class="sysmsg">' + esc(cfg.chat.systemNote) + '</div>';
    MSGS.forEach(function (m) {
      if (m.t > t) return;
      html += '<div class="msg' + (m.who === 'me' ? ' me' : '') + '">' +
                '<div><span class="mname">' + esc(cfg.chat.names[m.who]) + '</span>' +
                '<span class="mtime">' + esc(m.clock) + '</span></div>' +
                '<div class="mtext">' + esc(m.text) + '</div></div>';
    });
    var box = el(cfg.chat.msgs);
    if (box) box.innerHTML = html;
    /* 底栏「聊天记录(n)」的 n 是当前条数（真实版就是这样显示） */
    var hb = el('chat-hist'), nmsg = 0;
    MSGS.forEach(function (m) { if (m.t <= t) nmsg++; });
    if (hb) hb.textContent = '聊天记录(' + nmsg + ')';
    var sb = el(cfg.chat.send);
    if (sb && cfg.chat.sendHitAt !== undefined) sb.classList.toggle('hit', t >= cfg.chat.sendHitAt && t < cfg.chat.sendHitAt + 0.12);
  }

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
    var tt = el(b.titleSlot);
    if (tt) tt.textContent = loaded ? (page.title || WINS[b.win].title) : WINS[b.win].title;
    var sbar = el(b.statusSlot);
    if (sbar) sbar.textContent = loaded ? (page.status || '完毕') : '正在打开网页 ' + nav.url + ' ...';
    if (b.backSlot) el(b.backSlot).classList.toggle('off', !nav.canBack);
    if (b.fwdSlot) el(b.fwdSlot).classList.toggle('off', !nav.canForward);
  }

  /* 乱码 */
  EV.forEach(function (e) {
    if (e.kind !== 'garble' || e.t > t) return;
    var g = Math.min(1, (t - e.t) / e.dur);
    e.items.forEach(function (it) {
      var n = el(it.id);
      if (n) n.textContent = garble(ORIG[it.id], g * it.ratio, it.seed, cfg.garbleCharset);
    });
  });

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
  var cur = camAt(t), cs = 1 / cur.s;
  $cursor.style.transform = 'translate(' + mp.x + 'px,' + mp.y + 'px) scale(' + cs + ')';

  /* 镜头：出片时什么都不做（交给后期裁切）；预览时用 CSS 模拟一下 */
  if (previewCam) {
    var c = cur, kk = 1.40625 * c.s;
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
    buildDOM();
    measure();
    build();

    el('gate').addEventListener('click', function () { el('gate').style.display = 'none'; play(); });
    el('play').addEventListener('click', function () { playing ? pause() : play(); });
    el('seek').addEventListener('input', function () { pause(); frame(parseFloat(this.value)); });
    el('fx').addEventListener('click', function () { degrade = !degrade; applyDegrade(); frame(cur); });
    window.addEventListener('resize', fit);

    window.renderAt = renderAt;
    window.camAt = camAt;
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
    window.__debug = { types: TYPES, drags: DRAGS, events: EV, cam: CAM, mouse: MOUSE, navs: NAVS, scrolls: SCROLLS, msgs: MSGS, sfx: SFX };

    fit();
    frame(0);
  }
};
})();
