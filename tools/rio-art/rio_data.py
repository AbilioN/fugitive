# -*- coding: utf-8 -*-
"""Dados geográficos e de transporte dos tabuleiros do Rio do Foragido.

Coordenadas em (lon, lat) WGS84. Estações = locais reais (aproximados).
Regiões controlam quais estações entram em cada variante.
"""

# key, nome exibido, lat, lon, região, serra (só liga por estradas manuais)
NODES = [
    # ---------------- CENTRO ----------------
    ("praca_xv", "Praça XV", -22.9031, -43.1737, "centro", False),
    ("candelaria", "Candelária", -22.9008, -43.1782, "centro", False),
    ("praca_maua", "Praça Mauá", -22.8962, -43.1815, "centro", False),
    ("gamboa", "Gamboa", -22.8975, -43.1925, "centro", False),
    ("rodoviaria", "Rodoviária", -22.8990, -43.2085, "centro", False),
    ("central", "Central do Brasil", -22.9037, -43.1915, "centro", False),
    ("uruguaiana", "Uruguaiana", -22.9040, -43.1825, "centro", False),
    ("carioca", "Carioca", -22.9075, -43.1778, "centro", False),
    ("cinelandia", "Cinelândia", -22.9112, -43.1757, "centro", False),
    ("santos_dumont", "Santos Dumont", -22.9105, -43.1655, "centro", False),
    ("praca_onze", "Praça Onze", -22.9088, -43.1965, "centro", False),
    ("cidade_nova", "Cidade Nova", -22.9078, -43.2035, "centro", False),
    ("estacio", "Estácio", -22.9148, -43.2085, "centro", False),
    ("catumbi", "Catumbi", -22.9165, -43.1965, "centro", False),
    ("lapa", "Lapa", -22.9133, -43.1808, "centro", False),
    ("santa_teresa", "Santa Teresa", -22.9218, -43.1882, "centro", True),
    ("rio_comprido", "Rio Comprido", -22.9240, -43.2055, "centro", False),
    ("gloria", "Glória", -22.9210, -43.1765, "centro", False),
    # ---------------- ZONA SUL ----------------
    ("catete", "Catete", -22.9262, -43.1772, "zona_sul", False),
    ("largo_machado", "Largo do Machado", -22.9312, -43.1790, "zona_sul", False),
    ("flamengo", "Flamengo", -22.9372, -43.1758, "zona_sul", False),
    ("laranjeiras", "Laranjeiras", -22.9360, -43.1885, "zona_sul", False),
    ("cosme_velho", "Cosme Velho", -22.9408, -43.1985, "zona_sul", False),
    ("corcovado", "Cristo Redentor", -22.9519, -43.2105, "zona_sul", True),
    ("botafogo", "Botafogo", -22.9510, -43.1845, "zona_sul", False),
    ("mourisco", "Praia de Botafogo", -22.9455, -43.1790, "zona_sul", False),
    ("urca", "Urca", -22.9465, -43.1640, "zona_sul", False),
    ("praia_vermelha", "Praia Vermelha", -22.9552, -43.1652, "zona_sul", False),
    ("humaita", "Humaitá", -22.9560, -43.1975, "zona_sul", False),
    ("lagoa", "Lagoa", -22.9640, -43.2045, "zona_sul", False),
    ("jardim_botanico", "Jardim Botânico", -22.9668, -43.2240, "zona_sul", False),
    ("leme", "Leme", -22.9628, -43.1705, "zona_sul", False),
    ("copacabana", "Copacabana", -22.9648, -43.1805, "zona_sul", False),
    ("siqueira_campos", "Siqueira Campos", -22.9680, -43.1868, "zona_sul", False),
    ("cantagalo", "Cantagalo", -22.9765, -43.1935, "zona_sul", False),
    ("arpoador", "Arpoador", -22.9880, -43.1920, "zona_sul", False),
    ("ipanema", "Ipanema", -22.9845, -43.1985, "zona_sul", False),
    ("nsp_paz", "N. Sra. da Paz", -22.9842, -43.2068, "zona_sul", False),
    ("jardim_alah", "Jardim de Alah", -22.9832, -43.2158, "zona_sul", False),
    ("leblon", "Leblon", -22.9845, -43.2245, "zona_sul", False),
    ("gavea", "Gávea", -22.9788, -43.2335, "zona_sul", False),
    ("vista_chinesa", "Vista Chinesa", -22.9725, -43.2500, "zona_sul", True),
    ("vidigal", "Vidigal", -22.9950, -43.2350, "zona_sul", False),
    ("rocinha", "Rocinha", -22.9872, -43.2495, "zona_sul", False),
    ("sao_conrado", "São Conrado", -22.9948, -43.2600, "zona_sul", False),
    # ---------------- GRANDE TIJUCA / SÃO CRISTÓVÃO ----------------
    ("praca_bandeira", "Praça da Bandeira", -22.9108, -43.2135, "tijuca", False),
    ("afonso_pena", "Afonso Pena", -22.9182, -43.2178, "tijuca", False),
    ("tijuca", "Tijuca", -22.9245, -43.2325, "tijuca", False),
    ("uruguai", "Uruguai", -22.9318, -43.2410, "tijuca", False),
    ("maracana", "Maracanã", -22.9095, -43.2285, "tijuca", False),
    ("sao_cristovao", "São Cristóvão", -22.9020, -43.2205, "tijuca", False),
    ("vila_isabel", "Vila Isabel", -22.9160, -43.2460, "tijuca", False),
    ("andarai", "Andaraí", -22.9262, -43.2525, "tijuca", False),
    ("grajau", "Grajaú", -22.9225, -43.2640, "tijuca", False),
    ("usina", "Usina", -22.9385, -43.2565, "tijuca", False),
    ("alto_boa_vista", "Alto da Boa Vista", -22.9620, -43.2780, "tijuca", True),
    ("mangueira", "Mangueira", -22.9050, -43.2395, "tijuca", False),
    ("benfica", "Benfica", -22.8930, -43.2380, "tijuca", False),
    ("caju", "Caju", -22.8810, -43.2235, "tijuca", False),
    # ---------------- NITERÓI ----------------
    ("arariboia", "Praça Araribóia", -22.8935, -43.1245, "niteroi", False),
    ("barreto", "Barreto", -22.8660, -43.1030, "niteroi", False),
    ("fonseca", "Fonseca", -22.8840, -43.0890, "niteroi", False),
    ("mac", "MAC / Boa Viagem", -22.9070, -43.1262, "niteroi", False),
    ("icarai", "Icaraí", -22.9045, -43.1110, "niteroi", False),
    ("santa_rosa", "Santa Rosa", -22.8985, -43.0965, "niteroi", False),
    ("sao_francisco", "São Francisco", -22.9165, -43.1000, "niteroi", False),
    ("charitas", "Charitas", -22.9290, -43.1035, "niteroi", False),
    ("jurujuba", "Jurujuba", -22.9310, -43.1170, "niteroi", False),
    ("fortaleza", "Fortaleza de Santa Cruz", -22.9375, -43.1330, "niteroi", False),
    ("largo_batalha", "Largo da Batalha", -22.9050, -43.0700, "niteroi", False),
    ("piratininga", "Piratininga", -22.9405, -43.0620, "niteroi", False),
    ("itaipu", "Itaipu", -22.9600, -43.0450, "niteroi", False),
    # ---------------- SUBÚRBIOS / ZONA NORTE ----------------
    ("engenho_novo", "Engenho Novo", -22.9060, -43.2660, "suburbio", False),
    ("lins", "Lins", -22.9160, -43.2810, "suburbio", False),
    ("meier", "Méier", -22.9020, -43.2800, "suburbio", False),
    ("engenho_dentro", "Engenhão", -22.8935, -43.2925, "suburbio", False),
    ("cachambi", "Cachambi", -22.8880, -43.2760, "suburbio", False),
    ("maria_graca", "Maria da Graça", -22.8845, -43.2600, "suburbio", False),
    ("del_castilho", "Del Castilho", -22.8785, -43.2725, "suburbio", False),
    ("bonsucesso", "Bonsucesso", -22.8670, -43.2560, "suburbio", False),
    ("mare", "Maré", -22.8580, -43.2440, "suburbio", False),
    ("ramos", "Ramos", -22.8475, -43.2555, "suburbio", False),
    ("alemao", "Complexo do Alemão", -22.8595, -43.2710, "suburbio", False),
    ("penha", "Penha", -22.8410, -43.2765, "suburbio", False),
    ("inhauma", "Inhaúma", -22.8730, -43.2870, "suburbio", False),
    ("vicente_carvalho", "Vicente de Carvalho", -22.8530, -43.3125, "suburbio", False),
    ("iraja", "Irajá", -22.8330, -43.3270, "suburbio", False),
    ("madureira", "Madureira", -22.8735, -43.3380, "suburbio", False),
    ("cascadura", "Cascadura", -22.8820, -43.3270, "suburbio", False),
    ("fundao", "Cidade Universitária", -22.8590, -43.2290, "suburbio", False),
    # ---------------- ILHA DO GOVERNADOR ----------------
    ("galeao", "Aeroporto do Galeão", -22.8130, -43.2480, "ilha", False),
    ("jardim_guanabara", "Jardim Guanabara", -22.8140, -43.2030, "ilha", False),
    ("cocota", "Cocotá", -22.8035, -43.1830, "ilha", False),
    ("ribeira", "Ribeira", -22.8255, -43.1700, "ilha", False),
    # ---------------- BARRA / JACAREPAGUÁ ----------------
    ("joa", "Joá", -23.0110, -43.2890, "oeste", False),
    ("jardim_oceanico", "Jardim Oceânico", -23.0090, -43.3110, "oeste", False),
    ("itanhanga", "Itanhangá", -22.9850, -43.3010, "oeste", False),
    ("barra", "Barra da Tijuca", -23.0050, -43.3360, "oeste", False),
    ("alvorada", "Terminal Alvorada", -23.0030, -43.3655, "oeste", False),
    ("riocentro", "Riocentro", -22.9780, -43.4110, "oeste", False),
    ("cidade_de_deus", "Cidade de Deus", -22.9480, -43.3630, "oeste", False),
    ("freguesia_jpa", "Freguesia (JPA)", -22.9400, -43.3420, "oeste", False),
    ("taquara", "Taquara", -22.9230, -43.3720, "oeste", False),
    ("curicica", "Curicica", -22.9560, -43.3860, "oeste", False),
    ("anil", "Anil", -22.9560, -43.3400, "oeste", False),
]

# Ligações de táxi feitas à mão (túneis, estradas de serra) — além das automáticas
MANUAL_TAXI = [
    ("corcovado", "cosme_velho"), ("corcovado", "vista_chinesa"),
    ("vista_chinesa", "jardim_botanico"), ("vista_chinesa", "alto_boa_vista"),
    ("alto_boa_vista", "usina"), ("alto_boa_vista", "itanhanga"),
    ("catumbi", "laranjeiras"),          # Túnel Santa Bárbara
    ("gavea", "sao_conrado"),            # Túnel Zuzu Angel
    ("rocinha", "gavea"),
    ("grajau", "freguesia_jpa"),         # Estrada Grajaú–Jacarepaguá
    ("sao_conrado", "joa"), ("joa", "jardim_oceanico"),
    ("fortaleza", "jurujuba"),
    ("urca", "praia_vermelha"), ("urca", "mourisco"),
    ("santa_teresa", "lapa"), ("santa_teresa", "gloria"), ("santa_teresa", "laranjeiras"), ("santa_teresa", "corcovado"),
    ("vidigal", "leblon"), ("vidigal", "sao_conrado"),
    ("galeao", "fundao"), ("fundao", "mare"), ("galeao", "jardim_guanabara"), ("jardim_guanabara", "cocota"), ("cocota", "ribeira"), ("ribeira", "jardim_guanabara"),
    ("mac", "arariboia"), ("mac", "icarai"), ("charitas", "sao_francisco"), ("charitas", "jurujuba"), ("jurujuba", "sao_francisco"),
    ("itaipu", "piratininga"), ("itaipu", "largo_batalha"), ("grajau", "andarai"), ("grajau", "vila_isabel"),
    ("riocentro", "curicica"), ("riocentro", "alvorada"),
]
# pares que a geração automática não deve ligar
BLOCK_TAXI = [("lagoa", "jardim_alah"), ("jardim_botanico", "jardim_alah"), ("lagoa", "nsp_paz")]

# Ônibus / BRT / VLT (sequências) — cada par consecutivo vira aresta de ônibus
BUS_ROUTES = {
    "Orla (Leme–Barra)": ["leme", "siqueira_campos", "ipanema", "leblon", "sao_conrado", "jardim_oceanico", "barra", "alvorada"],
    "Aterro (Praça XV–Ipanema)": ["praca_xv", "gloria", "largo_machado", "botafogo", "copacabana", "cantagalo", "ipanema"],
    "Rebouças (Rio Comprido–Gávea)": ["rio_comprido", "lagoa", "gavea", "sao_conrado"],
    "Tijuca–Centro": ["tijuca", "afonso_pena", "praca_bandeira", "estacio", "praca_onze", "central", "uruguaiana", "praca_xv"],
    "Jardim Botânico–Centro": ["gavea", "jardim_botanico", "humaita", "botafogo", "largo_machado", "lapa", "carioca"],
    "Santa Bárbara": ["humaita", "laranjeiras", "catumbi", "rio_comprido", "tijuca"],
    "VLT": ["rodoviaria", "gamboa", "praca_maua", "candelaria", "praca_xv", "santos_dumont"],
    "Urca": ["praia_vermelha", "mourisco", "botafogo"],
    "Ponte Rio–Niterói": ["rodoviaria", "arariboia"],
    "Niterói Oceânica": ["arariboia", "santa_rosa", "largo_batalha", "piratininga", "itaipu"],
    "Niterói Orla": ["arariboia", "icarai", "sao_francisco", "jurujuba"],
    "Niterói Norte": ["arariboia", "barreto", "fonseca", "largo_batalha"],
    "Av. Brasil": ["rodoviaria", "caju", "mare", "ramos", "penha", "iraja"],
    "Linha Vermelha": ["rodoviaria", "fundao", "galeao"],
    "Linha Amarela": ["fundao", "bonsucesso", "del_castilho", "freguesia_jpa", "cidade_de_deus", "barra"],
    "Méier": ["maracana", "engenho_novo", "meier", "engenho_dentro", "cascadura", "madureira"],
    "BRT Transcarioca": ["alvorada", "curicica", "taquara", "madureira", "vicente_carvalho", "penha", "fundao", "galeao"],
    "BRT Transolímpica": ["alvorada", "riocentro", "curicica"],
    "Grajaú–Jacarepaguá": ["vila_isabel", "grajau", "freguesia_jpa", "taquara"],
    "Alto da Boa Vista": ["usina", "alto_boa_vista", "itanhanga", "barra"],
    "Ilha": ["galeao", "jardim_guanabara", "cocota", "ribeira"],
    "Lins–Méier": ["tijuca", "lins", "meier", "cachambi", "del_castilho"],
}

# Metrô real (Linhas 1, 2 e 4) — usamos só estações existentes no tabuleiro
METRO_LINES = {
    "Linha 1": ["uruguai", "tijuca", "afonso_pena", "estacio", "praca_onze", "central", "uruguaiana",
                "carioca", "cinelandia", "gloria", "catete", "largo_machado", "flamengo", "botafogo",
                "copacabana", "siqueira_campos", "cantagalo", "ipanema"],
    "Linha 4": ["ipanema", "nsp_paz", "jardim_alah", "leblon", "sao_conrado", "jardim_oceanico"],
    "Linha 2": ["estacio", "cidade_nova", "sao_cristovao", "maracana", "maria_graca", "del_castilho",
                "inhauma", "vicente_carvalho", "iraja"],
}

# Barcas: o transporte especial, só com o bilhete preto do fugitivo
FERRIES = [("praca_xv", "arariboia"), ("praca_xv", "charitas"), ("praca_xv", "cocota")]

# ---------------- GEOGRAFIA DESENHADA À MÃO ----------------
LAGOONS = {
    "Lagoa Rodrigo de Freitas": [(-43.2135, -22.9655), (-43.2050, -22.9668), (-43.2008, -22.9702), (-43.2003, -22.9748),
                                 (-43.2032, -22.9786), (-43.2092, -22.9800), (-43.2160, -22.9790), (-43.2203, -22.9755),
                                 (-43.2198, -22.9700), (-43.2170, -22.9665)],
    "Lagoa da Tijuca": [(-43.300, -22.9965), (-43.312, -22.9905), (-43.326, -22.9885), (-43.341, -22.9890),
                        (-43.353, -22.9915), (-43.350, -22.9960), (-43.335, -22.9982), (-43.318, -22.9988), (-43.306, -23.0010)],
    "Lagoa de Jacarepaguá": [(-43.360, -22.9840), (-43.375, -22.9755), (-43.395, -22.9715), (-43.408, -22.9752),
                             (-43.403, -22.9835), (-43.385, -22.9872), (-43.368, -22.9885)],
    "Lagoa de Marapendi": [(-43.330, -23.0110), (-43.360, -23.0088), (-43.400, -23.0098), (-43.440, -23.0140),
                           (-43.440, -23.0168), (-43.400, -23.0135), (-43.360, -23.0125), (-43.330, -23.0138)],
    "Lagoa de Piratininga": [(-43.098, -22.9480), (-43.085, -22.9455), (-43.072, -22.9478), (-43.070, -22.9545),
                             (-43.085, -22.9568), (-43.099, -22.9540)],
    "Lagoa de Itaipu": [(-43.058, -22.9575), (-43.050, -22.9560), (-43.044, -22.9600), (-43.052, -22.9640), (-43.060, -22.9615)],
}

MOUNTAINS = {  # nome, polígono, altura de referência (para o relevo)
    "Maciço da Tijuca": [(-43.2030, -22.9440), (-43.2120, -22.9380), (-43.2250, -22.9370), (-43.2400, -22.9395),
                         (-43.2520, -22.9360), (-43.2700, -22.9330), (-43.2850, -22.9300), (-43.3000, -22.9300),
                         (-43.3150, -22.9420), (-43.3200, -22.9600), (-43.3100, -22.9780), (-43.2950, -22.9810),
                         (-43.2750, -22.9840), (-43.2600, -22.9800), (-43.2450, -22.9750), (-43.2300, -22.9700),
                         (-43.2200, -22.9615), (-43.2120, -22.9580), (-43.2030, -22.9530), (-43.2000, -22.9480)],
    "Pedra da Gávea": [(-43.2700, -22.9900), (-43.2900, -22.9880), (-43.3000, -22.9950), (-43.2960, -23.0060),
                       (-43.2850, -23.0085), (-43.2720, -23.0030), (-43.2660, -22.9960)],
    "Dois Irmãos": [(-43.2380, -22.9870), (-43.2450, -22.9880), (-43.2460, -22.9925), (-43.2400, -22.9935), (-43.2365, -22.9905)],
    "Serra da Misericórdia": [(-43.2650, -22.8550), (-43.2850, -22.8500), (-43.3050, -22.8580), (-43.3000, -22.8650),
                              (-43.2800, -22.8650), (-43.2650, -22.8625)],
    "Maciço da Pedra Branca": [(-43.4300, -22.9250), (-43.4050, -22.9300), (-43.3950, -22.9450), (-43.4100, -22.9600),
                               (-43.4300, -22.9620)],
    "Parque da Cidade": [(-43.0880, -22.9100), (-43.0730, -22.9150), (-43.0745, -22.9310), (-43.0880, -22.9360),
                         (-43.0935, -22.9280), (-43.0925, -22.9160)],
    "Morro da Viração": [(-43.1120, -22.9345), (-43.1250, -22.9365), (-43.1230, -22.9440), (-43.1110, -22.9420)],
    "Serra da Tiririca": [(-43.0400, -22.9150), (-43.0300, -22.9200), (-43.0300, -22.9450), (-43.0420, -22.9400)],
    "Morro de Santa Teresa": [(-43.1840, -22.9190), (-43.1930, -22.9200), (-43.2000, -22.9290), (-43.1940, -22.9330),
                              (-43.1860, -22.9270)],
    "Morro de São João": [(-43.1880, -22.9560), (-43.1950, -22.9580), (-43.1930, -22.9630), (-43.1860, -22.9615)],
    "Morro dos Cabritos": [(-43.1990, -22.9640), (-43.1950, -22.9690), (-43.1975, -22.9735), (-43.2000, -22.9690)],
}
ROCKS = {  # pães-de-açúcar: rocha nua
    "Pão de Açúcar": ((-43.1567, -22.9490), 0.0022),
    "Morro da Urca": ((-43.1625, -22.9512), 0.0018),
    "Morro Dois Irmãos": ((-43.2415, -22.9905), 0.0016),
}
PEAKS = [("Pico da Tijuca 1.021 m", -43.2852, -22.9445), ("Corcovado 710 m", -43.2105, -22.9519),
         ("Pedra da Gávea 844 m", -43.2838, -23.0015), ("Pão de Açúcar 396 m", -43.1567, -22.9490),
         ("Pedra Bonita", -43.2785, -22.9930)]

PARKS = {
    "Aterro do Flamengo": [(-43.1672, -22.9128), (-43.1712, -22.9195), (-43.1716, -22.9285), (-43.1728, -22.9370),
                           (-43.1772, -22.9420), (-43.1760, -22.9330), (-43.1745, -22.9240), (-43.1720, -22.9160)],
    "Quinta da Boa Vista": [(-43.2265, -22.9040), (-43.2200, -22.9035), (-43.2185, -22.9080), (-43.2245, -22.9092)],
    "Jardim Botânico": [(-43.2285, -22.9655), (-43.2225, -22.9645), (-43.2215, -22.9690), (-43.2280, -22.9700)],
    "Campo de Santana": [(-43.1900, -22.9055), (-43.1870, -22.9058), (-43.1872, -22.9080), (-43.1902, -22.9078)],
    "Bosque da Barra": [(-43.3700, -23.0000), (-43.3600, -22.9970), (-43.3580, -23.0010), (-43.3680, -23.0040)],
}

# Trechos de praia: caixas (lon_min, lat_min, lon_max, lat_max) onde a costa vira areia
BEACHES = [
    (-43.1720, -22.9840, -43.1880, -22.9620),   # Copacabana / Leme
    (-43.1900, -22.9900, -43.2270, -22.9850),   # Arpoador–Ipanema–Leblon
    (-43.2500, -23.0010, -43.2700, -22.9930),   # São Conrado
    (-43.3000, -23.0300, -43.4400, -23.0050),   # Barra
    (-43.1740, -22.9460, -43.1840, -22.9380),   # Botafogo
    (-43.1690, -22.9380, -43.1760, -22.9250),   # Flamengo
    (-43.1000, -22.9100, -43.1220, -22.9020),   # Icaraí
    (-43.0400, -22.9700, -43.0960, -22.9530),   # Piratininga / Itaipu
    (-43.1600, -22.9580, -43.1680, -22.9530),   # Praia Vermelha
]

ROADS = {  # vias expressas (desenho)
    "Ponte Rio–Niterói": [(-43.2050, -22.8925), (-43.1950, -22.8820), (-43.1800, -22.8740), (-43.1600, -22.8700),
                          (-43.1420, -22.8720), (-43.1260, -22.8800), (-43.1180, -22.8840)],
    "Av. Brasil": [(-43.2050, -22.8990), (-43.2250, -22.8900), (-43.2420, -22.8750), (-43.2520, -22.8620),
                   (-43.2650, -22.8450), (-43.2900, -22.8300), (-43.3300, -22.8250), (-43.3700, -22.8250), (-43.4300, -22.8300)],
    "Linha Vermelha": [(-43.2100, -22.8975), (-43.2250, -22.8820), (-43.2310, -22.8660), (-43.2390, -22.8500),
                       (-43.2450, -22.8300), (-43.2550, -22.8000)],
    "Linha Amarela": [(-43.2380, -22.8600), (-43.2600, -22.8720), (-43.2800, -22.8850), (-43.3050, -22.9050),
                      (-43.3300, -22.9280), (-43.3450, -22.9500), (-43.3550, -22.9700), (-43.3650, -22.9950)],
    "Av. das Américas": [(-43.3050, -23.0075), (-43.3300, -23.0040), (-43.3600, -23.0015), (-43.3900, -23.0030), (-43.4400, -23.0080)],
    "Elevado do Joá": [(-43.2330, -22.9790), (-43.2500, -22.9900), (-43.2650, -22.9975), (-43.2800, -23.0090), (-43.2950, -23.0110), (-43.3050, -23.0080)],
    "Av. Presidente Vargas": [(-43.1780, -22.9010), (-43.1910, -22.9040), (-43.2050, -22.9095), (-43.2130, -22.9110)],
    "Aterro": [(-43.1680, -22.9110), (-43.1722, -22.9210), (-43.1728, -22.9320), (-43.1765, -22.9420), (-43.1820, -22.9490)],
    "Rebouças": [(-43.2055, -22.9240), (-43.2090, -22.9400), (-43.2075, -22.9580), (-43.2045, -22.9640)],
    "Niterói": [(-43.1240, -22.8935), (-43.1100, -22.8960), (-43.0960, -22.8990), (-43.0700, -22.9050), (-43.0450, -22.9150)],
    "Estrada Grajaú–Jacarepaguá": [(-43.2640, -22.9225), (-43.2900, -22.9310), (-43.3200, -22.9350), (-43.3420, -22.9400)],
    "Estrada da Tijuca": [(-43.2565, -22.9385), (-43.2700, -22.9550), (-43.2780, -22.9620), (-43.2950, -22.9790), (-43.3010, -22.9850)],
}
RAILWAYS = {
    "SuperVia": [(-43.1910, -22.9040), (-43.2200, -22.9050), (-43.2500, -22.9050), (-43.2800, -22.9000),
                 (-43.3000, -22.8900), (-43.3400, -22.8750), (-43.3800, -22.8620), (-43.4300, -22.8600)],
    "SuperVia Leopoldina": [(-43.2100, -22.9020), (-43.2350, -22.8900), (-43.2560, -22.8680), (-43.2700, -22.8420),
                            (-43.2900, -22.8250), (-43.3200, -22.8100)],
    "Bondinho": [(-43.1652, -22.9552), (-43.1625, -22.9512), (-43.1567, -22.9490)],
}

WATER_LABELS = [
    ("Baía de Guanabara", -43.155, -22.855, 46, 0),
    ("Oceano Atlântico", -43.200, -23.018, 60, 0),
    ("Lagoa Rodrigo de Freitas", -43.2100, -22.9728, 9, 0),
    ("Lagoa da Tijuca", -43.327, -22.9935, 10, 0),
    ("Lagoa de Jacarepaguá", -43.385, -22.9795, 10, 0),
    ("Lagoa de Marapendi", -43.380, -23.0118, 8, -2),
    ("Enseada de Botafogo", -43.1715, -22.9440, 9, 0),
]
LAND_LABELS = [
    ("PARQUE NACIONAL DA TIJUCA", -43.268, -22.951, 22, -12),
    ("ILHA DO GOVERNADOR", -43.215, -22.800, 22, -8),
    ("NITERÓI", -43.085, -22.885, 34, 0),
    ("ZONA NORTE", -43.320, -22.895, 30, 0),
    ("BARRA DA TIJUCA", -43.390, -23.000, 20, -3),
    ("JACAREPAGUÁ", -43.360, -22.930, 22, 0),
    ("CENTRO", -43.1890, -22.8985, 16, 0),
    ("ZONA SUL", -43.1920, -22.9640, 16, 0),
]

REGION_LABEL = {"centro": "Centro", "zona_sul": "Zona Sul", "tijuca": "Grande Tijuca", "niteroi": "Niterói",
                "suburbio": "Zona Norte", "ilha": "Ilha do Governador", "oeste": "Barra / Jacarepaguá"}

VARIANTS = {
    "pequeno": {
        "nome": "Rio Essencial (Centro + Zona Sul)",
        "jogadores": [2, 3],
        "regioes": ["centro", "zona_sul"],
        "rodadas": 20,
        "aparicoes": [3, 8, 13, 18, 20],
        "peoes_detetive": 2,
        "notas": "2 jogadores: o detetive controla 2 peões. 3 jogadores: 2 detetives com 1 peão cada.",
        "bilhetes_detetive": {"taxi": 9, "onibus": 6, "metro": 3},
        "bilhetes_fugitivo": {"taxi": 4, "onibus": 3, "metro": 2, "secreto": 2, "duplo": 1},
    },
    "medio": {
        "nome": "Rio Clássico (+ Tijuca e Niterói)",
        "jogadores": [4, 5],
        "regioes": ["centro", "zona_sul", "tijuca", "niteroi"],
        "rodadas": 22,
        "aparicoes": [3, 8, 13, 18, 22],
        "peoes_detetive": [3, 4],
        "notas": "1 fugitivo + 3 ou 4 detetives. Bilhetes secretos do fugitivo = nº de detetives.",
        "bilhetes_detetive": {"taxi": 10, "onibus": 8, "metro": 4},
        "bilhetes_fugitivo": {"taxi": 4, "onibus": 3, "metro": 3, "secreto": "n_detetives", "duplo": 2},
    },
    "grande": {
        "nome": "Grande Rio (cidade inteira)",
        "jogadores": [6],
        "regioes": ["centro", "zona_sul", "tijuca", "niteroi", "suburbio", "ilha", "oeste"],
        "rodadas": 24,
        "aparicoes": [3, 8, 13, 18, 24],
        "peoes_detetive": 5,
        "notas": "1 fugitivo + 5 detetives.",
        "bilhetes_detetive": {"taxi": 11, "onibus": 8, "metro": 4},
        "bilhetes_fugitivo": {"taxi": 4, "onibus": 3, "metro": 3, "secreto": 5, "duplo": 2},
    },
}
