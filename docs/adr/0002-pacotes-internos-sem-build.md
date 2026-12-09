# ADR-0002: Pacotes internos consumidos como TypeScript-fonte

- **Status:** aceito
- **Data:** 2026-12-09

## Contexto

Os pacotes de `packages/*` são consumidos por dois ambientes: o Vite (app web e Vitest) e o Node
(servidor). Ter um passo de build por pacote (gerar `dist/` + `.d.ts`) exigiria orquestrar a ordem
de build, adicionaria _watchers_ em dev e criaria o risco de rodar código desatualizado.

## Decisão

- Cada pacote interno exporta o **fonte TS** diretamente (`"exports": { ".": "./src/index.ts" }`)
  e todo o repositório usa `"type": "module"`.
- O `tsconfig.base.json` usa `module: ESNext` + `moduleResolution: Bundler`, então os imports não
  levam extensão.
- O **Vite** e o **Vitest** transpilam os pacotes on the fly.
- O **servidor** roda com `tsx watch` em desenvolvimento. Para produção, ele é empacotado com
  `tsup` (`noExternal: [/^@foragido\//]`), o que embute os pacotes do workspace no bundle.
- O **typecheck** roda em cada pacote (`tsc --noEmit`, ou `vue-tsc --noEmit` no web), e o
  `tsc --noEmit` da raiz checa os arquivos de configuração da raiz.
- As versões compartilhadas ficam no `catalog:` do `pnpm-workspace.yaml`.

### Versão do TypeScript

O TypeScript está fixado em **`~6.0.3`**. A última versão publicada é a 7.x, mas o
`typescript-eslint` 8.x declara suporte só a `>=4.8.4 <6.1.0`. Quando o `typescript-eslint`
suportar o TS 7, basta atualizar o `catalog` e revisar este ADR.

## Consequências

- Não há passo de build entre pacotes, e uma mudança no `domain` aparece na hora no web e no
  servidor.
- Os pacotes internos não são publicáveis no npm como estão. Se algum precisar ser publicado, ele
  ganha build próprio.
- Os pacotes não podem depender de recursos exclusivos de um ambiente (por exemplo, `import.meta.env`
  no `domain`). As fronteiras do ADR-0001 já impedem isso.
