# Projeto: Interpol Web — jogo de perseguição em mapa urbano

> **Como usar este arquivo:** coloque-o na raiz de um repositório vazio e, no Claude Code (CLI), diga:
> *"Leia PROMPT-interpol-web.md e execute a Fase 0. Pare ao fim de cada fase e me mostre o que foi feito."*
> Depois da Fase 0, copie as seções 2, 3 e 4 para `docs/` e as convenções da seção 5 para o `CLAUDE.md` do projeto.

---

## 1. Visão geral

Construir uma versão web do clássico jogo de tabuleiro de perseguição (no Brasil, *Interpol*, da Grow, que é a edição nacional do *Scotland Yard*). Um jogador é o **fugitivo (Mister X)**, que se desloca às escondidas pela cidade. Os outros são **detetives** e trabalham em equipe para encurralá-lo.

O jogo é **orientado a mapas**. Uma cidade é só um pacote de dados com imagem de fundo, grafo de estações e tipos de transporte. A primeira cidade é o **Rio de Janeiro**, e o código não pode ter nada específico de uma cidade.

**Identidade visual e nomes:** não use o nome "Scotland Yard", nem a marca Grow, nem a arte original. O nome de trabalho é **"Interpol Web"**, e o nome final pode mudar depois. Toda a arte é original.

### Stack obrigatória
- **Monorepo** com pnpm workspaces
- **Frontend:** Vue 3 (Composition API + `<script setup>`), TypeScript, Vite, Pinia, Vue Router
- **Backend:** Node.js LTS, TypeScript estrito, Fastify, WebSocket (Socket.IO ou `ws` com protocolo tipado)
- **Testes:** Vitest (unitário e integração), Playwright (E2E), Vue Test Utils
- **Validação:** Zod nos limites do sistema (HTTP, WebSocket, arquivos de mapa)
- **Persistência:** começar com repositórios em memória, atrás de *ports*. Depois, PostgreSQL (Drizzle ou Kysely)
- **Qualidade:** ESLint, Prettier, `tsc --noEmit` no CI, GitHub Actions

---

## 2. Regras do jogo (versão base)

> As regras abaixo descrevem a mecânica clássica, escrita com palavras próprias. Os números ficam numa configuração (`GameRules`) e **não** no código, para permitir variantes.

### 2.1 Componentes (equivalentes digitais)
- **Mapa:** grafo de **estações** numeradas, ligadas por **conexões**. Cada conexão tem um tipo de transporte.
- **Tipos de transporte (base):** táxi, ônibus, metrô. Existe ainda um transporte **especial**, que só o fugitivo pode usar (no original, o barco no rio. No Rio de Janeiro, a barca).
- **Bilhetes:** cada movimento gasta um bilhete do tipo de transporte usado.
- **Diário de viagem do fugitivo:** registra, rodada a rodada, o **tipo de bilhete** usado pelo fugitivo, mas não o destino.
- **Cartas de início:** conjunto de estações sorteáveis para as posições iniciais.

### 2.2 Jogadores
- De 3 a 6 jogadores: 1 fugitivo e de 2 a 5 detetives.
- Com poucos jogadores humanos, um jogador pode controlar mais de um detetive. Bots também podem completar a mesa (ver seção 4).

### 2.3 Preparação
1. Cada detetive recebe **10 bilhetes de táxi, 8 de ônibus e 4 de metrô**.
2. O fugitivo recebe **4 de táxi, 3 de ônibus e 3 de metrô**, além de **bilhetes pretos** em número igual ao de detetives e **2 cartas de movimento duplo**.
3. Cada jogador sorteia uma estação inicial entre as cartas de início, sem repetição. A posição do fugitivo é secreta.

### 2.4 Rodada
O jogo dura **24 rodadas**. Em cada rodada:
1. **O fugitivo se move primeiro.** Ele escolhe uma conexão a partir da estação atual, gasta o bilhete correspondente e o tipo do bilhete é registrado no diário.
2. **Depois, cada detetive se move**, em ordem fixa. Os detetives podem combinar a estratégia abertamente entre si.

### 2.5 Movimento
- Um movimento percorre **exatamente uma conexão** e consome um bilhete do tipo dela.
- Só é possível usar um tipo de transporte se houver conexão desse tipo **partindo da estação atual**.
- **Detetives não podem parar numa estação ocupada por outro detetive.**
- O fugitivo **não pode** se mover para uma estação ocupada por um detetive.
- Um detetive sem bilhete ou sem movimento válido **fica parado**, e a rodada segue.
- **Os bilhetes gastos pelos detetives vão para o fugitivo**, que passa a poder usá-los. Os bilhetes do fugitivo saem do jogo.

### 2.6 Bilhete preto (fugitivo)
- Substitui qualquer bilhete, de **qualquer tipo de transporte**, e é o **único** que permite usar o transporte especial.
- No diário, aparece apenas como "preto", o que esconde o tipo de transporte usado.

### 2.7 Movimento duplo (fugitivo)
- O fugitivo faz dois movimentos seguidos na mesma rodada, gastando um bilhete em cada um. Os dois entram no diário como rodadas separadas.
- Se uma das duas rodadas for de aparição (ver 2.8), a posição correspondente a ela é revelada.
- Não pode ser usado na última rodada se isso ultrapassar o limite de rodadas.

### 2.8 Aparições
- Nas rodadas **3, 8, 13, 18 e 24**, depois de se mover, o fugitivo **revela sua estação atual** para todos.
- A última posição revelada fica marcada no mapa até a próxima aparição.

### 2.9 Fim de jogo
**Os detetives vencem se:**
- algum detetive chega à estação do fugitivo (captura imediata); ou
- o fugitivo não tem nenhum movimento válido na sua vez.

**O fugitivo vence se:**
- terminar a 24ª rodada sem ser capturado; ou
- nenhum detetive conseguir mais se mover.

### 2.10 Variantes configuráveis
- Número de rodadas e rodadas de aparição.
- Quantidade inicial de bilhetes.
- **Modo policial:** com 2 ou 3 jogadores, acrescentar "policiais" neutros com bilhetes ilimitados, controlados pelos detetives. Os bilhetes deles não vão para o fugitivo.
- Regras de transporte especial por cidade (ver seção 3).

> **Observação:** se você lembrar de alguma diferença na edição brasileira da Grow, registre-a como variante em `GameRules`. Não altere a regra base.

---

## 3. Mapas: formato e como criar o do Rio de Janeiro

### 3.1 Conceito
Um mapa (pacote de cidade) é composto por três coisas:
1. **Imagem de fundo:** só ilustração, sem lógica nenhuma.
2. **Grafo:** estações com coordenadas sobre a imagem e conexões tipadas.
3. **Catálogo de transportes:** quais tipos existem na cidade, que bilhete cada um consome, cor e ícone.

Estrutura de pastas:

```
maps/
  rio-de-janeiro/
    map.json          # grafo + metadados (validado por Zod)
    background.svg    # preferencialmente SVG; PNG/WebP de 4000px+ também serve
    thumbnail.webp
    ATTRIBUTION.md    # créditos e licença dos dados de base
```

### 3.2 Esquema do `map.json`

```jsonc
{
  "id": "rio-de-janeiro",
  "name": "Rio de Janeiro",
  "version": 1,
  "background": { "file": "background.svg", "width": 4000, "height": 3000 },
  "transports": [
    { "id": "taxi",   "label": "Táxi",   "ticket": "taxi",   "color": "#F2C200", "specialOnly": false },
    { "id": "bus",    "label": "Ônibus", "ticket": "bus",    "color": "#2E9E4F", "specialOnly": false },
    { "id": "metro",  "label": "Metrô",  "ticket": "metro",  "color": "#D7262E", "specialOnly": false },
    { "id": "barca",  "label": "Barca",  "ticket": "black",  "color": "#1A1A1A", "specialOnly": true }
  ],
  "stations": [
    { "id": 1, "x": 1820, "y": 940, "label": "Praça XV" }
  ],
  "connections": [
    { "a": 1, "b": 2, "transport": "taxi" }
  ],
  "startStations": [13, 26, 29, 34, 50, 53, 91, 94, 103, 112, 117, 132, 138, 141, 155, 174, 197, 198]
}
```

Regras do formato:
- As coordenadas `x` e `y` estão em **pixels da imagem original**. O cliente escala para a tela.
- As conexões são **não direcionadas** e aparecem uma vez só (o loader cria as duas direções).
- Duas estações podem ter várias conexões, uma por tipo de transporte.
- `label` é opcional (ajuda a ambientação, como "Central do Brasil" ou "Leblon").
- Os tipos de bilhete do jogo são fixos (`taxi`, `bus`, `metro` e `black`). Cada transporte da cidade **mapeia** para um deles. Assim, um VLT pode consumir bilhete de ônibus sem mudar nenhuma regra.

### 3.3 Validações automáticas (testes obrigatórios para todo mapa)
- O esquema Zod é válido, os IDs são únicos e as conexões só referenciam estações existentes.
- Nenhuma conexão liga uma estação a ela mesma, e não há duplicatas do mesmo tipo.
- **O grafo considerando só táxi é conexo** (o detetive sempre consegue chegar a qualquer lugar, nem que seja devagar).
- Toda estação tem pelo menos uma conexão de táxi.
- As estações de início existem e há pelo menos 18 delas.
- As estações de metrô têm pelo menos uma conexão de metrô (o mesmo vale para os outros transportes rápidos).
- Relatório de *warnings*: estações com grau 1 (becos sem saída), estações sobrepostas (distância menor que N px) e distribuição de graus.

### 3.4 Passo a passo para criar o mapa do Rio

**Passo 1 — Definir o recorte.** Sugestão: **Centro, Zona Sul, parte da Zona Norte (Tijuca, Maracanã) e Niterói**, este último ligado pela barca. São mais ou menos 150 a 200 estações. A Barra fica para uma expansão (é longe e esticaria demais o mapa).

**Passo 2 — Escolher os transportes reais que viram regra:**
| No jogo | No Rio | Bilhete |
|---|---|---|
| Táxi | ruas (ligações curtas entre vizinhos) | táxi |
| Ônibus | grandes eixos (Av. Brasil, Presidente Vargas, orla) e BRT | ônibus |
| Metrô | Linhas 1, 2 e 4 | metrô |
| Especial | Barca Praça XV ↔ Araribóia (Niterói) | preto (só o fugitivo) |
| (opcional) | VLT no Centro | ônibus |

**Passo 3 — Fazer a imagem de fundo.** Use uma ilustração **original**. Não use prints do Google Maps, que têm restrição de licença. Opções, da mais simples para a mais trabalhosa:
- **a) A partir do OpenStreetMap:** exporte a região com QGIS ou com um estilo personalizado no Maputnik e gere um SVG ou PNG estilizado, com cores de "tabuleiro", ruas simplificadas e sem rótulos. Os dados do OSM são ODbL, então inclua "© OpenStreetMap contributors" em `ATTRIBUTION.md` e no rodapé do jogo.
- **b) Ilustração própria:** em Figma, Inkscape ou Illustrator, use o recorte do OSM como camada de referência e desenhe por cima: litoral, Baía de Guanabara, Lagoa, morros (Pão de Açúcar, Corcovado, Dois Irmãos) e grandes avenidas. É mais bonito e mais "jogo".
- Exporte como **SVG** (ou WebP de 4000 × 3000 ou mais). Deixe a imagem **sem os pontos das estações**: as estações e as linhas são desenhadas pelo jogo por cima, o que permite destaques, animações e acessibilidade.

**Passo 4 — Posicionar as estações e as conexões com o editor de mapas** (que faz parte do projeto, ver Fase 2):
1. Carregue `background.svg` no editor.
2. Clique para criar estações. A numeração é automática e editável.
3. Escolha um tipo de transporte e clique em duas estações para ligá-las.
4. O painel de validação (seção 3.3) é atualizado em tempo real.
5. Exporte o `map.json`.

Dicas de *game design* para o Rio:
- O metrô deve ser **raro e poderoso**: de 10 a 15% das estações, com saltos longos (por exemplo, Botafogo → Carioca).
- Os morros e a Lagoa são **barreiras naturais**. Deixe poucas ligações em volta deles, porque isso cria gargalos interessantes.
- A barca é a "rota de fuga" do fugitivo. Coloque de 2 a 3 conexões especiais no máximo (por exemplo, Praça XV ↔ Araribóia e Praça XV ↔ Paquetá, se Paquetá entrar no mapa).
- Distribua as estações de início para que ninguém comece a menos de 2 movimentos de táxi de outro jogador.

**Passo 5 — Testar o equilíbrio.** Rode partidas entre bots (Fase 5) e acompanhe a taxa de vitória do fugitivo. O alvo fica entre 40% e 55%. Se ficar fora disso, ajuste as ligações de metrô e ônibus.

### 3.5 Adicionar uma nova cidade (critério de pronto)
Criar uma pasta em `maps/` e um `map.json` válido deve bastar, **sem nenhuma alteração de código**. Um teste de integração deve provar isso com um mapa fictício mínimo (`maps/__fixtures__/tiny-city`).

---

## 4. Melhorias da versão web

Implemente na ordem das fases. Os itens marcados com ⭐ são essenciais.

- ⭐ **Servidor autoritativo e informação oculta:** a posição do fugitivo **nunca** é enviada aos clientes dos detetives. O servidor projeta uma *view* diferente para cada papel. Isso precisa de testes.
- ⭐ **Salas online:** criar sala, código ou link de convite, escolher papéis, reconectar após queda.
- ⭐ **Destaque de movimentos válidos:** ao selecionar o próprio peão, as estações alcançáveis acendem, coloridas pelo transporte.
- ⭐ **Mapa com pan e zoom** (mouse, toque e teclado), responsivo para celular.
- **Modo hot-seat:** vários jogadores no mesmo dispositivo, com uma tela de "passe o aparelho" para esconder o fugitivo.
- **Assistente de dedução (opcional por sala):** mostra aos detetives o conjunto de estações onde o fugitivo *pode* estar, calculado a partir da última aparição e do diário. Pode ser desligado para o modo "raiz".
- **Bots:** detetives (heurística de cerco sobre o conjunto de posições possíveis) e fugitivo (maximiza a distância mínima até os detetives e a incerteza). Sempre com dificuldade ajustável.
- **Timer por turno** (opcional), com um movimento automático seguro quando o tempo acaba.
- **Chat dos detetives** e marcadores no mapa ("vamos cercar Botafogo").
- **Replay no fim da partida**, com o trajeto real do fugitivo animado e revelado.
- **Acessibilidade:** os transportes também se distinguem por padrão de linha ou ícone, além da cor. Há navegação por teclado e textos para leitor de tela.
- **i18n:** pt-BR como padrão, preparado para en.

---

## 5. Arquitetura e convenções

### 5.1 Estrutura

```
apps/
  web/                 # Vue 3 (apresentação)
  server/              # Fastify + WebSocket (adapters de entrada/saída)
  map-editor/          # pode ser uma rota /editor dentro de apps/web, só em dev
packages/
  domain/              # regras puras: zero dependência de framework, I/O ou relógio
  application/         # casos de uso (commands/queries), ports
  contracts/           # DTOs e eventos do protocolo cliente-servidor (Zod + tipos)
  map-tools/           # loader, validador e métricas de mapa (CLI e testes)
maps/
docs/
  regras.md  mapas.md  adr/
```

### 5.2 DDD
**Bounded contexts:**
- **Gameplay** (núcleo): partida, rodadas, movimentos, bilhetes, vitória.
- **City Maps:** catálogo e validação de mapas.
- **Lobby:** salas, jogadores, papéis, convites.
- **Identity:** começa com apelido anônimo + sessão; contas reais ficam para depois.

**Modelo do Gameplay (sugestão):**
- **Aggregate root:** `Game`. Garante todas as invariantes de turno e movimento.
- **Entidades:** `Fugitive`, `Detective`.
- **Value objects:** `StationId`, `TransportType`, `TicketType`, `TicketWallet`, `Move`, `Round`, `TravelLogEntry`, `GameRules`.
- **Domain services:** `MoveValidator` (legalidade com base no `CityGraph`), `PossibleLocationsCalculator`.
- **Domain events:** `GameStarted`, `FugitiveMoved` (com payload interno), `FugitiveRevealed`, `DetectiveMoved`, `DetectiveSkipped`, `RoundAdvanced`, `GameEnded`.
- **Projeções por papel:** `FugitiveView` e `DetectiveView`, geradas na camada de aplicação a partir do estado e dos eventos.
- Considere **event sourcing** no aggregate `Game`. Ele deixa o replay e a reconexão quase de graça. Registre a decisão num ADR.

### 5.3 Arquitetura hexagonal
- `domain` não importa nada externo. `application` depende só de `domain` e define *ports* (`GameRepository`, `MapCatalog`, `Clock`, `RandomSource`, `EventPublisher`).
- `server` implementa os *adapters* (Fastify, WebSocket, repositórios). A aleatoriedade e o tempo são **injetados**, para que os testes sejam determinísticos.
- O cliente nunca calcula a regra "de verdade". Ele pode reutilizar o `domain` só para **pré-visualizar** movimentos válidos, e o servidor sempre revalida.

### 5.4 TDD (obrigatório)
- Ciclo **red → green → refactor**. Escreva o teste que falha **antes** do código e mostre o teste falhando no primeiro commit de cada regra.
- Os testes de domínio cobrem **cada item da seção 2**, com nomes em linguagem do negócio (por exemplo, `"detetive não pode parar em estação ocupada por outro detetive"`).
- Use um *test data builder* para partidas (`aGame().withDetectivesAt(…).withFugitiveAt(…)`) e o mapa fixture `tiny-city`.
- Adicione property-based tests (fast-check) para invariantes: o total de bilhetes se conserva entre os detetives e o fugitivo, e o fugitivo nunca termina numa estação de detetive.
- Escreva testes de contrato para o protocolo WebSocket, incluindo **um teste que falha se a posição oculta do fugitivo vazar em qualquer payload para um detetive**.
- Tenha E2E (Playwright) do fluxo feliz: criar sala → 2 abas → jogar até uma aparição.
- Cobertura mínima de 95% no `domain` e de 80% no restante.

### 5.5 Convenções
- TypeScript `strict`, sem `any`. Erros de domínio usam `Result`/tipos discriminados, e não exceções genéricas.
- O código fica em inglês. Textos de UI e documentação ficam em pt-BR.
- Commits pequenos no padrão Conventional Commits, um comportamento por commit.
- Toda decisão relevante vira um ADR curto em `docs/adr/`.

---

## 6. Plano de execução (pare ao final de cada fase)

| Fase | Entrega | Pronto quando |
|---|---|---|
| **0. Fundação** | monorepo, lint, Vitest, CI, `CLAUDE.md`, `docs/regras.md`, `docs/mapas.md`, ADR-001 (arquitetura) | `pnpm test` e CI verdes |
| **1. Domínio** | aggregate `Game` completo por TDD + mapa `tiny-city` | todas as regras da seção 2 cobertas por testes |
| **2. Mapas** | loader + validador (CLI `pnpm map:check rio-de-janeiro`) + **editor visual** em `/editor` | editor exporta um JSON que passa no validador |
| **3. Servidor** | casos de uso, Fastify, WebSocket, salas, projeções por papel, reconexão | testes de contrato e de vazamento verdes |
| **4. Cliente** | lobby, tabuleiro com pan/zoom, destaques, diário, painel de bilhetes, fim de jogo | E2E do fluxo feliz verde |
| **5. Bots e equilíbrio** | bots + simulador headless (`pnpm sim --map rio --games 1000`) | relatório de taxa de vitória |
| **6. Extras** | hot-seat, assistente de dedução, replay, timer, chat, i18n, acessibilidade | itens da seção 4 |
| **7. Rio de Janeiro** | `maps/rio-de-janeiro` completo, com arte e atribuição | validador sem erros e equilíbrio no alvo |

> Na Fase 2, enquanto a arte final do Rio não estiver pronta, gere um `background.svg` **provisório** (contorno simplificado da costa e da baía, em blocos) para permitir testes ponta a ponta.

**Antes de começar cada fase:** liste o que vai fazer e as dúvidas que tiver. **Ao terminar:** resuma o que foi feito, mostre como rodar e aponte os riscos que ficaram.
