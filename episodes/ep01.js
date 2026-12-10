/* ============================================================
 * 第 01 集 · 剧本
 *
 * 【占位剧本】——人物、台词、网页文字都是为验证框架能力而写的原创内容，
 * 不是正式剧情。正式剧本写好后替换本文件的 SCENE / PAGES / SCRIPT 即可，
 * 引擎与皮肤都不用动。
 *
 * 这份剧本刻意把框架的能力全用了一遍：
 *   双击图标开窗口 · 拖动窗口 · 打字（拼音候选条） · 收消息
 *   地址栏输入网址回车 · 点链接跳转 · 后退/前进 · 滚动页面 · 页面乱码
 *
 * 窗口位置一律不写死：全部由 open / drag 动作算出来。
 * ============================================================ */
(function () {
"use strict";

var ICON = 'assets/icons/';
var AV   = 'assets/icons/';   /* 头像取自 QQ2008 官方头像包（80×80） */

/* ---------- 人物 ---------- */
var ME   = { name: '阿哲', avatar: AV + 'av_me.png',   level: '☀ ☀ ☀', sig: '在线' };
var PEER = { name: '小满', qq: '381722046', avatar: AV + 'av_peer.png', sig: '今天也要开心' };

/* ---------- 拼音词典：拼音前缀 -> 候选词（必须和打出的拼音对得上） ---------- */
var DICT = {
  /* zai */
  z: ['在', '再', '载', '栽', '仔'], za: ['在', '杂', '砸', '咱', '咋'], zai: ['在', '再', '载', '栽', '仔'],
  /* ni */
  n: ['你', '那', '呢', '年', '内'], ni: ['你', '泥', '拟', '逆', '腻'],
  /* hao */
  h: ['好', '还', '很', '会', '和'], ha: ['哈', '好', '还', '蛤', '虾'], hao: ['好', '号', '毫', '豪', '耗'],
  /* zen */
  ze: ['怎', '则', '责', '泽', '择'], zen: ['怎', '谮', '锃'],
  /* me */
  m: ['吗', '没', '么', '们', '每'], me: ['么', '没', '吗', '眉', '梅'],
  /* le */
  l: ['了', '来', '里', '老', '你'], le: ['了', '乐', '勒', '肋', '仂'],
  /* mei */
  mei: ['没', '美', '每', '梅', '妹'],
  /* you */
  y: ['有', '要', '也', '一', '用'], yo: ['有', '哟', '唷'], you: ['有', '又', '由', '右', '友'],
  /* a */
  a: ['啊', '阿', '呵', '吖'],
  /* xia */
  x: ['下', '想', '小', '新', '行'], xi: ['下', '西', '希', '息', '洗'],
  xia: ['下', '夏', '吓', '虾', '霞'],
  /* wu */
  w: ['我', '无', '五', '为', '问'], wu: ['无', '五', '雾', '午', '舞'],
  /* ne */
  ne: ['呢', '讷', '呐'],
  /* 搜索框打的关键词：雾溪 失踪 */
  shi: ['是', '时', '事', '十', '失'], sh: ['是', '上', '说', '什', '时'],
  zong: ['总', '纵', '宗', '踪', '棕'], zo: ['做', '坐', '作', '总', '走'],
  z: ['在', '再', '载', '栽', '总']
};

/* ---------- 网页内容 ----------
 * 2008 年真实上网路径：白度首页 → 搜关键词 → 搜索结果 → 点进贴吧 → 帖子。
 * 界面按当年真实页面还原（细节依据见 engine/desktop.css 里的注释）：
 *   白度首页 2008 版：栏目是蓝色下划线文字、搜索框向内阴影、"白度一下"灰色按钮与搜索框同行、
 *                     搜索框下挂 空间/更多/hao123、右上角登录、底部版权链接。
 *   白度贴吧：蓝色导航条、帖子列表四列、右侧吧主、楼层左侧头像+贴吧成长等级+本吧头衔、签名档。
 * 品牌名按项目惯例改一个字（百度→白度、QQ→OO）。
 *
 * 贴吧里的人物沿用聊天窗那一套，故事是"表妹失踪"——占位剧情，非正式剧本。
 * --------------------------------------------------------------- */
var URL_HOME  = 'http://www.baidu.com/';
var URL_RES   = 'http://www.baidu.com/s?wd=%CE%ED%CF%AA+%CA%A7%D7%D9';
var URL_BOARD = 'http://tieba.baidu.com/f?kw=%CE%ED%CF%AA';
var URL_POST  = 'http://tieba.baidu.com/p/10420781';

/* 楼层头像：用聊天窗同一批 QQ2008 官方头像 */
var AVT = AV;

var PAGES = [
  /* —— 白度首页（按 2008 年真实截图还原，见 临时/参考截图/05-ie-web-2008/）——
     真实版要点：logo 是红色 "Bai" + 蓝熊掌 + 红色 "百度"；栏目第一个是"新闻"不是"网页"；
     搜索框右侧有竖排的"帮助/高级"；搜索框下方是 百科/文库/hao123 | 更多>>；
     再下面一行"把百度设为主页 安装百度卫士"；页脚两组链接带竖线分隔。 */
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
      '<div class="bd-sub"><a>百科</a><a>文库</a><a>hao123</a><span class="sep">|</span><a>更多&gt;&gt;</a></div>' +
      '<div class="bd-set"><a>把白度设为主页</a><a>安装白度卫士</a></div>' +
      '<div class="bd-foot"><a>企业推广</a><span class="sep">|</span><a>搜索风云榜</a><span class="sep">|</span>' +
        '<a>关于白度</a><span class="sep">|</span><a>About Baidu</a><br>' +
        '©2008 Bai<b>du</b> 使用白度前必读 京ICP证030173号</div>' +
    '</div>'
  },

  /* —— 搜索结果页 —— */
  { url: URL_RES, title: '白度搜索：雾溪 失踪', status: '完毕', html:
    '<div class="bdr">' +
      '<div class="bdr-top"><span class="bdr-logo">白度</span>' +
        '<div class="bdr-sbox">雾溪 失踪</div><div class="bdr-btn">白度一下</div></div>' +
      '<div class="bdr-cnt">白度一下，找到相关结果约 1,240 篇</div>' +
      '<div class="bdr-item"><div class="t"><a id="lk-board" data-href="' + URL_BOARD + '">雾溪吧 - 白度贴吧</a></div>' +
        '<div class="s">雾溪县本地网友的聚集地。有人在吧里发了一个寻人帖，' +
        '说表妹在县一中读书，6 月 3 号晚上放学后就没回家……</div>' +
        '<div class="u">tieba.baidu.com/f?kw=雾溪 - <a>白度快照</a></div></div>' +
      '<div class="bdr-item"><div class="t"><a>雾溪县 2008 年 6 月治安通报</a></div>' +
        '<div class="s">6 月 3 日晚，县一中一名女生离校后失联，目前警方已介入调查。</div>' +
        '<div class="u">www.wuxi.gov.cn/xxgk/200806/t1042.htm - <a>白度快照</a></div></div>' +
      '<div class="bdr-item"><div class="t"><a>求助：我表妹不见了，有谁见过吗</a></div>' +
        '<div class="s">她那天穿白色校服，背蓝色书包，骑一辆粉色自行车。家里人已经报了警。</div>' +
        '<div class="u">bbs.wuxi2008.com/thread-1042.htm - <a>白度快照</a></div></div>' +
    '</div>'
  },

  /* —— 白度贴吧：雾溪吧 帖子列表 —— */
  { url: URL_BOARD, title: '雾溪吧 - 白度贴吧', status: '完毕', html:
    '<div class="tb">' +
      '<div class="tb-head"><span class="tb-name">雾溪吧<small>关注 1,204 · 帖子 8,331</small></span>' +
        '<span class="tb-post">发新帖</span></div>' +
      '<div class="tb-nav"><b>看帖</b><a>精品区</a><a>吧务</a><a>相册</a><a>投票</a></div>' +
      '<div class="tb-main">' +
        '<div class="tb-list">' +
          '<div class="tb-row top"><span class="c1"><span class="tag">[置顶]</span>吧规：新人必看</span>' +
            '<span class="c2">吧主</span><span class="c3">214</span><span class="c4">06-01 09:12</span></div>' +
          '<div class="tb-row top"><span class="c1"><span class="tag">[公告]</span>本吧夜间服务器维护通知</span>' +
            '<span class="c2">吧主</span><span class="c3">167</span><span class="c4">06-05 22:40</span></div>' +
          '<div class="tb-row"><span class="c1"><a id="lk-post" data-href="' + URL_POST + '">有人见过这个女孩吗？急</a></span>' +
            '<span class="c2">小满</span><span class="c3">12</span><span class="c4">06-07 20:14</span></div>' +
          '<div class="tb-row"><span class="c1"><a>高考完了，县城哪里有网吧通宵</a></span>' +
            '<span class="c2">大彪</span><span class="c3">38</span><span class="c4">06-07 19:52</span></div>' +
          '<div class="tb-row"><span class="c1"><a>家里电脑中病毒了，QQ 一直弹广告</a></span>' +
            '<span class="c2">老吴</span><span class="c3">9</span><span class="c4">06-07 18:30</span></div>' +
          '<div class="tb-row"><span class="c1"><a>东街那家音像店还在吗</a></span>' +
            '<span class="c2">阿辉</span><span class="c3">4</span><span class="c4">06-07 17:11</span></div>' +
          '<div class="tb-row"><span class="c1"><a>县一中门口新开了家奶茶店</a></span>' +
            '<span class="c2">路人甲</span><span class="c3">21</span><span class="c4">06-07 15:48</span></div>' +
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

  /* —— 白度贴吧：帖子详情 —— */
  { url: URL_POST, title: '有人见过这个女孩吗？急 - 雾溪吧 - 白度贴吧', status: '完毕', html:
    '<div class="tp">' +
      '<div class="tp-title">有人见过这个女孩吗？急</div>' +
      '<div class="tp-meta">只看该作者 · 1 楼 · 共 12 条回复</div>' +

      '<div class="fl"><div class="fl-l"><div class="u">小满</div>' +
        '<div class="lv">贴吧成长等级 3</div><div class="rank">本吧头衔 初入雾溪</div>' +
        '<img src="' + AVT + 'av_peer.png"></div>' +
        '<div class="fl-r"><div class="fl-h"><b>1 楼</b> 2008-06-07 20:14<span class="lz">楼主</span></div>' +
        '<div class="fl-c">' +
          '<p id="p1">我表妹在县一中读书，6 月 3 号晚上放学后就没回家。</p>' +
          '<p id="p2">她那天穿白色校服，背蓝色书包，骑一辆粉色自行车。</p>' +
          '<p id="p3">家里人已经报了警。有见过她的请回帖，或者打这个电话：138xxxx</p>' +
          '<p id="p4">求求大家了，帮忙顶一下。</p>' +
        '</div>' +
        '<div class="sig">签名档：今天也要开心</div>' +
        '<div class="fl-f"><a>回复</a><a>删除此发言</a></div></div></div>' +

      '<div class="fl"><div class="fl-l"><div class="u">大彪</div>' +
        '<div class="lv">贴吧成长等级 7</div><div class="rank">本吧头衔 网吧常客</div>' +
        '<img src="' + AVT + 'av_biao.png"></div>' +
        '<div class="fl-r"><div class="fl-h"><b>2 楼</b> 2008-06-07 20:16</div>' +
        '<div class="fl-c"><p id="p5">顶一个，帮你顶上去。</p></div>' +
        '<div class="sig">签名档：网吧通宵中，勿扰</div>' +
        '<div class="fl-f"><a>回复</a><a>删除此发言</a></div></div></div>' +

      '<div class="fl"><div class="fl-l"><div class="u">老吴</div>' +
        '<div class="lv">贴吧成长等级 11</div><div class="rank">本吧头衔 吧主</div>' +
        '<img src="' + AVT + 'av_wu.png"></div>' +
        '<div class="fl-r"><div class="fl-h"><b>3 楼</b> 2008-06-07 20:21</div>' +
        '<div class="fl-c"><p id="p6">东街那边好像有人看到过，不太确定。</p>' +
          '<p id="p7">帮顶。别沉。</p></div>' +
        '<div class="sig">签名档：有事留言</div>' +
        '<div class="fl-f"><a>回复</a><a>删除此发言</a></div></div></div>' +
    '</div>'
  }
];

/* ---------- 时间轴 ---------- */
var SCRIPT = [
  /* 开场：主面板已经在桌上，鼠标从右下角进来 */
  { t: -1,   act: 'open',  win: 'qq', x: 812, y: 24 },
  { t: 0.9,  act: 'dbl',   on: 'bud-xiaoman' },
  /* 聊天窗开在图标区右侧（x≥170），避免压住左两列桌面图标 */
  { t: 1.05, act: 'open',  win: 'chat', x: 230, y: 96 },
  { t: 2.3,  act: 'drag',  win: 'chat', dur: 0.95, to: { x: 172, y: 30 } },

  { t: 4.4,  act: 'msg',   who: 'peer', text: '在吗', clock: '21:38:02' },

  { t: 5.4,  act: 'type',  on: 'chat-input', segs: [
      { py: 'zai', ch: '在' }, { raw: ' ' }, { py: 'ni', ch: '你' }, { py: 'hao', ch: '好' }
    ], dict: DICT, seed: 11, typo: 0 },
  { t: 8.5,  act: 'click', on: 'chat-send', clock: '21:38:11' },

  { t: 9.9,  act: 'msg',   who: 'peer', text: '你那边下雾了吗', clock: '21:38:15' },

  /* 打开浏览器：双击桌面图标 → 窗口出现 → 拖到下面 */
  { t: 11.6, act: 'dbl',   on: 'ic-ie' },
  { t: 11.75, act: 'open', win: 'br', x: 300, y: 60 },
  { t: 13.0, act: 'drag',  win: 'br', dur: 1.0, to: { x: 172, y: 404 } },

  /* 白度首页：先点搜索框，再打关键词，最后点"白度一下"
     （after 让引擎等打字打完再点，不用手算时刻） */
  { t: 14.4, act: 'click', on: 'bd-q' },
  { t: 14.6, act: 'type',  on: 'bd-q', segs: [
      { py: 'wu', ch: '雾' }, { py: 'xi', ch: '溪' }, { raw: ' ' },
      { py: 'shi', ch: '失' }, { py: 'zong', ch: '踪' }
    ], dict: DICT, seed: 31, typo: 0, gap: [0.08, 0.06], commitGap: [0.13, 0.06] },
  { t: 14.7, act: 'click', on: 'bd-go', after: 'bd-q', delay: 0.4 },

  /* 搜索结果页要停留够久，看清再点 */
  { t: 21.0, act: 'click', on: 'lk-board' },

  /* 再点进帖子 */
  { t: 23.6, act: 'click', on: 'lk-post' },
  { t: 25.6, act: 'scroll', win: 'br', by: 62, dur: 0.9 },

  /* 后退再前进 */
  { t: 27.6, act: 'click', on: 'br-back' },
  { t: 29.0, act: 'click', on: 'br-fwd' },

  /* 页面文字在眼前坏掉 */
  { t: 30.2, act: 'garble', win: 'br', dur: 2.4, items: [
      { id: 'p1', ratio: 1, seed: 101 }, { id: 'p2', ratio: 1, seed: 202 },
      { id: 'p3', ratio: 1, seed: 303 }, { id: 'p4', ratio: 1, seed: 404 }
    ] },

  { t: 33.0, act: 'msg',   who: 'peer', text: '你看得见这片雾，对吗？', clock: '21:38:47' },

  /* 回到聊天窗打字回复 */
  { t: 34.8, act: 'click', on: 'chat-input' },
  { t: 35.0, act: 'type',  on: 'chat-input', segs: [
      { py: 'zen', ch: '怎' }, { py: 'me', ch: '么' }, { py: 'le', ch: '了' }
    ], dict: DICT, seed: 23, typo: 0 },
  { t: 35.1, act: 'click', on: 'chat-send', clock: '21:38:58', after: 'chat-input', delay: 0.4 },

  { t: 40.0, act: 'msg',   who: 'peer', text: '我在。', clock: '21:39:00' },

  /* 好友上线提示音：QQ 原版咳嗽声（system.wav） */
  { t: 3.1,  act: 'sfx',   type: 'cough', gain: 1 },
  /* 敲门声：QQ 原版 Global.wav（有人加你为好友） */
  { t: 38.6, act: 'sfx',   type: 'knock', gain: 0.9 }
];

/* ---------- 镜头：只输出裁切矩形，后期放大（所以推近必然变糊） ---------- */
var CAMERA = [
  { t: 0,    s: 1,    cx: 512, cy: 384 },   /* 桌面全景 */
  { t: 2.6,  s: 1,    cx: 512, cy: 384 },
  { t: 4.2,  s: 1.42, follow: 'chat' },     /* 推近聊天窗 */
  { t: 11.2, s: 1.42, follow: 'chat' },
  { t: 13.2, s: 1.3,  between: ['chat', 'br'], dy: 60 },  /* 拉到能同时看到两个窗 */
  { t: 19.0, s: 1.5,  follow: 'br' },       /* 推近浏览器看网页 */
  { t: 30.2, s: 1.5,  follow: 'br' },
  { t: 32.0, s: 1.7,  follow: 'br', dx: -40, dy: -20 },  /* 乱码时再近一点 */
  { t: 34.6, s: 1.7,  follow: 'br', dx: -40, dy: -20 },
  { t: 36.4, s: 1.42, follow: 'chat' },     /* 回到聊天窗 */
  { t: 41.0, s: 1.42, follow: 'chat' },
  { t: 42.0, s: 1,    cx: 512, cy: 384 }    /* 拉回全景收尾 */
];

/* ---------- 桌面图标 ----------
 * 按 2008 年真实装机清单排（不照抄原片）：
 *   系统图标（XP 装机自带）+ 常用软件 + 一个游戏 + 私人文件
 *   2008 年网吧/家用机常见装机：OO、IE、迅雷5、千千静听、暴风影音、
 *   WinRAR、卡巴斯基、BitComet、魔兽争霸III（当年网吧电竞第一，33.5% 份额）
 *
 * 排版：XP 默认是自上而下排满一列再换列。这里排两列（x=8 / x=86），
 * 第三列起就留给窗口——聊天窗/浏览器打开时会盖在图标上，这是 XP 的正常行为，
 * 但排太宽会让图标标签从窗口边缘露出一半很难看，所以只排两列。
 *
 * 图标来源（全部是真实图标，不用风格不符的替代品）：
 *   XP 原版 48px  —— assets.zip（微软 XP 图标）
 *   QQ2008 官方   —— 素材/QQ2008/图标
 *   2008 软件原版 —— 2008-soft-图标-only.zip（真解包提取，2026-12-10 装入）
 *     千千静听 5.0.1 TTPlayer.exe/128-main · 迅雷 5.7.11 Thunder5.exe/128-main
 *     暴风影音 3.07 Storm.exe/126_2052 · 360 安全卫士 safemon 绿盾
 *     音频/视频文件关联图标（千千静听 fileassoc、暴风 StormRes.dll）
 *   注意：安装包 stub 的图标（纸箱、显示器+光盘）不是软件主图标，不能用。
 * --------------------------------------------------------------- */
var ICONS = [
  /* —— 第一列：系统图标（装机自带）+ 常用工具 —— */
  { id: 'ic-mydoc',   img: ICON + 'mydoc.png',          label: '我的文档',   x: 8,  y: 8   },
  { id: 'ic-mycomp',  img: ICON + 'mycomputer.png',     label: '我的电脑',   x: 8,  y: 78  },
  { id: 'ic-net',     img: ICON + 'network.png',        label: '网上邻居',   x: 8,  y: 148 },
  { id: 'ic-recycle', img: ICON + 'recycle_empty.png',  label: '回收站',     x: 8,  y: 218 },
  { id: 'ic-rar',     img: ICON + 'winrar.svg',         label: 'WinRAR',     x: 8,  y: 288 },
  { id: 'ic-360',     img: ICON + '360safe_main.png',   label: '360安全卫士', x: 8, y: 358 },
  { id: 'ic-wow',     img: ICON + 'wow.svg',            label: '魔兽世界',   x: 8,  y: 428 },

  /* —— 第二列：上网与聊天 —— */
  { id: 'ic-qq',      img: ICON + 'qq.png',             label: 'OO2008',     x: 86, y: 8   },
  { id: 'ic-ie',      img: ICON + 'ie.png',             label: 'Internet Explorer', x: 86, y: 78 },
  { id: 'ic-qzone',   img: ICON + 'qzone.png',          label: 'OO空间',     x: 86, y: 148 },
  { id: 'ic-qqgame',  img: ICON + 'qqgame.png',         label: 'OO游戏',     x: 86, y: 218 },

  /* —— 第三列：影音与下载（窗口常驻区，被盖住也无妨） —— */
  { id: 'ic-thunder', img: ICON + 'thunder5.png',       label: '迅雷5',      x: 86, y: 288 },
  { id: 'ic-qqmusic', img: ICON + 'qqmusic.png',        label: 'OO音乐',     x: 86, y: 358 },
  { id: 'ic-music',   img: ICON + 'ttplayer.png',       label: '千千静听',   x: 86, y: 428 },
  { id: 'ic-storm',   img: ICON + 'storm.png',          label: '暴风影音',   x: 86, y: 498 },

  /* —— 右侧：私人文件（2008 年桌面常堆这些）
   *    x=936 这一列会被 OO 主面板（x=812 起）盖住，所以放在面板左侧的空白区 —— */
  { id: 'ic-folder',  img: ICON + 'folder.png',         label: '新建文件夹', x: 700, y: 300 },
  { id: 'ic-mp3',     img: ICON + 'file_mp3.png',       label: '晴天.mp3',   x: 700, y: 364 },
  { id: 'ic-avi',     img: ICON + 'file_avi.png',       label: '电影.rmvb',  x: 700, y: 428 }
];

/* ---------- 交给引擎 ---------- */
var chatSkin   = Apps.chat({ peer: PEER, me: ME, title: PEER.name });
var browserSkin = Apps.browser({ pages: PAGES, title: 'Internet Explorer' });
var panelSkin  = Apps.panel({
  me: ME, title: 'OO2008',
  groups: [
    { name: '我的好友', open: true, members: [
      { key: 'xiaoman', name: PEER.name, sig: PEER.sig, avatar: PEER.avatar, status: 'online' },
      { key: 'dabiao',  name: '大彪',     sig: '网吧通宵中', avatar: AV + 'av_biao.png', status: 'busy' },
      { key: 'laowu',   name: '老吴',     sig: '有事留言',   avatar: AV + 'av_wu.png',   status: 'leave' }
    ]},
    { name: '同学', open: true, members: [
      { key: 'ahui', name: '阿辉', sig: '', avatar: AV + 'av_g1.png', status: 'hide' }
    ]}
  ]
});

window.EP01 = {
  title: '第 01 集（占位剧本 · 框架验证）',
  dur: 42,
  wallpaper: 'assets/wall.webp',
  startIcon: ICON + 'mycomputer.png',
  icons: ICONS,
  quick: [ICON + 'mycomputer.png', ICON + 'ie.png', ICON + 'qq.png'],
  tray: [ICON + 'st_online.png', ICON + 'qq.png'],
  clock: '21:38',
  soundBase: '素材/声音/',
  garbleCharset: '◆█░■●▓▒',
  windows: {
    chat: chatSkin,
    br: browserSkin,
    qq: panelSkin
  },
  chat: {
    win: 'chat', msgs: 'chat-msgs', input: 'chat-input', send: 'chat-send',
    names: { me: ME.name, peer: PEER.name },
    history: [],
    systemNote: '以上是打招呼的内容'
  },
  browser: {
    win: 'br', urlField: 'br-url', titleSlot: 'br-title',
    statusSlot: 'br-status', backSlot: 'br-back', fwdSlot: 'br-fwd',
    loadDelay: 0.45, home: URL_HOME
  },
  pages: (function () {
    var m = {};
    PAGES.forEach(function (p) { m[p.url] = { title: p.title, status: p.status }; });
    return m;
  })(),
  script: SCRIPT,
  camera: CAMERA
};
})();
