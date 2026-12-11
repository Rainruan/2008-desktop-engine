/* ============================================================
 * 开场：开机 → 欢迎使用 → 宽带拨号 → 千千静听放歌（40s）
 *
 * 这就是"一个人坐下来上网"的那 40 秒，没有任何异常。
 * 它的用处是让观众先接受这台机器是活的、是通的、是有人在用的——
 * 后面那些不对的事，全都要靠这 40 秒垫着才显得不对。
 *
 * 时间线（注意 from:0.6 —— 画面比这里的 t 早 0.6 秒，因为开头那截纯黑被跳掉了）：
 *   0.0   黑底四色旗，底下三格蓝块在走（旗子演到 4.0）
 *   4.0   黑 0.7 秒
 *   4.7   欢迎使用（蓝屏，停 4.3 秒）
 *   9.0   硬切进桌面：空的，什么软件都没开
 *   9.8   双击「宽带连接」→ 连接窗
 *  11.4   点「连接」→ 正在连接（三步走完）
 *  15.6   连上了：托盘图标亮起，右下角气泡
 *  16.6   双击「千千静听」→ 播放器 + 播放列表
 *  19.2   列表里点第 3 首
 *  23.2   点播放
 *  30.2   点进度条跳到 02:14（嫌前奏长）
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';

var ICONS = DESK.kit('student_boy', { files: ['mp3', 'folder'] });

var SCRIPT = [
  /* 开机。三段节奏都是旋钮：
       logo  4.6  四色旗转多久
       blank 5.3  旗子收工 → 欢迎屏出现（中间这 0.7 秒纯黑）
       dur   9.6  整段开机；9.6-5.3 = 4.3 秒留给「欢迎使用」
     ※ 这一集用的是绝对时间，所以【boot 的 dur 改 1 秒，下面所有 t 都要同加 1 秒】。
       不想每次重算，照 ep_say.js 那样写口述版（动作不写 t），改这里就自动顺延。 */
  { t: 0,    act: 'boot', dur: 9.6, from: 0.6, logo: 4.6, blank: 5.3 },

  /* —— 拨号 —— */
  { t: 9.80,  act: 'dbl',   on: 'ic-dialup' },
  { t: 9.95,  act: 'open',  win: 'dial', x: 336, y: 236 },
  { t: 11.40, act: 'click', on: 'dl-connect' },
  { t: 11.46, act: 'close', win: 'dial' },
  { t: 11.46, act: 'open',  win: 'dialing', x: 353, y: 262 },
  { t: 11.46, act: 'dial',  dur: 4.1 },
  /* 三步走完：窗关掉，托盘图标亮，气泡弹出来 */
  { t: 15.60, act: 'close', win: 'dialing' },
  { t: 15.60, act: 'net',   state: 'on' },
  { t: 15.65, act: 'balloon', title: '宽带连接 已连接', text: '速度: 100.0 Mbps', dur: 6.5 },

  /* —— 千千静听 —— */
  { t: 16.60, act: 'dbl',   on: 'ic-music' },
  /* 播放器 + 播放列表是同一个软件，必须同时出现（也只响一声） */
  { t: 16.75, act: 'open',  win: 'tt', x: 352, y: 210, also: [{ win: 'tl', x: 352, y: 377 }] },
  { t: 19.20, act: 'click', on: 'tl-row-2' },
  { t: 19.20, act: 'tt',    kind: 'sel', idx: 2 },
  { t: 23.20, act: 'click', on: 'tt-play' },
  { t: 23.20, act: 'tt',    kind: 'play', idx: 2 },
  { t: 24.60, act: 'move',  x: 690, y: 545, dur: 0.4 },
  { t: 30.20, act: 'click', on: 'tt-prog', fx: 0.62, fy: 0.5 },
  { t: 30.20, act: 'tt',    kind: 'play', idx: 2, seek: 134 },
  { t: 31.60, act: 'move',  x: 690, y: 545, dur: 0.4 }
];

var CAMERA = [
  /* 【不写镜头 = 全程全景】。
     哪一段要放大由剧本指定，写剧本时再往这里加关键帧；
     不要每开一个软件就推近一次——那是剪辑的事，不是引擎的默认行为。
     写法见 00-先读我.md 5.5：{ t: 12.4, s: 1.6, follow: 'chat' } */
];


window.defineEpisode('ep_open', {
  title: '开场 · 开机 → 拨号 → 千千静聆',
  dur: 42.4,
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
    { t: 2.4,  name: 'a_logo' },
    { t: 6.7,  name: 'b_welcome' },
    { t: 10.8, name: 'c_dial' },
    { t: 14.6, name: 'd_connecting' },
    { t: 16.2, name: 'e_balloon' },
    { t: 20.7, name: 'f_list' },
    { t: 33.2, name: 'g_play' }
  ]
});
})();
