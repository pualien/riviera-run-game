"""Estimate pavement margins, clipping swept streets against intersecting roads."""
from shapely import LineString,STRtree,union_all,get_parts,box
import numpy as np

def margins(roads,info):
    lines=[]
    strips=[]
    urban=[]
    for (kind,width,name,tunnel,coords),(highway,surface,sidewalk,oneway,lanes,bridge) in zip(roads,info):
        if kind or tunnel:continue
        line=LineString(np.reshape(coords,(-1,2)))
        if line.length<.5:continue
        lines.append(line)
        strips.append(line.buffer(width/2+.03,quad_segs=3))
        if sidewalk=='no' or surface in ['dirt','earth','ground','unpaved','gravel']:continue
        if highway in ['residential','living_street','tertiary','secondary','primary'] or sidewalk in ['both','left','right']:
            urban.append((len(lines)-1,width,sidewalk))
    candidates=STRtree(strips)
    quay=box(2420,1310,2820,1420)
    result=[]
    for i,w,sidewalk in urban:
        other=[strips[k] for k in candidates.query(strips[i],predicate='intersects') if k!=i]
        occluders=union_all(other).buffer(.26)
        for side in (-1,1):
            if sidewalk==('left' if side>0 else 'right'):continue
            edge=lines[i].offset_curve(side*(w/2+.095),quad_segs=3)
            for part in get_parts(edge.difference(occluders).difference(quay)):
                if part.geom_type!='LineString' or part.length<2:continue
                result.append(np.round(np.asarray(part.simplify(.075).coords).flatten(),2).tolist())
    print('Pavement margins',len(result),round(sum(LineString(np.reshape(q,(-1,2))).length for q in result)))
    return result
