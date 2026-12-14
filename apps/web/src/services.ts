import { inject, type InjectionKey } from 'vue'
import { createHttpApi, type HttpApi } from './api/http'
import { connectSocket, type Connect } from './api/realtime'
import { createSeats, type Seats } from './session/seats'

/** As dependências de I/O do cliente. A store as recebe por `app.provide`; os testes usam fakes. */
export interface ClientServices {
  readonly api: HttpApi
  readonly connect: Connect
  readonly seats: Seats
}

export const SERVICES: InjectionKey<ClientServices> = Symbol('foragido:services')

/** As dependências de verdade, no navegador. */
export function browserServices(): ClientServices {
  return {
    api: createHttpApi((input, init) => fetch(input, init)),
    connect: connectSocket(),
    seats: createSeats(sessionStorage, localStorage),
  }
}

/** Os serviços instalados no app (dentro de `setup` ou de uma store). */
export function useServices(): ClientServices {
  const services = inject(SERVICES)
  if (!services) throw new Error('Os serviços do cliente não foram instalados (app.provide).')
  return services
}
