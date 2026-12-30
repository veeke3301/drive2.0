"""DRIVE HTML • build with Python 3.9+ only. Includes offline assets and original bootstrap."""
from pathlib import Path
import base64,gzip,re,sys
root=Path(__file__).resolve().parent
def read(name):return (root/name).read_text(encoding="utf-8")
def embed(m):return base64.b64encode((root/"assets"/m[1]).read_bytes()).decode()
doc=read("main.html")
for src in ('flora','surface'):
 doc=doc.replace('/*'+src.upper()+'*/',read(src+'.js'))
doc=re.sub(r'@@([\w.-]+)@@',embed,doc)
assert '@@' not in doc
cars=[(root/'assets'/f'{name}.glb').read_bytes() for name in ('Subaru','Chaser')]
assert all(car.startswith(b'glTF') for car in cars)
wrapper=read('wrapper.html').replace('a=6103272,b2=a+8914472',f'a={len(cars[0])},b2=a+{len(cars[1])}')
data=b''.join(cars)+doc.encode()
payload=base64.b64encode(gzip.compress(data,6,mtime=0)).decode()
out=Path(sys.argv[1] if len(sys.argv)>1 else 'Drive75.html')
game=wrapper.replace('@@PAYLOAD@@',payload).encode()
assert len(game)<=40*1024**2
out.write_bytes(game)
print(out,len(game))
