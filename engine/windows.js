/* ============================================================
 * 桌面引擎 · 窗口工厂
 *
 * 以前每加一种窗口，都要在 apps.js 里手写一整套皮肤（chat / browser / panel）。
 * 这里把方向反过来：窗口 = 若干个「插槽」按顺序拼起来，插槽自己知道怎么画、
 * 怎么随时间变。剧本只描述内容，不描述 HTML。
 *
 * 用法（episodes/*.js）：
 *
 *   windows: {
 *     pc: Win.app({
 *       id: 'pc', title: '我的电脑', icon: 'assets/icons/mycomputer.png',
 *       w: 460, h: 300, skin: 'xp',
 *       parts: [
 *         { type: 'toolbar', items: [{ label: '文件(F)' }, { label: '编辑(E)' }] },
 *         { type: 'filelist', id: 'files', rows: [
 *             { icon: 'assets/icons/mycomputer.png', name: '本地磁盘 (C:)', size: '9.31 GB' }
 *         ]},
 *         { type: 'status', text: '4 个对象' }
 *       ]
 *     })
 *   }
 *
 * 插槽清单（可选，按数组顺序从上到下）：
 *   toolbar   菜单/工具条     { items:[{label,id,cur}], right }
 *   address   地址栏         { path, paths:[{t,text}], id, noBack, noFwd }
 *   sidebar   左侧竖列表     { w, title, items:[{text,id,on}] }
 *   split     左右两栏       { sideW, side:[插槽], main:[插槽] }
 *   msglist   对话气泡       { id, items:[{t,who,name,meta,text,cps,kind,id}] }
 *   text      文档正文       { id, paras:[...], reveal:{t0,cps} }
 *   filelist  文件列表       { id, cols:[...], rows:[{name,size,date,icon,at,sel,cls}] }
 *                            cols 项可以写 { key:'prog', bar:true, track:'dl1' } 画行内进度条
 *                            dirs:[{t,dir}] 让"当前目录"随时间变（双击文件夹进去）
 *   progress  进度条         { id, t0,t1,from,to,max,fmt,dec,label }
 *   console   命令行         { id, prompt, lines:[{t,text,cps,cls,ps}] }
 *   status    底部状态栏     { text, texts:[{t,text}] }
 *   spacer    撑开剩余空间   {} 或 { flex: 2 }
 *   html      任意 HTML      { html, frame? }——frame(t) 每帧调用，自己画会动的部分
 *
 * 三条约定：
 *   1. 一切"随时间变"的量都是 t 的纯函数（不做累加），任意跳帧都算得对；
 *   2. 所有生成的元素 id 都自动加窗口前缀（`<窗口id>-<插槽id>`），不会互相撞车；
 *   3. 插槽里可以给元素写 id，剧本就能拿它做 click / garble / rep / drop 的目标。
 *
 * 通用弹窗（不是普通窗口，是压在最上面的一块）：
 *   Win.dialog({
 *     id: 'dlg1', kind: 'warn', title: '安全警告',
 *     text: '允许「系统还原」读取你的整块硬盘吗？',
 *     buttons: [{ label: '是', id: 'yes' }, { label: '否', id: 'no' }]
 *   })
 *   按钮自带 data-close，引擎识别这个属性：点一下窗口就关，不用写 close 动作。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function el(id) { return document.getElementById(id); }
function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function smooth(u) { return u * u * (3 - 2 * u); }

/* ============================================================
 * 插槽：每个插槽返回 { html, frame? }
 *   html   一次性生成的静态结构
 *   frame(t) 可选，每帧调用；必须只依赖 t（不许累加）
 * ============================================================ */
var PART = {};

/* ---------- 菜单 / 工具条 ---------- */
PART.toolbar = function (id, p) {
  var h = '<div class="aw-tb">';
  (p.items || []).forEach(function (it) {
    h += '<span class="aw-tbi' + (it.cur ? ' cur' : '') + '"' +
         (it.id ? ' id="' + id + '-' + it.id + '"' : '') + '>' + esc(it.label || '') + '</span>';
  });
  if (p.right) h += '<span class="aw-tbr">' + esc(p.right) + '</span>';
  return { html: h + '</div>' };
};

/* ---------- 地址栏 ----------
 * 资源管理器/IE 的那一条：后退 · 前进 · 地址(D) · 输入框 · 转到。
 * 路径是 t 的纯函数：给 paths:[{t,text}] 就能"进目录时地址自己变"，
 * 不给就一直是 path。不写这条，双击文件夹进不去——观众会立刻发现。
 */
PART.address = function (id, p) {
  var pv = id + '-' + (p.id || 'addr');
  var segs = p.paths || null;
  function val(t) {
    var v = p.path || '';
    if (segs) segs.forEach(function (x) { if (x.t <= t) v = x.text; });
    return v;
  }
  return {
    html: '<div class="aw-addr">' +
            '<span class="aw-adb' + (p.noBack ? ' off' : '') + '" id="' + id + '-back">' +
              '<i class="l"></i>后退</span>' +
            '<span class="aw-adb' + (p.noFwd ? ' off' : '') + '" id="' + id + '-fwd">' +
              '<i class="r"></i>前进</span>' +
            '<span class="aw-adl">地址(D)<i></i></span>' +
            '<div class="aw-adi"><div class="aw-adt" id="' + pv + '"></div></div>' +
            '<span class="aw-adgo" id="' + id + '-go">转到<i></i></span>' +
          '</div>',
    frame: function (t) {
      var e = el(pv); if (!e) return;
      var s = val(t);
      if (e.textContent !== s) e.textContent = s;
    }
  };
};

/* ---------- 左侧竖列表 ---------- */
PART.sidebar = function (id, p) {
  var h = '<div class="aw-side" style="width:' + (p.w || 132) + 'px">';
  if (p.title) h += '<div class="aw-sdt">' + esc(p.title) + '</div>';
  (p.items || []).forEach(function (it) {
    h += '<div class="aw-sdi' + (it.on ? ' on' : '') + '"' +
         (it.id ? ' id="' + id + '-' + it.id + '"' : '') + '>' + esc(it.text || '') + '</div>';
  });
  return { html: h + '</div>' };
};

/* ---------- 左右两栏 ---------- */
PART.split = function (id, p) {
  var side = '', main = '', fns = [];
  (p.side || []).forEach(function (sp) { var r = make(id, sp); side += r.html; if (r.frame) fns.push(r.frame); });
  (p.main || []).forEach(function (sp) { var r = make(id, sp); main += r.html; if (r.frame) fns.push(r.frame); });
  return {
    html: '<div class="aw-split">' +
            '<div class="aw-l" style="width:' + (p.sideW || 140) + 'px">' + side + '</div>' +
            '<div class="aw-r">' + main + '</div>' +
          '</div>',
    frame: fns.length ? function (t) { for (var i = 0; i < fns.length; i++) fns[i](t); } : null
  };
};

/* ---------- 对话气泡 ----------
 * items 按 t 递增排。cps 给了就逐字吐出来（"正在输入"的手感）。 */
PART.msglist = function (id, p) {
  var box = id + '-' + (p.id || 'log');
  var items = p.items || [];
  function frame(t) {
    var n = el(box); if (!n) return;
    var h = '';
    for (var i = 0; i < items.length; i++) {
      var m = items[i];
      if (m.t !== undefined && m.t > t) continue;
      var full = m.text || '', txt = full;
      if (m.cps) {
        var k = Math.floor((t - (m.t || 0)) * m.cps);
        txt = full.slice(0, k < 0 ? 0 : k);
      }
      h += '<div class="aw-m' + (m.who ? ' ' + m.who : '') + (m.kind ? ' k-' + m.kind : '') + '"' +
           (m.id ? ' id="' + id + '-' + m.id + '"' : '') + '>';
      if (m.name || m.meta) {
        h += '<div class="aw-mh"><span class="aw-mn">' + esc(m.name || '') + '</span>' +
             (m.meta ? '<span class="aw-mm">' + esc(m.meta) + '</span>' : '') + '</div>';
      }
      h += '<div class="aw-mt">' + esc(txt) +
           (txt.length < full.length ? '<span class="aw-cur"></span>' : '') + '</div>';
      h += '</div>';
    }
    n.innerHTML = h;
  }
  return { html: '<div class="aw-msgs" id="' + box + '"></div>', frame: frame };
};

/* ---------- 文档正文 ----------
 * paras 可以是字符串，也可以是 { text, cls }。reveal 给了就逐字显现。 */
PART.text = function (id, p) {
  var box = id + '-' + (p.id || 'doc');
  var paras = (p.paras || []).map(function (x) { return typeof x === 'string' ? { text: x } : x; });
  var rv = p.reveal;
  function frame(t) {
    var n = el(box); if (!n) return;
    var limit = 1e9;
    if (rv) limit = Math.max(0, Math.floor((t - (rv.t0 || 0)) * (rv.cps || 26)));
    var used = 0, h = '';
    for (var i = 0; i < paras.length; i++) {
      var s = paras[i].text || '';
      if (used >= limit) break;
      var take = Math.min(s.length, limit - used);
      used += s.length;
      h += '<p' + (paras[i].cls ? ' class="' + paras[i].cls + '"' : '') + '>' +
           esc(s.slice(0, take)) + (take < s.length ? '<span class="aw-cur"></span>' : '') + '</p>';
    }
    n.innerHTML = h;
  }
  return { html: '<div class="aw-text' + (p.cls ? ' ' + p.cls : '') + '" id="' + box + '"></div>', frame: frame };
};

/* ---------- 文件列表 ----------
 * 两种数据源，二选一：
 *   1. rows:[...]          静态写死（实验室、一次性展示用）
 *   2. from:'目录id'       每帧从虚拟文件系统读（engine/desktop.js 的 fsList）
 *                          —— 剧本用 {act:'fs'} / {act:'fsdel'} 改数据，
 *                          所有引用同一目录的窗口下一帧一起变。
 * 选中高亮只能有一个：rows[].sel 是"从这一刻起被选中"，
 * 或者用 p.sel:[{t,row}] 做整条时间线（row 可以是下标或行 id）。
 * 走 from 时行 id 就是 fs 的 id，所以 p.sel 里直接写文件 id。 */
PART.filelist = function (id, p) {
  var box = id + '-' + (p.id || 'files');
  var cols = p.cols || [{ key: 'name' }, { key: 'size', w: 72, align: 'right' }, { key: 'date', w: 96, align: 'right' }];
  var head = '<div class="aw-row hd">';
  cols.forEach(function (c) {
    var label = c.label === undefined ? '' : c.label;
    head += '<div class="aw-cell' + (c.key === 'name' ? ' n' : '') + '" style="width:' +
            (c.key === 'name' ? 'auto' : (c.w || 80) + 'px') + ';text-align:' + (c.align || 'left') + '">' +
            esc(label) + '</div>';
  });
  head += '</div>';

  function frame(t) {
    var n = el(box); if (!n) return;
    /* 目录本身也可以是时间的函数：dirs:[{t,dir}] 就是"双击文件夹进去了"。
       和 address 的 paths 写成同一串时刻，地址栏和列表就会一起换——
       这是资源管理器最少要有的两件事，缺一件观众立刻看出是假的。 */
    var dir = p.from;
    if (p.dirs) p.dirs.forEach(function (x) { if (x.t <= t) dir = x.dir; });
    var rows = (dir !== undefined && window.fsList) ? window.fsList(dir, t) : (p.rows || []);
    var cur = null;
    if (p.sel) (p.sel || []).forEach(function (x) { if (x.t <= t) cur = x.row; });
    var h = '';
    rows.forEach(function (r, i) {
      if (r.at !== undefined && t < r.at) return;
      var on = (p.sel ? (cur === i || cur === r.id) : (r.sel !== undefined && t >= r.sel));
      h += '<div class="aw-row' + (on ? ' on' : '') + (r.cls ? ' ' + r.cls : '') + '"' +
           (r.id ? ' id="' + id + '-' + r.id + '"' : '') + '>';
      cols.forEach(function (c) {
        var v = r[c.key] === undefined ? '' : r[c.key];
        if (c.key === 'name') {
          h += '<div class="aw-cell n"><img src="' + (r.icon || ICON + 'textfile.png') + '">' + esc(v) + '</div>';
        } else if (c.bar) {
          /* 行内进度条。c.track 给 proc 轨道 id 时，这条会跟着那条轨道一直跑
             （迅雷的"99.8% 卡住"就是靠它：轨道停住，条也停住）。 */
          var num = v;
          if (c.track && window.procAt) num = window.procAt(c.track, t).p * 100;
          num = Math.max(0, Math.min(100, +num || 0));
          var dec = c.dec === undefined ? 1 : c.dec;
          h += '<div class="aw-cell bar" style="width:' + (c.w || 84) + 'px;text-align:' + (c.align || 'left') + '">' +
                 '<span class="aw-mini"><i style="width:' + num.toFixed(1) + '%"></i></span>' +
                 '<em>' + num.toFixed(dec) + '%</em>' +
               '</div>';
        } else {
          h += '<div class="aw-cell" style="width:' + (c.w || 80) + 'px;text-align:' + (c.align || 'left') + '">' +
               esc(v) + '</div>';
        }
      });
      h += '</div>';
    });
    n.innerHTML = h;
  }
  return {
    html: '<div class="aw-filebox">' + head + '<div class="aw-files" id="' + box + '"></div></div>',
    frame: frame
  };
};

/* ---------- 进度条 ----------
 * 纯 t 的函数：进度 = from + (to-from) * 进度时间比。所以拖时间轴不会"倒带错"。 */
PART.progress = function (id, p) {
  var k = p.id || 'prog';
  var bar = id + '-' + k + '-b', txt = id + '-' + k + '-t';
  var t0 = p.t0 || 0, t1 = (p.t1 === undefined ? t0 + 1 : p.t1);
  function frame(t) {
    var u = t1 <= t0 ? (t >= t1 ? 1 : 0) : clamp01((t - t0) / (t1 - t0));
    u = p.ease === false ? u : smooth(u);
    var v = (p.from || 0) + ((p.to === undefined ? 100 : p.to) - (p.from || 0)) * u;
    var span = p.max === undefined ? (p.to === undefined ? 100 : p.to) : p.max;
    var b = el(bar), x = el(txt);
    if (b) b.style.width = (span ? (v / span * 100) : 0).toFixed(2) + '%';
    if (x) {
      x.textContent = p.fmt
        ? p.fmt.replace(/\{v\}/g, p.dec ? v.toFixed(p.dec) : String(Math.round(v)))
        : String(p.dec ? v.toFixed(p.dec) : Math.round(v));
    }
  }
  return {
    html: '<div class="aw-prog">' +
            (p.label ? '<div class="aw-pgl">' + esc(p.label) + '</div>' : '') +
            '<div class="aw-pgb"><i id="' + bar + '"></i></div>' +
            '<div class="aw-pgt" id="' + txt + '"></div>' +
          '</div>',
    frame: frame
  };
};

/* ---------- 命令行 ---------- */
PART.console = function (id, p) {
  var box = id + '-' + (p.id || 'con');
  var lines = p.lines || [];
  function frame(t) {
    var n = el(box); if (!n) return;
    var h = '';
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (l.t !== undefined && l.t > t) break;
      var s = l.text || '';
      if (l.cps) s = s.slice(0, Math.max(0, Math.floor((t - (l.t || 0)) * l.cps)));
      h += '<div class="aw-ln' + (l.cls ? ' ' + l.cls : '') + '"' +
           (l.id ? ' id="' + id + '-' + l.id + '"' : '') + '>' +
           (l.ps ? '<span class="aw-ps">' + esc(l.ps) + '</span>' : '') + esc(s) + '</div>';
    }
    h += '<div class="aw-ln"><span class="aw-ps">' + esc(p.prompt || '') + '</span><span class="aw-cur"></span></div>';
    n.innerHTML = h;
  }
  return {
    html: '<div class="aw-con" id="' + box + '">' + '</div>',
    frame: frame
  };
};

/* ---------- 状态栏 ---------- */
PART.status = function (id, p) {
  var k = p.id || 'status';
  var n = id + '-' + k;
  function frame(t) {
    var e = el(n); if (!e) return;
    var txt = p.text || '';
    (p.texts || []).forEach(function (x) { if (x.t <= t) txt = x.text; });
    e.textContent = txt;
  }
  return { html: '<div class="aw-st" id="' + n + '"></div>', frame: frame };
};

/* ---------- 撑开 / 任意 HTML ----------
 * html 插槽可以带自己的 frame(t)：剧本想画什么画什么，引擎不为每一种窗口写皮肤。
 * （迅雷底部那行"总下载速度 11.8 KB/s 剩余 3 天 4 小时"就是这么来的——
 *   数字每帧在跳，但它只是 t 的函数，不是累加器。） */
PART.spacer = function (id, p) {
  return { html: '<div class="aw-sp" style="flex:' + (p.flex || 1) + '"></div>' };
};
PART.html = function (id, p) {
  return { html: p.html || '', frame: (typeof p.frame === 'function' ? p.frame : null) };
};

function make(id, p) {
  var fn = PART[p && p.type];
  if (!fn) { console.warn('[win] 未知插槽类型:', p && p.type); return { html: '' }; }
  return fn(id, p);
}

/* ============================================================
 * 窗口
 * ============================================================ */
function app(o) {
  o = o || {};
  var id = o.id || 'w';
  var fns = [], body = '';
  (o.parts || []).forEach(function (p) {
    var r = make(id, p);
    body += r.html;
    if (r.frame) fns.push(r.frame);
  });
  return {
    cls: 'awin',
    title: o.title || '',
    titleTexts: o.titleTexts || null,   /* 房号不变、门牌在变的时候用（资源管理器导航） */
    icon: o.icon || ICON + 'mycomputer.png',
    w: o.w || 480,
    h: o.h || 320,
    html: '<div class="aw-body aw-' + (o.skin || 'xp') + '">' + body + '</div>',
    handles: o.handles || {},
    frame: fns.length ? function (t) { for (var i = 0; i < fns.length; i++) fns[i](t); } : null
  };
}

/* ============================================================
 * 通用弹窗
 *   kind: 'warn' | 'error' | 'info' | 'quest' | null
 *   buttons: [{ label, id, close:false（默认会关窗）, def:true（默认按钮/描边重点） }]
 * ============================================================ */
function dialog(o) {
  o = o || {};
  var id = o.id || 'dlg';
  var btns = (o.buttons || [{ label: '确定', id: 'ok' }]).map(function (b, i) {
    var bid = id + '-' + (b.id || ('b' + i));
    return '<button class="dlg-btn' + (b.def ? ' def' : '') + '" id="' + bid + '"' +
           (b.close === false ? '' : ' data-close="' + id + '"') + '>' + esc(b.label || '') + '</button>';
  }).join('');

  var body = o.html
    ? '<div class="dlg-msg">' + o.html + '</div>'
    : '<div class="dlg-msg"><div class="dlg-ic ' + (o.kind || 'info') + '"></div>' +
      '<div class="dlg-tx">' + esc(o.text || '') + '</div></div>';

  return {
    cls: 'awin dlgwin',
    modal: true,
    title: o.title || '',
    icon: o.icon || ICON + 'mycomputer.png',
    w: o.w || 380,
    h: o.h || 148,
    html: '<div class="aw-body aw-xp dlg-body">' + body +
            '<div class="dlg-btns">' + btns + '</div>' +
          '</div>',
    handles: o.handles || {},
    frame: o.frame || null
  };
}

/* ============================================================
 * 文件属性框（XP 那个"属性"三页签里的常规页）
 *   Win.prop({ id, title, icon, name, rows:[['类型','AVI 视频'], ...] })
 *
 * 为什么要单独一个工厂：属性框的版式是"一行一个字段，字段名固定宽度"，
 * 这是全片最需要"对齐"的地方之一——`大小：0 字节` 那个 0 要是跳来跳去，
 * 观众的第一反应就不是"文件空了"，而是"这网页没做对齐"。
 * ============================================================ */
function prop(o) {
  o = o || {};
  var id = o.id || 'prop';
  var body = '<div class="pg-head"><img src="' + (o.icon || ICON + 'textfile.png') + '">' +
             '<b>' + esc(o.name || '') + '</b></div>';
  (o.rows || []).forEach(function (r) {
    body += '<div class="pg-row"><span class="pg-l">' + esc(r[0]) + '</span>' +
            '<span class="pg-v">' + esc(r[1] === undefined ? '' : r[1]) + '</span></div>';
  });
  var btns = (o.buttons || [
      { label: '确定', id: 'ok', def: true },
      { label: '取消', id: 'no' },
      { label: '应用(A)', id: 'ap', dim: true }
    ]).map(function (b) {
      return '<button class="dlg-btn' + (b.def ? ' def' : '') + (b.dim ? ' dim' : '') +
             '" id="' + id + '-' + b.id + '"' +
             (b.close === false ? '' : ' data-close="' + id + '"') + '>' + esc(b.label) + '</button>';
    }).join('');

  return {
    cls: 'awin dlgwin propwin',
    modal: true,
    title: o.title || '属性',
    icon: o.icon || ICON + 'textfile.png',
    w: o.w || 352,
    h: o.h || 276,
    html: '<div class="aw-body aw-xp dlg-body pg-body">' +
            '<div class="pg-tab"><span class="on">常规</span></div>' +
            body +
            '<div class="dlg-btns">' + btns + '</div>' +
          '</div>',
    handles: o.handles || {},
    frame: o.frame || null
  };
}

window.Win = { app: app, dialog: dialog, prop: prop, parts: PART };
})();
