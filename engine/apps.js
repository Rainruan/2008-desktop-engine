/* ============================================================
 * 桌面引擎 · 窗口皮肤
 *
 * 只管"窗口长什么样"：OO 聊天窗 / IE 浏览器 / OO 主面板。
 * 不含任何剧本内容——人物、台词、网页文字都在 episodes/*.js 里。
 *
 * 每个皮肤函数返回 { title, icon, html, handles }：
 *   html    窗口内容（标题栏由引擎生成）
 *   handles 需要被鼠标操作 / 量位置的元素 id -> true
 *
 * 元素 id 的约定（引擎靠它们工作）：
 *   聊天窗  chat-msgs 聊天记录容器 · chat-input 输入框 · chat-send 发送键
 *   浏览器  br-url 地址栏 · br-title 标题 · br-status 状态栏 · br-back / br-fwd
 *           .pg[data-url] 页面容器 · a[data-href] 可点的链接
 *   主面板  bud-<key> 好友行（双击打开聊天）
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';
function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

/* 好友在线状态是 t 的纯函数：剧本写 statusStates:[{t,key,status}]
   就能让某个好友在某一秒由灰变彩（或反过来）。
   不能写成"事件发生时改一下 DOM"——逐帧截图可跳帧、可倒着渲，
   状态必须每次从时刻 t 重算。status 取值：'on' / 'off'。 */
function statusAt(states, key, t, fallback) {
  var s = fallback || 'on';
  (states || []).forEach(function (x) {
    if (x.key === key && x.t <= t) s = x.status;
  });
  return s;
}

/* ---------- OO 聊天窗（按 QQ2008 真实截图还原结构） ----------
 * 依据 临时/参考截图/08-software-inside/06-qq-chat-tabs-qqshow-984x772.jpg
 *   顶部是「聊天 / 娱乐 / 应用 / 工具」四个标签页（不是菜单文字）；
 *   工具栏是 短信 / 视频 / 语音 / 传文件 / 邀请 / 举报，带下拉小箭头；
 *   聊天记录区左上角有对方头像+昵称，右侧是「对方形象 / 我的形象」折叠面板；
 *   输入区上方一排小图标（字体 / 表情 / 截图 / 传图 / 聊天记录）；
 *   底部左侧一行推广文字，右侧「关闭(C) 发送(S)」。 */
function chat(o) {
  o = o || {};
  var peer = o.peer || {}, me = o.me || {};
  var peerKey = peer.key, statusStates = o.statusStates || [];
  var tb = function (img, label, caret) {
    return '<div class="tb"><img src="' + ICON + img + '">' + esc(label) +
           (caret ? '<span class="caret">▼</span>' : '') + '</div>';
  };
  var html =
    '<div id="ctabs"><span class="tab on">聊天</span><span class="tab">娱乐</span>' +
      '<span class="tab">应用</span><span class="tab">工具</span></div>' +
    '<div id="ctools">' +
      tb('tb_sms.png', '短信', false) +
      tb('tb_movie.png', '视频', true) +
      tb('tb_audio.png', '语音', true) +
      tb('tb_sendfile.png', '传文件', true) +
      tb('tb_invite.png', '邀请', false) +
      tb('tb_report.png', '举报', true) +
    '</div>' +
    '<div id="cmain"><div id="left-col">' +
      '<div id="log">' +
        '<div id="loghead">' +
          '<img class="' + (peer.status === 'off' ? 'off' : '') + '" src="' + (peer.avatar || ICON + 'qq.png') + '">' +
          '<span class="hname' + (peer.status === 'off' ? ' off' : '') + '">' + esc(peer.name || '') + '</span>' +
          '<span class="hqq">(' + esc(peer.qq || '') + ')</span>' +
        '</div>' +
        '<div id="chat-msgs"></div>' +
        '<div id="logscroll"><div class="sb up"></div><div class="sb thumb"></div><div class="sb down"></div></div>' +
      '</div>' +
      '<div id="inpbar">' +
        '<div class="icons">' +
          '<img src="' + ICON + 'tb_font.png">' +
          '<img src="' + ICON + 'tb_emoji.png">' +
          '<img src="' + ICON + 'tb_sendfile.png">' +
          '<span class="sep"></span>' +
          '<img src="' + ICON + 'tb_pic.png">' +
          '<img src="' + ICON + 'tb_window.png">' +
          '<span class="sep"></span>' +
          '<img src="' + ICON + 'tb_report.png">' +
          '<img src="' + ICON + 'tb_invite.png">' +
        '</div>' +
      '</div>' +
      '<div id="chat-input"></div>' +
    '</div>' +
    '<div id="side">' +
      '<div class="panel"><h4>对方形象</h4>' +
        '<div class="avatar"><img class="peer-av" src="' + (peer.avatar || ICON + 'qq.png') + '"></div></div>' +
      '<div class="panel"><h4>我的形象 <em>VIP</em></h4>' +
        '<div class="avatar"><img src="' + (me.avatar || ICON + 'qq.png') + '"></div></div>' +
    '</div></div>' +
    '<div id="foot">' +
      '<div class="btns"><button class="fn" id="chat-hist">聊天记录(R)</button><button class="fn">消息模式(T)</button></div>' +
      '<div class="btns"><button>关闭(C)</button><button class="send" id="chat-send">发送(S)</button></div>' +
    '</div>';

  return {
    /* 真实 QQ2008 的对话框标题是「昵称 - 发送消息」 */
    title: o.title || ((peer.name ? peer.name + ' - ' : '') + '发送消息'),
    icon: o.icon || ICON + 'qq.png',
    /* 标题栏左侧的小企鹅：真实 QQ2008 标题栏是「图标 + 昵称 - 发送消息」 */
    titleIcon: (o.icon || ICON + 'qq.png'),
    /* QQ 自绘淡蓝标题栏，不是 XP Luna（见 desktop.css .chrome-chat） */
    cls: 'chrome-chat',
    w: o.w || 562,
    /* 原片 QQ2008 对话框约 562×420：记录区占六成，输入+工具栏占四成。
       不给 h 时引擎按内容撑，记录区只剩一条——D29 就是这个问题。 */
    h: o.h,
    html: html,
    handles: { 'chat-msgs': true, 'chat-input': true, 'chat-send': true },
    /* 聊天窗里对方的头像也得跟着在线状态走。
       同一个剧本里面板亮着、聊天窗灰着是最容易被一眼看穿的错。
       this.el 是引擎挂在 WINS[k] 上的窗口节点——两个私聊窗
       （chat / kt）都用了 #loghead 这套 id，必须限定在本窗内找。 */
    frame: function (t) {
      if (!peerKey || !this || !this.el) return;
      var off = statusAt(statusStates, peerKey, t, peer.status) === 'off';
      if (this._peerOff === off) return;
      this._peerOff = off;
      var av = this.el.querySelector('#loghead img');
      var nm = this.el.querySelector('#loghead .hname');
      var side = this.el.querySelector('#side .peer-av');
      if (av) av.classList.toggle('off', off);
      if (nm) nm.classList.toggle('off', off);
      if (side) side.classList.toggle('off', off);
    }
  };
}

/* ---------- OO 群聊窗（QQ2008 群窗口） ----------
 * 和私聊窗的区别（照真实群窗 + 剧集记录里「Linux技术交流群」的规格）：
 *   1. 右侧不是「对方形象」，是**群成员列表**（在线 / 不在线分组，群主 / 管理员标出来）；
 *   2. 消息区顶部多一条**群公告**；
 *   3. 消息说话人来自群名片（剧本用 m.from 指定），不是固定两态；
 *   4. 有**系统消息**（"某某 加入本群"）居中灰字，用 {act:'msg', who:'sys'} 发。
 * 元素 id 全部带 gc- 前缀：同一个桌面可以同时开着私聊窗（chat-*）和群聊窗（gc-*）。 */
function groupchat(o) {
  o = o || {};
  var g = o.group || {}, members = o.members || [];
  var tb = function (img, label, caret) {
    return '<div class="tb"><img src="' + ICON + img + '">' + esc(label) +
           (caret ? '<span class="caret">▼</span>' : '') + '</div>';
  };
  var on = [], off = [];
  members.forEach(function (m) { (m.online === false ? off : on).push(m); });

  function row(m) {
    return '<div class="gm' + (m.online === false ? ' off' : '') + '">' +
      '<img class="gav" src="' + (m.avatar || ICON + 'qq.png') + '">' +
      '<span class="gmn">' + esc(m.name) + '</span>' +
      (m.role ? '<i class="grole ' + m.role + '">' +
        (m.role === 'owner' ? '群主' : m.role === 'admin' ? '管理' : '') + '</i>' : '') +
      '</div>';
  }

  var html =
    '<div id="gc-tabs"><span class="tab on">群聊</span><span class="tab">群动态</span>' +
      '<span class="tab">群相册</span><span class="tab">群文件</span></div>' +
    '<div id="gc-tools">' +
      tb('tb_sms.png', '短信', false) + tb('tb_movie.png', '视频', true) +
      tb('tb_audio.png', '语音', true) + tb('tb_sendfile.png', '传文件', true) +
      tb('tb_invite.png', '邀请', false) + tb('tb_report.png', '举报', true) +
    '</div>' +
    '<div id="gc-main">' +
      '<div id="gc-left">' +
        '<div id="gc-head">' +
          '<img src="' + (g.icon || ICON + 'qq.png') + '">' +
          '<span class="hname">' + esc(g.name || '群') + '</span>' +
          '<span class="hqq">(' + esc(g.qq || '') + ')</span>' +
        '</div>' +
        /* 群公告：真实群窗在消息区上方有一条常驻公告栏 */
        (o.notice ? '<div id="gc-notice">群公告：' + esc(o.notice) + '</div>' : '') +
        '<div id="gc-msgs"></div>' +
        '<div id="gc-inpbar"><div class="icons">' +
          '<img src="' + ICON + 'tb_font.png">' + '<img src="' + ICON + 'tb_emoji.png">' +
          '<span class="sep"></span>' + '<img src="' + ICON + 'tb_pic.png">' +
          '<span class="sep"></span>' + '<img src="' + ICON + 'tb_report.png">' +
        '</div></div>' +
        '<div id="gc-input"></div>' +
      '</div>' +
      '<div id="gc-side">' +
        '<div id="gc-stitle">群成员 (' + on.length + '/' + members.length + ')</div>' +
        '<div id="gc-list">' +
          '<div class="ggrp">在线成员(' + on.length + ')</div>' + on.map(row).join('') +
          (off.length ? '<div class="ggrp">不在线成员(' + off.length + ')</div>' + off.map(row).join('') : '') +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div id="gc-foot">' +
      '<div class="btns"><button class="fn" id="gc-hist">聊天记录(R)</button>' +
        '<button class="fn">消息模式(T)</button></div>' +
      '<div class="btns"><button>关闭(C)</button><button class="send" id="gc-send">发送(S)</button></div>' +
    '</div>';

  return {
    title: o.title || (g.name || '群聊'),
    icon: g.icon || ICON + 'qq.png',
    titleIcon: g.icon || ICON + 'qq.png',
    cls: 'chrome-chat chrome-group',
    w: o.w || 604,
    h: o.h || 486,
    html: html,
    handles: { 'gc-msgs': true, 'gc-input': true, 'gc-send': true }
  };
}

/* ---------- IE 浏览器 ----------
 * 菜单栏是真的能点开的（原片最核心的一击就是「查看 → 编码 → Unicode(UTF-8)」）。
 * 只有「查看(V)」这一栏做了下拉面板——这是片子里唯一会用到的菜单，
 * 与其编一堆用不上的假菜单项，不如只做真的那一栏。
 *
 * 菜单项的 data-do 是给引擎看的动作指令：
 *   menu:view   展开"查看"这一栏        sub:enc   展开"编码"子菜单
 *   enc:utf8    把页面编码切成 UTF-8    enc:gbk   切回 GB2312
 *   close       收起菜单
 * 勾选状态由 data-ck 标出（引擎按当前编码点亮），不是写死的。 */
function browser(o) {
  o = o || {};
  var bt = function (id, mark, label) {
    return '<div class="bt"' + (id ? ' id="' + id + '"' : '') + '><i>' + mark + '</i>' + label + '</div>';
  };
  var pages = '';
  (o.pages || []).forEach(function (p) {
    pages += '<div class="pg' + (p.shot ? ' shot' : '') + '" data-url="' + esc(p.url) + '">' + p.html + '</div>';
  });

  /* 一个菜单项：label + 左侧勾位 + 右侧子菜单箭头。
     ck:'utf8' → 这个勾跟着"当前编码"走（radio，四个编码项里只会亮一个）；
     ckStatic:true → 常亮项（状态栏这种，选中就一直勾着）。 */
  function mi(o2) {
    if (o2.sep) return '<div class="iem-sep"></div>';
    var ck = o2.ck
      ? '<span class="ck' + (o2.ckStatic ? ' on' : '') + '"' +
        (o2.ckId ? ' id="' + o2.ckId + '"' : '') +
        (o2.ckStatic ? '' : ' data-ck="' + o2.ck + '"') + '></span>'
      : '<span class="ck"></span>';
    return '<div class="iem-i' + (o2.sub ? ' sub' : '') + (o2.off ? ' off' : '') + '"' +
      (o2.id ? ' id="' + o2.id + '" data-do="' + o2.do + '"' : '') + '>' +
      ck + '<span class="lb">' + esc(o2.label) + '</span>' +
      (o2.sub ? '<span class="ar"></span>' : '') + (o2.items || '') + '</div>';
  }
  /* IE6「编码」子菜单（原片里出现的顺序就是这一串） */
  var encMenu = '<div class="iem sub" id="iem-enc" data-name="enc">' +
    mi({ label: '自动选择', id: 'ie-mi-auto', do: 'enc:auto', ck: 'auto', ckId: 'ie-ck-auto' }) +
    '<div class="iem-sep"></div>' +
    mi({ label: '简体中文(GB2312)', id: 'ie-mi-gbk', do: 'enc:gbk', ck: 'gbk', ckId: 'ie-ck-gbk' }) +
    mi({ label: '繁体中文(Big5)', id: 'ie-mi-big5', do: 'enc:big5', ck: 'big5', ckId: 'ie-ck-big5' }) +
    mi({ label: '日语', id: 'ie-mi-jp', do: 'enc:jis', ck: 'jis', ckId: 'ie-ck-jp' }) +
    mi({ label: '韩语', id: 'ie-mi-kr', do: 'enc:euc', ck: 'euc', ckId: 'ie-ck-kr' }) +
    mi({ label: 'Unicode(UTF-8)', id: 'ie-mi-utf8', do: 'enc:utf8', ck: 'utf8', ckId: 'ie-ck-utf8' }) +
    mi({ label: '西欧(Windows)', id: 'ie-mi-1252', do: 'enc:1252', ck: '1252', ckId: 'ie-ck-1252' }) +
    '<div class="iem-sep"></div>' +
    mi({ label: '其他', id: 'ie-mi-more', do: 'close' }) +
  '</div>';
  var viewMenu = '<div class="iem" id="iem-view" data-name="view">' +
    mi({ label: '工具栏(T)', do: 'close' }) +
    mi({ label: '状态栏(B)', do: 'close', ck: 'status', ckStatic: true, ckId: 'ie-ck-status' }) +
    mi({ label: '浏览器栏(E)', do: 'close' }) +
    '<div class="iem-sep"></div>' +
    mi({ label: '停止(P)', do: 'close', off: true }) +
    mi({ label: '刷新(R)', do: 'close' }) +
    '<div class="iem-sep"></div>' +
    mi({ label: '文字大小(X)', do: 'close' }) +
    mi({ label: '编码(O)', id: 'ie-mi-enc', do: 'sub:enc', sub: true, items: encMenu }) +
    mi({ label: '源文件(C)', do: 'close' }) +
    '<div class="iem-sep"></div>' +
    mi({ label: '全屏(F)', do: 'close' }) +
  '</div>';

  var html =
    '<div id="brmenu">' +
      '<span class="m" id="ie-m-file">文件(F)</span>' +
      '<span class="m" id="ie-m-edit">编辑(E)</span>' +
      '<span class="m" id="ie-m-view" data-do="menu:view">查看(V)' + viewMenu + '</span>' +
      '<span class="m" id="ie-m-fav">收藏(A)</span>' +
      '<span class="m" id="ie-m-tool">工具(T)</span>' +
      '<span class="m" id="ie-m-help">帮助(H)</span>' +
    '</div>' +
    '<div id="brtools">' +
      bt('br-back', '←', '后退') + bt('br-fwd', '→', '前进') +
      '<div class="gap"></div>' +
      bt('', '×', '停止') + bt('', '↻', '刷新') + bt('', '⌂', '主页') +
    '</div>' +
    '<div id="braddr"><span class="lbl">地址(D)</span>' +
      '<div class="addr" id="br-url"></div>' +
      '<span class="go"><i>→</i>转到</span></div>' +
    /* 地址栏历史下拉：点一下地址栏右边那个小箭头，列出这台机器搜过什么。
       一个字都不用演——历史记录自己会说话。 */
    (function () {
      if (!o.hist || !o.hist.length) return '';
      var h = '';
      for (var hi = 0; hi < o.hist.length; hi++) {
        h += '<div class="ie-hi" id="ie-hi-' + hi + '" data-href="' + esc(o.hist[hi].url || '') + '">' +
               '<img src="' + ICON + 'ie.png">' + esc(o.hist[hi].text) + '</div>';
      }
      return '<div id="ie-hist">' + h + '</div>';
    })() +
    '<div id="brpage"' + (o.pageH ? ' style="height:' + o.pageH + 'px"' : '') + '>' + pages + '</div>' +
    '<div id="brstatus"><span id="br-status"></span><span class="lock"></span></div>';

  return {
    title: o.title || 'Internet Exploror',
    icon: o.icon || ICON + 'ie.png',
    /* 2008 年的中文网页基本都是 GB2312 —— 这就是"乱码"能被当成正常的原因 */
    enc: o.enc || 'gbk',
    cls: 'chrome-ie',
    w: o.w || 600,
    h: o.h || 0,
    html: html,
    handles: (function () {
      var h = { 'br-url': true, 'br-back': true, 'br-fwd': true, 'ie-m-view': true, 'ie-mi-enc': true };
      (o.hist || []).forEach(function (x, i) { h['ie-hi-' + i] = true; });
      return h;
    })(),
    /* 历史下拉的开合由剧本的 {act:'hist'} 驱动，皮肤只负责显隐。 */
    frame: function (t) {
      var box = document.getElementById('ie-hist');
      if (!box) return;
      var on = window.histAt ? window.histAt('br', t) : false;
      if (box.style.display !== (on ? 'block' : 'none')) box.style.display = on ? 'block' : 'none';
    }
  };
}

/* ---------- OO 主面板 ---------- */
function panel(o) {
  o = o || {};
  var me = o.me || {};
  var sideIcons = (o.sideIcons || ['tb_sendfile.png', 'tb_movie.png', 'tb_audio.png', 'tb_invite.png', 'tb_sms.png']);
  var side = '';
  sideIcons.forEach(function (s) { side += '<img src="' + ICON + s + '">'; });

  var list = '';
  var groups = o.groups || [];
  groups.forEach(function (g, gi) {
    var mem = g.members || [];
    /* 组标题的 (a/b) 是「在线 / 全部」，不是「已展开 / 全部」。
       原片里 "兄弟们 (4/5)" 就是一个灰着，这数字本身会说话。
       计数放进 span 里，逐帧更新时别把前面那张文件夹图标冲掉。 */
    var online = 0;
    mem.forEach(function (m) {
      if (statusAt(o.statusStates, m.key, 0, m.status) !== 'off') online++;
    });
    list += '<div class="grp"><img src="' + ICON + (g.open ? 'folder.png' : 'folder.png') + '">' +
            '<span id="grp-' + gi + '">' + esc(g.name) + ' (' + online + '/' +
            (g.total === undefined ? mem.length : g.total) + ')</span></div>';
    mem.forEach(function (m) {
      /* 行里不再挂状态小图标：2008 版的好友列表本来就没有这一列
         （对照 原片参照帧/crop_qq.jpg），离线只靠头像变灰 + 名字变灰。
         以前这里按 st_<status>.png 取图，包里只有 st_online.png，
         离线/忙碌全是 404 破图。 */
      var off = (m.status === 'off');
      list += '<div class="bud' + (off ? ' off' : '') + '" id="bud-' + m.key + '">' +
                '<img class="av" src="' + (m.avatar || ICON + 'qq.png') + '">' +
                '<div class="bi"><div class="bn">' + esc(m.name) + '</div>' +
                '<div class="bs">' + esc(m.sig || '') + '</div></div>' +
              '</div>';
    });
  });

  var html =
    '<div id="qqhead">' +
      '<img class="av" src="' + (me.avatar || ICON + 'qq.png') + '">' +
      '<div class="me"><div class="nick">' + esc(me.name || '') + '</div>' +
        '<div class="st"><img src="' + ICON + 'st_online.png">' + esc(me.level || '') + '</div>' +
        '<div>' + esc(me.sig || '') + '</div></div>' +
    '</div>' +
    '<div id="qqsearch"><div class="box"><span>搜索好友</span><b>⌕</b></div></div>' +
    '<div id="qqbody"><div id="qqside">' + side + '</div>' +
      '<div id="qqlist">' + list + '</div></div>' +
    '<div id="qqfoot"><div class="qbtn">≡ 菜单</div></div>';

  var handles = {};
  (o.groups || []).forEach(function (g) {
    (g.members || []).forEach(function (m) { handles['bud-' + m.key] = true; });
  });

  return {
    title: o.title || 'OO2008',
    icon: o.icon || ICON + 'qq.png',
    /* 主面板是 QQ 自绘的深蓝标题栏（RTX 那种），而且它不随系统"非激活"变灰——
       QQ 的窗口是自己画的，不吃 Windows 的激活态。见 desktop.css .chrome-rtx */
    cls: 'chrome-rtx',
    w: o.w || 204,
    html: html,
    handles: handles,
    /* 面板状态按 t 重算：243s 小雨上线，那一行从灰变彩，
       组标题的 (0/1) 同时跳成 (1/1)。没变化就不写 DOM。 */
    frame: function (t) {
      if (!this || !this.el) return;
      var changed = this._budOff || (this._budOff = {});
      groups.forEach(function (g, gi) {
        var online = 0;
        (g.members || []).forEach(function (m) {
          var off = statusAt(o.statusStates, m.key, t, m.status) === 'off';
          if (!off) online++;
          if (changed[m.key] === off) return;
          changed[m.key] = off;
          var row = document.getElementById('bud-' + m.key);
          if (row) row.classList.toggle('off', off);
        });
        var span = document.getElementById('grp-' + gi);
        var txt = g.name + ' (' + online + '/' +
                  (g.total === undefined ? (g.members || []).length : g.total) + ')';
        if (span && span.textContent !== txt) span.textContent = txt;
      });
    }
  };
}

/* ---------- 千千静听（TTPlayer 默认皮肤） ----------
 * 依据 参考资料/…/06-千千静听/重画参考-默认皮肤整窗预览-非原片裁图.png
 *   （原片 240s / 245s 两帧实测：亮青玻璃框、粗青进度条、频谱、03:03、PL EQ LRC、
 *    中文播放列表）。默认皮肤不在安装包那 8 套 .skn 里（它嵌在主程序里），
 *   所以这里按那两帧重画，不用 Classic/HiFi 位图——那两套一看就不是原片那台机器。
 *
 * 歌单为什么是这些：2008 年一台家用机的音乐文件夹，不是"年度金曲榜"。
 *   主力是 2007–2008 那几张专辑的盗版 mp3（周杰伦《我很忙》、林俊杰《JJ陆》、
 *   五月天《后青春期的诗》），夹几首网吧和贴吧里传开的网络歌（许嵩、郑源），
 *   再压两首爸妈也会跟着哼的老歌（童话、月亮之上）。全是能"免费下到"的。
 * 时长写的是真实的整曲长度——千千静听读的是文件头，编一个数会被懂的人一眼看穿。
 *
 * ⚠ 原片里那两首（许嵩《有何不可》04:01、林俊杰《小酒窝》03:37）不能照抄：
 *   《有何不可》是 2009 年 1 月《自定义》才发的，摆进 2008 年的机器上是穿帮。
 *   小酒窝（2008-10《JJ陆》）留着，另一首换成同年能有的《断桥残雪》。 */
var TT_SONGS = [
  { a: '周杰伦',   n: '青花瓷',       d: 239 },
  { a: '周杰伦',   n: '彩虹',         d: 264 },
  { a: '林俊杰',   n: '小酒窝',       d: 217 },
  { a: '五月天',   n: '突然好想你',   d: 252 },
  { a: '张靓颖',   n: '画心',         d: 271 },
  { a: '陈楚生',   n: '有没有人告诉你', d: 269 },
  { a: '许嵩',     n: '断桥残雪',     d: 214 },
  { a: '南拳妈妈', n: '下雨天',       d: 238 },
  { a: '梁静茹',   n: '崇拜',         d: 256 },
  { a: '蔡健雅',   n: '达尔文',       d: 265 },
  { a: '苏打绿',   n: '小情歌',       d: 274 },
  { a: '光良',     n: '童话',         d: 244 },
  { a: '郑源',     n: '一万个理由',   d: 256 },
  { a: '张韶涵',   n: '隐形的翅膀',   d: 236 },
  { a: '凤凰传奇', n: '月亮之上',     d: 239 },
  { a: '至上励合', n: '棉花糖',       d: 226 },
  { a: '王心凌',   n: '睫毛弯弯',     d: 220 },
  { a: '周传雄',   n: '寂寞沙洲冷',   d: 275 },
  /* 最后这一行不是歌。它是机主自己在 11 月 14 日晚上 23:41 录的一段，
     没改名、没标签，所以千千静听认不出来，只能显示成文件名。
     不想要它，删掉这一行就行，其它都不用动。 */
  { a: '未知艺术家', n: '1114 2341.wav', d: 47, file: true }
];

function ttMMSS(sec) {
  sec = Math.max(0, Math.floor(sec));
  var m = Math.floor(sec / 60), s = sec % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

/* 频谱：跟着【播放位置】动，不跟着墙上时间动。
   这样暂停时柱子自然冻住——真播放器就是这样，暂停那一刻频谱停在那儿。
   做法：每秒 6 个"节拍"，每个节拍给每根柱子一张新的随机数表，
   相邻节拍之间线性插值（否则会闪成噪点）。低频整体高一点，高频碎一点。 */
function ttHash(a, b) {
  var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function ttSpectrum(cv, seed, pos) {
  var ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
  /* 运行时这块是被程序整个盖住的——皮肤上印的示意格子只在没播放时看得见，
     所以先铺一层和皮肤内区一样的深绿，再画柱子，否则两套图谱叠在一起会花。 */
  /* 底色交给 CSS（就是原片那块像素），画布保持透明，免得出现矩形边 */
  var n = 24, gap = 1, bw = (W - gap * (n - 1)) / n;
  var beat = Math.floor(pos * 6), mix = (pos * 6) - beat;
  for (var i = 0; i < n; i++) {
    var k = i / (n - 1);
    var base = Math.pow(1 - k, 0.5);                       /* 低频高、高频矮 */
    var r1 = ttHash(i + seed * 7.3, beat);
    var r2 = ttHash(i + seed * 7.3, beat + 1);
    var r = r1 * (1 - mix) + r2 * mix;
    var v = (0.20 + 0.80 * base) * (0.34 + 0.66 * r);
    v *= (0.92 + 0.08 * Math.sin(pos * 2.7 + i * 0.85)) * 0.86;   /* 别顶满槽，留出起伏 */
    if (v < 0.035) v = 0.035;
    var h = Math.max(2, Math.min(H, v * H));
    var x = i * (bw + gap);
    var g = ctx.createLinearGradient(0, H - h, 0, H);
    /* D29：原来这三档偏青绿（尤其中间那档 64,206,236），
       原片千千频谱是深蓝，改成蓝阶，别让播放器看起来像 Winamp 绿色皮肤。 */
    g.addColorStop(0, 'rgba(126,196,255,0.98)');
    g.addColorStop(0.45, 'rgba(46,130,214,0.98)');
    g.addColorStop(1, 'rgba(18,72,150,0.96)');
    ctx.fillStyle = g;
    ctx.fillRect(x, H - h, bw, h);
  }
}

/* ---------- 千千静听 · 主控窗（原片像素做壳） ----------
 * 素材包里没有这套默认皮肤的真位图（06-千千静听/README.md 已注明：嵌在主程序里），
 * 所以壳直接从原片取：assets/tt-default-player.png = 原片 57.0s 那帧 crop 366×186。
 * 原片这个镜头本身就是一张静态画面（56.0s 与 57.0s 逐像素相同，平均差 0.00），
 * 所以这 366×186 就是这套皮肤能拿到的最高保真来源。
 * 图上印死的字（歌名、时钟、桌面透字 jadesprt 水印、鼠标）已擦掉：
 * 歌名 / 进度槽用同一行相邻区域的真像素平移覆盖，时钟用 delogo，水印用分列贴片。
 * DOM 只填必须动的东西：歌名、时钟、频谱、进度。 */
function ttplayer(o) {
  o = o || {};
  var songs = o.songs || TT_SONGS;
  var s0 = songs[0];
  var html =
    '<div id="ttp" class="real">' +
      '<div id="tt-name">' + esc(s0.a + ' - ' + s0.n) + '</div>' +
      /* 频谱：原片那一格本身就是这张脸上印着的柱形（原片此处逐像素静止），
         所以只留一个透明占位，让 CSS 背景里的原片像素原样露出来，不叠假柱子 */
      '<div id="tt-spec"></div>' +
      '<div id="tt-time">00:00</div>' +
      '<div id="tt-prog"><div id="tt-prog-fill"></div></div>' +
      /* 「下一曲」这一格在原片里被鼠标压着，擦不干净，所以整格重画（含高亮） */
      '<i id="tt-next"><svg viewBox="0 0 15 12">' +
        '<polygon points="1,1 6,6 1,11"/><polygon points="7.5,1 12.5,6 7.5,11"/>' +
        '<rect x="13" y="1" width="1.6" height="10"/></svg></i>' +
      '<i class="tt-hot" id="tt-play"></i>' +
      '<i class="tt-hot" id="tt-prev"></i>' +
      '<i class="tt-hot" id="tt-stop"></i>' +
      '<i class="tt-hot" id="tt-min"></i>' +
      '<i class="tt-hot" id="tt-x" data-close="tt"></i>' +
    '</div>';

  return {
    title: '千千静听',
    icon: ICON + 'ttplayer.png',
    chrome: false,
    task: true,
    cls: 'tt-real',
    w: o.w || 550,
    h: o.h || 279,
    html: html,
    handles: { 'tt-play': true, 'tt-prev': true, 'tt-next': true, 'tt-stop': true,
               'tt-name': true, 'tt-x': true, 'tt-min': true },
    frame: function (t) {
      var st = window.TTState ? window.TTState(t) : { idx: 0, pos: 0, playing: false };
      var i = Math.max(0, Math.min(st.idx, songs.length - 1));
      var s = songs[i];
      var pos = Math.min(st.pos, s.d);
      var eN = document.getElementById('tt-name');
      var label = s.a + ' - ' + s.n;
      if (eN && eN.textContent !== label) eN.textContent = label;
      var eF = document.getElementById('tt-prog-fill');
      var p = s.d ? pos / s.d : 0;
      if (eF) eF.style.width = (p * 100).toFixed(2) + '%';
      var eT = document.getElementById('tt-time');
      if (eT) eT.textContent = ttMMSS(pos);

    }
  };
}

/* ---------- 千千静听 · 播放列表窗（同上，原片像素做壳） ----------
 * assets/tt-default-list.png = 原片同帧 crop 366×158：标题条、工具栏、滚动条、
 * 左右玻璃边框全是真像素。只有中间的行区被色块盖掉重画——原片每行是纯色
 * #16343e + 一条分隔线，选中行是 #5495ba 渐变，用相同的值铺，看不出接缝。 */
function ttlist(o) {
  o = o || {};
  var songs = o.songs || TT_SONGS;
  var rows = '';
  for (var i = 0; i < songs.length; i++) {
    rows += '<div class="tl-row" id="tl-row-' + i + '">' +
              '<span class="ix">' + (i + 1) + '.</span>' +
              '<span class="nm">' + esc(songs[i].a + ' - ' + songs[i].n) + '</span>' +
              '<span class="du">' + ttMMSS(songs[i].d) + '</span>' +
            '</div>';
  }

  var html =
    '<div id="tl" class="real">' +
      '<div id="tl-body"><div id="tl-list">' + rows + '</div></div>' +
      '<i class="tt-hot" id="tl-x"></i>' +
    '</div>';

  var handles = { 'tl-x': true };
  for (var j = 0; j < songs.length; j++) handles['tl-row-' + j] = true;

  return {
    title: '播放列表',
    icon: ICON + 'ttplayer.png',
    chrome: false,
    task: false,
    cls: 'tt-real',
    w: o.w || 550,
    h: o.h || 237,
    html: html,
    handles: handles,
    frame: function (t) {
      var st = window.TTState ? window.TTState(t) : { idx: 0, pos: 0, playing: false };
      var i = Math.max(0, Math.min(st.idx, songs.length - 1));
      for (var k = 0; k < songs.length; k++) {
        var e = document.getElementById('tl-row-' + k);
        if (!e) continue;
        var on = (k === i);
        if (e.classList.contains('on') !== on) e.classList.toggle('on', on);
      }
    }
  };
}

/* ---------- 宽带拨号（XP 的「连接 宽带连接」+「正在连接」） ----------
 * 2008 年上网是要"拨"的：双击桌面上的宽带连接 → 填用户名密码 → 点连接 →
 * 弹出一个正在连接的小窗，三步走完 → 窗口消失、托盘图标开始闪、右下角冒一个气泡。
 * 这套东西本身没有任何异常，但它是"这个人刚刚上线"的地基：
 * 观众得先看见网是通的，后面那些"从网上下来的东西"才成立。 */
function dial(o) {
  o = o || {};
  var html =
    '<div id="dl">' +
      '<div class="dl-top">' +
        '<img class="dl-ic" src="' + ICON + 'broadband.png">' +
        '<div class="dl-form">' +
          '<div class="r"><label>用户名(U):</label><span class="inp" id="dl-user">' + esc(o.user || '075588123456') + '</span></div>' +
          '<div class="r"><label>密码(P):</label><span class="inp pw" id="dl-pass">' + esc(o.pass || '●●●●●●●●') + '</span></div>' +
          '<div class="r chk"><i class="cb on"></i>为下面的用户保存用户名和密码:</div>' +
          '<div class="r sub"><i class="rb on"></i>任何使用此计算机的人</div>' +
        '</div>' +
      '</div>' +
      '<div class="dl-dial">拨号: <span class="sel">宽带连接</span></div>' +
      '<div class="dl-btns">' +
        '<span class="dlg-btn def" id="dl-connect">连接(C)</span>' +
        '<span class="dlg-btn" id="dl-cancel" data-close="dial">取消</span>' +
        '<span class="dlg-btn" id="dl-prop">属性(O)</span>' +
      '</div>' +
    '</div>';
  return {
    title: '连接 宽带连接',
    icon: ICON + 'broadband.png',
    w: o.w || 352,
    html: html,
    handles: { 'dl-connect': true, 'dl-cancel': true, 'dl-prop': true, 'dl-user': true, 'dl-pass': true }
  };
}

/* 正在连接：三步是 XP 自己的措辞，别改——
 *   正在连接 PPPoE... / 正在核对用户名和密码... / 正在注册计算机...
 * 每走完一步，前面那行前面打一个绿勾；没走到的行还不显示。 */
function dialing(o) {
  o = o || {};
  var STEPS = ['正在连接 PPPoE...', '正在核对用户名和密码...', '正在注册计算机...'];
  var html =
    '<div id="dg">' +
      '<div class="dg-top">' +
        '<img class="dl-ic" src="' + ICON + 'broadband.png">' +
        '<div class="dg-lines">' +
          '<div class="dg-t">正在连接 宽带连接...</div>' +
          STEPS.map(function (x, i) { return '<div class="dg-step" id="dg-s' + i + '"><i></i><span>' + esc(x) + '</span></div>'; }).join('') +
        '</div>' +
      '</div>' +
      '<div class="dl-btns"><span class="dlg-btn" id="dg-cancel" data-close="dialing">取消</span></div>' +
    '</div>';
  return {
    title: '正在连接 宽带连接',
    icon: ICON + 'broadband.png',
    w: o.w || 318,
    html: html,
    handles: { 'dg-cancel': true },
    frame: function (t) {
      var st = window.DIALState ? window.DIALState(t) : { u: 0 };
      var TH = [0, 0.34, 0.66, 1.0];              /* 第 i 步在 u 走到 TH[i] 时出现，TH[i+1] 时打勾 */
      for (var i = 0; i < 3; i++) {
        var e = document.getElementById('dg-s' + i);
        if (!e) continue;
        var vis = st.u >= TH[i], done = st.u >= TH[i + 1];
        var cls = 'dg-step' + (vis ? ' vis' : '') + (done ? ' done' : '');
        if (e.className !== cls) e.className = cls;
        /* 正在走的那一步，前面那个圈是真的在转的（转角只跟 t 有关，可跳帧） */
        var rot = (vis && !done) ? 'rotate(' + Math.round((t * 540) % 360) + 'deg)' : '';
        if (e.firstChild && e.firstChild.style.transform !== rot) e.firstChild.style.transform = rot;
      }
    }
  };
}

/* ---------- 网络连接（XP 资源管理器那个文件夹） ----------
 * 桌面图标双击进来：地址栏写着"控制面板 \ 网络和 Internet 连接 \ 网络连接"，
 * 左边是常见任务窗格，右边两个图标：本地连接（已连接）、宽带连接（未连接）。
 * 它的用处是给"去打开网络连接"这句口述一个落点——
 * 剧本里双击 nc-pppoe 就接拨号窗，跟双击桌面上的宽带连接图标是同一条路。 */
function netconn(o) {
  o = o || {};
  var lan = o.lan || '本地连接', pppoe = o.pppoe || '宽带连接';
  var html =
    '<div id="nc">' +
      '<div class="nc-addr"><span>←</span><span>→</span><span>↑</span>' +
        '<span class="nc-crumb">控制面板 \\ 网络和 Internet 连接 \\ <b>网络连接</b></span></div>' +
      '<div class="nc-main">' +
        '<div class="nc-side">' +
          '<div class="nc-box"><div class="nc-bt">常见任务</div>' +
            '<div class="nc-li">网络设置向导</div>' +
            '<div class="nc-li">更改 Windows 防火墙设置</div>' +
            '<div class="nc-li">查看网络连接</div>' +
            '<div class="nc-li">修复</div></div>' +
          '<div class="nc-box"><div class="nc-bt">详细信息</div>' +
            '<div class="nc-dt">' + esc(lan) + '<br>速度: 100.0 Mbps<br>状态: 已连接</div></div>' +
        '</div>' +
        '<div class="nc-list">' +
          '<div class="nc-ic" id="nc-lan"><img src="' + ICON + 'network.png"><div><b>' + esc(lan) + '</b><span>已连接</span></div></div>' +
          '<div class="nc-ic" id="nc-pppoe"><img src="' + ICON + 'broadband.png"><div><b>' + esc(pppoe) + '</b><span>未连接</span></div></div>' +
        '</div>' +
      '</div>' +
    '</div>';
  return {
    title: '网络连接',
    icon: ICON + 'network.png',
    w: o.w || 560,
    html: html,
    handles: { 'nc-lan': true, 'nc-pppoe': true }
  };
}

/* ---------- 通用过程仪表（"过程轨道"的显示器） ----------
 * 它不是某个真实软件的仿制。这一版只回答一个问题：
 *   「进度停在 99.9 不动的那 12 秒，观众看得下去吗？」
 * 真要做迅雷 5，把这个 frame() 的骨架搬过去——换皮不换骨。
 *
 * 行是纯字符串拼出来的静态 DOM，frame(t) 每帧只改数字和宽度，绝不重建容器：
 * 每帧重建 innerHTML 会让选中态、滚动位置每帧丢一次，还白白喂浏览器几千个节点，
 * 30fps × 60 秒就是十几万次。这是纯函数渲染能跑满帧率的前提。
 *
 * rows: [{ id, name, size, on, eta }]    id 就是 proc 轨道名
 */
function meter(o) {
  o = o || {};
  var rows = o.rows || [];
  var html =
    '<div class="mt">' +
      '<div class="mt-hd">' +
        '<span class="mt-c1">文件名</span><span class="mt-c2">大小</span>' +
        '<span class="mt-c3">进度</span><span class="mt-c4">速度</span>' +
        '<span class="mt-c5">状态</span>' +
      '</div>' +
      '<div class="mt-bd">' +
      rows.map(function (r, i) {
        var k = r.id || ('r' + i);
        return '<div class="mt-row' + (r.on ? ' on' : '') + '" id="mt-r-' + k + '">' +
            '<span class="mt-c1">' + esc(r.name) + '</span>' +
            '<span class="mt-c2">' + esc(r.size || '') + '</span>' +
            '<span class="mt-c3"><i class="mt-bar"><b id="mt-b-' + k + '"></b></i>' +
              '<em id="mt-p-' + k + '">0.0%</em></span>' +
            '<span class="mt-c4" id="mt-s-' + k + '">--</span>' +
            '<span class="mt-c5" id="mt-t-' + k + '">等待</span>' +
          '</div>';
      }).join('') +
      '</div>' +
      '<div class="mt-ft"><span id="mt-total">总速度：0.0 KB/s</span>' +
        '<span id="mt-left">剩余时间：--:--</span></div>' +
    '</div>';
  return {
    title: o.title || '任务',
    icon: o.icon,
    w: o.w || 584,
    h: o.h || (46 + rows.length * 21 + 26),
    html: html,
    frame: function (t) {
      var sum = 0, any = false, pmin = 1;
      rows.forEach(function (r, i) {
        var k = r.id || ('r' + i);
        var st = window.procAt ? window.procAt(k, t) : null;
        var row = document.getElementById('mt-r-' + k);
        /* 没有轨道又不是静态行 → 保持初始态（"等待"） */
        if (!st) {
          if (r.p === undefined) {
            if (row && row.className.indexOf('on') < 0) row.className = 'mt-row';
            return;
          }
          st = { p: r.p, sp: 0, st: r.st || '' };    /* 静态完成行（不用写 proc） */
        }
        any = true;
        var p = (st.p === null || st.p === undefined) ? 0 : st.p;
        if (p < pmin) pmin = p;
        var bar = document.getElementById('mt-b-' + k);
        if (bar) bar.style.width = (p * 100).toFixed(2) + '%';
        var pct = document.getElementById('mt-p-' + k);
        if (pct) pct.textContent = (p * 100).toFixed(1) + '%';
        var sp = document.getElementById('mt-s-' + k);
        if (sp) sp.textContent = (st.sp && st.sp > 0) ? st.sp.toFixed(1) + ' KB/s' : '--';
        var ttl = document.getElementById('mt-t-' + k);
        if (ttl) {
          /* 状态文字的顺序就是"人怎么看"：进度满了才是完成，
             速度为 0 但没满 → 已暂停（或卡住），速度 >0 才是下载中。 */
          var txt = st.st || (p >= 1 ? '已完成' : (st.sp > 0 ? '下载中' : '已暂停'));
          if (ttl.textContent !== txt) ttl.textContent = txt;
        }
        if (row) {
          var cls = 'mt-row' + (r.on ? ' on' : '') + ((p >= 1 || st.st === '已完成') ? ' done' : '');
          if (row.className !== cls) row.className = cls;
        }
        if (st.sp) sum += st.sp;
      });
      var tot = document.getElementById('mt-total');
      if (tot) tot.textContent = '总速度：' + (any ? sum.toFixed(1) : '0.0') + ' KB/s';
      var lf = document.getElementById('mt-left');
      if (lf) lf.textContent = '剩余时间：' + (pmin >= 1 ? '--:--' : (o.eta || '3 天 4 小时'));
    }
  };
}

/* ---------- 记事本（XP 5.1 的结构，一行不多一行不少） ----------
 * 菜单栏（文件 编辑 格式 查看 帮助）+ 白底文本区 + 状态栏。
 * 三条不要动：
 *  1. 行高 16px、字 12px 宋体，行距贴死。记事本一松就现代了。
 *  2. 没有行号、没有语法染色、没有圆角滚动条。XP 记事本什么都没有。
 *  3. 选中是 #316ac5 实底白字，只覆盖字本身，不占满整行。
 *
 * 文字来自 o.text（静态）。要改文本用窗口配置的 edits:[{t, text}]，
 * 不要在 np-doc 上写 type——那会走"输入框"渲染，把整篇文档当成刚敲的一行覆盖掉。
 * 选中/复制走剧本：{act:'sel', on:'np-doc', line:2} / {act:'copy', on:'np-doc'}。 */
function notepad(o) {
  o = o || {};
  var w = o.w || 600, h = o.h || 400;
  var html =
    '<div id="np">' +
      '<div id="np-menu"><b>文件(F)</b><b>编辑(E)</b><b>格式(O)</b><b>查看(V)</b><b>帮助(H)</b></div>' +
      '<div id="np-doc"></div>' +
      '<div id="np-status">' +
        '<span id="np-lc">第 1 行，第 1 列</span>' +
        '<span id="np-eol">Windows (CRLF)</span>' +
        '<span id="np-enc">ANSI</span>' +
      '</div>' +
    '</div>';
  var lastKey = '';
  return {
    title: (o.name || '无标题') + ' - 记事本',
    cls: 'chrome-np',
    icon: ICON + 'textfile.png',
    w: w, h: h,
    text: o.text || '',
    edits: o.edits || null,     /* 引擎的 fieldSource 会读这两个字段 */
    html: html,
    frame: function (t) {
      var box = document.getElementById('np-doc'); if (!box) return;
      var src = window.textAt ? window.textAt('np-doc', t) : (o.text || '');
      var sel = window.selAt ? window.selAt('np-doc', t, src.length) : null;
      var key = src + '|' + (sel ? sel.a + ',' + sel.b : '-');
      if (key === lastKey) return;                 /* 没变就别重建，省得滚动条跳 */
      lastKey = key;
      var lines = src.split('\n'), acc = 0, out = '';
      for (var i = 0; i < lines.length; i++) {
        var ln = lines[i], st = acc;
        var body;
        if (!sel) body = esc(ln);
        else {
          var a = Math.max(sel.a, st), b = Math.min(sel.b, st + ln.length);
          body = (b <= a) ? esc(ln)
            : esc(ln.slice(0, a - st)) +
              '<span class="txt-sel">' + esc(ln.slice(a - st, b - st)) + '</span>' +
              esc(ln.slice(b - st));
        }
        out += '<div class="np-l">' + (body === '' ? '&nbsp;' : body) + '</div>';
        acc += ln.length + 1;
      }
      box.innerHTML = out;
      var e = document.getElementById('np-lc');
      if (e) {
        var pos = sel ? sel.a : 0, bk = src.slice(0, pos).split('\n');
        e.textContent = '第 ' + bk.length + ' 行，第 ' + (bk[bk.length - 1].length + 1) + ' 列';
      }
    }
  };
}

/* ---------- 千千静聆 · 滚动歌词窗 ----------
 * 这是"这首歌在唱什么"的窗口。桌面电影里歌词就是台词：
 * 放《断桥残雪》和放《有没有人告诉你》，同一场戏的重量完全不同。
 *
 * 三条不要动：
 *  1. 深蓝底（#0b1e3a 附近）、白字、当前行亮黄。千千静听默认皮肤就这配色。
 *  2. 当前行居中，上下各 3 行渐淡——不是"高亮当前行、其余正常"。
 *  3. 滚动的位移由播放位置算，不用 CSS transition：跟随真实时钟会飘，逐帧截图就废了。 */
function ttlrc(o) {
  o = o || {};
  var lrc = o.lrc || [];
  var w = o.w || 268, h = o.h || 380;
  var LH = 22, VIS = Math.floor((h - 28) / LH);
  var rows = '';
  for (var i = 0; i < lrc.length; i++) rows += '<div class="lrc-l">' + esc(lrc[i].text) + '</div>';
  var html =
    '<div id="lrc-wrap">' +
      '<div id="lrc-body"><div id="lrc-list" style="top:' + Math.round((h - 28) / 2) + 'px">' + rows + '</div></div>' +
      '<div id="lrc-ft"><span id="lrc-song">' + esc(o.song || '') + '</span></div>' +
    '</div>';
  return {
    title: '千千静听 - 歌词',
    icon: ICON + 'ttplayer.png',
    cls: 'chrome-tt chrome-lrc',
    /* 歌词秀和列表一样是主窗的附属窗：任务栏只该有一个"千千静听"按钮 */
    noTask: true,
    w: w, h: h,
    html: html,
    frame: function (t) {
      var list = document.getElementById('lrc-list'); if (!list) return;
      var st = window.TTState ? window.TTState(t) : { pos: 0, playing: false };
      var cur = 0;
      for (var i = 0; i < lrc.length; i++) if (lrc[i].t <= st.pos) cur = i;
      var kids = list.children;
      for (var j = 0; j < kids.length; j++) {
        var d = Math.abs(j - cur);
        kids[j].className = 'lrc-l' + (j === cur ? ' on' : (d === 1 ? ' near' : (d === 2 ? ' far' : ' gone')));
      }
      list.style.transform = 'translateY(' + (-cur * LH) + 'px)';
    }
  };
}

/* ---------- 迅雷 5 桌面悬浮窗 ----------
 * 为什么是悬浮窗，而不是迅雷主窗口：
 *   这台机器上的迅雷**基本不打开**（用户定过：这些软件基本不会打开，只留图标）。
 *   可 99.8% 必须被看见，否则整集没有题眼。
 *   那怎么办？迅雷 5 挂在桌面角落的那个小条——它一直在那儿，你不用打开它。
 *   而且这比"打开一个大窗口"更狠：他没在盯下载，是下载自己挂在桌面上。
 *
 * 三条不要动：
 *  1. 分段绿块进度条（9px 格 / 2px 隔），不是连续渐变。
 *  2. 百分比是这扇窗里唯一的粗体大字——全片的题眼就靠它停在那儿不动。
 *  3. 无标题栏（chrome:false），不占任务栏。它从来就不占。
 */
function tfloat(o) {
  o = o || {};
  var html =
    '<div id="tfl">' +
      '<div id="tfl-top">' +
        '<img src="' + ICON + 'thunder5.png">' +
        '<span id="tfl-name">' + esc(o.name || '') + '</span>' +
        '<span id="tfl-st"></span>' +
      '</div>' +
      '<div id="tfl-bar"><b id="tfl-fill"></b></div>' +
      '<div id="tfl-ft"><span id="tfl-sp">0 KB/s</span>' +
        '<span id="tfl-eta"></span>' +
        '<span id="tfl-pct">0.0%</span></div>' +
    '</div>';
  return {
    title: '迅雷 5',
    icon: ICON + 'thunder5.png',
    cls: 'tfl-win',
    chrome: false,
    w: o.w || 214, h: o.h || 66,
    html: html,
    handles: { tfl: true, 'tfl-bar': true, 'tfl-pct': true },
    frame: function (t) {
      var st = window.procAt ? window.procAt(o.proc || 'dl1', t) : null;
      if (!st) return;
      var p = (st.p === null || st.p === undefined) ? 0 : Math.max(0, Math.min(1, st.p));
      var eF = document.getElementById('tfl-fill');
      if (eF) eF.style.width = (p * 100).toFixed(1) + '%';
      var eP = document.getElementById('tfl-pct');
      /* 99.8% 要停在小数点后一位：少一位就变成 99%，多了尾数就跳得看不清 */
      if (eP) eP.textContent = (p * 100).toFixed(p >= 1 ? 0 : 1) + '%';
      var eS = document.getElementById('tfl-sp');
      if (eS) eS.textContent = (st.sp > 0 ? st.sp.toFixed(1) : '0') + ' KB/s';
      var eE = document.getElementById('tfl-eta');
      if (eE) eE.textContent = p >= 1 ? '' : (st.sp > 0 ? (o.eta || '') : '');
      var eT = document.getElementById('tfl-st');
      if (eT) eT.textContent = st.st || '';
    }
  };
}

/* ---------- Windows Media Player ----------
 * 暴风影音不在这台机器上（用户定过：第三方播放器基本不打开）。
 * 但第 8 场需要"一个播放器打开了一个文件，然后打不开"——
 * 那就用系统自带的 WMP：它本来就在，双击 avi 就是它。
 *
 * 这里只要两件事：**一块黑屏** 和 **一条控制条**。
 * 黑屏里什么都不要写（写了"无法播放"就把后面那个错误框废了），
 * 控制条必须是死的时间 `00:00 / 00:00`——它在说"没有内容"。
 */
function wmp(o) {
  o = o || {};
  var html =
    '<div id="wmp">' +
      '<div id="wmp-screen"></div>' +
      '<div id="wmp-ctl">' +
        '<div id="wmp-seek"><b id="wmp-seek-fill"></b></div>' +
        '<div id="wmp-row">' +
          '<span class="wmpb" id="wmp-play"><i></i></span>' +
          '<span class="wmpb" id="wmp-pause"><i></i><i></i></span>' +
          '<span class="wmpb" id="wmp-stop"><i></i></span>' +
          '<span id="wmp-time">00:00 / 00:00</span>' +
          '<span id="wmp-mode">就绪</span>' +
        '</div>' +
      '</div>' +
    '</div>';
  return {
    title: o.title || 'Windows Media Player',
    icon: ICON + 'file_avi.png',
    cls: 'chrome-wmp',
    w: o.w || 480,
    h: o.h || 360,
    html: html,
    frame: function (t) {
      /* 时间与状态跟着剧本走：换文件了仍然是 00:00/00:00，
         错误框弹出来之前"就绪"两个字就该消失。 */
      var eM = document.getElementById('wmp-mode');
      if (!eM) return;
      var s = o.state || 'empty';
      if (o.states) { s = 'empty'; o.states.forEach(function (x) { if (x.t <= t) s = x.s; }); }
      eM.textContent = s === 'empty' ? '就绪' : (s === 'playing' ? '正在播放' : '');
    }
  };
}

/* ---------- IE6 下载对话框（"正在下载..."那个小灰窗） ----------
 * 2008 年下东西十次有九次走这里：另存为 → 小窗 → 一根进度条。
 * 它比迅雷更"系统自带"，而且足够土——这才对。
 *
 * 进度来自过程轨道：{act:'proc', id:'dl1', ...}，skin 只负责读和画。
 * 三条不要动：
 *  1. 进度条是【分段方块】（每格 9px、隔 2px），不是连续渐变条。
 *  2. 数字是"已下载 12% (11.8 KB/秒)"，就这一行，别加图表。
 *  3. 永远只有一个「取消」按钮。 */
function iedl(o) {
  o = o || {};
  var w = o.w || 430, h = o.h || 150;
  var html =
    '<div id="iedl">' +
      '<div class="iedl-top">' +
        '<img class="iedl-ic" src="' + ICON + (o.icon || 'file_avi.png') + '">' +
        '<div class="iedl-tx">正在下载 <b>' + esc(o.name || '') + '</b><br>' +
          '<span class="iedl-from">来自 ' + esc(o.from || '') + '</span></div>' +
      '</div>' +
      '<div class="iedl-bar"><b id="iedl-fill"></b></div>' +
      '<div class="iedl-num"><span id="iedl-pct">0%</span><span id="iedl-sp"></span></div>' +
      '<div class="iedl-ft"><span id="iedl-eta"></span>' +
        '<button id="iedl-no">取消</button></div>' +
    '</div>';
  return {
    title: o.title || '正在下载...',
    icon: ICON + 'ie.png',
    cls: 'chrome-dl',
    w: w, h: h,
    modal: false,
    html: html,
    handles: { 'iedl-no': true },
    frame: function (t) {
      var st = window.procAt ? window.procAt(o.proc || 'dl1', t) : null;
      if (!st) return;
      var p = Math.max(0, Math.min(1, st.p));
      var eF = document.getElementById('iedl-fill');
      if (eF) eF.style.width = (p * 100).toFixed(1) + '%';
      var eP = document.getElementById('iedl-pct');
      if (eP) eP.textContent = '已下载 ' + (p * 100).toFixed(p >= 1 ? 0 : 1) + '%';
      var eS = document.getElementById('iedl-sp');
      if (eS) eS.textContent = st.sp > 0 ? '(' + st.sp.toFixed(1) + ' KB/秒)' : '(0 KB/秒)';
      var eE = document.getElementById('iedl-eta');
      if (eE) {
        if (p >= 1) eE.textContent = '下载完成';
        else if (st.sp <= 0) eE.textContent = '剩余时间：未知';
        else eE.textContent = '剩余时间：' + (o.eta || '3 天 4 小时');
      }
    }
  };
}

/* ---------- OO2008 登录窗 ----------
 * 412×293。2008 年开 QQ 的第一眼就是它，八秒钟，什么都没发生。
 * 但信息全在里面：账号已经填好（这台机器他常用）、密码框空着（每次都要想）、
 * 自动登录没勾（他不愿意让它一直挂着）。
 *
 * 状态用 states:[{t, s:'idle'|'logging'|'ok'}] 给，不占引擎事件表。
 * "登录中"的省略号按 t 算，不用 CSS 动画。 */
function qqlogin(o) {
  o = o || {};
  var w = o.w || 412, h = o.h || 293;
  var st = o.states || [{ t: 0, s: 'idle' }];
  /* 真素材优先：整块登录框用 2008 公开截图铺底（去掉标题栏的内容区），
     企鹅 / QQ2008 横幅 / 边框 / 状态文字全在真图里——不再 CSS 猜画。
     只把三个要动的地方挖成透明 DOM：账号框、密码框（要打字）、登录按钮（要点）。
     位置按真图 412×263 的像素比例定（见 desktop.css #ql 那一段）。 */
  var html =
    '<div id="ql" class="ql-real">' +
      '<div class="ql-in ql-acct" id="ql-acct">' + esc(o.acct || '') + '</div>' +
      '<div class="ql-in ql-pwd"  id="ql-pwd"></div>' +
      '<div class="ql-go ql-go-real" id="ql-go"><span class="ql-go-label">登 录</span></div>' +
      '<div class="ql-st" id="ql-st"></div>' +
    '</div>';
  return {
    title: 'QQ用户登录',
    icon: ICON + 'qq.png',
    w: w, h: h,
    modal: false,
    html: html,
    handles: { 'ql-go': true, 'ql-acct': true, 'ql-pwd': true, 'ql-save': true, 'ql-auto': true },
    frame: function (t) {
      var cur = st[0];
      for (var i = 0; i < st.length; i++) if (st[i].t <= t) cur = st[i];
      var go = document.getElementById('ql-go'), eS = document.getElementById('ql-st');
      var bx1 = document.getElementById('ql-save'), bx2 = document.getElementById('ql-auto');
      if (bx1) bx1.className = 'ql-bx' + (o.save ? ' on' : '');
      if (bx2) bx2.className = 'ql-bx' + (o.auto ? ' on' : '');
      if (go) {
        var lab = go.querySelector('.ql-go-label');
        /* idle 时按钮上保持背景图里那两个字（不额外画字）；
           只有 logging/ok 才盖一层文字，表示状态变了。 */
        if (cur.s === 'idle') { if (lab) lab.textContent = ''; }
        else if (cur.s === 'logging') { if (lab) lab.textContent = '登录中' + '.'.repeat(1 + Math.floor(t * 3) % 3); }
        else { if (lab) lab.textContent = '登录成功'; }
      }
      if (eS) eS.textContent = '';
    }
  };
}

window.Apps = { chat: chat, groupchat: groupchat, browser: browser, panel: panel,
                ttplayer: ttplayer, ttlist: ttlist, TT_SONGS: TT_SONGS, tfloat: tfloat,
                wmp: wmp,
                notepad: notepad, ttlrc: ttlrc, iedl: iedl, qqlogin: qqlogin,
                dial: dial, dialing: dialing, netconn: netconn, meter: meter };
})();
