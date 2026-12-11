/* ============================================================
 * 第 02 集 · 小满的机器
 *
 * 这一集存在的目的只有一个：证明"每个角色一台自己的电脑"。
 *
 * 和 ep01（阿哲的机器）比：
 *   壁纸   纯色深蓝（XP 里选"无"壁纸的样子）  ←→  蓝天绿丘
 *   桌面   7 个图标、单列干净                ←→  17 个图标、三列
 *   时钟   23:47                             ←→  21:38
 *   托盘   千千静听 + OO + 音量              ←→  只挂状态
 *   头像   我是 NEWFACE-115，对方是 094      ←→  反过来
 *   打字   慢一点、句子短（她的习惯）
 *
 * 两集是同一段对话的两个视角，时间戳对得上：
 *   ep01（阿哲看）21:38:02 小满「在吗」
 *   ep02（小满看）21:38:11 阿哲「在 你好」
 * 分别渲染完拼成一条，就是"两个人的叙事"。
 *
 * 结尾那个 23:47 → 21:38 是异常，不是笔误：
 * 她的机器时间被改成了另一台机器的时间。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';
/* 头像库：素材归档里解出来的 117 张 QQ2008 官方头像（80×80） */
var AV = function (n) { return 'assets/avatars/NEWFACE-' + String(n).padStart(3, '0') + '.png'; };

/* ---------- 人物（这一集的身份卡） ---------- */
var ME   = { name: '小满', qq: '381722046', avatar: AV(115), level: '☾ ☾', sig: '今天也要开心' };
var PEER = { name: '阿哲', qq: '47219608',  avatar: AV(94),  sig: '' };

/* ---------- 窗口：主面板 + 聊天窗 ---------- */
var chatSkin = Apps.chat({ peer: PEER, me: ME });
var panelSkin = Apps.panel({
    title: ME.qq,   /* 主面板标题栏显示自己的 QQ 号（真实行为） */
    me: ME,
    groups: [
      { name: '我的好友', open: true, members: [
        { key: 'azhe', name: '阿哲',  sig: '正在输入…', avatar: AV(94),  status: 'online' },
        { key: 'manman', name: '曼曼', sig: '睡了',    avatar: AV(63),  status: 'leave' }
      ]},
      { name: '同学', open: true, members: [
        { key: 'ahui', name: '阿辉', sig: '', avatar: AV(79), status: 'hide' }
      ]}
    ]
});

/* ---------- 桌面图标：单列，干净 ---------- */
/* 桌面图标：全剧共享装机清单。小满的机器软件少、私人文件多。 */
var ICONS = DESK.kit('student_girl', {
  files: ['doc', 'mp3', 'mp4'],
  label: { doc: '作文.doc', mp3: '雾溪.mp3', mp4: '手机录像.3gp' }
});

/* ---------- 时间轴 ---------- */
var SCRIPT = [
  { t: -1,   act: 'open', win: 'qq', x: 812, y: 24 },
  { t: 0.9,  act: 'dbl',  on: 'bud-azhe' },
  { t: 1.05, act: 'open', win: 'chat', x: 230, y: 96 },
  { t: 2.2,  act: 'drag', win: 'chat', dur: 0.9, to: { x: 176, y: 34 } },

  /* 阿哲发来的这句，就是 ep01 里 21:38:11 那一句 */
  { t: 3.6,  act: 'msg',  who: 'peer', text: '在 你好', clock: '21:38:11' },

  { t: 5.0,  act: 'click', on: 'chat-input' },
  /* 台词必须和 ep01 里 21:38:15 那一条逐字相同——同一段对话的两个视角 */
  { t: 5.2,  act: 'type',  on: 'chat-input', seed: 41, typo: 0.06,
    gap: [0.062, 0.03], commitGap: [0.14, 0.07], sendAt: 8.3, clock: '21:38:15', segs: [
      { py: 'ni', ch: '你' },   { py: 'na', ch: '那' },   { py: 'bian', ch: '边' },
      { py: 'xia', ch: '下' },  { py: 'wu', ch: '雾' },
      { py: 'le', ch: '了' },   { py: 'ma', ch: '吗' }
    ] },

  /* 她的机器时间是 23:47，聊天记录里却是 21:38。
     最后这条时间自己走成了 21:38 —— 两台机器的时间被对齐了。 */
  { t: 10.6, act: 'clock', text: '21:38' }
];

/* ---------- 镜头 ---------- */
var CAMERA = [
  { t: 0,    s: 1,    cx: 512, cy: 384 },
  { t: 2.4,  s: 1,    cx: 512, cy: 384 },
  { t: 3.8,  s: 1.45, follow: 'chat' },
  { t: 9.6,  s: 1.6,  follow: 'chat', dy: -10 },
  { t: 11.4, s: 1,    cx: 512, cy: 384 }
];

window.defineEpisode('ep02', {
  title: '第 02 集 · 小满的机器（框架验证）',
  dur: 12,
  /* 纯色桌面：写 #rrggbb 就是桌面底色，不写文件 */
  wallpaper: '#2f5b8a',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'ie.png', ICON + 'qq.png', ICON + 'ttplayer.png', ICON + 'folder.png'],
  tray: [ICON + 'ttplayer.png', ICON + 'st_online.png', ICON + 'audio.png'],
  clock: '23:47',
  soundBase: '素材/声音/',
  garbleCharset: '◆█░■●▓▒',
  windows: {
    chat: chatSkin,
    qq: panelSkin
  },
  chat: {
    win: 'chat', msgs: 'chat-msgs', input: 'chat-input', send: 'chat-send',
    names: { me: ME.name, peer: PEER.name },
    history: [],
    systemNote: '以上是打招呼的内容'
  },
  script: SCRIPT,
  camera: CAMERA,
  shots: [
    { t: 0.4,  name: 'a_desktop' },
    { t: 6.4,  name: 'b_typing' },
    { t: 9.2,  name: 'c_after' },
    { t: 11.0, name: 'd_clock' }
  ]
});
})();
