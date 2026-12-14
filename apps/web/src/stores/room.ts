import type {
  AddBotPayload,
  ChooseRolePayload,
  GameState,
  MovePayload,
  RoomSettingsDto,
  RoomViewDto,
} from '@foragido/contracts'
import { ok, type Result, type TicketType } from '@foragido/domain'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { City, ClientError } from '../api/http'
import { replayFrame } from '../board/replay'
import type {
  ConnectionStatus,
  GameConnection,
  RequestEvent,
  RequestPayload,
} from '../api/realtime'
import { canDoubleMove, moveOptions, myTurn, type PlannedMove } from '../game/moves'
import { useServices } from '../services'
import type { Seat } from '../session/seats'

/** O que a tela da sala precisa fazer ao abrir: esperar a conexão ou pedir o apelido. */
export type EnterOutcome = 'connecting' | 'needs-seat'

/**
 * A sala em que o jogador está: a vaga, a conexão, o estado vindo do servidor (já projetado para
 * o papel dele) e o lance em andamento. O servidor é a fonte da verdade; aqui só se pré-visualiza.
 */
export const useRoomStore = defineStore('room', () => {
  const { api, connect, seats } = useServices()

  const code = ref<string | null>(null)
  const seat = ref<Seat | null>(null)
  /** A última vaga do navegador nesta sala, que a aba pode retomar. */
  const resumable = ref<Seat | null>(null)
  const status = ref<ConnectionStatus | 'idle'>('idle')
  const room = shallowRef<RoomViewDto | null>(null)
  const game = shallowRef<GameState | null>(null)
  const city = shallowRef<City | null>(null)
  const error = ref<ClientError | null>(null)
  const busy = ref(false)

  // Lance em andamento.
  const doubleMove = ref(false)
  const midway = ref<PlannedMove | null>(null)
  const station = ref<number | null>(null)
  /** O halo do assistente de dedução aparece no mapa (escolha local de cada aba). */
  const showPossible = ref(true)
  /** O lance mostrado no replay do fim de jogo; `null` fora do replay. */
  const replayStep = ref<number | null>(null)

  let connection: GameConnection | null = null
  /** O mapa da cidade carregada (ou sendo carregada). */
  let cityMapId: string | null = null

  const view = computed(() => game.value?.view ?? null)
  const me = computed(
    () => room.value?.players.find((player) => player.id === seat.value?.playerId) ?? null,
  )
  const isHost = computed(() => room.value !== null && room.value.hostId === seat.value?.playerId)
  const turnPiece = computed(() => (view.value ? myTurn(view.value) : null))
  const options = computed(() =>
    city.value && view.value && turnPiece.value
      ? moveOptions(city.value, view.value, turnPiece.value, midway.value ?? undefined)
      : [],
  )
  const selected = computed(
    () => options.value.find((option) => option.station === station.value) ?? null,
  )
  /** O tabuleiro no lance escolhido do replay, quando ele está aberto. */
  const replay = computed(() => {
    const full = view.value?.replay
    return full && replayStep.value !== null ? replayFrame(full, replayStep.value) : null
  })
  /** Onde o fugitivo pode estar, durante a partida e com o assistente ligado. */
  const possible = computed(() =>
    view.value?.status === 'in-progress' ? view.value.possible : null,
  )

  async function createRoom(
    nickname: string,
    settings: RoomSettingsDto,
  ): Promise<Result<string, ClientError>> {
    const joined = await api.createRoom({ nickname, settings })
    if (!joined.ok) return joined
    seats.remember({ ...joined.value, nickname: nickname.trim() })
    return ok(joined.value.roomCode)
  }

  async function joinRoom(
    roomCode: string,
    nickname: string,
  ): Promise<Result<string, ClientError>> {
    const joined = await api.joinRoom(roomCode, { nickname })
    if (!joined.ok) return joined
    seats.remember({ ...joined.value, nickname: nickname.trim() })
    return ok(joined.value.roomCode)
  }

  /** Abre a sala com a vaga desta aba; sem ela, a tela pede o apelido (ou oferece retomar). */
  function enter(roomCode: string): EnterOutcome {
    const upper = roomCode.toUpperCase()
    if (code.value === upper && connection) return 'connecting'
    leave()
    code.value = upper
    const current = seats.current(upper)
    if (current) {
      open(current)
      return 'connecting'
    }
    resumable.value = seats.last(upper)
    return 'needs-seat'
  }

  /** Retoma nesta aba a última vaga do navegador na sala. */
  function resume(): void {
    const last = resumable.value
    if (!last) return
    seats.remember(last)
    open(last)
  }

  function open(next: Seat): void {
    connection?.close()
    seat.value = next
    resumable.value = null
    code.value = next.roomCode
    connection = connect(next.token, {
      room: (state) => {
        room.value = state
        void loadCity(state.settings.mapId)
      },
      game: (state) => {
        game.value = state
        resetPlan()
      },
      status: (next) => {
        status.value = next
        if (next === 'unauthorized') forgetSeat()
      },
    })
  }

  async function loadCity(mapId: string): Promise<void> {
    if (cityMapId === mapId) return
    cityMapId = mapId
    const loaded = await api.loadCity(mapId)
    if (cityMapId !== mapId) return
    if (loaded.ok) city.value = loaded.value
    else error.value = loaded.error
  }

  /** A sessão não vale mais (sala expirada, por exemplo): esquece a vaga. */
  function forgetSeat(): void {
    if (code.value) seats.forget(code.value)
    connection = null
    seat.value = null
    error.value = { code: 'invalid-session' }
  }

  /** Sai da sala nesta aba (a vaga continua guardada, para voltar depois). */
  function leave(): void {
    connection?.close()
    connection = null
    code.value = null
    seat.value = null
    resumable.value = null
    status.value = 'idle'
    room.value = null
    game.value = null
    city.value = null
    cityMapId = null
    error.value = null
    replayStep.value = null
    resetPlan()
  }

  async function send<E extends RequestEvent>(
    event: E,
    payload: RequestPayload<E>,
  ): Promise<boolean> {
    if (!connection) {
      error.value = { code: 'network' }
      return false
    }
    busy.value = true
    const result = await connection.request(event, payload)
    busy.value = false
    if (!result.ok) error.value = result.error
    return result.ok
  }

  const chooseRole = (role: ChooseRolePayload['role']) => send('room:choose-role', { role })
  const updateSettings = (settings: RoomSettingsDto) => send('room:update-settings', settings)
  const addBot = (role: AddBotPayload['role'], difficulty: AddBotPayload['difficulty']) =>
    send('room:add-bot', { role, difficulty })
  const removeBot = (playerId: string) => send('room:remove-bot', { playerId })
  const start = () => send('room:start', {})

  function resetPlan(): void {
    doubleMove.value = false
    midway.value = null
    station.value = null
  }

  /** Seleciona uma estação acesa (as outras são ignoradas). */
  function selectStation(target: number): void {
    station.value = options.value.some((option) => option.station === target) ? target : null
  }

  function toggleDoubleMove(): void {
    if (!doubleMove.value && !(view.value && canDoubleMove(view.value))) return
    const on = !doubleMove.value
    resetPlan()
    doubleMove.value = on
  }

  /** Escolhe o bilhete para a estação selecionada: envia o lance (ou guarda a 1ª perna do duplo). */
  async function chooseTicket(ticket: TicketType): Promise<void> {
    const option = selected.value
    const piece = turnPiece.value
    if (!option || !piece || !option.tickets.some((candidate) => candidate.ticket === ticket)) {
      return
    }
    const move = { to: option.station, ticket }
    if (piece.kind === 'fugitive' && doubleMove.value && !midway.value) {
      midway.value = move
      station.value = null
      return
    }
    const payload: MovePayload =
      piece.kind === 'detective'
        ? { type: 'MoveDetective', detectiveId: piece.pieceId, move }
        : midway.value
          ? { type: 'DoubleMoveFugitive', first: midway.value, second: move }
          : { type: 'MoveFugitive', move }
    resetPlan()
    await send('game:move', payload)
  }

  function openReplay(): void {
    if (view.value?.replay) replayStep.value = 0
  }

  function seekReplay(step: number): void {
    const full = view.value?.replay
    if (full && replayStep.value !== null) replayStep.value = replayFrame(full, step).step
  }

  function closeReplay(): void {
    replayStep.value = null
  }

  function togglePossible(): void {
    showPossible.value = !showPossible.value
  }

  function dismissError(): void {
    error.value = null
  }

  return {
    code,
    seat,
    resumable,
    status,
    room,
    game,
    city,
    error,
    busy,
    doubleMove,
    midway,
    station,
    showPossible,
    view,
    replay,
    me,
    isHost,
    turnPiece,
    options,
    selected,
    possible,
    createRoom,
    joinRoom,
    enter,
    resume,
    leave,
    chooseRole,
    updateSettings,
    addBot,
    removeBot,
    start,
    selectStation,
    toggleDoubleMove,
    cancel: resetPlan,
    chooseTicket,
    togglePossible,
    openReplay,
    seekReplay,
    closeReplay,
    dismissError,
  }
})
