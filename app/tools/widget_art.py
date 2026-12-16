"""Rebuild widget layers after changing poses or clothing (Pillow + Playwright Chromium)."""
from base64 import b64decode, b64encode
from io import BytesIO
from pathlib import Path
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

APP = Path(__file__).resolve().parents[1]
OUT = APP / 'widget-art'
# Rows: dressed bodies (including rear accessories), hats, sparkles, and for
# idle only, hats aligned to the full-length suits. Columns are closet IDs.
DRAW = '''async ([id,src,eyes])=>{
  const art=new Image();art.src=src;await art.decode();
  const tile=document.createElement('canvas'),sheet=document.createElement('canvas');
  tile.width=tile.height=288;
  const size=180, rows=id.endsWith('-idle')?4:3;
  const count=Math.max(...Object.keys(ThemeSkins.details).map(Number))+1;
  sheet.width=size*count;sheet.height=size*rows;
  const c=tile.getContext('2d'),dest=sheet.getContext('2d');
  dest.imageSmoothingQuality='high';
  for(let row=0;row<rows;row++)for(let i=0;i<count;i++){
    c.clearRect(0,0,288,288);c.save();
    if(row===0)ThemeSkins.base(c,art,id,i);
    // On idle, body 5 selects the raised head anchor without drawing a body.
    Wardrobe.costume(c,id,[[0,i,0],[i,0,0],[0,0,i],[i,5,0]][row],0,row===2,eyes);
    c.restore();dest.drawImage(tile,i*size,row*size,size,size);
  }
  return sheet.toDataURL().split(',')[1];
}'''


def main():
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page()
        page.set_content('<div id="both-now"></div>')
        for script in ('theme-skins.js', 'wardrobe.js'):
            page.add_script_tag(path=APP / script)
        for rig in sorted((APP / 'motion').glob('*.rig')):
            if sys.argv[1:] and rig.stem not in sys.argv[1:]:
                continue
            source = APP.parent / 'design' / 'pet-states-v1' / (rig.stem + '.png')
            uri = 'data:image/png;base64,' + b64encode(source.read_bytes()).decode()
            png = page.evaluate(DRAW, [rig.stem, uri, list(rig.read_bytes()[:6])])
            with Image.open(BytesIO(b64decode(png))) as sheet:
                sheet.save(OUT / (rig.stem + '.webp'), lossless=True)
        browser.close()


if __name__ == '__main__':
    main()
