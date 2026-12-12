/* ============================================================
 * ep_fs · 《0 字节》—— 虚拟文件系统验收片
 *
 * 只验一件事：**同一个文件被两个窗口同时看着，改一处，两处一起变。**
 *
 * 这不是剧情，是《99.8%》第 5 场的技术彩排：
 *   迅雷说这文件 700 MB，D 盘里那个文件夹说 0 字节 —— 这句话要成立，
 *   前提是它们读的是同一条记录，不是两块各写各的字符串。
 *
 * 演示路径：
 *   我的电脑 → 双击 D 盘 → 双击 电影 → 看到 700 MB 那个文件
 *   → 开属性框（也是 700 MB）→ 剧本把 size 改成 0
 *   → **属性框和它背后的文件列表同一帧变成 0 字节**
 *   → 关属性框，退到 D 盘，电影文件夹的汇总也变成 0 字节
 *
 * 三扇窗指着同一条记录，剧本没有通知过任何一扇。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';

/* 桌面只放三个：这一集没什么可点的，干净点像真机 */
var LIST = [
  ['mycomp',  'mycomputer.png',    '我的电脑'],
  ['recycle', 'recycle_empty.png', '回收站'],
  ['thunder', 'thunder5.png',      '迅蕾5']
];
var ICONS = LIST.map(function (it, i) {
  return { id: 'ic-' + it[0], img: ICON + it[1], label: it[2], x: 8, y: 8 + i * 66 };
});

/* ---------- 文件系统：全片唯一的一份数据 ----------
   parent 为 '' 的条目就是"我的电脑"里看到的顶层。 */
var FS = {
  'c':      { type: 'dir',  parent: '',      name: '本地磁盘 (C:)', icon: 'mycomputer.png',
              sizeText: '9.31 GB', kind: '本地磁盘' },
  'd':      { type: 'dir',  parent: '',      name: '本地磁盘 (D:)', icon: 'mycomputer.png',
              sizeText: '20.0 GB', kind: '本地磁盘' },
  'd-mv':   { type: 'dir',  parent: 'd',     name: '电影', icon: 'folder.png', sum: true },
  'd-bk':   { type: 'dir',  parent: 'd',     name: '备份', icon: 'folder.png', sum: true },
  'd-mv-v': { type: 'file', parent: 'd-mv',  name: '2007-08-15 毕业晚会.avi',
              size: 734003200, icon: 'file_avi.png', kind: 'AVI 视频' }
};

/* ---------- 三扇窗：全都从 FS 读，谁都不存自己的副本 ---------- */
var pcSkin = Win.app({
  id: 'pc', title: '我的电脑', icon: ICON + 'mycomputer.png',
  w: 452, h: 292,
  parts: [
    { type: 'toolbar', items: [{ label: '文件(F)' }, { label: '编辑(E)' }, { label: '查看(V)' },
                              { label: '收藏(A)' }, { label: '工具(T)' }, { label: '帮助(H)' }] },
    { type: 'filelist', id: 'files', from: '', cols: [
        { key: 'name', label: '名称' },
        { key: 'size', label: '大小', w: 84, align: 'right' },
        { key: 'kind', label: '类型', w: 104 }
      ] },
    /* 我的电脑里只有两块盘——回收站在桌面上，不在"我的电脑"里（自动补的
       recycle 记录带 noList，不参与列表） */
    { type: 'status', text: '2 个对象' }
  ]
});

var dvSkin = Win.app({
  id: 'dv', title: '本地磁盘 (D:)', icon: ICON + 'mycomputer.png',
  w: 472, h: 300,
  parts: [
    { type: 'toolbar', items: [{ label: '文件(F)' }, { label: '编辑(E)' }, { label: '查看(V)' },
                              { label: '收藏(A)' }, { label: '工具(T)' }, { label: '帮助(H)' }] },
    { type: 'filelist', id: 'files', from: 'd', cols: [
        { key: 'name', label: '名称' },
        { key: 'size', label: '大小', w: 84, align: 'right' },
        { key: 'kind', label: '类型', w: 104 }
      ],
      sel: [{ t: 0.1, row: 'd-bk' }] },
    { type: 'status', text: '2 个对象' }
  ]
});

var mvSkin = Win.app({
  id: 'mv', title: '电影', icon: ICON + 'folder.png',
  w: 492, h: 264,
  parts: [
    { type: 'toolbar', items: [{ label: '文件(F)' }, { label: '编辑(E)' }, { label: '查看(V)' },
                              { label: '收藏(A)' }, { label: '工具(T)' }, { label: '帮助(H)' }] },
    { type: 'filelist', id: 'files', from: 'd-mv', cols: [
        { key: 'name', label: '名称' },
        { key: 'size', label: '大小', w: 84, align: 'right' },
        { key: 'kind', label: '类型', w: 104 }
      ],
      sel: [{ t: 0.1, row: 'd-mv-v' }] },
    { type: 'status', text: '1 个对象' }
  ]
});

/* 属性框读的也是 fsRec，所以它和背后的列表永远说的是同一件事 */
var propSkin = Win.dialog({
  id: 'prop', kind: 'info', title: '2007-08-15 毕业晚会.avi 属性',
  icon: ICON + 'file_avi.png', w: 372, h: 212,
  html: '<div class="pz" id="pz-body"></div>',
  buttons: [{ label: '确定', id: 'ok', def: true }],
  frame: function (t) {
    var e = document.getElementById('pz-body');
    if (!e) return;
    var r = window.fsRec('d-mv-v', t);
    if (!r) { e.innerHTML = ''; return; }
    var sz = window.fsSize('d-mv-v', t);
    var bytes = sz ? String(sz).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '0';
    e.innerHTML =
      '<div class="pz-fn"><img class="pz-ic" width="32" height="32" ' +
        'style="width:32px;height:32px;flex:0 0 32px" src="' + ICON + 'file_avi.png">' +
        '<span>' + r.name + '</span></div>' +
      '<div class="pz-row"><span class="pz-k">类型：</span><span class="pz-v">' + (r.kind || '') + '</span></div>' +
      '<div class="pz-row"><span class="pz-k">位置：</span><span class="pz-v">D:\\电影</span></div>' +
      /* 0 字节的文件，真机属性框也只写一遍"0 字节"，不会写成 "0 字节 (0 字节)" */
      '<div class="pz-row"><span class="pz-k">大小：</span><span class="pz-v pz-sz">' +
        (sz ? window.fsText('d-mv-v', t) + ' (' + bytes + ' 字节)' : '0 字节') + '</span></div>' +
      '<div class="pz-row"><span class="pz-k">占用：</span><span class="pz-v pz-sz">' +
        window.fmtSize(sz ? Math.ceil(sz / 4096) * 4096 : 0) + '</span></div>';
  }
});

var SCRIPT = [
  { t: 0, act: 'black', dur: 0.6 },
  { t: 0.6, act: 'desktop', taskbarTime: '23:47', dur: 1.4 },
  { act: 'icons', dur: 0.01 },

  /* 我的电脑：两个盘。第一扇窗给个位置（相当于他上次把它放在这儿了），
     之后每一扇都用 cascade:'父窗' 层叠——子窗压在父窗上，只错开 22px。
     这是"用电脑"和"摆展板"的分界线：四宫格并排是给观众看数据的，
     不是人操作出来的。 */
  { act: 'dbl', on: 'ic-mycomp' },
  { act: 'wait', dur: 1.4 },
  { act: 'open', win: 'pc', x: 150, y: 100, dur: 1.2 },
  { act: 'wait', dur: 1.6 },

  /* 进 D 盘（子窗层叠在「我的电脑」上） */
  { act: 'dbl', on: 'pc-d' },
  { act: 'wait', dur: 1.2 },
  { act: 'open', win: 'dv', cascade: 'pc', dur: 1.2 },
  { act: 'wait', dur: 2.4 },

  /* 进 电影（再叠一层） */
  { act: 'dbl', on: 'dv-d-mv' },
  { act: 'wait', dur: 1.2 },
  { act: 'open', win: 'mv', cascade: 'dv', dur: 1.2 },
  { act: 'wait', dur: 2.6 },

  /* 属性框：对话框浮在属主窗口正中，不是自己找块空地 */
  { act: 'open', win: 'prop', centerOn: 'mv', dur: 1.0 },
  { act: 'wait', dur: 4.0 },

  /* ---- 关键一步：数据改成 0 ---- */
  { act: 'fs', id: 'd-mv-v', set: { size: 0, sizeText: '0 字节' } },
  { act: 'wait', dur: 4.2 },

  /* 关属性框，看背后的列表——它自己变了，剧本没通知过它 */
  { act: 'close', win: 'prop', dur: 0.5 },
  { act: 'wait', dur: 2.2 },

  /* 退到 D 盘：电影文件夹的汇总也跟着归零 */
  { act: 'close', win: 'mv', dur: 0.5 },
  { act: 'wait', dur: 2.6 },

  { act: 'black', dur: 1.2 }
];

window.defineEpisode('ep_fs', {
  title: '0 字节 · 文件系统验收 · 34 秒',
  dur: 34,
  user: 'alan',
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'folder.png'],
  tray: [ICON + '360safe.png'],
  clock: '23:47',
  soundBase: '素材/声音/',
  windows: { pc: pcSkin, dv: dvSkin, mv: mvSkin, prop: propSkin },
  fs: FS,
  script: SCRIPT,
  shots: [
    { t: 5.8,  name: 'a_pc' },
    { t: 9.9,  name: 'b_droot' },
    { t: 15.6, name: 'c_movie' },
    { t: 19.8, name: 'd_props_700' },
    { t: 25.0, name: 'e_props_0' },
    { t: 31.0, name: 'f_fold_0' }
  ]
});

})();
