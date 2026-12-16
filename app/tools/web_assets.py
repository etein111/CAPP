"""Encode browser delivery copies; originals remain the artwork source."""
from pathlib import Path
from PIL import Image

APP = Path(__file__).resolve().parents[1]
OUT = APP / 'light'


def encode(path, bound):
    with Image.open(path) as image:
        image.thumbnail((bound, bound), Image.Resampling.LANCZOS)
        image.save(OUT / (path.stem + '.webp'), quality=91, method=5)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for pose in (APP / 'motion').glob('*.rig'):
        encode(APP.parent / 'design' / 'pet-states-v1' / (pose.stem + '.png'), 384)
    encode(APP / 'room-items.png', 1280)

    # Match sprite grid boundaries and allow for high-density phone screens.
    for folder, name, width in [
        ('mine-art','crew.png', 480), ('mine-art','items.webp', 640),
        ('mine-art','valley.webp', 800), ('','wechat-emoji.png', 770),
        ('','arcade-teatime.webp', 672), ('market-art','atlas.webp', 900),
        ('market-art','tokens.webp', 768), ('market-art','postcards.webp', 768),
        ('market-art','promenade.webp', 1008), ('market-art','island.webp', 800),
        *[('market-art', f'{name}.webp', 900) for name in
          ('shops','rank1','rank3','rank4','rank5','world-shops')]
    ]:
        source = APP / folder / name
        with Image.open(source) as image:
            image.thumbnail((width, width), Image.Resampling.LANCZOS)
            image.save(OUT / (source.stem+'.webp'), quality=84, method=5)
    for folder, name in [('market-art','island'), ('mine-art','valley')]:
        with Image.open(APP / folder / (name+'.webp')) as image:
            image.thumbnail((360, 450), Image.Resampling.LANCZOS)
            image.save(OUT / ('tile-'+name+'.webp'), quality=80)
    # The promenade tile uses only the bottom-right shop of the 5x5 sheet.
    with Image.open(APP/'market-art/shops.webp') as sheet:
        w, h = sheet.size
        sheet.crop((4*w//5,4*h//5,w,h)).save(OUT/'tile-shop.webp', quality=88)
