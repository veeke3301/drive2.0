"""DRIVE HTML • Python 3.9+. Build one offline file or a Pages directory."""
from pathlib import Path
import argparse
import base64
import gzip
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parent
TOKEN = re.compile(r'@@([\w.-]+)@@')
# Only game variables. Menu artwork and fonts remain part of the shell.
DECL = re.compile(r'  var (\w+) = (?:Ur\("|"data:([^;]+);base64,)@@([\w.-]+)@@"\)?;')
GROUPS = {
    'world': 'g5 US bS wS vS yS MS TS xS SS LS OS RS PS DS',
    'sound': 'Bd v4 y4 M4 T4 x4 Zx pcmRubber',
    'motorE34':'pcmE34','motorJZX':'pcmJZX','motorSTI':'pcmSTI','motorX5':'pcmX5',
    'traffic': 'U5 _5',
    'Subaru': 'Subaru',
    'Chaser': 'Chaser', 'X5': 'X5',
}


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


def asset(name):
    data = (ROOT / 'assets' / name).read_bytes()
    if name.endswith('.glb') and not data.startswith(b'glTF'):
        raise ValueError(name)
    return data


def b64(data):
    return base64.b64encode(data).decode('ascii')


def embed(doc):
    doc = TOKEN.sub(lambda m: b64(asset(m[1])), doc)
    if '@@' in doc:
        raise ValueError('Unresolved template placeholder')
    return doc


def offline(doc, out):
    local = ''.join("ridgeImages.%s=new Image();ridgeImages.%s.src='data:image/webp;base64,%s';" %
                    (k,k,b64(asset('small-'+k+'.webp'))) for k in ('road','grass','rock'))
    doc=doc.replace('/*RIDGE_SMALL*/',local)
    cars = [asset(name + '.glb') for name in ('Subaru', 'Chaser', 'X5')]
    wrapper = read('wrapper.html').replace('X5_SIZE',str(len(cars[2]))).replace('a=6103272,b2=a+8914472',
                                           f'a={len(cars[0])},b2=a+{len(cars[1])}')
    data = b''.join(cars) + embed(doc).encode()
    payload = b64(gzip.compress(data, 6, mtime=0))
    game = wrapper.replace('@@PAYLOAD@@', payload).encode()
    out.write_bytes(game)
    print(out, len(game))


def pages(doc, out):
    folder = out / 'packs'
    folder.mkdir(exist_ok=True, parents=True)
    inputs = {name: (name + '.glb', '') for name in ('Subaru', 'Chaser', 'X5')}

    def defer(m):
        inputs[m[1]] = (m[3], m[2] or '')
        return '  var ' + m[1] + ';'

    doc = DECL.sub(defer, doc)
    # Keep the original small map cards inline as an offline fallback. A selection
    # requests just that route's full backdrop. Omit unused legacy selectors.
    doc = re.sub(r'(?:\.film|\.tourCard i)\[data-(?:art|tile)=(?:sprint|atmosphere)\]\{background-image:[^}]*\}', '', doc)
    groups = GROUPS.copy()
    groups['ridge'] = 'rock grass road'
    for k in groups['ridge'].split():
        inputs[k] = ('ridge-'+k+'.webp', 'image/webp')

    def backdrop(m):
        route = m[1]
        name = 'preview-' + route
        inputs[name] = (m[2], '')
        groups[name] = name
        return ''

    doc = re.sub(r'\.film\[data-art=(\w+)\]\{background-image:url\(data:image/webp;base64,@@([\w.-]+)@@\)\}', backdrop, doc)
    doc = re.sub(r'\.tourCard i\[data-tile=(\w+)\]\{background-image:', r'.film[data-art=\1],.tourCard i[data-tile=\1]{background-image:', doc)
    manifest = {}
    keep = set()
    for group, names in groups.items():
        raw = bytearray()
        entries = []
        for name in names.split():
            path, mime = inputs.pop(name)
            data = asset(path)
            entries.append([name, len(data), mime])
            raw.extend(data)
        packed = gzip.compress(raw, 6, mtime=0)
        digest = hashlib.sha256(packed).hexdigest()
        file = folder / f'{group}-{digest[:20]}.bin'
        file.write_bytes(packed)
        keep.add(file)
        manifest[group] = dict(url=file.relative_to(out).as_posix(), sha=digest,
                               size=len(packed), entries=entries)
        print(group, len(packed))
    if inputs:
        raise ValueError(f'Unassigned assets: {inputs}')
    # Only prune our own generated bundles when rebuilding in the same folder.
    for file in folder.glob('*.bin'):
        if file not in keep and re.fullmatch(r'(?:world|sound|motorE34|motorJZX|motorSTI|motorX5|traffic|ridge|Subaru|Chaser|X5|preview-[a-z]+)-[a-f0-9]{20}\.bin', file.name):
            file.unlink()
    loader = read('stream.js').replace('/*PACKS*/', json.dumps(manifest, separators=(',', ':')))
    shell = embed(doc.replace('/*STREAM*/', loader)).encode()
    (out / 'index.html').write_bytes(shell)
    (out / 'worker.js').write_text(read('worker.js'), encoding='utf-8')
    (out / '.nojekyll').touch()
    print('menu', len(shell))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', nargs='?', type=Path)
    parser.add_argument('--site', type=Path, help='Output directory for GitHub Pages')
    args = parser.parse_args()
    doc = read('main.html').replace('/*RIDGE_PACK*/',read('ridge-pack.js'))
    for src in ('flora', 'surface', 'tyres', 'desert', 'highway', 'physics', 'assist', 'damage', 'flow', 'pursuit', 'patrol', 'police', 'dispatch', 'lighting', 'ridge', 'drift-camera', 'tourhud', 'garage', 'x5', 'net-link', 'net-motion', 'net-car'):
        doc = doc.replace('/*' + src.upper() + '*/', read(src + '.js'))
    doc = doc.replace('/*MOTOR-CREDITS*/',read('audio/CREDITS.txt')+'\n'+read('audio/vendor/LICENSE'))
    for src in ('powertrain','scene','road','mixer'):
        doc = doc.replace('/*AUDIO-' + src.upper() + '*/',read('audio/'+src+'.js'))
    doc = doc.replace('/*CITY*/', read('city.js'))
    for name in ('city-flow', 'district', 'city-asphalt', 'city-map'):
        doc = doc.replace('/*' + name.upper() + '*/', read(name + '.js'))
    doc = doc.replace('/*CITY_DATA*/', read('city.json').strip()).replace('/*DISTRICT_DATA*/', read('city-extra.json').strip())
    if args.site:
        pages(doc, args.site)
    if args.output or not args.site:
        offline(doc, args.output or Path('Drive99.html'))
