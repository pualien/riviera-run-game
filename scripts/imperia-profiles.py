"""Offline material estimates and two-view structure from licensed street previews."""
import sys,json,gzip,math,collections
from pathlib import Path
import cv2 as cv
import numpy as np
from scipy.spatial import cKDTree
cv.setNumThreads(1)
root=Path(sys.argv[1])
out=Path('output/imperia-survey/streets')
out.mkdir(parents=True,exist_ok=True)
assets=Path('public/materials')
images={}
for directory in (root,root/'karta',root/'mapillary'):
    if not (directory/'index.json').exists():continue
    entries=json.loads((directory/'index.json').read_text())
    for uid,m in entries.items():
        path=directory/(uid+'.jpg')
        if path.is_file():images[uid]=(m,path)

def profile(im,sphere=False):
    # Estimate pavement from low-chroma lower-frame pixels, normalize for exposure.
    b,g,r=cv.split(im[::3,::3].astype(np.float32))
    y,x=np.indices(g.shape)/np.array(g.shape)[:,None,None]
    lum=.2126*r+.7152*g+.0722*b
    if sphere:
        # Keep the horizon, omit the car roof / nadir and avoid overweighting zenith.
        y=(y-.5)*1.8+.5
        x=(x-.5)*.57+.5
    white=max(95,np.percentile(lum,90))
    road=(y>.64)&(y<.88)&(abs(x-.5)<.31)&(lum>30)&(lum<208)&(abs(r-b)<21)&(abs(g-r)<13)
    stone=(y>.24)&(y<.65)&(abs(x-.5)>.16)&(lum>60)&(lum<235)&(r>=g)&(g>=b)
    plants=(g>r*1.03)&(g>b*1.18)&(g>36)&(y<.82)
    sky=(y>.015)&(y<.36)&(lum>.75*white)&(b>r*.98)&(b>=g*.98)
    asphalt=np.median(lum[road])/white if road.sum()>140 else .48
    warmth=np.median((r[stone]-b[stone])/lum[stone]) if stone.sum()>110 else .19
    return np.clip([asphalt, warmth*2, plants.mean()*3, sky.mean()/.36],0,1).round(4).tolist()

sift=cv.SIFT_create(nfeatures=650)
matcher=cv.BFMatcher()
def full_sphere(meta,im):
    return meta.get('camera')=='spherical' and abs(im.shape[1]-2*im.shape[0])<3

def features(im,meta):
    h,w=im.shape[:2]
    cal=meta.get('intrinsics')
    if full_sphere(meta,im):
        keys,desc=cv.SIFT_create(nfeatures=2200).detectAndCompute(cv.cvtColor(im,cv.COLOR_BGR2GRAY),None)
        raw=np.float64([k.pt for k in keys]).reshape(-1,2)
        yaw=(raw[:,0]/w-.5)*2*np.pi
        pitch=(raw[:,1]/h-.5)*np.pi
        # Unit rays instead of assuming a perspective lens for the panorama.
        rays=np.c_[np.sin(yaw)*np.cos(pitch),np.sin(pitch),np.cos(yaw)*np.cos(pitch)]
        return rays,desc,None,raw
    focal=cal[0]*max(w,h) if cal else .5*w/math.tan(math.radians(meta['fov']/2))
    K=np.array([[focal,0,w/2],[0,focal,h/2],[0,0,1.]])
    kp,desc=sift.detectAndCompute(cv.cvtColor(im,cv.COLOR_BGR2GRAY),None)
    raw=np.float64([k.pt for k in kp])
    points=raw
    if cal and len(raw):
        points=cv.undistortPoints(raw.reshape(-1,1,2),K,np.array([cal[1],cal[2],0.,0.]),P=K).reshape(-1,2)
    return points,desc,K,raw

def triangulate(first,last,baseline,im):
    a,d,K,_=first
    b,e,B,raw=last
    if (K is None)!=(B is None):return []
    if len(a)<20 or len(b)<20:return []
    matches=[m for m,n in matcher.knnMatch(d,e,k=2) if m.distance<.74*n.distance]
    if len(matches)<20:return []
    u=a[[m.queryIdx for m in matches]]
    idx=[m.trainIdx for m in matches]
    v=b[idx]
    pixel=raw[idx]
    if K is None:
        # Project onto the best-supported tangent plane. The recovered camera
        # baseline supplies its orientation for the footprint registration.
        options=[]
        for yaw in np.arange(8)*np.pi/4:
            s,c=np.sin(yaw),np.cos(yaw)
            M=np.array([[c,0,s],[0,1,0],[-s,0,c]])
            left,right=u@M,v@M
            mask=(left[:,2]>.58)&(right[:,2]>.58)
            options.append((mask.sum(),mask,left,right))
        n,mask,left,right=max(options,key=lambda o:o[0])
        if n<20:return []
        f=im.shape[1]/(2*np.pi)
        K=np.diag([f,f,1.])
        u=left[mask,:2]*f/left[mask,2:]
        v=right[mask,:2]*f/right[mask,2:]
        pixel=pixel[mask]
    else:v=(v-B[:2,2])*K[0,0]/B[0,0]+K[:2,2]
    try:E,mask=cv.findEssentialMat(u,v,K,cv.RANSAC,.999,1.15)
    except cv.error:return []  # Degenerate polynomial from repeated features
    if E is None or E.shape!=(3,3):return []
    n,R,t,mask=cv.recoverPose(E,u,v,K,mask=mask)
    if n<max(16,.49*len(u)):return []
    valid=mask.ravel()!=0
    u,v,pixel=u[valid],v[valid],pixel[valid]
    q=cv.triangulatePoints(K@np.eye(3,4),K@np.c_[R,t],u.T,v.T)
    xyz=q[:3]/q[3]
    other=R@xyz+t
    angle=np.linalg.norm(xyz/np.linalg.norm(xyz,axis=0)-R.T@(other/np.linalg.norm(other,axis=0)),axis=0)
    good=(angle>.036)&(xyz[2]*baseline<85)&(xyz[2]*baseline>1)&(other[2]>0)
    if good.sum()<14:return []
    x,y=np.int32(pixel[good]).T
    return (-R.T@t).ravel().tolist(),np.c_[(xyz[:,good].T*baseline).round(2),im[y,x,::-1]].tolist()

sequences=collections.defaultdict(list)
for uid,(m,path) in images.items():sequences[m['seq']].append(uid)
rows=[]
records={}
pairs={}
cache=root/'pose-cache.json'
if cache.exists():pairs=json.loads(cache.read_text())
used={}
poses={}
credits=['Street measurements and two-view point estimates adapted under CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/']
for seq,ids in sorted(sequences.items()):
    prev=None
    for uid in sorted(ids,key=lambda i:int(images[i][0]['rank'] or 0)):
        m,path=images[uid]
        im=cv.imread(str(path),cv.IMREAD_REDUCED_COLOR_2 if m.get('camera')=='perspective' else cv.IMREAD_COLOR)
        if im is None:continue
        pos=np.array([m['x'],m['z']])
        features4=profile(im,m.get("camera")=="spherical")
        rows.append([*pos,*features4])
        records[uid]=rows[-1]
        url=f'https://kartaview.org/details/{seq}/{m["rank"]}' if 'id' in m else f'https://api.panoramax.xyz/api/collections/{seq}/items/{uid}'
        if 'profile' in m:
            credits.append(f'Mapillary {m["source"]} by {m["author"]} {m["profile"]} CC BY-SA')
        else:credits.append(f'{m["author"]}  {url}')
        # A cropped spherical preview has no calibrated focal length.
        cal=m.get('intrinsics') or []
        if not (full_sphere(m,im) or 30<(m.get('fov') or 0)<125 or (m.get('camera')=='perspective' and len(cal)==3 and .28<cal[0]<2.5)):
            continue
        current=None
        if prev:
            pid,p,old=prev
            key=pid+' '+uid
            baseline=np.linalg.norm(pos-p)
            if 1.5<baseline<18:
                if key not in pairs:
                    if old is None:
                        previous,source=images[pid]
                        old=features(cv.imread(str(source),cv.IMREAD_REDUCED_COLOR_2 if previous.get('camera')=='perspective' else cv.IMREAD_COLOR),previous)
                    current=features(im,m)
                    pairs[key]=triangulate(old,current,baseline,im)
                if pairs[key]:poses[key],used[key]=pairs[key]
        prev=uid,pos,current
if not rows:raise RuntimeError('No decodable previews. Populate the cache first.')
cache.write_text(json.dumps(pairs,separators=(',',':')))
def save(name,data):
    (out/name).write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode(),mtime=0))
save('camera-pairs.json.gz',used)
save('baselines.json.gz',poses)
save('observations.json.gz',records)
(assets/'street-sources.txt').write_text('\n'.join(credits)+'\n')
# Interpolate only inside the survey radius. Fourth channel is support confidence.
samples=np.array(rows)
tree=cKDTree(samples[:,:2])
size=1024
grid=np.zeros((size,size,4),np.uint8)
for row in range(0,size,32):
    z,x=np.mgrid[row:row+32,0:size]
    d,idx=tree.query((np.c_[x.ravel(),z.ravel()]+.5-size/2)*10.5,k=8,distance_upper_bound=30)
    weights=np.maximum(0,1-d/30)**2
    vals=samples[np.minimum(idx,len(samples)-1),2:]
    avg=(vals*weights[:,:,None]).sum(1)/np.maximum(.00001,weights.sum(1,keepdims=True))
    strength=np.clip((30-d[:,0])/17,0,1)
    # Combine sky exposure and asphalt brightness as a gentle shading correction.
    colors=np.c_[avg[:,0]*.78+avg[:,3]*.22,avg[:,1],avg[:,2],strength]
    grid[row:row+32]=np.uint8(255*colors).reshape(32,size,4)
(assets/'imperia-streets.bin').write_bytes(gzip.compress(grid.tobytes(),mtime=0))
print('photos',len(records),'pairs',len(used),'points',sum(map(len,used.values())),'grid cells',np.count_nonzero(grid[:,:,3]),'quartiles',np.percentile(samples[:,2:],[25,50,75],axis=0))
