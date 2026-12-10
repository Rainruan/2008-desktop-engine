"""解压 QQ2008 图标包，把所有 .ico 转成多尺寸 PNG，方便挑用。"""
import os, zipfile
from PIL import Image

ZIP = r"C:\Users\志豪\Desktop\qq2008-icons.zip"
DST = r"C:\Users\志豪\Desktop\2008年\assets\qq2008"
os.makedirs(DST, exist_ok=True)

z = zipfile.ZipFile(ZIP)
z.extractall(DST)
root = os.path.join(DST, "qq2008-icons")
print("解压到:", root)

# 统计
ico_files, png_files, other = [], [], []
for dp, _dn, fns in os.walk(root):
    for f in fns:
        p = os.path.join(dp, f)
        ext = os.path.splitext(f)[1].lower()
        if ext == ".ico":
            ico_files.append(p)
        elif ext == ".png":
            png_files.append(p)
        else:
            other.append(p)

print(f".ico: {len(ico_files)}  .png: {len(png_files)}  其他: {len(other)}")
for o in other[:20]:
    print("  其他:", os.path.relpath(o, root))

# 转换 ico -> png（保留最大尺寸，同时输出 48/32/16）
OUT = os.path.join(DST, "png")
os.makedirs(OUT, exist_ok=True)
converted = []
for p in ico_files:
    name = os.path.splitext(os.path.basename(p))[0]
    try:
        im = Image.open(p)
        sizes = sorted(im.info.get("sizes", []))
        best = sizes[-1] if sizes else im.size
        im.size = best
        im = im.convert("RGBA")
        for s in (16, 32, 48):
            im2 = im.resize((s, s), Image.LANCZOS) if im.size != (s, s) else im
            im2.save(os.path.join(OUT, f"{name}_{s}.png"))
        converted.append((name, best))
    except Exception as e:
        print("  失败:", os.path.basename(p), e)

print(f"\n成功转换 {len(converted)} 个 ico")

# 列出所有可用的图标名
print("\n=== 可用图标清单 ===")
for name, size in sorted(converted):
    print(f"  {name:32s} 最大尺寸 {size}")
