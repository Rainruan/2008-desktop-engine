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
var PAGE_OFF = {}; /* URL -> 页面内元素偏移，同一控件可出现在多个页面版本中 */
var MOUSE = [], EV = [], DRAGS = [], CAM = [], SFX = [], ORIG = {}, CLICKS = [];
var TYPES = [], NAVS = [], SCROLLS = [], MSGS = [], CLEARS = [];
var ACTIONS = [];
/* 文字选中：{ t, field, a, b } —— a/b 是字符下标（b=-1 表示到结尾）。
   引擎只记"哪一段被选中"，怎么画由皮肤决定（输入框 / 记事本文本区都读它）。 */
var SELS = [];
/* 剪贴板：{ t, text } —— 只记文本。Ctrl+C 不发声，但它改变后面所有粘贴的结果，
   所以它和击键一样必须是事件表里的一条，不能是"当前变量"。 */
var CLIPS = [];
/* 最小化：{ t, win, min } —— min:true 收起，false 还原。
   和"关窗"不同：关掉的窗口不出现在任务栏，最小化的还在那儿（凹着）。 */
var MINEV = [];
/* 任务栏未读闪烁：{ t0, t1, win } —— XP 的消息提醒就是任务栏按钮一闪一闪。 */
var FLASHEV = [];
/* 地址栏历史下拉：{ t, win, on } */
var HISTEV = [];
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
var BLKEV = [];   /* 全黑：{ t, dur } —— 切黑场/收黑场，盖住整块屏幕连光标一起 */
var CAMEV = [];   /* 剧本里插的镜头关键帧：{ t, s, on|follow|cx,cy, move, ease } */
/* 过程轨道（"一件事一直在发生"，和"一件事发生了"相对）：
 *   { t, id, segs:[{ dur, p:[a,b]|n, sp:[a,b]|n, st }], endSt }
 * 语义：segs 按 dur 顺序累加，段内线性；任意 t 从 t0 重算。
 * 不占游标——剧本写完它就能接着写别的动作（人在打字，下载还在跑）。
 * 这是全片"慢"的来源：进度、加载、转速、剩余时间，都该走这条。
 * 已经有的 TTEV（播放）是同一类东西的特例，没动它——12 集在跑，别拆。 */
var PROC = [];    /* 启动时刻表（只记"从哪一刻起是哪套分段"） */
var AMBEV = [];   /* 环境底层声：{ t, file, gain, loopTo } —— 风扇/硬盘/电流，铺满不占游标 */
/* 虚拟文件系统。
 *
 * 为什么非有不可：桌面电影里最狠的一招是"两个窗口对同一个东西说法不一样"——
 * 迅雷说这个文件 700 MB、D 盘里那个文件夹说 0 字节。如果两处各写各的字符串，
 * 那就只是两块不相关的字；只有它们读的是同一条记录，矛盾才成立。
 *
 * 表在 cfg.fs 里声明，全部平铺成 id -> 记录（不做嵌套树，好改）：
 *   fs: {
 *     'd:'    : { type:'dir',  parent:'',      name:'本地磁盘 (D:)', icon:'mycomputer.png',
 *                 sizeText:'20.0 GB', kind:'本地磁盘' },
 *     'd:bk'  : { type:'dir',  parent:'d:',    name:'备份', icon:'folder.png', sum:true },
 *     'd:bk:v': { type:'file', parent:'d:bk',  name:'2007-08-15 毕业晚会.avi',
 *                 size: 734003200, icon:'file_avi.png', kind:'AVI 视频' }
 *   }
 *
 * 两条特殊规则：
 *   sum:true  —— 目录大小自动汇总子项（属性框显示"0 字节"靠这个）
 *   at        —— 这一项从第几秒起才归这个目录（新建、拷进来）
 *
 * 记录可以被剧本改（{act:'fs', id, set}）或删（{act:'fsdel', id}）。
 * 求值走 fsRec(id,t) —— 和 procAt 一样是纯函数，任意跳帧都算得对。
 * 所有窗口都通过 fsRec 读同一份数据，所以改完下一帧全都跟着变。 */
var FSEV = [];    /* 文件系统事件：{ t, id, set:{...} } 或 { t, id, del:true } */
var FS0  = null;  /* cfg.fs 的原始副本（reset 时重装） */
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
/* 弹一个菜单出来。rclick 和 ctx{items} 共用这一份——
   菜单怎么排（items 解析、贴边）、怎么记事件，只写一次。 */
function pushCtx(a, t, pt) {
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
    x: Math.max(2, Math.min(pt.x, DW - CTX_W - 2)),
    y: Math.max(2, Math.min(pt.y, DH - 34 - ctxHeight(ck))),
    until: a.until === undefined ? 1e9 : a.until
  });
  return ck;
}
var $desk, $stage, $cursor, $ime, $imepy, $imecand, $tbtns, $ss, $ssc, $boot, $bootc, $blk;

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
      /* 全黑：切黑场用。压在开机上面——黑场是"什么都关掉了"，连开机画面都不该有 */
      '<div id="black"><div id="crtline"></div></div>' +
    '</div></div>' +
    '<div id="gate"><div style="font-size:18px">' + esc(cfg.title || '试片') + '</div>' +
      '<div>窗口位置由鼠标动作算出 · 点击任意处播放</div>' +
      '<div style="font-size:12px;color:#888">预览里的镜头是清晰版；成片的镜头是后期裁切放大，会变糊（与原片一致）</div></div>' +
    '<div id="bar"><button id="play">播放</button>' +
      '<input type="range" id="seek" aria-label="预览进度" min="0" max="' + cfg.dur + '" step="any" value="0">' +
      '<span id="tt"></span>' +
      '<button id="prev-frame" title="后退 1/30 秒">上一帧</button>' +
      '<button id="next-frame" title="前进 1/30 秒">下一帧</button>' +
      '<input id="jump-time" type="text" aria-label="跳转时间" placeholder="秒或分:秒" title="输入秒数或分:秒，按回车跳转">' +
      '<button id="jump">跳转</button><button id="fx">降质：关</button></div>';

  $desk = el('desk'); $stage = el('stage'); $cursor = el('cursor');
  $ss = el('ss'); $ssc = el('ssc');
  $boot = el('boot'); $bootc = el('bootc');
  $blk = el('black');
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
    /* chrome:false = 无边框窗口。桌面悬浮条（迅雷那个小条）、贴片式提示都用它——
       它没有标题栏、不占任务栏、也不能拖（真机上那些条只能按它的方式挪）。 */
    var noChrome = (w.chrome === false);
    d.className = 'window qwin' + (noChrome ? ' nochrome' : '') + (w.cls ? ' ' + w.cls : '');
    d.id = k + '-win';
    if (w.w) d.style.width = w.w + 'px';
    if (w.h) d.style.height = w.h + 'px';
    d.innerHTML = (noChrome ? '' :
      '<div class="title-bar" id="' + k + '-title">' +
        '<div class="title-bar-text" id="' + k + '-titletext">' +
          (w.titleIcon ? '<img src="' + w.titleIcon + '">' : '') +
          /* 标题文字单独一个 span：换网页要改的是这几个字，不是整个标题栏。
             以前浏览器皮肤把 titleSlot 写成 '<k>-title'（整个标题栏），
             textContent 一写就把最小化/最大化/关闭三个按钮连图标一起抹掉——
             ep01 / ep_enc 的 IE 窗口一直是没有标题栏按钮的。 */
          '<span class="ttext" id="' + k + '-ttext">' + esc(w.title) + '</span></div>' +
        '<div class="title-bar-controls">' +
          /* 三个按钮都要有 id：最小化现在能真的收起窗口（剧本写 act:'min'，
             引擎自己把鼠标移到这里点一下），所以它必须可被 pointOf 量到。 */
          '<button aria-label="Minimize" id="' + k + '-min"></button>' +
          '<button aria-label="Maximize" id="' + k + '-max"></button>' +
          /* 标题栏的 × 也认 data-close：剧本可以点它关窗 */
          '<button aria-label="Close" id="' + k + '-x" data-close="' + k + '"></button>' +
        '</div></div>') +
      '<div class="window-body">' + w.html + '</div>';
    el('wins').appendChild(d);
    WINS[k] = { el: d, title: w.title, titleTexts: w.titleTexts || null,
                icon: w.icon, modal: !!w.modal, frame: w.frame || null,
                /* 无边框窗口默认不占任务栏，但皮肤类窗口（千千）要留标签，传 task:true */
                noTask: noChrome ? !w.task : !!w.noTask,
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
  /* 托盘图标：可以直接给文件名，也可以给 { id, src, tip }——给 id 的那个能被点
     （"点托盘企鹅把 QQ 翻出来"是 2008 年最常见的动作之一）。
     再进一步：{ id, src, on, pulse:[[t0,t1]] } 会在那几段时间里拿 on 这张图闪，
     闪的相位由 t 算（5Hz，跟 XP 托盘一样），不是 CSS 动画。 */
  (cfg.tray || []).forEach(function (it) {
    if (typeof it === 'string') tr += '<img src="' + it + '">';
    else tr += '<img' + (it.id ? ' id="' + it.id + '"' : '') +
               ' src="' + it.src + '"' + (it.tip ? ' title="' + esc(it.tip) + '"' : '') + '>';
  });
  /* 托盘里那个"本地连接"图标：拨号前是灰的带红叉，拨号中一闪一闪，通了以后亮着。
     2008 年判断"网通了没有"就是看它——比任何文字都直接。cfg.net:false 可以不要它。 */
  if (cfg.net !== false) tr += '<span id="traynet" class="off"><img src="assets/icons/broadband.png"><i></i></span>';
  tr += '<span id="clock">' + esc(cfg.clock || '') + '</span>';
  el('tray').innerHTML = tr;
  /* 带 id 的托盘图标要能被鼠标点到（"点托盘那个小飞机把迅雷叫出来"）。
     不登记 OWNER 的话 measure 不会给它量坐标，剧本 dbl:'tray-thunder' 就点空。 */
  (cfg.tray || []).forEach(function (it) {
    if (it && typeof it === 'object' && it.id) OWNER[it.id] = 'desk';
  });
}

/* ============================================================
 * 2. 量元素偏移
 *    先把所有窗口、所有页面摊开、不加变换，量一次相对位置；
 *    之后全部用逻辑坐标计算，与镜头无关。
 * ============================================================ */
function measure() {
  $desk.style.transform = 'none';
  var k;
  /* 文件系统表必须【在这里】就装好：measure 要跑一遍 frame() 才能量到文件列表的行，
     而行是 fsList 现查 FS0 生成的——晚一步就是空列表，剧本点文件行全部点空。
     正常装载在 build() 里（会重置同一份 cfg.fs），这里只是提前铺一次。 */
  if (cfg.fs && !FS0) {
    FS0 = JSON.parse(JSON.stringify(cfg.fs));
    if (!FS0.recycle) {
      FS0.recycle = { type: 'dir', parent: '', name: '回收站', noList: true,
                      icon: 'recycle_empty.png', kind: '文件夹', sum: true };
    }
  }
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
  /* 窗口工厂拼出来的东西（文件列表的行、对话、进度条）是 frame(t) 现生成的。
     不先跑一遍，测量时这些元素根本不在 DOM 里——剧本写 dbl:'pc-d' 会点空，
     而且 pointOf 拿不到 OFF 会直接抛错。用一个大 t 跑一次，把"以后才会出现"的行
     也摊出来量好（反正测完 renderAt 会按真 t 重画，不影响显示）。 */
  for (k in WINS) {
    if (typeof WINS[k].frame === 'function') { try { WINS[k].frame(1e6); } catch (e) {} }
    /* 新冒出来的元素还得补登 OWNER——窗口创建时扫过一次 [id]，
       那时行/对话还不存在，不补登的话 pointOf 拿不到归属窗口，直接抛错。 */
    var nw = WINS[k].el.querySelectorAll('[id]');
    for (var jw = 0; jw < nw.length; jw++) {
      if (OWNER[nw[jw].id] === undefined) OWNER[nw[jw].id] = k;
    }
  }
  /* 菜单面板平时是收起的（display:none），量不到位置鼠标就点不进去。
     菜单项都是绝对定位，摊开不会挤动别的元素。 */
  var mps = document.querySelectorAll('.iem');
  for (var q1 = 0; q1 < mps.length; q1++) mps[q1].style.display = 'block';

  function offOf(id, node) {
    var root = OWNER[id] === 'desk' ? $desk : WINS[OWNER[id]].el;
    node = node || el(id);
    var rd = root.getBoundingClientRect(), r = node.getBoundingClientRect();
    return {
      x: r.left - rd.left, y: r.top - rd.top, w: r.width, h: r.height,
      inPage: !!node.closest('.pg')
    };
  }

  /* 量页面内元素时顺手记下它在页面里的纵向位置（页面内容坐标）。
     剧本写 scroll:{to:'floor-2'} 要用它算"滚多少"——
     页面平时是 display:none，这时候 offsetTop 全是 0，只能在摊开的这一刻量。
     用 rect 相减而不是累加 offsetTop：offsetTop 是相对 offsetParent 的 padding 边算的，
     页面有 padding / margin 时会少算那几像素，滚出来的位置就偏高或偏低。 */
  function pageTopIn(n, pg) {
    var rn = n.getBoundingClientRect(), rp = pg.getBoundingClientRect();
    return rn.top - rp.top;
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
    var pageOffsets = PAGE_OFF[pgs[pi].getAttribute('data-url')] = {};
    pgs[pi].style.display = 'block';
    /* 量的时候不能带着上一帧的滚动位移，否则量到的是"滚过之后"的位置 */
    var keepTf = pgs[pi].style.transform;
    pgs[pi].style.transform = 'none';
    /* 可视区高度：页面是整块 translateY 滚的，滚动窗口是它的父层（#brpage）。
       所以"能看见多高"要量父层，不是量 .pg 自己（.pg 是整个内容的高度）。 */
    var vh = 0, up = pgs[pi].parentElement;
    while (up && up !== $desk) {
      var uh = up.clientHeight;
      if (uh && uh < pgs[pi].offsetHeight) { vh = uh; break; }
      up = up.parentElement;
    }
    if (!vh) vh = pgs[pi].clientHeight;
    var inner = pgs[pi].querySelectorAll('[id]');
    for (var ii = 0; ii < inner.length; ii++) {
      if (OWNER[inner[ii].id] === undefined || !inPageId[inner[ii].id]) continue;
      var offset = offOf(inner[ii].id, inner[ii]);
      offset.pageTop = pageTopIn(inner[ii], pgs[pi]);
      offset.h = inner[ii].offsetHeight;
      offset.pageViewH = vh;
      pageOffsets[inner[ii].id] = offset;
      OFF[inner[ii].id] = offset;
    }
    pgs[pi].style.transform = keepTf;
    pgs[pi].style.display = 'none';
  }

  for (k in WINS) { WINS[k].w = WINS[k].el.offsetWidth; WINS[k].h = WINS[k].el.offsetHeight; }

  for (k in WINS) WINS[k].el.style.display = 'none';
  for (var q2 = 0; q2 < mps.length; q2++) mps[q2].style.display = '';
}

/* 元素上的点。页面内元素要加上当前滚动量。 */
function offsetAt(id, t) {
  var page = cfg.browser && PAGE_OFF[navAt(t).url];
  return (page && page[id]) || OFF[id];
}

function elementAt(id, t) {
  var node = el(id);
  if (!node || !node.closest('.pg') || !cfg.browser) return node;
  var pages = document.querySelectorAll('.pg'), url = navAt(t).url;
  for (var i = 0; i < pages.length; i++) {
    if (pages[i].getAttribute('data-url') !== url) continue;
    var nodes = pages[i].querySelectorAll('[id]');
    for (var j = 0; j < nodes.length; j++) if (nodes[j].id === id) return nodes[j];
  }
  return null;
}

/* 任务栏按钮的矩形（桌面逻辑坐标）。
   按钮是每帧按"开着的窗口有几个"重新排的（宽度会缩），所以 measure() 量一次就过期，
   不能靠 OFF 表。这里用和 render() 完全同一套排布算法现算：序号 × 步长 + 半宽。
   有了它，剧本就能写 click on:'tb-chat' ——"点任务栏把聊天窗叫出来"才做得出那个动作。
   y 用的是实测量：#tbtns 在 taskbar 里 top:4px，按钮高 22，taskbar 高 30 贴底，
   所以按钮垂直中心恒定在 DH-15，不随按钮数量变。 */
function tbGeo(key, st) {
  if (!st) return null;
  var order = [], k;
  for (k in WINS) {
    if (st[k] && st[k].open && !WINS[k].modal && !WINS[k].noTask) order.push(k);
  }
  order.sort(function (a, b) { return st[a].tOpen - st[b].tOpen; });
  var i = order.indexOf(key);
  if (i < 0) return null;
  var n = order.length;
  var tstep = Math.min(150, Math.floor((DW - 200) / Math.max(1, n)));
  var tbw = Math.max(92, tstep - 4);
  return { x: 182 + i * tstep, y: DH - 26, w: tbw, h: 22 };
}

function pointOf(id, st, fx, fy) {
  if (fx === undefined) fx = 0.5;
  if (fy === undefined) fy = 0.5;
  /* 任务栏按钮不走 DOM 测量（会过期），走现算 */
  if (id && id.slice(0, 3) === 'tb-' && WINS[id.slice(3)]) {
    var g = tbGeo(id.slice(3), st);
    if (g) return { x: g.x + g.w * fx, y: g.y + g.h * fy };
    console.warn('[pointOf] 这个时刻任务栏上没有这个按钮:', id);
    return null;
  }
  var o = offsetAt(id, st.__t), bx = 0, by = 0;
  /* 量不到就别炸：动态生成的行（文件列表、对话）如果没被 measure 扫到，
     这时候应该留一条警告而不是把整页打挂——一张截图比一条堆栈值钱。 */
  if (!o) { console.warn('[pointOf] 没有这个元素的坐标:', id); return null; }
  if (OWNER[id] !== 'desk') { bx = st[OWNER[id]].x; by = st[OWNER[id]].y; }
  if (o.inPage && cfg.browser) by -= pageScrollAt(st.__t);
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
  /* 弧的弯度：原片量到中位侧偏 2.3% 距离、p90 13%，而原来写死 0.36 意味着
     中位 4.5%、最大 9%——引擎画的弧一直是实测的两倍弯。系数 = 8×侧偏中位，
     0.023 进去就是 0.18。真人走鼠标几乎是直线，稍微鼓一点。 */
  var hp = window.HUMAN && window.HUMAN.path;
  var arcC = (hp && hp.latMedian > 0) ? Math.min(0.40, hp.latMedian * 8) : 0.36;
  var arcK = opts.arc === 0 ? 0 : (dist < 40 ? 0 : (r() - 0.5) * arcC * Math.min(1, dist / 260));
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
  /* dur 就是"这段字敲多久"。
     不给 dur：按真人手速（上面的 gap）自然算出来，剧本不用管。
     给了 dur：把所有击键等比例压/拉到这个长度——这样剧本写 dur:1.6，
     下一秒的动作就真的落在 1.6 秒后，不会出现"字还在打，人已经点了发送"。 */
  var span = t - t0;
  if (a.dur !== undefined && span > 0.01 && a.dur > 0.01 && Math.abs(a.dur - span) > 0.02) {
    var k2 = a.dur / span;
    for (var ki = 0; ki < keys.length; ki++) keys[ki].t = t0 + (keys[ki].t - t0) * k2;
    t = t0 + a.dur;
  }
  /* 敲击声。以前整片打字是哑的：看得到字在长，听不到手在动。
     按 keys 逐个落一声真录音（9 个键位变体按 seed 挑，轻重也不同）。
     位置放在 dur 等比压缩之后，所以声音和屏幕上的字永远同步。
     _sfxDone 是防重：同一条动作万一被 build 两次，不会响两遍。 */
  if (a.sound !== false && cfg.keySound !== false && !a._sfxDone) {
    a._sfxDone = true;
    for (var sk = 0; sk < keys.length; sk++) {
      var kk = keys[sk];
      var code = kk.ch ? kk.ch.charCodeAt(0) : (kk.py ? kk.py.charCodeAt(0) : 5);
      SFX.push({ t: kk.t, type: kk.kind === 'space' ? 'space' : 'key',
                 seed: (a.seed || 20080607) + sk * 131 + code });
    }
  }
  return { keys: keys, tEnd: t };
}

/* 把一句人话翻成 {py,ch} 数组。
   剧本现在可以只写 text:"在吗" —— 拼音由 assets/ime/char2py.js 查。
   标点 / 空格 / 英文数字走 raw（原样敲，不出候选条），汉字走拼音选词。
   查不到拼音的字也退成 raw：宁可没有候选条，也不能瞎敲一个拼音。 */
function segsOfText(text) {
  var M = window.CHAR2PY || {}, out = [];
  var s = String(text);
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    var py = M[ch];
    if (!py) out.push({ raw: ch });
    else out.push({ py: py, ch: ch });
  }
  return out;
}
/* 元素在它所属页面里的纵向位置（页面内容坐标，不含滚动）。
   剧本写 scroll:{to:'floor-2'} 时用它算"滚多少"。 */
function pageTopOf(id) {
  var n = el(id);
  if (!n) return 0;
  var pg = n.closest ? n.closest('.pg') : null;
  if (!pg) return 0;
  var y = 0, cur = n;
  while (cur && cur !== pg) { y += cur.offsetTop; cur = cur.offsetParent; }
  return y;
}

/* 某输入框在 t 时刻已上屏的文字。
   发送后输入框会清空——所以只看最近一次清空之后的击键。 */
function fieldTextAt(field, t) {
  var from = -1e9, keys = [];
  CLEARS.forEach(function (c) { if (c.field === field && c.t <= t && c.t > from) from = c.t; });
  TYPES.forEach(function (ty) {
    if (ty.on !== field || ty.t > t) return;
    ty.keys.forEach(function (k) { if (k.t <= t && k.t >= from) keys.push(k); });
  });
  /* 必须按时间排序再顺序应用：粘贴和删除会"改写"前面的结果，
     以前只累加，顺序无所谓；现在顺序就是语义。 */
  keys.sort(function (a, b) { return a.t - b.t; });
  var out = '';
  keys.forEach(function (k) {
    if (k.kind === 'raw' || k.kind === 'paste') { if (k.ch) out += k.ch; }
    else if (k.kind === 'del') {
      out = k.all ? '' : out.slice(0, Math.max(0, out.length - (k.n || 1)));
    } else if (k.commit) out += k.commit;
  });
  return out;
}

/* 这个字段背后的"全文"是哪来的：
   - 输入框 → 到 t 为止敲进去的字（fieldTextAt）
   - 记事本 / 网页正文 → 皮肤属性里的静态文本（cfg.windows[k].text）
   选区、复制都先要知道"总共多少字"，所以先有这个。 */
function fieldSource(field, t) {
  var w = cfg.windows[OWNER[field]];
  if (w) {
    /* edits 是"文本在某一刻被整段替换"（他删掉了自己写的那段、或者改了名字）。
       记事本这类静态文档靠它改，不靠逐键输入——因为逐键会走输入框渲染，
       把整篇文档当成"刚敲进去的一行"覆盖掉。 */
    var cur = w.text;
    if (typeof cur !== 'string') {
      cur = (w.paras || []).map(function (x) { return typeof x === 'string' ? x : (x.text || ''); }).join('\n');
    }
    if (w.edits && w.edits.length) {
      var tt = (t === undefined) ? 1e9 : t;
      w.edits.forEach(function (e) { if (e.t <= tt) cur = e.text; });
    }
    if (typeof w.text === 'string' || (w.paras && w.paras.length) || w.edits) return cur;
  }
  return fieldTextAt(field, (t === undefined) ? 1e9 : t);
}
function textAt(field, t) { return fieldSource(field, t); }

/* 某一刻某个字段被选中的字符区间。
   lenHint 给"文本不在输入框里"的场合用（记事本、网页正文——它们的文字是皮肤属性，
   fieldTextAt 查不到）。不传就按输入框里当前文字长度夹一次。 */
function selAt(field, t, lenHint) {
  var s = null;
  SELS.forEach(function (e) { if (e.field === field && e.t <= t) s = e; });
  if (!s) return null;
  var len = (lenHint === undefined) ? fieldTextAt(field, t).length : lenHint;
  var a = Math.max(0, Math.min(s.a, len));
  var b = (s.b === -1 || s.b === undefined) ? len : Math.max(a, Math.min(s.b, len));
  return b > a ? { a: a, b: b } : null;
}
function selEventAt(field, t) {
  var s = null;
  SELS.forEach(function (e) { if (e.field === field && e.t <= t) s = e; });
  return s;
}
function clipAt(t) {
  var s = '';
  CLIPS.forEach(function (e) { if (e.t <= t) s = e.text; });
  return s;
}
function minAt(win, t) {
  var m = false;
  MINEV.forEach(function (e) { if (e.win === win && e.t <= t) m = e.min; });
  return m;
}
/* 未读闪烁：返回 0/1（每 0.45 秒一翻）。用 t 算，不用 CSS 动画——
   CSS 动画跟的是真实时钟，逐帧截图时会飘，纯函数就废了。
   相位要从闪烁开始的时刻算，不能从 0 算：否则同一集的两次闪烁会"不同步"。 */
function flashAt(win, t) {
  var e0 = null;
  FLASHEV.forEach(function (e) { if (e.win === win && t >= e.t0 && t < e.t1) e0 = e; });
  return e0 ? (Math.floor((t - e0.t0) / 0.45) % 2) : -1;
}
function histAt(win, t) {
  var v = false;
  HISTEV.forEach(function (e) { if (e.win === win && e.t <= t) v = e.on; });
  return v;
}

/* ============================================================
 * 5. 把剧本动作展开成：鼠标轨迹 + 事件 + 导航 + 滚动 + 消息
 * ============================================================ */
function build() {
  var st = { __t: 0 }, k;
  var actionById = Object.create(null), stateChecks = [];
  function actionTime(a, t) {
    if (!a.afterAction) return t;
    var previous = actionById[a.afterAction];
    if (!previous) throw new Error('找不到已完成的动作 ' + a.afterAction);
    return Math.max(t, previous.completed + (a.delay || 0));
  }
  function checkWindow(expected, t, label) {
    var current = stateAt(t), win = expected.win, w = current[win];
    if (!w || !w.open || minAt(win, t)) {
      throw new Error(label + ' @ ' + t.toFixed(2) + 's 需要可见窗口 ' + win);
    }
    if (expected.front) {
      for (var key in WINS) {
        if (key !== win && current[key].open && !minAt(key, t) && current[key].z > w.z) {
          throw new Error(label + ' @ ' + t.toFixed(2) + 's 窗口 ' + win + ' 被 ' + key + ' 抢占前景');
        }
      }
    }
  }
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
  ACTIONS = [];
  EV = []; DRAGS = []; CLICKS = []; TYPES = []; NAVS = []; SCROLLS = []; MSGS = []; SFX = []; CLEARS = [];
  MENUEV = []; ENCN = []; SKIN = []; SSEV = []; BOOTEV = []; TTEV = [];
  DIALEV = []; NETEV = []; BALEV = []; CTXEV = []; REFEV = []; BLKEV = []; CAMEV = [];
  PROC = []; AMBEV = [];
  SELS = []; CLIPS = []; MINEV = []; FLASHEV = []; HISTEV = [];
  FSEV = []; FS0 = cfg.fs ? JSON.parse(JSON.stringify(cfg.fs)) : {};
  /* 有文件系统就一定有回收站——剧本不该需要记得声明它 */
  if (cfg.fs && !FS0.recycle) {
    FS0.recycle = { type: 'dir', parent: '', name: '回收站', noList: true,
                    icon: 'recycle_empty.png', kind: '文件夹', sum: true };
  }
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
  function humanDur(dist, speed, seed) {
    var d = 0.30 + dist / 820;
    if (d < 0.34) d = 0.34;
    if (d > 1.15) d = 1.15;
    /* 时长抖动：从原片量出来的。同一段路，这个人这次 0.2 秒、下次 0.9 秒，
       对数标准差 0.57（p10 0.49×，p90 1.82×）。以前的 humanDur 是确定性的，
       300px 永远 0.66 秒——观众说不出哪里不对，但"每一段都走一样久"就是机器味。
       用对数正态，往慢拖的那一侧尾巴更长（真手就是这样，不会往快爆）。
       -s²/2 让中位数落在 0.85×，正好对上实测中位比值 0.85。
       seed 必须确定性：renderAt 是纯函数，重渲同一秒不能变。 */
    var H = (window.HUMAN && window.HUMAN.dur) || null;
    var s = H && H.jitterSigma;
    if (s > 0) {
      var r = rng(seed || 1);
      var u1 = Math.max(1e-9, r()), u2 = r();
      var z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(6.283185307 * u2);
      d = d * Math.exp(s * z - s * s / 2);
      if (d < 0.13) d = 0.13;
      if (d > 2.40) d = 2.40;
    }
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
    if (!pt || !isFinite(pt.x) || !isFinite(pt.y) || !isFinite(tArrive)) {
      throw new Error('鼠标目标或时刻无效，t=' + tArrive);
    }
    var dist = Math.sqrt((pt.x - cur.x) * (pt.x - cur.x) + (pt.y - cur.y) * (pt.y - cur.y));
    /* 同一位置的第二次点击只需停留，双击间隔不会被另一段移动挤长。 */
    if (dist < 0.01) {
      lastT = Math.max(lastT, tArrive);
      MOUSE.push({ t: lastT, x: cur.x, y: cur.y });
      return lastT;
    }
    /* 打字会把 lastT 顶到"手离开键盘"那一刻。若后面的动作排在这之前，
       tArrive 就会小于 lastT，t0 被钳到 lastT 之后 → 时间轴倒着走（鼠标会倒退）。
       宁可晚一点点出发，也不让路径点变成乱序。 */
    if (tArrive < lastT + 0.10) tArrive = lastT + 0.10;
    var want = dur || humanDur(dist, opts.speed, 7000 + seq * 131);
    /* 上一件事之后只剩这么点时间，就只走这么点——宁可走快一点，也不让两段路叠在一起 */
    var gap = tArrive - lastT;
    if (gap < 0.12) gap = 0.12;
    if (want > gap) want = gap;
    var t0 = Math.max(lastT, tArrive - want);
    MOUSE.push({ t: t0, x: cur.x, y: cur.y });
    pushPath(cur, pt, t0, tArrive, 7000 + (seq++) * 131, opts);
    cur = { x: pt.x, y: pt.y }; lastT = tArrive;
    return tArrive;
  }
  function clickAt(on, t, fx, fy, dur, speed, dwell, variant) {
    /* fx / fy：点元素里的哪个位置（0~1）。进度条、音量条这类"点哪儿跳哪儿"的控件，
       剧本要能让鼠标落在 0.62 而不是正中，否则跳转位置对不上。不写就是正中。
       dur  ：不写就按距离估（humanDur × speed）；写死就是"这段路固定走多久"。
       dwell：到了以后停多久才按下去。默认 0.10 秒；熟手 0.04，犹豫 0.6。
       variant：音色标记 'menu' / 'dbl1' / 'dbl2'。只影响配音，不改动作和画面。 */
    st.__t = t;
    var pt = pointOf(on, st, fx === undefined ? 0.5 : fx, fy === undefined ? 0.5 : fy);
    var pause = dwell === undefined ? 0.10 : dwell;
    if (pt) t = Math.max(t, travel(pt, t - pause, dur, { speed: speed }) + pause);
    EV.push({ t: t, kind: 'click', on: on, variant: variant });
    CLICKS.push({ t: t, on: on });
    /* 点击音统一由 EV 生成，避免一次按下混入两份音效。 */
    lastT = Math.max(lastT, t);
    return t;
  }
  function sfx(t, type, extra) {
    var e = { t: t, type: type };
    if (extra) for (var p in extra) e[p] = extra[p];
    SFX.push(e);
  }

  /* 此刻任务栏上显示的时间。
     消息时间戳默认取它——QQ 每条消息都带时间，剧本不写也不该是空的空档。 */
  function clockTextAt(t) {
    var s = cfg.clock || '';
    for (var ci = 0; ci < EV.length; ci++) {
      if (EV[ci].kind === 'clock' && EV[ci].t <= t) s = EV[ci].text;
    }
    return s;
  }

  /* 执行一条动作。t 由调用方给（游标算出 / after 修正 / 动词补发），
     函数本身不碰时间线——这样动词里"再补一个动作"也不会打乱游标。 */
  function runAct(a, t) {
    t = actionTime(a, t);
    /* after:'<输入框id>' → 等这个框打完最后一个键再动手（剧本不用手算时刻） */
    if (a.after) {
      var te = t;
      TYPES.forEach(function (ty) { if (ty.on === a.after) te = Math.max(te, ty.tEnd); });
      t = te + (a.delay === undefined ? 0.25 : a.delay);
    }
    st.__t = t;
    if (a.expect) checkWindow(a.expect, t, a.id || a.act);

    /* 注册动词优先：qqReply / openApp / iePage 这些"某类故事的说法"由
       各集的 vocab-*.js 注册，内核不认识、也不该认识。
       内核只认物理原语（open / close / type / msg / go / scroll …）。 */
    if (window.Acts && Acts.has(a.act)) {
      var kit = kitFor(t);
      Acts.get(a.act)(a, t, kit);
      return kit.time();
    }
    if (a.act === 'dbl' || a.act === 'click') {
      var _sp = speedOf(a);
      t = clickAt(a.on, t, a.fx, a.fy, a.dur, _sp, a.dwell, a.act === 'dbl' ? 'dbl1' : undefined);
      if (a.act === 'dbl') t = clickAt(a.on, t + 0.13, a.fx, a.fy, a.dur, _sp, 0, 'dbl2');

      /* 单击链接 → 跳转 */
      var e = elementAt(a.on, t);
      /* 点任务栏按钮：最小化的窗口要还原，否则提到前台。
         真实 XP 的任务栏按钮不只是"切换"，它同时是还原按钮。
         以前只 focus 不还原，窗口明明 min 着却点不出来——
         第 01 集 246s"点任务栏叫聊天窗"之后，整段对话都在一扇看不见的窗里。 */
      if (a.on && a.on.slice(0, 3) === 'tb-' && WINS[a.on.slice(3)]) {
        var tk = a.on.slice(3);
        if (minAt(tk, t)) MINEV.push({ t: t + 0.12, win: tk, min: false });
        var tz = nextZ(!!WINS[tk].modal);
        st[tk].z = tz;
        EV.push({ t: t + 0.12, kind: 'focus', win: tk, z: tz });
      }
      /* 元素写了 data-close="窗口key" → 点一下就关窗（弹窗按钮、标题栏 ×） */
      var dc = e && e.getAttribute && e.getAttribute('data-close');
      if (dc && st[dc]) {
        st[dc].open = false;
        EV.push({ t: t + 0.14, kind: 'close', win: dc });
      }
      var clearField = e && e.getAttribute && e.getAttribute('data-clear');
      if (clearField) CLEARS.push({ t: t + 0.06, field: clearField });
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
      /* 窗口出现在哪，按"真机会出现在哪"排优先级：
         1) x / y      —— 舞台调度时才精确指定（片头摆好的三窗叠放）
         2) cascade:'父窗' —— 从窗口里双击打开的子窗，往右下错 22px 叠在父窗上，
                          父窗只露出上边、左边一条。这一条是"像人在用电脑"的关键：
                          并排摆成四宫格是展板，不是操作。
         3) centerOn    —— 对话框居中于它的属主窗（属性框、确认框、错误框都这样）
         4) 都没有      —— 屏幕居中 */
      var mx = DW - W.w, my = DH - 30 - W.h;
      var ox, oy;
      if (a.x !== undefined) ox = a.x;
      else if (a.cascade && st[a.cascade] && st[a.cascade].open) ox = clamp(st[a.cascade].x + 22, 0, mx);
      else if (a.centerOn && st[a.centerOn] && st[a.centerOn].open) {
        ox = clamp(Math.round(st[a.centerOn].x + (WINS[a.centerOn].w - W.w) / 2), 0, mx);
      } else ox = Math.round(mx / 2);
      if (a.y !== undefined) oy = a.y;
      else if (a.cascade && st[a.cascade] && st[a.cascade].open) oy = clamp(st[a.cascade].y + 22, 0, my);
      else if (a.centerOn && st[a.centerOn] && st[a.centerOn].open) {
        oy = clamp(Math.round(st[a.centerOn].y + (WINS[a.centerOn].h - W.h) / 2), 0, my);
      } else oy = Math.round(my / 2);
      z = nextZ(W.modal);
      st[a.win].open = true; st[a.win].x = ox; st[a.win].y = oy;
      st[a.win].z = z; st[a.win].tOpen = t;
      /* 开窗必须同时解除最小化。否则一个"先 min 过、后来被 close 再 open"
         的窗口会一直继承那条 min:true，open 了也不显示——
         第 01 集小雨聊天窗 397s 重新打开时整扇窗都是空的，就是这条。 */
      MINEV.push({ t: t, win: a.win, min: false });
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
      t = Math.max(t, travel(grab, t - 0.06, a.dur === undefined ? 0.5 : a.dur, { speed: speedOf(a) }) + 0.06);
      var p0 = { x: st[a.win].x, y: st[a.win].y };
      var dest = { x: grab.x + (a.to.x - p0.x), y: grab.y + (a.to.y - p0.y) };
      var t1 = t + (a.dur === undefined ? 0.5 : a.dur);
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
    } else if (a.act === 'sel' || a.act === 'selall') {
      /* 文字选中。四种定法，任选一种：
           all:true                        全选（Ctrl+A）
           line:2                          选中第 2 行（0 基）
           find:'雾川省', to:'人'          从这串起到那串止（剧本不用数字符）
           a:12, b:30                      直接给字符下标（b:-1 表示到结尾）
         选中是"状态"不是"动作"：它一直有效到下一次 sel 或该字段被点击/输入。 */
      var src = fieldSource(a.on, t) || '', s0 = 0, s1 = -1;
      var plain = (a.line === undefined && !a.find && a.a === undefined);
      if (a.act === 'selall' || a.all || plain) { s0 = 0; s1 = -1; }
      else if (a.line !== undefined) {
        var ls = src.split('\n'), acc = 0;
        var li = Math.max(0, Math.min(a.line, ls.length - 1));
        for (var lq = 0; lq < li; lq++) acc += ls[lq].length + 1;
        s0 = acc; s1 = acc + ls[li].length;
      } else if (a.find) {
        var i0 = src.indexOf(a.find);
        if (i0 < 0) console.warn('sel: 找不到「' + a.find + '」');
        s0 = i0 < 0 ? 0 : i0;
        if (a.to) {
          var i1 = src.indexOf(a.to, s0 + a.find.length);
          s1 = i1 < 0 ? s0 + a.find.length : i1 + a.to.length;
        } else s1 = s0 + a.find.length;
      } else { s0 = a.a || 0; s1 = (a.b === undefined ? -1 : a.b); }
      SELS.push({ t: t, field: a.on, a: s0, b: s1 });
      /* Ctrl+A 不发声。用鼠标拖选才该有声音，那种写法以后再加（drag:true）。 */
      if (a.drag) sfx(t, 'click', { gain: 0.4 });

    } else if (a.act === 'copy') {
      /* 复制：把选中的那段放进剪贴板。没有选中就复制全文（记事本真实行为）。 */
      var cSrc = textAt(a.on, t);
      var cSel = selAt(a.on, t, cSrc.length);
      var cTxt = a.text !== undefined ? a.text : (cSel ? cSrc.slice(cSel.a, cSel.b) : cSrc);
      CLIPS.push({ t: t, text: cTxt });
      /* Ctrl+C 全程静音。选区保留——真实机器上复制完那块还是蓝的。 */

    } else if (a.act === 'paste') {
      t = Math.max(t, lastT);
      /* 粘贴：一段字"啪"地出现，没有击键声。这是整部片子里最省力的叙事装置——
         观众立刻会问：她是哪儿复制来的？ */
      var pTxt = a.text !== undefined ? a.text : clipAt(t);
      if (pTxt) {
        TYPES.push({ t: t, on: a.on, keys: [{ t: t, kind: 'paste', ch: pTxt }], tEnd: t });
        var chp = chatOfField(a.on);
        if (chp && a.send) {
          var pt = a.sendAt !== undefined ? a.sendAt : t + 0.3;
          MSGS.push({ t: pt, who: 'me', text: fieldTextAt(a.on, pt),
                      clock: a.clock || clockTextAt(pt), win: chp.key });
          CLEARS.push({ t: pt, field: a.on });
          sfx(pt, 'enter', { seed: 700 + MSGS.length });
          lastT = Math.max(lastT, pt);
        }
      } else {
        console.warn('paste: 剪贴板是空的');
      }

    } else if (a.act === 'bs') {
      t = Math.max(t, lastT);
      /* 整段删除。以前只有"逐键敲错再退格"，删不了已经打进去的一整句。
         all:true = 全选后删（Ctrl+A 再 Del）；n:3 = 退三下。 */
      var bn = a.n === undefined ? 1 : a.n, bkeys = [];
      if (a.all) bkeys.push({ t: t, kind: 'del', all: true });
      else for (var bi = 0; bi < bn; bi++) bkeys.push({ t: t + bi * 0.09, kind: 'del', n: 1 });
      TYPES.push({ t: t, on: a.on, keys: bkeys, tEnd: t + (a.all ? 0 : bn * 0.09) });
      lastT = Math.max(lastT, t + (a.all ? 0 : bn * 0.09));

    } else if (a.act === 'min') {
      /* 最小化：鼠标自己挪到标题栏那个「−」上点一下，然后窗口收进任务栏。
         剧本只写一件事，不用自己写 click + 收起两条。 */
      var mnb = a.win + '-min';
      /* 路程时长可写 dur：千千是点了「−」就收，但鼠标从播放区走到标题条不短，
         0.22 秒甩过去像瞬移，剧本要能给个真手速。 */
      if (OFF[mnb]) t = Math.max(t, clickAt(mnb, t - 0.12, undefined, undefined, a.dur === undefined ? 0.42 : a.dur, undefined, 0.14) + 0.12);
      MINEV.push({ t: t, win: a.win, min: true });

    } else if (a.act === 'restore') {
      /* 从任务栏还原：窗口弹回原位、拿到焦点。
         不点任务栏按钮——那个位置每帧都在重排，量不准；鼠标停在原处更干净。 */
      MINEV.push({ t: t, win: a.win, min: false });
      z = nextZ(!!WINS[a.win].modal);
      st[a.win].z = z;
      EV.push({ t: t, kind: 'focus', win: a.win, z: z });

    } else if (a.act === 'nudge') {
      /* 任务栏按钮闪烁：XP 的消息提醒。有消息来了但窗口在最小化，就是这样。
         闪多久由 dur 定，默认 2.5 秒。只闪任务栏，弹窗另写 balloon。 */
      FLASHEV.push({ t0: t, t1: t + (a.dur === undefined ? 2.5 : a.dur), win: a.win });

    } else if (a.act === 'hist') {
      /* 地址栏历史下拉：点一下地址栏右侧那个小箭头。列的是"这台机器搜过什么"，
         一个字都不用演，观众自己会读。 */
      var hw = a.win || (cfg.browser && cfg.browser.win);
      HISTEV.push({ t: t, win: hw, on: a.on !== false });
      if (a.on !== false) sfx(t, 'click', { gain: 0.45 });

    } else if (a.act === 'type') {
      t = Math.max(t, clickAt(a.on, t - 0.08) + 0.08);
      /* 点进输入框就取消选区（真实机器：点一下，蓝块就没了） */
      SELS.push({ t: t - 0.09, field: a.on, a: 0, b: 0 });
      /* text → segs：剧本只写人话（text:"在吗"），拼音由 CHAR2PY 查出来。
         这一步在 build 里做一次，genKeys 拿到的仍然是老的 {py,ch} 数组——
         下游一行没改，老的 segs 写法继续有效（两条路并存，不是替换）。 */
      if (!a.segs && a.text) a.segs = segsOfText(a.text);
      /* 打字速度：原片 16 句量到中位 2.0 字/秒（p10 1.33、p90 2.5）。
         剧本里手写的 gap 换算出来是 3.4~15 字/秒，一句"一闪就打完"。
         但这台开关默认关着，原因不是技术：按 2 字/秒重排，ep01 第二半段
         有 5 句话会冲出原来的窗口（那几段是绝对时间锁死的），整片要重排 +15 秒左右。
         那是重新分镜，不是换参数。等剧本排过一轮再打开 cfg.typingCps。
         只对中文生效——网址、密码是一键一字符，保持剧本的 gap 原样。
         剧本给了 dur 或 cps 就以剧本为准。 */
      if (a.dur === undefined && a.text && /[\u4e00-\u9fa5]/.test(a.text)) {
        var ht = window.HUMAN && window.HUMAN.typing;
        var cps = a.cps || (cfg.typingCps ? (ht && ht.cps) : 0);
        if (cps > 0 && ht && ht.p10 > 0) {
          var rt = rng(9100 + TYPES.length * 77);
          var lo = Math.log(ht.p10 / ht.cps), hi = Math.log(ht.p90 / ht.cps);
          a.dur = (a.text.length / cps) * Math.exp(lo + rt() * (hi - lo));
        }
      }
      /* 往地址栏打字 = 全选后覆盖（真浏览器点一下地址栏就是全选）。
         不先清掉，第二次输入的网址会接在第一次后面，变成
         "www.17137.com/www.baidoo.com/…" 这种四不像，然后白屏。
         聊天输入框除外——那是一句一句往上接的。 */
      if (!chatOfField(a.on) && a.replace !== false) {
        CLEARS.push({ t: t - 0.02, field: a.on });
      }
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
        /* 发送不可能早于敲完最后一个键。剧本把 sendAt 写早了（想让这句话
           在对白的某一刻落地），以前会出现两个毛病：消息发出去的是半句，
           而且剩下的键在清空之后又一个个冒回输入框里（第 01 集 00:57
           输入框里孤零零剩一个「没」就是这么来的）。这里钳一次，
           剧本的 sendAt 仍然算数，只是不会早于手停下的那一刻。 */
        ts = Math.max(ts, g.tEnd + 0.03);
        var lastClock = MSGS.length ? MSGS[MSGS.length - 1].clock : '';
        MSGS.push({ t: ts, who: 'me', text: fieldTextAt(a.on, ts),
                    clock: a.clock || lastClock || clockTextAt(ts), win: chatHere.key });
        CLEARS.push({ t: ts, field: a.on });
        sfx(ts, 'enter', { seed: 700 + MSGS.length });
        lastT = Math.max(lastT, ts);
      }
    } else if (a.act === 'key') {
      t = Math.max(t, lastT);
      lastT = t;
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
      /* 三种写法：
         by: 60            往下滚 60 像素（老写法，积少成多地滚）
         to: 'floor-2'     滚到某个元素露头为止（"滚到二楼"，剧本不用算像素）
         to + at:'center'  把这个元素摆到可视区中间（要推近它之前，先用这个） */
      if (a.to) {
        var sw = a.win || (cfg.browser && cfg.browser.win);
        var pad = a.pad === undefined ? 10 : a.pad;
        var oo = offsetAt(a.to, t) || {};
        if (a.at === 'center') {
          pad = Math.round(((oo.pageViewH || 0) - (oo.h || 0)) / 2);
          if (pad < 0) pad = 0;
        }
        /* 位置用 measure() 摊开页面时量到的 pageTop。
           不能在这儿现量：页面平时 display:none，offsetTop 全是 0，
           现量的结果是"滚到第 0 像素"——剧本写了等于没写。 */
        var base = (oo.pageTop !== undefined) ? oo.pageTop : pageTopOf(a.to);
        var target = Math.max(0, base - pad);
        /* 现在的滚动量要按【看得见的那个量】算：换页会把前一张纸的滚动清零，
           累计 by 相加早就不等于屏幕上的位置了。拿累计值去减，
           一滚就滚过头——第 01 集"滚到 8 楼"直接滚成一片空白就是这么来的。 */
        var curY = (sw === (cfg.browser && cfg.browser.win)) ? pageScrollAt(t) : (function () {
          var y = 0;
          SCROLLS.forEach(function (s) { if (s.win === sw) y += s.by; });
          return y;
        })();
        SCROLLS.push({ t: t, win: sw, by: target - curY, dur: a.dur || 0.6 });
      } else {
        SCROLLS.push({ t: t, win: a.win, by: a.by, dur: a.dur || 0.6 });
      }
    } else if (a.act === 'msg') {
      /* mem:18 → 直接生成 18 字左右的内存垃圾（烫/屯/锟斤拷/野指针混排）
         moji:true → 把这句真话按真实字节错位再显示（她说的还是人话，只是读不出来） */
      var mtext = a.text;
      if (a.mem) mtext = memText(a.mem, (a.seed === undefined ? Math.round(t * 100) + 7 : a.seed));
      else if (a.moji) mtext = moji(a.text);
      MSGS.push({ t: t, who: a.who, text: mtext, clock: a.clock || clockTextAt(t), sound: a.sound,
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
    } else if (a.act === 'black') {
      /* 黑场。片头切进来之前、片尾收掉之后，屏幕就是黑的——
         这时候没有桌面、没有光标、没有任务栏，连开机画面都没有。
         dur 是黑多久；紧接着写一条 boot 就是"按下电源键"。 */
      BLKEV.push({ t: t, dur: a.dur === undefined ? 1 : a.dur, crt: a.crt === true });
    } else if (a.act === 'send') {
      t = Math.max(t, lastT);
      lastT = t;
      /* 按回车把输入框里的字发出去。
         剧本里 type 写了 send:false 时，就用这一条决定"什么时候按下去"——
         "打完了，手停在回车上方，愣了两秒"就是靠它和 type 之间的间隔做出来的。 */
      var sc = null;
      for (var si2 = 0; si2 < CHATS.length; si2++) if (CHATS[si2].input === a.on) sc = CHATS[si2];
      if (!sc && CHATS.length) sc = CHATS[0];
      if (sc) {
        var stxt = fieldTextAt(a.on || sc.input, t);
        if (stxt) {
          MSGS.push({ t: t, who: 'me', text: stxt, clock: a.clock || clockTextAt(t),
                      win: sc.key });
          CLEARS.push({ t: t, field: a.on || sc.input });
          sfx(t, 'enter', { seed: 800 + MSGS.length });
        }
      }
    } else if (a.act === 'rclick') {
      /* 右键。on:'desk'（或不写）就是桌面空白处；也可以 on 某个图标 / 窗口里的元素。
         菜单从鼠标当前位置弹出来。 */
      var rp = (a.on && a.on !== 'desk')
        ? pointOf(a.on, st, a.fx === undefined ? 0.5 : a.fx, a.fy === undefined ? 0.5 : a.fy)
        : { x: a.x !== undefined ? a.x : cur.x, y: a.y !== undefined ? a.y : cur.y };
      t = Math.max(t, travel(rp, t - 0.08, a.dur, { speed: speedOf(a) }) + 0.08);
      lastT = t;
      /* kind 记 rclick：右键是另一颗微动，音色不一样（mouse_r.wav）。
         以前这里写死 'click'，所以右键一直在响左键声。 */
      EV.push({ t: t, kind: 'rclick', on: a.on || 'desk' });
      CLICKS.push({ t: t, on: a.on || 'desk' });
      pushCtx(a, t, rp);
    } else if (a.act === 'ctx') {
      /* 在右键菜单里点一项，或者把菜单收起来。
           { act:'ctx', item:'refresh' }  鼠标自己挪到那一项上点下去，菜单随后收起
           { act:'ctx', pick:'refresh' }  同上（pick 是口语说法，和 item 等价）
           { act:'ctx', on:false }        只是收起（点了别处 / 按了 Esc） */
      var cpl = (a.item === undefined) ? a.pick : a.item;
      /* 自己带 items 的 ctx：等于"在这儿弹一个菜单，顺手点它的一项"。
         剧本不用再单写一条 rclick。 */
      if (a.items) {
        pushCtx(a, t, { x: a.x !== undefined ? a.x : cur.x, y: a.y !== undefined ? a.y : cur.y });
      }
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
          var cidx = CTX_ITEMS[cm.kind].indexOf(cpl);
          /* 灰项点了没反应，菜单也不收——真机就是这样 */
          var coff2 = CTX_OFF[cm.kind] || {};
          if (cidx >= 0 && !coff2[cpl]) {
            t = Math.max(t, travel(ctxItemPoint(cm, cidx), t - 0.10, a.dur, { speed: speedOf(a) }) + 0.10);
            lastT = t;
            EV.push({ t: t, kind: 'click', on: 'ctx-' + cpl, variant: 'menu' });
            CLICKS.push({ t: t, on: 'ctx-' + cpl });
            cm.until = Math.min(cm.until, t + 0.06);   /* 点下去菜单就收，别拖 */
            /* 刷新：XP 刷新时桌面图标会消失一瞬再重画出来（约 0.09 秒），没有别的动静 */
            if (cpl === 'refresh') REFEV.push({ t: t + 0.02 });
          }
        }
      }
    } else if (a.act === 'move') {
      /* 只挪鼠标，不点。用来把光标从按钮上挪开——
         真录屏里点完播放键，手不会一直压在那个三角上。
         写法：{ act:'move', x:640, y:560 } 或 { act:'move', on:'tt-play', fx:.5, fy:2.2 } */
      var mp = a.on ? pointOf(a.on, st, a.fx === undefined ? 0.5 : a.fx, a.fy === undefined ? 0.5 : a.fy)
                    : { x: a.x, y: a.y };
      t = Math.max(t, travel(mp, t - 0.05, a.dur, { speed: speedOf(a) }));   /* 不写 dur 就按距离估 */
    } else if (a.act === 'scan') {
      /* 网页扫视：光标在一个区域里来回小幅游走，而不是从 A 直线滑到 B。
         人读网页时手不会钉住——顺着读到的行往下带一点，看到感兴趣的地方往回勾一下，
         这就是"手在替眼睛找路"。写成一次 travel 永远是直线，看起来像机器臂。
         写法：{ act:'scan', x:520, y:400, rx:110, ry:70, dur:2.4, n:8 }
         x/y 是区域中心，rx/ry 是左右/上下幅度，n 是来回段数，dur 是总时长。
         用确定性伪随机（同一个 seed），分段渲染和整片渲染走出来是同一条轨迹。 */
      var scanC = a.on ? pointOf(a.on, st, a.fx === undefined ? 0.5 : a.fx, a.fy === undefined ? 0.5 : a.fy)
                       : { x: a.x, y: a.y };
      var scanRx = a.rx === undefined ? 90 : a.rx;
      var scanRy = a.ry === undefined ? 60 : a.ry;
      var scanN  = Math.max(2, a.n === undefined ? 8 : a.n);
      var scanDur = a.dur === undefined ? 2.2 : a.dur;
      var scanR  = rng(7300 + seq * 97);
      var scanEnd = t + scanDur;
      /* 先把手带到区域中心附近（这段不占满，留出来回的时间） */
      t = travel({ x: scanC.x, y: scanC.y }, Math.min(t + 0.45, scanEnd - 0.15), null, { speed: speedOf(a) });
      for (var scanI = 1; scanI <= scanN; scanI++) {
        var scanSide = (scanI % 2) ? 1 : -1;                 /* 左右交替，像逐行扫 */
        var scanX = scanC.x + scanSide * scanRx * (0.45 + 0.55 * scanR());
        /* 纵向缓慢下移 + 一点随机漂移：读得越往下，手越往下 */
        var scanY = scanC.y + (scanR() - 0.5) * 1.3 * scanRy + (scanI / scanN - 0.5) * scanRy * 0.7;
        var scanTgt = t + (scanEnd - t) / (scanN - scanI + 1);  /* 均分剩余时间，最后一段正好落在 scanEnd */
        t = travel({ x: scanX, y: scanY }, scanTgt, null, { speed: speedOf(a) });
      }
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
    } else if (a.act === 'proc') {
      /* 过程轨道：一条"一直在发生"的事。**不占游标**——
         dur 只表示这条启动动作自己占用多久（默认 0.01，几乎立刻过去），
         真正的时间跨度由 segs 的 dur 之和决定，而那段时间里剧本可以接着写别的动作。
         示例：
           { act:'proc', id:'dl1', segs:[
               { dur:3,   p:[0.998, 0.9986], sp:[0, 11.8] },   // 速度爬升
               { dur:12,  p:[0.999, 0.999],  sp:[0, 0] },       // 卡死 12 秒（数字不动，但界面是活的）
               { dur:1,   p:[0.999, 1],      sp:[0, 0], st:'已完成' }
           ]}
         同一个 id 再发一条，就是从那一刻起换一套分段（等于"重新下载"从 0 开始）。
         求值见 procAt()：段内线性，任意 t 可重算，所以跳帧 / 倒渲 / 分段渲都对。 */
      PROC.push({ t: t, id: a.id, segs: a.segs || [], endSt: a.endSt || '' });
    } else if (a.act === 'amb') {
      /* 环境底层声：铺满 [t, loopTo] 的一层底噪（风扇 / 硬盘 / 电流）。
         它必须能穿过黑场——片子最后三秒观众什么都看不见，但得听见机器还在转。 */
      AMBEV.push({ t: t, t0: t, file: a.file || '风扇-循环.wav',
                   gain: a.gain === undefined ? 0.3 : a.gain,
                   loopTo: a.loopTo === undefined ? cfg.dur : a.loopTo });
    } else if (a.act === 'fs') {
      /* 改一条文件记录。set 里写什么改什么——只改 sizeText 也行，改 name / icon / kind 都行。
         这是"同一份数据被两个窗口看到"的关键：改完之后，所有读这条记录的窗口
         下一帧一起变，剧本不需要去通知任何一个窗口。
         示例：{ act:'fs', id:'d:bk:v', set:{ size:0, sizeText:'0 字节' } } */
      FSEV.push({ t: t, id: a.id, set: a.set || {} });
    } else if (a.act === 'fsdel') {
      /* 删一条。默认进回收站（parent 改成 'recycle'，原目录记在 origParent），
         写 keep:true 才是彻底删掉（回收站里也看不见）。
         示例：{ act:'fsdel', id:'d:bk:v' } */
      FSEV.push({ t: t, id: a.id, del: true, keep: !!a.keep });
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
    return t;
  }

  /* 原语包：给注册动词用。
     动词只能通过它做事——这样动词不依赖 DOM、不依赖窗口实现，
     换一套皮肤、换一集剧本都还能跑。 */
  function kitFor(t) {
    /* fire(obj, when)：补一条动作。默认落在当前 t；给 when 就落在那一秒——
       动词要"先弹菜单、半秒后再点"这种一小段动作，靠它拼。 */
    var kitTime = t;
    function fire(obj, when) {
      var start = runAct(obj, when === undefined ? kitTime : when);
      kitTime = Math.max(kitTime, start, lastT);
      return start;
    }
    return {
      t: t,
      fire: fire,
      time: function () { return kitTime; },
      /* 窗口 */
      open: function (win, o) {
        o = o || {};
        fire({ act: 'open', win: win, x: o.x, y: o.y, also: o.also, sound: o.sound, gain: o.gain });
      },
      close: function (win) { fire({ act: 'close', win: win }); },
      focus: function (win) { fire({ act: 'focus', win: win }); },
      /* 鼠标 */
      dbl: function (on, o) {
        o = o || {};
        fire({ act: 'dbl', on: on, fx: o.fx, fy: o.fy, dur: o.dur, speed: o.speed, dwell: o.dwell });
      },
      click: function (on, o) {
        o = o || {};
        fire({ act: 'click', on: on, fx: o.fx, fy: o.fy, dur: o.dur, speed: o.speed, dwell: o.dwell });
      },
      move: function (x, y, o) {
        o = o || {};
        fire({ act: 'move', x: x, y: y, dur: o.dur, speed: o.speed });
      },
      /* 文字 */
      type: function (on, text, o) {
        o = o || {};
        fire({ act: 'type', on: on, text: text, segs: o.segs, send: o.send,
               sendDelay: o.sendDelay, sendAt: o.sendAt, clock: o.clock,
               gap: o.gap, commitGap: o.commitGap, typo: o.typo, seed: o.seed,
               dur: o.dur, cps: o.cps, replace: o.replace });
      },
      send: function (on, o) {
        o = o || {};
        fire({ act: 'send', on: on, clock: o.clock });
      },
      msg: function (o) { fire({ act: 'msg', who: o.who, text: o.text, clock: o.clock,
                                  win: o.win, from: o.from, moji: o.moji, mem: o.mem, seed: o.seed }); },
      /* 浏览器 */
      go: function (url) { fire({ act: 'go', url: url }); },
      scroll: function (o) { fire({ act: 'scroll', win: o.win, by: o.by, dur: o.dur }); },
      /* 其他装置 */
      skin: function (o) { fire({ act: 'skin', win: o.win, mode: o.mode, dur: o.dur,
                                  spread: o.spread, seed: o.seed, to: o.to }); },
      /* 镜头：在剧本里现插一个关键帧（cameraZoom 这类动词用）。
         整集的静态 CAMERA 表仍然照旧，两者合并后按时间排序。 */
      cam: function (o) {
        CAMEV.push({ t: kitTime, s: o.s === undefined ? 1.4 : o.s, on: o.on, follow: o.follow,
                     cx: o.cx, cy: o.cy, dx: o.dx, dy: o.dy,
                     move: o.move, ease: o.ease });
      },
      clock: function (text) { fire({ act: 'clock', text: text }); },
      tt: function (o) { fire({ act: 'tt', kind: o.kind, idx: o.idx, seek: o.seek, sound: o.sound }); },
      balloon: function (o) { fire({ act: 'balloon', title: o.title, text: o.text,
                                     icon: o.icon, dur: o.dur, sound: o.sound }); },
      sfx: function (o) { fire({ act: 'sfx', type: o.type, file: o.file, gain: o.gain }); },
      wait: function (dur) { fire({ act: 'wait', dur: dur }); },
      /* 查询 */
      win: function (key) { return WINS[key] || null; },
      isOpen: function (key) {
        var s0 = stateAt(t)[key];
        return !!(s0 && s0.open);
      },
      clockText: function () { return clockTextAt(t); },
      openWins: function () {
        var out = [];
        for (var k2 in WINS) {
          var s2 = stateAt(t)[k2];
          if (s2 && s2.open) out.push(k2);
        }
        return out;
      },
      mouse: function () { return mouseAt(t); },
      fieldText: function (fid) { return fieldTextAt(fid, t); },
      cfg: cfg
    };
  }

  /* 顺序动作在上一条编译完成后排期，包含实际输入、发送和鼠标到达时间。
     显式 t 保留原剧本锚点。hold 控制气泡、环境声等并行事件的游标占用。 */
  var cursor = 0, hasRelative = false;
  (cfg.script || []).forEach(function (a, i) {
    var relative = a.t === undefined;
    var requested = relative ? cursor : a.t;
    hasRelative = hasRelative || relative;
    var started = runAct(a, requested);
    var take = a.hold !== undefined ? a.hold
      : (a.dur !== undefined ? a.dur - (a.from || 0)
        : (a.act === 'proc' || a.act === 'amb' || a.act === 'sfx' || a.act === 'nudge' ? 0.01 : 0.4));
    cursor = Math.max(started + take, lastT);
    var completed = Math.max(started, lastT);
    if (a.act === 'wait' || a.act === 'scroll') completed = Math.max(completed, started + (a.dur || 0));
    var result = { i: i, id: a.id, act: a.act, t: started, requested: requested,
                   completed: completed, end: cursor, dur: a.dur,
                   arg: a.text || a.app || a.window || a.to || a.page || '' };
    ACTIONS.push(result);
    if (a.id) {
      if (actionById[a.id]) throw new Error('重复的动作标识 ' + a.id);
      actionById[a.id] = result;
    }
    if (a.expect && a.act === 'type') stateChecks.push({
      expected: a.expect, start: started, end: completed, label: a.id || a.act
    });
  });
  if (hasRelative) cfg.dur = Math.max(cfg.dur, cursor);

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
     on:'p5' 就是"把镜头对准这个元素"，比手算 dx/dy 靠谱得多。
     CAMERA 表（整集静态）+ CAMEV（剧本里 cameraZoom 这类动词现插的关键帧）合并，
     按时间排序——静态表和即时动作两条路并存，谁也不用改谁。 */
  CAM = (cfg.camera || []).concat(CAMEV).map(function (c) {
    c = Object.assign({}, c, { t: actionTime(c, c.t === undefined ? 0 : c.t) });
    if (c.expect) stateChecks.push({ expected: c.expect, start: c.t, end: c.t, label: '镜头 ' + c.afterAction });
    var p = { x: DW / 2, y: DH / 2 };
    if (c.cx !== undefined) p = { x: c.cx, y: c.cy };
    else if (c.on) {
      p = pointOf(c.on, stateAt(c.t), c.fx === undefined ? 0.5 : c.fx,
                                    c.fy === undefined ? 0.5 : c.fy);
      p.x += c.dx || 0; p.y += c.dy || 0;
    } else if (c.follow) {
      var w = stateAt(c.t)[c.follow];
      p = { x: w.x + WINS[c.follow].w / 2, y: w.y + WINS[c.follow].h / 2 };
      p.x += c.dx || 0; p.y += c.dy || 0;
    } else if (c.between) {
      var sa2 = stateAt(c.t), A = c.between[0], B = c.between[1];
      var ax = sa2[A].x + WINS[A].w / 2, ay = sa2[A].y + WINS[A].h / 2;
      var bx = sa2[B].x + WINS[B].w / 2, by = sa2[B].y + WINS[B].h / 2;
      p = { x: (ax + bx) / 2 + (c.dx || 0), y: (ay + by) / 2 + (c.dy || 0) };
    }
    return { t: c.t, s: c.s, cx: p.x, cy: p.y, move: c.move, ease: c.ease };
  }).sort(function (a, b) { return a.t - b.t; });
  if (!CAM.length) CAM = [{ t: 0, s: 1, cx: DW / 2, cy: DH / 2 }, { t: cfg.dur, s: 1, cx: DW / 2, cy: DH / 2 }];
  /* 只有一条镜头关键帧（剧本用 cameraZoom 动词现插的）时，lerpTrack 会把
     "第一帧之前"也当成那一帧——整片从 0 秒就处于推近状态，任务栏被切掉。
     补一条 0 秒的全景基线。片头本身就是推近的集（CAM[0].t === 0）不受影响。 */
  else if (CAM[0].t > 0) CAM.unshift({ t: 0, s: 1, cx: DW / 2, cy: DH / 2 });

  /* 按最终事件表复核整个操作区间，捕获输入中途被切窗或最小化的情况。 */
  stateChecks.forEach(function (check) {
    var times = [check.start, check.end];
    EV.concat(MINEV).forEach(function (event) {
      if (event.t > check.start && event.t < check.end) times.push(event.t);
    });
    times.forEach(function (t) { checkWindow(check.expected, t, check.label); });
  });

  /* 音效时间表：与画面同源，保证音画同步 */
  MSGS.forEach(function (m) { if (m.t > 0 && m.who !== 'me' && m.sound !== false) sfx(m.t, 'msg'); });
  TYPES.forEach(function (ty) {
    ty.keys.forEach(function (kk, i) {
      /* 粘贴是静音的：Ctrl+V 不发声，一大段字"啪"地出现才是对的。
         出声就把"她不是打的"这件事说破了。 */
      if (kk.kind === 'paste') return;
      /* 空格 / 退格 / 整段删除用大键音色；其余字母键走 9 种变体轮换 */
      var type = (kk.kind === 'space' || kk.kind === 'bs' || kk.kind === 'del') ? 'space' : 'key';
      sfx(kk.t, type, { seed: Math.round(kk.t * 1000) + i });
    });
  });
  /* 点击音四变体：
       click_l 单击 / click_r 右键 / click_m 菜单项（轻）/ click_d 双击（两下 90ms）。
     双击只发一条 click_d（它自带第二下），不再给两下各发一条 l，否则会响四声。
     每个变体再按 seed 做 ±12% 的轻重起伏，连续点击不会像复读机。 */
  EV.forEach(function (e, i) {
    if (cfg.uiSound === false) return;
    if (e.kind === 'rclick') { sfx(e.t, 'rclick', { seed: 200 + i }); return; }
    if (e.kind !== 'click') return;
    if (e.variant === 'dbl1') sfx(e.t, 'clickd', { seed: 200 + i });
    else if (e.variant === 'dbl2') return;   /* 第二下已经在 click_d.wav 里了 */
    else if (e.variant === 'menu' || /^ie-mi-|^ctx-/.test(e.on || '')) sfx(e.t, 'clickm', { seed: 200 + i });
    else sfx(e.t, 'click', { seed: 200 + i });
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

/* 页面当前的滚动量 = 累计滚动 - 上一次换页时的累计滚动。
   换页就是换了一张纸，滚动位置必须回到顶上（真浏览器就是这样）；
   不这么做，前一页往下滚过的像素会整段带进下一页——
   第 01 集百度结果页第一屏凭空少了 480px 就是这条。 */
function pageScrollAt(t) {
  var w = cfg.browser && cfg.browser.win;
  if (!w) return 0;
  var nv = navAt(t);
  var base = (nv.tLoad >= 0) ? scrollAt(w, nv.tLoad) : 0;
  return scrollAt(w, t) - base;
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

/* 候选条：弹在插入符正下方（Windows 输入法就是这么弹的，
   不是挂在输入框底边上——挂底边会压住窗口底栏按钮）。
   必须在 renderAt 的最后调用：这时候网页已经切到该有的那一页、窗口也已经摆好，
   量出来的插入符位置才是这一帧的真实位置。 */
function drawIME(ime) {
  var st = stateAt(renderAt.t || 0);
  var field = ime.field, key = ime.key;
  if (!ime.comp || !field || !OWNER[field] || !st[OWNER[field]] || !st[OWNER[field]].open) {
    $ime.style.display = 'none';
    return;
  }
  $ime.style.display = 'block';
  var c = '';
  /* 高亮：正在敲字母时高亮第 1 个（真实输入法的样子）；
     按数字键那一瞬间高亮被选中的那个。 */
  var hi = (key.kind === 'num') ? key.sel : 0;
  key.cand.forEach(function (wd, i) {
    c += '<span class="c' + (i === hi ? ' sel' : '') + '"><span class="n">' + (i + 1) + '</span>' + esc(wd) + '</span>';
  });
  c += '<span class="pg"><i>◀</i><i>▶</i></span>';
  $imecand.innerHTML = c;

  var dr = $desk.getBoundingClientRect();
  /* 桌面在预览里是缩放的（成片模式不缩放）：先按缩放比换回桌面坐标 */
  var sc = dr.width / DW || 1;
  var input = elementAt(field, renderAt.t || 0);
  var cn = input && input.querySelector('.caret');
  var cr = cn ? cn.getBoundingClientRect() : null;
  if (cr && (cr.width || cr.height)) {
    $ime.style.left = Math.round((cr.left - dr.left) / sc) + 'px';
    $ime.style.top  = Math.round((cr.bottom - dr.top) / sc + 1) + 'px';
  } else {
    var o0 = offsetAt(field, renderAt.t || 0), ow0 = st[OWNER[field]];
    $ime.style.left = (ow0.x + (o0 ? o0.x : 0) + 6) + 'px';
    $ime.style.top  = (ow0.y + (o0 ? o0.y : 0) + 24) + 'px';
  }
  var iw = $ime.offsetWidth, dw = $desk.clientWidth;
  if (parseFloat($ime.style.left) + iw > dw - 4) {
    $ime.style.left = Math.max(2, dw - 4 - iw) + 'px';
  }
}

function renderAt(t) {
  renderAt.t = t;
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
    /* 最小化：窗口还在（任务栏上那个按钮也还在），只是不显示。
       XP 收窗是瞬时动作，没有过渡——见下面 min 分支的处理。 */
    var mnEv = null;
    MINEV.forEach(function (ev) { if (ev.win === k && ev.t <= t) mnEv = ev; });
    if (mnEv) {
      var mAge = t - mnEv.t;
      if (mnEv.min) {
        /* XP 的「−」一按就没了：没有 Win7 那种缩成缩略图再淡出的动画。
           以前给 0.13 秒半透明缩放，中间帧会透出底下的聊天窗，像一块玻璃，
           一眼是后来的系统；就算压到 2 帧，抽帧照样能抓到半透明的鬼影。
           真的机器上是"啪"一下消失，任务栏那个按钮亮起来——就这么收。 */
        if (mAge > 0) { e.style.display = 'none'; continue; }
        e.style.display = 'block';
        e.style.left = w.x + 'px'; e.style.top = w.y + 'px'; e.style.zIndex = 100 + w.z;
        if (WINS[k].frame) WINS[k].frame(t);
        continue;
      }
      /* XP 的窗是"啪"一下出来的：没有从 60% 长到 100% 那套缩放。
         以前留 0.14 秒缩放，等于给每个窗口都加了现代 UI 的弹出动画，
         一眼就不是 2008 年的机器。这里只保留显示，不给任何过渡。 */
      if (mAge < 0.14) {
        e.style.display = 'block';
        e.style.opacity = 1;
        e.style.transform = 'none';
        e.style.left = w.x + 'px'; e.style.top = w.y + 'px';
        e.style.zIndex = 100 + w.z;
        var topNow = false;
        for (var kk2 in st) if (st[kk2].open && st[kk2].z > w.z) topNow = true;
        e.classList.toggle('inactive', topNow);
        if (WINS[k].frame) WINS[k].frame(t);
        continue;
      }
    }
    e.style.display = 'block';
    e.style.left = w.x + 'px'; e.style.top = w.y + 'px';
    e.style.zIndex = 100 + w.z;
    e.style.opacity = 1;
    e.style.transform = 'none';
    e.classList.toggle('inactive', k !== top);
    /* 标题也能随时间变：资源管理器一扇窗走三层，标题栏必须跟着换
       （"我的电脑" 停在 D:\备份 上，一帧就能被看出是贴图）。
       titleTexts:[{t,title}] 和地址栏的 paths 用同一串时刻。 */
    if (WINS[k].titleTexts) {
      var ttl = WINS[k].title;
      WINS[k].titleTexts.forEach(function (x) { if (x.t <= t) ttl = x.title; });
      var tte = el(k + '-ttext');
      if (tte && tte.textContent !== ttl) tte.textContent = ttl;
    }
    /* 窗口工厂的逐帧刷新（进度条、逐字吐字、控制台输出等），必须早于异常层 */
    if (WINS[k].frame) WINS[k].frame(t);
  }

  /* 任务栏按钮：随打开的窗口生成（弹窗不占任务栏，和 XP 一致） */
  var tb = '', order = [];
  for (k in WINS) if (st[k].open && !WINS[k].modal && !WINS[k].noTask) order.push(k);
  order.sort(function (a, b) { return st[a].tOpen - st[b].tOpen; });
  /* 按钮宽度要按数量缩：以前写死 146px + 间隔 150，
     开到第 7 个窗口就顶到托盘上去了（真机 XP 会自动压窄）。
     托盘 + 时钟大概吃掉 200px，剩下的均分，最窄 92px。 */
  var tbn = order.length;
  var tstep = Math.min(150, Math.floor((DW - 200) / Math.max(1, tbn)));
  var tbw = Math.max(92, tstep - 4);
  order.forEach(function (key, i) {
    /* 皮肤没给 icon 就不画 <img>——以前这里直接拼 src="undefined"，
       任务栏每重画一次就 404 一次（file:// 下刷屏，但画面看不出来）。 */
    var ic = WINS[key].icon;
    /* 最小化的窗口按钮是"凸"的（去掉 on），而且位置不变——XP 里它不会消失。
       未读闪烁时加 flash，颜色由 t 算，不用 CSS 动画（那会跟真实时钟走）。 */
    var isMin = minAt(key, t);
    var fl = flashAt(key, t);
    /* 任务栏上的字跟着标题走：资源管理器导航时，标题变了按钮也得变
       （按钮还写着"我的电脑"、窗里已经在 D:\备份，是最容易穿帮的一处） */
    var tbtnTitle = WINS[key].title;
    if (WINS[key].titleTexts) {
      WINS[key].titleTexts.forEach(function (x) { if (x.t <= t) tbtnTitle = x.title; });
    }
    tb += '<div class="tbtn' + ((key === top && !isMin) ? ' on' : '') +
          (fl === 1 ? ' flash' : '') + '" id="tb-' + key + '"' +
          ' style="left:' + (i * tstep) + 'px;width:' + tbw + 'px">' +
          (ic ? '<img src="' + ic + '">' : '') + esc(tbtnTitle) + '</div>';
  });
  $tbtns.innerHTML = tb;

  /* 输入框：已上屏文字 + 正在敲的拼音 + 光标；敲拼音时下方弹候选条 */
  var activeField = null, activeKey = null;
  /* "这个框现在有焦点"有寿命：打完最后一个键再宽限 1 秒，之后就算失焦。
     以前它一路记到片尾，结果地址栏打完一次网址就永远停在"正在打字"状态，
     页面翻到哪儿地址栏都还是上一次手打的那半截（点贴吧链接进去，
     地址栏还写着 news.xinlang.com.cn）。真实浏览器是回车那一刻就换成完整地址。 */
  TYPES.forEach(function (ty) { if (ty.t <= t && t <= ty.tEnd + 1.0) activeField = ty.on; });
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
    var txt = fieldTextAt(f, t) + (f === activeField ? composing : ''), n = elementAt(f, t);
    if (!n) continue;
    var caret = (f === activeField) ? '<span class="caret"></span>' : '';
    /* 有选区就画反白：XP 的选中色是 #316ac5 实底白字。
       选区里不画光标——真实输入框选中时也没有插入符。 */
    var sSel = selAt(f, t, txt.length);
    if (sSel) {
      n.innerHTML = esc(txt.slice(0, sSel.a)) +
                    '<span class="txt-sel">' + esc(txt.slice(sSel.a, sSel.b)) + '</span>' +
                    esc(txt.slice(sSel.b));
    } else {
      n.innerHTML = esc(txt) + caret;
    }
  }
  /* 候选条要等窗口、网页都摆到这一帧该在的位置之后再量——所以这里只记下来，
     到 renderAt 最后一步再画（见 drawIME）。以前在这儿直接量，量到的是上一帧
     的布局：网页还 display:none，插入符 rect 全是 0，候选条就贴在屏幕左上角。 */
  var imeNow = { field: activeField, key: activeKey, comp: composing };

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
    if (box) {
      box.innerHTML = html;
      /* 装不下的时候才贴到底（新消息可见）；装得下时留在顶部。
         这一步也是 t 的纯函数：scrollTop 只由当前内容高度决定。
         但"往上翻聊天记录"也是真事（第 01 集 00:38 他就翻了十几屏）：
         scroll 动作写 {win:'chat', by:-110} 时，偏移量由 scrollAt 给，
         maxY + 负偏移 = 往上；全都钳在 [0, maxY] 里，
         所以跳帧、倒渲、分段渲出来的滚动位置都一样。 */
      var maxY = Math.max(0, box.scrollHeight - box.clientHeight);
      var off = scrollAt(c.key, t);
      box.scrollTop = Math.max(0, Math.min(maxY, maxY + off));
    }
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
    /* 空白页的地址栏是空的——真实 IE6 打开时不会写 about:blank */
    if (urlEl && !typingUrl) urlEl.textContent = (nav.url === 'about:blank' ? '' : nav.url);
    var pgs = document.querySelectorAll('.pg');
    for (var i = 0; i < pgs.length; i++) {
      var pg = pgs[i], isCur = pg.getAttribute('data-url') === nav.url && loaded;
      pg.style.display = isCur ? 'block' : 'none';
      if (isCur) pg.style.transform = 'translateY(' + (-pageScrollAt(t)) + 'px)';
    }
    /* 标题只写自己那个 span（<k>-ttext），别碰整个标题栏。
       老剧本写的是 titleSlot:'<k>-title'（整个标题栏），这里兼容一下：
       优先用 -ttext，没有才退回 titleSlot。 */
    var tt = el(b.win + '-ttext') || el(b.titleSlot);
    if (tt) tt.textContent = loaded ? (page.title || WINS[b.win].title) : WINS[b.win].title;
    var sbar = el(b.statusSlot);
    /* 空白页的状态栏也是"完毕"——不能露 about:blank */
    if (sbar) sbar.textContent = loaded ? (page.status || '完毕')
      : (nav.url === 'about:blank' ? '完毕' : '正在打开网页 ' + nav.url + ' ...');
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
  /* 托盘图标的"工作中"闪烁（迅雷在下载、防火墙在拦东西）。
     同一件事：由 t 算相位，不靠 CSS animation——逐帧截图时才不会飘。 */
  (cfg.tray || []).forEach(function (it) {
    if (typeof it === 'string' || !it.pulse || !it.id) return;
    var e = el(it.id); if (!e) return;
    var on = false;
    it.pulse.forEach(function (x) {
      if (t >= x[0] && t < x[1]) on = (Math.floor((t - x[0]) * 5) % 2 === 0);
    });
    var want = (on && it.on) ? it.on : it.src;
    if (e.getAttribute('src') !== want) e.setAttribute('src', want);
  });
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

  /* 黑场：压在开机和屏保之上。存在黑场时它们都不用算了——
     那一段屏幕本来就是黑的，省下重绘（长片里这段能省不少）。 */
  var blk = null;
  for (var bi2 = 0; bi2 < BLKEV.length; bi2++) {
    var bv = BLKEV[bi2];
    if (t >= bv.t && t < bv.t + bv.dur) blk = bv;
  }
  if ($blk) {
    if (blk) {
      if ($blk.style.display !== 'block') $blk.style.display = 'block';
      /* CRT 关机：亮度先塌成一条贯穿屏幕的白线，再从两端收成中间一个白点，
         最后白点熄灭。原片 S95 逐帧就是 425.4 整屏 → 白线 → 白点 → 426.0 纯黑。
         纯函数：只按 (t - blk.t) 算，跳帧重渲都一样。 */
      var line = $blk.querySelector('#crtline');
      if (line) {
        if (blk.crt) {
          var u = clamp((t - blk.t) / Math.min(blk.dur, 0.5), 0, 1);
          var w, h, op;
          if (u < 0.35) {                    /* 0→0.175s 画面塌成横线 */
            var k = u / 0.35;
            w = DW; h = Math.max(2, DH * (1 - k * 0.99)); op = 1;
          } else if (u < 0.78) {             /* 0.175→0.39s 横线两端收缩 */
            var k2 = (u - 0.35) / 0.43;
            w = DW * (1 - k2 * 0.97); h = 3; op = 1;
          } else {                           /* 0.39→0.5s 白点熄灭 */
            var k3 = (u - 0.78) / 0.22;
            w = DW * 0.03; h = 3; op = 1 - k3;
          }
          line.style.display = 'block';
          line.style.width = w + 'px';
          line.style.height = h + 'px';
          line.style.left = ((DW - w) / 2) + 'px';
          line.style.top = ((DH - h) / 2) + 'px';
          line.style.opacity = op;
        } else if (line.style.display !== 'none') {
          line.style.display = 'none';
        }
      }
    } else if ($blk.style.display !== 'none') {
      $blk.style.display = 'none';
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
  $cursor.style.display = (blk || bt || (sson && sson.on)) ? 'none' : 'block';

  /* 镜头：出片时什么都不做（交给后期裁切）；预览时用 CSS 模拟一下 */
  if (previewCam) {
    var c = cam, kk = 1.40625 * c.s;
    $desk.style.transform = 'translate(' + (720 - kk * (c.x + c.w / 2)) + 'px,' +
                                         (540 - kk * (c.y + c.h / 2)) + 'px) scale(' + kk + ')';
  } else {
    $desk.style.transform = 'none';
  }

  /* 最后一层：候选条。窗口和网页都已经摆好了，这时候量插入符才是对的 */
  drawIME(imeNow);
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
  click: '键盘/click_l.wav',
  rclick:'键盘/click_r.wav',
  clickm:'键盘/click_m.wav',   /* 菜单项：轻 */
  clickd:'键盘/click_d.wav',   /* 双击：两下，自带 90ms 间隔 */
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
  click: 0.52, rclick: 0.52, clickm: 0.42, clickd: 0.52,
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
  /* 点击也一样：同一个微动连按 80 次，增益不动就是复读机。±12% 足够听出差别，
     又不至于把"轻点菜单"和"用力按按钮"的区分盖掉。seed 是确定的，重渲不变。 */
  if (/^click/.test(e.type) && e.seed !== undefined) g *= 0.88 + rng(e.seed + 31)() * 0.24;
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
  /* 同一刻、同一个文件只贴一次。build 在某些路径上会跑两遍（注册一次、applyCfg
     一次），以前只有 3 条手写音效看不出来，接了 600 多条击键声就变成"每下响两声"。 */
  var out = [], seen = {};
  function add(e) {
    var f = sfxFile(e);
    if (!f) return;
    var k = e.t.toFixed(4) + '|' + f;
    if (seen[k]) return;
    seen[k] = 1;
    out.push({ t: +e.t.toFixed(4), file: f, gain: +sfxGain(e).toFixed(3) });
  }
  /* 击键声不读 SFX，从 TYPES 现算。
     SFX 是"剧本里写了几条 sfx"，build 跑两遍就双份；TYPES 是引擎自己的按键队列，
     每条打字动作只有一份，是这件事的唯一真源。 */
  SFX.forEach(function (e) {
    if (e.type === 'key' || e.type === 'space') return;   /* 那部分交给下面 */
    add(e);
  });
  if (cfg.keySound !== false) {
    TYPES.forEach(function (ty) {
      var ks = ty.keys || [];
      for (var i = 0; i < ks.length; i++) {
        var kk = ks[i];
        var code = kk.ch ? kk.ch.charCodeAt(0) : (kk.py ? kk.py.charCodeAt(0) : 5);
        add({ t: kk.t, type: kk.kind === 'space' ? 'space' : 'key',
              seed: Math.round(ty.t * 100) * 131 + i * 37 + code });
      }
    });
  }
  /* 环境底层声：一条铺满 [t, loopTo] 的事件，混音时按采样长度反复贴。
     loop:true 是在告诉 render.js「这不是响一下，是"一直在响"」——
     这两件事在数据上必须分开表示，否则风扇永远是"每两秒叮一下"。 */
  AMBEV.forEach(function (a) {
    out.push({ t: +a.t.toFixed(4), file: a.file, gain: +a.gain.toFixed(3),
               loop: true, loopTo: +a.loopTo.toFixed(4) });
  });
  out.sort(function (a, b) { return a.t - b.t; });
  return out;
}

/* ---------- 过程轨道求值 ----------
 * procAt('dl1', t) → { p, sp, st, seg, k, done, t }
 *   p  进度 0..1 · sp 速度 · st 状态文字 · seg/k 在第几段、段内进度
 * 严格是 t 的纯函数：同一条轨道，任何时刻单独问都有唯一答案，
 * 所以任意跳帧、倒着渲、只渲中间 8 秒，结果都一样。
 */
function numAt(v, k) {
  if (v === undefined || v === null) return null;
  if (typeof v === 'number') return v;
  if (!v.length) return null;
  if (v.length === 1) return v[0];
  return v[0] + (v[1] - v[0]) * k;
}
function procAt(id, t) {
  var e = null;
  for (var i = 0; i < PROC.length; i++) {
    if (PROC[i].id === id && PROC[i].t <= t) e = PROC[i];
  }
  if (!e) return null;
  var total = 0, s;
  for (s = 0; s < e.segs.length; s++) total += (e.segs[s].dur === undefined ? 0.4 : e.segs[s].dur);
  var u = t - e.t, acc = 0;
  for (s = 0; s < e.segs.length; s++) {
    var g = e.segs[s], d = (g.dur === undefined ? 0.4 : g.dur);
    var last = (s === e.segs.length - 1);
    if (u < acc + d || last) {
      var k = d > 0 ? (u - acc) / d : 1;
      if (k < 0) k = 0;
      if (k > 1) k = 1;
      var pp = numAt(g.p, k);
      /* 状态文字的优先级：走到 100% 就是走完了（endSt 兜底），
         否则用段内写的，再否则留空让皮肤自己按速度描述。 */
      var stt = (pp !== null && pp >= 1)
        ? (e.endSt || '已完成')
        : ((last && u >= total && e.endSt) ? e.endSt : (g.st || ''));
      return {
        p: pp, sp: numAt(g.sp, k), st: stt,
        seg: s, k: k, done: u >= total, t: u
      };
    }
    acc += d;
  }
  return null;
}

/* ---------- 虚拟文件系统求值 ----------
 * 全部是 t 的纯函数，和 procAt 同一路子：不累加、不记"当前状态"，
 * 每条记录都是"初始记录 + 到 t 为止的事件"现算出来的。
 *
 *   fsRec(id, t)       一条记录的当前样子（含 parent / del 状态）
 *   fsKids(dir, t)     某个目录里此刻有哪些条目（已排序：目录在前）
 *   fsSize(id, t)      字节数；目录递归汇总（sum:true 的目录靠它显示"0 字节"）
 *   fsText(id, t)      列表/属性框里显示的大小文字
 *   fsList(dir, t)     filelist 插槽直接吃的行数组
 */
function fsIcon(v, isDir) {
  if (!v) return 'assets/icons/' + (isDir ? 'folder.png' : 'textfile.png');
  return v.indexOf('/') >= 0 ? v : 'assets/icons/' + v;
}
function fmtSize(n) {
  if (!n) return '0 字节';
  var u = ['字节', 'KB', 'MB', 'GB', 'TB'], i = 0, v = n;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  if (i === 0) return v + ' 字节';
  var s = (v >= 100) ? String(Math.round(v))
        : (v >= 10) ? v.toFixed(1).replace(/\.0$/, '')
        : v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return s + ' ' + u[i];
}
function fsRec(id, t) {
  if (!FS0 || !FS0[id]) return null;
  var r = {}, k;
  for (k in FS0[id]) r[k] = FS0[id][k];
  r.id = id;
  r.type = r.type || 'file';
  var gone = false, baseParent = r.parent;
  for (var i = 0; i < FSEV.length; i++) {
    var e = FSEV[i];
    if (e.id !== id || e.t > t) continue;
    if (e.del) {
      if (e.keep) { gone = true; }
      else {
        if (r.origParent === undefined) r.origParent = baseParent;
        r.parent = 'recycle';
      }
    } else if (e.set) {
      for (k in e.set) r[k] = e.set[k];
      /* 显式改了 parent（从回收站里"还原"）就把"原来的位置"抹掉 */
      if (e.set.parent !== undefined) { delete r.origParent; baseParent = e.set.parent; }
    }
  }
  r.del = gone;
  return r;
}
function fsKids(dir, t) {
  var out = [];
  for (var id in FS0) {
    if (id === dir) continue;
    var r = fsRec(id, t);
    if (!r || r.del || r.parent !== dir) continue;
    if (r.at !== undefined && t < r.at) continue;
    /* 回收站是引擎自动补的目录（parent 为 ''），但真机"我的电脑"里没有它——
       它只在桌面上当图标。noList 就是给这种"有记录、不该出现在列表里"的条目用的。 */
    if (r.noList) continue;
    out.push(r);
  }
  out.sort(function (a, b) {
    var da = a.type === 'dir' ? 0 : 1, db = b.type === 'dir' ? 0 : 1;
    if (da !== db) return da - db;
    return String(a.name || '').localeCompare(String(b.name || ''), 'zh');
  });
  return out;
}
var _fsDepth = 0;
function fsSize(id, t) {
  var r = fsRec(id, t);
  if (!r || r.del) return 0;
  if (r.type === 'dir') {
    if (_fsDepth > 8) return 0;            /* 防环：数据写错了也不至于把渲染卡死 */
    _fsDepth++;
    var s = 0, kids = fsKids(id, t);
    for (var i = 0; i < kids.length; i++) s += fsSize(kids[i].id, t);
    _fsDepth--;
    return s;
  }
  return typeof r.size === 'number' ? r.size : 0;
}
function fsText(id, t) {
  var r = fsRec(id, t);
  if (!r || r.del) return '';
  if (r.type === 'dir') {
    if (r.sum) return fmtSize(fsSize(id, t));
    return r.sizeText === undefined ? '' : r.sizeText;
  }
  if (r.sizeText !== undefined) return r.sizeText;
  return fmtSize(r.size || 0);
}
function fsList(dir, t) {
  return fsKids(dir, t).map(function (r) {
    return {
      id: r.id,
      name: r.name,
      icon: fsIcon(r.icon, r.type === 'dir'),
      size: fsText(r.id, t),
      kind: r.kind || (r.type === 'dir' ? '文件夹' : ''),
      date: r.date || '',
      at: r.at
    };
  });
}
/* 挂到 window 上必须【在这里】就做，不能等 start 末尾——
   measure() 要在量坐标之前跑一遍所有窗口的 frame()，那时窗口工厂（windows.js）
   会来问 window.fsList，晚一步就量不到动态生成的行，剧本点文件行全部点空。
   FS0 是 start 里才装的，但这里挂的只是函数引用，调用时才读，没问题。 */
window.fsRec = fsRec; window.fsKids = fsKids;
window.fsSize = fsSize; window.fsText = fsText;
window.fsList = fsList; window.fmtSize = fmtSize;

/* ============================================================
 * 10. 播放器
 * ============================================================ */
var degrade = false, cur = 0, playing = false, lastT = -1, playbackRAF = null;
var playbackStartedAt = 0, playbackStartedTime = 0;
function applyDegrade() {
  $stage.style.filter = degrade ? 'contrast(1.08) saturate(1.15) blur(0.6px)' : 'none';
  el('fx').textContent = '降质：' + (degrade ? '开' : '关');
}
function frame(t) {
  if (!Number.isFinite(t)) return;
  t = Math.max(0, Math.min(cfg.dur, t));
  cur = t;
  renderAt(t);
  el('seek').value = t;
  el('tt').textContent = t.toFixed(2) + ' / ' + cfg.dur.toFixed(2);
  if (document.activeElement !== el('jump-time')) el('jump-time').value = t.toFixed(2);
}
function seekTo(t) {
  if (!Number.isFinite(t)) return;
  pause();
  el('gate').style.display = 'none';
  frame(t);
}
function jumpToInput() {
  var input = el('jump-time');
  var value = input.value.trim();
  var valid = /^\d+(?:\.\d+)?$/.test(value);
  var t = Number(value);
  var parts = /^(\d+):([0-5]?\d(?:\.\d+)?)$/.exec(value);
  if (parts) {
    valid = true;
    t = Number(parts[1]) * 60 + Number(parts[2]);
  }
  input.setCustomValidity(valid && Number.isFinite(t) ? '' : '请输入秒数，例如 145.5，或分:秒，例如 2:25.5');
  if (!input.reportValidity()) return;
  seekTo(t);
  input.value = cur.toFixed(2);
}
function tick(now) {
  playbackRAF = null;
  if (!playing) return;
  // 预览用实际经过时间选取剧情时刻，避免显示器刷新率改变播放速度。
  // renderAt(t) 和逐帧导出仍由传入的剧情时刻确定画面。
  var t = playbackStartedTime + (now - playbackStartedAt) / 1000;
  if (t >= cfg.dur) { t = cfg.dur; playing = false; el('play').textContent = '播放'; }
  SFX.forEach(function (e) { if (e.t > lastT && e.t <= t) playSfx(e); });
  lastT = t; frame(t);
  if (playing) playbackRAF = requestAnimationFrame(tick);
}
function play() {
  if (playing) return;
  el('gate').style.display = 'none';
  initAudio();
  playbackStartedTime = cur;
  playbackStartedAt = performance.now();
  playing = true;
  lastT = cur - 0.001;
  el('play').textContent = '暂停';
  tick(playbackStartedAt);
}
function pause() {
  playing = false;
  if (playbackRAF !== null) cancelAnimationFrame(playbackRAF);
  playbackRAF = null;
  el('play').textContent = '播放';
}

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
    WINS = {}; OWNER = {}; OFF = {}; PAGE_OFF = {};
    ctxReset();
    buildDOM();
    measure();
    build();

    el('gate').addEventListener('click', function () { el('gate').style.display = 'none'; play(); });
    el('play').addEventListener('click', function () { playing ? pause() : play(); });
    el('seek').addEventListener('input', function () { seekTo(parseFloat(this.value)); });
    el('prev-frame').addEventListener('click', function () { seekTo(cur - 1 / 30); });
    el('next-frame').addEventListener('click', function () { seekTo(cur + 1 / 30); });
    el('jump').addEventListener('click', jumpToInput);
    el('jump-time').addEventListener('input', function () { this.setCustomValidity(''); });
    el('jump-time').addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        jumpToInput();
      }
    });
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
    window.procAt = procAt;     /* 皮肤用：查某条过程轨道在 t 时刻的值 */
    window.selAt = selAt;       /* 皮肤用：查某字段此刻被选中的字符区间 */
    window.textAt = textAt;     /* 皮肤用：查某个文档/输入框此刻的全文（记事本要它） */
    window.clipAt = clipAt;     /* 皮肤用：剪贴板里现在是什么 */
    window.minAt = minAt;
    window.histAt = histAt;
    /* fsRec / fsList 等在 fsList 定义处就已经挂上去了（measure 要早用），这里不重复挂 */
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
    /* 剧本时刻表：每条动作最终落在第几秒（游标算完之后的值）。
       调 shots / 对时间轴时不用再手算——playwright 里直接读。 */
    window.__acts = function () {
      return ACTIONS.map(function (a) { return Object.assign({}, a); });
    };
    window.__debug = { types: TYPES, drags: DRAGS, events: EV, cam: CAM, mouse: MOUSE,
                       navs: NAVS, scrolls: SCROLLS, msgs: MSGS, sfx: SFX, orig: ORIG,
                       point: pointOf, state: stateAt, off: OFF, owner: OWNER, chats: CHATS,
                       menus: MENUEV, encs: ENCN, skins: SKIN, sss: SSEV, boots: BOOTEV,
                       tt: TTEV, dial: DIALEV, net: NETEV, balloons: BALEV,
                       proc: PROC, amb: AMBEV, procAt: procAt,
                       fs: FSEV, fs0: FS0, fsRec: fsRec, fsKids: fsKids,
                       fsSize: fsSize, fsText: fsText, fsList: fsList,
                       ctx: CTXEV, refresh: REFEV,
                       mem: memText, moji: moji };

    fit();
    frame(0);
  }
};
})();
