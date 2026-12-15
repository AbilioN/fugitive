import type { GameState, RoomViewDto } from '@foragido/contracts'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ANA, BIA, openRoom } from '../testing/room'
import {
  aDetectiveView,
  aFugitiveView,
  aPlayingRoom,
  detectiveState,
  fugitiveState,
} from '../testing/views'

let mounted: VueWrapper | undefined
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: 1000,
    height: 700,
  } as DOMRect)
})
afterEach(() => {
  mounted?.unmount()
  vi.restoreAllMocks()
})

async function play(seat: typeof ANA, game: GameState, room: RoomViewDto = aPlayingRoom()) {
  const setup = await openRoom({ seat, room, game })
  mounted = setup.wrapper
  await flushPromises()
  return setup
}

/** Três jogadores: Ana e Carla dividem os detetives, Bia é o fugitivo. */
const threePlayers = aPlayingRoom({
  players: [
    { id: 'p1', nickname: 'Ana', role: 'detective', connected: true, bot: null },
    { id: 'p2', nickname: 'Bia', role: 'fugitive', connected: true, bot: null },
    { id: 'p3', nickname: 'Carla', role: 'detective', connected: false, bot: null },
  ],
  assignment: {
    fugitive: 'p2',
    pieces: [
      { pieceId: 'detective-1', kind: 'detective', controller: 'p1' },
      { pieceId: 'detective-2', kind: 'detective', controller: 'p3' },
    ],
  },
})

const turnText = (wrapper: VueWrapper) => wrapper.get('[data-testid="turn"]').text()
/** Os ícones desenhados dentro de um trecho da tela, na ordem. */
const icons = (wrapper: Pick<VueWrapper, 'findAll'> | undefined) =>
  (wrapper?.findAll('[data-icon]') ?? []).map((icon) => icon.attributes('data-icon'))

describe('Tela da partida: a vez', () => {
  it('o fugitivo vê "Sua vez" na vez dele; os detetives, "Vez do fugitivo"', async () => {
    const fugitive = await play(BIA, fugitiveState())
    expect(turnText(fugitive.wrapper)).toContain('Sua vez')
    fugitive.wrapper.unmount()

    const detective = await play(ANA, detectiveState())
    expect(turnText(detective.wrapper)).toContain('Vez do fugitivo')
    expect(turnText(detective.wrapper)).not.toContain('Sua vez')
  })

  it('na vez de uma peça do jogador, a faixa diz qual; na de outro, diz de quem é', async () => {
    const mine = { actor: 'detective', pieceId: 'detective-1' } as const
    const theirs = { actor: 'detective', pieceId: 'detective-2' } as const
    const view = aDetectiveView({
      controlledPieces: ['detective-1'],
      pieces: aDetectiveView().pieces.map((piece) =>
        piece.id === 'detective-2' ? { ...piece, controller: 'p3' } : piece,
      ),
    })

    const own = await play(ANA, detectiveState({ ...view, turn: mine }), threePlayers)
    expect(turnText(own.wrapper)).toContain('Sua vez: Detetive 1')
    own.wrapper.unmount()

    const other = await play(ANA, detectiveState({ ...view, turn: theirs }), threePlayers)
    expect(turnText(other.wrapper)).toContain('Vez de Detetive 2 (Carla)')
  })

  it('mostra a rodada e a próxima aparição', async () => {
    const { wrapper } = await play(ANA, detectiveState(aDetectiveView({ round: 2 })))

    const round = wrapper.get('[data-testid="round"]').text()
    expect(round).toContain('Rodada 2 de 24')
    expect(round).toContain('Próxima aparição: rodada 3')
  })
})

describe('Tela da partida: movimento duplo', () => {
  it('o fugitivo liga o movimento duplo, e a faixa acompanha as duas pernas', async () => {
    const { wrapper } = await play(BIA, fugitiveState())
    const button = wrapper.get('[data-testid="double-move"]')
    expect(button.text()).toContain('2')

    await button.trigger('click')

    expect(button.attributes('aria-pressed')).toBe('true')
    expect(turnText(wrapper)).toContain('1º lance')
  })

  it('os detetives não têm o botão', async () => {
    const { wrapper } = await play(ANA, detectiveState())

    expect(wrapper.find('[data-testid="double-move"]').exists()).toBe(false)
  })
})

describe('Tela da partida: painéis', () => {
  const played = aDetectiveView({
    round: 3,
    turn: { actor: 'detective', pieceId: 'detective-1' },
    log: [
      { round: 1, ticket: 'taxi', revealedAt: null },
      { round: 2, ticket: 'black', revealedAt: null },
      { round: 3, ticket: 'bus', revealedAt: 7 },
    ],
    fugitive: { ...aDetectiveView().fugitive, lastRevealed: 7 },
  })

  it('o diário lista as rodadas com o bilhete usado e as aparições', async () => {
    const { wrapper } = await play(ANA, detectiveState(played))

    expect(wrapper.findAll('[data-testid^="log-round-"]')).toHaveLength(24)
    expect(wrapper.get('[data-testid="log-round-1"]').text()).toContain('Táxi')
    expect(wrapper.get('[data-testid="log-round-2"]').text()).toContain('Preto')
    const revealed = wrapper.get('[data-testid="log-round-3"]')
    expect(revealed.text()).toContain('Ônibus')
    expect(revealed.text()).toContain('7')
    expect(wrapper.get('[data-testid="log-round-8"]').classes()).toContain('reveal-round')
  })

  it('no diário dos detetives, o lance escondido do fugitivo mostra só o ícone do bilhete', async () => {
    const { wrapper } = await play(ANA, detectiveState(played))

    expect(icons(wrapper.get('[data-testid="log-round-1"]'))).toEqual(['car'])
    expect(icons(wrapper.get('[data-testid="log-round-2"]'))).toEqual(['secret'])
    const seen = wrapper.get('[data-testid="log-round-3"]')
    expect(icons(seen)).toEqual(['bus', 'arrow'])
    expect(seen.get('.destination').text()).toBe('7')
    expect(icons(wrapper.get('[data-testid="log-round-4"]'))).toEqual([])
  })

  it('o fugitivo vê no diário a estação de cada rodada', async () => {
    const view = aFugitiveView({
      round: 2,
      log: [{ round: 1, ticket: 'taxi', revealedAt: null }],
      fugitive: {
        ...aFugitiveView().fugitive,
        station: 2,
        path: [
          { round: 0, station: 1 },
          { round: 1, station: 2 },
        ],
      },
    })
    const { wrapper } = await play(BIA, fugitiveState(view))

    const first = wrapper.get('[data-testid="log-round-1"]')
    expect(icons(first)).toEqual(['car', 'arrow'])
    expect(first.get('.destination').text()).toBe('2')
  })

  it('o painel de bilhetes mostra os do fugitivo e os de cada peça', async () => {
    const { wrapper } = await play(ANA, detectiveState())

    await wrapper.get('[role="tab"][aria-controls="panel-tickets"]').trigger('click')
    const tickets = wrapper.get('[data-testid="tickets"]').text()
    expect(tickets).toContain('Fugitivo')
    expect(tickets).toContain('Detetive 1')
    expect(tickets).toContain('Detetive 2')
    expect(tickets).toMatch(/Táxi\s*10/)
    expect(tickets).toMatch(/Movimentos duplos\s*2/)
  })

  it('o painel de bilhetes mostra o ícone de cada bilhete', async () => {
    const { wrapper } = await play(ANA, detectiveState())

    await wrapper.get('[role="tab"][aria-controls="panel-tickets"]').trigger('click')
    const holders = wrapper.findAll('[data-testid="tickets"] .holder')
    expect(icons(holders[0])).toEqual(['car', 'bus', 'metro', 'secret', 'double'])
    expect(icons(holders[1])).toEqual(['car', 'bus', 'metro'])
  })

  it('o painel de jogadores mostra quem controla o quê e quem caiu', async () => {
    const { wrapper } = await play(ANA, detectiveState(), threePlayers)

    await wrapper.get('[role="tab"][aria-controls="panel-players"]').trigger('click')
    const players = wrapper.get('[data-testid="game-players"]').text()
    expect(players).toContain('Bia')
    expect(players).toContain('Fugitivo')
    expect(players).toContain('Carla')
    expect(players).toContain('Detetive 2')
    expect(players).toContain('offline')
  })
})

describe('Tela da partida: bots', () => {
  /** Ana controla os detetives; o fugitivo é o Bot 1, difícil. */
  const againstBot = aPlayingRoom({
    players: [
      { id: 'p1', nickname: 'Ana', role: 'detective', connected: true, bot: null },
      { id: 'p2', nickname: 'Bot 1', role: 'fugitive', connected: false, bot: 'hard' },
    ],
  })

  it('o painel de jogadores mostra o bot com o selo, e não como alguém que caiu', async () => {
    const { wrapper } = await play(ANA, detectiveState(), againstBot)

    await wrapper.get('[role="tab"][aria-controls="panel-players"]').trigger('click')
    const bot = wrapper.findAll('[data-testid="game-players"] li')[1]
    expect(bot?.text()).toContain('Bot 1')
    expect(bot?.text()).toContain('bot · difícil')
    expect(bot?.text()).not.toContain('offline')
  })

  it('a faixa diz que o bot está jogando a vez do fugitivo', async () => {
    const { wrapper } = await play(ANA, detectiveState(), againstBot)

    expect(turnText(wrapper)).toBe('Vez do fugitivo (Bot 1)')
  })
})

describe('Tela da partida: fim de jogo', () => {
  const ended = aDetectiveView({
    status: 'ended',
    turn: null,
    result: { winner: 'detectives', reason: 'captured' },
    fugitive: {
      ...aDetectiveView().fugitive,
      path: [
        { round: 0, station: 1 },
        { round: 1, station: 2 },
      ],
    },
  })

  it('mostra quem venceu e por quê', async () => {
    const { wrapper } = await play(ANA, detectiveState(ended), aPlayingRoom({ status: 'finished' }))

    const over = wrapper.get('[data-testid="game-over"]').text()
    expect(over).toContain('Os detetives venceram')
    expect(over).toContain('capturado')
    expect(turnText(wrapper)).toContain('Os detetives venceram')
  })

  it('sem replay na visão, não há o botão', async () => {
    const { wrapper } = await play(ANA, detectiveState(ended), aPlayingRoom({ status: 'finished' }))

    expect(wrapper.find('[data-testid="open-replay"]').exists()).toBe(false)
  })

  it('"Voltar ao início" sai da sala', async () => {
    const { wrapper, router, realtime } = await play(
      ANA,
      detectiveState(ended),
      aPlayingRoom({ status: 'finished' }),
    )

    await wrapper.get('[data-testid="game-over"] button').trigger('click')

    await vi.waitFor(() => {
      expect(router.currentRoute.value.fullPath).toBe('/')
    })
    expect(realtime.last.closed).toBe(true)
  })
})

describe('Tela da partida: replay', () => {
  const finished = aPlayingRoom({ status: 'finished' })
  const ended = aDetectiveView({
    status: 'ended',
    turn: null,
    result: { winner: 'detectives', reason: 'captured' },
    pieces: aDetectiveView().pieces.map((piece) =>
      piece.id === 'detective-1' ? { ...piece, station: 2 } : piece,
    ),
    fugitive: {
      ...aDetectiveView().fugitive,
      path: [
        { round: 0, station: 1 },
        { round: 1, station: 2 },
      ],
    },
    replay: {
      start: {
        fugitive: 1,
        pieces: [
          { id: 'detective-1', station: 9 },
          { id: 'detective-2', station: 12 },
        ],
      },
      moves: [
        { round: 1, piece: 'fugitive', from: 1, to: 2, ticket: 'taxi' },
        { round: 1, piece: 'detective-1', from: 9, to: 2, ticket: 'taxi' },
      ],
    },
  })

  const replayText = (wrapper: VueWrapper) => wrapper.get('[data-testid="replay"]').text()
  const stationOf = (wrapper: VueWrapper, testid: string) =>
    wrapper.get(`[data-testid="${testid}"]`).attributes('data-station')

  async function opened() {
    const setup = await play(ANA, detectiveState(ended), finished)
    await setup.wrapper.get('[data-testid="open-replay"]').trigger('click')
    return setup
  }

  it('"Ver replay" volta o tabuleiro para o início da partida', async () => {
    const { wrapper } = await opened()

    expect(replayText(wrapper)).toContain('Lance 0 de 2')
    expect(replayText(wrapper)).toContain('Posições de início')
    expect(stationOf(wrapper, 'replay-fugitive')).toBe('1')
    expect(stationOf(wrapper, 'piece-detective-1')).toBe('9')
  })

  it('próximo e anterior andam um lance; o controle deslizante pula', async () => {
    const { wrapper } = await opened()
    const replay = () => wrapper.get('[data-testid="replay"]')

    await replay().get('button[aria-label="Próximo lance"]').trigger('click')
    expect(replayText(wrapper)).toContain('Lance 1 de 2')
    expect(replayText(wrapper)).toContain('Fugitivo: Táxi, de 1 para 2')
    expect(stationOf(wrapper, 'replay-fugitive')).toBe('2')

    await replay().get('input[type="range"]').setValue('2')
    expect(stationOf(wrapper, 'piece-detective-1')).toBe('2')

    await replay().get('button[aria-label="Lance anterior"]').trigger('click')
    expect(replayText(wrapper)).toContain('Lance 1 de 2')
    expect(stationOf(wrapper, 'piece-detective-1')).toBe('9')
  })

  it('"Tocar" avança um lance por vez, sozinho, até o fim', async () => {
    vi.useFakeTimers()
    try {
      const { wrapper } = await opened()

      await wrapper.get('[data-testid="replay"] button[aria-label="Tocar"]').trigger('click')
      await vi.advanceTimersByTimeAsync(5_000)

      expect(replayText(wrapper)).toContain('Lance 2 de 2')
      expect(wrapper.find('[data-testid="replay"] button[aria-label="Tocar"]').exists()).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('"Sair do replay" devolve o tabuleiro ao fim da partida', async () => {
    const { wrapper } = await opened()

    await wrapper.get('[data-testid="replay"] button[aria-label="Sair do replay"]').trigger('click')

    expect(wrapper.find('[data-testid="replay"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="replay-fugitive"]').exists()).toBe(false)
    expect(stationOf(wrapper, 'piece-detective-1')).toBe('2')
  })
})

describe('Tela da partida: tempo da vez', () => {
  const clock = (wrapper: VueWrapper) => wrapper.get('[data-testid="countdown"]').text()

  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('a faixa mostra quanto falta da vez, contando para baixo', async () => {
    const view = aDetectiveView({ timer: { seconds: 60, leftMs: 42_000 } })
    const { wrapper } = await play(ANA, detectiveState(view))

    expect(clock(wrapper)).toBe('0:42')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(clock(wrapper)).toBe('0:37')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(clock(wrapper)).toBe('0:00')
  })

  it('cada estado novo da partida recomeça a contagem com o tempo do servidor', async () => {
    const view = aDetectiveView({ timer: { seconds: 60, leftMs: 20_000 } })
    const { wrapper, realtime } = await play(ANA, detectiveState(view))
    await vi.advanceTimersByTimeAsync(10_000)

    realtime.last.handlers.game(
      detectiveState(aDetectiveView({ timer: { seconds: 60, leftMs: 60_000 } }), 2),
    )
    await flushPromises()

    expect(clock(wrapper)).toBe('1:00')
  })

  it('nos últimos 10 segundos da sua vez, a faixa avisa, também ao leitor de tela', async () => {
    const view = aFugitiveView({ timer: { seconds: 30, leftMs: 12_000 } })
    const { wrapper } = await play(BIA, fugitiveState(view))
    const alert = () => wrapper.get('[data-testid="countdown-alert"]').text()

    expect(alert()).toBe('')
    await vi.advanceTimersByTimeAsync(2_000)
    expect(alert()).toBe('Faltam 10 segundos para a sua vez acabar.')
    expect(wrapper.get('[data-testid="countdown"]').classes()).toContain('urgent')
  })

  it('na vez de outra pessoa, a contagem não avisa ao leitor de tela', async () => {
    const view = aDetectiveView({ timer: { seconds: 30, leftMs: 5_000 } })
    const { wrapper } = await play(ANA, detectiveState(view))

    await vi.advanceTimersByTimeAsync(1_000)
    expect(wrapper.get('[data-testid="countdown-alert"]').text()).toBe('')
  })

  it('sem limite de tempo, não há contagem', async () => {
    const { wrapper } = await play(ANA, detectiveState(aDetectiveView({ timer: null })))

    expect(wrapper.find('[data-testid="countdown"]').exists()).toBe(false)
  })
})

describe('Tela da partida: acessibilidade', () => {
  const moveButtons = (wrapper: VueWrapper) =>
    wrapper.findAll('ul[aria-label="Lances possíveis"] button')

  it('na vez do jogador, a lista de lances possíveis oferece cada estação com os bilhetes', async () => {
    const { wrapper } = await play(BIA, fugitiveState())

    expect(moveButtons(wrapper).map((button) => button.attributes('aria-label'))).toEqual([
      'Estação 2: Táxi ou Preto',
      'Estação 3: Ônibus ou Preto',
      'Estação 7: Táxi ou Preto',
    ])
  })

  it('cada lance da lista mostra o ícone do transporte e uma seta para a estação', async () => {
    const { wrapper } = await play(BIA, fugitiveState())
    const [toTwo, toThree] = moveButtons(wrapper)

    expect(icons(toTwo)).toEqual(['car', 'arrow'])
    expect(icons(toThree)).toEqual(['bus', 'arrow'])
    expect(toTwo?.get('.destination').text()).toBe('2')
  })

  it('na janela de bilhetes, cada bilhete mostra o ícone e uma seta para a estação', async () => {
    const { wrapper } = await play(BIA, fugitiveState())
    await moveButtons(wrapper)[0]?.trigger('click')
    await flushPromises()

    const taxi = wrapper.get('[role="dialog"] [data-ticket="taxi"]')
    expect(icons(taxi)).toEqual(['car', 'arrow'])
    expect(taxi.get('.destination').text()).toBe('2')
    expect(icons(wrapper.get('[role="dialog"] [data-ticket="black"]'))).toEqual(['secret', 'arrow'])
  })

  it('fora da vez, não há lista de lances', async () => {
    const { wrapper } = await play(ANA, detectiveState())

    expect(moveButtons(wrapper)).toHaveLength(0)
  })

  it('um lance da lista abre a escolha do bilhete; Escape fecha e devolve o foco ao lance', async () => {
    const { wrapper } = await play(BIA, fugitiveState())
    const first = moveButtons(wrapper)[0]
    ;(first?.element as HTMLElement).focus()

    await first?.trigger('click')
    await flushPromises()
    expect(document.activeElement?.getAttribute('data-ticket')).toBe('taxi')

    await wrapper.get('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(document.activeElement).toBe(moveButtons(wrapper)[0]?.element)
  })

  it('na janela de bilhetes, o Tab circula sem sair dela', async () => {
    const { wrapper } = await play(BIA, fugitiveState())
    await moveButtons(wrapper)[0]?.trigger('click')
    await flushPromises()
    const dialog = wrapper.get('[role="dialog"]')
    const buttons = dialog.findAll('button')
    const last = buttons.at(-1)?.element as HTMLElement
    const first = buttons[0]?.element as HTMLElement

    last.focus()
    await dialog.trigger('keydown', { key: 'Tab' })
    expect(document.activeElement).toBe(first)
    await dialog.trigger('keydown', { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
  })

  it('o aviso ao leitor de tela lê os lances novos', async () => {
    const { wrapper, realtime } = await play(ANA, detectiveState())

    realtime.last.handlers.game({
      version: 3,
      view: aDetectiveView({ turn: { actor: 'detective', pieceId: 'detective-2' } }),
      events: [
        { type: 'FugitiveMoved', round: 1, ticket: 'bus' },
        { type: 'DetectiveMoved', detectiveId: 'detective-1', ticket: 'taxi', from: 9, to: 10 },
      ],
    })
    await flushPromises()

    expect(wrapper.get('[data-testid="announcer"]').text()).toBe(
      'O fugitivo andou de ônibus. Detetive 1 foi de táxi para a estação 10.',
    )
  })

  it('o painel aberto recebe foco, para rolar pelo teclado', async () => {
    const { wrapper } = await play(ANA, detectiveState())

    expect(wrapper.get('[role="tabpanel"]').attributes('tabindex')).toBe('0')
  })
})
