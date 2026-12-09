import type { StationId } from '../shared/station-id'
import type { TicketType } from '../tickets/ticket'

/** Um movimento: o destino (a uma conexão de distância) e o bilhete usado. */
export interface Move {
  readonly to: StationId
  readonly ticket: TicketType
}
