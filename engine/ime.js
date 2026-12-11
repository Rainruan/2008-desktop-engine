/* ============================================================
 * 通用拼音输入法 · 运行时
 *
 * 目标：剧本只写字，不写词典。
 *   { py:'wu', ch:'雾' }  → 引擎自己反查候选、自己数「雾」排第几、
 *   自己决定按数字键还是翻页 —— 候选条和上屏永远对得上。
 *
 * 数据：assets/ime/pinyin.js（window.IME_DICT，由 tools/build_ime_dict.js 生成）
 *
 * 行为尽量贴近 2008 年的全拼输入法：
 *   - 候选 5 个一页（搜狗/微软拼音都是 5）
 *   - 数字键 1-5 选词，空格选第一个
 *   - '=' 下翻页 / '-' 上翻页（智能ABC 的操作习惯）
 *   - 完整音节优先：打 xi，先出「西喜系希息」，不先出「下小想」
 * ============================================================ */
window.IME = (function () {
  'use strict';

  var D = null, cache = {};
  var PAGE = 5;

  function load(d) {
    D = d || window.IME_DICT || null;
    cache = {};
    return !!D;
  }
  function ready() { return !!D; }

  /* 候选全表（词组在前，单字在后） */
  function cands(py) {
    if (!D || !py) return [];
    if (cache[py]) return cache[py];
    var ws = (D.words && D.words[py]) || [];
    var cs = (D.map && D.map[py]) || '';
    var out = ws.concat(cs ? cs.split('') : []);
    cache[py] = out;
    return out;
  }

  /* 打词组时中途没有对应前缀（例如罕见词），退回最后一个完整音节，
     保证候选条不会突然空掉——空候选条是最容易穿帮的一帧。 */
  function loose(prefix) {
    if (!D) return [];
    for (var i = 1; i < prefix.length; i++) {
      var suf = prefix.slice(i);
      if ((D.map && D.map[suf]) || (D.words && D.words[suf])) return cands(suf);
    }
    return [];
  }

  function pageOf(py, p) {
    var a = cands(py);
    if (!a.length) a = loose(py);
    return a.slice(p * PAGE, p * PAGE + PAGE);
  }

  /* 目标字在候选里的位置；-1 表示词典里没有 */
  function indexOf(py, ch) {
    var a = cands(py);
    var i = a.indexOf(ch);
    if (i >= 0) return i;
    /* 词组里没有、单字里有：说明剧本写的是单字但词组压在前面，仍能选中 */
    var j = loose(py).indexOf(ch);
    return j >= 0 ? j : -1;
  }

  /* 把一段 {py, ch} 翻译成按键计划 */
  function plan(seg) {
    var py = String(seg.py || '').toLowerCase().replace(/[^a-z]/g, '');
    var ch = seg.ch;
    var idx = indexOf(py, ch);
    var page = idx < 0 ? 0 : Math.floor(idx / PAGE);
    var sel  = idx < 0 ? -1 : idx % PAGE;
    return {
      py: py,
      commit: ch,
      idx: idx,
      page: page,
      sel: sel,                 /* -1 = 没找到，只能空格硬上屏（会在控制台报警） */
      found: idx >= 0,
      letters: py.split('').map(function (_, i) { return py.slice(0, i + 1); })
    };
  }

  return {
    load: load, ready: ready, cands: cands, pageOf: pageOf,
    indexOf: indexOf, plan: plan, PAGE: PAGE
  };
})();
