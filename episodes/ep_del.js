/* ============================================================
 * ep_del · 《清空》12 秒 —— 回收站验收
 *
 * 验一件很小、但整套 fs 都在等的事：
 *   **删掉的东西没有消失，它只是搬到了另一个地方。**
 * 再验第二件：清空回收站时，系统会问一句"确实要删除这 1 个项目吗"。
 * 那句问话是全片最冷的台词——它问你确不确定，其实你早就确定了。
 *
 * 用到的能力（全是已有的，没有新增引擎代码）：
 *   fsdel        把文件从桌面删进回收站
 *   filelist from:'recycle'   回收站就是"另一个目录"
 *   Win.dialog   模态确认框，按钮自带 data-close
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';

var LIST = [
  ['recycle', 'recycle_full.png', '回收站'],
  ['mycomp',  'mycomputer.png',    '我的电脑']
];
var ICONS = LIST.map(function (it, i) {
  return { id: 'ic-' + it[0], img: ICON + it[1], label: it[2], x: 8, y: 8 + i * 66 };
});

/* 一个文件：桌面上没有它（parent:'' 但窗口里不列桌面），先直接扔进回收站 */
var FS = {
  'x-letter': { type: 'file', parent: 'recycle', name: '给他的信.txt',
                size: 2048, icon: 'textfile.png', kind: '文本文档', date: '2008-11-14 22:58' }
};

var rbSkin = Win.app({
  id: 'rb', title: '回收站', icon: ICON + 'recycle_full.png',
  w: 520, h: 320,
  parts: [
    { type: 'toolbar', items: [{ label: '文件(F)' }, { label: '编辑(E)' }, { label: '查看(V)' },
                               { label: '收藏(A)' }, { label: '工具(T)' }, { label: '帮助(H)' }] },
    { type: 'filelist', id: 'files', from: 'recycle', cols: [
        { key: 'name', label: '名称' },
        { key: 'kind', label: '类型', w: 96 },
        { key: 'date', label: '删除日期', w: 108 },
        { key: 'size', label: '大小', w: 74, align: 'right' }
      ] },
    { type: 'status', text: '1 个对象', texts: [{ t: 0, text: '1 个对象' }, { t: 11.1, text: '0 个对象' }] }
  ]
});

/* 确认框：数字由 fs 现算，不写死 */
var cfSkin = Win.dialog({
  id: 'cf', kind: 'warn', title: '确认删除',
  icon: ICON + 'recycle_full.png', w: 392, h: 150,
  kind: 'warn',
  text: '确实要删除这 1 个项目吗？',
  buttons: [{ label: '是(Y)', id: 'yes' }, { label: '否(N)', id: 'no', def: true }],
  frame: function (t) {
    /* 数字从 fs 现算。text 模式下文字节点是 .dlg-tx，写完 textContent 就够 */
    var e = document.querySelector('#cf-win .dlg-tx'); if (!e) return;
    var n = window.fsKids ? window.fsKids('recycle', t).length : 1;
    var s = '确实要删除这 ' + n + ' 个项目吗？';
    if (e.textContent !== s) e.textContent = s;
  }
});

var SCRIPT = [
  { t: 0, act: 'black', dur: 0.8 },
  { act: 'wait', dur: 1.4 },

  /* 双击回收站：里面躺着一封信 */
  { act: 'dbl', on: 'ic-recycle' },
  { act: 'wait', dur: 1.2 },
  { act: 'open', win: 'rb', x: 220, y: 150, dur: 1.0 },
  { act: 'wait', dur: 2.6 },

  /* 右键 → 清空回收站。菜单这一步省略，直接弹确认框（观众只关心那句问话） */
  { act: 'open', win: 'cf', centerOn: 'rb', dur: 0.5 },
  { act: 'wait', dur: 2.8 },                 /* 读那句话 */

  /* 点「是」：按钮自带 data-close，窗自己关；文件在这一刻彻底没了 */
  { act: 'click', on: 'cf-yes' },
  { act: 'fsdel', id: 'x-letter', keep: true },
  { act: 'wait', dur: 2.4 },                 /* 列表空了 */

  { act: 'close', win: 'rb', dur: 0.5 },
  { act: 'wait', dur: 1.2 },
  { act: 'black', dur: 1.2 }
];

window.defineEpisode('ep_del', {
  title: '清空 · 回收站验收 · 12 秒',
  dur: 17,
  user: 'alan',
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'recycle_empty.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png'],
  tray: [ICON + '360safe.png'],
  clock: '22:59',       /* 和文件的删除日期 2008-11-14 22:58 对得上——差一分钟，刚删完 */
  soundBase: '素材/声音/',
  windows: { rb: rbSkin, cf: cfSkin },
  fs: FS,
  script: SCRIPT,
  shots: [
    { t: 4.6, name: 'a_recycle' },
    { t: 8.8, name: 'b_confirm' },
    { t: 12.6, name: 'c_empty' }
  ]
});

})();
