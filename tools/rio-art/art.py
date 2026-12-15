# -*- coding: utf-8 -*-
"""Camada artística do mapa: telhados coloridos, árvores, ícones de pontos turísticos, barcos, ondas."""
import math, random

PALETTES = {
    "centro":   ["#c4644a", "#d98466", "#a9a3a0", "#e8d9b8", "#b8735c", "#cfc6b8", "#9b5b4b", "#e2b48c"],
    "zonasul":  ["#f4efe6", "#e8e0d3", "#dcd6ce", "#f4e4c4", "#cddbe2", "#ecc9b2", "#d97f63", "#f0d9a8"],
    "tijuca":   ["#d0705a", "#e0a07e", "#efe3cc", "#bdb6ad", "#c2563f", "#e9cfa8", "#d98c6a"],
    "suburbio": ["#c8573f", "#d9784f", "#b84a3a", "#e39a74", "#efe1c6", "#a8a29a", "#d6b48c", "#cf6c4c"],
    "barra":    ["#f6f6f2", "#e1e9ec", "#c9dde6", "#ebe5d8", "#d5e4ea"],
    "niteroi":  ["#f1e9dc", "#d9784f", "#e8d0b0", "#c8573f", "#dcd6ce", "#e39a74", "#cddbe2"],
}
BASE = {"centro": "#e9dcc0", "zonasul": "#ece2cb", "tijuca": "#eadfc6", "suburbio": "#ead9bb",
        "barra": "#cfe3b4", "niteroi": "#ebdfc6"}


def style_for(rp):
    if rp in ("Centro",):
        return "centro"
    if rp in ("Zona Sul", "Botafogo", "Copacabana", "Lagoa"):
        return "zonasul"
    if rp in ("Tijuca", "Vila Isabel"):
        return "tijuca"
    if rp in ("Barra da Tijuca", "Jacarepaguá"):
        return "barra"
    if rp == "Niterói":
        return "niteroi"
    return "suburbio"


def _darken(hexc, f=0.72):
    r, g, b = int(hexc[1:3], 16), int(hexc[3:5], 16), int(hexc[5:7], 16)
    return "#%02x%02x%02x" % (int(r * f), int(g * f), int(b * f))


def roof_pattern(pid, style, angle, seed):
    """Ladrilho de quarteirões com telhados, sombras, quintais e árvores."""
    rnd = random.Random(seed)
    pal = PALETTES[style]
    T = 30 if style != "barra" else 44
    o = [f'<pattern id="{pid}" patternUnits="userSpaceOnUse" width="{T}" height="{T}" patternTransform="rotate({angle})">',
         f'<rect width="{T}" height="{T}" fill="{BASE[style]}"/>']
    if style == "barra":
        for _ in range(3):  # torres brancas com piscinas e gramado
            w, h = rnd.uniform(6, 10), rnd.uniform(6, 10)
            x, y = rnd.uniform(1, T - w - 1), rnd.uniform(1, T - h - 1)
            c = rnd.choice(pal)
            o.append(f'<rect x="{x + 1.4:.1f}" y="{y + 1.4:.1f}" width="{w:.1f}" height="{h:.1f}" fill="#6f8d5a" opacity="0.55"/>'
                     f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" fill="{c}" stroke="{_darken(c, 0.8)}" stroke-width="0.4"/>')
        for _ in range(2):
            x, y = rnd.uniform(2, T - 6), rnd.uniform(2, T - 4)
            o.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="3.4" height="2" rx="0.6" fill="#4fc3ef"/>')
        for _ in range(6):
            x, y = rnd.uniform(0, T), rnd.uniform(0, T)
            o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{rnd.uniform(1.2, 2.2):.1f}" fill="#5f9a43"/>'
                     f'<circle cx="{x - 0.5:.1f}" cy="{y - 0.5:.1f}" r="0.7" fill="#8cc66a"/>')
    else:
        n = 3 if style in ("centro", "zonasul") else 4
        cell = T / n
        for i in range(n):
            for j in range(n):
                x0, y0 = i * cell, j * cell
                if rnd.random() < (0.10 if style != "zonasul" else 0.08):
                    cx, cy = x0 + cell / 2, y0 + cell / 2
                    o.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{cell * 0.38:.1f}" fill="#5f9a43"/>'
                             f'<circle cx="{cx - 0.8:.1f}" cy="{cy - 0.8:.1f}" r="{cell * 0.16:.1f}" fill="#93c96d"/>')
                    continue
                m = rnd.uniform(0.5, 1.2)
                w, h = cell - 2 * m, cell - 2 * m
                c = rnd.choice(pal)
                o.append(f'<rect x="{x0 + m + 0.9:.1f}" y="{y0 + m + 0.9:.1f}" width="{w:.1f}" height="{h:.1f}" fill="#7a6a55" opacity="0.45"/>')
                o.append(f'<rect x="{x0 + m:.1f}" y="{y0 + m:.1f}" width="{w:.1f}" height="{h:.1f}" fill="{c}"/>')
                if style in ("suburbio", "tijuca", "niteroi", "centro") and rnd.random() < 0.7:
                    # cumeeira do telhado
                    if rnd.random() < 0.5:
                        o.append(f'<rect x="{x0 + m:.1f}" y="{y0 + m + h / 2:.1f}" width="{w:.1f}" height="{h / 2:.1f}" fill="{_darken(c, 0.86)}"/>')
                    else:
                        o.append(f'<rect x="{x0 + m + w / 2:.1f}" y="{y0 + m:.1f}" width="{w / 2:.1f}" height="{h:.1f}" fill="{_darken(c, 0.86)}"/>')
                else:
                    o.append(f'<rect x="{x0 + m + w * 0.18:.1f}" y="{y0 + m + h * 0.18:.1f}" width="{w * 0.64:.1f}" height="{h * 0.64:.1f}" '
                             f'fill="none" stroke="{_darken(c, 0.88)}" stroke-width="0.5"/>')
    o.append("</pattern>")
    return "".join(o)


def tree(x, y, r, rnd, dark="#3f7a30", light="#86c25e"):
    return (f'<circle cx="{x + r * 0.25:.1f}" cy="{y + r * 0.3:.1f}" r="{r:.1f}" fill="#2c4a22" opacity="0.35"/>'
            f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{dark}"/>'
            f'<circle cx="{x - r * 0.3:.1f}" cy="{y - r * 0.3:.1f}" r="{r * 0.45:.1f}" fill="{light}"/>')


# ------------------------------------------------------------- ícones (≈ unidades de mundo, centro em 0,0)
def ic_cristo(s):
    return (f'<g transform="scale({s})">'
            f'<rect x="-3" y="6" width="6" height="7" fill="#d6d1c6" stroke="#6b665c" stroke-width="0.6"/>'
            f'<path d="M-1.6,6 L-1.2,-6 L1.2,-6 L1.6,6Z" fill="#f2efe8" stroke="#6b665c" stroke-width="0.6"/>'
            f'<rect x="-11" y="-5.6" width="22" height="2.6" rx="1.2" fill="#f2efe8" stroke="#6b665c" stroke-width="0.6"/>'
            f'<circle cx="0" cy="-8" r="2.2" fill="#f2efe8" stroke="#6b665c" stroke-width="0.6"/></g>')


def ic_maracana(s):
    return (f'<g transform="scale({s})"><ellipse cx="0" cy="0" rx="16" ry="12" fill="#f4f1ea" stroke="#7d7466" stroke-width="1"/>'
            f'<ellipse cx="0" cy="0" rx="12.5" ry="8.8" fill="#c9c2b4"/>'
            f'<rect x="-8" y="-5" width="16" height="10" fill="#4fae47"/>'
            f'<line x1="0" y1="-5" x2="0" y2="5" stroke="#fff" stroke-width="0.5"/>'
            f'<circle cx="0" cy="0" r="1.8" fill="none" stroke="#fff" stroke-width="0.5"/></g>')


def ic_arcos(s):
    arcs = "".join(f'<path d="M{-15 + i * 5},6 L{-15 + i * 5},1 A2,2 0 0 1 {-11 + i * 5},1 L{-11 + i * 5},6" fill="#7b6a55" opacity="0.35"/>' for i in range(6))
    return (f'<g transform="scale({s})"><rect x="-16" y="-3" width="31" height="9" fill="#fbf8f0" stroke="#8a7d68" stroke-width="0.7"/>'
            + "".join(f'<path d="M{-14.5 + i * 5},6 L{-14.5 + i * 5},1.2 A1.8,1.8 0 0 1 {-10.9 + i * 5},1.2 L{-10.9 + i * 5},6Z" fill="#c9bda7"/>' for i in range(6))
            + '</g>')


def ic_catedral(s):
    return (f'<g transform="scale({s})"><path d="M-9,7 L-5,-9 L5,-9 L9,7Z" fill="#b7b1a6" stroke="#6b665c" stroke-width="0.7"/>'
            f'<path d="M-2,-9 L2,-9 L1,7 L-1,7Z" fill="#e7c34a"/><path d="M-6,-1 L6,-1" stroke="#8d877c" stroke-width="0.6"/></g>')


def ic_theatro(s):
    return (f'<g transform="scale({s})"><rect x="-10" y="-2" width="20" height="9" fill="#f3ead6" stroke="#7b6a55" stroke-width="0.7"/>'
            f'<path d="M-4,-2 A4,4 0 0 1 4,-2Z" fill="#3e9a74" stroke="#2f6b52" stroke-width="0.5"/>'
            f'<path d="M-10,-2 A2.2,2.2 0 0 1 -6,-2Z" fill="#3e9a74"/><path d="M6,-2 A2.2,2.2 0 0 1 10,-2Z" fill="#3e9a74"/>'
            f'<line x1="0" y1="-6" x2="0" y2="-8.5" stroke="#d6a72c" stroke-width="0.8"/></g>')


def ic_museu_amanha(s):
    return (f'<g transform="scale({s})"><path d="M-16,3 L16,3 L12,-1 L-12,-1Z" fill="#e9eef0" stroke="#7d8a90" stroke-width="0.6"/>'
            + "".join(f'<path d="M{-14 + i * 4},-1 L{-10 + i * 4},-6 L{-9 + i * 4},-1Z" fill="#f8fafb" stroke="#7d8a90" stroke-width="0.4"/>' for i in range(7))
            + '</g>')


def ic_mac(s):
    return (f'<g transform="scale({s})"><rect x="-1.5" y="0" width="3" height="6" fill="#d8d4cc"/>'
            f'<ellipse cx="0" cy="0" rx="11" ry="4" fill="#f6f4ef" stroke="#6b665c" stroke-width="0.7"/>'
            f'<ellipse cx="0" cy="-1.2" rx="9" ry="2.2" fill="#5c9fc0"/><ellipse cx="0" cy="7" rx="9" ry="2.5" fill="#6fb9d8" opacity="0.8"/></g>')


def ic_sambodromo(s):
    return (f'<g transform="scale({s})"><rect x="-18" y="-5" width="36" height="3.5" fill="#e9e3d6" stroke="#8a7d68" stroke-width="0.5"/>'
            f'<rect x="-18" y="1.5" width="36" height="3.5" fill="#e9e3d6" stroke="#8a7d68" stroke-width="0.5"/>'
            + "".join(f'<rect x="{-17 + i * 4}" y="-1.2" width="2.4" height="2.4" fill="{c}"/>' for i, c in
                      enumerate(["#e63946", "#f4a261", "#2a9d8f", "#e9c46a", "#e76f51", "#8ac926", "#1982c4", "#ff595e", "#ffca3a"]))
            + '</g>')


def ic_igreja(s):
    return (f'<g transform="scale({s})"><path d="M-9,8 Q0,-2 9,8Z" fill="#9b9488"/>'
            f'<rect x="-4" y="-4" width="8" height="8" fill="#f7f3ea" stroke="#6b665c" stroke-width="0.6"/>'
            f'<path d="M-4.5,-4 L0,-9 L4.5,-4Z" fill="#c4644a"/><line x1="0" y1="-9" x2="0" y2="-12" stroke="#6b665c" stroke-width="0.7"/>'
            f'<line x1="-1.3" y1="-11" x2="1.3" y2="-11" stroke="#6b665c" stroke-width="0.7"/></g>')


def ic_ilha_fiscal(s):
    return (f'<g transform="scale({s})"><ellipse cx="0" cy="4" rx="9" ry="3" fill="#cdb98f"/>'
            f'<rect x="-5" y="-3" width="10" height="7" fill="#8fd1b8" stroke="#3f7f6a" stroke-width="0.6"/>'
            f'<path d="M-2,-3 L0,-8 L2,-3Z" fill="#3f7f6a"/><path d="M-5,-3 L-4,-6 L-3,-3Z" fill="#3f7f6a"/><path d="M3,-3 L4,-6 L5,-3Z" fill="#3f7f6a"/></g>')


def ic_forte(s):
    return (f'<g transform="scale({s})"><path d="M-8,4 L-6,-3 L6,-3 L8,4Z" fill="#d9cdb2" stroke="#7b6a55" stroke-width="0.6"/>'
            f'<rect x="-2" y="-7" width="4" height="4" fill="#d9cdb2" stroke="#7b6a55" stroke-width="0.5"/>'
            f'<line x1="0" y1="-7" x2="0" y2="-11" stroke="#555" stroke-width="0.5"/><path d="M0,-11 L3,-10 L0,-9Z" fill="#2e8b57"/></g>')


def ic_bonde(s):
    return (f'<g transform="scale({s})"><rect x="-6" y="-3" width="12" height="6" rx="1" fill="#f2c230" stroke="#8a6a10" stroke-width="0.6"/>'
            + "".join(f'<rect x="{-5 + i * 2.6}" y="-2" width="1.8" height="2" fill="#7a5a16"/>' for i in range(4))
            + '<line x1="0" y1="-3" x2="3" y2="-7" stroke="#333" stroke-width="0.5"/></g>')


def ic_palmeiras(s):
    out = []
    for dx in (-5, 0, 5):
        out.append(f'<line x1="{dx}" y1="6" x2="{dx}" y2="-4" stroke="#8a6a3a" stroke-width="0.9"/>')
        for a in range(0, 360, 60):
            r = math.radians(a)
            out.append(f'<path d="M{dx},-4 Q{dx + 3 * math.cos(r)},{-6 + 3 * math.sin(r)} {dx + 5 * math.cos(r)},{-4 + 4 * math.sin(r)}" stroke="#3f8a37" stroke-width="1.1" fill="none"/>')
    return f'<g transform="scale({s})">' + "".join(out) + '</g>'


def ic_aviao(s, rot=0):
    return (f'<g transform="rotate({rot}) scale({s})"><path d="M0,-9 L1.4,-2 L9,2 L9,3.5 L1.4,1.5 L1,6 L3.5,8 L3.5,9 L0,8 L-3.5,9 L-3.5,8 L-1,6 L-1.4,1.5 L-9,3.5 L-9,2 L-1.4,-2Z" '
            f'fill="#ffffff" stroke="#55616b" stroke-width="0.6"/></g>')


def ic_veleiro(s, c="#e63946"):
    return (f'<g transform="scale({s})"><path d="M-5,2 L5,2 L3.5,4.5 L-3.5,4.5Z" fill="#7a4a2a"/>'
            f'<path d="M0,1.5 L0,-8 L5,1.5Z" fill="#ffffff" stroke="#888" stroke-width="0.3"/><path d="M-0.6,1.5 L-0.6,-6 L-4,1.5Z" fill="{c}"/>'
            f'<path d="M-7,5.6 Q-3,4.5 0,5.6 T7,5.6" stroke="#ffffff" stroke-width="0.6" fill="none" opacity="0.8"/></g>')


def ic_barca(s, rot=0):
    return (f'<g transform="rotate({rot}) scale({s})"><path d="M-9,-3 L7,-3 L10,0 L7,3 L-9,3Z" fill="#f4f4f4" stroke="#335" stroke-width="0.6"/>'
            f'<rect x="-6" y="-1.8" width="9" height="3.6" fill="#1f7a8c"/><path d="M-14,0 L-10,0" stroke="#fff" stroke-width="1.2" opacity="0.7"/>'
            f'<path d="M-18,-1.5 L-11,-1.5 M-18,1.5 L-11,1.5" stroke="#fff" stroke-width="0.6" opacity="0.6"/></g>')


def ic_estadio(s):
    return (f'<g transform="scale({s})"><rect x="-11" y="-8" width="22" height="16" rx="5" fill="#f4f1ea" stroke="#7d7466" stroke-width="0.8"/>'
            f'<rect x="-7" y="-4.5" width="14" height="9" fill="#4fae47"/></g>')


def ic_bondinho(s):
    return (f'<g transform="scale({s})"><rect x="-2.6" y="-2" width="5.2" height="4" rx="0.8" fill="#d62828" stroke="#6b1010" stroke-width="0.4"/>'
            f'<rect x="-1.8" y="-1.3" width="3.6" height="1.4" fill="#cfe8f5"/><line x1="0" y1="-2" x2="0" y2="-3.6" stroke="#333" stroke-width="0.4"/></g>')


LANDMARKS = [  # (lon, lat, função, escala, rótulo)
    (-43.2105, -22.9519, ic_cristo, 1.5, "Cristo Redentor"),
    (-43.2302, -22.9122, ic_maracana, 1.25, "Maracanã"),
    (-43.1800, -22.9128, ic_arcos, 1.0, "Arcos da Lapa"),
    (-43.1805, -22.9105, ic_catedral, 0.9, None),
    (-43.1765, -22.9090, ic_theatro, 0.9, None),
    (-43.1795, -22.8940, ic_museu_amanha, 0.95, "Museu do Amanhã"),
    (-43.1255, -22.9078, ic_mac, 1.1, "MAC"),
    (-43.1965, -22.9112, ic_sambodromo, 1.0, "Sambódromo"),
    (-43.2765, -22.8420, ic_igreja, 1.1, "Igreja da Penha"),
    (-43.1670, -22.8968, ic_ilha_fiscal, 1.0, "Ilha Fiscal"),
    (-43.1870, -22.9868, ic_forte, 1.0, "Forte de Copacabana"),
    (-43.1335, -22.9395, ic_forte, 0.9, None),
    (-43.1870, -22.9175, ic_bonde, 1.0, None),
    (-43.2250, -22.9675, ic_palmeiras, 1.0, None),
    (-43.2925, -22.8935, ic_estadio, 1.0, "Engenhão"),
]


def place_free(x, y, obst, min_d, rnd, tries=40):
    """Afasta o ícone das estações (obst) mantendo-o perto do ponto real."""
    if all(math.dist((x, y), p) >= min_d for p in obst):
        return x, y
    for i in range(tries):
        r = min_d * (0.6 + i * 0.06)
        a = rnd.uniform(0, 2 * math.pi)
        nx, ny = x + r * math.cos(a), y + r * math.sin(a)
        if all(math.dist((nx, ny), p) >= min_d for p in obst):
            return nx, ny
    return x, y
