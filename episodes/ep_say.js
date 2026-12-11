/* ============================================================
 * 口述剧本试跑：把用户说的那段话直接翻成动作
 *
 *   「开机之后等两三秒，右键刷新两下，然后去打开网络连接」
 *
 * 这条片子的重点不是画面，是【写法】：
 *   · 后面的动作全都不写 t —— 引擎接着上一条往后排（游标），
 *     所以"等 3 秒"和"等 4 秒"只是改一个 dur，不用重算整条时间线；
 *   · 每条动作都能单独给 speed（slow / normal / fast / snap 或数字倍率），
 *     也能给 dwell（到了以后停多久才按）——同一条流程，慢手熟手都能演。
 *
 * 时间线（引擎算出来的，剧本里没写）：
 *   0.0   开机（旗 → 欢迎使用），6.8 进桌面
 *   6.8   等 2.5 秒
 *   9.3   右键桌面 → 菜单弹出 → 点「刷新」
 *  10.1   等 1.4 秒
 *  11.5   再右键 → 再刷新
 *  12.3   等 1.2 秒 → 慢慢挪到中间（slow）
 *  14.7   快点双击「宽带连接」（fast）→ 连接窗
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';

var ICONS = DESK.kit('student_boy', { files: ['mp3', 'folder'] });

var SCRIPT = [
  /* 开机。只有这一条写死 t：它是整条片的起点。
     三个旋钮：logo=旗子转多久、blank=旗子到欢迎屏之间黑多久、dur=整段多久。
     后面全是不写 t 的动作，所以这里一改，整条片自动往后挪，不用重算。 */
  { t: 0, act: 'boot', dur: 9.6, from: 0.6, logo: 4.6, blank: 5.3 },

  /* ↓↓↓ 从这里开始全都不写 t，引擎接着上一条往后排 ↓↓↓ */

  /* 开机之后等两三秒 */
  { act: 'wait', dur: 2.5 },

  /* 右键桌面空白处 → 点「刷新」 */
  { act: 'rclick', x: 620, y: 300 },
  { act: 'ctx', item: 'refresh' },

  { act: 'wait', dur: 1.4 },

  /* 再来一次：刷新两下 */
  { act: 'rclick', x: 600, y: 320 },
  { act: 'ctx', item: 'refresh' },

  { act: 'wait', dur: 1.2 },

  /* 手慢慢挪过去（这人在找图标），停一下，再快点双击 */
  { act: 'move', x: 400, y: 500, speed: 'slow' },
  { act: 'wait', dur: 0.8 },
  { act: 'dbl', on: 'ic-dialup', speed: 'fast' },
  { act: 'wait', dur: 0.15 },
  { act: 'open', win: 'dial', x: 336, y: 236 },
  { act: 'wait', dur: 1.4 }
];

var CAMERA = [
  /* 不写镜头 = 全程全景。哪段要放大，剧本说了算。 */
];

window.defineEpisode('ep_say', {
  title: '口述剧本试跑 · 开机 → 等 → 右键刷新两下 → 打开网络连接',
  dur: 22,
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
    nc: Apps.netconn({})
  },
  script: SCRIPT,
  camera: CAMERA,
  shots: [
    { t: 5.2,  name: 'a_welcome' },
    { t: 9.45, name: 'b_ctxmenu' },
    { t: 9.78, name: 'c_refresh' },
    { t: 15.9, name: 'd_dial' }
  ]
});
})();
