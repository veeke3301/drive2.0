"""Rebuild the ODbL geographical data of the western district of Dimitrovgrad.
Needs requests, numpy, scipy, networkx, shapely 2. Cache all inputs outside the game.
Run python web/city-data.py /tmp/dimitrov from the repository root.
"""
from pathlib import Path
import math,sys,collections,gzip,json
import requests,networkx as nx,numpy as np
from shapely.geometry import LineString,Polygon,Point
from scipy.ndimage import gaussian_filter,map_coordinates
root=Path(sys.argv[1]);root.mkdir(exist_ok=True,parents=True)
def source(name,query=''):
 p=root/name
 if not p.exists():
  r=requests.get('https://overpass-api.de/api/interpreter' if query else 'https://s3.amazonaws.com/elevation-tiles-prod/skadi/N54/N54E049.hgt.gz',params={'data':'[out:json][timeout:60];way'+query+';out geom;'} if query else None,timeout=100,headers={'User-Agent':'DriveOpenMap/0.8.3 (github.com/veeke3301/drive2.0)'})
  r.raise_for_status();p.write_bytes(r.content)
 return json.loads(p.read_bytes())['elements'] if query else gzip.decompress(p.read_bytes())
ways=source('streets.json','["highway"](54.202,49.48,54.285,49.63)')
build=source('build.json','[~"^(building)$"~"."](54.214,49.524,54.25,49.60)')
land=source('land.json','[~"^(landuse|natural|waterway|railway|leisure|amenity)$"~"."](54.214,49.524,54.25,49.60)')
# Local tangent plane, 1 unit = 1 metre. X east, S north.
lon0,lat0=49.48+1180/15000,54.284-1360/25600
def local(p):return ((p['lon']-lon0)*65220,(p['lat']-lat0)*111310)
def pt(x,y):return ((x-540)*65220/15000,(500-y)*111310/25600)
def pack(points):return [round(v*10) for xy in points for v in xy]
def geo(way):return [local(p) for p in way['geometry']]
# Clip near the railway and include the perimeter junctions so drivers can turn back.
boundary=Polygon([pt(*p) for p in [(45,590),(165,358),(161,242),(280,149),(553,100),(704,64),(860,87),(969,172),(994,345),(991,459),(1012,481),(1011,538),(783,593),(714,621),(682,634),(330,959),(170,892),(47,745)]])
district=boundary.buffer(150)
roads=[];names=[''];blocks=[];parks=[];barriers=[];rail=[];graph=nx.Graph()
junction=collections.defaultdict(list)
def push(g):
 if g.is_empty:return []
 if hasattr(g,'geoms'):return list(g.geoms)
 return [g]
for a in ways:
 t=a['tags'];h=t['highway']
 if h not in ('secondary','tertiary','trunk','residential','service','unclassified','living_street','tertiary_link','track') or t.get('access')=='private':continue
 n=t.get('name','')
 if n=='Гвардейская улица':n='улица Гвардейская'
 major=h in ('secondary','tertiary','trunk','tertiary_link')
 cat=0 if h in ('service','track') else 2 if major else 1
 w=4.2 if cat==0 else 6.4 if cat==1 else 7.6
 if major and t.get('oneway')!='yes':
  if n in ('проспект Ленина','проспект Димитрова','улица Гвардейская'):w=13.8
  if t.get('lanes')=='3' or n=='Мулловское шоссе':w=10.6
 if t.get('oneway')=='yes':w=5.8
 p=geo(a);g=LineString(p)
 if not district.intersects(g):continue
 if major:
  for i,b in enumerate(p):
   junction[b].append((n,w))
   if i:graph.add_edge(p[i-1],b,weight=math.dist(p[i-1],b))
 for seg in push(g.intersection(district)):
  if seg.length<.6:continue
  if n not in names:names.append(n)
  roads.append([cat,names.index(n),round(w*10),*pack(seg.simplify(.28).coords)])
 for seg in push(g.intersection(boundary)):
  if seg.length<1:continue
  for side in [0,1]:
   b=seg.interpolate(side,normalized=True)
   if boundary.exterior.distance(b)>.001:continue
   v=seg.interpolate(0.5 if not side else seg.length-.5)
   ang=math.atan2(b.x-v.x,b.y-v.y)
   if not any(math.hypot(x/10-b.x,s/10-b.y)<3 for x,s,*_ in barriers):
    barriers.append([*pack([b.coords[0]]),round(ang*1000),round(w*10),cat])
for a in build:
 t=a['tags'];k=t['building'];p=geo(a)
 if len(p)<4 or k in ('roof','construction','ruins','no'):continue
 g=Polygon(p)
 if not g.is_valid:g=g.buffer(0)
 if g.is_empty or not g.geom_type=='Polygon' or g.area<14 or not district.contains(g.centroid):continue
 use=1 if k in ('apartments','residential') else 2 if k in ('commercial','shop','retail','supermarket','kiosk') else 3 if k in ('industrial','school','hospital','university','kindergarten') else 0
 level=int(t.get('building:levels','0')) or ([1 if g.area<240 else 2,5,1,3][use])
 if k=='yes' and level>=4:use=1
 pts=list(g.simplify(.65).exterior.coords[:-1])
 if len(pts)>=3:blocks.append([use,level,*pack(pts)])
for a in land:
 t=a['tags'];p=geo(a)
 if len(p)<2:continue
 if t.get('railway')=='rail':
  for seg in push(LineString(p).intersection(district)):
   if seg.length>2:rail.append(pack(seg.simplify(.4).coords))
 if len(p)>3 and (t.get('natural')=='wood' or t.get('landuse') in ('forest','grass') or t.get('leisure') in ('park','garden')):
  for geom in push(Polygon(p).buffer(0).intersection(district)):
   if geom.area>140:parks.append(pack(geom.simplify(1.7).exterior.coords[:-1]))
def node(p):return min(graph,key=lambda a:math.dist(a,pt(*p)))
def ring(*corners):
 path=[]
 for a,b in zip(corners,corners[1:]+corners[:1]):
  path+=nx.shortest_path(graph,node(a),node(b),'weight')[:-1]
 return pack(LineString(path+[path[0]]).simplify(.35).coords)
loops=[ring((301,670),(396,577),(506,443),(628,320),(720,329),(704,464),(651,468),(465,648),(369,741))]
cross=[]
for xy,roadsAt in junction.items():
 if len(roadsAt)>=2 and len(set(n for n,w in roadsAt))>=2 and boundary.contains(Point(xy)):
  if not any(math.dist(xy,(x/10,y/10))<28 for x,y,_ in cross):cross.append([*pack([xy]),round(max(w for n,w in roadsAt)*5)])
hgt=np.frombuffer(source('N54E049.hgt.gz'),dtype='>i2').reshape(3601,3601)
axis=np.arange(-2880,2881,60)
x,s=np.meshgrid(axis,axis)
y=map_coordinates(hgt.astype('f'),[(55-lat0-s/111310)*3600,(lon0-49+x/65220)*3600],order=1)
y=gaussian_filter(y,1.35);height=np.round((y-y[48,48])*10).astype(int).flatten().tolist()
# Gontcharova approach toward the crossing with prospekt Lenina.
spawn=pack([node((396,577))])
data=dict(names=names,border=pack(boundary.exterior.coords),height=height,roads=roads,blocks=blocks,parks=parks,rail=rail,barriers=barriers,cross=cross,loops=loops,spawn=spawn)
Path(__file__).with_name('city.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
print([(k,len(v)) for k,v in data.items()],min(height),max(height),round(boundary.area/1e6,2))
print('works',[(round(x/43.5+540),round(500-s/43.5),w,c) for x,s,a,w,c in barriers])
print('circuit',[(round(x/43.5+540),round(500-s/43.5)) for x,s in zip(loops[0][::2],loops[0][1::2])])
