<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'

import type { DashItem } from './types'

defineProps<{ items: DashItem[]; startup: string; plugins: number }>()

// "MIIKAMENK" in the ANSI Shadow figlet font, LazyVim-dashboard style
const LOGO = [
  '███╗   ███╗██╗██╗██╗  ██╗ █████╗ ███╗   ███╗███████╗███╗   ██╗██╗  ██╗',
  '████╗ ████║██║██║██║ ██╔╝██╔══██╗████╗ ████║██╔════╝████╗  ██║██║ ██╔╝',
  '██╔████╔██║██║██║█████╔╝ ███████║██╔████╔██║█████╗  ██╔██╗ ██║█████╔╝ ',
  '██║╚██╔╝██║██║██║██╔═██╗ ██╔══██║██║╚██╔╝██║██╔══╝  ██║╚██╗██║██╔═██╗ ',
  '██║ ╚═╝ ██║██║██║██║  ██╗██║  ██║██║ ╚═╝ ██║███████╗██║ ╚████║██║  ██╗',
  '╚═╝     ╚═╝╚═╝╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝     ╚═╝╚══════╝╚═╝  ╚═══╝╚═╝  ╚═╝',
]
</script>

<template>
  <div class="nv-dash">
    <pre class="nv-logo" aria-label="miikamenk"><span
      v-for="(line, i) in LOGO"
      :key="i"
      :style="{ animationDelay: `${i * 60}ms` }"
    >{{ line }}
</span></pre>

    <ul class="nv-dash-items">
      <li
        v-for="(item, i) in items"
        :key="item.key"
        :style="{ animationDelay: `${200 + i * 35}ms` }"
      >
        <button type="button" @click="item.run()">
          <AppIcon class="ico" :name="item.icon" :size="16" />
          <span class="label">{{ item.label }}</span>
          <kbd>{{ item.key }}</kbd>
        </button>
      </li>
    </ul>

    <p class="nv-dash-footer">
      <AppIcon name="zap" :size="14" />
      Neovim loaded <b>{{ plugins }}/{{ plugins }}</b> plugins in <b>{{ startup }}ms</b>
    </p>
  </div>
</template>
