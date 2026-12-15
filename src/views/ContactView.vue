<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import { socials, type Social } from '@/data/socials'

const { t } = useI18n()
const copied = ref<string | null>(null)
// the email is only decoded into the DOM after a click (see data/socials.ts)
const revealed = ref(false)
let copyTimer = 0

const hidden = (s: Social) => s.id === 'email' && !revealed.value

function onCardClick(e: Event, s: Social) {
  if (!hidden(s)) return
  e.preventDefault()
  revealed.value = true
}

async function copy(s: Social) {
  try {
    await navigator.clipboard.writeText(s.handle)
    revealed.value = true
    copied.value = s.id
    window.clearTimeout(copyTimer)
    copyTimer = window.setTimeout(() => (copied.value = null), 1800)
  } catch {
    window.location.href = s.url
  }
}
</script>

<template>
  <section class="contact container">
    <header class="contact-head">
      <h1 class="page-title">{{ t('contact.title') }}</h1>
      <p class="page-subtitle">{{ t('contact.subtitle') }}</p>
    </header>

    <ul class="cards">
      <li v-for="(s, i) in socials" :key="s.id" :style="{ animationDelay: `${i * 70}ms` }">
        <a
          class="card"
          :class="[s.id, { masked: hidden(s) }]"
          :href="hidden(s) ? undefined : s.url"
          :target="s.id === 'email' ? undefined : '_blank'"
          :role="hidden(s) ? 'button' : undefined"
          :tabindex="hidden(s) ? 0 : undefined"
          rel="noopener"
          @click="onCardClick($event, s)"
          @keydown.enter="onCardClick($event, s)"
        >
          <span class="icon"><AppIcon :name="s.id" :size="22" /></span>
          <span class="text">
            <span class="label">{{ t(`contact.${s.id}`) }}</span>
            <Transition name="swap" mode="out-in">
              <span v-if="hidden(s)" key="h" class="handle hint">{{ t('contact.reveal') }}</span>
              <span v-else key="v" class="handle">{{ s.handle }}</span>
            </Transition>
          </span>
          <AppIcon name="arrow-right" :size="18" class="go" />
        </a>
        <button
          v-if="s.id === 'email'"
          type="button"
          class="copy"
          :class="{ done: copied === s.id }"
          :aria-label="t('contact.copy')"
          :title="t('contact.copy')"
          @click="copy(s)"
        >
          <Transition name="swap" mode="out-in">
            <AppIcon
              :key="copied === s.id ? 'c' : 'n'"
              :name="copied === s.id ? 'check' : 'copy'"
              :size="17"
            />
          </Transition>
          <span class="copy-label">{{
            copied === s.id ? t('contact.copied') : t('contact.copy')
          }}</span>
        </button>
      </li>
    </ul>

    <p class="location"><AppIcon name="pin" :size="16" /> {{ t('contact.location') }}</p>
  </section>
</template>

<style scoped>
.contact {
  max-width: 640px;
  min-height: calc(100dvh - var(--header-h));
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding-top: 2.5rem;
  padding-bottom: 3rem;
}

.contact-head {
  margin-bottom: 2rem;
}

.cards {
  list-style: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.cards li {
  display: flex;
  gap: 0.5rem;
  animation: rise 0.5s var(--ease-smooth) both;
}

.card {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem 1.1rem;
  border-radius: var(--radius);
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-sm);
  color: var(--color-heading);
  transition:
    transform 0.25s var(--ease-spring),
    border-color 0.2s,
    box-shadow 0.25s;
}

.card:hover {
  transform: translateY(-2px);
  border-color: var(--accent-color);
  box-shadow: var(--shadow-md);
  color: var(--color-heading);
}

.icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 12px;
  background: var(--accent-light);
  color: var(--accent-color);
  flex-shrink: 0;
}

.card.github .icon {
  background: color-mix(in srgb, var(--color-heading) 8%, transparent);
  color: var(--color-heading);
}

.card.linkedin .icon {
  background: rgba(10, 102, 194, 0.12);
  color: #0a66c2;
}

[data-theme='dark'] .card.linkedin .icon {
  color: #5aa7ff;
}

.text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.label {
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
  font-weight: 600;
}

.handle {
  font-family: var(--font-mono);
  font-size: 1rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card.masked {
  cursor: pointer;
}

.handle.hint {
  font-family: inherit;
  color: var(--color-text-muted);
}

.go {
  color: var(--color-text-muted);
  transition:
    transform 0.25s var(--ease-spring),
    color 0.2s;
}

.card:hover .go {
  transform: translateX(4px);
  color: var(--accent-color);
}

.copy {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-width: 56px;
  padding: 0 1rem;
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-background-soft);
  color: var(--color-text);
  font: inherit;
  font-size: 0.85rem;
  cursor: pointer;
  transition:
    border-color 0.2s,
    color 0.2s;
}

.copy:hover {
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.copy.done {
  color: #2f9e44;
  border-color: #2f9e44;
}

.location {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 1.5rem;
  color: var(--color-text-muted);
  font-size: 0.95rem;
}

.swap-enter-active,
.swap-leave-active {
  transition:
    opacity 0.15s,
    transform 0.2s var(--ease-spring);
}
.swap-enter-from,
.swap-leave-to {
  opacity: 0;
  transform: scale(0.6);
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
}

@media (max-width: 520px) {
  .copy-label {
    display: none;
  }
}
</style>
