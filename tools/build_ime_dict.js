/* ============================================================
 * 构建通用拼音输入法索引 → assets/ime/pinyin.js  (window.IME_DICT)
 *
 *   node tools/build_ime_dict.js
 *
 * 输出结构：
 *   { maxSyl: 6, map: { "w": "我为无位问…", "wu": "无五物…", "nihao": "你好…" } }
 *   键 = 拼音前缀（含词组全拼）
 *   值 = 该前缀下的候选，已排好序；词组在前，单字在后
 *
 * 为什么要这么建：
 *   旧 DICT 是手写表，只能打表里那几个字，换个字就得人肉补表，
 *   而且空格硬上屏 —— 候选条显示「下西希息洗」，屏幕上蹦出「溪」。
 *   这里把「拼音」彻底从剧本里拿掉：剧本只写字，引擎自己反查拼音、
 *   自己算候选、目标字排第几就按第几个数字键。任何字都能打。
 *
 * 排序三条规则（决定候选条看起来像不像 2008 年的输入法）：
 *   1) 完整音节优先于更长的音节：打 xi，先出「系西希息洗」，不出「下小想」
 *   2) 同音节内按常用度：TOP 里手排的高频字在前
 *   3) 词组优先于单字：打 shangban，先出「上班」
 *
 * 局限（要认）：真正的 2008 词频表（微软拼音/搜狗）拿不到了，
 * 常用度是近似。观众不会逐条核对，但「第 1 候选要像话」这条必须守住。
 * ============================================================ */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { pinyin } = require(path.join(ROOT, 'node_modules', 'pinyin-pro'));

/* 高频字：按大致词频从高到低手排，只影响谁排在第 1 位。
   注意：这里排的是「同音节内的次序」，不是全局——打 xi 时「西/系/希/息」
   必须压过「下/小/想」，所以同音节常用字要专门补进来。 */
const TOP =
  '的一是了我不人在他有这个上们来到时大地为子中你说生国年着就那和要她出也得里后自以会家可下来过天去能对小多然于心学么之都好看起发当没成只如事把还用第样道想作种开美总从无情己面最女但现前些所同日手又行意动方期它头经长儿回位分爱老因很给名法间知世什两次使身者被高已亲其进此话常与活正感见明问力理点文几定本公特做外孩相西果走将月十实向声车全信重三机工物气每并别真打太新比才便夫再书部水像眼等体却加电主界门利海受听表德少克代员许先口由死安写性马光白或住难望教命花结乐色更拉东神记处让母父应直字场平报友关放至张认接告入笑内英军候民岁往何度山觉路带万男边风解叫任金快原满拿班黄恐怕言清练树故办欢设段省热支般根整切近期黑皮构独冷视块城曲恶诉异节落刻验座倒桌餐脚急室夜雨喜怪慢怕累睡音票钱饭菜肉蛋糖茶酒烟药病医院校课椅床窗墙顶板街桥河湖江石土沙雪云雷星亮影照' +
  '五系希息洗细吸习溪踪失雾楼灯血液梦醒哭喊声动静黑白色字句段落屏幕鼠标键盘网络信号连接断线乱码错误系统文件程序病毒木马账号密码登录退出注册会员帖子楼层回复主题置顶精华版主管理员删除屏蔽封禁举报投诉客服热线电话短信消息留言私信好友列表群组邀请通过拒绝添加备注昵称头像签名状态在线离线隐身忙碌离开忙碌请勿打扰';

/* 国标汉字集：GB2312 一级+二级共 6000 多字，是一台 2008 年的电脑真正会出现的字。
   用它过滤掉「乄/倵/偺」这类 GBK 扩展区的怪字——不过滤，候选条一眼假。 */
function gbSet() {
  const dec = new TextDecoder('gbk'), set = new Set();
  for (let hi = 0xB0; hi <= 0xF7; hi++) {
    for (let lo = 0xA1; lo <= 0xFE; lo++) {
      const s = dec.decode(Uint8Array.from([hi, lo]));
      if (s.length === 1 && s !== '\uFFFD') set.add(s);
    }
  }
  return set;
}
const GB = gbSet();

/* 高频词：词组优先于单字。只收日常聊天真会打的词 */
const WORDS = (
  '你好 在吗 在不在 什么 怎么 怎么样 这样 那样 知道 觉得 现在 开始 已经 然后 一起 孩子 事情 消息 ' +
  '聊天 上班 下班 今天 明天 昨天 晚上 早上 中午 上午 下午 电话 电脑 上网 学校 老师 同学 朋友 ' +
  '时间 一下 没有 可以 我们 你们 他们 自己 真的 不是 就是 还是 但是 因为 所以 如果 时候 东西 ' +
  '地方 那里 这里 哪儿 干嘛 没事 有空 出去 回来 吃饭 睡觉 回家 妈妈 爸爸 哥哥 姐姐 弟弟 妹妹 ' +
  '谢谢 对不起 没关系 好的 行吧 知道了 不要 不能 不会 不敢 看到 听见 感觉 记得 忘了 难过 开心 ' +
  '害怕 奇怪 正常 突然 好像 应该 可能 大概 一直 总是 刚才 后来 最后 一点 很多 太少 全都 别的 ' +
  '照片 视频 文件 号码 手机 网吧 游戏 音乐 下载 打开 关闭 删除 复制 粘贴 发送 接收 收到 转发'
).split(/\s+/).filter(Boolean);

const rank = new Map();
for (let i = 0; i < TOP.length; i++) if (!rank.has(TOP[i])) rank.set(TOP[i], i);
const TIER2 = 5000;

/* ---- 1. 单字索引：prefix -> [[char, exact], ...] ---- */
const bucket = {};               /* prefix -> { exact: [], loose: [] } */
const seen = new Set();

function addChar(ch) {
  if (seen.has(ch)) return;
  seen.add(ch);
  if (!GB.has(ch)) return;                 /* 只用国标字，怪字不进候选 */
  const py = pinyin(ch, { toneType: 'none', type: 'array', multiple: true });
  if (!py || !py.length) return;
  const syls = new Set();
  py.forEach(s => {
    s = String(s).toLowerCase().replace(/[^a-z]/g, '');
    if (s) syls.add(s);
  });
  if (!syls.size) return;
  const r = rank.has(ch) ? rank.get(ch) : TIER2 + ch.charCodeAt(0);
  syls.forEach(s => {
    for (let n = 1; n <= s.length; n++) {
      const p = s.slice(0, n);
      const b = bucket[p] || (bucket[p] = { exact: [], loose: [] });
      (n === s.length ? b.exact : b.loose).push([ch, r]);
    }
  });
}

for (let cp = 0x4e00; cp <= 0x9fa5; cp++) addChar(String.fromCharCode(cp));

/* ---- 2. 词组：全拼 -> 词，排在单字前面 ----
   注意只从"第二个音节"开始登记（时间 → shij / shiji / shijian），
   否则打 shi 时会蹦出「时间」压住「是/时/事」，一眼假。 */
const wmap = {};
WORDS.forEach((w, wi) => {
  const syls = pinyin(w, { toneType: 'none', type: 'array' })
    .map(s => String(s).toLowerCase().replace(/[^a-z]/g, '')).filter(Boolean);
  if (!syls.length) return;
  const py = syls.join('');
  if (py.length < 2) return;
  const from = (syls[0] || '').length + 1;
  for (let n = from; n <= py.length; n++) {
    const p = py.slice(0, n);
    (wmap[p] || (wmap[p] = [])).push([w, wi]);
  }
});

/* ---- 3. 合并输出 ---- */
const out = {};
const CAP = 60;
Object.keys(bucket).forEach(p => {
  const b = bucket[p];
  b.exact.sort((a, c) => a[1] - c[1]);
  b.loose.sort((a, c) => a[1] - c[1]);
  /* 完整音节优先，然后才是更长的音节。
     同一前缀下要去重：多音字（捻 niǎn/niē）会在前缀 ni 上被推两次。 */
  const seenP = new Set(), arr = [];
  b.exact.concat(b.loose).forEach(x => {
    if (seenP.has(x[0])) return;
    seenP.add(x[0]);
    arr.push(x[0]);
  });
  out[p] = arr.slice(0, CAP).join('');
});

const wout = {};
Object.keys(wmap).forEach(p => {
  const seenW = new Set(), arr = [];
  wmap[p].sort((a, c) => a[1] - c[1]).forEach(x => { if (!seenW.has(x[0])) { seenW.add(x[0]); arr.push(x[0]); } });
  if (arr.length) wout[p] = arr;
});

let total = 0, maxLen = 0;
Object.keys(out).forEach(p => { total += out[p].length; maxLen = Math.max(maxLen, p.length); });

const dest = path.join(ROOT, 'assets', 'ime');
fs.mkdirSync(dest, { recursive: true });
const file = path.join(dest, 'pinyin.js');
fs.writeFileSync(file,
  '/* 由 tools/build_ime_dict.js 生成，勿手改。重建：node tools/build_ime_dict.js */\n' +
  'window.IME_DICT=' + JSON.stringify({ v: 3, maxSyl: maxLen, map: out, words: wout }) + ';\n',
  'utf8');

console.log('单字前缀:', Object.keys(out).length, '| 词组前缀:', Object.keys(wout).length,
            '| 单字条目:', total, '| 体积:', (fs.statSync(file).size / 1024).toFixed(0) + ' KB');
console.log('抽查（每个前缀取前 8 个候选）:');
['w', 'wu', 'xi', 'shi', 'zong', 'za', 'ni', 'zai', 'nihao', 'shijian', 'shij', 'shangban', 'xiao'].forEach(p => {
  const w = (wout[p] || []).slice(0, 3);
  const c = (out[p] || '').slice(0, 8).split('');
  console.log('  ' + p.padEnd(9), w.concat(c).join(' ') || '(无)');
});
