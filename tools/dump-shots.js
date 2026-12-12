/* 把原片拆解 JSON 直出成可读的逐条清单（不加任何解释）
   用法：node tools/dump-shots.js
   输入：参考资料/第一集原片提取-2026-12-10/00-文档/千禧网络怪谈第一期-完整剧本-shots.json
   输出：剧本/第01集-逐条数据.md                                        */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const src = path.join(root, '参考资料/第一集原片提取-2026-12-10/00-文档/千禧网络怪谈第一期-完整剧本-shots.json');
const dst = path.join(root, '剧本/第01集-逐条数据.md');
const d = JSON.parse(fs.readFileSync(src, 'utf8'));

let out = '# 第01集 · 原片逐条数据（机器直出，未加解释）\n\n';
out += '来源：' + d.source + ' · total_entries=' + d.total_entries +
       ' · 实际条目=' + d.shots.length + ' · 末条 t=' + d.shots[d.shots.length - 1].t + '\n\n';
out += '格式：t / 场景 / 说话人 / 聊天时间 / 正文。正文里的换行用 " / " 表示。\n';

let last = null;
d.shots.forEach(s => {
  if (s.scene !== last) { out += '\n## ' + s.scene + '\n\n'; last = s.scene; }
  out += '- t=' + s.t + ' ' + s.mmss + ' | ' + s.speaker +
         (s.chat_time ? ' @' + s.chat_time : '') + ' | ' +
         String(s.text).replace(/\n/g, ' / ') + '\n';
});
fs.writeFileSync(dst, out);
console.log('written', dst, out.length, 'chars');
