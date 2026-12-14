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
pnpm sim --map rio --games 1000 # partidas entre bots: a taxa de vitória do fugitivo
```

O editor visual de mapas fica em http://localhost:5173/editor (só com `pnpm dev`).

### Jogar localmente

1. Rode `pnpm dev` e abra http://localhost:5173.
2. Crie uma sala com o seu apelido, escolha o mapa e quantos detetives e policiais a partida tem.
3. Mande o link de convite para os outros jogadores. Para jogar sozinho, abra o link em outra aba:
   cada aba é um jogador.
4. Cada jogador escolhe "Fugitivo" ou "Detetive", e o anfitrião inicia a partida.
5. Na sua vez, toque numa estação acesa e escolha o bilhete.

Recarregar a página mantém a vaga da aba. Uma aba nova oferece "Continuar como…" a última vaga
usada na sala.

Para testar sem passar pelo lobby, use **Partida rápida** na tela inicial (só com `pnpm dev`). Ela
cria a sala com o mapa e as peças escolhidos em "Criar sala" e já inicia a partida: esta aba fica
com a Ana, nos detetives, e uma aba nova abre com a Bia, o fugitivo. Se o navegador bloquear a aba
nova, abra o link da sala em outra aba e clique em "Continuar como Bia".

### Jogar contra bots

No lobby, o anfitrião pode **adicionar bots** em qualquer vaga, com papel e dificuldade (Fácil,
Médio ou Difícil). O servidor joga a vez deles. Os bots detetives só sabem o que os detetives
sabem.

Com `pnpm dev`, a **Partida rápida** também tem "Contra o bot fugitivo" (você joga com os
detetives) e "Contra bots detetives" (você é o fugitivo), tudo numa aba só.

### Na partida

- **Tempo por vez:** por padrão, cada vez tem 60 segundos, com a contagem na faixa da vez. Quando o
  tempo acaba, o servidor joga um lance seguro por você. No lobby, o anfitrião escolhe "Sem limite",
  30, 60 ou 120 segundos.
- **Assistente de dedução:** o mapa marca, com um halo hachurado, as estações onde o fugitivo pode
  estar, só com o que é público. O fugitivo vê o mesmo halo, e assim sabe o que os detetives
  conseguem deduzir. O botão "Ocultar" esconde o halo nesta aba, e o anfitrião pode desligar o
  assistente no lobby.
- **Replay:** no fim da partida, "Ver replay" refaz a partida lance a lance no mapa, com o trajeto
  real do fugitivo.
- **Teclado e leitor de tela:** na sua vez, a lista "Lances possíveis" oferece cada estação com os
  bilhetes, como alternativa ao mapa. Os lances dos outros são lidos pelo leitor de tela, e a
  legenda mostra o padrão de linha de cada transporte.

### Simulador e equilíbrio

```sh
pnpm sim --map rio --games 1000                    # difícil contra difícil, de 2 a 5 detetives
pnpm sim --map rio --detectives 4 --fugitive medium --detective-bots hard
pnpm sim --map rio --matrix --report docs/equilibrio.md   # as 9 combinações de dificuldade
```

O `--map` aceita o id da cidade, o começo dele ou uma pasta. Com a mesma `--seed`, o resultado se
repete. O relatório atual está em [docs/equilibrio.md](docs/equilibrio.md).

### Testes de ponta a ponta

```sh
pnpm exec playwright install chromium   # uma vez (no Linux, `--with-deps` instala as bibliotecas)
pnpm test:e2e                           # sobe servidor e cliente: fluxo feliz, bots, replay e acessibilidade
```

## Documentação

- [Regras do jogo](docs/regras.md)
- [Mapas: formato e criação](docs/mapas.md)
- [Protocolo cliente-servidor](docs/protocolo.md)
- [Equilíbrio: taxa de vitória entre bots](docs/equilibrio.md)
- [Melhorias da versão web](docs/melhorias.md)
- [Decisões de arquitetura (ADR)](docs/adr/README.md)
