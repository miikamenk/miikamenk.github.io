<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import { projects, projectTime } from '@/data/projects'

const { t, locale } = useI18n()
const sortOrder = ref<'newest' | 'oldest'>('newest')

const sorted = computed(() =>
  [...projects].sort((a, b) =>
    sortOrder.value === 'newest'
      ? projectTime(b) - projectTime(a)
      : projectTime(a) - projectTime(b),
  ),
)

const formatDate = (date: string) => {
  const d = new Date(date)
  return Number.isNaN(d.getTime())
    ? date
    : d.toLocaleDateString(locale.value, { year: 'numeric', month: 'short' })
}
</script>

<template>
  <section class="projects container">
    <header class="projects-head">
      <div>
        <h1 class="page-title">{{ t('nav.projects') }}</h1>
        <p class="page-subtitle">{{ t('projects.subtitle') }}</p>
      </div>
      <button
        type="button"
        class="sort-btn"
        @click="sortOrder = sortOrder === 'newest' ? 'oldest' : 'newest'"
      >
        <AppIcon name="sort" :size="16" />
        <Transition name="swap" mode="out-in">
          <span :key="sortOrder">{{ t(`projects.${sortOrder}`) }}</span>
        </Transition>
      </button>
    </header>

    <TransitionGroup name="grid" tag="div" class="grid">
      <RouterLink
        v-for="(p, i) in sorted"
        :key="p.file"
        :to="{ name: 'project-detail', params: { slug: p.slug } }"
        class="card"
        :style="{ animationDelay: `${i * 50}ms` }"
      >
        <div class="thumb" :class="{ empty: !p.thumbnail }">
          <img v-if="p.thumbnail" :src="p.thumbnail" :alt="p.title" loading="lazy" />
          <span v-else class="placeholder" aria-hidden="true">{{ p.title.slice(0, 1) }}</span>
        </div>
        <div class="meta">
          <h3>{{ p.title }}</h3>
          <p class="date"><AppIcon name="calendar" :size="13" /> {{ formatDate(p.date) }}</p>
        </div>
      </RouterLink>
    </TransitionGroup>
  </section>
</template>

<style scoped>
.projects {
  padding-top: 2.5rem;
  padding-bottom: 4rem;
}

.projects-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 2rem;
}

.sort-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  height: 40px;
  padding: 0 1rem;
  border-radius: 999px;
  border: 1px solid var(--color-border);
  background: var(--color-background-soft);
  color: var(--color-text);
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
  flex-shrink: 0;
  transition:
    border-color 0.2s,
    color 0.2s;
}

.sort-btn:hover {
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 1.25rem;
}

.card {
  display: flex;
  flex-direction: column;
  border-radius: var(--radius);
  overflow: hidden;
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-sm);
  color: var(--color-heading);
  animation: rise 0.5s var(--ease-smooth) both;
  transition:
    transform 0.3s var(--ease-spring),
    box-shadow 0.3s,
    border-color 0.2s;
}

.card:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-lg);
  border-color: var(--accent-medium);
  color: var(--color-heading);
}

.thumb {
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: var(--color-background-mute);
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.5s var(--ease-smooth);
}

.card:hover .thumb img {
  transform: scale(1.05);
}

.thumb.empty {
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--accent-light), var(--accent-medium));
}

.placeholder {
  font-size: 3rem;
  font-weight: 800;
  color: var(--accent-color);
  opacity: 0.6;
}

.meta {
  padding: 0.9rem 1rem 1rem;
}

.meta h3 {
  font-size: 1.05rem;
  font-weight: 650;
}

.date {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.35rem;
  font-size: 0.82rem;
  color: var(--color-text-muted);
}

.grid-move {
  transition: transform 0.45s var(--ease-smooth);
}

.swap-enter-active,
.swap-leave-active {
  transition:
    opacity 0.15s,
    transform 0.18s;
}
.swap-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.swap-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
}

@media (max-width: 600px) {
  .projects {
    padding-top: 1.5rem;
  }
  .projects-head {
    margin-bottom: 1.25rem;
  }
  .grid {
    grid-template-columns: 1fr;
  }
}
</style>
