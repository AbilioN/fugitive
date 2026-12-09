# Foragido

Jogo web de perseguição com movimento oculto num mapa urbano. Um jogador é o **fugitivo**, que se
move às escondidas, e de 2 a 5 **detetives** cooperam para encurralá-lo. O jogo é orientado a
mapas: uma cidade é só um pacote de dados em `maps/`, e a primeira é o Rio de Janeiro.

**Fonte da verdade:** `docs/regras.md`, `docs/mapas.md`, `docs/melhorias.md` e `docs/adr/`. O
arquivo `PROMPT-interpol-web.md` é o spec original, mantido só como registro histórico. Quando ele
divergir de `docs/`, vale `docs/`.

## Originalidade (obrigatório)

- Nunca use "Interpol", "Scotland Yard", "Grow" ou "Mister X" em código, UI, docs ou commits. O
  papel se chama **fugitivo** (`Fugitive`).
- Toda a arte é original. Não reaproveite o tabuleiro clássico: nem a lista de estações de início,
  nem a paleta amarelo/verde/vermelho/preto, nem a identidade visual.
- Mapas derivados do OpenStreetMap levam "© OpenStreetMap contributors" no `ATTRIBUTION.md` da
  cidade e no rodapé do jogo.

## Comandos

Ambiente: Node 24 (`.nvmrc`) e pnpm via corepack (versão fixada em `packageManager`).

| Comando                                     | O que faz                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm install`                              | instala tudo (scripts de instalação só para o que está em `allowBuilds`)        |
| `pnpm dev`                                  | web (Vite, :5173) + servidor (Fastify, :4000) em paralelo                       |
| `pnpm test` / `pnpm test:watch`             | Vitest em todos os projetos                                                     |
| `pnpm test:coverage`                        | testes + cobertura (domain ≥ 95%, resto ≥ 80%)                                  |
| `pnpm lint` / `pnpm format`                 | ESLint / Prettier                                                               |
| `pnpm typecheck`                            | `tsc`/`vue-tsc --noEmit` na raiz e em cada pacote                               |
| `pnpm verify`                               | lint + format:check + typecheck + test:coverage + build (**é o que a CI roda**) |
| `pnpm --filter @foragido/<pacote> <script>` | roda um script de um pacote só                                                  |

Antes de dizer que algo está pronto, rode `pnpm verify`.

## Arquitetura (ADR-0001 e ADR-0002)

```
apps/web          Vue 3 + Pinia + Vue Router (apresentação). Editor de mapas = rota /editor (dev)
apps/server       Fastify + WebSocket: adapters de entrada/saída e repositórios
packages/domain   regras puras: zero dependência de framework, I/O ou relógio
packages/application  casos de uso e ports (GameRepository, MapCatalog, Clock, RandomSource, EventPublisher)
packages/contracts    DTOs e eventos do protocolo (Zod + tipos)
packages/map-tools    loader, validador e métricas de mapa (CLI e testes)
maps/             pacotes de cidade (map.json + background)
```

- **Fronteiras garantidas pelo ESLint:** o `domain` só aceita imports relativos, a `application`
  aceita só `@foragido/domain` e o `contracts` aceita só `zod`. Não afrouxe essas regras sem um
  ADR.
- Os pacotes internos exportam o **TS-fonte** e não têm build. Os imports não levam extensão.
- A aleatoriedade e o tempo são **injetados** (ports), nunca `Math.random()` ou `Date.now()` no
  `domain`.
- O servidor é autoritativo e envia **projeções por papel**. A posição do fugitivo nunca vai para
  o cliente de um detetive. O cliente só pré-visualiza, e o servidor revalida.
- O TypeScript está fixado em `~6.0` no `catalog` do `pnpm-workspace.yaml`, porque o
  typescript-eslint ainda não suporta o TS 7.

## Modelo do Gameplay (sugestão)

- **Aggregate root:** `Game`.
- **Entidades:** `Fugitive`, `Detective`.
- **Value objects:** `StationId`, `TransportType`, `TicketType`, `TicketWallet`, `Move`, `Round`,
  `TravelLogEntry`, `GameRules`.
- **Domain services:** `MoveValidator` (sobre o `CityGraph`), `PossibleLocationsCalculator`.
- **Eventos:** `GameStarted`, `FugitiveMoved`, `FugitiveRevealed`, `DetectiveMoved`,
  `DetectiveSkipped`, `RoundAdvanced`, `GameEnded`.
- Os números das regras vivem em `GameRules` (valores padrão em `docs/regras.md`), nunca
  espalhados no código.

## TDD (obrigatório)

- Ciclo **red → green → refactor**: o teste que falha vem **antes** do código. Mostre o teste
  falhando no primeiro commit de cada regra.
- Os testes de domínio cobrem cada item de `docs/regras.md` e têm nomes em linguagem do negócio,
  em pt-BR (por exemplo, `"detetive não pode parar em estação ocupada por outro detetive"`).
- Use um _test data builder_ (`aGame().withDetectivesAt(…).withFugitiveAt(…)`) e o mapa fixture
  `maps/__fixtures__/tiny-city`. Utilitários de teste ficam em pastas `testing/`.
- Escreva property-based tests (fast-check) para as invariantes: o total de bilhetes se conserva, e
  o fugitivo nunca termina numa estação de detetive.
- Escreva testes de contrato do protocolo WebSocket, incluindo **um teste que falha se a posição
  oculta do fugitivo vazar em qualquer payload para um detetive**.
- Tenha E2E (Playwright) do fluxo feliz: criar sala → 2 abas → jogar até uma aparição.
- Cobertura mínima: 95% no `domain` e 80% no resto (configurado em `vitest.config.ts`).

## Convenções

- TypeScript `strict` (+ `noUncheckedIndexedAccess`), **sem `any`**. Erros de domínio usam
  `Result`/uniões discriminadas, e não exceções genéricas.
- O código, os identificadores e as mensagens de commit ficam em **inglês**. A UI, a documentação e
  os nomes de teste ficam em **pt-BR**.
- Commits pequenos no padrão Conventional Commits, um comportamento por commit.
- Toda decisão relevante vira um ADR curto em `docs/adr/` (modelo em `docs/adr/README.md`).
- Validação com Zod nos limites do sistema (HTTP, WebSocket e arquivos de mapa).

## Fluxo por fases

O plano tem 8 fases (0 Fundação → 7 Rio de Janeiro). A tabela está na seção 6 do spec original.

- **Antes de cada fase:** liste o que vai fazer e as dúvidas que tiver.
- **Ao terminar:** resuma o que foi feito, mostre como rodar e aponte os riscos que ficaram.
- **Pare ao fim de cada fase** e espere o OK antes de começar a próxima.
