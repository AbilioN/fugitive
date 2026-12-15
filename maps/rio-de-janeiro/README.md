# Rio de Janeiro

Tabuleiro médio do Rio, feito para **3 ou 4 detetives** (ADR-0010). É o mapa principal.

- **72 estações:** Centro, Zona Sul, Grande Tijuca, o entorno do Maracanã e de São Cristóvão, e
  Niterói.
- **Transportes:**
  - táxi: as ruas entre estações vizinhas, sem cruzar o mar, as lagoas nem a serra (só pelos túneis e
    estradas de serra), e a Ponte Rio–Niterói (Rodoviária ↔ Praça Araribóia);
  - ônibus: corredores reais (Aterro, Rebouças, Santa Bárbara, Tijuca–Centro, Ponte Rio–Niterói e as
    linhas de Niterói);
  - metrô: Linhas 1, 2 e 4, estação a estação;
  - VLT no Centro, com bilhete de ônibus;
  - barca: Praça XV ↔ Praça Araribóia e Praça XV ↔ Charitas, especial e só com bilhete preto.
- **Regras próprias:** 22 rodadas, com aparições nas rodadas 3, 8, 12, 17 e 22, e 1 movimento
  duplo para o fugitivo. Os bilhetes são os das regras base.
- **Estações de início:** 18, nenhuma a menos de 2 movimentos de táxi de outra.

**Avisos esperados do `pnpm map:check`:**

- `metro-coverage`: o metrô atende 35% das estações, porque segue as linhas reais estação a
  estação;
- `dead-end`: a Fortaleza de Santa Cruz (44) é beco sem saída, como na cidade real.

**Origem.** O grafo e a arte vieram do gerador em `tools/rio-art/` (importados em 2026-12-15). Desde
então, o `map.json` é a fonte da verdade do grafo: ajuste no editor (`/editor`) e valide com
`pnpm map:check rio-de-janeiro`. O equilíbrio está em `docs/equilibrio/rio-de-janeiro.md`.
