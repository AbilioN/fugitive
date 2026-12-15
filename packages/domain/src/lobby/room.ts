import type { Actor } from '../game/legal-moves'
import type { RandomSource } from '../game/setup'
import type { DetectiveKind } from '../game/state'
import { BASE_RULES, type GameRules } from '../rules/game-rules'
import { err, ok, type Result } from '../shared/result'

/** Limites da sala que não são regras do jogo (essas ficam em `GameRules`). */
export const ROOM_LIMITS = {
  nickname: { min: 1, max: 20 },
  code: { length: 6, alphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' },
  /** Policiais extras do modo policial (regras §10). */
  maxPolice: 3,
} as const

export type PlayerRole = 'fugitive' | 'detective'

/** O tempo por vez que a sala pode escolher, em segundos. 0 é sem limite (ADR-0009). */
export const TURN_SECONDS = [0, 30, 60, 120] as const

/** Os padrões da sala para o que não é mapa nem peça: o assistente ligado e 60 s por vez. */
export const ROOM_DEFAULTS = { deduction: true, turnSeconds: 60 } as const

/** Dificuldade de um bot (ADR-0008). Na tela: Fácil, Médio e Difícil. */
export const BOT_DIFFICULTIES = ['easy', 'medium', 'hard'] as const
export type BotDifficulty = (typeof BOT_DIFFICULTIES)[number]

export interface RoomPlayer {
  readonly id: string
  readonly nickname: string
  /** `null` enquanto o jogador não escolheu papel. */
  readonly role: PlayerRole | null
  /** Bots nunca se conectam: não seguram a sala viva. */
  readonly connected: boolean
  /** A dificuldade, se for um bot do servidor; `null` para quem joga de verdade. */
  readonly bot: BotDifficulty | null
}

export interface RoomSettings {
  readonly mapId: string
  /** Peças de detetive da partida (2 a 5). */
  readonly detectives: number
  /** Policiais do modo policial. 0 desliga o modo. */
  readonly police: number
  /** Assistente de dedução: mostra onde o fugitivo pode estar. */
  readonly deduction: boolean
  /** Tempo por vez, em segundos (`TURN_SECONDS`). 0 é sem limite. */
  readonly turnSeconds: number
}

/** Uma peça perseguidora e o jogador que a controla. */
export interface PieceAssignment {
  readonly pieceId: string
  readonly kind: DetectiveKind
  readonly controller: string
}

/** Quem controla cada peça, fixado no início da partida. */
export interface Assignment {
  readonly fugitive: string
  readonly pieces: readonly PieceAssignment[]
}

export type RoomStatus = 'lobby' | 'playing' | 'finished'

export interface Room {
  readonly code: string
  readonly hostId: string
  readonly settings: RoomSettings
  /** Em ordem de entrada. */
  readonly players: readonly RoomPlayer[]
  readonly status: RoomStatus
  readonly gameId: string | null
  readonly assignment: Assignment | null
}

export type RoomError =
  | { readonly type: 'InvalidNickname' }
  | { readonly type: 'NicknameTaken' }
  | { readonly type: 'RoomFull' }
  | { readonly type: 'RoomNotInLobby' }
  | { readonly type: 'PlayerNotInRoom' }
  | { readonly type: 'NotHost' }
  | { readonly type: 'NotABot' }
  | {
      readonly type: 'NotReady'
      readonly problem: 'no-fugitive' | 'player-without-role' | 'no-detective'
    }
  | { readonly type: 'RoleUnavailable'; readonly role: PlayerRole }
  | {
      readonly type: 'InvalidSettings'
      readonly problem: 'map' | 'detectives' | 'police' | 'timer'
    }

export interface NewRoom {
  readonly code: string
  readonly host: { readonly id: string; readonly nickname: string }
  readonly settings: RoomSettings
}

/** Sorteia um código de convite, sem caracteres que se confundem (I, O, 0 e 1). */
export function generateRoomCode(random: RandomSource): string {
  const { alphabet, length } = ROOM_LIMITS.code
  return Array.from({ length }, () => alphabet[Math.floor(random() * alphabet.length)]).join('')
}

const ROOM_CODE_PATTERN = new RegExp(
  `^[${ROOM_LIMITS.code.alphabet}]{${String(ROOM_LIMITS.code.length)}}$`,
)

export function isRoomCode(value: string): boolean {
  return ROOM_CODE_PATTERN.test(value)
}

export function createRoom({ code, host, settings }: NewRoom): Result<Room, RoomError> {
  const nickname = validNickname(host.nickname)
  if (!nickname.ok) return nickname
  const valid = validSettings(settings)
  if (!valid.ok) return valid
  return ok({
    code,
    hostId: host.id,
    settings,
    players: [{ id: host.id, nickname: nickname.value, role: null, connected: false, bot: null }],
    status: 'lobby',
    gameId: null,
    assignment: null,
  })
}

export interface JoiningPlayer {
  readonly id: string
  readonly nickname: string
}

/** Cabem o fugitivo e um jogador por peça de detetive. Depois do início, só reconexão. */
export function joinRoom(room: Room, player: JoiningPlayer): Result<Room, RoomError> {
  if (room.status !== 'lobby') return err({ type: 'RoomNotInLobby' })
  const nickname = validNickname(player.nickname)
  if (!nickname.ok) return nickname
  const taken = nickname.value.toLocaleLowerCase('pt-BR')
  if (room.players.some((other) => other.nickname.toLocaleLowerCase('pt-BR') === taken)) {
    return err({ type: 'NicknameTaken' })
  }
  if (room.players.length >= maxPlayers(room.settings)) return err({ type: 'RoomFull' })
  return ok({
    ...room,
    players: [
      ...room.players,
      { id: player.id, nickname: nickname.value, role: null, connected: false, bot: null },
    ],
  })
}

/** Um fugitivo só, e no máximo um jogador-detetive por peça de detetive. `null` tira o papel. */
export function chooseRole(
  room: Room,
  playerId: string,
  role: PlayerRole | null,
): Result<Room, RoomError> {
  if (room.status !== 'lobby') return err({ type: 'RoomNotInLobby' })
  if (!room.players.some((player) => player.id === playerId)) {
    return err({ type: 'PlayerNotInRoom' })
  }
  const others = room.players.filter((player) => player.id !== playerId)
  if (role !== null && !roleAvailable(room.settings, others, role)) {
    return err({ type: 'RoleUnavailable', role })
  }
  return ok(updatePlayer(room, playerId, { role }))
}

export interface NewBot {
  readonly id: string
  readonly role: PlayerRole
  readonly difficulty: BotDifficulty
}

/**
 * O anfitrião põe um bot do servidor na sala, já com papel (ADR-0008). Ele ocupa a vaga como um
 * jogador e se chama "Bot N", com o menor N que ninguém usa.
 */
export function addBot(room: Room, playerId: string, bot: NewBot): Result<Room, RoomError> {
  if (room.status !== 'lobby') return err({ type: 'RoomNotInLobby' })
  if (room.hostId !== playerId) return err({ type: 'NotHost' })
  if (room.players.length >= maxPlayers(room.settings)) return err({ type: 'RoomFull' })
  if (!roleAvailable(room.settings, room.players, bot.role)) {
    return err({ type: 'RoleUnavailable', role: bot.role })
  }
  const taken = new Set(room.players.map((player) => player.nickname.toLocaleLowerCase('pt-BR')))
  let number = 1
  while (taken.has(`bot ${String(number)}`)) number += 1
  return ok({
    ...room,
    players: [
      ...room.players,
      {
        id: bot.id,
        nickname: `Bot ${String(number)}`,
        role: bot.role,
        connected: false,
        bot: bot.difficulty,
      },
    ],
  })
}

/** O anfitrião tira um bot da sala, no lobby. Quem joga de verdade sai sozinho. */
export function removeBot(room: Room, playerId: string, botId: string): Result<Room, RoomError> {
  if (room.status !== 'lobby') return err({ type: 'RoomNotInLobby' })
  if (room.hostId !== playerId) return err({ type: 'NotHost' })
  const bot = room.players.find((player) => player.id === botId)
  if (!bot) return err({ type: 'PlayerNotInRoom' })
  if (bot.bot === null) return err({ type: 'NotABot' })
  return ok({ ...room, players: room.players.filter((player) => player.id !== botId) })
}

/** O anfitrião configura a sala no lobby, desde que os jogadores presentes continuem cabendo. */
export function updateSettings(
  room: Room,
  playerId: string,
  settings: RoomSettings,
): Result<Room, RoomError> {
  if (room.status !== 'lobby') return err({ type: 'RoomNotInLobby' })
  if (room.hostId !== playerId) return err({ type: 'NotHost' })
  const valid = validSettings(settings)
  if (!valid.ok) return valid
  const detectivePlayers = room.players.filter((player) => player.role === 'detective').length
  if (room.players.length > maxPlayers(settings) || detectivePlayers > settings.detectives) {
    return err({ type: 'InvalidSettings', problem: 'detectives' })
  }
  return ok({ ...room, settings })
}

/** Presença do jogador. Vale em qualquer fase da sala, para a reconexão durante a partida. */
export function setConnected(
  room: Room,
  playerId: string,
  connected: boolean,
): Result<Room, RoomError> {
  if (!room.players.some((player) => player.id === playerId)) {
    return err({ type: 'PlayerNotInRoom' })
  }
  return ok(updatePlayer(room, playerId, { connected }))
}

/**
 * O anfitrião inicia a partida `gameId`. As peças perseguidoras são repartidas em rodízio entre
 * os jogadores-detetive, na ordem de entrada: primeiro os detetives, depois os policiais.
 */
export function startRoom(room: Room, playerId: string, gameId: string): Result<Room, RoomError> {
  if (room.status !== 'lobby') return err({ type: 'RoomNotInLobby' })
  if (room.hostId !== playerId) return err({ type: 'NotHost' })
  const notReady = (problem: 'no-fugitive' | 'player-without-role' | 'no-detective') =>
    err<RoomError>({ type: 'NotReady', problem })
  const fugitive = room.players.find((player) => player.role === 'fugitive')
  if (!fugitive) return notReady('no-fugitive')
  if (room.players.some((player) => player.role === null)) return notReady('player-without-role')
  const detectives = room.players.filter((player) => player.role === 'detective')
  if (detectives.length === 0) return notReady('no-detective')

  const kinds: DetectiveKind[] = [
    ...Array.from({ length: room.settings.detectives }, () => 'detective' as const),
    ...Array.from({ length: room.settings.police }, () => 'police' as const),
  ]
  const counters: Record<DetectiveKind, number> = { detective: 0, police: 0 }
  const pieces = kinds.map((kind, index): PieceAssignment => {
    counters[kind] += 1
    const controller = detectives[index % detectives.length] as RoomPlayer
    return { pieceId: `${kind}-${String(counters[kind])}`, kind, controller: controller.id }
  })
  return ok({ ...room, status: 'playing', gameId, assignment: { fugitive: fugitive.id, pieces } })
}

/**
 * As regras da partida da sala: as da cidade (as regras base, se ela não tiver regras próprias),
 * com o modo policial se houver policiais.
 */
export function roomRules(settings: RoomSettings, cityRules: GameRules = BASE_RULES): GameRules {
  return { ...cityRules, maxPolice: settings.police }
}

/** Se o jogador controla a peça (o fugitivo ou um perseguidor) na partida da sala. */
export function controls(room: Room, playerId: string, actor: Actor): boolean {
  const { assignment } = room
  if (!assignment) return false
  if (actor.role === 'fugitive') return assignment.fugitive === playerId
  return assignment.pieces.some(
    (piece) => piece.pieceId === actor.id && piece.controller === playerId,
  )
}

/** A dificuldade do bot que controla a peça na partida da sala; `null` se for uma pessoa. */
export function botControlling(room: Room, actor: Actor): BotDifficulty | null {
  const { assignment } = room
  if (!assignment) return null
  const controller =
    actor.role === 'fugitive'
      ? assignment.fugitive
      : assignment.pieces.find((piece) => piece.pieceId === actor.id)?.controller
  return room.players.find((player) => player.id === controller)?.bot ?? null
}

/** A partida da sala acabou. As peças continuam registradas, para o fim de jogo e o replay. */
export function finishRoom(room: Room): Room {
  return { ...room, status: 'finished' }
}

function updatePlayer(room: Room, playerId: string, changes: Partial<RoomPlayer>): Room {
  return {
    ...room,
    players: room.players.map((player) =>
      player.id === playerId ? { ...player, ...changes } : player,
    ),
  }
}

/** Um fugitivo só, e no máximo um jogador-detetive por peça de detetive. */
function roleAvailable(
  settings: RoomSettings,
  others: readonly RoomPlayer[],
  role: PlayerRole,
): boolean {
  const taken = others.filter((player) => player.role === role).length
  return role === 'fugitive' ? taken === 0 : taken < settings.detectives
}

function maxPlayers(settings: RoomSettings): number {
  return 1 + settings.detectives
}

function validNickname(raw: string): Result<string, RoomError> {
  const nickname = raw.trim()
  const { min, max } = ROOM_LIMITS.nickname
  if (nickname.length < min || nickname.length > max) return err({ type: 'InvalidNickname' })
  return ok(nickname)
}

function validSettings(settings: RoomSettings): Result<RoomSettings, RoomError> {
  const invalid = (problem: 'map' | 'detectives' | 'police' | 'timer') =>
    err<RoomError>({ type: 'InvalidSettings', problem })
  const { min, max } = BASE_RULES.detectives
  if (settings.mapId === '') return invalid('map')
  if (!isCountBetween(settings.detectives, min, max)) return invalid('detectives')
  if (!isCountBetween(settings.police, 0, ROOM_LIMITS.maxPolice)) return invalid('police')
  if (!TURN_SECONDS.some((seconds) => seconds === settings.turnSeconds)) return invalid('timer')
  return ok(settings)
}

function isCountBetween(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max
}
