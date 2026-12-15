<script setup lang="ts">
import { computed, ref } from 'vue'
import GameBoard from '../board/GameBoard.vue'
import { useRoomStore } from '../stores/room'
import AppIcon from '../ui/AppIcon.vue'
import DeductionBar from './DeductionBar.vue'
import { eventAnnouncement } from '../i18n/pt-BR'
import GameOver from './GameOver.vue'
import MoveList from './MoveList.vue'
import PlayersPanel from './PlayersPanel.vue'
import ReplayControls from './ReplayControls.vue'
import TicketsPanel from './TicketsPanel.vue'
import TravelLog from './TravelLog.vue'
import TurnBanner from './TurnBanner.vue'

const store = useRoomStore()

const TABS = [
  { id: 'log', label: 'Diário', icon: 'log' },
  { id: 'tickets', label: 'Bilhetes', icon: 'ticket' },
  { id: 'players', label: 'Jogadores', icon: 'players' },
] as const
type Tab = (typeof TABS)[number]['id']
const tab = ref<Tab>('log')

/** Os lances novos de cada estado da partida, lidos pelo leitor de tela. */
const announcement = computed(() => {
  const labels = new Map((store.city?.map.stations ?? []).map((s) => [s.id, s.label]))
  const station = (id: number) => {
    const label = labels.get(id)
    return label ? `${String(id)}, ${label}` : String(id)
  }
  return (store.game?.events ?? []).map((event) => eventAnnouncement(event, station)).join(' ')
})
</script>

<template>
  <section data-testid="game-screen" class="game-screen">
    <GameBoard v-if="store.city" class="board-area" />
    <p v-else class="loading muted">Carregando o mapa…</p>

    <aside class="side">
      <TurnBanner />
      <MoveList />
      <DeductionBar />
      <GameOver />
      <ReplayControls />

      <div class="panels card">
        <div class="tabs" role="tablist" aria-label="Painéis da partida">
          <button
            v-for="item in TABS"
            :id="`tab-${item.id}`"
            :key="item.id"
            class="tab"
            type="button"
            role="tab"
            :aria-selected="tab === item.id"
            :aria-controls="`panel-${item.id}`"
            @click="tab = item.id"
          >
            <AppIcon :name="item.icon" />
            {{ item.label }}
          </button>
        </div>
        <div
          :id="`panel-${tab}`"
          class="panel"
          role="tabpanel"
          tabindex="0"
          :aria-labelledby="`tab-${tab}`"
        >
          <TravelLog v-if="tab === 'log'" />
          <TicketsPanel v-else-if="tab === 'tickets'" />
          <PlayersPanel v-else />
        </div>
      </div>
    </aside>
    <p data-testid="announcer" class="visually-hidden" aria-live="polite">{{ announcement }}</p>
  </section>
</template>

<style scoped>
.game-screen {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 22rem;
  height: 100dvh;
}

.board-area,
.loading {
  min-height: 0;
}

.loading {
  display: grid;
  place-items: center;
}

.side {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-height: 0;
  padding: 0.75rem;
  overflow: hidden;
  border-left: 1px solid var(--line);
  background:
    radial-gradient(28rem 16rem at 100% 0%, rgb(194 65 122 / 9%), transparent 70%),
    radial-gradient(24rem 18rem at 0% 100%, rgb(52 70 168 / 9%), transparent 70%), var(--paper);
}

.panels {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 0;
  overflow: hidden;
}

.tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.25rem;
  margin: 0.5rem 0.5rem 0;
  padding: 0.25rem;
  border-radius: 14px;
  background: var(--paper-strong);
}

.tab {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.45rem 0.3rem;
  border: 0;
  border-radius: 10px;
  background: none;
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--ink-soft);
  cursor: pointer;
  transition:
    background 0.15s,
    color 0.15s;
}

.tab:hover {
  color: var(--ink);
}

.tab[aria-selected='true'] {
  background: var(--card);
  color: var(--accent);
  box-shadow: 0 1px 3px rgb(30 42 51 / 14%);
}

.panel {
  flex: 1;
  min-height: 0;
  padding: 0.75rem;
  overflow: auto;
}

@media (max-width: 800px) {
  .game-screen {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 58dvh minmax(0, 1fr);
  }

  .side {
    border-left: 0;
    border-top: 1px solid var(--line);
    overflow: auto;
  }

  .panels {
    flex: none;
    min-height: 16rem;
  }
}
</style>
