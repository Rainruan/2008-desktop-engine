/* ============================================================
 * type-check.js —— 扫一遍剧本里的中文打字，看按「人的速度」会不会撑爆窗口
 *
 * 用法：
 *   node tools/type-check.js                  # ep01，用 human-profile 里的 2.0 字/秒
 *   node tools/type-check.js --ep ep02 --cps 2.4
 *
 * 为什么要这个：剧本里每句 type 都有一个「窗口」——
 * 从起手到 sendAt（或到下一条动作）。窗口定死了，字数是死的，
 * 于是打字速度就被剧本偷偷写死了。以前没人算这一笔，
 * 结果写出来是 3.4~15 字/秒，而原片那个人是 2.0。
 *
 * 输出 X 的行 = 按实测速度打不完，会被引擎钳成"字还没完就发"或
 * 与下一句抢同一个输入框（后者会出现两句话搅在一起）。
 * ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => {
  const i = argv.indexOf('--' + k);
  if (i < 0) return d;
  const v = argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
};
const ep = arg('ep', 'ep01');

/* 取 cps：命令行 → human-profile → 2.0 */
function profileCps() {
  try {
    const src = fs.readFileSync(path.join(ROOT, 'engine/human-profile.js'), 'utf8');
    const m = src.match(/"cps":\s*([\d.]+)/);
    return m ? +m[1] : 2.0;
  } catch (e) { return 2.0; }
}
const CPS = +arg('cps', profileCps());

const file = path.join(ROOT, 'episodes', ep + '.js');
const s = fs.readFileSync(file, 'utf8');

/* 按动作对象切（容许跨行） */
const re = /\{\s*t:\s*([\d.]+)\s*,\s*act:\s*'type'([\s\S]*?)\}/g;
const acts = [];
let m;
while ((m = re.exec(s))) {
  const body = m[2];
  const txt = (body.match(/text:\s*'([^']*)'/) || [])[1];
  if (!txt || !/[\u4e00-\u9fa5]/.test(txt)) continue;
  acts.push({
    t: +m[1],
    txt,
    n: txt.length,
    sendAt: (body.match(/sendAt:\s*([\d.]+)/) || [])[1] ? +(body.match(/sendAt:\s*([\d.]+)/) || [])[1] : null,
    dur: (body.match(/dur:\s*([\d.]+)/) || [])[1] ? +(body.match(/dur:\s*([\d.]+)/) || [])[1] : null,
    cps: (body.match(/cps:\s*([\d.]+)/) || [])[1] ? +(body.match(/cps:\s*([\d.]+)/) || [])[1] : null
  });
}

console.log(`${ep}：${acts.length} 处中文打字，按 ${CPS} 字/秒算\n`);
let bad = 0, sumOld = 0, sumNew = 0;
acts.forEach((a, i) => {
  const speed = a.cps || CPS;
  const need = a.dur !== undefined && a.dur !== null ? a.dur : a.n / speed;
  const win = a.sendAt !== null ? a.sendAt - a.t : (i + 1 < acts.length ? acts[i + 1].t - a.t : null);
  const oldGap = (a.txt.length / Math.max(0.05, win || need));
  sumOld += win || need; sumNew += Math.max(need, win || need);
  const over = win !== null && need > win - 0.05;
  if (over) bad++;
  console.log(
    (over ? ' X ' : '   ') +
    a.t.toFixed(1).padStart(6) + 's  ' +
    String(a.n).padStart(2) + '字  打' + need.toFixed(1) + 's  ' +
    (win !== null ? '窗口' + win.toFixed(1) + 's' : '末条') +
    (over ? '  超出 ' + (need - win).toFixed(1) + 's' : '') +
    '  「' + a.txt.slice(0, 16) + '」'
  );
});

console.log(`\n冲突 ${bad} / ${acts.length}`);
if (bad) {
  console.log('处理办法，按优先级：');
  console.log('  1. 给这句一个真实窗口（sendAt 往后 / 下一条往后），这是唯一不撒谎的做法');
  console.log('  2. 删字。真人打不出 14 个字只用 0.6 秒，剧本要跟着改');
  console.log('  3. 真要快（激动、喊人），显式写 cps: 4.5，别靠窗口把它逼快');
}
