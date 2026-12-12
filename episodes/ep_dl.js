/* ============================================================
 * ep_dl · 《99.8%》过程层验证片段 · 30 秒
 *
 * 这一集不是剧情，是一次实验。只问一个问题：
 *   「进度停在 99.9 上，整整 12 秒不动——观众看得下去吗？」
 *
 * 因为如果这 30 秒立不住，后面那一堆皮肤（迅雷 5 / 暴风影音 /
 * 资源管理器 / 文件属性）全都不必做：它们只是把同一件
 * 立不住的事做得更精致。
 *
 * 它验证的是引擎新加的「过程轨道」：
 *   一条 proc 事件扔出去就不管了，不占游标；
 *   剧本接着写 wait / move / sfx，两边并行；
 *   任意 t 都能从事件表重算，所以可跳帧、可只渲中间 8 秒。
 *
 * 时间轴（动作表由游标累加，改任何一段 dur 后面自动顺延）：
 *   00.0 黑场 1 秒
 *   01.0 桌面（02:14）
 *   02.0 双击讯雷图标 → 03.0 启动等待 → 04.2 窗口出来
 *   04.5 右键第一行 → 05.9 点"开始下载"
 *   05.9 轨道启动：
 *          0.0–2.5   速度 0 → 11.8 KB/s
 *          2.5–4.5   正常下载（进度从 99.86 走到 99.90）
 *          4.5–16.5  卡死 12 秒（数字不动、速度归 0，但界面是活的）
 *         16.5–17.3  跳到 100%，状态变"已完成"
 *   23.2 一声"叮"
 *   23.2 盯着看 2.8 秒
 *   26.0 黑场 3.2 秒（风扇和硬盘还在响）
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';

/* 8 个图标，一列排下来——这一集只有一个人、一台机器，桌面本来就该干净 */
var LIST = [
  ['mycomp',  'mycomputer.png',    '我的电脑'],
  ['mydoc',   'mydoc.png',         '我的文档'],
  ['net',     'network.png',       '网上邻居'],
  ['recycle', 'recycle_empty.png', '回收站'],
  ['dialup',  'broadband.png',     '宽带连接'],
  ['thunder', 'thunder5.png',      '迅蕾5'],
  ['qq',      'qq.png',            'OO2008'],
  ['music',   'ttplayer.png',      '千千静聆']
];

var ICONS = LIST.map(function (it, i) {
  return { id: 'ic-' + it[0], img: ICON + it[1], label: it[2], x: 8, y: 8 + i * 66 };
});

var TASK_MENU = [
  { label: '开始下载(S)', k: 'start' },
  { label: '暂停(P)',     k: 'pause', off: true },
  'sep',
  { label: '打开(O)',     k: 'open',  off: true },
  { label: '删除(D)',     k: 'del',   off: true },
  'sep',
  { label: '属性(R)',     k: 'props' }
];

var SCRIPT = [
  { t: 0, act: 'black', dur: 1 },
  { t: 1, act: 'desktop', taskbarTime: '02:14', dur: 1 },

  /* 双击图标 → 一秒二的启动等待 → 窗口才出来。
     这一段不能省：省掉就是"凭空出现"，一眼假。 */
  { act: 'dbl', on: 'ic-thunder', dur: 1 },
  { act: 'wait', dur: 1.2 },
  { act: 'open', win: 'mt', dur: 0.3 },

  /* 右键第一行 → 选"开始下载"。菜单弹出的那 1.4 秒里，
     观众有时间把 99.8% 这个数字读进去。 */
  { act: 'ctxMenu', on: 'mt-r-dl1', pick: 'start', dur: 1.4, items: TASK_MENU },

  /* ---------- 轨道启动（关键） ----------
     只占 0.01 秒。接下来 17.3 秒是它自己的时间，游标已经走过去写别的了。 */
  { act: 'proc', id: 'dl1', endSt: '已完成', segs: [
      { dur: 2.5,  p: [0.998, 0.9986],  sp: [0, 11.8],    st: '下载中' },
      { dur: 2.0,  p: [0.9986, 0.9990], sp: [11.8, 11.8], st: '下载中' },
      /* 卡死要分两段写，不能写成 sp:[11.8, 0] 拉 12 秒——
         那是"慢慢减速"，而真机器是【速度瞬间掉下去，然后彻底不动】。
         观众看得出区别：减速是"还在下，只是慢"，掉零才是"没了"。 */
      { dur: 0.4,  p: [0.9990, 0.9990], sp: [11.8, 0],    st: '下载中' },
      { dur: 11.6, p: [0.9990, 0.9990], sp: [0, 0],       st: '下载中' },
      { dur: 0.8,  p: [0.9990, 1.0000], sp: [0, 0],       st: '下载中' }
  ] },

  /* 环境底层声：从这一刻铺到黑场结束。同样不占游标。
     它是这一集唯一"从头响到尾"的东西——包括观众什么都看不见的那三秒。 */
  { act: 'amb', file: '风扇-循环.wav', gain: 0.3, loopTo: 29.3 },
  { act: 'sfx', file: '硬盘-咔.wav', gain: 0.18 },

  /* ---------- 等待 ----------
     这一段里只有三件事：硬盘偶尔一声、鼠标挪一下、数字不动。 */
  { act: 'wait', dur: 4.4 },
  { act: 'sfx', file: '硬盘-咔.wav', gain: 0.26 },
  { act: 'wait', dur: 5.0 },
  { act: 'sfx', file: '硬盘-咔.wav', gain: 0.3 },
  { act: 'move', x: 520, y: 520, speed: 'slow', dur: 1.2 },
  { act: 'wait', dur: 3.6 },
  { act: 'sfx', file: '硬盘-咔.wav', gain: 0.22 },
  { act: 'wait', dur: 3.05 },

  /* 到 100 的那一声。注意它不属于任何界面动作——所以走 sfx，不硬塞假动作。 */
  { act: 'sfx', file: 'Windows XP Notify.wav', gain: 0.5 },

  /* 他没有立刻点开。盯了 2.8 秒。 */
  { act: 'wait', dur: 2.8 },

  /* 黑场。画面没了，但风扇和硬盘还在响——这是这一集最重要的一句话。 */
  { act: 'black', dur: 3.2 }
];

window.defineEpisode('ep_dl', {
  title: '99.8% · 过程层验证 · 30 秒',
  dur: 30,
  user: 'alan',
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'ie.png', ICON + 'qq.png'],
  tray: [ICON + '360safe.png'],
  clock: '02:14',
  soundBase: '素材/声音/',

  windows: {
    mt: Apps.meter({
      title: '任务',
      eta: '3 天 4 小时',
      rows: [
        { id: 'dl1', name: '2007-08-15 毕业晚会.avi', size: '700.4MB', on: true },
        { id: 's2',  name: '雾散之前.mp3',               size: '4.2MB',  p: 1, st: '已完成' },
        { id: 's3',  name: '毕业论文终稿.doc',       size: '1.1MB',  p: 1, st: '已完成' },
        { id: 's4',  name: '暴风影音2008.exe',       size: '28.6MB', p: 1, st: '已完成' },
        { id: 's5',  name: '新建文件夹.rar',         size: '12.4KB', p: 1, st: '已完成' }
      ]
    })
  },

  script: SCRIPT,
  camera: [],
  shots: [
    { t: 2.5,  name: 'a_desk' },
    { t: 5.2,  name: 'b_menu' },
    { t: 8.0,  name: 'c_speed' },
    { t: 18.0, name: 'd_stuck' },
    { t: 23.4, name: 'e_done' },
    { t: 28.0, name: 'f_black' }
  ]
});
})();
