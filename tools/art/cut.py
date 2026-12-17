import json, sys
from PIL import Image, ImageDraw
items = json.load(open(sys.argv[2] if len(sys.argv)>2 else "tools/art/icons.json"))
SHEETS = sys.argv[3].split(",") if len(sys.argv)>3 else [f"tools/art/out/sheet{k}.png" for k in range(6)]
OUT = sys.argv[4] if len(sys.argv)>4 else "tools/art/out/cells"
S = int(sys.argv[1]) if len(sys.argv) > 1 else 64
def cell_alpha(im):
    im = im.convert('RGB')
    w, h = im.size
    # flood fill near-white from border -> transparent
    mask = Image.new('L', (w, h), 0)
    px = im.load(); m = mask.load()
    from collections import deque
    q = deque([(x, y) for x in range(w) for y in (0, h-1)] + [(x, y) for y in range(h) for x in (0, w-1)])
    white = lambda c: c[0] > 228 and c[1] > 228 and c[2] > 228
    while q:
        x, y = q.popleft()
        if m[x, y] or not white(px[x, y]): continue
        m[x, y] = 255
        for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
            nx, ny = x+dx, y+dy
            if 0 <= nx < w and 0 <= ny < h and not m[nx, ny]: q.append((nx, ny))
    rgba = im.convert('RGBA'); a = Image.eval(mask, lambda v: 255 - v); rgba.putalpha(a)
    return rgba
out = {}
for k in range(len(SHEETS)):
    sh = Image.open(SHEETS[k]); W = sh.width / 3
    for i in range(9):
        idx = k*9 + i
        if idx >= len(items): break
        c = sh.crop((int((i%3)*W)+4, int((i//3)*W)+4, int((i%3+1)*W)-4, int((i//3+1)*W)-4))
        c = cell_alpha(c)
        bb = c.getbbox(); c = c.crop(bb)
        side = max(c.size); pad = int(side * 0.04)
        sq = Image.new('RGBA', (side + 2*pad, side + 2*pad), (0,0,0,0))
        sq.paste(c, ((sq.width - c.width)//2, (sq.height - c.height)//2))
        sm = sq.resize((S, S), Image.BOX)
        a = sm.getchannel('A').point(lambda v: 255 if v > 110 else 0)
        sm.putalpha(a)
        sm.save(f'{OUT}/{items[idx][0]}.png'); out[items[idx][0]] = 1
print(len(out))
