import {
  possibleLocations,
  toPublicEvent,
  type ActiveGame,
  type BotDifficulty,
  type CityGraph,
  type GameCommand,
  type GameEvent,
  type RandomSource,
} from '@foragido/domain'
import { choose, type Scored } from './choose'
import { detectiveOptions } from './detective-bot'
import { fugitiveOptions, type FugitiveCommand } from './fugitive-bot'
import { detectiveKnowledge } from './knowledge'

/**
 * O comando do bot da vez (ADR-0008): o ponto único que o simulador e o servidor usam. O bot
 * fugitivo recebe a partida inteira, que é dele; o bot detetive recebe só o conhecimento dos
 * detetives, montado sem a posição do fugitivo.
 */
export function botCommand(
  graph: CityGraph,
  state: ActiveGame,
  events: readonly GameEvent[],
  difficulty: BotDifficulty,
  random: RandomSource,
): GameCommand {
  if (state.turn.actor === 'fugitive') {
    const possible = possibleLocations(graph, events.map(toPublicEvent))
    const options = fugitiveOptions(graph, state, possible)
    return choose(difficulty === 'easy' ? plain(options) : options, difficulty, random)
  }
  return choose(
    detectiveOptions(graph, detectiveKnowledge(graph, state, events)),
    difficulty,
    random,
  )
}

/**
 * Os lances simples, sem o preto nem o movimento duplo, se houver algum. O fugitivo fácil e o
 * lance automático (`autoCommand`) só gastam esses recursos sem alternativa.
 */
export function plain(options: Scored<FugitiveCommand>[]): Scored<FugitiveCommand>[] {
  const simple = options.filter(
    ({ option }) => option.type === 'MoveFugitive' && option.move.ticket !== 'black',
  )
  return simple.length > 0 ? simple : options
}
