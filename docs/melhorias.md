# Melhorias da versão web

Implementadas na ordem das fases. Os itens marcados com ⭐ são essenciais.

- ⭐ **Servidor autoritativo e informação oculta:** a posição do fugitivo **nunca** é enviada aos
  clientes dos detetives. O servidor projeta uma _view_ diferente para cada papel, e isso é coberto
  por testes.
- ⭐ **Salas online:** criar sala, código ou link de convite, escolher papéis e reconectar após
  queda.
- ⭐ **Destaque de movimentos válidos:** ao selecionar o próprio peão, as estações alcançáveis
  acendem, coloridas pelo transporte.
- ⭐ **Mapa com pan e zoom** (mouse, toque e teclado), responsivo para celular.
- **Modo hot-seat:** vários jogadores no mesmo dispositivo, com uma tela de "passe o aparelho" que
  esconde o fugitivo.
- **Assistente de dedução (opcional por sala):** mostra aos detetives o conjunto de estações onde
  o fugitivo _pode_ estar, calculado a partir da última aparição e do diário. Pode ser desligado
  para o modo "raiz".
- **Bots:** detetives (heurística de cerco sobre o conjunto de posições possíveis) e fugitivo
  (maximiza a distância mínima até os detetives e a incerteza), sempre com dificuldade ajustável.
- **Timer por turno** (opcional), com um movimento automático seguro quando o tempo acaba.
- **Chat dos detetives** e marcadores no mapa ("vamos cercar Botafogo").
- **Replay no fim da partida**, com o trajeto real do fugitivo animado e revelado.
- **Acessibilidade:** os transportes também se distinguem por padrão de linha ou ícone, além da
  cor. Há navegação por teclado e textos para leitor de tela.
- **i18n:** pt-BR como padrão, preparado para en.
