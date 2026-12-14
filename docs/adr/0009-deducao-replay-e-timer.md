# ADR-0009: Dedução, replay e timer por turno

- **Status:** aceito
- **Data:** 2026-12-14

## Contexto

A primeira parte da Fase 6 traz três extras que mexem nas visões que o servidor envia:

- o **assistente de dedução**, que mostra onde o fugitivo pode estar;
- o **replay** no fim da partida;
- o **timer por turno**, ligado por padrão com 60 s, que joga um lance seguro quando o tempo
  acaba.

O assistente e o replay podem expor o segredo do fugitivo se forem montados com o estado
completo. O timer põe o relógio dentro do jogo, mas o domínio não conhece o tempo (ADR-0001), e os
relógios do servidor e dos clientes não batem.

## Decisão

### Configuração da sala

`RoomSettings` ganha dois campos:

- `deduction` (`true` por padrão);
- `turnSeconds`, com os valores 0 (sem limite), 30, 60 ou 120, e 60 por padrão.

O domínio valida os dois. O contrato aceita os campos ausentes e aplica os padrões.

### Dedução e replay nas projeções

- As duas visões ganham `possible`: as estações onde o fugitivo pode estar, calculadas pelo
  `possibleLocations` sobre os **eventos públicos** (`toPublicEvent`). Com o assistente
  desligado, o campo vem `null`. O fugitivo também recebe o conjunto, porque ele mostra só o que
  os detetives conseguem deduzir.
- As duas visões ganham `replay`, com as posições de início e todos os lances em ordem, inclusive
  os do fugitivo. Antes do fim, o campo vem `null`. O contrato do detetive recusa um replay com a
  partida em andamento, como já faz com o trajeto.

### Timer

- **O relógio fica fora do domínio.** A aplicação grava no registro da sala quando a vez começou
  (`turnStartedAt`, a cada `commit`) e calcula o prazo com a configuração.
- **As visões levam o tempo restante** (`timer: { seconds, leftMs }`), e não um horário absoluto.
  Assim o relógio do cliente não importa: ele conta a partir de quando a mensagem chegou.
- **O caso de uso `expireTurn(roomCode, version)`** roda dentro da trava da sala. Ele só joga se
  a partida ainda está na versão agendada e o prazo já passou. Nesse caso, faz um lance seguro:
  - `autoCommand`, do `@foragido/bots`;
  - para o fugitivo, o melhor lance simples, sem bilhete preto nem movimento duplo, a menos que não
    haja outro;
  - para um detetive, o lance do bot difícil, só com o que os detetives sabem.
- **No servidor**, um decorador do publisher (`turn-timer`), como o bot runner, reagenda o
  `expireTurn` a cada `GameChanged`. O `AppConfig` aceita os timers (`setTimeout` e
  `clearTimeout`) por injeção, para os testes de tempo real controlarem o tempo.

## Consequências

- **O que fica mais fácil:**
  - uma pessoa que caiu ou saiu da mesa não trava mais a partida: o timer joga por ela;
  - o assistente de dedução e o replay reusam cálculos que já existiam, sem segredo novo nas
    visões dos detetives antes do fim.
- **O que fica mais difícil:**
  - os bytes das visões passam a depender do relógio. O teste de vazamento usa relógio fixo;
  - o registro da sala muda a cada lance, e não só no início e no fim.
- **Em aberto:** o lance automático é o de um bot. Ele pode ser melhor ou pior do que o jogador
  faria.
