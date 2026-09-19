# -*- coding: utf-8 -*-
"""网易易盾滑块 —— 缺口定位（内部像素 NCC 两阶段搜索）

用法:
    python yidun_solve.py <bg.jpg> <piece.png>

输出:
    BEST x=.. y=.. ncc=.. pl=.. pt=.. pw=.. ph=.. BW=.. BH=..

依赖: Pillow

原理与关键点
------------
1. 拼图 `.yidun_jigsaw` 的自然尺寸是一条竖条（约 91x240），真实拼图只占其中的
   alpha 包围盒（约 87x87），包围盒左上角相对竖条的偏移是 (pl, pt)。
2. **对 alpha 掩膜腐蚀 R 像素，只用内部像素参与匹配**。
   拼图边缘有一圈白色高光，直接参与匹配会把结果带偏 —— 这是最容易踩的坑。
3. 相似度用 **NCC（归一化互相关）**，两阶段搜索：先在合法 y 范围内粗扫，
   再在最优 y 附近精扫 x。命中时 ncc ≈ 0.99，噪声约 0.5，
   峰非常尖锐（±1px 就掉到 0.92），所以必须整数精确。
4. ⚠️ 不要用「线性拟合残差最小」：会被山体阴影这类平坦区骗到错误位置。
"""

import sys
import math
from PIL import Image

bgp_img = Image.open(sys.argv[1]).convert('RGB')
p_img = Image.open(sys.argv[2]).convert('RGBA')
BW, BH = bgp_img.size

pl, pt, pr, pb = p_img.split()[3].getbbox()
pw, ph = pr - pl, pb - pt
pcrop = p_img.crop((pl, pt, pr, pb))

mask = pcrop.split()[3].load()
pg = pcrop.convert('L').load()
bgp = bgp_img.convert('L').load()

# 腐蚀半径：切片边缘高光约 5~8px，取值 7 实测最稳
R = 7


def kept(x, y):
    """只保留「内部」像素：自身足够不透明，且 R 邻域内也都是不透明的。"""
    if mask[x, y] < 230:
        return False
    for dy in range(-R, R + 1, 2):
        for dx in range(-R, R + 1, 2):
            xx, yy = x + dx, y + dy
            if xx < 0 or yy < 0 or xx >= pw or yy >= ph:
                return False
            if mask[xx, yy] < 200:
                return False
    return True


samples = [(x, y) for y in range(ph) for x in range(pw) if kept(x, y)]
sys.stderr.write('样本=%d piece=%dx%d 偏移=(%d,%d)\n' % (len(samples), pw, ph, pl, pt))


def ncc(x0, y0):
    """在背景 (x0,y0) 处放拼图，计算内部像素的归一化互相关。"""
    n = sp = sb = spp = spb = sbb = 0
    for (sx, sy) in samples:
        bx, by = x0 + sx, y0 + sy
        if bx < 0 or bx >= BW or by < 0 or by >= BH:
            continue
        p = pg[sx, sy]
        b = bgp[bx, by]
        n += 1
        sp += p
        sb += b
        spp += p * p
        spb += p * b
        sbb += b * b
    if n < 200:          # 采样点太少，结果不可信
        return None
    den = math.sqrt((n * spp - sp * sp) * (n * sbb - sb * sb))
    if den <= 0:
        return None
    return (n * spb - sp * sb) / den


# 阶段 1：在 pt 附近 ±30px 粗扫，确定 y0（步长 5 的 x 只为提速）
y_lo = max(0, pt - 30)
y_hi = min(BH - ph, pt + 30)
best = (-2, None)
for y0 in range(y_lo, y_hi + 1):
    for x0 in range(0, BW - pw + 1, 5):
        v = ncc(x0, y0)
        if v is not None and v > best[0]:
            best = (v, (x0, y0))
y0 = best[1][1]

# 阶段 2：在最优 y0 及其 ±2 行上逐像素精扫 x0
best = (-2, None)
for y in (y0 - 2, y0 - 1, y0, y0 + 1, y0 + 2):
    if y < 0 or y > BH - ph:
        continue
    for x0 in range(0, BW - pw + 1):
        v = ncc(x0, y)
        if v is not None and v > best[0]:
            best = (v, (x0, y))

nccv, (bx, by) = best
print('BEST x=%d y=%d ncc=%.4f pl=%d pt=%d pw=%d ph=%d BW=%d BH=%d'
      % (bx, by, nccv, pl, pt, pw, ph, BW, BH))
