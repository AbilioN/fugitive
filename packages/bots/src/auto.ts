import {
  possibleLocations,
  toPublicEvent,
  type ActiveGame,
  type CityGraph,
  type GameCommand,
  type GameEvent,
  type RandomSource,
} from '@foragido/domain'
import { botCommand, plain } from './bot'
import { choose } from './choose'
import { fugitiveOptions } from './fugitive-bot'

/**
 * O lance que o servidor joga quando o tempo da vez acaba (ADR-0009). É um lance seguro: o
 * fugitivo foge do alcance como o bot difícil, mas sem gastar o preto nem o movimento duplo
 * (salvo se não houver outro lance); um detetive joga como o bot difícil, só com o que os
 * detetives sabem.
 */
export function autoCommand(
  graph: CityGraph,
  state: ActiveGame,
  events: readonly GameEvent[],
  random: RandomSource,
): GameCommand {
  if (state.turn.actor !== 'fugitive') return botCommand(graph, state, events, 'hard', random)
  const possible = possibleLocations(graph, events.map(toPublicEvent))
  const options = fugitiveOptions(graph, state, possible)
  // Quem tem um lance duplo tem um lance simples: a primeira perna.
  const singles = options.filter(({ option }) => option.type === 'MoveFugitive')
  return choose(plain(singles.length > 0 ? singles : options), 'hard', random)
}
