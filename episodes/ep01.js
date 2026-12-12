/* ============================================================
 * 第 01 集 ·《千禧网络怪谈 第一期》· 原片还原 · 428 秒
 *
 * 依据（唯一权威，不另编）：
 *   参考资料/第一集原片提取-2026-12-10/00-文档/
 *     千禧网络怪谈第一期-完整剧本-shots.json   244 条，t=0 … 426
 *   人类可读版：剧本/第01集-逐条数据.md（由 tools/dump-shots.js 直出）
 *
 * 四条铁律（上一次被骂就是因为破了第 1、2 条）：
 *   1. 原片是纯录屏，零运镜 —— 全片 s:1，本文件没有推近/摇移。
 *      以前那张 CAMERA 是我按"像电影"加的，十几次硬切推近，原片一次都没有。
 *   2. 时间点只认 244 条里的 t。每条动作注释里的 t= 就是原片那一刻。
 *   3. 音乐归后期：本文件只写 歌名/歌手/歌长 三个字段，引擎不出一个音乐采样。
 *   4. 台词、网址、QQ 号、时间戳、贴吧楼层全部来自 244 条，不自创人物与剧情。
 *
 * 原片结构（六段）：
 *   ① 00:00–00:08  开机 → 欢迎 → 空桌面 → 22 个图标
 *   ② 00:08–00:34  右键 → 360 气泡 → 宽带拨号三段 → QQ 登录
 *   ③ 00:34–00:55  QQ 主面板 → 小雨聊天窗（翻旧消息，全片唯一的"甜"）
 *   ④ 00:55–01:57  千千静听 → 17137 门户 → 飞车结婚新闻 → 回 QQ 喊她
 *   ⑤ 01:57–03:24  百度魔界世界吧 → 贴吧 → 暗影之月帖（他回帖）→ 新浪 → 雾溪失踪
 *   ⑥ 03:24–07:08  记事本《小雨》→ 百度"雾溪 失踪"→ 雾溪吧 → 12 楼 → 自动回复五连
 *                  → 屏保 → 11:40 乱码刷屏 17 批 → 仿冒链接 → 黑屏
 *
 * 已知差距（写在这里，不藏）：
 *   · 原片 00:06–00:08 图标是淡入的，引擎在开机硬切那一刻就把图标全画出来，没有淡入。
 *   · QQ飞车 / PPS网络电视 / 魔兽插件 / 卡拉兹攻略 四个图标没有真图标文件，
 *     暂用 qqgame / qqtv / wow / folder 顶着（素材缺口，等小张补）。
 *   · 贴吧"发帖"靠切到同一帖的下一个分页（&pn=）表现：他的楼层确实在这一刻出现，
 *     但没有真做一次"表单提交 → 跳转"的往返。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';
var AV   = 'assets/avatars/';

/* ---------- 歌名（本集唯一一处） ----------
 * 原片：00:55 千千静听 放《小酒窝》，00:58 切到《坏女孩》，一直放到 06:34 屏保。
 * 音乐由后期贴，引擎不出采样。换歌只改这三行。 */
var 歌名 = '坏女孩';
var 歌手 = '徐良&小凌';
var 歌长 = 242;                    /* 04:02，原片播放列表里写的数 */

/* ---------- 人 ---------- */
var ME = { name: '夜猫', qq: '381722046', avatar: AV + 'NEWFACE-094.png',
           level: '★23', sig: '在线' };
var XY = { name: '小雨', qq: '574120983', avatar: AV + 'NEWFACE-088.png',
           /* 她全片都是离线：主面板头像是灰的，聊天窗口的头像也得是灰的。
              以前只给面板加了 .off，聊天窗照彩色画，同一部片里两个状态，一眼就露。 */
           status: 'off',
           sig: '一个人的狂欢，一群人的寂寞' };
var AK = { name: '阿凯', qq: '290341177', avatar: AV + 'NEWFACE-041.png',
           sig: '今晚卡拉兹 谁来' };

/* ---------- 桌面：22 个图标（原片 t=8 逐个报出来的那 22 个，顺序照旧） ---------- */
var LIST = [
  ['mydoc',   'mydoc.png',         '我的文档'],
  ['wow',     'wow.svg',           '魔兽世界'],
  ['newf2',   'folder.png',        '新建文件夹 (2)'],
  ['mycomp',  'mycomputer.png',    '我的电脑'],
  ['qqspeed', 'qqgame.png',        'QQ飞车'],
  ['kalaz',   'folder.png',        '卡拉兹攻略'],
  ['net',     'network.png',       '网上邻居'],
  ['pps',     'qqtv.png',          'PPS网络电视'],
  ['dsc73',   'jpg.png',           'DSC01273'],
  ['recycle', 'recycle_empty.png', '回收站'],
  ['safe',    '360safe.png',       '360安全卫士'],
  ['dsc74',   'jpg.png',           'DSC01274'],
  ['ie',      'ie.png',            'Internet Explorer'],
  ['newf',    'folder.png',        '新建文件夹'],
  ['dial',    'broadband.png',     '宽带连接'],
  ['qq',      'qq.png',            '腾讯QQ'],
  ['wowadd',  'wow.svg',           '魔兽插件'],
  ['music',   'ttplayer.png',      '千千静听'],
  ['txt',     'textfile.png',      '新建文本文档'],
  ['thunder', 'thunder5.png',      '迅雷5'],
  ['storm',   'storm.png',         '暴风影音'],
  ['photo',   'mypictures.png',    '照片']
];
/* 1024×768：竖着排队，排满一列再起第二列 → 每列 11 个 */
var ICONS = LIST.map(function (it, i) {
  var col = (i < 11) ? 0 : 1;
  var row = (i < 11) ? i : i - 11;
  return { id: 'ic-' + it[0], img: ICON + it[1], label: it[2],
           x: 8 + col * 84, y: 8 + row * 62 };
});

/* ---------- 千千静听：原片的真实歌单（t=55 与 t=359 报的是同一份） ---------- */
var SONGS = [
  { a: '许嵩',          n: '有何不可',   d: 241 },
  { a: '林俊杰',        n: '小酒窝',     d: 217 },
  { a: '徐良&小凌',     n: '坏女孩',     d: 242 },
  { a: '潘玮柏&张韶涵', n: '快乐崇拜',   d: 205 },
  { a: '萧亚轩',        n: '爱的主打歌', d: 286 },
  { a: '许嵩&莫诗旎',   n: '你若成风',   d: 221 }
];
/* 原片 t=359 那一屏的歌词秀只有一行「正在下载歌词...」——
   这台机器从来没联上歌词服务器。所以这里就只写这一行，
   不是"省略"，原片里就长这样。 */
var LRC = [{ t: 0, text: '正在下载歌词...' }];

/* ---------- 网页 ----------
 * 2008 年的 IE6/7：宋体 12px、蓝链接、土表格。每一页的字都是从 244 条抄的。 */
var S = "font:12px/18px SimSun,'宋体',serif;color:#000;";
var A = 'color:#0000cc;text-decoration:underline;cursor:pointer;';

/* 页面里的链接必须带 data-href：引擎的 click 靠它决定"点完去哪儿"
   （只写 style 的 <a> 点了什么都不会发生——第一版全片就卡在这一条上）。 */
function link(id, text, href, extra) {
  return '<a id="' + id + '"' + (href ? ' data-href="' + href + '"' : '') +
         ' style="' + A + (extra || '') + '">' + text + '</a>';
}

/* ---- 17137 门户首页（t=67，原片只记"链接密集，未逐条抄录"） ---- */
var URL_17137 = 'http://www.17137.com/';
var URL_NEWS  = 'http://news.17137.com/content/2008-11-21/20081121093012345.shtml';

/* 这一集要打开的每一页。常量写在一处，剧本里的 go / 链接的 data-href
   都从这里取——网址写错一个字，观众看到的就是一页空白。 */
var URL_BAIDU    = 'http://www.baidoo.com/';
var URL_BAIDU1   = 'http://www.baidoo.com/s?wd=%C4%A7%BD%E7%CA%C0%BD%E7%B0%C9';
var URL_BAIDU2   = 'http://www.baidoo.com/s?wd=%CE%ED%CF%AA+%CA%A7%D7%D9';
var URL_TIEBA1   = 'http://tieba.baidu.com/f?kw=%C4%A7%BD%E7%CA%C0%BD%E7';
var URL_POST_A   = 'http://tieba.baidu.com/f?kz=518102395';
var URL_POST_B   = 'http://tieba.baidu.com/f?kz=518102395&pn=1';
var URL_POST_C   = 'http://tieba.baidu.com/f?kz=518102395&pn=2';
var URL_SINA     = 'http://news.xinlang.com.cn/';
var URL_SINA_ART = 'http://news.xinlang.com.cn/s/2008-11-21/091216620437.shtml';
var URL_TWUXI    = 'http://tieba.baidu.com/f?kw=%CE%ED%CF%AA';
var URL_WPOST    = 'http://tieba.baidu.com/f?kz=518047213';

var PG_17137 =
  '<div style="' + S + 'background:#fff">' +
    '<div style="background:#ffcc00;padding:6px 10px;border-bottom:2px solid #e89400">' +
      '<span style="font:bold 20px/24px SimSun,serif;color:#d40000">17137</span>' +
      '<span style="color:#7a4b00;margin-left:6px">.com　中国网游第一门户</span>' +
      '<span style="float:right;color:#5a3a00;padding-top:6px">' +
        '首页 | 新闻 | 新游 | 论坛 | 博客 | 视频 | 下载</span>' +
    '</div>' +
    '<div style="background:#f5f5f5;border-bottom:1px solid #ccc;padding:3px 10px;color:#333">' +
      '首页　新闻中心　网游资料　新游频道　网页游戏　单机游戏　电视游戏　小游戏　社区</div>' +
    '<div style="display:flex;padding:8px 10px;gap:10px">' +
      '<div style="flex:1.6">' +
        '<div style="border:1px solid #ddd;padding:6px 8px">' +
          '<div style="font:bold 15px/20px SimSun,serif;color:#d40000">' +
            link('lk-qqfc', '《QQ飞车》告别单身新版上线 情侣系统正式开放', URL_NEWS) + '</div>' +
          '<div style="color:#666;margin-top:3px">2008-11-21 09:30　来源：17137.com　作者：小鱼</div>' +
          '<div style="color:#333;margin-top:6px">' +
            '腾迅旗下休闲竞速网游《QQ飞车》今日迎来"告别单身"版本更新。新版本最大的亮点是' +
            '全新的情侣系统：两名互为好友的玩家，从今天起可以在游戏中正式"结婚"了。</div>' +
        '</div>' +
        '<div style="margin-top:6px;line-height:20px">' +
          '· <a style="' + A + '">魔兽世界巫妖王之怒 国服何时开</a><br>' +
          '· <a style="' + A + '">年末网游大作 谁与争锋</a><br>' +
          '· <a style="' + A + '">虚拟货币交易征 20% 个税 玩家怎么看</a><br>' +
          '· <a style="' + A + '">三十张最传神的 Cosplay</a><br>' +
          '· <a style="' + A + '">QQ飞车漂移技巧大全（新手必看）</a>' +
        '</div>' +
      '</div>' +
      '<div style="width:220px">' +
        '<div style="border:1px solid #ddd">' +
          '<div style="background:#eef4ff;padding:3px 6px;color:#003399;font-weight:bold">新闻排行</div>' +
          '<div style="padding:5px 6px;line-height:19px;color:#333">' +
            '1. 魔兽世界巫妖王之怒国服何时开<br>' +
            '2. 虚拟货币交易征20%个税<br>' +
            '3. QQ飞车告别单身新版上线<br>' +
            '4. 年末网游大作谁与争锋<br>' +
            '5. 三十张最传神的Cosplay' +
          '</div>' +
        '</div>' +
        '<div style="border:1px solid #ddd;margin-top:6px;padding:6px">' +
          '<div style="color:#d40000;font-weight:bold">新游期待榜</div>' +
          '<div style="line-height:19px;color:#333;margin-top:3px">' +
            '剑网3　永恒之塔<br>巫妖王之怒　星尘传说</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div style="border-top:1px solid #ccc;padding:4px 10px;color:#888">' +
      '关于我们 | 广告服务 | 联系方式 | 招聘信息　©2008 17137.com</div>' +
  '</div>';

/* ---- 17137 新闻正文（t=74–77） ---- */
var PG_NEWS =
  '<div style="' + S + 'background:#fff">' +
    '<div style="background:#ffcc00;padding:5px 10px;border-bottom:2px solid #e89400">' +
      '<span style="font:bold 18px/22px SimSun,serif;color:#d40000">17137</span>' +
      '<span style="color:#7a4b00;margin-left:6px">.COM 新闻中心</span></div>' +
    '<div style="background:#f5f5f5;border-bottom:1px solid #ccc;padding:3px 10px;color:#333">' +
      '17137首页　新闻　新游　论坛　博客　视频　下载</div>' +
    '<div style="padding:10px 14px">' +
      '<div style="font:bold 18px/24px SimSun,serif;text-align:center">' +
        '《QQ飞车》告别单身新版上线 情侣系统正式开放</div>' +
      '<div style="text-align:center;color:#666;margin:6px 0 10px">' +
        '2008-11-21 09:30　来源：17137.com　作者：小鱼</div>' +
      '<div style="line-height:21px;color:#000">' +
        '<p style="margin:0 0 8px">腾迅旗下休闲竞速网游《QQ飞车》今日迎来"告别单身"版本更新。' +
          '新版本最大的亮点是全新的情侣系统：两名互为好友的玩家，从今天起可以在游戏中正式"结婚"了。</p>' +
        '<p style="margin:0 0 8px;color:#d40000;font-weight:bold">游戏里也能结婚</p>' +
        '<p style="margin:0 0 8px">据官方介绍，满足条件的男女玩家可以向对方发出求婚邀请，' +
          '对方同意后即可前往"爱情教堂"登记，系统会为两人颁发专属的结婚证书和情侣戒指，' +
          '并在全服公告祝福。</p>' +
        '<div style="border:1px solid #ccc;background:#0b1a3a;color:#9fc3ff;height:120px;' +
          'display:flex;align-items:center;justify-content:center;margin:8px 0">' +
          '［游戏截图］爱情教堂 · 爱情教堂内景</div>' +
        '<p style="margin:0 0 8px;color:#333">据悉，本次更新还加入了双人坐骑、情侣任务与' +
          '情侣专属赛道。已经结婚的玩家在比赛中会获得额外的亲密度加成。</p>' +
      '</div>' +
      '<div style="border-top:1px dashed #ccc;margin-top:10px;padding-top:6px;color:#333;line-height:19px">' +
        '<b>相关新闻：</b><br>' +
        '<a style="' + A + '">QQ飞车新赛车曝光 全新外观抢先看</a>　' +
        '<a style="' + A + '">QQ飞车S联赛冬季赛报名开始</a><br>' +
        '<a style="' + A + '">QQ飞车漂移技巧大全（新手必看）</a>　' +
        '<a style="' + A + '">玩家自制 QQ飞车婚礼视频</a>' +
      '</div>' +
    '</div>' +
  '</div>';

/* 2008 真 logo：百度熊掌 GIF 是 Wayback 原始素材，新浪 sina.com.cn 从存档渲染图裁出。
   这是用户铁律"用真素材、不猜画"的落点——logo 用真图，正文仍代码渲染。 */
var LOGO_BAIDU = 'assets/logo-baidu-2008.gif';
var LOGO_SINA  = 'assets/logo-sina-2008.png';

/* ---- 百度首页（t=117 地址栏 www.baidoo.com） ---- */
var PG_BAIDU =
  '<div style="' + S + 'background:#fff;text-align:center;padding-top:60px">' +
    '<div style="text-align:center"><img src="' + LOGO_BAIDU + '" style="width:270px;height:81px;image-rendering:auto"></div>' +
    '<div style="margin:16px auto 0;width:420px;border:2px solid #7f9db9;display:flex">' +
      '<div id="bd-q" style="flex:1;padding:3px 6px;text-align:left;min-height:20px"></div>' +
      '<div id="bd-go" style="width:78px;background:#eef4ff;border-left:1px solid #7f9db9;' +
        'line-height:22px;color:#003399">白度一下</div>' +
    '</div>' +
    '<div style="margin-top:10px;color:#333">' +
      '<a style="' + A + '">新闻</a>　<a style="' + A + '">网页</a>　' +
      '<a style="' + A + '">贴吧</a>　<a style="' + A + '">知道</a>　' +
      '<a style="' + A + '">MP3</a>　<a style="' + A + '">图片</a></div>' +
    '<div style="margin-top:80px;color:#888">©2008 Baiduu</div>' +
  '</div>';

/* ---- 百度搜索结果（t=124 / t=214，两套结果共用一套排版） ---- */
function baiduResults(q, count, items, related) {
  var rows = items.map(function (r, i) {
    return '<div style="margin-bottom:14px">' +
      '<div style="font:16px/22px SimSun,serif">' + link(r.id || ('lk-r' + i), r.t, r.href) + '</div>' +
      '<div style="color:#333;line-height:19px;margin-top:2px">' + r.d + '</div>' +
      '<div style="color:#008000;line-height:18px">' + r.u +
        '　<span style="color:#666">' + r.m + ' - <a style="' + A + '">百度快照</a></span></div>' +
      '</div>';
  }).join('');
  return '<div style="' + S + 'background:#fff;padding:0 0 10px">' +
    '<div style="border-bottom:1px solid #ccc;padding:6px 10px;display:flex;align-items:center;gap:8px">' +
      '<img src="' + LOGO_BAIDU + '" style="width:100px;height:30px">' +
      '<div style="flex:1;border:1px solid #7f9db9;padding:3px 6px;max-width:380px">' + q + '</div>' +
      '<div style="border:1px solid #7f9db9;background:#eef4ff;padding:3px 12px">白度一下</div>' +
    '</div>' +
    '<div style="padding:4px 10px;color:#666">白度一下，找到相关网页约 ' + count +
      ' 篇，用时 0.001 秒</div>' +
    '<div style="padding:0 10px">' + rows + '</div>' +
    '<div style="padding:6px 10px;border-top:1px dashed #ccc;color:#333">' +
      '<b>相关搜索：</b>' + related.join('　') + '</div>' +
    '<div style="padding:4px 10px;color:#888">©2008 Baidu 使用百度前必读</div>' +
  '</div>';
}

var PG_BAIDU_1 = baiduResults('魔界世界吧', '1,860,000', [
  { t: '魔界世界_百度百科', m: '2008-11-02',
    d: '《魔界世界》是一款大型多人在线角色扮演游戏，玩家可以在游戏中扮演联盟或部落的一员……',
    u: 'baike.baidu.com/view/2208.htm　48K' },
  { t: '魔界世界中国官方网站', m: '2008-11-20',
    d: '魔界世界 新闻公告 游戏资料 下载中心 账号管理 客服中心……',
    u: 'www.mojie-china.com.cn/　22K' },
  { t: '魔界世界吧_百度贴吧', m: '2008-11-21', id: 'lk-tieba1', href: URL_TIEBA1,
    d: '魔界世界吧 主题数：1250873 帖子数：19870211 魔界世界吧吧规 今晚卡拉兹又灭了 求个靠谱的MT……',
    u: 'tieba.baidu.com/f?kw=……' },
  { t: '17137魔界世界专区_网游频道', m: '2008-11-21',
    d: '魔界世界专区 卡拉兹攻略 职业心得 插件下载 截图壁纸……',
    u: 'www.17137.com/　31K' }
], ['魔界世界', '魔界世界吧', '卡拉兹 攻略', '魔界世界 插件', 'WLK']);

/* ---- 贴吧列表页（t=131 魔界世界吧 / t=218 雾溪吧） ---- */
function tiebaList(name, posts, opts) {
  opts = opts || {};
  var rows = posts.map(function (p, i) {
    if (typeof p === 'string') {
      /* 雾溪吧那三条：标题不可辨认，原片就是这样 */
      return '<tr><td style="padding:2px 4px">' + p + '</td>' +
        '<td style="text-align:center;color:#333">' + (p.length + 12) + '</td>' +
        '<td style="text-align:center;color:#333">0</td>' +
        '<td style="color:#333">' + (opts.author || '221.10.77.*') + '</td>' +
        '<td style="color:#333">' + (opts.date || '11-20') + '</td></tr>';
    }
    return '<tr><td style="padding:2px 4px">' + link(p.id || ('lk-p' + i), p.t, p.href) + '</td>' +
      '<td style="text-align:center;color:#333">' + (p.c || 0) + '</td>' +
      '<td style="text-align:center;color:#333">' + (p.v || 1) + '</td>' +
      '<td style="color:#333">' + p.a + '</td>' +
      '<td style="color:#333">' + p.d + '</td></tr>';
  }).join('');
  return '<div style="' + S + 'background:#fff">' +
    '<div style="background:#eef4ff;border-bottom:1px solid #ccc;padding:5px 10px;color:#333">' +
      '百度贴吧 &gt; 游戏 &gt; <b>' + name + '</b></div>' +
    '<div style="padding:6px 10px;color:#333">' +
      '吧主：' + (opts.master || '暴风城卫兵') +
      '　　<a style="' + A + '">贴吧公告</a> | ' +
      '<a style="' + A + '">申请吧主</a> | <a style="' + A + '">贴吧投诉</a></div>' +
    '<table style="width:100%;border-collapse:collapse;font-size:12px">' +
      '<tr style="background:#f0f0f0;color:#333">' +
        '<td style="padding:3px 4px;border:1px solid #ddd">主题</td>' +
        '<td style="width:44px;text-align:center;border:1px solid #ddd">回复</td>' +
        '<td style="width:44px;text-align:center;border:1px solid #ddd">点击</td>' +
        '<td style="width:110px;border:1px solid #ddd">作者</td>' +
        '<td style="width:64px;border:1px solid #ddd">最后回复</td></tr>' +
      rows +
    '</table>' +
    '<div style="padding:8px 10px;color:#333">' +
      '<a style="' + A + '">1</a>　<a style="' + A + '">2</a>　' +
      '<a style="' + A + '">3</a>　<a style="' + A + '">下一页</a></div>' +
  '</div>';
}

var PG_TIEBA1 = tiebaList('魔界世界吧', [
  { t: '关于近期盗号贴的处理办法', a: '暴风城卫兵', d: '11-20', c: 37, v: 812 },
  { t: '魔界世界吧吧规 发帖前必看（11月修订）', a: '暴风城卫兵', d: '11-21', c: 12, v: 2044 },
  { t: '卡拉兹全BOSS打法 新手MT必看 图文版', a: '~老坦克', d: '11-21', c: 268, v: 19302 },
  { t: 'WL国服到底什么时候开啊 等得花都谢了', a: '218.18.6.*', d: '11-21', c: 96, v: 3411 },
  { t: '晒晒我刚出的橙色武器', a: '小法师', d: '11-21', c: 54, v: 2871 },
  { t: '贾君鹏你妈妈喊你回家吃饭', a: '222.47.11.*', d: '11-21', c: 1203, v: 80213 },
  { t: '今晚卡拉兹又灭了 求个靠谱的MT', a: '~法师の泪', d: '11-21', c: 88, v: 1904 },
  { t: '暗影之月 联盟 卡拉兹一直进不去 求好心人带', id: 'lk-post1', href: URL_POST_A,
    a: '~萌萌の小法', d: '11-21', c: 7, v: 236 },
  { t: '盗号的死全家 我的70级号被洗了', a: '伤心の猎人', d: '11-21', c: 203, v: 5120 },
  { t: '第一次进团就被骂了 心里难受', a: '小德不哭', d: '11-21', c: 31, v: 780 },
  { t: '70级了还在打卡拉兹的进来报个到', a: '~老坦克', d: '11-21', c: 412, v: 9203 },
  { t: '有没有一起去网吧通宵的 城东的', a: '小法师', d: '11-21', c: 19, v: 402 },
  { t: 'LZ是个好人', a: '218.75.102.*', d: '11-21', c: 3, v: 88 },
  { t: '求个暗影之月部落的公会 每天晚上都在线', a: '兽人永不为奴', d: '11-21', c: 26, v: 611 },
  { t: '新人求问 天赋怎么点', a: '~老坦克', d: '11-21', c: 44, v: 1201 }
]);

var PG_TIEBA_WUXI = tiebaList('雾溪吧', [
  { t: '锟斤拷烫烫烫，屯屯屯屯屯', id: 'wx-p0', href: URL_WPOST, a: '221.10.77.*',
    d: '11-20', c: 4, v: 218 },
  '烫烫烫 屯屯屯 锟斤拷锟斤拷',
  '□□□□□□，鎢賊灤'
], { master: '（暂无）', author: '221.10.77.*', idp: 'wx' });

/* ---- 贴吧帖子页（楼层通用） ---- */
function tiebaPost(title, sub, floors, opts) {
  opts = opts || {};
  var body = floors.map(function (f, i) {
    var id = f.id ? ' id="' + f.id + '"' : '';
    var isOp = i === 0;
    return '<div' + id + ' style="border-bottom:1px solid #e5e5e5;padding:8px 10px">' +
      '<div style="color:#333">' +
        '<b style="color:#0000cc">' + f.a + '</b>' +
        (f.d ? '　<span style="color:#666">' + f.d + '</span>' : '') +
        '<span style="float:right;color:#666">' + (isOp ? '1楼' : (i + 1) + '楼') + '</span></div>' +
      '<div style="margin-top:4px;line-height:21px;color:#000">' + f.t + '</div>' +
    '</div>';
  }).join('');
  return '<div style="' + S + 'background:#fff">' +
    '<div style="background:#eef4ff;border-bottom:1px solid #ccc;padding:5px 10px;color:#333">' +
      '百度贴吧 &gt; 游戏 &gt; <b>' + (opts.bar || '魔界世界吧') + '</b></div>' +
    '<div style="padding:8px 10px;border-bottom:1px solid #ccc">' +
      '<div style="font:bold 15px/20px SimSun,serif">' + title + '</div>' +
      '<div style="color:#666;margin-top:3px">' + sub + '</div></div>' +
    body +
    /* 回复框：原片 02:23 他就在这个框里打字（拼音停在 k 上） */
    '<div style="padding:8px 10px;background:#f7f7f7">' +
      '<div style="color:#333;margin-bottom:4px">发表回复</div>' +
      '<div id="tb-reply" style="height:44px;background:#fff;border:1px solid #7f9db9;' +
        'padding:3px 5px;overflow:hidden"></div>' +
      '<div style="margin-top:5px;text-align:right">' +
        '<span class="dlg-btn def" id="tb-post">发表</span></div>' +
    '</div>' +
  '</div>';
}

function FLOOR_XY(extra) {
  return [
    { a: '~萌萌の小法', d: '2008-11-21 08:52',
      t: '暗影之月 联盟 法师 刚满70 钥匙任务做完了 问了好几个公会都不带新人 ' +
         '有没有好心人带一下卡拉兹 谢谢了' },
    { a: '121.33.18.*', d: '2008-11-21 08:55', t: '沙发' },
    { a: '亡灵小德', d: '2008-11-21 09:04',
      t: '暗影之月联盟现在打卡拉兹的团都要装备 LZ先去刷刷英雄本吧' },
    { a: '~萌萌の小法', d: '2008-11-21 09:11', t: '回3楼 英雄本也没人带啊。。' }
  ].concat(extra || []);
}

var PG_POST_A = tiebaPost(
  '暗影之月 联盟 卡拉兹一直进不去 求好心人带',
  '点击 236　回复 4　　http://tieba.baidu.com/f?kz=518102395',
  FLOOR_XY());

var PG_POST_B = tiebaPost(
  '暗影之月 联盟 卡拉兹一直进不去 求好心人带',
  '点击 258　回复 6　　http://tieba.baidu.com/f?kz=518102395&pn=1',
  FLOOR_XY([
    { a: '222.183.53.*', d: '2008-11-21 09:43',
      t: 'LZ我也暗影之月的 MT 周末有空可以带你' },
    { a: '~萌萌の小法', d: '2008-11-21 09:43', t: '回5楼 好人一生平安！！求ID' }
  ]));

var PG_POST_C = tiebaPost(
  '暗影之月 联盟 卡拉兹一直进不去 求好心人带',
  '点击 271　回复 7　　http://tieba.baidu.com/f?kz=518102395&pn=2',
  FLOOR_XY([
    { a: '222.183.53.*', d: '2008-11-21 09:43',
      t: 'LZ我也暗影之月的 MT 周末有空可以带你' },
    { a: '~萌萌の小法', d: '2008-11-21 09:43', t: '回5楼 好人一生平安！！求ID' },
    { id: 'fl-7', a: '222.183.53.*', d: '2008-11-21 09:47', t: '夜猫、周末上线密我' }
  ]));

/* ---- 新浪首页（t=174） ---- */
var PG_SINA =
  '<div style="' + S + 'background:#fff">' +
    '<div style="background:#fff;border-bottom:1px solid #ccc;padding:5px 10px">' +
      '<img src="' + LOGO_SINA + '" style="height:26px;vertical-align:middle">' +
      '<span style="color:#333;margin-left:4px">首页</span>' +
      '<span style="float:right;color:#333">新闻　体育　娱乐　财经　科技　汽车　房产</span></div>' +
    '<div style="padding:8px 10px">' +
      '<div style="font:bold 18px/24px SimSun,serif;text-align:center;color:#000">' +
        '日本试射海基拦截导弹失败</div>' +
      '<div style="text-align:center;color:#666;margin:3px 0 8px">' +
        '［大图］　2008-11-21 08:40　来源：新浪军事</div>' +
      '<div style="border-top:1px solid #ddd;padding-top:6px;line-height:22px">' +
        '<div style="font:bold 15px/20px SimSun,serif">' +
          link('lk-wuxi', '雾川雾溪县近一月多人失踪 当地警方已介入调查', URL_SINA_ART) + '</div>' +
        '<div style="color:#333;margin-top:4px;line-height:20px">' +
          '燃油税改革方案逐渐明朗 拟不纳入过路过桥费<br>' +
          '某省会城市地铁一号线开通试运营 首日客流破20万<br>' +
          '国际油价连续五周下跌<br>' +
          '多地出租车运价调整听证会召开 市民代表发言<br>' +
          '岚原塌陷事故已致10人死亡（图）<br>' +
          '高校毕业生就业招聘会人气火爆<br>' +
          '纽约油价收盘跌破50美元关口 股市滚动 环球股指<br>' +
          '涯城回应灾区干部自杀问题 称大多数人心态健康<br>' +
          '媒体称谢亚龙留任足协四名副主席重新分工<br>' +
          '肥将申报国家文化遗产未果 可能被日本抢先申报出遗<br>' +
          '雾川牧民捡获雪豹幼崽<br>' +
          '沧海将建成旅游渡假单车区 推行带薪休假制度' +
        '</div>' +
      '</div>' +
      '<div style="border-top:1px solid #ddd;margin-top:8px;padding-top:6px;line-height:20px;color:#333">' +
        '<b>中国投资4万亿扩大内需 全球抗击金融危机</b><br>' +
        '雾潮来袭 多地提前启动供暖　纪念改革开放30年<br>' +
        '30个城市变迁 尚晓记忆 30年30人　多地中小学调整冬季作息<br>' +
        '第六届漳洲国际车展　首届中国环保形象大使评选　十大警察评选<br>' +
        '每日评论：燃油税什么时候开始公开征求讨论的时间<br>' +
        '国内新闻：峰峰煤气管道爆炸事故致2死3伤（图）<br>' +
        '据目前统计……地震中有关19065名学生遇难<br>' +
        '警方开始调查国际航班遭电话威胁事件' +
      '</div>' +
    '</div>' +
    '<div style="border-top:1px solid #ccc;padding:4px 10px;color:#888">' +
      '新浪简介 | 广告服务 | 联系我们　©2008 SINA Corporation</div>' +
  '</div>';

/* ---- 新浪新闻正文（t=184）+ 评论区（t=191） ---- */
var PG_SINA_ART =
  '<div style="' + S + 'background:#fff">' +
    '<div style="background:#fff;border-bottom:1px solid #ccc;padding:4px 10px">' +
      '<img src="' + LOGO_SINA + '" style="height:24px;vertical-align:middle">' +
      '<span style="color:#333;margin-left:4px">新闻中心 &gt; 国内新闻</span></div>' +
    '<div style="padding:8px 14px">' +
      '<div style="font:bold 19px/26px SimSun,serif;text-align:center">' +
        '雾川雾溪县近一月多人失踪 当地警方已介入调查</div>' +
      '<div style="text-align:center;color:#666;margin:5px 0 10px">' +
        'http://news.xinlang.com.cn　2008年11月21日 09:12　雾川晚报</div>' +
      '<div style="line-height:22px;color:#000">' +
        '<p style="margin:0 0 9px">本报讯（记者 周平）记者昨日从雾川省雾溪县有关部门获悉，' +
          '近一个月来，该县已陆续接到多起人员失踪报案，失踪者均为当地居民。目前，' +
          '县公安局已成立专案组，对相关情况展开调查。</p>' +
        '<p style="margin:0 0 9px">雾溪县地处雾川西部山区，境内多山，常年多雾。' +
          '据当地居民介绍，入冬以来大雾天气明显增多，有时一连数日不散。</p>' +
        '<p style="margin:0 0 9px">一位不愿透露姓名的居民告诉记者，失踪的人里有他认识的，' +
          '"前几天还在一起说话，第二天家里人就找不到了。"</p>' +
        '<p style="margin:0 0 9px">专案组有关负责人表示，目前尚未发现失踪事件之间存在关联，' +
          '具体情况仍在进一步调查中。警方提醒广大居民，大雾天气尽量减少外出，' +
          '夜间不要单独行走，如发现可疑情况请及时报警。</p>' +
        '<p style="margin:0 0 9px">本报将继续关注此事进展。<br>（编辑：林晓）</p>' +
      '</div>' +
      '<div style="border-top:1px dashed #ccc;padding-top:6px;color:#333;line-height:19px">' +
        '<b>相关链接：</b><br>' +
        '<a style="' + A + '">雾川西部山区迎来今冬首场大雾（11/18 08:41）</a><br>' +
        '<a style="' + A + '">雾溪县：大雾天气 部分乡村客运暂停（11/12 17:20）</a>' +
      '</div>' +
      '<div style="border:1px solid #ddd;background:#f7f7f7;margin-top:8px;padding:6px 8px;' +
        'color:#333;line-height:19px">' +
        '<b>新闻排行：</b>寒潮南下 全国大部地区降温 / 春运火车票预售期公布 / ' +
        '雾川雾溪县近一月多人失踪 / 国际油价连续五周下跌 / 高校毕业生招聘会人气火爆<br>' +
        '<b>社会新闻：</b>男子网吧连续上网三天三夜 / 七旬老人坚持义务扫街十年 / ' +
        '出租车司机拾金不昧归还失主' +
      '</div>' +
      /* 评论区：原片 03:11 往下滚出来的那四条 */
      '<div id="cmts" style="margin-top:10px;border-top:1px solid #ccc;padding-top:6px">' +
        '<div style="color:#d40000;font-weight:bold;margin-bottom:4px">网友评论</div>' +
        '<div style="line-height:21px;color:#333">' +
          '<b>新浪网友[IP:59.42.*.*]</b>　<span style="color:#666">2008-11-21 09:37</span><br>' +
            '顶 希望人都没事<br><br>' +
          '<b>新浪网友[IP:222.183.*.*]</b>　<span style="color:#666">2008-11-21 09:51</span><br>' +
            '雾那么大 是不是走丢了 山里找过没有<br><br>' +
          '<b>新浪网友[IP:61.139.*.*]</b>　<span style="color:#666">2008-11-21 09:58</span><br>' +
            '又是这种新闻 最后肯定不了了之<br><br>' +
          '<b>新浪网友[IP:218.75.*.*]</b>　<span style="color:#666">2008-11-21 10:02</span><br>' +
            '雾溪的 现在天一黑街上就没人了' +
        '</div>' +
      '</div>' +
    '</div>' +
  '</div>';

/* ---- 百度"雾溪 失踪"（t=214） ---- */
var PG_BAIDU_2 = baiduResults('雾溪 失踪', '3,270', [
  { t: '雾溪_百度百科', m: '2008-10-17',
    d: '雾溪县，雾川省辖县，位于雾川省西部山区。境内山峦起伏，河谷纵横，常年多雾，' +
       '年均雾日二百天以上，素有"雾乡"之称。全县辖镇9乡……',
    u: 'baike.baidu.com/view/173062.htm　21K' },
  { t: '寻人启事 - 雾川论坛 - 寻人寻物', m: '2008-11-12',
    d: '本人一家住雾溪县城关镇，表弟11月9日晚外出后未归，至今联系不上，有知情者请联系……',
    u: 'bbs.jichuan.net/thread-28813-1-1.html　9K' },
  { t: '雾溪县人民政府门户网站', m: '2008-11-19',
    d: '雾溪县人民政府门户网站 政务公开 县情概况 办事指南 招商引资 雾溪新闻 通知公告……',
    u: 'www.wuxi-xian.gov.cn/　14K' },
  { t: '雾溪吧_百度贴吧', m: '2008-11-21', id: 'lk-wuxibar', href: URL_TWUXI,
    d: '雾溪最近到底怎么了 好几个人不见了 我们村也有人失踪了 隔壁家的 上个礼拜还见着……',
    u: 'tieba.baidu.com/f?kw=……' },
  { t: '雾川雾溪县近一月多人失踪 当地警方已介入调查_新闻中心_新浪网', m: '2008-11-21',
    d: '记者昨日从雾川省雾溪县有关部门获悉，近一个月来，该县已陆续接到多起人员失踪报案……',
    u: 'news.xinlang.com.cn/s/2008-11-21/091216……　17K' },
  { t: '雾溪天气预报_一周天气', m: '2008-11-21',
    d: '雾溪今天：大雾 6℃~11℃ 微风　明天：大雾转阴 5℃~10℃……',
    u: 'www.tianqi-cn.com/……　8K' }
], ['雾溪', '雾溪 失踪', '雾川 失踪', '雾溪吧', '雾溪 天气']);

/* ---- 雾溪吧求助帖（t=224；8 楼是这一集的刀） ---- */
var PG_WUXI_POST = tiebaPost(
  '雾溪最近到底怎么了 好几个人不见了',
  '点击 1,204　回复 12　　http://tieba.baidu.com/f?kz=518047213',
  [
    { a: '雾溪小妖精', d: '2008-11-20 21:13',
      t: '我们镇上这个月已经不见了好几个人了 家里人到处找 有没有人知道到底怎么回事啊' },
    { a: '222.183.41.*', d: '2008-11-20 21:15', t: '沙发' },
    { a: '城关小胖', d: '2008-11-20 21:20',
      t: '我们村也有人失踪了 隔壁家的 上个礼拜还见着' },
    { a: '218.75.102.*', d: '2008-11-20 21:24', t: '楼主是雾溪哪的' },
    { a: '雾溪小妖精', d: '2008-11-20 21:28', t: '回4楼 城关的' },
    { a: '阿啪的春天', d: '2008-11-20 21:41',
      t: '晚上别出门 雾太大了 我妈现在天一黑就不让我出去' },
    { a: '61.139.8.*', d: '2008-11-20 22:03', t: '新闻都上了 新浪上有' },
    { id: 'fl-8', a: '218.75.102.*', d: '2008-11-20 22:41',
      t: '<b>听到"我在"，就不要再问了。</b>' },
    { a: '58.42.242.*', d: '2008-11-20 23:37', t: '是"离开"的，那不是他。' },
    { a: '♪蓝色的雨', d: '2008-11-21 00:17', t: '求真相' },
    { a: '221.10.77.*', d: '2008-11-21 03:14',
      t: '我知道他们都在哪里，他们都在镜子锟斤拷锟斤拷锟斤拷烫烫烫屯屯屯' },
    { id: 'fl-12', a: '二中小胖', d: '2008-11-21 07:52', t: '楼上什么东西 乱码了' }
  ], { bar: '雾溪吧' });

/* ---------- 记事本《小雨》（t=204，原片 03:24） ----------
 * 他给自己存的一张"她是谁"。最后一行只有两个字：怕黑。
 * 这一行就是后面所有事的原因，所以它必须单独一行、单独一个位置。 */
var NP_TEXT =
  '小雨\n\n' +
  '生日    3月14号\n' +
  '雾川省 雾溪县人\n' +
  '雾溪师范专科学校  大二  学前教育专业\n' +
  'QQ  574120983\n\n' +
  '喜欢粉色  草莓  下雨天\n' +
  '怕黑';

/* ---------- 皮肤 ---------- */
var chatXY = Apps.chat({ peer: XY, me: ME });
/* 第二个私聊窗（阿凯）用带前缀的 id，否则 getElementById 永远只会找到先开的那扇 */
function pfxChat(s, p) {
  var rep = function (x) {
    return x.split('chat-msgs').join(p + '-msgs')
            .split('chat-input').join(p + '-input')
            .split('chat-send').join(p + '-send');
  };
  s.html = rep(s.html);
  var h = {}; h[p + '-msgs'] = true; h[p + '-input'] = true; h[p + '-send'] = true;
  s.handles = h;
  return s;
}
var chatAK = pfxChat(Apps.chat({ peer: AK, me: ME }), 'kt');

var panelSkin = Apps.panel({
  me: ME, title: 'QQ2008',
  groups: [
    { name: '我的她', open: true, total: 1, members: [
      { key: 'xiaoyu', name: '小雨', sig: '', avatar: XY.avatar, status: 'off' }
    ]},
    { name: '兄弟们', open: true, total: 5, members: [
      { key: 'akai',  name: '阿凯',  sig: '今晚卡拉兹 谁来',        avatar: AK.avatar },
      { key: 'ajie',  name: '阿杰',  sig: '考试完了 爽',            avatar: AV + 'NEWFACE-021.png' },
      { key: 'qc',    name: '浅唱',  sig: '…',                      avatar: AV + 'NEWFACE-033.png', status: 'off' },
      { key: 'xiaofly', name: '小飞侠', sig: '卡拉兹 70级 战士求组', avatar: AV + 'NEWFACE-057.png' },
      { key: 'mutou', name: '木头',  sig: '…',                      avatar: AV + 'NEWFACE-066.png' }
    ]}
  ]
});

/* 登录窗：账号 381722046 已填，密码空着（他每次都要想） */
var loginSkin = Apps.qqlogin({
  acct: '381722046', pwd: false, save: true, auto: false,
  /* 点完登录这窗就收了（见下面的动作表），所以不需要 logging/ok 这两段
     状态——按钮上叠"登录中"只会和真图里那两个字重影。 */
  states: [{ t: 0, s: 'idle' }]
});

/* 拨号：原片 00:18 用户名 ad57281394 */
var dialSkin    = Apps.dial({ user: 'ad57281394', pass: '●●●●●●●●' });
var dialingSkin = Apps.dialing({});

/* 千千静听两个窗：上面主控（550×232），下面播放列表（550×300），上下紧贴。
   皮肤是安装包里的 HiFi 3.1 真位图，不再是 CSS 画的壳。 */
var ttSkin = Apps.ttplayer({ songs: SONGS, w: 299, h: 152 });
var ttList = Apps.ttlist({ songs: SONGS, w: 299, h: 129 });
var npSkin = Apps.notepad({ name: '小雨', text: NP_TEXT, w: 560, h: 360 });

var PAGES = [
  { url: URL_17137,     title: '17137.com 中国网游第一门户', status: '完毕', html: PG_17137 },
  { url: URL_NEWS,      title: '《QQ飞车》告别单身新版上线 情侣系统正式开放_17137.com',
    status: '完毕', html: PG_NEWS },
  { url: URL_BAIDU,     title: '白度一下，你就知道', status: '完毕', html: PG_BAIDU },
  { url: URL_BAIDU1,
    title: '魔界世界吧_白度搜索', status: '完毕', html: PG_BAIDU_1 },
  { url: URL_TIEBA1,
    title: '魔界世界吧_百度贴吧', status: '完毕', html: PG_TIEBA1 },
  { url: URL_POST_A,
    title: '暗影之月 联盟 卡拉兹一直进不去 求好心人带_魔界世界吧_百度贴吧',
    status: '完毕', html: PG_POST_A },
  { url: URL_POST_B,
    title: '暗影之月 联盟 卡拉兹一直进不去 求好心人带_魔界世界吧_百度贴吧',
    status: '完毕', html: PG_POST_B },
  { url: URL_POST_C,
    title: '暗影之月 联盟 卡拉兹一直进不去 求好心人带_魔界世界吧_百度贴吧',
    status: '完毕', html: PG_POST_C },
  { url: URL_SINA,      title: '新浪首页', status: '完毕', html: PG_SINA },
  { url: URL_SINA_ART,  title: '雾川雾溪县近一月多人失踪 当地警方已介入调查_新闻中心_新浪网',
    status: '完毕', html: PG_SINA_ART },
  { url: URL_BAIDU2,
    title: '雾溪 失踪_白度搜索', status: '完毕', html: PG_BAIDU_2 },
  { url: URL_TWUXI,
    title: '雾溪吧_百度贴吧', status: '完毕', html: PG_TIEBA_WUXI },
  { url: URL_WPOST,
    title: '雾溪最近到底怎么了 好几个人不见了_雾溪吧_百度贴吧',
    status: '完毕', html: PG_WUXI_POST }
];

var brSkin = Apps.browser({
  pages: PAGES, title: 'Macrosoft Internet Explorer', w: 680, h: 520,
  /* 地址栏历史：这台机器搜过的三件事，全在这一集里 */
  hist: [
    { text: 'www.17137.com', url: URL_17137 },
    { text: '魔界世界吧', url: URL_TIEBA1 },
    { text: '雾溪 失踪', url: URL_BAIDU2 }
  ]
});

/* 屏幕保护程序倒计时（t=367）：XP 自己弹的那个小对话框，只有一个"确定" */
var ssDlg = {
  title: '屏幕保护程序', icon: ICON + 'mycomputer.png', w: 322,
  html: '<div style="padding:14px 16px;font:12px/18px SimSun,serif">' +
      '<div style="display:flex;gap:10px;align-items:flex-start">' +
        '<img src="' + ICON + 'mycomputer.png" style="width:32px;height:32px">' +
        '<div style="padding-top:3px">将在 3 秒内进入屏幕保护程序。</div></div>' +
      '<div style="text-align:right;margin-top:18px">' +
        '<span class="dlg-btn def" id="ss-ok" data-close="ssdlg">确定</span></div></div>',
  handles: { 'ss-ok': true }
};

/* ============================================================
 * 剧本
 * 每条注释里的 t= 就是原片那一刻（取自 244 条）。一律写绝对时间。
 * ============================================================ */
var SCRIPT = [
  /* ① 00:00 开机：0–2 秒四色旗，3–5 秒欢迎屏，6 秒进桌面 */
  /* 底噪：原片全程没有一段数字静音，机器一直在转。之前剧本里一条 amb 都没有，
     所以成片是"每个音效贴在静音轨上"。这条铺满全片，gain 比原片实测略低一点，
     给音效留空间。素材就是素材包里的 风扇-循环.wav（实测 -21.4dB，与原片 -21.5 几乎一致）。 */
  { t: 0, act: 'amb', file: '风扇-循环.wav', gain: 0.3, loopTo: 428 },
  { t: 0, act: 'boot', dur: 6, logo: 2.0, blank: 3.0 },

  /* 00:06 桌面。22 个图标；任务栏 9:41 */
  { t: 6,   act: 'move', x: 620, y: 560 },

  /* 00:13 桌面右键 → 菜单（原片 7 项，粘贴两项是灰的） */
  /* 右键点在桌面中段（x=520,y=300）：别落在右下角，否则菜单会压住 360 气泡 */
  { t: 13.0, act: 'rclick', on: 'desk', x: 520, y: 300, items: [
      { label: '排列图标(I)', k: 'arr' },
      { label: '刷新(R)',     k: 'refresh' },
      'sep',
      { label: '粘贴(P)',        off: true },
      { label: '粘贴快捷方式(S)', off: true },
      'sep',
      { label: '撤销删除(U)', off: true },
      'sep',
      { label: '新建(W)',     k: 'new', sub: true },
      { label: '属性(R)',     k: 'prop' }
    ] },
  /* 00:13 同一刻，360 从托盘冒出来（原片它和菜单同时在场） */
  { t: 13.1, act: 'balloon', title: '360安全卫士',
    text: '您的电脑已经 23 天没有体检了，建议您立即体检！',
    icon: ICON + '360safe.png', dur: 7, hold: 0 },

  /* 00:17 收起菜单，双击宽带连接 */
  { t: 16.8, act: 'ctx', on: false },
  { t: 17.4, act: 'dbl', on: 'ic-dial' },
  { t: 18.0, act: 'open', win: 'dial', dur: 0.7, centerOn: 'desk' },
  { t: 18.9, act: 'click', on: 'dl-connect' },
  { t: 19.0, act: 'close', win: 'dial', dur: 0.3 },
  { t: 19.1, act: 'open', win: 'dialing', dur: 0.4, centerOn: 'desk' },
  /* 00:19 起三步：连接 PPPoE → 核对用户名密码 → 注册计算机 */
  { t: 19.2, act: 'dial', dur: 4.8 },
  { t: 24.1, act: 'close', win: 'dialing', dur: 0.3 },
  /* 00:24 现在已连接 · 100.0 Mbps */
  { t: 24.2, act: 'net', state: 'on' },
  { t: 24.3, act: 'balloon', title: '宽带连接',
    text: '现在已连接　速度：100.0 Mbps', icon: ICON + 'network.png', dur: 4, hold: 0 },

  /* 00:26 QQ 登录：双击图标 → 点密码框 → 输密码 → 点登录。
     原片 t=26 登录框、t=29 正在登录、t=34 主面板。中间这几下是真人动作，不能省。 */
  /* 手的节奏（这是"活人感"最吃紧的一段，逐秒写清）：
     25.3 手从桌面移到 QQ 图标（0.5 秒），停 0.28 秒再双击；
     26.2 窗开，手**不动**——人开完窗会先看一眼，这一秒是给眼睛的；
     26.9 手从图标挪到密码框（0.55 秒），到了再停 0.3 秒才按下去；
     27.6 敲密码，8 位走 1.2 秒左右（不是一秒八下）；
     28.8 打完手离开，停 0.6 秒（顺手看一眼"记住密码"），29.4 才点登录。 */
  { t: 25.6, act: 'dbl', on: 'ic-qq', dur: 0.5, dwell: 0.28 },
  { t: 26.2, act: 'open', win: 'ql', dur: 0.7, centerOn: 'desk' },
  /* 关键：手要等窗开出来再动。dwell 0.55 意味着"走到位之后停 0.55 秒才按下"，
     所以起手时刻被推到 26.3 —— 窗刚出来那一下，鼠标还在原处没动。 */
  { t: 27.4, act: 'click', on: 'ql-pwd', dur: 0.55, dwell: 0.55 },
  { t: 27.9, act: 'type', gap: [0.19, 0.115], on: 'ql-pwd', text: '●●●●●●●●' },
  /* 打完 8 位（约 29.4）先把手放下，看一眼"记住密码"，30.4 才移到登录键上 */
  { t: 30.4, act: 'click', on: 'ql-go', dur: 0.45, dwell: 0.30 },
  /* 点完登录，登录框立刻收起。原片这中间 3 秒是另一个"正在登录"小白窗
     （企鹅 + QQ 标 + 取消登录），公开素材里没有那一张，硬画就是假的，
     所以这里让它直接关窗——桌面空 1 秒，等于在后台登。 */
  { t: 30.9, act: 'close', win: 'ql', dur: 0.3 },
  /* 00:31 主面板 381722046 · 夜猫 · ★23 · 邮件2（原片 30.6 弹出来） */
  { t: 31.4, act: 'open', win: 'qq', x: 812, y: 20, dur: 0.9 },
  /* 主面板弹出来时"兄弟们"从 3/5 变 4/5——有人上线。
     QQ2008 老版上线是"咚咚"敲门声，紧接着系统托盘那声咳嗽。素材就在包里。 */
  { t: 31.7, act: 'sfx', type: 'knock' },
  { t: 32.2, act: 'sfx', type: 'cough', gain: 0.7 },
  { t: 32.4, act: 'wait', dur: 4.9 },

  /* ---------- ③ 00:38 小雨聊天窗：翻旧消息（全片唯一的甜） ----------
     原片这里不是凭空开窗：他先在主面板"我的她"组里双击小雨头像。 */
  { t: 37.3, act: 'dbl', on: 'bud-xiaoyu', dur: 0.45, dwell: 0.24 },
  { t: 38.0, act: 'open', win: 'chat', x: 232, y: 88, dur: 0.7 },
  /* 开窗先停在最新那屏，**给 1.3 秒让人看清**——之前一开就跑，观众什么都没看见。
     然后手落到记录区，一屏一屏往上翻，每翻一屏停 1.2 秒：
     38.0 开窗 / 39.3 落手 / 39.6 翻到 11-20 / 41.6 推到 11-18 / 43.7 回放一屏 / 45.2 回到底。 */
  { t: 39.3, act: 'click', on: 'chat-msgs', fx: 0.45, fy: 0.55, dur: 0.4, dwell: 0.12 },
  { t: 39.6, act: 'scroll', win: 'chat', by: -240, dur: 0.8 },
  { t: 41.6, act: 'scroll', win: 'chat', by: -700, dur: 0.9 },
  { t: 43.7, act: 'scroll', win: 'chat', by: 380, dur: 0.7 },
  /* 00:43 翻回最底下：她最后那句"困死了 明天说 晚安" */
  { t: 45.2, act: 'scroll', win: 'chat', by: 700, dur: 0.8 },

  /* 00:45 他打字：起了没（09:42:01） */
  { t: 46.2, act: 'type', gap: [0.08, 0.05], on: 'chat-input', text: '起了没', clock: '09:42:01', sendAt: 46.7 },
  /* 00:48 对方已离线，消息将在对方上线后发送。 */
  { t: 48.0, act: 'msg', win: 'chat', who: 'sys', sound: false,
    text: '对方已离线，消息将在对方上线后发送。' },
  { t: 48.2, act: 'wait', dur: 6.8 },

  /* ---------- ④ 00:55 千千静听：小酒窝 → 00:58 坏女孩 ---------- */
  { t: 55.0, act: 'dbl', on: 'ic-music' },
  /* 两个窗同一刻弹出：真机上它就是一个 exe 拉起的两扇窗，不分先后。
     主窗 232 高落在 y=200，列表窗紧接在 432，底边 732 正好压住任务栏上沿。 */
  { t: 55.5, act: 'open', win: 'tt', x: 437, y: 102, dur: 0.7 },
  { t: 55.5, act: 'open', win: 'ttlist', x: 437, y: 256, dur: 0.7 },
  /* 打开时默认停在小酒窝。他点了一下"下一首"（tt-next）切到"坏女孩"——
     控件是播放器上的下一首按钮（不是播放列表行，一体窗里没有那一行）。
     鼠标走到按钮点一下，而不是 open 完直接就换歌。 */
  { t: 56.4, act: 'tt', kind: 'play', idx: 1 },       /* 小酒窝，默认起播 */
  { t: 57.6, act: 'click', on: 'tt-next' },           /* 点"下一首"切歌 */
  { t: 58.2, act: 'tt', kind: 'play', idx: 2 },       /* 坏女孩 */
  /* 歌选定了就收摊——真人不会让播放器一直杵在桌面正中间挡着。
     鼠标从播放区慢慢走到标题条那个「−」上点一下，两扇窗一起吸进任务栏；
     列表窗自己没有最小化钮（原片里只有 ×），跟着主窗收，不点它。 */
  { t: 59.3, act: 'min', win: 'tt', dur: 0.5 },
  { t: 59.3, act: 'min', win: 'ttlist' },

  /* 01:00 地址栏 www.17137.com → 01:07 门户首页
     鼠标从右上角的最小化钮一路走到桌面左边的 IE 图标，这段路要留够时间，
     收完播放器马上双击图标＝明显是排练过的。 */
  { t: 60.4, act: 'dbl', on: 'ic-ie' },
  { t: 60.9, act: 'open', win: 'br', x: 96, y: 40, dur: 0.8 },
  { t: 61.8, act: 'type', gap: [0.03, 0.02], on: 'br-url', text: 'www.17137.com/', prefix: true },
  { t: 62.9, act: 'key', key: 'enter' },
  { t: 63.3, act: 'wait', dur: 4.4 },                 /* 01:07 首页 */

  /* 01:13 点开《QQ飞车》结婚系统那条新闻 */
  { t: 73.0, act: 'click', on: 'lk-qqfc' },
  { t: 73.4, act: 'wait', dur: 1.0 },                 /* 01:14 新闻正文 */
  /* 01:16 往下一点，露出爱情教堂那张截图 */
  { t: 76.2, act: 'move', x: 400, y: 300 },                  /* 手搭在网页上滚动 */
  { t: 76.6, act: 'scroll', win: 'br', by: 150, dur: 0.5 },
  { t: 77.4, act: 'wait', dur: 4.6 },

  /* ---------- 01:22 回 QQ 找她 ---------- */
  { t: 82.0, act: 'focus', win: 'chat' },
  { t: 82.4, act: 'msg', win: 'chat', who: 'sys', sound: false,
    text: '对方已离线，消息将在对方上线后发送。' },
  { t: 83.0, act: 'wait', dur: 7.4 },

  /* 01:31 老婆老婆！！ 飞车出结婚系统了！！ */
  { t: 90.4, act: 'type', gap: [0.02, 0.012], on: 'chat-input', text: '老婆老婆！！', clock: '09:42:34', sendAt: 91.0 },
  /* 第二句等第一句发出去（91.37）之后再打，不再两条同时敲 */
  { t: 91.6, act: 'type', gap: [0.02, 0.012], on: 'chat-input', text: '飞车出结婚系统了！！', clock: '09:42:39',
    sendAt: 93.0 },

  /* ---------- ⑤ 01:35 阿凯：今晚卡拉兹 谁来 ---------- */
  { t: 94.4, act: 'dbl', on: 'bud-akai' },
  { t: 95.0, act: 'open', win: 'kt', x: 250, y: 100, dur: 0.8 },
  { t: 95.4, act: 'wait', dur: 3.0 },                 /* 他先看了一眼阿凯那扇窗 */
  /* 01:39 上魔界 今晚卡拉兹 就差你一个了（09:42:49） */
  { t: 98.6, act: 'msg', win: 'kt', who: 'peer', text: '上魔界 今晚卡拉兹 就差你一个了',
    clock: '09:42:49' },
  /* 01:44 他回：今晚不去了（09:42:53） */
  { t: 99.2, act: 'type', gap: [0.022, 0.014], on: 'kt-input', text: '今晚不去了', clock: '09:42:53', sendAt: 103.2 },
  { t: 103.6, act: 'msg', win: 'kt', who: 'peer', text: '???', clock: '09:42:54' },
  { t: 104.0, act: 'msg', win: 'kt', who: 'peer', text: '你不来谁拉怪啊', clock: '09:42:55' },
  /* 01:49 陪老婆跑飞车（09:42:59） */
  { t: 104.6, act: 'type', gap: [0.022, 0.014], on: 'kt-input', text: '陪老婆跑飞车', clock: '09:42:59',
    sendAt: 108.6 },
  { t: 108.9, act: 'msg', win: 'kt', who: 'peer', text: '靠 重色轻友', clock: '09:43:01' },
  { t: 109.3, act: 'msg', win: 'kt', who: 'peer', text: '飞车有啥好玩的', clock: '09:43:02' },
  /* 01:53 你不懂（09:43:04） */
  { t: 109.9, act: 'type', gap: [0.022, 0.014], on: 'kt-input', text: '你不懂', clock: '09:43:04', sendAt: 112.6 },
  { t: 112.9, act: 'msg', win: 'kt', who: 'peer', text: '滚吧你 下了', clock: '09:43:05' },
  { t: 113.2, act: 'wait', dur: 3.4 },

  /* ---------- ⑤ 01:57 百度找"魔界世界吧" ---------- */
  { t: 116.6, act: 'focus', win: 'br' },
  { t: 116.8, act: 'click', on: 'br-url' },                  /* 点地址栏，全选旧网址 */
  { t: 117.0, act: 'type', gap: [0.03, 0.02], on: 'br-url', text: 'www.baidoo.com/', prefix: true },
  { t: 118.6, act: 'key', key: 'enter' },
  { t: 119.8, act: 'click', on: 'bd-q' },
  { t: 120.0, act: 'type', gap: [0.05, 0.03], on: 'bd-q', text: '魔界世界吧' },
  { t: 121.9, act: 'click', on: 'bd-go' },
  { t: 122.2, act: 'go', url: URL_BAIDU1 },
  /* 02:04 结果页（约 1,860,000 篇） */
  { t: 124.0, act: 'wait', dur: 6.4 },

  /* 02:11 点"魔界世界吧_百度贴吧" → 帖子列表 */
  { t: 130.4, act: 'click', on: 'lk-tieba1' },
  { t: 130.8, act: 'wait', dur: 1.2 },

  /* 02:12 点"暗影之月 联盟 卡拉兹一直进不去 求好心人带" → 帖子 */
  { t: 132.0, act: 'click', on: 'lk-post1' },
  { t: 132.4, act: 'wait', dur: 10.6 },               /* 让他读帖子 */

  /* 02:23 他在回复框里打了半句（拼音停在 k 上） */
  /* 先把页面滚到"发表回复"那个框——回复框在帖子最下面，不滚过去他看不见自己打什么 */
  { t: 141.0, act: 'move', x: 400, y: 320 },                  /* 滚到回复框 */
  { t: 141.4, act: 'scroll', win: 'br', by: 230, dur: 0.5 },
  { t: 143.0, act: 'type', gap: [0.055, 0.025], on: 'tb-reply',
    text: 'LZ我也暗影之月的 MT 周末有空可以带你' },   /* 约 148 打完 */
  { t: 148.6, act: 'click', on: 'tb-post' },          /* 点"发表贴子" */
  /* 02:34 楼层刷新：5 楼就是他刚发的那句。跳页必须在点发表之后——
     原片是发了才刷新，不是打着字页面就没了。 */
  { t: 150.2, act: 'go', url: URL_POST_B },
  { t: 154.0, act: 'wait', dur: 7.6 },
  /* 02:44 又补一句：夜猫、周末上线密我 */
  { t: 161.6, act: 'go', url: URL_POST_C },
  { t: 162.4, act: 'wait', dur: 9.4 },

  /* ---------- 02:54 新浪首页 → 03:04 雾溪失踪新闻 ---------- */
  { t: 171.8, act: 'click', on: 'br-url' },                  /* 点地址栏 */
  { t: 172.0, act: 'type', gap: [0.03, 0.02], on: 'br-url', text: 'news.xinlang.com.cn/', prefix: true },
  { t: 173.8, act: 'key', key: 'enter' },
  { t: 174.6, act: 'wait', dur: 8.0 },
  { t: 182.6, act: 'click', on: 'lk-wuxi' },
  { t: 184.0, act: 'wait', dur: 6.4 },                /* 03:04 正文 */
  /* 03:11 往下滚到网友评论 */
  { t: 190.0, act: 'move', x: 400, y: 300 },                  /* 滚到网友评论 */
  { t: 190.4, act: 'scroll', win: 'br', by: 330, dur: 0.6 },
  /* 03:24 记事本：该起来确认她是谁了 */
  { t: 199.4, act: 'dbl', on: 'ic-txt' },
  { t: 200.0, act: 'open', win: 'np', x: 120, y: 92, dur: 0.8 },
  { t: 204.0, act: 'wait', dur: 8.4 },                /* 03:24 那五行字，让他读 */

  /* ---------- 03:34 百度"雾溪 失踪" ---------- */
  { t: 212.6, act: 'focus', win: 'br' },
  { t: 213.0, act: 'go', url: URL_BAIDU2 },
  { t: 214.0, act: 'wait', dur: 3.4 },
  /* 03:38 雾溪吧列表：三条，标题全是乱码 */
  { t: 217.4, act: 'click', on: 'lk-wuxibar' },
  { t: 218.0, act: 'wait', dur: 5.4 },
  /* 03:44 雾溪吧求助帖 */
  { t: 223.4, act: 'click', on: 'wx-p0' },
  { t: 224.0, act: 'wait', dur: 8.0 },
  /* 03:54 滚到 8 楼："听到我在，就不要再问了。" */
  { t: 231.5, act: 'move', x: 400, y: 300 },                  /* 滚到 8 楼那句话 */
  { t: 232.0, act: 'scroll', win: 'br', to: 'fl-8', at: 'center', dur: 0.8 },
  { t: 234.0, act: 'wait', dur: 10.6 },               /* 他盯着这一句 */
  /* 04:09 回 QQ：她头像还灰着，最后一句还是那句"晚安" */
  { t: 245.0, act: 'click', on: 'np-x' },
  { t: 246.0, act: 'focus', win: 'chat' },
  { t: 246.3, act: 'move', x: 400, y: 280 },
  { t: 246.6, act: 'scroll', win: 'chat', by: 600, dur: 0.5 },
  { t: 247.2, act: 'msg', win: 'chat', who: 'me', text: '老婆？', clock: '09:45:22' },
  { t: 249.0, act: 'wait', dur: 6.0 },

  /* ---------- 04:19 自动回复五连（每句都不一样） ---------- */
  { t: 255.0, act: 'type', gap: [0.022, 0.014], on: 'chat-input', text: '我看到新闻上说你们那里',
    clock: '09:45:23', sendAt: 258.4 },
  { t: 259.0, act: 'msg', win: 'chat', who: 'peer',
    text: '（自动回复）您好，我现在有事不在，一会再和您联系。', clock: '09:45:23' },
  { t: 259.6, act: 'wait', dur: 5.2 },
  /* 打字→发出→对方回，顺序不能反。原片 t=269 他打完发出，t=269 小雨自动回。
     这里把打字压到 2.4 秒（267.4 打完），267.6 发出，269 对方才回——不再"未发先回"。 */
  { t: 265.0, act: 'type', gap: [0.012, 0.008], on: 'chat-input', text: '我看到新闻上说你们那里有人失踪了',
    clock: '09:45:35', sendAt: 267.6 },
  { t: 269.0, act: 'msg', win: 'chat', who: 'peer', text: '（自动回复）一会再和你联系。',
    clock: '09:45:36' },
  { t: 272.0, act: 'type', gap: [0.022, 0.014], on: 'chat-input', text: '你在吗？', clock: '09:45:42', sendAt: 275.2 },
  { t: 279.0, act: 'msg', win: 'chat', who: 'peer', text: '（自动回复）我现在不在。',
    clock: '09:45:44' },
  { t: 281.0, act: 'type', gap: [0.022, 0.014], on: 'chat-input', text: '理我一下', clock: '09:45:50', sendAt: 284.0 },
  { t: 284.6, act: 'msg', win: 'chat', who: 'peer', text: '（自动回复）我在。',
    clock: '09:45:52' },
  { t: 286.6, act: 'type', gap: [0.022, 0.014], on: 'chat-input', text: '？', clock: '09:45:59', sendAt: 287.4 },
  { t: 288.0, act: 'wait', dur: 9.4 },                /* 他停在这儿，什么都没发生 */

  /* ---------- 04:59 阿凯那边：他说"自动回复怪怪的" ---------- */
  { t: 298.0, act: 'restore', win: 'kt' },
  { t: 298.4, act: 'focus', win: 'kt' },
  { t: 299.0, act: 'msg', win: 'kt', who: 'me', text: '在不', clock: '09:46:11' },
  { t: 299.6, act: 'msg', win: 'kt', who: 'peer', text: '这时候你又没有玩飞车？什么情况？',
    clock: '09:46:12' },
  { t: 301.0, act: 'wait', dur: 12.2 },
  /* 05:14 她上来了一下 又挂离开了 / 自动回复怪怪的 */
  /* 原来这里两条 type 从 313/314 同时开打，文字搅成
     "她上来了一自下 动又回复挂怪离怪开的了"，还多发一条。
     改成：先打第一句发出，停一下，再打第二句，最后对方才回。 */
  /* 原片 t=314 这几句是聊天记录里【已发出】的消息，不是正在打的字。
     之前写成两条 type 共用 kt-input，字叠成
     "她上来了一自下 动又回复挂怪离怪开的了"，还多发一条——全改成按序发出。 */
  { t: 313.4, act: 'msg', win: 'kt', who: 'me', text: '她上来了一下 又挂离开了', clock: '09:46:19' },
  { t: 314.2, act: 'msg', win: 'kt', who: 'me', text: '自动回复怪怪的', clock: '09:46:23' },
  { t: 315.0, act: 'msg', win: 'kt', who: 'peer', text: '自动回复有啥怪的 不就那几句',
    clock: '09:46:24' },
  { t: 315.6, act: 'wait', dur: 12.4 },
  /* 05:29 每次都不一样 最后回了个我在 */
  { t: 328.0, act: 'type', gap: [0.022, 0.014], on: 'kt-input', text: '每次都不一样 最后回了个我在',
    clock: '09:46:33', sendAt: 328.6 },
  { t: 329.0, act: 'msg', win: 'kt', who: 'peer', text: '。。。', clock: '09:46:35' },
  { t: 329.6, act: 'msg', win: 'kt', who: 'peer', text: '网卡了吧', clock: '09:46:36' },
  /* 05:35 还有 新朗上说她们是最近好多人失踪（他把"新浪"打成了"新朗"） */
  { t: 334.0, act: 'type', gap: [0.022, 0.014], on: 'kt-input', text: '还有 新朗上说她们是最近好多人失踪',
    clock: '09:46:47', sendAt: 334.6 },
  { t: 339.6, act: 'msg', win: 'kt', who: 'peer', text: '雾溪那个？我也看到了',
    clock: '09:46:49' },
  /* 05:44 阿凯那五句安慰 */
  { t: 343.0, act: 'msg', win: 'kt', who: 'peer', text: '你先别急', clock: '09:46:50' },
  { t: 343.8, act: 'msg', win: 'kt', who: 'peer', text: '说不定她真有事去了', clock: '09:46:51' },
  { t: 344.4, act: 'msg', win: 'kt', who: 'peer', text: '网卡的时候自动回复也会抽风的',
    clock: '09:46:53' },
  { t: 344.9, act: 'msg', win: 'kt', who: 'peer', text: '我们打卡拉兹不也老掉线么 常有的事',
    clock: '09:46:55' },
  { t: 345.4, act: 'msg', win: 'kt', who: 'peer', text: '明天说不定就没事了', clock: '09:46:56' },
  /* 05:51 嗯（一个字，然后什么都不说了） */
  { t: 350.0, act: 'type', gap: [0.022, 0.014], on: 'kt-input', text: '嗯', clock: '09:46:58', sendAt: 350.6 },
  { t: 351.4, act: 'msg', win: 'kt', who: 'peer', text: '要不要来打游戏？散散心',
    clock: '09:47:00' },
  { t: 352.0, act: 'wait', dur: 6.0 },

  /* ---------- 05:59 桌面全貌：好友列表 + 桌面图标，任务栏 9:47
     千千从 00:59 起就收在任务栏里没再打开过——音乐一直在放，但人不占屏幕。
     任务栏上那个"千千静听"标签亮着，就是这个意思。 */
  { t: 355.6, act: 'click', on: 'br-x' },                 /* 点 IE 的 × 关窗 */
  { t: 358.0, act: 'clock', text: '9:47' },
  { t: 358.2, act: 'click', on: 'kt-x' },                  /* 点阿凯聊天窗的 × */
  { t: 358.8, act: 'click', on: 'chat-x' },                /* 点小雨聊天窗的 × */
  { t: 359.6, act: 'move', x: 600, y: 600 },
  { t: 360.0, act: 'wait', dur: 7.0 },

  /* ---------- 06:07 屏幕保护程序：3 秒后进入 ---------- */
  { t: 367.0, act: 'open', win: 'ssdlg', dur: 0.5, x: 350, y: 280 },
  { t: 371.6, act: 'click', on: 'ss-ok' },
  { t: 372.2, act: 'close', win: 'ssdlg', dur: 0.3 },
  /* 06:14 3D 管道屏保。preroll 让它一出来就已经铺满屏幕 */
  { t: 373.6, act: 'ss', on: true, style: 'pipe', seed: 20081121, preroll: 12 },
  { t: 394.0, act: 'wait', dur: 1.4 },
  /* 06:36 屏保退出，回到桌面：任务栏 11:40，聊天窗滑进来，托盘 QQ 在闪 */
  { t: 395.4, act: 'ss', on: false },
  { t: 395.6, act: 'clock', text: '11:40' },
  { t: 396.0, act: 'open', win: 'chat', x: 232, y: 88, dur: 0.9 },
  /* 屏保退出后小雨头像亮了——老版 QQ 上线那一声"咚咚"，她在喊他。 */
  { t: 396.1, act: 'sfx', type: 'knock', gain: 0.8 },
  { t: 396.2, act: 'nudge', win: 'chat', dur: 5.0, hold: 0 },

  /* ---------- ⑥ 06:38 乱码刷屏：17 批，11:40:51–11:41:07 ---------- */
  { t: 398.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:40:51',
    text: '锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷\n锟斤拷' },
  { t: 398.9, act: 'msg', win: 'chat', who: 'peer', clock: '11:40:52', text: '□□□' },
  { t: 399.4, act: 'msg', win: 'chat', who: 'peer', clock: '11:40:53',
    text: '锟斤拷锟斤拷\n锟斤拷锟斤拷锟斤拷\n烫烫烫烫烫烫烫烫烫烫烫烫烫\n鎢賊灤' },
  { t: 400.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:40:54',
    text: '屯屯屯屯屯屯屯屯屯屯\n锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷\n烫烫烫烫烫烫\n锟斤拷' },
  { t: 401.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:40:55',
    text: '屯屯屯屯锟斤拷锟斤拷烫烫烫烫\n锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷\n' +
          '□□□□□□□□\n烫烫烫烫烫烫\n锟斤拷鎢賊灤锟斤拷鎢賊灤锟斤拷\n屯屯屯屯屯屯屯屯屯屯' },
  { t: 402.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:40:56',
    text: '鎢賊灤\n锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷\n锟斤拷\n烫烫烫烫烫烫烫烫烫烫' },
  { t: 403.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:40:57',
    text: '锟斤拷锟斤拷锟斤拷\n烫烫烫烫\n屯屯屯屯屯屯屯屯屯屯\n锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷\n' +
          '鎢賊灤鎢賊灤\n□□□□□□□□□□□□□□' },
  /* 06:44 他手在键盘上，只敲出了 woka */
  { t: 403.4, act: 'type', gap: [0.022, 0.014], on: 'chat-input', text: '我靠 你别吓我', clock: '11:41:01',
    speed: 2.6, sendAt: 408.2 },
  { t: 404.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:40:58',
    text: '烫烫烫烫烫烫烫烫烫烫烫烫烫\n锟斤拷\n屯屯屯屯锟斤拷锟斤拷烫烫烫烫\n' +
          '锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷\n□□□□□□□□\n烫烫烫烫烫烫' },
  { t: 405.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:40:59',
    text: '锟斤拷鎢賊灤锟斤拷鎢賊灤锟斤拷\n屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯\n' +
          '锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷\n锟斤拷\n锟斤拷锟斤拷' },
  { t: 406.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:41:00',
    text: '锟斤拷锟斤拷锟斤拷\n烫烫烫\n烫烫烫烫烫烫\n屯屯屯屯屯屯屯屯屯屯\n' +
          '锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷' },
  { t: 407.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:41:01',
    text: '烫烫烫烫\n烫烫烫烫烫烫\n锟斤拷\n屯屯屯屯锟斤拷锟斤拷烫烫烫烫' },
  { t: 408.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:41:02',
    text: '烫烫烫烫烫烫\n屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯屯\n' +
          '锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷\n锟斤拷' },
  { t: 409.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:41:03',
    text: '烫烫烫烫烫\n锟斤拷锟斤拷\n锟斤拷锟斤拷锟斤拷' },
  { t: 410.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:41:04',
    text: '屯屯屯屯屯屯屯屯屯屯\n烫烫烫烫烫烫烫\n锟斤拷\n屯屯屯屯锟斤拷锟斤拷烫烫烫烫' },
  { t: 411.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:41:05',
    text: '锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷锟斤拷\n□□□□□□□□□□\n烫烫烫烫烫烫' },
  { t: 411.4, act: 'type', gap: [0.022, 0.014], on: 'chat-input', text: '你在发什么？', clock: '11:41:05',
    sendAt: 412.3 },
  { t: 412.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:41:06',
    text: '鎢賊灤\n锟斤拷锟斤拷\n锟斤拷锟斤拷锟斤拷' },
  /* 06:54 一条链接：news.xinlang.com.cn.wuxi-xian.net —— 那个域名是假的 */
  { t: 413.0, act: 'msg', win: 'chat', who: 'peer', clock: '11:41:07',
    text: 'http://news.xinlang.com.cn.wuxi-xian.net/zhaoren/574120983.html' },
  { t: 413.4, act: 'msg', win: 'chat', who: 'peer', clock: '11:41:07',
    text: '烫烫烫烫烫烫烫烫烫烫烫烫烫\n鎢賊灤' },
  { t: 414.0, act: 'wait', dur: 9.4 },                /* 十秒。他一个都没点 */

  /* 07:04 这是什么（11:41:12），然后是那句系统提示 */
  { t: 423.4, act: 'type', gap: [0.022, 0.014], on: 'chat-input', text: '这是什么', clock: '11:41:12', sendAt: 424.0 },
  { t: 424.6, act: 'msg', win: 'chat', who: 'sys', sound: false,
    text: '对方已离线，消息将在对方上线后发送。', clock: '11:41:12' },
  { t: 425.4, act: 'wait', dur: 0.8 },

  /* 07:06 黑屏。原片 426 起全黑，到 428.27 */
  { t: 426.0, act: 'black', dur: 2.6 }
];

/* ---------- 交给引擎 ---------- */
window.defineEpisode('ep01', {
  title: '第 01 集 · 千禧网络怪谈 第一期 · 原片还原 428 秒',
  dur: 428.6,
  user: 'nightcat',
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'ie.png', ICON + 'qq.png'],
  tray: [
    { id: 'tray-360', src: ICON + '360safe.png', tip: '360安全卫士' },
    { id: 'tray-qq',  src: ICON + 'qq.png',      tip: 'QQ2008' },
    { id: 'tray-vol', src: ICON + 'audio.png',   tip: '音量' }
  ],
  /* 原片任务栏：00:06 是 9:41；05:59 跳到 9:47；06:36 是 11:40 */
  clock: '9:41',
  soundBase: '素材/声音/',
  windows: {
    qq: panelSkin, ql: loginSkin, chat: chatXY, kt: chatAK,
    dial: dialSkin, dialing: dialingSkin,
    tt: ttSkin, ttlist: ttList, br: brSkin, np: npSkin, ssdlg: ssDlg
  },
  /* 两个私聊窗：小雨（chat-*）与 阿凯（kt-*）。
     history 是小雨那窗的旧记录，原片 00:38 往上翻的就是这一段。 */
  chats: [
    { key: 'chat', win: 'chat', msgs: 'chat-msgs', input: 'chat-input', send: 'chat-send',
      names: { me: ME.name, peer: XY.name },
      history: [
        { who: 'me',   text: '我天天想你',              clock: '11-18 23:34' },
        { who: 'peer', text: '肉麻 嘿嘿',               clock: '11-18 23:35' },
        { who: 'peer', text: '我那个漂移还是不会。。',  clock: '11-19 22:15' },
        { who: 'me',   text: '方向键加shift 松开再按',  clock: '11-19 22:15' },
        { who: 'peer', text: '按了咧 直接撞墙上了',     clock: '11-19 22:16' },
        { who: 'me',   text: '笨',                      clock: '11-19 22:16' },
        { who: 'peer', text: '你才笨 哼',               clock: '11-19 22:16' },
        { who: 'me',   text: '好啦好啦 周末带你去',     clock: '11-19 22:17' },
        { who: 'me',   text: '去吧',                    clock: '11-19 22:20' },
        { who: 'peer', text: '洗完了 好冷',             clock: '11-19 22:45' },
        { who: 'me',   text: '多穿点',                  clock: '11-19 22:45' },
        { who: 'peer', text: '你给我暖暖',              clock: '11-19 22:45' },
        { who: 'me',   text: '抱抱',                    clock: '11-19 22:46' },
        { who: 'peer', text: '嘿嘿',                    clock: '11-19 22:46' },
        { who: 'peer', text: '老公今天考试怎么样',      clock: '11-20 19:30' },
        { who: 'me',   text: '估计挂了',                clock: '11-20 19:35' },
        { who: 'peer', text: '不会的 你那么聪明',       clock: '11-20 19:35' },
        { who: 'me',   text: '就你觉得我聪明',          clock: '11-20 19:36' },
        { who: 'peer', text: '那当然 我老公嘛',         clock: '11-20 19:36' },
        { who: 'me',   text: '老婆',                    clock: '11-20 23:12' },
        { who: 'peer', text: '干嘛',                    clock: '11-20 23:12' },
        { who: 'me',   text: '没事 就叫叫你',           clock: '11-20 23:13' },
        { who: 'peer', text: '傻样',                    clock: '11-20 23:13' },
        { who: 'peer', text: '我去睡了哈',              clock: '11-20 23:40' },
        { who: 'peer', text: '困死了 明天说 晚安',      clock: '11-20 23:41' },
        { who: 'me',   text: '嗯 晚安',                 clock: '11-20 23:41' }
      ] },
    { key: 'kt', win: 'kt', msgs: 'kt-msgs', input: 'kt-input', send: 'kt-send',
      names: { me: ME.name, peer: AK.name },
      history: [
        { who: 'peer', text: '今晚卡拉兹 谁来 网吧见？', clock: '11-20 19:50' },
        { who: 'me',   text: '今天不去了 陪老婆跑飞车', clock: '11-20 19:51' },
        { who: 'peer', text: '又是飞车。。',             clock: '11-20 19:51' },
        { who: 'peer', text: '鄙视',                     clock: '11-20 19:51' }
      ] }
  ],
  /* 引擎靠 url → {title,status} 这张表判断"页面加载完了没有、标题写什么" */
  pages: (function () {
    var m = {};
    PAGES.forEach(function (p) { m[p.url] = { title: p.title, status: p.status }; });
    return m;
  })(),
  browser: { win: 'br', urlField: 'br-url', titleSlot: 'br-ttext',
             statusSlot: 'br-status', backSlot: 'br-back', fwdSlot: 'br-fwd',
             loadDelay: 1.1, home: URL_17137 },
  script: SCRIPT,
  /* 原片零运镜：全片 s=1。这条表只是把"不动"写实，不是镜头设计。 */
  camera: [{ t: 0, s: 1, cx: 512, cy: 384 }, { t: 428, s: 1, cx: 512, cy: 384 }],
  shots: [
    { t: 6.4,   name: 'a_desktop' },
    { t: 13.6,  name: 'b_ctx360' },
    { t: 20.6,  name: 'c_dial' },
    { t: 30.0,  name: 'd_login' },
    { t: 35.0,  name: 'e_panel' },
    { t: 39.6,  name: 'f_history' },
    { t: 46.0,  name: 'g_qiji' },
    { t: 57.0,  name: 'h_ttplayer' },
    { t: 68.0,  name: 'i_17137' },
    { t: 75.0,  name: 'j_flycar' },
    { t: 100.0, name: 'l_akai' },
    { t: 125.0, name: 'm_baidu' },
    { t: 133.0, name: 'n_post' },
    { t: 144.0, name: 'o_reply' },
    { t: 175.0, name: 'p_sina' },
    { t: 186.0, name: 'q_news' },
    { t: 205.0, name: 'r_notepad' },
    { t: 225.0, name: 's_wuxi' },
    { t: 235.0, name: 't_wozai' },
    { t: 262.0, name: 'u_auto' },
    { t: 316.0, name: 'v_akai2' },
    { t: 360.0, name: 'w_desktop2' },
    { t: 380.0, name: 'x_pipe' },
    { t: 400.0, name: 'y_garble' },
    { t: 414.0, name: 'z_link' },
    { t: 425.0, name: 'z2_end' }
  ]
});
})();
