"""Optional, for regenerating the X5 asset only. Requires NumPy and the two
original, credited Sketchfab GLBs. Mesh indices are unique to these files.
Run python web/prepare-x5.py bmw_x5_e53_restyling__high_quality.glb bmw_x5_e53.glb output.glb
"""
import sys, json, struct
import numpy as np
from collections import defaultdict
if len(sys.argv) != 4:
    raise SystemExit(__doc__)

def load(f):
    d = open(f, 'rb').read()
    z = 20 + struct.unpack_from('<I', d, 12)[0]
    j = json.loads(d[20:z])
    data = memoryview(d)[z + 8:]

    def buf(i):
        b = j['bufferViews'][i]
        a = b.get('byteOffset', 0)
        return data[a:a + b['byteLength']]

    def acc(i):
        a = j['accessors'][i]
        b = j['bufferViews'][a['bufferView']]
        dt = np.dtype({5126: 'f', 5123: 'H', 5125: 'I', 5121: 'B'}[a['componentType']])
        n = {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1, 'VEC4': 4}[a['type']]
        return np.ndarray((a['count'], n), dt, buffer=buf(a['bufferView']), offset=a.get('byteOffset', 0), strides=(b.get('byteStride', dt.itemsize * n), dt.itemsize))
    parts = []

    def rec(i, m, s):
        n = j['nodes'][i]
        a = np.eye(4)
        if 'matrix' in n:
            a = np.array(n['matrix']).reshape(4, 4).T
        else:
            x, y, z, w = n.get('rotation', [0, 0, 0, 1])
            v = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
            a[:3, :3] = (np.eye(3) + 2 * w * v + 2 * v @ v) * n.get('scale', [1] * 3)
            a[:3, 3] = n.get('translation', [0] * 3)
        m = m @ a
        s += '/' + n.get('name', '')
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                b = {l: acc(idx) for l, idx in p['attributes'].items()}
                P = b['POSITION'] @ m[:3, :3].T + m[:3, 3]
                N = b['NORMAL'] @ np.linalg.inv(m[:3, :3])
                N /= np.maximum(1e-10, np.linalg.norm(N, axis=1)[:, None])
                uv = b.get('TEXCOORD_0', np.zeros((len(P), 2)))
                T = acc(p['indices']).reshape(-1, 3)
                if np.linalg.det(m[:3, :3]) < 0:
                    T = T[:, ::-1]
                parts.append((s, p['material'], P, N, uv, T))
        for c in n.get('children', []):
            rec(c, m, s)
    for i in j['scenes'][0]['nodes']:
        rec(i, np.eye(4), '')
    return (j, parts, [buf(b['bufferView']) for b in j['images']])
j, parts, images = load(sys.argv[1])
d, donor, tex = load(sys.argv[2])
if len(parts) != 140 or '1dfdb422f05d44b287e332bec4311c50' not in j['asset']['extras']['source'] or '996ef8c41d324846b5b8cfd3ff8c7031' not in d['asset']['extras']['source']:
    raise ValueError('Wrong source meshes')
out = {k: [] for k in ['bufferViews', 'accessors', 'meshes', 'nodes', 'images', 'textures']}
out.update(asset=dict(version='2.0', extras=dict(body=j['asset']['extras'], rear=d['asset']['extras'], changes='DRIVE 2.0: fitted rear lenses, rigged, merged and re-shaded.')), materials=j['materials'], scene=0, scenes=[{'nodes': []}])
data = bytearray()

def view(raw):
    a = len(data)
    data.extend(raw)
    out['bufferViews'].append(dict(buffer=0, byteOffset=a, byteLength=len(data) - a))
    data.extend(bytes(-len(data) % 4))
    return len(out['bufferViews']) - 1

def acc(a, t, minmax=False):
    o = dict(bufferView=view(a.tobytes()), componentType={'f': 5126, 'H': 5123, 'I': 5125}[a.dtype.char], count=len(a), type=t)
    if minmax:
        o.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    out['accessors'].append(o)
    return len(out['accessors']) - 1
imgs = {}
for m in j['materials']:
    m.pop('extensions', None)
    for r in [m.get('normalTexture'), m.get('emissiveTexture'), m['pbrMetallicRoughness'].get('baseColorTexture'), m['pbrMetallicRoughness'].get('metallicRoughnessTexture'), m.get('occlusionTexture')]:
        if r is None:
            continue
        i = j['textures'][r['index']]['source']
        if i not in imgs:
            imgs[i] = len(out['images'])
            out['textures'].append(dict(source=imgs[i]))
            out['images'].append(dict(bufferView=view(images[i]), mimeType=j['images'][i]['mimeType']))
        r['index'] = imgs[i]
lens = len(out['materials'])
out['materials'].append(dict(name='E53_Red', doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=len(out['textures'])), roughnessFactor=0.23, metallicFactor=0.12)))
out['textures'].append(dict(source=len(out['images'])))
out['images'].append(dict(bufferView=view(tex[5]), mimeType=d['images'][5]['mimeType']))
groups = defaultdict(list)

def add(role, m, P, N, u, t):
    C = P * [-1, 1, -1] + [0, 0.045, 0.085]
    groups[role, m].append((C, N * [-1, 1, -1], u, t))
for i, (s, m, P, N, u, t) in enumerate(parts):
    if i in (28, 37, 38, 39, 81):
        continue
    role = 'shell'
    if i in range(119, 129) or i in range(102, 107):
        role = 'wheel'
    if m in (38, 41, 5):
        role = 'hub' + str(int(P[:, 0].mean() < 0) + 2 * int(P[:, 2].mean() < 0))
    if i in [52, 53, 54]:
        role = 'mirror' + str({52: 2, 53: 1, 54: 0}[i])
        u = P[:, [0, 1]] * [-1, 1]
        u = (u - u.min(0)) / np.ptp(u, axis=0)
    if i in [113, 114]:
        role = 'rpm'
    if i in [117, 118]:
        role = 'speed'
    if i == 84:
        role = 'centerStop'
    # Original lens contours with UVs remapped into the donor atlas.
    if i == 95:
        role = 'lens'
        m = lens
        px = np.interp(u[:, 0], [0.15, 0.32, 0.49, 0.575, 0.59, 0.72, 0.9, 0.97], [22, 32, 63, 106, 112, 171, 250, 284])
        py = np.interp(P[:, 1], [0.81, 0.98, 0.987, 1.08], [193, 90, 81, 24])
        u = np.column_stack([px, py]) / 1024
    if i == 96:
        C = P[t].mean(1)
        wind = C[:, 1] > 1.0
        add('glass', m, P, N, u, t[wind])
        t = t[~wind]
        role = 'headCover'
    if i in (76, 77, 78, 79, 32, 33, 40, 41):
        pos = P[t].mean(1)[:, 0] > 0
        for a in range(2):
            if (pos == a).any():
                add(('turn' if i in (79, 32, 33, 40, 41) else 'fog' if i == 78 else 'front') + str(1 - a), m, P, N, u, t[pos == a])
        continue
    add(role, m, P, N, u, t)
for num, ((role, m), items) in enumerate(groups.items()):
    vs = []
    ts = []
    n = 0
    for P, N, u, t in items:
        A, ind = np.unique(t.reshape(-1), return_inverse=True)
        vs.append(np.column_stack([P[A], N[A], u[A]]))
        ts.append(ind + n)
        n += len(A)
    v = np.vstack(vs).astype('f')
    v[:, :3] = np.round(v[:, :3], 5)
    v[:, 3:6] = np.round(v[:, 3:6], 4)
    v, idx = np.unique(v, axis=0, return_inverse=True)
    t = idx[np.concatenate(ts)].astype('H' if len(v) < 65535 else 'I')
    a = dict(POSITION=acc(v[:, :3], 'VEC3', True), NORMAL=acc(v[:, 3:6], 'VEC3'), TEXCOORD_0=acc(v[:, 6:], 'VEC2'))
    out['meshes'].append(dict(primitives=[dict(attributes=a, indices=acc(t, 'SCALAR'), material=m)]))
    out['nodes'].append(dict(mesh=num, name=role + '_' + str(m)))
    out['scenes'][0]['nodes'].append(num)
out['buffers'] = [dict(byteLength=len(data))]
h = json.dumps(out, separators=(',', ':')).encode()
h += b' ' * (-len(h) % 4)
open(sys.argv[3], 'wb').write(struct.pack('<4sIIII', b'glTF', 2, len(data) + 28 + len(h), len(h), 1313821514) + h + struct.pack('<II', len(data), 5130562) + data)
print(len(data), len(groups))
