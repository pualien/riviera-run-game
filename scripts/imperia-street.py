"""Estimate sparse relative depth from adjacent, licensed Panoramax frames.
Local frame per pair: right, down, forward from the first camera. GPS scale is
approximate. Keep pairs separate because GPS drift is large at this scale.
"""
from pathlib import Path
import cv2 as cv
import numpy as np
import json,sys
folder=Path(sys.argv[1])
cv.setNumThreads(3)
cv.setRNGSeed(123)
def features(f):
    assert f['license']=='CC-BY-SA-4.0'
    frame=cv.imread(str(folder/(f['id']+'.jpg')))
    h,w=frame.shape[:2]
    focal=.5*w/np.tan(np.deg2rad(f['fov']/2))
    keys,desc=cv.SIFT_create(nfeatures=6500).detectAndCompute(cv.cvtColor(frame,cv.COLOR_BGR2GRAY),None)
    uv=np.array([k.pt for k in keys])
    rgb=frame[uv[:,1].astype(int),uv[:,0].astype(int),::-1]
    return (uv-[w/2,h/2])/focal,desc,rgb,focal
def reconstruct(pair):
    a,b=pair
    baseline=np.hypot((b['lon']-a['lon'])*80340,(b['lat']-a['lat'])*111110)
    if not 1<baseline<14:return
    x,d,rgb,f=features(a)
    y,e,_,g=features(b)
    matcher=cv.BFMatcher()
    def good(u,v):return {(m.queryIdx,m.trainIdx) for m,n in matcher.knnMatch(u,v,k=2) if m.distance<.76*n.distance}
    pairs=sorted(good(d,e)&{(j,i) for i,j in good(e,d)})
    if len(pairs)<30:return
    i,j=np.array(pairs).T
    u,v=x[i],y[j]
    E,ok=cv.findEssentialMat(u,v,np.eye(3),method=cv.RANSAC,prob=.999,threshold=1.5/f)
    count,R,t,ok=cv.recoverPose(E,u,v,np.eye(3),mask=ok)
    if count<25 or (-R.T@t)[2,0]<.5:return
    H=cv.triangulatePoints(np.eye(3,4),np.c_[R,t],u.T,v.T).T
    X=H[:,:3]/H[:,3:]
    Y=X@R.T+t.T
    err=np.maximum(np.linalg.norm(X[:,:2]/X[:,2:]-u,axis=1)*f,np.linalg.norm(Y[:,:2]/Y[:,2:]-v,axis=1)*g)
    angle=np.linalg.norm(np.c_[u,np.ones(len(u))]-np.c_[v,np.ones(len(v))]@R,axis=1)
    keep=(ok.ravel()>0)&(err<1.6)&(angle>.024)&(X[:,2]*baseline<85)&(X[:,2]*baseline>1)
    if keep.sum()<24:return
    return dict(images=[a['id'],b['id']],baseline=round(float(baseline),3),matches=len(pairs),
                medianReprojectionPx=round(float(np.median(err[keep])),3),rotation=R.tolist(),
                translation=(t*baseline).ravel().tolist(),points=np.c_[X[keep]*baseline,rgb[i[keep]]].round(3).tolist())
data=[]
for i,pair in enumerate(json.loads((folder/'sources.json').read_text())):
    result=reconstruct(pair)
    if result:
        print(i,len(result['points']),result['medianReprojectionPx'],flush=True)
        data.append(result)
assert data
# Clockwise-facing facade on Lungomare Colombo. Select corresponding
# features inside the building's horizontal extent in the first image.
front=next(d for d in data if d['images'][0].startswith('ee2ba5bd'))
X,Y,Z=np.array(front['points'])[:,:3].T
u=400+X/Z*400/np.tan(np.deg2rad(38))
samples=Y[(u>138)&(u<240)&(Z>12)&(Z<40)]
# Robust top and ground, rounded to the nearest half metre.
height=round(2*np.ptp(np.percentile(samples,[1,99])))/2
print('Colombo',len(samples),height)
assert 10<height<17
Path('public/materials/colombo.json').write_text(json.dumps(dict(height=height,images=front['images'],samples=len(samples))))
(folder/'clouds.json').write_text(json.dumps(data,separators=(',',':')))
