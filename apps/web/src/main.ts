import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { createAppRouter } from './router'
import { browserServices, SERVICES } from './services'
import './styles.css'

createApp(App)
  .provide(SERVICES, browserServices())
  .use(createPinia())
  .use(createAppRouter())
  .mount('#app')
