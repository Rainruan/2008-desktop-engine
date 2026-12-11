/* ============================================================
 * 特辑：屏保 · 时间跳变 · 框架验证（24s）
 *
 * 这一段只演一个装置，但它是整条时间线的"缝合线"：
 *
 *   有人在  →  人离开了（屏保盖住整块屏幕）  →  人回来（屏保瞬间消失）
 *                                              ↑ 时钟已经跳到 03:47
 *
 * 为什么它比"打字说我去睡了"强一百倍：
 *   屏保是这台机器自己承认"没人碰我"。观众一看到三维管道，就知道时间在流走；
 *   屏保一消失、时钟是 03:47，中间那两小时不用一个字解释。
 *   而聊天窗里那几条 03:41、03:44 的消息——是"他不在的时候，那边一直在说话"。
 *
 * 引擎这边要的只有两个动作：
 *   { act:'ss', on:true }    屏保亮起（管道全由 seed 决定，重渲一百遍一模一样）
 *   { act:'ss', on:false }   有人动了鼠标，立刻切回桌面（真实屏保没有淡出）
 *   再配 { act:'clock', text:'03:47' } 让任务栏时间跟着跳。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';
var AV   = 'assets/icons/';

var ME   = { name: '阿哲', avatar: AV + 'av_me.png', level: '☀ ☀ ☀', sig: '在线' };
var PEER = { name: '小满', qq: '381722046', avatar: AV + 'av_peer.png', sig: '今天也要开心' };

var ICONS = DESK.kit('student_boy', {
  files: ['folder', 'mp3', 'avi'],
  label: { folder: '新建文件夹', mp3: '晴天.mp3', avi: '电影.rmvb' }
});

var chatSkin  = Apps.chat({ peer: PEER, me: ME });
var panelSkin = Apps.panel({
  me: ME, title: '381722046',
  groups: [
    { name: '我的好友', open: true, members: [
      { key: 'xiaoman', name: PEER.name, sig: PEER.sig, avatar: PEER.avatar, status: 'online' },
      { key: 'dabiao',  name: '大彪', sig: '网吧通宵中', avatar: AV + 'av_biao.png', status: 'busy' }
    ]}
  ]
});

var SCRIPT = [
  { t: -1,   act: 'open', win: 'qq', x: 812, y: 24 },
  { t: 0.9,  act: 'dbl',  on: 'bud-xiaoman' },
  { t: 1.05, act: 'open', win: 'chat', x: 230, y: 96 },
  { t: 2.3,  act: 'drag', win: 'chat', dur: 0.95, to: { x: 172, y: 30 } },

  /* 睡前最后两句，节奏慢——这个"慢"待会儿会和屏保里的两小时形成对照 */
  { t: 3.9,  act: 'msg',  who: 'peer', text: '我先睡了，你也早点', clock: '21:52:40' },
  { t: 6.6,  act: 'type', on: 'chat-input', segs: [
      { py: 'wan', ch: '晚' }, { py: 'an', ch: '安' }
    ], seed: 23, typo: 0, gap: [0.075, 0.05], sendAt: 8.9, clock: '21:53:07' },

  /* —— 人离开。屏保亮起，桌面整个被黑底和管道盖住 —— */
  /* 屏保是字幕（ssmarque），不是 3D 管道——管道是微软的彩色，跟这个系列没关系。
     屏幕上滚的那句话是机主自己在"显示属性"里敲的，所以它是这台机器留下的字。
     preroll = 让切进来时第一个字正好走到画面正中（不是整句居中）：
     这样观众是从头读起的，读到哪儿算哪儿，屏保消失时话还没说完。 */
  { t: 10.2, act: 'ss', on: true, speed: 40, text: '别关电脑 我还在' },

  /* —— 有人动了鼠标。屏保【立刻】消失，任务栏时钟已经是凌晨 —— */
  { t: 18.0, act: 'ss',    on: false },
  { t: 18.0, act: 'clock', text: '03:47' },

  /* 不在的两小时里，那边一直在说话。醒来才一次性看到（真实屏幕当时是黑的） */
  { t: 20.4, act: 'msg', who: 'peer', text: '在吗',     clock: '03:41:12' },
  { t: 22.2, act: 'msg', who: 'peer', text: '你回我一下', clock: '03:44:30' },
  { t: 23.8, act: 'msg', who: 'peer', text: '……',        clock: '03:46:58' }
];

var CAMERA = [
  /* 【不写镜头 = 全程全景】。
     哪一段要放大由剧本指定，写剧本时再往这里加关键帧；
     不要每开一个软件就推近一次——那是剪辑的事，不是引擎的默认行为。
     写法见 00-先读我.md 5.5：{ t: 12.4, s: 1.6, follow: 'chat' } */
];


window.defineEpisode('ep_ss', {
  title: '特辑 · 屏保与时间跳变（框架验证）',
  dur: 26,
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'ie.png', ICON + 'qq.png'],
  tray: [ICON + 'st_online.png', ICON + 'qq.png'],
  clock: '21:52',
  soundBase: '素材/声音/',
  garbleCharset: '◆█░■●▓▒',
  windows: {
    chat: chatSkin,
    qq: panelSkin
  },
  chat: {
    win: 'chat', msgs: 'chat-msgs', input: 'chat-input', send: 'chat-send',
    names: { me: ME.name, peer: PEER.name },
    history: [],
    systemNote: '以上是打招呼的内容'
  },
  script: SCRIPT,
  camera: CAMERA,
  shots: [
    { t: 5.0,  name: 'a_chat' },
    { t: 13.0, name: 'b_screensaver' },
    { t: 19.0, name: 'c_wake' },
    { t: 25.6, name: 'd_messages' }
  ]
});
})();
