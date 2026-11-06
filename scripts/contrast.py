import sys
def lum(h):
    h=h.lstrip('#'); r,g,b=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    f=lambda c: c/12.92 if c<=0.03928 else ((c+0.055)/1.055)**2.4
    return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
def cr(a,b):
    la,lb=lum(a),lum(b); hi,lo=max(la,lb),min(la,lb); return (hi+0.05)/(lo+0.05)
pairs=[
 ('ink on platinum','#0F3A3C','#E6ECEC'),
 ('ink-2 on platinum','#38565A','#E6ECEC'),
 ('ink-2 on silicone','#38565A','#F2F5F4'),
 ('media-text on platinum','#A5154F','#E6ECEC'),
 ('media-text on silicone','#A5154F','#F2F5F4'),
 ('white on media','#FFFFFF','#C4235E'),
 ('paper on ink','#FAFBFA','#0F3A3C'),
 ('media-bright on ink','#FF86AE','#0F3A3C'),
 ('clear-text #BFD3D4 on ink','#BFD3D4','#0F3A3C'),
 ('silicone on ink (button)','#F2F5F4','#0F3A3C'),
 ('steel vs platinum (graphics)','#7F9095','#E6ECEC'),
 ('media vs platinum (graphics)','#C4235E','#E6ECEC'),
]
for n,a,b in pairs: print(f'{n:32s} {cr(a,b):5.2f}')
