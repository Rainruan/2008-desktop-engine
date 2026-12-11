/* cur2png.js — 把 Windows .cur / .ico 里的某一档尺寸导出成 PNG
 *
 * 为什么需要它：XP/Windows 的光标是 .cur，不是 PNG。之前项目里用的
 * cursor.png 是从截图放大来的糊图，箭头还被画布边缘切掉，缩到 32px
 * 就成了用户说的"拖影 + 形状不完整"。直接用系统 .cur 里的原始位图
 * 才是真材料，一个像素都不用重画。
 *
 * 用法：
 *   node tools/cur2png.js <输入.cur> <输出.png> [尺寸]
 *   不给尺寸时，取 ICO 里最接近 32 的那一档。
 */
const fs = require('fs');
const zlib = require('zlib');

/* ---------- 最小 PNG 编码器（只用 zlib，不引第三方） ---------- */
let TBL = null;
function crcTable() {
  if (TBL) return TBL;
  TBL = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    TBL[n] = c;
  }
  return TBL;
}
function crc32(buf) {
  const t = crcTable();
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = t[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 6;   // color type: RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  // 每行前面加一个 filter byte = 0
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

/* ---------- CUR / ICO 解析 ---------- */
function listEntries(buf) {
  const type = buf.readUInt16LE(2);   // 1=ICO 2=CUR
  const n = buf.readUInt16LE(4);
  const out = [];
  for (let i = 0; i < n; i++) {
    const o = 6 + i * 16;
    out.push({
      w: buf[o] || 256,
      h: buf[o + 1] || 256,
      hotX: type === 2 ? buf.readUInt16LE(o + 4) : 0,
      hotY: type === 2 ? buf.readUInt16LE(o + 6) : 0,
      size: buf.readUInt32LE(o + 8),
      off: buf.readUInt32LE(o + 12)
    });
  }
  return { type, entries: out };
}

function decodeDIB(buf, e) {
  const p = buf.slice(e.off, e.off + e.size);
  if (p.slice(0, 8).toString('hex') === '89504e470d0a1a0a') return resamplePNG(p);

  const biSize = p.readUInt32LE(0);
  const w = p.readInt32LE(4);
  const hFull = p.readInt32LE(8);          // 是实际高度的 2 倍（含 AND mask）
  const h = Math.abs(hFull) >> 1;
  const bpp = p.readUInt16LE(14);
  const comp = p.readUInt32LE(16);
  if (comp !== 0) throw new Error('压缩的 DIB 不支持: ' + comp);

  /* 注意：p 是从 ICONDIRENTRY 的 imageOffset 切出来的，起点就是 biSize，
     那 14 字节的文件头已经在外面了。这里再加 14 会整体错位 3.5 个像素。 */
  let palOff = biSize;
  let pal = null;
  if (bpp <= 8) {
    const nCol = p.readUInt32LE(32) || (1 << bpp);
    pal = [];
    for (let i = 0; i < nCol; i++) {
      const q = palOff + i * 4;
      pal.push([p[q + 2], p[q + 1], p[q], 255]); // BGRA → RGBA
    }
    palOff += nCol * 4;
  }
  const pxOff = palOff;
  const stride = Math.floor((bpp * w + 31) / 32) * 4;
  const maskStride = Math.floor((w + 31) / 32) * 4;
  const maskOff = pxOff + stride * h;
  const rgba = Buffer.alloc(w * h * 4);

  for (let y = 0; y < h; y++) {
    const srcY = h - 1 - y;                 // DIB 是自下而上
    for (let x = 0; x < w; x++) {
      let r, g, b, a = 255;
      if (bpp === 32) {
        const o = pxOff + srcY * stride + x * 4;
        b = p[o]; g = p[o + 1]; r = p[o + 2]; a = p[o + 3];
      } else if (bpp === 24) {
        const o = pxOff + srcY * stride + x * 3;
        b = p[o]; g = p[o + 1]; r = p[o + 2];
      } else if (bpp === 8) {
        const c = pal[p[pxOff + srcY * stride + x]] || [0, 0, 0, 255];
        r = c[0]; g = c[1]; b = c[2];
      } else if (bpp === 4) {
        const o = pxOff + srcY * stride + (x >> 1);
        const v = (x & 1) ? (p[o] & 0x0f) : (p[o] >> 4);
        const c = pal[v] || [0, 0, 0, 255];
        r = c[0]; g = c[1]; b = c[2];
      } else if (bpp === 1) {
        const o = pxOff + srcY * stride + (x >> 3);
        const v = (p[o] >> (7 - (x & 7))) & 1;
        const c = pal[v] || [0, 0, 0, 255];
        r = c[0]; g = c[1]; b = c[2];
      } else {
        throw new Error('不支持的位深: ' + bpp);
      }
      // AND mask：置 1 的位置是"透明"
      if (bpp < 32 || a === 0) {
        const mo = maskOff + srcY * maskStride + (x >> 3);
        const bit = (p[mo] >> (7 - (x & 7))) & 1;
        if (bit) a = 0;
      }
      const i = (y * w + x) * 4;
      rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = a;
    }
  }
  return { w, h, rgba };
}

function resamplePNG() { throw new Error('内嵌 PNG 的 ICO 请用别的方式导出'); }

/* ---------- 主流程 ---------- */
const src = process.argv[2];
const dst = process.argv[3];
const want = process.argv[4] ? parseInt(process.argv[4], 10) : 32;
if (!src || !dst) {
  console.log('用法: node tools/cur2png.js <输入.cur> <输出.png> [尺寸]');
  process.exit(1);
}
const buf = fs.readFileSync(src);
const { entries } = listEntries(buf);
console.log('文件: ' + src);
entries.forEach(e => console.log('   ' + e.w + 'x' + e.h + '  hotspot=(' + e.hotX + ',' + e.hotY + ')'));

// 选最接近目标尺寸的一档
entries.sort((a, b) => Math.abs(a.w - want) - Math.abs(b.w - want));
const e = entries[0];
const img = decodeDIB(buf, e);
fs.writeFileSync(dst, encodePNG(img.w, img.h, img.rgba));
console.log('导出: ' + dst + '  ' + img.w + 'x' + img.h + '  hotspot=(' + e.hotX + ',' + e.hotY + ')');
