"""Conservative spatial join of Imperia's existing footprints to EUBUCCO v0.2."""
from pathlib import Path
import numpy as np
import csv,collections
from shapely import Polygon,STRtree,from_wkb
from pyproj import Transformer
import pyarrow.parquet as pq

def match(path,buildings,eligible):
    rows=pq.read_table(path,filters=[('city_id','=','IT008031')],columns=['id','geometry','height','height_source','geometry_source','height_confidence_lower','height_confidence_upper']).to_pylist()
    assert set(r['geometry_source'] for r in rows)<={'osm','gov-italy-liguria','msft'}
    projections=Transformer.from_crs(4326,3035,always_xy=True)
    shapes=from_wkb([r['geometry'] for r in rows])
    index=STRtree(shapes)
    report=Path('output/imperia-survey/streets')
    report.mkdir(exist_ok=True,parents=True)
    heights={}
    with (report/'buildings.csv').open('w') as stream:
        writer=csv.writer(stream)
        writer.writerow(['district_index','eubucco_id','overlap_iou','height_m','source','lower','upper'])
        for i in eligible:
            old,_,points,tag=buildings[i]
            if tag not in ('yes','residential','apartments','house','detached','commercial','hotel','industrial','retail','office','school','public','terrace'):continue
            u,v=np.reshape(points,(-1,2)).T
            poly=Polygon(np.stack(projections.transform(8.01+u/80340,43.9-v/111110),axis=-1))
            if poly.area<26 or not poly.is_valid:continue
            for j in index.query(poly):
                candidate=shapes[j]
                if not candidate.is_valid:continue
                intersection=candidate.intersection(poly).area
                score=intersection/(candidate.area+poly.area-intersection)
                if score<.62:continue
                row=rows[j]
                h=float(row['height'] or 0)
                if h<2.5 or h>45:continue
                lo,hi=row['height_confidence_lower'],row['height_confidence_upper']
                if hi and lo and float(hi-lo)>max(6,h*.85):continue
                heights[i]=round(h,1)
                writer.writerow([i,row['id'],round(score,3),h,row['height_source'],lo,hi])
                break
    print('Matched heights',len(heights))
    return heights
