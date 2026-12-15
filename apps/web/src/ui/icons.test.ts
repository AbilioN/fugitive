import type { MapTransport } from '@foragido/map-tools'
import { describe, expect, it } from 'vitest'
import type { StationOption } from '../game/moves'
import { ICONS, stationVia, ticketColor, ticketIcon, transportIcon } from './icons'

const taxi: MapTransport = {
  id: 'taxi',
  label: 'Táxi',
  ticket: 'taxi',
  color: '#4C9BE8',
  specialOnly: false,
  icon: 'car',
}
const bus: MapTransport = {
  id: 'bus',
  label: 'Ônibus',
  ticket: 'bus',
  color: '#E8833A',
  specialOnly: false,
}
const vlt: MapTransport = {
  id: 'vlt',
  label: 'VLT',
  ticket: 'bus',
  color: '#D6457A',
  specialOnly: false,
  icon: 'tram',
}
const barca: MapTransport = {
  id: 'barca',
  label: 'Barca',
  ticket: 'black',
  color: '#0E7C7B',
  specialOnly: true,
  icon: 'ferry',
}
const CITY = [taxi, bus, vlt, barca]

describe('Ícones dos transportes', () => {
  it('cada bilhete tem o seu ícone, e o preto mostra que o transporte ficou escondido', () => {
    expect(ticketIcon('taxi')).toBe('car')
    expect(ticketIcon('bus')).toBe('bus')
    expect(ticketIcon('metro')).toBe('metro')
    expect(ticketIcon('black')).toBe('secret')
  })

  it('o bilhete usa o ícone do primeiro transporte comum da cidade que o consome', () => {
    const moto = { ...taxi, icon: 'moto' }
    const tramOnly = { ...vlt, id: 'tram' }

    expect(ticketIcon('bus', [tramOnly, bus])).toBe('tram')
    expect(ticketIcon('taxi', [moto])).toBe('car')
    expect(ticketIcon('black', CITY)).toBe('secret')
  })

  it('o transporte usa o ícone do mapa; sem ícone, ou com um que o jogo não tem, o do bilhete', () => {
    expect(transportIcon(vlt)).toBe('tram')
    expect(transportIcon(barca)).toBe('ferry')
    expect(transportIcon(bus)).toBe('bus')
    expect(transportIcon({ ...taxi, icon: 'disco-voador' })).toBe('car')
  })

  it('todo ícone de transporte é desenhado', () => {
    for (const name of ['car', 'bus', 'metro', 'tram', 'ferry', 'secret', 'arrow'] as const) {
      expect(ICONS[name].length).toBeGreaterThan(0)
    }
  })
})

describe('Cores dos bilhetes', () => {
  it('o bilhete tem a cor do primeiro transporte comum que o consome', () => {
    expect(ticketColor('taxi', CITY)).toBe('#4C9BE8')
    expect(ticketColor('bus', CITY)).toBe('#E8833A')
  })

  it('o preto é sempre escuro, e um bilhete sem transporte na cidade usa a cor padrão', () => {
    expect(ticketColor('black', CITY)).toBe('#1e2a33')
    expect(ticketColor('metro', CITY)).toBe('#8E44AD')
  })
})

describe('Por onde se chega a uma estação', () => {
  it('cada transporte aparece uma vez, na ordem dos bilhetes, com o ícone e a cor dele', () => {
    const option: StationOption = {
      station: 12,
      tickets: [
        { ticket: 'bus', transports: [bus, vlt] },
        { ticket: 'black', transports: [bus, vlt, barca] },
      ],
    }

    expect(stationVia(option)).toEqual([
      { id: 'bus', label: 'Ônibus', icon: 'bus', color: '#E8833A' },
      { id: 'vlt', label: 'VLT', icon: 'tram', color: '#D6457A' },
      { id: 'barca', label: 'Barca', icon: 'ferry', color: '#0E7C7B' },
    ])
  })
})
