"""生成精确坐标定位图：每 10 原始像素标一个数字。"""
from PIL import Image, ImageDraw, ImageFont
import sys

FRAME = r"C:\Users\志豪\Desktop\2008年\原片抽帧\full_16.png"
im = Image.open(FRAME).convert("RGB")
font = ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 18)

SCALE = 4
# 每段原始高度 190px
SEG = 190
for idx, y0 in enumerate(range(0, 760, SEG)):
    region = (0, y0, 180, y0 + SEG)
    crop = im.crop(region)
    big = crop.resize((crop.width * SCALE, crop.height * SCALE), Image.NEAREST)
    d = ImageDraw.Draw(big)
    for x in range(0, 180, 10):
        px = x * SCALE
        d.line([(px, 0), (px, big.height)], fill=(255, 0, 0), width=1)
        d.text((px + 2, 2), str(x), fill=(255, 255, 0), font=font)
    for y in range(y0, y0 + SEG, 10):
        py = (y - y0) * SCALE
        d.line([(0, py), (big.width, py)], fill=(255, 0, 0), width=1)
        d.text((2, py + 2), str(y), fill=(0, 255, 255), font=font)
    big.save(rf"C:\Users\志豪\Desktop\2008年\原片抽帧\loc_{idx}.png")
    print("生成 loc_%d.png  原始 y %d-%d" % (idx, y0, y0 + SEG))
