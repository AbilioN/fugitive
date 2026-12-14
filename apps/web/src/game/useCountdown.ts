import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue'

/** Quantas vezes por segundo a contagem se atualiza. */
const TICK_MS = 250

/**
 * A contagem regressiva da vez (ADR-0009). O servidor manda quanto falta, relativo ao envio:
 * cada visão nova recomeça a contagem a partir de quando chegou, com o relógio desta aba.
 */
export function useCountdown(timer: Ref<{ leftMs: number } | null | undefined>) {
  const receivedAt = ref(Date.now())
  const now = ref(Date.now())
  let interval: ReturnType<typeof setInterval> | undefined

  function stop(): void {
    if (interval !== undefined) clearInterval(interval)
    interval = undefined
  }

  watch(
    timer,
    (current) => {
      stop()
      receivedAt.value = Date.now()
      now.value = receivedAt.value
      if (!current) return
      interval = setInterval(() => {
        now.value = Date.now()
        if (remaining.value === 0) stop()
      }, TICK_MS)
    },
    { immediate: true },
  )
  onBeforeUnmount(stop)

  /** Quanto falta (ms), ou `null` sem limite de tempo. */
  const remaining = computed(() => {
    const current = timer.value
    return current ? Math.max(0, current.leftMs - (now.value - receivedAt.value)) : null
  })
  return { remaining }
}
