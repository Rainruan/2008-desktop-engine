"""把候选图标放大排成对照表，方便肉眼挑出需要的图标。"""
import os
from PIL import Image, ImageDraw, ImageFont

SRC = r"C:\Users\志豪\Desktop\2008年\assets\shell32_png"
OUTDIR = r"C:\Users\志豪\Desktop\2008年\原片抽帧"

files = sorted([f for f in os.listdir(SRC) if f.endswith(".png")],
               key=lambda x: int(x.replace("ICON", "").replace("_1.png", "") or 0))

try:
    font = ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 22)
except Exception:
    font = ImageFont.load_default()

COLS, CELL, LABEL = 6, 150, 34
PER = 36  # 每张表 36 个

for page in range(0, len(files), PER):
    chunk = files[page:page + PER]
    rows = (len(chunk) + COLS - 1) // COLS
    sheet = Image.new("RGBA", (COLS * CELL, rows * (CELL + LABEL)), (245, 245, 245, 255))
    d = ImageDraw.Draw(sheet)
    for i, name in enumerate(chunk):
        r, c = divmod(i, COLS)
        x, y = c * CELL, r * (CELL + LABEL)
        # 棋盘格背景便于看透明
        for gx in range(0, CELL, 10):
            for gy in range(0, CELL, 10):
                col = (255, 255, 255, 255) if ((gx // 10 + gy // 10) % 2 == 0) else (225, 225, 225, 255)
                d.rectangle([x + gx, y + gy, x + gx + 10, y + gy + 10], fill=col)
        im = Image.open(os.path.join(SRC, name)).convert("RGBA").resize((96, 96), Image.LANCZOS)
        sheet.paste(im, (x + 27, y + 20), im)
        num = name.replace("ICON", "").replace("_1.png", "")
        d.text((x + 8, y + CELL + 4), "#" + num, fill=(0, 0, 0, 255), font=font)
    p = os.path.join(OUTDIR, f"pick_{page // PER + 1}.png")
    sheet.save(p)
    print("生成", p, len(chunk), "个")
