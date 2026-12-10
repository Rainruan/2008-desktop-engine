"""把 shell32.dll 提取出的 .ico 转成 48x48 PNG，并生成一个联系表方便挑选。"""
import os, sys
from PIL import Image

SRC = r"C:\Users\志豪\Desktop\2008年\assets\real\winui\windows-ui-assets-main\Icons\Windows XP\ico\shell32.dll"
OUT = r"C:\Users\志豪\Desktop\2008年\assets\shell32_png"
os.makedirs(OUT, exist_ok=True)

files = sorted(f for f in os.listdir(SRC) if f.lower().endswith(".ico"))
ok = []
for f in files:
    p = os.path.join(SRC, f)
    try:
        im = Image.open(p)
        # 选最大的尺寸
        sizes = sorted(im.info.get("sizes", [(48, 48)]))
        im = im.convert("RGBA")
        if im.size != (48, 48):
            im = im.resize((48, 48), Image.LANCZOS)
        im.save(os.path.join(OUT, f.replace(".ico", ".png")))
        ok.append(f.replace(".ico", ".png"))
    except Exception as e:
        print("skip", f, e)

print("转换成功:", len(ok))

# 联系表：每行 10 个，带编号
cols, cell = 10, 96
rows = (len(ok) + cols - 1) // cols
sheet = Image.new("RGBA", (cols * cell, rows * (cell + 22)), (255, 255, 255, 255))
from PIL import ImageDraw
d = ImageDraw.Draw(sheet)
for i, name in enumerate(ok):
    r, c = divmod(i, cols)
    x, y = c * cell, r * (cell + 22)
    im = Image.open(os.path.join(OUT, name)).convert("RGBA")
    sheet.paste(im, (x + 24, y + 4), im)
    d.text((x + 6, y + cell), name.replace("ICON", "").replace("_1", ""), fill=(0, 0, 0, 255))
sheet.save(r"C:\Users\志豪\Desktop\2008年\原片抽帧\shell32_sheet.png")
print("联系表已生成")
