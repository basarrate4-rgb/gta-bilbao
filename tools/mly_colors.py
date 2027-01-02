"""Color real de la fachada de cada edificio a partir de fotos de Mapillary (CC BY-SA 4.0).
Para cada fachada busca fotos tomadas delante (10-60 m), proyecta un punto a la altura del 2º piso
en la imagen con la posición y orientación de la cámara, y toma el color mediano del entorno.
Salida: data/bilbao_fachadas.json  [[cx, cy, r, g, b, n_fotos], ...]  (cx, cy = centroide en coordenadas del juego)"""
import os, json, math, io, time, urllib.request, urllib.parse, collections
import numpy as np
from PIL import Image
T = os.environ['MLY']
LAR, LOR, KX, KY, S = 43.257836, -2.9463081, 283797, 386890, 3.5
M = json.load(open('data/raw/mapillary/bilbao.json'))['data']
imgs = []
for x in M:
    if x.get('camera_type') not in ('perspective', None) or x.get('is_pano'): continue
    g = (x.get('computed_geometry') or x['geometry'])['coordinates']
    a = x.get('computed_compass_angle', x.get('compass_angle'))
    if a is None: continue
    imgs.append({'id': x['id'], 'x': (g[0] - LOR) * KX, 'y': (LAR - g[1]) * KY, 'a': a})
G = collections.defaultdict(list)
for i in imgs: G[(int(i['x'] // 150), int(i['y'] // 150))].append(i)
def inp(x, y, p):
    c = False; n = len(p) // 2
    for i in range(n):
        ax, ay = p[2 * i], p[2 * i + 1]; bx, by = p[(2 * i + 2) % (2 * n)], p[(2 * i + 3) % (2 * n)]
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: c = not c
    return c
D = json.load(open('data/bilbao.json')); C = json.load(open('data/bilbao_catastro.json'))['b']
polys = [c['p'] for c in C] + [q['p'] for q in D['polys'] if q['k'] == 'b']
FOC = 0.85  # focal normalizada típica de cámaras de salpicadero si la foto no trae parámetros
jobs = collections.defaultdict(list)  # id imagen -> [(idx edificio, ángulo relativo, elevación)]
for bi, p in enumerate(polys):
    cand = []
    for k in range(0, len(p) - 2, 2):
        ax, ay, bx, by = p[k], p[k + 1], p[k + 2], p[k + 3]; L = math.hypot(bx - ax, by - ay)
        if L < 21: continue
        mx, my = (ax + bx) / 2, (ay + by) / 2; nx, ny = (by - ay) / L, -(bx - ax) / L
        if inp(mx + nx * 3, my + ny * 3, p): nx, ny = -nx, -ny
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for im in G.get((int(mx // 150) + dx, int(my // 150) + dy), []):
                    vx, vy = im['x'] - mx, im['y'] - my; d = math.hypot(vx, vy) / S
                    if d < 8 or d > 45 or (vx * nx + vy * ny) / S < 4: continue
                    az = math.degrees(math.atan2(mx - im['x'], -(my - im['y']))) % 360
                    rel = (az - im['a'] + 180) % 360 - 180
                    if abs(rel) > 38: continue
                    elev = math.degrees(math.atan2(5.5, d))
                    facing = abs((vx * nx + vy * ny) / math.hypot(vx, vy))  # 1 = de frente
                    cand.append((facing - abs(rel) / 90, im['id'], rel, elev))
    cand.sort(reverse=True)
    for sc, iid, rel, elev in cand[:3]: jobs[iid].append((bi, rel, elev))
ids = list(jobs)[:6000]
print('fotos necesarias', len(jobs), 'usadas', len(ids))
urls = {}
for k in range(0, len(ids), 50):
    q = urllib.parse.urlencode({'access_token': T, 'ids': ','.join(ids[k:k + 50]), 'fields': 'thumb_1024_url,camera_parameters'})
    try:
        r = json.load(urllib.request.urlopen('https://graph.mapillary.com/?' + q, timeout=60))
        for iid, v in r.items(): urls[iid] = v
    except Exception as e: print('fallo urls', e)
col = collections.defaultdict(list)
for n, iid in enumerate(ids):
    v = urls.get(iid)
    if not v or 'thumb_1024_url' not in v: continue
    try: im = Image.open(io.BytesIO(urllib.request.urlopen(v['thumb_1024_url'], timeout=30).read())).convert('RGB')
    except Exception: continue
    a = np.asarray(im).astype(float); H, W = a.shape[:2]
    if a.mean() < 70: continue  # de noche
    f = (v.get('camera_parameters') or [FOC])[0] or FOC
    for bi, rel, elev in jobs[iid]:
        px = W / 2 + f * max(W, H) * math.tan(math.radians(rel))
        py = H / 2 - f * max(W, H) * math.tan(math.radians(elev)) / math.cos(math.radians(rel))
        if not (12 < px < W - 12 and 12 < py < H * .55): continue
        patch = a[int(py) - 10:int(py) + 10, int(px) - 10:int(px) + 10].reshape(-1, 3)
        r, g, b = np.median(patch, 0); mx_, mn = max(r, g, b), min(r, g, b)
        if mx_ < 45: continue                      # sombra
        if b > r * 1.08 and b > g and mx_ > 150: continue   # cielo
        if g > r * 1.05 and g > b * 1.05: continue  # árboles
        col[bi].append((r, g, b))
    if n % 300 == 0: print(n, len(col))
out = []
for bi, cs in col.items():
    p = polys[bi]; xs, ys = p[0::2], p[1::2]
    r, g, b = np.median(np.array(cs), 0)
    out.append([round(sum(xs) / len(xs), 1), round(sum(ys) / len(ys), 1), int(r), int(g), int(b), len(cs)])
json.dump({'src': 'Colores de fachada medidos en fotos de Mapillary (CC BY-SA 4.0), © colaboradores de Mapillary', 'b': out}, open('data/bilbao_fachadas.json', 'w'), separators=(',', ':'))
print('edificios con color', len(out))
