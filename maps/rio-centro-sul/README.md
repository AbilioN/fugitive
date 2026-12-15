# Rio: Centro e Zona Sul

Tabuleiro pequeno do Rio, feito para **2 detetives** (ADR-0010).

- **45 estações:** Centro e Zona Sul, da Praça Mauá a São Conrado.
- **Transportes:**
  - táxi: as ruas entre estações vizinhas, sem cruzar o mar, as lagoas nem a serra (só pelos túneis e
    estradas de serra);
  - ônibus: corredores reais (Aterro, Rebouças, Santa Bárbara, Jardim Botânico–Centro, orla e Urca);
  - metrô: Linhas 1 e 4, estação a estação;
  - VLT no Centro (Rodoviária, Gamboa, Praça Mauá, Candelária, Praça XV e Santos Dumont), com bilhete
    de ônibus;
  - sem barca: Niterói fica de fora deste recorte.
- **Regras próprias:** 20 rodadas, com aparições nas rodadas 3, 7, 11, 15, 18 e 20 (mais do que nas
  regras base, porque 2 detetives num recorte pequeno precisam de mais pistas). Cada detetive recebe
  11 bilhetes de táxi, 8 de ônibus e 4 de metrô; o fugitivo, 4 de táxi, 3 de ônibus, 2 de metrô, 2
  pretos e 1 movimento duplo.
- **Estações de início:** 18. Num recorte de 45 estações não cabem 18 a 2 táxis umas das outras.

**Avisos esperados do `pnpm map:check`:**

- `metro-coverage`: o metrô atende 44% das estações, porque segue as linhas reais estação a
  estação, e o recorte é quase todo servido por elas;
- `start-stations-too-close`: três pares de estações de início ficam a 1 táxi de distância.

**Origem.** O grafo e a arte vieram do gerador em `tools/rio-art/` (importados em 2026-12-15). Desde
então, o `map.json` é a fonte da verdade do grafo: ajuste no editor (`/editor`) e valide com
`pnpm map:check rio-centro-sul`. O equilíbrio está em `docs/equilibrio/rio-centro-sul.md`.
