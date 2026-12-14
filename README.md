# Foragido

Jogo web de perseguição com movimento oculto em mapas urbanos. Um fugitivo se desloca às escondidas
pela cidade, e uma equipe de detetives tenta encurralá-lo. A primeira cidade é o Rio de Janeiro.

## Como rodar

Requer Node 24 (`nvm use`) e pnpm (`corepack enable pnpm`).

```sh
pnpm install
pnpm dev      # web em http://localhost:5173 e servidor em http://localhost:4000
pnpm verify   # lint, formatação, tipos, testes com cobertura, build e validação dos mapas
pnpm map:check rio-de-janeiro   # valida uma cidade (ou --all)
```

O editor visual de mapas fica em http://localhost:5173/editor (só com `pnpm dev`).

## Documentação

- [Regras do jogo](docs/regras.md)
- [Mapas: formato e criação](docs/mapas.md)
- [Protocolo cliente-servidor](docs/protocolo.md)
- [Melhorias da versão web](docs/melhorias.md)
- [Decisões de arquitetura (ADR)](docs/adr/README.md)
