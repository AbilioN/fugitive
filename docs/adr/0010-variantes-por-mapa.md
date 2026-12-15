# ADR-0010: Variantes por mapa

- **Status:** aceito
- **Data:** 2026-12-15

## Contexto

A arte definitiva do Rio chegou com três tabuleiros de tamanhos diferentes: Centro e Zona Sul (45
estações), Rio de Janeiro com a Tijuca e Niterói (72) e o Grande Rio (105). Cada um foi pensado
para um número de detetives e tem regras próprias: 20, 22 ou 24 rodadas, com outras rodadas de
aparição e outros bilhetes.

Até aqui, um mapa era só o grafo e a imagem. As regras vinham todas de `BASE_RULES`, e o lobby não
tinha como saber para quantos detetives um mapa foi feito. Além disso, o desenho das estações é
proporcional ao tamanho da imagem: num mapa denso, como o do Grande Rio, as estações do Centro se
encostam. E a arte usa dados com licença ODbL, que pedem crédito visível no jogo.

## Decisão

O `map.json` ganha quatro campos **opcionais**. Um mapa sem eles continua igual.

- **`rules`:** sobrescreve parte de `GameRules`: `maxRounds`, `revealRounds`,
  `detectiveTickets`, `fugitiveTickets`, `blackTickets` e `doubleMoves`. A faixa de detetives
  (2–5) e os policiais continuam sendo da sala, porque são limites do lobby e não da cidade.
- **`recommendedDetectives: { min, max }`:** para quantos detetives o mapa foi pensado. É só uma
  dica: o lobby sugere o mapa, mas não proíbe outra escolha.
- **`attribution`:** um crédito curto, exibido num canto do tabuleiro. O `ATTRIBUTION.md` da
  cidade continua com os detalhes.
- **`drawingScale`:** multiplica a unidade de desenho das estações e das linhas (padrão 1).

### Onde as regras da cidade entram

- **No domínio**, o `CityGraph` passa a ter `rules`: as `BASE_RULES` com as sobrescritas da
  cidade, validadas pelo `validateRules` no `CityGraph.create`. O `roomRules(settings, cityRules)`
  junta as regras da cidade com os policiais da sala.
- **Na aplicação e no simulador**, o `startGame` e o `simulateGame` usam o `graph.rules`. O port
  `MapCatalog` não muda.
- **As visões não mudam:** o número de rodadas e as aparições já vinham do estado da partida.
- **O `map-tools`** valida os campos novos. Ele recusa regras inválidas (`invalid-rules`) e uma
  recomendação fora de 2–5 ou com `min > max` (`invalid-recommendation`). O resumo do catálogo
  (`GET /maps`) passa a levar as rodadas e a recomendação.
- **O editor** preserva os campos novos ao exportar o `map.json`.

### O lobby escolhe o mapa pelo número de detetives

Na criação da sala e no lobby, quando o anfitrião muda o número de detetives, o mapa muda junto se
o atual não for indicado para esse número e houver outro que seja. Escolher o mapa à mão não mexe
no número de detetives.

## Consequências

- Uma cidade nova continua sem exigir código, e agora pode trazer as próprias regras.
- O equilíbrio passa a ser medido por mapa, nos detetives indicados de cada um
  (`docs/equilibrio/<id>.md`).
- As regras de uma partida ficam fixas no `GameStarted`. Mudar o `rules` de um mapa não afeta as
  partidas em andamento.
- O sorteio das estações de início não mudou: continua uma lista só por cidade, com pelo menos 18.
