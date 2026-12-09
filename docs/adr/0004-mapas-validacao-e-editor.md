# ADR-0004: Mapas como pacotes de dados validados, e o editor só em desenvolvimento

- **Status:** aceito
- **Data:** 2026-12-09

## Contexto

O jogo é orientado a mapas: criar uma cidade nova tem de ser só uma pasta em `maps/`, sem nenhuma
alteração de código (`docs/mapas.md` §5). Três coisas precisam ler e conferir esses pacotes:

- **o servidor**, que carrega a cidade da partida;
- **o CLI `map:check`**, que roda na CI;
- **o editor visual**, que roda no navegador.

Os erros de mapa precisam aparecer antes da partida e com o local do problema, e não como uma
exceção no meio do jogo.

## Decisão

- **O `@foragido/map-tools` é o dono do formato do `map.json`.** Ele tem um esquema Zod estrito,
  que recusa campos desconhecidos para pegar erros de digitação. Por cima do esquema roda o
  `validateMap`, que devolve um relatório com:
  - **erros**, que impedem o uso do mapa;
  - **avisos**, que não impedem, como beco sem saída, estações sobrepostas, metrô fora de 10–15%,
    estações de início próximas demais e excesso de conexões especiais;
  - **métricas**.

  Cada problema traz um código, uma mensagem em pt-BR e as estações envolvidas. Os limites são
  configuráveis em `ValidationOptions`.

- **O `loadMap` monta o `CityGraph` do domínio** a partir de um mapa validado. O domínio continua
  sem depender do `map-tools`.
- **O `map-tools` tem duas entradas:**
  - `@foragido/map-tools` é **pura** e roda no navegador. O ESLint só deixa ela importar o `domain`
    e o `zod`;
  - `@foragido/map-tools/node` lê o disco (`readMapDir`, `loadMapDir`, `createFileMapCatalog`) e
    tem o CLI. Só ela pode importar módulos `node:`.
- **O `web` usa só a entrada pura**, e só no editor. O ESLint proíbe o `web` de importar a entrada
  Node.
- **A "estação de metrô" é derivada das conexões**, e não declarada no JSON. Assim a checagem "toda
  estação de metrô tem conexão de metrô" vira tautologia. No lugar dela, entra o aviso de cobertura
  do metrô.
- **Os arquivos de um pacote ficam na própria pasta.** `background.file` e `thumbnail` são nomes de
  arquivo, sem barras nem `..`, e o `id` do mapa é o nome da pasta.
- **O editor (`/editor`) só existe em desenvolvimento.** A rota é registrada só com
  `import.meta.env.DEV`, e o build de produção descarta o código dele.
  - Ele entrega o `map.json` por download ou cópia, com autosave no `localStorage`. Não grava
    direto no repositório.
  - O `exportMap` gera um JSON estável, com chaves e listas em ordem, para os diffs ficarem
    pequenos.
- **`pnpm verify` roda `map:check --all`.** A suíte de testes também valida todo mapa do
  repositório.

## Consequências

- **Cidade nova é só dado:** um teste copia o `tiny-city` para uma pasta nova, que entra no
  catálogo e roda uma partida.
- **Um mapa quebrado falha na CI**, com a mensagem e as estações do problema.
- **O editor e o CLI usam o mesmo validador**, então o que o painel do editor mostra é o que a CI
  vai cobrar.
- **Mudar o formato do `map.json` exige mexer no esquema e no `version` do arquivo.** Uma migração
  só vai ser preciso se houver mapas de terceiros.
- **O editor não edita o catálogo de transportes:** ele vem do mapa aberto ou do catálogo padrão.
  Isso fica como melhoria futura.
