# ADR-0008: Bots e simulador

- **Status:** aceito
- **Data:** 2026-12-14

## Contexto

A Fase 5 entrega bots e um simulador headless que mede a taxa de vitória do fugitivo num mapa
(spec §6). O alvo de equilíbrio é uma taxa entre 40% e 55%. Os bots também jogam nas salas online,
para alguém jogar sozinho contra eles: o anfitrião os adiciona no lobby.

As forças em jogo são estas:

- o bot detetive só pode usar o que os detetives sabem, senão ele trapaceia e distorce o equilíbrio
  medido;
- a lógica dos bots precisa rodar igual no simulador e no servidor;
- o servidor é autoritativo (ADR-0006), e as fronteiras entre os pacotes são garantidas pelo
  ESLint (ADR-0001).

## Decisão

### Posições possíveis no domínio

O domínio ganha o `PossibleLocationsCalculator` do spec: `possibleLocations(graph, events)`. Ele
recebe só eventos públicos (`PublicGameEvent`, gerados por `toPublicEvent`, que copia campo a
campo), então não tem como usar a posição secreta. A projeção dos detetives na aplicação passa a
usar o mesmo `toPublicEvent`. A Fase 6 reusa o cálculo no assistente de dedução.

### Pacote `@foragido/bots`

Os bots são jogadores, e não regras, por isso ficam fora do domínio, num pacote próprio:

- **`src/`** é puro. Importa só o `@foragido/domain`, e a aleatoriedade é injetada.
  - `botCommand(...)` é o ponto único que a aplicação e o simulador usam: dado o estado, a vez e a
    dificuldade, ele devolve o comando do bot.
  - O bot detetive recebe um `DetectiveKnowledge`, montado campo a campo e num tipo sem a estação
    do fugitivo, mais as posições possíveis. Um teste confere que duas partidas que só diferem no
    trajeto secreto dão o mesmo conhecimento.
  - O bot fugitivo recebe o estado completo, que é dele.
- **`src/node/`** tem o simulador de linha de comando (`pnpm sim`) e pode usar `node:` e o
  `@foragido/map-tools/node`.

**Fronteiras:**

- a `application` passa a aceitar o `@foragido/domain` **e** o `@foragido/bots`, porque o servidor
  joga a vez dos bots por um caso de uso;
- o pacote `bots` aceita só o `@foragido/domain`, e a pasta `bots/src/node` aceita também `node:`,
  o `@foragido/map-tools` e o `@foragido/map-tools/node`;
- o web continua sem acesso à `application`, e não precisa dos bots.

### Heurísticas e dificuldade

Os dois bots dão uma nota a cada lance legal, olhando um lance à frente:

- **o fugitivo** pesa a distância até os detetives, o alcance deles na próxima vez, a incerteza
  que vai deixar e a própria mobilidade;
- **o detetive** pesa a chance de captura, o cerco das saídas possíveis e a distância até o
  conjunto de posições possíveis.

A dificuldade só muda a escolha entre os lances:

| Dificuldade | Escolha                                  |
| ----------- | ---------------------------------------- |
| Difícil     | o melhor lance                           |
| Médio       | sorteio ponderado entre os 3 melhores    |
| Fácil       | metade das vezes um lance legal qualquer |

### Bots nas salas

- **Lobby:** um bot é um jogador da sala com `bot: <dificuldade>`. Só o anfitrião o adiciona e
  remove, e só no lobby. Um bot ocupa vagas de papel como uma pessoa, recebe peças no mesmo
  rodízio e nunca "conecta", então não segura a sala viva na varredura de ociosidade.
- **Aplicação:** o caso de uso `playBots(roomCode)` joga um lance, se a vez for de um bot, pelo
  mesmo caminho do `play`.
- **Servidor:** um decorador do `EventPublisher` agenda o `playBots` depois de cada `GameChanged`,
  com um atraso (`botDelayMs`, 1 s por padrão) para as pessoas acompanharem o lance. O lance gera
  outro `GameChanged`, e a cadeia segue enquanto a vez for de bot.
- Nada de bot passa pelos sockets, então as projeções e o teste de vazamento seguem valendo.

### Simulador

- `simulateGame` joga uma partida inteira com o decider, e `runSimulation` agrega várias.
- A semente é fixa, então o resultado é reprodutível.
- O relatório mostra a taxa de vitória do fugitivo com intervalo de 95% (Wilson), os motivos de
  fim e a duração das partidas, por número de detetives e por combinação de dificuldades.
- O relatório do Rio fica em `docs/equilibrio.md`.

## Consequências

- **O que fica mais fácil:**
  - medir o efeito de mudar um mapa ou uma regra, com o mesmo comando;
  - jogar sozinho, contra bots ou com bots completando a mesa;
  - o assistente de dedução da Fase 6 já encontra o cálculo pronto.
- **O que fica mais difícil:**
  - a taxa medida depende também da força dos bots, e não só do mapa. Por isso o relatório traz a
    matriz de dificuldades;
  - o servidor passa a ter trabalho agendado (os lances dos bots), que os testes controlam com
    atraso zero.
- **Em aberto:**
  - um bot assumir a vaga de quem caiu, que vem com o timer da Fase 6;
  - bots mais fortes, com busca mais funda.
