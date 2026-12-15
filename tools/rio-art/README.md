# Gerador da arte do Rio

Scripts em Python que desenham os fundos dos três mapas do Rio (`maps/rio-centro-sul`,
`maps/rio-de-janeiro` e `maps/grande-rio`). Ficam fora do monorepo: não entram no `pnpm verify` nem
na CI.

| Arquivo          | O que tem                                                                                                                                            |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rio_data.py`    | as estações (lat/lon), as linhas de ônibus, metrô e barca, as ligações manuais de táxi, os morros, as lagoas, os parques e as variantes (`VARIANTS`) |
| `build_board.py` | a projeção, a geometria (costa, bairros, água), o grafo, as variantes, o JSON e o desenho em SVG                                                     |
| `art.py`         | a camada artística: telhados, árvores, ícones dos pontos turísticos, barcos e ondas                                                                  |

## O `map.json` é a fonte da verdade do grafo

Os tabuleiros foram importados para `maps/` uma vez, em 2026-12-15. Desde então, estações,
conexões, estações de início e regras são editadas no `map.json` (à mão ou no `/editor`). O JSON
que este gerador escreve em `data/` **não** é usado pelo jogo.

O gerador continua útil para **regerar os fundos** (`maps/rio-*.webp`), por exemplo para mudar o
estilo da arte. As coordenadas do `map.json` estão em pixels da imagem, e a imagem cobre o
`viewBox` de cada variante, que depende das estações dela. Se você mudar as estações em
`rio_data.py` ou as regiões de `VARIANTS`, o `viewBox` muda, e as estações do `map.json` deixam de
cair no lugar certo. A conversão usada na importação foi
`x_imagem = (x − viewBox.x) × largura / viewBox.largura` (idem para `y`).

## Como regerar os fundos

1. Instale as dependências: Python 3 com `pip install -r requirements.txt` e o `rsvg-convert`
   (pacote `librsvg2-bin`). As fontes Fira Sans e Crimson Text precisam estar instaladas para o
   texto da arte sair igual.
2. Baixe os dados de base (não ficam no repositório):
   - `Limite_de_Bairros.geojson`: limites de bairros da Prefeitura do Rio (Data.Rio, licença ODbL),
     do repositório `DATAUNIRIO/Mapas_e_Shapesfiles` (pasta `rio`);
   - `geojs-33-mun.json`: municípios do estado do Rio (malha do IBGE), do repositório
     `tbrugz/geodata-br` (pasta `geojson`).
3. Rode numa pasta de trabalho fora do repositório:

   ```sh
   python3 build_board.py --bairros Limite_de_Bairros.geojson --municipios geojs-33-mun.json --out /tmp/rio-art
   ```

   Saem `maps/rio-{pequeno,medio,grande}.webp` (só o fundo), `previews/` (fundo com a rede, para
   conferir) e `data/` (o JSON do gerador).

4. Copie cada fundo para a pasta da cidade, com o nome `background.webp`: `pequeno` vai para
   `rio-centro-sul`, `medio` para `rio-de-janeiro` e `grande` para `grande-rio`. Rode
   `pnpm map:check --all` e confira o tabuleiro no jogo.

Os créditos dos dados ficam no `ATTRIBUTION.md` de cada cidade e no campo `attribution` do
`map.json`, que aparece no canto do tabuleiro.
