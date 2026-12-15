<script setup lang="ts">
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import DarkModeToggle from '@/components/DarkModeToggle.vue'
import LanguageSwitcher from '@/components/LanguageSwitcher.vue'

const { t, locale } = useI18n()
const route = useRoute()
const menuOpen = ref(false)

const navLinks = computed(() => [
  { name: 'home', label: t('nav.home'), path: '' },
  { name: 'projects', label: t('nav.projects'), path: '/projects' },
  { name: 'contact', label: t('nav.contact'), path: '/contact' },
])

const isActive = (name: string) =>
  route.name === name || (name === 'projects' && route.name === 'project-detail')

// Pages are keyed without the locale so switching language doesn't remount them
const pageKey = computed(() => route.path.replace(/^\/(en|fi|zh)/, '') || '/')

watch(
  () => route.fullPath,
  () => (menuOpen.value = false),
)
</script>

<template>
  <header class="site-header" :class="{ 'menu-open': menuOpen }">
    <div class="header-inner">
      <RouterLink :to="`/${locale}`" class="brand" aria-label="miikamenk home">
        <img alt="" class="logo" src="@/assets/logo.png" width="36" height="36" />
        <span class="brand-name">miikamenk</span>
      </RouterLink>

      <nav class="desktop-nav" aria-label="Main">
        <RouterLink
          v-for="link in navLinks"
          :key="link.name"
          :to="`/${locale}${link.path}`"
          class="nav-link"
          :class="{ active: isActive(link.name) }"
        >
          <Transition name="label" mode="out-in">
            <span :key="link.label">{{ link.label }}</span>
          </Transition>
        </RouterLink>
      </nav>

      <div class="controls">
        <DarkModeToggle />
        <LanguageSwitcher />
        <button
          type="button"
          class="burger"
          :aria-expanded="menuOpen"
          aria-controls="mobile-menu"
          aria-label="Menu"
          @click="menuOpen = !menuOpen"
        >
          <span /><span /><span />
        </button>
      </div>
    </div>

    <Transition name="menu">
      <nav v-if="menuOpen" id="mobile-menu" class="mobile-nav" aria-label="Main">
        <RouterLink
          v-for="(link, i) in navLinks"
          :key="link.name"
          :to="`/${locale}${link.path}`"
          class="mobile-link"
          :class="{ active: isActive(link.name) }"
          :style="{ transitionDelay: `${i * 40}ms` }"
        >
          {{ link.label }}
        </RouterLink>
      </nav>
    </Transition>
  </header>
  <div v-if="menuOpen" class="menu-scrim" @click="menuOpen = false" />

  <main class="content">
    <RouterView v-slot="{ Component }">
      <Transition name="page" mode="out-in" appear>
        <component :is="Component" :key="pageKey" />
      </Transition>
    </RouterView>
  </main>
</template>

<style scoped>
.site-header {
  position: fixed;
  inset: 0 0 auto;
  z-index: 1000;
  background: color-mix(in srgb, var(--color-background) 78%, transparent);
  backdrop-filter: blur(14px) saturate(1.4);
  -webkit-backdrop-filter: blur(14px) saturate(1.4);
  border-bottom: 1px solid var(--color-border);
}

.header-inner {
  max-width: 1280px;
  height: var(--header-h);
  margin: 0 auto;
  padding: 0 1.25rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.25rem 0.5rem 0.25rem 0.25rem;
  border-radius: 999px;
  color: var(--color-heading);
  font-weight: 800;
}

.brand:hover {
  background: transparent;
  color: var(--color-heading);
}

.logo {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  transition: transform 0.4s var(--ease-spring);
}

.brand:hover .logo {
  transform: rotate(-8deg) scale(1.06);
}

.brand-name {
  font-size: 1.25rem;
  letter-spacing: -0.02em;
}

.desktop-nav {
  display: flex;
  gap: 0.25rem;
  padding: 0.25rem;
  border-radius: 999px;
  background: var(--color-background-mute);
  border: 1px solid var(--color-border);
}

.nav-link {
  position: relative;
  padding: 0.45rem 1rem;
  border-radius: 999px;
  color: var(--color-text);
  font-weight: 500;
  font-size: 0.95rem;
  transition:
    color 0.2s,
    background-color 0.25s var(--ease-smooth),
    box-shadow 0.25s;
}

.nav-link:hover {
  color: var(--color-heading);
  background: transparent;
}

.nav-link.active {
  color: var(--color-heading);
  background: var(--color-background-soft);
  box-shadow: var(--shadow-sm);
  font-weight: 600;
}

.nav-link span {
  display: inline-block;
}

.controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.burger {
  display: none;
  position: relative;
  width: 40px;
  height: 40px;
  min-height: 40px;
  min-width: 40px;
  border-radius: 999px;
  border: 1px solid var(--color-border);
  background: var(--color-background-soft);
  cursor: pointer;
}

.burger span {
  position: absolute;
  left: 11px;
  right: 11px;
  height: 2px;
  border-radius: 2px;
  background: var(--color-heading);
  transition:
    transform 0.3s var(--ease-spring),
    opacity 0.2s;
}

.burger span:nth-child(1) {
  top: 13px;
}
.burger span:nth-child(2) {
  top: 19px;
}
.burger span:nth-child(3) {
  top: 25px;
}

.menu-open .burger span:nth-child(1) {
  transform: translateY(6px) rotate(45deg);
}
.menu-open .burger span:nth-child(2) {
  opacity: 0;
  transform: scaleX(0.2);
}
.menu-open .burger span:nth-child(3) {
  transform: translateY(-6px) rotate(-45deg);
}

.mobile-nav {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.5rem 1rem 1rem;
  border-top: 1px solid var(--color-border);
}

.mobile-link {
  display: flex;
  align-items: center;
  min-height: 48px;
  padding: 0 1rem;
  border-radius: 12px;
  color: var(--color-heading);
  font-size: 1.05rem;
  font-weight: 500;
  transition:
    opacity 0.25s,
    transform 0.3s var(--ease-spring),
    background-color 0.2s;
}

.mobile-link.active {
  background: var(--accent-light);
  color: var(--accent-color);
  font-weight: 600;
}

.menu-scrim {
  position: fixed;
  inset: 0;
  z-index: 999;
  background: rgba(0, 0, 0, 0.25);
  animation: fade 0.2s both;
}

.menu-enter-active,
.menu-leave-active {
  transition:
    opacity 0.2s,
    max-height 0.3s var(--ease-smooth);
  max-height: 300px;
  overflow: hidden;
}

.menu-enter-from,
.menu-leave-to {
  opacity: 0;
  max-height: 0;
}

.menu-enter-from .mobile-link {
  opacity: 0;
  transform: translateY(-8px);
}

.label-enter-active,
.label-leave-active {
  transition:
    opacity 0.15s,
    transform 0.18s var(--ease-smooth);
}
.label-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.label-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.content {
  padding-top: var(--header-h);
}

@keyframes fade {
  from {
    opacity: 0;
  }
}

@media (max-width: 767px) {
  .desktop-nav {
    display: none;
  }
  .burger {
    display: block;
  }
  .header-inner {
    padding: 0 0.85rem;
  }
  .brand-name {
    font-size: 1.1rem;
  }
}
</style>
