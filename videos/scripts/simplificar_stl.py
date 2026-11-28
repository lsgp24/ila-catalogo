# Simplifica un STL binario por agrupamiento de vértices (celda en mm).
import sys, struct, numpy as np
src, dst, cell = sys.argv[1], sys.argv[2], float(sys.argv[3])
b = open(src, 'rb').read(); n = struct.unpack('<I', b[80:84])[0]
d = np.frombuffer(b[84:84 + n * 50], dtype=np.dtype([('n', '<3f4'), ('v', '<9f4'), ('a', '<u2')]))
v = d['v'].reshape(-1, 3).astype(np.float64)
q = np.round(v / cell).astype(np.int64)
keys, inv = np.unique(q, axis=0, return_inverse=True)
inv = inv.reshape(-1)
sums = np.zeros((len(keys), 3)); np.add.at(sums, inv, v)
cnt = np.bincount(inv, minlength=len(keys))[:, None]
pts = sums / cnt
tri = inv.reshape(-1, 3)
ok = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])
tri = tri[ok]
s = np.sort(tri, axis=1); _, u = np.unique(s, axis=0, return_index=True); tri = tri[np.sort(u)]
P = pts[tri].astype(np.float32)
nrm = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); nrm /= (np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12)
out = np.zeros(len(tri), dtype=d.dtype); out['n'] = nrm; out['v'] = P.reshape(-1, 9)
open(dst, 'wb').write(b'\0' * 80 + struct.pack('<I', len(tri)) + out.tobytes())
print(src, n, '->', len(tri))
