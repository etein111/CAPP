"""Slice both daily life sheets into the same registration as the original residents."""
import json
from pathlib import Path

from PIL import Image

ART = Path(__file__).resolve().parents[2] / 'design' / 'pet-states-v1'
# Column order, rendered long edge and baseline. Leave space for steam and bubbles.
SHEETS = {
    'home-meals': [('sleep', '睡觉', 472, 460), ('eat', '吃饭', 422, 466), ('cook', '做饭', 446, 478)],
    'home-bath': [('bath', '洗澡', 437, 482), ('toilet', '上厕所', 448, 483)],
}


def export():
    manifest = ART / 'states.json'
    data = json.loads(manifest.read_text())
    states = {s['id']: s for s in data['states']}
    for sheet, columns in SHEETS.items():
        image = Image.open(ART / f'{sheet}.png').convert('RGBA')
        side = image.height // 2
        assert image.width == side * len(columns)
        for row, (pet, name) in enumerate([('cat', '三花'), ('samoyed', '萨摩耶')]):
            for col, (activity, label, extent, base) in enumerate(columns):
                key = f'{pet}-{activity}'
                x, y = col * side, row * side
                tile = image.crop((x, y, x + side, y + side))
                # Strip the generator's near-invisible haze while keeping crayon edges.
                tile.putalpha(tile.getchannel('A').point(lambda a: (a - 8) * 255 / 243))
                tile = tile.crop(tile.getbbox())
                scale = extent / max(tile.size)
                tile = tile.resize(tuple(round(d * scale) for d in tile.size), Image.Resampling.LANCZOS)
                canvas = Image.new('RGBA', (576, 576))
                canvas.alpha_composite(tile, ((576 - tile.width) // 2, base - tile.height))
                canvas.save(ART / f'{key}.png', optimize=True)
                l, t, r, b = canvas.getbbox()
                states[key] = {'id': key, 'label': f'{name} · {label}', 'image': f'{key}.png',
                               'contentBounds': {'x': l, 'y': t, 'width': r-l, 'height': b-t}}
                print(key, (l, t, r, b), round(scale, 4))
    data['states'] = list(states.values())
    manifest.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    export()
