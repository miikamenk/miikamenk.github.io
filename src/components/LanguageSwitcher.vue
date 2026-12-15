<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { SUPPORTED_LOCALES, type Locale } from '@/i18n'
import { withViewTransition } from '@/utils/viewTransition'

const { locale, t } = useI18n()
const router = useRouter()
const route = useRoute()

const LANGS: Record<Locale, { name: string; flag: string }> = {
  en: { name: 'English', flag: '🇬🇧' },
  fi: { name: 'Suomi', flag: '🇫🇮' },
  zh: { name: '中文', flag: '🇨🇳' },
}

const open = ref(false)
const rootEl = ref<HTMLElement | null>(null)
const current = computed(() => locale.value as Locale)

function choose(code: Locale) {
  open.value = false
  if (code === current.value) return
  const path = route.fullPath.replace(/^\/(en|fi|zh)(?=\/|$)/, `/${code}`)
  withViewTransition(async () => {
    locale.value = code
    await router.replace(path.startsWith(`/${code}`) ? path : `/${code}${route.fullPath}`)
  }, 'lang')
}

function onDocClick(e: MouseEvent) {
  if (!rootEl.value?.contains(e.target as Node)) open.value = false
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) {
    open.value = false
    ;(rootEl.value?.querySelector('.lang-trigger') as HTMLElement | null)?.focus()
  }
}

onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div ref="rootEl" class="lang">
    <button
      type="button"
      class="lang-trigger"
      :class="{ open }"
      :aria-label="t('language.switch')"
      :title="t('language.switch')"
      aria-haspopup="listbox"
      :aria-expanded="open"
      @click="open = !open"
    >
      <AppIcon name="globe" :size="16" />
      <Transition name="lang-code" mode="out-in">
        <span :key="current" class="code">{{ current.toUpperCase() }}</span>
      </Transition>
      <AppIcon name="chevron-down" :size="14" class="chev" />
    </button>

    <Transition name="lang-pop">
      <ul v-if="open" class="lang-menu" role="listbox" :aria-label="t('language.switch')">
        <li v-for="code in SUPPORTED_LOCALES" :key="code">
          <button
            type="button"
            role="option"
            :aria-selected="code === current"
            :class="{ active: code === current }"
            @click="choose(code)"
          >
            <span class="flag" aria-hidden="true">{{ LANGS[code].flag }}</span>
            <span class="name">{{ LANGS[code].name }}</span>
            <AppIcon v-if="code === current" name="check" :size="15" class="tick" />
          </button>
        </li>
      </ul>
    </Transition>
  </div>
</template>

<style scoped>
.lang {
  position: relative;
}

.lang-trigger {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  height: 40px;
  min-height: 40px;
  padding: 0 0.7rem 0 0.8rem;
  border-radius: 999px;
  border: 1px solid var(--color-border);
  background: var(--color-background-soft);
  color: var(--color-heading);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    border-color 0.2s,
    color 0.2s;
}

.lang-trigger:hover,
.lang-trigger.open {
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.code {
  display: inline-block;
  min-width: 2.2ch;
  letter-spacing: 0.04em;
}

.chev {
  transition: transform 0.25s var(--ease-spring);
  opacity: 0.7;
}

.open .chev {
  transform: rotate(180deg);
}

.lang-menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 10;
  min-width: 11rem;
  list-style: none;
  margin: 0;
  padding: 0.35rem;
  border-radius: 14px;
  border: 1px solid var(--color-border);
  background: var(--color-background-soft);
  box-shadow: var(--shadow-lg);
  transform-origin: top right;
}

.lang-menu button {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  min-height: 40px;
  padding: 0 0.7rem;
  border: none;
  border-radius: 10px;
  background: none;
  color: var(--color-text);
  font: inherit;
  font-size: 0.92rem;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s;
}

.lang-menu button:hover {
  background: var(--accent-light);
}

.lang-menu button.active {
  color: var(--accent-color);
  font-weight: 600;
}

.lang-menu .name {
  flex: 1;
}

.lang-menu .flag {
  font-size: 1.1rem;
}

.lang-pop-enter-active,
.lang-pop-leave-active {
  transition:
    opacity 0.18s,
    transform 0.22s var(--ease-spring);
}

.lang-pop-enter-from,
.lang-pop-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.96);
}

.lang-pop-enter-active li {
  animation: lang-item 0.3s var(--ease-smooth) both;
}
.lang-pop-enter-active li:nth-child(2) {
  animation-delay: 40ms;
}
.lang-pop-enter-active li:nth-child(3) {
  animation-delay: 80ms;
}

@keyframes lang-item {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}

.lang-code-enter-active,
.lang-code-leave-active {
  transition:
    opacity 0.15s,
    transform 0.2s var(--ease-smooth);
}
.lang-code-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.lang-code-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
