# -*- coding: utf-8 -*-
"""Gera os tabuleiros do Rio do Foragido: geometria, grafo, variantes, JSON e mapas (SVG/PNG).

Uso:  python3 build_board.py --bairros Limite_de_Bairros.geojson --municipios geojs-33-mun.json --out ../
"""
import argparse, json, math, os, random, subprocess, hashlib
from collections import defaultdict, deque

import numpy as np
from scipy.spatial import Delaunay
from shapely.geometry import shape, Polygon, MultiPolygon, LineString, Point, box, MultiLineString
from shapely.ops import unary_union
from shapely import affinity

import rio_data as D
import art as A

# ------------------------------------------------------------------ projeção
LON0, LON1, LAT1, LAT0 = -43.43, -43.03, -22.79, -23.035
KX = 3000 / (LON1 - LON0)
KY = KX / math.cos(math.radians(22.92))
WORLD_W, WORLD_H = 3000, round((LAT1 - LAT0) * KY)


def P(lon, lat):
    return ((lon - LON0) * KX, (LAT1 - lat) * KY)


def proj_geom(g):
    return affinity.affine_transform(g, [KX, 0, 0, -KY, -LON0 * KX, LAT1 * KY])


def chaikin(pts, it=3, closed=True):
    pts = list(pts)
    for _ in range(it):
        out = []
        n = len(pts)
        rng = range(n) if closed else range(n - 1)
        for i in rng:
            a, b = pts[i], pts[(i + 1) % n]
            out.append((0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]))
            out.append((0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]))
        if not closed:
            out = [pts[0]] + out + [pts[-1]]
        pts = out
    return pts


def hand_poly(lonlat, it=3, wobble=0.0, seed=0):
    pts = [P(*p) for p in lonlat]
    if wobble:
        rnd = random.Random(seed)
        dense = []
        for i in range(len(pts)):
            a, b = pts[i], pts[(i + 1) % len(pts)]
            for t in (0, 0.33, 0.66):
                dense.append((a[0] + (b[0] - a[0]) * t + rnd.uniform(-wobble, wobble),
                              a[1] + (b[1] - a[1]) * t + rnd.uniform(-wobble, wobble)))
        pts = dense
    return Polygon(chaikin(pts, it)).buffer(0)


def polys(g):
    if g.is_empty:
        return []
    if g.geom_type == "Polygon":
        return [g]
    if hasattr(g, "geoms"):
        out = []
        for x in g.geoms:
            out += polys(x)
        return out
    return []


def lines(g):
    if g.is_empty:
        return []
    if g.geom_type == "LineString":
        return [g]
    if hasattr(g, "geoms"):
        out = []
        for x in g.geoms:
            out += lines(x)
        return out
    return []


def path_d(g, prec=1):
    f = f"{{:.{prec}f}}"
    parts = []
    for p in polys(g):
        for ring in [p.exterior] + list(p.interiors):
            c = list(ring.coords)
            parts.append("M" + " L".join(f.format(x) + "," + f.format(y) for x, y in c) + "Z")
    return "".join(parts)


def line_d(ls_list, prec=1):
    f = f"{{:.{prec}f}}"
    return "".join("M" + " L".join(f.format(x) + "," + f.format(y) for x, y in l.coords) for l in ls_list)


# ------------------------------------------------------------------ geografia
def build_geo(bairros_path, mun_path):
    d = json.load(open(bairros_path))
    bairros = []
    for f in d["features"]:
        g = proj_geom(shape(f["geometry"]).buffer(0))
        bairros.append((f["properties"]["nome"].strip(), f["properties"].get("rp", ""), g))
    rio = unary_union([b[2] for b in bairros]).buffer(1.5).buffer(-1.5)
    m = json.load(open(mun_path))
    others = []
    for f in m["features"]:
        if f["properties"]["name"] in ("Niterói", "São Gonçalo", "Duque de Caxias", "São João de Meriti", "Nilópolis",
                                       "Mesquita", "Nova Iguaçu", "Magé", "Belford Roxo", "Itaboraí", "Maricá"):
            g = shape(f["geometry"])
            for p in polys(g):
                pts = chaikin([P(*c) for c in p.exterior.coords[:-1]], 3)
                others.append((f["properties"]["name"], Polygon(pts).buffer(0)))
    other_land = unary_union([o[1] for o in others]).difference(rio.buffer(2))
    world = box(-200, -200, WORLD_W + 200, WORLD_H + 200)
    lagoons = {k: hand_poly(v, 3, wobble=2.5, seed=i) for i, (k, v) in enumerate(D.LAGOONS.items())}
    lagoon_u = unary_union(list(lagoons.values()))
    land = unary_union([rio, other_land]).intersection(world).difference(lagoon_u)
    land = unary_union([p for p in polys(land) if p.area > 6])
    sea = world.difference(unary_union([rio, other_land]))
    water = unary_union([sea, lagoon_u])
    mountains = {k: hand_poly(v, 4, wobble=9, seed=100 + i).intersection(land) for i, (k, v) in enumerate(D.MOUNTAINS.items())}
    mount_u = unary_union(list(mountains.values()))
    rocks = {k: Point(*P(*c)).buffer(r * KX).intersection(land.buffer(3)) for k, (c, r) in D.ROCKS.items()}
    parks = {k: hand_poly(v, 3).intersection(land) for k, v in D.PARKS.items()}
    beach_zone = unary_union([box(*P(a, d_), *P(c, b_)) if False else
                              box(min(P(a, b_)[0], P(c, d_)[0]), min(P(a, b_)[1], P(c, d_)[1]),
                                  max(P(a, b_)[0], P(c, d_)[0]), max(P(a, b_)[1], P(c, d_)[1]))
                              for a, b_, c, d_ in D.BEACHES])
    shore = land.boundary.buffer(7).intersection(land).intersection(beach_zone).difference(lagoon_u.buffer(8))
    shore = shore.difference(mount_u).difference(unary_union(list(rocks.values())))
    return dict(bairros=bairros, others=others, land=land, sea=sea, water=water, lagoons=lagoons, lagoon_u=lagoon_u,
                mountains=mountains, mount_u=mount_u, rocks=rocks, parks=parks, beaches=shore,
                rio=rio, other_land=other_land)


# ------------------------------------------------------------------ grafo
def build_graph(geo):
    nodes = {}
    for key, name, lat, lon, reg, serra in D.NODES:
        x, y = P(lon, lat)
        nodes[key] = dict(key=key, name=name, lat=lat, lon=lon, region=reg, serra=serra, x=x, y=y, x0=x, y0=y)
    keys = list(nodes)
    # problemas de posição
    for k in keys:
        pt = Point(nodes[k]["x"], nodes[k]["y"])
        if not geo["land"].buffer(-2).contains(pt):
            # empurra para a terra mais próxima
            nearest = geo["land"].buffer(-6).exterior if False else None
            from shapely.ops import nearest_points
            q = nearest_points(geo["land"].buffer(-8), pt)[0]
            print(f"  ajuste: {k} fora da terra ({pt.distance(q):.0f}px)")
            nodes[k]["x"], nodes[k]["y"] = q.x, q.y
    # relaxamento: distância mínima entre estações
    MIN = 46.0
    land_in = geo["land"].buffer(-6)
    for it in range(300):
        moved = 0
        for i, a in enumerate(keys):
            for b in keys[i + 1:]:
                A, B = nodes[a], nodes[b]
                dx, dy = B["x"] - A["x"], B["y"] - A["y"]
                dd = math.hypot(dx, dy) or 0.01
                if dd < MIN:
                    push = (MIN - dd) / 2 * 0.6
                    ux, uy = dx / dd, dy / dd
                    for N, s in ((A, -1), (B, 1)):
                        nx, ny = N["x"] + s * ux * push, N["y"] + s * uy * push
                        if land_in.contains(Point(nx, ny)):
                            N["x"], N["y"] = nx, ny
                    moved += 1
        for k in keys:  # mola de volta à posição real
            N = nodes[k]
            nx, ny = N["x"] + (N["x0"] - N["x"]) * 0.02, N["y"] + (N["y0"] - N["y"]) * 0.02
            if land_in.contains(Point(nx, ny)):
                N["x"], N["y"] = nx, ny
        if moved == 0:
            break
    # ---- táxi automático: grafo de Gabriel filtrado
    free = [k for k in keys if not nodes[k]["serra"]]
    pts = np.array([[nodes[k]["x"], nodes[k]["y"]] for k in free])
    tri = Delaunay(pts)
    cand = set()
    for s in tri.simplices:
        for i in range(3):
            a, b = sorted((s[i], s[(i + 1) % 3]))
            cand.add((a, b))
    blocked = {tuple(sorted(p)) for p in D.BLOCK_TAXI}
    core = geo["mount_u"].buffer(-10)
    edges = []
    for a, b in cand:
        pa, pb = pts[a], pts[b]
        mid = (pa + pb) / 2
        r2 = ((pa - pb) ** 2).sum() / 4
        gab = all(((pts[c] - mid) ** 2).sum() >= r2 * 0.98 for c in range(len(pts)) if c not in (a, b))
        if not gab:
            continue
        L = math.dist(pa, pb)
        if L > 300:
            continue
        ln = LineString([pa, pb])
        if ln.intersection(geo["water"]).length > 5:
            continue
        if ln.intersection(core).length > 8:
            continue
        ka, kb = free[a], free[b]
        if tuple(sorted((ka, kb))) in blocked:
            continue
        edges.append((ka, kb, "taxi"))
    for a, b in D.MANUAL_TAXI:
        edges.append((a, b, "taxi"))
    # completa estações com menos de 2 ligações de táxi (áreas esparsas)
    def deg_of(k):
        return sum(1 for e in edges if e[2] == "taxi" and k in e[:2])
    taxi_lines = lambda: [LineString([(nodes[x]["x"], nodes[x]["y"]), (nodes[y]["x"], nodes[y]["y"])]) for x, y, t in edges if t == "taxi"]
    for k in sorted(free, key=deg_of):
        if deg_of(k) >= 2:
            continue
        A = nodes[k]
        cands = sorted((o_ for o_ in free if o_ != k), key=lambda o_: math.dist((A["x"], A["y"]), (nodes[o_]["x"], nodes[o_]["y"])))
        for o_ in cands:
            if deg_of(k) >= 2:
                break
            B = nodes[o_]
            if math.dist((A["x"], A["y"]), (B["x"], B["y"])) > 420:
                break
            if any(set(e[:2]) == {k, o_} for e in edges) or tuple(sorted((k, o_))) in blocked:
                continue
            ln = LineString([(A["x"], A["y"]), (B["x"], B["y"])])
            tol = 40 if A["region"] == "niteroi" else 12
            if ln.intersection(geo["water"]).length > tol:
                continue
            inside = geo["mount_u"].contains(Point(A["x"], A["y"])) or geo["mount_u"].contains(Point(B["x"], B["y"]))
            if not inside and ln.intersection(core).length > 8:
                continue
            short = LineString([ln.interpolate(0.04, normalized=True), ln.interpolate(0.96, normalized=True)])
            if any(short.crosses(t) for t in taxi_lines()):
                continue
            edges.append((k, o_, "taxi"))
    for name, seq in D.BUS_ROUTES.items():
        for a, b in zip(seq, seq[1:]):
            edges.append((a, b, "onibus"))
    for name, seq in D.METRO_LINES.items():
        for a, b in zip(seq, seq[1:]):
            edges.append((a, b, "metro"))
    for a, b in D.FERRIES:
        edges.append((a, b, "barca"))
    seen, uniq = set(), []
    for a, b, t in edges:
        assert a in nodes and b in nodes, (a, b)
        k = (tuple(sorted((a, b))), t)
        if k not in seen:
            seen.add(k)
            uniq.append((a, b, t))
    return nodes, uniq


def components(keys, edges, types=None):
    adj = defaultdict(set)
    for a, b, t in edges:
        if types is None or t in types:
            adj[a].add(b); adj[b].add(a)
    seen, comps = set(), []
    for k in keys:
        if k in seen:
            continue
        q, comp = deque([k]), []
        seen.add(k)
        while q:
            u = q.popleft(); comp.append(u)
            for v in adj[u]:
                if v not in seen:
                    seen.add(v); q.append(v)
        comps.append(comp)
    return comps


def bfs_dist(keys, edges, src):
    adj = defaultdict(set)
    for a, b, t in edges:
        if t != "barca":
            adj[a].add(b); adj[b].add(a)
    dist = {src: 0}
    q = deque([src])
    while q:
        u = q.popleft()
        for v in adj[u]:
            if v not in dist:
                dist[v] = dist[u] + 1; q.append(v)
    return dist


def make_variant(vid, cfg, nodes, edges):
    keys = [k for k in nodes if nodes[k]["region"] in cfg["regioes"]]
    ks = set(keys)
    vedges = [e for e in edges if e[0] in ks and e[1] in ks]
    # numeração: linhas de cima para baixo, esquerda→direita (serpenteando como no tabuleiro clássico)
    ys = sorted(nodes[k]["y"] for k in keys)
    band = 110
    order = sorted(keys, key=lambda k: (int(nodes[k]["y"] // band), nodes[k]["x"] * (1 if int(nodes[k]["y"] // band) % 2 == 0 else -1)))
    num = {k: i + 1 for i, k in enumerate(order)}
    # caixa de visualização
    xs = [nodes[k]["x"] for k in keys]; yy = [nodes[k]["y"] for k in keys]
    pad = 70
    x0, x1, y0, y1 = min(xs) - pad, max(xs) + pad, min(yy) - pad, max(yy) + pad
    # proporção 16:10
    w, h = x1 - x0, y1 - y0
    target = 1.6
    if w / h < target:
        nw = h * target; x0 -= (nw - w) / 2; w = nw
    else:
        nh = w / target; y0 -= (nh - h) / 2; h = nh
    vb = [round(x0, 1), round(y0, 1), round(w, 1), round(h, 1)]
    # posições iniciais: amostragem do ponto mais distante em grafo
    deg = defaultdict(int)
    for a, b, t in vedges:
        deg[a] += 1; deg[b] += 1
    pool_c = [k for k in order if deg[k] >= 3]
    n_det = cfg["peoes_detetive"] if isinstance(cfg["peoes_detetive"], int) else max(cfg["peoes_detetive"])
    want = (n_det + 1) * 3
    rnd = random.Random(7)
    starts = [rnd.choice(pool_c)]
    dists = {starts[0]: bfs_dist(keys, vedges, starts[0])}
    while len(starts) < want:
        best = max((k for k in pool_c if k not in starts),
                   key=lambda k: (min(dists[s].get(k, 99) for s in starts), rnd.random()))
        starts.append(best)
        dists[best] = bfs_dist(keys, vedges, best)
    det_pool = starts[0::2][: n_det * 2 + 2]
    fug_pool = starts[1::2]
    return dict(keys=keys, edges=vedges, num=num, viewBox=vb, det_pool=det_pool, fug_pool=fug_pool, deg=deg)


# ------------------------------------------------------------------ render
TYPE_STYLE = {
    "taxi": dict(color="#E8B200", w=3.2, dash=None, label="Táxi"),
    "onibus": dict(color="#1F6FD1", w=4.0, dash=None, label="Ônibus"),
    "metro": dict(color="#D7263D", w=5.2, dash=None, label="Metrô"),
    "barca": dict(color="#0F8F80", w=3.6, dash="12 8", label="Barca"),
}


def street_grid(geo, exclude, vb):
    clip = box(vb[0] - 20, vb[1] - 20, vb[0] + vb[2] + 20, vb[1] + vb[3] + 20)
    out_major, out_minor, infos = [], [], []
    spacing_by_rp = {"Centro": 8, "Zona Sul": 8.5, "Tijuca": 9, "Vila Isabel": 9, "Méier": 10, "Penha": 11,
                     "Ilha do Governador": 11, "Barra da Tijuca": 15, "Jacarepaguá": 13}
    areas = [(n, rp, g) for n, rp, g in geo["bairros"]]
    # Niterói e vizinhos em ladrilhos
    for name, g in geo["others"]:
        bx = g.bounds
        for tx in np.arange(bx[0], bx[2], 140):
            for ty in np.arange(bx[1], bx[3], 140):
                cell = box(tx, ty, tx + 140, ty + 140).intersection(g)
                if not cell.is_empty:
                    areas.append((name + str(tx) + str(ty), "Niterói" if name == "Niterói" else "Outros", cell))
    for name, rp, g in areas:
        if not g.intersects(clip):
            continue
        g = g.intersection(clip).difference(exclude)
        if g.is_empty:
            continue
        h = int(hashlib.md5(name.encode()).hexdigest(), 16)
        ang = (h % 90)
        sp = spacing_by_rp.get(rp, 10 if rp == "Niterói" else 12)
        if rp == "Outros":
            sp = 13
        sp *= 1.5
        infos.append((g, ang, A.style_for(rp), h))
        b = g.bounds
        cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        R = math.hypot(b[2] - b[0], b[3] - b[1]) / 2 + 5
        for k, a in enumerate((ang, ang + 90 + ((h >> 8) % 11) - 5)):
            ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
            step = sp * (1.0 if k == 0 else 1.6)
            off = ((h >> 16) % 100) / 100 * step
            t = -R + off
            while t < R:
                p0 = (cx + ca * (-R) - sa * t, cy + sa * (-R) + ca * t)
                p1 = (cx + ca * R - sa * t, cy + sa * R + ca * t)
                inter = LineString([p0, p1]).intersection(g)
                ls = lines(inter)
                idx = int((t + R) / step)
                (out_major if idx % 5 == 0 else out_minor).extend(ls)
                t += step
    return out_major, out_minor, infos


def place_labels(N, keys, r):
    """Posiciona rótulos evitando estações e outros rótulos (guloso)."""
    placed, res = [], {}
    circles = [(N[k]["x"], N[k]["y"]) for k in keys]
    def overlap(b):
        sc = 0
        for (cx, cy) in circles:
            dx = max(b[0] - cx, 0, cx - b[2]); dy = max(b[1] - cy, 0, cy - b[3])
            if dx * dx + dy * dy < (r + 5) ** 2:
                sc += 10
        for p in placed:
            ix = max(0, min(b[2], p[2]) - max(b[0], p[0])); iy = max(0, min(b[3], p[3]) - max(b[1], p[1]))
            sc += ix * iy / 20
        return sc
    order = sorted(keys, key=lambda k: -sum(1 for c in circles if math.dist(c, (N[k]["x"], N[k]["y"])) < 120))
    for k in order:
        x, y = N[k]["x"], N[k]["y"]
        w, h = len(N[k]["name"]) * 6.3 + 4, 13
        cands = [(x + r + 6, y + 4, "start"), (x - r - 6, y + 4, "end"), (x + r + 2, y - r - 1, "start"),
                 (x - r - 2, y - r - 1, "end"), (x, y - r - 7, "middle"), (x, y + r + 16, "middle"),
                 (x + r + 2, y + r + 11, "start"), (x - r - 2, y + r + 11, "end")]
        best = None
        for i, (lx, ly, a) in enumerate(cands):
            x0 = lx if a == "start" else lx - w if a == "end" else lx - w / 2
            b = (x0, ly - h + 2, x0 + w, ly + 2)
            sc = overlap(b) + i * 0.3
            if best is None or sc < best[0]:
                best = (sc, (lx, ly, a), b)
        placed.append(best[2]); res[k] = best[1]
    return res


def render(geo, nodes, var, vid, out_svg, out_w, network=True, title=None):
    vb = var["viewBox"]
    z = out_w / vb[2]
    out_h = round(vb[3] * z)
    s = lambda px: px / z  # largura em px de saída → unidades do mundo
    clip = box(vb[0] - 40, vb[1] - 40, vb[0] + vb[2] + 40, vb[1] + vb[3] + 40)
    C = lambda g: g.intersection(clip)
    rnd = random.Random(42)
    o = []
    o.append(f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
             f'viewBox="{vb[0]} {vb[1]} {vb[2]} {vb[3]}" width="{out_w}" height="{out_h}">')
    o.append(f'''<defs>
<linearGradient id="seaG" x1="0" y1="0" x2="0.3" y2="1">
 <stop offset="0" stop-color="#5cb8e8"/><stop offset="0.55" stop-color="#3e9ad6"/><stop offset="1" stop-color="#2b7ec0"/></linearGradient>
<linearGradient id="bayG" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#6fa7ae"/><stop offset="1" stop-color="#5b98a8"/></linearGradient>
<radialGradient id="rockG" cx="0.35" cy="0.3" r="0.8">
 <stop offset="0" stop-color="#c9c3b6"/><stop offset="0.6" stop-color="#8f897d"/><stop offset="1" stop-color="#6a655c"/></radialGradient>
<filter id="paper" x="0" y="0" width="1" height="1" filterUnits="objectBoundingBox">
 <feTurbulence type="fractalNoise" baseFrequency="{0.9 / z * 0.08 * z:.4f}" numOctaves="3" seed="3" result="n"/>
 <feColorMatrix type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.38  0 0 0 0 0.25  0 0 0 0.10 0"/>
 <feComposite in2="SourceGraphic" operator="in"/>
</filter>
<filter id="relief" x="-5%" y="-5%" width="110%" height="110%">
 <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="5" seed="11" result="t"/>
 <feDiffuseLighting in="t" surfaceScale="{9}" lighting-color="#ffffff" result="l">
  <feDistantLight azimuth="235" elevation="38"/></feDiffuseLighting>
 <feComposite in="l" in2="SourceGraphic" operator="in" result="lc"/>
 <feBlend in="SourceGraphic" in2="lc" mode="multiply"/>
</filter>
<filter id="waves" x="0" y="0" width="1" height="1">
 <feTurbulence type="fractalNoise" baseFrequency="0.012 0.05" numOctaves="2" seed="5"/>
 <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.16 -0.02"/>
 <feComposite in2="SourceGraphic" operator="in"/>
</filter>
<filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
 <feGaussianBlur in="SourceAlpha" stdDeviation="{s(2.2):.2f}"/><feOffset dx="{s(1.2):.2f}" dy="{s(1.8):.2f}" result="b"/>
 <feComponentTransfer><feFuncA type="linear" slope="0.45"/></feComponentTransfer>
 <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="glow" x="-10%" y="-10%" width="120%" height="120%">
 <feMorphology operator="dilate" radius="{s(2.2):.2f}" in="SourceAlpha" result="d"/>
 <feFlood flood-color="#fbf7ee" flood-opacity="0.85"/><feComposite in2="d" operator="in" result="h"/>
 <feMerge><feMergeNode in="h"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>''')
    X0, Y0, W, H = vb
    # mar
    o.append(f'<rect x="{X0-50}" y="{Y0-50}" width="{W+100}" height="{H+100}" fill="url(#seaG)"/>')
    bay = C(geo["sea"]).intersection(box(*P(-43.30, -22.80), *P(-43.12, -22.945)) if False else
                                     box(P(-43.30, 0)[0], P(0, -22.70)[1], P(-43.10, 0)[0], P(0, -22.945)[1]))
    o.append(f'<rect x="{X0-50}" y="{Y0-50}" width="{W+100}" height="{H+100}" fill="#ffffff" filter="url(#waves)"/>')
    # águas rasas
    landc = C(geo["land"])
    o.append('<g filter="url(#soft)">')
    for bw, col, op in ((26, "#72c4ec", 0.5), (12, "#94d4f0", 0.65), (5, "#c2e8f5", 0.9)):
        o.append(f'<path d="{path_d(landc.buffer(bw, 8))}" fill="{col}" opacity="{op}"/>')
    o.append('</g>')
    # terra
    o.append(f'<path d="{path_d(landc)}" fill="#ece3cf" stroke="#8a7c62" stroke-width="{s(0.9):.2f}"/>')
    # quarteirões com telhados coloridos (padrão girado conforme o arruamento do bairro)
    exclude = unary_union([geo["mount_u"].buffer(-2), geo["lagoon_u"].buffer(3),
                           unary_union(list(geo["parks"].values())), geo["beaches"]])
    major, minor, infos = street_grid(geo, exclude, vb)
    pats, defs = {}, []
    fills = []
    for g, ang, style, h in infos:
        bucket = int(ang // 6) * 6
        pid = f"roof_{style}_{bucket}_{h % 3}"
        if pid not in pats:
            pats[pid] = True
            defs.append(A.roof_pattern(pid, style, bucket, seed=h % 3 * 1000 + bucket + len(style)))
        fills.append(f'<path d="{path_d(g)}" fill="url(#{pid})"/>')
    o.append("<defs>" + "".join(defs) + "</defs>")
    o.extend(fills)
    o.append(f'<path d="{path_d(landc)}" fill="#ffffff" filter="url(#paper)" opacity="0.6"/>')
    # ruas: secundárias creme, principais amarelas (estilo tabuleiro clássico)
    o.append(f'<path d="{line_d(minor)}" fill="none" stroke="#cdb98f" stroke-width="2.9" stroke-linecap="round"/>')
    o.append(f'<path d="{line_d(major)}" fill="none" stroke="#d2ad62" stroke-width="4.4" stroke-linecap="round"/>')
    o.append(f'<path d="{line_d(minor)}" fill="none" stroke="#fbf5e2" stroke-width="1.9" stroke-linecap="round"/>')
    o.append(f'<path d="{line_d(major)}" fill="none" stroke="#fbe7ae" stroke-width="3.1" stroke-linecap="round"/>')
    # limites de bairro sutis
    rb = unary_union([C(g).boundary for _, _, g in geo["bairros"] if C(g).area > 0])
    o.append(f'<path d="{line_d(lines(rb.difference(landc.boundary.buffer(3))))}" fill="none" stroke="#b9a988" '
             f'stroke-width="{s(0.7):.2f}" stroke-dasharray="{s(3):.1f} {s(3):.1f}" opacity="0.55"/>')
    # parques
    for k, g in geo["parks"].items():
        g = C(g)
        if not g.is_empty:
            o.append(f'<path d="{path_d(g)}" fill="#8fd06a" stroke="#5e9c3e" stroke-width="{s(1):.2f}"/>')
            for _ in range(int(g.area / 30)):
                b = g.bounds
                p = Point(rnd.uniform(b[0], b[2]), rnd.uniform(b[1], b[3]))
                if g.buffer(-2).contains(p):
                    o.append(A.tree(p.x, p.y, rnd.uniform(1.8, 3.2), rnd))
    # serras com curvas de nível + relevo
    greens = ["#8cc86a", "#79bb59", "#68ad4c", "#5a9f42", "#4c9139", "#408331", "#36752a"]
    for k, g in geo["mountains"].items():
        g = C(g)
        if g.is_empty:
            continue
        o.append(f'<g filter="url(#relief)">')
        cur, i = g, 0
        while not cur.is_empty and i < len(greens):
            o.append(f'<path d="{path_d(cur)}" fill="{greens[i]}" stroke="#40632f" stroke-width="{s(0.6):.2f}" stroke-opacity="0.5"/>')
            cur = cur.buffer(-(9 + i * 3), 6)
            i += 1
        o.append('</g>')
        # copas de árvores
        b = g.bounds
        n = int(g.area / 45)
        tre = []
        for _ in range(n):
            p = Point(rnd.uniform(b[0], b[2]), rnd.uniform(b[1], b[3]))
            if g.contains(p):
                r = rnd.uniform(1.8, 3.4)
                dk = rnd.choice(["#3d7a2e", "#4a8a38", "#2f6a27", "#56953f"])
                tre.append(A.tree(p.x, p.y, r, rnd, dark=dk, light=rnd.choice(["#8fcf66", "#a5d977", "#7cbf55"])))
        o.append("".join(tre))
    for k, g in geo["rocks"].items():
        g = C(g)
        if not g.is_empty:
            o.append(f'<path d="{path_d(g)}" fill="url(#rockG)" stroke="#5c574e" stroke-width="{s(0.8):.2f}" filter="url(#shadow)"/>')
    # lagoas
    for k, g in geo["lagoons"].items():
        g = C(g)
        if g.is_empty:
            continue
        o.append(f'<path d="{path_d(g.buffer(4))}" fill="#8fd06a"/>')
        o.append(f'<path d="{path_d(g)}" fill="#5db6e3" stroke="#2f86b8" stroke-width="{s(1):.2f}"/>')
        o.append(f'<path d="{path_d(g.buffer(-5))}" fill="#7fcaee" opacity="0.6"/>')
    # praias
    bch = C(geo["beaches"])
    o.append(f'<path d="{path_d(bch)}" fill="#f8e29a" stroke="#e5be62" stroke-width="{s(0.6):.2f}"/>')
    # guarda-sóis
    b = bch.bounds if not bch.is_empty else (0, 0, 0, 0)
    umb = []
    for _ in range(int(bch.area / 6)):
        p = Point(rnd.uniform(b[0], b[2]), rnd.uniform(b[1], b[3]))
        if bch.buffer(-1).contains(p):
            c = rnd.choice(["#e63946", "#f4a261", "#2a9d8f", "#ffbe0b", "#3a86ff", "#ff006e", "#ffffff"])
            umb.append(f'<circle cx="{p.x:.1f}" cy="{p.y:.1f}" r="1.3" fill="{c}" stroke="#7a5a2a" stroke-width="0.25"/>')
    o.append("".join(umb))
    # mar: ondinhas, veleiros e barcas
    sea_far = C(geo["sea"]).difference(landc.buffer(26))
    wv = []
    for _ in range(int(W * H / 2600)):
        x, y = rnd.uniform(X0, X0 + W), rnd.uniform(Y0, Y0 + H)
        if sea_far.contains(Point(x, y)):
            w = rnd.uniform(5, 9)
            wv.append(f'M{x:.1f},{y:.1f} q{w / 4:.1f},{-w / 4:.1f} {w / 2:.1f},0 t{w / 2:.1f},0')
    o.append(f'<path d="{"".join(wv)}" fill="none" stroke="#e8f6fd" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>')
    obst = [(nodes[k]["x"], nodes[k]["y"]) for k in var["keys"]]
    boats = []
    for _ in range(int(W * H / 60000) + 4):
        x, y = rnd.uniform(X0, X0 + W), rnd.uniform(Y0, Y0 + H)
        if sea_far.buffer(-10).contains(Point(x, y)) and all(math.dist((x, y), q) > 40 for q in obst):
            boats.append(f'<g transform="translate({x:.1f},{y:.1f})">{A.ic_veleiro(1.3, rnd.choice(["#e63946", "#ffbe0b", "#3a86ff", "#2a9d8f"]))}</g>')
    for (la1, lo1, la2, lo2) in ((-22.9031, -43.1737, -22.8935, -43.1245), (-22.9031, -43.1737, -22.9290, -43.1035)):
        (x1, y1), (x2, y2) = P(lo1, la1), P(lo2, la2)
        for t in (0.42,):
            x, y = x1 + (x2 - x1) * t, y1 + (y2 - y1) * t
            if X0 < x < X0 + W and Y0 < y < Y0 + H:
                boats.append(f'<g transform="translate({x:.1f},{y + 14:.1f})">{A.ic_barca(1.5, math.degrees(math.atan2(y2 - y1, x2 - x1)))}</g>')
    o.append(f'<g filter="url(#shadow)">{"".join(boats)}</g>')
    # ferrovias
    for k, pts in D.RAILWAYS.items():
        L = LineString(chaikin([P(*p) for p in pts], 3, closed=False))
        L = lines(C(L))
        if k == "Bondinho":
            o.append(f'<path d="{line_d(L)}" fill="none" stroke="#333" stroke-width="{s(1.4):.2f}" stroke-dasharray="{s(1.5):.1f} {s(4):.1f}" stroke-linecap="round"/>')
            continue
        o.append(f'<path d="{line_d(L)}" fill="none" stroke="#8b8478" stroke-width="{s(3.2):.2f}"/>')
        o.append(f'<path d="{line_d(L)}" fill="none" stroke="#f6f1e6" stroke-width="{s(1.6):.2f}" stroke-dasharray="{s(6):.1f} {s(6):.1f}"/>')
    # vias expressas
    for k, pts in D.ROADS.items():
        L = LineString(chaikin([P(*p) for p in pts], 3, closed=False))
        L = lines(C(L))
        if not L:
            continue
        tunnel = k in ("Rebouças",)
        if k == "Ponte Rio–Niterói":
            o.append(f'<path d="{line_d(L)}" fill="none" stroke="#2b4f63" stroke-width="{s(9):.2f}" opacity="0.35" transform="translate({s(2)},{s(3)})"/>')
            o.append(f'<path d="{line_d(L)}" fill="none" stroke="#7d7466" stroke-width="{s(7):.2f}"/>')
            o.append(f'<path d="{line_d(L)}" fill="none" stroke="#f7f0de" stroke-width="{s(4.4):.2f}"/>')
            continue
        dash = f' stroke-dasharray="{s(5):.1f} {s(4):.1f}"' if tunnel or "Estrada" in k else ""
        o.append(f'<path d="{line_d(L)}" fill="none" stroke="#c99a4a" stroke-width="{s(5.2):.2f}" stroke-linecap="round"{dash}/>')
        o.append(f'<path d="{line_d(L)}" fill="none" stroke="#fbe7b5" stroke-width="{s(3.0):.2f}" stroke-linecap="round"{dash}/>')
    # casario colorido nas encostas
    hill = []
    for key, rad, n in (("rocinha", 38, 380), ("vidigal", 24, 170), ("alemao", 34, 300), ("santa_teresa", 28, 160),
                        ("cantagalo", 16, 60), ("mangueira", 18, 80)):
        if key not in nodes:
            continue
        cx, cy = nodes[key]["x0"], nodes[key]["y0"]
        for _ in range(n):
            a, r = rnd.uniform(0, 2 * math.pi), rad * math.sqrt(rnd.random())
            x, y = cx + r * math.cos(a), cy + r * math.sin(a)
            if landc.buffer(-3).contains(Point(x, y)) and all(math.dist((x, y), q) > 17 for q in obst):
                c = rnd.choice(["#e86a5c", "#f2c14e", "#5fa8d3", "#7bc96f", "#f4f1de", "#e89b4f", "#c77dff", "#ef476f"])
                sz = rnd.uniform(3.0, 4.6)
                hill.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{sz:.1f}" height="{sz * 0.8:.1f}" fill="{c}" stroke="#6b4a2a" stroke-width="0.3"/>')
    o.append("".join(hill))
    # pontos turísticos ilustrados
    lm = []
    for lon, lat, fn, sc, lab in A.LANDMARKS:
        sc *= 1.5
        x, y = P(lon, lat)
        if not (X0 - 20 < x < X0 + W + 20 and Y0 - 20 < y < Y0 + H + 20):
            continue
        x, y = A.place_free(x, y, obst, 26 + 14 * sc, rnd)
        lm.append(f'<g transform="translate({x:.1f},{y:.1f})" filter="url(#shadow)">{fn(sc)}</g>')
        if lab:
            lm.append(f'<text x="{x:.1f}" y="{y + 19 * sc + 4:.1f}" font-family="Crimson Text" font-style="italic" font-weight="600" '
                      f'font-size="10" fill="#4a3a25" text-anchor="middle" filter="url(#glow)">{lab}</text>')
    # bondinho do Pão de Açúcar
    for lon, lat in ((-43.1640, -22.9533), (-43.1596, -22.9501)):
        x, y = P(lon, lat)
        lm.append(f'<g transform="translate({x:.1f},{y:.1f})">{A.ic_bondinho(1.2)}</g>')
    # aeroportos
    for lon, lat, rot, L_ in ((-43.1650, -22.9100, 0, 60), (-43.2450, -22.8100, 20, 120)):
        x, y = P(lon, lat)
        if X0 - 60 < x < X0 + W + 60 and Y0 - 60 < y < Y0 + H + 60:
            lm.append(f'<g transform="translate({x:.1f},{y:.1f}) rotate({rot})"><rect x="-3.5" y="{-L_ / 2}" width="7" height="{L_}" fill="#7d7f82"/>'
                      f'<line x1="0" y1="{-L_ / 2 + 3}" x2="0" y2="{L_ / 2 - 3}" stroke="#fff" stroke-width="0.8" stroke-dasharray="4 3"/></g>')
            px, py = A.place_free(x + 14, y - 10, obst, 24, rnd)
            lm.append(f'<g transform="translate({px:.1f},{py:.1f})" filter="url(#shadow)">{A.ic_aviao(1.4, 25)}</g>')
    o.append("".join(lm))
    # rótulos geográficos
    def label(txt, lon, lat, size_px, rot, fill, family, style="normal", weight="normal", spacing=0, op=1.0):
        x, y = P(lon, lat)
        if not (X0 - 100 < x < X0 + W + 100 and Y0 - 50 < y < Y0 + H + 50):
            return
        o.append(f'<text x="{x:.1f}" y="{y:.1f}" font-family="{family}" font-size="{s(size_px):.2f}" font-style="{style}" '
                 f'font-weight="{weight}" letter-spacing="{s(spacing):.2f}" fill="{fill}" opacity="{op}" text-anchor="middle" '
                 f'transform="rotate({rot} {x:.1f} {y:.1f})">{txt}</text>')
    lab_scale = max(0.55, min(1.0, 1.25 / z))
    for t, lo, la, sz, r in D.WATER_LABELS:
        big = sz > 30
        label(t, lo, la, sz * (lab_scale if big else 1) * (1.0 if z < 1.5 else 1.15), r, "#e9f3f5" if big else "#24586a",
              "Crimson Text", "italic", spacing=(sz / 6 if big else 0.5), op=0.9)
    for t, lo, la, sz, r in D.LAND_LABELS:
        label(t, lo, la, sz * (lab_scale if sz > 20 else 1), r, "#6d5d43", "Fira Sans", weight="600", spacing=sz / 4, op=0.55)
    for t, lo, la in D.PEAKS:
        x, y = P(lo, la)
        if X0 < x < X0 + W and Y0 < y < Y0 + H:
            o.append(f'<path d="M{x:.1f},{y - s(6):.1f} L{x + s(5):.1f},{y + s(3):.1f} L{x - s(5):.1f},{y + s(3):.1f}Z" fill="#3b3326"/>')
            label(t, lo, la - 0.0012, 12, 0, "#2f3a22", "Fira Sans", style="italic", weight="500")
    # marcos (ícones simples)
    # rosa dos ventos + escala
    cx, cy, R = X0 + W - s(110), Y0 + H - s(120), s(55)
    o.append(f'<g opacity="0.85"><circle cx="{cx}" cy="{cy}" r="{R}" fill="#fbf6ea" fill-opacity="0.55" stroke="#6d5d43" stroke-width="{s(1.2)}"/>'
             f'<path d="M{cx},{cy - R * 0.95} L{cx + R * 0.16},{cy} L{cx},{cy + R * 0.95} L{cx - R * 0.16},{cy}Z" fill="#6d5d43"/>'
             f'<path d="M{cx},{cy - R * 0.95} L{cx + R * 0.16},{cy} L{cx},{cy}Z" fill="#b8402f"/>'
             f'<path d="M{cx - R * 0.95},{cy} L{cx},{cy - R * 0.16} L{cx + R * 0.95},{cy} L{cx},{cy + R * 0.16}Z" fill="#6d5d43" opacity="0.6"/>'
             f'<text x="{cx}" y="{cy - R * 1.08}" font-family="Fira Sans" font-weight="700" font-size="{s(16)}" fill="#6d5d43" text-anchor="middle">N</text></g>')
    km = KX / 111.32 / math.cos(math.radians(22.92)) * 1.0 * math.cos(math.radians(22.92))  # px por km (horizontal)
    km = KX * (1 / (111.32 * math.cos(math.radians(22.92))))
    sx, sy = X0 + s(40), Y0 + H - s(40)
    o.append(f'<g font-family="Fira Sans" font-size="{s(13)}" fill="#3b3326"><rect x="{sx}" y="{sy}" width="{km}" height="{s(6)}" fill="#3b3326"/>'
             f'<rect x="{sx + km}" y="{sy}" width="{km}" height="{s(6)}" fill="#fbf6ea" stroke="#3b3326" stroke-width="{s(1)}"/>'
             f'<text x="{sx}" y="{sy - s(6)}">0</text><text x="{sx + km}" y="{sy - s(6)}" text-anchor="middle">1 km</text>'
             f'<text x="{sx + 2 * km}" y="{sy - s(6)}" text-anchor="middle">2 km</text></g>')
    if title:
        o.append(f'<g><rect x="{X0 + s(30)}" y="{Y0 + s(28)}" width="{s(470)}" height="{s(86)}" rx="{s(8)}" fill="#fbf6ea" fill-opacity="0.92" stroke="#6d5d43" stroke-width="{s(1.5)}"/>'
                 f'<text x="{X0 + s(52)}" y="{Y0 + s(68)}" font-family="Crimson Text" font-weight="600" font-size="{s(34)}" fill="#2d2418">Foragido · Rio de Janeiro</text>'
                 f'<text x="{X0 + s(52)}" y="{Y0 + s(98)}" font-family="Fira Sans" font-size="{s(16)}" fill="#6d5d43">{title}</text></g>')
    # ------------------------------------------------- rede (opcional)
    if network:
        N = nodes
        ks = set(var["keys"])
        types_at = defaultdict(set)
        for a, b, t in var["edges"]:
            types_at[a].add(t); types_at[b].add(t)
        order = ["taxi", "onibus", "metro", "barca"]
        off = {"taxi": 0, "onibus": 4.5, "metro": -4.5, "barca": 0}
        for t in order:
            st = TYPE_STYLE[t]
            seg = []
            for a, b, tt in var["edges"]:
                if tt != t:
                    continue
                ax, ay, bx_, by_ = N[a]["x"], N[a]["y"], N[b]["x"], N[b]["y"]
                L = math.hypot(bx_ - ax, by_ - ay) or 1
                nx, ny = -(by_ - ay) / L * off[t], (bx_ - ax) / L * off[t]
                seg.append(f"M{ax + nx:.1f},{ay + ny:.1f} L{bx_ + nx:.1f},{by_ + ny:.1f}")
            d_ = "".join(seg)
            dash = f' stroke-dasharray="{st["dash"]}"' if st["dash"] else ""
            o.append(f'<path d="{d_}" fill="none" stroke="#2d2418" stroke-opacity="0.35" stroke-width="{st["w"] + 2.4}" stroke-linecap="round"{dash}/>')
            o.append(f'<path d="{d_}" fill="none" stroke="{st["color"]}" stroke-width="{st["w"]}" stroke-linecap="round"{dash}/>')
        r = 15
        labels_pos = place_labels(N, var["keys"], r)
        for k in var["keys"]:
            x, y = N[k]["x"], N[k]["y"]
            ts = types_at[k]
            o.append(f'<g filter="url(#shadow)">')
            o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r + 3}" fill="#fffdf7" stroke="#2d2418" stroke-width="1.6"/>')
            # anéis por transporte (metade superior = transportes disponíveis)
            segs = [t for t in ["taxi", "onibus", "metro"] if t in ts]
            if segs:
                n = len(segs)
                for i, t in enumerate(segs):
                    a0 = math.pi + i * math.pi / n; a1 = math.pi + (i + 1) * math.pi / n
                    rr = r + 0.5
                    o.append(f'<path d="M{x + rr * math.cos(a0):.1f},{y + rr * math.sin(a0):.1f} A{rr},{rr} 0 0 1 {x + rr * math.cos(a1):.1f},{y + rr * math.sin(a1):.1f} L{x:.1f},{y:.1f}Z" fill="{TYPE_STYLE[t]["color"]}"/>')
            o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r - 4.5}" fill="#fffdf7"/>')
            if "barca" in ts:
                o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r + 5.5}" fill="none" stroke="{TYPE_STYLE["barca"]["color"]}" stroke-width="2.2" stroke-dasharray="4 3"/>')
            o.append('</g>')
            num = var["num"][k]
            o.append(f'<text x="{x:.1f}" y="{y + 4.6:.1f}" font-family="Fira Sans" font-weight="700" font-size="{13 if num < 100 else 11.5}" '
                     f'fill="#1d160d" text-anchor="middle">{num}</text>')
            lx_, ly_, anc = labels_pos[k]
            o.append(f'<text x="{lx_:.1f}" y="{ly_:.1f}" font-family="Fira Sans" font-weight="600" font-size="11.5" fill="#2d2418" '
                     f'text-anchor="{anc}" filter="url(#glow)">{N[k]["name"]}</text>')
        # legenda
        lx, ly = X0 + s(30), Y0 + s(128) if title else Y0 + s(30)
        lw, lh = s(205), s(140)
        o.append(f'<rect x="{lx}" y="{ly}" width="{lw}" height="{lh}" rx="{s(8)}" fill="#fbf6ea" fill-opacity="0.92" stroke="#6d5d43" stroke-width="{s(1.2)}"/>')
        for i, t in enumerate(order):
            st = TYPE_STYLE[t]
            yy = ly + s(30) + i * s(28)
            dash = f' stroke-dasharray="{s(9)} {s(6)}"' if st["dash"] else ""
            o.append(f'<line x1="{lx + s(18)}" y1="{yy}" x2="{lx + s(70)}" y2="{yy}" stroke="{st["color"]}" stroke-width="{s(st["w"] * 1.4)}" stroke-linecap="round"{dash}/>'
                     f'<text x="{lx + s(84)}" y="{yy + s(5.5)}" font-family="Fira Sans" font-size="{s(16)}" fill="#2d2418">{st["label"]}</text>')
    o.append("</svg>")
    open(out_svg, "w").write("\n".join(o))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bairros", required=True)
    ap.add_argument("--municipios", required=True)
    ap.add_argument("--out", default="..")
    ap.add_argument("--only", default=None)
    a = ap.parse_args()
    out = os.path.abspath(a.out)
    for sub in ("data", "maps", "previews"):
        os.makedirs(os.path.join(out, sub), exist_ok=True)
    print("geografia…")
    geo = build_geo(a.bairros, a.municipios)
    print("grafo…")
    nodes, edges = build_graph(geo)
    report = []
    # board completo (todas as estações)
    full = dict(
        meta=dict(nome="Rio — malha completa", projecao=dict(tipo="equiretangular", lon0=LON0, lat1=LAT1, kx=KX, ky=KY),
                  mundo=dict(largura=WORLD_W, altura=WORLD_H), tipos=list(TYPE_STYLE)),
        estacoes=[dict(key=n["key"], nome=n["name"], regiao=n["region"], lat=n["lat"], lon=n["lon"],
                       x=round(n["x"], 1), y=round(n["y"], 1)) for n in nodes.values()],
        ligacoes=[dict(de=a_, para=b_, tipo=t) for a_, b_, t in edges],
        linhas=dict(onibus=D.BUS_ROUTES, metro=D.METRO_LINES, barca=[list(p) for p in D.FERRIES]),
    )
    json.dump(full, open(os.path.join(out, "data", "rio-malha-completa.json"), "w"), ensure_ascii=False, indent=1)
    for vid, cfg in D.VARIANTS.items():
        if a.only and vid != a.only:
            continue
        var = make_variant(vid, cfg, nodes, edges)
        ks = var["keys"]
        comp_all = components(ks, var["edges"])
        comp_taxi = components(ks, var["edges"], {"taxi"})
        deg_taxi = defaultdict(int)
        for x, y, t in var["edges"]:
            if t == "taxi":
                deg_taxi[x] += 1; deg_taxi[y] += 1
        cnt = defaultdict(int)
        for e in var["edges"]:
            cnt[e[2]] += 1
        weak = [nodes[k]["name"] for k in ks if deg_taxi[k] < 2]
        report.append(f"[{vid}] estações={len(ks)} ligações={len(var['edges'])} {dict(cnt)} "
                      f"componentes(total)={len(comp_all)} componentes(só táxi)={len(comp_taxi)} táxi<2: {weak}")
        if len(comp_taxi) > 1:
            report.append("   ilhas de táxi: " + str([[nodes[k]["name"] for k in c] for c in comp_taxi if len(c) < 10]))
        board = dict(
            id=vid, nome=cfg["nome"], jogadores=cfg["jogadores"], notas=cfg["notas"],
            regras=dict(rodadas=cfg["rodadas"], aparicoes=cfg["aparicoes"], peoes_detetive=cfg["peoes_detetive"],
                        bilhetes_detetive=cfg["bilhetes_detetive"], bilhetes_fugitivo=cfg["bilhetes_fugitivo"],
                        barca_somente_com_secreto=True, bilhetes_usados_pelo_detetive_vao_para_o_fugitivo=True),
            mapa=dict(imagem=f"maps/rio-{vid}.webp", imagem_png=f"maps/rio-{vid}.png", viewBox=var["viewBox"],
                      nota="Coordenadas x/y em 'unidades de mundo'. Use <svg viewBox=viewBox> e posicione a imagem em x=viewBox[0], y=viewBox[1], largura=viewBox[2], altura=viewBox[3]."),
            estacoes=sorted([dict(id=var["num"][k], key=k, nome=nodes[k]["name"], regiao=nodes[k]["region"],
                                  x=round(nodes[k]["x"], 1), y=round(nodes[k]["y"], 1), lat=nodes[k]["lat"], lon=nodes[k]["lon"],
                                  transportes=sorted({t for e in var["edges"] if k in e[:2] for t in [e[2]]}))
                             for k in ks], key=lambda s_: s_["id"]),
            ligacoes=sorted([dict(de=var["num"][x], para=var["num"][y], tipo=t) if var["num"][x] < var["num"][y]
                             else dict(de=var["num"][y], para=var["num"][x], tipo=t) for x, y, t in var["edges"]],
                            key=lambda e: (e["de"], e["para"], e["tipo"])),
            inicio=dict(detetives=[var["num"][k] for k in var["det_pool"]], fugitivo=[var["num"][k] for k in var["fug_pool"]],
                        regra="Sorteie posições distintas de cada lista. O fugitivo nunca começa a 1 movimento de um detetive."),
        )
        json.dump(board, open(os.path.join(out, "data", f"tabuleiro-{vid}.json"), "w"), ensure_ascii=False, indent=1)
        W_bg = 3200 if vid == "grande" else 2400
        for net, folder, nm in ((False, "maps", f"rio-{vid}"), (True, "previews", f"preview-{vid}")):
            svg = os.path.join(out, folder, nm + ".svg")
            render(geo, nodes, var, vid, svg, W_bg, network=net,
                   title=f'{cfg["nome"]} · {"–".join(map(str, cfg["jogadores"])) if len(cfg["jogadores"]) > 1 else cfg["jogadores"][0]} jogadores' if net else None)
            png = svg[:-4] + ".png"
            subprocess.run(["rsvg-convert", svg, "-o", png], check=True)
            from PIL import Image
            ext = ".webp" if folder == "maps" else ".jpg"
            Image.open(png).convert("RGB").save(png[:-4] + ext, quality=88)
            print("  ok", png)
    open(os.path.join(out, "data", "validacao.txt"), "w").write("\n".join(report) + "\n")
    print("\n".join(report))


if __name__ == "__main__":
    main()
