<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import type { FsFile } from './fs'
import type { PickerItem } from './types'

const props = defineProps<{
  title: string
  items: PickerItem[]
  initialQuery?: string
  showPreview: boolean
}>()
const emit = defineEmits<{ pick: [file: FsFile]; close: [] }>()

const query = ref(props.initialQuery ?? '')
const selected = ref(0)
const input = ref<HTMLInputElement | null>(null)
const listEl = ref<HTMLElement | null>(null)

interface Match {
  item: PickerItem
  score: number
  hits: Set<number>
}

/** fzf-ish subsequence match: consecutive and word-start hits score higher. */
function fuzzy(text: string, q: string): { score: number; hits: Set<number> } | null {
  if (!q) return { score: 0, hits: new Set() }
  const lower = text.toLowerCase()
  const hits = new Set<number>()
  let score = 0
  let ti = 0
  let prev = -2
  for (const ch of q.toLowerCase()) {
    if (ch === ' ') continue
    const idx = lower.indexOf(ch, ti)
    if (idx === -1) return null
    hits.add(idx)
    score += idx === prev + 1 ? 8 : 1
    if (idx === 0 || '/-_. '.includes(lower[idx - 1]!)) score += 5
    prev = idx
    ti = idx + 1
  }
  return { score: score - text.length * 0.05, hits }
}

const matches = computed<Match[]>(() => {
  const out: Match[] = []
  for (const item of props.items) {
    const m = fuzzy(item.label, query.value.trim())
    if (m) out.push({ item, ...m })
  }
  return query.value.trim() ? out.sort((a, b) => b.score - a.score) : out
})

const current = computed(() => matches.value[selected.value]?.item)

watch(query, () => (selected.value = 0))

function move(delta: number) {
  const n = matches.value.length
  if (!n) return
  selected.value = (selected.value + delta + n) % n
  nextTick(() => listEl.value?.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }))
}

function confirm(item = current.value) {
  if (item) emit('pick', item.file)
}

function onKey(e: KeyboardEvent) {
  const k = e.key
  if (k === 'Escape') emit('close')
  else if (k === 'Enter') confirm()
  else if (k === 'ArrowDown' || (e.ctrlKey && (k === 'n' || k === 'j'))) move(1)
  else if (k === 'ArrowUp' || (e.ctrlKey && (k === 'p' || k === 'k'))) move(-1)
  else if (k === 'Tab') move(e.shiftKey ? -1 : 1)
  else return
  e.preventDefault()
  e.stopPropagation()
}

onMounted(() => input.value?.focus())

const chars = (s: string) => [...s]
</script>

<template>
  <div class="nv-float-backdrop" @mousedown.self="emit('close')">
    <div
      class="nv-picker"
      :class="{ 'with-preview': showPreview }"
      role="dialog"
      :aria-label="title"
    >
      <div class="nv-picker-left">
        <div class="nv-picker-input nv-box">
          <span class="nv-box-title">{{ title }}</span>
          <AppIcon name="search" :size="14" class="prompt" />
          <input
            ref="input"
            v-model="query"
            spellcheck="false"
            autocomplete="off"
            autocapitalize="off"
            @keydown="onKey"
          />
          <span class="count">{{ matches.length }}/{{ items.length }}</span>
        </div>
        <ul ref="listEl" class="nv-picker-list nv-box">
          <li
            v-for="(m, i) in matches"
            :key="m.item.file.path"
            :class="{ sel: i === selected }"
            @mousemove="selected = i"
            @click="confirm(m.item)"
          >
            <AppIcon
              :name="m.item.file.kind === 'image' ? 'image' : 'file'"
              :size="14"
              class="ico"
            />
            <span class="path"
              ><span
                v-for="(c, ci) in chars(m.item.label)"
                :key="ci"
                :class="{ hit: m.hits.has(ci) }"
                >{{ c }}</span
              ></span
            >
          </li>
          <li v-if="!matches.length" class="empty">No results</li>
        </ul>
      </div>
      <div v-if="showPreview" class="nv-picker-preview nv-box">
        <span class="nv-box-title">Preview</span>
        <template v-if="current">
          <img v-if="current.file.kind === 'image'" :src="current.file.imageUrl" alt="" />
          <pre v-else>{{ current.preview }}</pre>
        </template>
      </div>
    </div>
  </div>
</template>
