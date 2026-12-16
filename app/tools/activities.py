"""Export shared activities; optionally pass only the action IDs being changed."""
import base64
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from draw_motion import ROOT, SOURCE, POSES, LOOPS

PETS = {'cat':'三花', 'samoyed':'萨摩耶', 'tusong':'土松', 'pig':'猪猪'}
ACTIONS = {'outing':'和朋友出去玩', 'hotpot':'吃火锅', 'lesson':'上课',
           'chores':'做家务', 'miss':'想念对方', 'shopping':'购物',
           'drowsy':'犯困', 'subway':'挤地铁', 'cold':'发冷', 'workout':'撸铁'}


def generate():
    manifest = SOURCE / 'states.json'
    meta = json.loads(manifest.read_text())
    states = {row['id']:row for row in meta['states']}
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page()
        page.add_script_tag(path=ROOT/'theme-skins.js')
        page.add_script_tag(path=Path(__file__).with_suffix('.js'))
        for pet, name in PETS.items():
            image = base64.b64encode((SOURCE/f'{pet}-idle.png').read_bytes()).decode()
            for act in sys.argv[1:] or ACTIONS:
                label=ACTIONS[act]
                key = f'{pet}-{act}'
                result = page.evaluate('''([pet, act, src, eyes]) =>
                  drawActivity(pet, act, src, ThemeSkins.headProfile(pet), eyes)''',
                  [pet, act, 'data:image/png;base64,' + image, POSES[pet+'-idle'][1]])
                if act not in LOOPS:
                    assert result['points'] == [list(pt) for pt in POSES[key][1]], f"{key}: update eyes to {result['points']}"
                (SOURCE/f'{key}.png').write_bytes(base64.b64decode(result['png'].split(',')[1]))
                states[key] = dict(id=key, label=f'{name} · {label}', image=f'{key}.png',
                                   contentBounds=result['bounds'])
                if act in LOOPS:
                    states[key]['eyes']=result['points']
                print(key, result['points'])
        browser.close()
    meta['states'] = list(states.values())
    manifest.write_text(json.dumps(meta, ensure_ascii=False, indent=2)+'\n')


if __name__ == '__main__':
    generate()
