/* ============================================================
 * fit-human.js —— 从真实操作录像的鼠标轨迹里，量出「这个人的手」
 *
 * 用法：
 *   node tools/fit-human.js                 # 默认：置信度 0.85 + 几何一致性桥接
 *   node tools/fit-human.js --strict        # 只用 confidence ≥ 0.85（对照用）
 *   node tools/fit-human.js --minconf 0.9
 *   node tools/fit-human.js --src <目录>
 *
 * 输出：
 *   engine/human-profile.js（引擎直接读的常数表）
 *   控制台报告：每个参数「数据给的」vs「引擎现在写的」
 *
 * ---------- 关于 confidence ≥ 0.85 这条规则 ----------
 * 方向是对的：低置信里混着假锁定（锁到托盘图标、锁到桌面图案上）。
 * 但直接硬切会把【移动过程】整个切掉——因为光标在动的时候帧是糊的，
 * 检测器给的分本来就低。实测：603 个「运动帧」里只有 149 个 ≥0.85，
 * 而 574 个低置信帧里有 389 个（68%）精确落在前后两个高置信锚点的连线上，
 * 偏差中位数是 0 像素——这不是假锁定，是模糊。
 *
 * 所以默认规则是：≥0.85 全收；<0.85 的，只有落在前后锚点连线 40px 内才收。
 * 跳出去的那些照旧丢掉。--strict 可以退回纯 0.85，两个结果都会打出来对照。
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
const MINCONF = +arg('minconf', 0.85);
const STRICT = !!arg('strict', false);
const BRIDGE_PX = 40;          /* 1440 空间下允许的低置信偏离 */
const SRC = arg('src', 'C:/Users/志豪/Desktop/隔空传送/原片');
const ZOOM = 1440 / 1024;      /* 原片 1440×1080 = 桌面 1024×768 × 1.40625 */

/* ---------- 1. 分镜表 ---------- */
function loadShots(file) {
  const md = fs.readFileSync(file, 'utf8');
  const shots = [];
  md.split(/\r?\n/).forEach(l => {
    const m = l.match(/^###\s*镜头\s*(\d+)｜([\d.]+)[–\-]([\d.]+)s｜(.+?)（([\d.]+)s/);
    if (!m) return;
    const title = m[4];
    const kind = /黑屏/.test(title) ? '黑屏' : /文字特写/.test(title) ? '文字' : /特写/.test(title) ? '窗口' : '全景';
    shots.push({ n: +m[1], t0: +m[2], t1: +m[3], title, kind, len: +m[5] });
  });
  return { shots, md };
}

/* ---------- 2. 轨迹 ---------- */
function loadTrace(file) {
  const L = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(s => s.trim());
  const rows = [];
  for (let i = 1; i < L.length; i++) {
    const p = L[i].split(',');
    if (p.length < 4) continue;
    const x = p[1] === '' ? null : +p[1];
    const y = p[2] === '' ? null : +p[2];
    rows.push({ t: +p[0], x, y, c: +(p[3] || 0), sc: p[4] || '' });
  }
  return rows;
}

/* ---------- 3. 按镜头切片 + 置信度筛选 / 桥接 ---------- */
function clean(rows, shots, opts) {
  const shotAt = t => { for (const s of shots) if (t >= s.t0 && t < s.t1) return s; return null; };
  const slices = [];
  let cur = null;
  for (const r of rows) {
    const s = shotAt(r.t);
    if (!s || s.kind === '黑屏' || !r.x === null) { cur = null; continue; }
    if (r.x === null) { cur = null; continue; }
    if (!cur || cur.shot !== s) { cur = { shot: s, rows: [] }; slices.push(cur); }
    cur.rows.push(r);
  }

  let nAnchor = 0, nBridge = 0, nDrop = 0, nLowTier = 0;
  for (const sl of slices) {
    const rs = sl.rows;
    const isA = rs.map(r => (r.c >= opts.minconf ? 1 : 0));
    sl.nAnchor = isA.reduce((a, b) => a + b, 0);
    sl.lowTier = sl.nAnchor < 2;
    if (sl.lowTier) { nLowTier++; sl.keep = rs.map(() => 0); continue; }
    sl.keep = rs.map((r, i) => {
      if (isA[i]) { nAnchor++; return 1; }
      if (opts.strict) { nDrop++; return 0; }
      let pi = -1, pf = -1;
      for (let j = i - 1; j >= 0 && r.t - rs[j].t <= 1.0; j--) if (isA[j]) { pi = j; break; }
      for (let j = i + 1; j < rs.length && rs[j].t - r.t <= 1.0; j++) if (isA[j]) { pf = j; break; }
      if (pi < 0 || pf < 0) { nDrop++; return 0; }
      const p = rs[pi], q = rs[pf], u = (r.t - p.t) / ((q.t - p.t) || 1);
      const ex = p.x + (q.x - p.x) * u, ey = p.y + (q.y - p.y) * u;
      if (Math.hypot(r.x - ex, r.y - ey) > BRIDGE_PX) { nDrop++; return 0; }
      nBridge++; return 2;
    });
    sl.kept = rs.filter((r, i) => sl.keep[i]);
  }
  return { slices, stat: { nAnchor, nBridge, nDrop, nLowTier, nSlices: slices.length } };
}

/* ---------- 4. 速度 → 停顿 / 移动 ---------- */
const HI = 150, LO = 80;   /* px/s（1440 空间）；LO 高于噪声：0.1s 内 8px = 80px/s */

function splitMoves(sl) {
  const p = sl.kept;
  const n = p.length;
  if (n < 4) return { moves: [], stops: [] };
  const v = [0], gap = [0];
  for (let i = 1; i < n; i++) {
    const dt = Math.max(0.05, p[i].t - p[i - 1].t);
    v.push(Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y) / dt);
    gap.push(p[i].t - p[i - 1].t);
  }
  const moves = [], stops = [];
  let i0 = 0, moving = false;
  for (let i = 1; i < n; i++) {
    /* 断档：置信度掉下去的那几帧被丢了，前后拼起来会凭空造出一段"跨 3 秒的移动"。
       超过 3 个采样间隔就当手已经不动了，在这里截断。 */
    if (gap[i] > 0.3) {
      if (moving && i - i0 >= 2) moves.push(mkMove(p, i0, i, sl));
      else stops.push(mkStop(p, i0, i - 1, sl));
      moving = false; i0 = i; continue;
    }
    if (!moving && v[i] > HI) { stops.push(mkStop(p, i0, i - 1, sl)); moving = true; i0 = i - 1; }
    else if (moving && v[i] < LO) {
      if (i - i0 >= 2) moves.push(mkMove(p, i0, i, sl));
      moving = false; i0 = i - 1;
    }
  }
  if (moving) { if (n - i0 >= 2) moves.push(mkMove(p, i0, n - 1, sl)); }
  else stops.push(mkStop(p, i0, n - 1, sl));
  return { moves, stops: stops.filter(s => s.t1 - s.t0 >= 0.2) };
}

function avg(p, a, b) {
  let x = 0, y = 0, k = 0;
  for (let i = a; i <= b; i++) { x += p[i].x; y += p[i].y; k++; }
  return { x: x / k, y: y / k };
}
function mkStop(p, a, b, sl) {
  return { t0: p[a].t, t1: p[b].t, dur: p[b].t - p[a].t, pos: avg(p, a, b), kind: sl.shot.kind, shot: sl.shot.n };
}

function mkMove(p, a, b, sl) {
  const p0 = { x: p[a].x, y: p[a].y }, p1 = { x: p[b].x, y: p[b].y };
  const dx = p1.x - p0.x, dy = p1.y - p0.y;
  const D = Math.hypot(dx, dy) || 1e-6;
  /* 真实移动时长：起点最后一个静止样本 → 终点第一个静止样本，扣掉一个采样间隔 */
  const T = Math.max(0.1, (p[b].t - p[a].t) - 0.1);
  let over = 0, lat = 0, plen = 0, vmax = 0;
  for (let i = a; i <= b; i++) {
    const ex = p[i].x - p0.x, ey = p[i].y - p0.y;
    const proj = (ex * dx + ey * dy) / D;
    const perp = Math.abs(ex * dy - ey * dx) / D;
    if (proj - D > over) over = proj - D;
    if (perp > lat) lat = perp;
  }
  for (let i = a + 1; i <= b; i++) {
    const d = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
    plen += d;
    const vv = d / Math.max(0.05, p[i].t - p[i - 1].t);
    if (vv > vmax) vmax = vv;
  }
  const NU = 20, sum = new Array(NU + 1).fill(0), cnt = new Array(NU + 1).fill(0);
  for (let i = a + 1; i <= b; i++) {
    const u = (p[i].t - p[a].t) / ((p[b].t - p[a].t) || 1);
    const vv = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y) / Math.max(0.05, p[i].t - p[i - 1].t);
    const k = Math.round(u * NU);
    sum[k] += vv; cnt[k]++;
  }
  return {
    kind: sl.shot.kind, shot: sl.shot.n, t0: p[a].t, t1: p[b].t, T, D, over, lat, plen, vmax,
    straight: plen / D, p0, p1, nMid: b - a - 1,
    vprof: sum.map((s, i) => (cnt[i] ? s / cnt[i] : null))
  };
}

/* ---------- 5. 落点聚类 → 目标有效宽度 We ---------- */
function clusterTargets(moves, eps) {
  const byShot = {};
  moves.forEach(m => { (byShot[m.shot] = byShot[m.shot] || []).push(m); });
  const groups = [];
  for (const sid in byShot) {
    const ms = byShot[sid];
    const used = new Array(ms.length).fill(false);
    for (let i = 0; i < ms.length; i++) {
      if (used[i]) continue;
      const g = [i]; used[i] = true;
      let moved = true;
      while (moved) {
        moved = false;
        for (let j = 0; j < ms.length; j++) {
          if (used[j]) continue;
          for (const k of g) {
            if (Math.hypot(ms[j].p1.x - ms[k].p1.x, ms[j].p1.y - ms[k].p1.y) < eps) {
              g.push(j); used[j] = true; moved = true; break;
            }
          }
        }
      }
      groups.push({ shot: +sid, ms: g.map(k => ms[k]) });
    }
  }
  return groups.filter(g => g.ms.length >= 3).map(g => {
    const xs = g.ms.map(m => m.p1.x), ys = g.ms.map(m => m.p1.y);
    const sx = sd(xs), sy = sd(ys);
    return {
      shot: g.shot, n: g.ms.length, cx: mean(xs), cy: mean(ys),
      rms: Math.hypot(sx, sy),
      We: Math.max(8, 4.133 * Math.hypot(sx, sy) / Math.SQRT2),
      moves: g.ms
    };
  });
}

const mean = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / Math.max(1, a.length - 1)); };
const pct = (a, q) => { if (!a.length) return NaN; const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(q * (b.length - 1)))]; };

/* ---------- 6. Fitts ----------
 * 标准做法是「同一目标重复点 ≥3 次 → 用落点散布估有效宽度 We」。
 * 但这条素材只有 30 段全景移动、散在 30 个镜头里，凑不出 3 次重复。
 * 退一步用三参数式：T = a + b·log2(D/c + 1)，c 就是「这批操作里典型的目标宽度」，
 * 网格搜出来。它和标准 Fitts 同形，只是把 We 当成未知量一起解。 */
function linFit(ps) {
  const n = ps.length;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  ps.forEach(p => { sx += p.ID; sy += p.T; sxx += p.ID * p.ID; sxy += p.ID * p.T; });
  const den = n * sxx - sx * sx;
  const b = den ? (n * sxy - sx * sy) / den : 0;
  const a = (sy - b * sx) / n;
  let sse = 0; const my = sy / n;
  ps.forEach(p => { const e = p.T - (a + b * p.ID); sse += e * e; });
  return { a, b, sse, n };
}

function fittsFit(ps0) {
  const solve = ps => {
    let best = null;
    for (let c = 4; c <= 500; c *= 1.05) {
      const f = linFit(ps.map(p => ({ ID: Math.log2(p.D / c + 1), T: p.T })));
      if (!best || f.sse < best.sse) best = Object.assign({ c }, f);
    }
    return best;
  };
  let ps = ps0.slice(), f = solve(ps), sst = 0;
  const my = mean(ps.map(p => p.T));
  ps.forEach(p => { sst += (p.T - my) * (p.T - my); });
  /* 稳健：剔除残差 > 2.5σ 的段（分段错误、拖拽被当成移动等） */
  for (let it = 0; it < 3; it++) {
    const r = ps.map(p => p.T - (f.a + f.b * Math.log2(p.D / f.c + 1)));
    const s = sd(r), m = mean(r);
    const keep = ps.filter((p, i) => Math.abs(r[i] - m) < 2.5 * s);
    if (keep.length === ps.length || keep.length < 6) break;
    ps = keep; f = solve(ps);
  }
  return Object.assign(f, { pts: ps, r2: sst ? 1 - f.sse / sst : 0 });
}

/* ---------- 7. 打字 ---------- */
function typingStats(md) {
  const out = [], seen = new Set();
  for (const l of md.split(/\r?\n/)) {
    if (!/打字|打长句|打「/.test(l)) continue;
    const txt = l.match(/「([^」]{2,60})」/);
    if (!txt) continue;
    let dur = null;
    const rng = l.match(/^[\s\-*]*(\d+(?:\.\d+)?)\s*[–\-]\s*(\d+(?:\.\d+)?)\s*s[：:]/);
    if (rng) dur = +rng[2] - +rng[1];
    else { const ex = l.match(/打字约\s*(\d+(?:\.\d+)?)\s*秒/); if (ex) dur = +ex[1]; }
    if (!dur || dur <= 0.5) continue;
    const s = txt[1].replace(/\s+/g, '');
    if (s.length < 3) continue;
    const k = s + '@' + dur;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ text: s, n: s.length, dur, cps: s.length / dur });
  }
  return out;
}

/* ============================================================ */
const { shots, md } = loadShots(path.join(SRC, '伪聊天记录-分镜剧本-带时间戳.md'));
const rows = loadTrace(path.join(SRC, '伪聊天记录-鼠标轨迹-trace.csv'));
const { slices, stat } = clean(rows, shots, { minconf: MINCONF, strict: STRICT });

let moves = [], stops = [];
let timeUsed = 0;
for (const sl of slices) {
  if (sl.lowTier) continue;
  const r = splitMoves(sl);
  moves = moves.concat(r.moves);
  stops = stops.concat(r.stops);
  timeUsed += sl.kept.length ? sl.kept[sl.kept.length - 1].t - sl.kept[0].t : 0;
}
/* 三类必须剔掉的假动作：
   ① 检测器在几个候选点之间来回跳（路程/直线 能到 6~11，真人绝不会）
   ② 瞬移（>1100 px/s 的"移动"其实是光标重新捕获，人手甩不出这个速度）
   ③ 跨长时间断档拼出来的（已在 splitMoves 里截断） */
moves = moves.filter(m => m.D >= 25 && m.T >= 0.15 && m.T <= 3);
const n0 = moves.length;
moves = moves.filter(m => m.straight < 1.15 && m.D / ZOOM / m.T < 1100);
const dropped = n0 - moves.length;

const tag = STRICT ? 'STRICT（只用 ≥' + MINCONF + '）' : 'BRIDGE（≥' + MINCONF + ' + 几何一致性）';
console.log('=== ' + tag + ' ===');
console.log(`  镜头切片 ${stat.nSlices}，有锚点的 ${stat.nSlices - stat.nLowTier}，锚点不足 2 个丢弃 ${stat.nLowTier}`);
console.log(`  保留高置信 ${stat.nAnchor} 帧，桥接低置信 ${stat.nBridge} 帧，丢弃 ${stat.nDrop} 帧`);
console.log(`  移动段 ${moves.length}，停顿段 ${stops.length}`);

const byKind = {};
moves.forEach(m => { byKind[m.kind] = (byKind[m.kind] || 0) + 1; });
console.log(`  移动段景别 ${JSON.stringify(byKind)}`);

/* 时长 vs 距离（只看全景：缩放=1.40625，绝对像素可信） */
const full = moves.filter(m => m.kind === '全景');
const clusters = clusterTargets(moves, 22);
console.log('\n=== 移动时长 × 距离（全景）===');
for (const [lo, hi] of [[0, 80], [80, 160], [160, 320], [320, 640], [640, 1300]]) {
  const g = full.filter(m => m.D / ZOOM >= lo && m.D / ZOOM < hi);
  if (g.length < 2) { console.log(`  ${lo}-${hi}px  n=${g.length} 太少`); continue; }
  const T = g.map(m => m.T);
  console.log(`  ${String(lo).padStart(4)}-${String(hi).padStart(4)}px n=${String(g.length).padStart(3)}  T中位 ${pct(T, .5).toFixed(2)}s  p10 ${pct(T, .1).toFixed(2)} p90 ${pct(T, .9).toFixed(2)}  均速 ${mean(g.map(m => m.D / ZOOM / m.T)).toFixed(0)}px/s`);
}

/* Fitts：只用全景镜头。特写镜头的缩放每镜不同，距离和宽度会被同比例放大，
   ID 不变、拟合本身不受影响，但 a/b 的物理意义（秒 / 桌面像素）要靠全景来锚。 */
const fset = full.filter(m => m.T >= 0.15 && m.T <= 2.0 && m.straight < 1.5);
const fit = fittsFit(fset.map(m => ({ D: m.D, T: m.T })));
console.log('\n=== Fitts  T = a + b·log2(D/c + 1)   [全景] ===');
console.log(`  输入 ${fset.length} 段 → 稳健保留 ${fit.n} 段  （剔除 ${fset.length - fit.n}）`);
if (fit.n >= 6) {
  console.log(`  a = ${fit.a.toFixed(3)}s   b = ${fit.b.toFixed(3)}s/bit   c = ${(fit.c / ZOOM).toFixed(0)} 桌面px   R² = ${fit.r2.toFixed(3)}`);
  console.log(`  对照引擎：T = 0.30 + D/820（线性、不看目标大小，320px 以上一律偏快）`);
  const at = d => fit.a + fit.b * Math.log2(d / (fit.c / ZOOM) + 1);
  console.log('  反查表（桌面像素 → 该走多久）:');
  [60, 120, 240, 480, 800].forEach(d => {
    console.log(`    ${String(d).padStart(3)}px  实测模型 ${at(d).toFixed(2)}s   引擎 ${(Math.min(1.15, Math.max(0.34, 0.30 + d / 820))).toFixed(2)}s`);
  });
} else {
  console.log('  样本不足，拟合不可信');
}

console.log('\n=== 落点散布（重复点同一目标的 RMS 半径）===')
;const rms = clusters.filter(c => c.n >= 4).map(c => c.rms);
if (rms.length) console.log(`  ${rms.length} 个簇  中位 ${pct(rms, .5).toFixed(1)}px  p90 ${pct(rms, .9).toFixed(1)}px（画面像素，÷1.41 = 桌面像素）`);
else console.log('  凑不出重复簇（每个镜头平均不到 1 次点击），改用 c 反推典型目标宽度');

/* ---------- 时长离散度：唯一稳的时长信息 ----------
   同一条路，这次 0.2 秒，下次 0.9 秒。引擎的 humanDur 是确定性的——
   300px 永远 0.66 秒。真人的方差就是「人味儿」的一半，必须补进去。
   用实测 T 与引擎现值的比值取对数标准差，得到一个可以直接乘上去的 sigma。 */
const baseDur = d => Math.min(1.15, Math.max(0.34, 0.30 + d / 820));
const ratios = moves.filter(m => m.kind === '全景').map(m => m.T / baseDur(m.D / ZOOM));
const lr = ratios.map(Math.log);
const sig = sd(lr);
console.log('\n=== 时长离散度（实测 T ÷ 引擎现值）===');
console.log(`  n=${ratios.length}  中位 ${pct(ratios, .5).toFixed(2)}×  p10 ${pct(ratios, .1).toFixed(2)}×  p90 ${pct(ratios, .9).toFixed(2)}×`);
console.log(`  对数标准差 σ = ${sig.toFixed(2)}（引擎现在是 0，每一段路都走一样久）`);
const aggD = moves.reduce((s, m) => s + m.D / ZOOM, 0), aggT = moves.reduce((s, m) => s + m.T, 0);
console.log(`  总均速 ${(aggD / aggT).toFixed(0)}px/s；引擎对同一批路给的是 ${(aggD / moves.reduce((s, m) => s + baseDur(m.D / ZOOM), 0)).toFixed(0)}px/s`);

/* 速度曲线 */
const acc = new Array(21).fill(0), cnt = new Array(21).fill(0);
moves.filter(m => m.D > 60 && m.T > 0.25).forEach(m => m.vprof.forEach((v, i) => { if (v !== null) { acc[i] += v; cnt[i]++; } }));
const curve = acc.map((s, i) => (cnt[i] ? s / cnt[i] : 0));
const cmax = Math.max(...curve) || 1;
const norm = curve.map(v => v / cmax);
const peakI = norm.indexOf(Math.max(...norm));
console.log('\n=== 速度曲线（归一化，n=' + moves.filter(m => m.D > 60 && m.T > 0.25).length + '）===');
console.log('  u:    ' + [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1].map(u => u.toFixed(1)).join('  '));
console.log('  v/vm: ' + [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1].map(u => norm[Math.round(u * 20)].toFixed(2)).join(' '));
console.log(`  峰值位置 u=${(peakI / 20).toFixed(2)}（0.5 对称；<0.4 起手猛刹得慢）`);

/* 路径：straight>1.6 的是分段错误（两段路被并成一段，或拖拽），会污染侧向偏离 */
const big = moves.filter(m => m.D > 120 && m.straight < 1.6);
const ov = big.filter(m => m.over > 0.02 * m.D);
if (big.length) {
  console.log('\n=== 路径形状（n=' + big.length + '，D>120px）===');
  console.log(`  过冲率 ${(ov.length / big.length * 100).toFixed(0)}%  幅度中位 ${ov.length ? (pct(ov.map(m => m.over / m.D), .5) * 100).toFixed(1) : 0}% of D`);
  console.log(`  侧向偏离/D 中位 ${(pct(big.map(m => m.lat / m.D), .5) * 100).toFixed(1)}%  p90 ${(pct(big.map(m => m.lat / m.D), .9) * 100).toFixed(1)}%`);
  console.log(`  路程/直线 中位 ${pct(big.map(m => m.straight), .5).toFixed(3)}  p90 ${pct(big.map(m => m.straight), .9).toFixed(3)}`);
  console.log(`  对照引擎：arcK ±0.18 → 横向最大 9~18% D；过冲 1.2~4.2%`);
}

/* 停顿 */
const dv = stops.map(s => s.dur);
console.log('\n=== 停顿（n=' + dv.length + '）===');
console.log(`  中位 ${pct(dv, .5).toFixed(2)}s  p25 ${pct(dv, .25).toFixed(2)}  p75 ${pct(dv, .75).toFixed(2)}  p90 ${pct(dv, .9).toFixed(2)}`);
const short = dv.filter(d => d < 0.6), long = dv.filter(d => d >= 0.6);
console.log(`  <0.6s（点完/路过）${short.length} 个 中位 ${short.length ? pct(short, .5).toFixed(2) : '-'}s`);
console.log(`  ≥0.6s（在看/在等）${long.length} 个 中位 ${long.length ? pct(long, .5).toFixed(2) : '-'}s`);

/* 冗余 */
let back = 0, consec = 0;
for (let i = 1; i < moves.length; i++) {
  if (moves[i].shot !== moves[i - 1].shot) continue;
  consec++;
  if (Math.hypot(moves[i].p1.x - moves[i - 1].p0.x, moves[i].p1.y - moves[i - 1].p0.y) < 70 && moves[i].T < 1.6) back++;
}
const moveShare = moves.reduce((s, m) => s + m.T, 0) / Math.max(1, timeUsed);
console.log('\n=== 冗余 ===');
console.log(`  折返率 ${back}/${consec} = ${(back / Math.max(1, consec) * 100).toFixed(0)}%`);
console.log(`  移动占总时长 ${(moveShare * 100).toFixed(1)}%（其余是手停着）`);

/* 打字 */
const ty = typingStats(md);
console.log('\n=== 打字（剧本量到的 ' + ty.length + ' 句）===');
const cps = ty.map(d => d.cps);
console.log(`  中位 ${pct(cps, .5).toFixed(2)} 字/秒（${(1000 / pct(cps, .5)).toFixed(0)}ms/字）  p10 ${pct(cps, .1).toFixed(2)} p90 ${pct(cps, .9).toFixed(2)}`);
console.log(`  对照引擎：gap [0.042,0.026] ≈ ${(1 / 0.055).toFixed(0)} 字/秒`);

/* ---------- 写进引擎 ---------- */
const profile = {
  src: '伪聊天记录 ep02 鼠标轨迹 · ' + new Date().toISOString().slice(0, 10),
  mode: STRICT ? 'strict' : 'bridge',
  /* 只收「敢用」的数。Math 里能算出来的东西不代表测出来了——
     velocity 曲线和 Fitts 斜率都因为 10Hz 采样 + 样本太少而不可识别，
     留在这里仅作记录，引擎不读。 */
  dur: {
    jitterSigma: +sig.toFixed(2),
    aggSpeed: Math.round(aggD / aggT),
    n: ratios.length
  },
  typing: cps.length ? {
    cps: +pct(cps, .5).toFixed(2),
    p10: +pct(cps, .1).toFixed(2),
    p90: +pct(cps, .9).toFixed(2),
    n: cps.length
  } : null,
  dwell: {
    n: dv.length,
    median: +pct(dv, .5).toFixed(2),
    short: { p: +(short.length / Math.max(1, dv.length)).toFixed(2), median: +pct(short, .5).toFixed(2) },
    long: { p: +(long.length / Math.max(1, dv.length)).toFixed(2), median: +pct(long, .5).toFixed(2) }
  },
  path: big.length ? {
    latMedian: +(pct(big.map(m => m.lat / m.D), .5)).toFixed(3),
    latP90: +(pct(big.map(m => m.lat / m.D), .9)).toFixed(3),
    straight: +pct(big.map(m => m.straight), .5).toFixed(3)
  } : null,
  redundant: {
    backRate: +(back / Math.max(1, consec)).toFixed(2),
    moveShare: +moveShare.toFixed(2),
    moveCount: moves.length
  },
  /* 记录但不使用：样本不足，换一种筛选方式参数就翻倍 */
  unmeasured: {
    fitts: { a: +(+(fit.a || 0).toFixed(3)), b: +(+(fit.b || 0).toFixed(3)), r2: +(+(fit.r2 || 0).toFixed(3)), n: fit.n },
    velCurve: norm.map(v => +v.toFixed(2)),
    overRate: big.length ? +(ov.length / big.length).toFixed(2) : null,
    reason: '10Hz 采样 + 每镜头不到 1 次点击 → 斜率不可识别'
  }
};

if (!STRICT) {
  const js = '/* 自动生成：node tools/fit-human.js —— 别手改，要调参数改脚本重跑 */\n'
    + '(function (g) {\n  g.HUMAN = ' + JSON.stringify(profile, null, 2).replace(/\n/g, '\n  ') + ';\n'
    + "})(typeof window !== 'undefined' ? window : globalThis);\n";
  fs.writeFileSync(path.join(ROOT, 'engine/human-profile.js'), js);
  console.log('\n=== 已写入 engine/human-profile.js ===');
}
