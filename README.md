# Foragido

Jogo web de perseguição com movimento oculto em mapas urbanos. Um fugitivo se desloca às escondidas
pela cidade, e uma equipe de detetives tenta encurralá-lo. A primeira cidade é o Rio de Janeiro.

## Como rodar

Requer Node 24 (`nvm use`) e pnpm (`corepack enable pnpm`).

```sh
pnpm install
pnpm dev      # web em http://localhost:5173 e servidor em http://localhost:4000
pnpm verify   # lint, formatação, tipos, testes com cobertura e build
```

## Documentação

- [Regras do jogo](docs/regras.md)
- [Mapas: formato e criação](docs/mapas.md)
- [Melhorias da versão web](docs/melhorias.md)
- [Decisões de arquitetura (ADR)](docs/adr/README.md)
