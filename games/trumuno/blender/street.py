"""Makes what `town.py` left light enough for a phone: `street.bin`, `street.webp`, its light, and `shade.webp`, the light on the earth.

    python street.py TOWN OUT"""
import json
import os
import struct
import sys
import numpy as np
from PIL import Image
from tight import tight

FROM, OUT = sys.argv[1:3]
z = np.load(f'{FROM}/town.npz')
text = open(f'{os.path.dirname(os.path.abspath(__file__))}/town.py').read()
TONES = text.split("TONES = '")[1].split("'")[0].split()
pos, nor, uv, layer, tone, lit = (z[k] for k in ('pos', 'nor', 'uv', 'layer', 'tone', 'lit'))
lm = np.full((len(pos), 3, 2), 1.0)
lm[lit] = np.clip(z['lm'], 0, 65000 / 65535)
# The pictures begin at the top.
lm[lit, :, 1] = 1 - lm[lit, :, 1]
# A picture that repeats may begin anywhere.
uv = uv - np.floor(uv.min(1, keepdims=True))
flat = lambda a: np.repeat(a[:, None], 3, 1)[..., None]
row = np.concatenate([np.round(pos * 800), np.round(nor * 127), np.round(uv * 2048), np.round(lm * 65535), flat(layer), flat(tone)], -1).reshape(-1, 12).astype(int)
one, back = np.unique(row, axis=0, return_inverse=True)
# In the order in which they are used, which is also what packs best.
t = back.reshape(-1, 3)
first = np.full(len(one), -1)
u, i = np.unique(t.reshape(-1), return_index=True)
order = u[np.argsort(i)]
first[order] = np.arange(len(order))
one, t = one[order], first[t]
e = lambda a, k: a.astype(k).tobytes()
assert np.abs(one[:, :3]).max() < 32768 and one[:, 6:8].max() < 65536, (np.abs(one[:, :3]).max(), one[:, 6:8].max())
own = json.load(open(f'{FROM}/stuff.json'))
head = json.dumps(dict(points=len(one), triangles=len(t), tones=TONES, own=own['own'])).encode()
head += b' ' * (-len(head) % 4)
with open(f'{OUT}/street.bin', 'wb') as f:
    f.write(struct.pack('<I', len(head)) + head + tight(t.reshape(-1), 3) + tight(one[:, :3]) + tight(one[:, 6:8]) + tight(one[:, 8:10]) + tight(one[:, 3:6], 1) + tight(one[:, 10], 1) + tight(one[:, 11], 1))
print('street', len(one), 'points', len(t), 'triangles', os.path.getsize(f'{OUT}/street.bin') // 1024, 'KB')


def light(name, to, q):
    """The sky over it, then the sun of the day and the lamp of the night. Each is the root, so that the dark keeps its steps."""
    a = np.load(f'{FROM}/light-{name}.npy').astype(float)
    a = np.stack([a[..., 0] / 1.3, a[..., 1] * np.pi, a[..., 2] * np.pi], -1)
    Image.fromarray((np.sqrt(np.clip(a, 0, 1)) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{to}.webp', quality=q, method=6, use_sharp_yuv=True)
    print(to, os.path.getsize(f'{OUT}/{to}.webp') // 1024, 'KB')


light('town', 'street', 72)
light('ground', 'shade', 84)
