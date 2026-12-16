"""Rebuild the in-game WebP sheets from the original PNGs (Python 3.11 + Pillow)."""
from pathlib import Path
from PIL import Image, ImageOps

APP = Path(__file__).resolve().parents[1]
SOURCE = APP.parent / 'design' / 'paw-market'
DEST = APP / 'market-art'
DEST.mkdir(exist_ok=True)


def sheet(source, target, xs, ys, size, cuts=None):
    # Cuts follow transparent gutters in the generated sheets, not a uniform grid.
    image = Image.open(SOURCE / source).convert('RGBA')
    assert image.size == (xs[-1], ys[-1])
    out = Image.new('RGBA', (size * (len(xs)-1), size * (len(ys)-1)))
    for y, (top, bottom) in enumerate(zip(ys, ys[1:])):
        edges = (cuts or {}).get(y, xs)
        for x, (left, right) in enumerate(zip(edges, edges[1:])):
            crop = image.crop((left, top, right, bottom))
            # Drop the nearly invisible haze left around transparent sprites.
            mask = crop.getchannel('A').point(lambda a: min(255, max(0, (a-42)*1.24)))
            crop.putalpha(mask)
            crop = crop.crop(mask.point(lambda a: 255 if a > 90 else 0).getbbox())
            crop = ImageOps.contain(crop, (size-8, size-8), Image.Resampling.LANCZOS)
            out.paste(crop, (x*size+(size-crop.width)//2, (y+1)*size-4-crop.height))
    out.save(DEST / target, quality=88, method=6)


sheet('world-shops.png', 'world-shops.webp', [0, 250, 503, 754, 1011, 1262],
      [0, 248, 488, 726, 977, 1246], 240,
      {2: [0, 245, 492, 754, 1011, 1262]})
Image.open(SOURCE / 'world-atlas.png').save(DEST / 'atlas.webp', quality=91, method=6)

sheet('shops-rank1.png', 'rank1.webp', [0, 253, 505, 758, 1010, 1263],
      [0, 250, 503, 752, 997, 1246], 240, {1: [0, 258, 505, 758, 1010, 1263]})
sheet('shops-rank3.png', 'rank3.webp', [0, 254, 502, 752, 1003, 1254],
      [0, 253, 501, 750, 988, 1254], 240, {4: [0, 251, 499, 752, 1003, 1254]})
sheet('shops-rank4.png', 'rank4.webp', [0, 251, 502, 752, 1003, 1254],
      [0, 242, 479, 722, 960, 1254], 240)
sheet('shops-rank5.png', 'rank5.webp', [0, 251, 502, 752, 1003, 1254],
      [0, 244, 488, 730, 972, 1254], 240, {1: [0, 252, 502, 752, 1002, 1254],
                                          2: [0, 257, 502, 750, 1003, 1254],
                                          4: [0, 251, 494, 752, 997, 1254]})
sheet('shop-atlas.png', 'shops.webp', [0, 248, 497, 749, 1000, 1254],
      [0, 247, 493, 745, 989, 1254], 240)
sheet('landmarks.png', 'tokens.webp', [0, 307, 617, 938, 1254],
      [0, 311, 614, 917, 1254], 272)
Image.open(SOURCE / 'harbor-anime.png').resize((1100, 1100), Image.Resampling.LANCZOS).save(
    DEST / 'island.webp', quality=90, method=6)
# Sample inside each postcard's own edges so adjacent panels cannot bleed through.
cards = Image.open(SOURCE / 'postcards.png')
result = Image.new('RGB', (1024, 1024))
for n in range(16):
    x, y = n % 4, n // 4
    left, top = round(x*cards.width/4), round(y*cards.height/4)
    art = cards.crop((left+3, top+3, left+310, top+310)).resize((256, 256), Image.Resampling.LANCZOS)
    result.paste(art, (256*x, 256*y))
result.save(DEST / 'postcards.webp', quality=87, method=6)
