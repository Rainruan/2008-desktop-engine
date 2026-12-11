/* ============================================================
 * 窗口工厂 · 实验室
 *
 * 不是剧情，是"零件展示台"：把 Win.app / Win.dialog 的每种插槽都摆一遍，
 * 顺便验证两个皮肤（xp / flat）和弹窗盖在最上层的行为。
 *
 * 用法：浏览器打开 lab.html（不是 index.html）。
 * 看这一个文件就知道以后加窗口要写什么——加新窗口只改这里，不碰引擎。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';

/* ---------- 1. 我的电脑（XP 皮肤 + 文件列表 + 状态栏） ---------- */
var pc = Win.app({
  id: 'pc', title: '我的电脑', icon: ICON + 'mycomputer.png',
  w: 470, h: 316, skin: 'xp',
  parts: [
    { type: 'toolbar', items: [{ label: '文件(F)' }, { label: '编辑(E)' }, { label: '查看(V)' },
                               { label: '收藏(A)' }, { label: '工具(T)' }, { label: '帮助(H)' }] },
    { type: 'filelist', id: 'files',
      cols: [{ key: 'name', label: '名称' }, { key: 'size', label: '大小', w: 84, align: 'right' },
             { key: 'date', label: '类型', w: 104, align: 'left' }],
      rows: [
        { icon: ICON + 'folder.png',     name: '共享文档',        size: '',          date: '文件夹', at: 1.2 },
        { icon: ICON + 'mydoc.png',      name: '阿哲 的文档',     size: '',          date: '文件夹', at: 1.35 },
        { icon: ICON + 'mycomputer.png', name: '本地磁盘 (C:)',   size: '9.31 GB',   date: '本地磁盘', at: 1.5 },
        { icon: ICON + 'mycomputer.png', name: '本地磁盘 (D:)',   size: '20.0 GB',   date: '本地磁盘', at: 1.65 },
        { icon: ICON + 'file_avi.png',   name: 'MOV_0891.AVI',    size: '11.4 MB',   date: 'AVI 视频', at: 3.4 }
      ],
      /* 选中只有一条：2.6s 选中 C 盘，4.2s 改成选中那个视频文件 */
      sel: [{ t: 2.6, row: 2 }, { t: 4.2, row: 4 }] },
    { type: 'status', id: 'st', text: '5 个对象' }
  ]
});

/* ---------- 2. 2026 年的对话程序（扁平皮肤 + 侧栏 + 对话 + 状态栏） ----------
 * 这一块是给怪谈线准备的"不属于 2008 年的东西"：
 * 皮肤换成 flat，字号、留白、圆角全部按现代客户端来，和 XP 摆在一起年代差就出来了。 */
var ai = Win.app({
  id: 'ai', title: '对话助手 · 本地模型', icon: ICON + 'textfile.png',
  w: 480, h: 342, skin: 'flat',
  parts: [
    {
      type: 'split', sideW: 122,
      side: [
        { type: 'sidebar', w: 122, title: '会话', items: [
          { text: '照片测量', on: true }, { text: '旧照片比对' }, { text: '文件恢复' }
        ] },
        { type: 'spacer' }
      ],
      main: [
        { type: 'msglist', id: 'log', items: [
          { t: 1.9, who: 'user', name: '我', text: '把这张照片放大，量一下课桌到地面的高度。' },
          { t: 3.0, who: 'bot', name: '助手', meta: '已思考 4 秒', cps: 26,
            text: '按 320×240 的像素密度推算：课桌前缘离地 0.76 米，画面中那个亮点离地 0.90 米。两者差 0.14 米。' },
          { t: 4.6, who: 'user', name: '我', text: '持机的是左手还是右手？' },
          { t: 5.2, who: 'bot', name: '助手', meta: '已思考 2 秒', cps: 30,
            text: '左手。手腕外翻的角度、袖口折痕的方向都对不上右手。' }
        ] }
      ]
    },
    { type: 'status', id: 'st', text: '离线 · 未连接任何网络' }
  ]
});

/* ---------- 3. 通用弹窗（模态，压在一切上面） ---------- */
var dlg = Win.dialog({
  id: 'dlg', kind: 'warn', title: '安全警告',
  text: '允许「系统备份」读取你的整块硬盘吗？\n\n读取期间请不要关闭计算机，也不要断开电源。',
  w: 392, h: 176,
  buttons: [{ label: '是(Y)', id: 'yes', def: true }, { label: '否(N)', id: 'no' }]
});

/* ---------- 4. 进度弹窗（同一个弹窗原语 + 进度条插槽） ---------- */
var scan = Win.dialog({
  id: 'scan', title: '系统备份', w: 392, h: 168,
  html:
    '<div class="dlg-tx" style="flex:1">' +
      '<div style="height:12px"></div>' +
      '<div id="scan-box"></div>' +
    '</div>',
  buttons: [{ label: '取消', id: 'cancel' }],
  frame: null
});
/* 弹窗里塞进度条：把插槽 HTML 直接拼进 body，再自己刷一帧 */
(function () {
  var pr = Win.parts.progress('scan', {
    id: 'prog', t0: 9.4, t1: 13.2, from: 0, to: 74.5, max: 74.5, dec: 1,
    label: '正在读取文件…', fmt: '{v} GB / 74.5 GB'
  });
  scan.html = scan.html.replace('<div id="scan-box"></div>', pr.html);
  scan.frame = pr.frame;
})();

/* ---------- 5. 命令行窗口（term 皮肤 + 控制台插槽） ---------- */
var term = Win.app({
  id: 'term', title: 'C:\\WINDOWS\\system32\\cmd.exe', icon: ICON + 'mycomputer.png',
  w: 430, h: 214, skin: 'term',
  parts: [
    { type: 'console', id: 'con', prompt: 'C:\\>',
      lines: [
        { t: 14.6, ps: 'C:\\Documents and Settings\\阿哲>', text: 'dir /a' },
        { t: 15.0, text: ' 驱动器 C 中的卷没有标签。' },
        { t: 15.2, text: ' 卷的序列号是 8C1F-04A2' },
        { t: 15.4, text: ' 2008-06-03  21:47     1,204,113  MOV_0891.AVI' },
        { t: 15.6, text: ' 2008-06-03  21:48            0  readme.txt' },
        { t: 15.8, text: '              2 个文件     1,204,113 字节' },
        { t: 16.2, text: ' 可用字节数            3,114,221,568' }
      ] }
  ]
});

/* ---------- 时间轴 ---------- */
var SCRIPT = [
  { t: 0.4,  act: 'open',  win: 'pc', x: 56, y: 62 },
  { t: 1.8,  act: 'open',  win: 'ai', x: 470, y: 96 },
  { t: 6.0,  act: 'open',  win: 'dlg' },                 /* 不写坐标 = 居中 */
  { t: 8.4,  act: 'click', on: 'dlg-yes' },              /* 按钮带 data-close，点完自动关 */
  { t: 9.0,  act: 'open',  win: 'scan' },
  { t: 13.5, act: 'click', on: 'scan-cancel' },
  { t: 14.2, act: 'open',  win: 'term', x: 300, y: 470 },
  { t: 17.2, act: 'focus', win: 'pc' }
];

var CAMERA = [
  { t: 0,    s: 1,    cx: 512, cy: 384 },
  { t: 2.6,  s: 1.3,  between: ['pc', 'ai'] },
  { t: 3.2,  s: 1.55, follow: 'ai' },
  { t: 5.8,  s: 1.55, follow: 'ai' },
  { t: 6.2,  s: 1.7,  cx: 512, cy: 372 },
  { t: 8.8,  s: 1.7,  cx: 512, cy: 372 },
  { t: 9.4,  s: 1.6,  cx: 512, cy: 372 },
  { t: 13.4, s: 1.6,  cx: 512, cy: 372 },
  { t: 14.0, s: 1.2,  cx: 512, cy: 420 },
  { t: 18.0, s: 1.0,  cx: 512, cy: 384 }
];

var ICONS = [
  { id: 'ic-mydoc',  img: ICON + 'mydoc.png',      label: '我的文档', x: 8,  y: 8  },
  { id: 'ic-mycomp', img: ICON + 'mycomputer.png', label: '我的电脑', x: 8,  y: 78 },
  { id: 'ic-ie',     img: ICON + 'ie.png',         label: 'Internet Exploror', x: 8, y: 148 },
  { id: 'ic-folder', img: ICON + 'folder.png',     label: '新建文件夹', x: 8, y: 218 }
];

window.EP_LAB = {
  title: '窗口工厂 · 零件展示',
  dur: 18,
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'ie.png'],
  tray: [ICON + 'st_online.png'],
  clock: '21:38',
  soundBase: '素材/声音/',
  garbleCharset: '◆█░■●▓▒',
  windows: { pc: pc, ai: ai, dlg: dlg, scan: scan, term: term },
  script: SCRIPT,
  camera: CAMERA
};
})();
