import { createRouter, createWebHistory, type RouterHistory, type RouteRecordRaw } from 'vue-router'
import HomeView from '../home/HomeView.vue'

/** Rotas só de desenvolvimento: no build de produção a condição vira `false` e o editor some. */
const devRoutes: RouteRecordRaw[] = import.meta.env.DEV
  ? [{ path: '/editor', name: 'editor', component: () => import('../editor/EditorView.vue') }]
  : []

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/sala/:code', name: 'room', component: () => import('../room/RoomView.vue') },
  ...devRoutes,
]

export function createAppRouter(history: RouterHistory = createWebHistory()) {
  return createRouter({ history, routes })
}
