"""Render the CAPP loops from the approved, transparent 576 px drawings.
Run from anywhere with Python 3, Pillow (with animated WebP), and NumPy.
"""
from pathlib import Path
import json, math, os, sys
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(os.getenv('CAPP_ART', ROOT.parent / 'design' / 'pet-states-v1'))
OUT = ROOT / 'motion'
# Each frame is 83 ms; the last frame wraps into the first without a duplicate.
POSES = {
    'cat-outing': (40, [(186,243),(272,235)]), 'cat-hotpot': (42, [(242,199),(328,207)]),
    'cat-lesson': (46, [(244,217),(330,214)]),
    'samoyed-outing': (42, [(208,217),(278,200)]), 'samoyed-hotpot': (45, [(268,177),(340,173)]),
    'samoyed-lesson': (48, [(267,192),(338,178)]),
    'tusong-outing': (38, [(206,239),(292,223)]), 'tusong-hotpot': (40, [(262,198),(349,198)]),
    'tusong-lesson': (44, [(264,214),(350,202)]),
    'pig-outing': (44, [(166,219),(298,205)]), 'pig-hotpot': (46, [(227,172),(359,181)]),
    'pig-lesson': (50, [(225,192),(358,184)]),
    'cat-work': (36, [(280,295),(363,290)]), 'cat-game': (36, [(258,259),(344,255)]),
    'cat-idle': (48, [(221,304),(316,306)]), 'samoyed-calligraphy': (42, [(245,250),(328,259)]),
    'samoyed-school': (36, [(330,148),(388,126)]), 'samoyed-idle': (48, [(246,192),(322,163)]),
    'cat-sleep': (54, None), 'samoyed-sleep': (60, None),
    'cat-eat': (36, [(233,204),(341,206)]), 'samoyed-eat': (40, [(230,199),(326,198)]),
    'cat-cook': (42, [(225,220),(315,228)]), 'samoyed-cook': (46, [(213,209),(302,217)]),
    'cat-bath': (48, [(228,208),(324,205)]), 'samoyed-bath': (52, [(228,206),(313,206)]),
    'cat-toilet': (46, [(172,178),(264,180)]), 'samoyed-toilet': (52, [(178,176),(261,179)]),
    'tusong-idle': (46, [(293,245),(389,227)]), 'pig-idle': (51, [(219,189),(368,189)]),
    'tusong-work': (37, [(297,305),(380,294)]), 'pig-work': (40, [(220,265),(351,260)]),
    'tusong-game': (36, [(292,254),(382,248)]), 'pig-game': (38, [(236,229),(354,228)]),
    'tusong-calligraphy': (42, [(261,282),(350,282)]), 'pig-calligraphy': (45, [(212,232),(356,231)]),
    'tusong-school': (39, [(321,203),(407,189)]), 'pig-school': (36, [(252,182),(390,179)]),
    'tusong-sleep': (58,None), 'pig-sleep': (54,None),
    'tusong-eat': (38, [(286,213),(381,201)]), 'pig-eat': (41, [(214,175),(365,174)]),
    'tusong-cook': (40, [(276,223),(371,218)]), 'pig-cook': (44, [(218,207),(349,205)]),
    'tusong-bath': (52, [(249,218),(342,218)]), 'pig-bath': (48, [(228,204),(358,200)]),
    'tusong-toilet': (50, [(207,203),(296,202)]), 'pig-toilet': (47, [(168,165),(298,164)])
}

# New drawings export transformed landmarks with the artwork, so a change of
# pose also moves the blink, headwear and the widget anchor.
LOOPS={'chores':40,'miss':48,'shopping':36,'drowsy':56,'subway':42,'cold':40,'workout':36}
for state in json.loads((SOURCE/'states.json').read_text())['states']:
    action=state['id'].split('-')[-1]
    if action in LOOPS:
        POSES[state['id']]=(LOOPS[action],state['eyes'])

def closed_eyes(src, eyes, key):
    # Restore the fur under each eye, then draw a curved lid in the local tilt of the face.
    x0,y0=eyes[0];x1,y1=eyes[1]; slope=(y1-y0)/(x1-x0)
    mask=Image.new('L',src.size);md=ImageDraw.Draw(mask);clean=src.copy()
    for x,y in eyes:
        if key.startswith(('pig-', 'tusong-')):
            # Follow the fur colour row by row, leaving the heart patch and brows intact.
            radius=13 if key.startswith('pig-') else 15
            md.ellipse((x-radius,y-19,x+radius,y+19),255)
            column=src.crop((x+radius,y-20,x+radius+1,y+21))
            clean.paste(column.resize((radius*2+3,41)),(x-radius-1,y-20))
        else:
            md.ellipse((x-18,y-21,x+18,y+21),255)
            color=src.getpixel((x,y-23))
            ImageDraw.Draw(clean).rectangle((x-19,y-22,x+19,y+22),color)
    result=Image.composite(clean,src,mask.filter(ImageFilter.GaussianBlur(1)))
    d=ImageDraw.Draw(result)
    for x,y in eyes:
        pts=[(x+i,round(y+2+slope*i-4*(i/12)**2)) for i in range(-12,13)]
        d.line(pts,fill=(82,55,46,255),width=7,joint='curve')
        for px,py in (pts[0],pts[-1]):d.ellipse((px-3,py-3,px+3,py+3),(82,55,46,255))
    return result

def remap(key,x,y,t):
    # Inverse warp in artwork coordinates. Preserve the attachment of each prop to its paw.
    a=2*math.pi*t;sin,cos=math.sin,math.cos
    dx,dy=np.zeros_like(x),np.zeros_like(y)
    def soft(cx,cy,w,h):
        return np.exp(-(((x-cx)/w)**2+((y-cy)/h)**2))
    def move(cx,cy,w,h,u,v):
        m=soft(cx,cy,w,h);dx[:]+=m*u;dy[:]+=m*v
    def turn(cx,cy,angle,m):
        dx[:]-=m*angle*(y-cy);dy[:]+=m*angle*(x-cx)
    pet,pose=key.split('-')
    pig=pet=='pig'
    if pose=='workout':
        # Flat movement across each weight keeps its plates rigid. Fade into the elbows.
        lift=sin(a)
        for side in (-1,1):
            reach=np.clip((side*(x-288)-66)/64,0,1)
            grip=np.clip((y-104)/60,0,1)*np.clip((430-y)/82,0,1)
            dy[:]-=side*lift*48*reach*grip
        turn(288,315,.055*lift,soft(288,180,143,147))
        move(288,235,124,135,0,7*cos(2*a))
        move(467,123,42,42,5*sin(2*a),-10*cos(2*a))
    elif pose=='chores':
        sweep=sin(2*a)
        # Pivot the mop about the grip. Keep the bucket on the floor.
        move(304,221,167,167,10*sweep,7*sweep**2)
        turn(302,300,.05*sweep,soft(295,197,163,157))
        move(189,317,62,58,14*sweep,6*cos(2*a))
        move(139,434,125,86,29*sweep,-5*cos(2*a))
        move(485,255,43,65,6*sin(a),-15*sin(a))
    elif pose=='miss':
        squeeze=(.5-.5*cos(a))**2
        turn(280,285,.075*sin(a),soft(280,177,182,156))
        move(280,202,179,123,4*sin(a),13*squeeze)
        # Pull the plush inwards, then let it spring back.
        move(288,367,97,67,0,-13*squeeze-4*sin(4*a))
        for i in (-1,1):
            move(288+i*81,355,51,52,-i*12*squeeze,-10*squeeze)
        move(455,113,62,76,6*sin(2*a),-17*sin(a))
        move(101,297,72,51,6*sin(a),-8*cos(2*a))
    elif pose=='shopping':
        step=sin(2*a)
        dy[:]-=13*step**2
        turn(288,288,.045*step,soft(287,166,205,164))
        for i in (-1,1):
            move(288+i*52,435,41,34,11*i*step,10*i*step)
            move(288+i*162,386,84,106,11*sin(2*a-.6),15*i*step)
            move(288+i*127,297,55,45,4*step,7*i*step)
    elif pose=='drowsy':
        nod=(.5-.5*cos(a))**3
        turn(261,354,-.096*nod,soft(268,206,196,150))
        move(267,224,185,147,-8*nod,22*nod)
        move(288,407,165,69,0,6*sin(a-.4))
        move(450,116,63,79,8*sin(a),-18*sin(a))
    elif pose=='subway':
        # The overhead rail stays still while the passengers rock together.
        sway=sin(a)+.28*sin(3*a)
        move(287,270,302,148,17*sway,4*sin(4*a))
        turn(278,382,.045*sway,soft(272,248,172,134))
        for i in (-1,1):
            move(288+i*185,339,99,93,10*sin(a+i*.5),4*cos(3*a+i))
        move(461,187,50,64,-9*sway,2*cos(2*a))
        move(152,238,24,36,0,8*sin(2*a))
    elif pose=='cold':
        shiver=sin(9*a)*(.5+.5*cos(2*a))**2
        move(288,218,189,168,10*shiver,5*cos(2*a))
        move(288,392,103,57,5*shiver,-8*max(0,sin(a)))
        for i in (-1,1):
            move(288+i*178,349,47,67,7*shiver,3*sin(6*a))
            move(288+i*185,160,60,110,6*cos(2*a+i),12*sin(a+i))
    elif pose=='outing':
        step=sin(2*a)
        # Offset the two skips and swing the camera with a slight delay.
        move(227,270,198,300,3*step,-14*step**2)
        move(434,331,101,180,3*cos(2*a),-18*cos(2*a)**2)
        turn(224,303,.045*step,soft(225,198,208,162))
        move(113,316,42,58,7*sin(4*a),-9*step**2)
        move(225,378,64,46,8*sin(2*a-.5),3*step)
        move(185,430,50,40,12*step,-8*step)
        move(298,423,49,45,-12*step,9*step)
    elif pose=='hotpot':
        bite=(1-cos(a))*.5
        move(286,173,210,130,-9*bite,13*bite)
        # Lift both the chopsticks and slice together, leaving the pot still.
        move(176,287,135,51,19*bite,-23*bite)
        move(232,307,53,36,9*bite,-10*bite)
        move(410,307,50,36,0,4*sin(3*a))
        move(479,292,34,65,5*sin(2*a),10*cos(2*a))
    elif pose=='lesson':
        wave=max(0,sin(a))
        turn(281,289,.052*sin(a),soft(271,176,165,144))
        move(275,200,151,117,0,6*sin(2*a))
        move(121,263,68,81,10*wave*sin(5*a),-24*wave)
        write=max(0,-sin(a))
        move(397,332,54,54,12*write*sin(6*a),-5*write*cos(6*a))
        move(414,263,31,56,7*write*sin(6*a),0)
    elif key=='pig-idle':
        # A puzzled sway, then one small wave. Keep the shorts and feet planted.
        turn(289,323,.075*sin(a),soft(287,175,231,188))
        move(289,205,185,168,0,-6*cos(2*a))
        wave=max(0,sin(a))**2
        move(144,367,44,53,-16*wave,-wave*(22+6*cos(6*a)))
        move(290,217,43,28,0,-5*max(0,cos(5*a))**6)
    elif key=='tusong-idle':
        turn(322,316,.09*sin(a),soft(314,188,240,209))
        move(114,348,63,84,12*cos(5*a),-22*sin(5*a))
        move(354,282,36,32,0,6*sin(3*a))
    elif key=='cat-work':
        # Alternating keystrokes, a short reading pause; keep the screen still.
        beat=sin(8*a)*min(1,max(0,(.77-t)*12)); nod=3*sin(a)+2*sin(4*a)
        move(277,203,186,128,3*sin(a),nod);move(248,402,43,31,2*beat,14*beat-3)
        move(308,397,28,29,0,-13*beat-2);move(100,347,49,70,-8*sin(2*a),-9*cos(2*a))
    elif pose=='work':
        beat=sin(8*a)*min(1,max(0,(.78-t)*10))
        move(289,208,190,131,5*sin(a),4*cos(a)+2*sin(4*a))
        move(239 if pig else 272,408,48,37,1,14*beat-3)
        move(302 if pig else 335,397,31,34,0,-11*beat-2)
        if not pig:move(132,376,46,66,-7*sin(3*a),8*cos(3*a))
    elif key=='cat-game':
        jump=max(0,sin(2*a))**4
        turn(290,342,.043*sin(2*a),soft(294,183,242,222))
        move(271,181,238,163,0,-12*jump);move(306,368,119,56,6*sin(4*a),-11*jump)
        move(226,365,33,38,8*sin(6*a),5*cos(6*a));move(388,367,29,38,-7*cos(7*a),6*sin(7*a))
        move(121,365,43,83,0,-9*jump)
    elif pose=='game':
        jump=max(0,sin(2*a))**4
        turn(289,329,.055*sin(2*a),soft(297,182,246,197))
        move(289,181,220,163,0,-13*jump)
        cx,cy=(289,361) if pig else (346,367)
        move(cx,cy,130,55,7*sin(4*a),-13*jump)
        move(cx-87,cy,39,38,6*sin(6*a),-7*cos(6*a))
        move(cx+87,cy,38,39,-5*cos(7*a),6*sin(7*a))
    elif key=='cat-idle':
        move(264,245,213,176,1.8*sin(a),-9*cos(a));move(180,170,51,51,4*max(0,sin(4*a))**8,0)
        move(402,417,72,48,10*sin(2*a),-16*max(0,cos(2*a))**2);move(467,351,46,72,7*sin(2*a),-5*cos(2*a))
    elif key=='samoyed-calligraphy':
        # A long stroke with a small pause at the end and a quick lift on the return.
        u=sin(a-.65);lift=max(0,-cos(a-.65))**3
        move(286,195,197,156,6*u,5*cos(a));move(197,368,58,64,13*u,-8*lift)
        move(207,322,31,65,-7*u,-3*lift);move(233,449,42,49,20*u,-14*lift)
        move(455,365,51,64,3*sin(2*a),-7*cos(2*a))
    elif pose=='calligraphy':
        stroke=sin(a-.65);lift=max(0,-cos(a-.65))**3
        move(298,191,186,146,6*stroke,6*cos(a))
        move(164 if pig else 192,385,62,71,14*stroke,-10*lift)
        move(177,334,29,57,-7*stroke,-6*lift)
        move(213 if pig else 240,472,46,43,19*stroke,-13*lift)
    elif pose=='school' and pet!='samoyed':
        step=sin(4*a);hop=step**2
        dy[:]-=17*hop
        turn(320,280,.044*step,soft(322,184,212,162))
        move(174,343,82,74,-8*step,10*sin(8*a-.9))
        move(410,348,55,46,11*step,-12*step)
        move(237 if pig else 174,436,57,42,-16*step,10*step)
        move(372 if pig else 321,431,61,48,17*step,-12*step)
    elif key=='samoyed-school':
        phase=4*a;step=sin(phase);hop=.5-.5*cos(2*phase)
        dy[:]-=15*hop;dx[:]+=3*cos(phase)
        turn(325,286,.036*step,soft(333,139,212,170))
        move(160,304,83,77,-6*step,10*sin(2*phase-.9));move(139,234,67,91,-8*step,-11*step)
        move(433,352,62,51,15*step,-14*step);move(320,435,62,47,-16*step,10*step)
        move(178,414,75,43,17*step,-9*step)
    elif key=='samoyed-idle':
        tilt=.086*sin(a);turn(275,288,tilt,soft(273,161,220,195));move(297,206,175,159,0,-5*cos(a))
        move(311,251,41,30,0,4*sin(3*a));move(124,365,62,68,11*sin(5*a),-16*cos(5*a))
    elif key.endswith('-sleep'):
        # Breathe under the blanket, then give one tiny ear twitch.
        move(227,210,192,124,2*sin(a),-11*sin(a))
        move(377,333,127,64,0,-8*sin(a-.55))
        move(138,149,50,61,9*max(0,cos(a))**24,0)
    elif pose=='eat' and pet in ('tusong','pig'):
        bite=(1-cos(a))*.5
        move(292,156,199,135,-10*bite,14*bite)
        sx,sy=(239,262) if pig else (277,290)
        move(sx,sy,55,44,29*bite,-22*bite)
        move(sx-66,sy+42,50,45,16*bite,-19*bite)
        move(sx+51,sy-34,37,25,0,6*max(0,sin(4*a))**2*(1-bite))
    elif key.endswith('-eat'):
        # Spoon to mouth; the bowl and hind paws stay planted.
        bite=(1-cos(a))*.5
        move(278,149,190,130,-7*bite,13*bite)
        move(249,263,50,34,24*bite,-16*bite)
        move(168,305,55,46,14*bite,-19*bite)
        move(290,245,33,24,0,7*max(0,sin(4*a))**2*(1-bite))
    elif key.endswith('-cook'):
        turn(272,272,.045*sin(a),soft(265,159,220,158))
        cx,cy=(187,320) if pig else (218,338) if pet=='tusong' else (163,300)
        move(cx,cy,56,53,21*sin(2*a),-12*cos(2*a))
        move(206,368,40,30,25*sin(2*a+.5),-6*cos(2*a))
        move(285,372,36,19,4*cos(2*a),5*sin(2*a))
    elif key.endswith('-bath'):
        # Bob the duck and the foam separately from the ceramic rim.
        move(265,173,155,134,3*sin(a),9*sin(a))
        move(397,292,42,37,5*sin(2*a),9*cos(2*a))
        move(92,204,43,63,6*sin(a),-22*sin(a))
        move(441,132,47,70,9*cos(a),26*sin(a))
    elif key.endswith('-toilet'):
        read=sin(a)*.045
        turn(217,215,read,soft(219,127,157,127))
        move(218,145,133,116,6*sin(a),8*cos(2*a))
        turn(209,285,-read,soft(211,292,147,51))
        move(209,298,166,55,0,-14*max(0,sin(a))**4)
    return dx,dy

def accents(frame,key,t):
    if not key.endswith(('-cook','-sleep')):return
    layer=Image.new('RGBA',frame.size)
    pen=ImageDraw.Draw(layer)
    for offset in (0,.5):
        phase=(t+offset)%1
        alpha=round(245*math.sin(math.pi*phase)**.65)
        if key.endswith('-sleep'):
            # A pair of hand-drawn, drifting sleep marks above the pillow.
            x=197+39*phase; y=82-58*phase; size=8+8*phase
            pen.line([(x,y),(x+size,y-2),(x+2,y+size),(x+size+2,y+size-2)],
                     (113,76,59,alpha),width=3,joint='curve')
        else:
            x=145+23*offset; y=182-34*phase
            pen.line([(x+2.2*math.sin(i*.32+phase*6.28),y-i) for i in range(19)],
                     (255,253,236,alpha),width=4,joint='curve')
    frame.alpha_composite(layer)

def render(key):
    count,eyes=POSES[key];im=Image.open(SOURCE/(key+'.png')).convert('RGBA')
    assert im.size==(576,576); closed=closed_eyes(im,eyes,key) if eyes and not key.endswith('-drowsy') else im
    n=288;yy,xx=np.indices((n,n),dtype=np.float32);x=xx*2+0.5;y=yy*2+0.5
    def sample_src(pic):return np.array(pic.resize((n,n),Image.Resampling.LANCZOS).convert('RGBa'),dtype=np.float32)
    open_pixels=sample_src(im);shut_pixels=sample_src(closed);frames=[]
    for i in range(count):
        t=i/count;dx,dy=remap(key,x,y,t);px=np.clip(xx-dx/2,0,n-1.01);py=np.clip(yy-dy/2,0,n-1.01)
        ix=px.astype(np.int32);iy=py.astype(np.int32);u=(px-ix).astype('f')[...,None];v=(py-iy).astype('f')[...,None]
        pixels=shut_pixels if i in (count-9,count-8) else open_pixels
        a=(1-v)*((1-u)*pixels[iy,ix]+u*pixels[iy,ix+1])+v*((1-u)*pixels[iy+1,ix]+u*pixels[iy+1,ix+1])
        frame=Image.frombytes('RGBa',(n,n),a.round().clip(0,255).astype('uint8').tobytes()).convert('RGBA')
        accents(frame,key,t)
        assert min(*frame.getbbox()[:2],*(n-z for z in frame.getbbox()[2:]))>0
        frames.append(frame)
    path=OUT/(key+'.webp');frames[0].save(path,format='WEBP',save_all=True,append_images=frames[1:],duration=83,loop=0,quality=82,method=4)
    if os.getenv('CAPP_PROOF'):
        proof=Path(os.environ['CAPP_PROOF']);strip=Image.new('RGB',(n*3,n),'#f5ebdc')
        for j,i in enumerate((0,5,count-8)):strip.paste(frames[i],(n*j,0),frames[i])
        strip.thumbnail((534,178));strip.save(proof/(key+'.jpg'),quality=94)
        small=[frame.resize((132,132),Image.Resampling.LANCZOS) for frame in frames[::2]]
        small[0].save(proof/(key+'.webp'),format='WEBP',save_all=True,append_images=small[1:],duration=166,loop=0,quality=58,method=4)
    print(key,path.stat().st_size,flush=True)
if __name__=='__main__':
    OUT.mkdir(exist_ok=True)
    with Pool(3) as pool:pool.map(render,sys.argv[1:] or list(POSES))
