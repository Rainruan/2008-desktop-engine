/* ============================================================
 * ep_bs · 《其实我知道》11 秒 —— "打了又删"验收
 *
 * 这是第 1 集第 3 场那段表演，单独拎出来验：
 *   他想说"其实我知道"，打了六个字，停住，全选，删掉，改打"在吗"，发出去。
 *   **对方永远不知道他想说什么。**
 *
 * 验的是三件事：
 *   1. `type` 的 `send:false` —— 打完不发，字留在框里；
 *   2. `selall` —— Ctrl+A 全选，蓝底反白覆盖六个字；
 *   3. `bs{all:true}` —— 一次退格把整段抹掉（不是退六下）。
 *      退六下是"改错字"，一次抹掉是"不想说了"，观众分得出。
 *
 * 顺带一个对照：删掉之后他打的是"在吗"——三个字，发出去。
 * 能说的和不能说的，是同一双手打出来的。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';
var AV   = 'assets/avatars/';

var ME   = { name: '我', avatar: AV + 'NEWFACE-094.png', level: '☀ ☀', sig: '在线' };
var PEER = { name: '小雨', qq: '574120983', avatar: AV + 'NEWFACE-088.png', sig: '换号了，别找了' };

var LIST = [
  ['mycomp', 'mycomputer.png',    '我的电脑'],
  ['qq',     'qq.png',            'OO2008'],
  ['np',     'textfile.png',      '没发出去的.txt'],
  ['recycle','recycle_empty.png', '回收站']
];
var ICONS = LIST.map(function (it, i) {
  return { id: 'ic-' + it[0], img: ICON + it[1], label: it[2], x: 8, y: 8 + i * 66 };
});

var chatSkin = Apps.chat({ peer: PEER, me: ME });

var panelSkin = Apps.panel({
  me: ME, title: ME.name,
  groups: [
    { name: '还在的', open: true, members: [
      { key: 'xiaoyu', name: PEER.name, sig: PEER.sig, avatar: PEER.avatar, status: 'off' }
    ]}
  ]
});

var SCRIPT = [
  { t: 0,   act: 'amb', file: '风扇-循环.wav', gain: 0.15, loopTo: 11, hold: 0 },
  { t: 0,   act: 'black', dur: 0.5 },
  { t: 0.5, act: 'desktop', taskbarTime: '02:14', dur: 1.0 },
  { act: 'icons', dur: 0.01 },

  /* ---------- 开面板，双击那个灰头像（离线也能开窗，这是真的） ---------- */
  { t: 1.6, act: 'dbl', on: 'ic-qq' },
  { t: 2.0, act: 'open', win: 'qq', x: 300, y: 80, dur: 0.8 },
  { act: 'wait', dur: 0.8 },
  { t: 3.6, act: 'dbl', on: 'bud-xiaoyu' },
  { t: 4.0, act: 'open', win: 'chat', x: 96, y: 120, dur: 0.8 },
  { act: 'wait', dur: 0.8 },

  /* ---------- 一、打了六个字，停住（send:false，不发） ---------- */
  { t: 5.6, act: 'type', on: 'chat-input', text: '其实我知道', send: false },
  { act: 'wait', dur: 2.0 },        /* 停住的那两秒，比任何台词都长 */

  /* ---------- 二、全选，蓝底反白 ---------- */
  { t: 9.0, act: 'selall', on: 'chat-input' },
  { act: 'wait', dur: 1.2 },

  /* ---------- 三、一次退格，整段没了 ---------- */
  { t: 11.6, act: 'bs', on: 'chat-input', all: true },
  { act: 'wait', dur: 1.6 },        /* 空输入框留白 */

  /* ---------- 四、改打"在吗"，发出去 ---------- */
  { t: 13.6, act: 'type', on: 'chat-input', text: '在吗' },
  { act: 'wait', dur: 2.4 },

  { t: 17.0, act: 'black', dur: 0.8 }
];

window.defineEpisode('ep_bs', {
  title: '其实我知道 · 打了又删 · 18 秒',
  dur: 18,
  user: 'alan',
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'qq.png',
  icons: ICONS,
  quick: [ICON + 'qq.png', ICON + 'mycomputer.png'],
  tray: [{ id: 'tray-qq', src: ICON + 'qq.png', tip: 'OO2008' }],
  clock: '02:14',
  soundBase: '素材/声音/',
  windows: { qq: panelSkin, chat: chatSkin },
  script: SCRIPT,
  chat: {
    win: 'chat', msgs: 'chat-msgs', input: 'chat-input', send: 'chat-send',
    names: { me: ME.name, peer: PEER.name },
    history: []
  },
  shots: [
    { t: 8.4,  name: 'a_typed' },
    { t: 9.8,  name: 'b_selall' },
    { t: 12.4, name: 'c_erased' },
    { t: 15.4, name: 'd_sent' }
  ]
});

})();
