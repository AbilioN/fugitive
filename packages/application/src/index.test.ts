import { describe, expect, it } from 'vitest'
import * as application from './index'
import * as testing from './testing/index'

describe('API pública do @foragido/application', () => {
  it('expõe a montagem dos casos de uso e o prazo das salas ociosas', () => {
    expect(application.createApplication).toBeTypeOf('function')
    expect(application.ROOM_IDLE_TIMEOUT_MS).toBe(30 * 60 * 1000)
  })

  it('expõe as projeções por papel', () => {
    expect(application.projectGame).toBeTypeOf('function')
    expect(application.projectEvents).toBeTypeOf('function')
    expect(application.projectRoom).toBeTypeOf('function')
  })

  it('expõe, para testes, as suítes de contrato e os fakes dos ports', () => {
    expect(testing.describeRoomRepositoryContract).toBeTypeOf('function')
    expect(testing.describeGameRepositoryContract).toBeTypeOf('function')
    expect(testing.describeSessionStoreContract).toBeTypeOf('function')
    expect(testing.anApplication).toBeTypeOf('function')
    expect(testing.drawValues).toBeTypeOf('function')
  })
})
