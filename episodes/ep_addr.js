/* ============================================================
 * ep_addr · 《D:\备份》24 秒 —— 资源管理器导航验收
 *
 * 验三件这一集以前做不到的事：
 *   1. **一扇窗走三层**：我的电脑 → D:\ → D:\备份，窗不换，地址栏跟着变。
 *      （ep_fs 是每进一层新开一扇窗——那是"看数据"，不是"用电脑"。）
 *   2. **地址栏**（后退 / 前进 / 地址(D) / 转到），路径是 t 的纯函数。
 *   3. **文件属性框**（Win.prop）：字段名 72px 死对齐，`大小：0 字节` 那一行
 *      要像刀切的一样齐——这是全片最需要"对齐"的地方。
 *
 * 剧情：他去 D:\备份 找那个视频。文件夹在，是空的。
 * 全片他一句话不说，只点三下鼠标、开一次属性框、点一次后退。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';

var LIST = [
  ['mycomp',  'mycomputer.png', '我的电脑'],
  ['mydoc',   'mydoc.png',      '我的文档'],
  ['recycle', 'recycle_empty.png', '回收站']
];
var ICONS = LIST.map(function (it, i) {
  return { id: 'ic-' + it[0], img: ICON + it[1], label: it[2], x: 8, y: 8 + i * 66 };
});

/* 顶层是两块盘；D 盘里四个文件夹，"备份"是空的。
   注意 c / d 的 parent 是 ''，所以 from:'' 就是"我的电脑"。 */
var FS = {
  'c':      { type: 'dir', parent: '',     name: '本地磁盘 (C:)', icon: 'mycomputer.png',
              sizeText: '9.31 GB', kind: '本地磁盘' },
  'd':      { type: 'dir', parent: '',     name: '本地磁盘 (D:)', icon: 'mycomputer.png',
              sizeText: '20.0 GB', kind: '本地磁盘' },
  'd-bk':   { type: 'dir', parent: 'd',    name: '备份', icon: 'folder.png', sum: true },
  'd-mv':   { type: 'dir', parent: 'd',    name: '电影', icon: 'folder.png', sum: true },
  'd-mu':   { type: 'dir', parent: 'd',    name: '音乐', icon: 'folder.png', sum: true },
  'd-new':  { type: 'dir', parent: 'd',    name: '新建文件夹', icon: 'folder.png', sum: true },
  'd-mu-1': { type: 'file', parent: 'd-mu', name: '雾散之前.mp3', size: 4404019,
              icon: 'file_mp3.png', kind: 'MP3 音频' }
};

/* 四个时刻：进了 D 盘、进了备份、退回 D 盘。地址栏和列表必须用同一串时刻，
   否则"地址写着 D:\备份 但列表还是 D 盘"——一帧就能被看出来。 */
var T_D    = 4.6;
var T_BK   = 7.0;
var T_BACK = 15.5;

var exSkin = Win.app({
  id: 'ex', title: '我的电脑', icon: ICON + 'mycomputer.png',
  w: 520, h: 320,
  /* 标题栏和地址栏用同一串时刻：真机进文件夹时，标题和地址是一起变的。
     只改地址不改标题，看起来就像"截图贴上去的"。 */
  titleTexts: [
    { t: 0,      title: '我的电脑' },
    { t: T_D,    title: '本地磁盘 (D:)' },
    { t: T_BK,   title: '备份' },
    { t: T_BACK, title: '本地磁盘 (D:)' }
  ],
  parts: [
    { type: 'toolbar', items: [{ label: '文件(F)' }, { label: '编辑(E)' }, { label: '查看(V)' },
                               { label: '收藏(A)' }, { label: '工具(T)' }, { label: '帮助(H)' }] },
    { type: 'address', id: 'addr', path: '我的电脑', paths: [
        { t: 0,     text: '我的电脑' },
        { t: T_D,   text: 'D:\\' },
        { t: T_BK,  text: 'D:\\备份' },
        { t: T_BACK, text: 'D:\\' }
      ] },
    { type: 'filelist', id: 'files', from: '', dirs: [
        { t: 0,     dir: '' },
        { t: T_D,   dir: 'd' },
        { t: T_BK,  dir: 'd-bk' },
        { t: T_BACK, dir: 'd' }
      ], cols: [
        { key: 'name', label: '名称' },
        { key: 'size', label: '大小', w: 84, align: 'right' },
        { key: 'kind', label: '类型', w: 104 }
      ] },
    { type: 'status', text: '2 个对象', texts: [
        { t: 0,      text: '2 个对象' },
        { t: T_D,    text: '4 个对象' },
        { t: T_BK,   text: '0 个对象' },
        { t: T_BACK, text: '4 个对象' }
      ] }
  ]
});

/* 属性框：字段名固定宽度，值左对齐。
   这里是"空文件夹"，所以大小/占用都是 0 字节、包含 0 个文件。
   为什么不用 Dialog 自己拼 html：因为这一行一旦字距不齐，
   观众读到的就不是"文件夹是空的"。 */
var propSkin = Win.prop({
  id: 'prop', title: '备份 属性', icon: ICON + 'folder.png',
  name: '备份', w: 352, h: 272,
  rows: [
    ['类型：',   '文件夹'],
    ['位置：',   'D:\\'],
    ['大小：',   '0 字节'],
    ['占用空间：', '0 字节'],
    ['包含：',   '0 个文件, 0 个文件夹']
  ],
  buttons: [{ label: '确定', id: 'ok', def: true }]
});

var SCRIPT = [
  /* 机箱风扇从头响到尾，穿黑场。这一集更安静，所以底噪要更低 */
  { t: 0, act: 'amb', file: '风扇-循环.wav', gain: 0.16, loopTo: 19, hold: 0 },

  { t: 0,   act: 'black', dur: 0.6 },
  { t: 0.6, act: 'desktop', taskbarTime: '02:31', dur: 1.4 },
  { act: 'icons', dur: 0.01 },

  /* ---------- 一、我的电脑：两块盘 ---------- */
  { t: 2.2, act: 'dbl', on: 'ic-mycomp' },
  { t: 2.6, act: 'open', win: 'ex', x: 132, y: 92, dur: 1.0 },
  { act: 'wait', dur: 0.6 },

  /* ---------- 二、双击 D 盘：同一扇窗，地址栏跟着变 ---------- */
  { t: 4.2, act: 'dbl', on: 'ex-d' },
  { act: 'wait', dur: 1.8 },

  /* ---------- 三、双击备份：空的，状态栏 0 个对象 ---------- */
  { t: 6.4, act: 'dbl', on: 'ex-d-bk' },
  { act: 'wait', dur: 3.0 },          /* 留白：看那个空列表 */

  /* ---------- 四、属性框：0 字节 ---------- */
  { t: 9.8, act: 'open', win: 'prop', centerOn: 'ex', dur: 0.9 },
  { act: 'wait', dur: 3.0 },

  { t: 13.7, act: 'close', win: 'prop', dur: 0.5 },
  { act: 'wait', dur: 0.8 },

  /* ---------- 五、后退：回 D:\ ---------- */
  { t: 15.0, act: 'click', on: 'ex-back' },
  { act: 'wait', dur: 2.0 },

  { t: 17.4, act: 'close', win: 'ex', dur: 0.6 },
  { act: 'wait', dur: 0.6 },
  { t: 18.6, act: 'black', dur: 0.4 }
];

window.defineEpisode('ep_addr', {
  title: 'D:\\备份 · 导航与属性框验收 · 19 秒',
  dur: 19,
  user: 'alan',
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'mydoc.png'],
  tray: [ICON + '360safe.png', { id: 'tr-nod', src: ICON + 'network.png', tip: '本地连接' }],
  clock: '02:31',
  soundBase: '素材/声音/',
  windows: { ex: exSkin, prop: propSkin },
  fs: FS,
  script: SCRIPT,
  shots: [
    { t: 3.6,  name: 'a_mycomp' },
    { t: 5.6,  name: 'b_droot' },
    { t: 8.6,  name: 'c_empty' },
    { t: 11.4, name: 'd_props' },
    { t: 16.4, name: 'e_back' }
  ]
});

})();
