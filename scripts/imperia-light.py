"""Measure directional radiance from full spherical Mapillary panoramas."""
import json,gzip,sys,struct
from pathlib import Path
import cv2 as cv
import numpy as np
cv.setNumThreads(1)
root=Path(sys.argv[1])/'mapillary'
sources=json.loads((root/'index.json').read_text())
selected={}
for uid,m in sources.items():
    if m.get('camera') not in ('spherical','equirectangular') or m.get('heading') is None:continue
    x,z=m['x'],m['z']
    cell=round(x/50),round(z/50)
    cost=(cell[0]*50-x)**2+(cell[1]*50-z)**2
    if cell not in selected or cost<selected[cell][0]:selected[cell]=cost,uid
# 48 azimuths and 12 elevation bins across the middle 90 degrees.
# Use trimmed linear RGB to suppress individual specular highlights.
rows=[]
ids=[]
rgb=(np.arange(256,dtype=np.float32)/255)**2.2
for _,uid in sorted(selected.values()):
    im=cv.imread(str(root/(uid+'.jpg')))
    if im is None:continue
    h,w=im.shape[:2]
    if abs(w-2*h)>3:continue
    m=sources[uid]
    cols=((np.arange(48*12)+.5)/(48*12)+.5-m['heading']/360)%1
    lines=(np.arange(12*12)+.5)/(12*24)+.25
    sample=rgb[im[np.int32(lines*h)[:,None],np.int32(cols*w)[None,:],::-1]]
    bins=sample.reshape(12,12,48,12,3).transpose(0,2,1,3,4).reshape(12,48,144,3)
    avg=np.partition(bins,(7,137),axis=2)[:,:,7:137].mean(2)
    rows.append(struct.pack('<ff',m['x'],m['z'])+np.uint8(255*np.sqrt(avg)).tobytes())
    ids.append(uid)
if not rows:raise SystemExit('No georeferenced full panoramas')
Path('public/materials/imperia-light.bin').write_bytes(gzip.compress(b''.join(rows),mtime=0))
Path('output/imperia-survey/streets/light-sources.json').write_text(json.dumps(ids))
print('Directional light samples',len(rows))
