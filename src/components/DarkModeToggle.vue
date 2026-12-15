<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTheme } from '@/composables/useTheme'

const { isDark, toggleTheme } = useTheme()
const { t } = useI18n()
const maskId = `theme-mask-${useId()}`

function onClick(e: MouseEvent) {
  const el = e.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  toggleTheme({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
}
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :class="{ dark: isDark }"
    :title="isDark ? t('theme.light') : t('theme.dark')"
    :aria-label="t('theme.toggle')"
    :aria-pressed="isDark"
    @click="onClick"
  >
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <mask :id="maskId">
        <rect x="0" y="0" width="24" height="24" fill="white" />
        <circle class="moon-bite" cx="24" cy="4" r="7" fill="black" />
      </mask>
      <circle class="core" cx="12" cy="12" r="5" :mask="`url(#${maskId})`" fill="currentColor" />
      <g class="rays" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M12 1.5v2" />
        <path d="M12 20.5v2" />
        <path d="M4.6 4.6l1.4 1.4" />
        <path d="M18 18l1.4 1.4" />
        <path d="M1.5 12h2" />
        <path d="M20.5 12h2" />
        <path d="M4.6 19.4L6 18" />
        <path d="M18 6l1.4-1.4" />
      </g>
    </svg>
  </button>
</template>

<style scoped>
.theme-toggle {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  min-height: 40px;
  min-width: 40px;
  border-radius: 999px;
  border: 1px solid var(--color-border);
  background: var(--color-background-soft);
  color: var(--color-heading);
  cursor: pointer;
  transition:
    background-color 0.2s,
    border-color 0.2s,
    transform 0.2s var(--ease-spring);
}

.theme-toggle:hover {
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.theme-toggle:active {
  transform: scale(0.9);
}

svg {
  overflow: visible;
}

.core {
  transform-origin: center;
  transition:
    r 0.45s var(--ease-spring),
    transform 0.45s var(--ease-spring);
}

.moon-bite {
  transition:
    cx 0.45s var(--ease-smooth),
    cy 0.45s var(--ease-smooth);
}

.rays {
  transform-origin: center;
  transition:
    transform 0.5s var(--ease-spring),
    opacity 0.3s;
}

/* dark: show a moon (bigger circle with a bite), hide the rays */
.dark .core {
  r: 9px;
  transform: rotate(-30deg);
}

.dark .moon-bite {
  cx: 17px;
  cy: 6px;
}

.dark .rays {
  opacity: 0;
  transform: rotate(-90deg) scale(0.4);
}

@media (prefers-reduced-motion: reduce) {
  .core,
  .moon-bite,
  .rays {
    transition: none;
  }
}
</style>
