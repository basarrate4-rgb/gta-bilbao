"""Genera un barrio completo para el juego a partir de datos abiertos.
Uso: python3 tools/zona.py <zona> <lat_norte> <lon_oeste> <lat_sur> <lon_este>
Entradas (descargadas por .github/workflows/zona.yml):
  /tmp/z/osm.geojson      OpenStreetMap (Geofabrik, ODbL)
  /tmp/z/cat.gml          Catastro de Bizkaia, INSPIRE Edificios (CC BY 4.0)
  /tmp/z/laz/*.laz        LiDAR 2017 Gobierno Vasco
  /tmp/z/orto_i_j.jpg     Ortofoto verdadera urbana 2026 Gobierno Vasco
Salidas: data/<z>.json, data/<z>_catastro.json, data/<z>_lidar.png/.json, data/<z>_arboles.json, textures/<z>_orto.jpg
"""
import sys, json, math, re, glob
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

Z = sys.argv[1]; LA0, LO0, LA1, LO1 = map(float, sys.argv[2:6])
S = 3.5
KY = S * 110540.0
KX = S * 111320.0 * math.cos(math.radians((LA0 + LA1) / 2))
LAR, LOR = LA0, LO0
if len(sys.argv) > 6:  # marco común (el de Ametzola): latitud y longitud de referencia y escalas
    LAR, LOR, KX, KY = map(float, sys.argv[6:10])
W = int((LO1 - LO0) * KX); H = int((LA0 - LA1) * KY)
X = lambda lon: round((lon - LOR) * KX, 1)
Y = lambda lat: round((LAR - lat) * KY, 1)
X0, Y0 = round((LO0 - LOR) * KX, 1), round((LAR - LA0) * KY, 1)
print('mapa', W, H, 'origen', X0, Y0)

# ---------------- OpenStreetMap ----------------
G = json.load(open('/tmp/z/osm.geojson'))
ROADW = {'motorway': 6, 'trunk': 6, 'primary': 4, 'secondary': 3, 'tertiary': 2, 'unclassified': 2,
         'residential': 2, 'living_street': 2}
nodes = []; nidx = {}
def node(x, y):
    k = (round(x, 1), round(y, 1))
    if k not in nidx:
        nidx[k] = len(nodes) // 2; nodes.extend(k)
    return nidx[k]
roads, paths, polys, tram, pois = [], [], [], [], []
def flat(coords): return [v for lo, la in coords for v in (X(lo), Y(la))]
def nm(p): return p.get('name') or p.get('name:es') or ''
for f in G['features']:
    p = f.get('properties', {}); g = f.get('geometry') or {}; t = g.get('type')
    hw = p.get('highway', '')
    if t == 'LineString':
        c = g['coordinates']
        if p.get('tunnel') in ('yes', 'building_passage') and hw not in ('footway', 'pedestrian'):
            continue
        base = hw.replace('_link', '')
        if base in ROADW:
            lanes = p.get('lanes');
            try: lanes = int(str(lanes).split(';')[0])
            except: lanes = ROADW[base]
            w = int(round(max(26, lanes * 3.3 * S)))
            o = 1 if p.get('oneway') in ('yes', '1', 'true') or p.get('junction') == 'roundabout' else (-1 if p.get('oneway') == '-1' else 0)
            roads.append({'n': nm(p), 'w': w, 'o': o, 'i': [node(X(lo), Y(la)) for lo, la in c], 'br': 1 if p.get('bridge') == 'yes' else 0})
        elif hw in ('pedestrian', 'footway', 'path', 'steps', 'cycleway', 'service', 'track', 'corridor'):
            tt = {'pedestrian': 'pe', 'steps': 'st', 'cycleway': 'cy', 'service': 'se', 'track': 'se'}.get(hw, 'fo')
            paths.append({'n': nm(p), 'w': {'pe': 24, 'st': 10, 'cy': 10, 'se': 18, 'fo': 12}[tt], 's': hw == 'steps', 't': tt, 'p': flat(c)})
        elif p.get('railway') == 'tram':
            tram.append(flat(c))
    if t in ('Polygon', 'MultiPolygon'):
        rings = [g['coordinates'][0]] if t == 'Polygon' else [pp[0] for pp in g['coordinates']]
        k = None
        if p.get('building') and p.get('building') not in ('no',) and p.get('location') != 'underground' and p.get('layer', '0') not in ('-1', '-2'):
            k = 'b'
        elif p.get('leisure') in ('park', 'garden') or p.get('landuse') in ('grass', 'recreation_ground', 'village_green', 'forest', 'meadow') or p.get('natural') in ('wood', 'scrub', 'grassland'):
            k = 'g'
        elif hw == 'pedestrian' or p.get('place') == 'square' or p.get('area:highway') == 'pedestrian':
            k = 'ped'
        elif p.get('natural') == 'water' or p.get('waterway') == 'riverbank':
            k = 'w'
        elif p.get('leisure') == 'pitch':
            k = 'pitch'
        if k:
            for r in rings:
                pp = flat(r)
                if len(pp) >= 8: polys.append({'k': k, 'p': pp})
    n = ' '.join(x for x in [nm(p), p.get('alt_name', ''), p.get('old_name', '')] if x)
    if n and (p.get('amenity') or p.get('shop') or p.get('tourism') or p.get('building') or p.get('leisure') or p.get('office')):
        if t == 'Point': lo, la = g['coordinates']
        elif t == 'Polygon':
            r = g['coordinates'][0]; lo = sum(q[0] for q in r) / len(r); la = sum(q[1] for q in r) / len(r)
        else: continue
        pois.append({'n': n, 'x': X(lo), 'y': Y(la)})
print('calles', len(roads), 'caminos', len(paths), 'polígonos', len(polys), 'pois', len(pois))

# ---------------- LiDAR: suelo (MDT), altura sobre el suelo (nDSM) y árboles ----------------
import laspy
from pyproj import Transformer
GX, GY = int(W / S) + 1, int(H / S) + 1
xs = X0 + (np.arange(GX) + .5) * S; ys = Y0 + (np.arange(GY) + .5) * S
XX, YY = np.meshgrid(xs, ys)
E_, N_ = Transformer.from_crs(4258, 25830, always_xy=True).transform(LOR + XX / KX, LAR - YY / KY)
e0, n0 = E_.min() - 2, N_.min() - 2; R = .5
nx, ny = int((E_.max() + 2 - e0) / R) + 1, int((N_.max() + 2 - n0) / R) + 1
dsm = np.full((ny, nx), -1e9, np.float32); dtm = np.full((ny, nx), 1e9, np.float32); bld = np.zeros((ny, nx), np.uint8)
for fn in sorted(glob.glob('/tmp/z/laz/*.laz')):
    try: L = laspy.read(fn)
    except Exception as e: print('LAZ dañado', fn, e); continue
    x = np.asarray(L.x); y = np.asarray(L.y); z = np.asarray(L.z, np.float32); c = np.asarray(L.classification)
    i = ((x - e0) / R).astype(int); j = ((y - n0) / R).astype(int); m = (i >= 0) & (i < nx) & (j >= 0) & (j < ny) & (c != 7) & (c < 18)
    if not m.any(): continue
    print(fn, int(m.sum()))
    np.maximum.at(dsm, (j[m], i[m]), z[m]); g_ = m & (c == 2); np.minimum.at(dtm, (j[g_], i[g_]), z[g_]); b_ = m & (c == 6); bld[j[b_], i[b_]] = 1
hole = dtm > 1e8
idx = ndimage.distance_transform_edt(hole, return_distances=False, return_indices=True); dtm = ndimage.uniform_filter(dtm[tuple(idx)], 25)
emp = dsm < -1e8
idx = ndimage.distance_transform_edt(emp, return_distances=False, return_indices=True); dsm = dsm[tuple(idx)]
nd = np.clip(dsm - dtm, 0, 600)
ii = np.clip(((E_ - e0) / R).astype(int), 0, nx - 1); jj = np.clip(((N_ - n0) / R).astype(int), 0, ny - 1)
v = ndimage.maximum_filter(nd, 3)[jj, ii]; b = ndimage.maximum_filter(bld, 3)[jj, ii]
cm = np.round(v * 100).astype(np.uint16)
Image.fromarray(np.dstack([(cm >> 8).astype(np.uint8), (cm & 255).astype(np.uint8), (b * 255).astype(np.uint8)]), 'RGB').save(f'data/{Z}_lidar.png', optimize=True)
json.dump({'GX': GX, 'GY': GY, 'cell': S, 'src': 'LiDAR 2017, Eusko Jaurlaritza / Gobierno Vasco (geoEuskadi)'}, open(f'data/{Z}_lidar.json', 'w'))
# rejilla de cotas del terreno (decímetros), unos 14 m de paso como en Ametzola
EX, EY = int(W / 50) + 1, int(H / 50) + 1
ex_ = np.linspace(X0, X0 + W, EX); ey_ = np.linspace(Y0, Y0 + H, EY); EXX, EYY = np.meshgrid(ex_, ey_)
Ee, Ne = Transformer.from_crs(4258, 25830, always_xy=True).transform(LOR + EXX / KX, LAR - EYY / KY)
ei = np.clip(((Ee - e0) / R).astype(int), 0, nx - 1); ej = np.clip(((Ne - n0) / R).astype(int), 0, ny - 1)
ele = [int(round(float(q) * 10)) for q in dtm[ej, ei].ravel()]

# ---------------- Catastro ----------------
s = open('/tmp/z/cat.gml', encoding='utf-8', errors='ignore').read()
cat = []
for bb in s.split('<bu-core2d:Building ')[1:]:
    m = re.search(r'numberOfFloorsAboveGround[^>]*>([^<]*)<', bb); fl = int(m.group(1)) if m and m.group(1).strip() else 0
    u = re.search(r'currentUse xlink:title="([^"]*)"', bb); u = u.group(1).strip()[:3] if u else ''
    y0 = re.search(r'dateOfConstruction>.*?<bu-base:end>(\d{4})', bb, re.S); y0 = int(y0.group(1)) if y0 else 0
    for pl in re.findall(r'<gml:exterior>.*?<gml:posList>([^<]*)<', bb, re.S)[:1]:
        vv = list(map(float, pl.split())); pp = []
        for k in range(0, len(vv), 2): pp += [X(vv[k + 1]), Y(vv[k])]
        xs_ = pp[0::2]; ys_ = pp[1::2]
        if max(xs_) < X0 or min(xs_) > X0 + W or max(ys_) < Y0 or min(ys_) > Y0 + H: continue
        cat.append({'f': fl, 'u': u, 'y': y0, 'p': pp})
json.dump({'src': 'Catastro de Bizkaia, Diputación Foral de Bizkaia (INSPIRE Edificios, CC BY 4.0)', 'b': cat}, open(f'data/{Z}_catastro.json', 'w'), separators=(',', ':'))
print('catastro', len(cat))

# ---------------- Ortofoto ----------------
tiles = {}
for fn in glob.glob('/tmp/z/orto_*_*.jpg'):
    i, j = map(int, re.findall(r'orto_(\d)_(\d)', fn)[0]); tiles[(i, j)] = Image.open(fn).convert('RGB')
tw, th = tiles[(0, 0)].size; ni = max(i for i, j in tiles) + 1; nj = max(j for i, j in tiles) + 1
full = Image.new('RGB', (tw * ni, th * nj))
for (i, j), im in tiles.items(): full.paste(im, (i * tw, (nj - 1 - j) * th))
full.thumbnail((4096, 4096), Image.LANCZOS); full.save(f'textures/{Z}_orto.jpg', quality=82)
o = np.asarray(full).astype(float); OH, OW = o.shape[:2]

# ---------------- Árboles (LiDAR + verde en la ortofoto) ----------------
mask = Image.new('L', (GX, GY), 0); d = ImageDraw.Draw(mask)
for pp in [q['p'] for q in polys if q['k'] == 'b'] + [c['p'] for c in cat]:
    d.polygon([((pp[k] - X0) / S, (pp[k + 1] - Y0) / S) for k in range(0, len(pp), 2)], fill=255)
hgrid = cm.astype(float) / 100
bm = ndimage.binary_dilation(np.array(mask) > 0, iterations=2) | ndimage.binary_dilation(b > 0, iterations=1)
veg = (hgrid > 3) & (hgrid < 35) & ~bm
hs = ndimage.gaussian_filter(np.where(veg, hgrid, 0), 1.0)
pk = veg & (hs == ndimage.maximum_filter(hs, size=7)) & (hs > 3)
T = []
for yy, xx in zip(*np.nonzero(pk)):
    x = X0 + (xx + .5) * S; y = Y0 + (yy + .5) * S; Xo, Yo = min(OW - 1, int((x - X0) / W * OW)), min(OH - 1, int((y - Y0) / H * OH))
    r_, g_, b_ = o[max(0, Yo - 3):Yo + 4, max(0, Xo - 3):Xo + 4].reshape(-1, 3).mean(0)
    if g_ >= r_ * .97 and g_ >= b_ * .95: T.append([round(x, 1), round(y, 1), round(float(hgrid[yy, xx]), 1)])
json.dump({'src': 'LiDAR 2017, Gobierno Vasco', 't': T}, open(f'data/{Z}_arboles.json', 'w'), separators=(',', ':'))
print('árboles', len(T))

sky = []
try:  # elementos que solo tenía el mapa antiguo de Ametzola (mismo marco): estación, lucernarios y puntos de interés
    A = json.load(open('data/ametzola.json'))
    if abs(LAR - 43.257836) < 1e-6 and abs(LOR + 2.9463081) < 1e-6:
        polys += [q for q in A['polys'] if q['k'] == 'st']; sky = A['sky']
        have = {q['n'] for q in pois}; pois += [q for q in A['pois'] if q['n'] not in have]
except Exception as e: print('sin Ametzola antiguo', e)
json.dump({'W': W, 'H': H, 'S': S, 'X0': X0, 'Y0': Y0, 'geo': {'lat0': LAR, 'lon0': LOR, 'kx': KX, 'ky': KY}, 'nodes': nodes, 'roads': roads, 'paths': paths, 'polys': polys,
           'tram': tram, 'sky': sky, 'pois': pois, 'ele': {'GX': EX, 'GY': EY, 'u': .1, 'src': 'LiDAR 2017 Gobierno Vasco', 'v': ele}},
          open(f'data/{Z}.json', 'w'), separators=(',', ':'))
print('ok', Z)
