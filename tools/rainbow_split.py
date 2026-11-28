#!/usr/bin/env python3
"""
Split the painted rainbow background into (a) the same meadow with a clear sky and (b) the rainbow
alone, so page 8 can let the rainbow appear gradually (no new ChatGPT image needed).

Run after tools/process_art.py round3 (which writes background-rainbow.webp and a first rainbow mask):
    python3 tools/rainbow_split.py
Method: fit a circle to the rainbow's outer edge, take the arc band (excluding clouds and bushes),
repaint it with a smooth 2-D sky colour model plus fine grain, and keep the original arc pixels as a
transparent layer that sits exactly on top.
"""
import numpy as np, cv2
from PIL import Image
from scipy import ndimage

P = "assets/images/three-little-pigs/raster/shared/"
bg=np.asarray(Image.open(P+'background-rainbow.webp').convert('RGB')).astype(np.int16)
H,W,_=bg.shape
al=np.asarray(Image.open(P+'rainbow.webp').getchannel('A'))
m=np.zeros((H,W),np.uint8); x0,y0=193,70; m[y0:y0+al.shape[0],x0:x0+al.shape[1]]=al>128
xs=[];yo=[];yi=[]
for x in range(W):
    ys=np.where(m[:,x])[0]
    if len(ys)>5: xs.append(x); yo.append(ys.min()); yi.append(ys.max())
xs=np.array(xs,float); 
def fit(x,y):
    A=np.c_[2*x,2*y,np.ones_like(x)]; b=x**2+y**2; c=np.linalg.lstsq(A,b,rcond=None)[0]; return c[0],c[1],np.sqrt(c[2]+c[0]**2+c[1]**2)
sel=(xs>xs.min()+60)&(xs<xs.max()-60)
cx,cy,ro=fit(xs[sel],np.array(yo,float)[sel])
print('outer',cx,cy,ro)

P='assets/images/three-little-pigs/raster/shared/'
src=np.asarray(Image.open(P+'background-rainbow.webp').convert('RGB')).astype(np.float32)
H,W,_=src.shape
yy,xx=np.mgrid[0:H,0:W]; d=np.hypot(xx-cx,yy-cy)
r,g,b=src[...,0],src[...,1],src[...,2]; mn=src.min(axis=2)
sat=src.max(axis=2)-mn
cloud=((mn>200)&(sat<42))|(mn>226)
fol=(g>b+40)&(b<160)&(g>r+25)
flab,fn=ndimage.label(fol)
outside_lab=np.unique(flab[fol & ~((np.hypot(xx-cx,yy-cy)>ro-240)&(np.hypot(xx-cx,yy-cy)<ro+22)&(yy<450))])
foliage=np.isin(flab,outside_lab[outside_lab>0])
ann=(d>ro-240)&(d<ro+22)&(yy<450)
mask=ann&~cloud&~foliage
mask=ndimage.binary_closing(mask,iterations=2)
# sky model: per row median of sky pixels outside the annulus
sky=(b>r+40)&(mn<212)&~ann&~cloud&(yy<445)
fill=src.copy()
ys_,xs_=np.where(sky); sel=np.random.default_rng(0).choice(len(ys_),min(40000,len(ys_)),replace=False); ys_,xs_=ys_[sel],xs_[sel]
def basis(x,y):
    x=x/W; y=y/H; return np.stack([np.ones_like(x),x,y,x*x,y*y,x*y,y**3],-1)
A=basis(xs_.astype(float),ys_.astype(float)); model=np.zeros_like(src)
Bf=basis(xx.astype(float),yy.astype(float))
for ch in range(3):
    coef=np.linalg.lstsq(A,src[ys_,xs_,ch],rcond=None)[0]; model[...,ch]=Bf@coef
# grain from the original sky (high-pass), shifted copy
hp=src-cv2.GaussianBlur(src,(0,0),6)
rng=np.random.default_rng(1); grain=cv2.GaussianBlur(rng.normal(0,3.2,(H,W,1)).astype(np.float32),(0,0),0.7)
fill=np.clip(model+grain[...,None],0,255)
# soft blend at mask edge
soft=np.clip(cv2.GaussianBlur((ndimage.binary_dilation(mask,iterations=4)&~foliage).astype(np.float32),(0,0),2.5)*1.6,0,1)[...,None]
out=src*(1-soft)+fill*soft
Image.fromarray(out.astype(np.uint8)).save(P+'background-rainbow-clear.webp', quality=86, method=6)
# rainbow layer: original pixels with alpha = soft mask (only where it differs from the filled sky)
diff=np.abs(src-out).sum(axis=2)
alpha=np.clip(diff/40,0,1)*cv2.GaussianBlur(ann.astype(np.float32),(0,0),4)
rgba=np.dstack([src,alpha*255]).astype(np.uint8)
im=Image.fromarray(rgba,'RGBA'); box=im.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox(); print('box',box)
im.crop(box).save(P+'rainbow.webp', quality=88, method=6)
print('rainbow layer box in the 4:3 background (px):', box, 'of', (W, H))
