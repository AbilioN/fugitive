import type { TicketType } from '@foragido/domain'
import type { MapTransport } from '@foragido/map-tools'
import type { StationOption } from '../game/moves'

/**
 * Os ícones do Foragido, desenhados para o jogo: traços num quadro de 24×24, na cor do texto
 * (`currentColor`). Cada ícone é uma lista de caminhos SVG; os círculos são dois arcos.
 */
export const ICONS = {
  // Transportes (o campo `icon` do map.json escolhe um destes).
  car: [
    'M5 16.5H3.5V13l2-4.5h13l2 4.5v3.5H19',
    'M9 16.5h6',
    'M5 16.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
    'M15 16.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
    'M5.5 12.5h13',
    'M10 8.5V6h4v2.5',
  ],
  bus: [
    'M6 3.5h12a2 2 0 0 1 2 2V17a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5.5a2 2 0 0 1 2-2z',
    'M4 11.5h16',
    'M8.5 6.5h7',
    'M7.5 14.75h.01M16.5 14.75h.01',
    'M7 18v2.5M17 18v2.5',
  ],
  metro: [
    'M8 3h8a4 4 0 0 1 4 4v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a4 4 0 0 1 4-4z',
    'M7.5 6.5h9v4h-9z',
    'M8 14.5h.01M16 14.5h.01',
    'M8.5 18l-2.5 3.5M15.5 18l2.5 3.5',
  ],
  tram: [
    'M8.5 2.5h7M12 2.5v3',
    'M6 5.5h12a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2z',
    'M4 11h16M12 5.5V11',
    'M8 14.5h.01M16 14.5h.01',
    'M8 18l-2 3.5M16 18l2 3.5',
  ],
  ferry: [
    'M3 13.5h18l-2.2 4.5H5.2z',
    'M6.5 13.5V10h9v3.5',
    'M12.5 10V6.5H15V10',
    'M2.5 21.5q1.6-1.2 3.2 0t3.2 0 3.2 0 3.2 0 3.2 0 3.2 0',
  ],
  // O bilhete preto: o transporte fica escondido atrás da máscara.
  secret: [
    'M2.5 9.5A2.5 2.5 0 0 1 5 7h14a2.5 2.5 0 0 1 2.5 2.5c0 3.3-2.2 6-5 6-1.8 0-2.8-1.5-4.5-1.5s-2.7 1.5-4.5 1.5c-2.8 0-5-2.7-5-6z',
    'M6.5 10.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',
    'M14.5 10.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',
  ],
  double: ['M4.5 6l6 6-6 6', 'M12.5 6l6 6-6 6'],
  arrow: ['M4 12h15', 'M13 6l6 6-6 6'],
  // Papéis, partida e painéis.
  eye: [
    'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z',
    'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  ],
  clock: ['M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0', 'M12 7v5l3 2'],
  detective: ['M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0', 'M15.5 15.5L21 21'],
  fugitive: ['M12 2.5l9.5 9.5-9.5 9.5L2.5 12z', 'M12 12h.01'],
  log: ['M9 6h11M9 12h11M9 18h11', 'M4.5 6h.01M4.5 12h.01M4.5 18h.01'],
  ticket: [
    'M3 7.5A1.5 1.5 0 0 1 4.5 6h15A1.5 1.5 0 0 1 21 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5V14a2 2 0 0 0 0-4z',
    'M15 6v2M15 11v2M15 16v2',
  ],
  players: [
    'M5 9a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0',
    'M2.5 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5',
    'M14.5 8.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
    'M16.5 14c2.8 0 5 1.8 5 5',
  ],
  play: ['M7 4.5v15l12-7.5z'],
  frame: ['M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'],
} as const satisfies Record<string, readonly string[]>

export type IconName = keyof typeof ICONS

const TICKET_ICONS: Readonly<Record<TicketType, IconName>> = {
  taxi: 'car',
  bus: 'bus',
  metro: 'metro',
  black: 'secret',
}

/** Os ícones que um transporte do map.json pode pedir no campo `icon`. */
const TRANSPORT_ICONS: ReadonlySet<string> = new Set<IconName>([
  'car',
  'bus',
  'metro',
  'tram',
  'ferry',
])

/** A cor do bilhete preto, que esconde o transporte: a tinta do jogo. */
export const SECRET_COLOR = '#1e2a33'

/** As cores dos bilhetes numa cidade que não tem transporte comum para eles. */
const DEFAULT_TICKET_COLORS: Readonly<Record<Exclude<TicketType, 'black'>, string>> = {
  taxi: '#4C9BE8',
  bus: '#E8833A',
  metro: '#8E44AD',
}

type TransportLike = Pick<MapTransport, 'ticket' | 'icon'>

function isTransportIcon(icon: string | undefined): icon is IconName {
  return icon !== undefined && TRANSPORT_ICONS.has(icon)
}

/** O ícone de um transporte: o que o mapa pede, se o jogo o desenha; senão, o do bilhete. */
export function transportIcon(transport: TransportLike): IconName {
  return isTransportIcon(transport.icon) ? transport.icon : TICKET_ICONS[transport.ticket]
}

/** O primeiro transporte comum (não especial) da cidade que consome o bilhete. */
function firstTransport(ticket: TicketType, transports: readonly MapTransport[]) {
  return transports.find((transport) => transport.ticket === ticket && !transport.specialOnly)
}

/** O ícone de um bilhete: o do primeiro transporte comum que o consome. O preto é a máscara. */
export function ticketIcon(ticket: TicketType, transports: readonly MapTransport[] = []): IconName {
  if (ticket === 'black') return 'secret'
  const transport = firstTransport(ticket, transports)
  return transport ? transportIcon(transport) : TICKET_ICONS[ticket]
}

/** A cor de um bilhete: a do primeiro transporte comum que o consome. O preto é a tinta. */
export function ticketColor(ticket: TicketType, transports: readonly MapTransport[] = []): string {
  if (ticket === 'black') return SECRET_COLOR
  return firstTransport(ticket, transports)?.color ?? DEFAULT_TICKET_COLORS[ticket]
}

/** Um transporte que leva até a estação, pronto para desenhar. */
export interface Via {
  readonly id: string
  readonly label: string
  readonly icon: IconName
  readonly color: string
}

/** Os transportes que levam até a estação de um lance, cada um uma vez, na ordem dos bilhetes. */
export function stationVia(option: StationOption): Via[] {
  const seen = new Map<string, Via>()
  for (const ticket of option.tickets) {
    for (const transport of ticket.transports) {
      if (seen.has(transport.id)) continue
      seen.set(transport.id, {
        id: transport.id,
        label: transport.label,
        icon: transportIcon(transport),
        color: transport.color,
      })
    }
  }
  return [...seen.values()]
}
