# Prepara il plastico del quartiere: site/modelli/mappa.json
#
#   python3 -I strumenti/mappa.py CARTELLA --scarica      prende i dati da OpenStreetMap e li lascia in CARTELLA
#   python3 -I strumenti/mappa.py CARTELLA [altezze.json]  costruisce il modello
#
# Servono shapely, mapbox_earcut e numpy (se stanno in una cartella a parte: LIBRERIE=/percorso).
# Dati: OpenStreetMap (ODbL). Il civico è quello dell'archivio nazionale ANNCSU (CC BY 4.0).
# altezze.json è facoltativo: { "id della linea OSM": metri }, dalla colonna height degli edifici di Overture Maps (ODbL).
# Dove nessuno dichiara l'altezza la si stima dai palazzi vicini di misura simile.
import base64, collections, glob, heapq, json, math, os, sys, urllib.request, zlib

if os.environ.get('LIBRERIE'): sys.path.insert(0, os.environ['LIBRERIE'])
import mapbox_earcut as earcut
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import linemerge, polygonize, unary_union

QUI = os.path.dirname(os.path.abspath(__file__))
USCITA = os.path.join(QUI, '..', 'site', 'modelli', 'mappa.json')

# ------------------------------------------------------------------ cosa si vede
NEGOZIO = (41.811447, 12.44421)          # Via Padre Angelo Paoli 78
PALAZZO = 419899074                      # l'edificio del negozio (linea OSM)
VIA = 'Via Padre Angelo Paoli'
FERMATA = 'Tor di Valle'
CAMPO = (-1400, -480, 1100, 520)         # metri attorno al negozio, dopo la rotazione
ALZO = 1.35                              # i palazzi un po' più alti del vero, come nei plastici
OMBRA = (0.770, 0.194)                   # dove cade l'ombra di un metro di altezza (dalla luce della parete, vedi js/mappa.js)
LARGHE = {'motorway': 13, 'trunk': 12, 'primary': 11, 'secondary': 11, 'tertiary': 9, 'residential': 7, 'unclassified': 7, 'living_street': 6, 'pedestrian': 5, 'service': 3.6, 'track': 2.6, 'cycleway': 2.2, 'footway': 1.8, 'path': 1.6, 'steps': 2}
VISTE = {0: (1.45, (-400, -58, 560, 98)), 1: (0.66, (-1040, -190, 110, 165))}  # da vicino e da lontano: pixel per metro, metri che si vedono
SCRITTE = [  # nome, dove la si vorrebbe (in metri), quando si vede: 0 da vicino, 1 da lontano
    (VIA, (75, 5), 0), ('Viale Don Pasquino Borghi', (-20, -73), 0), ('Parco Adelaide Coari', (-190, 20), 0), ('Parco Adelaide Coari', (-190, 60), 1),
]

KX, KY = 111320 * math.cos(math.radians(NEGOZIO[0])), 111070


def scarica(cartella):
    os.makedirs(cartella, exist_ok=True)
    pezzi = ['12.4280,41.8160,12.4445,41.8230', '12.4445,41.8160,12.4600,41.8230', '12.4280,41.8050,12.4360,41.8160', '12.4360,41.8050,12.4530,41.8160', '12.4530,41.8050,12.4620,41.8160', '12.4330,41.7980,12.4560,41.8050']
    for i, r in enumerate(pezzi):
        q = urllib.request.Request(f'https://api.openstreetmap.org/api/0.6/map.json?bbox={r}', headers={'User-Agent': 'generic map client'})
        with urllib.request.urlopen(q, timeout=60) as s, open(os.path.join(cartella, f'osm-{i}.json'), 'wb') as f: f.write(s.read())
        print('osm', i + 1, 'di', len(pezzi))


def leggi(cartella):
    n, w, r = {}, {}, {}
    for f in sorted(glob.glob(os.path.join(cartella, 'osm*.json'))):
        for e in json.load(open(f))['elements']: {'node': n, 'way': w, 'relation': r}[e['type']][e['id']] = e
    return n, w, r


def triangoli(g):
    """poligoni (anche con buchi) -> vertici e indici"""
    v, t = [], []
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon' or p.area < 0.5: continue
        anelli = [np.array(a.coords[:-1]) for a in (p.exterior, *p.interiors)]; tutti = np.vstack(anelli); fine = np.cumsum([len(a) for a in anelli]).astype(np.uint32)
        i = earcut.triangulate_float64(tutti, fine); t.extend(int(x) + len(v) for x in i); v.extend(map(tuple, tutti))
    return v, t


def colonna(tipo, valori, colonne):
    """la stessa forma che js/dati.js sa leggere: differenze successive, byte bassi e alti separati"""
    T = np.dtype(tipo); a = np.asarray(valori).reshape(-1, colonne).astype(np.int64); d = np.diff(a, axis=0, prepend=0).T.reshape(-1) & ((1 << (8 * T.itemsize)) - 1)
    return b''.join(((d >> (8 * b)) & 255).astype(np.uint8).tobytes() for b in range(T.itemsize)), a.shape[0]


def costruisci(cartella, altezze):
    N, W, R = leggi(cartella)
    piano = lambda la, lo: ((lo - NEGOZIO[1]) * KX, (la - NEGOZIO[0]) * KY)
    fermata = next(n for n in N.values() if n.get('tags', {}).get('railway') == 'station' and n['tags'].get('name') == FERMATA)
    # la fermata a sinistra e il negozio al centro: così la strada a piedi corre lungo la fascia
    sx, sy = piano(fermata['lat'], fermata['lon']); lungo = math.hypot(sx, sy); ex, ey = -sx / lungo, -sy / lungo
    gira = lambda p: (p[0] * ex + p[1] * ey, -p[0] * ey + p[1] * ex)
    P = {i: gira(piano(n['lat'], n['lon'])) for i, n in N.items()}
    linea = lambda w: [P[i] for i in w['nodes'] if i in P]
    campo = box(*CAMPO); largo = campo.buffer(60)

    def area(e):
        if e['type'] == 'way':
            q = linea(e)
            if len(q) < 4 or e['nodes'][0] != e['nodes'][-1]: return None
            g = Polygon(q)
        else:
            parti = {'outer': [], 'inner': []}
            for m in e['members']:
                if m['type'] == 'way' and m['ref'] in W and len(q := linea(W[m['ref']])) > 1: parti['inner' if m['role'] == 'inner' else 'outer'].append(LineString(q))
            fuori = unary_union(list(polygonize(parti['outer']))); dentro = unary_union(list(polygonize(parti['inner']))) if parti['inner'] else None
            g = fuori.difference(dentro) if dentro is not None else fuori
        g = g.buffer(0); return None if g.is_empty else g

    # -------------------------------------------------------------- palazzi
    case = []
    for e in [*W.values(), *R.values()]:
        t = e.get('tags', {})
        if t.get('building', 'no') in ('no',) or t.get('location') == 'underground': continue
        g = area(e)
        if g is None or not campo.contains(g.centroid) or g.area < 25: continue
        h = None
        for k, f in (('height', 1), ('building:levels', 3.1)):
            try: h = h or float(str(t[k]).replace('m', '').replace(',', '.').strip()) * f + (0.8 if f > 1 else 0)
            except (KeyError, ValueError): pass
        h = h or altezze.get(str(e['id']))
        if t['building'] in ('roof', 'carport', 'garage', 'garages', 'shed', 'service', 'kiosk'): h = min(h or 4, 5)
        case.append({'id': e['id'], 'g': g, 'h': h, 'a': g.area, 'c': g.centroid})
    note = [c for c in case if c['h']]
    for c in case:
        if c['h']: c['nota'] = True; continue
        simili = [q for q in note if 0.4 < q['a'] / c['a'] < 2.5] or note; vicini = sorted(simili, key=lambda q: q['c'].distance(c['c']))[:7]; c['h'] = float(np.median([q['h'] for q in vicini])); c['nota'] = False
    mio = next(c for c in case if c['id'] == PALAZZO)
    print('palazzi', len(case), 'altezza dichiarata', len(note), '| negozio', round(mio['h'], 1), 'm, dichiarata' if mio['nota'] else 'm, stimata', '| il civico cade a', round(Point(0, 0).distance(mio['g']), 1), 'm dal palazzo')

    def solido(lista):
        v, t, centri = [], [], []
        for c in lista:
            g = c['g'].simplify(0.25); z = c['h'] * ALZO
            for p in getattr(g, 'geoms', [g]):
                for a in (p.exterior, *p.interiors):  # facciate, con vertici propri: la luce le separa
                    q = list(a.coords); senso = a.is_ccw == (a is p.exterior)
                    if not senso: q.reverse()
                    for (x0, y0), (x1, y1) in zip(q, q[1:]):
                        b = len(v); v += [(x0, y0, 0), (x1, y1, 0), (x1, y1, z), (x0, y0, z)]; t += [b, b + 1, b + 2, b, b + 2, b + 3]
            b = len(v); vt, ix = triangoli(g); v += [(x, y, z) for x, y in vt]; t += [i + b for i in ix]
            centri += [(c['c'].x, c['c'].y)] * (len(v) - len(centri))
        return v, t, centri

    # -------------------------------------------------------------- ombre: la sagoma trascinata lungo la luce
    def strascico(c):
        g = c['g'].simplify(0.25); dx, dy = OMBRA[0] * c['h'] * ALZO, OMBRA[1] * c['h'] * ALZO; pezzi = [g, affinity.translate(g, dx, dy)]
        for p in getattr(g, 'geoms', [g]):
            for a in (p.exterior, *p.interiors):
                for (x0, y0), (x1, y1) in zip(a.coords, a.coords[1:]):
                    q = Polygon([(x0, y0), (x1, y1), (x1 + dx, y1 + dy), (x0 + dx, y0 + dy)])
                    if q.area > 1e-3: pezzi.append(q.buffer(0))
        return unary_union(pezzi)
    piante = unary_union([c['g'].simplify(0.25) for c in case])
    ombre = unary_union([strascico(c) for c in case]).difference(piante.buffer(-0.3)).simplify(0.2)

    # -------------------------------------------------------------- strade, sentieri, ferrovia, verde
    strade, sentieri, ferro, verde = [], [], [], []
    for w in W.values():
        t = w.get('tags', {}); q = linea(w)
        if len(q) < 2 or t.get('tunnel') in ('yes', 'building_passage') or t.get('area') == 'yes': continue
        l = LineString(q)
        if not l.intersects(largo): continue
        k = (t.get('highway') or '').replace('_link', '')
        if k in LARGHE: (sentieri if LARGHE[k] < 3 else strade).append(l.buffer(LARGHE[k] / 2, quad_segs=3))
        if t.get('railway') in ('subway', 'rail', 'light_rail'): ferro.append(l.buffer(1.5, quad_segs=2))
    for e in [*W.values(), *R.values()]:
        t = e.get('tags', {})
        if t.get('leisure') in ('park', 'garden', 'pitch', 'playground', 'dog_park') or t.get('landuse') in ('grass', 'forest', 'meadow', 'village_green', 'recreation_ground') or t.get('natural') in ('wood', 'scrub', 'grassland'):
            g = area(e)
            if g is not None and g.intersects(campo): verde.append(g)
    strade = unary_union(strade).intersection(campo).simplify(0.2); sentieri = unary_union(sentieri).intersection(campo).difference(strade).simplify(0.2)
    ferro = unary_union(ferro).intersection(campo).simplify(0.2); verde = unary_union(verde).intersection(campo).difference(strade).simplify(0.5)

    # -------------------------------------------------------------- a piedi dalla fermata
    rete = collections.defaultdict(list)
    for w in W.values():
        t = w.get('tags', {}); k = t.get('highway')
        if not k or k.replace('_link', '') in ('motorway', 'trunk', 'construction', 'proposed') or t.get('foot') == 'no' or t.get('access') in ('private', 'no') and t.get('foot') not in ('yes', 'designated'): continue
        q = [i for i in w['nodes'] if i in P]
        for a, b in zip(q, q[1:]): d = math.dist(P[a], P[b]); rete[a].append((b, d)); rete[b].append((a, d))
    via = next(w for w in W.values() if w.get('tags', {}).get('name') == VIA); arrivo = min(via['nodes'], key=lambda i: math.hypot(*P[i])); S = P[fermata['id']]
    quanto, prima, coda = {arrivo: 0}, {}, [(0, arrivo)]
    while coda:
        d, a = heapq.heappop(coda)
        if d > quanto[a]: continue
        for b, l in rete[a]:
            if d + l < quanto.get(b, 1e9): quanto[b] = d + l; prima[b] = a; heapq.heappush(coda, (d + l, b))
    parte = min((i for i in quanto if math.dist(P[i], S) < 45), key=lambda i: quanto[i] + math.dist(P[i], S)); passi = [S, P[parte]]; i = parte
    while i != arrivo: i = prima[i]; passi.append(P[i])
    passi = list(LineString([*passi, (0, 0)]).simplify(0.8).coords); metri = sum(math.dist(a, b) for a, b in zip(passi, passi[1:])); print('a piedi dalla fermata', round(metri), 'm')

    # -------------------------------------------------------------- scritte stese lungo le strade
    # la tavola è alzata di 40 gradi: un palazzo alto z copre quello che gli sta dietro per z / tan(40)
    copre = unary_union([affinity.translate(c['g'], 0, c['h'] * ALZO * 1.19 * k / 4) for c in case for k in range(5)]); passata = LineString(passi).buffer(9); mie = mio['g'].bounds
    scritte, messe = [], []
    for nome, dove, quando in SCRITTE:
        s, vista = VISTE[quando]; vista = box(*vista); lunga, alta = len(nome) * 7.4 / s, 16 / s; vieti = [(copre, 3), (ombre, 0.5), (unary_union(messe) if messe else Point(9e4, 0).buffer(1), 9)]
        vieti.append((passata, 5) if quando else (unary_union([box(mie[0] - 4, mie[1] - 2, mie[2] + 2, 34), box(0, 34, 130, 105)]), 3))  # la strada disegnata, o il cartellino del negozio
        vie = [LineString(q) for w in W.values() if w.get('tags', {}).get('name', '').lower() == nome.lower() and 'highway' in w['tags'] and len(q := linea(w)) > 1]
        unite = unary_union(vie) if vie else None; unite = linemerge(unite) if unite is not None and unite.geom_type == 'MultiLineString' else unite; posti = []
        for l in getattr(unite, 'geoms', [unite] if unite else []):
            for d in np.arange(0, l.length + 1, 5):
                c = l.interpolate(d); a, b = l.interpolate(max(0, d - lunga / 2)), l.interpolate(min(l.length, d + lunga / 2))
                if a.distance(b) < 12: continue
                g = (math.degrees(math.atan2(b.y - a.y, b.x - a.x)) + 90) % 180 - 90; mezzo = LineString([a, b]).interpolate(0.5, normalized=True); posti.append((mezzo.x, mezzo.y, g, mezzo.distance(c) / alta + max(0, 0.6 * lunga - a.distance(b)) / 30))
        if not vie: posti = [(x, y, 0, 0) for x in range(dove[0] - 120, dove[0] + 121, 8) for y in range(dove[1] - 50, dove[1] + 51, 6)]  # un parco: attorno al punto
        def voto(q):
            r = affinity.translate(affinity.rotate(box(-lunga / 2, -alta / 2, lunga / 2, alta / 2), q[2], origin=(0, 0)), q[0], q[1]); return sum(r.intersection(z).area / r.area * k for z, k in vieti) + r.difference(vista).area / r.area * 9 + q[3] * 0.6 + math.dist(q[:2], dove) / 900 + (q[2] / 45) ** 2
        if not posti: print('non trovata sulla mappa:', nome); continue
        q = min(posti, key=voto); r = affinity.translate(affinity.rotate(box(-lunga / 2, -alta / 2, lunga / 2, alta / 2), q[2], origin=(0, 0)), q[0], q[1]); coperta = max(r.intersection(copre).area, r.difference(vista).area) / r.area; print(f'  {nome}: {voto(q):.2f}, coperta o fuori al {coperta:.0%}')
        if coperta < 0.2 and abs(q[2]) < 60: messe.append(r); scritte.append([nome, round(float(q[0]), 1), round(float(q[1]), 1), round(float(q[2]), 1), quando])

    # -------------------------------------------------------------- file
    colonne, dati = {}, b''
    def metti(nome, tipo, valori, c):
        nonlocal dati; b, righe = colonna(tipo, valori, c); colonne[nome] = [tipo, righe, c, len(dati), len(b)]; dati += b
    for nome, (v, t) in {'verde': triangoli(verde), 'sentieri': triangoli(sentieri), 'strade': triangoli(strade), 'ferro': triangoli(ferro), 'ombre': triangoli(ombre.intersection(campo))}.items():
        metti(nome, 'int16', np.round(np.array(v) * 10), 2); metti(nome + '_t', 'uint32', t, 1); print(nome, len(v), 'vertici', len(t) // 3, 'triangoli')
    for nome, lista in (('palazzi', [c for c in case if c is not mio]), ('negozio', [mio])):
        v, t, centri = solido(lista); metti(nome, 'int16', np.round(np.array(v) * 10), 3); metti(nome + '_c', 'int16', np.round(np.array(centri) * 10), 2); metti(nome + '_t', 'uint32', t, 1); print(nome, len(v), 'vertici', len(t) // 3, 'triangoli')
    q = mio['g'].bounds
    meta = {'campo': CAMPO, 'nord': round(math.degrees(math.atan2(ex, ey)) - 90, 1), 'palazzo': [round(x, 1) for x in q] + [round(mio['h'] * ALZO, 1)], 'fermata': [round(x, 1) for x in S], 'percorso': [[round(x, 1), round(y, 1)] for x, y in passi], 'metri': round(metri), 'scritte': scritte}
    z = zlib.compressobj(9, zlib.DEFLATED, -15); dati = z.compress(dati) + z.flush()
    json.dump({'meta': meta, 'colonne': colonne, 'dati': base64.b64encode(dati).decode()}, open(USCITA, 'w'), ensure_ascii=False, separators=(',', ':')); print(os.path.normpath(USCITA), os.path.getsize(USCITA) // 1024, 'KB', '| nord', meta['nord'], '| scritte', scritte)


if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit(__doc__ or 'Uso: mappa.py CARTELLA [--scarica | altezze.json]')
    if '--scarica' in sys.argv: scarica(sys.argv[1])
    else: costruisci(sys.argv[1], json.load(open(sys.argv[2])) if len(sys.argv) > 2 else {})
