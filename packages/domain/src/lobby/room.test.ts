import { describe, expect, it } from 'vitest'
import { BASE_RULES } from '../rules/game-rules'
import { seededRandom } from '../testing/random'
import {
  addBot,
  botControlling,
  chooseRole,
  controls,
  createRoom,
  finishRoom,
  generateRoomCode,
  isRoomCode,
  joinRoom,
  removeBot,
  ROOM_DEFAULTS,
  ROOM_LIMITS,
  roomRules,
  setConnected,
  startRoom,
  TURN_SECONDS,
  updateSettings,
  type NewRoom,
  type PlayerRole,
  type Room,
} from './room'

const newRoom = (changes: Partial<NewRoom> = {}): NewRoom => ({
  code: 'ABC234',
  host: { id: 'p1', nickname: 'Ana' },
  settings: { mapId: 'tiny-city', detectives: 3, police: 0, deduction: true, turnSeconds: 60 },
  ...changes,
})

function created(changes: Partial<NewRoom> = {}): Room {
  const result = createRoom(newRoom(changes))
  if (!result.ok) throw new Error(JSON.stringify(result.error))
  return result.value
}

/** Junta jogadores à sala, com ids p2, p3… na ordem dos apelidos. */
function withPlayers(room: Room, ...nicknames: string[]): Room {
  return nicknames.reduce((current, nickname) => {
    const joined = joinRoom(current, {
      id: `p${String(current.players.length + 1)}`,
      nickname,
    })
    if (!joined.ok) throw new Error(JSON.stringify(joined.error))
    return joined.value
  }, room)
}

function choose(room: Room, playerId: string, role: PlayerRole | null): Room {
  const result = chooseRole(room, playerId, role)
  if (!result.ok) throw new Error(JSON.stringify(result.error))
  return result.value
}

const roles = (room: Room) => room.players.map((player) => player.role)

describe('Código da sala', () => {
  it('tem 6 caracteres, sem letras e números que se confundem (I, O, 0 e 1)', () => {
    const random = seededRandom(7)
    const codes = Array.from({ length: 200 }, () => generateRoomCode(random))

    for (const code of codes) {
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
      expect(isRoomCode(code)).toBe(true)
    }
    expect(new Set(codes).size).toBeGreaterThan(190)
  })

  it('é reproduzível com a mesma fonte de aleatoriedade', () => {
    expect(generateRoomCode(seededRandom(3))).toBe(generateRoomCode(seededRandom(3)))
  })

  it('reconhece códigos fora do formato', () => {
    expect(isRoomCode('abc234')).toBe(false)
    expect(isRoomCode('ABC23')).toBe(false)
    expect(isRoomCode('ABCIO1')).toBe(false)
  })
})

describe('Criar sala', () => {
  it('a sala nasce no lobby, com o anfitrião sem papel e ainda desconectado', () => {
    expect(created()).toEqual({
      code: 'ABC234',
      hostId: 'p1',
      settings: { mapId: 'tiny-city', detectives: 3, police: 0, deduction: true, turnSeconds: 60 },
      players: [{ id: 'p1', nickname: 'Ana', role: null, connected: false, bot: null }],
      status: 'lobby',
      gameId: null,
      assignment: null,
    })
  })

  it('o apelido perde os espaços das pontas', () => {
    expect(created({ host: { id: 'p1', nickname: '  Ana  ' } }).players[0]?.nickname).toBe('Ana')
  })

  it.each(['', '   ', 'x'.repeat(ROOM_LIMITS.nickname.max + 1)])(
    'recusa o apelido "%s"',
    (nickname) => {
      expect(createRoom(newRoom({ host: { id: 'p1', nickname } }))).toEqual({
        ok: false,
        error: { type: 'InvalidNickname' },
      })
    },
  )

  it('o número de detetives respeita o intervalo das regras (2 a 5)', () => {
    const { min, max } = BASE_RULES.detectives
    for (const detectives of [min - 1, max + 1, 2.5]) {
      expect(
        createRoom(
          newRoom({
            settings: {
              mapId: 'tiny-city',
              detectives,
              police: 0,
              deduction: true,
              turnSeconds: 60,
            },
          }),
        ),
      ).toEqual({ ok: false, error: { type: 'InvalidSettings', problem: 'detectives' } })
    }
    for (const detectives of [min, max]) {
      expect(
        createRoom(
          newRoom({
            settings: {
              mapId: 'tiny-city',
              detectives,
              police: 0,
              deduction: true,
              turnSeconds: 60,
            },
          }),
        ).ok,
      ).toBe(true)
    }
  })

  it(`aceita de 0 a ${String(ROOM_LIMITS.maxPolice)} policiais`, () => {
    for (const police of [-1, ROOM_LIMITS.maxPolice + 1, 0.5]) {
      expect(
        createRoom(
          newRoom({
            settings: {
              mapId: 'tiny-city',
              detectives: 2,
              police,
              deduction: true,
              turnSeconds: 60,
            },
          }),
        ),
      ).toEqual({ ok: false, error: { type: 'InvalidSettings', problem: 'police' } })
    }
    expect(
      createRoom(
        newRoom({
          settings: {
            mapId: 'tiny-city',
            detectives: 2,
            police: ROOM_LIMITS.maxPolice,
            deduction: true,
            turnSeconds: 60,
          },
        }),
      ).ok,
    ).toBe(true)
  })

  it('exige um mapa', () => {
    expect(
      createRoom(
        newRoom({
          settings: { mapId: '', detectives: 2, police: 0, deduction: true, turnSeconds: 60 },
        }),
      ),
    ).toEqual({
      ok: false,
      error: { type: 'InvalidSettings', problem: 'map' },
    })
  })
})

describe('Entrar na sala', () => {
  it('o jogador entra no fim da lista, sem papel e ainda desconectado', () => {
    const result = joinRoom(created(), { id: 'p2', nickname: ' Bia ' })

    expect(result.ok && result.value.players).toEqual([
      { id: 'p1', nickname: 'Ana', role: null, connected: false, bot: null },
      { id: 'p2', nickname: 'Bia', role: null, connected: false, bot: null },
    ])
  })

  it('recusa apelido inválido', () => {
    expect(joinRoom(created(), { id: 'p2', nickname: ' ' })).toEqual({
      ok: false,
      error: { type: 'InvalidNickname' },
    })
  })

  it('dois jogadores não podem ter o mesmo apelido, nem trocando maiúsculas', () => {
    expect(joinRoom(created(), { id: 'p2', nickname: 'ANA ' })).toEqual({
      ok: false,
      error: { type: 'NicknameTaken' },
    })
  })

  it('cabem 1 fugitivo e no máximo um jogador por peça de detetive', () => {
    let room = created({
      settings: { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 },
    })
    for (const [id, nickname] of [
      ['p2', 'Bia'],
      ['p3', 'Caio'],
    ] as const) {
      const joined = joinRoom(room, { id, nickname })
      if (!joined.ok) throw new Error(JSON.stringify(joined.error))
      room = joined.value
    }

    expect(joinRoom(room, { id: 'p4', nickname: 'Davi' })).toEqual({
      ok: false,
      error: { type: 'RoomFull' },
    })
  })

  it('depois do início, ninguém novo entra (só quem já estava pode reconectar)', () => {
    expect(joinRoom({ ...created(), status: 'playing' }, { id: 'p2', nickname: 'Bia' })).toEqual({
      ok: false,
      error: { type: 'RoomNotInLobby' },
    })
  })
})

describe('Escolher papel', () => {
  it('cada jogador escolhe ser o fugitivo ou detetive', () => {
    let room = withPlayers(created(), 'Bia', 'Caio')
    room = choose(room, 'p1', 'detective')
    room = choose(room, 'p2', 'fugitive')
    room = choose(room, 'p3', 'detective')

    expect(roles(room)).toEqual(['detective', 'fugitive', 'detective'])
  })

  it('só existe um fugitivo', () => {
    const room = choose(withPlayers(created(), 'Bia'), 'p1', 'fugitive')

    expect(chooseRole(room, 'p2', 'fugitive')).toEqual({
      ok: false,
      error: { type: 'RoleUnavailable', role: 'fugitive' },
    })
  })

  it('quem era o fugitivo pode virar detetive, e o papel fica livre para outro', () => {
    let room = choose(withPlayers(created(), 'Bia'), 'p1', 'fugitive')
    room = choose(room, 'p1', 'detective')
    room = choose(room, 'p2', 'fugitive')

    expect(roles(room)).toEqual(['detective', 'fugitive'])
  })

  it('escolher de novo o mesmo papel não muda nada', () => {
    const room = choose(created(), 'p1', 'fugitive')

    expect(chooseRole(room, 'p1', 'fugitive')).toEqual({ ok: true, value: room })
  })

  it('não há mais jogadores-detetive do que peças de detetive', () => {
    let room = withPlayers(
      created({
        settings: {
          mapId: 'tiny-city',
          detectives: 2,
          police: 0,
          deduction: true,
          turnSeconds: 60,
        },
      }),
      'Bia',
      'Caio',
    )
    room = choose(room, 'p1', 'detective')
    room = choose(room, 'p2', 'detective')

    expect(chooseRole(room, 'p3', 'detective')).toEqual({
      ok: false,
      error: { type: 'RoleUnavailable', role: 'detective' },
    })
  })

  it('o jogador pode voltar a ficar sem papel', () => {
    expect(roles(choose(choose(created(), 'p1', 'fugitive'), 'p1', null))).toEqual([null])
  })

  it('só vale para quem está na sala', () => {
    expect(chooseRole(created(), 'p9', 'fugitive')).toEqual({
      ok: false,
      error: { type: 'PlayerNotInRoom' },
    })
  })

  it('os papéis não mudam depois do início', () => {
    expect(chooseRole({ ...created(), status: 'playing' }, 'p1', 'fugitive')).toEqual({
      ok: false,
      error: { type: 'RoomNotInLobby' },
    })
  })
})

describe('Configurar a sala', () => {
  const rio = {
    mapId: 'rio-de-janeiro',
    detectives: 4,
    police: 1,
    deduction: true,
    turnSeconds: 60,
  }

  it('o anfitrião troca o mapa e o número de detetives e de policiais', () => {
    const result = updateSettings(created(), 'p1', rio)

    expect(result.ok && result.value.settings).toEqual(rio)
  })

  it('só o anfitrião configura', () => {
    expect(updateSettings(withPlayers(created(), 'Bia'), 'p2', rio)).toEqual({
      ok: false,
      error: { type: 'NotHost' },
    })
  })

  it('as configurações passam pelas mesmas checagens da criação', () => {
    expect(updateSettings(created(), 'p1', { ...rio, police: -1 })).toEqual({
      ok: false,
      error: { type: 'InvalidSettings', problem: 'police' },
    })
  })

  it('não dá para deixar menos peças de detetive do que jogadores na sala', () => {
    const room = withPlayers(created(), 'Bia', 'Caio', 'Davi')

    expect(updateSettings(room, 'p1', { ...rio, detectives: 2 })).toEqual({
      ok: false,
      error: { type: 'InvalidSettings', problem: 'detectives' },
    })
  })

  it('nem menos peças de detetive do que jogadores-detetive', () => {
    let room = withPlayers(created(), 'Bia', 'Caio')
    for (const id of ['p1', 'p2', 'p3']) room = choose(room, id, 'detective')

    expect(updateSettings(room, 'p1', { ...rio, detectives: 2 })).toEqual({
      ok: false,
      error: { type: 'InvalidSettings', problem: 'detectives' },
    })
  })

  it('o tempo por vez é sem limite, 30, 60 ou 120 segundos', () => {
    expect(TURN_SECONDS).toEqual([0, 30, 60, 120])
    for (const turnSeconds of TURN_SECONDS) {
      expect(updateSettings(created(), 'p1', { ...rio, turnSeconds }).ok).toBe(true)
    }
    for (const turnSeconds of [45, -30, 600]) {
      expect(updateSettings(created(), 'p1', { ...rio, turnSeconds })).toEqual({
        ok: false,
        error: { type: 'InvalidSettings', problem: 'timer' },
      })
    }
  })

  it('o anfitrião liga e desliga o assistente de dedução', () => {
    const result = updateSettings(created(), 'p1', { ...rio, deduction: false })

    expect(result.ok && result.value.settings.deduction).toBe(false)
  })

  it('por padrão, a sala tem o assistente de dedução e 60 segundos por vez', () => {
    expect(ROOM_DEFAULTS).toEqual({ deduction: true, turnSeconds: 60 })
  })

  it('a configuração não muda depois do início', () => {
    expect(updateSettings({ ...created(), status: 'playing' }, 'p1', rio)).toEqual({
      ok: false,
      error: { type: 'RoomNotInLobby' },
    })
  })
})

describe('Presença', () => {
  it('marca quem está conectado, para os outros verem quem caiu', () => {
    const room = withPlayers(created(), 'Bia')
    const online = setConnected(room, 'p2', true)

    expect(online.ok && online.value.players.map((player) => player.connected)).toEqual([
      false,
      true,
    ])
  })

  it('vale também durante a partida, para a reconexão', () => {
    const playing: Room = { ...created(), status: 'playing' }
    const result = setConnected(playing, 'p1', true)

    expect(result.ok && result.value.players[0]?.connected).toBe(true)
  })

  it('só vale para quem está na sala', () => {
    expect(setConnected(created(), 'p9', true)).toEqual({
      ok: false,
      error: { type: 'PlayerNotInRoom' },
    })
  })
})

describe('Iniciar a partida', () => {
  /** Ana (anfitriã) e Caio são detetives, Bia é o fugitivo: 3 detetives e 1 policial. */
  function ready(): Room {
    let room = withPlayers(
      created({
        settings: {
          mapId: 'tiny-city',
          detectives: 3,
          police: 1,
          deduction: true,
          turnSeconds: 60,
        },
      }),
      'Bia',
      'Caio',
    )
    room = choose(room, 'p1', 'detective')
    room = choose(room, 'p2', 'fugitive')
    return choose(room, 'p3', 'detective')
  }

  function started(room = ready()): Room {
    const result = startRoom(room, 'p1', 'game-1')
    if (!result.ok) throw new Error(JSON.stringify(result.error))
    return result.value
  }

  it('reparte as peças em rodízio entre os jogadores-detetive, e os policiais seguem o rodízio', () => {
    expect(started().assignment).toEqual({
      fugitive: 'p2',
      pieces: [
        { pieceId: 'detective-1', kind: 'detective', controller: 'p1' },
        { pieceId: 'detective-2', kind: 'detective', controller: 'p3' },
        { pieceId: 'detective-3', kind: 'detective', controller: 'p1' },
        { pieceId: 'police-1', kind: 'police', controller: 'p3' },
      ],
    })
  })

  it('com um só jogador-detetive, ele controla todas as peças (regras §2)', () => {
    let room = withPlayers(
      created({
        settings: {
          mapId: 'tiny-city',
          detectives: 5,
          police: 0,
          deduction: true,
          turnSeconds: 60,
        },
      }),
      'Bia',
    )
    room = choose(room, 'p1', 'fugitive')
    room = choose(room, 'p2', 'detective')

    expect(started(room).assignment?.pieces.map((piece) => piece.controller)).toEqual(
      Array.from({ length: 5 }, () => 'p2'),
    )
  })

  it('a sala passa a jogar a partida indicada', () => {
    expect(started()).toMatchObject({ status: 'playing', gameId: 'game-1' })
  })

  it('só o anfitrião inicia', () => {
    expect(startRoom(ready(), 'p2', 'game-1')).toEqual({ ok: false, error: { type: 'NotHost' } })
  })

  it('não inicia duas vezes', () => {
    expect(startRoom(started(), 'p1', 'game-2')).toEqual({
      ok: false,
      error: { type: 'RoomNotInLobby' },
    })
  })

  it('precisa de um fugitivo', () => {
    expect(startRoom(choose(ready(), 'p2', 'detective'), 'p1', 'game-1')).toEqual({
      ok: false,
      error: { type: 'NotReady', problem: 'no-fugitive' },
    })
  })

  it('precisa de pelo menos um jogador-detetive', () => {
    const room = choose(withPlayers(created(), 'Bia'), 'p1', 'fugitive')

    expect(startRoom(room, 'p1', 'game-1')).toEqual({
      ok: false,
      error: { type: 'NotReady', problem: 'player-without-role' },
    })
    expect(startRoom(choose(created(), 'p1', 'fugitive'), 'p1', 'game-1')).toEqual({
      ok: false,
      error: { type: 'NotReady', problem: 'no-detective' },
    })
  })

  it('todos os jogadores precisam ter papel', () => {
    expect(startRoom(choose(ready(), 'p3', null), 'p1', 'game-1')).toEqual({
      ok: false,
      error: { type: 'NotReady', problem: 'player-without-role' },
    })
  })

  it('a partida usa as regras base, com os policiais da sala no modo policial', () => {
    expect(
      roomRules({ mapId: 'tiny-city', detectives: 3, police: 2, deduction: true, turnSeconds: 60 }),
    ).toEqual({
      ...BASE_RULES,
      maxPolice: 2,
    })
  })

  it('a partida usa as regras da cidade, quando ela tem regras próprias', () => {
    const cityRules = { ...BASE_RULES, maxRounds: 20, revealRounds: [3, 8, 13, 18, 20] }

    expect(
      roomRules(
        { mapId: 'rio-centro-sul', detectives: 2, police: 1, deduction: true, turnSeconds: 60 },
        cityRules,
      ),
    ).toEqual({ ...cityRules, maxPolice: 1 })
  })

  it('cada jogador só controla as próprias peças', () => {
    const room = started()

    expect(controls(room, 'p2', { role: 'fugitive' })).toBe(true)
    expect(controls(room, 'p1', { role: 'fugitive' })).toBe(false)
    expect(controls(room, 'p1', { role: 'detective', id: 'detective-3' })).toBe(true)
    expect(controls(room, 'p1', { role: 'detective', id: 'police-1' })).toBe(false)
    expect(controls(room, 'p3', { role: 'detective', id: 'police-1' })).toBe(true)
    expect(controls(room, 'p2', { role: 'detective', id: 'detective-1' })).toBe(false)
  })

  it('antes do início ninguém controla peça nenhuma', () => {
    expect(controls(ready(), 'p2', { role: 'fugitive' })).toBe(false)
  })

  it('no fim da partida a sala fica encerrada, com as peças de cada um', () => {
    const room = started()

    expect(finishRoom(room)).toEqual({ ...room, status: 'finished' })
  })
})

describe('Bots na sala', () => {
  type NewBot = Parameters<typeof addBot>[2]

  function withBot(room: Room, bot: NewBot, hostId = 'p1'): Room {
    const result = addBot(room, hostId, bot)
    if (!result.ok) throw new Error(JSON.stringify(result.error))
    return result.value
  }

  const hardDetective = (id: string): NewBot => ({ id, role: 'detective', difficulty: 'hard' })

  it('o anfitrião adiciona um bot com papel e dificuldade, e ele se chama "Bot 1"', () => {
    const room = withBot(created(), { id: 'b1', role: 'fugitive', difficulty: 'medium' })

    expect(room.players.at(-1)).toEqual({
      id: 'b1',
      nickname: 'Bot 1',
      role: 'fugitive',
      connected: false,
      bot: 'medium',
    })
  })

  it('o bot se chama "Bot N", com o menor N que nenhum jogador usa', () => {
    let room = withPlayers(created(), 'bot 2')
    room = withBot(room, hardDetective('b1'))
    room = withBot(room, { id: 'b2', role: 'fugitive', difficulty: 'easy' })

    expect(room.players.map((player) => player.nickname)).toEqual([
      'Ana',
      'bot 2',
      'Bot 1',
      'Bot 3',
    ])

    const removed = removeBot(room, 'p1', 'b1')
    expect(removed.ok).toBe(true)
    if (!removed.ok) return
    expect(withBot(removed.value, hardDetective('b3')).players.at(-1)?.nickname).toBe('Bot 1')
  })

  it('o bot ocupa uma vaga de papel e de sala como qualquer jogador', () => {
    const withFugitive = choose(created(), 'p1', 'fugitive')
    expect(addBot(withFugitive, 'p1', { id: 'b1', role: 'fugitive', difficulty: 'hard' })).toEqual({
      ok: false,
      error: { type: 'RoleUnavailable', role: 'fugitive' },
    })

    // 2 peças de detetive: cabem o fugitivo e 2 jogadores-detetive.
    let small = created({
      settings: { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 },
    })
    small = withBot(withBot(small, hardDetective('b1')), hardDetective('b2'))
    expect(addBot(small, 'p1', { id: 'b3', role: 'fugitive', difficulty: 'hard' })).toEqual({
      ok: false,
      error: { type: 'RoomFull' },
    })

    const twoDetectives = withBot(withBot(created(), hardDetective('b1')), hardDetective('b2'))
    expect(addBot(choose(twoDetectives, 'p1', 'detective'), 'p1', hardDetective('b3'))).toEqual({
      ok: false,
      error: { type: 'RoleUnavailable', role: 'detective' },
    })
  })

  it('só o anfitrião adiciona e tira bots, e só no lobby', () => {
    const room = withBot(withPlayers(created(), 'Bia'), hardDetective('b1'))

    expect(addBot(room, 'p2', hardDetective('b2'))).toEqual({
      ok: false,
      error: { type: 'NotHost' },
    })
    expect(removeBot(room, 'p2', 'b1')).toEqual({ ok: false, error: { type: 'NotHost' } })

    const finished = finishRoom(room)
    expect(addBot(finished, 'p1', hardDetective('b2'))).toEqual({
      ok: false,
      error: { type: 'RoomNotInLobby' },
    })
    expect(removeBot(finished, 'p1', 'b1')).toEqual({
      ok: false,
      error: { type: 'RoomNotInLobby' },
    })
  })

  it('o anfitrião tira um bot, mas não um jogador de verdade', () => {
    const room = withBot(withPlayers(created(), 'Bia'), hardDetective('b1'))

    const removed = removeBot(room, 'p1', 'b1')
    expect(removed.ok && removed.value.players.map((player) => player.id)).toEqual(['p1', 'p2'])
    expect(removeBot(room, 'p1', 'p2')).toEqual({ ok: false, error: { type: 'NotABot' } })
    expect(removeBot(room, 'p1', 'b9')).toEqual({ ok: false, error: { type: 'PlayerNotInRoom' } })
  })

  it('os bots detetives entram no rodízio das peças, e a sala sabe que bot joga cada vez', () => {
    let room = withPlayers(created(), 'Bia')
    room = choose(room, 'p1', 'detective')
    room = choose(room, 'p2', 'fugitive')
    room = withBot(room, hardDetective('b1'))
    const result = startRoom(room, 'p1', 'game-1')
    if (!result.ok) throw new Error(JSON.stringify(result.error))

    expect(result.value.assignment?.pieces.map((piece) => piece.controller)).toEqual([
      'p1',
      'b1',
      'p1',
    ])
    expect(botControlling(result.value, { role: 'detective', id: 'detective-2' })).toBe('hard')
    expect(botControlling(result.value, { role: 'detective', id: 'detective-1' })).toBeNull()
    expect(botControlling(result.value, { role: 'fugitive' })).toBeNull()
    expect(botControlling(room, { role: 'fugitive' })).toBeNull()
  })

  it('um bot fugitivo joga a vez do fugitivo', () => {
    let room = choose(created(), 'p1', 'detective')
    room = withBot(room, { id: 'b1', role: 'fugitive', difficulty: 'easy' })
    const result = startRoom(room, 'p1', 'game-1')
    if (!result.ok) throw new Error(JSON.stringify(result.error))

    expect(botControlling(result.value, { role: 'fugitive' })).toBe('easy')
  })
})
