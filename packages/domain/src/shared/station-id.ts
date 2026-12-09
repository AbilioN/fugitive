declare const stationIdBrand: unique symbol

/** Número de uma estação do mapa. Tipo "marcado" para não se misturar com outros números (rodadas etc.). */
export type StationId = number & { readonly [stationIdBrand]: true }

export const stationId = (value: number): StationId => value as StationId
