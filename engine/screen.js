/* ============================================================
 * 屏保
 *
 * 为什么值得单独写一个：原系列里"人离开了"这件事，靠嘴说是没用的，
 * 要靠屏保——屏保一出来，观众自己就知道"没人动这台机器"。而屏保一消失、
 * 时钟跳到 03:47，就是"中间过去了两小时"，一个字都不用解释。
 *
 * 两种样式，默认是 A：
 *
 *   A. 'marquee' 字幕 —— XP 自带的 ssmarque。见下方详述。这是我们自己的语言。
 *   B. 'pipe'    三维管道 —— XP 自带的 sspipes。微软的彩色，只有要表现
 *                "网吧公用机"（那种机器上装的确实是它）时才用。
 *
 * 共同铁律：画面只由 (st, t) 决定，没有累积状态。
 * 任意跳帧、任意重渲都是同一张画——这是整个引擎的硬要求。
 * ============================================================ */
var ScreenSaver = (function () {

  /* XP 的 3D 管道就是这个色板：青、蓝、紫、橙、绿、金 */
  var PAL = [[0x2a, 0xa8, 0x9c], [0x33, 0x88, 0xd0], [0x86, 0x5c, 0xc8],
             [0xd0, 0x6a, 0x3c], [0x3f, 0x9e, 0x4b], [0xc0, 0x9a, 0x2a]];

  var R = 0.115;     /* 管半径（格）：一格长约 4.5 个管径，和真实 3D 管道一个比例 */
  var RATE = 3.2;    /* 每秒长出几格 */
  var BOX = 3;       /* 管道不许走出 ±BOX 的立方体，否则会飘出画面 */

  /* 自带一个最小 LCG：屏保不该去借引擎内部的东西，
     而且这一份必须永远跟 seed 一一对应（同一集重渲要一模一样）。 */
  function prng(seed) {
    var s = (seed | 0) % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
  }

  var DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  var cache = {};

  function shade(c, k) {
    return 'rgb(' + Math.round(c[0] * k) + ',' + Math.round(c[1] * k) + ',' + Math.round(c[2] * k) + ')';
  }
  function mix(c, k) {
    return 'rgb(' + Math.round(c[0] + (255 - c[0]) * k) + ',' +
                    Math.round(c[1] + (255 - c[1]) * k) + ',' +
                    Math.round(c[2] + (255 - c[2]) * k) + ')';
  }

  /* 一次算好整条管道：顶点表 + 每段的颜色 + 哪些顶点是拐弯
   *
   * 铁律：管道【绝不穿过自己】。真实 3D 管道从不自交——这既是它的样子，
   * 也是我们唯一的遮挡方案（画家算法按段中点 z 排序，一旦自交就必然错）。
   * 所以走之前先查格子有没有被占。走不动了就在盒子里另找一格重新起一根。 */
  function mkPath(seed, n) {
    var r = prng(seed), p = { x: 0, y: 0, z: 0 };
    var vs = [{ x: 0, y: 0, z: 0 }], col = [], elb = [1], brk = [];
    var seen = {};
    seen['0,0,0'] = 1;
    var di = Math.floor(r() * 6);                 /* 初始方向 */
    var ci = Math.floor(r() * PAL.length);        /* 初始颜色 */
    var left = 3 + Math.floor(r() * 5);           /* 这一管颜色还要走几格 */
    var prevDi = di;

    function key(q) { return q.x + ',' + q.y + ',' + q.z; }
    function inside(q) {
      return Math.abs(q.x) <= BOX && Math.abs(q.y) <= BOX && Math.abs(q.z) <= BOX;
    }

    for (var i = 0; i < n; i++) {
      var cand = [];
      for (var d = 0; d < 6; d++) {
        if (d === (di ^ 1)) continue;             /* 0<->1 / 2<->3 / 4<->5 成对，异或 1 就是反向 */
        var dd = DIRS[d];
        var q = { x: p.x + dd[0], y: p.y + dd[1], z: p.z + dd[2] };
        if (!inside(q) || seen[key(q)]) continue;
        cand.push(d);
      }
      if (!cand.length) {
        /* 堵死了：在盒子里随便找一格没占的重新起一根（会有一条看不见的跳变，
           但两根管子互不相交，画出画面里就是两根独立管道，和真的一样） */
        var sp = null;
        for (var k = 0; k < 60 && !sp; k++) {
          var q2 = { x: Math.floor(r() * (BOX * 2 + 1)) - BOX,
                     y: Math.floor(r() * (BOX * 2 + 1)) - BOX,
                     z: Math.floor(r() * (BOX * 2 + 1)) - BOX };
          if (!seen[key(q2)]) sp = q2;
        }
        if (!sp) break;                           /* 盒子满了，就这么长吧 */
        p = sp;
        seen[key(sp)] = 1;
        /* 这一格和上一格之间没有管子：col 照旧补一位（否则后面整条索引全错位），
           但 brk 标 1，画的时候跳过——不标的话会画出一条横跨半个屏幕的直线。 */
        vs.push(p); col.push(ci); brk.push(1); elb.push(1);
        di = Math.floor(r() * 6);
        prevDi = di;
        continue;
      }
      /* 真实管道大部分是直走，偶尔才拐一个直角；太爱拐会像一团毛线 */
      di = (r() < 0.62 && cand.indexOf(di) >= 0) ? di : cand[Math.floor(r() * cand.length)];

      var v = DIRS[di];
      p = { x: p.x + v[0], y: p.y + v[1], z: p.z + v[2] };
      seen[key(p)] = 1;
      vs.push(p);
      col.push(ci);
      brk.push(0);
      /* 记下"这一格的走向和上一格不一样"——只有拐弯处才画球头。
         每格都画会变成一串珠子，真实 3D 管道的直段是光溜溜的。 */
      var isTurn = (di !== prevDi);
      elb.push(vs.length > 2 ? (isTurn ? 1 : 0) : 1);
      prevDi = di;
      /* 换色只发生在拐弯上——真实 3D 管道就是这样，直段中间换色会看着像两根管子对接 */
      if (isTurn && --left <= 0) {
        var nc = ci;
        while (nc === ci && PAL.length > 1) nc = Math.floor(r() * PAL.length);
        ci = nc;
        left = 3 + Math.floor(r() * 5);
      }
    }
    return { vs: vs, col: col, elb: elb, brk: brk };
  }

  function getPath(seed, n) {
    var k = seed + ':' + n;
    if (!cache[k]) cache[k] = mkPath(seed, n);
    return cache[k];
  }

  /* 摄像机：绕 Y 慢慢转，俯仰轻轻晃；焦距用画布高算，窗口多大都一样取景 */
  function mkCam(st, tt, target, W, H) {
    return {
      yaw: st.yaw + tt * 0.13,
      pitch: st.pitch + 0.11 * Math.sin(tt * 0.31),
      dist: st.dist,
      f: H * 1.35,
      tx: target.x, ty: target.y, tz: target.z,
      cx: W / 2, cy: H / 2
    };
  }

  function proj(p, cam) {
    var x = p.x - cam.tx, y = p.y - cam.ty, z = p.z - cam.tz;
    var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    var x1 = x * cy - z * sy, z1 = x * sy + z * cy;
    var cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    var zz = z2 + cam.dist;
    if (zz < 0.08) zz = 0.08;                     /* 别让东西跑到摄像机后面去 */
    var s = cam.f / zz;
    return { x: cam.cx + x1 * s, y: cam.cy - y2 * s, s: s, z: zz };
  }

  function drawSeg(ctx, pa, pb, base) {
    var dx = pb.x - pa.x, dy = pb.y - pa.y, L = Math.sqrt(dx * dx + dy * dy);
    if (L < 0.4) return;                          /* 正对着摄像机的那一格，只留圆头 */
    var nx = -dy / L, ny = dx / L;
    /* 两头各延长 0.7px：相邻两段四边形原本是精准对接的，
       抗锯齿会在接缝处留一条一像素的浅线，看着像管子被切成了一节节。 */
    var ex = dx / L * 0.7, ey = dy / L * 0.7;
    pa = { x: pa.x - ex, y: pa.y - ey, s: pa.s };
    pb = { x: pb.x + ex, y: pb.y + ey, s: pb.s };
    var ra = R * pa.s, rb = R * pb.s;
    ctx.beginPath();
    ctx.moveTo(pa.x + nx * ra, pa.y + ny * ra);
    ctx.lineTo(pb.x + nx * rb, pb.y + ny * rb);
    ctx.lineTo(pb.x - nx * rb, pb.y - ny * rb);
    ctx.lineTo(pa.x - nx * ra, pa.y - ny * ra);
    ctx.closePath();
    var mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2, rr = (ra + rb) / 2;
    var g = ctx.createLinearGradient(mx + nx * rr, my + ny * rr, mx - nx * rr, my - ny * rr);
    /* 左边压暗、靠中偏左一道高光、右边再来一层暗——这就是"圆管"的全部秘密 */
    g.addColorStop(0,    shade(base, 0.34));
    g.addColorStop(0.15, shade(base, 0.88));
    g.addColorStop(0.30, mix(base, 0.58));
    g.addColorStop(0.42, mix(base, 0.12));
    g.addColorStop(0.60, shade(base, 1.02));
    g.addColorStop(0.82, shade(base, 0.52));
    g.addColorStop(1,    shade(base, 0.24));
    ctx.fillStyle = g;
    ctx.fill();
  }

  function drawJoint(ctx, p, base) {
    var rr = R * p.s;
    var g = ctx.createRadialGradient(p.x - rr * 0.34, p.y - rr * 0.34, rr * 0.08,
                                     p.x, p.y, rr * 1.02);
    g.addColorStop(0,    mix(base, 0.74));
    g.addColorStop(0.42, mix(base, 0.10));
    g.addColorStop(0.75, shade(base, 0.70));
    g.addColorStop(1,    shade(base, 0.24));
    ctx.beginPath();
    ctx.arc(p.x, p.y, rr, 0, 6.2832);
    ctx.fillStyle = g;
    ctx.fill();
  }

  /* 主入口：st = { style, t(屏保亮起的时刻) 或 t0, ... }，t 是本集绝对时间 */
  function drawPipe(cv, st, t) {
    var t0 = (st.t0 === undefined ? st.t : st.t0);
    var W = cv.width, H = cv.height, ctx = cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';                       /* 真屏保就是纯黑底 */
    ctx.fillRect(0, 0, W, H);

    var P = getPath(st.seed, st.n || 150);
    var tt = Math.max(0, t - t0);

    /* 已经长出来多少格（带小数，正在长的那一格是半截的，才看得出"在动"） */
    var grow = Math.max(0.14, tt * RATE);
    var full = 0;
    while (full < P.vs.length - 1 && full + 1 <= grow) full++;
    var frac = Math.max(0, Math.min(1, grow - full));

    /* 摄像机跟着"已经长出来的那一段"的重心走，别跟着整条路径走——
       整条路径的重心会在开头把取景拉得太远，画面里只剩一根牙签。 */
    var tx = 0, ty = 0, tz = 0, cnt = 0;
    for (var i = 0; i <= full && i < P.vs.length; i++) { tx += P.vs[i].x; ty += P.vs[i].y; tz += P.vs[i].z; cnt++; }
    if (frac > 0 && full + 1 < P.vs.length) {
      var a0 = P.vs[full], b0 = P.vs[full + 1];
      tx += a0.x + (b0.x - a0.x) * frac; ty += a0.y + (b0.y - a0.y) * frac; tz += a0.z + (b0.z - a0.z) * frac; cnt++;
    }
    cnt = cnt || 1;
    var cam = mkCam(st, tt, { x: tx / cnt, y: ty / cnt, z: tz / cnt }, W, H);

    /* 收集所有要画的东西，按 z 从远到近 */
    var prim = [];
    for (var s2 = 0; s2 < full; s2++) {
      if (P.brk[s2]) continue;                    /* 换管子的那一格：不画，也就不会有横线 */
      var A = P.vs[s2], B = P.vs[s2 + 1];
      var pa = proj(A, cam), pb = proj(B, cam);
      prim.push({ k: 0, pa: pa, pb: pb, c: PAL[P.col[s2]], z: (pa.z + pb.z) / 2 });
      if (P.elb[s2]) prim.push({ k: 1, p: pa, c: PAL[P.col[s2]], z: pa.z + 0.01 });
      if (s2 === full - 1) prim.push({ k: 1, p: pb, c: PAL[P.col[s2]], z: pb.z + 0.01 });
    }
    if (frac > 0 && full + 1 < P.vs.length && !P.brk[full]) {     /* 正在生长的半截 */
      var A2 = P.vs[full], B2 = P.vs[full + 1];
      var Bp = { x: A2.x + (B2.x - A2.x) * frac, y: A2.y + (B2.y - A2.y) * frac, z: A2.z + (B2.z - A2.z) * frac };
      var pa2 = proj(A2, cam), pb2 = proj(Bp, cam);
      prim.push({ k: 0, pa: pa2, pb: pb2, c: PAL[P.col[full]], z: (pa2.z + pb2.z) / 2 });
      prim.push({ k: 1, p: pb2, c: PAL[P.col[full]], z: pb2.z + 0.01 });
    }
    prim.sort(function (a, b) { return b.z - a.z; });
    for (var pi = 0; pi < prim.length; pi++) {
      var e = prim[pi];
      if (e.k === 0) drawSeg(ctx, e.pa, e.pb, e.c);
      else drawJoint(ctx, e.p, e.c);
    }
    /* 屏幕老化感：整体压一点点冷调，纯黑底配高饱和管子会显得太"数码" */
    ctx.fillStyle = 'rgba(8,14,20,0.07)';
    ctx.fillRect(0, 0, W, H);
  }

  /* ============================================================
   * 屏保 B：字幕（XP 自带的 ssmarque，改造成这个系列自己的语言）
   *
   * 为什么不用 3D 管道：管道是微软的彩色，跟"雾溪吧""221.10.77.134"毫无关系。
   * 它只证明了"人不在"，说的却是别人的语言。
   *
   * 字幕屏保是 XP 十个自带屏保里【唯一内容是文字】的一个，而且它的文字
   * 就是机主自己在"设置"里敲进去的那一行——所以屏幕上滚过去的那句话，
   * 是这台机器的主人留下来的。装置本身就带叙事，这一点管道永远做不到。
   *
   * 我们只改了一条，但把整个装置的性质变了：
   *   整句是乱的，只有滚到画面正中的那两三个字是清楚的。
   * 于是观众会不自觉地去等它滚到中间——屏幕在要求你盯着看。
   * 而数字、英文、IP 在乱码里始终清楚（真实字节错位就这德性），
   * 所以句子里夹的数字是"物证"。
   * ============================================================ */
  var _dec = null, _mj = {};
  function moji1(ch) {
    var v = _mj[ch];
    if (v !== undefined) return v;
    var out = ch;
    try {
      if (!_dec) _dec = new TextDecoder('gbk');
      var g = _dec.decode(new TextEncoder().encode(ch));
      if (g && g.charAt(0) !== '\uFFFD') out = g.charAt(0);
    } catch (err) { out = ch; }
    _mj[ch] = out;
    return out;
  }

  function drawMarquee(cv, st, t) {
    var t0 = (st.t0 === undefined ? st.t : st.t0);
    var W = cv.width, H = cv.height, ctx = cv.getContext('2d');
    /* 字幕的时间从"屏保亮起那一刻"算，不吃 preroll——
       preroll 是给管道的（管道需要预先长出来），字幕不需要。
       切进来的第一帧就是整句居中，观众第一眼看到的是完整的一句话。 */
    var ton = (st.t === undefined ? t0 : st.t);
    var t1 = Math.max(0, t - ton);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';                       /* 真屏保就是纯黑底 */
    ctx.fillRect(0, 0, W, H);

    var text = st.text || '别关电脑';
    var size = Math.round(H * (st.size || 0.15));
    var speed = st.speed || 40;                   /* px/s：慢，慢到有点不耐烦 */
    ctx.font = size + 'px SimSun, "宋体", serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    var chars = text.split(''), w = [], acc = [], total = 0;
    for (var i = 0; i < chars.length; i++) {
      w[i] = ctx.measureText(chars[i]).width;
      acc[i] = total;
      total += w[i];
    }

    /* 位置：整句从"居中"开始，匀速往左，完全出了左边再从右边进来。
       行程 = 从右边缘外(total+24) 一路走到 左边外(-total)。
       t1=0 时正好走在中间，所以第一帧是居中的。 */
    var run = W + 24 + total;
    var d = ((W + 24 - (W - total) / 2) + t1 * speed) % run;
    var base = W + 24 - d;

    var mid = W / 2;
    /* 亮区半宽会呼吸——像信号在慢慢变强变弱，而不是一个死的窗口。
       注意这里是【比例】不是像素：下面 d 已经除以 W 了，别再乘一次。 */
    var half = 0.170 + 0.030 * Math.sin(t1 * 0.83);
    var y = H * 0.5;

    /* 每 6.4 秒，信号"接通"0.18 秒：整句全部变成能读的字，然后立刻散掉。
       相位对齐到 t1=0，所以屏保亮起的那一瞬，这句话是清清楚楚的——
       然后它才烂掉。之后再也读不全了。
       这是整段屏保里唯一一个"它在看你"的时刻，所以只给一瞬。 */
    var pulse = (t1 % 6.4) < 0.18;

    for (var j = 0; j < chars.length; j++) {
      var x = base + acc[j];
      if (x > W + size || x + w[j] < -size) continue;
      var cc = x + w[j] / 2;
      var d2 = Math.abs(cc - mid) / W;
      if (pulse || d2 < half) {
        /* 正中（或者刚好接通的那 0.18 秒）：信号满格，是能读的字 */
        ctx.fillStyle = 'rgb(238,236,226)';
        ctx.fillText(chars[j], x, y);
      } else {
        /* 偏离中心：信号弱，是烂字；越远越暗，像一束光照在屏幕中间 */
        var k = Math.max(0, 1 - d2 * 1.9);
        ctx.fillStyle = 'rgba(176,174,162,' + (0.58 + 0.38 * k).toFixed(3) + ')';
        ctx.fillText(moji1(chars[j]), x, y);
      }
    }

    /* ---- CRT 叠加：扫描线 / 暗角 / 极慢的亮度漂移 ----
       这三层不是为了"好看"，是为了让画面像一段被录下来的 CRT，
       而不是一张干净的数字图片。 */
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (var sy = 0; sy < H; sy += 3) ctx.fillRect(0, sy, W, 1);

    var g = ctx.createRadialGradient(mid, y, H * 0.18, mid, y, H * 0.82);
    g.addColorStop(0,    'rgba(0,0,0,0)');
    g.addColorStop(0.62, 'rgba(0,0,0,0.26)');
    g.addColorStop(1,    'rgba(0,0,0,0.62)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    var fl = 0.030 + 0.022 * Math.sin(tt * 5.7);
    ctx.fillStyle = 'rgba(0,0,0,' + fl.toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }

  /* 分发。默认走字幕——这是我们自己的语言；'pipe' 留着，
     将来要表现"网吧公用机"（那种机器装的确实是 3D 管道）时还能用。 */
  function draw(cv, st, t) {
    if (st && st.style === 'pipe') return drawPipe(cv, st, t);
    return drawMarquee(cv, st, t);
  }

  return { draw: draw, RATE: RATE, R: R };
})();
