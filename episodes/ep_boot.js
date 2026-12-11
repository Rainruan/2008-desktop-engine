/* ============================================================
 * 特辑：开机（boot）· 框架验证（13s）
 *
 * 这一段只演一件事：这台机器从"关着"变成"能用"。
 * 但它是整条片子的地基——观众信不信后面那一切，取决于他有没有亲眼看见
 * 这个人把自己的用户名输进去、等着自己的桌面长出来。
 *
 * 时间线：
 *   0.0  黑底四色旗，底下三个小方块往右挪（真实开机就是这么慢）
 *   3.6  黑一下（XP 在 logo 收工和欢迎屏之间会黑 0.6 秒，像机器喘了口气）
 *   4.2  蓝色欢迎屏 "欢迎使用 · 阿哲"
 *   7.4  硬切到桌面：任务栏 21:47
 *   8.6  那边来消息了（右下角托盘闪）
 *   9.8  双击好友，聊天窗长出来
 *  11.4  打字
 *
 * 镜头：开机整段全景不推。推近等于替观众"剪辑"了开机过程，
 *       而这一段的说服力全在"整个过程没被剪过"。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';
var AV   = 'assets/icons/';

var ME   = { name: '阿哲', avatar: AV + 'av_me.png', level: '☀ ☀ ☀', sig: '在线' };
var PEER = { name: '小满', qq: '381722046', avatar: AV + 'av_peer.png', sig: '今天也要开心' };

var ICONS = DESK.kit('student_boy', {
  files: ['folder', 'mp3', 'avi'],
  label: { folder: '新建文件夹', mp3: '晴天.mp3', avi: '电影.rmvb' }
});

var chatSkin  = Apps.chat({ peer: PEER, me: ME });
var panelSkin = Apps.panel({
  me: ME, title: '381722046',
  groups: [
    { name: '我的好友', open: true, members: [
      { key: 'xiaoman', name: PEER.name, sig: PEER.sig, avatar: PEER.avatar, status: 'online' },
      { key: 'dabiao',  name: '大彪', sig: '网吧通宵中', avatar: AV + 'av_biao.png', status: 'busy' }
    ]}
  ]
});

var SCRIPT = [
  /* from:0.6 —— 只跳掉最前面 0.6 秒（纯黑无内容），旗子一进场就已经亮着。
     想表现"录屏拍到一半才开机"，把 from 加大就行（比如 2.4 就只剩旗子尾段）。
     注意 dur 是整段开机的长度，from 越大剩下的越短：可见区间 = [0-from, dur-from]。 */
  { t: 0,    act: 'boot', dur: 7.4, from: 0.6 },

  /* 桌面长出来了。注意这里【什么都没有】——刚开机就是一块空桌面，
     OO、千千、IE 全是关着的。软件是人自己点开的，这是那个年代的节奏，
     也让"这台机器归谁"这件事慢一拍才成立。 */
  { t: 7.8,  act: 'dbl',  on: 'ic-qq' },
  { t: 7.95, act: 'open', win: 'qq', x: 812, y: 24 },

  { t: 9.3,  act: 'sfx',  type: 'msg' },
  { t: 9.6,  act: 'dbl',  on: 'bud-xiaoman' },
  { t: 9.75, act: 'open', win: 'chat', x: 250, y: 120 },
  { t: 10.4, act: 'msg',  who: 'peer', text: '上机了？', clock: '21:47:36' },
  { t: 11.4, act: 'type', on: 'chat-input', segs: [
      { py: 'gang', ch: '刚' }, { py: 'shang', ch: '上' }
    ], seed: 7, typo: 0, gap: [0.08, 0.05], sendAt: 12.8, clock: '21:47:52' }
];

var CAMERA = [
  /* 【不写镜头 = 全程全景】。
     哪一段要放大由剧本指定，写剧本时再往这里加关键帧；
     不要每开一个软件就推近一次——那是剪辑的事，不是引擎的默认行为。
     写法见 00-先读我.md 5.5：{ t: 12.4, s: 1.6, follow: 'chat' } */
];


window.defineEpisode('ep_boot', {
  title: '特辑 · 开机（框架验证）',
  dur: 13,
  user: '阿哲',
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'ie.png', ICON + 'qq.png'],
  tray: [ICON + 'st_online.png', ICON + 'qq.png'],
  clock: '21:47',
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
    { t: 1.6,  name: 'a_logo' },
    { t: 5.6,  name: 'b_welcome' },
    { t: 8.0,  name: 'c_desktop' },
    { t: 12.2, name: 'd_chat' }
  ]
});
})();