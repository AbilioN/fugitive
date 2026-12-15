# Equilíbrio: Rio: Centro e Zona Sul

Taxa de vitória do fugitivo em partidas entre bots no mapa `rio-centro-sul`. Sem policiais.
O alvo é 40%–55%. O intervalo é o de 95% (Wilson).

Regras do mapa: 20 rodadas, com aparições nas rodadas 3, 7, 11, 15, 18 e 20.
Bilhetes de cada detetive: 11 de táxi, 8 de ônibus e 4 de metrô.
Bilhetes do fugitivo: 4 de táxi, 3 de ônibus, 2 de metrô, 2 pretos e 1 movimento duplo.
Indicado para 2 detetives.

Gerado com `pnpm sim --map rio-centro-sul --games 1000 --matrix --report docs/equilibrio/rio-centro-sul.md`.

| Detetives | Partidas | Fugitivo | Bots detetives | Fugitivo vence | Intervalo | No alvo | Captura | Fugitivo preso | Fugitivo escapa | Detetives presos | Rodadas (média) |
| --: | --: | :-- | :-- | --: | :-: | :-: | --: | --: | --: | --: | --: |
| 2 | 1000 | Fácil | Fácil | 38% | 35–41% | abaixo | 614 | 5 | 367 | 14 | 13,3 |
| 2 | 1000 | Fácil | Médio | 10% | 9–12% | abaixo | 890 | 6 | 95 | 9 | 9,1 |
| 2 | 1000 | Fácil | Difícil | 2% | 1–2% | abaixo | 983 | 2 | 15 | 0 | 6,5 |
| 2 | 1000 | Médio | Fácil | 81% | 78–83% | acima | 186 | 5 | 783 | 26 | 18,5 |
| 2 | 1000 | Médio | Médio | 55% | 52–58% | sim | 436 | 15 | 531 | 18 | 16,3 |
| 2 | 1000 | Médio | Difícil | 28% | 26–31% | abaixo | 694 | 22 | 278 | 6 | 13,3 |
| 2 | 1000 | Difícil | Fácil | 92% | 90–94% | acima | 68 | 9 | 883 | 40 | 19,5 |
| 2 | 1000 | Difícil | Médio | 74% | 71–76% | acima | 238 | 24 | 718 | 20 | 18,0 |
| 2 | 1000 | Difícil | Difícil | 50% | 47–53% | sim | 468 | 32 | 485 | 15 | 16,1 |
| 3 | 1000 | Fácil | Fácil | 23% | 21–26% | abaixo | 761 | 7 | 232 | 0 | 11,1 |
| 3 | 1000 | Fácil | Médio | 4% | 3–5% | abaixo | 955 | 6 | 38 | 1 | 6,9 |
| 3 | 1000 | Fácil | Difícil | 0% | 0–1% | abaixo | 987 | 9 | 4 | 0 | 5,0 |
| 3 | 1000 | Médio | Fácil | 62% | 59–65% | acima | 352 | 25 | 620 | 3 | 16,9 |
| 3 | 1000 | Médio | Médio | 30% | 28–33% | abaixo | 651 | 45 | 300 | 4 | 13,5 |
| 3 | 1000 | Médio | Difícil | 12% | 10–14% | abaixo | 836 | 46 | 116 | 2 | 10,7 |
| 3 | 1000 | Difícil | Fácil | 81% | 78–83% | acima | 175 | 15 | 809 | 1 | 18,5 |
| 3 | 1000 | Difícil | Médio | 52% | 49–55% | sim | 440 | 39 | 519 | 2 | 15,8 |
| 3 | 1000 | Difícil | Difícil | 23% | 20–26% | abaixo | 733 | 38 | 227 | 2 | 12,3 |
| 4 | 1000 | Fácil | Fácil | 11% | 9–13% | abaixo | 873 | 18 | 108 | 1 | 8,7 |
| 4 | 1000 | Fácil | Médio | 2% | 1–2% | abaixo | 971 | 14 | 15 | 0 | 5,6 |
| 4 | 1000 | Fácil | Difícil | 0% | 0–1% | abaixo | 993 | 6 | 1 | 0 | 4,0 |
| 4 | 1000 | Médio | Fácil | 47% | 44–50% | sim | 479 | 51 | 470 | 0 | 15,3 |
| 4 | 1000 | Médio | Médio | 16% | 14–18% | abaixo | 769 | 71 | 160 | 0 | 11,2 |
| 4 | 1000 | Médio | Difícil | 3% | 2–5% | abaixo | 904 | 63 | 33 | 0 | 8,1 |
| 4 | 1000 | Difícil | Fácil | 64% | 61–67% | acima | 318 | 41 | 641 | 0 | 17,0 |
| 4 | 1000 | Difícil | Médio | 28% | 25–31% | abaixo | 657 | 64 | 278 | 1 | 13,0 |
| 4 | 1000 | Difícil | Difícil | 11% | 9–13% | abaixo | 809 | 83 | 108 | 0 | 10,1 |
| 5 | 1000 | Fácil | Fácil | 6% | 5–8% | abaixo | 922 | 15 | 63 | 0 | 7,5 |
| 5 | 1000 | Fácil | Médio | 1% | 0–2% | abaixo | 976 | 16 | 8 | 0 | 4,8 |
| 5 | 1000 | Fácil | Difícil | 0% | 0–0% | abaixo | 993 | 7 | 0 | 0 | 3,5 |
| 5 | 1000 | Médio | Fácil | 30% | 27–33% | abaixo | 644 | 58 | 297 | 1 | 13,4 |
| 5 | 1000 | Médio | Médio | 6% | 5–8% | abaixo | 870 | 66 | 64 | 0 | 9,3 |
| 5 | 1000 | Médio | Difícil | 1% | 0–1% | abaixo | 936 | 57 | 7 | 0 | 6,9 |
| 5 | 1000 | Difícil | Fácil | 49% | 46–52% | sim | 466 | 45 | 489 | 0 | 15,4 |
| 5 | 1000 | Difícil | Médio | 16% | 14–19% | abaixo | 757 | 80 | 163 | 0 | 11,1 |
| 5 | 1000 | Difícil | Difícil | 4% | 3–5% | abaixo | 881 | 82 | 37 | 0 | 7,9 |

## Leitura

Comentário escrito à mão. O `pnpm sim` troca só a tabela acima e mantém esta seção, que precisa
ser revista quando os números mudarem.

- **A referência é difícil contra difícil com 2 detetives**, o número para o qual o mapa foi feito
  (ADR-0010): 50% (47–53%), no alvo. Em médio contra médio, 55%, no limite de cima.
- **Os bilhetes do pacote de arte não bastavam.** Com 9, 6 e 3 bilhetes por detetive, o fugitivo
  vencia 62%, quase sempre porque os detetives ficavam presos: 18 bilhetes não cobrem 20 rodadas.
  Com 11, 8 e 4, os detetives presos quase somem (15 em 1000), e o fugitivo passa a vencer
  escapando até o fim.
- **Mais aparições compensam a mesa pequena.** Dois detetives num recorte de 45 estações perdem o
  rastro entre as aparições. Com seis (rodadas 3, 7, 11, 15, 18 e 20), as capturas sobem.
- **O movimento duplo é a alavanca mais forte.** Sem ele, a taxa cai para 29%. Com um, fica no
  alvo.
- **Com 3 detetives ou mais, o mapa fica pequeno demais:** 23% com 3, 11% com 4 e 4% com 5. O lobby
  sugere outro mapa nesses casos.
