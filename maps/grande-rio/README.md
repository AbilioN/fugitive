# Grande Rio

Tabuleiro grande do Rio, feito para **5 detetives** (ADR-0010).

- **105 estações:** a cidade inteira, da Barra e Jacarepaguá à Ilha do Governador, e Niterói.
- **Transportes:**
  - táxi: as ruas entre estações vizinhas, sem cruzar o mar, as lagoas nem a serra (só pelos túneis e
    estradas de serra), e a Ponte Rio–Niterói;
  - ônibus: corredores reais, com a Av. Brasil, as Linhas Vermelha e Amarela e os BRTs Transcarioca
    e Transolímpica;
  - metrô: Linhas 1, 2 e 4, estação a estação;
  - VLT no Centro, com bilhete de ônibus;
  - barca: Praça XV ↔ Praça Araribóia, Praça XV ↔ Charitas e Praça XV ↔ Cocotá, especial e só com
    bilhete preto.
- **Regras próprias:** cada detetive recebe 12 bilhetes de táxi e 9 de ônibus, em vez de 10 e 8,
  porque o mapa é mais longo. O resto segue as regras base (24 rodadas).
- **Desenho:** `drawingScale` 0,7, porque o Centro fica denso na escala da cidade inteira.
- **Estações de início:** 18, nenhuma a menos de 2 movimentos de táxi de outra.

**Avisos esperados do `pnpm map:check`:**

- `metro-coverage`: o metrô atende 30% das estações, porque segue as linhas reais estação a
  estação;
- `dead-end`: a Fortaleza de Santa Cruz (67) é beco sem saída, como na cidade real.

**Origem.** O grafo e a arte vieram do gerador em `tools/rio-art/` (importados em 2026-12-15). Desde
então, o `map.json` é a fonte da verdade do grafo: ajuste no editor (`/editor`) e valide com
`pnpm map:check grande-rio`. O equilíbrio está em `docs/equilibrio/grande-rio.md`.
