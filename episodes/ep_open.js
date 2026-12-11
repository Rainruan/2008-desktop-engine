/* ============================================================
 * 开场：开机 → 欢迎使用 → 宽带拨号 → 千千静听放歌（40s）
 *
 * 这就是"一个人坐下来上网"的那 40 秒，没有任何异常。
 * 它的用处是让观众先接受这台机器是活的、是通的、是有人在用的——
 * 后面那些不对的事，全都要靠这 40 秒垫着才显得不对。
 *
 * 时间线：
 *   0.0   黑底四色旗，底下三格蓝块在走
 *   3.0   黑一下 → 欢迎使用（蓝屏）
 *   6.8   硬切进桌面：空的，什么软件都没开
 *   7.6   双击「宽带连接」→ 连接窗
 *   9.2   点「连接」→ 正在连接（三步走完）
 *  13.4   连上了：托盘图标亮起，右下角气泡
 *  14.2   双击「千千静听」→ 播放器 + 播放列表
 *  17.0   列表里点第 3 首
 *  21.0   点播放
 *  28.0   点进度条跳到 02:14（嫌前奏长）
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';

var ICONS = DESK.kit('student_boy', { files: ['mp3', 'folder'] });

var SCRIPT = [
  /* 开机。from:0.6 只跳掉最前面那 0.6 秒纯黑，旗子一进场就已经亮着 */
  { t: 0,    act: 'boot', dur: 7.4, from: 0.6 },

  /* —— 拨号 —— */
  { t: 7.60,  act: 'dbl',   on: 'ic-dialup' },
  { t: 7.75,  act: 'open',  win: 'dial', x: 336, y: 236 },
  { t: 9.20,  act: 'click', on: 'dl-connect' },
  { t: 9.26,  act: 'close', win: 'dial' },
  { t: 9.26,  act: 'open',  win: 'dialing', x: 353, y: 262 },
  { t: 9.26,  act: 'dial',  dur: 4.1 },
  /* 三步走完：窗关掉，托盘图标亮，气泡弹出来 */
  { t: 13.40, act: 'close', win: 'dialing' },
  { t: 13.40, act: 'net',   state: 'on' },
  { t: 13.45, act: 'balloon', title: '宽带连接 已连接', text: '速度: 100.0 Mbps', dur: 6.5 },

  /* —— 千千静听 —— */
  { t: 14.4,  act: 'dbl',   on: 'ic-music' },
  /* 播放器 + 播放列表是同一个软件，必须同时出现（也只响一声） */
  { t: 14.55, act: 'open',  win: 'tt', x: 352, y: 210, also: [{ win: 'tl', x: 352, y: 377 }] },
  { t: 17.0,  act: 'click', on: 'tl-row-2' },
  { t: 17.0,  act: 'tt',    kind: 'sel', idx: 2 },
  { t: 21.0,  act: 'click', on: 'tt-play' },
  { t: 21.0,  act: 'tt',    kind: 'play', idx: 2 },
  { t: 22.4,  act: 'move',  x: 690, y: 545, dur: 0.4 },
  { t: 28.0,  act: 'click', on: 'tt-prog', fx: 0.62, fy: 0.5 },
  { t: 28.0,  act: 'tt',    kind: 'play', idx: 2, seek: 134 },
  { t: 29.4,  act: 'move',  x: 690, y: 545, dur: 0.4 }
];

var CAMERA = [
  /* 【不写镜头 = 全程全景】。
     哪一段要放大由剧本指定，写剧本时再往这里加关键帧；
     不要每开一个软件就推近一次——那是剪辑的事，不是引擎的默认行为。
     写法见 00-先读我.md 5.5：{ t: 12.4, s: 1.6, follow: 'chat' } */
];


window.defineEpisode('ep_open', {
  title: '开场 · 开机 → 拨号 → 千千静听',
  dur: 40,
  user: '阿哲',
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'ie.png', ICON + 'qq.png'],
  tray: [ICON + 'st_online.png'],
  clock: '21:47',
  soundBase: '素材/声音/',
  garbleCharset: '◆█░■●▓▒',
  windows: {
    dial: Apps.dial({ user: '075588123456' }),
    dialing: Apps.dialing({}),
    tt: Apps.ttplayer({}),
    tl: Apps.ttlist({})
  },
  script: SCRIPT,
  camera: CAMERA,
  shots: [
    { t: 1.6,  name: 'a_logo' },
    { t: 5.4,  name: 'b_welcome' },
    { t: 8.6,  name: 'c_dial' },
    { t: 12.4, name: 'd_connecting' },
    { t: 14.0, name: 'e_balloon' },
    { t: 18.5, name: 'f_list' },
    { t: 31.0, name: 'g_play' }
  ]
});
})();
