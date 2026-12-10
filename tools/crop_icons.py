"""从原片全景帧抠出真实软件图标（坐标经网格定位校准）。"""
import os
from PIL import Image

FRAME = r"C:\Users\志豪\Desktop\2008年\原片抽帧\full_16.png"
OUT = r"C:\Users\志豪\Desktop\2008年\icons"
os.makedirs(OUT, exist_ok=True)

im = Image.open(FRAME).convert("RGB")

# 坐标来自 grid_a.png / grid_b.png 的网格读数（原始像素）
crops = [
    ("mydoc",       24,   2,  68,  46),   # 我的文档
    ("wow",        105,   4, 148,  47),   # 魔兽世界
    ("mycomputer",  25,  92,  69, 136),   # 我的电脑
    ("qq",         102,  88, 146, 132),   # QQ（黄色小图标，第二列）
    ("network",     24, 174,  68, 218),   # 网上邻居
    ("recycle",     24, 258,  68, 302),   # 回收站
    ("ie",          24, 340,  68, 384),   # Internet Explorer
    ("paopao",      22, 428,  68, 474),   # 跑跑卡丁车
    ("ttplayer",    22, 512,  68, 558),   # 千千静听
    ("thunder",     22, 596,  68, 642),   # 迅雷5
    ("baofeng",     22, 680,  68, 726),   # 暴风影音
]

for name, l, t, r, b in crops:
    c = im.crop((l, t, r, b)).resize((48, 48), Image.LANCZOS)
    c.save(os.path.join(OUT, f"{name}.png"))

# 预览
sheet = Image.new("RGB", (len(crops) * 60 + 10, 70), (120, 160, 200))
for i, (name, *_r) in enumerate(crops):
    sheet.paste(Image.open(os.path.join(OUT, f"{name}.png")), (10 + i * 60, 10))
sheet.save(r"C:\Users\志豪\Desktop\2008年\原片抽帧\cropped_check.png")
print("抠出", len(crops), "个")
