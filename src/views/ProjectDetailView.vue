<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import ImageLightbox from '@/components/ImageLightbox.vue'
import { findProject } from '@/data/projects'

const { t, locale } = useI18n()
const route = useRoute()

const project = computed(() => findProject(route.params.slug as string))
const lightbox = ref<string | null>(null)

const date = computed(() => {
  const d = new Date(project.value?.date ?? '')
  return Number.isNaN(d.getTime())
    ? project.value?.date
    : d.toLocaleDateString(locale.value, { year: 'numeric', month: 'long', day: 'numeric' })
})
</script>

<template>
  <section class="detail container">
    <RouterLink :to="{ name: 'projects' }" class="back">
      <AppIcon name="arrow-left" :size="16" /> {{ t('projects.back') }}
    </RouterLink>

    <article v-if="project" class="article">
      <header>
        <h1>{{ project.title }}</h1>
        <p class="date"><AppIcon name="calendar" :size="14" /> {{ date }}</p>
      </header>

      <button
        v-if="project.thumbnail"
        type="button"
        class="hero"
        :aria-label="t('lightbox.open')"
        @click="lightbox = project.thumbnail"
      >
        <img :src="project.thumbnail" :alt="project.title" />
        <span class="zoom-badge"><AppIcon name="zoom-in" :size="16" /></span>
      </button>

      <div class="prose" v-html="project.html" />
    </article>

    <div v-else class="not-found">
      <h2>{{ t('projects.notFound') }}</h2>
    </div>

    <ImageLightbox :src="lightbox" :alt="project?.title" @close="lightbox = null" />
  </section>
</template>

<style scoped>
.detail {
  max-width: 820px;
  padding-top: 1.75rem;
  padding-bottom: 4rem;
}

.back {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.9rem 0.45rem 0.7rem;
  border-radius: 999px;
  border: 1px solid var(--color-border);
  background: var(--color-background-soft);
  color: var(--color-text);
  font-size: 0.9rem;
  margin-bottom: 1.5rem;
  transition:
    border-color 0.2s,
    color 0.2s,
    transform 0.25s var(--ease-spring);
}

.back:hover {
  border-color: var(--accent-color);
  color: var(--accent-color);
  transform: translateX(-2px);
}

.article h1 {
  font-size: clamp(1.8rem, 4.5vw, 2.6rem);
  font-weight: 800;
}

.date {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.5rem;
  color: var(--color-text-muted);
  font-size: 0.9rem;
}

.hero {
  position: relative;
  display: block;
  width: 100%;
  margin: 1.75rem 0;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  overflow: hidden;
  background: var(--color-background-mute);
  cursor: zoom-in;
  box-shadow: var(--shadow-md);
}

.hero img {
  display: block;
  width: 100%;
  max-height: 70vh;
  object-fit: contain;
  transition: transform 0.5s var(--ease-smooth);
}

.hero:hover img {
  transform: scale(1.02);
}

.zoom-badge {
  position: absolute;
  right: 0.75rem;
  bottom: 0.75rem;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  backdrop-filter: blur(6px);
  opacity: 0;
  transform: scale(0.8);
  transition:
    opacity 0.2s,
    transform 0.25s var(--ease-spring);
}

.hero:hover .zoom-badge,
.hero:focus-visible .zoom-badge {
  opacity: 1;
  transform: none;
}

@media (hover: none) {
  .zoom-badge {
    opacity: 1;
    transform: none;
  }
}

.prose {
  font-size: 1.05rem;
  line-height: 1.75;
}

.prose :deep(h2) {
  font-size: 1.5rem;
  margin: 2rem 0 0.75rem;
}

.prose :deep(h3) {
  font-size: 1.2rem;
  margin: 1.5rem 0 0.5rem;
}

.prose :deep(p) {
  margin: 1rem 0;
}

.prose :deep(ul),
.prose :deep(ol) {
  margin: 1rem 0;
  padding-left: 1.5rem;
}

.prose :deep(li) {
  margin: 0.3rem 0;
}

.prose :deep(li::marker) {
  color: var(--accent-color);
}

.prose :deep(a) {
  color: var(--accent-color);
  text-decoration: underline;
  text-decoration-color: var(--accent-medium);
  text-underline-offset: 3px;
}

.prose :deep(a:hover) {
  text-decoration-color: currentColor;
}

.prose :deep(code) {
  font-family: var(--font-mono);
  font-size: 0.9em;
  padding: 0.1em 0.35em;
  border-radius: 6px;
  background: var(--color-background-mute);
}

.not-found {
  padding: 4rem 0;
  text-align: center;
}
</style>
