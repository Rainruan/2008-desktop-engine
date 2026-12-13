/* ============================================================
   真实网页素材库
   ------------------------------------------------------------
   这些不是 CSS 拼出来的页面，是从 Internet Archive 抓下来的
   2008 年真实整页截图（1024 宽，与当年 1024×768 屏幕一致，
   1:1 显示不做缩放，字号才是真的 12px 宋体）。

   为什么必须用真图：那个年代的门户，"年代感"九成来自图片
   ——横幅广告、图片新闻、栏目标题条、排行榜小图标。
   文字只占很小一部分，用 div 拼出来永远是"纯文字网页"。

   用法（剧本里）：
     { t: 61.0, act: 'open', win: 'br' }        // 开浏览器
     { t: 62.0, act: 'nav',  to: 'games' }      // 打开这个站的首页
     // 需要点图上某个位置时，给该页配 hots（见下）

   加新页面：
     1. 把整页截图放进 assets/web/
     2. 在 defs 里登记 { f, w, h, url, title }
     3. 剧本里 act:'nav', to:'<key>'
   ============================================================ */
(function () {
  var A = 'assets/web/';

  var defs = {
    /* ---------- 抓下来的三个"门面" ---------- */
    sina: {
      f: A + 'sina-news.png', w: 1024, h: 10845,
      url: 'http://news.sina.com.cn/',
      title: '新闻中心首页_新浪网',
      note: '2008-12-16 快照。顶部汽车广告、嘉年华传媒、焦点专题全在'
    },
    games: {
      f: A + 'gamer-17173.png', w: 1024, h: 5322,
      url: 'http://www.17137.com/',
      title: '17137.com 中国网游第一门户',
      note: '2008-11-21 快照。剧里的 17137 用它的版式（logo 保留原样，见 README 说明）'
    },
    baidu: {
      f: A + 'baidu.png', w: 1024, h: 900,
      url: 'http://www.baidu.com/',
      title: '白度一下，你就知道',
      note: '2008-11-21 快照。真 logo、真搜索框、©2008 Baidu'
    },

    /* ---------- 用户提供的四张（1024×1200 首屏） ---------- */
    mop: {
      f: A + 'old/猫扑-2007.png', w: 1024, h: 1200,
      url: 'http://www.mop.com/',
      title: '猫扑 - 大杂烩',
      note: '2007 猫扑首屏。论坛帖子列表，适合"他逛论坛"的镜头'
    },
    '4399': {
      f: A + 'old/4399小游戏-2008.png', w: 1024, h: 1200,
      url: 'http://www.4399.com/',
      title: '4399小游戏 - 免费在线小游戏',
      note: '2008 4399 首屏。满屏小游戏缩略图，最热闹的一张'
    },
    '163': {
      f: A + 'old/网易163-2006.png', w: 1024, h: 1200,
      url: 'http://www.163.com/',
      title: '网易 - 中国领先的互联网技术公司',
      note: '2006 网易首屏。红白配色，邮件入口在左上'
    },
    qidian: {
      f: A + 'old/起点中文网-2008.png', w: 1024, h: 1200,
      url: 'http://www.qidian.com/',
      title: '起点中文网 - 原创文学门户',
      note: '2008 起点首屏。书架、排行榜、新书榜'
    }
  };

  /* 生成一个"整页截图"页面。
     o.hots: [{ id, x, y, w, h, to }]
       id  热区元素 id（剧本 click on:'lk-xxx' 能点中）
       x/y 相对页面左上角（像素，1024 空间）
       to  点了跳到哪个 url（不写就只是可点，不跳转）
     o.crop: { y, h } 只显示图的一段（省内存，用于长页面只取首屏） */
  function html(key, o) {
    o = o || {};
    var d = defs[key];
    if (!d) throw new Error('WebPages: 没有这个页面 "' + key + '"');
    var hots = '';
    (o.hots || []).forEach(function (h) {
      hots += '<div class="hot" id="' + h.id + '"' +
        ' style="left:' + h.x + 'px;top:' + h.y + 'px;width:' + h.w + 'px;height:' + h.h + 'px"' +
        (h.to ? ' data-href="' + h.to + '"' : '') + '></div>';
    });
    return '<div class="shot" style="width:' + d.w + 'px;height:' + d.h + 'px">' +
      '<img src="' + d.f + '" width="' + d.w + '" height="' + d.h + '" draggable="false">' +
      hots + '</div>';
  }

  /* 页面定义（给 PAGES 用）：url / title 默认从 defs 取，
     但允许剧本覆盖——剧里的域名是虚构的（xinlang / baidoo / 17137），
     地址栏必须显示虚构域名，否则和台词对不上。 */
  function page(key, o) {
    o = o || {};
    var d = defs[key];
    if (!d) throw new Error('WebPages: 没有这个页面 "' + key + '"');
    return {
      url: o.url || d.url,
      title: o.title || d.title,
      status: '完毕',
      html: html(key, o),
      shot: true
    };
  }

  /* 预加载：截图时如果图片还没解码，第一帧会是空白。
     render.js 打开页面后调一次，等所有图 decode 完再开始截。 */
  function preload(keys) {
    var list = keys || Object.keys(defs);
    return Promise.all(list.map(function (k) {
      return new Promise(function (res) {
        var im = new Image();
        im.onload = im.onerror = function () { res(); };
        im.src = defs[k].f;
      });
    }));
  }

  window.WebPages = { defs: defs, html: html, page: page, preload: preload };
})();
