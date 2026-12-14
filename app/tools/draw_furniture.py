"""Rebuild the transparent 2.5D activity desk layers with Pillow and NumPy.
Coordinates include a 72 px horizontal and 8 px vertical margin around each pose.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter
from random import Random
import math,numpy as np
rng=Random(82); S=2; W,H=720,670; wood='#eab481';edge='#88583f';ink='#654639'; light='#ffe1aa';leaf='#83ad83'
def fresh():
 global im,d
 im=Image.new('RGBA',(W*S,H*S));d=ImageDraw.Draw(im)
def line(pts,c=ink,w=5):
 q=[]
 for (a,b),(x,y) in zip(pts,pts[1:]):
  n=max(1,int(math.hypot(x-a,y-b)/4))
  for j in range(n):q.append((round((a+(x-a)*j/n+rng.uniform(-.74,.74))*S),round((b+(y-b)*j/n+rng.uniform(-.74,.74))*S)))
 q.append(tuple(round(k*S) for k in pts[-1]));d.line(q,fill=c,width=round(w*S),joint='curve')
def poly(p,f,c=ink,w=5):
 d.polygon([(x*S,y*S) for x,y in p],f);line([*p,p[0]],c,w)
def ell(x,y,w,h,color,stroke=ink,t=4):
 d.ellipse(((x-w)*S,(y-h)*S,(x+w)*S,(y+h)*S),color,stroke,width=int(t*S))
def box(coords,r,f,c=ink,w=4):d.rounded_rectangle(tuple(n*S for n in coords),r*S,f,c,int(w*S))
def finish(stem):
 a=np.array(im,dtype='f');n=np.random.default_rng(6).normal(0,8,(*a.shape[:2],1));a[:,:,:3]+=n;a[:,:,:3]=a[:,:,:3].clip(0,255);out=Image.fromarray(a.astype('uint8')).resize((504,469),Image.Resampling.LANCZOS);out.save(Path(__file__).resolve().parents[1]/(stem+'.webp'),lossless=False,quality=91,method=5)
def table(x1,y1,x2,y2,skew=0,rose=False):
 global d,im
 c='#b47051' if rose else '#ce925f';p=[(x1+50,y1),(x2-51,y1+skew),(x2,y2+skew),(x1,y2)]
 shadow=Image.new('RGBA',im.size);ImageDraw.Draw(shadow).ellipse(((x1-11)*S,(y2-44)*S,(x2+12)*S,(y2+88)*S),fill=(97,51,28,64));im.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(17*S)));d=ImageDraw.Draw(im)
 for x,y in [(x1+16,y2),(x2-47,y2+skew)]:
  poly([(x,y+8),(x+33,y+4),(x+29,y+70),(x+6,y+70)],c,edge,6);line([(x+9,y+31),(x+10,y+60)],light,3)
 poly([(x1,y2),(x2,y2+skew),(x2-1,y2+23+skew),(x1+2,y2+23)],c,edge,6)
 poly(p,'#eab78a' if rose else '#f6cd92',edge,6)
 line([(x1+12,y2-6),(x2-12,y2+skew-6)],'#ffe5b8',5)
 for i in range(13):
  x=rng.randint(x1+51,x2-100);y=rng.randint(y1+8,y2-16);line([(x,y),(x+21,y+rng.randint(-3,3)),(x+42,y+1)],'#e0a573',2)

def cup(x,y):
 ell(x+21,y-9,14,15,'#f2e0b7',edge,4);ell(x+23,y-9,7,8,'#e8b887',edge,3)
 poly([(x-20,y-30),(x+21,y-30),(x+16,y+5),(x-17,y+4)],'#e8a694',edge,4);ell(x,y-30,21,8,'#fff1d5',ink,3);ell(x,y-29,15,4,'#ac6c4d',edge,2);ell(x-7,y-15,3,6,'#ffead6',None)

def keyboard(x,y,w):
 poly([(x+14,y-26),(x+w-14,y-26),(x+w+6,y+23),(x+w+2,y+30),(x-6,y+30),(x-9,y+23)],'#929ab0',ink,5)
 poly([(x+13,y-27),(x+w-12,y-27),(x+w+4,y+22),(x-7,y+22)],'#e5e6d6',ink,4)
 for r in range(3):
  for j in range(8):
   left=x+14+(w-23)/8*j-r*3;top=y-20+r*13;fill='#e9948a' if (j,r) in [(0,0),(7,2)] else '#a5c9c5' if j<3 else '#fff8e7';box((left,top,left+13,top+8),2,fill,'#76615a',1.6)

def desktop():
 # A screen angled inward toward the cat, back to the viewer. All props sit on the desk.
 line([(448,517),(481,536),(553,527),(578,505)],'#786058',4)
 poly([(455,509),(512,508),(540,536),(434,539)],'#7b8197',ink,5);poly([(476,472),(501,470),(505,526),(472,527)],'#977c6d',ink,5)
 poly([(427,387),(604,355),(616,361),(594,490),(419,511),(408,502)],'#6c7988',ink,6)
 poly([(433,398),(616,361),(594,489),(419,510)],'#96b5c7',ink,6);line([(440,405),(605,373),(603,394)],'#dcebf1',4)
 ell(518,442,16,12,'#eaf2ea',None);ell(496,428,5,7,'#eaf2ea',None);ell(511,421,5,7,'#eaf2ea',None);ell(526,419,5,7,'#eaf2ea',None);ell(540,426,5,7,'#eaf2ea',None)
 ell(578,476,5,4,'#aef2c5',ink,2)

def brushes(x,y):
 for i in (-1,0,1):
  xx=x+i*14;top=y-82+i*8;line([(x+i*8,y-11),(xx,top)],ink,9);line([(x+i*8,y-11),(xx,top)],wood,4);poly([(xx-5,top+3),(xx,top-12),(xx+6,top+3)],'#554036',ink,2)
 poly([(x-20,y-40),(x+22,y-40),(x+17,y+6),(x-16,y+6)],'#abcbbb',ink,4);line([(x-18,y-31),(x+19,y-31)],'#f9edc9',4);line([(x-10,y-19),(x-9,y-5)],'#eff5e2',3)
fresh();table(123,394,603,517,1);cup(174,467);finish('work-desk')
fresh();table(110,410,647,551,2);finish('game-desk')
fresh();poly([(171,454),(430,453),(456,534),(145,533)],'#829c9a','#617267',4);keyboard(205,488,163);ell(400,493,16,24,'#f6eee2',ink,4);line([(388,487),(412,487)],edge,3);line([(400,473),(400,486)],edge,3);desktop();finish('game-computer')
fresh();table(119,414,615,564,-1,True);poly([(202,429),(539,429),(571,550),(158,550)],'#92b4a2','#6e7354',4);brushes(553,455);box((159,490,191,515),4,'#c26a53',ink,4);box((166,471,183,495),6,'#e59470',ink,3);finish('ink-desk')
