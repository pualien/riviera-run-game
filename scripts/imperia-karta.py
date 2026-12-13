"""Find public KartaView images along corridors missing Panoramax coverage."""
import requests,numpy as np,sys,json,gzip,time,cv2 as cv
from pathlib import Path
from shapely import Point,Polygon,prepare
from scipy.spatial import cKDTree
root=Path(sys.argv[1])
directory=root/'karta'
directory.mkdir(exist_ok=True)
data=json.loads(gzip.decompress(Path('public/imperia.bin').read_bytes()))
area=Polygon(np.reshape(data['boundary'],(-1,2)))
prepare(area)
pano=cKDTree([[f['x'],f['z']] for uid,f in json.loads((root/'index.json').read_text()).items() if (root/(uid+'.jpg')).exists()])
session=requests.Session()
chosen={}
# Revisit the sparse sample to fill the spaces between cameras on a second pass.
dense='--fill' in sys.argv
if dense:
    samples=json.loads(gzip.decompress(Path('output/imperia-survey/streets/observations.json.gz').read_bytes()))
    pano=cKDTree([s[:2] for s in samples.values()])
for col in range(3):
    for row in range(2):
        west,south=7.945+.043*col,43.859+.044*row
        for page in range(1,31):
            path=directory/f'{col}-{row}-{page}.json'
            if not path.exists():
                time.sleep(1)
                r=session.get('https://api.kartaview.org/2.0/photo/',params=dict(nwLat=south+.044,nwLng=west,seLat=south,seLng=west+.043,itemsPerPage=150,page=page),timeout=45)
                r.raise_for_status()
                body=r.json()
                if body['status']['httpCode']!=200:print(body['status'],flush=True);break
                path.write_bytes(r.content)
            result=json.loads(path.read_text())['result']
            for f in result['data']:
                x,z=round((float(f['lng'])-8.01)*80340,2),round((43.9-float(f['lat']))*111110,2)
                if f['status']!='active' or not area.covers(Point(x,z)) or pano.query([x,z])[0]<(12 if dense else 14):continue
                if f['autoImgProcessingStatus']!='FINISHED':continue
                key=f["id"] if dense else (round(x/50),round(z/50))
                if key not in chosen or chosen[key]['date']<f['shotDate']:
                    chosen[key]=dict(x=x,z=z,date=f['shotDate'],id=f['id'],seq=f['sequenceId'],rank=f['sequenceIndex'],url=f['imageThUrl'],large=f['imageLthUrl'],author='KartaView contributors')
            print(col,row,page,len(result['data']),len(chosen),flush=True)
            if not result['hasMoreData']:break
index=directory/'index.json'
existing=json.loads(index.read_text()) if index.exists() else {}
existing={uid:m for uid,m in existing.items() if (directory/(uid+'.jpg')).exists()}
existing.update({f['id']:f for f in chosen.values()})
index.write_text(json.dumps(existing))
errors=0
for f in sorted(chosen.values(),key=lambda entry:entry['date'],reverse=True):
    path=directory/(f['id']+'.jpg')
    if path.exists():continue
    try:
        if not f['url'].startswith('https://cdn.kartaview.org/'):continue
        time.sleep(.25)
        r=session.get(f['url'],timeout=10)
        if r.status_code==429:break
        if r.status_code>=500 and f['large'].startswith('https://cdn.kartaview.org/'):
            time.sleep(.5)
            r=session.get(f['large'],timeout=12)
            if r.status_code==429:break
        r.raise_for_status()
        assert cv.imdecode(np.frombuffer(r.content,np.uint8),cv.IMREAD_REDUCED_GRAYSCALE_8) is not None
        path.write_bytes(r.content)
        errors=0
    except (requests.RequestException,AssertionError) as err:
        errors+=1
        if errors>=12:print(err);break
