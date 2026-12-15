import type {
  DetectiveEventDto,
  ErrorCode,
  FugitiveEventDto,
  MapSummary,
  ReplayDto,
} from '@foragido/contracts'
import type { BotDifficulty, EndReason, TicketType, Winner } from '@foragido/domain'
import type { ClientError } from '../api/http'

// Textos da interface em pt-BR. Ficam juntos aqui para a i18n da Fase 6 (en).

export const TICKET_LABELS: Readonly<Record<TicketType, string>> = {
  taxi: 'Táxi',
  bus: 'Ônibus',
  metro: 'Metrô',
  black: 'Preto',
}

export const BOT_DIFFICULTY_LABELS: Readonly<Record<BotDifficulty, string>> = {
  easy: 'Fácil',
  medium: 'Médio',
  hard: 'Difícil',
}

/** O selo de um bot, no lugar da presença: "bot · difícil". */
export function botBadge(difficulty: BotDifficulty): string {
  return `bot · ${BOT_DIFFICULTY_LABELS[difficulty].toLocaleLowerCase('pt-BR')}`
}

const PIECE_KINDS: Readonly<Record<string, string>> = { detective: 'Detetive', police: 'Policial' }

/** `detective-1` → "Detetive 1", `police-2` → "Policial 2". */
export function pieceLabel(pieceId: string): string {
  const match = /^(detective|police)-(\d+)$/.exec(pieceId)
  const kind = match?.[1]
  return kind ? `${PIECE_KINDS[kind] ?? kind} ${match[2] ?? ''}` : pieceId
}

/** Rótulo curto, para dentro da peça no mapa: `detective-1` → "D1", `police-2` → "P2". */
export function pieceShortLabel(pieceId: string): string {
  const match = /^(detective|police)-(\d+)$/.exec(pieceId)
  return match ? `${match[1] === 'police' ? 'P' : 'D'}${match[2] ?? ''}` : pieceId
}

const ERRORS: Readonly<Record<ErrorCode | 'network' | 'bad-response', string>> = {
  'bad-request': 'O pedido não foi entendido pelo servidor.',
  unauthorized: 'Sua sessão nesta sala não vale mais.',
  internal: 'O servidor teve um problema. Tente de novo.',
  'room-not-found': 'Sala não encontrada. Confira o código.',
  'invalid-session': 'Sua sessão nesta sala não vale mais. A sala pode ter expirado.',
  'map-not-found': 'Esse mapa não está disponível.',
  'not-your-piece': 'Essa peça não é sua.',
  'no-game': 'A partida ainda não começou.',
  conflict: 'Outro lance chegou antes. Confira o tabuleiro.',
  'not-enough-start-stations': 'O mapa não tem estações de início para todas as peças.',
  'invalid-nickname': 'O apelido precisa ter de 1 a 20 caracteres.',
  'nickname-taken': 'Já há alguém com esse apelido na sala.',
  'room-full': 'A sala está cheia.',
  'room-not-in-lobby': 'A partida desta sala já começou.',
  'player-not-in-room': 'Você não está nesta sala.',
  'not-host': 'Só o anfitrião pode fazer isso.',
  'not-ready': 'A sala ainda não está pronta para começar.',
  'role-unavailable': 'Esse papel não está disponível.',
  'invalid-settings': 'Configuração inválida.',
  'not-a-bot': 'Só dá para tirar bots da sala.',
  'invalid-rules': 'As regras da partida são inválidas.',
  'invalid-setup': 'A preparação da partida é inválida.',
  'illegal-move': 'Lance inválido.',
  'game-already-started': 'A partida já começou.',
  'game-not-started': 'A partida ainda não começou.',
  'game-over': 'A partida já terminou.',
  'not-your-turn': 'Não é a sua vez.',
  'double-move-unavailable': 'O movimento duplo não está disponível.',
  network: 'Sem conexão com o servidor. Tentando de novo…',
  'bad-response': 'O servidor respondeu algo inesperado. Recarregue a página.',
}

const DETAILS: Readonly<Partial<Record<ErrorCode, Readonly<Record<string, string>>>>> = {
  'illegal-move': {
    'no-connection': 'Não há ligação até essa estação.',
    'wrong-ticket': 'Esse bilhete não serve para essa ligação.',
    'station-occupied': 'Essa estação está ocupada.',
    'no-ticket': 'Você não tem esse bilhete.',
  },
  'not-ready': {
    'no-fugitive': 'Falta alguém escolher ser o fugitivo.',
    'player-without-role': 'Todos os jogadores precisam escolher um papel.',
    'no-detective': 'Falta alguém escolher ser detetive.',
  },
  'role-unavailable': {
    fugitive: 'Já há um fugitivo na sala.',
    detective: 'Todas as vagas de detetive já foram ocupadas.',
  },
  'invalid-settings': {
    map: 'Esse mapa não está disponível.',
    detectives: 'O número de detetives deve ir de 2 a 5 e caber os jogadores da sala.',
    police: 'O número de policiais deve ir de 0 a 3.',
    timer: 'O tempo por vez deve ser sem limite, 30, 60 ou 120 segundos.',
  },
  'double-move-unavailable': {
    'no-cards': 'Você não tem mais movimentos duplos.',
    'round-limit': 'Não há rodadas suficientes para um movimento duplo.',
  },
}

export function errorMessage(error: ClientError): string {
  if (error.code !== 'network' && error.code !== 'bad-response' && 'detail' in error) {
    const detail = error.detail === undefined ? undefined : DETAILS[error.code]?.[error.detail]
    if (detail) return detail
  }
  return ERRORS[error.code]
}

const WINNERS: Readonly<Record<Winner, string>> = {
  fugitive: 'O fugitivo venceu',
  detectives: 'Os detetives venceram',
}

const END_REASONS: Readonly<Record<EndReason, string>> = {
  captured: 'O fugitivo foi capturado.',
  'fugitive-trapped': 'O fugitivo ficou sem saída.',
  'fugitive-escaped': 'O fugitivo escapou até a última rodada.',
  'detectives-stuck': 'Os detetives ficaram sem lances.',
}

export function endMessage(result: { winner: Winner; reason: EndReason }) {
  return { title: WINNERS[result.winner], reason: END_REASONS[result.reason] }
}

/** A contagem do assistente de dedução, falando com quem recebe a visão. */
export function possibleCount(count: number, role: 'fugitive' | 'detective'): string {
  const stations = `${String(count)} ${count === 1 ? 'estação' : 'estações'}`
  return role === 'fugitive'
    ? `Para os detetives, você pode estar em ${stations}`
    : `Pode estar em ${stations}`
}

/** Um lance do replay: quem andou, com que bilhete, de onde e para onde. */
export function replayMoveText(move: ReplayDto['moves'][number]): string {
  const who = move.piece === 'fugitive' ? 'Fugitivo' : pieceLabel(move.piece)
  return `${who}: ${TICKET_LABELS[move.ticket]}, de ${String(move.from)} para ${String(move.to)}`
}

/** O relógio da vez, em minutos e segundos ("0:42"), arredondando para cima. */
export function formatClock(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1_000))
  return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`
}

/** O rótulo de cada escolha de tempo por vez. */
/** Um mapa na lista de escolha: o nome, as estações e para quantos detetives foi feito. */
export function mapOptionLabel(map: MapSummary): string {
  const parts = [map.name, `${String(map.stations)} estações`]
  const recommended = map.recommendedDetectives
  if (recommended) {
    const { min, max } = recommended
    parts.push(`${min === max ? String(min) : `${String(min)}–${String(max)}`} detetives`)
  }
  return parts.join(' · ')
}

export function turnSecondsLabel(seconds: number): string {
  return seconds === 0 ? 'Sem limite' : `${String(seconds)} s`
}

/** O aviso ao leitor de tela quando a vez do jogador está acabando. */
export const COUNTDOWN_ALERT = 'Faltam 10 segundos para a sua vez acabar.'

/** Como cada bilhete aparece numa frase ("andou de táxi"). */
const TICKET_PHRASES: Readonly<Record<TicketType, string>> = {
  taxi: 'de táxi',
  bus: 'de ônibus',
  metro: 'de metrô',
  black: 'com o bilhete preto',
}

/**
 * Um evento da partida como frase, para o leitor de tela. `station` dá o nome de uma estação
 * ("1, Farol").
 */
export function eventAnnouncement(
  event: FugitiveEventDto | DetectiveEventDto,
  station: (id: number) => string,
): string {
  switch (event.type) {
    case 'GameStarted':
      return 'A partida começou.'
    case 'FugitiveMoved':
      return `O fugitivo andou ${TICKET_PHRASES[event.ticket]}.`
    case 'FugitiveRevealed':
      return `O fugitivo foi visto na estação ${station(event.station)}.`
    case 'DoubleMoveUsed':
      return 'O fugitivo usou um movimento duplo.'
    case 'DetectiveMoved':
      return `${pieceLabel(event.detectiveId)} foi ${TICKET_PHRASES[event.ticket]} para a estação ${station(event.to)}.`
    case 'DetectiveSkipped':
      return `${pieceLabel(event.detectiveId)} não tinha lance e passou a vez.`
    case 'RoundAdvanced':
      return `Começou a rodada ${String(event.round)}.`
    case 'GameEnded': {
      const { title, reason } = endMessage(event)
      return `${title}! ${reason}`
    }
  }
}

/** Um lance possível, na lista para teclado e leitor de tela: a estação e os bilhetes. */
export function moveOptionText(
  station: number,
  label: string | undefined,
  tickets: readonly TicketType[],
): string {
  const names = tickets.map((ticket) => TICKET_LABELS[ticket])
  const last = names.pop() ?? ''
  const list = names.length > 0 ? `${names.join(', ')} ou ${last}` : last
  return `Estação ${String(station)}${label ? `, ${label}` : ''}: ${list}`
}

/** Na legenda do mapa, o bilhete que cada transporte pede. */
export function legendTicket(transport: { ticket: TicketType; specialOnly: boolean }): string {
  return transport.specialOnly || transport.ticket === 'black'
    ? 'só com o bilhete preto'
    : `bilhete de ${TICKET_LABELS[transport.ticket].toLowerCase()}`
}
