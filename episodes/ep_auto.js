/* ============================================================
 * ep_auto · 《深夜的自动回复》77 秒（节奏版）
 *
 * 剧本来自用户给的口述稿（ep-short-auto-reply-v2）。核心不是剧情，
 * 是验证引擎啃不啃得动这个密度：
 *   QQ 好友列表 + QQ 聊天窗 + 千千静听 三窗叠放（不轮流全屏）
 *   桌面 18 个图标常驻 · 任务栏 23:47 → 23:48 · 白度 → 贴吧 → 推近楼层
 *
 * 2026-12-11 补的"节奏版"（第一版 60 秒是能力演示，不像真机）：
 *   1) 开机后先拨号：双击宽带连接 → 账号密码表单 → 正在连接三步 → 托盘亮 + 速率气泡
 *   2) 千千静听 / IE 改成"双击图标 → 启动等待 → 窗口才出来"，不再凭空冒出来
 *   3) 网页加载白屏 0.35s → 2.5s（首页 / 搜索结果 / 帖子各一次）
 *   成片从 60 秒变 77 秒，多出来的 17 秒全是"等"——当年就是这么等。
 *
 * —— 口述稿的 act 名有一半是"推的"，这里按【词汇表】接：
 *   black / boot / wait / rclick / ctx / dbl / type / send / msg / go / scroll
 *     → 内核原语（engine/desktop.js）
 *   dblclick / qqMain / qqChat / qqReply / openApp / playSong / iePage /
 *   search / focusWindow / closeWindow / cameraZoom / glitch / desktop / icons
 *     → episodes/vocab-chat.js 里注册的动词，只翻一层，不进内核
 *   对不上的（qqLogin 登录窗、cameraZoom 与 CAMERA 重复）见文件末尾说明。
 *
 * 时间线全部由游标累加（只有 boot 写死 t）——改任何一段的 dur，
 * 后面自动顺延，不用重算整条时间。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';
var AV   = 'assets/avatars/';

/* ---------- 人物 ----------
 * 小雨是"那边"：头像是 QQ2008 官方头像，签名是她自己改的（别找我了）。
 * 这台机器的机主就是"我"，剧本里没有名字，因为全程没人和他说话。 */
var ME   = { name: '我', avatar: AV + 'NEWFACE-094.png', level: '☀ ☀', sig: '在线' };
var PEER = { name: '小雨', qq: '574120983', avatar: AV + 'NEWFACE-088.png', sig: '别找我了' };

/* ---------- 网页 ---------- */
var URL_HOME  = 'http://www.baiduu.com/';
var URL_RES   = 'http://www.baiduu.com/s?wd=%CE%ED%CF%AA%B0%C9+%D0%A1%D3%EA';
var URL_POST  = 'http://tieba.baiduu.com/p/10420983';

/* 楼层头像：用聊天窗同一批头像 */
var AVT = AV;

var PAGES = [
  { url: URL_HOME, title: '白度', status: '完毕', html:
    '<div class="bd">' +
      '<div class="bd-top"><a>搜索设置</a><a>登录</a></div>' +
      '<div class="bd-logo"><span class="en">Bai</span>' +
        '<span class="paw"><i></i><i></i><i></i><i></i><b></b></span>' +
        '<span class="cn">白度</span></div>' +
      '<div class="bd-nav"><b>新闻</b><a>网页</a><a>贴吧</a><a>知道</a><a>音乐</a>' +
        '<a>图片</a><a>视频</a><a>地图</a></div>' +
      '<div class="bd-srow">' +
        '<div class="bd-sbox" id="bd-q"></div>' +
        '<div class="bd-btn" id="bd-go" data-href="' + URL_RES + '">白度一下</div>' +
        '<div class="bd-help"><a>帮助</a><a>高级</a></div>' +
      '</div>' +
      '<div class="bd-sub"><a>百科</a><a>文库</a><a>hao124</a><span class="sep">|</span><a>更多&gt;&gt;</a></div>' +
      '<div class="bd-set"><a>把白度设为主页</a><a>安装白度卫士</a></div>' +
      '<div class="bd-foot"><a>企业推广</a><span class="sep">|</span><a>搜索风云榜</a><span class="sep">|</span>' +
        '<a>关于白度</a><span class="sep">|</span><a>About Baiduu</a><br>' +
        '©2008 Bai<b>du</b>u 使用白度前必读 京ICP证030173号</div>' +
    '</div>'
  },

  { url: URL_RES, title: '白度搜索：雾溪吧 小雨', status: '完毕', html:
    '<div class="bdr">' +
      '<div class="bdr-top"><span class="bdr-logo">白度</span>' +
        '<div class="bdr-sbox">雾溪吧 小雨</div><div class="bdr-btn">白度一下</div></div>' +
      '<div class="bdr-cnt">白度一下，找到相关结果约 86 篇</div>' +
      '<div class="bdr-item"><div class="t">' +
        '<a id="lk-post" data-href="' + URL_POST + '">有人见过这个QQ号吗 - 雾溪吧 - 白度贴吧</a></div>' +
        '<div class="s">这个号是我表姐的。她上个月还在用，昨晚头像突然就灰了。' +
        '有谁见过这个号，或者知道她去哪了，麻烦回一下。</div>' +
        '<div class="u">tieba.baiduu.com/p/10420983 - <a>白度快照</a></div></div>' +
      '<div class="bdr-item"><div class="t"><a>雾溪吧 - 白度贴吧</a></div>' +
        '<div class="s">雾溪县本地网友的聚集地。关注 1,204 · 帖子 8,331</div>' +
        '<div class="u">tieba.baiduu.com/f?kw=雾溪 - <a>白度快照</a></div></div>' +
    '</div>'
  },

  /* ---------- 帖子：整集的高潮在这里 ----------
     楼层 id 是 floor-1 / floor-2，剧本用 scroll:{to:'floor-2'} 滚过去，
     用 cameraZoom:{to:'floor-2'} 推近。id 挂在 .fl 上，位置就是"这一层"。 */
  { url: URL_POST, title: '有人见过这个QQ号吗 - 雾溪吧 - 白度贴吧', status: '完毕', html:
    '<div class="tp">' +
      '<div class="tp-title">有人见过这个QQ号吗</div>' +
      '<div class="tp-meta">只看该作者 · 1 楼 · 共 7 条回复</div>' +

      '<div class="fl" id="floor-1"><div class="fl-l"><div class="u">我</div>' +
        '<div class="lv">贴吧成长等级 2</div><div class="rank">本吧头衔 初来乍到</div>' +
        '<img src="' + AVT + 'NEWFACE-094.png"></div>' +
        '<div class="fl-r"><div class="fl-h"><b>1 楼</b> 2008-11-14 22:03<span class="lz">楼主</span></div>' +
        '<div class="fl-c">' +
          '<p>这个 QQ 号是我表姐的，574120983。</p>' +
          '<p>她上个月还在用这个号跟我聊天，每天晚上都在。</p>' +
          '<p>昨晚她还在线，今天头像就灰了。发消息也没人回。</p>' +
          '<p>有谁见过这个号，或者知道她去哪儿了吗。</p>' +
        '</div>' +
        '<div class="sig">签名档：在线</div></div></div>' +

      '<div class="fl" id="floor-2"><div class="fl-l"><div class="u">匿名</div>' +
        '<div class="lv">贴吧成长等级 1</div><div class="rank">本吧头衔 过客</div>' +
        '<img src="' + AVT + 'NEWFACE-045.png"></div>' +
        '<div class="fl-r"><div class="fl-h"><b>2 楼</b> 2008-11-14 23:47</div>' +
        '<div class="fl-c"><p>别找了，她已经不在了。</p></div>' +
        '<div class="sig">签名档：</div></div></div>' +

      '<div class="fl" id="floor-3"><div class="fl-l"><div class="u">大彪</div>' +
        '<div class="lv">贴吧成长等级 7</div><div class="rank">本吧头衔 网吧常客</div>' +
        '<img src="' + AVT + 'NEWFACE-111.png"></div>' +
        '<div class="fl-r"><div class="fl-h"><b>3 楼</b> 2008-11-14 23:49</div>' +
        '<div class="fl-c"><p>二楼别乱说话，这种事不能开玩笑。</p></div>' +
        '<div class="sig">签名档：网吧通宵中，勿扰</div></div></div>' +

      '<div class="fl"><div class="fl-l"><div class="u">匿名</div>' +
        '<div class="lv">贴吧成长等级 1</div><div class="rank">本吧头衔 过客</div>' +
        '<img src="' + AVT + 'NEWFACE-045.png"></div>' +
        '<div class="fl-r"><div class="fl-h"><b>4 楼</b> 2008-11-14 23:52</div>' +
        '<div class="fl-c"><p>我没开玩笑。你们看她头像亮过吗。</p></div>' +
        '<div class="sig">签名档：</div></div></div>' +

      '<div class="fl"><div class="fl-l"><div class="u">老吴</div>' +
        '<div class="lv">贴吧成长等级 11</div><div class="rank">本吧头衔 吧主</div>' +
        '<img src="' + AVT + 'NEWFACE-027.png"></div>' +
        '<div class="fl-r"><div class="fl-h"><b>5 楼</b> 2008-11-15 00:04</div>' +
        '<div class="fl-c"><p>这帖先锁了。有事站内信。</p></div>' +
        '<div class="sig">签名档：有事留言</div></div></div>' +
    '</div>'
  }
];

/* ---------- 桌面图标（19 个） ----------
 * 口述稿列了 21 个。现在缺的还是这三个：QQ飞车 / 卡拉兹攻略 / PPS网络电视。
 * 2026-12-11 补素材包里 QQ飞车 只有 500×500 横排字标 Logo（speed.qq.com 那行字），
 * 缩到 32px 是一团白方块，做不了桌面图标；PPS 本来就标了"未找到"；
 * 卡拉兹（卡拉赞）是魔兽里的地名，没有独立程序图标。
 * 不拿别的图标顶——宁可少三个，也不出现假图标。
 * DSC / 照片 / mp3 用 2026-12-11 补素材包里的真实关联图标（jpg 是 XP 原版 shimgvw3）。 */
var LIST = [
  ['mydoc',   'mydoc.png',         '我的文档'],
  ['wow',     'wow.svg',           '魔狩世界'],
  ['folder2', 'folder.png',        '新建文件夹(2)'],
  ['mycomp',  'mycomputer.png',    '我的电脑'],
  ['net',     'network.png',       '网上邻居'],
  ['dsc1',    'jpg.png',           'DSC01273'],
  ['recycle', 'recycle_empty.png', '回收站'],
  ['safe360', '360safe_main.png',  '361安全卫士'],
  ['dsc2',    'jpg.png',           'DSC01274'],
  ['ie',      'ie.png',            'Internet Exploror'],
  ['folder',  'folder.png',        '新建文件夹'],
  ['dialup',  'broadband.png',     '宽带连接'],
  ['qq',      'qq.png',            'OO2008'],
  ['music',   'ttplayer.png',      '千千静聆'],
  ['txt',     'textfile.png',      '新建文本文档'],
  ['mp3',     'mp3.png',           '断桥残雪.mp3'],
  ['thunder', 'thunder5.png',      '迅蕾5'],
  ['storm',   'storm.png',         '暴凤影音'],
  ['photo',   'mypictures.png',    '照片']
];

var ICONS = LIST.map(function (it, i) {
  return {
    id: 'ic-' + it[0], img: ICON + it[1], label: it[2],
    /* XP 桌面是竖着排的：一列排满再起下一列。7 行一列，19 个图标正好三列。
       数字不手写：改图标数量只动上面的 LIST。 */
    x: 8 + Math.floor(i / 7) * 86,
    y: 8 + (i % 7) * 66
  };
});

/* ---------- 窗口 ---------- */
var chatSkin = Apps.chat({ peer: PEER, me: ME });

var panelSkin = Apps.panel({
  me: ME, title: ME.name,
  groups: [
    { name: '我的好友', open: true, members: [
      /* 离线：头像灰、状态点无。整个故事的"不对"从这一行开始 */
      { key: 'xiaoyu', name: PEER.name, sig: PEER.sig, avatar: PEER.avatar, status: 'off' },
      { key: 'dabiao', name: '大彪', sig: '网吧通宵中', avatar: AV + 'NEWFACE-111.png', status: 'busy' }
    ]}
  ]
});

/* ---------- 时间线 ----------
 * 只有第一条写死 t。后面全部由游标顺延：改一个 dur，整条自动后移。
 * 三窗叠放的位置：
 *   QQ 主面板  812,20   (204×451)  → 右边缘贴住
 *   聊天窗     180,44   (562×411)  → 左边留出图标列
 *   千千静听   180,470  (286×160)  → 挂在聊天窗下方
 *   播放列表   470,470  (286×229)  → 和播放器并排，不叠在一起
 */
/* 桌面空白处的右键菜单。同一份菜单要点两次，写成常量，两处引用——
   以后想改菜单只改这一处（这就是"可定义"的意思）。 */
var DESK_MENU = [
  { label: '排列图标(I)', k: 'arrange', sub: true },
  { label: '刷新(R)',     k: 'refresh' },
  'sep',
  { label: '粘贴(P)',     k: 'paste', off: true },
  { label: '新建(W)',     k: 'new',   sub: true },
  'sep',
  { label: '属性(R)',     k: 'props' }
];

var SCRIPT = [
  /* 片头黑场 1 秒，然后开机。
     口述稿是 boot 3 + wait 1 + welcome 2 —— 引擎的 boot 自带欢迎屏，
     合并成一条 dur:6（旗 3 秒 / 黑 1 秒 / 欢迎 2 秒），画面一样，少两次硬切。 */
  { t: 0, act: 'black', dur: 1 },
  { t: 1, act: 'boot', dur: 6, logo: 3, blank: 4 },

  /* 桌面出来，看一眼。任务栏时间定在 23:47 */
  { act: 'desktop', taskbarTime: '23:47', dur: 1 },
  { act: 'icons', dur: 0.01 },          /* 舞台说明，图标是配置，不是动作 */

  /* ---------- 拨号上网：2008 年开机的第一件事 ----------
     这台机器不是"永远在线"的。双击宽带连接 → 弹表单（用户名填好、密码是点）
     → 点连接 → 「正在连接」三步走完 → 关窗 → 托盘图标亮 → 右下角气泡报速率。
     这十一秒里没有任何剧情，但观众得先看见"网是通的"，
     后面那些从网上下来的东西（搜索、贴吧、自动回复）才成立。
     另外它本身就是最好的"慢"：开机到能用，人就是得等这么久。 */
  { act: 'dbl', on: 'ic-dialup', dur: 1 },
  { act: 'wait', dur: 1 },              /* 程序启动：屏幕上只有被点蓝的图标 */
  { act: 'open', win: 'dl', dur: 0.2 },
  { act: 'wait', dur: 0.5 },            /* 看一眼：账号是存好的，直接点连接 */
  { act: 'click', on: 'dl-connect', dur: 0.7 },
  { act: 'open', win: 'dgd', dur: 0.2 },
  { act: 'dial', dur: 4.2 },            /* 三步自己走，带 Ringin.wav 拨号音 */
  { act: 'close', win: 'dgd', dur: 0.2 },
  { act: 'close', win: 'dl', dur: 0.2 },
  { act: 'net', state: 'on', dur: 0.3 }, /* 托盘那个双小屏图标亮起来 */
  { act: 'balloon', title: '宽带连接', text: '现在已连接  速度 100.0 Mbps', dur: 2.5 },

  /* 右键刷新两下（刚开机的人会这么干，没有意义，但很真） */
  { act: 'ctxMenu', x: 700, y: 500, items: DESK_MENU, pick: 'refresh', dur: 1.1 },
  { act: 'ctxMenu', x: 700, y: 500, items: DESK_MENU, pick: 'refresh', dur: 1.1 },

  /* 双击企鹅 → 主面板。这一集不用登录窗（见文件末尾"没做到的"） */
  { act: 'dbl', on: 'ic-qq', dur: 1 },
  { act: 'qqMain', dur: 1, x: 812, y: 20 },

  /* 千千静听：开窗 + 选中《断桥残雪》，先不播。
     播放器摆在右下方（窗口右侧 954 < 1024，底边 632 < 738）——
     一会儿浏览窗会从左边压过来，压不到它：这一镜要观众一直看得见"歌还在放"。
     播放列表在左边，被浏览窗压住大半，只露出下边缘——真机上就是这样。 */
  /* 千千静听：双击图标 → 一秒半的启动等待 → 窗口才出来。
     以前这里直接 openApp，窗口凭空出现，像幻灯片切页。
     等待那一秒半屏幕上什么也不发生，只有被选中的图标——这一段不能省。 */
  { act: 'dbl', on: 'ic-music', dur: 0.9 },
  { act: 'wait', dur: 1.5 },
  { act: 'openApp', app: '千千静听', song: '断桥残雪', dur: 0.3,
    x: 668, y: 472, also: [{ win: 'tl', x: 180, y: 470 }] },

  /* 双击一个已经灰掉的人 → 聊天窗照样开得出来（这才是最冷的一点） */
  { act: 'qqChat', friend: 'xiaoyu', dur: 1, x: 180, y: 44 },

  /* 播起来（歌在，人不在） */
  { act: 'playSong', song: '断桥残雪', dur: 0.01 },

  { act: 'type', on: 'chat-input', text: '在吗', send: false, dur: 1 },
  { act: 'send', on: 'chat-input', after: 'chat-input', dur: 0.5 },

  /* 四秒，没有回复。鼠标无意识地晃 */
  { act: 'wait', dur: 2 },
  { act: 'move', x: 420, y: 610, speed: 'slow', dur: 0.8 },
  { act: 'move', x: 470, y: 620, speed: 'slow', dur: 0.6 },
  { act: 'wait', dur: 0.6 },

  { act: 'type', on: 'chat-input', text: '你昨天说的那个贴吧帖子，我看了', send: false, dur: 3.4 },
  { act: 'send', on: 'chat-input', after: 'chat-input', dur: 0.5 },

  /* 她"回"了。自动回复，但头像亮着。 */
  { act: 'wait', dur: 1.2 },
  { act: 'qqReply', text: '[自动回复] 我不在，有事留言', clock: '23:47', dur: 3 },

  { act: 'type', on: 'chat-input', text: '你不是不在吗', send: false, dur: 1.6 },
  { act: 'send', on: 'chat-input', after: 'chat-input', dur: 0.5 },

  /* 去搜。先双击 IE → 等它启动 → 窗出来是白屏（IE 刚开就是白的）→ 才载入首页。
     首页那两秒半的白屏 + 状态栏"正在打开网页 http://..."，是当年上网的真实节奏：
     鼠标点完，人是能去倒杯水的。 */
  { act: 'dbl', on: 'ic-ie', dur: 0.9 },
  { act: 'wait', dur: 1.6 },
  { act: 'openApp', app: 'Internet Explorer', dur: 0.05, x: 60, y: 320 },
  { act: 'iePage', page: 'home', dur: 0.3 },
  { act: 'wait', dur: 2.4 },            /* 白屏加载 */
  { act: 'type', on: 'bd-q', text: '雾溪吧 小雨', dur: 2.4 },
  { act: 'search', dur: 0.4 },
  { act: 'wait', dur: 2.3 },            /* 结果页又是白屏加载 */

  { act: 'click', on: 'lk-post', dur: 0.7 },
  { act: 'wait', dur: 2.3 },            /* 帖子页第三次白屏加载 */

  /* 滚到一楼（那三句就是她自己的话），停一会儿 */
  { act: 'scroll', to: 'floor-1', dur: 1.6 },
  { act: 'wait', dur: 2.4 },

  /* 再滚到二楼："别找了，她已经不在了。" 23:47 —— 和任务栏同一个时间。
     at:'center' 把它摆到网页可视区正中：下一镜要推近它，
     它要是不在中间，推近之后的画面就是歪的（甚至会带上任务栏）。 */
  { act: 'scroll', to: 'floor-2', at: 'center', dur: 1.4 },
  { act: 'wait', dur: 1.2 },

  /* 推近。硬切，不缓推（2008 年没有摄影机）。
     2 楼是一整条横幅（574 宽），要整条都进画面，s 只能到 1.7；
     这时候画面下边缘会带进一条任务栏（738 以下是它），所以 dy 往上挪 41：
     画面落在 285..736，正好停在任务栏上沿。 */
  { act: 'cameraZoom', to: 'floor-2', s: 1.7, dy: -41, dur: 3 },
  { act: 'wait', dur: 0.6 },

  /* 回到聊天窗。她也"回"了同一句话。
     镜头要先拉回全景——cameraZoom 只是"插一条关键帧"，不写复位就一直是
     1.7 倍裁切，后面 13 秒全在放大里（第一版成片就是这么错的）。 */
  { act: 'cameraReset', dur: 0.01 },
  { act: 'focusWindow', window: 'chat', dur: 1 },
  { act: 'qqReply', text: '你也别找了', clock: '23:48', dur: 3 },

  { act: 'type', on: 'chat-input', text: '你是谁', send: false, dur: 1.5 },
  { act: 'send', on: 'chat-input', after: 'chat-input', dur: 0.5 },

  /* 一下。不是慢慢烂——整屏连同外壳闪一下，回来的时候已经不对了 */
  { act: 'glitch', dur: 0.6 },

  /* 她把聊天窗关了（顺手把浏览窗也关了——不是"人去楼空"，是"她先走了"）。
     两个窗一关，画面里就只剩桌面、灰掉的那个好友、和还在放的歌。 */
  { act: 'closeWindow', window: 'br', dur: 0.8 },
  { act: 'closeWindow', window: 'chat', dur: 0.8 },

  /* 只剩千千静听，歌还在播。时间跳到 23:48 */
  { act: 'desktop', taskbarTime: '23:48', dur: 1.5 },

  /* 收黑 */
  { act: 'black', dur: 1 }
];

window.defineEpisode('ep_auto', {
  title: '深夜的自动回复 · 节奏版 77 秒',
  dur: 77,
  user: '我',
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'ie.png', ICON + 'qq.png'],
  tray: [ICON + '360safe.png'],
  clock: '23:47',
  soundBase: '素材/声音/',
  garbleCharset: '◆█░■●▓▒',
  /* apps：剧本写软件名，词汇表照这里查窗口组（协议见 vocab-chat.js） */
  apps: {
    '千千静听': { win: 'tt', also: [{ win: 'tl', dy: 170 }], tt: true },
    'Internet Explorer': { win: 'br' }
  },
  /* 网页短名 → url（iePage/page 用） */
  pageUrl: { home: URL_HOME, result: URL_RES, post: URL_POST },
  windows: {
    chat: chatSkin,
    qq: panelSkin,
    br: Apps.browser({ pages: PAGES, title: 'Internet Exploror' }),
    tt: Apps.ttplayer({}),
    tl: Apps.ttlist({}),
    /* 拨号两扇窗：先「连接 宽带连接」（用户名密码表单），点连接后换
       「正在连接 宽带连接」（三步）。用户名用原片那只号，当年的宽带账号就长这样。 */
    dl: Apps.dial({ user: 'ad57281394' }),
    dgd: Apps.dialing({})
  },
  chat: {
    win: 'chat', msgs: 'chat-msgs', input: 'chat-input', send: 'chat-send',
    names: { me: ME.name, peer: PEER.name },
    history: []
  },
  browser: {
    win: 'br', urlField: 'br-url', titleSlot: 'br-ttext',
    statusSlot: 'br-status', backSlot: 'br-back', fwdSlot: 'br-fwd',
    loadDelay: 2.5, home: URL_HOME
  },
  pages: (function () {
    var m = {};
    PAGES.forEach(function (p) { m[p.url] = { title: p.title, status: p.status }; });
    return m;
  })(),
  script: SCRIPT,
  camera: [],
  /* 关键帧。t 是按"时刻表"（window.__acts()）对出来的，不是手估的：
     改任何一段 dur，重新跑一次 __acts 再对一遍这几个数。
     推近那一帧不在这儿——镜头是后期裁切，出片模式看不见（见 tools/shotcam.js）。 */
  shots: [
    { t: 0.5,  name: 'a_black' },
    { t: 3.0,  name: 'b_boot' },
    { t: 7.6,  name: 'c_desktop' },
    { t: 10.6, name: 'd_dial_form' },     /* 连接 宽带连接：账号密码表单 */
    { t: 13.2, name: 'e_dialing' },       /* 正在连接：三步走到一半 */
    { t: 17.6, name: 'f_connected' },     /* 托盘亮 + "现在已连接 100.0 Mbps" */
    { t: 19.8, name: 'g_ctxmenu' },
    { t: 23.0, name: 'h_qqmain' },
    { t: 26.5, name: 'i_three' },         /* 三窗叠放 */
    { t: 28.8, name: 'j_chat' },
    { t: 39.5, name: 'k_reply' },         /* 自动回复 */
    { t: 46.6, name: 'l_loading' },       /* IE 白屏 + "正在打开网页" */
    { t: 53.4, name: 'm_search' },        /* 搜索结果页 */
    { t: 57.0, name: 'n_floor1' },
    { t: 61.2, name: 'o_floor2' },
    { t: 75.0, name: 'p_end' }
  ]
});

/* ---------- 口述稿里没做到的，记在这里，别装作做到了 ----------
 *
 * 1) qqLogin（登录窗）
 *    引擎没有 OO2008 登录窗这套皮肤。做一个要按 412×293 的原图重绘，
 *    又要处理"账号下拉 / 密码 / 自动登录 / 登录中"四态，是独立一块活。
 *    这一集的处理：不演登录，双击企鹅直接出主面板（真机上勾了"自动登录"
 *    就是这个表现）。要补的话应该是 engine/apps.js 里加 Apps.qqLogin()。
 *
 * 2) cameraZoom 与 CAMERA 表重复
 *    口述稿自己也注了"二选一"。这里只用 cameraZoom 动词（当场插关键帧），
 *    CAMERA 留空——一条镜头只有一个来源，不会两边打架。
 *
 * 3) avatarOnline（头像亮起来）
 *    引擎的聊天记录只有"谁发的"，没有"头像状态"。这一集没做；
 *    真要做是 apps.js 里给 .msg 加一个在线/灰态。
 *
 * 4) 21 个图标 → 18 个
 *    QQ飞车 / 卡拉兹攻略 / PPS网络电视 / 魔兽插件 没有真实图标，已去掉。
 */
})();
