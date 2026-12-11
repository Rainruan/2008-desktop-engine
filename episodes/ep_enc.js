/* ============================================================
 * 特辑：编码（encoding switch）· 框架验证
 *
 * 只验一件事，但它是这套片子最核心的一击：
 *   IE → 查看 → 编码 → Unicode(UTF-8)
 *
 * 同一个开关按下去：
 *   正常世界的字  →  全部烂成乱码
 *   "那边"的字    →  变回可读
 *
 * 乱码不是随机符号，是真实的字节错位（UTF-8 按 GBK 读），
 * 所以数字、英文、IP 地址在两种编码下都清清楚楚——
 * 这一点是观众信"这是真乱码"的唯一凭据，见 engine/desktop.js 的 moji()。
 *
 * 网页这边不用标任何东西——页面里的每个字都会跟着翻。
 * 只有"那边"发的那几段要标：在任意祖先上写 data-enc="rev"，
 * 这一段就反过来（GB2312 下是乱码，切 UTF-8 才读得出来）。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';
var AV   = 'assets/icons/';

var ME   = { name: '阿哲', avatar: AV + 'av_me.png', level: '☀ ☀ ☀', sig: '在线' };

var URL_BOARD = 'http://tieba.baidu.com/f?kw=%CE%ED%CF%AA';
var URL_POST  = 'http://tieba.baidu.com/p/10420833';

/* ---------- 网页 ---------- */
var PAGES = [
  /* —— 雾溪吧 · 帖子列表（5:44 那一拍：整页翻过来，只有一条变清楚）—— */
  { url: URL_BOARD, title: '雾溪吧 - 白度贴吧', status: '完毕', html:
    '<div class="tb">' +
      '<div class="tb-head"><span class="tb-name">雾溪吧<small>关注 1,204 · 帖子 8,331</small></span>' +
        '<span class="tb-post">发新帖</span></div>' +
      '<div class="tb-nav"><b>看帖</b><a>精品区</a><a>吧务</a><a>相册</a><a>投票</a></div>' +
      '<div class="tb-main">' +
        '<div class="tb-list">' +
          '<div class="tb-row top"><span class="c1"><span class="tag">[置顶]</span>吧规：新人必看</span>' +
            '<span class="c2">吧主</span><span class="c3">214</span><span class="c4">06-01 09:12</span></div>' +
          /* 这一行是"那边"发的：整行标 rev，GB2312 下是乱码，
             切到 UTF-8 才显出「你们看见我了吗」。
             IP 是数字，哪种编码下都清清楚楚——这正是观众信它是真乱码的原因。 */
          '<div class="tb-row" data-enc="rev"><span class="c1"><a id="lk-post" data-href="' + URL_POST + '">' +
            '你们看见我了吗</a></span>' +
            '<span class="c2">221.10.77.134</span><span class="c3">0</span>' +
            '<span class="c4">06-07 21:07</span></div>' +
          '<div class="tb-row"><span class="c1"><a>高考完了，县城哪里有网吧通宵</a></span>' +
            '<span class="c2">大彪</span><span class="c3">38</span><span class="c4">06-07 19:52</span></div>' +
          '<div class="tb-row"><span class="c1"><a>家里电脑中病毒了，OO 一直弹广告</a></span>' +
            '<span class="c2">老吴</span><span class="c3">9</span><span class="c4">06-07 18:30</span></div>' +
          '<div class="tb-row"><span class="c1"><a>东街那家音像店还在吗</a></span>' +
            '<span class="c2">阿辉</span><span class="c3">4</span><span class="c4">06-07 17:11</span></div>' +
          '<div class="tb-row"><span class="c1"><a>县一中门口新开了家奶茶店</a></span>' +
            '<span class="c2">路人甲</span><span class="c3">21</span><span class="c4">06-07 15:48</span></div>' +
          '<div class="tb-row"><span class="c1"><a>求一张雾溪老桥的照片</a></span>' +
            '<span class="c2">阿辉</span><span class="c3">7</span><span class="c4">06-07 14:20</span></div>' +
          '<div class="tb-row"><span class="c1"><a>有谁知道东街那家照相馆搬哪去了</a></span>' +
            '<span class="c2">路人甲</span><span class="c3">3</span><span class="c4">06-07 13:02</span></div>' +
          '<div class="tb-row"><span class="c1"><a>收一台二手 MP3，能用的</a></span>' +
            '<span class="c2">大彪</span><span class="c3">15</span><span class="c4">06-07 11:37</span></div>' +
          '<div class="tb-row"><span class="c1"><a>吧里有没有人一起去上网</a></span>' +
            '<span class="c2">小满</span><span class="c3">26</span><span class="c4">06-07 10:05</span></div>' +
          '<div class="tb-page">上一页 1 2 3 4 下一页</div>' +
        '</div>' +
        '<div class="tb-side">' +
          '<div class="box"><h5>吧主</h5><p><a>老吴</a> <a>雾溪一霸</a></p></div>' +
          '<div class="box"><h5>小吧主</h5><p><a>大彪</a> <a>阿辉</a></p></div>' +
          '<div class="box"><h5>本吧公告</h5><p>夜间 2:00–5:00 服务器维护，偶有无法访问。</p></div>' +
        '</div>' +
      '</div>' +
    '</div>'
  },

  /* —— 帖子详情：三层正常，第四层是从"那边"发上来的 ——
     整页塞进 430 高的视窗（不滚动）：这一集是"读网页"，不需要翻页动作。
     楼层只留 头像+用户名 / 楼层号+时间 / 正文，跟 2008 贴吧的窄屏版式一致。 */
  { url: URL_POST, title: '雾溪吧 - 白度贴吧', status: '完毕', html:
    '<div class="tp">' +
      '<div class="tp-title">【求助】最近到底怎么了，好几个人不见</div>' +
      '<div class="tp-meta">只看该作者 · 1 楼 · 共 4 条回复</div>' +

      '<div class="fl"><div class="fl-l"><div class="u">雾溪小妖精</div>' +
        '<img src="' + AV + 'av_peer.png"></div>' +
        '<div class="fl-r"><div class="fl-h"><b>1 楼</b> 2008-06-07 20:14<span class="lz">楼主</span></div>' +
        '<div class="fl-c"><p>六月三号到今天，县里走了四个人了。</p>' +
          '<p>都是我认识的人。两个是同学，一个是我家楼下的。</p></div>' +
        '<div class="sig">签名档：今天也要开心</div></div></div>' +

      '<div class="fl"><div class="fl-l"><div class="u">大彪</div>' +
        '<img src="' + AV + 'av_biao.png"></div>' +
        '<div class="fl-r"><div class="fl-h"><b>2 楼</b> 2008-06-07 20:31</div>' +
        '<div class="fl-c"><p>别乱说，我昨天晚上还看见他们了。</p></div></div></div>' +

      '<div class="fl"><div class="fl-l"><div class="u">老吴</div>' +
        '<img src="' + AV + 'av_wu.png"></div>' +
        '<div class="fl-r"><div class="fl-h"><b>3 楼</b> 2008-06-07 20:48</div>' +
        '<div class="fl-c"><p>这个帖子先留着，别删。有事留言。</p></div></div></div>' +

      /* 四楼：整层标 rev。GB2312 下是乱码，切 UTF-8 才读出字来。
         用户名是 IP（数字不吃编码），所以两种编码下它都清清楚楚——
         这就是"发帖的人不属于这个世界"的证据。 */
      '<div class="fl" id="f4" data-enc="rev"><div class="fl-l"><div class="u">221.10.77.134</div>' +
        '<img src="' + AV + 'av_g4.png"></div>' +
        '<div class="fl-r"><div class="fl-h"><b>4 楼</b> 2008-06-07 21:07</div>' +
        '<div class="fl-c"><p id="p5">我在雾里。你们看见我了吗。</p>' +
          '<p id="p6">这里很好，街上没有人，店都开着。</p>' +
          '<p id="p7">—— 你们那边，天黑了吗。</p></div></div></div>' +
    '</div>'
  }
];

/* ---------- 时间轴 ---------- */
var SCRIPT = [
  { t: -1,   act: 'open',  win: 'qq', x: 812, y: 24 },

  /* 打开浏览器，落到吧列表 */
  { t: 1.2,  act: 'dbl',   on: 'ic-ie' },
  { t: 1.35, act: 'open',  win: 'br', x: 300, y: 60 },
  { t: 2.6,  act: 'drag',  win: 'br', dur: 1.0, to: { x: 168, y: 92 } },

  /* 第一拍：就在吧列表上把编码切过去。
     查 查看 → 编码 → Unicode(UTF-8)，三下都是真点菜单，鼠标轨迹看得见 */
  { t: 5.4,  act: 'click', on: 'ie-m-view' },
  { t: 7.8,  act: 'click', on: 'ie-mi-enc' },
  { t: 10.0, act: 'click', on: 'ie-mi-utf8' },

  /* 整页翻过来：正常帖子全烂，只有 221.10.77.134 那条变成可读的「你们看见我了吗」。
     真实 IE 换编码一声不响，这里不加任何音效。 */

  /* 点进那条帖子 */
  { t: 14.2, act: 'click', on: 'lk-post' },

  /* 停机读字，然后切回 GB2312——世界复原，四楼重新变成乱码 */
  { t: 30.0, act: 'click', on: 'ie-m-view' },
  { t: 32.4, act: 'click', on: 'ie-mi-enc' },
  { t: 34.4, act: 'click', on: 'ie-mi-gbk' },

  /* 收尾：网页恢复正常了，但浏览器自己开始坏。
     注意顺序——先是窗口外壳（标题栏/菜单/地址栏/状态栏）一个字一个字烂掉，
     再是桌面图标和"开始"；时钟 21:44 和 IP 一样是数字，永远不烂。
     拉回全景就是为了让观众看清"这台机器整个都不对了"。 */
  { t: 37.4, act: 'skin', win: 'br', mode: 'moji', dur: 0.45, spread: 2.0, seed: 4177 },
  { t: 40.2, act: 'skin', win: 'desk', mode: 'moji', dur: 0.4, spread: 1.2, seed: 913 },
  { t: 41.0, act: 'skin', win: 'qq', mode: 'moji', dur: 0.3, spread: 0.9, seed: 77 }
];

/* ---------- 镜头 ---------- */
var CAMERA = [
  { t: 0,    s: 1,    cx: 512, cy: 384 },
  { t: 2.2,  s: 1,    cx: 512, cy: 384 },
  /* 硬切一次到位。以前是 1.44 慢慢推到 1.62，那是电影的动作；
     2008 年的录屏就是"啪"一下。所以 4.8 直接给到最终景别。 */
  { t: 4.8,  s: 1.62, follow: 'br', dx: -6, dy: -56 },    /* 推到菜单上，看清"编码"这一栏（标题栏不切） */
  { t: 11.8, s: 1.62, follow: 'br', dx: -6, dy: -56 },
  { t: 13.0, s: 1.40, follow: 'br', dy: -12 },                      /* 拉开，看整页烂掉、只剩一条清楚 */
  { t: 15.6, s: 1.40, follow: 'br', dy: -12 },
  { t: 17.6, s: 2.30, on: 'f4', dx: -64, dy: -108 },                  /* 落到四楼那一层 */
  { t: 29.6, s: 2.30, on: 'f4', dx: -64, dy: -108 },
  { t: 31.0, s: 1.62, follow: 'br', dx: -6, dy: -56 },    /* 回去点菜单 */
  { t: 34.2, s: 1.62, follow: 'br', dx: -6, dy: -56 },
  { t: 35.8, s: 2.30, on: 'f4', dx: -64, dy: -108 },                  /* 回到四楼：它又变成乱码了 */
  { t: 38.2, s: 2.30, on: 'f4', dx: -64, dy: -108 },                  /* 先定住，让外壳开始烂 */
  { t: 40.2, s: 1.00, cx: 512, cy: 384 },       /* 再慢慢拉回全景，露出整台机器 */
  { t: 42.0, s: 1.00, cx: 512, cy: 384 }
];

/* ---------- 桌面 ---------- */
var ICONS = DESK.kit('student_boy', {
  files: ['folder', 'mp3', 'avi'],
  label: { folder: '新建文件夹', mp3: '晴天.mp3', avi: '电影.rmvb' }
});

/* pageH 把网页可视区抬到 430（默认 252）：这一集大半时间是"读网页"，
   太矮的视窗塞不下四层楼，镜头也没法推。真机 1024×768 上 IE 本来也更大。 */
var browserSkin = Apps.browser({ pages: PAGES, title: 'Internet Explorer', pageH: 430 });
var panelSkin = Apps.panel({
  me: ME, title: '381722046',
  groups: [
    { name: '我的好友', open: true, members: [
      { key: 'dabiao', name: '大彪', sig: '网吧通宵中', avatar: AV + 'av_biao.png', status: 'busy' },
      { key: 'laowu',  name: '老吴', sig: '有事留言',   avatar: AV + 'av_wu.png',   status: 'leave' }
    ]}
  ]
});

window.defineEpisode('ep_enc', {
  title: '特辑 · 编码（框架验证）',
  dur: 43,
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'ie.png', ICON + 'qq.png'],
  tray: [ICON + 'st_online.png', ICON + 'qq.png'],
  clock: '21:44',
  soundBase: '素材/声音/',
  garbleCharset: '◆█░■●▓▒',
  windows: {
    br: browserSkin,
    qq: panelSkin
  },
  browser: {
    win: 'br', urlField: 'br-url', titleSlot: 'br-ttext',
    statusSlot: 'br-status', backSlot: 'br-back', fwdSlot: 'br-fwd',
    loadDelay: 0.45, home: URL_BOARD
  },
  pages: (function () {
    var m = {};
    PAGES.forEach(function (p) { m[p.url] = { title: p.title, status: p.status }; });
    return m;
  })(),
  script: SCRIPT,
  camera: CAMERA,
  shots: [
    { t: 4.2,  name: 'a_board' },
    { t: 6.4,  name: 'b_menu_view' },
    { t: 9.4,  name: 'c_menu_enc' },
    { t: 12.6, name: 'd_board_flipped' },
    { t: 20.0, name: 'e_post_flipped' },
    { t: 26.0, name: 'f_floor4' },
    { t: 38.5, name: 'g_back' },
    { t: 41.8, name: 'h_rotten' }     /* 全景：只剩时钟和 IP 是清楚的 */
  ]
});
})();
