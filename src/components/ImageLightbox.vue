<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps<{ src: string | null; alt?: string }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

const MIN = 1
const MAX = 6

const scale = ref(1)
const tx = ref(0)
const ty = ref(0)
const dismissY = ref(0)
const interacting = ref(false)
const stageEl = ref<HTMLElement | null>(null)
const imgEl = ref<HTMLImageElement | null>(null)

const pointers = new Map<number, { x: number; y: number }>()
let pan: { x: number; y: number; tx: number; ty: number } | null = null
let pinch: { d: number; s: number; mx: number; my: number; tx: number; ty: number } | null = null
let tapStart: { x: number; y: number; time: number; onImage: boolean } | null = null
let lastTap = 0

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** offset of a client point from the stage center */
function offset(cx: number, cy: number) {
  const r = stageEl.value!.getBoundingClientRect()
  return { x: cx - (r.left + r.width / 2), y: cy - (r.top + r.height / 2) }
}

function clampPan() {
  const img = imgEl.value
  const stage = stageEl.value
  if (!img || !stage) return
  if (scale.value <= 1) {
    tx.value = 0
    ty.value = 0
    return
  }
  const maxX = Math.max(0, (img.offsetWidth * scale.value - stage.clientWidth) / 2)
  const maxY = Math.max(0, (img.offsetHeight * scale.value - stage.clientHeight) / 2)
  tx.value = clamp(tx.value, -maxX, maxX)
  ty.value = clamp(ty.value, -maxY, maxY)
}

/** zoom so that the point under (cx, cy) stays put */
function zoomAt(next: number, cx?: number, cy?: number) {
  const s = clamp(next, MIN, MAX)
  const o = cx === undefined || cy === undefined ? { x: 0, y: 0 } : offset(cx, cy)
  const k = s / scale.value
  tx.value = o.x - (o.x - tx.value) * k
  ty.value = o.y - (o.y - ty.value) * k
  scale.value = s
  clampPan()
}

const zoomIn = () => zoomAt(scale.value * 1.5)
const zoomOut = () => zoomAt(scale.value / 1.5)
function reset() {
  scale.value = 1
  tx.value = 0
  ty.value = 0
}

function onWheel(e: WheelEvent) {
  const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025))
  zoomAt(scale.value * factor, e.clientX, e.clientY)
}

function onPointerDown(e: PointerEvent) {
  stageEl.value?.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  interacting.value = true
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }]
    const m = offset((a.x + b.x) / 2, (a.y + b.y) / 2)
    pinch = {
      d: Math.hypot(a.x - b.x, a.y - b.y),
      s: scale.value,
      mx: m.x,
      my: m.y,
      tx: tx.value,
      ty: ty.value,
    }
    pan = null
    tapStart = null
  } else if (pointers.size === 1) {
    pan = { x: e.clientX, y: e.clientY, tx: tx.value, ty: ty.value }
    tapStart = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
      onImage: e.target === imgEl.value,
    }
  }
}

function onPointerMove(e: PointerEvent) {
  if (!pointers.has(e.pointerId)) return
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }]
    const m = offset((a.x + b.x) / 2, (a.y + b.y) / 2)
    const s = clamp((pinch.s * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d, MIN, MAX)
    tx.value = m.x - (pinch.mx - pinch.tx) * (s / pinch.s)
    ty.value = m.y - (pinch.my - pinch.ty) * (s / pinch.s)
    scale.value = s
    clampPan()
  } else if (pan) {
    const dx = e.clientX - pan.x
    const dy = e.clientY - pan.y
    if (scale.value > 1) {
      tx.value = pan.tx + dx
      ty.value = pan.ty + dy
      clampPan()
    } else if (e.pointerType === 'touch') {
      dismissY.value = dy // swipe down/up to close
    }
  }
}

function onPointerUp(e: PointerEvent) {
  pointers.delete(e.pointerId)
  if (pointers.size < 2) pinch = null
  if (pointers.size === 1) {
    const [p] = [...pointers.values()] as [{ x: number; y: number }]
    pan = { x: p.x, y: p.y, tx: tx.value, ty: ty.value }
  }
  if (pointers.size > 0) return
  interacting.value = false
  pan = null

  if (Math.abs(dismissY.value) > 110) {
    dismissY.value = 0
    return emit('close')
  }
  dismissY.value = 0

  const tap = tapStart
  tapStart = null
  if (!tap || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8 || Date.now() - tap.time > 300)
    return
  const now = Date.now()
  if (now - lastTap < 300) {
    lastTap = 0
    if (scale.value > 1) reset()
    else zoomAt(2.5, e.clientX, e.clientY)
    return
  }
  lastTap = now
  if (!tap.onImage && scale.value === 1) {
    // single tap on the backdrop closes (wait a beat in case it's a double tap)
    window.setTimeout(() => {
      if (lastTap === now) emit('close')
    }, 260)
  }
}

function onKey(e: KeyboardEvent) {
  if (!props.src) return
  const map: Record<string, () => void> = {
    Escape: () => emit('close'),
    q: () => emit('close'),
    '+': zoomIn,
    '=': zoomIn,
    '-': zoomOut,
    '0': reset,
  }
  const fn = map[e.key]
  if (fn) {
    e.preventDefault()
    e.stopPropagation()
    fn()
  }
}

const imgStyle = computed(() => ({
  transform: `translate3d(${tx.value}px, ${ty.value + dismissY.value}px, 0) scale(${scale.value})`,
  transition: interacting.value ? 'none' : 'transform 0.28s cubic-bezier(0.2, 0.7, 0.2, 1)',
  cursor: scale.value > 1 ? (interacting.value ? 'grabbing' : 'grab') : 'zoom-in',
}))

const backdropStyle = computed(() => ({
  opacity: 1 - Math.min(0.6, Math.abs(dismissY.value) / 300),
}))

watch(
  () => props.src,
  (src) => {
    reset()
    if (src) {
      window.addEventListener('keydown', onKey, true)
      document.documentElement.style.overflow = 'hidden'
    } else {
      window.removeEventListener('keydown', onKey, true)
      document.documentElement.style.overflow = ''
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true)
  document.documentElement.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="lightbox">
      <div v-if="src" class="lightbox" role="dialog" aria-modal="true" :aria-label="alt">
        <div class="lb-backdrop" :style="backdropStyle" />

        <div class="lb-top">
          <span class="lb-caption">{{ alt }}</span>
          <button
            type="button"
            class="lb-btn"
            :aria-label="t('lightbox.close')"
            @click="emit('close')"
          >
            <AppIcon name="x" :size="20" />
          </button>
        </div>

        <div
          ref="stageEl"
          class="lb-stage"
          @wheel.prevent="onWheel"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
        >
          <img
            ref="imgEl"
            class="lb-img"
            :src="src"
            :alt="alt"
            :style="imgStyle"
            draggable="false"
          />
        </div>

        <div class="lb-toolbar">
          <button
            type="button"
            class="lb-btn"
            :disabled="scale <= MIN"
            :aria-label="t('lightbox.zoomOut')"
            @click="zoomOut"
          >
            <AppIcon name="zoom-out" :size="18" />
          </button>
          <span class="lb-zoom">{{ Math.round(scale * 100) }}%</span>
          <button
            type="button"
            class="lb-btn"
            :disabled="scale >= MAX"
            :aria-label="t('lightbox.zoomIn')"
            @click="zoomIn"
          >
            <AppIcon name="zoom-in" :size="18" />
          </button>
          <span class="lb-sep" />
          <button
            type="button"
            class="lb-btn"
            :disabled="scale === 1"
            :aria-label="t('lightbox.reset')"
            @click="reset"
          >
            <AppIcon name="reset" :size="17" />
          </button>
        </div>
        <p class="lb-hint">{{ t('lightbox.hint') }}</p>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.lightbox {
  position: fixed;
  inset: 0;
  z-index: 5000;
  display: flex;
  flex-direction: column;
  color: #fff;
}

.lb-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(8, 9, 14, 0.88);
  backdrop-filter: blur(14px) saturate(1.2);
  -webkit-backdrop-filter: blur(14px) saturate(1.2);
}

.lb-top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1rem;
}

.lb-caption {
  font-size: 0.9rem;
  opacity: 0.8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lb-stage {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  touch-action: none;
  user-select: none;
}

.lb-img {
  max-width: min(92vw, 1600px);
  max-height: calc(100dvh - 9rem);
  object-fit: contain;
  border-radius: 10px;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.5);
  transform-origin: center;
  will-change: transform;
  -webkit-user-drag: none;
}

.lb-toolbar {
  position: relative;
  z-index: 2;
  align-self: center;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin-bottom: 0.4rem;
  padding: 0.3rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(10px);
}

.lb-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  min-height: 40px;
  min-width: 40px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: #fff;
  cursor: pointer;
  transition:
    background-color 0.15s,
    transform 0.15s,
    opacity 0.15s;
}

.lb-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.14);
}

.lb-btn:active:not(:disabled) {
  transform: scale(0.92);
}

.lb-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.lb-top .lb-btn {
  background: rgba(255, 255, 255, 0.08);
}

.lb-zoom {
  min-width: 4.5ch;
  text-align: center;
  font-variant-numeric: tabular-nums;
  font-size: 0.85rem;
  opacity: 0.85;
}

.lb-sep {
  width: 1px;
  height: 20px;
  background: rgba(255, 255, 255, 0.18);
  margin: 0 0.25rem;
}

.lb-hint {
  position: relative;
  z-index: 2;
  text-align: center;
  font-size: 0.75rem;
  opacity: 0.5;
  margin-bottom: 0.75rem;
}

.lightbox-enter-active,
.lightbox-leave-active {
  transition: opacity 0.25s ease;
}

.lightbox-enter-active .lb-img,
.lightbox-leave-active .lb-img {
  transition: transform 0.3s cubic-bezier(0.2, 0.7, 0.2, 1) !important;
}

.lightbox-enter-from,
.lightbox-leave-to {
  opacity: 0;
}

.lightbox-enter-from .lb-img,
.lightbox-leave-to .lb-img {
  transform: scale(0.92) !important;
}

@media (hover: none) {
  .lb-hint {
    display: none;
  }
}
</style>
