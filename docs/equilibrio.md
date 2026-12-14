# Equilíbrio: Rio de Janeiro

Taxa de vitória do fugitivo em partidas entre bots no mapa `rio-de-janeiro`. Sem policiais.
O alvo é 40%–55%. O intervalo é o de 95% (Wilson).

Gerado com `pnpm sim --map rio --games 1000 --matrix --report docs/equilibrio.md`.

| Detetives | Partidas | Fugitivo | Bots detetives | Fugitivo vence | Intervalo | No alvo | Captura | Fugitivo preso | Fugitivo escapa | Detetives presos | Rodadas (média) |
| --------: | -------: | :------- | :------------- | -------------: | :-------: | :-----: | ------: | -------------: | --------------: | ---------------: | --------------: |
|         2 |     1000 | Fácil    | Fácil          |            42% |  38–45%   |   sim   |     581 |              4 |               0 |              415 |            13,9 |
|         2 |     1000 | Fácil    | Médio          |            17% |  15–20%   | abaixo  |     819 |              9 |               0 |              172 |             9,8 |
|         2 |     1000 | Fácil    | Difícil        |             2% |   1–3%    | abaixo  |     973 |              7 |               0 |               20 |             5,8 |
|         2 |     1000 | Médio    | Fácil          |            84% |  81–86%   |  acima  |     159 |              2 |              17 |              822 |            20,0 |
|         2 |     1000 | Médio    | Médio          |            63% |  60–66%   |  acima  |     367 |              4 |              36 |              593 |            18,0 |
|         2 |     1000 | Médio    | Difícil        |            34% |  31–37%   | abaixo  |     650 |             14 |              53 |              283 |            14,5 |
|         2 |     1000 | Difícil  | Fácil          |            99% |  98–99%   |  acima  |      11 |              2 |              14 |              973 |            21,5 |
|         2 |     1000 | Difícil  | Médio          |            92% |  90–94%   |  acima  |      76 |              4 |              31 |              889 |            21,2 |
|         2 |     1000 | Difícil  | Difícil        |            81% |  79–84%   |  acima  |     178 |              8 |              90 |              724 |            20,3 |
|         3 |     1000 | Fácil    | Fácil          |            24% |  22–27%   | abaixo  |     747 |             10 |               1 |              242 |            11,2 |
|         3 |     1000 | Fácil    | Médio          |             9% |   7–11%   | abaixo  |     903 |             10 |               0 |               87 |             7,9 |
|         3 |     1000 | Fácil    | Difícil        |             0% |   0–1%    | abaixo  |     990 |              8 |               0 |                2 |             4,7 |
|         3 |     1000 | Médio    | Fácil          |            74% |  72–77%   |  acima  |     242 |             14 |              61 |              683 |            19,6 |
|         3 |     1000 | Médio    | Médio          |            52% |  49–55%   |   sim   |     452 |             25 |              77 |              446 |            17,0 |
|         3 |     1000 | Médio    | Difícil        |            22% |  20–25%   | abaixo  |     753 |             25 |              77 |              145 |            12,8 |
|         3 |     1000 | Difícil  | Fácil          |            92% |  90–94%   |  acima  |      68 |              9 |              57 |              866 |            21,4 |
|         3 |     1000 | Difícil  | Médio          |            81% |  78–83%   |  acima  |     182 |              8 |             106 |              704 |            20,4 |
|         3 |     1000 | Difícil  | Difícil        |            61% |  58–64%   |  acima  |     372 |             18 |             166 |              444 |            17,7 |
|         4 |     1000 | Fácil    | Fácil          |            14% |  12–17%   | abaixo  |     844 |             11 |               1 |              144 |             9,0 |
|         4 |     1000 | Fácil    | Médio          |             4% |   3–6%    | abaixo  |     943 |             13 |               1 |               43 |             6,5 |
|         4 |     1000 | Fácil    | Difícil        |             0% |   0–1%    | abaixo  |     990 |              9 |               0 |                1 |             3,9 |
|         4 |     1000 | Médio    | Fácil          |            68% |  65–71%   |  acima  |     284 |             34 |             113 |              569 |            19,0 |
|         4 |     1000 | Médio    | Médio          |            40% |  37–43%   |   sim   |     560 |             40 |              98 |              302 |            15,3 |
|         4 |     1000 | Médio    | Difícil        |            11% |   9–13%   | abaixo  |     847 |             46 |              59 |               48 |            10,1 |
|         4 |     1000 | Difícil  | Fácil          |            88% |  86–90%   |  acima  |      95 |             23 |             132 |              750 |            21,4 |
|         4 |     1000 | Difícil  | Médio          |            65% |  62–68%   |  acima  |     317 |             36 |             183 |              464 |            18,6 |
|         4 |     1000 | Difícil  | Difícil        |            36% |  33–39%   | abaixo  |     611 |             32 |             177 |              180 |            14,0 |
|         5 |     1000 | Fácil    | Fácil          |            11% |   9–13%   | abaixo  |     882 |              9 |               2 |              107 |             8,1 |
|         5 |     1000 | Fácil    | Médio          |             2% |   1–3%    | abaixo  |     962 |             21 |               0 |               17 |             5,3 |
|         5 |     1000 | Fácil    | Difícil        |             0% |   0–0%    | abaixo  |     987 |             13 |               0 |                0 |             3,3 |
|         5 |     1000 | Médio    | Fácil          |            57% |  54–60%   |  acima  |     399 |             32 |             167 |              402 |            17,7 |
|         5 |     1000 | Médio    | Médio          |            30% |  27–33%   | abaixo  |     631 |             67 |             130 |              172 |            13,5 |
|         5 |     1000 | Médio    | Difícil        |             4% |   3–6%    | abaixo  |     901 |             55 |              36 |                8 |             8,1 |
|         5 |     1000 | Difícil  | Fácil          |            76% |  74–79%   |  acima  |     202 |             35 |             203 |              560 |            20,2 |
|         5 |     1000 | Difícil  | Médio          |            50% |  47–53%   |   sim   |     444 |             53 |             211 |              292 |            16,6 |
|         5 |     1000 | Difícil  | Difícil        |            15% |  13–17%   | abaixo  |     788 |             63 |              97 |               52 |            10,3 |

## Leitura

Comentário escrito à mão. O `pnpm sim` troca só a tabela acima e mantém esta seção, que precisa
ser revista quando os números mudarem. A leitura abaixo é a do fim da Fase 5, sobre o mapa
provisório do Rio: 42 estações, das quais 25 são becos sem saída.

- **A referência é difícil contra difícil**, os dois lados jogando o melhor que sabem. Nela a taxa
  do fugitivo cai de 81% (2 detetives) para 61% (3), 36% (4) e 15% (5). O alvo de 40–55% fica
  entre 3 e 4 detetives: 4 ficam um pouco abaixo, e 3 ficam acima. Em médio contra médio, 3 e 4
  detetives já caem no alvo (52% e 40%).
- **Os detetives presos puxam a taxa para cima.** Quase toda vitória do fugitivo vem de
  "detetives presos", e não de escapar até a rodada 24. Os detetives têm 22 bilhetes (10 de táxi,
  8 de ônibus e 4 de metrô) para 24 rodadas, e mover é obrigatório. Além disso, num beco servido
  só por táxi, um detetive fica parado quando acabam os táxis. Com poucos detetives, a partida se
  decide mais pelo desgaste do que pela caça.
- **A captura puxa a taxa para baixo.** Com 5 detetives num mapa de 42 estações, a captura encerra
  79% das partidas difícil contra difícil, em 10 rodadas em média. Isso acontece antes da segunda
  aparição (rodada 8).
- **A taxa mede também os bots.** O fugitivo fácil quase nunca vence: ele joga ao acaso metade das
  vezes e não usa o preto nem o movimento duplo de propósito. Os bots olham só um lance à frente.
  Um fugitivo humano experiente deve render mais do que o bot difícil.
- **Alavancas para a Fase 7.** Se o desgaste dos detetives for indesejado, o ajuste pode vir de
  duas fontes:
  - do mapa: menos becos e mais conexões de táxi, que deixam os detetives se moverem por mais
    tempo e dão saídas ao fugitivo;
  - dos bilhetes (`GameRules.detectiveTickets`).

  Falta decidir qual quantidade de detetives é a referência do ajuste.
