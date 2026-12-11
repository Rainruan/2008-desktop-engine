/* ============================================================
 * ep13 · 13 秒密度验证（开机 → 欢迎 → 桌面 → 右键菜单 → 360 气泡）
 *
 * 这一集只验证一件事：13 秒里塞进原片开头那 6 条，引擎撑不撑得住。
 * 它的价值不在内容，在【写法】——照这个模板，后面每一集都是照抄结构。
 *
 * —— 和原剧本的对应关系（原稿用的是另一套写法，这里逐条翻过来）：
 *   window.EP13 = {...}        → window.defineEpisode('ep13', {...})   引擎按 URL ?ep= 取集
 *   size:[1440,1080] / fps:30  → 引擎固定：桌面逻辑栅格 1024×768，成片放大到 1440×1080，30fps
 *   boot + welcome + desktop   → 引擎一条 boot 就包了（旗 → 黑 → 欢迎 → 硬切桌面）
 *   act:'icons'                → 引擎没有这个动作，图标是 defineEpisode 的 icons 清单（静态）
 *   act:'ctx', items:[...]     → rclick 上写 items（引擎刚加的能力），菜单内容剧本自己定
 *   act:'bubble360'            → act:'balloon'（托盘气泡），icon 传 360 的图
 *   SHOTS / id                 → shots / name
 *
 * 时间线（引擎算出来的，剧本里只写死第一条）：
 *   0.0   开机：四色旗 0–3.6，黑一下 3.6–4.2，欢迎使用 4.2–5.6
 *   5.6   硬切进桌面：18 个图标，什么软件都没开
 *   6.8   右键桌面空白处 → 弹出 7 项菜单（"粘贴"两项是灰的）
 *   8.2   菜单收起
 *   9.0   右下角 361 气泡："您的电脑已经 23 天没有体检了"
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';

/* 桌面图标：按原稿顺序。
   原稿列了 22 个，其中 QQ飞车 / PPS网络电视 / 卡拉兹攻略 / 魔兽插件 引擎里没有图标素材，
   又不是剧本点名要用的，删掉了——桌面 18 个一样是"一堆东西"。
   坐标不用手算——三列、每列 8 行，从左上往右下排。 */
var LIST = [
  ['mydoc',    'mydoc.png',        '我的文档'],
  ['wow',      'wow.svg',          '魔狩世界'],
  ['folder2',  'folder.png',       '新建文件夹(2)'],
  ['mycomp',   'mycomputer.png',   '我的电脑'],
  ['net',      'network.png',      '网上邻居'],
  ['dsc1',     'image.png',        'DSC01273'],
  ['recycle',  'recycle_empty.png','回收站'],
  ['safe360',  '360safe_main.png', '361安全卫士'],
  ['dsc2',     'image.png',        'DSC01274'],
  ['ie',       'ie.png',           'Internet Exploror'],
  ['folder',   'folder.png',       '新建文件夹'],
  ['dialup',   'broadband.png',    '宽带连接'],
  ['qq',       'qq.png',           'OO2008'],
  ['music',    'ttplayer.png',     '千千静聆'],
  ['txt',      'textfile.png',     '新建文本文档'],
  ['thunder',  'thunder5.png',     '迅蕾5'],
  ['storm',    'storm.png',        '暴凤影音'],
  ['photo',    'image.png',        '照片']
];

var ICONS = LIST.map(function (it, i) {
  return {
    id: 'ic-' + it[0], img: ICON + it[1], label: it[2],
    x: 8 + Math.floor(i / 8) * 86,
    y: 8 + (i % 8) * 70
  };
});

var SCRIPT = [
  /* 开机。只有这一条写死 t。dur 5.6 = 旗 3.6 + 黑 0.6 + 欢迎 1.0 */
  { t: 0, act: 'boot', dur: 5.6 },

  /* ↓↓↓ 从这里开始全都不写 t，引擎接着上一条往后排 ↓↓↓ */

  /* 桌面出来，看一眼（人不会一进桌面就动手） */
  { act: 'wait', dur: 1.2 },

  /* 右键桌面空白处。菜单内容剧本说了算：
     刚开机剪贴板是空的，"粘贴"两项就是灰的——这比全亮更像真的。 */
  { act: 'rclick', x: 700, y: 500, items: [
      { label: '排列图标(I)',       k: 'arrange', sub: true },
      { label: '刷新(R)',           k: 'refresh' },
      'sep',
      { label: '粘贴(P)',           k: 'paste',     off: true },
      { label: '粘贴快捷方式(S)',   k: 'pastelink', off: true },
      { label: '撤销删除(U)',       k: 'undo' },
      'sep',
      { label: '新建(W)',           k: 'new', sub: true },
      { label: '属性(R)',           k: 'props' }
    ] },

  /* 菜单亮着，停一秒多 */
  { act: 'wait', dur: 1.4 },

  /* 点在别处，菜单收起（只想让菜单消失、不触发任何一项时用它） */
  { act: 'ctx', on: false },

  { act: 'wait', dur: 0.4 },

  /* 361 那个"该体检了"的黄气泡 */
  { act: 'balloon', title: '361安全卫士',
    text: '您的电脑已经 23 天没有体检了，建议您立即体检！',
    icon: ICON + '360safe_main.png', dur: 3.6 }
];

var CAMERA = [
  /* 不写镜头 = 全程全景。哪段要放大，剧本说了算。 */
];

window.defineEpisode('ep13', {
  title: '13 秒密度验证 · 开机 → 欢迎 → 桌面 → 右键菜单 → 361 气泡',
  dur: 13,
  user: '阿哲',
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'ie.png', ICON + 'qq.png'],
  tray: [ICON + '360safe.png'],
  clock: '21:47',
  soundBase: '素材/声音/',
  garbleCharset: '◆█░■●▓▒',
  windows: {},
  script: SCRIPT,
  camera: CAMERA,
  shots: [
    { t: 0.5,  name: 'a_logo' },
    { t: 3.0,  name: 'b_logo' },
    { t: 5.0,  name: 'c_welcome' },
    { t: 6.2,  name: 'd_desktop' },
    { t: 7.6,  name: 'e_ctxmenu' },
    { t: 11.0, name: 'f_balloon' }
  ]
});
})();
