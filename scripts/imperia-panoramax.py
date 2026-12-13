"""Cache CC BY-SA street previews for offline survey processing, never at game runtime."""
from pathlib import Path
import requests,json,gzip,sys,time,concurrent.futures,threading,collections
from shapely import Polygon,Point
import cv2 as cv
import numpy as np
from urllib.parse import urlparse
cache=Path(sys.argv[1])
cache.mkdir(exist_ok=True,parents=True)
catalog=cache/'catalog.json'
if not catalog.exists():
    response=requests.get('https://api.panoramax.xyz/api/search?bbox=7.945,43.859,8.073,43.947&limit=10000',timeout=90)
    response.raise_for_status()
    catalog.write_bytes(response.content)
items=json.loads(catalog.read_text())
assert len(items['features'])<10000 and not any(l['rel']=='next' for l in items['links'])
area=Polygon(np.reshape(json.loads(gzip.decompress(Path('public/imperia.bin').read_bytes()))['boundary'],(-1,2)))
sources={}
for f in items['features']:
    p=f['properties']
    lon,lat=f['geometry']['coordinates'][:2]
    x,z=round((lon-8.01)*80340,2),round((43.9-lat)*111110,2)
    if not area.covers(Point(x,z)) or p.get('license')!='CC-BY-SA-4.0':continue
    url=f['assets']['thumb']['href']
    assert urlparse(url).hostname in ['panoramax.openstreetmap.fr','panoramax.multimodall.com','panoramax.mapcomplete.org']
    sources[f['id']]=dict(x=x,z=z,seq=f['collection'],rank=p.get('geovisio:rank_in_collection'),fov=p.get('pers:interior_orientation',{}).get('field_of_view'),heading=p.get('view:azimuth'),author=p['geovisio:producer'],url=url)
(cache/'index.json').write_text(json.dumps(sources,ensure_ascii=False))
print(len(sources),collections.Counter(s['author'] for s in sources.values()),flush=True)
local=threading.local()
failures=collections.Counter()
def download(entry):
    uid,meta=entry
    path=cache/(uid+'.jpg')
    if path.exists():return True
    host=urlparse(meta['url']).hostname
    if failures[host]>=8:return False
    if not hasattr(local,'session'):
        local.session=requests.Session()
        local.session.headers.update({'User-Agent':'LastFerry-Imperia/1.0 offline street survey'})
    for attempt in range(3):
        try:
            time.sleep(.095)
            r=local.session.get(meta['url'],timeout=6)
            if r.status_code==429:
                time.sleep(max(15,int(r.headers.get('Retry-After','30'))))
                continue
            if r.status_code in (403,404,410):break
            r.raise_for_status()
            if cv.imdecode(np.frombuffer(r.content,dtype=np.uint8),cv.IMREAD_REDUCED_GRAYSCALE_8) is not None:
                failures[host]=0;path.write_bytes(r.content)
                return True
        except (requests.RequestException,ValueError) as err:
            failures[host]+=1
            if failures[host]<3:print(err,flush=True)
            time.sleep(2**attempt)
    return False
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    success=0
    for i,ok in enumerate(pool.map(download,sorted(sources.items(),key=lambda pair:"multimodall" in pair[1]["url"]))):
        success+=ok
        if i%250==0:print(i+1,success,flush=True)
print('Downloaded',success,flush=True)
