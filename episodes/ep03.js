/* ============================================================
 * 第 03 集 · 群聊 + 私聊同时开（多聊天窗验证）
 *
 * 这一集不是剧情，是**证明引擎能同时开两个聊天窗**：
 *   左边「与小满」是私聊（chat-* 那套元素）
 *   右边「雾溪夜谈群」是群聊（gc-* 那套元素，右侧是成员列表）
 * 两个窗互相压着，消息各归各的窗，不串台。
 *
 * 群聊的结构照 QQ2008 真实群窗：群公告一条、成员按在线/离线分组、
 * 群主和管理员有标记、"某某 加入本群"是居中系统消息。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';
var AV = function (n) { return 'assets/avatars/NEWFACE-' + String(n).padStart(3, '0') + '.png'; };

var ME      = { name: '阿哲', qq: '47219608',  avatar: AV(94) };
var XIAOMAN = { name: '小满', qq: '381722046', avatar: AV(115) };
var DABIAO  = { name: '大彪', qq: '304918855', avatar: AV(111) };
var LAOWU   = { name: '老吴', qq: '107344120', avatar: AV(27) };

/* ---------- 窗口 ---------- */
var chatSkin = Apps.chat({ peer: XIAOMAN, me: ME });
var groupSkin = Apps.groupchat({
  group: { name: '雾溪夜谈群', qq: '182734551', icon: ICON + 'qq.png' },
  notice: '大雾天别单独走夜路。最近县里不太平。',
  members: [
    { name: '大彪',   avatar: AV(111), role: 'owner' },
    { name: '阿哲',   avatar: AV(94),  role: 'admin' },
    { name: '小满',   avatar: AV(115) },
    { name: '老吴',   avatar: AV(27),  online: false }
  ]
});
var panelSkin = Apps.panel({
  me: ME, title: ME.qq,
  groups: [
    { name: '我的好友', open: true, members: [
      { key: 'xiaoman', name: '小满', sig: '今天也要开心', avatar: AV(115), status: 'online' },
      { key: 'dabiao',  name: '大彪', sig: '网吧通宵中',   avatar: AV(111), status: 'online' },
      { key: 'laowu',   name: '老吴', sig: '有事留言',     avatar: AV(27),  status: 'leave' }
    ]},
    { name: '同学', open: true, members: [
      { key: 'ahui', name: '阿辉', sig: '', avatar: AV(79), status: 'hide' }
    ]}
  ]
});

/* ---------- 时间线 ---------- */
var T0 = '22:05';
var SCRIPT = [
  { t: 0.5,  act: 'dbl',  on: 'ic-qq' },
  { t: 0.65, act: 'open', win: 'qq', x: 810, y: 18 },

  /* 私聊窗：小满 */
  { t: 1.0,  act: 'dbl',  on: 'bud-xiaoman' },
  { t: 1.15, act: 'open', win: 'chat', x: 40, y: 40 },
  /* 群聊窗：压一半在私聊上（验证两个聊天窗叠层） */
  { t: 2.0,  act: 'open', win: 'grp', x: 330, y: 190 },

  /* 群里的消息 */
  { t: 3.2,  act: 'msg',  win: 'grp', who: 'peer', from: '大彪', text: '今晚雾大得离谱 五米外看不见人', clock: '22:05:31' },
  { t: 4.6,  act: 'msg',  win: 'grp', who: 'peer', from: '小满', text: '我这边也是 路灯都是黄的', clock: '22:05:44' },

  /* 私聊里她也在说话——两个窗同时有人说话，各归各的 */
  { t: 5.4,  act: 'msg',  win: 'chat', who: 'peer', text: '你在群里说话了吗', clock: '22:05:52' },

  /* 在群里打字（输入框是 gc-input） */
  { t: 6.6,  act: 'click', on: 'gc-input' },
  { t: 6.8,  act: 'type',  on: 'gc-input', seed: 51, typo: 0.05, sendAt: 9.6, clock: '22:06:04', segs: [
      { py: 'wo', ch: '我' }, { py: 'zhe', ch: '这' }, { py: 'bian', ch: '边' },
      { raw: ' ' }, { py: 'ye', ch: '也' }, { py: 'shi', ch: '是' }
    ] },

  /* 群里有人加进来 */
  { t: 10.4, act: 'msg',  win: 'grp', who: 'sys', text: '老吴 加入本群', clock: '' },
  { t: 11.2, act: 'msg',  win: 'grp', who: 'peer', from: '大彪', text: '老吴你也来了', clock: '22:06:20' },

  /* 私聊里回她一句 */
  { t: 12.4, act: 'click', on: 'chat-input' },
  { t: 12.6, act: 'type',  on: 'chat-input', seed: 57, typo: 0, sendAt: 14.4, clock: '22:06:35', segs: [
      { py: 'zai', ch: '在' }, { raw: ' ' }, { py: 'qun', ch: '群' }, { py: 'li', ch: '里' }
    ] },

  { t: 15.6, act: 'msg',  win: 'chat', who: 'peer', text: '别出去了 外面不对劲', clock: '22:06:48' },
  { t: 17.0, act: 'msg',  win: 'grp', who: 'peer', from: '小满', text: '我关窗了', clock: '22:06:55' }
];

/* ---------- 镜头：先看全景，再推近两个窗，最后定在群窗 ---------- */
var CAMERA = [
  { t: 0,    s: 1,    cx: 512, cy: 384 },
  { t: 1.6,  s: 1,    cx: 512, cy: 384 },
  { t: 2.6,  s: 1.14, cx: 490, cy: 330 },
  { t: 9.0,  s: 1.14, cx: 490, cy: 330 },
  { t: 10.0, s: 1.3,  follow: 'grp' },
  { t: 16.0, s: 1.3,  follow: 'grp' },
  { t: 17.0, s: 1.14, cx: 490, cy: 330 },
  { t: 19.0, s: 1.14, cx: 490, cy: 330 }
];

window.defineEpisode('ep03', {
  title: '第 03 集（群聊 + 私聊同时开 · 多聊天窗验证）',
  dur: 20,
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  clock: '22:05',
  icons: DESK.kit('student_boy', {
    files: ['folder', 'mp3', 'avi'],
    label: { folder: '新建文件夹', mp3: '晴天.mp3', avi: '电影.rmvb' }
  }),
  /* quick / tray 只要图片路径数组（引擎直接塞进 img） */
  quick: [ICON + 'ie.png', ICON + 'qq.png'],
  tray: [ICON + 'audio.png', ICON + 'network.png'],
  windows: { chat: chatSkin, grp: groupSkin, qq: panelSkin },
  /* 两个聊天窗各自一套元素 id：私聊 chat-*，群聊 gc-* */
  chats: [
    { key: 'chat', win: 'chat', msgs: 'chat-msgs', input: 'chat-input', send: 'chat-send',
      hist: 'chat-hist', names: { me: '阿哲', peer: '小满' }, systemNote: '以上是打招呼的内容' },
    { key: 'grp',  win: 'grp',  msgs: 'gc-msgs',  input: 'gc-input',  send: 'gc-send',
      hist: 'gc-hist',  names: { me: '阿哲', peer: '群' }, group: true }
  ],
  script: SCRIPT,
  camera: CAMERA,
  shots: [
    { t: 0.5,  name: 'a_desktop' },
    { t: 3.0,  name: 'b_both_windows' },
    { t: 5.0,  name: 'c_group_msg' },
    { t: 8.6,  name: 'd_group_typing' },
    { t: 11.0, name: 'e_sys_join' },
    { t: 13.8, name: 'f_private_typing' },
    { t: 16.2, name: 'g_end' }
  ]
});
})();
