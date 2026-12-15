import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import './assets/main.css'
import './assets/transitions.css'

import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import i18n from './i18n'
import './composables/useTheme' // applies the saved/system theme before first paint

const app = createApp(App)

app.use(i18n)
app.use(router)

app.mount('#app')
