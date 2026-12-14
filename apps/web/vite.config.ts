/// <reference types="vitest/config" />
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

/** Onde o servidor do jogo está rodando (em desenvolvimento e no E2E). */
const server = process.env.FORAGIDO_SERVER_URL ?? 'http://127.0.0.1:4000'

/** O cliente fala com o servidor pela mesma origem: o Vite repassa a API e o Socket.IO. */
const proxy = {
  '/health': server,
  '/maps': server,
  '/rooms': server,
  '/socket.io': { target: server, ws: true },
}

export default defineConfig({
  plugins: [vue()],
  server: { proxy },
  preview: { proxy },
  test: {
    name: 'web',
    environment: 'happy-dom',
    // Com a suíte inteira em paralelo, ~1 em 10 execuções perde um evento de interação no
    // happy-dom (também em testes do editor da Fase 2), sem erro registrado. Uma falha de
    // verdade é determinística e continua falhando nas novas tentativas.
    retry: 2,
  },
})
