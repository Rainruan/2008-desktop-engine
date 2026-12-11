/* ============================================================
 * 桌面装机清单 · 全剧共享
 *
 * 为什么单独一个文件：2008 年普通用户的桌面是"一堆东西"，
 * 不是三五个图标。每个人装的东西还不一样——阿哲爱玩游戏、
 * 小满只有几个常用软件加一堆私人文件。这些不该抄进每一集，
 * 否则第三集就会出现两种版本的桌面。
 *
 * 用法（剧本里）：
 *   icons: DESK.kit('student_boy', { files: ['zw', 'mp3', 'avi'] })
 *   icons: DESK.kit('student_girl', { drop: ['thunder'], files: ['zw', 'mp3'] })
 *
 * 坐标由这里算，剧本不用手写 x/y。两列排在左侧（x<170，
 * 聊天窗从 230 开出来不会压住图标），排不完的落到右侧空白列。
 * ============================================================ */
window.DESK = (function () {
  var ICON = 'assets/icons/';

  /* 单条目：id 全局唯一，剧本双击 / 点击就靠它 */
  var ITEM = {
    /* —— 系统 —— */
    mycomp:    { id: 'ic-mycomp',  img: 'mycomputer.png',    label: '我的电脑' },
    mydoc:     { id: 'ic-mydoc',   img: 'mydoc.png',         label: '我的文档' },
    mypics:    { id: 'ic-pics',    img: 'mypictures.png',    label: '我的照片' },
    net:       { id: 'ic-net',     img: 'network.png',       label: '网上邻居' },
    recycle:   { id: 'ic-recycle', img: 'recycle_empty.png', label: '回收站' },
    recyclefull: { id: 'ic-recycle', img: 'recycle_full.png', label: '回收站' },
    ie:        { id: 'ic-ie',      img: 'ie.png',            label: 'Internet Exploror' },
    dialup:    { id: 'ic-dialup',  img: 'broadband.png',     label: '宽带连接' },

    /* —— 聊天 / 腾讯全家桶（2008 年装机率极高） —— */
    qq:        { id: 'ic-qq',      img: 'qq.png',            label: 'OO2008' },
    qzone:     { id: 'ic-qzone',   img: 'qzone.png',         label: 'OO空间' },
    qqgame:    { id: 'ic-qqgame',  img: 'qqgame.png',        label: 'OO游戏' },
    qqmusic:   { id: 'ic-qqmusic', img: 'qqmusic.png',       label: 'OO音乐' },
    qqtv:      { id: 'ic-qqtv',    img: 'qqtv.png',          label: 'OO直播' },
    qqmail:    { id: 'ic-qqmail',  img: 'qqmail.png',        label: 'OO邮箱' },
    qqdisk:    { id: 'ic-qqdisk',  img: 'qqdisk.png',        label: 'OO硬盘' },

    /* —— 影音下载 —— */
    ttplayer:  { id: 'ic-music',   img: 'ttplayer.png',      label: '千千静聆' },
    storm:     { id: 'ic-storm',   img: 'storm.png',         label: '暴凤影音' },
    thunder:   { id: 'ic-thunder', img: 'thunder5.png',      label: '迅蕾5' },
    thunderdl: { id: 'ic-xkankan', img: 'thunder_dl.png',    label: '迅蕾看看' },

    /* —— 工具 —— */
    rar:       { id: 'ic-rar',     img: 'winrar.svg',        label: 'WinRAB' },
    safe360:   { id: 'ic-360',     img: '360safe_main.png',  label: '361安全卫士' },
    calc:      { id: 'ic-calc',    img: 'calc.png',          label: '计算器' },
    notepad:   { id: 'ic-note',    img: 'textfile.png',      label: '记事本' },
    task:      { id: 'ic-task',    img: 'task.png',          label: '任务计划' },

    /* —— 游戏 —— */
    wow:       { id: 'ic-wow',     img: 'wow.svg',           label: '魔狩世界' },

    /* —— 私人文件（每个人都不一样，放在 files 里） —— */
    folder:    { id: 'ic-folder',  img: 'folder.png',        label: '新建文件夹' },
    mp3:       { id: 'ic-mp3',     img: 'file_mp3.png',      label: '音乐.mp3' },
    avi:       { id: 'ic-avi',     img: 'file_avi.png',      label: '电影.rmvb' },
    mp4:       { id: 'ic-mp4',     img: 'file_mp4.png',      label: '手机录像.3gp' },
    doc:       { id: 'ic-zw',      img: 'textfile.png',      label: '作文.doc' },
    pic:       { id: 'ic-pic',     img: 'image.png',         label: '照片.jpg' },
    wav:       { id: 'ic-wav',     img: 'audio.png',         label: '录音.wav' }
  };

  /* 常用装机组合。顺序就是桌面上的排列顺序。 */
  var KIT = {
    /* 普通男学生机（2008 网吧 / 家用）：游戏 + 下载 + 影音 */
    student_boy: ['mycomp', 'mydoc', 'net', 'recycle', 'ie', 'qq',
                  'qzone', 'qqgame', 'thunder', 'thunderdl', 'qqmusic',
                  'ttplayer', 'storm', 'wow', 'rar', 'safe360', 'dialup'],

    /* 普通女学生机：软件少一点、私人文件多，桌面更干净 */
    student_girl: ['mycomp', 'mydoc', 'mypics', 'recycle', 'qq', 'ie',
                   'ttplayer', 'qzone', 'qqmusic', 'qqgame', 'storm',
                   'notepad', 'rar', 'calc', 'dialup'],

    /* 网吧机：只有上网和游戏，没有私人文件 */
    netbar: ['mycomp', 'ie', 'qq', 'qqgame', 'thunderdl', 'wow', 'rar', 'storm', 'ttplayer'],

    /* 办公机：Office 味重，游戏少 */
    office: ['mycomp', 'mydoc', 'net', 'recycle', 'ie', 'qq',
             'qqmail', 'rar', 'safe360', 'calc', 'task', 'dialup']
  };

  var COL_W = 86, ROW_H = 70, X0 = 8, Y0 = 8, ROWS = 10;

  /* 排版：前 cols 列从左上依次排，排满后落到右侧空白列（rightX） */
  function layout(keys, opt) {
    opt = opt || {};
    var cols = opt.cols || 2, rightX = opt.rightX || 700;
    var out = [], n = 0;
    (keys || []).forEach(function (k) {
      var it = ITEM[k];
      if (!it) return;
      var pos;
      if (n < cols * ROWS) {
        pos = { x: X0 + Math.floor(n / ROWS) * COL_W, y: Y0 + (n % ROWS) * ROW_H };
      } else {
        var m = n - cols * ROWS;
        pos = { x: rightX, y: 300 + m * 64 };
      }
      out.push({ id: it.id, img: ICON + it.img, label: it.label, x: pos.x, y: pos.y });
      n++;
    });
    return out;
  }

  /* kit(name, { drop:['thunder'], add:['notepad'], files:['mp3','doc'], len:{...} }) */
  function kit(name, opt) {
    opt = opt || {};
    var keys = (KIT[name] || KIT.student_boy).slice();
    (opt.drop || []).forEach(function (k) {
      var i = keys.indexOf(k); if (i >= 0) keys.splice(i, 1);
    });
    keys = keys.concat(opt.add || []);
    (opt.files || []).forEach(function (k) {
      keys.push(k);
      var it = ITEM[k];
      if (it && opt.label && opt.label[k]) it = null;   /* 只读，别改字典 */
    });
    var icons = layout(keys, opt);
    /* 私人文件可以临时改名（"雾溪.mp3" 而不是"音乐.mp3"） */
    if (opt.label) icons.forEach(function (ic) {
      Object.keys(ITEM).forEach(function (k) {
        if (ITEM[k].id === ic.id && opt.label[k]) ic.label = opt.label[k];
      });
    });
    return icons;
  }

  return { kit: kit, layout: layout, item: ITEM, kits: KIT };
})();
