<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { tree, type FsDir, type FsFile, type FsNode } from './fs'

const props = defineProps<{ activePath: string | null; focused: boolean }>()
const emit = defineEmits<{
  open: [file: FsFile]
  denied: [action: string, path: string]
  close: []
  focus: []
  focusEditor: []
}>()

const expanded = reactive(new Set<string>(['', 'projects']))
const cursor = ref(0)
const listEl = ref<HTMLElement | null>(null)

interface Row {
  node: FsNode
  depth: number
  last: boolean[]
}

const rows = computed<Row[]>(() => {
  const out: Row[] = []
  const walk = (dir: FsDir, depth: number, last: boolean[]) => {
    out.push({ node: dir, depth, last })
    if (!expanded.has(dir.path)) return
    const kids = [...dir.children].sort((a, b) =>
      a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1,
    )
    kids.forEach((child, i) => {
      const isLast = [...last, i === kids.length - 1]
      if (child.type === 'dir') walk(child, depth + 1, isLast)
      else out.push({ node: child, depth: depth + 1, last: isLast })
    })
  }
  walk(tree, 0, [])
  return out
})

// keep the cursor on the opened file (neo-tree follow_current_file)
watch(
  () => props.activePath,
  (path) => {
    if (!path) return
    const parts = path.split('/')
    for (let i = 1; i < parts.length; i++) expanded.add(parts.slice(0, i).join('/'))
    nextTick(() => {
      const idx = rows.value.findIndex((r) => r.node.path === path)
      if (idx !== -1) moveTo(idx)
    })
  },
  { immediate: true },
)

function moveTo(idx: number) {
  cursor.value = Math.max(0, Math.min(rows.value.length - 1, idx))
  nextTick(() => {
    listEl.value
      ?.querySelector<HTMLElement>(`[data-row="${cursor.value}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  })
}

function activate(row: Row) {
  const node = row.node
  if (node.type === 'dir') {
    if (expanded.has(node.path)) {
      if (node.path !== '') expanded.delete(node.path)
    } else expanded.add(node.path)
  } else {
    emit('open', node)
  }
}

function collapse() {
  const row = rows.value[cursor.value]
  if (!row) return
  if (row.node.type === 'dir' && expanded.has(row.node.path) && row.node.path !== '') {
    expanded.delete(row.node.path)
    return
  }
  // jump to parent directory
  const parent = row.node.path.split('/').slice(0, -1).join('/')
  const idx = rows.value.findIndex((r) => r.node.type === 'dir' && r.node.path === parent)
  if (idx !== -1) moveTo(idx)
}

let lastG = 0
/** Called by the editor's key router when the explorer has focus. */
function handleKey(key: string): boolean {
  const row = rows.value[cursor.value]
  switch (key) {
    case 'j':
    case 'ArrowDown':
      moveTo(cursor.value + 1)
      return true
    case 'k':
    case 'ArrowUp':
      moveTo(cursor.value - 1)
      return true
    case 'G':
      moveTo(rows.value.length - 1)
      return true
    case 'g':
      if (Date.now() - lastG < 500) moveTo(0)
      lastG = Date.now()
      return true
    case 'Enter':
    case 'l':
    case 'o':
    case 'ArrowRight':
      if (row) {
        if (row.node.type === 'dir' && key !== 'Enter' && key !== 'o') expanded.add(row.node.path)
        else activate(row)
      }
      return true
    case 'h':
    case 'ArrowLeft':
    case 'Backspace':
      collapse()
      return true
    case 'q':
      emit('close')
      return true
    case 'a':
    case 'A':
    case 'd':
    case 'r':
    case 'm':
    case 'c':
    case 'x':
    case 'p':
      emit('denied', key, row?.node.path ?? '')
      return true
    case 'Escape':
      return true
  }
  return false
}

defineExpose({ handleKey })

function onClick(idx: number) {
  emit('focus')
  cursor.value = idx
  activate(rows.value[idx]!)
}

const iconFor = (node: FsNode) => {
  if (node.type === 'dir') return expanded.has(node.path) ? 'folder-open' : 'folder'
  return node.kind === 'image' ? 'image' : 'file'
}
</script>

<template>
  <div class="nv-tree" :class="{ focused }" @mousedown="emit('focus')">
    <div ref="listEl" class="nv-tree-list" role="tree">
      <div
        v-for="(row, i) in rows"
        :key="row.node.path || 'root'"
        class="nv-tree-row"
        :class="{
          cursor: i === cursor,
          dir: row.node.type === 'dir',
          root: row.depth === 0,
          active: row.node.path === activePath,
          [`kind-${row.node.type === 'file' ? row.node.kind : 'dir'}`]: true,
        }"
        :data-row="i"
        role="treeitem"
        @click="onClick(i)"
      >
        <span class="indent" v-for="d in Math.max(0, row.depth - 1)" :key="d">
          {{ row.last[d] ? ' ' : '│' }}
        </span>
        <span v-if="row.depth > 0" class="indent branch">{{
          row.last[row.depth - 1] ? '└' : '│'
        }}</span>
        <span v-if="row.node.type === 'dir' && row.depth > 0" class="chev">
          <AppIcon
            :name="expanded.has(row.node.path) ? 'chevron-down' : 'chevron-right'"
            :size="12"
          />
        </span>
        <AppIcon v-if="row.depth > 0" class="ico" :name="iconFor(row.node)" :size="14" />
        <span class="name">{{ row.node.name }}</span>
      </div>
    </div>
  </div>
</template>
