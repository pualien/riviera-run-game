"""Optional Mapillary gap pass. Only the Graph request receives credentials."""
from pathlib import Path
from urllib.parse import urlparse,quote
import os,json,gzip,sys,time,getpass,threading,collections
from concurrent.futures import ThreadPoolExecutor
import requests,numpy as np,cv2 as cv
from shapely import Point,Polygon,prepare
from scipy.spatial import cKDTree

def take(frame,area,seen,occupied):
    uid=str(frame['id'])
    creator=(frame.get('creator') or {}).get('username')
    if not uid.isdecimal() or not creator or not frame.get('thumb_1024_url'):return
    lon,lat=frame['geometry']['coordinates'][:2]
    x,z=round((lon-8.01)*80340,2),round((43.9-lat)*111110,2)
    if not area.covers(Point(x,z)) or seen.query([x,z])[0]<12:return
    cell=(round(x/8),round(z/8))
    if cell in occupied:return
    # Spherical and perspective cameras without confirmed calibration contribute
    # only appearance. Never infer focal length from the thumbnail width.
    return cell,'mapillary-'+uid,dict(x=x,z=z,seq='mapillary-'+str(frame.get('sequence') or uid),
        camera=frame.get('camera_type'),intrinsics=frame.get('camera_parameters'),heading=frame.get('computed_compass_angle') if frame.get('computed_compass_angle') is not None else frame.get('compass_angle'),rank=frame.get('captured_at') or 0,author=creator,profile='https://www.mapillary.com/app/user/'+quote(creator,safe=''),
        source='https://www.mapillary.com/app/?pKey='+uid)

def frames(token):
    client=requests.Session()
    for col in range(13):
        print('Survey column',col+1,flush=True)
        for row in range(9):
            w,s=7.945+col*.01,43.859+row*.01
            params=dict(bbox=','.join(f'{v:.5f}' for v in (w,s,w+.01,s+.01)),limit=500,
                fields='id,geometry,sequence,captured_at,creator,thumb_1024_url,camera_type,compass_angle,computed_compass_angle,camera_parameters')
            while True:
                time.sleep(.22)
                r=client.get('https://graph.mapillary.com/images',params=params,timeout=45,
                    headers={'Authorization':'OAuth '+token},allow_redirects=False)
                if r.status_code!=200:raise SystemExit(f'Mapillary Graph returned HTTP {r.status_code}. Cache retained.')
                body=r.json()
                yield from body['data']
                paging=body.get('paging') or {}
                cursor=paging.get('cursors',{}).get('after')
                if not paging.get('next'):break
                if not cursor or params.get('after')==cursor:raise SystemExit('Pagination incomplete. Cache retained.')
                params['after']=cursor

def main(root):
    token=os.environ.get('MAPILLARY_ACCESS_TOKEN')
    if not token and sys.stdin.isatty():token=getpass.getpass('Mapillary token: ')
    if not token:raise SystemExit('Mapillary import skipped. MAPILLARY_ACCESS_TOKEN is unset.')
    area=Polygon(np.reshape(json.loads(gzip.decompress(Path('public/imperia.bin').read_bytes()))['boundary'],(-1,2)))
    prepare(area)
    data=json.loads(gzip.decompress(Path('output/imperia-survey/streets/observations.json.gz').read_bytes()))
    seen=cKDTree([s[:2] for k,s in data.items() if not k.startswith('mapillary-')])
    folder=root/'mapillary'
    folder.mkdir(exist_ok=True,parents=True)
    path=folder/'index.json'
    index=json.loads(path.read_text()) if path.exists() else {}
    occupied=set()
    choices={}
    for f in frames(token):
        choice=take(f,area,seen,occupied)
        if not choice:continue
        cell,uid,m=choice
        if (folder/(uid+'.jpg')).exists():index[uid]=m
        url=f['thumb_1024_url']
        parts=urlparse(url)
        if parts.scheme!='https' or not (parts.hostname or '').endswith(('.fbcdn.net','.mapillary.com','.fbsbx.com')):continue
        priority=(m['camera']=='spherical',m['rank'])
        for grid in (cell,(round(m['x']/16),round(m['z']/16),16)):
            if grid not in choices or priority>choices[grid][0]:choices[grid]=(priority,uid,m,url)
    print('Selected',len(choices),collections.Counter(v[2]['camera'] for v in choices.values()),flush=True)
    choices={v[1]:v for v in choices.values() if v[1] not in index}
    local=threading.local()
    stop=threading.Event()
    def fetch(item):
        _,uid,m,url=item
        if not hasattr(local,'session'):local.session=requests.Session()
        if stop.is_set():return
        time.sleep(.25)
        try:r=local.session.get(url,timeout=20,allow_redirects=False)
        except requests.RequestException:return
        if r.status_code==429:stop.set();return
        if r.status_code!=200 or not r.content:return
        if cv.imdecode(np.frombuffer(r.content,np.uint8),cv.IMREAD_REDUCED_GRAYSCALE_8) is None:return
        (folder/(uid+'.jpg')).write_bytes(r.content)
        return uid,m
    def save():
        tmp=path.with_suffix('.tmp')
        tmp.write_text(json.dumps(index))
        tmp.replace(path)
        print('Cached',len(index),flush=True)
    try:
        with ThreadPoolExecutor(6) as pool:
            for n,result in enumerate(pool.map(fetch,choices.values())):
                if result:index[result[0]]=result[1]
                if n%250==20:save()
    finally:save()

if __name__=='__main__':main(Path(sys.argv[1]))
