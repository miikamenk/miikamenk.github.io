<script setup lang="ts">
import { computed } from 'vue'

import { isGroup, type LeaderGroup } from './types'

const props = defineProps<{ group: LeaderGroup; prefix: string }>()
const emit = defineEmits<{ pick: [key: string]; close: [] }>()

const label = (k: string) => (k === ' ' ? '<Space>' : k)

const entries = computed(() =>
  Object.entries(props.group.keys).sort(([a, na], [b, nb]) => {
    // groups after actions, then alphabetical like which-key
    const ga = isGroup(na) ? 1 : 0
    const gb = isGroup(nb) ? 1 : 0
    return ga - gb || a.toLowerCase().localeCompare(b.toLowerCase()) || a.localeCompare(b)
  }),
)
</script>

<template>
  <div class="nv-whichkey nv-box" role="menu">
    <span class="nv-box-title"> &lt;leader&gt;{{ prefix.split('').map(label).join('') }} </span>
    <div class="nv-wk-grid">
      <button
        v-for="[key, node] in entries"
        :key="key"
        type="button"
        class="nv-wk-item"
        :class="{ group: isGroup(node) }"
        role="menuitem"
        @pointerdown.prevent
        @click="emit('pick', key)"
      >
        <span class="k">{{ label(key) }}</span>
        <span class="arrow">➜</span>
        <span class="d">{{ isGroup(node) ? `+${node.desc}` : node.desc }}</span>
      </button>
    </div>
    <div class="nv-wk-footer">
      <button type="button" @pointerdown.prevent @click="emit('close')">
        <kbd>esc</kbd> close
      </button>
      <span v-if="prefix"><kbd>bs</kbd> back</span>
    </div>
  </div>
</template>
