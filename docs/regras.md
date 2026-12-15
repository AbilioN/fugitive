# Regras do jogo (versão base)

> Mecânica de perseguição com movimento oculto, descrita com palavras próprias. Todos os números
> abaixo são os **valores padrão** de `GameRules`. Eles ficam na configuração, e não no código,
> para permitir variantes.

## 1. Componentes (equivalentes digitais)

- **Mapa:** grafo de **estações** numeradas, ligadas por **conexões**. Cada conexão tem um tipo
  de transporte.
- **Tipos de transporte (base):** táxi, ônibus e metrô. Cada cidade pode ter ainda um transporte
  **especial**, que só o fugitivo pode usar (no Rio de Janeiro, a barca).
- **Bilhetes:** cada movimento gasta um bilhete do tipo de transporte usado.
- **Diário de viagem do fugitivo:** registra, rodada a rodada, o **tipo de bilhete** usado pelo
  fugitivo, mas não o destino.
- **Estações de início:** conjunto de estações sorteáveis para as posições iniciais.

## 2. Jogadores

- De 3 a 6 jogadores: 1 **fugitivo** e de 2 a 5 **detetives**.
- Com poucos jogadores humanos, um jogador pode controlar mais de um detetive. Bots também podem
  completar a mesa (ver [melhorias](melhorias.md)).

## 3. Preparação

1. Cada detetive recebe **10 bilhetes de táxi, 8 de ônibus e 4 de metrô**.
2. O fugitivo recebe **4 de táxi, 3 de ônibus e 3 de metrô**, além de **bilhetes pretos** em
   número igual ao de detetives e **2 cartas de movimento duplo**.
3. Cada jogador sorteia uma estação inicial entre as estações de início, sem repetição. A posição
   do fugitivo é secreta.

## 4. Rodada

O jogo dura **24 rodadas**. Em cada rodada:

1. **O fugitivo se move primeiro.** Ele escolhe uma conexão a partir da estação atual e gasta o
   bilhete correspondente. O tipo do bilhete é registrado no diário.
2. **Depois, cada detetive se move**, em ordem fixa. Os detetives podem combinar a estratégia
   abertamente entre si.

## 5. Movimento

- Um movimento percorre **exatamente uma conexão** e consome um bilhete do tipo dela.
- Só é possível usar um tipo de transporte se houver conexão desse tipo **partindo da estação
  atual**.
- **Um detetive não pode parar numa estação ocupada por outro detetive.**
- O fugitivo **não pode** se mover para uma estação ocupada por um detetive.
- Um detetive sem bilhete ou sem movimento válido **fica parado**, e a rodada segue.
- **Os bilhetes gastos pelos detetives vão para o fugitivo**, que passa a poder usá-los. Os
  bilhetes gastos pelo fugitivo saem do jogo.

## 6. Bilhete preto (fugitivo)

- Substitui um bilhete de **qualquer tipo de transporte** e é o **único** que permite usar o
  transporte especial.
- No diário, aparece só como "preto", o que esconde o tipo de transporte usado.

## 7. Movimento duplo (fugitivo)

- O fugitivo faz dois movimentos seguidos na mesma rodada e gasta um bilhete em cada um. Os dois
  entram no diário como rodadas separadas.
- Se uma das duas rodadas for de aparição (ver §8), a posição correspondente a ela é revelada.
- Não pode ser usado se o segundo movimento ultrapassar o limite de rodadas.

## 8. Aparições

- Nas rodadas **3, 8, 13, 18 e 24**, depois de se mover, o fugitivo **revela sua estação atual**
  para todos.
- A última posição revelada fica marcada no mapa até a próxima aparição.

## 9. Fim de jogo

**Os detetives vencem se:**

- algum detetive chega à estação do fugitivo (captura imediata); ou
- o fugitivo não tem nenhum movimento válido na sua vez.

**O fugitivo vence se:**

- terminar a 24ª rodada sem ser capturado; ou
- nenhum detetive conseguir mais se mover.

## 10. Variantes configuráveis (`GameRules`)

- Número de rodadas e rodadas de aparição.
- Quantidade inicial de bilhetes.
- **Modo policial:** com 2 ou 3 jogadores, entram "policiais" neutros com bilhetes ilimitados,
  controlados pelos detetives. Os bilhetes deles não vão para o fugitivo.
- Regras de transporte especial por cidade (ver [mapas](mapas.md)).
- **Regras por mapa** (ADR-0010): o `map.json` pode trazer as próprias rodadas, aparições, bilhetes,
  bilhetes pretos e movimentos duplos, que valem sobre os valores padrão. Os três mapas do Rio usam
  isso para se ajustar ao tamanho da mesa (ver [mapas](mapas.md) §6).

> Novas variantes entram como opções em `GameRules`. A regra base descrita aqui não muda.

## 11. Interpretações adotadas

Pontos em que o texto acima admite mais de uma leitura. A implementação segue estas, e cada uma tem
teste próprio:

1. **Rodada = uma entrada no diário.** O movimento duplo ocupa duas rodadas (r e r+1), e os
   detetives jogam uma vez depois dele. Ele só é permitido se r+1 não passar do limite de rodadas.
2. **Um movimento é "destino + bilhete".** Quando há mais de uma conexão até o mesmo destino, o
   fugitivo escolhe qual bilhete usar, e é essa escolha que aparece no diário.
3. **Os detetives sem movimento válido são pulados automaticamente**, sem precisar "passar".
4. **"Nenhum detetive consegue se mover"** significa que, numa mesma fase dos detetives, todos os
   perseguidores (detetives e policiais) foram pulados. Nesse caso o fugitivo vence.
5. **O fugitivo encurralado é verificado quando a vez passa para ele.** Se não houver nenhum
   movimento válido, os detetives vencem.
6. **Na última rodada**, depois da 24ª entrada do fugitivo, os detetives ainda fazem seus
   movimentos. Se ninguém o capturar, o fugitivo vence.
7. **Policiais (modo policial) funcionam como detetives:** capturam e bloqueiam estações. As
   diferenças são que têm bilhetes ilimitados, que os bilhetes deles não vão para o fugitivo e que
   eles não contam para o número de bilhetes pretos.
8. **O sorteio das estações iniciais usa uma fonte de aleatoriedade injetada.** O domínio recebe as
   posições sorteadas e só valida que vêm das estações de início, sem repetição.
9. **Tempo por vez (opcional, Fase 6).** Cada vez tem o tempo da sala: a do fugitivo e a de cada
   peça perseguidora, uma por uma. A vez começa quando o lance anterior é registrado. Quando o tempo
   acaba, o servidor joga um lance seguro pela peça da vez. Esse lance segue as regras normais e
   gasta bilhete como qualquer outro. O lance seguro do fugitivo não gasta o bilhete preto nem o
   movimento duplo, salvo sem alternativa. O domínio não conhece o relógio: o prazo fica na
   aplicação (ADR-0009).
