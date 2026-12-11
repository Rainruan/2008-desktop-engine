/* ============================================================
 * 桌面引擎 · 开机装置（boot）
 *
 * 一段录像最先被相信的，不是桌面，是"这台机器刚刚被按下电源键"。
 * 所以开机画面不是过场，它是这一集的第一句话。
 *
 * 两段，都是 2001 年那块屏幕上的原样：
 *
 *   0.0 ─ 3.6s   黑底 · 中央偏上四色旗 · 旗下白字标（xp 是橘的）
 *                旗下面那条细长框，里面三格蓝块一格格往右挪
 *                左下角 Copyright © Microsoft Corporation，右下角 Microsoft
 *   3.6 ─ 4.2s   黑一下（真机在这里会喘口气）
 *   4.2 ─ END    欢迎蓝屏：上下深蓝横条、中间浅蓝渐变、左上白光晕、
 *                偏左一行白色【斜体宋体】"欢迎使用"
 *
 * 三条和屏保一样的规矩：
 *   1. 画面只由 (u, st) 决定（u = 这段开机已经跑了多久），拖时间轴/跳帧都一样；
 *   2. 全屏、盖住任务栏、开机期间没有鼠标指针（这时候系统还没把光标交给你）；
 *   3. 结束是【硬切】：欢迎屏一消失就是桌面，真实机器不给过渡。
 *
 * —— 2026-12-10 深夜改了两轮：
 *    第一版被用户一眼看出"太新"（用了微软雅黑、旗子做成 Vista 那种平的、整块又大又居中、
 *    欢迎屏还自己发明了用户名卡和橘色"关闭计算机"）。照原片逐镜说明书的坐标重画后，
 *    用户直接找到了原版开机画面（1440×1080）——于是整块画面改铺真图，
 *    只手画"会动的那三格蓝块"。手画的永远是"像"，真图是"是"。
 *
 * 用法（episodes/*.js）：
 *   { t: 0, act:'boot', dur: 7.4, from: 0.6 }
 *     dur    这段开机一共演多久（秒）
 *     from   从开机第几秒切进来（录屏很少从电源键那一刻拍起）
 *     sound  默认 'Windows XP Startup.wav'；开机铃声在【硬切进桌面那一瞬间】响
 *            （真机的开机音乐是登录成功那一刻，不是旗子出来那一刻）。false 关掉
 *     gain   铃声增益，默认 0.62
 * ============================================================ */
(function () {
"use strict";

var LOGO_END  = 3.6;     /* 四色旗收工（默认；剧本可改） */
var BLANK_END = 4.2;     /* 中间那一段纯黑结束（默认；剧本可改） */
var FADE      = 0.5;     /* "欢迎使用"淡入用多久 */

/* ---------- 真图 ----------
 * 2026-12-10 深夜：用户自己找到了原版开机画面（1440×1080）。之前是我照文字说明手画的，
 * 手画的永远是"像"，这一张是"是"。现在整块画面直接铺这张图，只把它肚子里那三格蓝块
 * 擦掉、自己画——因为块要动，别的都不用动。
 *
 * 进度框在原图里的位置是扫像素量出来的（不是目测）：外框 x574-856、y790-822（1440×1080 空间）。
 * 画到 1024×768 时按同一比例缩，永远对得齐。 */
var IMG = new Image();
var IMG_OK = false;
IMG.onload = function () { IMG_OK = true; };
IMG.src = 'assets/boot/xp-boot.png';

var SRC_W = 1440, SRC_H = 1080;
/* 进度框内部（挖掉 2px 边框后的可画区域），原图坐标 */
var BAR_IN = { x: 576, y: 792, w: 278, h: 28 };

function drawBlocks(ctx, W, u) {
  var k = W / SRC_W;
  var bx = Math.round(BAR_IN.x * k), by = Math.round(BAR_IN.y * k);
  var bw = Math.round(BAR_IN.w * k), bh = Math.round(BAR_IN.h * k);
  var blkW = Math.max(7, Math.round(14 * k));
  var step = blkW + Math.max(2, Math.round(3 * k));

  ctx.save();
  ctx.fillStyle = '#000';                 /* 先擦掉原图里那三格 */
  ctx.fillRect(bx, by, bw, bh);
  ctx.beginPath();
  ctx.rect(bx, by, bw, bh);
  ctx.clip();
  /* 周期 = 可画宽 + 3 个间距：最后一块滑出去那一瞬把头移回 0，框里永远有块 */
  var head = (u * 42) % (bw + step * 3);
  for (var i = 0; i < 3; i++) {
    var x = bx + head - i * step;
    var g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, '#8fb4f2');
    g.addColorStop(0.35, '#3d5fd6');
    g.addColorStop(1, '#22328f');
    ctx.fillStyle = g;
    ctx.fillRect(x, by + 1, blkW, bh - 2);
  }
  ctx.restore();
}

var SONG = 'Windows XP Startup.wav';

/* ---------- 欢迎蓝屏 ----------
 * 原片 S03：上下各一条深蓝横条，中间浅蓝渐变，左上角一片白光晕，
 * 偏左一行白色斜体宋体"欢迎使用"，带阴影。
 * 没有用户名、没有头像、没有"关闭计算机"——那些是我上一版自己发明的，
 * 单用户自动登录的机器上就是这样干干净净一块蓝。 */
function drawWelcome(ctx, W, H, u) {
  var bandT = Math.round(H * 0.102);     /* 78 */
  var bandB = Math.round(H * 0.889);     /* 683 */

  var g = ctx.createLinearGradient(0, bandT, 0, bandB);
  g.addColorStop(0, '#12307f');
  g.addColorStop(0.34, '#2f63b8');
  g.addColorStop(0.58, '#4a86d8');
  g.addColorStop(1, '#1a3f92');
  ctx.fillStyle = g;
  ctx.fillRect(0, bandT, W, bandB - bandT);

  /* 左上白光晕：那一片光是 XP 欢迎屏唯一"软"的地方，虚化靠径向渐变，不做模糊 */
  var rg = ctx.createRadialGradient(W * 0.16, H * 0.02, 0, W * 0.16, H * 0.02, H * 0.62);
  rg.addColorStop(0, 'rgba(255,255,255,0.26)');
  rg.addColorStop(0.45, 'rgba(255,255,255,0.09)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, bandT, W, bandB - bandT);

  /* 上下深蓝横条 */
  var bg = ctx.createLinearGradient(0, 0, 0, bandT);
  bg.addColorStop(0, '#030f38');
  bg.addColorStop(1, '#0a1f5e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, bandT);
  ctx.fillStyle = 'rgba(120,170,235,0.35)';
  ctx.fillRect(0, bandT - 1, W, 1);

  var bg2 = ctx.createLinearGradient(0, bandB, 0, H);
  bg2.addColorStop(0, '#0a1f5e');
  bg2.addColorStop(1, '#030f38');
  ctx.fillStyle = bg2;
  ctx.fillRect(0, bandB, W, H - bandB);
  ctx.fillStyle = 'rgba(120,170,235,0.35)';
  ctx.fillRect(0, bandB, W, 1);

  /* "欢迎使用"：斜体宋体。XP 的中文欢迎屏就是这个字体——
     换雅黑立刻"新"十年，换黑体立刻"胖"一圈。阴影是真机自带的。 */
  var fade = Math.min(1, Math.max(0, (u - 4.35) / 0.5));
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.font = 'italic 46px SimSun, "宋体", serif';
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;
  ctx.shadowBlur = 2;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('欢迎使用', Math.round(W * 0.30), Math.round(H * 0.50));
  ctx.restore();
}

/* ---------- 主入口：一帧 = (canvas, st, u) ---------- */
function draw(cv, st, u) {
  var W = cv.width, H = cv.height;
  var ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  /* 三段节奏都可从剧本改（{ act:'boot', dur, from, logo, blank }）：
       logo   四色旗 + 进度块演多久（默认 3.6）
       blank  旗子收工到欢迎屏之间那段纯黑（默认 0.6，即 4.2-3.6）
       dur    整段开机一共多久 —— 剩下的时间全给"欢迎使用" */
  var logoEnd  = st.skip ? -1 : (st.logoT  === undefined ? LOGO_END  : st.logoT);
  var blankEnd = st.skip ? -1 : (st.blankT === undefined ? BLANK_END : st.blankT);

  if (u < blankEnd) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (u < logoEnd) {
      /* 整块画面就是原图（旗、字标、底部版权全在图里），只有进度块自己画。
         图还没解码完就先留黑——反正这一段本来就是黑底，看不出来。 */
      if (IMG_OK) ctx.drawImage(IMG, 0, 0, W, H);
      drawBlocks(ctx, W, u);
    }
    return;
  }
  drawWelcome(ctx, W, H, u);
}

window.Boot = { draw: draw, LOGO_END: LOGO_END, BLANK_END: BLANK_END, SONG: SONG };
})();
