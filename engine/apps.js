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
    title: o.title || (peer.name || ''),
    icon: o.icon || ICON + 'qq.png',
    w: o.w || 562,
    html: html,
    handles: { 'chat-msgs': true, 'chat-input': true, 'chat-send': true }
  };
}

/* ---------- IE 浏览器 ---------- */
function browser(o) {
  o = o || {};
  var bt = function (id, mark, label) {
    return '<div class="bt"' + (id ? ' id="' + id + '"' : '') + '><i>' + mark + '</i>' + label + '</div>';
  };
  var pages = '';
  (o.pages || []).forEach(function (p) {
    pages += '<div class="pg" data-url="' + esc(p.url) + '">' + p.html + '</div>';
  });

  var html =
    '<div id="brmenu"><span>文件(F)</span><span>编辑(E)</span><span>查看(V)</span>' +
      '<span>收藏(A)</span><span>工具(T)</span><span>帮助(H)</span></div>' +
    '<div id="brtools">' +
      bt('br-back', '←', '后退') + bt('br-fwd', '→', '前进') +
      '<div class="gap"></div>' +
      bt('', '×', '停止') + bt('', '↻', '刷新') + bt('', '⌂', '主页') +
    '</div>' +
    '<div id="braddr"><span class="lbl">地址(D)</span>' +
      '<div class="addr" id="br-url"></div>' +
      '<span class="go"><i>→</i>转到</span></div>' +
    '<div id="brpage">' + pages + '</div>' +
    '<div id="brstatus"><span id="br-status"></span><span class="lock"></span></div>';

  return {
    title: o.title || 'Internet Explorer',
    icon: o.icon || ICON + 'ie.png',
    w: o.w || 600,
    html: html,
    handles: { 'br-url': true, 'br-back': true, 'br-fwd': true }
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
    w: o.w || 204,
    html: html,
    handles: handles
  };
}

window.Apps = { chat: chat, browser: browser, panel: panel };
})();
