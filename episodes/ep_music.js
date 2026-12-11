/* ============================================================
 * 特辑：千千静听（播放器 + 播放列表）· 36s
 *
 * 这一段只演一件很小的事：一个人在自己电脑上点开一首歌。
 * 它不需要"发生"任何异常——异常是后面的事。这里要做的是让观众相信
 * 这块屏幕上有一份【这个人的收藏】：
 *   歌单里的歌是他这个年纪、这台机器、这个带宽能下到的那些；
 *   播放列表里有一行不是歌（那天晚上他自己录的），就压在最后。
 *
 * 时间线：
 *   0.0   空桌面（刚开机，什么都关着）
 *   1.2   双击「千千静听」——播 放 器 长 出 来
 *   1.5   顺手把「播放列表」也拉出来（千千静听本来就是两个窗）
 *   3.2   在列表里点第 3 首（林俊杰 - 小酒窝）
 *   8.6   点播放键，歌开始走
 *  36.0   结束（歌播到 00:27，进度条还只有一小截——真实的歌就是这么长）
 *
 * 镜头：两刀硬切。先给列表（观众要读歌名），再给播放器（观众要看它真的在动）。
 *       中间不做任何缓推——2008 年的录屏没有摄影机。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';

var ICONS = DESK.kit('student_boy', { files: ['mp3', 'folder'] });

var ttSkin  = Apps.ttplayer({});
var tlSkin  = Apps.ttlist({});

var SCRIPT = [
  { t: 1.20, act: 'dbl',  on: 'ic-music' },
  /* 播放器 + 播放列表同时出现 */
  { t: 1.35, act: 'open', win: 'tt', x: 352, y: 210, also: [{ win: 'tl', x: 352, y: 377 }] },

  /* 在列表里挑歌：单击一下，行亮起来，播放器顶上那块深色凹槽里的曲名跟着换。
     这就是千千静听最 2008 年的一个动作——不是"播放全部"，是一首一首点。 */
  { t: 3.20, act: 'click', on: 'tl-row-2' },
  { t: 3.20, act: 'tt', kind: 'sel', idx: 2 },

  /* 播放键在播放器窗上，所以镜头先切回播放器 */
  { t: 8.60, act: 'click', on: 'tt-play' },
  { t: 8.60, act: 'tt', kind: 'play', idx: 2 },

  /* 点完就把手拿开——真录屏里没人的鼠标会一直压在播放键上 */
  { t: 10.0, act: 'move', x: 690, y: 545, dur: 0.4 },

  /* 听了五秒，嫌前奏长，直接点进度条跳到 02:14（62%）。
     这是 2008 年最典型的一个小动作：跳过前奏去听副歌。
     点哪儿跳哪儿，所以落点 0.62 和 seek 的秒数必须对得上（217 × 0.62 ≈ 134）。 */
  { t: 14.0, act: 'click', on: 'tt-prog', fx: 0.62, fy: 0.5 },
  { t: 14.0, act: 'tt', kind: 'play', idx: 2, seek: 134 },
  { t: 15.6, act: 'move', x: 690, y: 545, dur: 0.4 }
];

var CAMERA = [
  /* 【不写镜头 = 全程全景】。
     哪一段要放大由剧本指定，写剧本时再往这里加关键帧；
     不要每开一个软件就推近一次——那是剪辑的事，不是引擎的默认行为。
     写法见 00-先读我.md 5.5：{ t: 12.4, s: 1.6, follow: 'chat' } */
];


window.defineEpisode('ep_music', {
  title: '特辑 · 千千静听（歌单验证）',
  dur: 36,
  user: '阿哲',
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'ie.png', ICON + 'qq.png'],
  tray: [ICON + 'st_online.png', ICON + 'ttplayer.png'],
  clock: '21:49',
  soundBase: '素材/声音/',
  garbleCharset: '◆█░■●▓▒',
  windows: {
    tt: ttSkin,
    tl: tlSkin
  },
  script: SCRIPT,
  camera: CAMERA,
  shots: [
    { t: 2.0,  name: 'a_open' },
    { t: 6.0,  name: 'b_list' },
    { t: 14.0, name: 'c_play' },
    { t: 30.0, name: 'd_late' }
  ]
});
})();
