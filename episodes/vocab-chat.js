/* ============================================================
 * 词汇表 · 网聊怪谈（episodes/vocab-chat.js）
 *
 * 这一层只做一件事：把"这类片子的说法"翻成内核原语。
 * 内核（desktop.js）不认识 qqReply / openApp / iePage，也不该认识——
 * 它只管 open / close / type / msg / go / scroll / skin 这些物理动作。
 *
 * 想给另一部片子换一套说法（比如"微信时代"：wxSend / openMoment），
 * 复制这个文件改成 vocab-wechat.js 就行，内核一个字都不用动。
 *
 * 这里每一个动词都能被任意一集复用；参数只描述"发生了什么"，
 * 不描述"怎么画"——画面永远由 t 的纯函数渲染出来。
 * ============================================================ */
(function () {
"use strict";
if (!window.Acts) return;

/* 窗口名 → 打开时附带的窗口（"一个软件两个窗"这类常识放在词汇表里）。
   某一集想改，就在 cfg.apps 里覆盖。 */
var APP_DEF = {
  '千千静听': { win: 'tt', also: [{ win: 'tl', dy: 170 }], tt: true },
  'Internet Explorer': { win: 'br' },
  'OO2008': { win: 'qq' },
  '腾讯QQ': { win: 'qq' }
};

window.Acts.defineAll({

  /* 双击（剧本里的 dblclick 叫法）。on 可以是桌面图标 id，也可以是好友行。 */
  dblclick: function (a, t, K) {
    K.dbl(a.target || a.on, { speed: a.speed });
    if (a.open) K.open(a.open, { x: a.x, y: a.y });
  },

  /* 打开一个软件。app 写软件名（和桌面图标同名），窗口怎么摆由 cfg.apps 说了算；
     剧本自己写了 x/y/also 就听剧本的（这一镜想怎么摆，是这一镜的事）。 */
  openApp: function (a, t, K) {
    var map = (K.cfg.apps && K.cfg.apps[a.app]) || APP_DEF[a.app];
    if (!map) return;
    K.open(map.win, { x: a.x, y: a.y, also: a.also || map.also });
    /* 千千静听：开窗之后选中那一首（不自动播——播不播是剧本下一句的事） */
    if (map.tt && a.song) {
      var idx = typeof a.song === 'number' ? a.song : findSong(K, a.song);
      if (idx >= 0) K.tt({ kind: 'sel', idx: idx });
    }
  },

  /* 千千静听开始/停止放。song 写"歌手 - 曲名"或序号。 */
  playSong: function (a, t, K) {
    var idx = typeof a.song === 'number' ? a.song : findSong(K, a.song);
    if (idx >= 0) K.tt({ kind: 'play', idx: idx, seek: a.seek });
  },
  stopSong: function (a, t, K) { K.tt({ kind: 'stop' }); },

  /* 主面板（好友列表）：双击桌面企鹅之后弹出来的那个竖窗。 */
  qqMain: function (a, t, K) {
    K.open('qq', { x: a.x, y: a.y });
  },

  /* 从好友列表双击某个人 → 聊天窗。
     好友行 id 约定是 bud-<key>，剧本写 friend:"小雨" 就够了。 */
  qqChat: function (a, t, K) {
    var key = a.friend || a['with'] || '';
    var row = 'bud-' + key;
    K.dbl(row, { speed: a.speed });
    K.open('chat', { x: a.x, y: a.y });
  },

  /* 对方发来一条消息。私聊走 who:'peer'，群聊用 from 指定名片。 */
  qqReply: function (a, t, K) {
    K.msg({ who: 'peer', text: a.text, clock: a.clock, win: a.win, from: a.from });
  },
  /* 自己也发一条（不用打字的那种：比如复制粘贴进来的）。 */
  qqSend: function (a, t, K) {
    K.msg({ who: 'me', text: a.text, clock: a.clock, win: a.win });
  },

  /* 浏览器打开某一页。page 是集里 PAGES 的短名（cfg.pageUrl 里映射成 url）。
     窗已经开着就只换页，不再 open——open 会把窗挪回居中，
     前一句 openApp 摆好的位置就白摆了。 */
  iePage: function (a, t, K) {
    var url = (K.cfg.pageUrl && K.cfg.pageUrl[a.page]) || a.url;
    if (!url) return;
    if (!K.isOpen('br')) K.open('br', { x: a.x, y: a.y });
    K.go(url);
  },

  /* 右键 → 菜单 → 点其中一项，一次说完。
     写法：{ act:'ctxMenu', x:700, y:500, items:[...], pick:'refresh' }
     dur 是这一整套手势占多久（游标按它往后走），里面再分成
     "弹菜单 / 停一下 / 移到那一项点下去"三段。不写 pick 就只是把菜单弹出来晾着。 */
  ctxMenu: function (a, t, K) {
    var dur = a.dur === undefined ? 1.1 : a.dur;
    var od = a.openDur === undefined ? Math.min(0.5, dur * 0.45) : a.openDur;
    var hd = a.hold === undefined ? dur * 0.2 : a.hold;
    var pd = Math.max(0.2, dur - od - hd);
    K.fire({ act: 'rclick', on: a.on, x: a.x, y: a.y, items: a.items,
             speed: a.speed, dur: od }, t);
    if (a.pick) {
      K.fire({ act: 'ctx', pick: a.pick, dur: pd }, t + od + hd);
    }
  },

  /* 点「白度一下」。search 这个词在剧本里就是"按了那个灰按钮"。 */
  search: function (a, t, K) {
    K.click(a.on || 'bd-go', { after: a.after, delay: a.delay });
  },

  /* 把某个窗口提到最前（不点、不挪鼠标）。 */
  focusWindow: function (a, t, K) { K.focus(a.window || a.win); },
  closeWindow: function (a, t, K) { K.close(a.window || a.win); },

  /* 镜头推到某个元素上。剧本说"推近二楼"，就写 to:'floor-2'。
     s 不写默认 1.5；硬切（2008 年没有摄影机缓推），除非写 move。 */
  cameraZoom: function (a, t, K) {
    K.cam({ on: a.to, s: a.s === undefined ? 1.5 : a.s, move: a.move, dx: a.dx, dy: a.dy });
  },
  cameraReset: function (a, t, K) {
    K.cam({ s: 1, cx: 512, cy: 384 });
  },

  /* 一下"不对劲"：整窗（或整屏）连着外壳一起烂掉，然后复原。
     不是慢慢烂——glitch 是一下子，0.2~0.4 秒，人只觉得"刚才闪了一下"。 */
  glitch: function (a, t, K) {
    var d = a.dur === undefined ? 0.24 : a.dur;
    K.skin({ win: a.win || 'all', mode: 'moji', dur: d, spread: 0.12, seed: a.seed || 91 });
    K.skin({ win: a.win || 'all', mode: 'moji', dur: d, spread: 0.12, seed: a.seed || 91, to: false });
  },

  /* 任务栏时间（顺带把"过了多久"这件事说清楚）。 */
  desktop: function (a, t, K) {
    if (a.taskbarTime) K.clock(a.taskbarTime);
  },

  /* 这几个在口述剧本里是"舞台说明"，不是动作：
     开机画面自带欢迎屏，图标是静态配置，屏幕本来就是黑的。
     留着空实现，剧本可以照原样写，不用删行。 */
  welcome: function () {},
  icons: function () {},
  black0: function () {}
});

/* "歌手 - 曲名" → 歌单序号。找不到就 -1（宁可不放，也不放错歌）。 */
function findSong(K, name) {
  var songs = (window.Apps && window.Apps.TT_SONGS) || [];
  var s = String(name).replace(/\s+/g, '');
  for (var i = 0; i < songs.length; i++) {
    var full = (songs[i].a + ' - ' + songs[i].n).replace(/\s+/g, '');
    if (full === s || songs[i].n.replace(/\s+/g, '') === s) return i;
  }
  return -1;
}
})();
