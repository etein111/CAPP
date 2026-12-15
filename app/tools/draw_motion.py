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
    'cat-work': (36, [(280,295),(363,290)]), 'cat-game': (36, [(258,259),(344,255)]),
    'cat-idle': (48, [(221,304),(316,306)]), 'samoyed-calligraphy': (42, [(245,250),(328,259)]),
    'samoyed-school': (36, [(330,148),(388,126)]), 'samoyed-idle': (48, [(246,192),(322,163)]),
    'cat-sleep': (54, None), 'samoyed-sleep': (60, None),
    'cat-eat': (36, [(233,204),(341,206)]), 'samoyed-eat': (40, [(230,199),(326,198)]),
    'cat-cook': (42, [(225,220),(315,228)]), 'samoyed-cook': (46, [(213,209),(302,217)]),
    'cat-bath': (48, [(228,208),(324,205)]), 'samoyed-bath': (52, [(228,206),(313,206)]),
    'cat-toilet': (46, [(172,178),(264,180)]), 'samoyed-toilet': (52, [(178,176),(261,179)])
}

def closed_eyes(src, eyes):
    # Restore the fur under each eye, then draw a curved lid in the local tilt of the face.
    x0,y0=eyes[0];x1,y1=eyes[1]; slope=(y1-y0)/(x1-x0)
    mask=Image.new('L',src.size);md=ImageDraw.Draw(mask);clean=src.copy()
    for x,y in eyes:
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
    if key=='cat-work':
        # Alternating keystrokes, a short reading pause; keep the screen still.
        beat=sin(8*a)*min(1,max(0,(.77-t)*12)); nod=3*sin(a)+2*sin(4*a)
        move(277,203,186,128,3*sin(a),nod);move(248,402,43,31,2*beat,14*beat-3)
        move(308,397,28,29,0,-13*beat-2);move(100,347,49,70,-8*sin(2*a),-9*cos(2*a))
    elif key=='cat-game':
        jump=max(0,sin(2*a))**4
        turn(290,342,.043*sin(2*a),soft(294,183,242,222))
        move(271,181,238,163,0,-12*jump);move(306,368,119,56,6*sin(4*a),-11*jump)
        move(226,365,33,38,8*sin(6*a),5*cos(6*a));move(388,367,29,38,-7*cos(7*a),6*sin(7*a))
        move(121,365,43,83,0,-9*jump)
    elif key=='cat-idle':
        move(264,245,213,176,1.8*sin(a),-9*cos(a));move(180,170,51,51,4*max(0,sin(4*a))**8,0)
        move(402,417,72,48,10*sin(2*a),-16*max(0,cos(2*a))**2);move(467,351,46,72,7*sin(2*a),-5*cos(2*a))
    elif key=='samoyed-calligraphy':
        # A long stroke with a small pause at the end and a quick lift on the return.
        u=sin(a-.65);lift=max(0,-cos(a-.65))**3
        move(286,195,197,156,6*u,5*cos(a));move(197,368,58,64,13*u,-8*lift)
        move(207,322,31,65,-7*u,-3*lift);move(233,449,42,49,20*u,-14*lift)
        move(455,365,51,64,3*sin(2*a),-7*cos(2*a))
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
    elif key.endswith('-eat'):
        # Spoon to mouth; the bowl and hind paws stay planted.
        bite=(1-cos(a))*.5
        move(278,149,190,130,-7*bite,13*bite)
        move(249,263,50,34,24*bite,-16*bite)
        move(168,305,55,46,14*bite,-19*bite)
        move(290,245,33,24,0,7*max(0,sin(4*a))**2*(1-bite))
    elif key.endswith('-cook'):
        turn(272,272,.045*sin(a),soft(265,159,220,158))
        move(163,300,56,53,21*sin(2*a),-12*cos(2*a))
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
    assert im.size==(576,576); closed=closed_eyes(im,eyes) if eyes else im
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
