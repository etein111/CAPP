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
