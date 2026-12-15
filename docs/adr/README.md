# Registros de decisão de arquitetura (ADR)

Toda decisão relevante vira um ADR curto nesta pasta: `NNNN-titulo-em-kebab-case.md`, numerado em
sequência. Um ADR aceito não é reescrito. Se a decisão mudar, crie um novo ADR e marque o antigo
como "substituído por ADR-NNNN".

| ADR                                        | Título                                                | Status |
| ------------------------------------------ | ----------------------------------------------------- | ------ |
| [0001](0001-arquitetura.md)                | Arquitetura (monorepo, DDD e hexagonal)               | aceito |
| [0002](0002-pacotes-internos-sem-build.md) | Pacotes internos consumidos como TypeScript-fonte     | aceito |
| [0003](0003-game-com-event-sourcing.md)    | Aggregate `Game` com event sourcing (padrão decider)  | aceito |
| [0004](0004-mapas-validacao-e-editor.md)   | Mapas validados e editor só em desenvolvimento        | aceito |
| [0005](0005-tempo-real-com-socket-io.md)   | Tempo real com Socket.IO e protocolo validado por Zod | aceito |
| [0006](0006-salas-sessoes-e-projecoes.md)  | Salas, sessões e projeções por papel                  | aceito |
| [0007](0007-cliente-web.md)                | Cliente web                                           | aceito |
| [0008](0008-bots-e-simulador.md)           | Bots e simulador                                      | aceito |
| [0009](0009-deducao-replay-e-timer.md)     | Dedução, replay e timer por turno                     | aceito |
| [0010](0010-variantes-por-mapa.md)         | Variantes por mapa                                    | aceito |

## Modelo

```markdown
# ADR-NNNN: Título

- **Status:** proposto | aceito | substituído por ADR-NNNN
- **Data:** AAAA-MM-DD

## Contexto

Qual problema ou força motivou a decisão.

## Decisão

O que foi decidido.

## Consequências

O que fica mais fácil, o que fica mais difícil e o que fica em aberto.
```
