import {
  describeGameRepositoryContract,
  describeRoomRepositoryContract,
  describeSessionStoreContract,
} from '@foragido/application/testing'
import {
  inMemoryGameRepository,
  inMemoryRoomRepository,
  inMemorySessionStore,
} from './in-memory'

describeRoomRepositoryContract('servidor (memória)', inMemoryRoomRepository)
describeGameRepositoryContract('servidor (memória)', inMemoryGameRepository)
describeSessionStoreContract('servidor (memória)', inMemorySessionStore)
