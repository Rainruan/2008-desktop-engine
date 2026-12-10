"""在全景帧上叠加坐标网格，用于精确定位图标位置。"""
from PIL import Image, ImageDraw, ImageFont

FRAME = r"C:\Users\志豪\Desktop\2008年\原片抽帧\full_16.png"
im = Image.open(FRAME).convert("RGB")

# 只处理左侧图标列区域，放大 4 倍
region = (0, 0, 180, 760)
crop = im.crop(region)
scale = 4
big = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)

d = ImageDraw.Draw(big)
try:
    font = ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 16)
except Exception:
    font = ImageFont.load_default()

# 网格：每 10 像素一条线，每 50 像素标数字
for x in range(0, region[2], 10):
    px = x * scale
    major = x % 50 == 0
    d.line([(px, 0), (px, big.height)], fill=(255, 0, 0) if major else (255, 255, 0), width=1)
    if major:
        d.text((px + 2, 2), str(x), fill=(255, 0, 0), font=font)

for y in range(0, region[3], 10):
    py = y * scale
    major = y % 50 == 0
    d.line([(0, py), (big.width, py)], fill=(255, 0, 0) if major else (255, 255, 0), width=1)
    if major:
        d.text((2, py + 2), str(y), fill=(255, 0, 0), font=font)

big.save(r"C:\Users\志豪\Desktop\2008年\原片抽帧\grid_left.png")
print("网格图已生成", big.size)
