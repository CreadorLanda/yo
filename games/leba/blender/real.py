"""
Serra da Leba as it is: the road EN280 from the open map (OpenStreetMap, through Overture Maps) and the heights of the land
(Terrain Tiles: SRTM and others). Both are fetched from where they are given to everybody, and written for land.py.

    python real.py OUT.npz
"""
import sys, json, math, io, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq
import shapely
from PIL import Image
from scipy.ndimage import map_coordinates

RELEASE = 'overturemaps-us-west-2/release/2026-12-16.0/theme=transportation/type=segment/'
BOX = (13.10, -15.13, 13.30, -14.99)  # west, south, east, north
LAT, LON = -15.06, 13.235
EAST, NORTH = 111320 * math.cos(math.radians(LAT)), 110574.0
ZOOM = 14

s3 = fs.S3FileSystem(anonymous=True, region='us-west-2')


def groups(path):
    f = pq.ParquetFile(s3.open_input_file(path))
    m = f.metadata
    at = {m.schema.column(i).path: i for i in range(m.num_columns)}
    out = []
    for g in range(m.num_row_groups):
        a, b, c, d = (m.row_group(g).column(at['bbox.' + k]).statistics for k in ('xmin', 'xmax', 'ymin', 'ymax'))
        if a.min <= BOX[2] and b.max >= BOX[0] and c.min <= BOX[3] and d.max >= BOX[1]:
            out.append(g)
    return path, out


def road():
    files = [f.path for f in s3.get_file_info(fs.FileSelector(RELEASE)) if f.path.endswith('.parquet')]
    with ThreadPoolExecutor(24) as t:
        found = [(p, g) for p, g in t.map(groups, files) if g]
    parts = []
    for p, g in found:
        tb = pq.ParquetFile(s3.open_input_file(p)).read_row_groups(g, columns=['geometry', 'bbox', 'class', 'names'])
        b = tb['bbox'].combine_chunks()
        k = pc.and_(pc.and_(pc.less_equal(b.field('xmin'), BOX[2]), pc.greater_equal(b.field('xmax'), BOX[0])), pc.and_(pc.less_equal(b.field('ymin'), BOX[3]), pc.greater_equal(b.field('ymax'), BOX[1])))
        parts += [((r['names'] or {}).get('primary'), [c[:2] for c in shapely.from_wkb(r['geometry']).coords]) for r in tb.filter(k).to_pylist() if r['class'] == 'primary']
    way = next(c for n, c in parts if n == 'Serra Da Leba')
    # A little of what comes before it at the top, for there to be a road to start from.
    for _ in range(2):
        way += next(c for n, c in parts if c[0] == way[-1])[1:]
    return np.array(way)[::-1]


def metres(p):
    return np.stack([(p[:, 0] - LON) * EAST, -(p[:, 1] - LAT) * NORTH], 1)


def heights(x, z):
    n = 2**ZOOM
    col = lambda lon: (lon + 180) / 360 * n
    row = lambda lat: (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
    x0, x1, y0, y1 = int(col(BOX[0])), int(col(BOX[2])), int(row(BOX[3])), int(row(BOX[1]))
    M = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256))

    def tile(a):
        i, j = a
        d = urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{i}/{j}.png', timeout=40).read()
        im = np.array(Image.open(io.BytesIO(d)).convert('RGB')).astype(float)
        M[(j - y0) * 256:(j - y0 + 1) * 256, (i - x0) * 256:(i - x0 + 1) * 256] = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768

    with ThreadPoolExecutor(12) as t:
        list(t.map(tile, [(i, j) for i in range(x0, x1 + 1) for j in range(y0, y1 + 1)]))
    lon, lat = LON + x / EAST, LAT - z / NORTH
    return map_coordinates(M, [(row(lat) - y0) * 256 - 0.5, (col(lon) - x0) * 256 - 0.5], order=1, mode='nearest')


line = road()
w = metres(line)
long = np.r_[0, np.cumsum(np.hypot(*np.diff(w, axis=0).T))]
keep = long < 24354 + 420
first = long[-1] - (24354 + 420)
w = w[long >= first]  # some 400 m of the plateau, and then all of it
cell = 10.0
lo, hi = w.min(0) - (3300, 2600), w.max(0) + (1900, 2600)
X, Z = np.meshgrid(np.arange(lo[0], hi[0], cell), np.arange(lo[1], hi[1], cell))
H = heights(X.ravel(), Z.ravel()).reshape(X.shape)
np.savez_compressed(sys.argv[1], road=w, heights=H.astype('f4'), corner=lo, cell=cell)
print('road', round(float(np.hypot(*np.diff(w, axis=0).T).sum())), 'm in', len(w), 'points; land', H.shape, round(float(H.min())), '-', round(float(H.max())))
