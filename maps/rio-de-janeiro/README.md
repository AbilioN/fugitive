# Rio de Janeiro (provisório)

Mapa jogável da Fase 2, para testar o jogo num mapa de verdade antes da arte final (Fase 7, com 150 a
200 estações). Montado à mão, com posições aproximadas; ajuste no editor (`/editor`) e valide com
`pnpm map:check rio-de-janeiro`.

- **42 estações:** Centro, Zona Norte (Tijuca, Maracanã, São Cristóvão), Zona Sul (Flamengo a São
  Conrado) e Niterói.
- **Transportes:**
  - táxi: ruas, com a Ponte Rio–Niterói ligando Caju e Barreto;
  - ônibus: grandes eixos, com o Túnel Rebouças entre Rio Comprido e Jardim Botânico;
  - metrô: Tijuca, Central, Carioca, Botafogo, Copacabana e Ipanema (14% das estações);
  - VLT no Centro, consumindo bilhete de ônibus;
  - barca: Praça XV ↔ Araribóia e Praça XV ↔ Charitas, especial e só com bilhete preto.
- **Gargalos:** o Maciço da Tijuca só se cruza pelo Alto da Boa Vista, pelo Rebouças ou pelo
  Centro, e a Lagoa separa Ipanema do Jardim Botânico.
- **Estações de início:** 18, e nenhuma fica a menos de 2 movimentos de táxi de outra.
- **Aviso esperado:** a Urca é beco sem saída, como na cidade real.

O equilíbrio (taxa de vitória do fugitivo entre 40% e 55%) só vai ser medido com os bots da Fase 5.
