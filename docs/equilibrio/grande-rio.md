# Equilíbrio: Grande Rio

Taxa de vitória do fugitivo em partidas entre bots no mapa `grande-rio`. Sem policiais.
O alvo é 40%–55%. O intervalo é o de 95% (Wilson).

Regras do mapa: 24 rodadas, com aparições nas rodadas 3, 8, 13, 18 e 24.
Bilhetes de cada detetive: 12 de táxi, 9 de ônibus e 4 de metrô.
Bilhetes do fugitivo: 4 de táxi, 3 de ônibus, 3 de metrô, um preto por detetive e 2 movimentos duplos.
Indicado para 5 detetives.

Gerado com `pnpm sim --map grande-rio --games 1000 --matrix --report docs/equilibrio/grande-rio.md`.

| Detetives | Partidas | Fugitivo | Bots detetives | Fugitivo vence | Intervalo | No alvo | Captura | Fugitivo preso | Fugitivo escapa | Detetives presos | Rodadas (média) |
| --: | --: | :-- | :-- | --: | :-: | :-: | --: | --: | --: | --: | --: |
| 2 | 1000 | Fácil | Fácil | 62% | 59–65% | acima | 382 | 1 | 430 | 187 | 19,2 |
| 2 | 1000 | Fácil | Médio | 26% | 24–29% | abaixo | 732 | 6 | 177 | 85 | 14,0 |
| 2 | 1000 | Fácil | Difícil | 7% | 5–8% | abaixo | 932 | 3 | 55 | 10 | 9,4 |
| 2 | 1000 | Médio | Fácil | 95% | 93–96% | acima | 37 | 13 | 651 | 299 | 23,2 |
| 2 | 1000 | Médio | Médio | 85% | 82–87% | acima | 122 | 30 | 595 | 253 | 22,3 |
| 2 | 1000 | Médio | Difícil | 66% | 63–69% | acima | 313 | 25 | 530 | 132 | 20,3 |
| 2 | 1000 | Difícil | Fácil | 99% | 98–99% | acima | 7 | 6 | 679 | 308 | 23,6 |
| 2 | 1000 | Difícil | Médio | 94% | 92–95% | acima | 23 | 42 | 661 | 274 | 23,2 |
| 2 | 1000 | Difícil | Difícil | 84% | 82–86% | acima | 74 | 86 | 688 | 152 | 22,3 |
| 3 | 1000 | Fácil | Fácil | 52% | 48–55% | sim | 484 | 1 | 418 | 97 | 17,8 |
| 3 | 1000 | Fácil | Médio | 18% | 16–20% | abaixo | 816 | 6 | 147 | 31 | 12,0 |
| 3 | 1000 | Fácil | Difícil | 2% | 2–4% | abaixo | 972 | 4 | 21 | 3 | 7,7 |
| 3 | 1000 | Médio | Fácil | 94% | 92–95% | acima | 51 | 9 | 777 | 163 | 23,3 |
| 3 | 1000 | Médio | Médio | 80% | 77–82% | acima | 163 | 42 | 677 | 118 | 21,8 |
| 3 | 1000 | Médio | Difícil | 59% | 56–62% | acima | 355 | 52 | 539 | 54 | 19,4 |
| 3 | 1000 | Difícil | Fácil | 98% | 96–98% | acima | 8 | 17 | 779 | 196 | 23,6 |
| 3 | 1000 | Difícil | Médio | 86% | 84–88% | acima | 59 | 82 | 733 | 126 | 22,7 |
| 3 | 1000 | Difícil | Difícil | 73% | 70–75% | acima | 175 | 98 | 666 | 61 | 21,1 |
| 4 | 1000 | Fácil | Fácil | 39% | 36–42% | abaixo | 608 | 6 | 344 | 42 | 15,8 |
| 4 | 1000 | Fácil | Médio | 12% | 10–15% | abaixo | 871 | 5 | 106 | 18 | 10,7 |
| 4 | 1000 | Fácil | Difícil | 1% | 1–2% | abaixo | 978 | 11 | 11 | 0 | 6,8 |
| 4 | 1000 | Médio | Fácil | 92% | 90–94% | acima | 59 | 20 | 838 | 83 | 23,2 |
| 4 | 1000 | Médio | Médio | 76% | 73–78% | acima | 170 | 71 | 703 | 56 | 21,6 |
| 4 | 1000 | Médio | Difícil | 47% | 44–50% | sim | 446 | 87 | 454 | 13 | 18,0 |
| 4 | 1000 | Difícil | Fácil | 96% | 94–97% | acima | 14 | 30 | 860 | 96 | 23,6 |
| 4 | 1000 | Difícil | Médio | 82% | 79–84% | acima | 90 | 94 | 743 | 73 | 22,2 |
| 4 | 1000 | Difícil | Difícil | 63% | 59–65% | acima | 255 | 120 | 612 | 13 | 19,9 |
| 5 | 1000 | Fácil | Fácil | 33% | 30–36% | abaixo | 659 | 8 | 310 | 23 | 14,9 |
| 5 | 1000 | Fácil | Médio | 7% | 5–9% | abaixo | 921 | 11 | 66 | 2 | 9,1 |
| 5 | 1000 | Fácil | Difícil | 0% | 0–1% | abaixo | 991 | 7 | 2 | 0 | 5,9 |
| 5 | 1000 | Médio | Fácil | 88% | 86–90% | acima | 91 | 26 | 826 | 57 | 22,8 |
| 5 | 1000 | Médio | Médio | 67% | 64–70% | acima | 246 | 83 | 641 | 30 | 20,4 |
| 5 | 1000 | Médio | Difícil | 37% | 34–40% | abaixo | 526 | 103 | 362 | 9 | 16,3 |
| 5 | 1000 | Difícil | Fácil | 94% | 93–95% | acima | 23 | 35 | 885 | 57 | 23,5 |
| 5 | 1000 | Difícil | Médio | 74% | 71–76% | acima | 136 | 126 | 702 | 36 | 21,2 |
| 5 | 1000 | Difícil | Difícil | 49% | 46–52% | sim | 376 | 134 | 483 | 7 | 18,5 |

## Leitura

Comentário escrito à mão. O `pnpm sim` troca só a tabela acima e mantém esta seção, que precisa
ser revista quando os números mudarem.

- **A referência é difícil contra difícil com 5 detetives**, o número para o qual o mapa foi feito
  (ADR-0010): 49% (46–52%), no meio do alvo.
- **O que mudou desde o pacote de arte:** os bilhetes dos detetives passaram de 11, 8 e 4 para 12,
  9 e 4. Com 105 estações e 24 rodadas, os detetives ficavam sem bilhete no fim, e o fugitivo
  vencia 57%. Agora só 7 partidas em 1000 terminam com os detetives presos.
- **Abaixo de 5 detetives, o mapa é grande demais:** 63% com 4 e 73% com 3. O lobby sugere o mapa
  do Rio de Janeiro nesses casos.
- **O fugitivo médio contra detetives médios vence 67%**, mais que no difícil contra difícil. Num mapa
  tão grande, os lances fora do melhor custam mais aos detetives do que ao fugitivo.
