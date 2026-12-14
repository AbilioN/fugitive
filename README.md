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

### Testes de ponta a ponta

```sh
pnpm exec playwright install chromium   # uma vez (no Linux, `--with-deps` instala as bibliotecas)
pnpm test:e2e                           # sobe servidor e cliente e joga o fluxo feliz
```

## Documentação

- [Regras do jogo](docs/regras.md)
- [Mapas: formato e criação](docs/mapas.md)
- [Protocolo cliente-servidor](docs/protocolo.md)
- [Melhorias da versão web](docs/melhorias.md)
- [Decisões de arquitetura (ADR)](docs/adr/README.md)
