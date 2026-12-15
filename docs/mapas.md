# Mapas: formato e como criar o do Rio de Janeiro

## 1. Conceito

O jogo é orientado a mapas. Um **pacote de cidade** tem três partes:

1. **Imagem de fundo:** só ilustração, sem lógica nenhuma.
2. **Grafo:** estações com coordenadas sobre a imagem e conexões tipadas.
3. **Catálogo de transportes:** quais tipos existem na cidade, que bilhete cada um consome, cor e
   ícone.

```
maps/
  rio-de-janeiro/
    map.json          # grafo + metadados (validado por Zod)
    background.webp   # SVG, PNG ou WebP; quanto maior, melhor no zoom
    thumbnail.webp    # opcional
    ATTRIBUTION.md    # créditos e licença dos dados de base
    README.md         # o recorte, os transportes e os avisos esperados
  rio-centro-sul/     # o Rio em três tamanhos (§6)
  grande-rio/
  __fixtures__/
    tiny-city/        # mapa mínimo para testes (Fase 1)
```

## 2. Esquema do `map.json`

```jsonc
{
  "id": "rio-de-janeiro",
  "name": "Rio de Janeiro",
  "version": 1,
  "background": { "file": "background.svg", "width": 4000, "height": 3000 },
  "transports": [
    {
      "id": "taxi",
      "label": "Táxi",
      "ticket": "taxi",
      "color": "#4C9BE8",
      "specialOnly": false,
      "pattern": "solid", // opcional: solid | dashed | dotted | double
      "icon": "car", // opcional
    },
    { "id": "bus", "label": "Ônibus", "ticket": "bus", "color": "#E8833A", "specialOnly": false },
    {
      "id": "metro",
      "label": "Metrô",
      "ticket": "metro",
      "color": "#8E44AD",
      "specialOnly": false,
    },
    { "id": "barca", "label": "Barca", "ticket": "black", "color": "#0E7C7B", "specialOnly": true },
  ],
  "stations": [{ "id": 1, "x": 1820, "y": 940, "label": "Praça XV" }],
  "connections": [{ "a": 1, "b": 2, "transport": "taxi" }],
  "startStations": [4, 9, 15, 22, 31, 38, 45, 57, 63, 70, 84, 96, 102, 115, 127, 133, 149, 160],
  // Opcionais (ADR-0010):
  "rules": { "maxRounds": 22, "revealRounds": [3, 8, 12, 17, 22], "doubleMoves": 1 },
  "recommendedDetectives": { "min": 3, "max": 4 },
  "attribution": "Limites de bairros: Prefeitura do Rio (data.rio), ODbL",
  "drawingScale": 0.7,
}
```

> **Paleta provisória.** As cores acima são só um ponto de partida e a paleta definitiva sai na
> Fase 4. Os transportes também precisam se distinguir sem depender da cor: para isso servem os
> campos opcionais `pattern` (padrão da linha: `solid`, `dashed`, `dotted` ou `double`) e `icon`.

Regras do formato:

- As coordenadas `x` e `y` estão em **pixels da imagem original**. O cliente escala para a tela.
- As conexões são **não direcionadas** e aparecem uma vez só (o loader cria as duas direções).
- Duas estações podem ter várias conexões, uma por tipo de transporte.
- `label` é opcional e ajuda na ambientação ("Central do Brasil", "Leblon").
- Os tipos de bilhete do jogo são fixos: `taxi`, `bus`, `metro` e `black`. Cada transporte da
  cidade **mapeia** para um deles. Assim, um VLT pode consumir bilhete de ônibus sem mudar nenhuma
  regra.
- `startStations` é **próprio de cada cidade**. Os números do exemplo são ilustrativos.
- O `id` do mapa é o **nome da pasta**, em kebab-case (`rio-de-janeiro`).
- `background.file` e `thumbnail` são **nomes de arquivo da própria pasta**, sem barras nem `..`.
- O esquema é estrito: um campo desconhecido (por exemplo, `lable`) é erro.

### Variantes por mapa (ADR-0010)

Quatro campos opcionais deixam a cidade ajustar a partida sem mudar código:

- **`rules`:** sobrescreve parte das regras base (`GameRules`): `maxRounds`, `revealRounds`,
  `detectiveTickets`, `fugitiveTickets`, `blackTickets` (um número, ou `"one-per-detective"`) e
  `doubleMoves`. Só entra o que muda. A faixa de detetives (2–5) e os policiais são da sala, e não
  entram aqui. As regras ficam fixas no início de cada partida.
- **`recommendedDetectives: { min, max }`:** para quantos detetives o mapa foi feito, entre 2 e 5.
  Ao mudar o número de detetives na criação da sala ou no lobby, o mapa muda junto, se o atual não
  for indicado e outro for. Escolher o mapa à mão continua livre.
- **`attribution`:** um crédito curto dos dados de base, exibido no canto do tabuleiro. O
  `ATTRIBUTION.md` continua com os detalhes.
- **`drawingScale`:** multiplica o tamanho das estações e das linhas (padrão 1). A unidade de
  desenho é o maior lado da imagem dividido por 500. Num mapa denso, valores abaixo de 1 evitam que
  estações vizinhas se encostem.

## 3. Validações automáticas (obrigatórias para todo mapa)

O `validateMap` do `@foragido/map-tools` confere o esquema Zod e depois as regras abaixo. Cada
problema traz um código, uma mensagem e as estações envolvidas. Os limites são configuráveis
(`ValidationOptions`).

**Erros** (o mapa não pode ser usado):

| Código                                             | Regra                                                                              |
| -------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `schema`                                           | o arquivo segue o esquema (campos, tipos, cores `#RRGGBB`, ids inteiros)           |
| `duplicate-station`, `duplicate-transport`         | ids únicos                                                                         |
| `unknown-station`, `unknown-transport`             | conexões só citam estações e transportes que existem                               |
| `self-loop`, `duplicate-connection`                | nenhuma conexão liga a estação a ela mesma, nem se repete no mesmo tipo            |
| `special-ticket-mismatch`                          | transporte especial ⇔ bilhete preto                                                |
| `station-without-taxi`                             | toda estação tem pelo menos uma conexão de táxi                                    |
| `taxi-disconnected`                                | o grafo só de táxi é conexo (o detetive sempre chega, nem que devagar)             |
| `unknown-start-station`, `duplicate-start-station` | as estações de início existem e não se repetem                                     |
| `too-few-start-stations`                           | há pelo menos 18 estações de início                                                |
| `out-of-bounds`                                    | toda estação fica dentro da imagem de fundo                                        |
| `invalid-rules`                                    | as regras da cidade valem sobre as regras base (ex.: aparição até a última rodada) |
| `invalid-recommendation`                           | os detetives indicados ficam entre 2 e 5, com o mínimo até o máximo                |
| `file-missing`, `invalid-json`, `id-mismatch`      | (pacote em disco) o `map.json` e a imagem existem, e o `id` é o nome da pasta      |

"Táxi" é qualquer transporte da cidade que consome bilhete de táxi. Do mesmo jeito, uma "estação de
metrô" é a que tem alguma conexão que consome bilhete de metrô. Por isso a checagem "toda estação
de metrô tem conexão de metrô" não existe: ela seria sempre verdadeira (ADR-0004).

**Avisos** (o mapa funciona, mas vale olhar):

| Código                         | Regra (padrão)                                                  |
| ------------------------------ | --------------------------------------------------------------- |
| `dead-end`                     | estação com um vizinho só (beco sem saída)                      |
| `overlapping-stations`         | duas estações a menos de 30 px                                  |
| `metro-coverage`               | metrô fora de 10–15% das estações                               |
| `start-stations-too-close`     | estações de início a menos de 2 movimentos de táxi uma da outra |
| `too-many-special-connections` | mais de 3 conexões especiais                                    |

**Métricas:** estações, conexões por transporte, distribuição de graus (vizinhos distintos),
cobertura do metrô e número de estações de início.

### Ferramentas

- **`pnpm map:check <cidade>`** valida uma cidade e mostra erros, avisos e métricas. Ele sai com
  código 1 se houver erro. Aceita:
  - o id da cidade, procurado em `maps/` e depois em `maps/__fixtures__/`;
  - o caminho de uma pasta;
  - `--all`, que valida todas as cidades e os mapas de teste.

  O `pnpm verify` (e portanto a CI) roda `map:check --all`.

- **Editor visual em `/editor`** (só com `pnpm dev`): veja o passo 4.

## 4. Passo a passo para criar o mapa do Rio

> O Rio já está pronto, em três mapas (§6). O passo a passo abaixo é o roteiro original da Fase 2 e
> continua valendo como guia para uma cidade nova.

**Passo 1: definir o recorte.** A sugestão é **Centro, Zona Sul, parte da Zona Norte (Tijuca,
Maracanã) e Niterói**, este último ligado pela barca. São mais ou menos 150 a 200 estações. A Barra
fica para uma expansão (é longe e esticaria demais o mapa).

**Passo 2: escolher os transportes reais que viram regra.**

| No jogo    | No Rio                                                    | Bilhete               |
| ---------- | --------------------------------------------------------- | --------------------- |
| Táxi       | ruas (ligações curtas entre vizinhos)                     | táxi                  |
| Ônibus     | grandes eixos (Av. Brasil, Presidente Vargas, orla) e BRT | ônibus                |
| Metrô      | Linhas 1, 2 e 4                                           | metrô                 |
| Especial   | Barca Praça XV ↔ Araribóia (Niterói)                      | preto (só o fugitivo) |
| (opcional) | VLT no Centro                                             | ônibus                |

**Passo 3: fazer a imagem de fundo.** A ilustração tem de ser **original**. Não use prints do
Google Maps, que têm restrição de licença. As opções, da mais simples para a mais trabalhosa:

- **a) A partir do OpenStreetMap:** exporte a região com QGIS ou com um estilo personalizado no
  Maputnik e gere um SVG ou PNG estilizado, com cores de "tabuleiro", ruas simplificadas e sem
  rótulos. Os dados do OSM são ODbL, então inclua "© OpenStreetMap contributors" em
  `ATTRIBUTION.md` e no rodapé do jogo.
- **b) Ilustração própria:** em Figma, Inkscape ou Illustrator, use o recorte do OSM como camada
  de referência e desenhe por cima: litoral, Baía de Guanabara, Lagoa, morros (Pão de Açúcar,
  Corcovado, Dois Irmãos) e grandes avenidas.
- Exporte como **SVG** (ou WebP de 4000 × 3000 ou mais), **sem os pontos das estações**. As
  estações e as linhas são desenhadas pelo jogo por cima, o que permite destaques, animações e
  acessibilidade.

> Na Fase 2, enquanto a arte final não estiver pronta, usamos um `background.svg` **provisório**
> (contorno simplificado da costa e da baía, em blocos) para os testes ponta a ponta.

**Passo 4: posicionar estações e conexões no editor de mapas** (`pnpm dev` e abra
`http://localhost:5173/editor`; o editor só existe em desenvolvimento):

1. Abra um mapa do repositório, importe um `map.json` ou crie um mapa novo, informando o id (nome da
   pasta), o nome e o tamanho da imagem. Em "Imagem de fundo", escolha o `background.svg`.
2. Use as ferramentas:
   - **Estação (E):** um clique cria uma estação, com numeração automática;
   - **Conexão (C):** escolha o transporte (de 1 a 9) e clique nas estações em sequência para
     ligá-las. Clicar de novo numa conexão existente a desliga, e Esc encerra a sequência;
   - **Selecionar (V):** arrastar uma estação a move, e arrastar o fundo move a vista;
   - **Apagar (X):** remove a estação clicada.

   A roda do mouse aproxima a vista. O inspetor edita o número, o nome, a estação de início e as
   conexões da estação selecionada. Ctrl+Z desfaz e Ctrl+Shift+Z refaz.

3. O painel de validação (§3) se atualiza a cada alteração. Clicar num problema destaca as estações
   envolvidas.
4. Clique em "Baixar map.json" (ou "Copiar JSON") e salve em `maps/<id>/map.json`. O trabalho também
   fica salvo no navegador até você abrir outro mapa.
5. Rode `pnpm map:check <id>`.

Dicas de _game design_ para o Rio:

- O metrô deve ser **raro e poderoso**: de 10 a 15% das estações, com saltos longos (por exemplo,
  Botafogo → Carioca).
- Os morros e a Lagoa são **barreiras naturais**. Deixe poucas ligações em volta deles, porque isso
  cria gargalos interessantes.
- A barca é a "rota de fuga" do fugitivo. Use no máximo 2 ou 3 conexões especiais (por exemplo,
  Praça XV ↔ Araribóia e Praça XV ↔ Paquetá, se Paquetá entrar no mapa).
- Distribua as estações de início para que ninguém comece a menos de 2 movimentos de táxi de outro
  jogador.

**Passo 5: testar o equilíbrio.** Rode partidas entre bots (Fase 5) e acompanhe a taxa de vitória
do fugitivo. O alvo fica entre 40% e 55%. Se ficar fora disso, ajuste as ligações de metrô e
ônibus.

## 5. Adicionar uma nova cidade (critério de pronto)

Criar uma pasta em `maps/` com um `map.json` válido deve bastar, **sem nenhuma alteração de
código**. Um teste de integração (`packages/map-tools/src/node/catalog.test.ts`) prova isso: ele
copia o mapa fictício `maps/__fixtures__/tiny-city` para uma pasta nova, que entra no catálogo e
roda uma partida.

## 6. O Rio de Janeiro

O Rio tem três mapas, um para cada tamanho de mesa, com a mesma arte e a mesma rede:

| Mapa             | Estações | Recorte                                           | Detetives | Regras próprias                                                             |
| ---------------- | -------- | ------------------------------------------------- | --------- | --------------------------------------------------------------------------- |
| `rio-centro-sul` | 45       | Centro e Zona Sul                                 | 2         | 20 rodadas, 6 aparições, detetive 11/8/4, fugitivo 4/3/2, 2 pretos, 1 duplo |
| `rio-de-janeiro` | 72       | + Grande Tijuca, Maracanã, São Cristóvão, Niterói | 3–4       | 22 rodadas, aparições em 3, 8, 12, 17 e 22, 1 duplo                         |
| `grande-rio`     | 105      | a cidade inteira, a Ilha do Governador e Niterói  | 5         | bilhetes de detetive 12/9/4; `drawingScale` 0,7                             |

- **Arte:** os fundos `background.webp` saem do gerador em `tools/rio-art/`, a partir dos limites
  de bairros da Prefeitura (Data.Rio, ODbL) e da malha municipal do IBGE. Morros, lagoas, ruas e
  marcos são desenhados pelo gerador. Os créditos estão no `ATTRIBUTION.md` de cada mapa e no canto
  do tabuleiro.
- **Rede:** metrô nas Linhas 1, 2 e 4 reais, estação a estação; ônibus e BRT nos corredores reais;
  VLT no Centro (bilhete de ônibus); barcas da Praça XV para Araribóia, Charitas e Cocotá (bilhete
  preto); táxi entre vizinhas sem cruzar mar, lagoa ou serra, e pela Ponte Rio–Niterói.
- **O `map.json` é a fonte da verdade do grafo.** A importação do gerador foi feita uma vez
  (2026-12-15). Desde então, ajuste o grafo no editor ou à mão. O gerador só serve para redesenhar
  os fundos (veja o `README.md` de `tools/rio-art/`).
- **Avisos esperados:** o metrô atende de 30% a 44% das estações, porque segue as linhas reais, e a
  Fortaleza de Santa Cruz é beco sem saída. No mapa pequeno, três pares de estações de início ficam
  a 1 táxi de distância.
- **Equilíbrio:** `docs/equilibrio/<id>.md`, medido com bots difícil contra difícil nos detetives
  indicados.
