import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import i18n, { DEFAULT_LOCALE, isLocale } from '../i18n'

const router = createRouter({
  history: createWebHashHistory(),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    {
      path: '/:locale(en|fi|zh)',
      children: [
        { path: '', name: 'home', component: HomeView },
        {
          path: 'projects',
          name: 'projects',
          component: () => import('../views/ProjectsView.vue'),
        },
        {
          path: 'projects/:slug',
          name: 'project-detail',
          component: () => import('../views/ProjectDetailView.vue'),
        },
        {
          path: 'contact',
          name: 'contact',
          component: () => import('../views/ContactView.vue'),
        },
        {
          path: 'about',
          name: 'about',
          component: () => import('../views/AboutView.vue'),
        },
      ],
    },
    // anything without a (valid) locale gets the saved or default one prefixed
    {
      path: '/:pathMatch(.*)*',
      redirect: (to) => {
        const saved = localStorage.getItem('locale')
        const locale = isLocale(saved) ? saved : DEFAULT_LOCALE
        const rest = to.path.replace(/^\/[a-z]{2}(?=\/|$)/, '').replace(/^\/$/, '')
        return `/${locale}${rest}`
      },
    },
  ],
})

router.beforeEach((to) => {
  const locale = to.params.locale
  if (isLocale(locale)) {
    localStorage.setItem('locale', locale)
    i18n.global.locale.value = locale
    document.documentElement.lang = locale
  }
})

export default router
