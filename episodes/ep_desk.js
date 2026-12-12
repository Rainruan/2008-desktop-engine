/* ============================================================
 * ep_desk · 《如果他问》—— 桌面四件套验收片（95 秒）
 *
 * 这一集不验剧情，验的是"日常用电脑的那四样东西"到底能不能演：
 *   记事本（选中 / 复制）· OO（登录窗 / 粘贴 / 自动回复 / 最小化）
 *   千千静聆（播放 + 滚动歌词）· IE（历史下拉 / 错误页 / 下载框卡死）
 *
 * 故事很短，一句话：他把她的留言复制到聊天框发过去，
 * 回来的自动回复，就是那一句话本身。
 *
 * 全部新原语都在这条线上过一遍：
 *   {act:'sel'}      选中一行（蓝底反白）
 *   {act:'copy'}     复制进剪贴板
 *   {act:'paste'}    粘贴——一段字"啪"地出现，没有击键声
 *   {act:'bs'}       整段删除（这一集没用上，留给下一次）
 *   {act:'min'} / {act:'restore'}  最小化 / 还原
 *   {act:'nudge'}    任务栏未读闪烁
 *   {act:'hist'}     地址栏历史下拉
 *   {act:'proc'}     下载卡在 99.9（IE 下载框读它）
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';
var AV   = 'assets/avatars/';

/* ---------- 歌名（本集唯一一处） ----------
 * 音乐归后期，引擎不出采样。播放器标题从这里取。 */
var 歌名 = '如果他问';
var 歌手 = '许山';
var 歌长 = 214;

var ME   = { name: '我', avatar: AV + 'NEWFACE-094.png', level: '☀ ☀', sig: '在线' };
var PEER = { name: '小雨', qq: '574120983', avatar: AV + 'NEWFACE-088.png', sig: '别找我了' };

var LIST = [
  ['mycomp', 'mycomputer.png',    '我的电脑'],
  ['mydoc',  'mydoc.png',         '我的文档'],
  ['np',     'textfile.png',      '没发出去的.txt'],
  ['qq',     'qq.png',            'OO2008'],
  ['music',  'ttplayer.png',      '千千静聆'],
  ['ie',     'ie.png',            'Internet Explorer'],
  ['recycle','recycle_empty.png', '回收站'],
  ['dialup', 'broadband.png',     '宽带连接']
];
var ICONS = LIST.map(function (it, i) {
  return { id: 'ic-' + it[0], img: ICON + it[1], label: it[2],
           x: 8 + Math.floor(i / 4) * 84, y: 8 + (i % 4) * 66 };
});

/* ---------- 记事本里那段话 ----------
 * 这是她发给他的最后一段，他存成了 txt。
 * 第四行的句子，就是她设的自动回复内容——观众要自己对上。
 * 不要在 np-doc 上写 type：那会走输入框渲染，把整篇覆盖成一行。 */
var NP_TEXT =
  '11.14 晚\n\n' +
  '相册我删了\n' +
  '密码也改掉了\n' +
  '别回我消息，也别问\n\n' +
  '如果他问，就说我不在';

/* ---------- 歌 ----------
 * 歌名从文件头取，这里只留播放列表和占位歌词。
 * 词是**占位**，真音乐由后期贴，贴完词也要换。 */
var SONGS = [
  { a: 歌手, n: 歌名,   d: 歌长 },
  { a: 歌手, n: '雾溪', d: 198 }
];
var LRC = [
  { t: 0,    text: '—— 前奏 ——' },
  { t: 2.6,  text: '天还没亮 雾还没散' },
  { t: 5.2,  text: '你说的话 我都记住了' },
  { t: 7.8,  text: '相册删了 密码也改掉' },
  { t: 10.4, text: '别回我消息 也别问' },
  { t: 12.8, text: '如果他问 就说我不在' },
  { t: 16.0, text: '（间奏）' },
  { t: 20.0, text: '如果他问 就说我不在' }
];

/* ---------- 网页 ---------- */
var URL_HOME = 'http://www.baiduu.com/';
var URL_DL   = 'http://www.chatback.cn/down/';
var URL_ERR  = 'http://www.chatback.cn/down/qqback.exe';
var URL_SPACE= 'http://user.qzone.qq.com/574120983';

var PAGES = [
  { url: URL_HOME, title: '白度一下，你就知道', status: '完毕', html:
    '<div class="bd">' +
      '<div class="bd-logo">白度</div>' +
      '<div class="bd-search"><div class="bd-input">聊天记录 导出</div>' +
        '<div class="bd-btn">白度一下</div></div>' +
      '<div class="bd-sub"><a>百科</a><a>文库</a><a>hao124</a><span class="sep">|</span>' +
        '<a>更多&gt;&gt;</a></div>' +
      '<div class="bd-foot">©2008 Baiduu</div>' +
    '</div>'
  },
  /* 下载站：土得掉渣，一行小字"仅供学习交流"。
     「立即下载」故意写成 <span> 而不是 <a>——点了只出鼠标，
     下载框由剧本另开（这样"页面跳转"和"下载开始"是两件事，跟真机一样）。 */
  { url: URL_DL, title: '聊天记录导出器 8.2 官方下载', status: '完毕', html:
    '<div style="padding:18px 22px;font:12px/18px SimSun,\'宋体\',sans-serif">' +
      '<div style="font-size:15px;font-weight:bold;color:#0044aa">' +
        '聊天记录导出器 8.2 官方下载</div>' +
      '<div style="color:#666;margin:6px 0 10px">' +
        '大小：1.24 MB · 更新：2008-09-02 · 下载：12,904 次</div>' +
      '<div style="border:1px solid #ccc;padding:10px;background:#fafafa">' +
        '<div>文件名：<b>qqback.exe</b></div>' +
        '<div>适用：OO2007 / OO2008 全部版本</div>' +
        '<div style="margin-top:8px">' +
          '<span id="lk-dl" style="display:inline-block;padding:4px 14px;' +
          'border:1px solid #888;background:#eee;cursor:pointer">立即下载</span>' +
        '</div>' +
      '</div>' +
      '<div style="color:#999;margin-top:10px">' +
        '本站软件仅供学习交流，请在 24 小时内删除。</div>' +
    '</div>'
  },
  /* 该页无法显示 —— 2008 年的网本身就很恐怖：不是 404，是"打不开" */
  { url: URL_ERR, title: '无法显示网页', status: '完毕', html:
    '<div style="padding:26px 30px;font:12px/20px SimSun,\'宋体\',sans-serif;color:#000">' +
      '<div style="font-size:17px;font-weight:bold;padding-bottom:10px">' +
        '无法显示网页</div>' +
      '<div style="border-top:1px solid #ccc;padding-top:10px">' +
        '您正在查找的页当前不可用。网站可能遇到技术问题，或者您需要调整浏览器设置。' +
      '</div>' +
      '<hr style="border:none;border-top:1px solid #ccc;margin:14px 0">' +
      '<div style="color:#444">请尝试以下操作：</div>' +
      '<ul style="margin:6px 0 0 18px;padding:0;color:#444">' +
        '<li>单击 <b>刷新</b> 按钮，或稍后重试。</li>' +
        '<li>如果您已经在地址栏中输入该网页的地址，请确认其拼写正确。</li>' +
      '</ul>' +
      '<div style="margin-top:16px;color:#666">' +
        '无法找到服务器或 DNS 错误<br>Internet Explorer</div>' +
    '</div>'
  },
  { url: URL_SPACE, title: '小雨的QQ空间', status: '完毕', html:
    '<div style="padding:24px 28px;font:12px/20px SimSun,\'宋体\',sans-serif">' +
      '<div style="font-size:16px;font-weight:bold">小雨的空间</div>' +
      '<div style="color:#666;margin-top:4px">最后更新：2008-11-13 23:12</div>' +
      '<hr style="border:none;border-top:1px solid #ddd;margin:12px 0">' +
      '<div style="color:#333">' +
        '今天把该删的都删了。<br>剩下这些，留着也没用了。<br>' +
        '<span style="color:#999">（该日志已被作者删除）</span></div>' +
    '</div>'
  }
];

/* ---------- 皮肤 ---------- */
var chatSkin = Apps.chat({ peer: PEER, me: ME });

var panelSkin = Apps.panel({
  me: ME, title: ME.name,
  groups: [
    { name: '我的好友', open: true, members: [
      { key: 'xiaoyu', name: PEER.name, sig: PEER.sig, avatar: PEER.avatar, status: 'off' }
    ]}
  ]
});

/* 登录窗：账号已填、密码已保存（他天天用这台机器）、自动登录没勾 */
var loginSkin = Apps.qqlogin({
  acct: '574120983', pwd: true, save: true, auto: false,
  states: [
    { t: 0,    s: 'idle' },
    { t: 21.4, s: 'logging' },
    { t: 26.9, s: 'ok' }
  ]
});

var npSkin = Apps.notepad({ name: '没发出去的', text: NP_TEXT, w: 600, h: 400 });

/* 播放 + 歌词，**一扇窗**（用户定的：不要单独拉出来的歌词秀）。
   以前这里是三扇窗——播放器 / 播放列表 / 歌词，竖着摞了 700 多像素。
   多两扇窗就是多两次解释，而"他一边听歌一边看词"本来就是同一个动作。 */
var ttSkin = Apps.ttplayer({ songs: SONGS, lrc: LRC, song: 歌手 + ' - ' + 歌名, h: 340 });

var brSkin = Apps.browser({
  pages: PAGES, title: 'Internet Exploror', w: 680, h: 520,
  /* 历史记录：这台机器搜过什么。三个字都没演，故事自己在那儿。
     第二条故意留成一个打不开的地址——2008 年最常看见的就是它。 */
  hist: [
    { text: '574120983', url: URL_SPACE },
    { text: '相册 怎么彻底删除', url: URL_ERR },
    { text: '聊天记录 导出 工具', url: URL_DL }
  ]
});

var dlSkin = Apps.iedl({
  name: '聊天记录导出器.exe', from: 'www.chatback.cn', proc: 'dl1',
  w: 430, h: 150, modal: true
});

/* 下载进度：先正常走到 99.8，然后速度掉到 0，卡 7 秒不动。
   "卡住"必须拆两段——匀速降到 0 是"变慢"，不是"停了"。 */
var DL_PROC = {
  act: 'proc', id: 'dl1', segs: [
    { dur: 1.0, p: [0.42, 0.998], sp: [640, 11.8], st: '下载中' },
    { dur: 0.6, p: [0.998, 0.999], sp: [11.8, 11.8], st: '下载中' },
    { dur: 7.2, p: [0.999, 0.999], sp: [0, 0], st: '下载中' }
  ]
};

var SCRIPT = [
  /* 底层声音：机箱风扇，从头响到尾，穿过黑场。
     这一集全片没有 BGM，只有一台还开着的机器——黑场时它必须还在响，
     否则最后那三秒不是"他不看了"，是"片子放完了"。hold:0 表示不占游标。 */
  { t: 0, act: 'amb', file: '风扇-循环.wav', gain: 0.18, loopTo: 104, hold: 0 },
  { t: 0,   act: 'black', dur: 1 },
  { t: 1,   act: 'boot', dur: 5.5, logo: 3, blank: 5 },
  { act: 'wait', dur: 1.2 },

  /* ---------- 一、记事本：那段话 ---------- */
  { act: 'dbl', on: 'ic-np' },
  { act: 'wait', dur: 1.3 },                 /* 程序启动没那么快 */
  { act: 'open', win: 'np', x: 120, y: 70, dur: 1.0 },
  { act: 'wait', dur: 3.8 },                 /* 让他读 */

  /* 选中最后那句 —— 蓝底反白，观众立刻知道他要干什么 */
  { act: 'sel', on: 'np-doc', find: '如果他问，就说我不在' },
  { act: 'wait', dur: 1.3 },
  { act: 'copy', on: 'np-doc' },
  { act: 'wait', dur: 0.8 },
  /* 抄完了，先把记事本收进任务栏（他还要回来对着它看） */
  { act: 'min', win: 'np' },

  /* ---------- 二、OO：登录 → 粘贴 → 发出去 ---------- */
  { act: 'dbl', on: 'ic-qq' },
  { act: 'wait', dur: 1.4 },
  { act: 'open', win: 'ql', dur: 1.0 },      /* 不写坐标＝屏幕正中，弹窗就该这样 */
  { act: 'wait', dur: 7.2 },                 /* 登录 7 秒：账号已存、转圈、进主面板 */
  { act: 'close', win: 'ql', dur: 0.5 },
  { act: 'open', win: 'qq', x: 812, y: 20, dur: 1.0 },
  { act: 'wait', dur: 1.8 },

  { act: 'dbl', on: 'bud-xiaoyu' },
  { act: 'wait', dur: 1.2 },
  { act: 'open', win: 'chat', cascade: 'qq', dur: 1.0 },
  { act: 'wait', dur: 1.6 },

  /* 粘贴：一句话"啪"地出现。没有一个击键，没有一下键盘声。 */
  { act: 'paste', on: 'chat-input', send: true },
  { act: 'wait', dur: 2.2 },

  /* 回来了。回的正是他发过去的那一句。 */
  { act: 'msg', win: 'chat', who: 'peer', text: '如果他问，就说我不在' },
  { act: 'wait', dur: 3.4 },

  /* ---------- 三、最小化：不敢看了 ---------- */
  { act: 'min', win: 'chat' },
  /* 闪烁和气泡同时开始——它们是一件事的两处表现，不是先后发生 */
  { act: 'nudge', win: 'chat', dur: 3.0, hold: 0 },
  { act: 'balloon', title: 'OO2008', text: '小雨 给您发来 1 条消息', dur: 3.0, hold: 0 },
  { act: 'wait', dur: 3.4 },
  { act: 'restore', win: 'chat' },
  { act: 'wait', dur: 1.6 },
  { act: 'close', win: 'chat', dur: 0.5 },
  /* 主面板也收起来：他不想再看见那个灰头像 */
  { act: 'close', win: 'qq', dur: 0.6 },

  /* ---------- 四、千千静聆 + 滚动歌词 ---------- */
  /* 记事本看完了，关掉。真人不会开着六个窗口听歌。 */
  { act: 'close', win: 'np', dur: 0.5 },
  { act: 'dbl', on: 'ic-music' },
  { act: 'wait', dur: 1.5 },
  /* 播放器 + 列表在右上，歌词窗在它下面——一整列，不互相压 */
  { act: 'open', win: 'tt', x: 726, y: 44, dur: 1.0 },
  { act: 'tt', kind: 'play', idx: 0 },
  /* 播放器在转、歌词在滚，喇叭是静的——音乐归后期，引擎不出采样。
     这里以前挂过一条 song-wu-san.wav（自己合成的），现在整条删掉。 */
  { act: 'wait', dur: 14.0 },                /* 歌词从他眼前滚过去 */

  /* ---------- 五、IE：历史 → 下载站 → 下载卡死 ---------- */
  { act: 'dbl', on: 'ic-ie' },
  { act: 'wait', dur: 1.5 },
  { act: 'open', win: 'br', x: 40, y: 40, dur: 1.0 },
  { act: 'go', url: URL_HOME, dur: 1.0 },
  { act: 'wait', dur: 2.2 },
  { act: 'hist', win: 'br', on: true },
  { act: 'wait', dur: 2.4 },                 /* 让观众读那三条 */

  { act: 'click', on: 'ie-hi-1' },           /* 点"相册 怎么彻底删除" —— 打不开 */
  { act: 'hist', win: 'br', on: false },     /* 选完就收起来 */
  { act: 'wait', dur: 3.6 },                 /* 无法显示网页 */

  { act: 'hist', win: 'br', on: true },
  { act: 'wait', dur: 1.8 },
  { act: 'click', on: 'ie-hi-2' },           /* 再点"聊天记录 导出 工具" */
  { act: 'hist', win: 'br', on: false },
  { act: 'wait', dur: 2.8 },                 /* 下载站加载 */
  { act: 'click', on: 'lk-dl' },             /* 点「立即下载」 */
  { act: 'wait', dur: 1.2 },
  { act: 'open', win: 'iedl', centerOn: 'br', dur: 0.6 },
  DL_PROC,
  { act: 'wait', dur: 9.4 },                 /* 99.9%，不动 */

  { act: 'close', win: 'iedl', dur: 0.5 },
  { act: 'close', win: 'br', dur: 0.6 },
  { act: 'wait', dur: 2.4 },

  /* ---------- 六、黑场：歌还在放 ---------- */
  { act: 'black', dur: 2.0 }
];

window.defineEpisode('ep_desk', {
  title: '如果他问 · 桌面四件套验收 · 102 秒',
  dur: 104,
  user: 'alan',
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'ie.png', ICON + 'qq.png'],
  tray: [
    { id: 'tray-qq', src: ICON + 'qq.png', tip: 'OO2008' },
    { id: 'tray-vol', src: ICON + 'audio.png', tip: '音量' }
  ],
  clock: '00:12',
  soundBase: '素材/声音/',
  windows: {
    np: npSkin, ql: loginSkin, qq: panelSkin, chat: chatSkin,
    tt: ttSkin, br: brSkin, iedl: dlSkin
  },
  script: SCRIPT,
  chat: {
    win: 'chat', msgs: 'chat-msgs', input: 'chat-input', send: 'chat-send',
    names: { me: ME.name, peer: PEER.name },
    history: [
      { who: 'peer', text: '我这两天不太舒服，先不聊了', clock: '22:41' }
    ]
  },
  /* 引擎靠 url → {title,status} 这张表决定"页面加载完了没有、标题写什么"。
     少了它，地址栏会显示地址、页面永远是白屏（第一版就是这样）。 */
  pages: (function () {
    var m = {};
    PAGES.forEach(function (p) { m[p.url] = { title: p.title, status: p.status }; });
    return m;
  })(),
  browser: { win: 'br', urlField: 'br-url', titleSlot: 'br-ttext',
             statusSlot: 'br-status', backSlot: 'br-back', fwdSlot: 'br-fwd',
             loadDelay: 1.2, home: URL_HOME },
  pageUrl: { home: URL_HOME, err: URL_ERR, space: URL_SPACE },
  shots: [
    { t: 11.0,  name: 'a_notepad' },
    { t: 15.2,  name: 'b_selected' },
    { t: 24.0,  name: 'c_login' },
    { t: 36.0,  name: 'd_paste' },
    { t: 39.0,  name: 'e_reply' },
    { t: 42.3,  name: 'f_min' },
    { t: 42.4,  name: 'f2_flash' },
    { t: 62.0,  name: 'g_lrc' },
    { t: 74.0,  name: 'h_hist' },
    { t: 78.4,  name: 'i_err' },
    { t: 85.0,  name: 'i2_site' },
    { t: 94.4,  name: 'j_stuck' },
    { t: 100.0, name: 'k_end' }
  ]
});

})();
