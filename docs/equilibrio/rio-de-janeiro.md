# Equilíbrio: Rio de Janeiro

Taxa de vitória do fugitivo em partidas entre bots no mapa `rio-de-janeiro`. Sem policiais.
O alvo é 40%–55%. O intervalo é o de 95% (Wilson).

Regras do mapa: 22 rodadas, com aparições nas rodadas 3, 8, 12, 17 e 22.
Bilhetes de cada detetive: 10 de táxi, 8 de ônibus e 4 de metrô.
Bilhetes do fugitivo: 4 de táxi, 3 de ônibus, 3 de metrô, um preto por detetive e 1 movimento duplo.
Indicado para 3 a 4 detetives.

Gerado com `pnpm sim --map rio-de-janeiro --games 1000 --matrix --report docs/equilibrio/rio-de-janeiro.md`.

| Detetives | Partidas | Fugitivo | Bots detetives | Fugitivo vence | Intervalo | No alvo | Captura | Fugitivo preso | Fugitivo escapa | Detetives presos | Rodadas (média) |
| --: | --: | :-- | :-- | --: | :-: | :-: | --: | --: | --: | --: | --: |
| 2 | 1000 | Fácil | Fácil | 59% | 56–62% | acima | 409 | 4 | 389 | 198 | 16,6 |
| 2 | 1000 | Fácil | Médio | 24% | 22–27% | abaixo | 745 | 12 | 168 | 75 | 11,8 |
| 2 | 1000 | Fácil | Difícil | 6% | 5–7% | abaixo | 929 | 13 | 43 | 15 | 8,2 |
| 2 | 1000 | Médio | Fácil | 92% | 90–94% | acima | 65 | 15 | 585 | 335 | 20,5 |
| 2 | 1000 | Médio | Médio | 76% | 74–79% | acima | 188 | 48 | 509 | 255 | 19,1 |
| 2 | 1000 | Médio | Difícil | 55% | 52–58% | sim | 413 | 41 | 404 | 142 | 16,7 |
| 2 | 1000 | Difícil | Fácil | 95% | 93–96% | acima | 20 | 35 | 590 | 355 | 20,9 |
| 2 | 1000 | Difícil | Médio | 87% | 85–89% | acima | 56 | 75 | 600 | 269 | 20,2 |
| 2 | 1000 | Difícil | Difícil | 76% | 73–78% | acima | 162 | 81 | 585 | 172 | 19,0 |
| 3 | 1000 | Fácil | Fácil | 42% | 39–45% | sim | 563 | 15 | 329 | 93 | 14,3 |
| 3 | 1000 | Fácil | Médio | 13% | 11–16% | abaixo | 859 | 8 | 104 | 29 | 9,5 |
| 3 | 1000 | Fácil | Difícil | 2% | 2–4% | abaixo | 968 | 8 | 22 | 2 | 6,6 |
| 3 | 1000 | Médio | Fácil | 86% | 84–88% | acima | 108 | 30 | 662 | 200 | 20,3 |
| 3 | 1000 | Médio | Médio | 68% | 65–71% | acima | 253 | 67 | 542 | 138 | 18,3 |
| 3 | 1000 | Médio | Difícil | 41% | 38–44% | sim | 528 | 61 | 363 | 48 | 14,9 |
| 3 | 1000 | Difícil | Fácil | 90% | 88–92% | acima | 41 | 57 | 699 | 203 | 20,8 |
| 3 | 1000 | Difícil | Médio | 74% | 71–76% | acima | 133 | 129 | 587 | 151 | 19,1 |
| 3 | 1000 | Difícil | Difícil | 56% | 53–60% | acima | 343 | 92 | 506 | 59 | 17,0 |
| 4 | 1000 | Fácil | Fácil | 33% | 30–35% | abaixo | 661 | 14 | 260 | 65 | 13,0 |
| 4 | 1000 | Fácil | Médio | 9% | 8–11% | abaixo | 881 | 25 | 80 | 14 | 8,5 |
| 4 | 1000 | Fácil | Difícil | 1% | 0–2% | abaixo | 971 | 21 | 8 | 0 | 5,6 |
| 4 | 1000 | Médio | Fácil | 81% | 79–84% | acima | 150 | 38 | 692 | 120 | 19,8 |
| 4 | 1000 | Médio | Médio | 57% | 54–60% | acima | 333 | 100 | 501 | 66 | 17,0 |
| 4 | 1000 | Médio | Difícil | 26% | 24–29% | abaixo | 666 | 70 | 256 | 8 | 12,8 |
| 4 | 1000 | Difícil | Fácil | 84% | 82–86% | acima | 78 | 82 | 719 | 121 | 20,3 |
| 4 | 1000 | Difícil | Médio | 65% | 62–68% | acima | 224 | 129 | 557 | 90 | 18,0 |
| 4 | 1000 | Difícil | Difícil | 40% | 37–43% | abaixo | 490 | 111 | 381 | 18 | 14,8 |
| 5 | 1000 | Fácil | Fácil | 24% | 22–27% | abaixo | 743 | 13 | 215 | 29 | 11,5 |
| 5 | 1000 | Fácil | Médio | 5% | 4–7% | abaixo | 930 | 17 | 49 | 4 | 7,2 |
| 5 | 1000 | Fácil | Difícil | 1% | 0–1% | abaixo | 977 | 18 | 5 | 0 | 5,0 |
| 5 | 1000 | Médio | Fácil | 75% | 72–78% | acima | 184 | 66 | 690 | 60 | 19,2 |
| 5 | 1000 | Médio | Médio | 45% | 41–48% | sim | 453 | 102 | 405 | 40 | 15,3 |
| 5 | 1000 | Médio | Difícil | 17% | 15–20% | abaixo | 718 | 111 | 168 | 3 | 11,1 |
| 5 | 1000 | Difícil | Fácil | 78% | 75–81% | acima | 124 | 95 | 715 | 66 | 19,6 |
| 5 | 1000 | Difícil | Médio | 52% | 49–55% | sim | 310 | 172 | 479 | 39 | 16,6 |
| 5 | 1000 | Difícil | Difícil | 26% | 23–29% | abaixo | 631 | 109 | 251 | 9 | 12,7 |

## Leitura

Comentário escrito à mão. O `pnpm sim` troca só a tabela acima e mantém esta seção, que precisa
ser revista quando os números mudarem.

- **A referência é difícil contra difícil com 3 e 4 detetives**, a faixa para a qual o mapa foi
  feito (ADR-0010): 56% (53–60%) com 3 e 40% (37–43%) com 4. As duas taxas ficam nas bordas do
  alvo, uma um pouco acima e a outra um pouco abaixo, e a média das duas fica no meio dele.
- **Por que não dá para acertar as duas ao mesmo tempo.** Entre os bots, o quarto detetive tira
  cerca de 16 pontos do fugitivo, e a faixa do alvo tem 15. Um ajuste que põe 3 detetives no alvo
  tira 4 dele, e vice-versa. Com gente, a diferença pode ser outra, porque isso ainda não foi
  medido em partidas reais.
- **O que mudou desde o pacote de arte:** um movimento duplo em vez de dois, e aparições mais cedo
  (rodadas 3, 8, 12, 17 e 22). Antes o fugitivo vencia 66% com 3 detetives e 52% com 4.
- **Com 2 detetives, o fugitivo vence 3 em cada 4 partidas**, e com 5, só 1 em cada 4. Para essas
  mesas, o lobby sugere o mapa do Centro e Zona Sul ou o Grande Rio.
