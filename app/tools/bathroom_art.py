"""Prepare the tiled floor behind the occupied tub and WC on the 1254px house drawing."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

APP = Path(__file__).resolve().parents[1]
# All points below are measured in the original drawing, not the browser viewport.
CROP = (950, 600, 1150, 800)


def polygon(points):
    m = Image.new('L', (200, 200))
    ImageDraw.Draw(m).polygon([(x-950, y-600) for x,y in points], 255)
    return m


def tiles():
    y, x = np.indices((200, 200))
    x += 950
    y += 600
    rng = np.random.default_rng(45)
    grain = rng.normal(0, 2.4, x.shape)
    seam = 726 - .48 * (x - 957)
    wall = y < seam
    base = np.where(wall[...,None], [201,217,232], [189,211,229])
    # Continue both axes of grout beyond the visible corners of the furnishings.
    across = np.interp(x, [950,979,1004,1031,1061,1088,1110,1132],range(8))
    grout = np.where(wall, np.minimum(abs(across-np.rint(across))*26, abs((y+.48*(x-957)-620+15)%30-15)),
                     np.minimum(abs((y-.59*(x-957)-759+22)%44-22), abs((y+.64*(x-957)-817+22)%44-22)))
    white = .54*np.exp(-((grout+grain*.08)/1.55)**2)
    pixels = base+(255-base)*white[...,None]+(grain-16*np.exp(-((y-seam)/3)**2))[...,None]
    return Image.fromarray(pixels.clip(0,255).astype('uint8'))


def export():
    house=Image.open(APP/'apartment.webp').convert('RGB')
    assert house.size == (1254,1254)
    src=house.crop(CROP)
    tub=polygon([(958,658),(969,651),(970,620),(981,608),(997,609),(1012,620),(1011,631),
                 (1047,621),(1076,627),(1095,641),(1096,666),(1080,711),(1050,733),(981,766),(958,763)])
    wc=polygon([(1070,710),(1070,671),(1078,662),(1098,655),(1136,666),(1144,680),(1119,692),
                (1117,715),(1122,729),(1107,740),(1107,761),(1101,765),(1100,786),(1080,798),
                (1060,793),(1043,784),(1044,770),(1031,753),(1029,732),(1037,718),(1054,710)])
    # When only the toilet is occupied, finish the lower right corner of the empty tub.
    extension=polygon([(1051,694),(1090,665),(1091,712),(1035,740),(1035,712)])
    wall=tiles()
    atlas=Image.new('RGB',(600,200))
    for i,(use_tub,use_wc) in enumerate([(True,False),(False,True),(True,True)]):
        patch=src.copy()
        if use_tub:patch.paste(wall,mask=tub.filter(ImageFilter.GaussianBlur(.9)))
        if use_wc:patch.paste(wall,mask=wc.filter(ImageFilter.GaussianBlur(1.2)))
        if not use_wc:
            visible=polygon([(1033,738),(1036,727),(1042,720),(1074,711),(1074,675),(1081,668),
                             (1098,660),(1130,673),(1126,735),(1100,779),(1060,782)])
            patch.paste(src,mask=visible.filter(ImageFilter.GaussianBlur(.65)))
        if not use_tub:
            patch.paste((240,223,218),mask=extension.filter(ImageFilter.GaussianBlur(.8)))
            ImageDraw.Draw(patch).line([(81,140),(140,112),(141,65)],(168,129,116),3)
        atlas.paste(patch,(i*200,0))
    atlas.save(APP/'bathroom.webp',quality=94,method=6)


if __name__=='__main__':
    export()
