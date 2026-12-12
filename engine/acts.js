/* ============================================================
 * 动词表（action registry）· engine/acts.js
 *
 * 为什么要这个东西：
 *   剧本里 `qqReply` / `openApp` / `iePage` 这些词，是【某一类故事】的说法，
 *   不是引擎的物理动作。把它们写进 desktop.js 的 if/else 链，等于让
 *   "QQ 的说话方式"住进内核——下一部片子讲别的东西，内核里就多一堆死代码。
 *
 * 分成两层：
 *   内核原语（desktop.js）   open / close / dbl / click / type / msg / go / scroll
 *                            / skin / clock / tt / balloon / black …
 *                            这些是"一台 Windows 能做的物理动作"，跟剧情无关。
 *   动词（本文件 + 各集的 vocab-*.js）
 *                            qqReply = msg + 时间戳；openApp = open 一组窗口；
 *                            iePage = go；focusWindow = focus …
 *                            这些是"这类片子的说法"，可以整包复用、可以只给某几集。
 *
 * 一个动词长这样：
 *   Acts.define('qqReply', function (a, t, K) {
 *     K.msg({ who: 'peer', text: a.text, clock: a.clock, win: a.win });
 *   });
 *
 *   a  = 剧本里那一条动作（原样，别的字段都在）
 *   t  = 引擎按游标算好的起始时刻
 *   K  = 原语包（kit）：K.open / K.close / K.dbl / K.click / K.type / K.msg /
 *        K.go / K.scroll / K.skin / K.clock / K.tt / K.balloon / K.focus /
 *        K.time() / K.win(key) / K.openWin(key) / K.mouse() / K.fieldText(field)
 *
 * 三条约定，破坏它这套东西就没意义了：
 *   1. 动词里不许出现 DOM 查询、不许碰 WINS —— 要用窗口就 K.open('chat')。
 *      这样动词可以在任何一集、任何一套皮肤上跑。
 *   2. 动词不许自己算时间。t 是游标给的，dur 是这条动作占的长度；
 *      想"晚一点再发"就多写一条动作，别在动词里 setTimeout。
 *   3. 动词只描述"发生了什么"，不描述"怎么画"。画面永远由 t 纯函数渲染。
 * ============================================================ */
window.Acts = (function () {
  'use strict';

  var verbs = Object.create(null);

  function define(name, fn) {
    if (typeof fn !== 'function') throw new Error('Acts.define(' + name + ') 需要函数');
    verbs[name] = fn;
    return fn;
  }
  /* 整包注册：Acts.defineAll({ a: fn, b: fn }) —— 一份词汇表一个文件 */
  function defineAll(obj) {
    for (var k in obj) if (typeof obj[k] === 'function') define(k, obj[k]);
  }
  function get(name) { return verbs[name] || null; }
  function has(name) { return !!verbs[name]; }
  function list() { return Object.keys(verbs).sort(); }

  return { define: define, defineAll: defineAll, get: get, has: has, list: list };
})();
