# ADR-0001: Arquitetura (monorepo, DDD e hexagonal)

- **Status:** aceito
- **Data:** 2026-12-09

## Contexto

O Foragido é um jogo de informação oculta. A posição do fugitivo não pode vazar para os detetives,
então a regra "de verdade" precisa morar num servidor autoritativo. Ao mesmo tempo, o cliente
precisa pré-visualizar movimentos válidos, o simulador de bots (Fase 5) roda as regras sem rede e
o jogo tem de aceitar novas cidades sem mudança de código. As regras também precisam ser testáveis
de forma isolada e determinística (TDD obrigatório, cobertura de 95% no domínio).

## Decisão

1. **Monorepo com pnpm workspaces**, com o escopo `@foragido/*`:

   | Pacote                 | Papel                                      | Pode depender de                            |
   | ---------------------- | ------------------------------------------ | ------------------------------------------- |
   | `packages/domain`      | Regras puras do Gameplay                   | nada externo (só imports relativos)         |
   | `packages/application` | Casos de uso (commands/queries) e _ports_  | `@foragido/domain`                          |
   | `packages/contracts`   | DTOs e eventos do protocolo (Zod + tipos)  | `zod`                                       |
   | `packages/map-tools`   | Loader, validador e métricas de mapas      | `domain`, `zod`, Node (CLI)                 |
   | `apps/server`          | Adapters: Fastify, WebSocket, repositórios | todos os pacotes                            |
   | `apps/web`             | Apresentação: Vue 3, Pinia, Vue Router     | `domain` (só pré-visualização), `contracts` |

   As três primeiras fronteiras são **garantidas pelo ESLint** (`no-restricted-imports` em
   `eslint.config.js`). Arquivos de teste (`*.test.ts` e pastas `testing/`) ficam de fora dessa
   checagem.

2. **DDD com quatro bounded contexts:** Gameplay (núcleo: partida, rodadas, movimentos, bilhetes,
   vitória), City Maps (catálogo e validação de mapas), Lobby (salas, jogadores, papéis, convites)
   e Identity (apelido anônimo + sessão, por enquanto). O aggregate root do Gameplay é `Game`.

3. **Arquitetura hexagonal:** `application` define os _ports_ (`GameRepository`, `MapCatalog`,
   `Clock`, `RandomSource` e `EventPublisher`), e `apps/server` implementa os _adapters_. A
   aleatoriedade e o tempo são **sempre injetados**.

4. **Servidor autoritativo com projeções por papel:** o servidor mantém o estado completo e envia
   a cada cliente só a _view_ do seu papel (`FugitiveView` ou `DetectiveView`). O cliente pode
   reutilizar o `domain` para destacar movimentos válidos, mas o servidor sempre revalida.

5. **O editor de mapas é uma rota `/editor` do `apps/web`**, disponível só em desenvolvimento. Não
   existe um app `map-editor` separado.

6. **A persistência começa em memória**, atrás dos _ports_ de repositório. O PostgreSQL entra
   depois, em outro ADR.

## Consequências

- O domínio pode ser testado e simulado (bots, Fase 5) sem servidor, rede ou relógio.
- Novas cidades são só dados (`maps/<cidade>/map.json`), validados por `map-tools`.
- Os testes de contrato precisam provar que nenhum payload enviado a um detetive contém a posição
  oculta do fugitivo (Fase 3).
- Há mais pacotes e mais configuração do que num app único. O custo é aceitável pelo isolamento
  das regras.
- **Em aberto:** event sourcing no aggregate `Game` (ADR na Fase 1) e transporte em tempo real,
  Socket.IO ou `ws` (ADR na Fase 3).
