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
          '<img src="' + (peer.avatar || ICON + 'qq.png') + '">' +
          '<span class="hname">' + esc(peer.name || '') + '</span>' +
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
        '<div class="avatar"><img src="' + (peer.avatar || ICON + 'qq.png') + '"></div></div>' +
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
    html: html,
    handles: { 'chat-msgs': true, 'chat-input': true, 'chat-send': true }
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
    pages += '<div class="pg" data-url="' + esc(p.url) + '">' + p.html + '</div>';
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
    '<div id="brpage"' + (o.pageH ? ' style="height:' + o.pageH + 'px"' : '') + '>' + pages + '</div>' +
    '<div id="brstatus"><span id="br-status"></span><span class="lock"></span></div>';

  return {
    title: o.title || 'Internet Explorer',
    icon: o.icon || ICON + 'ie.png',
    /* 2008 年的中文网页基本都是 GB2312 —— 这就是"乱码"能被当成正常的原因 */
    enc: o.enc || 'gbk',
    w: o.w || 600,
    html: html,
    handles: { 'br-url': true, 'br-back': true, 'br-fwd': true, 'ie-m-view': true, 'ie-mi-enc': true }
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
  (o.groups || []).forEach(function (g) {
    list += '<div class="grp"><img src="' + ICON + (g.open ? 'folder.png' : 'folder.png') + '">' +
            esc(g.name) + ' (' + (g.members || []).length + '/' + (g.members || []).length + ')</div>';
    (g.members || []).forEach(function (m) {
      list += '<div class="bud" id="bud-' + m.key + '">' +
                '<img class="av" src="' + (m.avatar || ICON + 'qq.png') + '">' +
                '<div class="bi"><div class="bn">' + esc(m.name) + '</div>' +
                '<div class="bs">' + esc(m.sig || '') + '</div></div>' +
                '<img src="' + ICON + 'st_' + (m.status || 'online') + '.png" style="width:12px;height:12px;margin-left:auto">' +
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
    handles: handles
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
  ctx.clearRect(0, 0, W, H);
  var n = 26, gap = 2, bw = (W - gap * (n - 1)) / n;
  var beat = Math.floor(pos * 6), mix = (pos * 6) - beat;
  for (var i = 0; i < n; i++) {
    var k = i / (n - 1);
    var base = Math.pow(1 - k, 0.5);                       /* 低频高、高频矮 */
    var r1 = ttHash(i + seed * 7.3, beat);
    var r2 = ttHash(i + seed * 7.3, beat + 1);
    var r = r1 * (1 - mix) + r2 * mix;
    var v = (0.20 + 0.80 * base) * (0.34 + 0.66 * r);
    v *= 0.92 + 0.08 * Math.sin(pos * 2.7 + i * 0.85);
    if (v < 0.035) v = 0.035;
    var h = Math.max(2, Math.min(H, v * H));
    var x = i * (bw + gap);
    var g = ctx.createLinearGradient(0, H - h, 0, H);
    g.addColorStop(0, 'rgba(196,248,255,0.96)');
    g.addColorStop(0.55, 'rgba(58,198,226,0.94)');
    g.addColorStop(1, 'rgba(18,116,146,0.88)');
    ctx.fillStyle = g;
    ctx.fillRect(x, H - h, bw, h);
  }
}

function ttplayer(o) {
  o = o || {};
  var songs = o.songs || TT_SONGS;
  var html =
    '<div id="ttp">' +
      '<div id="tt-name">' + esc(songs[0].a + ' - ' + songs[0].n) + '</div>' +
      '<div id="tt-prog"><div id="tt-prog-fill"></div><i id="tt-prog-knob"></i></div>' +
      '<div id="tt-mid">' +
        '<canvas id="tt-spec" width="168" height="50"></canvas>' +
        '<div id="tt-right">' +
          '<div id="tt-time">00:00</div>' +
          '<div id="tt-meta"><span>stereo</span><span id="tt-state">停止</span></div>' +
          '<div id="tt-tabs"><b id="tt-pl">PL</b><b id="tt-eq">EQ</b><b id="tt-lrc">LRC</b></div>' +
        '</div>' +
      '</div>' +
      '<div id="tt-ctl">' +
        '<span class="ttb" id="tt-prev"><i></i></span>' +
        '<span class="ttb big" id="tt-play"><i></i></span>' +
        '<span class="ttb" id="tt-pause"><i></i><i></i></span>' +
        '<span class="ttb" id="tt-stop"><i></i></span>' +
        '<span class="ttb" id="tt-next"><i></i><i></i></span>' +
        '<div id="tt-vol"><i class="spk"></i><div class="vbar"><div class="vfill"></div><i class="vknob"></i></div></div>' +
      '</div>' +
    '</div>';

  return {
    title: '千千静听',
    icon: ICON + 'ttplayer.png',
    cls: 'chrome-tt',
    w: o.w || 286,
    html: html,
    handles: { 'tt-play': true, 'tt-pause': true, 'tt-prev': true, 'tt-next': true,
               'tt-stop': true, 'tt-pl': true, 'tt-name': true },
    frame: function (t) {
      var st = window.TTState ? window.TTState(t) : { idx: 0, pos: 0, playing: false };
      var i = Math.min(st.idx, songs.length - 1);
      var s = songs[i];
      var pos = Math.min(st.pos, s.d);
      var eN = document.getElementById('tt-name');
      var label = s.a + ' - ' + s.n;
      if (eN && eN.textContent !== label) eN.textContent = label;
      var eF = document.getElementById('tt-prog-fill'), eK = document.getElementById('tt-prog-knob');
      var p = s.d ? pos / s.d : 0;
      if (eF) eF.style.width = (p * 100).toFixed(2) + '%';
      if (eK) eK.style.left = (p * 100).toFixed(2) + '%';
      var eT = document.getElementById('tt-time'), eS = document.getElementById('tt-state');
      if (eT) eT.textContent = ttMMSS(pos);
      if (eS) eS.textContent = st.playing ? '播放' : (pos > 0 ? '暂停' : '停止');
      var cv = document.getElementById('tt-spec');
      if (cv) ttSpectrum(cv, i + 3, pos);
    }
  };
}

/* 播放列表单独一个窗口（千千静听本来就是一个播放器 + 一个列表两个窗） */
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
    '<div id="tl">' +
      '<div id="tl-bar">' +
        '<b>添加</b><b>删除</b><b>列表</b><b>排序</b><b>查找</b><b>编辑</b><b>模式</b>' +
      '</div>' +
      '<div id="tl-body">' +
        '<div id="tl-list">' + rows + '</div>' +
        '<div id="tl-sb"><i></i></div>' +
      '</div>' +
    '</div>';
  var handles = {};
  for (var j = 0; j < songs.length; j++) handles['tl-row-' + j] = true;

  return {
    title: '播放列表',
    icon: ICON + 'ttplayer.png',
    cls: 'chrome-tt',
    w: o.w || 286,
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
      /* 选中的行要是滚出了可见区，就把它滚进来（真列表就是这么跟手的） */
      var list = document.getElementById('tl-list');
      var cur = document.getElementById('tl-row-' + i);
      if (list && cur) {
        var top = cur.offsetTop, h = cur.offsetHeight;
        if (top < list.scrollTop) list.scrollTop = top;
        else if (top + h > list.scrollTop + list.clientHeight) list.scrollTop = top + h - list.clientHeight;
        var sb = document.querySelector('#tl-sb i');
        if (sb) {
          var max = list.scrollHeight - list.clientHeight;
          var r = max > 0 ? Math.min(1, Math.max(0, list.scrollTop / max)) : 0;
          sb.style.top = (2 + Math.round(r * (158 - 46))) + 'px';   /* 轨道 158 / 拇指 46 */
        }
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

window.Apps = { chat: chat, groupchat: groupchat, browser: browser, panel: panel,
                ttplayer: ttplayer, ttlist: ttlist, TT_SONGS: TT_SONGS,
                dial: dial, dialing: dialing, netconn: netconn };
})();
