import { computed, ref, watch } from 'vue'
import { withViewTransition } from '@/utils/viewTransition'

export type ThemePref = 'light' | 'dark' | 'auto'

// Module-level singleton: every component shares the same theme state.
const pref = ref<ThemePref>((localStorage.getItem('theme') as ThemePref | null) ?? 'auto')
const media = window.matchMedia('(prefers-color-scheme: dark)')
const systemDark = ref(media.matches)
media.addEventListener('change', (e) => (systemDark.value = e.matches))

const isDark = computed(() => pref.value === 'dark' || (pref.value === 'auto' && systemDark.value))

function apply() {
  const root = document.documentElement
  root.dataset.theme = isDark.value ? 'dark' : 'light'
  root.style.colorScheme = isDark.value ? 'dark' : 'light'
}

watch(isDark, apply, { immediate: true })

function setTheme(next: ThemePref, origin?: { x: number; y: number }) {
  return withViewTransition(
    () => {
      pref.value = next
      localStorage.setItem('theme', next)
      apply()
    },
    'theme',
    origin,
  )
}

export function useTheme() {
  return {
    theme: pref,
    isDark,
    setTheme,
    toggleTheme: (origin?: { x: number; y: number }) =>
      setTheme(isDark.value ? 'light' : 'dark', origin),
  }
}
