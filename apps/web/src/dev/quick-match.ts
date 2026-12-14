import type { RoomSettingsDto } from '@foragido/contracts'
import { ok, type Result } from '@foragido/domain'
import type { ClientError } from '../api/http'
import type { Connect, GameConnection } from '../api/realtime'
import type { ClientServices } from '../services'

/** Os apelidos da partida rápida: quem fica com os detetives e quem é o fugitivo. */
export const QUICK_MATCH_PLAYERS = { detective: 'Ana', fugitive: 'Bia' } as const

type Outcome = Result<undefined, ClientError>

/**
 * Monta uma partida pronta para testar à mão (só em desenvolvimento): cria a sala com a Ana, põe a
 * Bia de fugitivo, a Ana de detetive e inicia, pelo mesmo protocolo que os jogadores usam.
 *
 * Esta aba fica com a vaga da Ana, e a da Bia fica oferecida ao navegador, para a aba aberta com
 * `?retomar` continuar como ela. Devolve o código da sala, ou o primeiro erro, sem guardar vaga.
 */
export async function quickMatch(
  { api, connect, seats }: ClientServices,
  settings: RoomSettingsDto,
): Promise<Result<string, ClientError>> {
  const host = await api.createRoom({ nickname: QUICK_MATCH_PLAYERS.detective, settings })
  if (!host.ok) return host
  const { roomCode } = host.value
  const guest = await api.joinRoom(roomCode, { nickname: QUICK_MATCH_PLAYERS.fugitive })
  if (!guest.ok) return guest

  const fugitive = await asPlayer(connect, guest.value.token, (connection) =>
    connection.request('room:choose-role', { role: 'fugitive' }),
  )
  if (!fugitive.ok) return fugitive
  const started = await asPlayer(connect, host.value.token, async (connection) => {
    const chosen = await connection.request('room:choose-role', { role: 'detective' })
    return chosen.ok ? connection.request('room:start', {}) : chosen
  })
  if (!started.ok) return started

  seats.remember({ ...host.value, nickname: QUICK_MATCH_PLAYERS.detective })
  seats.offer({ ...guest.value, nickname: QUICK_MATCH_PLAYERS.fugitive })
  return ok(roomCode)
}

/** Conecta como o jogador só para os pedidos de `act`, e fecha a conexão no fim. */
async function asPlayer(
  connect: Connect,
  token: string,
  act: (connection: GameConnection) => Promise<Outcome>,
): Promise<Outcome> {
  const ignore = () => undefined
  const connection = connect(token, { room: ignore, game: ignore, status: ignore })
  try {
    return await act(connection)
  } finally {
    connection.close()
  }
}
