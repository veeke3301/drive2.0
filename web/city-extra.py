"""District overlay, © OpenStreetMap contributors, ODbL 1.0.
Run after city-data.py with the same cache, plus nodes.json (Overpass).
"""
import collections,json,math,sys
from pathlib import Path
import networkx as nx,requests
from shapely.geometry import LineString,Polygon,Point
from shapely.strtree import STRtree
folder=Path(__file__).parent
root=Path(sys.argv[1])
src=json.loads((folder/'city.json').read_text())
if not (root/'nodes.json').exists():
 q='[out:json][timeout:60];node[~"^(addr:housenumber|highway)$"~"."](54.214,49.524,54.25,49.60);out;'
 r=requests.get('https://overpass-api.de/api/interpreter',params={'data':q},timeout=100,headers={'User-Agent':'DriveOpenMap/0.8.4 (github.com/veeke3301/drive2.0)'})
 r.raise_for_status()
 (root/'nodes.json').write_bytes(r.content)
def get(n):return json.loads((root/(n+'.json')).read_text())['elements']
def xy(p):return ((p['lon']-(49.48+1180/15000))*65220,(p['lat']-(54.284-1360/25600))*111310)
def flat(p):return [round(v*10) for a in p for v in a]
def pts(r):return [(x/10,y/10) for x,y in zip(r[::2],r[1::2])]
def geo(a):return list(map(xy,a['geometry']))
def parts(g):return list(g.geoms) if hasattr(g,'geoms') else [g]
bound=Polygon(pts(src['border']))
extent=bound.buffer(150)
nodes=get('nodes')
def address(t):
 n=t.get('addr:housenumber','').strip()
 s=t.get('addr:street','').strip()
 return (s,n) if s and n else None
points=[n for n in nodes if address(n['tags'])]
index=STRtree([Point(xy(n)) for n in points])
blocks={tuple(b[2:]):i for i,b in enumerate(src['blocks'])}
addresses={};names=[];numbers=[];matched=0
for a in get('build'):
 p=geo(a)
 if len(p)<4:continue
 g=Polygon(p)
 if not g.is_valid:g=g.buffer(0)
 if g.is_empty or g.geom_type!='Polygon':continue
 i=blocks.get(tuple(flat(list(g.simplify(.65).exterior.coords)[:-1])))
 if i is None:continue
 matched+=1
 tag=address(a['tags']);osm=a['id']
 if not tag and not a['tags'].get('addr:housenumber'):
  near=index.query(g,predicate='contains')
  if len(near)==1:
   n=points[near[0]];osm=-n['id'];tag=address(n['tags'])
 if tag:
  s,h=tag
  if s not in names:names.append(s)
  if h not in numbers:numbers.append(h)
  addresses[i]=[i,names.index(s),numbers.index(h),osm]
assert matched>=len(blocks)*.99, 'Base geometry changed, rebuild city.json from same snapshot'
print('buildings, addresses, via nodes, streets, numbers',matched,len(addresses),sum(a[-1]<0 for a in addresses.values()),len(names),len(numbers))
paths=[];areas=[];stops=[];lights=[];zebra=[]
for a in nodes:
 t=a['tags'].get('highway');p=xy(a)
 if not bound.contains(Point(p)):continue
 if t=='traffic_signals':lights.append(flat([p]))
 if t=='bus_stop':stops.append(flat([p]))
 if t=='crossing':zebra.append(flat([p]))
for a in get('land'):
 t=a['tags'];k={'parking':0,'playground':1,'pitch':2}.get(t.get('leisure',t.get('amenity')))
 if k is None or len(a['geometry'])<4:continue
 for g in parts(Polygon(geo(a)).buffer(0).intersection(extent)):
  if g.area>20:areas.append([k,*flat(g.simplify(.4).exterior.coords)])
one={};G=nx.DiGraph()
for a in get('streets'):
 t=a['tags'];h=t['highway'];p=geo(a)
 if h in ('path','footway','steps','cycleway'):
  for l in parts(LineString(p).intersection(extent)):
   if l.length>1:paths.append([['path','footway','steps','cycleway'].index(h),*flat(l.simplify(.42).coords)])
  continue
 if h not in ('secondary','tertiary','trunk','residential','service','unclassified','living_street','tertiary_link','track') or t.get('access')=='private':continue
 if not extent.intersects(LineString(p)):continue
 cat=0 if h in ('service','track') else 1 if h in ('residential','unclassified','living_street') else 2
 direction={'yes':1,'-1':-1}.get(t.get('oneway'),0)
 if direction:
  for l in parts(LineString(p).intersection(extent)):
   if l.length>.6:one[tuple(flat(l.simplify(.28).coords))]=direction
 for l in parts(LineString(p).intersection(bound)):
  if l.length<1:continue
  pp=list(zip(*[iter(flat(l.coords))]*2))
  for x,y in zip(pp,pp[1:]):
   if x==y:continue
   cost=math.dist(x,y)*[3,1.35,1][cat]
   for u,v in ([(x,y)] if direction==1 else [(y,x)] if direction==-1 else [(x,y),(y,x)]):
    G.add_edge(u,v,weight=cost,cat=cat,name=t.get('name',''))
directions=[one.get(tuple(r[3:]),0) for r in src['roads']]
print('footpaths areas stops lights crossings oneways',len(paths),len(areas),len(stops),len(lights),len(zebra),sum(map(abs,directions)))
# Store junctions with full unsimplified topology, share these nodes with NPC routes.
H=nx.DiGraph((x,y,d) for x,y,d in G.edges(data=True) if d['cat'] and d['name'] and d['cat']>0)
nodes=list(G)
ids={a:i for i,a in enumerate(nodes)}
def ref(x,s):return min(H,key=lambda n:math.dist((10*x,10*s),n))
def circuit(*via):
 via=[ref(*v) for v in via];p=[]
 for a,b in zip(via,via[1:]+via[:1]):
  p.extend(nx.shortest_path(H,a,b,'weight')[:-1])
 print('loop',len(p),len(set(p)),round(LineString(p+[p[0]]).length/10),[(i,round(x/10),round(y/10)) for i,(x,y) in enumerate(p) if p[i-1]==p[(i+1)%len(p)]])
 return [ids[i] for i in p]
def loop(*indices):return circuit(*[pts(src['cross'][i][:2])[0] for i in indices])
loops=[]
for route in [(11,12,13,5,20,14,25,17),(12,25,14,20,21,22,5,13),(5,22,23,6),(6,23,22,21,20,5),(12,29,16,15),(12,15,16,29),(12,13,14,25),(11,17,25,12),(20,14,13,5),(5,6,23,22,21,20)]:
 loops.append(loop(*route))
data=dict(names=names,numbers=numbers,addresses=list(addresses.values()),paths=paths,areas=areas,lights=lights,stops=stops,zebra=zebra,directions=directions,nodes=[v for p in nodes for v in p],edges=[[ids[x],ids[y],d['cat']] for x,y,d in G.edges(data=True)],loops=loops)
(folder/'city-extra.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
