"""Líneas de Bilbobus desde OpenStreetMap (relaciones route=bus) -> data/bilbobus.json en coordenadas del juego."""
import json, sys, osmium
LAR, LOR, KX, KY = 43.257836, -2.9463081, 283797, 386890
X = lambda lon: round((lon - LOR) * KX, 1); Y = lambda lat: round((LAR - lat) * KY, 1)
D = json.load(open('data/bilbao.json')); X0, Y0, W, H = D['X0'], D['Y0'], D['W'], D['H']
inside = lambda x, y: X0 - 200 < x < X0 + W + 200 and Y0 - 200 < y < Y0 + H + 200
pbf = sys.argv[1]
rels = []
class R(osmium.SimpleHandler):
    def relation(self, r):
        t = {k: v for k, v in r.tags}
        if t.get('route') != 'bus': return
        net = (t.get('network', '') + ' ' + t.get('operator', '') + ' ' + t.get('name', '')).lower()
        if 'bilbobus' not in net: return
        rels.append({'ref': t.get('ref', ''), 'name': t.get('name', ''), 'colour': t.get('colour', '#d7262b'),
                     'members': [(m.type, m.ref, m.role) for m in r.members]})
R().apply_file(pbf)
wids = {m[1] for r in rels for m in r['members'] if m[0] == 'w'}
nids = {m[1] for r in rels for m in r['members'] if m[0] == 'n'}
ways, nodes = {}, {}
class G(osmium.SimpleHandler):
    def node(self, n):
        if n.id in nids: nodes[n.id] = (n.location.lon, n.location.lat, dict(n.tags).get('name', ''))
    def way(self, w):
        if w.id in wids:
            try: ways[w.id] = [(n.lon, n.lat, n.ref) for n in w.nodes]
            except Exception: pass
G().apply_file(pbf, locations=True)
out = []
for r in rels:
    seq = []
    for t, ref, role in r['members']:
        if t != 'w' or role not in ('', 'forward', 'backward') or ref not in ways: continue
        w = ways[ref]
        if not seq: seq = list(w); continue
        a, b = seq[-1][2], seq[0][2]
        if w[0][2] == a: seq += w[1:]
        elif w[-1][2] == a: seq += w[::-1][1:]
        elif len(seq) == len(ways.get(ref, [])) or w[-1][2] == b or w[0][2] == b:
            if w[-1][2] == seq[0][2]: seq = w[:-1] + seq
            elif w[0][2] == seq[0][2]: seq = w[::-1][:-1] + seq
            else: seq += w
        else: seq += w
    path = [(X(lo), Y(la)) for lo, la, _ in seq]
    stops = [(X(nodes[ref][0]), Y(nodes[ref][1]), nodes[ref][2]) for t, ref, role in r['members'] if t == 'n' and ref in nodes and role.startswith(('stop', 'platform'))]
    pin = [p for p in path if inside(*p)]
    if len(pin) < 10: continue
    out.append({'ref': r['ref'], 'name': r['name'], 'colour': r['colour'], 'path': [v for p in path for v in p], 'stops': [[x, y, n] for x, y, n in stops if inside(x, y)]})
print(len(rels), 'relaciones Bilbobus;', len(out), 'pasan por el mapa:', sorted({o['ref'] for o in out}))
json.dump({'src': 'Líneas de Bilbobus: © colaboradores de OpenStreetMap (ODbL)', 'lines': out}, open('data/bilbobus.json', 'w'), separators=(',', ':'), ensure_ascii=False)
