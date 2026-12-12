/**
 * 生成「汉字 → 拼音」表：assets/ime/char2py.js
 *
 * 为什么需要：`assets/ime/pinyin.js` 是 拼音→候选字，打字时用它决定按哪个数字键；
 * 但剧本现在只写 `text:"在吗"`（人话），引擎得自己知道「在」该敲 zai。
 * 反向查 IME_DICT 不可行——多音字会挑错读音（说 shuo/shui、行 xing/hang），
 * 候选条就会显示一个不含该字的拼音，一眼穿帮。
 *
 * 所以用 pinyin-pro 的词典（带词频、按最常见读音）离线性生成一张正查表。
 * 字符集取 IME_DICT 里出现过的全部汉字（GB2312 全集 + 常用词），保证两边一致。
 *
 * 用法：node tools/build_char2py.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pinyin } = require('pinyin-pro');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'assets/ime/pinyin.js'), 'utf8');

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(src, sandbox);
const D = sandbox.window.IME_DICT;

/* 收集字符集（只取汉字） */
const set = new Set();
Object.keys(D.map || {}).forEach(py => {
  for (const ch of D.map[py]) if (/[\u4e00-\u9fa5]/.test(ch)) set.add(ch);
});
const chars = Array.from(set).sort();
console.log('字符数', chars.length);

/* 一次性转（pinyin-pro 对整串做上下文判断，比逐字准） */
const pys = pinyin(chars.join(''), { type: 'array', toneType: 'none', nonZh: 'consecutive' });
console.log('拼音数', pys.length, pys.length === chars.length ? '（对齐）' : '（不对齐，改用逐字）');

const map = {};
if (pys.length === chars.length) {
  chars.forEach((ch, i) => { map[ch] = pys[i]; });
} else {
  chars.forEach(ch => { map[ch] = pinyin(ch, { toneType: 'none' }); });
}

/* 抽查几个多音字（这几个历史上最容易错） */
['说', '行', '了', '的', '还', '着', '都', '长'].forEach(ch => {
  console.log('  抽查', ch, '→', map[ch]);
});

const out =
  '/* 由 tools/build_char2py.js 生成，勿手改。重建：node tools/build_char2py.js\n' +
  ' * 汉字 → 拼音（不带声调），给「剧本只写 text、不写拼音」用。 */\n' +
  'window.CHAR2PY=' + JSON.stringify(map) + ';\n';

fs.writeFileSync(path.join(root, 'assets/ime/char2py.js'), out, 'utf8');
console.log('已写 assets/ime/char2py.js',
  (Buffer.byteLength(out) / 1024).toFixed(1) + 'KB');
